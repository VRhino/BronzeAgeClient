// El acabado de la muralla de piedra en cada Era (docs/Mundo_3D.md, «La muralla»): con qué se hacen el muro, las almenas y las torres. La forma
// y el paso de arriba son los mismos en todas. Medidas en m; las piezas, en ul.
import { CIUDAD3D, COLOR } from './config';
import { hash3 } from './estado';
import { mezclar, type Piezas } from './piezas';
import type { Fabrica } from './fabricas';

type V = { x: number; y: number };

export interface Acabado {
  fabrica: Fabrica;
  color: number;
  /** El pie de piedra de un muro de adobe: su alto. */
  pie?: number;
  almena: 'redonda' | 'lajas' | 'plana';
  /** Las piedras grandes de las esquinas, las albardillas y las molduras. */
  labrada: number;
  losa: number;
  torre: 'terraza' | 'cubierta' | 'tejado' | 'garita';
}

const PIEDRA = mezclar(COLOR.piedraClara, COLOR.piedra, 0.35);
const ACABADOS: Record<number, Acabado> = {
  1: { fabrica: 'ciclopea', color: PIEDRA, almena: 'redonda', labrada: mezclar(COLOR.piedraClara, PIEDRA, 0.4), losa: COLOR.piedraClara, torre: 'terraza' },
  2: { fabrica: 'seco', color: PIEDRA, almena: 'lajas', labrada: COLOR.piedra, losa: COLOR.piedraClara, torre: 'terraza' },
  3: { fabrica: 'vigas', color: mezclar(COLOR.adobeClaro, COLOR.adobe, 0.4), pie: 3.6, almena: 'plana', labrada: COLOR.piedraClara, losa: COLOR.losa, torre: 'cubierta' },
  4: { fabrica: 'sillar', color: mezclar(COLOR.sillar, COLOR.estuco, 0.3), almena: 'plana', labrada: COLOR.estuco, losa: COLOR.losa, torre: 'terraza' },
  5: { fabrica: 'alterna', color: mezclar(COLOR.sillar, COLOR.encalado, 0.55), almena: 'plana', labrada: COLOR.marmol, losa: COLOR.estuco, torre: 'tejado' },
};
/** El muro de piedra de la Era I (nivel 2): adobe sobre un pie de piedra, y torres redondas con su garita. */
const DE_ADOBE: Acabado = { ...ACABADOS[1]!, fabrica: 'adobe', color: ACABADOS[3]!.color, pie: 2.4, torre: 'garita' };
/** El acabado de una Era; en una ciudad, con su `nivel` de muralla (2, muro de piedra; 3, con adarve). */
export const acabadoDe = (era: number | undefined, nivel = 3): Acabado => (nivel === 2 && (era ?? 1) < 2 ? DE_ADOBE : ACABADOS[Math.max(1, Math.min(5, Math.floor(era ?? 1)))]!);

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
  caja(c.color, 0, 0, l, G, alto, y, c.fabrica === 'vigas' ? 'adobe' : c.fabrica);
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
  caja(c.color, 0, 0, l, G, 0.85, y + alto, c.fabrica === 'vigas' ? 'adobe' : c.fabrica);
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

/** Lo que falta en la esquina a ras de dos muros de `ancho` m que salen de ella en las direcciones `d` y `o` (unitarias): por el lado en que
 * dobla hacia fuera, tiras de cada uno hasta donde se cortan. Cada una, en m desde la esquina a lo largo de su `d` (`a`) y de través (`b`). */
export function tirasDeEsquina(d: V, o: V, ancho: number): { giro: number; lado: number; a: number; b: number; l: number; s: number }[] {
  const dobla = Math.tan(Math.acos(Math.max(-1, Math.min(1, -(d.x * o.x + d.y * o.y)))) / 2), s = ancho / 6;
  if (dobla < 0.01) return [];
  return [[d, o], [o, d]].flatMap(([p, q]) => {
    const lado = -Math.sign(p!.x * q!.y - p!.y * q!.x), giro = Math.atan2(p!.y, p!.x);
    return [0, 1, 2].map((i) => { const l = s * (i + 1) * dobla; return { giro, lado, a: -l / 2, b: lado * s * (i + 0.5), l, s }; });
  });
}

export const PILAR = 3;
/** Lo alto de la boca de una puerta en un muro de `alto` m: dos tercios, y 5 m como poco. */
export const altoDeBoca = (alto: number): number => Math.max(5, alto * 0.65);
/** El torreón sobre la boca de una puerta, de `l` × `s` m, de `y` a `arriba`: un pilar de `PILAR` m a cada lado con su jamba, el dintel sobre la
 * boca (`altoDeBoca`, desde su `piso`) y, encima, el paso del muro. Con el paso en cuesta (`suelo(b)`), el dintel sube con ella a escalones: 5 m libres. */
export function torreon(caja: Caja, c: Acabado, l: number, s: number, y: number, arriba: number, piso = y, suelo?: (b: number) => number): void {
  const recto = piso + altoDeBoca(arriba - piso), n = suelo ? 8 : 1, d = s / n;
  const dintel = (i: number) => {
    const libre = suelo ? Math.max(suelo(-s / 2 + i * d), suelo(-s / 2 + (i + 1) * d)) + 5 : 0;
    return libre > recto + 0.5 ? Math.max(recto, Math.min(arriba - 0.9, libre)) : recto;
  };
  for (const a of [-1, 1]) panio(caja, c, a * (l / 2 - PILAR / 2), 0, PILAR, s, y - 1, arriba);
  for (let i = 0; i < n; i++) {
    const h = dintel(i), b = -s / 2 + (i + 0.5) * d;
    caja(c.color, 0, b, l, d, arriba - h, h, c.fabrica);
    for (const a of [-1, 1]) caja(c.labrada, a * (l / 2 - PILAR + 0.3), b, 0.9, d, h - y + 1, y - 1);
  }
  // en cada cara, sobresaliendo de ella: las jambas y la viga del dintel
  for (const [lado, i] of [[-1, 0], [1, n - 1]] as const) {
    const h = dintel(i);
    for (const a of [-1, 1]) caja(c.labrada, a * (l / 2 - PILAR + 0.3), (lado * (s + 0.2)) / 2, 0.9, 0.2, h - y + 1, y - 1);
    caja(c.pie ? COLOR.maderaOscura : c.labrada, 0, lado * (s / 2 - 0.1), l - PILAR - 0.4, 0.7, 0.9, h - 0.02);
  }
  caja(c.losa, 0, 0, l, s - 0.1, 0.09, arriba, 'losas');
}

/** Una subida al muro de `l` × `s` m, con su pie en −a: peldaños de 1 m hasta su rellano, de `tope` m. `alto(a)`, lo que mide a `a` m de su centro. */
export function subida(caja: Caja, c: Acabado, l: number, s: number, tope: number, y: number, alto: (a: number) => number): void {
  const color = c.pie ? COLOR.piedraClara : c.color, fabrica = c.pie ? 'seco' : c.fabrica, r = l - tope, n = Math.round(r), rellano = alto(l / 2);
  for (let i = 0; i < n; i++) { const a = -l / 2 + (i + 0.5) * (r / n); caja(color, a, 0, r / n + 0.05, s, alto(a + r / n / 2) - y, y, fabrica); }
  caja(color, (l - tope) / 2, 0, tope, s, rellano - y, y, fabrica);
  caja(c.losa, (l - tope) / 2, 0, tope, s, 0.09, rellano, 'losas');
}

/** La puerta de madera de una torre de `l` m, en su cara de −a, a la altura `paso`. */
function puertaAlPaso(caja: Caja, c: Acabado, l: number, paso: number): void {
  caja(c.labrada, -l / 2, 0, 0.3, 2.4, 2.9, paso);
  caja(COLOR.madera, -l / 2 - 0.1, 0, 0.3, 1.6, 2.4, paso);
  for (const y of [0.4, 1.7]) caja(COLOR.maderaOscura, -l / 2 - 0.15, 0, 0.3, 1.6, 0.18, paso + y);
}

/** La torre de adobe: recta junto al muro y redonda por fuera, de `l` m, con una garita de madera y paja. */
function garita(p: Piezas, c: Acabado, caja: Caja, u: number, v: number, g: number, l: number, y0: number, y1: number, paso: number): void {
  panio(caja, c, -l / 4, 0, l / 2, l, y0, y1);
  const media = (color: number, d: number, h: number, y: number) => p.forma('media', color, u, v, d / k, d / k, h / k, g, y / k);
  media(c.color, l, y1 - y0, y0);
  media(PIEDRA, l + 0.3, c.pie!, y0);
  media(c.labrada, l + 0.5, 0.25, y0 + c.pie!);
  puertaAlPaso(caja, c, l, paso);
  for (const a of [-1, 1]) for (const b of [-1, 1]) caja(COLOR.madera, a * l * 0.27, b * l * 0.27, 0.45, 0.45, 2.8, y1);
  for (const a of [-1, 1]) { caja(COLOR.madera, a * l * 0.27, 0, 0.2, l * 0.54, 0.25, y1 + 1); caja(COLOR.madera, 0, a * l * 0.27, l * 0.54, 0.2, 0.25, y1 + 1); }
  p.forma('cuatroAguas', COLOR.paja, u, v, (l * 0.9) / k, (l * 0.9) / k, 2.8 / k, g, (y1 + 2.8) / k);
}

/** Una torre de `l` × `s` m en (u, v) ul, de `y0` a `y1`, con su puerta de madera al paso del muro (a la altura `paso`, en su cara de −a). */
export function torre(p: Piezas, c: Acabado, u: number, v: number, g: number, l: number, s: number, y0: number, y1: number, paso: number): void {
  const caja = cajasEn(p, u, v, g);
  if (c.torre === 'garita') return garita(p, c, caja, u, v, g, l, y0, y1, paso);
  panio(caja, c, 0, 0, l, s, y0, y1);
  for (const a of [-1, 1]) for (const b of [-1, 1]) esquina(caja, c, (a * l) / 2, (b * s) / 2, y0, y1);
  puertaAlPaso(caja, c, l, paso);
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
