// La muralla de la plaza en miniatura, tramo a tramo y vista desde lo alto como los demás dibujos: lo que está en pie, el tramo que se levanta (con su andamio), lo que falta en el suelo,
// las torres y las puertas. Dentro, unas casas, que solo dan la medida.
import type { Recinto, TrazadoAsentamiento } from '../tiposDominio';
import medidas from './medidas.json';

type Tonos = [encima: string, izquierda: string, derecha: string];
const TONOS: Record<number, Tonos> = { 1: ['#d09a5c', '#a06c36', '#6a4420'], 2: ['#e4dac4', '#b9ac92', '#7d705c'], 3: ['#fbf5e6', '#d8ccb2', '#948770'] };
const ALTO: Record<number, number> = { 1: 5, 2: 7, 3: 10 };
/** El lado de un tramo, en unidades del dibujo. */
const L = 3.4;

const iso = (x: number, y: number, z = 0): [number, number] => [(x - y) * 0.866, (x + y) * 0.5 - z];
const en = (p: [number, number]): string => `${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`;
const cara = (puntos: [number, number][], relleno: string, mas = ''): string => `<path d="M${puntos.map(en).join('L')}Z" fill="${relleno}"${mas}/>`;
const caja = (x: number, y: number, z: number, lado: number, h: number, [t, i, d]: Tonos): string => {
  const X = x + lado, Y = y + lado, H = z + h;
  return cara([iso(x, Y, z), iso(X, Y, z), iso(X, Y, H), iso(x, Y, H)], i) + cara([iso(X, y, z), iso(X, Y, z), iso(X, Y, H), iso(X, y, H)], d) + cara([iso(x, y, H), iso(X, y, H), iso(X, Y, H), iso(x, Y, H)], t);
};

/** El tramo que se levanta ahora: su arranque y el andamio. */
const andamio = (x: number, y: number, m: Tonos): string => {
  const palos = [[x, y + L], [x + L, y + L], [x + L, y]] as const;
  return `${caja(x, y, 0, L, 2.5, m)}<path d="${palos.map(([a, b]) => `M${en(iso(a, b))}L${en(iso(a, b, 13))}`).join('')}M${palos.map(([a, b]) => en(iso(a, b, 12))).join('L')}" fill="none" stroke="#ffd23f" stroke-width="1.3"/>`;
};

/** `alza`: cuánto se exagera el alto de los muros, para que se vean en las ciudades grandes. */
function tramo(r: Recinto, i: number, x: number, y: number, alza: number): string {
  const sube = r.mejorandoA !== undefined, listo = sube ? i < (r.mejoradas ?? 0) : i < r.avance, enCurso = i === (sube ? r.mejoradas ?? 0 : r.avance);
  const nivel = sube && listo ? r.mejorandoA! : r.nivel, m = TONOS[nivel] ?? TONOS[1]!, h = (ALTO[nivel] ?? 5) * alza, clase = r.celdas[i]!.clase;
  if (enCurso) return andamio(x, y, m);
  if (!listo && !sube) return cara([iso(x, y), iso(x + L, y), iso(x + L, y + L), iso(x, y + L)], '#fff3d433', ' stroke="#fff0c0" stroke-width=".7" stroke-dasharray="1.6 1.2"');
  const almena = (a: number, b: number, z: number, lado: number): string => (nivel > 1 ? caja(a, b, z, lado, 1.6, m) : '');
  if (clase === 'torre') return caja(x - 0.8, y - 0.8, 0, L + 1.6, h + 5, m) + [[0, 0], [2.9, 0], [0, 2.9], [2.9, 2.9]].map(([a, b]) => almena(x - 0.4 + a! - 0.4, y - 0.4 + b! - 0.4, h + 5, 1.7)).join('');
  if (clase === 'puerta') {
    // el vano, en la cara que mira hacia fuera del muro
    const vecino = r.celdas.find((c) => c.clase !== 'puerta' && Math.abs(c.col - r.celdas[i]!.col) + Math.abs(c.row - r.celdas[i]!.row) === 1), aLoLargo = vecino?.row === r.celdas[i]!.row;
    const vano = aLoLargo ? [iso(x + 0.5, y + L), iso(x + 2.9, y + L), iso(x + 2.9, y + L, h - 1), iso(x + 0.5, y + L, h - 1)] : [iso(x + L, y + 0.5), iso(x + L, y + 2.9), iso(x + L, y + 2.9, h - 1), iso(x + L, y + 0.5, h - 1)];
    return caja(x, y, 0, L, h + 2, m) + cara(vano, '#2a1206');
  }
  return caja(x, y, 0, L, h, m) + almena(x + 0.2, y + 0.2, h, 1.5);
}

const casa = (id: string, x: number, y: number, ancho: number): string => {
  const [w, h] = (medidas as unknown as Record<string, [number, number]>)[id]!, alto = (ancho * h) / w, [cx, cy] = iso(x, y);
  return `<use href="#d-${id}" x="${Math.round(cx - ancho / 2)}" y="${Math.round(cy - alto * 0.8)}" width="${Math.round(ancho)}" height="${Math.round(alto)}"/>`;
};
const CASAS: [string, number, number, number][] = [['e-vivienda', -0.6, -0.55, 0.62], ['e-vivienda', 0.12, -0.66, 0.62], ['e-vivienda', -0.66, 0.14, 0.62], ['e-centroUrbano', 0, 0, 1], ['e-vivienda', 0.66, -0.08, 0.62], ['e-vivienda', 0.05, 0.68, 0.62], ['e-vivienda', 0.6, 0.58, 0.62]];

/** Los anillos dibujados; con varios, `mira` es el elegido y los demás se ven apagados. Con el trazado `t`, también el río o el mar, que cierra donde no hay muro. */
export function dibujoDeMuralla(anillos: Recinto[], mira: number, t?: TrazadoAsentamiento): string {
  const todas = anillos.flatMap((r) => r.celdas), dentro = anillos[0]?.celdas ?? [];
  const medio = (l: number[]): number => (l.length ? (Math.min(...l) + Math.max(...l) + 1) / 2 : 0), radio = (l: number[]): number => (l.length ? (Math.max(...l) - Math.min(...l) + 1) / 2 : 8);
  const [cols, filas] = [dentro.map((c) => c.col), dentro.map((c) => c.row)], cx = medio(cols), cy = medio(filas), r0 = Math.min(radio(cols), radio(filas)) * L * 0.72;
  const alza = Math.max(1, Math.min(1.8, Math.max(radio(todas.map((c) => c.col)), radio(todas.map((c) => c.row))) / 14));
  const piezas = CASAS.map(([id, x, y, ancho]): [number, string] => [(x + y) * r0, casa(id, x * r0, y * r0, ancho * r0)]);
  anillos.forEach((r, k) => r.celdas.forEach((c, i) => {
    const x = (c.col - cx) * L, y = (c.row - cy) * L, dibujado = tramo(r, i, x, y, alza);
    piezas.push([x + y + L, anillos.length > 1 && k !== mira ? `<g opacity=".4">${dibujado}</g>` : dibujado]);
  }));
  const suelo = todas.length ? todas.map((c) => iso((c.col - cx + 0.5) * L, (c.row - cy + 0.5) * L)) : [iso(-r0, r0), iso(r0, -r0), iso(-r0, -r0), iso(r0, r0)];
  const xs = suelo.map((p) => p[0]), ys = suelo.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  const w = (Math.max(...xs) - Math.min(...xs)) / 2 + 14, h = (Math.max(...ys) - Math.min(...ys)) / 2 + 12;
  const ovalo = (mas = ''): string => `<ellipse cx="${Math.round(mx)}" cy="${Math.round(my)}" rx="${Math.round(w * 0.97)}" ry="${Math.round(h * 0.97)}"${mas}/>`;
  const T = t?.celda ?? 3, rio = (t?.agua ?? []).map((q) => { const x = (q.x / T - cx) * L, y = (q.y / T - cy) * L, X = x + (q.ancho / T) * L, Y = y + (q.alto / T) * L; return `M${[iso(x, y), iso(X, y), iso(X, Y), iso(x, Y)].map(en).join('L')}Z`; }).join('');
  return `<svg viewBox="${[mx - w, my - h - 12, w * 2, h * 2 + 14].map(Math.round).join(' ')}" stroke-linejoin="round" stroke="#2a1a0c" stroke-width=".35" role="img" aria-label="La muralla de la plaza">${ovalo(' fill="#a9b566" stroke="none"')}${rio && `<clipPath id="suelo-muralla">${ovalo()}</clipPath><path clip-path="url(#suelo-muralla)" d="${rio}" fill="#4f8fa6" stroke="#4f8fa6"/>`}${piezas.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join('')}</svg>`;
}
