// Las murallas de la plaza: cada celda del recinto lleva su tramo, que va de su centro hacia sus vecinas de la rejilla (las de lado y, en
// diagonal, las que no une ya una de lado); así el muro no sale de sus celdas (entre dos celdas en diagonal, los tramos se juntan en la esquina
// que comparten) y se ve lo mismo que en el 2D, venga la lista en el orden que venga. Antes iba hacia la celda de antes y la de después de la
// lista: en un anillo grueso (un codo con una celda de más, una celda que sobresale junto a la puerta) la vista caía al orden de obra del motor,
// que deja esas celdas para el final, y salía un muro de punta a punta por encima de los edificios (Víctor, 2026-11-10).
//   Nivel 1: empalizada de estacas sobre un talud de tierra, con su foso por fuera; torres de vigía de madera; puerta con sus hojas, entre dos
//            torres de madera unidas por una pasarela.
//   Nivel 2: zócalo de piedra y muro de adobe con almenas; torres en bastión semicircular (Los Millares) con su garita; puerta entre dos torres
//            cuadradas que salen del muro, con el muro corrido por encima del paso.
//   Nivel 3: muro ciclópeo de bloques grandes con adarve y almenas; torres cuadradas macizas; la puerta de los leones (Micenas) entre dos torres.
// Las torres de la puerta (Víctor, 2026-11-03: «puertas de muralla de verdad, con una torre a cada lado, incluso en la empalizada») van en las
// celdas de muro de cada lado del paso: el motor no cambia y nada sale de sus celdas.
// Lo comprometido y aún no levantado: la zanja marcada con estacas. Con una mejora en obra, las celdas ya mejoradas van con el nivel nuevo.
// La puerta resalta del muro (Víctor, 2026-11-08: «en la maqueta la puerta casi no se distingue del resto del muro»): en los tres niveles, las
// hojas entreabiertas hacia dentro (con bandas de bronce en la piedra), pendones rojos en las torres de la puerta y fuego a los lados del paso;
// en la empalizada, además, el puente de tablas sobre el foso y el bucráneo en el dintel; en la de adobe, el umbral enlosado y el marco
// enlucido con el dintel pintado de rojo; en la ciclópea, las jambas y el dintel de piedra clara y el relieve de los leones en el triángulo.
// Las Eras (Víctor, 2026-11-16; `RecintoEnVista.epoca`, la Era de la plaza entera, sin punto): lo de arriba es la Era I, pieza a pieza. Desde la
// II, el muro de piedra (nivel 2) y la muralla con adarve (nivel 3) se visten de su época (`muroDeEra`): piedra en seco tosca en la II, adobe con
// vigas de atado sobre zócalo de piedra en la III, sillería en hiladas con torres cuadradas en la IV y con torres redondas más altas en la V. La
// empalizada (nivel 1) es de todas las Eras. Ninguna Era se ve más débil que la anterior (`FABRICAS`).
import { COLOR } from './config';
import { hash3, type CeldaDeMuro, type RecintoEnVista } from './estado';
import { mezclar, oscurecer, type Piezas } from './piezas';
import { colorHex } from '../sigilo/sigilo';
import type { Sigilo } from '../tiposDominio';
import type { CiudadEnVista } from './estado';
import type { MuroParaAplanar } from '../batalla/campo/aldea';

type V = { x: number; y: number };

/** Lo que necesita cada celda para montarse: su centro, sus medios tramos, hacia dónde mira el tramo (`t`) y hacia fuera (`n`). */
interface Tramo {
  c: CeldaDeMuro;
  /** Los extremos de sus medios tramos (hacia cada vecina). */
  hacia: V[];
  /** Por cada medio tramo, si va hacia otra celda de puerta (el paso sigue: ni estacas ni muro). */
  aPuerta: boolean[];
  /** Por cada medio tramo, qué trozo de él se levanta (de 0, su centro, a 1): el paso de la puerta queda libre de muro. */
  trozo: [number, number][];
  /** Sus vecinas (su puesto en la lista del recinto). */
  vecinas: number[];
  t: V;
  n: V;
  k: number;
}

/** Lo alto del paso del muro de la Era I por nivel (ul): el de la piedra y el adobe (2) y el de la ciclópea (3); la empalizada no se pisa. La
 * batalla de la plaza pone a sus hombres a esa altura (`batalla/campo/plaza.ts`). */
export const ALTO_DE_ADARVE = [0, 0, 2.2, 3.0];
/** El grueso del muro de piedra de todas las Eras (ul): 12,6 m, el paso de lo alto en la batalla de la plaza, donde caben dos escuadras frente a
 * frente (`PLAZA.adarve`); sus torres salen hacia fuera, 10 m (`SALE`), como las de la batalla. */
export const GRUESO = 2.77;
const SALE = 2.2;
/** Medio paso de la puerta de piedra (ul): 10,65 m de hueco, el de la batalla. */
export const MEDIO_PASO = 1.17;

const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const DIAGONALES = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;

/** El lado de una celda: el del recinto o, si no lo trae, el menor paso entre dos celdas. */
export function ladoDe(r: RecintoEnVista): number {
  if (r.lado) return r.lado;
  let l = Infinity;
  for (const a of r.celdas) for (const b of r.celdas) {
    const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    if (d > 1e-6 && d < l) l = d;
  }
  return Number.isFinite(l) ? l : 3;
}

/**
 * Las vecinas de cada celda del muro en la rejilla (su puesto en `celdas`): las de lado y, en diagonal, solo las que no une ya una celda de lado
 * de las dos (en un codo el muro dobla por la celda del codo; en una escalera en diagonal, va de esquina a esquina). Nunca una celda que no está
 * al lado, sea cual sea el orden de la lista.
 */
export function vecinasDeMuro(celdas: readonly { x: number; y: number }[], lado: number): number[][] {
  const clave = (c: number, f: number): string => `${c},${f}`;
  const sitio = celdas.map((k) => [Math.round(k.x / lado - 0.5), Math.round(k.y / lado - 0.5)] as const);
  const indice = new Map(sitio.map(([c, f], i) => [clave(c, f), i]));
  return sitio.map(([c, f], i) => {
    const v: number[] = [];
    for (const [dc, df] of LADOS) {
      const j = indice.get(clave(c + dc, f + df));
      if (j !== undefined && j !== i) v.push(j);
    }
    for (const [dc, df] of DIAGONALES) {
      const j = indice.get(clave(c + dc, f + df));
      if (j === undefined || j === i || indice.has(clave(c + dc, f)) || indice.has(clave(c, f + df))) continue;
      v.push(j);
    }
    return v;
  });
}

/** La altura del paso del muro en `q`, de la celda `i` de las `centros` (con sus `alturas` y sus `vecinas` en el anillo): la de su celda y, en la
 * mitad que da a una vecina más alta (la vecina hacia la que cae `q`), en rampa hasta la de ella en el borde entre las dos (lo que se sube de una
 * terraza a la siguiente, que `limitarMuro` deja en un escalón como mucho). La misma en la visita (el dibujo) y en la batalla (por dónde se anda). */
export function enRampa(centros: readonly V[], alturas: readonly number[], vecinas: readonly number[][], i: number, q: V): number {
  const a = centros[i]!, h = alturas[i]!, qx = q.x - a.x, qy = q.y - a.y, lq = Math.hypot(qx, qy);
  let mejor = -2, sube = 0;
  for (const j of vecinas[i]!) {
    const b = centros[j]!, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, cos = lq ? (qx * dx + qy * dy) / (lq * l) : 0;
    if (cos <= mejor) continue;
    mejor = cos;
    sube = Math.max(0, alturas[j]! - h) * Math.min(1, Math.max(0, (2 * (qx * dx + qy * dy)) / (l * l)));
  }
  return h + sube;
}

/** La muralla de la ciudad `c` para aplanar el terreno bajo ella (`aplanarHuellas`), en m desde su centro (`k` m por ul): las celdas de todos sus
 * recintos, como las huellas de `huellasDe`; llanas las puertas y las torres; y sus vecinas en el anillo. */
export function muroParaAplanar(c: CiudadEnVista, k: number): MuroParaAplanar {
  const T = c.celda, m: MuroParaAplanar = { cajas: [], plana: [], vecinas: [] };
  for (const r of c.recintos) {
    const desde = m.cajas.length;
    for (const e of r.celdas) {
      const q = { x: e.x - T / 2, y: e.y - T / 2 };
      m.cajas.push({ x0: q.x * k, y0: q.y * k, x1: (q.x + T) * k, y1: (q.y + T) * k });
      m.plana.push(e.clase !== 'muro');
    }
    for (const vs of vecinasDeMuro(r.celdas, T)) m.vecinas.push(vs.map((j) => desde + j));
  }
  return m;
}

const lejos = (a: V, b: V): number => Math.hypot(a.x - b.x, a.y - b.y);

/** El eje de lo ancho de la puerta de la celda `c` (con sus `vecinas` y `t`, el del muro en ella): el de la rejilla que sigue la vecina en
 * línea recta, o el más cercano a `t`; así mira de frente a la calle que la cruza aunque el muro doble a su lado. Lo usa también la batalla
 * (`batalla/campo/plaza.ts`), para que su paso, sus pilares y sus hojas casen con lo que se ve. */
export function ejeDePuerta(c: V, vecinas: V[], t: V): V {
  const recta = vecinas.find((q) => q.x === c.x || q.y === c.y), aLoAncho = recta ? recta.y === c.y : Math.abs(t.x) >= Math.abs(t.y);
  return aLoAncho ? { x: 1, y: 0 } : { x: 0, y: 1 };
}

function tramos(r: RecintoEnVista): Tramo[] {
  const vecinas = vecinasDeMuro(r.celdas, ladoDe(r));
  const ts = r.celdas.map((c, i) => {
    const vs = vecinas[i]!;
    const hacia = vs.map((j) => ({ x: (c.x + r.celdas[j]!.x) / 2, y: (c.y + r.celdas[j]!.y) / 2 }));
    const aPuerta = vs.map((j) => c.clase === 'puerta' && r.celdas[j]!.clase === 'puerta');
    // por dónde va el muro: entre las dos vecinas más opuestas (con dos, esas; con una, hacia ella)
    let a: CeldaDeMuro = c, b: CeldaDeMuro = c;
    if (vs.length === 1) b = r.celdas[vs[0]!]!;
    for (const x of vs) for (const y of vs) {
      const p = r.celdas[x]!, q = r.celdas[y]!;
      if (x < y && lejos(p, q) > lejos(a, b)) { a = p; b = q; }
    }
    let tx = b.x - a.x, ty = b.y - a.y;
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    if (vs.length === 0) { tx = 1; ty = 0; }
    // la puerta mira de frente a la calle que la cruza, aunque el muro doble a su lado
    if (c.clase === 'puerta') ({ x: tx, y: ty } = ejeDePuerta(c, vs.map((j) => r.celdas[j]!), { x: tx, y: ty }));
    // hacia fuera: la perpendicular que se aleja del centro de la plaza
    let nx = ty, ny = -tx;
    if (nx * c.x + ny * c.y < 0) { nx = -nx; ny = -ny; }
    return { c, hacia, aPuerta, trozo: hacia.map((): [number, number] => [0, 1]), vecinas: vs, t: { x: tx, y: ty }, n: { x: nx, y: ny }, k: i };
  });
  for (const g of ts) if (g.c.clase === 'puerta') g.vecinas.forEach((j, i) => {
    // el muro, tan grueso, empieza donde su esquina ya no entra en el paso
    const o = ts[j]!, dx = o.c.x - g.c.x, dy = o.c.y - g.c.y, l = Math.hypot(dx, dy), cos = Math.abs(dx * g.t.x + dy * g.t.y) / l, sen = Math.sqrt(Math.max(0, 1 - cos * cos));
    const libre = (MEDIO_PASO + 0.02 + (GRUESO / 2 + 0.06) * sen) / (Math.max(cos, 1e-6) * (l / 2));
    g.trozo[i] = [Math.min(1, libre), 1];
    if (o.c.clase !== 'puerta') o.trozo[o.vecinas.indexOf(g.k)] = [0, Math.max(0, Math.min(1, 2 - libre))];
  });
  return ts;
}

/** Donde el muro dobla junto a una puerta, lo que une su jamba con la celda en diagonal: el centro y las medidas de su caja, a lo largo de `t` y de `n`. */
function rincones({ c, hacia, t, n }: Tramo): { x: number; z: number; ancho: number; fondo: number }[] {
  return hacia.flatMap((h) => {
    const u = (h.x - c.x) * t.x + (h.y - c.y) * t.y, v = (h.x - c.x) * n.x + (h.y - c.y) * n.y;
    if (c.clase !== 'puerta' || Math.abs(u) < 1e-6 || Math.abs(v) < 1e-6) return [];
    const a = Math.sign(u) * (MEDIO_PASO + 0.85), b = Math.sign(v) * 1.4;
    return [{ x: c.x + t.x * a + n.x * b, z: c.y + t.y * a + n.y * b, ancho: 1.1, fondo: 1.7 }];
  });
}

/** Una caja a lo largo de un medio tramo, desplazada `d` hacia fuera. */
function aLoLargo(p: Piezas, color: number, tr: Tramo, h: V, grueso: number, alto: number, y = 0, d = 0, alarga = 0, trozo: readonly [number, number] = [0, 1]): void {
  const dx = h.x - tr.c.x, dy = h.y - tr.c.y, [f, e] = trozo;
  const x0 = tr.c.x + dx * f + tr.n.x * d, z0 = tr.c.y + dy * f + tr.n.y * d, x1 = tr.c.x + dx * e + tr.n.x * d, z1 = tr.c.y + dy * e + tr.n.y * d;
  const l = Math.hypot(x1 - x0, z1 - z0) + alarga;
  if (l < 0.05) return;
  const g = Math.atan2(z1 - z0, x1 - x0);
  p.caja(color, x0 + (Math.cos(g) * l) / 2, z0 + (Math.sin(g) * l) / 2, l, grueso, alto, g, y);
}

/** Puntos repartidos a lo largo de un medio tramo (sin el centro), desplazados `d` hacia fuera. */
function puntos(tr: Tramo, h: V, paso: number, d: number): V[] {
  const dx = h.x - tr.c.x, dy = h.y - tr.c.y, l = Math.hypot(dx, dy), n = Math.max(1, Math.round(l / paso)), r: V[] = [];
  for (let i = 1; i <= n; i++) r.push({ x: tr.c.x + (dx * i) / n + tr.n.x * d, y: tr.c.y + (dy * i) / n + tr.n.y * d });
  return r;
}

const giroDe = (v: V): number => Math.atan2(v.y, v.x);

// ───────────────────────────── Lo que hace resaltar la puerta ─────────────────────────────

/**
 * Una hoja de la puerta entreabierta hacia dentro: colgada en `bisagra`, cerrada iría hacia −`s`·`t` (el medio del paso) y se abre 60° hacia
 * dentro (−`n`). De tablas, con `bandas` bandas cruzadas de `banda` (de bronce en la piedra).
 */
function hoja(p: Piezas, bisagra: V, t: V, n: V, s: number, largo: number, alto: number, y: number, color: number, banda: number, bandas: number): void {
  if (!conHojas) return;
  const c = Math.cos(Math.PI / 3), si = Math.sin(Math.PI / 3);
  const dx = -t.x * s * c - n.x * si, dy = -t.y * s * c - n.y * si, g = Math.atan2(dy, dx);
  const x = bisagra.x + (dx * largo) / 2, z = bisagra.y + (dy * largo) / 2;
  p.caja(color, x, z, largo, 0.09, alto, g, y);
  for (let k = 0; k < bandas; k++) p.caja(banda, x, z, largo + 0.01, 0.12, 0.08, g, y + (alto * (k + 0.5)) / bandas - 0.04);
}

/**
 * El blasón de la Facción dueña en un pendón de la puerta (Víctor, 2026-11-16): dónde va el plano con el sigilo, en la cara de fuera del paño
 * (`n`), centrado sobre la franja ocre con su margen. `y` es su centro; `ancho` y `alto`, los del escudo (de 100 × 120, como el SVG del sigilo).
 */
export interface Blason { x: number; z: number; y: number; ancho: number; alto: number; nx: number; nz: number }

/** Lo que llevan los pendones mientras se monta la muralla de una plaza con dueño: el color del paño y los blasones que se van anotando. */
let estandarte: { panio: number; blasones: Blason[] } | null = null;
/** ¿Con las hojas de las puertas? (`montarMurallas`, `sinHojas`). */
let conHojas = true;

/** El paño de los pendones de una Facción: el color de su campo, algo oscurecido, para que su escudo no se pierda. */
export function colorDePanio(sigilo: Sigilo): number {
  return oscurecer(parseInt(colorHex(sigilo.colorPrimarioId).slice(1, 7), 16), 0.78);
}

/**
 * Un pendón con su franja ocre, colgado de su vara contra la cara de fuera (`n`): centrado en `q`, de `ancho` a lo largo de `g`, de `y0` a `y1`.
 * Rojo; con la plaza de una Facción, del color de su campo, y anota dónde va su blasón (`estandarte`).
 */
function pendon(p: Piezas, q: V, g: number, ancho: number, y0: number, y1: number, n: V): void {
  p.caja(estandarte?.panio ?? COLOR.rojo, q.x, q.y, ancho, 0.04, y1 - y0, g, y0);
  if (estandarte) {
    const b0 = y0 + 0.32, b1 = y1 - 0.08, w = Math.min(ancho * 0.8, (b1 - b0) / 1.2), fuera = 0.03;
    estandarte.blasones.push({ x: q.x + n.x * fuera, z: q.y + n.y * fuera, y: (b0 + b1) / 2, ancho: w, alto: w * 1.2, nx: n.x, nz: n.y });
  }
  p.caja(COLOR.ocre, q.x, q.y, ancho + 0.02, 0.06, 0.14, g, y0 + 0.14);
  p.caja(COLOR.maderaOscura, q.x, q.y, ancho + 0.18, 0.07, 0.07, g, y1);
}

/** Cuelga unos pendones como los de las puertas de la muralla, con el `sigilo` de la Facción dueña si lo hay; devuelve sus blasones. */
export function colgarPendones(p: Piezas, sitios: { q: V; g: number; ancho: number; y0: number; y1: number; n: V }[], sigilo?: Sigilo): Blason[] {
  estandarte = sigilo ? { panio: colorDePanio(sigilo), blasones: [] } : null;
  for (const { q, g, ancho, y0, y1, n } of sitios) pendon(p, q, g, ancho, y0, y1, n);
  const blasones = estandarte?.blasones ?? [];
  estandarte = null;
  return blasones;
}

/** Un brasero de bronce encendido, de pie a un lado del paso. */
function brasero(p: Piezas, x: number, z: number, alto = 0.75): void {
  p.poste(COLOR.bronce, x, z, alto, 0.07);
  p.forma('cupula', COLOR.bronce, x, z, 0.34, 0.34, 0.12, 0, alto);
  p.forma('cono', COLOR.fuego, x, z, 0.2, 0.2, 0.28, 0, alto + 0.05);
}

/** Una antorcha en su soporte, contra un poste (en `q`) y hacia fuera (`n`), a la altura `y`. */
function antorcha(p: Piezas, q: V, n: V, y: number): void {
  const x = q.x + n.x * 0.2, z = q.y + n.y * 0.2;
  p.caja(COLOR.maderaOscura, (q.x + x) / 2, (q.y + z) / 2, 0.24, 0.06, 0.06, giroDe(n), y);
  p.poste(COLOR.maderaOscura, x, z, 0.32, 0.06, y);
  p.forma('cono', COLOR.fuego, x, z, 0.16, 0.16, 0.26, 0, y + 0.3);
}

// ───────────────────────────── Nivel 1: empalizada ─────────────────────────────

/** Un paso de puerta: sus celdas en fila (dos de puerta que se tocan son una puerta ancha) y la celda de muro que lo flanquea por cada lado. */
interface Paso { celdas: Tramo[]; flancos: [Tramo | undefined, Tramo | undefined] }

/**
 * Los pasos de las puertas del recinto: cada grupo de celdas de puerta que se tocan, en fila de una punta a la otra, con la celda de muro que
 * lo flanquea por cada lado (la vecina que más se aparta del paso a lo largo de él): llevan las torres de la puerta. Solo vecinas de verdad.
 */
function pasosDePuerta(ts: readonly Tramo[]): Paso[] {
  const visto = new Set<number>(), pasos: Paso[] = [];
  for (const tr of ts) {
    if (tr.c.clase !== 'puerta' || visto.has(tr.k)) continue;
    const grupo: Tramo[] = [], pila = [tr.k];
    visto.add(tr.k);
    while (pila.length) {
      const i = pila.pop()!;
      grupo.push(ts[i]!);
      for (const j of ts[i]!.vecinas) if (!visto.has(j) && ts[j]!.c.clase === 'puerta') { visto.add(j); pila.push(j); }
    }
    // el eje del paso: de una punta a la otra del grupo; con una sola celda, el del muro
    let a = grupo[0]!, b = grupo[0]!;
    for (const x of grupo) for (const y of grupo) if (lejos(x.c, y.c) > lejos(a.c, b.c)) { a = x; b = y; }
    const l = lejos(a.c, b.c), t = l > 1e-6 ? { x: (b.c.x - a.c.x) / l, y: (b.c.y - a.c.y) / l } : a.t;
    const sobreElEje = (x: Tramo, desde: Tramo): number => (x.c.x - desde.c.x) * t.x + (x.c.y - desde.c.y) * t.y;
    grupo.sort((x, y) => sobreElEje(x, a) - sobreElEje(y, a));
    const flanco = (g: Tramo, s: number): Tramo | undefined => {
      let mejor: Tramo | undefined, m = 1e-6;
      for (const j of g.vecinas) {
        const x = ts[j]!;
        if (x.c.clase === 'puerta') continue;
        const d = s * sobreElEje(x, g);
        if (d > m) { m = d; mejor = x; }
      }
      return mejor;
    };
    pasos.push({ celdas: grupo, flancos: [flanco(grupo[0]!, -1), flanco(grupo[grupo.length - 1]!, 1)] });
  }
  return pasos;
}

/**
 * Los ejes de la torre de una puerta: los de la celda (no los del tramo), con `n` hacia fuera. Así, en una esquina del anillo, donde el tramo va
 * en diagonal, la torre no sale de su celda.
 */
function ejesDeTorre(tr: Tramo): { g: number; n: V } {
  const g = Math.round(giroDe(tr.t) / (Math.PI / 2)) * (Math.PI / 2);
  const n = { x: -Math.sin(g), y: Math.cos(g) };
  return { g, n: n.x * tr.n.x + n.y * tr.n.y < 0 ? { x: -n.x, y: -n.y } : n };
}

/** El sitio de la torre de una celda que flanquea la puerta: en su centro, algo hacia fuera. */
const sitioDeTorre = (tr: Tramo, fuera: number): V => { const { n } = ejesDeTorre(tr); return { x: tr.c.x + n.x * fuera, y: tr.c.y + n.y * fuera }; };

/** `abierto`: el ancho del paso (ul) sin hojas, todo el de la celda de puerta, y sin talud, foso ni puente, con las estacas juntas (que se tocan, 0,17 de grueso), en el suelo y en la línea del muro
 * (los campamentos de la batalla, donde los hombres pisan el campo y chocan en esa línea); 0, la de siempre. */
function empalizada(p: Piezas, tr: Tramo, paso: Tramo[] | null, flancos: readonly (Tramo | undefined)[] = [], flanco = false, abierto = 0): void {
  // las estacas, `fuera` de la línea del muro; el centro de las torres de la puerta (lado 1,5), a horcajadas o, en la batalla, detrás de ellas
  const { c } = tr, puerta = c.clase === 'puerta', fuera = abierto ? 0 : 0.3, torre = abierto ? -0.8 : 0.1;
  // el talud y el foso
  if (!abierto) {
    p.caja(COLOR.talud, c.x, c.y, 1.5, 1.5, 0.42, giroDe(tr.t));
    for (const h of tr.hacia) {
      aLoLargo(p, COLOR.talud, tr, h, 1.5, 0.42);
      aLoLargo(p, COLOR.foso, tr, h, 0.55, 0.03, 0, 1.15, 0.3);
    }
  }
  // las estacas, sobre el talud, un poco hacia fuera; en la puerta, el paso queda libre
  const est = (q: V, k: number): void => {
    if (puerta && Math.hypot(q.x - c.x, q.y - c.y) < (abierto ? abierto / 2 + 0.01 : 0.75)) return;
    p.poste(mezclar(COLOR.madera, COLOR.maderaOscura, hash3(Math.round(q.x * 10), Math.round(q.y * 10), 5)), q.x, q.y, 1.55 + 0.35 * hash3(Math.round(q.x * 10), Math.round(q.y * 10), k), 0.17, abierto ? 0 : 0.38);
  };
  if (!puerta) est({ x: c.x + tr.n.x * fuera, y: c.y + tr.n.y * fuera }, 1);
  tr.hacia.forEach((h, j) => { if (!tr.aPuerta[j]) puntos(tr, h, abierto ? 0.15 : 0.22, fuera).forEach((q, k) => est(q, k + 2)); });
  // la torre de la puerta, más alta y más ancha que las de vigía (si la celda ya era de torre, la de la puerta va en su lugar)
  if (flanco) {
    const q = sitioDeTorre(tr, torre), { g, n } = ejesDeTorre(tr);
    torreDeMadera(p, q.x, q.y, 1.5, ALTO_TORRE_PUERTA, g);
    // el pendón, colgado de la plataforma por fuera
    pendon(p, { x: q.x + n.x * 0.8, y: q.y + n.y * 0.8 }, g, 0.62, ALTO_TORRE_PUERTA * 0.78 - 1.25, ALTO_TORRE_PUERTA * 0.78 - 0.05, n);
  }
  else if (c.clase === 'torre') torreDeMadera(p, c.x - tr.n.x * 0.1, c.y - tr.n.y * 0.1, 1.2, 3.0, giroDe(tr.t));
  if (paso) {
    // una sola puerta para todo el paso (dos celdas de puerta seguidas son una puerta ancha): un poste a cada lado, las hojas, el dintel
    // de lado a lado y su tejadillo
    const a = paso[0]!.c, b = paso[paso.length - 1]!.c, l = Math.hypot(b.x - a.x, b.y - a.y);
    const t = l > 0.01 ? { x: (b.x - a.x) / l, y: (b.y - a.y) / l } : tr.t, n = tr.n, g = giroDe(t), ancho = l + (abierto || 1.6);
    const mx = (a.x + b.x) / 2 + n.x * fuera, mz = (a.y + b.y) / 2 + n.y * fuera;
    const largo = ancho / 2 - 0.12;
    for (const s of [-1, 1]) {
      const x = mx + (t.x * s * ancho) / 2, z = mz + (t.y * s * ancho) / 2;
      p.poste(COLOR.maderaOscura, x, z, 2.6, 0.26, abierto ? 0 : 0.3);
      // las hojas, colgadas de su poste y entreabiertas hacia dentro, con sus travesaños; y una antorcha en cada poste
      if (!abierto) hoja(p, { x: x - t.x * s * 0.12, y: z - t.y * s * 0.12 }, t, n, s, largo, 1.6, 0.42, COLOR.madera, COLOR.maderaOscura, 2);
      antorcha(p, { x, y: z }, n, 1.75);
    }
    p.caja(COLOR.maderaOscura, mx, mz, ancho + 0.1, 0.3, 0.22, g, 2.6);
    // el bucráneo en el dintel, por fuera: la calavera del buey y sus cuernos
    const bx = mx + n.x * 0.2, bz = mz + n.y * 0.2;
    p.caja(COLOR.cuerno, bx, bz, 0.22, 0.1, 0.3, g, 2.36);
    p.caja(COLOR.cuerno, bx, bz, 0.66, 0.07, 0.07, g, 2.62);
    for (const s of [-1, 1]) p.caja(COLOR.cuerno, bx + t.x * s * 0.3, bz + t.y * s * 0.3, 0.07, 0.07, 0.24, g, 2.62);
    // el puente de tablas sobre el foso, delante del paso
    const fx = (a.x + b.x) / 2 + n.x * 1.15, fz = (a.y + b.y) / 2 + n.y * 1.15;
    if (!abierto) {
      p.caja(COLOR.madera, fx, fz, Math.max(1.3, l + 1.2), 0.95, 0.07, g, 0.02);
      for (const s of [-1, 1]) p.caja(COLOR.maderaOscura, fx + (t.x * s * Math.max(1.3, l + 1.2)) / 2, fz + (t.y * s * Math.max(1.3, l + 1.2)) / 2, 0.1, 1.0, 0.14, g, 0.02);
    }
    const [fa, fb] = flancos;
    if (fa?.c.enPie && fb?.c.enPie) {
      // la pasarela de torre a torre, a la altura de sus plataformas, con su baranda por fuera
      const qa = sitioDeTorre(fa, torre), qb = sitioDeTorre(fb, torre), y = ALTO_TORRE_PUERTA * 0.78;
      p.viga(COLOR.madera, qa.x, qa.y, qb.x, qb.y, y, 0.9, 0.12);
      p.viga(COLOR.madera, qa.x + n.x * 0.42, qa.y + n.y * 0.42, qb.x + n.x * 0.42, qb.y + n.y * 0.42, y + 0.5, 0.06);
      const l2 = Math.hypot(qb.x - qa.x, qb.y - qa.y), np = Math.max(2, Math.round(l2 / 0.7));
      for (let i = 1; i < np; i++) {
        const x = qa.x + ((qb.x - qa.x) * i) / np + n.x * 0.42, z = qa.y + ((qb.y - qa.y) * i) / np + n.y * 0.42;
        p.poste(COLOR.madera, x, z, 0.5, 0.06, y);
      }
    } else {
      p.forma('aguas', COLOR.paja, mx, mz, ancho + 0.3, 0.8, 0.5, g, 2.82);
    }
  }
}

/** Lo alto de las torres de madera de la puerta (las de vigía, 3,0). */
const ALTO_TORRE_PUERTA = 3.6;

/** Una torre de vigía de madera: cuatro postes, la plataforma con su baranda y el tejadillo de paja. */
function torreDeMadera(p: Piezas, x: number, z: number, lado: number, alto: number, giro: number, y = 0): void {
  const c = Math.cos(giro), s = Math.sin(giro), m = lado / 2 - 0.06;
  const en = (a: number, b: number): [number, number] => [x + a * c - b * s, z + a * s + b * c];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const [px, pz] = en(a * m, b * m);
    p.poste(COLOR.madera, px, pz, alto, 0.12, y);
  }
  p.caja(COLOR.madera, x, z, lado + 0.1, lado + 0.1, 0.1, giro, y + alto * 0.78);
  for (const [a0, b0, a1, b1] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) {
    const [x0, z0] = en(a0 * m, b0 * m), [x1, z1] = en(a1 * m, b1 * m);
    p.viga(COLOR.madera, x0, z0, x1, z1, y + alto * 0.78 + 0.45, 0.05);
  }
  p.forma('cuatroAguas', COLOR.paja, x, z, lado + 0.4, lado + 0.4, 0.75, giro, y + alto);
}

// ───────────────────────────── Nivel 2: piedra y adobe ─────────────────────────────

function piedraYAdobe(p: Piezas, tr: Tramo, flanco = false): void {
  const { c } = tr, g = giroDe(tr.t), adobe = mezclar(COLOR.adobe, COLOR.barro, 0.25);
  const H0 = 0.7, H = ALTO_DE_ADARVE[2]!;
  if (c.clase !== 'puerta') {
    p.caja(COLOR.piedra, c.x, c.y, GRUESO + 0.2, GRUESO + 0.2, H0, g);
    p.caja(adobe, c.x, c.y, GRUESO, GRUESO, H - H0, g, H0);
  }
  for (const q of rincones(tr)) {
    p.caja(COLOR.piedra, q.x, q.z, q.ancho, q.fondo, H0, g);
    p.caja(adobe, q.x, q.z, q.ancho, q.fondo, H - H0, g, H0);
  }
  for (const [j, h] of tr.hacia.entries()) {
    aLoLargo(p, COLOR.piedra, tr, h, GRUESO + 0.2, H0, 0, 0, 0, tr.trozo[j]);
    aLoLargo(p, adobe, tr, h, GRUESO, H - H0, H0, 0, 0, tr.trozo[j]);
    // almenas en el borde de fuera
    for (const q of puntos(tr, h, 0.5, GRUESO / 2 - 0.13)) p.caja(adobe, q.x, q.y, 0.28, 0.24, 0.3, g, H);
  }
  if (c.clase === 'torre') {
    // bastión hacia fuera, recto junto al muro y redondo por delante, con su garita de madera
    const b = (d: number): V => ({ x: c.x + tr.n.x * d, y: c.y + tr.n.y * d }), q0 = b(GRUESO / 2 + SALE / 4), q1 = b(GRUESO / 2 + SALE / 2), gn = giroDe(tr.n);
    p.caja(COLOR.piedra, q0.x, q0.y, SALE / 2, SALE, 1.0, gn);
    p.caja(adobe, q0.x, q0.y, SALE / 2, SALE - 0.2, H + 0.4, gn);
    p.forma('media', COLOR.piedra, q1.x, q1.y, SALE, SALE, 1.0, gn);
    p.forma('media', adobe, q1.x, q1.y, SALE - 0.2, SALE - 0.2, H + 0.4 - 1.0, gn, 1.0);
    torreDeMadera(p, q1.x, q1.y, 1.0, 1.1, g, H + 0.4);
  }
  else if (flanco) {
    // la torre de la puerta: cuadrada, sale del muro hacia fuera y lo pasa en alto, con zócalo de piedra y almenas
    const q = sitioDeTorre(tr, 0.4), { g: gt, n } = ejesDeTorre(tr), alto = 3.3;
    p.pie = { x: q.x, z: q.y };
    p.caja(COLOR.piedra, q.x, q.y, 1.9, 2.2, 1.0, gt);
    p.caja(adobe, q.x, q.y, 1.75, 2.05, alto - 1.0, gt, 1.0);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1]] as const) {
      p.caja(adobe, q.x + a * 0.75 * Math.cos(gt) - b * 0.88 * Math.sin(gt), q.y + a * 0.75 * Math.sin(gt) + b * 0.88 * Math.cos(gt), 0.3, 0.3, 0.32, gt, alto);
    }
    p.caja(COLOR.hueco, q.x + n.x * 1.03, q.y + n.y * 1.03, 0.18, 0.05, 0.4, gt, alto - 1.0);
    pendon(p, { x: q.x + n.x * 1.05, y: q.y + n.y * 1.05 }, gt, 0.75, 1.0, 2.15, n);
    p.pie = undefined;
  }
  if (c.clase === 'puerta') {
    vanosDeEscalera(p, tr, H);
    // el paso por el medio: el umbral enlosado, las jambas de piedra con su marco enlucido por fuera, el dintel pintado de rojo, las hojas
    // entreabiertas hacia dentro, un brasero a cada lado y el muro corrido por encima, con sus almenas
    const J = MEDIO_PASO + 0.3, F = GRUESO / 2;
    p.caja(COLOR.losa, c.x, c.y, 2 * MEDIO_PASO, GRUESO + 0.2, 0.05, g);
    for (const s of [-1, 1]) {
      p.caja(COLOR.piedra, c.x + tr.t.x * s * J, c.y + tr.t.y * s * J, 0.6, GRUESO + 0.1, 2.0, g);
      p.caja(COLOR.enlucido, c.x + tr.t.x * s * (MEDIO_PASO + 0.1) + tr.n.x * (F + 0.06), c.y + tr.t.y * s * (MEDIO_PASO + 0.1) + tr.n.y * (F + 0.06), 0.22, 0.05, 1.96, g);
      const hh = hojasDePiedra(1, 2);
      hoja(p, { x: c.x + tr.t.x * s * MEDIO_PASO + tr.n.x * hh.fuera, y: c.y + tr.t.y * s * MEDIO_PASO + tr.n.y * hh.fuera }, tr.t, tr.n, s, MEDIO_PASO - 0.01, hh.alto, 0.05, hh.color, hh.banda, hh.bandas);
      brasero(p, c.x + tr.t.x * s * (J + 0.05) + tr.n.x * (F + 0.12), c.y + tr.t.y * s * (J + 0.05) + tr.n.y * (F + 0.12));
    }
    p.caja(COLOR.maderaOscura, c.x, c.y, 2 * J + 0.6, GRUESO + 0.2, 0.3, g, 1.95);
    p.caja(COLOR.rojo, c.x + tr.n.x * (F + 0.11), c.y + tr.n.y * (F + 0.11), 2 * MEDIO_PASO + 0.3, 0.04, 0.26, g, 1.97);
    p.caja(COLOR.enlucido, c.x + tr.n.x * (F + 0.11), c.y + tr.n.y * (F + 0.11), 2 * MEDIO_PASO + 0.3, 0.05, 0.05, g, 2.23);
    p.caja(adobe, c.x, c.y, 2 * J + 0.6, GRUESO, H + 0.2 - 2.25, g, 2.25);
    for (const k of [-1, 0, 1]) p.caja(adobe, c.x + tr.t.x * k * 0.85 + tr.n.x * (F - 0.13), c.y + tr.t.y * k * 0.85 + tr.n.y * (F - 0.13), 0.28, 0.24, 0.3, g, H + 0.2);
  }
}

// ───────────────────────────── Nivel 3: ciclópea ─────────────────────────────

function ciclopea(p: Piezas, tr: Tramo, flanco = false): void {
  const { c } = tr, g = giroDe(tr.t), H = ALTO_DE_ADARVE[3]!, puerta = c.clase === 'puerta';
  const color = (k: number): number => mezclar(COLOR.piedra, COLOR.piedraOscura, 0.15 + 0.5 * hash3(Math.round(c.x * 7), Math.round(c.y * 7), k));
  if (!puerta) p.caja(color(0), c.x, c.y, GRUESO, GRUESO, H, g);
  for (const q of rincones(tr)) p.caja(color(0), q.x, q.z, q.ancho, q.fondo, H, g);
  tr.hacia.forEach((h, j) => {
    // tres hiladas de dos bloques, cada uno algo distinto (de grueso y de color): se lee como piedra grande
    const dx = h.x - c.x, dy = h.y - c.y, l = Math.hypot(dx, dy), [t00, t11] = tr.trozo[j]!;
    for (let hil = 0; hil < 3; hil++) for (let b = 0; b < 2; b++) {
      const t0 = Math.max(t00, (b + (hil % 2) * 0.5) / 2), t1 = Math.min(t11, (b + (hil % 2) * 0.5) / 2 + 0.5);
      if (t1 <= t0) continue;
      const k = j * 10 + hil * 3 + b, ex = 0.04 * hash3(Math.round(c.x * 3), Math.round(c.y * 3), k + 40);
      const x = c.x + dx * ((t0 + t1) / 2), z = c.y + dy * ((t0 + t1) / 2);
      p.caja(color(k + 1), x, z, l * (t1 - t0) + 0.02, GRUESO + ex, H / 3, Math.atan2(dy, dx), hil * (H / 3));
    }
    // el adarve: pretil y almenas por fuera
    aLoLargo(p, color(9), tr, h, 0.3, 0.5, H, GRUESO / 2 - 0.15);
    for (const q of puntos(tr, h, 0.55, GRUESO / 2 - 0.15)) p.caja(color(11), q.x, q.y, 0.3, 0.3, 0.35, g, H + 0.5);
  });
  if (c.clase === 'torre' || flanco) {
    // las torres de la puerta suben más que las otras: el paso queda entre dos torres altas (como el bastión de los Leones)
    const deLaPuerta = flanco && c.clase !== 'torre', alto = deLaPuerta ? 4.6 : 4.0;
    const sale = GRUESO / 2 + SALE - 1.3, gt = deLaPuerta ? ejesDeTorre(tr).g : g, { x, y: z } = deLaPuerta ? sitioDeTorre(tr, 0.2) : { x: c.x + tr.n.x * sale, y: c.y + tr.n.y * sale };
    p.pie = { x, z };
    p.caja(color(20), x, z, 2.6, 2.6, alto, gt);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      p.caja(color(21), x + (a * Math.cos(gt) - b * Math.sin(gt)) * 1.15, z + (a * Math.sin(gt) + b * Math.cos(gt)) * 1.15, 0.36, 0.36, 0.45, gt, alto);
    }
    if (deLaPuerta) { const { n } = ejesDeTorre(tr); pendon(p, { x: x + n.x * 1.32, y: z + n.y * 1.32 }, gt, 0.9, 1.9, 3.75, n); }
    p.pie = undefined;
  }
  if (c.clase === 'puerta') {
    vanosDeEscalera(p, tr, H);
    // la puerta de los leones: el paso enlosado, dos jambas y el dintel enorme de piedra clara (labrada, más clara que el muro), las hojas
    // chapadas de bronce entreabiertas, un brasero a cada lado y el triángulo de descarga encima con su relieve: la columna roja entre dos leones
    const gn = giroDe(tr.n), en = (dt: number, dn: number): [number, number] => [c.x + tr.t.x * dt + tr.n.x * dn, c.y + tr.t.y * dt + tr.n.y * dn];
    const F = GRUESO / 2;
    p.caja(COLOR.losa, c.x, c.y, 2 * MEDIO_PASO, GRUESO + 0.2, 0.05, g);
    for (const s of [-1, 1]) {
      // entre dos celdas de puerta, una sola jamba para los dos pasos
      const otra = tr.hacia.find((h, j) => tr.aPuerta[j] && s * ((h.x - c.x) * tr.t.x + (h.y - c.y) * tr.t.y) > 0), jamba = otra ? 2 * (lejos(c, otra) - MEDIO_PASO) : 1.0;
      const [jx, jz] = en(s * (MEDIO_PASO + jamba / 2), 0), [bx, bz] = en(s * (MEDIO_PASO + 0.55), F + 0.12);
      p.caja(COLOR.piedraClara, jx, jz, GRUESO + 0.2, jamba, 3.2, gn);
      const hh = hojasDePiedra(1, 3), [hx, hz] = en(s * MEDIO_PASO, hh.fuera);
      hoja(p, { x: hx, y: hz }, tr.t, tr.n, s, MEDIO_PASO - 0.01, hh.alto, 0.05, hh.color, hh.banda, hh.bandas);
      brasero(p, bx, bz, 0.8);
    }
    p.caja(COLOR.piedraClara, c.x, c.y, 2 * MEDIO_PASO + 1.0, GRUESO + 0.2, 0.55, g, 2.6);
    const [tx, tz] = en(0, F - 0.05), [kx, kz] = en(0, F + 0.07);
    p.forma('aguas', COLOR.rocaClara, tx, tz, 0.2, 1.4, 0.8, gn, 3.15);
    p.forma('cilindro', COLOR.rojo, kx, kz, 0.1, 0.1, 0.45, 0, 3.17);
    p.caja(COLOR.negro, kx, kz, 0.18, 0.08, 0.06, g, 3.62);
    for (const s of [-1, 1]) { const [lx, lz] = en(s * 0.24, F + 0.07); p.caja(COLOR.piedraOscura, lx, lz, 0.2, 0.05, 0.32, g, 3.17); }
  }
}

// ───────────────────────────── Las murallas de las Eras II a V ─────────────────────────────

/** La fábrica del muro de cada Era (de la II a la V), para los niveles 2 y 3 (el 3, más alto). */
interface FabricaDeMuro {
  /** El alto del muro en el nivel 2 (el 3, `alto3`) y el zócalo (alto, color; sin él, 0). */
  alto: number;
  alto3: number;
  zocalo: number;
  colorZocalo: number;
  /** El color del muro (de cada piedra, por su `k`); si lleva hiladas marcadas (la sillería), vigas de atado de madera (el adobe), almenas; el dintel. */
  color: (k: number) => number;
  hiladas: boolean;
  vigas: boolean;
  almenas: boolean;
  dintel: number;
  /** Las torres: toscas (de piedras), cuadradas o redondas; su lado (o su diámetro) y su alto en el nivel 2 y en el 3. */
  torre: 'tosca' | 'cuadrada' | 'redonda';
  ladoTorre: number;
  altoTorre: number;
  altoTorre3: number;
}

const tono = (a: number, b: number, k: number, ...c: number[]): number => mezclar(a, b, hash3(c[0]!, c[1]!, k));
const ADOBE_MURO = mezclar(COLOR.adobe, COLOR.barro, 0.25);

// Ninguna Era se ve más débil que la anterior (Víctor, 2026-11-16): el muro y las torres nunca bajan de alto de una Era a la siguiente en el mismo
// nivel (la II, tan alta como la de la I; lo tosco es la piedra, no la altura), ni tienen menos piezas (`pruebas/ciudad3d.test.ts`).
const FABRICAS: Record<number, (c: CeldaDeMuro) => FabricaDeMuro> = {
  // II: piedra en seco, tosca (tres hiladas de piedras de varios tonos y un remate de lajas), sin almenas; torres sencillas de piedra
  2: (c) => ({ alto: 2.2, alto3: 3.0, zocalo: 0, colorZocalo: COLOR.piedra, color: (k) => tono(COLOR.piedra, COLOR.piedraOscura, k, Math.round(c.x * 7), Math.round(c.y * 7)), hiladas: false, vigas: false, almenas: false, dintel: COLOR.maderaOscura, torre: 'tosca', ladoTorre: 2.0, altoTorre: 4.4, altoTorre3: 4.9 }),
  // III: adobe con sus vigas de atado sobre un zócalo alto de piedra, con almenas; torres cuadradas
  3: () => ({ alto: 2.4, alto3: 3.1, zocalo: 0.8, colorZocalo: COLOR.piedra, color: () => ADOBE_MURO, hiladas: false, vigas: true, almenas: true, dintel: COLOR.maderaOscura, torre: 'cuadrada', ladoTorre: 2.2, altoTorre: 4.6, altoTorre3: 5.0 }),
  // IV: sillería en hiladas sobre un zócalo de piedra clara, con almenas; torres cuadradas con saeteras
  4: () => ({ alto: 2.8, alto3: 3.4, zocalo: 0.4, colorZocalo: COLOR.piedraClara, color: () => COLOR.sillar, hiladas: true, vigas: false, almenas: true, dintel: COLOR.piedraClara, torre: 'cuadrada', ladoTorre: 2.4, altoTorre: 5.0, altoTorre3: 5.4 }),
  // V: sillería más alta, con almenas; torres redondas, más altas
  5: () => ({ alto: 3.2, alto3: 3.8, zocalo: 0.4, colorZocalo: COLOR.piedraClara, color: () => COLOR.sillar, hiladas: true, vigas: false, almenas: true, dintel: COLOR.marmol, torre: 'redonda', ladoTorre: 2.5, altoTorre: 5.6, altoTorre3: 6.2 }),
};

/** Las escaleras de dentro del torreón de una puerta de piedra (en la batalla, `Plaza.escaleras`), una a cada lado del paso: un vano oscuro al
 * pie de la cara de dentro de la jamba y otro en lo alto, en el adarve, a `alto`. En la de dos celdas, solo en las jambas de fuera. */
function vanosDeEscalera(p: Piezas, tr: Tramo, alto: number): void {
  const { c, t, n } = tr, g = giroDe(t);
  for (const s of [-1, 1]) {
    if (tr.hacia.some((h, j) => tr.aPuerta[j] && s * ((h.x - c.x) * t.x + (h.y - c.y) * t.y) > 0)) continue;
    const x = c.x + t.x * s * (MEDIO_PASO + 0.25), z = c.y + t.y * s * (MEDIO_PASO + 0.25), d = GRUESO / 2 + 0.06;
    p.caja(COLOR.hueco, x - n.x * d, z - n.y * d, 0.5, 0.06, 1.1, g);
    p.caja(COLOR.hueco, x - n.x * (d - 0.5), z - n.y * (d - 0.5), 0.5, 0.6, 0.04, g, alto);
  }
}

/** Las hojas de la puerta de piedra de una Era y un nivel (2 o 3), en ul: lo alto de cada una (desde 0,05), lo que salen del centro del muro
 * hacia fuera, su madera y sus bandas; `paso`, lo alto del hueco hasta el dintel. Lo usa también la batalla (`pintarPuertas`, `batalla/vista.ts`), para que cerradas llenen el mismo hueco. */
export function hojasDePiedra(era: number, nivel: number): { alto: number; paso: number; fuera: number; color: number; banda: number; bandas: number } {
  const fuera = GRUESO / 2 - 0.35, Hp = Math.min(2.0, altoDeMuro(era, nivel) - 0.25);
  if (era > 1) return { alto: Hp - 0.15, paso: Hp - 0.05, fuera, color: COLOR.madera, banda: era >= 3 ? COLOR.bronce : COLOR.maderaOscura, bandas: 2 };
  return nivel === 2 ? { alto: 1.8, paso: 1.95, fuera, color: COLOR.madera, banda: COLOR.bronce, bandas: 2 } : { alto: 2.4, paso: 2.6, fuera, color: COLOR.maderaOscura, banda: COLOR.bronce, bandas: 3 };
}

/** Lo alto del muro de una Era y un nivel (para los andamios de la mejora). */
function altoDeMuro(era: number, nivel: number): number {
  if (era <= 1 || nivel <= 1) return ALTO_NIVEL[Math.min(3, nivel)]!;
  const f = FABRICAS[era]!({ x: 0, y: 0, clase: 'muro', enPie: true, nivel });
  return nivel >= 3 ? f.alto3 : f.alto;
}

/** Las hiladas marcadas de la sillería en una caja de `l` × `s` girada `g`, de `y0` a `y1`. */
function hiladasDe(p: Piezas, x: number, z: number, l: number, s: number, g: number, y0: number, y1: number): void {
  const c = mezclar(COLOR.sillar, COLOR.piedraOscura, 0.3);
  for (let y = y0 + 0.4; y < y1 - 0.15; y += 0.4) p.caja(c, x, z, l + 0.02, s + 0.02, 0.03, g, y);
}

/**
 * Una torre de la muralla de las Eras II a V en (x, z), girada `g` y con `n` hacia fuera: tosca (tres hiladas de piedras de varios tonos y un
 * remate bajo), cuadrada (zócalo, cuerpo, hiladas o no, saeteras y almenas) o redonda (sillería, sus bandas, saeteras y un anillo de almenas).
 * Devuelve su alto.
 */
function torreDeEra(p: Piezas, f: FabricaDeMuro, nivel: number, x: number, z: number, g: number, n: V): number {
  const alto = nivel >= 3 ? f.altoTorre3 : f.altoTorre, a = f.ladoTorre, en = (da: number, db: number): [number, number] => [x + da * Math.cos(g) - db * Math.sin(g), z + da * Math.sin(g) + db * Math.cos(g)];
  p.pie = { x, z };
  if (f.torre === 'redonda') {
    p.forma('cilindro', f.colorZocalo, x, z, a + 0.08, a + 0.08, f.zocalo, g);
    p.forma('cilindro', f.color(30), x, z, a, a, alto - f.zocalo, g, f.zocalo);
    const banda = mezclar(COLOR.sillar, COLOR.piedraOscura, 0.3);
    for (let y = f.zocalo + 0.5; y < alto - 0.2; y += 0.5) p.forma('cilindro', banda, x, z, a + 0.03, a + 0.03, 0.03, g, y);
    for (let k = 0; k < 10; k++) {
      const t = (k / 10) * Math.PI * 2;
      if (k % 2 === 0) p.caja(f.color(31), x + Math.cos(t) * (a / 2 - 0.15), z + Math.sin(t) * (a / 2 - 0.15), 0.32, 0.26, 0.4, t + Math.PI / 2, alto);
    }
    p.forma('cilindro', mezclar(COLOR.sillar, COLOR.piedraOscura, 0.15), x, z, a + 0.1, a + 0.1, 0.12, g, alto - 0.12);
  } else if (f.torre === 'tosca') {
    for (let k = 0; k < 3; k++) p.caja(f.color(32 + k), x, z, a - k * 0.06, a - k * 0.06 + 0.04 * (k % 2), alto / 3, g + (k - 1) * 0.03, (k * alto) / 3);
    for (const [da, db] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const [qx, qz] = en(da * (a / 2 - 0.2), db * (a / 2 - 0.2)); p.caja(f.color(40 + da + 2 * db), qx, qz, 0.4, 0.4, 0.3, g + 0.2 * da, alto); }
  } else {
    if (f.zocalo) p.caja(f.colorZocalo, x, z, a + 0.08, a + 0.08, Math.max(f.zocalo, 0.4) + 0.2, g);
    p.caja(f.color(30), x, z, a, a, alto, g);
    if (f.hiladas) hiladasDe(p, x, z, a, a, g, f.zocalo, alto);
    if (f.vigas) for (let y = f.zocalo + 0.6; y < alto - 0.3; y += 0.6) p.caja(COLOR.maderaOscura, x, z, a + 0.03, a + 0.03, 0.06, g, y);
    for (let i = -2; i <= 2; i++) for (const [da, db] of [[i * 0.24, 1], [i * 0.24, -1], [1, i * 0.24], [-1, i * 0.24]] as const) {
      if (Math.abs(i) % 2) continue;
      const [qx, qz] = en(da * (a / 2 - 0.14), db * (a / 2 - 0.14));
      p.caja(f.color(31), qx, qz, 0.28, 0.28, 0.4, g, alto);
    }
  }
  // las saeteras de la cara de fuera (desde la Era III)
  if (f.torre !== 'tosca') for (const s of [-1, 1]) p.caja(COLOR.hueco, x + n.x * (a / 2 + 0.005) + Math.cos(g) * s * a * 0.22, z + n.y * (a / 2 + 0.005) + Math.sin(g) * s * a * 0.22, 0.12, 0.05, 0.42, g, alto - 0.9);
  p.pie = undefined;
  return alto;
}

/**
 * El muro de las Eras II a V en una celda (niveles 2 y 3; el 1, la empalizada, es de todas las Eras): el zócalo y el muro de su fábrica a lo largo
 * de cada medio tramo, las hiladas, las almenas por fuera; la torre de la celda de torre o la de la puerta en los flancos del paso; y en la puerta,
 * el umbral, las jambas, el dintel (de madera o de piedra), las hojas entreabiertas, los braseros y el muro corrido encima.
 */
function muroDeEra(p: Piezas, tr: Tramo, era: number, nivel: number, flanco: boolean): void {
  const { c } = tr, g = giroDe(tr.t), f = FABRICAS[era]!(c), H = nivel >= 3 ? f.alto3 : f.alto, G = GRUESO, puerta = c.clase === 'puerta';
  if (!puerta) {
    if (f.zocalo) p.caja(f.colorZocalo, c.x, c.y, G + 0.12, G + 0.12, f.zocalo, g);
    p.caja(f.color(0), c.x, c.y, G, G, H - f.zocalo, g, f.zocalo);
    if (f.hiladas) hiladasDe(p, c.x, c.y, G, G, g, f.zocalo, H);
  }
  for (const q of rincones(tr)) {
    if (f.zocalo) p.caja(f.colorZocalo, q.x, q.z, q.ancho, q.fondo, f.zocalo, g);
    p.caja(f.color(0), q.x, q.z, q.ancho, q.fondo, H - f.zocalo, g, f.zocalo);
  }
  tr.hacia.forEach((h, j) => {
    const trozo = tr.trozo[j]!, desde = trozo[0] * Math.hypot(h.x - c.x, h.y - c.y);
    if (f.torre === 'tosca') {
      // de piedras: tres hiladas de dos, cada una de su tono y algo más o menos gruesa, y un remate de lajas
      const dx = h.x - c.x, dy = h.y - c.y, l = Math.hypot(dx, dy), [t00, t11] = trozo, gg = Math.atan2(dy, dx);
      for (let hil = 0; hil < 3; hil++) for (let b = 0; b < 2; b++) {
        const t0 = Math.max(t00, (b + (hil % 2) * 0.5) / 2), t1 = Math.min(t11, (b + (hil % 2) * 0.5) / 2 + 0.5);
        if (t1 <= t0) continue;
        const k = j * 10 + hil * 3 + b, ex = 0.1 * (hash3(Math.round(c.x * 3), Math.round(c.y * 3), k + 40) - 0.5);
        p.caja(f.color(k + 1), c.x + dx * ((t0 + t1) / 2), c.y + dy * ((t0 + t1) / 2), l * (t1 - t0) + 0.02, G + ex, H / 3, gg, (hil * H) / 3);
      }
      for (const q of puntos(tr, h, 0.3, 0)) if (Math.hypot(q.x - c.x, q.y - c.y) >= desde) p.caja(f.color(j * 7 + 50), q.x, q.y, 0.36, G - 0.2, 0.12, g + 0.15, H);
      return;
    }
    if (f.zocalo) aLoLargo(p, f.colorZocalo, tr, h, G + 0.12, f.zocalo, 0, 0, 0, trozo);
    aLoLargo(p, f.color(j + 1), tr, h, G, H - f.zocalo, f.zocalo, 0, 0, trozo);
    if (f.hiladas) for (let y = f.zocalo + 0.4; y < H - 0.15; y += 0.4) aLoLargo(p, mezclar(COLOR.sillar, COLOR.piedraOscura, 0.3), tr, h, G + 0.02, 0.03, y, 0, 0, trozo);
    if (f.vigas) {
      // el adobe: la albardilla de piedra sobre el zócalo y las vigas de atado de madera
      aLoLargo(p, COLOR.piedraClara, tr, h, G + 0.16, 0.08, f.zocalo, 0, 0, trozo);
      for (let y = f.zocalo + 0.45; y < H - 0.2; y += 0.45) aLoLargo(p, COLOR.maderaOscura, tr, h, G + 0.03, 0.06, y, 0, 0, trozo);
    }
    if (f.almenas) for (const q of puntos(tr, h, 0.4, G / 2 - 0.14)) p.caja(f.color(j + 20), q.x, q.y, 0.24, 0.24, 0.32, g, H);
    // el adarve: el pretil de dentro, por donde se anda
    if (f.almenas) aLoLargo(p, f.color(j + 30), tr, h, 0.2, 0.22, H, -(G / 2 - 0.1), 0, trozo);
  });
  const sale = G / 2 + SALE - f.ladoTorre / 2;
  if (c.clase === 'torre' && !puerta) torreDeEra(p, f, nivel, c.x + tr.n.x * sale, c.y + tr.n.y * sale, g, tr.n);
  else if (flanco) {
    const q = sitioDeTorre(tr, Math.max(0.2, G / 2 + 0.2 - f.ladoTorre / 2)), { g: gt, n } = ejesDeTorre(tr), alto = torreDeEra(p, f, nivel, q.x, q.y, gt, n), fuera = f.ladoTorre / 2 + 0.05;
    p.pie = { x: q.x, z: q.y };
    pendon(p, { x: q.x + n.x * fuera, y: q.y + n.y * fuera }, gt, 0.75, alto * 0.35, alto * 0.75, n);
    p.pie = undefined;
  }
  if (puerta) {
    vanosDeEscalera(p, tr, H);
    // el paso: umbral, jambas (de la piedra del muro), el dintel, las hojas, los braseros y el muro corrido encima (con sus almenas)
    const Hp = Math.min(2.0, H - 0.25), jamba = f.torre === 'tosca' ? f.color(60) : f.hiladas ? COLOR.piedraClara : COLOR.piedra;
    const J = MEDIO_PASO + 0.3;
    p.caja(COLOR.losa, c.x, c.y, 2 * MEDIO_PASO, G + 0.2, 0.05, g);
    for (const s of [-1, 1]) {
      p.caja(jamba, c.x + tr.t.x * s * J, c.y + tr.t.y * s * J, 0.6, G + 0.1, Hp, g);
      const hh = hojasDePiedra(era, nivel);
      hoja(p, { x: c.x + tr.t.x * s * MEDIO_PASO + tr.n.x * hh.fuera, y: c.y + tr.t.y * s * MEDIO_PASO + tr.n.y * hh.fuera }, tr.t, tr.n, s, MEDIO_PASO - 0.01, hh.alto, 0.05, hh.color, hh.banda, hh.bandas);
      brasero(p, c.x + tr.t.x * s * (J + 0.05) + tr.n.x * (G / 2 + 0.12), c.y + tr.t.y * s * (J + 0.05) + tr.n.y * (G / 2 + 0.12));
    }
    p.caja(f.dintel, c.x, c.y, 2 * J + 0.6, G + 0.1, 0.3, g, Hp - 0.05);
    if (H > Hp + 0.3) p.caja(f.color(61), c.x, c.y, 2 * J + 0.6, G, H - Hp - 0.25, g, Hp + 0.25);
    if (f.almenas) for (const k of [-1, 0, 1]) p.caja(f.color(62), c.x + tr.t.x * k * 0.85 + tr.n.x * (G / 2 - 0.14), c.y + tr.t.y * k * 0.85 + tr.n.y * (G / 2 - 0.14), 0.28, 0.24, 0.32, g, Math.max(H, Hp + 0.25));
  }
}

// ───────────────────────────── Lo planificado y las mejoras ─────────────────────────────

/** Una celda comprometida y aún sin levantar: la zanja marcada y estacas con cuerda. */
function zanja(p: Piezas, tr: Tramo): void {
  const { c } = tr;
  for (const h of tr.hacia) aLoLargo(p, COLOR.tierraOscura, tr, h, 1.0, 0.03, 0, 0, 0.5);
  p.caja(COLOR.tierraOscura, c.x, c.y, 1.0, 1.0, 0.03, giroDe(tr.t));
  for (const s of [-1, 1]) p.poste(COLOR.estaca, c.x + tr.n.x * s * 0.6, c.y + tr.n.y * s * 0.6, 0.55, 0.07);
  if (hash3(Math.round(c.x), Math.round(c.y), 3) < 0.15) for (let k = 0; k < 3; k++) p.caja(COLOR.piedra, c.x - tr.n.x * 1.0 + k * 0.3 * tr.t.x, c.y - tr.n.y * 1.0 + k * 0.3 * tr.t.y, 0.35, 0.3, 0.28, giroDe(tr.t) + k);
}

/** Andamios en la celda donde va la mejora. */
function andamioDeMuro(p: Piezas, tr: Tramo, alto: number): void {
  const { c } = tr;
  const D = GRUESO / 2 + 0.1;
  for (const s of [-1, 1]) for (const d of [-D, D]) p.poste(COLOR.estaca, c.x + tr.t.x * s * 0.7 + tr.n.x * d, c.y + tr.t.y * s * 0.7 + tr.n.y * d, alto + 0.6, 0.07);
  for (const d of [-D, D]) {
    const x0 = c.x - tr.t.x * 0.7 + tr.n.x * d, z0 = c.y - tr.t.y * 0.7 + tr.n.y * d, x1 = c.x + tr.t.x * 0.7 + tr.n.x * d, z1 = c.y + tr.t.y * 0.7 + tr.n.y * d;
    p.viga(COLOR.estaca, x0, z0, x1, z1, alto * 0.5, 0.06);
    p.viga(COLOR.estaca, x0, z0, x1, z1, alto + 0.3, 0.06);
  }
}

const ALTO_NIVEL = [0, 2.0, 2.5, 3.5];

/**
 * Monta todos los recintos de la plaza en `p`. Con el `sigilo` de la Facción dueña, los pendones de las puertas van del color de su campo y se
 * devuelven los blasones que la vista pone encima (`Blason`); sin él, los pendones rojos de siempre y ningún blasón. `pasoAbierto`: las puertas de
 * empalizada sin hojas y con el paso de toda la celda (los campamentos de la batalla). `sinHojas`: ninguna puerta con sus hojas (la batalla de
 * la plaza pinta las suyas, que se abren, se cierran y se rompen).
 */
export function montarMurallas(p: Piezas, recintos: readonly RecintoEnVista[], sigilo?: Sigilo, pasoAbierto = false, sinHojas = false): Blason[] {
  estandarte = sigilo ? { panio: colorDePanio(sigilo), blasones: [] } : null;
  conHojas = !sinHojas;
  for (const r of recintos) {
    const ts = tramos(r), pasos = pasosDePuerta(ts), era = Math.max(1, Math.min(5, Math.floor(r.epoca ?? 1)));
    const flancos = new Set(pasos.flatMap((x) => x.flancos.flatMap((f) => (f ? [f.k] : []))));
    // la puerta de cada paso se monta con su primera celda
    const pasoDe = new Map(pasos.map((x) => [x.celdas[0]!.k, x]));
    for (const tr of ts) {
      // cada celda lleva su id (`idDeCeldaDeMuro`) para el clic en la vista
      p.de = idDeCeldaDeMuro(r.id, tr.k);
      if (!tr.c.enPie) { zanja(p, tr); continue; }
      const n = Math.max(1, Math.min(3, tr.c.nivel)), flanco = flancos.has(tr.k);
      if (n === 1) {
        const paso = pasoDe.get(tr.k);
        // los flancos del paso (para la pasarela), si son de empalizada
        empalizada(p, tr, paso?.celdas ?? null, paso ? paso.flancos.map((x) => (x && x.c.nivel <= 1 ? x : undefined)) : [], flanco, pasoAbierto ? ladoDe(r) : 0);
      } else if (era > 1) muroDeEra(p, tr, era, n, flanco);
      else if (n === 2) piedraYAdobe(p, tr, flanco);
      else ciclopea(p, tr, flanco);
    }
    // la mejora en obra: andamios en la primera celda que aún no es del nivel nuevo
    if (r.mejorandoA !== undefined) {
      const tr = ts.filter((t) => t.c.enPie && t.c.nivel !== r.mejorandoA).sort((a, b) => (a.c.obra ?? a.k) - (b.c.obra ?? b.k))[0];
      if (tr) { p.de = idDeCeldaDeMuro(r.id, tr.k); andamioDeMuro(p, tr, altoDeMuro(era, r.mejorandoA)); }
    }
  }
  p.de = undefined;
  const blasones = estandarte?.blasones ?? [];
  estandarte = null;
  return blasones;
}

/** El id de las piezas de una celda de muralla: su recinto y su sitio en el anillo. */
export function idDeCeldaDeMuro(recintoId: string, k: number): string {
  return `${recintoId}#${k}`;
}
