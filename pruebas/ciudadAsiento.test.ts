import { expect, test } from 'vitest';
import { asentarCiudad, type Natural, type Planta } from '../src/ciudad3d/asiento';

const K = 4.55, C = 3 * K, NA = 301, P = 2, L = 300;
/** Una ladera de `pendiente` m/m hacia el este, con baches de detalle y un río al fondo. */
function ladera(pendiente: number): Natural {
  const alturas = new Float32Array(NA * NA), detalle = new Float32Array(NA * NA), lamina = new Float32Array(NA * NA).fill(NaN);
  for (let j = 0, q = 0; j < NA; j++) for (let i = 0; i < NA; i++, q++) {
    detalle[q] = 3 * Math.sin(i / 3) * Math.cos(j / 4);
    alturas[q] = pendiente * (i * P - L) + detalle[q]!;
    if (j < 30) lamina[q] = 0;
  }
  return { alturas, detalle, lamina, aAgua: new Float32Array(75 * 75).fill(200), nAlturas: NA, pasoAlturas: P, nZonas: 75, celdaZonas: 8, lado: 2 * L };
}
const celda = (q: number, r: number) => ({ x: q * 3, y: r * 3, ancho: 3, alto: 3 });
const en = (h: Float32Array, q: number, r: number) => h[Math.round(((r + 0.5) * C + L) / P) * NA + Math.round(((q + 0.5) * C + L) / P)]!;

test('la calle mayor no pasa de su pendiente, la casa queda llana a la altura de su calle, y el agua y lo lejano no se tocan', () => {
  const n = ladera(0.5), fila = Array.from({ length: 12 }, (_, i) => i - 6);
  const planta: Planta = { celda: 3, calles: [], caminos: fila.map((q) => celda(q, 0)), muro: [], edificios: fila.map((q) => ({ ...celda(q, 1), tipo: 'vivienda', frente: -1 as const, giro: undefined })) };
  const h = asentarCiudad(n, planta, { x: 0, y: 0 }, K);
  for (const q of fila.slice(1)) expect(Math.abs(en(h, q, 0) - en(h, q - 1, 0)) / C).toBeLessThan(0.27);
  for (const q of fila) {
    expect(Math.abs(en(h, q, 1) - en(h, q, 0))).toBeLessThan(0.6);
    const i = Math.round(((q + 0.5) * C + L) / P), j = Math.round((1.5 * C + L) / P);
    expect(h[j * NA + i + 1]).toBeCloseTo(h[j * NA + i - 1]!, 4);
  }
  for (let q = 0; q < NA * NA; q++) if (q < 30 * NA || Math.floor(q / NA) > 280) expect(h[q]).toBe(n.alturas[q]);
});

test('la plaza y las celdas de una torre con sus vecinas quedan llanas, y el muro no salta de más', () => {
  const muro = Array.from({ length: 11 }, (_, i) => ({ x: (i - 5 + 0.5) * 3, y: -4.5 * 3, clase: i === 5 ? ('torre' as const) : ('muro' as const) }));
  const h = asentarCiudad(ladera(0.3), { celda: 3, calles: [celda(-2, 0)], caminos: [], muro, edificios: [{ x: -3, y: 0, ancho: 6, alto: 6, tipo: 'plaza', frente: undefined, giro: undefined }] }, { x: 0, y: 0 }, K);
  expect(en(h, -1, 0)).toBeCloseTo(en(h, 0, 1), 3);
  expect(en(h, -1, -5)).toBeCloseTo(en(h, 1, -5), 3);
  for (let q = -4; q <= 5; q++) expect(Math.abs(en(h, q, -5) - en(h, q - 1, -5)) / C).toBeLessThan(0.42);
});
