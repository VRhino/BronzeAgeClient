// El movimiento de cada hombre de una escuadra (docs/Batallas_Por_Individuos.md §5.1): persigue su sitio, rodea los sólidos siguiendo el rastro
// del ancla, se aparta de sus compañeros y nunca entra en un sólido. Puro: sin estado, el que llama guarda los hombres y el rastro.
import { choca, despejado, sacar, type Solidos } from './solidos';

interface P {
  x: number;
  y: number;
}

export interface Hombre {
  x: number;
  y: number;
}

/** El radio de un hombre a pie y el de uno montado (m). */
export const RADIO_A_PIE = 0.3;
export const RADIO_MONTADO = 0.8;
/** Lo que andan con la escuadra quieta (m/s, como `ANDAR` del cliente) y lo que pueden correr más que ella para alcanzar su sitio. */
const ANDAR = 1.4;
const ALCANCE = 1.25;
/** El paso máximo antes de mirar si chocó (m), para no atravesar un tramo de empalizada. */
const TROZO = 0.4;
const VUELTAS_SEPARACION = 3;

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

/** A dónde va un hombre: su sitio si lo ve; si no, el punto más adelantado del rastro que vea (el más nuevo es el último); si no ve ninguno, el
 * más cercano. shortcut: el más cercano puede estar tras un muro (el hombre se queda pegado a él), el ancla no lo deja atrás por el rezago. */
function metaDe(s: Solidos, h: P, sitio: P, rastro: P[], radio: number): P {
  if (despejado(s, h, sitio, radio)) return sitio;
  let cerca: P | null = null, dc = Infinity;
  for (let k = rastro.length - 1; k >= 0; k--) {
    if (despejado(s, h, rastro[k]!, radio)) return rastro[k]!;
    const d = Math.hypot(rastro[k]!.x - h.x, rastro[k]!.y - h.y);
    if (d < dc) [cerca, dc] = [rastro[k]!, d];
  }
  return cerca ?? sitio;
}

/** Mueve los hombres de una escuadra un paso hacia sus destinos (sitio `i` → `destinos[i]`); devuelve el rezago: el percentil 80 de lo que les
 * falta (m) hasta su sitio. `rastro` son las posiciones recientes del ancla, de la más vieja a la más nueva (la última es donde está ahora).
 * Separación O(n²) por parejas de la misma escuadra: con ≤ ~100 hombres (~5000 parejas) cuesta menos que armar un índice cada paso.
 * shortcut: el empuje entre compañeros no es exacto en filas muy apretadas (3 vueltas), cuando haga falta más, subir VUELTAS_SEPARACION. */
export function moverHombres(hombres: Hombre[], destinos: P[], rastro: P[], s: Solidos, o: { velocidad: number; radio: number; dt: number }): number {
  const { radio, dt } = o, vmax = o.velocidad < 0.05 ? ANDAR : o.velocidad * ALCANCE, n = hombres.length;
  for (let i = 0; i < n; i++) {
    const h = hombres[i]!, d = destinos[i]!;
    // ya en su sitio: llegó andando, así que no está en ningún sólido (el que llama los pone fuera al crearlos)
    if (Math.abs(h.x - d.x) + Math.abs(h.y - d.y) < 1e-6) continue;
    const dentro = sacar(s, h, radio);
    h.x = dentro.x;
    h.y = dentro.y;
    andar(s, h, metaDe(s, h, d, rastro, radio), vmax * dt, radio);
  }
  const minimo = 2 * radio;
  for (let v = 0; v < VUELTAS_SEPARACION; v++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      // sin Math.hypot para los que no se tocan (casi todos): es lento y aquí se llama ~40 000 veces por paso en un 15 contra 15
      const a = hombres[i]!, b = hombres[j]!, dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= minimo * minimo) continue;
      const d = Math.sqrt(d2);
      // dos hombres en el mismo punto se apartan por x
      const ex = d > 1e-6 ? dx / d : 1, ey = d > 1e-6 ? dy / d : 0, m = (minimo - d) / 2;
      if (!choca(s, { x: a.x - ex * m, y: a.y - ey * m }, radio)) { a.x -= ex * m; a.y -= ey * m; }
      if (!choca(s, { x: b.x + ex * m, y: b.y + ey * m }, radio)) { b.x += ex * m; b.y += ey * m; }
    }
  }
  const falta = hombres.map((h, i) => Math.hypot(destinos[i]!.x - h.x, destinos[i]!.y - h.y)).sort((a, b) => a - b);
  return n ? falta[Math.ceil(0.8 * n) - 1]! : 0;
}
