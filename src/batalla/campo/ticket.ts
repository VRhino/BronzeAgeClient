// El campo de una batalla de verdad, a partir del `BattleTicket` del motor (docs/Analisis_Batallas_Bandidos.md §2.5 y §4.4). Lo usan el
// servidor de batallas (para los spawns) y el cliente (para pintarlo). El recorte del ticket se pasa al JSON de la mesa (`TicketDelLugar`)
// y se lee con su `leerTicket`, como hace el ejemplo `ticket_del_lugar` del motor: así el campo sale igual que en la mesa.
import type { BattleTicket, RejillaDelLugar } from '../../contrato/gen/bronzeage/v1/battle_pb';
import type { Punto } from '../../contrato/gen/bronzeage/v1/common_pb';
import { aplanar, aplanarHuellas, distanciaDeArranque } from './aldea';
import { alzarFuerte, distanciaDePlano, etapaDePlano } from './fuerte';
import { aguaBajoElPlano, alzarBandidos, distanciaDeBandidos, escenaDeBandidos } from './bandidos';
import { ciudadDePlaza, distanciaDePlaza, PLAZA, planoDePlaza, plazaEnCampo, repartirSubidas, sitiosDePlaza, trazadoDePlaza, type Frente, type Plaza } from './plaza';
import { abrirCalles, estampar, refinar, SUELO, type Caja } from './pueblo';
import { aplanarGrupos, enMetros, gruposDeCiudad, MARGEN, TALUD } from '../../ciudad3d/aplanado';
import { CIUDAD3D } from '../../ciudad3d/config';
import { muroParaAplanar } from '../../ciudad3d/murallas';
import { alturaDelCampo, generarCampo, leerTicket, medidasDe, PARAMETROS, ZONA, type Campo, type P, type Procedencias, type Recorte, type RejillaDelTicket, type TicketDelLugar } from './generador';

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

/** El recorte del ticket real (protobuf) en el JSON de la mesa, el de campo abierto o el de la foto de una plaza (contrato 0.85.0); null si el
 * ticket no lo trae (pueblo, avanzada, una plaza de un motor de antes o un motor sin relieve). */
export function recorteDelTicket(t: BattleTicket): { recorte: Recorte; procedencias: Procedencias } | null {
  const mapa = t.mapa.case === 'mapaReferencia' || t.mapa.case === 'mapaAsentamiento' ? t.mapa.value : undefined;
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
    mapa_id: 'mapaId' in mapa ? mapa.mapaId : '',
    punto: puntoDelContexto(t) ?? (t.mapa.case === 'mapaAsentamiento' ? punto(mapa.centro) : defensor.punto),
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

/** El centro del campo de la plaza `p` (m del plano): el de la caja de su muralla (sin ella, de sus casas) y del atacante `A`. */
function centroDeCampo(p: Plaza, A: P = p.placas.atacante): P {
  const qs = [...(p.celdas.length ? p.celdas : p.casas), A], xs = qs.map((q) => q.x), ys = qs.map((q) => q.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/** El recorte `r` de la plaza `p` con su centro en el del campo (`centroDeCampo`) y los bandos llegando por sus placas: el campo sale con el eje
 * del plano y sin girar (si las placas caen en seco), y la plaza, con su centro donde está en el mundo. */
function alSitioDeLaPlaza(r: { recorte: Recorte; procedencias: Procedencias }, p: Plaza): { recorte: Recorte; procedencias: Procedencias } {
  const e = PARAMETROS_BATALLA.escala_campo, c = r.recorte.centro, { atacante: A, defensor: D } = p.placas;
  const mundo = (q: P): P => ({ x: c.x + q.x / e, y: c.y + q.y / e });
  return { recorte: { ...r.recorte, centro: mundo(centroDeCampo(p)) }, procedencias: { atacante: mundo(A), defensor: mundo(D) } };
}

/** Delante de qué puerta de la plaza nace el atacante, sobre el terreno del `campo` (con el origen del plano de `p` en `o`, m del campo, sin
 * girar): la principal si su placa cae en seco, sin acantilado, y desde ella se llega a pie a la puerta; si no, otra puerta de fuera, de la más
 * cercana a la principal a la más lejana; si no, el punto de tierra más cercano a `PLAZA.fueraDeTiro` m o más del muro (sin muro, de las casas)
 * desde el que se llega a pie a una puerta (sin puertas, a una brecha o, sin muro, a la base), con la de más cerca. Null si no hay ninguno. */
function frenteDePlaza(campo: Campo, t: BattleTicket, p: Plaza, o: P): { frente: Frente; plano: Plaza } | null {
  const n = campo.nZonas, cz = campo.celdaZonas, L = campo.lado, z = campo.zonas, R = PARAMETROS_BATALLA.radio_placa;
  const en = (q: P): P => ({ x: o.x + q.x, y: o.y + q.y });
  // la placa entera en seco y sin acantilado (como la de los spawns, `generarCampo`)
  function seca(q: P): boolean {
    for (let y = -R; y <= R; y += cz) for (let x = -R; x <= R; x += cz) {
      const k = celda({ x: q.x + x, y: q.y + y });
      if (Math.hypot(x, y) <= R && (k < 0 || z[k] === ZONA.somero || z[k] === ZONA.honda || z[k] === ZONA.acantilado)) return false;
    }
    return true;
  }
  if (p.fase === 'interior' || p.levantamiento) return seca(en(p.placas.atacante)) ? { frente: { puerta: 0 }, plano: p } : null;
  function celda(q: P): number { const i = Math.floor((q.x + L / 2) / cz), j = Math.floor((q.y + L / 2) / cz); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }
  const centroDe = (k: number): P => ({ x: -L / 2 + ((k % n) + 0.5) * cz, y: -L / 2 + (Math.floor(k / n) + 0.5) * cz });
  const pisa = (k: number) => k >= 0 && z[k] !== ZONA.honda && z[k] !== ZONA.acantilado;
  // la boca de fuera de cada puerta (o brecha); sin muro, la base
  const muro = p.celdas.length > 0, fuera = (q: P, m: P) => en({ x: q.x + m.x * 20, y: q.y + m.y * 20 }), D = en(p.placas.defensor);
  const bocas = p.puertas.length ? p.puertas.map((q) => fuera(q.centro, q.n)) : muro ? p.celdas.filter((q) => q.brecha).map((q) => fuera(q, q.n)) : [D];
  // ¿a qué bocas se llega a pie desde `A`, por fuera de la muralla, sin pisar agua honda, acantilado ni lo construido (en una rejilla de 2 m,
  // como el suelo del servidor, `sueloDe`) y sin salir del área jugable del campo que quedaría (`centroDeCampo` con `A`)?
  const fc = plazaEnCampo(t, campo.spawns!)!, suelo = sueloDePlaza(campo, fc), m2 = suelo.n;
  if (muro) for (let k = 0; k < m2 * m2; k++) if (fc.dentro({ x: -L / 2 + (k % m2) * 2 + 1, y: -L / 2 + Math.floor(k / m2) * 2 + 1 })) suelo.celdas[k] = SUELO.noSePisa;
  const en2 = (q: P) => { const i = Math.floor((q.x + L / 2) / 2), j = Math.floor((q.y + L / 2) / 2); return i < 0 || j < 0 || i >= m2 || j >= m2 ? -1 : j * m2 + i; };
  const visto = new Int32Array(m2 * m2), cola = new Int32Array(m2 * m2), h = campo.jugable / 2 - 2;
  let vez = 0;
  const llegaA = (A: P): ((g: P) => boolean) => {
    const m = en(centroDeCampo(p, { x: A.x - o.x, y: A.y - o.y })), i0 = Math.max(0, Math.floor((m.x - h + L / 2) / 2)), i1 = Math.min(m2 - 1, Math.floor((m.x + h + L / 2) / 2));
    const j0 = Math.max(0, Math.floor((m.y - h + L / 2) / 2)), j1 = Math.min(m2 - 1, Math.floor((m.y + h + L / 2) / 2)), k0 = en2(A), esta = ++vez;
    const llegado = (g: P) => { const k = en2(g); return k >= 0 && visto[k] === esta; };
    if (k0 < 0 || suelo.celdas[k0] !== SUELO.libre) return () => false;
    let a = 0, b = 0;
    visto[k0] = esta;
    cola[b++] = k0;
    while (a < b) {
      const k = cola[a++]!, i = k % m2, j = (k - i) / m2;
      for (const [v, ok] of [[k - 1, i > i0], [k + 1, i < i1], [k - m2, j > j0], [k + m2, j < j1]] as const) if (ok && visto[v] !== esta && suelo.celdas[v] === SUELO.libre) { visto[v] = esta; cola[b++] = v; }
    }
    return llegado;
  };
  // la cara de fuera de cada celda del muro (donde se apoya una escala o se arrima una torre) a la que se llega; sin `fuera`, todas
  const caras = p.celdas.map((q) => fuera(q, q.n)), conFuera = (f: Frente, v: (g: P) => boolean): Frente => {
    const fuera = caras.flatMap((g, i) => (v(g) ? [i] : []));
    return fuera.length === caras.length ? f : { ...f, fuera };
  };
  const elegido = (f: Frente) => ({ frente: f, plano: planoDePlaza(t, f)! });
  const orden = p.puertas.map((_, i) => i).sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : Math.hypot(p.puertas[a]!.centro.x - p.puertas[0]!.centro.x, p.puertas[a]!.centro.y - p.puertas[0]!.centro.y) - Math.hypot(p.puertas[b]!.centro.x - p.puertas[0]!.centro.x, p.puertas[b]!.centro.y - p.puertas[0]!.centro.y)));
  for (const i of p.puertas.length ? orden : [0]) {
    const plano = i === 0 ? p : planoDePlaza(t, { puerta: i })!, A = en(plano.placas.atacante), v = seca(A) ? llegaA(A) : null;
    if (v?.(bocas[p.puertas.length ? i : 0]!)) {
      const f = conFuera({ puerta: i }, v);
      return f.fuera ? elegido(f) : { frente: f, plano };
    }
  }
  // el punto de tierra más cercano a `fueraDeTiro` m o más del muro (cada 8 m) desde el que se llega a una boca, con la más cercana; si no, del
  // que se llega a más caras del muro (dos o más): entra por el muro, sin puerta
  // shortcut: prueba los 80 primeros (un recorrido del campo cada uno, unos 10 ms); más, si en sitios de verdad no basta
  const marcas = (muro ? p.celdas : p.casas).map(en), lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
  const candidatos: { q: P; d: number }[] = [];
  for (let k = 0; k < n * n; k += 2) {
    if (Math.floor(k / n) & 1 || !pisa(k)) continue;
    const q = centroDe(k), d = Math.min(...marcas.map((x) => lejos(x, q)));
    if (d >= PLAZA.fueraDeTiro && d < PLAZA.fueraDeTiro + 150) candidatos.push({ q, d });
  }
  candidatos.sort((a, b) => a.d - b.d || lejos(a.q, bocas[0]!) - lejos(b.q, bocas[0]!));
  let porElMuro: { q: P; f: Frente } | null = null;
  for (const { q } of candidatos.filter((c) => seca(c.q)).slice(0, 80)) {
    const v = llegaA(q), atacante = { x: q.x - o.x, y: q.y - o.y };
    if (bocas.some(v)) {
      const puerta = p.puertas.length ? bocas.map((g, i) => ({ i, g })).filter((x) => v(x.g)).sort((a, b) => lejos(a.g, q) - lejos(b.g, q))[0]!.i : 0;
      return elegido(conFuera({ puerta, atacante }, v));
    }
    // (con sus caras ya: el recorrido siguiente borra este)
    const f = conFuera({ puerta: 0, atacante }, v), cuantas = f.fuera?.length ?? caras.length;
    if (muro && cuantas >= 2 && cuantas > (porElMuro?.f.fuera?.length ?? 0)) porElMuro = { q, f };
  }
  return porElMuro && elegido({ ...porElMuro.f, sinPuerta: true });
}

/** Lo que no se pisa en el campo de la plaza `fc` (en el campo), cada 2 m: agua honda, acantilado y lo construido, como el suelo del servidor. */
function sueloDePlaza(campo: Campo, fc: Plaza & { centro: P; giro: number }) {
  const tr = trazadoDePlaza(fc), z = campo.zonas;
  const suelo = refinar({ lado: campo.lado, celda: campo.celdaZonas, n: campo.nZonas, celdas: z.map((x) => (x === ZONA.honda || x === ZONA.acantilado ? SUELO.noSePisa : SUELO.libre)) }, 2);
  abrirCalles(tr, suelo);
  estampar({ ...tr, casas: [...tr.casas, ...fc.estacas.flatMap((e) => e.cajas)] }, suelo);
  return suelo;
}

/** Las subidas de la plaza, solo donde se llega a su pie andando desde donde nace el defensor (y así, desde lo alto, a la base), en cualquier
 * sitio de la cara de dentro del muro en que quepan; repartidas como siempre (`repartirSubidas`). Puede no quedar ninguna (las casas cierran la
 * franja de junto al muro): se sube entonces por la escalera del torreón de cada puerta (`Plaza.escaleras`). Sin cambio si son las de siempre. */
function subidasAlcanzables(campo: Campo, t: BattleTicket): void {
  const fc = plazaEnCampo(t, campo.spawns!)!;
  if (!fc.subidasPosibles.length) return;
  const suelo = sueloDePlaza(campo, fc), m = suelo.n, L = campo.lado, h = campo.jugable / 2;
  const en = (q: P) => { const i = Math.floor((q.x + L / 2) / 2), j = Math.floor((q.y + L / 2) / 2); return i < 0 || j < 0 || i >= m || j >= m ? -1 : j * m + i; };
  // desde lo libre a 12 m o menos de donde nace el defensor (la bandera de la base puede caer entre casas)
  const nace = sitiosDePlaza(fc, 'defensor', [{ frente: 20, fondo: 10 }])[0] ?? fc.banderas.base;
  const visto = new Uint8Array(m * m), cola = new Int32Array(m * m);
  let a = 0, b = 0;
  for (let dx = -12; dx <= 12; dx += 2) for (let dy = -12; dy <= 12; dy += 2) {
    const k = en({ x: nace.x + dx, y: nace.y + dy });
    if (k >= 0 && !visto[k] && suelo.celdas[k] === SUELO.libre && dx * dx + dy * dy <= 144) { visto[k] = 1; cola[b++] = k; }
  }
  while (a < b) {
    const k = cola[a++]!, i = k % m, j = (k - i) / m;
    for (const v of [i > 0 ? k - 1 : -1, i < m - 1 ? k + 1 : -1, j > 0 ? k - m : -1, j < m - 1 ? k + m : -1]) {
      if (v < 0 || visto[v] || suelo.celdas[v] !== SUELO.libre) continue;
      const x = -L / 2 + (v % m) * 2 + 1, y = -L / 2 + Math.floor(v / m) * 2 + 1;
      if (Math.abs(x) <= h && Math.abs(y) <= h) { visto[v] = 1; cola[b++] = v; }
    }
  }
  // el pie: lo de abajo de la rampa (el rellano de arriba va en +u, `alzarMuro`), un poco más allá; o a su lado, por dentro
  const pie = (c: Caja) => {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), d = c.ancho / 2 + 3, w = c.fondo / 2 + 3;
    return [{ x: c.x - ux * d, y: c.y - uy * d }, { x: c.x - ux * (c.ancho / 2 - 3) + uy * w, y: c.y - uy * (c.ancho / 2 - 3) - ux * w }, { x: c.x - ux * (c.ancho / 2 - 3) - uy * w, y: c.y - uy * (c.ancho / 2 - 3) + ux * w }]
      .some((q) => { const k = en(q); return k >= 0 && visto[k] === 1; });
  };
  const elegidas = repartirSubidas(fc.subidasPosibles.map((c, i) => ({ ...c, i })).filter((c) => pie(c)), fc.puertas, Infinity).map((x) => x.i);
  const siempre = fc.subidas.map((c) => fc.subidasPosibles.indexOf(c));
  if (elegidas.join() !== siempre.join()) campo.spawns!.frente = { ...(campo.spawns!.frente ?? { puerta: 0 }), subidas: elegidas };
}

/** Lo que tarda la orilla en pasar del aplanado de la plaza a la de antes (m). */
const ORILLA = 24;

/** Bajo la plaza del ticket `t`, en su sitio, el terreno como en la visita (`ciudad3d/vista.ts`, `ponerTerreno`): un rellano por grupo de lo
 * construido y el núcleo sobre el relieve suavizado (`aplanarGrupos`). */
function asentarPlaza(campo: Campo, t: BattleTicket): void {
  const f = plazaEnCampo(t, campo.spawns!)!, ciudad = ciudadDePlaza(f), k = CIUDAD3D.metrosPorUl, antes = Float32Array.from(campo.alturas);
  aplanarGrupos({ ...campo, sitio: f.centro, grupos: enMetros(gruposDeCiudad(ciudad, true), k), margen: MARGEN * ciudad.celda * k, talud: TALUD * ciudad.celda * k, relieve: true, muro: muroParaAplanar(ciudad, k) });
  // junto al agua, de vuelta a la orilla de antes en `ORILLA` m: sin un escalón de rellano sobre el río o el mar
  for (let j = 0, q = 0; j < campo.nAlturas; j++) for (let i = 0; i < campo.nAlturas; i++, q++) {
    const zi = Math.min(campo.nZonas - 1, Math.floor((i * campo.pasoAlturas) / campo.celdaZonas)), zj = Math.min(campo.nZonas - 1, Math.floor((j * campo.pasoAlturas) / campo.celdaZonas)), d = campo.aAgua[zj * campo.nZonas + zi]!;
    if (d < ORILLA && Number.isNaN(campo.lamina[q]!)) { const t = d / ORILLA; campo.alturas[q] = antes[q]! + (campo.alturas[q]! - antes[q]!) * t * t * (3 - 2 * t); }
  }
  // en cada punta de un puente, la calle llana a lo ancho de su tablero: se entra en él sin escalón
  for (const b of f.puentes) for (const s of [-1, 1]) {
    const ux = Math.cos(b.giro), uy = Math.sin(b.giro), d = s * (b.ancho / 2 + 1), x = b.x + ux * d, y = b.y + uy * d, mx = Math.abs(ux) * 5 + (Math.abs(uy) * b.fondo) / 2, my = Math.abs(uy) * 5 + (Math.abs(ux) * b.fondo) / 2;
    aplanarHuellas(campo, [{ x0: x - mx, y0: y - my, x1: x + mx, y1: y + my }], 1, 6);
  }
  // lo aplanado ya no es acantilado (ni lo es lo que no pasa de la pendiente que se anda), y un talud que pase de ella, sí: lo que pisa el servidor
  const n = campo.nAlturas, pa = campo.pasoAlturas, nz = campo.nZonas, cz = campo.celdaZonas, L = campo.lado, e = cz / 2;
  const tope = Math.tan((PARAMETROS_BATALLA.pendiente_max_transitable * Math.PI) / 180);
  for (let j = 0, q = 0; j < nz; j++) for (let i = 0; i < nz; i++, q++) {
    const z = campo.zonas[q]!;
    if (z === ZONA.somero || z === ZONA.honda) continue;
    const x = -L / 2 + (i + 0.5) * cz, y = -L / 2 + (j + 0.5) * cz, a = Math.min(n - 1, Math.round((x + L / 2) / pa)), b = Math.min(n - 1, Math.round((y + L / 2) / pa));
    if (campo.alturas[b * n + a] === antes[b * n + a]) continue;
    const g = Math.hypot(alturaDelCampo(campo, x + e, y) - alturaDelCampo(campo, x - e, y), alturaDelCampo(campo, x, y + e) - alturaDelCampo(campo, x, y - e)) / (2 * e);
    if (g > tope) campo.zonas[q] = ZONA.acantilado;
    else if (z === ZONA.acantilado) campo.zonas[q] = ZONA.llano;
  }
}

/** Las batallas contra un lugar del mundo (pueblos y aldeas, sus rebeliones, avanzadas y plazas) van en el campo grande, 1000 m jugables
 * (Víctor, 2026-12-15): el motor no les manda recorte y el llano de siempre era el pequeño. */
const CAMPO_GRANDE = new Set(['saqueoPueblo', 'intentoOcupacion', 'contraRebeldes', 'levantamiento', 'retoma', 'avanzada', 'asedio']);

/** El campo de la batalla: el del recorte del ticket o, sin él, el llano. Lo mismo en el servidor y en el cliente. */
export function campoDelTicket(t: BattleTicket): Campo {
  const c = t.contextoEstrategico?.tipo, real = recorteDelTicket(t), plaza = planoDePlaza(t);
  // la plaza con su foto entera (`visita`) y su recorte, en su sitio del mundo y con su norte, como en la visita
  const enSuSitio = !!(plaza?.visita && real);
  let r = real ? (enSuSitio ? alSitioDeLaPlaza(real, plaza!) : real) : recorteLlano(puntoDelContexto(t) ?? { x: 0, y: 0 }, CAMPO_GRANDE.has(c?.case ?? ''));
  const pueblo = c?.value && 'pueblo' in c.value ? c.value.pueblo : undefined, id = c?.value && 'puebloId' in c.value ? (c.value.puebloId ?? '') : '';
  // en una aldea con su planta, las placas fuera de ella, con holgura, y el campo llano debajo (`aldea.ts`)
  // en una avanzada, las placas, las de su plano, y el campo, el suyo, con su cerro (`fuerte.ts`); en un campamento de bandidos con escena, las
  // placas, las de su plano, y el campo, el suyo (`bandidos.ts`): sin acantilados, que pone `alzarBandidos` tras suavizarlo, y con agua bajo el
  // plano o un río propio, el mismo sitio sin agua
  // en el asalto a una plaza, las placas, las de su plano (`plaza.ts`), sobre su terreno (`asentarPlaza`) o, sin él, el llano
  const etapa = etapaDePlano(t), bandidos = etapa ? null : escenaDeBandidos(t);
  const d = etapa ? distanciaDePlano(etapa) : bandidos ? distanciaDeBandidos(bandidos) : plaza ? distanciaDePlaza(plaza) : pueblo ? distanciaDeArranque(pueblo, id) : null;
  // el lado jugable del campo grande, el que deja el recorte (con el anillo de alrededor): 1000 m en el de siempre, más en una ciudad grande
  const lado = t.mapa.case === 'mapaReferencia' || t.mapa.case === 'mapaAsentamiento' ? (t.mapa.value.recorte?.lado ?? 0) : 0;
  const base = lado >= LADO_GRANDE ? { ...PARAMETROS_BATALLA, ...(enSuSitio && { fondo_del_valle: 0 }), lado_grande: Math.max(PARAMETROS.lado_grande, Math.round((lado / 1000) * PARAMETROS.escala_campo - 2 * PARAMETROS.anillo_fondo)) } : PARAMETROS_BATALLA;
  const parametros = c?.case === 'caravana' ? PARAMETROS_CARAVANA : d ? { ...base, distancia_pequena: d, distancia_grande: d, ...(bandidos && { pendiente_max_transitable: 90 }) } : base;
  // en la plaza, sus placas, las del plano (con el atacante delante de la principal), puestas
  const fijasDe = (f: Plaza, frente?: Frente) => {
    const { atacante: A, defensor: D } = f.placas, m = centroDeCampo(f);
    return { atacante: { x: A.x - m.x, y: A.y - m.y }, defensor: { x: D.x - m.x, y: D.y - m.y }, ...(frente && { frente }) };
  };
  const sinAgua = () => { const seco = { ...r.recorte.agua, datos: new Float32Array(r.recorte.agua.datos.length) }; return generarCampo({ ...r.recorte, agua: seco, mar: seco, rios: [] }, r.procedencias, parametros); };
  let campo = bandidos?.rio ? sinAgua() : generarCampo(r.recorte, r.procedencias, parametros, false, enSuSitio ? fijasDe(plaza!) : undefined);
  if (bandidos && aguaBajoElPlano(campo, bandidos)) campo = sinAgua();
  // la plaza, en su sitio y sin girar, asentada; y, sobre ese terreno, el
  // atacante delante de la puerta que caiga en tierra (`frenteDePlaza`): si no es la principal, el campo otra vez, centrado entre sus placas
  if (enSuSitio) {
    asentarPlaza(campo, t);
    const m = centroDeCampo(plaza!), elegido = frenteDePlaza(campo, t, plaza!, { x: -m.x, y: -m.y });
    if (elegido && elegido.plano !== plaza) {
      const dm = distanciaDePlaza(elegido.plano);
      r = alSitioDeLaPlaza(real!, elegido.plano);
      campo = generarCampo(r.recorte, r.procedencias, { ...parametros, distancia_pequena: dm, distancia_grande: dm }, false, fijasDe(elegido.plano, elegido.frente));
      asentarPlaza(campo, t);
    }
    // shortcut: sin puerta ni punto de tierra desde el que se llegue a ella o a dos caras del muro (o, en el interior, con la placa del atacante en
    // agua o acantilado), al llano, como sin recorte (se ve la ciudad en un llano, no la de su sitio); en la muestra de 20 sitios fundables
    // (2026-12-24), ninguno: si sale en una partida, mirar ese sitio
    if (elegido) subidasAlcanzables(campo, t);
    else {
      r = recorteLlano(puntoDelContexto(t) ?? { x: 0, y: 0 }, true);
      campo = generarCampo(r.recorte, r.procedencias, parametros);
    }
  }
  if (etapa) alzarFuerte(campo, etapa);
  else if (bandidos) alzarBandidos(campo, bandidos);
  else if (d && pueblo) aplanar(campo, pueblo, id);
  return campo;
}
