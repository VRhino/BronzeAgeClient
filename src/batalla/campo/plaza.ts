// La plaza de un asedio (fase 6), de una retoma o de un levantamiento: la ciudad del jugador en el campo, sacada de la foto del ticket
// (`SettlementBattleSnapshot`: sus edificios y el recinto de muralla, celda a celda, con sus brechas) y del contexto (`contextoDePlaza`: la
// fase y la puerta abierta del asalto, quién es su dueño y si los rebeldes se levantan dentro). Lo mismo en
// el servidor (lo que no se pisa, el muro, las puertas, las escalas y las torres) y en el navegador (lo que se pinta). Todo sale del plano de la
// plaza (sus ul, a `CIUDAD3D.metrosPorUl` m, la celda de 13,65 m), colocado en el campo como el plano del fuerte (`fuerte.ts`): su placa del
// atacante, delante de la puerta principal y fuera de tiro, y la del defensor, en su base, en las de los spawns.
//   Nivel del recinto 1, empalizada: no se pisa ni se escala; una escuadra la tumba celda a celda a golpes. 2 (piedra) y 3 (adarve): el muro de
// 12,6 m de paso, sus torres hacia fuera, un torreón sobre cada puerta, una subida de 6 m por dentro junto a cada puerta y otra cada 80–100 m.
// Cada brecha, un hueco de 4 celdas con escombros, que se cruza a pie y corta el paso de arriba.
import { FaseDeAsalto, type AscensoEnBatalla, type BattleTicket, type RecintoEnBatalla } from '../../contrato/gen/bronzeage/v1/battle_pb';
import type { Sigilo } from '../../contrato/gen/bronzeage/v1/common_pb';
import { ClaseCelda, type CeldaMuro, type EstadoEdificio, type EstiloEpoca, type RectLocal } from '../../contrato/gen/bronzeage/v1/entities_pb';
import { CIUDAD3D } from '../../ciudad3d/config';
import { ALTO_DE_ADARVE, ejeDePuerta, enRampa, GRUESO, MEDIO_PASO, vecinasDeMuro } from '../../ciudad3d/murallas';
import { alturaDelCampo, PARAMETROS, type Campo, type P, type Spawns } from './generador';
import { anchoJunto } from '../../terreno/tipos';
import type { Caja, Trazado } from './pueblo';
import { TORRE, type SitioDeTorre } from '../../../servidor-batalla/torres';
import { ESCALA } from '../../../servidor-batalla/escalas';
import { ciudadEnVista, type CiudadEnVista } from '../../ciudad3d/estado';
import { CLASE_CELDA, ESTADO_EDIFICIO, estiloEpoca, sigilo } from '../../motor/proyeccion';
import type { RectanguloLocal } from '../../tiposDominio';

const k = CIUDAD3D.metrosPorUl, CELDA = 3 * k;

/** Las medidas de la plaza en la batalla (m), por ajustar jugando (Víctor, 2026-12-24). `estacas`: la vida de una celda de empalizada en
 * hombres × s (una escuadra de 40 la tumba en un minuto). `adarve`: el paso de lo alto, el grueso del muro de la visita (12,6 m). `fueraDeTiro`: a cuánto de la puerta principal nace el atacante. */
export const PLAZA = {
  adarve: GRUESO * k, empalizada: 3, torre: 10, torreon: 16.65, pilar: 3, estacas: 40 * 60,
  subida: { largo: 20, ancho: 6, tope: 6, cada: 80 }, escalera: 3, fueraDeTiro: 170, dentro: 40,
  /** En el interior (la segunda fase del nivel 5): lo que hay como poco del despliegue del atacante, ya dentro, a las banderas A y B y al del defensor (m). */
  calle: 170,
};

type Clase = 'muro' | 'puerta' | 'torre';
export interface CeldaDePlaza {
  x: number;
  y: number;
  clase: Clase;
  brecha: boolean;
  /** Hacia fuera (unitario). */
  n: P;
}
export interface PuertaDePlaza {
  nombre: string;
  a: P;
  b: P;
  fuera: boolean;
  centro: P;
  n: P;
}
export interface EdificioDePlaza {
  id: string;
  tipo: string;
  /** El centro, en ul del plano, y los lados en celdas. */
  u: number;
  v: number;
  ancho: number;
  alto: number;
  nivel: number;
  estado: EstadoEdificio;
  danado: boolean;
  receta?: string;
  buey: boolean;
  mejorando: boolean;
}
/** La plaza, en m: del plano (`planoDePlaza`) o ya en el campo (`plazaEnCampo`). */
export interface Plaza {
  id: string;
  /** El nivel del recinto que defiende (el mejor): 0 sin muralla, 1 empalizada, 2 piedra, 3 adarve. */
  nivel: number;
  fase: 'unica' | 'murallas' | 'interior';
  /** Un levantamiento: los rebeldes atacan desde dentro (en el interior), lejos de la base. */
  levantamiento: boolean;
  puertaAbierta: boolean;
  edificios: EdificioDePlaza[];
  /** Lo que la visita pinta y la batalla no usa (contrato 0.85.0), tal cual llega en la foto, para pintar la plaza como la visita
   * (`vistaCampo.ts`, `ciudadDePlaza`): el nivel de la plaza, su época y su ascenso, el trazado (ul del plano), los recintos que no defiende,
   * las celdas de muralla sin levantar y el sigilo de su dueño. Sin ello (un motor de antes), las calles y los caminos se deducen. */
  visita?: { recinto?: string; nivel: number; epoca?: EstiloEpoca; ascenso?: AscensoEnBatalla; radio: number; calles: RectLocal[]; caminos: RectLocal[]; otros: RecintoEnBatalla[]; porLevantar: CeldaMuro[]; sigilo?: Sigilo };
  /** Las huellas de los edificios. */
  casas: Caja[];
  celdas: CeldaDePlaza[];
  /** El muro (piedra y adarve) sin las puertas, con +v hacia fuera: no se pisa desde el suelo. */
  lienzos: (Caja & { fuera: boolean })[];
  /** Lo de arriba del muro: los lienzos y los torreones. */
  muros: (Caja & { fuera: boolean })[];
  /** La empalizada, celda a celda (la de `celda` en `celdas`): sus trozos. */
  estacas: { celda: number; cajas: Caja[] }[];
  /** Sobre cada puerta (en el orden de `puertas`), con +v hacia fuera; y sus pilares, que no se pisan. */
  torreones: Caja[];
  pilares: Caja[];
  torres: Caja[];
  subidas: Caja[];
  /** La subida al torreón de cada puerta de piedra: la boca de dentro del paso, a todo su ancho (adonde la calle siempre llega; más estrecha, quien
   * no la pisaba se quedaba abajo). En la visita, un vano a cada lado (`murallas.ts`). */
  escaleras: Caja[];
  /** Las calles y los caminos de la visita (`visita`), que se pisan siempre, aunque caigan en cuesta (`abrirCalles`, `pueblo.ts`). */
  calles: Caja[];
  /** Los puentes: las calles de la visita que caen en el agua, de orilla a orilla (también en `calles`, que se pisan). */
  puentes: Caja[];
  /** Donde cabe una subida: por dentro de cada celda recta del muro (las de siempre), en el resto de la cara de dentro y de frente a ella. */
  subidasPosibles: Caja[];
  tope: number;
  /** La principal, la primera. */
  puertas: PuertaDePlaza[];
  asedio: SitioDeTorre[];
  /** Los sitios de torre que siguen a esos cuatro, por si sobre el relieve alguno no vale (`plazaSobreRelieve`). */
  masAsedio: SitioDeTorre[];
  /** Lo alto del paso del muro sobre el suelo. */
  arriba: number;
  banderas: { base: P; a: P; b: P; atacante: P; tesoro?: P };
  suministros: { base: P; a: P; b: P; atacante: P };
  placas: { atacante: P; defensor: P };
  /** ¿Está `p` dentro de la muralla? Sin muralla, en lo construido. */
  dentro: (p: P) => boolean;
  /** ¿Se llega a pie desde el atacante a la cara de fuera del muro junto a `p` (`Frente.fuera`)? ¿Y a una puerta de fuera? */
  alcanza: (p: P) => boolean;
  porPuerta: boolean;
}

/** Lo de la batalla en una plaza: su fase, si la puerta principal está abierta, el bando de su dueño (el de su sigilo) y si es un levantamiento. */
interface EnLaPlaza {
  fase: FaseDeAsalto;
  puertaAbierta: boolean;
  dueno: 'atacante' | 'defensor';
  levantamiento: boolean;
}

/** Lo de la batalla del ticket en una plaza, si se juega en una con su foto: el asedio, con su fase y su puerta; la retoma, que defienden los
 * rebeldes que la tienen tomada, con la muralla, y ataca su dueño; el levantamiento, en el que los rebeldes atacan desde dentro (su interior:
 * sin escalas ni torres). */
function contextoDePlaza(t: BattleTicket): EnLaPlaza | null {
  const c = t.contextoEstrategico?.tipo;
  if (t.mapa.case !== 'mapaAsentamiento') return null;
  if (c?.case === 'asedio') return { fase: c.value.fase, puertaAbierta: c.value.puertaAbierta, dueno: 'defensor', levantamiento: false };
  if (c?.case === 'retoma') return { fase: FaseDeAsalto.UNICA, puertaAbierta: false, dueno: 'atacante', levantamiento: false };
  if (c?.case === 'levantamiento') return { fase: FaseDeAsalto.INTERIOR, puertaAbierta: false, dueno: 'defensor', levantamiento: true };
  return null;
}

/** Delante de qué puerta nace el atacante (su índice en `puertas`; la principal, la 0) y, si no cabe delante de ninguna, dónde (m del plano):
 * lo elige el campo, sobre su terreno (`frenteDePlaza`, `ticket.ts`). */
export interface Frente {
  puerta: number;
  atacante?: P;
  /** Las celdas del muro a cuya cara de fuera se llega a pie desde el atacante (sin ella, todas): las escalas y las torres, solo ahí. */
  fuera?: number[];
  /** Desde el atacante no se llega a pie a ninguna puerta de fuera: entra por el muro (sin ariete). */
  sinPuerta?: true;
  /** Las subidas (índices de `Plaza.subidasPosibles`) a cuyo pie se llega desde la base (`subidasAlcanzables`, `ticket.ts`). */
  subidas?: number[];
}

const PLANOS = new WeakMap<BattleTicket, Map<string, Plaza>>();
/** La plaza del ticket en su plano (cacheada), con el atacante delante de la puerta del `frente` (sin él, la principal), o null si no es un
 * asedio, una retoma o un levantamiento con su foto. */
export function planoDePlaza(t: BattleTicket, frente?: Frente): Plaza | null {
  const c = contextoDePlaza(t);
  if (!c || t.mapa.case !== 'mapaAsentamiento') return null;
  const clave = frente ? JSON.stringify(frente) : '';
  let planos = PLANOS.get(t);
  if (!planos) PLANOS.set(t, (planos = new Map()));
  let p = planos.get(clave);
  if (!p) planos.set(clave, (p = hacerPlano(t.mapa.value, c, t[c.dueno]?.sigilo, frente)));
  return p;
}

const sum = (a: P, b: P, s = 1): P => ({ x: a.x + b.x * s, y: a.y + b.y * s });
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = (a: P): P => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; };
/** La caja de `a` a `b` (de `ancho` m de través), con `atras` m más por el lado de `a`. */
const tramo = (a: P, b: P, ancho: number, atras = 0): Caja => {
  const u = unit({ x: b.x - a.x, y: b.y - a.y }), l = lejos(a, b) + atras, c = sum(a, u, (lejos(a, b) - atras) / 2);
  return { ...c, ancho: l, fondo: ancho, giro: Math.atan2(u.y, u.x) };
};
/** La distancia de `p` a la caja `c` (0 dentro). */
export function aCajaDePlaza(c: Caja, p: P): number {
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), dx = p.x - c.x, dy = p.y - c.y;
  return Math.hypot(Math.max(Math.abs(dx * cg + dy * sg) - c.ancho / 2, 0), Math.max(Math.abs(-dx * sg + dy * cg) - c.fondo / 2, 0));
}
/** La caja `c` con +v hacia fuera (`fuera`: ¿mira hacia fuera la normal `n`?). */
const haciaFuera = (c: Caja, fuera: (q: P, n: P) => boolean): Caja => (fuera(c, { x: -Math.sin(c.giro), y: Math.cos(c.giro) }) ? c : { ...c, giro: c.giro + Math.PI });

/** Los edificios que en la batalla se pisan (sus modelos, en `ciudad3d/modelos.ts`, no tienen más que suelo y cosas sueltas). */
const ABIERTOS = new Set(['plazaDeArmas', 'parque']);

function hacerPlano(m: Extract<BattleTicket['mapa'], { case: 'mapaAsentamiento' }>['value'], ctx: EnLaPlaza, sigilo: Sigilo | undefined, frente?: Frente): Plaza {
  const ul = (v: bigint | undefined) => Number(v ?? 0n) / 1000;
  const edificios: EdificioDePlaza[] = m.edificios.map((e) => ({
    id: e.edificioId, tipo: e.tipo, u: ul(e.posicion?.x), v: ul(e.posicion?.y), ancho: e.ancho, alto: e.alto, nivel: e.nivelInterno ?? 1,
    estado: e.estado, danado: e.danado, receta: e.receta, buey: e.buey, mejorando: e.mejorando,
  }));
  // las huellas, medio metro por dentro de sus celdas: entre dos casas pegadas no se cuela nadie, y por la calle de una celda se pasa. La plaza
  // de armas y el parque se pisan enteros (losa y postes; árboles sueltos), y la plaza, toda menos su altar (o su árbol) del centro, de unos 4 m
  const casas: Caja[] = edificios.filter((e) => !ABIERTOS.has(e.tipo))
    .map((e) => ({ x: e.u * k, y: e.v * k, ...(e.tipo === 'plaza' ? { ancho: 4, fondo: 4 } : { ancho: e.ancho * CELDA - 1, fondo: e.alto * CELDA - 1 }), giro: 0 }));

  // el recinto que defiende: el de más nivel (y, a igual nivel, el más grande)
  const r = [...m.recintos].sort((a, b) => b.nivel - a.nivel || b.celdas.length - a.celdas.length)[0], tz = m.trazado;
  const nivel = Math.min(3, r?.nivel ?? 0), brecha = new Set<number>();
  for (const b of r?.brechas ?? []) for (let i = b.desde; i < b.desde + b.celdas; i++) brecha.add(i % r!.celdas.length);
  const crudas = (r?.celdas ?? []).map((q, i) => ({
    col: q.col, fila: q.fila, x: (q.col + 0.5) * CELDA, y: (q.fila + 0.5) * CELDA, brecha: brecha.has(i),
    clase: (q.clase === ClaseCelda.CELDA_PUERTA ? 'puerta' : q.clase === ClaseCelda.CELDA_TORRE ? 'torre' : 'muro') as Clase,
  }));
  const vecinas = vecinasDeMuro(crudas, CELDA);

  // dentro: lo que no se alcanza desde el borde de la caja del anillo sin cruzar una celda suya (de lado a lado: un paso en diagonal del anillo
  // no deja pasar) ni el agua del recorte (3), que cierra el anillo abierto a un río o al mar. Con el anillo abierto (a medias), nada queda
  // dentro: lo de dentro es lo que queda del lado del centro
  // (con agua, la caja, hasta 8 celdas más allá de la última casa: la tierra que el anillo deja abierta hacia el agua y el agua cierra queda dentro)
  const agua = aguaDelPlano(m), h = agua ? 8 : 2, casasJunto = agua ? edificios : [];
  const cols = [...crudas.map((q) => q.col), ...casasJunto.map((e) => Math.floor((e.u * k) / CELDA))], filas = [...crudas.map((q) => q.fila), ...casasJunto.map((e) => Math.floor((e.v * k) / CELDA))];
  const c0 = Math.min(...cols, 0) - h, f0 = Math.min(...filas, 0) - h, nc = Math.max(...cols, 0) + h + 1 - c0, nf = Math.max(...filas, 0) + h + 1 - f0;
  const marca = new Uint8Array(nc * nf);
  if (agua) for (let b = 0; b < nf; b++) for (let a = 0; a < nc; a++) if (agua({ x: (a + c0 + 0.5) * CELDA, y: (b + f0 + 0.5) * CELDA })) marca[b * nc + a] = 3;
  for (const q of crudas) marca[(q.fila - f0) * nc + (q.col - c0)] = 2;
  const pila: number[] = [];
  for (let i = 0; i < nc * nf; i++) if (!marca[i] && (i % nc === 0 || i % nc === nc - 1 || i < nc || i >= nc * (nf - 1))) { marca[i] = 1; pila.push(i); }
  while (pila.length) {
    const i = pila.pop()!, x = i % nc, y = (i - x) / nc;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx!, b = y + dy!, j = b * nc + a;
      if (a >= 0 && b >= 0 && a < nc && b < nf && !marca[j]) { marca[j] = 1; pila.push(j); }
    }
  }
  const cerrado = marca.includes(0);
  const enCelda = (p: P) => { const a = Math.floor(p.x / CELDA) - c0, b = Math.floor(p.y / CELDA) - f0; return a < 0 || b < 0 || a >= nc || b >= nf ? 1 : marca[b * nc + a]!; };
  // un palacio puede quedar fuera de la muralla que se defiende
  const gobierno = edificios.find((e) => e.tipo === 'palacio' && (!cerrado || enCelda({ x: e.u * k, y: e.v * k }) === 0)) ?? edificios.find((e) => e.tipo === 'centroUrbano') ?? edificios[0];
  const centro: P = gobierno ? { x: gobierno.u * k, y: gobierno.v * k } : { x: 0, y: 0 };
  // ¿mira hacia fuera la normal `n` en `q`? A una y a dos celdas; sin anillo cerrado, lo que se aparta del centro
  const fuera = (q: P, n: P): boolean => {
    if (cerrado) for (const d of [1, 1.6, 2.2]) { const e = enCelda(sum(q, n, d * CELDA)); if (e < 2) return e === 1; }
    return (q.x - centro.x) * n.x + (q.y - centro.y) * n.y > 0;
  };
  const celdas: CeldaDePlaza[] = crudas.map((q, i) => {
    // el muro va entre las dos vecinas más opuestas (con una, hacia ella)
    const vs = vecinas[i]!.map((j) => crudas[j]!);
    let a: P = q, b: P = vs[0] ?? { x: q.x + 1, y: q.y };
    for (const x of vs) for (const y of vs) if (lejos(x, y) > lejos(a, b)) [a, b] = [x, y];
    const t = unit({ x: b.x - a.x, y: b.y - a.y }), n = { x: -t.y, y: t.x };
    return { x: q.x, y: q.y, clase: q.clase, brecha: q.brecha, n: fuera(q, n) ? n : { x: -n.x, y: -n.y } };
  });
  const pisable = nivel >= 2, W = pisable ? PLAZA.adarve : PLAZA.empalizada;
  const ejeDe = (i: number) => ejeDePuerta(celdas[i]!, vecinas[i]!.map((j) => celdas[j]!), { x: -celdas[i]!.n.y, y: celdas[i]!.n.x });
  // hasta dónde llega el muro de la celda `q` hacia su vecina `j`: a la mitad o, si `j` es una puerta, donde su esquina ya no entra en el paso
  // (como `tramos`, `murallas.ts`)
  const hasta = (q: P, j: number): P => {
    const p = celdas[j]!, m = { x: (q.x + p.x) / 2, y: (q.y + p.y) / 2 };
    if (p.clase !== 'puerta' || p.brecha) return m;
    const l = lejos(q, p), d = { x: (q.x - p.x) / l, y: (q.y - p.y) / l }, e = ejeDe(j), cos = Math.abs(d.x * e.x + d.y * e.y), sen = Math.sqrt(Math.max(0, 1 - cos * cos));
    const libre = (MEDIO_PASO * k + 0.02 * k + (W / 2 + 0.06 * k) * sen) / Math.max(cos, 1e-6);
    return libre <= l / 2 ? m : sum(p, d, Math.min(l, libre));
  };

  // lo de arriba del muro (o la empalizada): de cada celda en pie, hacia cada vecina en pie; las puertas, aparte (su torreón)
  const lienzos: (Caja & { fuera: boolean })[] = [], estacas: Plaza['estacas'] = [];
  celdas.forEach((q, i) => {
    if (q.brecha || q.clase === 'puerta') return;
    const cajas = vecinas[i]!.filter((j) => !celdas[j]!.brecha && lejos(q, hasta(q, j)) > 0.05).map((j) => haciaFuera(tramo(q, hasta(q, j), W, W / 2), fuera));
    // una celda suelta (las de al lado, en brecha): su cuadrado
    if (!cajas.length) cajas.push({ x: q.x, y: q.y, ancho: W, fondo: W, giro: Math.atan2(-q.n.x, q.n.y) });
    if (pisable) lienzos.push(...cajas.map((c) => ({ ...c, fuera: true })));
    else estacas.push({ celda: i, cajas });
  });

  // las puertas: cada grupo de celdas de puerta que se tocan; su eje, el de la vista (`ejeDePuerta`): de frente a la calle que la cruza, aunque
  // el muro doble a su lado. Un paso por celda, de `MEDIO_PASO` a cada lado de su centro, y entre dos pasos, una jamba (un pilar más)
  // en una esquina, dos celdas de puerta con ejes distintos (así las pinta la visita): una puerta cada una
  const mismoEje = (i: number, j: number) => { const a = ejeDe(i), b = ejeDe(j); return Math.abs(a.x * b.x + a.y * b.y) > 0.5; };
  const puertas: PuertaDePlaza[] = [], torreones: Caja[] = [], pilares: Caja[] = [], escaleras: Caja[] = [], visto = new Set<number>();
  celdas.forEach((q, i) => {
    if (q.clase !== 'puerta' || q.brecha || visto.has(i)) return;
    const grupo = [i], pila2 = [i];
    visto.add(i);
    while (pila2.length) for (const j of vecinas[pila2.pop()!]!) if (!visto.has(j) && celdas[j]!.clase === 'puerta' && !celdas[j]!.brecha && mismoEje(i, j)) { visto.add(j); grupo.push(j); pila2.push(j); }
    const gs = grupo.map((j) => celdas[j]!), m0 = gs.reduce((s, x) => sum(s, x, 1 / gs.length), { x: 0, y: 0 }), L = gs.length * CELDA;
    const e0 = ejeDe(grupo[0]!), n0 = { x: -e0.y, y: e0.x }, n = fuera(m0, n0) ? n0 : { x: -n0.x, y: -n0.y };
    // el giro, con +v hacia fuera (la hoja cerrada va en esa cara, `alzarMuro`); `u`, el eje, en su sentido
    const g = Math.atan2(-n.x, n.y), u = { x: Math.cos(g), y: Math.sin(g) }, ancho = PLAZA.pilar * 2 + L - PLAZA.pilar, fondo = nivel >= 2 ? PLAZA.torreon : 6;
    torreones.push({ ...m0, ancho, fondo, giro: g });
    // los pilares: los dos de fuera y, entre dos celdas, la jamba (lo que queda entre sus pasos)
    const pasos = gs.map((q) => (q.x - m0.x) * u.x + (q.y - m0.y) * u.y).sort((a, b) => a - b);
    for (const s of [-1, 1]) pilares.push({ ...sum(m0, u, (s * L) / 2), ancho: PLAZA.pilar, fondo, giro: g });
    for (let i = 1; i < pasos.length; i++) {
      const a = pasos[i - 1]! + MEDIO_PASO * k, b = pasos[i]! - MEDIO_PASO * k;
      pilares.push({ ...sum(m0, u, (a + b) / 2), ancho: b - a, fondo, giro: g });
    }
    const e = L / 2 - PLAZA.pilar / 2;
    if (nivel >= 2) escaleras.push({ ...sum(m0, n, -(fondo + PLAZA.escalera) / 2), ancho: L - PLAZA.pilar, fondo: PLAZA.escalera, giro: g });
    puertas.push({ nombre: grupo.includes(0) ? 'puerta principal' : 'puerta', a: sum(m0, u, -e), b: sum(m0, u, e), fuera: true, centro: m0, n });
  });
  // la principal, la primera (la de la primera celda del anillo, Murallas.md §2)
  const p0 = puertas.findIndex((p) => p.nombre === 'puerta principal');
  if (p0 > 0) { puertas.unshift(...puertas.splice(p0, 1)); torreones.unshift(...torreones.splice(p0, 1)); }
  const muros = pisable ? [...lienzos, ...torreones.map((t) => ({ ...t, fuera: true }))] : [];

  // las torres, pegadas a la cara de fuera
  const torres: Caja[] = pisable ? celdas.filter((q) => q.clase === 'torre' && !q.brecha).map((q) => ({ ...sum(q, q.n, W / 2 + PLAZA.torre / 2), ancho: PLAZA.torre, fondo: PLAZA.torre, giro: Math.atan2(-q.n.x, q.n.y) })) : [];

  // las subidas: por dentro, pegadas a la cara de dentro de una celda recta (con sus dos vecinas en línea), donde no pisen casa ni puerta
  const tapa = [...casas, ...pilares, ...torreones.map((t) => ({ ...t, fondo: t.fondo + 30 }))];
  // (de miles de sitios, contra cientos de cajas: solo las que pueden tocarlo)
  const junto = (cajas: Caja[], c: Caja) => { const r = Math.hypot(c.ancho, c.fondo) / 2 + 3; return cajas.filter((m) => lejos(m, c) < r + Math.hypot(m.ancho, m.fondo) / 2); };
  const sinNada = (c: Caja, margen: number) => {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), cerca = junto(tapa, c);
    for (let a = -c.ancho / 2 - margen; a <= c.ancho / 2 + margen; a += 2) for (let b = -c.fondo / 2 - margen; b <= c.fondo / 2 + margen; b += 2) {
      const q = { x: c.x + ux * a - uy * b, y: c.y + uy * a + ux * b };
      if (cerca.some((x) => aCajaDePlaza(x, q) === 0) || (cerrado && enCelda(q) === 1)) return false;
    }
    return true;
  };
  // sin meterse en el muro (en un recodo, el tramo de al lado la taparía) y con todo su rellano contra él: por un lado o, de frente, por su final
  const alMuro = (c: Caja) => {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), A = c.ancho / 2, F = c.fondo / 2, cerca = junto(lienzos, c);
    const enMuro = (a: number, b: number) => { const q = { x: c.x + ux * a - uy * b, y: c.y + uy * a + ux * b }; return cerca.some((m) => aCajaDePlaza(m, q) === 0); };
    for (let a = -A; a < A; a += 1) if ([0.5 - F, 0, F - 0.5].some((b) => enMuro(a, b))) return false;
    return [1, -1].some((l) => [0.5, PLAZA.subida.tope / 2, PLAZA.subida.tope - 0.5].every((d) => enMuro(A - d, l * (F + 0.75)))) || [0.5 - F, 0, F - 0.5].every((b) => enMuro(A + 0.75, b));
  };
  const candidatas: Caja[] = pisable ? celdas.flatMap((q, i) => {
    const vs = vecinas[i]!.map((j) => celdas[j]!);
    if (q.brecha || q.clase === 'puerta' || vs.length !== 2 || vs.some((x) => x.brecha || x.clase === 'puerta') || lejos(vs[0]!, vs[1]!) < 1.9 * CELDA) return [];
    const c = { ...sum(q, q.n, -(W / 2 + PLAZA.subida.ancho / 2)), ancho: PLAZA.subida.largo, fondo: PLAZA.subida.ancho, giro: Math.atan2(-q.n.x, q.n.y) };
    return sinNada(c, 1) && alMuro(c) ? [c] : [];
  }) : [];
  // y el resto de la cara de dentro: cada 2 m de cada tramo entre dos celdas, subiendo hacia un lado o hacia el otro
  const otras: Caja[] = pisable ? celdas.flatMap((q, i) => vecinas[i]!.filter((j) => j > i && !q.brecha && !celdas[j]!.brecha).flatMap((j) => {
    const r = celdas[j]!, n = unit(sum(q.n, r.n, 1)), d = lejos(q, r), sal: Caja[] = [];
    for (let t = 0; t < d; t += 2) for (const g of [Math.atan2(-n.x, n.y), Math.atan2(n.x, -n.y)]) {
      const c = { ...sum(sum(q, sum(r, q, -1), t / d), n, -(W / 2 + PLAZA.subida.ancho / 2)), ancho: PLAZA.subida.largo, fondo: PLAZA.subida.ancho, giro: g };
      if (sinNada(c, 0) && alMuro(c)) sal.push(c);
    }
    return sal;
  })) : [];
  // y de frente al muro, donde una calle llega hasta él y no queda sitio a lo largo
  const deFrente: Caja[] = pisable ? celdas.flatMap((q, i) => vecinas[i]!.filter((j) => j > i && !q.brecha && !celdas[j]!.brecha).flatMap((j) => {
    const r = celdas[j]!, n = unit(sum(q.n, r.n, 1)), d = lejos(q, r), sal: Caja[] = [];
    for (let t = 0; t < d; t += 2) {
      const c = { ...sum(sum(q, sum(r, q, -1), t / d), n, -(W + PLAZA.subida.largo) / 2), ancho: PLAZA.subida.largo, fondo: PLAZA.subida.ancho, giro: Math.atan2(n.y, n.x) };
      if (sinNada(c, 0) && alMuro(c)) sal.push(c);
    }
    return sal;
  })) : [];
  const subidasPosibles = [...candidatas, ...otras, ...deFrente];
  // las banderas buscan sitio con las de siempre (si no, la base se movería y las placas del campo, con ella)
  const deSiempre = repartirSubidas(candidatas, puertas), subidas = frente?.subidas ? frente.subidas.map((i) => subidasPosibles[i]!) : deSiempre;

  // los sitios de las torres de asedio: en medio de los tramos rectos más largos sin torre ni puerta, con sitio delante
  const asedio: SitioDeTorre[] = [];
  if (pisable) {
    const llave = (c: number, f: number) => `${c},${f}`, sirve = new Map<string, number>();
    crudas.forEach((q, i) => { if (q.clase === 'muro' && !q.brecha) sirve.set(llave(q.col, q.fila), i); });
    const tramos: number[][] = [];
    for (const [i, q] of crudas.entries()) for (const [dc, df] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
      if (!sirve.has(llave(q.col, q.fila)) || sirve.has(llave(q.col - dc, q.fila - df))) continue;
      const run = [i];
      for (let s = 1; sirve.has(llave(q.col + dc * s, q.fila + df * s)); s++) run.push(sirve.get(llave(q.col + dc * s, q.fila + df * s))!);
      if (run.length >= 3) tramos.push(run);
    }
    tramos.sort((a, b) => b.length - a.length);
    for (const run of tramos) {
      const a = celdas[run[0]!]!, b = celdas[run.at(-1)!]!, m0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, n = celdas[run[run.length >> 1]!]!.n;
      const carril: Caja = { ...sum(m0, n, W / 2 + 25), ancho: 8 + 6, fondo: 50, giro: Math.atan2(-n.x, n.y) };
      if (asedio.some((s) => lejos(s, m0) < 60) || puertas.some((p) => lejos(p.centro, m0) < 45) || torres.some((t) => lejos(t, m0) < 20) || casas.some((c) => pisaElCarril(c, carril))) continue;
      asedio.push({ ...m0, nx: n.x, ny: n.y, cara: W / 2 });
      if (asedio.length === 12) break;
    }
  }

  // lo que no se pisa, para buscar sitio a las banderas: casas, muro, pilares, torres y subidas
  const solidos = [...casas, ...lienzos, ...estacas.flatMap((e) => e.cajas), ...pilares, ...torres, ...deSiempre];
  const holgura = (q: P) => Math.min(30, ...solidos.filter((c) => Math.abs(c.x - q.x) + Math.abs(c.y - q.y) < 30 + c.ancho + c.fondo).map((c) => aCajaDePlaza(c, q)));
  const dentro = (q: P) => (cerrado ? enCelda(q) === 0 : lejos(q, centro) < nucleo);
  const lejanias = casas.map((c) => lejos(c, centro)).sort((a, b) => a - b), nucleo = (lejanias[Math.floor(lejanias.length * 0.9)] ?? 30) + 20;
  /** El mejor sitio abierto cerca de `q` (a menos de `radio`): el de más holgura, sin alejarse mucho; dentro de la muralla (o, con `dentroSi`
   * false, fuera), a `minimo` m o más de los `lejosDe`. */
  const abierto = (q: P, radio: number, dentroSi = true, lejosDe: P[] = [], minimo = 0, aparte?: { de: P; m: number }): P => {
    let mejor = q, nota = -Infinity;
    for (let y = -radio; y <= radio; y += 4) for (let x = -radio; x <= radio; x += 4) {
      const s = { x: q.x + x, y: q.y + y }, h = holgura(s), d = Math.hypot(x, y);
      if (d > radio || h < 5 || (nivel && dentro(s) !== dentroSi) || lejosDe.some((o) => lejos(o, s) < minimo) || (aparte && lejos(aparte.de, s) < aparte.m)) continue;
      const v = Math.min(h, 18) - d / 6;
      if (v > nota) [nota, mejor] = [v, s];
    }
    return mejor;
  };

  // la base, junto al centro urbano (o el palacio); el atacante, delante de la puerta del frente (la principal, si cabe en tierra), fuera de tiro
  // (en el interior, dentro de ella), o donde diga el frente
  const fase = ctx.fase === FaseDeAsalto.INTERIOR ? 'interior' : ctx.fase === FaseDeAsalto.MURALLAS ? 'murallas' : 'unica';
  const base = abierto(centro, 45);
  const principal = puertas[frente?.puerta ?? 0];
  // sin muralla: por el lado con menos casas
  const lado = principal?.n ?? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: Math.cos((i * Math.PI) / 4), y: Math.sin((i * Math.PI) / 4) }))
    .map((d) => ({ d, n: casas.filter((c) => { const v = { x: c.x - centro.x, y: c.y - centro.y }, l = Math.hypot(v.x, v.y); return l < 300 && (v.x * d.x + v.y * d.y) / (l || 1) > 0.7; }).length }))
    .sort((a, b) => a.n - b.n)[0]!.d;
  const boca = principal?.centro ?? sum(centro, lado, nucleo);
  // en un levantamiento, los rebeldes, dentro y lo más lejos de la base: junto a la celda de muralla más lejana (o, sin ella, la casa)
  const lejana = ctx.levantamiento ? [...celdas.map((q) => sum(q, q.n, -PLAZA.dentro)), ...(celdas.length ? [] : casas)].sort((x, y) => lejos(y, base) - lejos(x, base))[0] : undefined;
  const atacante = frente?.atacante ?? (lejana ? abierto(lejana, 25) : fase === 'interior' ? abierto(sum(boca, lado, -PLAZA.dentro), 25) : abierto(sum(boca, lado, PLAZA.fueraDeTiro), 30, false));
  // A y B, en las plazas o cruces más abiertos entre las dos puertas principales (la del frente y la más cercana a ella) y la base
  const otra = puertas.filter((x) => x !== principal).sort((a, b) => lejos(a.centro, boca) - lejos(b.centro, boca))[0];
  const giro = (d: P, a: number) => ({ x: d.x * Math.cos(a) - d.y * Math.sin(a), y: d.x * Math.sin(a) + d.y * Math.cos(a) });
  const r0 = Math.max(40, lejos(boca, base) / 2);
  const haciaA = principal ? { x: (boca.x + base.x) / 2, y: (boca.y + base.y) / 2 } : sum(base, giro(lado, 0.6), r0);
  const haciaB = otra ? { x: (otra.centro.x + base.x) / 2, y: (otra.centro.y + base.y) / 2 } : sum(base, giro(lado, -0.6), r0);
  // en el interior, el atacante ya está dentro: A y B, a `PLAZA.calle` m o más de él (si no, las toma en un minuto), y A más cerca de la base
  const lejosDelAtacante = fase === 'interior' ? { de: atacante, m: PLAZA.calle } : undefined;
  const a = abierto(lejosDelAtacante ? { x: boca.x + (base.x - boca.x) * 0.75, y: boca.y + (base.y - boca.y) * 0.75 } : haciaA, 90, true, [base], 50, lejosDelAtacante);
  const b = abierto(haciaB, 90, true, [base, a], 50, lejosDelAtacante);
  const tesoro = edificios.find((e) => e.tipo === 'tesoro');
  const llegan = frente?.fuera && new Set(frente.fuera);
  const alcanza = (q: P): boolean => !llegan || llegan.has(celdas.reduce((m, c, i) => (lejos(c, q) < lejos(celdas[m]!, q) ? i : m), 0));
  const puentes = agua && tz ? puentesDe([...tz.calles, ...tz.caminos], agua) : [];
  const plano: Plaza = {
    id: m.settlementId, nivel, fase, levantamiento: ctx.levantamiento, puertaAbierta: ctx.puertaAbierta, edificios, casas, celdas, lienzos, muros, estacas, torreones, pilares, torres, subidas, subidasPosibles, escaleras,
    calles: tz ? [...tz.calles, ...tz.caminos].map((r) => ({ x: (r.x + r.ancho / 2) * k, y: (r.y + r.alto / 2) * k, ancho: r.ancho * k, fondo: r.alto * k, giro: 0 })).concat(puentes) : [], puentes,
    tope: PLAZA.subida.tope, puertas, asedio: asedio.filter(alcanza).slice(0, 4), masAsedio: asedio.filter(alcanza).slice(4), arriba: (ALTO_DE_ADARVE[nivel] ?? 0) * k,
    banderas: { base, a, b, atacante, ...(tesoro && { tesoro: abierto({ x: tesoro.u * k, y: tesoro.v * k }, 40, true, [base, a, b], 25) }) },
    suministros: { base: abierto(base, 40, true, [base], 15), a: abierto(a, 40, true, [a, base], 15), b: abierto(b, 40, true, [b, base, a], 15), atacante: abierto(atacante, 40, fase === 'interior', [atacante], 15) },
    placas: { atacante, defensor: base },
    dentro,
    alcanza,
    porPuerta: !frente?.sinPuerta,
    ...(tz && { visita: {
      recinto: r?.recintoId, nivel: m.nivel, epoca: m.estiloEpoca, ascenso: m.ascenso, radio: tz.radioUl, calles: tz.calles, caminos: tz.caminos, otros: m.recintos.filter((x) => x !== r),
      porLevantar: m.porLevantar, sigilo,
    } }),
  };
  return plano;
}

/** El ancho del tablero de un puente (m): dos celdas. */
export const ANCHO_DE_PUENTE = 27;

/** Los puentes de las calles `calles` (ul del plano): cada grupo de sus celdas que caen en el `agua`, a lo largo de su calle, alargado hasta
 * pisar tierra firme a cada lado y unos metros más. */
function puentesDe(calles: RectLocal[], agua: (q: P) => boolean): Caja[] {
  const deCalle = new Set<string>(), mojadas: { i: number; j: number }[] = [];
  for (const r of calles) for (let x = r.x * k; x < (r.x + r.ancho) * k - 1; x += CELDA) for (let y = r.y * k; y < (r.y + r.alto) * k - 1; y += CELDA) {
    const i = Math.round(x / CELDA), j = Math.round(y / CELDA);
    if (deCalle.has(`${i},${j}`)) continue;
    deCalle.add(`${i},${j}`);
    if (agua({ x: (i + 0.5) * CELDA, y: (j + 0.5) * CELDA })) mojadas.push({ i, j });
  }
  const grupos: { i: number; j: number }[][] = [];
  for (const q of mojadas) {
    const juntos = grupos.filter((g) => g.some((o) => Math.abs(o.i - q.i) <= 1 && Math.abs(o.j - q.j) <= 1));
    for (const g of juntos) grupos.splice(grupos.indexOf(g), 1);
    grupos.push([q, ...juntos.flat()]);
  }
  return grupos.flatMap((g) => {
    const is = g.map((q) => q.i), js = g.map((q) => q.j), i0 = Math.min(...is), i1 = Math.max(...is) + 1, j0 = Math.min(...js), j1 = Math.max(...js) + 1;
    const c = { x: ((i0 + i1) / 2) * CELDA, y: ((j0 + j1) / 2) * CELDA };
    // el eje, el de su calle: hacia donde sigue más lejos desde el grupo
    const sigue = (di: number, dj: number) => { let n = 0; while (g.some((q) => deCalle.has(`${q.i + di * (n + 1)},${q.j + dj * (n + 1)}`)) && n < 40) n++; return n; };
    const alLargo = Math.min(sigue(1, 0), sigue(-1, 0)) >= Math.min(sigue(0, 1), sigue(0, -1));
    const u = alLargo ? { x: 1, y: 0 } : { x: 0, y: 1 }, n = { x: -u.y, y: u.x }, medio = ((alLargo ? i1 - i0 : j1 - j0) / 2) * CELDA;
    // de cada punta, hasta la tierra firme (y 4 m más sin agua), y 7 m de apoyo; si a dos celdas de la calle aún hay agua, no cruza
    const orilla = (v: number) => { let d = medio; while (d < medio + 2 * CELDA && (agua(sum(c, u, d * v)) || agua(sum(c, u, (d + 4) * v)))) d++; return d < medio + 2 * CELDA ? (d + 7) * v : null; };
    const a = orilla(-1), b = orilla(1);
    if (a === null || b === null) return [];
    // un puente cruza: en su medio, agua a los dos lados (una calle de la orilla que cae en el agua, no)
    const m = sum(c, u, (a + b) / 2);
    return agua(sum(m, n, ANCHO_DE_PUENTE)) && agua(sum(m, n, -ANCHO_DE_PUENTE)) ? [{ ...m, ancho: b - a, fondo: ANCHO_DE_PUENTE, giro: Math.atan2(u.y, u.x) }] : [];
  });
}

/** Lo que el tablero de un puente libra del agua, y lo que mide la rampa de cada punta (m). */
const PUENTE = { sobreElAgua: 1.2, rampa: 10 };
const tableros = new WeakMap<Caja, (s: number) => number>();
/** La altura (m del campo) del tablero del puente `b` a `s` m de su centro, a lo largo: de una orilla a la otra, en rampa hasta librar el agua
 * más alta de toda su huella (la del río, que baja de un lado del puente al otro). */
export function tableroDe(b: Caja, c: Campo): (s: number) => number {
  let r = tableros.get(b);
  if (r) return r;
  const ux = Math.cos(b.giro), uy = Math.sin(b.giro), m = b.ancho / 2, lados = [-b.fondo / 2, 0, b.fondo / 2], paso = c.pasoAlturas / 2;
  const en = (s: number, l: number): P => ({ x: b.x + ux * s - uy * l, y: b.y + uy * s + ux * l }), indice = (v: number) => Math.round((v + c.lado / 2) / c.pasoAlturas);
  let agua = -Infinity;
  for (let s = -m; s <= m; s += paso) for (let l = -b.fondo / 2; l <= b.fondo / 2; l += paso) { const q = en(s, l), v = c.lamina[indice(q.y) * c.nAlturas + indice(q.x)]!; if (v > agua) agua = v; }
  const orilla = (s: number) => Math.max(...lados.map((l) => { const q = en(s, l); return alturaDelCampo(c, q.x, q.y); })) + 0.1;
  const de = orilla(-m), a = orilla(m), alto = agua + PUENTE.sobreElAgua;
  r = (s) => Math.max(de + ((a - de) * (s + m)) / b.ancho, Math.min(alto, de + ((alto - de) * (s + m)) / PUENTE.rampa, a + ((alto - a) * (m - s)) / PUENTE.rampa));
  tableros.set(b, r);
  return r;
}

/** La altura (m del campo) del tablero del puente de `f` (en el campo) en (x, y); null fuera de los puentes. */
export function alturaDePuente(f: Pick<Plaza, 'puentes'>, x: number, y: number, c: Campo): number | null {
  const b = f.puentes.find((p) => aCajaDePlaza(p, { x, y }) === 0);
  return b ? tableroDe(b, c)((x - b.x) * Math.cos(b.giro) + (y - b.y) * Math.sin(b.giro)) : null;
}

/** ¿Hay agua en el punto `q` (m) del plano de la plaza `m`? La del recorte de su foto: lago o mar (la muestra más cercana) o un río, con su
 * ancho. Null sin recorte. */
export function aguaDelPlano(m: Extract<BattleTicket['mapa'], { case: 'mapaAsentamiento' }>['value']): ((q: P) => boolean) | null {
  const rel = m.recorte?.relieve;
  if (!rel || !m.centro) return null;
  const u = (v: bigint | undefined) => Number(v ?? 0n) / 1000, e = PARAMETROS.escala_campo, cx = u(m.centro.x), cy = u(m.centro.y), ox = u(rel.origen?.x), oy = u(rel.origen?.y), paso = rel.paso / 1000;
  const rios = m.recorte!.rios.map((r) => ({ puntos: r.puntos.map((q) => ({ x: u(q.x), y: u(q.y) })), anchos: r.anchos.map((v) => v / 1000), navegable: r.navegable }));
  const aRio = (r: (typeof rios)[number], x: number, y: number) => {
    let d = Infinity;
    for (let k = 0; k + 1 < r.puntos.length; k++) {
      const a = r.puntos[k]!, b = r.puntos[k + 1]!, dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      d = Math.min(d, Math.hypot(a.x + dx * t - x, a.y + dy * t - y));
    }
    return d;
  };
  return (q) => {
    const x = cx + q.x / e, y = cy + q.y / e, i = Math.round((x - ox) / paso), j = Math.round((y - oy) / paso);
    if (i >= 0 && j >= 0 && i < rel.columnas && j < rel.filas && (rel.agua[(j * rel.columnas + i) >> 2]! >> (2 * ((j * rel.columnas + i) & 3))) & 3) return true;
    return rios.some((r) => aRio(r, x, y) < anchoJunto(r, x, y) / 2);
  };
}

/** La plaza `f` en la vista de la visita (`ciudadEnVista`), en ul de su plano, con lo mismo que le da la visita (`main.ts`, `plazaDeContrato`)
 * si la foto lo trae (`f.visita`): sus edificios, el recinto que defiende (sin las celdas en brecha ni las `caidas`) y los demás, las celdas sin
 * levantar, el trazado, el nivel, la época, el ascenso y el sigilo del dueño. Sin ello, sus calles son las celdas libres junto a una casa y, de
 * cada puerta hacia fuera, su camino. */
// shortcut: sin `f.visita` (un motor de antes de 0.85.0) las calles se deducen y no salen como en la visita; quitarlo cuando no quede ese motor
export function ciudadDePlaza(f: Plaza & { centro: P; giro: number }, caidas: ReadonlySet<number> = new Set()): CiudadEnVista {
  const ocupada = new Set<string>(), clave = (c: number, r: number) => `${c},${r}`;
  const huellas: Record<string, RectanguloLocal> = {};
  for (const e of f.edificios) {
    const x = e.u - (e.ancho * 3) / 2, y = e.v - (e.alto * 3) / 2;
    huellas[e.id] = { x, y, ancho: e.ancho * 3, alto: e.alto * 3 };
    for (let i = 0; i < e.ancho; i++) for (let j = 0; j < e.alto; j++) ocupada.add(clave(Math.round(x / 3) + i, Math.round(y / 3) + j));
  }
  const k = CIUDAD3D.metrosPorUl, celdas = f.celdas.map((q) => { const u = dePlano(f, q); return { col: Math.floor(u.x / k / 3), row: Math.floor(u.y / k / 3), clase: q.clase }; });
  for (const q of celdas) ocupada.add(clave(q.col, q.row));
  // las del ticket, tal cual; sin ellas, las celdas libres junto a cada casa
  const v = f.visita, rect = (r: RectanguloLocal) => ({ x: r.x, y: r.y, ancho: r.ancho, alto: r.alto });
  const calles: RectanguloLocal[] = v ? v.calles.map(rect) : [], vistas = new Set<string>();
  if (!v) for (const e of f.edificios) {
    const c0 = Math.round((e.u - (e.ancho * 3) / 2) / 3), r0 = Math.round((e.v - (e.alto * 3) / 2) / 3);
    for (let i = -1; i <= e.ancho; i++) for (let j = -1; j <= e.alto; j++) {
      const cl = clave(c0 + i, r0 + j);
      if (ocupada.has(cl) || vistas.has(cl)) continue;
      vistas.add(cl);
      calles.push({ x: (c0 + i) * 3, y: (r0 + j) * 3, ancho: 3, alto: 3 });
    }
  }
  // los del ticket; sin ellos, uno recto de 8 celdas desde cada puerta
  const caminos: RectanguloLocal[] = v ? v.caminos.map(rect) : [];
  if (!v) for (const p of f.puertas) {
    const m = dePlano(f, p.centro), n = { x: Math.cos(-f.giro) * p.n.x - Math.sin(-f.giro) * p.n.y, y: Math.sin(-f.giro) * p.n.x + Math.cos(-f.giro) * p.n.y };
    for (let d = 1; d <= 8; d++) caminos.push({ x: Math.floor((m.x / k + n.x * d * 3) / 3) * 3, y: Math.floor((m.y / k + n.y * d * 3) / 3) * 3, ancho: 3, alto: 3 });
  }
  // el que defiende, en pie (sin brechas ni lo caído); los demás, como llegan; y lo sin levantar, aparte, con avance 0: se dibuja y no para a nadie
  // shortcut: la foto no dice de qué recinto es cada celda sin levantar; van juntas en uno, que no se une con lo levantado de su recinto
  const enPie = celdas.filter((_, i) => !f.celdas[i]!.brecha && !caidas.has(i));
  const deFoto = (c: { col: number; fila: number; clase: number }) => ({ col: c.col, row: c.fila, clase: CLASE_CELDA[c.clase] ?? 'muro' as const });
  const recintos = [
    ...(f.nivel ? [{ id: v?.recinto ?? 'recinto', nivel: f.nivel, avance: enPie.length, celdas: enPie }] : []),
    ...(v?.otros ?? []).map((r) => ({ id: r.recintoId, nivel: r.nivel, avance: r.celdas.length, celdas: r.celdas.map(deFoto) })),
    ...(v?.porLevantar.length ? [{ id: 'por-levantar', nivel: Math.max(1, f.nivel), avance: 0, celdas: v.porLevantar.map(deFoto) }] : []),
  ];
  const edificios = f.edificios.map((e) => ({
    id: e.id, tipo: e.tipo, estado: ESTADO_EDIFICIO[e.estado] ?? 'activo', posicion: { x: e.u, y: e.v }, nivelInterno: e.nivel, ...(e.danado && { danado: true }),
    // shortcut: la foto no dice a qué nivel va la mejora ni cuándo acaba (ni la obra): en obra, a medias
    ...(e.mejorando && { mejora: { nivelObjetivo: e.nivel + 1, completaEn: Number.NaN } }), ...(e.buey && { buey: true }), ...(e.receta !== undefined && { receta: e.receta }),
  }));
  // el ascenso, en milésimas: de 0 a 1000, con el instante en lo que lleva
  const ascenso = v?.ascenso && { nivelObjetivo: v.ascenso.nivelObjetivo, iniciadoEn: 0, completaEn: 1000 };
  // shortcut: sin `f.visita`, el nivel de la plaza, el de su recinto más uno (sin muralla, el 1)
  return ciudadEnVista({ id: f.id, nivel: v?.nivel ?? f.nivel + 1, ascenso, edificios, recintos }, { celda: 3, huellas, calles, caminos, murallas: [], ...(v?.radio && { radio: v.radio }) },
    { instante: v?.ascenso?.avance ?? 0, epoca: estiloEpoca(v?.epoca), ...(v?.sigilo && { sigilo: sigilo(v.sigilo) }) })!;
}

/** El punto `q` del campo en el plano de la plaza `f` (m). */
export function dePlano(f: { centro: P; giro: number }, q: P): P {
  const dx = q.x - f.centro.x, dy = q.y - f.centro.y, c = Math.cos(f.giro), s = Math.sin(f.giro);
  return { x: dx * c + dy * s, y: -dx * s + dy * c };
}

/** ¿Pisa la casa `c` el carril `carril`? (sus esquinas, los medios de sus lados largos y su centro). */
function pisaElCarril(c: Caja, carril: Caja): boolean {
  const ux = Math.cos(carril.giro), uy = Math.sin(carril.giro);
  for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1]] as const) {
    const q = { x: carril.x + ux * (a * carril.ancho) / 2 - uy * (b * carril.fondo) / 2, y: carril.y + uy * (a * carril.ancho) / 2 + ux * (b * carril.fondo) / 2 };
    if (aCajaDePlaza(c, q) === 0) return true;
  }
  return aCajaDePlaza(carril, c) === 0;
}

/** De las `posibles`, una por puerta (la más cercana, sin pisar su torreón: a menos de 60 m, la de junto a la puerta) y las demás, a
 * `PLAZA.subida.cada` m o más de las ya puestas. */
export function repartirSubidas<T extends P>(posibles: T[], puertas: PuertaDePlaza[], cerca = 60): T[] {
  const subidas: T[] = [];
  for (const p of puertas) {
    const c = posibles.filter((x) => lejos(x, p.centro) >= lejos(p.a, p.centro) + PLAZA.subida.largo / 2 + 2).sort((a, b) => lejos(a, p.centro) - lejos(b, p.centro))[0];
    if (c && lejos(c, p.centro) < cerca) subidas.push(c);
  }
  for (const c of posibles) if (subidas.every((x) => lejos(x, c) >= PLAZA.subida.cada)) subidas.push(c);
  return subidas;
}

/** A qué distancia del centro del campo van las placas: la mitad de la que hay entre las de la plaza. */
export const distanciaDePlaza = (p: Plaza): number => lejos(p.placas.atacante, p.placas.defensor) / 2;

/** Dónde va el plano en el campo: la placa de cada bando del plano, en la del ticket (como `colocarFuerte`). */
export function colocarPlaza(spawns: Spawns, p: Plaza): { centro: P; giro: number } {
  const { atacante: a, defensor: d } = p.placas, A = spawns.atacante, D = spawns.defensor;
  const giro = Math.atan2(A.y - D.y, A.x - D.x) - Math.atan2(a.y - d.y, a.x - d.x), c = Math.cos(giro), s = Math.sin(giro);
  const mx = (a.x + d.x) / 2, my = (a.y + d.y) / 2;
  return { giro, centro: { x: (A.x + D.x) / 2 - (mx * c - my * s), y: (A.y + D.y) / 2 - (mx * s + my * c) } };
}

const EN_CAMPO = new WeakMap<BattleTicket, { spawns: Spawns; frente: string; plaza: Plaza & { centro: P; giro: number } }>();
/** La plaza del ticket en el campo (con el origen de su plano en `centro`, girado `giro`), o null si no es un asedio con su foto. */
export function plazaEnCampo(t: BattleTicket, spawns: Spawns): (Plaza & { centro: P; giro: number }) | null {
  const ya = EN_CAMPO.get(t), frente = JSON.stringify(spawns.frente ?? null);
  if (ya && ya.spawns.atacante.x === spawns.atacante.x && ya.spawns.atacante.y === spawns.atacante.y && ya.frente === frente) return ya.plaza;
  const p = planoDePlaza(t, spawns.frente);
  if (!p) return null;
  const { centro, giro } = colocarPlaza(spawns, p), c = Math.cos(giro), s = Math.sin(giro);
  const en = (q: P): P => ({ x: centro.x + q.x * c - q.y * s, y: centro.y + q.x * s + q.y * c });
  const de = (q: P): P => { const dx = q.x - centro.x, dy = q.y - centro.y; return { x: dx * c + dy * s, y: -dx * s + dy * c }; };
  const vec = (q: P): P => ({ x: q.x * c - q.y * s, y: q.x * s + q.y * c });
  const caja = <T extends Caja>(x: T): T => ({ ...x, ...en(x), giro: x.giro + giro });
  const sitio = (q: SitioDeTorre): SitioDeTorre => { const n = vec({ x: q.nx, y: q.ny }); return { ...q, ...en(q), nx: n.x, ny: n.y }; };
  const mapa = <T extends Record<string, P | undefined>>(o: T): T => Object.fromEntries(Object.entries(o).map(([q, v]) => [q, v && en(v)])) as T;
  const plaza = {
    ...p, centro, giro,
    casas: p.casas.map(caja), lienzos: p.lienzos.map(caja), muros: p.muros.map(caja), torreones: p.torreones.map(caja), pilares: p.pilares.map(caja), torres: p.torres.map(caja), subidas: p.subidas.map(caja), subidasPosibles: p.subidasPosibles.map(caja), calles: p.calles.map(caja), puentes: p.puentes.map(caja), escaleras: p.escaleras.map(caja),
    estacas: p.estacas.map((e) => ({ celda: e.celda, cajas: e.cajas.map(caja) })),
    celdas: p.celdas.map((q) => ({ ...q, ...en(q), n: vec(q.n) })),
    puertas: p.puertas.map((q) => ({ ...q, a: en(q.a), b: en(q.b), centro: en(q.centro), n: vec(q.n) })),
    asedio: p.asedio.map(sitio), masAsedio: p.masAsedio.map(sitio),
    banderas: mapa(p.banderas), suministros: mapa(p.suministros), placas: mapa(p.placas),
    dentro: (q: P) => p.dentro(de(q)),
    alcanza: (q: P) => p.alcanza(de(q)),
  };
  EN_CAMPO.set(t, { spawns, frente, plaza });
  return plaza;
}

/** De cada celda de la muralla de `f`, sus vecinas en el anillo (`vecinasDeMuro`, en el plano) y la altura del suelo en su centro: una vez por
 * plaza (su campo no cambia). */
const ANILLO = new WeakMap<Plaza, { vecinas: number[][]; alturas: number[] }>();

/** La altura (m del campo) de lo alto del muro de la plaza `f` (en el campo) en (x, y), con el `suelo` del campo: el paso del muro o de un
 * torreón, sobre la terraza de su celda y, hacia una vecina más alta, en rampa (`enRampa`, como lo pinta la visita); fuera de él, en una
 * subida, de su pie a lo alto del muro donde arrima; null si ahí no hay nada de eso. */
export function arribaDePlaza(f: Plaza & { centro: P; giro: number }, x: number, y: number, suelo: (x: number, y: number) => number): number | null {
  let anillo = ANILLO.get(f);
  if (!anillo) ANILLO.set(f, (anillo = { vecinas: vecinasDeMuro(f.celdas.map((q) => dePlano(f, q)), CELDA), alturas: f.celdas.map((q) => suelo(q.x, q.y)) }));
  const { vecinas, alturas } = anillo;
  const paso = (q: P): number => {
    let i = 0;
    f.celdas.forEach((c, j) => { if (lejos(c, q) < lejos(f.celdas[i]!, q)) i = j; });
    return enRampa(f.celdas, alturas, vecinas, i, q) + f.arriba;
  };
  const q = { x, y };
  // lo alto del muro antes que una subida que lo pise (la de una celda en codo)
  for (const c of f.muros) if (aCajaDePlaza(c, q) === 0) return paso(q);
  for (const c of f.subidas) if (aCajaDePlaza(c, q) === 0) {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), lu = (x - c.x) * ux + (y - c.y) * uy, pie = suelo(x, y);
    const arriba = paso({ x: c.x + ux * (c.ancho / 2 + 1), y: c.y + uy * (c.ancho / 2 + 1) });
    return pie + (arriba - pie) * Math.min(1, Math.max(0, lu / (c.ancho - f.tope) + 0.5 - f.tope / 2 / (c.ancho - f.tope)));
  }
  return null;
}

/** El escalón entre dos terrazas de la muralla (`limitarMuro`): un cuarto de celda, en m. */
export const ESCALON = CELDA / 4;

/** La plaza `f` (en el campo) sobre el `suelo` de su campo: las torres de asedio, solo donde el pie de la torre queda a un escalón o menos de
 * la altura del pie del muro (otro tramo, de `masAsedio`; la torre se hace alta para el más alto de sus sitios y baja el puente al borde del
 * suyo, `vista.ts`); y `llega`, si una escala en el sitio `c` (`sitioDeEscala`)
 * llega del suelo al borde: no donde lo que sube pasa de lo que mide el muro más un escalón. El largo de la escala, el que haga falta. */
export function plazaSobreRelieve<F extends Plaza & { centro: P; giro: number }>(f: F, suelo: (x: number, y: number) => number): F & { llega: (c: Caja) => boolean } {
  const torre = (s: SitioDeTorre): boolean => {
    const a = arribaDePlaza(f, s.x - s.nx * (s.cara - 1), s.y - s.ny * (s.cara - 1), suelo), d = s.cara + TORRE.lado / 2;
    return a !== null && Math.abs(a - f.arriba - suelo(s.x + s.nx * d, s.y + s.ny * d)) <= ESCALON + 0.01;
  };
  const llega = (c: Caja): boolean => {
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), a = arribaDePlaza(f, c.x + ux * (c.ancho / 2 - ESCALA.dentro / 2), c.y + uy * (c.ancho / 2 - ESCALA.dentro / 2), suelo);
    return a !== null && f.alcanza(c) && a - suelo(c.x - (ux * c.ancho) / 2, c.y - (uy * c.ancho) / 2) <= f.arriba + ESCALON;
  };
  return { ...f, asedio: [...f.asedio, ...f.masAsedio].filter(torre).slice(0, 4), llega };
}

/** Dónde nace cada escuadra de un bando en la plaza `f` (en el campo), en el orden de `medidas`: el defensor, dentro (lo más cerca de su base);
 * el atacante, junto a su placa; donde quepa entera (+1 m) sin pisar nada ni a otra (ni a las `desplegadas`). Null para la que no cabe. */
export function sitiosDePlaza(f: Plaza & { centro: P; giro: number }, lado: 'atacante' | 'defensor', medidas: { frente: number; fondo: number }[], desplegadas: { x: number; y: number; rumbo: number; frente: number; fondo: number }[] = []): ({ x: number; y: number; rumbo: number } | null)[] {
  const solidos = [...f.casas, ...f.lienzos, ...f.estacas.flatMap((e) => e.cajas), ...f.pilares, ...f.torres, ...f.subidas];
  const desde = lado === 'defensor' ? f.banderas.base : f.placas.atacante, hacia = lado === 'defensor' ? (f.puertas[0]?.centro ?? f.placas.atacante) : f.banderas.base;
  const huecos: Caja[] = desplegadas.map((d) => ({ x: d.x, y: d.y, ancho: d.fondo, fondo: d.frente, giro: d.rumbo }));
  const sitios: P[] = [];
  for (let y = -220; y <= 220; y += 6) for (let x = -220; x <= 220; x += 6) {
    const q = { x: desde.x + x, y: desde.y + y };
    if (!f.nivel || (lado === 'defensor' || f.levantamiento ? f.dentro(q) : f.fase === 'interior' || !f.dentro(q))) sitios.push(q);
  }
  // en el interior, con el atacante ya dentro: el defensor, a `PLAZA.calle` m o más de su placa, y el atacante, no más allá de ella hacia la base
  // (los rebeldes, que son muchos y nacen entre casas, a la mitad de esa distancia o más)
  if (f.fase === 'interior') {
    const de = f.placas.atacante, hastaBase = lejos(de, f.banderas.base);
    for (let i = sitios.length - 1; i >= 0; i--) if (lado === 'defensor' ? lejos(sitios[i]!, de) < PLAZA.calle : lejos(sitios[i]!, f.banderas.base) < (f.levantamiento ? hastaBase / 2 : hastaBase - 10)) sitios.splice(i, 1);
  }
  // el defensor y los rebeldes, solo donde se llega andando a la puerta principal: no en un patio ni en la franja de junto al muro que cierran las casas
  if (f.nivel && f.puertas[0] && (lado === 'defensor') !== f.levantamiento) {
    const llega = desdeLaPuerta(f, solidos);
    for (let i = sitios.length - 1; i >= 0; i--) if (!llega(sitios[i]!)) sitios.splice(i, 1);
  }
  sitios.sort((a, b) => lejos(a, desde) - lejos(b, desde));
  const cerca = (c: Caja, r: number) => solidos.filter((s) => lejos(s, c) < r + Math.hypot(s.ancho, s.fondo) / 2);
  const cabe = (frente: number, fondo: number, rumboEn: (q: P) => number) => {
    for (const q of sitios) {
      const rumbo = rumboEn(q), c: Caja = { ...q, ancho: fondo + 2, fondo: frente + 2, giro: rumbo }, r = Math.hypot(c.ancho, c.fondo) / 2;
      if ([...cerca(c, r), ...huecos].some((s) => tocan(s, c))) continue;
      huecos.push(c);
      return { ...q, rumbo };
    }
    return null;
  };
  // de cara al enemigo; si así no cabe, a lo largo de una calle
  return medidas.map(({ frente, fondo }) => cabe(frente, fondo, (q) => Math.atan2(hacia.y - q.y, hacia.x - q.x)) ?? cabe(frente, fondo, () => f.giro) ?? cabe(frente, fondo, () => f.giro + Math.PI / 2));
}

/** ¿Se llega andando desde la boca de dentro de la puerta principal de `f` a `q`, sin pisar `solidos`? En una rejilla de 2 m alrededor de la
 * plaza (sin el relieve: lo que encierra es lo construido). */
function desdeLaPuerta(f: Plaza & { centro: P }, solidos: Caja[]): (q: P) => boolean {
  const C = 2, R = 260, n = (2 * R) / C, x0 = f.centro.x - R, y0 = f.centro.y - R, cerrado = new Uint8Array(n * n), visto = new Uint8Array(n * n);
  const en = (q: P) => { const i = Math.floor((q.x - x0) / C), j = Math.floor((q.y - y0) / C); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
  for (const s of solidos) {
    const r = Math.hypot(s.ancho, s.fondo) / 2 + C;
    for (let y = s.y - r; y <= s.y + r; y += C) for (let x = s.x - r; x <= s.x + r; x += C) {
      const k = en({ x, y });
      if (k >= 0 && aCajaDePlaza(s, { x: x0 + (k % n) * C + C / 2, y: y0 + Math.floor(k / n) * C + C / 2 }) <= 0.5) cerrado[k] = 1;
    }
  }
  const p = f.puertas[0]!, k0 = en({ x: p.centro.x - p.n.x * 12, y: p.centro.y - p.n.y * 12 }), cola = [k0];
  if (k0 < 0 || cerrado[k0]) return () => true;
  visto[k0] = 1;
  while (cola.length) {
    const k = cola.pop()!, i = k % n;
    for (const v of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) if (v >= 0 && v < n * n && !visto[v] && !cerrado[v]) { visto[v] = 1; cola.push(v); }
  }
  return (q) => { const k = en(q); return k >= 0 && visto[k] === 1; };
}

/** ¿Se tocan las cajas `a` y `b`? (ejes separadores). */
function tocan(a: Caja, b: Caja): boolean {
  for (const g of [a.giro, a.giro + Math.PI / 2, b.giro, b.giro + Math.PI / 2]) {
    const ux = Math.cos(g), uy = Math.sin(g), medio = (c: Caja) => (Math.abs(Math.cos(c.giro - g)) * c.ancho + Math.abs(Math.sin(c.giro - g)) * c.fondo) / 2;
    if (Math.abs((b.x - a.x) * ux + (b.y - a.y) * uy) > medio(a) + medio(b)) return false;
  }
  return true;
}

/** Lo de arriba de una subida que no se pisa desde el suelo (como en el fuerte, `obraDeFuerte`). */
export const topeDeSubida = (c: Caja, tope: number): Caja => ({ ...c, x: c.x + Math.cos(c.giro) * (c.ancho / 2 - tope / 2), y: c.y + Math.sin(c.giro) * (c.ancho / 2 - tope / 2), ancho: tope });

/** El trazado de la batalla de la plaza `f` (en el campo): lo que no se pisa desde el suelo (casas, muro, pilares de las puertas, torres y lo
 * alto de las subidas; la empalizada y las hojas de las puertas las pone el muro, `servidor-batalla/muro.ts`), las banderas y los suministros. */
export function trazadoDePlaza(f: Plaza & { centro: P; giro: number }): Trazado {
  const sin = (centro: P) => ({ centro, eje: { x: 1, y: 0 }, lado: 0, tramos: [] });
  return {
    aldea: false, nivel: f.nivel, recurso: '', cultivo: null, centro: f.banderas.base, cerca: [], campos: [], extraccion: null,
    casas: [...f.casas, ...f.lienzos, ...f.pilares, ...f.torres, ...f.subidas.map((c) => topeDeSubida(c, f.tope))],
    calles: f.calles,
    campamentos: { atacante: sin(f.placas.atacante), defensor: sin(f.banderas.base) },
    banderas: { atacante: f.banderas.atacante, defensor: f.banderas.base, centro: f.banderas.a, otras: [f.banderas.a, f.banderas.b] },
    suministros: { atacante: f.suministros.atacante, defensor: f.suministros.base },
    plaza: f,
  };
}
