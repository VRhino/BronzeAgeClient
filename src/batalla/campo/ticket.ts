// El campo de una batalla de verdad, a partir del `BattleTicket` del motor (docs/Analisis_Batallas_Bandidos.md §2.5 y §4.4). Lo usan el
// servidor de batallas (para los spawns) y el cliente (para pintarlo). El recorte del ticket se pasa al JSON de la mesa (`TicketDelLugar`)
// y se lee con su `leerTicket`, como hace el ejemplo `ticket_del_lugar` del motor: así el campo sale igual que en la mesa.
import type { BattleTicket, RejillaDelLugar } from '../../contrato/gen/bronzeage/v1/battle_pb';
import type { Punto } from '../../contrato/gen/bronzeage/v1/common_pb';
import { aplanar, distanciaDeArranque } from './aldea';
import { alzarFuerte, distanciaDePlano, etapaDePlano } from './fuerte';
import { aguaBajoElPlano, alzarBandidos, distanciaDeBandidos, escenaDeBandidos } from './bandidos';
import { generarCampo, leerTicket, medidasDe, PARAMETROS, type Campo, type P, type Procedencias, type Recorte, type RejillaDelTicket, type TicketDelLugar } from './generador';

/** Las cifras de la mesa con los spawns más cerca (§3.1): a 275 m del centro hay 6 min de marcha hasta el contacto; a 100 (150 en la grande), uno. */
const PARAMETROS_BATALLA = { ...PARAMETROS, distancia_pequena: 100, distancia_grande: 150 };
/** En una caravana, los ejércitos a 120 m uno del otro (§3.10.1, apartado 8): unos 40 s de infantería al paso hasta el contacto. */
const PARAMETROS_CARAVANA = { ...PARAMETROS_BATALLA, distancia_pequena: 60, distancia_grande: 60 };

/** Los umbrales de altura del generador del mundo (agua, costa, colina, montaña y cima), como en `ticket_del_lugar.rs` del motor. */
const UMBRALES = [0.375, 0.42, 0.545, 0.6, 0.685];
/** El lado del recorte (milésimas de u) a partir del cual la batalla es grande: 26,667 u la pequeña y 32 u la grande. */
const LADO_GRANDE = 29_000;

const u = (v: bigint | number) => Number(v) / 1000;
const punto = (q: Punto | undefined): P => ({ x: u(q?.x ?? 0n), y: u(q?.y ?? 0n) });

/** El punto de la batalla, del contexto del ticket; si no lo trae, null. */
function puntoDelContexto(t: BattleTicket): P | null {
  const c = t.contextoEstrategico?.tipo;
  if (!c?.case || c.case === 'asedio' || !c.value.punto) return null;
  return punto(c.value.punto);
}

/** El recorte del ticket real (protobuf) en el JSON de la mesa; null si el ticket no lo trae (pueblo, avanzada, asedio o un motor sin relieve). */
export function recorteDelTicket(t: BattleTicket): { recorte: Recorte; procedencias: Procedencias } | null {
  const mapa = t.mapa.case === 'mapaReferencia' ? t.mapa.value : undefined;
  const r = mapa?.recorte, rel = r?.relieve;
  if (!mapa || !r || !rel || !r.bosque) return null;
  const n = rel.columnas * rel.filas;
  const alturas = Array.from({ length: n }, (_, k) => rel.alturas[2 * k]! | (rel.alturas[2 * k + 1]! << 8));
  const agua = Array.from({ length: n }, (_, k) => (rel.agua[k >> 2]! >> (2 * (k & 3))) & 3);
  const rejilla = (g: RejillaDelLugar): RejillaDelTicket => ({ origen: punto(g.origen), paso: u(g.paso), columnas: g.columnas, filas: g.filas, valores: Array.from(g.valores) });
  // la clase de terreno de cada celda, por la muestra de relieve de su centro (no viaja: sale de la altura)
  const b = r.bosque, o = rel.origen, ob = b.origen;
  const terreno: number[] = [];
  for (let j = 0; j < b.filas; j++) {
    for (let i = 0; i < b.columnas; i++) {
      const x = Number(ob?.x ?? 0n) + i * b.paso + b.paso / 2, y = Number(ob?.y ?? 0n) + j * b.paso + b.paso / 2;
      const mi = Math.min(Math.max(Math.trunc((x - Number(o?.x ?? 0n)) / rel.paso), 0), rel.columnas - 1);
      const mj = Math.min(Math.max(Math.trunc((y - Number(o?.y ?? 0n)) / rel.paso), 0), rel.filas - 1);
      const k = mj * rel.columnas + mi, e = alturas[k]! / 65535;
      terreno.push(agua[k] ? 1 : 2 + UMBRALES.slice(1).filter((v) => e >= v).length);
    }
  }
  const procedencia = (q: { punto?: Punto; quieto: boolean } | undefined) => ({ punto: punto(q?.punto), quieto: q?.quieto ?? true });
  const defensor = procedencia(r.procedenciaDefensor);
  const json: TicketDelLugar = {
    version: 1,
    mapa_id: mapa.mapaId,
    punto: puntoDelContexto(t) ?? defensor.punto,
    centro: punto(mapa.centro),
    contexto: { tipo: 'campo_abierto', solitarios: r.lado < LADO_GRANDE },
    recorte: {
      lado_recorte: u(r.lado),
      alturas: { origen: punto(rel.origen), paso: u(rel.paso), columnas: rel.columnas, filas: rel.filas, valores: alturas, metros_altura: 1000 },
      agua: agua.join(''),
      terreno: { ...rejilla(b), valores: terreno },
      bosque: rejilla(b),
      fertilidad: r.fertilidad ? rejilla(r.fertilidad) : { ...rejilla(b), valores: Array.from(b.valores, () => 128) },
      rios: r.rios.map((rio) => ({ puntos: rio.puntos.map(punto), vados: rio.vados.map(punto), navegable: rio.navegable, ...(rio.anchos.length ? { anchos: rio.anchos.map(u) } : {}) })),
      caminos: [],
      procedencia_atacante: procedencia(r.procedenciaAtacante),
      procedencia_defensor: defensor,
    },
  };
  return leerTicket(json, PARAMETROS_BATALLA);
}

/** Un recorte sin relieve ni agua (llano, sin bosque, a media fertilidad) alrededor de `centro`: el de pueblos, avanzadas, asedios y tickets
 * sin recorte (§3.1); `grande`, el del campo grande. Los dos bandos, quietos: el eje sale de la semilla del lugar. */
function recorteLlano(centro: P, grande = false): { recorte: Recorte; procedencias: Procedencias } {
  const m = medidasDe(PARAMETROS, grande ? 'grande' : 'pequena'), lado = m.lado_recorte, paso = 0.5, n = Math.ceil(lado / paso) + 2, celdas = Math.ceil(lado / 4) + 1;
  const o = { x: centro.x - lado / 2, y: centro.y - lado / 2 };
  const celda = (v: number): RejillaDelTicket => ({ origen: o, paso: 4, columnas: celdas, filas: celdas, valores: new Array<number>(celdas * celdas).fill(v) });
  const quieto = { punto: centro, quieto: true };
  // la altura de un llano del mundo (entre la costa, 0,42, y la colina, 0,545), en u16 sobre 1000 m
  const llano = Math.round(0.48 * 65535);
  const json: TicketDelLugar = {
    version: 1,
    mapa_id: '',
    punto: centro,
    centro,
    contexto: { tipo: 'campo_abierto', solitarios: !grande },
    recorte: {
      lado_recorte: lado,
      alturas: { origen: o, paso, columnas: n, filas: n, valores: new Array<number>(n * n).fill(llano), metros_altura: 1000 },
      agua: '0'.repeat(n * n),
      terreno: celda(3),
      bosque: celda(0),
      fertilidad: celda(128),
      rios: [],
      caminos: [],
      procedencia_atacante: quieto,
      procedencia_defensor: quieto,
    },
  };
  return leerTicket(json, PARAMETROS_BATALLA);
}

/** Las batallas contra un lugar del mundo (pueblos y aldeas, sus rebeliones, avanzadas y plazas) van en el campo grande, 1000 m jugables
 * (Víctor, 2026-12-15): el motor no les manda recorte y el llano de siempre era el pequeño. */
const CAMPO_GRANDE = new Set(['saqueoPueblo', 'intentoOcupacion', 'contraRebeldes', 'levantamiento', 'retoma', 'avanzada', 'asedio']);

/** El campo de la batalla: el del recorte del ticket o, sin él, el llano. Lo mismo en el servidor y en el cliente. */
export function campoDelTicket(t: BattleTicket): Campo {
  const c = t.contextoEstrategico?.tipo;
  const r = recorteDelTicket(t) ?? recorteLlano(puntoDelContexto(t) ?? { x: 0, y: 0 }, CAMPO_GRANDE.has(c?.case ?? ''));
  const pueblo = c?.value && 'pueblo' in c.value ? c.value.pueblo : undefined, id = c?.value && 'puebloId' in c.value ? (c.value.puebloId ?? '') : '';
  // en una aldea con su planta, las placas fuera de ella, con holgura, y el campo llano debajo (`aldea.ts`)
  // en una avanzada, las placas, las de su plano, y el campo, el suyo, con su cerro (`fuerte.ts`); en un campamento de bandidos con escena, las
  // placas, las de su plano, y el campo, el suyo (`bandidos.ts`): sin acantilados, que pone `alzarBandidos` tras suavizarlo, y con agua bajo el
  // plano o un río propio, el mismo sitio sin agua
  const etapa = etapaDePlano(t), bandidos = etapa ? null : escenaDeBandidos(t), d = etapa ? distanciaDePlano(etapa) : bandidos ? distanciaDeBandidos(bandidos) : pueblo ? distanciaDeArranque(pueblo, id) : null;
  const parametros = c?.case === 'caravana' ? PARAMETROS_CARAVANA : d ? { ...PARAMETROS_BATALLA, distancia_pequena: d, distancia_grande: d, ...(bandidos && { pendiente_max_transitable: 90 }) } : PARAMETROS_BATALLA;
  const sinAgua = () => { const seco = { ...r.recorte.agua, datos: new Float32Array(r.recorte.agua.datos.length) }; return generarCampo({ ...r.recorte, agua: seco, mar: seco, rios: [] }, r.procedencias, parametros); };
  let campo = bandidos?.rio ? sinAgua() : generarCampo(r.recorte, r.procedencias, parametros);
  if (bandidos && aguaBajoElPlano(campo, bandidos)) campo = sinAgua();
  if (etapa) alzarFuerte(campo, etapa);
  else if (bandidos) alzarBandidos(campo, bandidos);
  else if (d) aplanar(campo, pueblo!, id);
  return campo;
}
