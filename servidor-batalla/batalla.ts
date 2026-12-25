// Del ticket a la batalla y de la batalla al resultado (docs/Analisis_Batallas_Bandidos.md §3.1, §3.8 y §3.9): quién manda cada bloque,
// el despliegue automático de la fase 0 y el `BattleResult` que pasa el checklist del motor (Batalla_Unity_Ciclo §8.5). En una caravana
// (§3.10.1), los carros de cada bando detrás de su placa, los círculos de llegada y un objetivo por carro en el resultado.
import { create } from '@bufbuild/protobuf';
import {
  BattleResultSchema, LadoId, MotivoSalida, RazonVictoria, SalidaBatallaSchema, TipoEstructuraOcupable,
  type BattleParticipantSnapshot, type BattleResult, type SalidaBatalla, type BattleServerAssignment, type BattleTicket, type IncorporacionBatalla, type SquadSnapshot,
} from '../src/contrato/gen/bronzeage/v1/battle_pb';
import type { Spawns } from '../src/batalla/campo/generador';
import { formacionesDe, formaDe } from '../src/batalla/formasDeTropa';
import { combateDe } from '../src/batalla/tirosDeTropa';
import { esFuerte, etapaDePlano, sitiosDeFuerte } from '../src/batalla/campo/fuerte';
import { plazaEnCampo, sitiosDePlaza } from '../src/batalla/campo/plaza';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import type { CampamentoDeBandidos } from '../src/batalla/campo/bandidos';
import { BANDERAS_POR_TIPO, type Sitio } from './banderas';
import type { Lado, Razon, Rect } from './protocolo';
import { alPisable, azarDe, bloqueada, CARROS, CATEGORIA, FORMACIONES_CABALLERIA, FORMACIONES_FALANGE, MURO_DE_ESCUDOS, VELOCIDAD_CARRO, columnasPara, fondo, frente, pisable, REGLAS, SIN_TECNOLOGIA, type Bandera, hombresDe, type Batalla, type Bloque, type Carro, type Mando, type Suministro, type Tropa } from './reglas';

/** Quién resolvió la batalla, en `BattleResult.version_servidor`. */
export const VERSION_SERVIDOR = 'bronzeage-client-batallas 0';

/** Lo que el servidor de batallas necesita de los datos de juego del motor (`GET /v1/datos`). */
export interface DatosDeBatalla {
  tropas: Tropa[];
  varianza: number;
  poderPorHeroe: number;
  porNivel: number;
  /** Los campamentos de bandidos por nivel: su poder y sus hombres. */
  bandidos: Record<string, { poder: number; unidades: number }>;
  /** El poder fijo de los rebeldes por gravedad (1 a 4), frente a un pueblo o aldea y frente a una atalaya (`ORDEN_PUBLICO.rebeldes.poder`), y el de una plaza por su nivel (`poderDePlazaPorNivel`). */
  rebeldes: { puebloOAldea: number[]; atalaya: number[]; plaza: number };
}

// shortcut: el de Orden_Publico.md del motor (25e260c), por si `/v1/datos` no trae ese documento (los datos de muestra de la mesa no lo traen); fuera cuando lo traigan siempre
const PODER_REBELDE = { puebloOAldea: [200, 250, 300, 400], atalaya: [300, 375, 450, 600], plaza: 400 };

/** El subconjunto de `/v1/datos` que usan las batallas. */
export function datosDe(json: { documentos: Record<string, Record<string, unknown>> }): DatosDeBatalla {
  const d = json.documentos, militar = d.Combate!.MILITAR as { varianzaCombate: number; poderPorHeroe: number; bonusPoderPorNivelEscuadra: number };
  return {
    // las de jabalinas como habilidad (su munición, sus lanzamientos), las que tiran aunque el motor no lo traiga y la velocidad (los carros)
    tropas: (d.Heroe_Y_Tropa!.TROPAS_RECLUTABLES as Tropa[]).map((t) => {
      const c = combateDe(t.id, t.combate), carro = CARROS.has(t.id);
      return c === t.combate && !carro ? t : { ...t, combate: c, ...(carro ? { velocidad: VELOCIDAD_CARRO } : {}) };
    }),
    varianza: militar.varianzaCombate,
    poderPorHeroe: militar.poderPorHeroe,
    porNivel: militar.bonusPoderPorNivelEscuadra,
    bandidos: (d.Generacion_Del_Mundo!.CAMPAMENTOS_BANDIDOS as { niveles: DatosDeBatalla['bandidos'] }).niveles,
    rebeldes: ((r) => ({ ...PODER_REBELDE, ...r?.poder, plaza: r?.poderDePlazaPorNivel ?? PODER_REBELDE.plaza }))(
      (d.Orden_Publico?.ORDEN_PUBLICO as { rebeldes?: { poder?: Omit<DatosDeBatalla['rebeldes'], 'plaza'>; poderDePlazaPorNivel?: number } } | undefined)?.rebeldes),
  };
}

/** Los bandos del ticket por su nombre. */
const bandoDe = (t: BattleTicket, l: Lado) => (l === 'atacante' ? t.atacante : t.defensor);

/** Los participantes de la batalla: los del ticket y los que se unieron, con su lado. */
export function participantesDe(t: BattleTicket, incorporaciones: IncorporacionBatalla[]): { lado: Lado; p: BattleParticipantSnapshot }[] {
  const del = (l: Lado) => (bandoDe(t, l)?.participantes ?? []).map((p) => ({ lado: l, p }));
  const unidos = incorporaciones.filter((i) => i.participante).map((i) => ({ lado: (i.lado === LadoId.ATACANTE ? 'atacante' : 'defensor') as Lado, p: i.participante! }));
  return [...del('atacante'), ...del('defensor'), ...unidos];
}

/** Todas las escuadras de la batalla, sin repetir y con su lado: las de los participantes, las sin héroe y las incorporadas. */
function escuadrasDe(t: BattleTicket, incorporaciones: IncorporacionBatalla[]): { lado: Lado; e: SquadSnapshot }[] {
  const vistas = new Set<string>(), v: { lado: Lado; e: SquadSnapshot }[] = [];
  const poner = (lado: Lado, e: SquadSnapshot) => {
    if (vistas.has(e.squadId)) return;
    vistas.add(e.squadId);
    v.push({ lado, e });
  };
  for (const l of ['atacante', 'defensor'] as const) {
    for (const p of bandoDe(t, l)?.participantes ?? []) for (const e of p.escuadras) poner(l, e);
    for (const e of bandoDe(t, l)?.escuadrasSinHeroe ?? []) poner(l, e);
  }
  for (const i of incorporaciones) for (const e of i.participante?.escuadras ?? []) poner(i.lado === LadoId.ATACANTE ? 'atacante' : 'defensor', e);
  return v;
}

/** Los bandidos que pone el servidor con la plantilla de su nivel (§2.1): los de un campamento atacado, cuyo defensor viene vacío, o los que saquean una
 * caravana (`saqueoCaravana`, motor del 2026-12-13), cuyo atacante viene vacío. */
function bandidosDeLaBatalla(t: BattleTicket): { lado: Lado; nivel: number } | null {
  const c = t.contextoEstrategico?.tipo;
  const vacio = (b: BattleTicket['defensor']) => !b?.participantes.length && !b?.escuadrasSinHeroe.length;
  if (c?.case === 'campamentoBandidos' && vacio(t.defensor)) return { lado: 'defensor', nivel: c.value.nivel };
  if (c?.case === 'saqueoCaravana' && vacio(t.atacante)) return { lado: 'atacante', nivel: c.value.nivel };
  return null;
}

/** Los rebeldes que pone el servidor (Víctor, 2026-12-14): los que intentan ocupar un pueblo o una atalaya (el atacante viene vacío) y los que
 * la defienden cuando se va contra ellos (el defensor viene vacío); con su gravedad y si la estructura es una atalaya. En una plaza, los que se
 * levantan (atacan) y los que la tienen tomada en una retoma (defienden), con su nivel. */
function rebeldesDeLaBatalla(t: BattleTicket): Rebeldes | null {
  const c = t.contextoEstrategico?.tipo;
  const vacio = (b: BattleTicket['defensor']) => !b?.participantes.length && !b?.escuadrasSinHeroe.length;
  if (c?.case === 'levantamiento') return vacio(t.atacante) ? { lado: 'atacante', plaza: c.value.nivelPlaza } : null;
  if (c?.case === 'retoma') return vacio(t.defensor) ? { lado: 'defensor', plaza: c.value.nivelPlaza } : null;
  if (c?.case !== 'intentoOcupacion' && c?.case !== 'contraRebeldes') return null;
  const lado: Lado = c.case === 'intentoOcupacion' ? 'atacante' : 'defensor';
  return vacio(bandoDe(t, lado)) ? { lado, gravedad: c.value.gravedad, atalaya: c.value.tipo === TipoEstructuraOcupable.ESTRUCTURA_ATALAYA } : null;
}

/** La fuerza de los rebeldes: la de una plaza, por su nivel; la de un pueblo, una aldea o una atalaya, por su gravedad. */
type FuerzaRebelde = { plaza: number } | { gravedad: number; atalaya: boolean };
type Rebeldes = FuerzaRebelde & { lado: Lado };

/** El poder fijo de los rebeldes de la batalla. */
const poderRebelde = (datos: DatosDeBatalla, r: FuerzaRebelde) =>
  'plaza' in r ? datos.rebeldes.plaza * r.plaza : (r.atalaya ? datos.rebeldes.atalaya : datos.rebeldes.puebloOAldea)[Math.min(4, Math.max(1, r.gravedad)) - 1] ?? 0;

/** Los rebeldes de una plaza (Víctor, 2026-12-22: «una turba […] entre tier 2 y tier 1»): un tercio del poder en granjeros, leñadores y mineros a
 * partes iguales, uno en milicia y uno en honderos; detrás, los de tiro. */
const TURBA_DE_PLAZA: [string, number][] = [['granjeros', 1 / 9], ['lenadores', 1 / 9], ['mineros', 1 / 9], ['milicia_lanceros', 1 / 3], ['honderos', 1 / 3]];

/** Las escuadras de los rebeldes (Víctor, 2026-12-14: «dependiendo de la gravedad, tropas de tier más alto para llenar ese poder»): de tier
 * gravedad + 1 (2 a 5), la primera de a pie de cuerpo a cuerpo y la primera de a pie de tiro de los datos, con dos tercios del poder y uno; en
 * una plaza, la turba. En escuadras de como mucho 30. */
// shortcut: la mezcla (dos tercios cuerpo a cuerpo, un tercio de tiro, siempre las primeras de su tier) es mía; con la composición que dé Víctor
export function escuadrasRebeldes(datos: DatosDeBatalla, r: FuerzaRebelde): { tropa: Tropa; hombres: number }[] {
  const poder = poderRebelde(datos, r), apie = 'plaza' in r ? [] : datos.tropas.filter((q) => q.tier === Math.min(5, Math.max(1, r.gravedad) + 1) && q.velocidad < 60);
  const mezcla: [Tropa | undefined, number][] = 'plaza' in r
    ? TURBA_DE_PLAZA.map(([id, parte]) => [datos.tropas.find((q) => q.id === id), parte])
    : [[apie.find((q) => !q.combate.municion), 2 / 3], [apie.find((q) => q.combate.municion), 1 / 3]];
  return mezcla.flatMap(([tropa, parte]) => {
    if (!tropa) return [];
    const hombres = Math.max(1, Math.round((poder * parte) / tropa.poderBase)), n = Math.ceil(hombres / 30);
    return Array.from({ length: n }, (_, k) => ({ tropa, hombres: Math.floor(hombres / n) + (k < hombres % n ? 1 : 0) }));
  });
}

/** ¿Se juegan carros? Una batalla de caravana y el saqueo de una, que se juega igual pero sin empate ni rendición (motor del 2026-12-13). */
const conCarros = (t: BattleTicket): boolean => t.contextoEstrategico?.tipo.case === 'caravana' || t.contextoEstrategico?.tipo.case === 'saqueoCaravana';

/** Los carros de una batalla de caravana o del saqueo de una, con el bando de su caravana (`CaravanaEnJuego.lado`), en el orden del ticket; fuera de ellas,
 * ninguno. Un ticket de caravana sin `caravanas` (anterior al contrato 0.56) trae una sola, la del defensor. */
export function carrosDelTicket(t: BattleTicket): { id: string; lado: Lado }[] {
  const c = t.contextoEstrategico?.tipo;
  if (c?.case !== 'caravana' && c?.case !== 'saqueoCaravana') return [];
  const caravanas = c.case === 'saqueoCaravana' || c.value.caravanas.length ? c.value.caravanas : [{ carros: c.value.carros, lado: LadoId.DEFENSOR }];
  return caravanas.flatMap((k) => k.carros.map((x) => ({ id: x.carroId, lado: (k.lado === LadoId.ATACANTE ? 'atacante' : 'defensor') as Lado })));
}

const TROPA_BANDIDOS = 'milicia_lanceros';
/** Los bloques de bandidos de cada nivel, [tropa, hombres]: de 1 a 3, milicia de 10, 15 y 20 hombres (§3.8, decisión 11); el 4 y el 5, los del
 * anexo B.8 del diseño del motor. */
const PLANTILLA_BANDIDOS: Record<number, [string, number][]> = {
  1: [[TROPA_BANDIDOS, 10]], 2: [[TROPA_BANDIDOS, 15], [TROPA_BANDIDOS, 15]], 3: [[TROPA_BANDIDOS, 20], [TROPA_BANDIDOS, 20], [TROPA_BANDIDOS, 20]],
  4: [['lanceros_mimbre', 25], ['lanceros_mimbre', 25], ['honderos', 18]],
  5: [['espadachines_bronce', 18], ['espadachines_bronce', 18], ['lanceros_mimbre', 25], ['honderos', 10]],
};
/** La bandera (u hoguera) `n` de la escena. */
const banderaDe = (E: CampamentoDeBandidos['escena'], n: number) => (E.hogueras ? `hoguera-${n + 1}` : `defensor-${E.banderas![n]![0]}`);

/** Los grupos de un campamento de bandidos con escena, cada uno en su sitio del plano y vigilando (`vigilar`, ia.ts); el que huye no se rehace.
 * Detrás, los de sus oleadas, que salen ya alertados (`sale` a los 0 s) y van andando hasta tener a alguien cerca. */
function gruposDeBandidos(c: CampamentoDeBandidos, datos: DatosDeBatalla, azar: () => number): Bloque[] {
  const o = c.escena.oleada, sale = o?.sale ?? c.escena.hogueras?.[0]?.sale;
  const oleadas = o ? Array.from({ length: o.max }, () => ({ tropa: o.tropa, hombres: o.hombres, en: sale!, rumbo: 0, frente: 0, espalda: 0, sale: 0 })) : [];
  return [...c.escena.grupos, ...oleadas].map((g: CampamentoDeBandidos['escena']['grupos'][number], i) => {
    const tropa = datos.tropas.find((q) => q.id === g.tropa)!, formacion = g.forma ?? (formaDe(tropa.id, 'reposo') ? 'reposo' : 'linea'), p = c.en(g.en), rumbo = g.rumbo + c.giro;
    return {
      id: `bandidos-${i + 1}`, squadId: null, lado: 'defensor', nombre: tropa.nombre, mando: { ia: 'defensor' }, tropa, nivel: 1, ...p, rumbo,
      // el caudillo: su aura y, si huye, el golpe a los suyos, como un héroe
      ...(i === c.escena.caudillo ? { heroe: 'caudillo', nombre: 'El caudillo' } : {}),
      columnas: columnasPara(tropa.id, formacion, g.hombres, tropa.tier), formacion, permitidas: formacionesDe(tropa.id, SIN_TECNOLOGIA), soldados: g.hombres, iniciales: g.hombres, herida: 0, moral: 100, moralInicial: 100,
      estado: 'firme', rehecho: true, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
      vigia: {
        frente: g.frente, espalda: g.espalda, ...(g.guarda ? { guarda: g.guarda } : {}), puesto: { ...p }, rumbo, alerta: false,
        ...(g.oculto ? { oculto: true, ...(c.trampa ? { trampa: c.trampa } : {}) } : {}), ...(g.carro !== undefined ? { escolta: `huye-${g.carro + 1}` } : {}),
        // la patrulla, de ida y vuelta: a, b, c, b, a…
        ...(g.oye !== undefined ? { oye: g.oye } : {}), ...(g.patrulla ? { patrulla: [...g.patrulla, ...g.patrulla.slice(1, -1).reverse()].map(c.en) } : {}), ...(g.ruta ? { ruta: g.ruta.map(c.en) } : {}),
        ...(g.sale !== undefined ? { sale: g.sale } : {}), ...(g.sigue !== undefined ? { sigue: `bandidos-${g.sigue + 1}` } : {}),
        ...(g.puesto !== undefined ? { bandera: banderaDe(c.escena, g.puesto) } : {}), ...(g.forma ? { fija: true } : {}),
      },
    };
  });
}

/** 60 s para desplegar a mano (o hasta que todos digan «listo»), empezando en línea delante de la placa, y la duración del ticket menos 5
 * min de margen (§3.1). */
export const PREPARACION_S = 60;
const MARGEN_S = 300;
const HUECO = 4;
const DELANTE = 10;
/** Quien se une en los últimos 30 s no se despliega (§3.8); el que sí, a 15 m del borde de su bando. */
const UNIRSE_HASTA_S = 30;
const DEL_BORDE = 15;

/** Los bloques de las escuadras y los héroes del ticket y de `incorporaciones` que aún no están en `ya`, por lado y sin desplegar: quién
 * los manda, con el héroe en su primera escuadra o, si no tiene soldados, en un bloque mínimo. */
function bloquesNuevos(t: BattleTicket, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla, azar: () => number, ya: Bloque[]): Record<Lado, Bloque[]> {
  const tropa = (id: string) => {
    const x = datos.tropas.find((q) => q.id === id);
    if (!x) throw new Error(`la tropa «${id}» no está en los datos de juego`);
    return x;
  };
  const participantes = participantesDe(t, incorporaciones), heroes = new Map(participantes.map(({ p }) => [p.heroeId, p]));
  const porLado: Record<Lado, Bloque[]> = { atacante: [], defensor: [] };
  const bloque = (lado: Lado, id: string, squadId: string | null, tropaId: string, n: number, nivel: number, moral: number, mando: Mando, formacion: string, permitidas: string[], de: string | undefined): void => {
    if (n <= 0) return;
    const tr = tropa(tropaId);
    // una tropa con formaciones propias (`src/batalla/formasDeTropa.ts`) solo toma las suyas, y la que no es suya pasa a su reposo
    if (formaDe(tropaId, 'reposo')) {
      const suyas = formacionesDe(tropaId, permitidas);
      permitidas = suyas.length ? suyas : ['reposo'];
      if (!permitidas.includes(formacion)) formacion = permitidas.includes('reposo') ? 'reposo' : permitidas[0]!;
    }
    // la caballería y los carros: solo dispersa, compacta y cuña, la traiga o no su tecnología (Víctor, 2026-12-20); de las demás, a compacta
    if (CATEGORIA[tropaId]) [permitidas, formacion] = [FORMACIONES_CABALLERIA, FORMACIONES_CABALLERIA.includes(formacion) ? formacion : 'compacta'];
    // los falangitas: solo dispersa, línea y cuadro (Víctor, 2026-12-20); de las demás, a línea. El cuadro es solo suyo: las demás, aunque su
    // tecnología lo traiga, no lo toman (antes formaba como la línea y no salía en la barra)
    if (tropaId === 'falangitas') [permitidas, formacion] = [FORMACIONES_FALANGE, FORMACIONES_FALANGE.includes(formacion) ? formacion : 'linea'];
    else if (permitidas.includes('cuadro')) [permitidas, formacion] = [permitidas.filter((f) => f !== 'cuadro'), formacion === 'cuadro' ? 'linea' : formacion];
    // sin testudo ni columna para nadie, y la cuña solo para la caballería y los carros (Víctor, 2026-12-21), aunque su tecnología los traiga
    const fuera = CATEGORIA[tropaId] ? ['testudo', 'columna'] : ['testudo', 'columna', 'cuna'];
    if (permitidas.some((f) => fuera.includes(f))) [permitidas, formacion] = [permitidas.filter((f) => !fuera.includes(f)), fuera.includes(formacion) ? 'linea' : formacion];
    // el muro de escudos, solo las de escudo mediano o grande (`MURO_DE_ESCUDOS`)
    if (!MURO_DE_ESCUDOS.has(tropaId) && permitidas.includes('muro_escudos')) [permitidas, formacion] = [permitidas.filter((f) => f !== 'muro_escudos'), formacion === 'muro_escudos' ? 'linea' : formacion];
    porLado[lado].push({
      id, squadId, lado, nombre: tr.nombre, mando, tropa: tr, nivel, de, x: 0, y: 0, rumbo: 0, columnas: columnasPara(tropaId, formacion, n, tr.tier), formacion, permitidas, soldados: n, iniciales: n, herida: 0,
      moral, moralInicial: moral, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
    });
  };
  const conHeroe = new Set(ya.flatMap((b) => (b.heroe ? [b.heroe] : []))), desplegadas = new Set(ya.map((b) => b.squadId));
  for (const { lado, e } of escuadrasDe(t, incorporaciones)) {
    if (desplegadas.has(e.squadId)) continue;
    const p = e.heroeId ? heroes.get(e.heroeId) : undefined;
    // un mercenario de Séquito lo manda su comandante si es un humano de su bando en la batalla; si no, la IA (§3.8)
    const comandante = p?.comandanteId ? heroes.get(p.comandanteId) : undefined;
    const delComandante = comandante && !comandante.esBot && participantes.some((x) => x.p === comandante && x.lado === lado);
    const mando: Mando = p && !p.esBot ? { humano: p.heroeId } : delComandante ? { humano: comandante.heroeId } : { ia: lado };
    const moral = Number(e.moral) > 0 ? Math.min(100, Number(e.moral)) : 100;
    const permitidas = e.formacionesPermitidas.length ? e.formacionesPermitidas : SIN_TECNOLOGIA;
    bloque(lado, e.squadId, e.squadId, e.tropaId, e.efectivosAutorizados, e.nivel, moral, mando, permitidas.includes(e.formacion) ? e.formacion : permitidas[0]!, permitidas, e.heroeId || undefined);
    // el héroe va con su primera escuadra (§3.7)
    const b = porLado[lado].at(-1);
    if (p && b?.squadId === e.squadId && !conHeroe.has(p.heroeId)) {
      b.heroe = p.heroeId;
      conHeroe.add(p.heroeId);
    }
  }
  // el héroe humano sin soldados vivos en su columna entra como un bloque mínimo, sin fuerza, que solo puede retirarse (§3.7): él solo
  for (const { lado, p } of participantes) {
    if (p.esBot || conHeroe.has(p.heroeId)) continue;
    bloque(lado, `heroe-${p.heroeId}`, null, p.escuadras[0]?.tropaId ?? TROPA_BANDIDOS, 1, 0, 100, { humano: p.heroeId }, 'linea', SIN_TECNOLOGIA, p.heroeId);
    const b = porLado[lado].at(-1)!;
    [b.heroe, b.sinFuerza, b.nombre] = [p.heroeId, true, p.heroe?.displayName || 'Héroe'];
    conHeroe.add(p.heroeId);
  }
  return porLado;
}

/** La batalla del ticket, con cada bloque desplegado en línea delante de la placa de su bando, en el orden del ticket. */
export function crearBatalla(t: BattleTicket, datos: DatosDeBatalla, spawns: Spawns, jugable: number): Batalla {
  const azar = azarDe(t.battleId), porLado = bloquesNuevos(t, [], datos, azar, []);
  // en un campamento de bandidos con escena, su plano (`bandidos.ts`): sin pueblo, con sus grupos, su suministro, su bandera y sus carros
  const trazado = trazadoDelTicket(t, spawns), merodeadores = trazado?.bandidos, pueblo = merodeadores ? null : trazado;
  const bandidos = bandidosDeLaBatalla(t);
  (merodeadores ? [] : PLANTILLA_BANDIDOS[bandidos?.nivel ?? 0] ?? []).forEach(([id, n], i) => {
    const lado = bandidos!.lado, tropa = datos.tropas.find((q) => q.id === id)!;
    porLado[lado].push({
      id: `bandidos-${i + 1}`, squadId: null, lado, nombre: 'Bandidos', mando: { ia: lado }, tropa, nivel: 1, x: 0, y: 0, rumbo: 0,
      columnas: columnasPara(tropa.id, 'linea', n), formacion: 'linea', permitidas: SIN_TECNOLOGIA, soldados: n, iniciales: n, herida: 0, moral: 100, moralInicial: 100,
      estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
    });
  });
  const rebeldes = rebeldesDeLaBatalla(t);
  (rebeldes ? escuadrasRebeldes(datos, rebeldes) : []).forEach(({ tropa: tr, hombres }, i) => {
    const lado = rebeldes!.lado, formacion = formaDe(tr.id, 'reposo') ? 'reposo' : 'linea';
    porLado[lado].push({
      id: `rebeldes-${i + 1}`, squadId: null, lado, nombre: 'Rebeldes', mando: { ia: lado }, tropa: tr, nivel: 1, x: 0, y: 0, rumbo: 0,
      columnas: columnasPara(tr.id, formacion, hombres, tr.tier), formacion, permitidas: SIN_TECNOLOGIA, soldados: hombres, iniciales: hombres, herida: 0, moral: 100, moralInicial: 100,
      estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
    });
  });

  // en línea, delante de la placa, mirando al otro bando (el eje va del defensor al atacante); la turba de una plaza, en filas del ancho de la
  // zona de despliegue, hacia atrás
  for (const lado of ['atacante', 'defensor'] as const) {
    const placa = spawns[lado], f = lado === 'atacante' ? { x: -spawns.eje.x, y: -spawns.eje.y } : spawns.eje, l = { x: -f.y, y: f.x };
    const tope = rebeldes?.lado === lado && 'plaza' in rebeldes ? REGLAS.despliegue.ancho : Infinity, filas: Bloque[][] = [[]];
    for (const b of porLado[lado]) {
      const fila = filas.at(-1)!;
      if (fila.length && fila.reduce((s, o) => s + frente(o) + HUECO, frente(b)) > tope) filas.push([b]);
      else fila.push(b);
    }
    let delante = DELANTE, antes = 0;
    for (const bs of filas) {
      const ancho = bs.reduce((s, b) => s + frente(b), 0) + HUECO * Math.max(0, bs.length - 1), hondo = Math.max(0, ...bs.map(fondo));
      if (antes) delante -= antes / 2 + HUECO + hondo / 2;
      let x = -ancho / 2;
      for (const b of bs) {
        const c = x + frente(b) / 2;
        b.x = placa.x + f.x * delante + l.x * c;
        b.y = placa.y + f.y * delante + l.y * c;
        b.rumbo = Math.atan2(f.y, f.x);
        x += frente(b) + HUECO;
      }
      antes = hondo;
    }
  }
  // en una avanzada, cada escuadra donde cabe en su sitio del plano (en el fuerte y la ciudadela, el defensor dentro)
  const etapa = etapaDePlano(t), plaza = pueblo?.plaza;
  if (etapa) for (const lado of ['atacante', 'defensor'] as const) {
    sitiosDeFuerte(spawns, lado, porLado[lado].map((b) => ({ frente: frente(b), fondo: fondo(b) })), [], etapa).forEach((s, i) => s && Object.assign(porLado[lado][i]!, s));
  }
  // en una plaza, el defensor dentro, lo más cerca de su base, y el atacante junto a su placa (`plaza.ts`)
  if (plaza) for (const lado of ['atacante', 'defensor'] as const) {
    sitiosDePlaza(plaza, lado, porLado[lado].map((b) => ({ frente: frente(b), fondo: fondo(b) }))).forEach((s, i) => s && Object.assign(porLado[lado][i]!, s));
  }
  const deCampamento = merodeadores ? gruposDeBandidos(merodeadores, datos, azar) : [], E = merodeadores?.escena;
  porLado.defensor.push(...deCampamento.splice(0, E?.grupos.length ?? 0));
  const norma = (q: { x: number; y: number }) => Math.hypot(q.x, q.y) || 1;
  const suministro = (id: string, de: Lado, p: { x: number; y: number }): Suministro => ({ id, x: p.x, y: p.y, de, dueno: de, progreso: 0, tomando: null, disputado: false });
  // un sitio de las tablas de banderas (`banderas.ts`) en el campo: desde la placa de su bando, hacia el enemigo y a su izquierda
  const sitio = (lado: Lado, s: Sitio) => {
    const f = lado === 'atacante' ? { x: -spawns.eje.x, y: -spawns.eje.y } : spawns.eje, placa = spawns[lado];
    return { x: placa.x + f.x * s.adelante - f.y * s.lateral, y: placa.y + f.y * s.adelante + f.x * s.lateral };
  };
  const plan = merodeadores ? undefined : BANDERAS_POR_TIPO[t.contextoEstrategico?.tipo.case ?? ''];
  // los de los complejos de los lados de la aldea y los de los espacios grandes de una plaza, de nadie al empezar: se toman como los demás
  const deNadie = (pueblo?.afueras ?? []).map((p, i) => ({ ...suministro(`afueras-${i + 1}`, i ? 'defensor' : 'atacante', p), dueno: null }));
  const suministros = merodeadores
    ? merodeadores.escena.suministros.map((q, i) => ({ ...suministro(`carro-${i + 1}`, 'atacante', merodeadores.en(q)), dueno: null }))
    : pueblo
    ? plaza ? [suministro('atacante-A', 'atacante', plaza.suministros.atacante), suministro('defensor-A', 'defensor', plaza.suministros.a), suministro('defensor-B', 'defensor', plaza.suministros.b), suministro('defensor-C', 'defensor', plaza.suministros.base), ...deNadie]
    : [suministro('atacante-A', 'atacante', pueblo.suministros.atacante), suministro('defensor-A', 'defensor', pueblo.suministros.defensor), ...deNadie]
    : plan
      ? (['atacante', 'defensor'] as const).flatMap((lado) => plan[lado].map((p, i) => suministro(`${lado}-${String.fromCharCode(65 + i)}`, lado, sitio(lado, p.suministro))))
      : [suministro('atacante', 'atacante', spawns.atacante), suministro('defensor', 'defensor', spawns.defensor)];
  // en un pueblo (Víctor, 2026-12-14): la del centro, de nadie, y la base de cada bando delante de su campamento; en la ocupación y contra los
  // rebeldes, solo la del defensor: el atacante gana con las dos
  // en el fuerte (Víctor, 2026-12-23): la X, del defensor, y su base arriba, que no se toma mientras tenga la X (`bloqueada`); la del
  // atacante, en su campamento. En la ciudadela, además, las A y B de la ciudad: la X (la C) no se toma hasta que caiga A o B, ni la base
  // hasta que caiga la C (`tras`). La atalaya, como la aldea de un saqueo: la X de nadie y las dos bases
  const delFuerte = (id: string, de: Lado, p: { x: number; y: number }, base = false, tras?: string[]): Bandera => ({ ...suministro(id, de, p), base, bloqueada: false, tras });
  // en una plaza (fase 6): la base del defensor, junto a su centro urbano, no se toma hasta que caigan la A y la B, cada una en una plaza o un
  // cruce entre una de las dos puertas principales y la base; y la del Tesoro, si lo hay, que no decide la batalla (Batalla_Unity_Ciclo.md)
  const delPueblo = (): Bandera[] => plaza ? [
    delFuerte('atacante-A', 'atacante', plaza.banderas.atacante, true),
    delFuerte('defensor-A', 'defensor', plaza.banderas.a),
    delFuerte('defensor-B', 'defensor', plaza.banderas.b),
    { ...delFuerte('defensor-C', 'defensor', plaza.banderas.base, true, ['defensor-A', 'defensor-B']), trasTodas: true },
    ...(plaza.banderas.tesoro ? [delFuerte('tesoro', 'defensor', plaza.banderas.tesoro)] : []),
  ] : esFuerte(t) ? [
    delFuerte('atacante-A', 'atacante', pueblo!.banderas.atacante, true),
    delFuerte('defensor-A', 'defensor', pueblo!.banderas.centro),
    delFuerte('defensor-B', 'defensor', pueblo!.banderas.defensor, true),
  ] : etapa === 3 ? [
    delFuerte('atacante-A', 'atacante', pueblo!.banderas.atacante, true),
    ...pueblo!.banderas.otras!.map((p, i) => delFuerte(`defensor-${'AB'[i]}`, 'defensor', p)),
    delFuerte('defensor-C', 'defensor', pueblo!.banderas.centro, false, ['defensor-A', 'defensor-B']),
    delFuerte('defensor-D', 'defensor', pueblo!.banderas.defensor, true, ['defensor-C']),
  ] : [
    { ...suministro('centro', 'defensor', pueblo!.banderas.centro), dueno: null, base: false, bloqueada: false, centro: true },
    ...(t.contextoEstrategico?.tipo.case === 'saqueoPueblo' || etapa === 1 ? ['atacante', 'defensor'] as const : ['defensor'] as const)
      .map((lado) => ({ ...suministro(`${lado}-base`, lado, pueblo!.banderas[lado]), base: true, bloqueada: false })),
  ];
  const bandera = merodeadores?.escena.bandera;
  // las de la fortaleza (la última, su base) y las hogueras
  const deEscena: Bandera[] = [
    ...(E?.banderas ?? []).map(([, x, y], i, todas) => ({ ...suministro(banderaDe(E!, i), 'defensor', merodeadores!.en([x, y])), base: i === todas.length - 1, bloqueada: false })),
    ...(E?.hogueras ?? []).map((h, i) => ({ ...suministro(banderaDe(E!, i), 'defensor', merodeadores!.en(h.en)), base: false, bloqueada: false, toma: 100 / 15, hoguera: true })),
  ];
  const banderas: Bandera[] | undefined = bandera ? [{ ...suministro('defensor-base', 'defensor', merodeadores!.en(bandera)), base: true, bloqueada: false, toma: 100 / 30 }]
    : deEscena.length ? deEscena : pueblo ? delPueblo() : plan && (['atacante', 'defensor'] as const).flatMap((lado) => plan[lado].map((p, i, todas) => ({
    ...suministro(`${lado}-${String.fromCharCode(65 + i)}`, lado, sitio(lado, p.bandera)), dueno: lado, base: i === todas.length - 1, bloqueada: false,
  })));
  // ya en la preparación, la base del defensor se ve bloqueada
  for (const f of banderas ?? []) f.bloqueada = bloqueada(banderas!, f);
  const huida = {
    atacante: { x: spawns.atacante.x / norma(spawns.atacante), y: spawns.atacante.y / norma(spawns.atacante) },
    defensor: merodeadores?.huida ?? { x: spawns.defensor.x / norma(spawns.defensor), y: spawns.defensor.y / norma(spawns.defensor) },
  };
  // en una caravana, los carros de cada bando en la zona de arranque (40 × 20 m, filas de 8 a 5 m, 20 m detrás de su placa) y el círculo de
  // llegada a 40 m del borde de su bando (§3.10.1, apartados 5 y 8)
  // (si caen en agua honda o en un acantilado, `alSeco` los acerca a su placa al abrir la sala, cuando ya se sabe qué se pisa)
  const enJuego = carrosDelTicket(t), arranques: Partial<Record<Lado, Rect>> = {};
  // los de los bandidos, por su camino hasta la salida; el robado al atacante, hasta casa
  const carros: Carro[] = (merodeadores?.carros ?? []).map((c, i) => ({
    id: `huye-${i + 1}`, ...c.en, de: merodeadores!.casa ? 'atacante' : 'defensor', dueno: 'defensor', progreso: 0, tomando: null, disputado: false, destino: null, movidoPor: null, asegurando: 0, asegurado: null, huye: c.huye.map((p) => ({ ...p })),
  }));
  for (const lado of ['atacante', 'defensor'] as const) {
    const suyos = enJuego.filter((c) => c.lado === lado), h = huida[lado], l = { x: -h.y, y: h.x }, placa = spawns[lado];
    suyos.forEach(({ id }, k) => {
      const fila = Math.floor(k / 8), enFila = Math.min(8, suyos.length - fila * 8), lat = (k % 8 - (enFila - 1) / 2) * 5, fondo = 15 + fila * 10;
      carros.push({ id, x: placa.x + h.x * fondo + l.x * lat, y: placa.y + h.y * fondo + l.y * lat, de: lado, dueno: lado, progreso: 0, tomando: null, disputado: false, destino: null, movidoPor: null, asegurando: 0, asegurado: null });
    });
    // el rectángulo que los encierra, con 5 m de margen alrededor (cada carro ocupa unos 2 × 7 m con su buey)
    if (!suyos.length) continue;
    const filas = Math.ceil(suyos.length / 8), centro = 15 + (filas - 1) * 5;
    arranques[lado] = { x: placa.x + h.x * centro, y: placa.y + h.y * centro, eje: h, ancho: (Math.min(8, suyos.length) - 1) * 5 + 10, fondo: (filas - 1) * 10 + 10 };
  }
  // en un pueblo, nadie se despliega en su campamento ni encima de su empalizada (Víctor, 2026-12-21: «solo fuera»): la zona acaba por detrás
  // donde empieza el campamento (su centro menos medio lado, a lo largo de la huida); por delante, igual que siempre
  const despliegue = (lado: Lado): Rect => {
    const h = huida[lado], placa = spawns[lado], cm = pueblo!.campamentos[lado], { ancho, fondo } = REGLAS.despliegue;
    const atras = Math.min(fondo / 2, (cm.centro.x - placa.x) * h.x + (cm.centro.y - placa.y) * h.y - cm.lado / 2), c = (atras - fondo / 2) / 2;
    return { x: placa.x + h.x * c, y: placa.y + h.y * c, eje: h, ancho, fondo: fondo / 2 + atras };
  };
  const borde = jugable / 2 - REGLAS.carro.delBorde;
  return {
    bloques: [...porLado.atacante, ...porLado.defensor],
    // sin banderas, uno en cada placa; con ellas, los de su tabla
    suministros,
    ...(banderas ? { banderas } : {}),
    t: 0,
    jugable,
    duracion: Math.max(60, (t.reglas?.duracionMaximaSegundos ?? 900) - MARGEN_S),
    huida,
    ...(merodeadores ? { despliegues: { atacante: merodeadores.despliegue, defensor: { ...spawns.defensor, eje: huida.defensor, ...REGLAS.despliegue } } } : {}),
    ...(merodeadores?.carros.length ? { carros } : {}),
    ...(merodeadores ? { centro: merodeadores.en(merodeadores.escena.centro), ...(merodeadores.casa ? { casa: merodeadores.casa } : {}) } : {}),
    // con hogueras, el caudillo no gana la batalla si huye
    ...(E?.caudillo !== undefined && !E.hogueras ? { caudillo: `bandidos-${E.caudillo + 1}` } : {}),
    ...(E?.oleada ? { oleada: {
      reserva: deCampamento, cada: E.oleada.cada,
      salidas: E.hogueras ? E.hogueras.map((h, i) => ({ en: merodeadores!.en(h.sale), si: [banderaDe(E, i)] })) : [{ en: merodeadores!.en(E.oleada.sale!), si: deEscena.filter((f) => !f.base).map((f) => f.id) }],
    } } : {}),
    ...(pueblo ? { despliegues: { atacante: despliegue('atacante'), defensor: despliegue('defensor') } } : {}),
    ...(conCarros(t) ? {
      ...(t.contextoEstrategico?.tipo.case === 'saqueoCaravana' ? { saqueo: true } : {}),
      carros,
      arranques,
      llegadas: { atacante: { x: huida.atacante.x * borde, y: huida.atacante.y * borde }, defensor: { x: huida.defensor.x * borde, y: huida.defensor.y * borde } },
    } : {}),
  };
}

/** Los carros, las banderas, los suministros y el círculo de llegada que caen en agua honda o en un acantilado se acercan a la placa de su bando (que
 * siempre se pisa) de 2 en 2 m hasta dar con suelo que se pise; los grupos de un campamento de bandidos, al centro de su plano. */
export function alSeco(batalla: Batalla, spawns: Spawns): void {
  const acercar = (p: { x: number; y: number }, placa: { x: number; y: number }) => alPisable(batalla, p, placa);
  for (const c of batalla.carros ?? []) acercar(c, spawns[c.dueno]);
  for (const p of [...(batalla.suministros ?? []), ...(batalla.banderas ?? [])]) acercar(p, spawns[p.de]);
  for (const lado of ['atacante', 'defensor'] as const) if (batalla.llegadas) acercar(batalla.llegadas[lado], spawns[lado]);
  for (const b of batalla.bloques) if (b.vigia) [b.vigia.puesto.x, b.vigia.puesto.y] = (acercar(b, batalla.centro!), [b.x, b.y]);
  for (const b of batalla.bloques) atrasDeLoQueNoSePisa(batalla, b);
}

/** En un campamento de bandidos con escena, una escuadra del atacante con algún hombre donde no se pisa (una roca en su zona de despliegue)
 * retrocede de 2 en 2 m, contra la mira del despliegue, hasta que caben todos. */
function atrasDeLoQueNoSePisa(batalla: Batalla, b: Bloque): void {
  const atras = batalla.despliegues?.atacante.eje;
  if (!batalla.centro || b.lado !== 'atacante' || !atras) return;
  for (let k = 0; k < 100 && hombresDe(b).some((h) => !pisable(batalla, h)); k++) for (const p of [b, ...(b.hombres ?? [])]) [p.x, p.y] = [p.x + atras.x * 2, p.y + atras.y * 2];
}

/** Despliega lo que trae la última incorporación (§3.8): sus bloques entran en línea a 15 m del borde de su bando (en una caravana, en su
 * círculo de llegada, §3.10.1), mirando al centro. Si aún no ha empezado (`placas`, Víctor 2026-12-15), entran junto a los de su bando:
 * en la misma línea delante de su placa, a la derecha del último, y se despliegan como los demás. En los
 * últimos 30 s no se despliega: sus escuadras salen enteras y sin desplegar. En el fuerte, en su sitio del plano (`spawns`, las placas de la
 * batalla). Devuelve los bloques nuevos. */
export function incorporar(batalla: Batalla, t: BattleTicket, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla, placas?: Spawns, spawns = placas): Bloque[] {
  if (batalla.duracion - batalla.t < UNIRSE_HASTA_S) return [];
  const porLado = bloquesNuevos(t, incorporaciones, datos, azarDe(`${t.battleId}-${incorporaciones.length}`), batalla.bloques);
  for (const lado of ['atacante', 'defensor'] as const) {
    if (placas) {
      // shortcut: con muchos que se unen la línea puede salirse de la zona de despliegue (200 m) y su dueño la mete a mano; si pasa, una segunda fila
      const placa = placas[lado], f = lado === 'atacante' ? { x: -placas.eje.x, y: -placas.eje.y } : placas.eje, l = { x: -f.y, y: f.x };
      const suyos = batalla.bloques.filter((b) => b.lado === lado);
      let x = suyos.length ? Math.max(...suyos.map((b) => (b.x - placa.x) * l.x + (b.y - placa.y) * l.y + frente(b) / 2)) + HUECO : 0;
      for (const b of porLado[lado]) {
        const c = x + frente(b) / 2;
        [b.x, b.y, b.rumbo] = [placa.x + f.x * DELANTE + l.x * c, placa.y + f.y * DELANTE + l.y * c, Math.atan2(f.y, f.x)];
        x += frente(b) + HUECO;
      }
      continue;
    }
    const h = batalla.huida[lado], d = batalla.jugable / 2 - (batalla.llegadas ? REGLAS.carro.delBorde : DEL_BORDE), l = { x: -h.y, y: h.x }, bs = porLado[lado];
    let x = -(bs.reduce((s, b) => s + frente(b), 0) + HUECO * Math.max(0, bs.length - 1)) / 2;
    for (const b of bs) {
      const c = x + frente(b) / 2;
      [b.x, b.y, b.rumbo] = [h.x * d + l.x * c, h.y * d + l.y * c, Math.atan2(-h.y, -h.x)];
      x += frente(b) + HUECO;
    }
  }
  // en una avanzada, en su sitio del plano, sin pisar a los que ya están; empezada la batalla, el atacante sigue entrando por su borde
  const etapa = etapaDePlano(t);
  const plaza = spawns && plazaEnCampo(t, spawns);
  if (etapa || plaza) for (const lado of placas ? (['atacante', 'defensor'] as const) : (['defensor'] as const)) {
    const ya = batalla.bloques.filter((b) => b.estado !== 'fuera' && b.estado !== 'muerto').map((b) => ({ x: b.x, y: b.y, rumbo: b.rumbo, frente: frente(b), fondo: fondo(b) }));
    const medidas = porLado[lado].map((b) => ({ frente: frente(b), fondo: fondo(b) }));
    if (spawns) (plaza ? sitiosDePlaza(plaza, lado, medidas, ya) : sitiosDeFuerte(spawns, lado, medidas, ya, etapa)).forEach((s, i) => s && Object.assign(porLado[lado][i]!, s));
  }
  const nuevos = [...porLado.atacante, ...porLado.defensor];
  for (const b of nuevos) atrasDeLoQueNoSePisa(batalla, b);
  batalla.bloques.push(...nuevos);
  return nuevos;
}

/** Las bajas de cada escuadra: el bloque si se desplegó; si no (sin hombres o llegó en los últimos 30 s), entera y sin desplegar. */
export function bajasPorEscuadra(
  t: BattleTicket, incorporaciones: IncorporacionBatalla[], batalla: Batalla, salidos: ReadonlySet<string> = new Set(),
): { squadId: string; desplegados: number; supervivientes: number; muertos: number }[] {
  // las de quien ya salió se cerraron con su salida: el motor no las quiere en el resultado
  const cerradas = new Set(participantesDe(t, incorporaciones).filter(({ p }) => salidos.has(p.heroeId)).flatMap(({ p }) => p.escuadras.map((e) => e.squadId)));
  return escuadrasDe(t, incorporaciones).filter(({ e }) => !cerradas.has(e.squadId)).map(({ e }) => {
    const b = batalla.bloques.find((x) => x.squadId === e.squadId);
    if (!b) return { squadId: e.squadId, desplegados: 0, supervivientes: e.efectivosAutorizados, muertos: 0 };
    const muertos = b.iniciales - b.soldados;
    return { squadId: e.squadId, desplegados: b.iniciales, supervivientes: e.efectivosAutorizados - muertos, muertos };
  });
}

/** Las escuadras de `heroe` (las suyas, no las de sus mercenarios) con sus bajas hasta ahora: lo que lleva su salida (§8.4). */
export function escuadrasDeLaSalida(t: BattleTicket, incorporaciones: IncorporacionBatalla[], batalla: Batalla, heroe: string): { squadId: string; supervivientes: number; muertos: number }[] {
  const suyas = new Set(participantesDe(t, incorporaciones).find(({ p }) => p.heroeId === heroe)?.p.escuadras.map((e) => e.squadId));
  return bajasPorEscuadra(t, incorporaciones, batalla).filter((e) => suyas.has(e.squadId)).map(({ squadId, supervivientes, muertos }) => ({ squadId, supervivientes, muertos }));
}

/** Una batalla que se perdió (el servidor de batallas cayó): cada héroe sale como desconectado, sin derrota y con sus escuadras enteras. El
 * motor los suelta en el acto, sin bajas ni heridas, y la batalla se queda en «fallida» al vencer su plazo. */
export function salidasSinCastigo(t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[]): SalidaBatalla[] {
  return participantesDe(t, incorporaciones).map(({ p }) => create(SalidaBatallaSchema, {
    schemaVersion: 1, battleId: t.battleId, ticketRevision: t.ticketRevision, intentoAsignacionId: a.intentoAsignacionId,
    heroeId: p.heroeId, motivo: MotivoSalida.SALIDA_DESCONEXION, derrotado: false,
    escuadras: p.escuadras.map((e) => ({ squadId: e.squadId, supervivientes: e.efectivosAutorizados, muertos: 0 })),
  }));
}

const RAZON = { aniquilacion: RazonVictoria.ANIQUILACION, tiempo_agotado: RazonVictoria.TIEMPO_AGOTADO, rendicion: RazonVictoria.RENDICION, todos_asegurados: RazonVictoria.TODOS_ASEGURADOS, bandera_base: RazonVictoria.OBJETIVOS_CAPTURADOS,
  // el motor solo tiene cinco: los carros de los bandidos tomados, como la bandera; escapados, como el tiempo
  carros_tomados: RazonVictoria.OBJETIVOS_CAPTURADOS, carros_escapados: RazonVictoria.TIEMPO_AGOTADO, caudillo: RazonVictoria.OBJETIVOS_CAPTURADOS, hogueras: RazonVictoria.OBJETIVOS_CAPTURADOS };
const LADO = { atacante: LadoId.ATACANTE, defensor: LadoId.DEFENSOR };

/** Los objetivos del resultado: los carros y, en una plaza, la bandera del Tesoro como el objetivo `tesoro`, con quien la tiene (Batalla_Unity_Ciclo.md). */
export function objetivosDe(batalla: Batalla, carros: { id: string; lado: Lado }[]): { id: string; lado: Lado }[] {
  const tesoro = batalla.banderas?.find((f) => f.id === 'tesoro');
  return tesoro?.dueno ? [...carros, { id: 'tesoro', lado: tesoro.dueno }] : carros;
}

/** El `BattleResult` que entiende el motor: todas las escuadras, todos los héroes que siguen dentro y, en una caravana, un objetivo por carro
 * con el bando que se lo queda. Sin `ganador`, empate: nadie sale derrotado. */
export function resultadoDe(
  t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[],
  ganador: Lado | null, razon: Razon, escuadras: { squadId: string; desplegados: number; supervivientes: number; muertos: number }[],
  inicioMs: number, finMs: number, version: string, carros: { id: string; lado: Lado }[], salidos: ReadonlySet<string> = new Set(),
): BattleResult {
  return create(BattleResultSchema, {
    schemaVersion: 1,
    battleId: t.battleId,
    resultId: `res-${t.battleId}-${a.intentoAsignacionId}`,
    ticketRevision: t.ticketRevision,
    intentoAsignacionId: a.intentoAsignacionId,
    inicioMs: BigInt(inicioMs),
    finMs: BigInt(finMs),
    ganador: ganador ? LADO[ganador] : LadoId.LADO_NO_ESPECIFICADO,
    empate: !ganador,
    razon: RAZON[razon],
    objetivos: carros.map((c) => ({ objetivoId: c.id, capturadoPor: LADO[c.lado] })),
    porEscuadra: escuadras.map((e) => ({ squadId: e.squadId, desplegados: e.desplegados, supervivientesAlCierre: e.supervivientes, muertos: e.muertos })),
    porHeroe: participantesDe(t, incorporaciones).filter(({ p }) => !salidos.has(p.heroeId)).map(({ lado, p }) => ({ heroeId: p.heroeId, participo: true, sobrevivioAlCierre: true, derrotado: !!ganador && lado !== ganador })),
    versionServidor: version,
  });
}

/** Las batallas sin ningún humano, con números (§3.11): el poder de cada bando, una tirada `poder × (1 ± varianza)` cada uno (el empate, para
 * el defensor) y un 5 % de bajas al ganador y un 25 % al perdedor, por escuadra. Dura 1 s. En una caravana cuenta como un exterminio: todos
 * los carros, para el que gana (en caravana, `tiempo_agotado` sería empate). */
export function resolverConNumeros(t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla, ahoraMs: number, version: string): BattleResult {
  const azar = azarDe(t.battleId), escuadras = escuadrasDe(t, incorporaciones);
  const poder = (l: Lado) => {
    let p = 0;
    for (const { lado, e } of escuadras) if (lado === l) p += (datos.tropas.find((q) => q.id === e.tropaId)?.poderBase ?? 0) * e.efectivosAutorizados * (1 + datos.porNivel * e.nivel);
    p += datos.poderPorHeroe * participantesDe(t, incorporaciones).filter((x) => x.lado === l).length;
    const bandidos = bandidosDeLaBatalla(t), rebeldes = rebeldesDeLaBatalla(t);
    return p + (bandidos?.lado === l ? (datos.bandidos[String(bandidos.nivel)]?.poder ?? 0) : 0) + (rebeldes?.lado === l ? poderRebelde(datos, rebeldes) : 0);
  };
  const tirada = (l: Lado) => poder(l) * (1 + (azar() * 2 - 1) * datos.varianza);
  const pa = tirada('atacante'), pd = tirada('defensor'), ganador: Lado = pa > pd ? 'atacante' : 'defensor';
  const bajas = escuadras.map(({ lado, e }) => {
    const muertos = Math.round(e.efectivosAutorizados * (lado === ganador ? 0.05 : 0.25));
    return { squadId: e.squadId, desplegados: e.efectivosAutorizados, supervivientes: e.efectivosAutorizados - muertos, muertos };
  });
  const carros = carrosDelTicket(t).map((c) => ({ ...c, lado: ganador }));
  const razon = ganador === 'atacante' || carros.length ? 'aniquilacion' : 'tiempo_agotado';
  return resultadoDe(t, a, incorporaciones, ganador, razon, bajas, ahoraMs - 1000, ahoraMs, version, carros);
}
