// El ritmo de tiro (Víctor, 2026-12-20: tiraban demasiado rápido): arco cada 5 s y honda cada 4 por hombre, en vez de la cadencia del catálogo,
// y en andanadas: toda la escuadra a la vez, cada hombre con su pequeño retraso.
import { expect, test } from 'vitest';
import { columnasPara, paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { tiroDe } from '../src/batalla/tirosDeTropa';
import datos from './plaza/datos.json';

const tropa = (id: string) => (datos.documentos.Heroe_Y_Tropa.TROPAS_RECLUTABLES as unknown as Tropa[]).find((t) => t.id === id)!;
const bloque = (id: string, lado: Bloque['lado'], t: Tropa, x: number, rumbo: number, soldados: number): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: t, nivel: 0, x, y: 0, rumbo, columnas: columnasPara(t.id, 'linea', soldados), formacion: 'linea',
  permitidas: ['linea'], soldados, iniciales: soldados, herida: 0, moral: 1e6, moralInicial: 1e6, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
});
/** 20 arqueros a `d` m de 30 hacheros ligeros quietos. */
const escena = (d: number) => {
  const a = bloque('a', 'atacante', tropa('arqueros'), -d, 0, 20), h = bloque('h', 'defensor', tropa('hacheros_ligeros'), 0, Math.PI, 30);
  return { a, h, b: { bloques: [a, h], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } } as Batalla };
};

test('el arco recarga en 5 s, la honda en 4 y los inmortales en 3,8; las jabalinas, como el catálogo', () => {
  expect(['arqueros', 'arqueros_compuesto', 'arqueros_escitas', 'jinetes_escitas', 'carros_guerra'].map((t) => tiroDe(t).recarga)).toEqual([5, 5, 5, 5, 5]);
  expect(['honderos', 'honderos_rodios', 'inmortales'].map((t) => tiroDe(t).recarga)).toEqual([4, 4, 3.8]);
  expect(tiroDe('peltastas').recarga).toBeUndefined();
});

test('tiran en andanadas: toda la escuadra en poco más de medio segundo, y la siguiente a los 5 s', () => {
  const { a, b } = escena(30), cuando = new Map<number, number[]>();
  for (let k = 0; k < 4 * 13; k++) {
    paso(b);
    for (const d of a.disparos!) cuando.set(d.i, [...(cuando.get(d.i) ?? []), b.t]);
  }
  // los 20, dos veces cada uno (a 0–0,75 s y 5 s después)
  expect(cuando.size).toBe(20);
  const primeras = [...cuando.values()].map((t) => t[0]!), segundas = [...cuando.values()].map((t) => t[1]!);
  expect(Math.max(...primeras) - Math.min(...primeras)).toBeLessThanOrEqual(0.75);
  for (const t of cuando.values()) expect(t[1]! - t[0]!).toBeCloseTo(5, 5);
  expect(Math.min(...segundas)).toBeGreaterThan(Math.max(...primeras) + 4);
});

test('20 arqueros a 30 m de 30 hacheros: unas 14 bajas el primer minuto, y la munición les dura 2 minutos', () => {
  const { a, h, b } = escena(30);
  for (let k = 0; k < 4 * 60; k++) paso(b);
  expect(30 - h.soldados).toBeGreaterThanOrEqual(10);
  expect(30 - h.soldados).toBeLessThanOrEqual(18);
  // en un minuto, 12 de sus 24 flechas: le duran 24 × 5 = 120 s
  expect(a.tiros).toBeCloseTo(24 - 60 / 5, 5);
});

test('los que sueltan en el mismo momento no caen todos en el mismo sitio (Víctor, 0.271.53)', () => {
  const { a, b } = escena(30);
  let mas = 0;
  for (let k = 0; k < 4 * 6; k++) {
    paso(b);
    const n = a.disparos!.length;
    if (n < 2) continue;
    mas = Math.max(mas, n);
    expect(new Set(a.disparos!.map((d) => `${d.x.toFixed(2)},${d.y.toFixed(2)}`)).size).toBeGreaterThan(n / 2);
  }
  expect(mas).toBeGreaterThan(1);
});
