// Las murallas de la plaza: cada celda del recinto lleva su tramo, que va de su centro hacia sus vecinas de la rejilla (las de lado y, en
// diagonal, las que no une ya una de lado); así el muro no sale de sus celdas (entre dos celdas en diagonal, los tramos se juntan en la esquina
// que comparten) y se ve lo mismo que en el 2D, venga la lista en el orden que venga. Antes iba hacia la celda de antes y la de después de la
// lista: en un anillo grueso (un codo con una celda de más, una celda que sobresale junto a la puerta) la vista caía al orden de obra del motor,
// que deja esas celdas para el final, y salía un muro de punta a punta por encima de los edificios (Víctor, 2026-11-10).
//   Nivel 1: empalizada de estacas sobre un talud de tierra, con su foso por fuera; torres de vigía de madera; puerta con sus hojas, entre dos
//            torres de madera unidas por una pasarela.
//   Niveles 2 y 3: el muro de piedra de los fuertes (docs/Mundo_3D.md, «La muralla»), más bajo en el 2, con el acabado de la Era de la plaza
//            (`acabados.ts`). Su forma (`formaDeMuro`) es también lo que se pisa en la batalla de la plaza (`batalla/campo/plaza.ts`).
// Las torres de la puerta de la empalizada van en las celdas de muro de cada lado del paso; las de la de piedra, por fuera de ellas.
// Lo comprometido y aún no levantado: la zanja marcada con estacas. Con una mejora en obra, las celdas ya mejoradas van con el nivel nuevo.
import { CIUDAD3D, COLOR } from './config';
import { acabadoDe, altoDeBoca, base, cajasEn, murete, panio, PILAR, tirasDeEsquina, torre, torreon } from './acabados';
import { hash3, type CeldaDeMuro, type RecintoEnVista } from './estado';
import { mezclar, oscurecer, type Piezas } from './piezas';
import { colorHex } from '../sigilo/sigilo';
import type { Sigilo } from '../tiposDominio';
import type { CiudadEnVista } from './estado';
import type { MuroParaAplanar } from '../batalla/campo/aldea';
import type { Caja } from '../batalla/campo/pueblo';

type V = { x: number; y: number };

/** Lo que necesita cada celda para montarse: su centro, sus medios tramos, hacia dónde mira el tramo (`t`) y hacia fuera (`n`). */
interface Tramo {
  c: CeldaDeMuro;
  /** Los extremos de sus medios tramos (hacia cada vecina). */
  hacia: V[];
  /** Por cada medio tramo, si va hacia otra celda de puerta (el paso sigue: ni estacas ni muro). */
  aPuerta: boolean[];
  /** Sus vecinas (su puesto en la lista del recinto). */
  vecinas: number[];
  t: V;
  n: V;
  k: number;
}

const k = CIUDAD3D.metrosPorUl, CELDA = 3 * k;
/** Lo alto del paso del muro de piedra y de sus torres, por Era (de la I a la V), en ul: en el nivel 2 y en el 3. */
const ALTOS: Record<number, { muro: number[]; torre: number[] }> = {
  2: { muro: [2.2, 2.2, 2.4, 2.8, 3.2], torre: [3.3, 4.4, 4.6, 5.0, 5.0] },
  3: { muro: [3.0, 3.0, 3.1, 3.4, 3.8], torre: [4.2, 4.9, 5.0, 5.4, 5.65] },
};
const enEra = (era: number | undefined): number => Math.max(1, Math.min(5, Math.floor(era ?? 1)));
/** Lo alto del paso del muro de una Era y un nivel, en ul; la empalizada (1) no se pisa. */
export const altoDeMuro = (era: number | undefined, nivel: number): number => (nivel >= 2 ? ALTOS[Math.min(3, nivel)]!.muro[enEra(era) - 1]! : nivel === 1 ? 2.0 : 0);
/** El grueso del muro de piedra (ul): 12,6 m, donde caben dos escuadras frente a frente; lo hondo del torreón de una puerta y el lado de una
 * torre (m). */
export const GRUESO = 2.77, TORREON = 16.65, TORRE_DE_MURO = 10;
const W = GRUESO * k;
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
 * terraza a la siguiente, que `limitarMuro` deja en un escalón como mucho). Solo la empalizada: el muro de piedra sube en escalones (`alturaDePaso`). */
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
 * línea recta, o el más cercano a `t`; así mira de frente a la calle que la cruza aunque el muro doble a su lado. */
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
    return { c, hacia, aPuerta, vecinas: vs, t: { x: tx, y: ty }, n: { x: nx, y: ny }, k: i };
  });
  // en un entrante, el centro engaña: de la celda más lejana, donde no, el lado de fuera sigue siendo el mismo de vecina en vecina
  const visto = new Set<number>();
  for (const s of [...ts].sort((a, b) => Math.hypot(b.c.x, b.c.y) - Math.hypot(a.c.x, a.c.y))) {
    if (visto.has(s.k)) continue;
    const cola = [s];
    visto.add(s.k);
    for (const i of cola) for (const v of i.vecinas) if (!visto.has(v)) {
      const j = ts[v]!, lado = (n: V) => (j.c.x - i.c.x) * n.y - (j.c.y - i.c.y) * n.x;
      if (lado(i.n) * lado(j.n) < 0) j.n = { x: -j.n.x, y: -j.n.y };
      visto.add(v);
      cola.push(j);
    }
  }
  return ts;
}

// ───────────────────────────── La forma del muro de piedra ─────────────────────────────

/** Una celda del muro, en m: `n`, hacia fuera (unitario). */
interface CeldaDeForma extends V { clase: CeldaDeMuro['clase']; n: V }
/** Un trozo del paso del muro, en m, con +v hacia fuera: el que va del centro de la celda `de[0]` al de la `de[1]` (hacia +u; el que acaba en
 * una puerta, todo de su celda), o lo que cierra una esquina (`fuera` false). Entre los puntos de `rampa` (m de su centro) sube de la altura de una
 * celda a la de la otra, y desde `medio` es de la segunda. `bordes`: de dónde a dónde va su pretil de fuera y el de dentro. */
export interface Lienzo extends Caja { fuera: boolean; de: [number, number]; rampa: [number, number]; medio: number; bordes?: { fuera: [number, number]; dentro: [number, number] } }
export interface PuertaDeMuro extends V { celdas: number[]; n: V; giro: number; largo: number }

const hacia = (a: V, b: V): V => { const l = lejos(a, b) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
const ejeDe = (celdas: readonly CeldaDeForma[], vecinas: readonly number[][], i: number): V => ejeDePuerta(celdas[i]!, vecinas[i]!.map((j) => celdas[j]!), { x: -celdas[i]!.n.y, y: celdas[i]!.n.x });

/** Hasta dónde llega el muro de la celda `i`, de `ancho` m, hacia su vecina `j`: a la mitad o, si es una puerta, donde su esquina ya no entra en el paso. */
export function hastaVecina(celdas: readonly CeldaDeForma[], vecinas: readonly number[][], i: number, j: number, ancho: number): V {
  const q = celdas[i]!, p = celdas[j]!, m = { x: (q.x + p.x) / 2, y: (q.y + p.y) / 2 };
  if (p.clase !== 'puerta') return m;
  const l = lejos(q, p), d = hacia(p, q), e = ejeDe(celdas, vecinas, j), cos = Math.abs(d.x * e.x + d.y * e.y), sen = Math.sqrt(Math.max(0, 1 - cos * cos));
  const libre = ((CELDA - PILAR) / 2 + 0.1 + (ancho / 2 + 0.27) * sen) / Math.max(cos, 1e-6);
  return libre <= l / 2 ? m : { x: p.x + d.x * Math.min(l, libre), y: p.y + d.y * Math.min(l, libre) };
}

/** Las puertas del muro: cada grupo de celdas de puerta que se tocan y miran a lo mismo (en una esquina, dos con ejes distintos son dos), de `largo` m. */
export function puertasDeMuro(celdas: readonly CeldaDeForma[], vecinas: readonly number[][], hay: (i: number) => boolean): PuertaDeMuro[] {
  const visto = new Set<number>(), es = (i: number) => celdas[i]!.clase === 'puerta' && hay(i) && !visto.has(i);
  return celdas.flatMap((_, i) => {
    if (!es(i)) return [];
    const e = ejeDe(celdas, vecinas, i), grupo = [i];
    visto.add(i);
    for (const a of grupo) for (const j of vecinas[a]!) if (es(j) && Math.abs(e.x * ejeDe(celdas, vecinas, j).x + e.y * ejeDe(celdas, vecinas, j).y) > 0.5) { visto.add(j); grupo.push(j); }
    const q = celdas[i]!, s = -e.y * q.n.x + e.x * q.n.y < 0 ? -1 : 1, n = { x: -e.y * s, y: e.x * s };
    const media = (f: (c: V) => number) => grupo.reduce((t, j) => t + f(celdas[j]!), 0) / grupo.length;
    return [{ x: media((c) => c.x), y: media((c) => c.y), celdas: grupo, n, giro: Math.atan2(-n.x, n.y), largo: grupo.length * CELDA }];
  });
}

/** Lo que un trozo del paso se mete en el siguiente (m), para que ningún punto caiga justo entre los dos. */
const SOLAPE = 0.1;
/** La forma del muro de piedra de unas celdas (las que `hay`), en m: la que se dibuja y la que se pisa. De celda a celda, su paso; sobre cada
 * puerta, su torreón, que la cruza de pilar a pilar; y las torres, pegadas por fuera a su celda, y una a cada lado de cada puerta (`deLaPuerta`). */
export function formaDeMuro(celdas: readonly CeldaDeForma[], vecinas: readonly number[][], hay: (i: number) => boolean): { lienzos: Lienzo[]; torreones: Lienzo[]; torres: (Caja & { celda: number; deLaPuerta: boolean })[] } {
  const lienzos: Lienzo[] = [], cierres: Lienzo[] = [], puertas = puertasDeMuro(celdas, vecinas, hay);
  const de = celdas.map((_, i) => vecinas[i]!.filter(hay)), llano = (i: number): Pick<Lienzo, 'de' | 'rampa' | 'medio'> => ({ de: [i, i], rampa: [0, 0], medio: Infinity });
  // en la celda `i`, lo que el muro que sale hacia `d` se alarga por fuera (y se acorta por dentro) para casar con el que sale hacia otra: con +v
  // hacia fuera del lado `v`; negativo, si dobla hacia dentro
  const codo = (i: number, d: V, v: number): number => de[i]!.map((j) => hacia(celdas[i]!, celdas[j]!)).reduce((m, o) => {
    const cruz = d.x * o.y - d.y * o.x, e = (W / 2) * Math.tan(Math.acos(Math.max(-1, Math.min(1, -(d.x * o.x + d.y * o.y)))) / 2);
    return Math.abs(cruz) < 1e-6 || e <= Math.abs(m) ? m : -Math.sign(cruz) * v * e;
  }, 0);
  celdas.forEach((q, a) => {
    if (!hay(a) || q.clase === 'puerta') return;
    if (!de[a]!.length) lienzos.push({ x: q.x, y: q.y, ancho: W, fondo: W, giro: Math.atan2(-q.n.x, q.n.y), fuera: true, ...llano(a), bordes: { fuera: [-W / 2, W / 2], dentro: [-W / 2, W / 2] } });
    for (const b of de[a]!) {
      const puerta = celdas[b]!.clase === 'puerta';
      if (!puerta && b < a) continue;
      // de `i` a `j`, con +v hacia fuera
      const n = { x: q.n.x + (puerta ? 0 : celdas[b]!.n.x), y: q.n.y + (puerta ? 0 : celdas[b]!.n.y) }, d0 = hacia(q, celdas[b]!), bien = -d0.y * n.x + d0.x * n.y >= 0;
      const fin = puerta ? hastaVecina(celdas, vecinas, a, b, W) : celdas[b]!, [i, j] = bien ? [a, b] : [b, a], [p0, p1] = bien ? [q, fin] : [fin, q], d = bien ? d0 : { x: -d0.x, y: -d0.y };
      const l = lejos(p0, p1), suelta = (c: number) => (c === (bien ? b : a) || c === (bien ? a : b)) && celdas[c]!.clase !== 'puerta' && de[c]!.length === 1 ? W / 2 : 0;
      if (l < 0.05) continue;
      const [s0, s1] = [suelta(i), suelta(j)], u0 = -(l + s0 + s1) / 2, u1 = -u0, m0 = u0 + s0, m1 = u1 - s1;
      const [c0, c1] = [celdas[i]!.clase === 'puerta' ? 0 : codo(i, d, 1), celdas[j]!.clase === 'puerta' ? 0 : codo(j, { x: -d.x, y: -d.y }, -1)];
      const r = Math.min(1, (0.75 * l) / (Math.abs(c0) + Math.abs(c1) || 1)), c = (m0 + m1) / 2, medio = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
      lienzos.push({
        x: medio.x - d.x * c, y: medio.y - d.y * c, ancho: u1 - u0 + SOLAPE, fondo: W, giro: Math.atan2(d.y, d.x), fuera: true,
        ...(puerta ? llano(a) : { de: [i, j] as [number, number], rampa: [m0 + Math.abs(c0) * r, m1 - Math.abs(c1) * r] as [number, number], medio: c }),
        bordes: { fuera: [s0 ? u0 : m0 - c0, s1 ? u1 : m1 + c1], dentro: [s0 ? u0 : m0 + c0, s1 ? u1 : m1 - c1] },
      });
      // en diagonal hacia una puerta, el rincón entre su torreón y el muro, con 6 m más hacia el eje de la puerta para que no se estreche el paso
      if (puerta && Math.abs(d.x * d.y) > 0.1) {
        const e = ejeDe(celdas, vecinas, b), al = 3 * Math.sign(d0.y * e.x - d0.x * e.y);
        cierres.push({ x: fin.x - e.y * al, y: fin.y + e.x * al, ancho: W * Math.SQRT1_2, fondo: W * Math.SQRT1_2 + 6, giro: Math.atan2(e.y, e.x), fuera: false, ...llano(a) });
      }
    }
    de[a]!.forEach((x, w) => { for (const y of de[a]!.slice(w + 1)) for (const t of tirasDeEsquina(hacia(q, celdas[x]!), hacia(q, celdas[y]!), W)) {
      const c = Math.cos(t.giro), s = Math.sin(t.giro);
      cierres.push({ x: q.x + c * t.a - s * t.b, y: q.y + s * t.a + c * t.b, ancho: t.l + SOLAPE, fondo: t.s + 0.02, giro: t.giro, fuera: false, ...llano(a) });
    } });
  });
  const T = TORRE_DE_MURO, pegada = (i: number, n: V, deLaPuerta: boolean) => ({ x: celdas[i]!.x + (n.x * (W + T)) / 2, y: celdas[i]!.y + (n.y * (W + T)) / 2, ancho: T, fondo: T, giro: Math.atan2(-n.x, n.y), celda: i, deLaPuerta });
  const flancos = new Map(puertas.flatMap((p) => p.celdas.flatMap((i) => de[i]!.filter((j) => celdas[j]!.clase !== 'puerta').map((j) => [j, p.n] as const))));
  const deLasPuertas = [...flancos].map(([i, n]) => pegada(i, celdas[i]!.clase === 'torre' ? celdas[i]!.n : n, true));
  return {
    lienzos: [...lienzos, ...cierres],
    torreones: puertas.map((p) => ({ x: p.x, y: p.y, ancho: p.largo + PILAR, fondo: TORREON, giro: p.giro, fuera: true, ...llano(p.celdas[0]!) })),
    // sin las que no caben al lado de una de las de la puerta
    torres: [...deLasPuertas, ...celdas.flatMap((q, i) => (hay(i) && q.clase === 'torre' ? [pegada(i, q.n, false)] : [])).filter((t) => deLasPuertas.every((o) => lejos(o, t) > T * 1.4))],
  };
}

/** Lo que sube cada escalón del paso, en m. */
const PELDANO = 0.35;
const escalonesDe = (l: Lienzo, alturas: readonly number[]): number => Math.ceil(Math.abs(alturas[l.de[1]]! - alturas[l.de[0]]!) / PELDANO - 1e-6);
/** La altura (m) del suelo del paso del lienzo `l` a `u` m de su centro, a lo largo, sin lo que mide el muro: la de su celda (`alturas`) y, entre
 * las dos, en escalones. */
export function alturaDePaso(l: Lienzo, alturas: readonly number[], u: number): number {
  const a = alturas[l.de[0]]!, b = alturas[l.de[1]]!, n = escalonesDe(l, alturas), t = n ? (u - l.rampa[0]) / (l.rampa[1] - l.rampa[0]) : 0;
  return t <= 0 ? a : t >= 1 ? b : a + ((b - a) * (Math.floor(t * n) + 0.5)) / n;
}

/** Una caja a lo largo de un medio tramo, desplazada `d` hacia fuera. */
function aLoLargo(p: Piezas, color: number, tr: Tramo, h: V, grueso: number, alto: number, y = 0, d = 0, alarga = 0): void {
  const l = lejos(h, tr.c) + alarga, g = Math.atan2(h.y - tr.c.y, h.x - tr.c.x);
  p.caja(color, tr.c.x + tr.n.x * d + (Math.cos(g) * l) / 2, tr.c.y + tr.n.y * d + (Math.sin(g) * l) / 2, l, grueso, alto, g, y);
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
 * dentro (−`n`). De tablas, con `bandas` bandas cruzadas de `banda`.
 */
function hoja(p: Piezas, bisagra: V, t: V, n: V, s: number, largo: number, alto: number, y: number, color: number, banda: number, bandas: number): void {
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

// ───────────────────────────── Niveles 2 y 3: piedra ─────────────────────────────

const enCaja = (c: Caja, q: V, mas = 0): boolean => {
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), dx = q.x - c.x, dy = q.y - c.y;
  return Math.abs(dx * cg + dy * sg) <= c.ancho / 2 + mas && Math.abs(-dx * sg + dy * cg) <= c.fondo / 2 + mas;
};

/** El muro de piedra de un recinto (`formaDeMuro`), con el acabado de su Era: cada pieza, sobre el suelo de su celda (`alturas`, en m), y el paso,
 * de una a otra, en escalones. En la batalla (`rellanos`, los de sus subidas: ahí se abre el pretil de dentro), sin las hojas de sus puertas. */
function muroDePiedra(p: Piezas, r: RecintoEnVista, ts: readonly Tramo[], alturas: readonly number[], rellanos?: readonly Caja[]): void {
  const { lienzos, torreones, torres } = formaDeMuro(ts.map(({ c, n }) => ({ x: c.x * k, y: c.y * k, clase: c.clase, n })), ts.map((t) => t.vecinas), (i) => ts[i]!.c.enPie && ts[i]!.c.nivel >= 2);
  const de = (i: number) => {
    const nivel = Math.min(3, ts[i]!.c.nivel);
    p.de = idDeCeldaDeMuro(r.id, i);
    return { nivel, c: acabadoDe(r.epoca, nivel), H: altoDeMuro(r.epoca, nivel) * k };
  };
  // un pretil en el borde `b` (m, de través) de la caja `l`, de `u0` a `u1`, donde al otro lado no siga el muro: el de fuera, con sus almenas; el
  // de dentro, bajo
  const todo = [...lienzos, ...torreones], pretil = (l: Lienzo, b: number, u0: number, u1: number, azar: number) => {
    const n = Math.max(1, Math.round((u1 - u0) / 1.55)), t = (u1 - u0) / n, cg = Math.cos(l.giro), sg = Math.sin(l.giro), s = Math.sign(b), fuera = b > 0;
    const junto = (q: Caja) => lejos(q, l) < (Math.hypot(q.ancho, q.fondo) + Math.hypot(l.ancho, l.fondo)) / 2 + 2, sigue = todo.filter((q) => q !== l && junto(q)), tapan = fuera ? torres.filter(junto) : [];
    for (let j = 0; j < n; j++) {
      const u = u0 + (j + 0.5) * t, x = l.x + cg * u - sg * (b - 0.4 * s), y = l.y + sg * u + cg * (b - 0.4 * s), mas = { x: x - sg * 1.4 * s, y: y + cg * 1.4 * s };
      if (tapan.some((q) => enCaja(q, { x, y }, 0.3)) || sigue.some((q) => enCaja(q, mas)) || (!fuera && rellanos?.some((q) => enCaja(q, mas)))) continue;
      const i = l.de[u < l.medio ? 0 : 1], { c, H } = de(i), alto = H + Math.min(alturaDePaso(l, alturas, u - t / 2), alturaDePaso(l, alturas, u + t / 2)) - alturas[i]!, q = cajasEn(p, x / k, y / k, l.giro);
      if (fuera) murete(q, p, c, x / k, y / k, l.giro, t + 0.05, alto, j % 2 === 0, azar * 31 + j);
      else q(c.labrada, 0, 0, t + 0.05, 0.8, 0.6, alto);
    }
  };
  lienzos.forEach((l, w) => {
    const q = cajasEn(p, l.x / k, l.y / k, l.giro), A = l.ancho / 2, n = escalonesDe(l, alturas), [r0, r1] = l.rampa;
    const cortes = [-A, l.medio, ...Array.from({ length: n + 1 }, (_, i) => (n ? r0 + ((r1 - r0) * i) / n : A)), A].filter((u) => u >= -A && u <= A).sort((a, b) => a - b);
    for (let i = 1; i < cortes.length; i++) {
      const a = cortes[i - 1]!, b = cortes[i]!, u = (a + b) / 2;
      if (b - a < 0.01) continue;
      const j = l.de[u < l.medio ? 0 : 1], { c, H } = de(j), y = H + alturaDePaso(l, alturas, u) - alturas[j]!;
      panio(q, c, u, 0, b - a, l.fondo, -1.4, y);
      // donde se pisan dos trozos con las losas a distinto giro, uno queda unos milímetros por encima, para que no parpadeen
      q(c.losa, u, 0, b - a, l.fondo - 0.1, 0.09 + 0.01 * ((Math.round(l.giro / (Math.PI / 4)) + 8) % 4), y, 'losas');
    }
    if (!l.bordes) return;
    const [f0, f1] = l.bordes.fuera, medio = Math.min(l.medio, f1);
    for (const [a, b, i] of [[f0, medio, l.de[0]], [medio, f1, l.de[1]]] as const) if (b - a > 0.05) base(q, de(i).c, (a + b) / 2, W / 2, 1, b - a, 0);
    pretil(l, W / 2, f0, f1, w);
    pretil(l, -W / 2, ...l.bordes.dentro, w);
  });
  for (const t of torres) {
    const { nivel, c } = de(t.celda), alto = ALTOS[nivel]!.torre[enEra(r.epoca) - 1]!, n = { x: -Math.sin(t.giro), y: Math.cos(t.giro) }, d = t.fondo / 2 + 0.2, u = t.x / k, v = t.y / k;
    torre(p, c, u, v, giroDe(n), t.fondo, t.ancho, -1.4, alto * k, altoDeMuro(r.epoca, nivel) * k);
    if (t.deLaPuerta) pendon(p, { x: u + (n.x * d) / k, y: v + (n.y * d) / k }, t.giro, 2.4 / k, alto - 7.4 / k, alto - 1.4 / k, n);
  }
  torreones.forEach((t, w) => {
    const { nivel, c, H } = de(t.de[0]), q = cajasEn(p, t.x / k, t.y / k, t.giro), F = t.fondo / 2, L = t.ancho / 2, paso = 2 * (L - PILAR), boca = altoDeBoca(H), en = (a: number, b: number): V => ({ x: (t.x + Math.cos(t.giro) * a - Math.sin(t.giro) * b) / k, y: (t.y + Math.sin(t.giro) * a + Math.cos(t.giro) * b) / k });
    torreon(q, c, t.ancho, t.fondo, 0, H);
    q(c.losa, 0, 0, paso, t.fondo + 1, 0.23, 0, 'losas');
    pretil(t, F, -L, L, w);
    pretil(t, -F, -L, L, w);
    for (const s of [-1, 1]) {
      // lo que el torreón sale del muro, por sus lados; la escalera de dentro, un vano al pie de su pilar y otro arriba; y un brasero
      if (!todo.some((x) => x !== t && [-1, 1].some((b) => { const m = en(s * (L + 1), b * (F - 1)); return enCaja(x, { x: m.x * k, y: m.y * k }); }))) for (const b of [-1, 1]) q(b > 0 ? c.color : c.labrada, s * (L - 0.4), (b * (F + W / 2)) / 2, 0.8, F - W / 2, b > 0 ? 1 : 0.6, H, b > 0 ? 'seco' : undefined);
      q(COLOR.hueco, s * (L - PILAR / 2), -F, 1.8, 0.2, 2.6, 0.1);
      q(COLOR.hueco, s * (L - PILAR / 2), 2.2 - F, 1.8, 2.4, 0.12, H);
      const { x, y } = en(s * (L - PILAR / 2), F + 1);
      brasero(p, x, y);
      // las hojas, abiertas hacia dentro contra su pilar
      if (rellanos) continue;
      q(COLOR.madera, s * (paso / 2 - 0.2), F - 2 - paso / 4, 0.3, paso / 2 - 0.1, boca - 0.2, 0.1);
      for (const h of [0.25, 0.7]) q(COLOR.bronce, s * (paso / 2 - 0.2), F - 2 - paso / 4, 0.45, paso / 2 - 0.3, 0.35, boca * h);
    }
    if (nivel < 3 || enEra(r.epoca) > 1) return;
    // el relieve de los leones, sobre el dintel: la columna entre los dos
    const m = en(0, F), y = boca + 0.9, e = H - y;
    p.forma('aguas', COLOR.rocaClara, m.x, m.y, 0.6 / k, (1.7 * e) / k, e / k, t.giro + Math.PI / 2, y / k);
    q(COLOR.rojo, 0, F + 0.4, 0.5, 0.4, 0.55 * e, y);
    q(COLOR.negro, 0, F + 0.4, 0.9, 0.5, 0.3, y + 0.55 * e);
    for (const s of [-1, 1]) q(COLOR.piedraOscura, s * 0.28 * e, F + 0.4, 0.26 * e, 0.35, 0.4 * e, y);
  });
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

/**
 * Monta todos los recintos de la plaza en `p`, sobre el suelo de cada celda (`alzarPiezas` los sube a él; `alturaEn`, en ul, para lo que va de una
 * celda a otra). Con el `sigilo` de la Facción dueña, los pendones de las puertas van del color de su campo y se devuelven los blasones que la
 * vista pone encima (`Blason`); sin él, los pendones rojos de siempre y ningún blasón. `pasoAbierto`: las puertas de empalizada sin hojas y con el
 * paso de toda la celda (los campamentos de la batalla). `rellanos` (la batalla de la plaza): los de las subidas del muro, en m; las puertas, sin
 * hojas (la batalla pinta las suyas, que se abren, se cierran y se rompen).
 */
export function montarMurallas(p: Piezas, recintos: readonly RecintoEnVista[], sigilo?: Sigilo, pasoAbierto = false, rellanos?: readonly Caja[], alturaEn: (x: number, z: number) => number = () => 0): Blason[] {
  estandarte = sigilo ? { panio: colorDePanio(sigilo), blasones: [] } : null;
  for (const r of recintos) {
    const ts = tramos(r), pasos = pasosDePuerta(ts), desde = estandarte?.blasones.length ?? 0;
    const flancos = new Set(pasos.flatMap((x) => x.flancos.flatMap((f) => (f ? [f.k] : []))));
    // la puerta de cada paso se monta con su primera celda
    const pasoDe = new Map(pasos.map((x) => [x.celdas[0]!.k, x]));
    for (const tr of ts) {
      // cada celda lleva su id (`idDeCeldaDeMuro`) para el clic en la vista
      p.de = idDeCeldaDeMuro(r.id, tr.k);
      if (!tr.c.enPie) { zanja(p, tr); continue; }
      if (tr.c.nivel >= 2) continue;
      const paso = pasoDe.get(tr.k);
      // los flancos del paso (para la pasarela), si son de empalizada
      empalizada(p, tr, paso?.celdas ?? null, paso ? paso.flancos.map((x) => (x && x.c.nivel <= 1 ? x : undefined)) : [], flancos.has(tr.k), pasoAbierto ? ladoDe(r) : 0);
    }
    muroDePiedra(p, r, ts, r.celdas.map((q) => alturaEn(q.x, q.y) * k), rellanos);
    // los blasones, a la altura del suelo de su celda, como su pendón
    for (const b of estandarte?.blasones.slice(desde) ?? []) { const q = r.celdas.reduce((a, c) => (Math.hypot(c.x - b.x, c.y - b.z) < Math.hypot(a.x - b.x, a.y - b.z) ? c : a)); b.y += alturaEn(q.x, q.y); }
    // la mejora en obra: andamios en la primera celda que aún no es del nivel nuevo
    if (r.mejorandoA !== undefined) {
      const tr = ts.filter((t) => t.c.enPie && t.c.nivel !== r.mejorandoA).sort((a, b) => (a.c.obra ?? a.k) - (b.c.obra ?? b.k))[0];
      if (tr) { p.de = idDeCeldaDeMuro(r.id, tr.k); andamioDeMuro(p, tr, altoDeMuro(r.epoca, r.mejorandoA)); }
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
