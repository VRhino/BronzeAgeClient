// Lo que pide una ciudad que sigue su relieve (`asiento.ts`; prueba, sin fusionar): el muro de contención donde el solar de una casa queda más alto
// o más bajo que lo de al lado, y los escalones de las calles estrechas muy empinadas. En ul; en la visita y en la plaza de un asalto.

import { COLOR } from './config';
import { hash3, type CiudadEnVista } from './estado';
import { mezclar, type Piezas } from './piezas';

/** El desnivel (ul) desde el que un solar lleva muro, su grueso y lo que asoma por arriba. */
const DESNIVEL = 0.16, GRUESO = 0.3, ASOMA = 0.06;
/** La cuesta desde la que una calle estrecha va en escalones, lo que sube cada uno y lo ancha que es la escalera (ul). */
const CUESTA = 0.22, PELDANO = 0.09, ANCHO = 1.9;

type Altura = (x: number, z: number) => number;

export function montarTerrazas(p: Piezas, c: CiudadEnVista, alturaEn: Altura): void {
  const T = c.celda, hechos = new Set<string>();
  for (const e of c.edificios) {
    const x1 = e.x + e.ancho, y1 = e.y + e.alto;
    for (let u = e.x + 0.5; u < x1; u++) for (const y of [e.y, y1]) contener(p, hechos, u, y, false, alturaEn);
    for (let v = e.y + 0.5; v < y1; v++) for (const x of [e.x, x1]) contener(p, hechos, x, v, true, alturaEn);
  }
  const calle = new Set<string>(), en = (q: number, r: number) => calle.has(`${q},${r}`);
  for (const v of [...c.calles, ...c.caminos]) for (let r = Math.round(v.y / T); r < Math.round((v.y + v.alto) / T); r++) for (let q = Math.round(v.x / T); q < Math.round((v.x + v.ancho) / T); q++) calle.add(`${q},${r}`);
  for (const k of calle) {
    const [q, r] = k.split(',').map(Number) as [number, number];
    for (const [a, b] of [[1, 0], [0, 1]] as const) if (en(q + a, r + b) && ![[q, r], [q + a, r + b]].some(([i, j]) => en(i! + b, j! + a) || en(i! - b, j! - a))) escalones(p, (q + 0.5) * T, (r + 0.5) * T, a, b, T, alturaEn);
  }
}

/** El tramo de 1 ul de muro en el borde de un solar, centrado en (x, z), a lo largo de z o de x. */
function contener(p: Piezas, hechos: Set<string>, x: number, z: number, aLoLargoDeZ: boolean, alturaEn: Altura): void {
  const clave = `${x},${z}`, d = 0.5;
  if (hechos.has(clave)) return;
  hechos.add(clave);
  const a = aLoLargoDeZ ? alturaEn(x - d, z) : alturaEn(x, z - d), b = aLoLargoDeZ ? alturaEn(x + d, z) : alturaEn(x, z + d), bajo = Math.min(a, b) - 0.3;
  if (Math.abs(a - b) < DESNIVEL) return;
  const color = mezclar(COLOR.piedra, COLOR.piedraOscura, 0.2 + 0.5 * hash3(Math.round(x * 2), Math.round(z * 2), 7)), largo = 1 + GRUESO, alto = Math.max(a, b) + ASOMA - bajo;
  p.caja(color, x, z, aLoLargoDeZ ? GRUESO : largo, aLoLargoDeZ ? largo : GRUESO, alto, 0, bajo);
}

/** Los escalones de la calle, del centro de la celda en (x, z) al de la siguiente hacia (a, b). */
function escalones(p: Piezas, x: number, z: number, a: number, b: number, T: number, alturaEn: Altura): void {
  const desde = alturaEn(x, z), hasta = alturaEn(x + a * T, z + b * T), sube = Math.abs(hasta - desde);
  if (sube < CUESTA * T) return;
  const n = Math.ceil(sube / PELDANO), paso = T / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) * paso, alto = Math.max(desde + ((hasta - desde) * i) / n, desde + ((hasta - desde) * (i + 1)) / n);
    p.caja(mezclar(COLOR.losa, COLOR.piedra, hash3(Math.round(x + a * i), Math.round(z + b * i), i)), x + a * t, z + b * t, a ? paso : ANCHO, a ? ANCHO : paso, 3 * PELDANO, 0, alto - 3 * PELDANO + 0.03);
  }
}
