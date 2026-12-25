// Los puentes de una ciudad: de sus calles, las que cruzan el agua. En la batalla de la plaza (`plaza.ts`) y en la visita (`ciudad3d/aplanado.worker.ts`).
import { CIUDAD3D } from '../../ciudad3d/config';
import type { RectanguloLocal } from '../../tiposDominio';
import { alturaDelCampo, type Campo, type P } from './generador';
import type { Caja } from './pueblo';

const k = CIUDAD3D.metrosPorUl, CELDA = 3 * k;
const sum = (a: P, b: P, s = 1): P => ({ x: a.x + b.x * s, y: a.y + b.y * s });

/** El ancho del tablero de un puente (m): dos celdas. */
const ANCHO_DE_PUENTE = 27;

/** Los puentes de las calles `calles` (ul del plano): cada grupo de sus celdas que caen en el `agua`, a lo largo de su calle, alargado hasta
 * pisar tierra firme a cada lado y unos metros más. */
export function puentesDe(calles: readonly RectanguloLocal[], agua: (q: P) => boolean): Caja[] {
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
