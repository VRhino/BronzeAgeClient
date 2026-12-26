// El movimiento de cada hombre de una escuadra (docs/Batallas_Por_Individuos.md §5.1): persigue su sitio, rodea los sólidos siguiendo el rastro
// del ancla, se aparta de sus compañeros y nunca entra en un sólido. Puro: sin estado, el que llama guarda los hombres y el rastro.
import { choca, despejado, libre, sacar, type Solidos } from './solidos';

interface P {
  x: number;
  y: number;
}

export interface Hombre {
  x: number;
  y: number;
  /** Arrollado por una carga: hasta este momento (`Batalla.t`) no vuelve a su sitio, se queda donde lo despidieron. */
  aturdido?: number;
  /** Lo que lleva despedido mientras está aturdido (m): con un tope, para que varios jinetes no lo lancen lejísimos. */
  despedido?: number;
  /** Dónde está (docs/Batallas_Por_Individuos.md, «El muro»), en bits: 1 el suelo, 2 el muro, 3 en una subida (los dos). Sin él, el suelo. */
  piso?: number;
}

/** El radio de un hombre a pie y el de uno montado (m). */
export const RADIO_A_PIE = 0.3;
export const RADIO_MONTADO = 0.8;
/** El de un carro de guerra (Víctor, 2026-12-20): un carro con sus dos caballos mide unos 3 × 2 m; el círculo, lo ancho del carro y algo más. */
export const RADIO_CARRO = 1.2;
/** Lo que andan con la escuadra quieta (m/s, como `ANDAR` del cliente) y lo que pueden correr más que ella para alcanzar su sitio. */
const ANDAR = 1.4;
const ALCANCE = 1.25;
/** El paso máximo antes de mirar si chocó (m), para no atravesar un tramo de empalizada. */
const TROZO = 0.4;
const VUELTAS_SEPARACION = 3;
/** Lo que se aparta del rastro el que lo sigue, por lo que su sitio de la línea del ancla: todo o la mitad (si no cabe, nada). */
const CARRIL = [1, 0.5];
/** Lo que se mira de más alrededor de una escuadra para saber si está en campo abierto (m). */
const MARGEN = 2;

/** Mueve `p` hasta `d` metros hacia `a` en trozos de ≤ TROZO; en cada uno, si choca, se desliza por x o por y. */
function andar(s: Solidos, p: P, a: P, d: number, radio: number): void {
  const dx = a.x - p.x, dy = a.y - p.y, l = Math.hypot(dx, dy);
  if (l < 1e-6 || d <= 0) return;
  const total = Math.min(d, l), n = Math.ceil(total / TROZO), ux = (dx / l) * (total / n), uy = (dy / l) * (total / n);
  for (let k = 0; k < n; k++) {
    if (!choca(s, { x: p.x + ux, y: p.y + uy }, radio)) { p.x += ux; p.y += uy; }
    else if (ux !== 0 && !choca(s, { x: p.x + ux, y: p.y }, radio)) p.x += ux;
    else if (uy !== 0 && !choca(s, { x: p.x, y: p.y + uy }, radio)) p.y += uy;
    else return;
  }
}

/** A dónde va un hombre y lo que le falta (m): su sitio si lo ve (lo que hay hasta él); si no, el punto más adelantado del rastro que vea (el más
 * nuevo es el último), en su carril: apartado del rastro a lo ancho lo que su sitio de la línea del ancla (`lado`), o la mitad, si cabe y desde
 * ahí se ve el punto siguiente del rastro (así siempre avanza); si no, el del rastro (sin carriles iban todos al mismo punto y la escuadra se
 * estiraba en fila de a uno). Le falta hasta él más lo que hay por el rastro de ahí al ancla. Si no ve ninguno (pillado tras un muro), el
 * siguiente punto de su `rodeo` (el camino del A* hasta el ancla), o sin él el punto del rastro más cercano. */
function metaDe(s: Solidos, h: P, sitio: P, lado: number, rastro: P[], radio: number, rodeo?: (h: P) => P): { meta: P; falta: number } {
  if (despejado(s, h, sitio, radio)) return { meta: sitio, falta: Math.hypot(sitio.x - h.x, sitio.y - h.y) };
  let cerca: P | null = null, dc = Infinity, resto = 0;
  for (let k = rastro.length - 1; k >= 0; k--) {
    const q = rastro[k]!, d = Math.hypot(q.x - h.x, q.y - h.y);
    if (despejado(s, h, q, radio)) return { meta: carril(s, h, rastro, k, lado, radio) ?? q, falta: d + resto };
    if (d < dc) [cerca, dc] = [q, d];
    if (k) resto += Math.hypot(q.x - rastro[k - 1]!.x, q.y - rastro[k - 1]!.y);
  }
  const ancla = rastro.at(-1) ?? sitio, falta = Math.hypot(ancla.x - h.x, ancla.y - h.y);
  return { meta: rodeo?.(h) ?? cerca ?? sitio, falta };
}

/** El punto del carril de `h` junto al punto `k` del rastro (`metaDe`), o null si no hay sitio a lo ancho. */
function carril(s: Solidos, h: P, rastro: P[], k: number, lado: number, radio: number): P | null {
  if (!lado) return null;
  const q = rastro[k]!, a = rastro[k ? k - 1 : 0]!, b = rastro[k ? k : Math.min(1, rastro.length - 1)]!, l = Math.hypot(b.x - a.x, b.y - a.y);
  if (l < 1e-6) return null;
  // a la izquierda del rastro con `lado` positivo, como `enElCampo`
  const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, siguiente = rastro[k + 1];
  for (const f of CARRIL) {
    const c = { x: q.x + nx * lado * f, y: q.y + ny * lado * f };
    if (!choca(s, c, radio) && despejado(s, q, c, radio) && despejado(s, h, c, radio) && (!siguiente || despejado(s, c, siguiente, radio))) return c;
  }
  return null;
}

/** Adónde fue un hombre en el último paso (para los gizmos): su sitio, o el rastro o el rodeo (`rastro`). */
export interface Meta {
  x: number;
  y: number;
  rastro: boolean;
}

/** Mueve los hombres de una escuadra un paso hacia sus destinos (sitio `i` → `destinos[i]`); devuelve el rezago: el percentil 95 de lo que les
 * falta (m, `metaDe`): por un paso estrecho, los que siguen el rastro junto al ancla no la frenan (contado hasta su sitio, el rezago era siempre
 * grande y pasaba a un cuarto de su paso); los que se quedan atrás, sí (con el percentil 80, un grupo de 4 o 5 que rodeaba un redil por el otro
 * lado se quedaba atrás). `rodeo`, para el que no ve ni su sitio ni el rastro (el que entra en un redil por su portillo sale por él); `lados`,
 * lo que aparta a cada uno su sitio a lo ancho, para su carril (`carril`); `hombro`, el radio para apartarse de sus compañeros, si no es `radio`.
 * `rastro` son las posiciones recientes del ancla, de la más vieja a la más nueva (la última es donde está ahora).
 * Separación O(n²) por parejas de la misma escuadra: con ≤ ~100 hombres (~5000 parejas) cuesta menos que armar un índice cada paso.
 * shortcut: el empuje entre compañeros no es exacto en filas muy apretadas (3 vueltas), cuando haga falta más, subir VUELTAS_SEPARACION. */
export function moverHombres(hombres: Hombre[], destinos: P[], rastro: P[], s: Solidos, o: { velocidad: number; radio: number; hombro?: number; dt: number; rodeo?: (h: P) => P; lados?: number[]; hasta?: (h: Hombre, meta: P, paso: number, suSitio: boolean) => number; libre?: (x0: number, y0: number, x1: number, y1: number) => boolean; metas?: Meta[] }): number {
  const { radio, dt } = o, vmax = o.velocidad < 0.05 ? ANDAR : o.velocidad * ALCANCE, n = hombres.length, falta: number[] = [];
  // en campo abierto (nada sólido entre todos ellos y sus sitios) cada uno va derecho a su sitio: lo mismo que abajo sin mirar sólidos, que es lo que
  // más cuesta (casi todas las escuadras, casi siempre)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const ps of [hombres, destinos]) for (const p of ps) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  // con MARGEN de más: el empuje entre compañeros que se queda dentro tampoco mira sólidos
  const estaLibre = o.libre ?? ((a, b, c, d) => libre(s, a, b, c, d));
  const abierto = estaLibre(x0 - radio - MARGEN, y0 - radio - MARGEN, x1 + radio + MARGEN, y1 + radio + MARGEN);
  x0 -= MARGEN;
  y0 -= MARGEN;
  x1 += MARGEN;
  y1 += MARGEN;
  for (let i = 0; i < n; i++) {
    const h = hombres[i]!, d = destinos[i]!;
    // ya en su sitio: llegó andando, así que no está en ningún sólido (el que llama los pone fuera al crearlos)
    if (Math.abs(h.x - d.x) + Math.abs(h.y - d.y) < 1e-6) {
      falta.push(0);
      if (o.metas) o.metas[i] = { x: d.x, y: d.y, rastro: false };
      continue;
    }
    // él solo en campo abierto (nada entre él y su sitio), igual
    if (abierto || estaLibre(Math.min(h.x, d.x) - radio, Math.min(h.y, d.y) - radio, Math.max(h.x, d.x) + radio, Math.max(h.y, d.y) + radio)) {
      const l = Math.hypot(d.x - h.x, d.y - h.y), f = Math.min(1, (o.hasta?.(h, d, vmax * dt, true) ?? vmax * dt) / l);
      falta.push(l);
      if (o.metas) o.metas[i] = { x: d.x, y: d.y, rastro: false };
      h.x += (d.x - h.x) * f;
      h.y += (d.y - h.y) * f;
      continue;
    }
    const dentro = sacar(s, h, radio);
    h.x = dentro.x;
    h.y = dentro.y;
    const m = metaDe(s, h, d, o.lados?.[i] ?? 0, rastro, radio, o.rodeo);
    andar(s, h, m.meta, o.hasta?.(h, m.meta, vmax * dt, m.meta === d) ?? vmax * dt, radio);
    falta.push(m.falta);
    if (o.metas) o.metas[i] = { x: m.meta.x, y: m.meta.y, rastro: m.meta !== d };
  }
  const minimo = 2 * (o.hombro ?? radio);
  for (let v = 0, junto = true; v < VUELTAS_SEPARACION && junto; v++) {
    // una vuelta sin nadie que se toque no cambia nada: las siguientes tampoco
    junto = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      // sin Math.hypot para los que no se tocan (casi todos): es lento y aquí se llama ~40 000 veces por paso en un 15 contra 15
      const a = hombres[i]!, b = hombres[j]!, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= minimo * minimo) continue;
      junto = true;
      const d = Math.sqrt(d2);
      // dos hombres en el mismo punto se apartan por x
      const ex = d > 1e-6 ? dx / d : 1, ey = d > 1e-6 ? dy / d : 0, m = (minimo - d) / 2;
      const ax = a.x - ex * m, ay = a.y - ey * m, bx = b.x + ex * m, by = b.y + ey * m;
      if ((abierto && ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1) || !choca(s, { x: ax, y: ay }, radio)) { a.x = ax; a.y = ay; }
      if ((abierto && bx >= x0 && bx <= x1 && by >= y0 && by <= y1) || !choca(s, { x: bx, y: by }, radio)) { b.x = bx; b.y = by; }
    }
  }
  falta.sort((a, b) => a - b);
  return n ? falta[Math.ceil(0.95 * n) - 1]! : 0;
}
