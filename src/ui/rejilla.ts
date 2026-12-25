// La rejilla del trazado de una ciudad, leída como el motor: qué edificios quedan fuera de su muralla y si su calle mayor puede cruzar el río.
import type { Asentamiento, RectanguloLocal, Recinto, TrazadoAsentamiento } from '../tiposDominio';

/** Lo que mide la rejilla desde su centro, en celdas. */
const MITAD = 96;
const clave = (c: number, f: number): number => c * 1000 + f;

const celdasDe = (t: TrazadoAsentamiento, rs: readonly RectanguloLocal[]): [number, number][] => {
  const T = t.celda ?? 3;
  return rs.flatMap((q) => {
    const c0 = Math.round(q.x / T), f0 = Math.round(q.y / T), ancho = Math.round(q.ancho / T);
    return Array.from({ length: ancho * Math.round(q.alto / T) }, (_, i): [number, number] => [c0 + (i % ancho), f0 + Math.floor(i / ancho)]);
  });
};
const claves = (t: TrazadoAsentamiento, rs: readonly RectanguloLocal[]): Set<number> => new Set(celdasDe(t, rs).map(([c, f]) => clave(c, f)));

/** Lo que se alcanza desde la celda `de` sin pisar lo `cerrado`, y si se llega al borde de la rejilla. */
function alcance(de: [number, number], cerrado: ReadonlySet<number>): { celdas: Set<number>; alBorde: boolean } {
  const celdas = new Set<number>(), cola = [de];
  let alBorde = false;
  for (let q = cola.pop(); q; q = cola.pop()) {
    const [c, f] = q, k = clave(c, f);
    if (Math.min(c, f) < -MITAD || Math.max(c, f) >= MITAD) { alBorde = true; continue; }
    if (celdas.has(k) || cerrado.has(k)) continue;
    celdas.add(k);
    cola.push([c + 1, f], [c - 1, f], [c, f + 1], [c, f - 1]);
  }
  return { celdas, alBorde };
}

/** Los edificios con algo fuera de la muralla `r`, los que el motor cuenta para dejar ampliarla: dentro queda lo que se alcanza desde el Centro
 * Urbano sin cruzarla ni pisar el agua (por el puente sí, si la otra orilla está cerrada). */
export function edificiosFuera(a: Asentamiento, t: TrazadoAsentamiento, r: Recinto): number {
  const urbanos = a.edificios.filter((e) => e.tipo !== 'granja' && e.tipo !== 'corral' && t.huellas[e.id]), centro = urbanos.find((e) => e.tipo === 'centroUrbano');
  if (!centro) return 0;
  const vias = claves(t, [...t.calles, ...t.caminos]), agua = [...claves(t, t.agua ?? [])], muro = r.celdas.map((c) => clave(c.col, c.row)), de = celdasDe(t, [t.huellas[centro.id]!])[0]!;
  let dentro = alcance(de, new Set([...muro, ...agua.filter((k) => !vias.has(k))]));
  if (dentro.alBorde) dentro = alcance(de, new Set([...muro, ...agua]));
  return urbanos.filter((e) => celdasDe(t, [t.huellas[e.id]!]).some(([c, f]) => !dentro.celdas.has(clave(c, f)))).length;
}

/** Si la calle mayor, la de dos celdas de ancho, llega ya al río y tiene la otra orilla enfrente, a `maximo` celdas de agua o menos: donde el
 * motor deja levantar el puente. */
export function admitePuente(t: TrazadoAsentamiento, maximo: number): boolean {
  const agua = claves(t, t.agua ?? []);
  if (!agua.size) return false;
  const mayor = claves(t, t.caminos), mia = alcance([0, 0], agua).celdas, radio = Math.floor((t.radio ?? 0) / (t.celda ?? 3));
  const enRadio = (c: number, f: number): boolean => c * c + f * f <= radio * radio;
  return celdasDe(t, t.caminos).some(([c, f]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, df]) => {
    const par = (n: number): [number, number][] => [[c + dc! * n, f + df! * n], [c + dc! * n + Math.abs(df!), f + df! * n + Math.abs(dc!)]];
    const moja = (n: number): boolean => par(n).some(([x, y]) => agua.has(clave(x, y)));
    if (!moja(1) || !par(0).every(([x, y]) => enRadio(x, y)) || ![0, -1, -2].every((n) => par(n).every(([x, y]) => mayor.has(clave(x, y))))) return false;
    let largo = 1;
    while (largo <= maximo && moja(largo + 1)) largo++;
    return largo <= maximo && par(largo + 1).every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) < MITAD && !mia.has(clave(x, y)));
  }));
}
