// Lo que no atraviesan los hombres de una batalla, con su forma de verdad (docs/Batallas_Por_Individuos.md §5.1): las casas y la extracción
// como cajas giradas, la cerca y las empalizadas como tramos, y el agua honda y los acantilados de la rejilla de zonas. Datos planos: salen
// del hilo del campo (`campoAparte.ts`) por `postMessage`. Un índice por cubos dice qué cajas y tramos tocan cada cubo, y `choca` solo mira los cercanos.
import type { BattleTicket } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { ZONA, type Campo } from '../src/batalla/campo/generador';
import { abrirCalles, estampar, refinar, SUELO, trazadoDelTicket, type Caja, type Rejilla, type Trazado, type Tramo } from '../src/batalla/campo/pueblo';

interface P {
  x: number;
  y: number;
}

/** El índice: cubos de `celda` m sobre el mismo cuadrado que la rejilla; los de `cubo` k son `ids[ini[k]..ini[k + 1]]` (cajas primero, luego tramos). */
interface Cubos {
  celda: number;
  n: number;
  /** Medio lado del cuadrado (m). */
  medio: number;
  ini: Int32Array;
  ids: Int32Array;
}

export interface Solidos {
  cajas: Caja[];
  tramos: Tramo[];
  /** El agua honda y los acantilados: las celdas de la rejilla de zonas que no se pisan (sin las del pueblo, que van en cajas y tramos); null si no hay. */
  rejilla: Rejilla | null;
  cubos: Cubos;
}

const CUBO = 8;

/** La distancia de `p` a la caja `c` (0 dentro). */
export function aCaja(c: Caja, p: P): number {
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), dx = p.x - c.x, dy = p.y - c.y;
  const u = Math.abs(dx * cg + dy * sg) - c.ancho / 2, v = Math.abs(-dx * sg + dy * cg) - c.fondo / 2;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0));
}

function aTramo(t: Tramo, p: P): number {
  const dx = t.b.x - t.a.x, dy = t.b.y - t.a.y, l2 = dx * dx + dy * dy || 1;
  const f = Math.max(0, Math.min(1, ((p.x - t.a.x) * dx + (p.y - t.a.y) * dy) / l2));
  return Math.hypot(t.a.x + dx * f - p.x, t.a.y + dy * f - p.y);
}

/** Los sólidos de un campo: los del trazado (si hay pueblo) y lo que no se pisa de la rejilla de zonas (sin el pueblo estampado). */
export function solidosDe(trazado: Trazado | null, noSePisa: Rejilla): Solidos {
  const cajas = trazado ? [...trazado.casas, ...(trazado.extraccion ? [trazado.extraccion] : [])] : [];
  const tramos = trazado ? [...trazado.cerca, ...trazado.campamentos.atacante.tramos, ...trazado.campamentos.defensor.tramos] : [];
  return armar(cajas, tramos, noSePisa.lado, noSePisa.celdas.includes(SUELO.noSePisa) ? noSePisa : null);
}

/** Los sólidos `s` y, además, las cajas `mas` (las puertas cerradas). */
export const conCajas = (s: Solidos, mas: Caja[]): Solidos => armar([...s.cajas, ...mas], s.tramos, 2 * s.cubos.medio, s.rejilla);

function armar(cajas: Caja[], tramos: Tramo[], lado: number, rejilla: Rejilla | null): Solidos {
  const n = Math.ceil(lado / CUBO), semi = CUBO * Math.SQRT1_2 + 1e-6;
  const listas: number[][] = Array.from({ length: n * n }, () => []);
  const meter = (id: number, dist: (p: P) => number, x0: number, y0: number, x1: number, y1: number) => {
    const rango = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v + lado / 2) / CUBO)));
    for (let j = rango(y0); j <= rango(y1); j++) for (let i = rango(x0); i <= rango(x1); i++) {
      if (dist({ x: (i + 0.5) * CUBO - lado / 2, y: (j + 0.5) * CUBO - lado / 2 }) <= semi) listas[j * n + i]!.push(id);
    }
  };
  cajas.forEach((c, id) => {
    const r = Math.hypot(c.ancho, c.fondo) / 2;
    meter(id, (p) => aCaja(c, p), c.x - r, c.y - r, c.x + r, c.y + r);
  });
  tramos.forEach((t, k) => meter(cajas.length + k, (p) => aTramo(t, p), Math.min(t.a.x, t.b.x), Math.min(t.a.y, t.b.y), Math.max(t.a.x, t.b.x), Math.max(t.a.y, t.b.y)));
  const ini = new Int32Array(n * n + 1);
  listas.forEach((l, k) => { ini[k + 1] = ini[k]! + l.length; });
  // sin agua ni acantilados, sin rejilla: así `choca` y `despejado` no la recorren
  return { cajas, tramos, rejilla, cubos: { celda: CUBO, n, medio: lado / 2, ini, ids: Int32Array.from(listas.flat()) } };
}

/** El lado de celda (m) del A*: todo hueco del trazado de 3 m o más queda abierto (docs/Batallas_Por_Individuos.md §5.1). */
export const CELDA_CAMINO = 1;

/** Lo que no se pisa del campo `c` del ticket `t`: la rejilla del A* (celdas de `CELDA_CAMINO` m, con el pueblo estampado) y los sólidos. Lo
 * calculan el hilo del campo del servidor (`campoAparte.ts`) y, sin red, los gizmos del cliente (F11). */
export function sueloDe(t: BattleTicket, c: Campo): { noSePisa: Rejilla; solidos: Solidos } {
  const zonas = { lado: c.lado, celda: c.celdaZonas, n: c.nZonas, celdas: c.zonas.map((z) => (z === ZONA.honda || z === ZONA.acantilado ? SUELO.noSePisa : SUELO.libre)) };
  const pueblo = c.spawns && trazadoDelTicket(t, c.spawns);
  const noSePisa = refinar(zonas, CELDA_CAMINO);
  abrirCalles(pueblo, noSePisa);
  abrirCalles(pueblo, zonas, zonas.celda / 2);
  if (pueblo) estampar(pueblo, noSePisa);
  return { noSePisa, solidos: solidosDe(pueblo, zonas) };
}

/** ¿Hay agua o acantilado (una celda de la rejilla que no se pisa) a menos de `radio` de `p`? */
function aguaCerca(r: Rejilla, p: P, radio: number): boolean {
  const o = r.lado / 2, i0 = Math.max(0, Math.floor((p.x - radio + o) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((p.x + radio + o) / r.celda));
  const j0 = Math.max(0, Math.floor((p.y - radio + o) / r.celda)), j1 = Math.min(r.n - 1, Math.floor((p.y + radio + o) / r.celda));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (r.celdas[j * r.n + i] !== SUELO.noSePisa) continue;
    const dx = Math.max(i * r.celda - o - p.x, 0, p.x - (i + 1) * r.celda + o), dy = Math.max(j * r.celda - o - p.y, 0, p.y - (j + 1) * r.celda + o);
    if (dx * dx + dy * dy < radio * radio) return true;
  }
  return false;
}

/** ¿Hay algún sólido de los cubos del rectángulo (x0,y0)–(x1,y1) a menos de `radio` del punto `a` (sin `b`) o del segmento a→b? Sin funciones
 * dentro: con tsx (como corre el servidor) crear una función en cada llamada cuesta (le pone su nombre), y esto va miles de veces por paso. */
function enCubos(s: Solidos, x0: number, y0: number, x1: number, y1: number, a: P, b: P | null, radio: number): boolean {
  const { celda, n, medio: o, ini, ids } = s.cubos, nc = s.cajas.length;
  const i0 = Math.min(n - 1, Math.max(0, Math.floor((x0 + o) / celda))), i1 = Math.min(n - 1, Math.max(0, Math.floor((x1 + o) / celda)));
  const j0 = Math.min(n - 1, Math.max(0, Math.floor((y0 + o) / celda))), j1 = Math.min(n - 1, Math.max(0, Math.floor((y1 + o) / celda)));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let q = ini[j * n + i]!; q < ini[j * n + i + 1]!; q++) {
    const id = ids[q]!;
    const d = id < nc ? (b ? segmentoACaja(s.cajas[id]!, a, b) : aCaja(s.cajas[id]!, a)) : b ? segmentoATramo(s.tramos[id - nc]!, a, b) : aTramo(s.tramos[id - nc]!, a);
    if (d < radio) return true;
  }
  return false;
}

/** ¿Ninguna celda de `r` que no se pisa en el rectángulo (x0,y0)–(x1,y1)? */
export function celdasLibres(r: Rejilla, x0: number, y0: number, x1: number, y1: number): boolean {
  const o = r.lado / 2, i0 = Math.max(0, Math.floor((x0 + o) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((x1 + o) / r.celda));
  const j0 = Math.max(0, Math.floor((y0 + o) / r.celda)), j1 = Math.min(r.n - 1, Math.floor((y1 + o) / r.celda));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (r.celdas[j * r.n + i] === SUELO.noSePisa) return false;
  return true;
}

/** ¿Nada sólido en el rectángulo (x0,y0)–(x1,y1)? Sus cubos vacíos (un cubo tiene todo lo que lo toca) y sin agua ni acantilado. */
export function libre(s: Solidos, x0: number, y0: number, x1: number, y1: number): boolean {
  const { celda, n, medio: o, ini } = s.cubos;
  const i0 = Math.min(n - 1, Math.max(0, Math.floor((x0 + o) / celda))), i1 = Math.min(n - 1, Math.max(0, Math.floor((x1 + o) / celda)));
  const j0 = Math.min(n - 1, Math.max(0, Math.floor((y0 + o) / celda))), j1 = Math.min(n - 1, Math.max(0, Math.floor((y1 + o) / celda)));
  for (let j = j0; j <= j1; j++) if (ini[j * n + i0]! !== ini[j * n + i1 + 1]!) return false;
  return !s.rejilla || celdasLibres(s.rejilla, x0, y0, x1, y1);
}

/** ¿Un hombre de radio `radio` en `p` toca algún sólido? */
export function choca(s: Solidos, p: P, radio: number): boolean {
  if (s.rejilla && aguaCerca(s.rejilla, p, radio)) return true;
  return enCubos(s, p.x - radio, p.y - radio, p.x + radio, p.y + radio, p, null, radio);
}

/** El punto libre más cercano a `p` para un hombre de radio `radio` (`p` si ya lo está). */
export function sacar(s: Solidos, p: P, radio: number): P {
  if (!choca(s, p, radio)) return p;
  for (let d = 0.1; d < 20; d += 0.1) {
    const k = Math.max(8, Math.ceil((2 * Math.PI * d) / 0.1));
    for (let m = 0; m < k; m++) {
      const q = { x: p.x + Math.cos((m * 2 * Math.PI) / k) * d, y: p.y + Math.sin((m * 2 * Math.PI) / k) * d };
      if (!choca(s, q, radio)) return q;
    }
  }
  return p;
}

/** La distancia del segmento a→b a la caja `c` (0 si la cruza). */
function segmentoACaja(c: Caja, a: P, b: P): number {
  // en los ejes de la caja (sin funciones ni arrays dentro, como `enCubos`)
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), hx = c.ancho / 2, hy = c.fondo / 2;
  const A = { x: (a.x - c.x) * cg + (a.y - c.y) * sg, y: -(a.x - c.x) * sg + (a.y - c.y) * cg };
  const B = { x: (b.x - c.x) * cg + (b.y - c.y) * sg, y: -(b.x - c.x) * sg + (b.y - c.y) * cg };
  // ¿lo cruza? (recorte de Liang-Barsky, lado a lado)
  let t0 = 0, t1 = 1;
  for (let k = 0; k < 4; k++) {
    const dp = k === 0 ? B.x - A.x : k === 1 ? A.x - B.x : k === 2 ? B.y - A.y : A.y - B.y;
    const lim = k === 0 ? hx - A.x : k === 1 ? hx + A.x : k === 2 ? hy - A.y : hy + A.y;
    if (dp === 0) { if (lim < 0) { t0 = 2; break; } continue; }
    const t = lim / dp;
    if (dp > 0) t1 = Math.min(t1, t); else t0 = Math.max(t0, t);
  }
  if (t0 <= t1) return 0;
  // no la cruza: lo más cerca, de un extremo a la caja o de una esquina al segmento
  const caja = { x: 0, y: 0, ancho: c.ancho, fondo: c.fondo, giro: 0 }, seg: Tramo = { a: A, b: B };
  let d = Math.min(aCaja(caja, A), aCaja(caja, B));
  for (let k = 0; k < 4; k++) d = Math.min(d, aTramo(seg, { x: k & 1 ? -hx : hx, y: k & 2 ? -hy : hy }));
  return d;
}

/** El lado de `a` a `b` del cruce entre dos segmentos: el producto vectorial. */
const cruz = (o: P, p: P, q: P) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);

/** La distancia entre el segmento a→b y el tramo t (0 si se cruzan). */
function segmentoATramo(t: Tramo, a: P, b: P): number {
  if (cruz(a, b, t.a) * cruz(a, b, t.b) < 0 && cruz(t.a, t.b, a) * cruz(t.a, t.b, b) < 0) return 0;
  return Math.min(aTramo(t, a), aTramo(t, b), aTramo({ a, b }, t.a), aTramo({ a, b }, t.b));
}

/** ¿El segmento a→b, con ese radio, no toca nada? */
export function despejado(s: Solidos, a: P, b: P, radio: number): boolean {
  if (s.rejilla) {
    const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / (s.rejilla.celda / 2)));
    for (let k = 0; k <= n; k++) if (aguaCerca(s.rejilla, { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, radio)) return false;
  }
  return !enCubos(s, Math.min(a.x, b.x) - radio, Math.min(a.y, b.y) - radio, Math.max(a.x, b.x) + radio, Math.max(a.y, b.y) + radio, a, b, radio);
}

/** Dónde para el segmento a→b la primera casa, empalizada o cerca que cruza (el tiro tenso, §7.1), o null si ninguna; el agua y los
 * acantilados no paran nada. */
export function tope(s: Solidos, a: P, b: P): P | null {
  const corta = (q: P) => enCubos(s, Math.min(a.x, q.x), Math.min(a.y, q.y), Math.max(a.x, q.x), Math.max(a.y, q.y), a, q, 1e-3);
  if (!corta(b)) return null;
  // el primer cruce: a medias, hasta 5 cm
  let t0 = 0, t1 = 1;
  for (let l = Math.hypot(b.x - a.x, b.y - a.y); (t1 - t0) * l > 0.05; ) {
    const t = (t0 + t1) / 2;
    if (corta({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })) t1 = t;
    else t0 = t;
  }
  return { x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 };
}
