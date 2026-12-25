// El acabado de la muralla de piedra en cada Era (docs/Mundo_3D.md, «La muralla»): con qué se hacen el muro, las almenas y las torres. La forma
// y el paso de arriba son los mismos en todas. Medidas en m; las piezas, en ul.
import { CIUDAD3D, COLOR } from './config';
import { hash3 } from './estado';
import { mezclar, type Piezas } from './piezas';
import type { Fabrica } from './fabricas';

export interface Acabado {
  fabrica: Fabrica;
  color: number;
  /** El pie de piedra de un muro de adobe: su alto. */
  pie?: number;
  almena: 'redonda' | 'lajas' | 'plana';
  /** Las piedras grandes de las esquinas, las albardillas y las molduras. */
  labrada: number;
  losa: number;
  torre: 'terraza' | 'cubierta' | 'tejado';
}

const PIEDRA = mezclar(COLOR.piedraClara, COLOR.piedra, 0.35);
const ACABADOS: Record<number, Acabado> = {
  1: { fabrica: 'ciclopea', color: PIEDRA, almena: 'redonda', labrada: mezclar(COLOR.piedraClara, PIEDRA, 0.4), losa: COLOR.piedraClara, torre: 'terraza' },
  2: { fabrica: 'seco', color: PIEDRA, almena: 'lajas', labrada: COLOR.piedra, losa: COLOR.piedraClara, torre: 'terraza' },
  3: { fabrica: 'vigas', color: mezclar(COLOR.adobeClaro, COLOR.adobe, 0.4), pie: 3.6, almena: 'plana', labrada: COLOR.piedraClara, losa: COLOR.losa, torre: 'cubierta' },
  4: { fabrica: 'sillar', color: mezclar(COLOR.sillar, COLOR.estuco, 0.3), almena: 'plana', labrada: COLOR.estuco, losa: COLOR.losa, torre: 'terraza' },
  5: { fabrica: 'alterna', color: mezclar(COLOR.sillar, COLOR.encalado, 0.55), almena: 'plana', labrada: COLOR.marmol, losa: COLOR.estuco, torre: 'tejado' },
};
export const acabadoDe = (era: number | undefined): Acabado => ACABADOS[Math.max(1, Math.min(5, Math.floor(era ?? 1)))]!;

const k = CIUDAD3D.metrosPorUl;

/** Las cajas de un cuerpo centrado en (u, v) ul y girado `g`: `a` a lo largo y `b` de través, en m, como sus lados `l`, `s`, su alto `h` y su base `y`. */
export type Caja = (color: number, a: number, b: number, l: number, s: number, h: number, y: number, fabrica?: Fabrica) => void;
export const cajasEn = (p: Piezas, u: number, v: number, g: number): Caja => (color, a, b, l, s, h, y, fabrica) => {
  p.fabrica = fabrica;
  p.caja(color, u + (a * Math.cos(g) - b * Math.sin(g)) / k, v + (a * Math.sin(g) + b * Math.cos(g)) / k, l / k, s / k, h / k, g, y / k);
  p.fabrica = undefined;
};

/** Un paño de `l` × `s` m de la fábrica del acabado, de `y0` a `y1`, con su pie de piedra si lo lleva. */
export function panio(caja: Caja, c: Acabado, a: number, b: number, l: number, s: number, y0: number, y1: number): void {
  caja(c.color, a, b, l, s, y1 - y0, y0, c.fabrica);
  if (!c.pie || y1 - y0 < c.pie + 1) return;
  caja(PIEDRA, a, b, l + 0.02, s + 0.3, c.pie, y0, 'seco');
  caja(c.labrada, a, b, l + 0.02, s + 0.5, 0.25, y0 + c.pie);
}

/** La base de un paño de `l` m centrado en `a`, medio metro más ancha que su cara de `b` (hacia `lado`), sobre el suelo `y`. */
export function base(caja: Caja, c: Acabado, a: number, b: number, lado: number, l: number, y: number): void {
  for (const [sale, h] of [[0.5, 1.6], [0.25, 2.8]] as const) caja(c.pie ? COLOR.piedra : c.labrada, a, lado * (b + sale / 2), l, sale, h + 1.4, y - 1.4, c.pie ? 'seco' : c.fabrica);
}

/** Un trozo de murete de `l` m a lo largo de `a`, en `b`, sobre `y`: de 1 m y, si `conAlmena`, con la suya. */
export function murete(caja: Caja, p: Piezas, c: Acabado, u: number, v: number, g: number, l: number, y: number, conAlmena: boolean, azar: number): void {
  const G = 0.8, alto = 1;
  caja(c.color, 0, 0, l, G, alto, y, c.fabrica === 'vigas' ? undefined : c.fabrica);
  if (c.almena === 'lajas') {
    for (let i = 0; i < 2; i++) caja(mezclar(PIEDRA, COLOR.piedraOscura, 0.7 * hash3(azar, i, 1)), (i - 0.5) * (l / 2), 0, l / 2 - 0.05, G + 0.15, 0.25 + 0.35 * hash3(azar, i, 2), y + alto);
    return;
  }
  if (!conAlmena) return;
  if (c.almena === 'redonda') {
    // un tambor tumbado de través, del ancho de la almena
    caja(c.color, 0, 0, l, G, 0.4, y + alto);
    p.forma('cilindro', c.color, u + (Math.sin(g) * G) / 2 / k, v - (Math.cos(g) * G) / 2 / k, l / k, 1.1 / k, G / k, g, (y + alto + 0.4) / k, Math.PI / 2);
    return;
  }
  caja(c.color, 0, 0, l, G, 0.85, y + alto, c.fabrica === 'vigas' ? undefined : c.fabrica);
  caja(c.labrada, 0, 0, l + 0.2, G + 0.2, 0.18, y + alto + 0.85);
}

/** Las piedras grandes de una esquina, en (a, b) del cuerpo, de `y0` a `y1`: una a lo largo y otra de través, por turnos. */
export function esquina(caja: Caja, c: Acabado, a: number, b: number, y0: number, y1: number): void {
  const da = Math.sign(a), db = Math.sign(b);
  for (let y = y0, i = 0; y < y1 - 0.5; y += 1, i++) {
    const l = i % 2 ? 1.9 : 1.1, s = i % 2 ? 1.1 : 1.9;
    caja(mezclar(c.labrada, c.color, 0.5 * hash3(i, Math.round(a * 7 + b), 3)), a - da * (l / 2 - 0.1), b - db * (s / 2 - 0.1), l, s, 0.94, y);
  }
}

/** Una torre de `l` × `s` m en (u, v) ul, de `y0` a `y1`, con su puerta de madera al paso del muro (a la altura `paso`, en su cara de −a). */
export function torre(p: Piezas, c: Acabado, u: number, v: number, g: number, l: number, s: number, y0: number, y1: number, paso: number): void {
  const caja = cajasEn(p, u, v, g);
  panio(caja, c, 0, 0, l, s, y0, y1);
  for (const a of [-1, 1]) for (const b of [-1, 1]) esquina(caja, c, (a * l) / 2, (b * s) / 2, y0, y1);
  caja(c.labrada, -l / 2, 0, 0.3, 2.4, 2.9, paso);
  caja(COLOR.madera, -l / 2 - 0.1, 0, 0.3, 1.6, 2.4, paso);
  for (const y of [0.4, 1.7]) caja(COLOR.maderaOscura, -l / 2 - 0.15, 0, 0.3, 1.6, 0.18, paso + y);
  // cada cara, con lo suyo hacia +b de su propio giro
  const cara = (j: number, f: (q: Caja, uq: number, vq: number, gq: number, ancho: number, medio: number) => void) => {
    const gq = g + (j * Math.PI) / 2;
    f(cajasEn(p, u, v, gq), u, v, gq, j % 2 ? s : l, (j % 2 ? l : s) / 2);
  };
  const tejado = c.torre === 'tejado', alto = tejado ? y1 + 2.6 : y1;
  if (tejado) panio(caja, { ...c, pie: undefined }, 0, 0, l, s, y1, alto);
  for (let j = 0; j < 4; j++) cara(j, (q, uq, vq, gq, ancho, medio) => {
    if (tejado) {
      // ventanas anchas con su contraventana levantada, sobre una moldura
      q(c.labrada, 0, medio, ancho + 0.3, 0.3, 0.35, alto - 3.4);
      for (const a of [-0.3, 0, 0.3]) {
        q(COLOR.hueco, a * ancho, medio, 1.3, 0.1, 1.5, alto - 2.6);
        const b = medio + 0.05;
        p.forma('caja', COLOR.madera, uq + (a * ancho * Math.cos(gq) - b * Math.sin(gq)) / k, vq + (a * ancho * Math.sin(gq) + b * Math.cos(gq)) / k, 1.5 / k, 0.12 / k, 1.4 / k, gq, (alto - 1) / k, 2.2);
      }
      return;
    }
    for (const a of c.almena === 'lajas' ? [] : [-0.22, 0.22]) q(COLOR.hueco, a * ancho, medio, 0.35, 0.1, 1.9, alto - 3.2);
    const n = Math.round(ancho / 1.55) | 1, t = ancho / n;
    for (let i = 0; i < n; i++) {
      const a = -ancho / 2 + (i + 0.5) * t, b = medio - 0.4, x = uq + (a * Math.cos(gq) - b * Math.sin(gq)) / k, z = vq + (a * Math.sin(gq) + b * Math.cos(gq)) / k;
      murete(cajasEn(p, x, z, gq), p, c, x, z, gq, t, alto, i % 2 === 0, j * 31 + i);
    }
  });
  if (tejado) {
    caja(c.labrada, 0, 0, l + 1, s + 1, 0.4, alto);
    p.forma('aguas', COLOR.teja, u, v, (l + 1.8) / k, (s + 1.8) / k, 3 / k, g, (alto + 0.4) / k);
    p.forma('aguas', c.color, u, v, (l + 1.9) / k, (s - 0.6) / k, 2.1 / k, g, (alto + 0.6) / k);
    return;
  }
  caja(c.losa, 0, 0, l - 1.6, s - 1.6, 0.1, alto, 'losas');
  if (c.torre === 'cubierta') {
    for (const a of [-1, 1]) for (const b of [-1, 1]) caja(COLOR.maderaOscura, a * (l / 2 - 1.1), b * (s / 2 - 1.1), 0.4, 0.4, 2.8, alto);
    p.forma('cuatroAguas', COLOR.madera, u, v, (l + 0.8) / k, (s + 0.8) / k, 2.6 / k, g, (alto + 2.8) / k);
  }
}
