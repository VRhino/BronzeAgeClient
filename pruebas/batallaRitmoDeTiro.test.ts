// El ritmo de tiro (Víctor, 2026-12-20: tiraban demasiado rápido): arco cada 6 s y honda cada 5 por hombre, en vez de la cadencia del catálogo,
// y por filas: cada andanada la tira una fila entera a la vez, y la siguiente la de detrás.
import { expect, test } from 'vitest';
import { columnasPara, paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { sitiosDe } from '../src/batalla/soldados';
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

test('el arco recarga en 6 s, la honda en 5 y los inmortales en 4,8; las jabalinas, como el catálogo', () => {
  expect(['arqueros', 'arqueros_compuesto', 'arqueros_escitas', 'jinetes_escitas', 'carros_guerra'].map((t) => tiroDe(t).recarga)).toEqual([6, 6, 6, 6, 6]);
  expect(['honderos', 'honderos_rodios', 'inmortales'].map((t) => tiroDe(t).recarga)).toEqual([5, 5, 4.8]);
  expect(tiroDe('peltastas').recarga).toBeUndefined();
});

test('tiran por filas: cada andanada, una fila entera a la vez, y la siguiente la de detrás', () => {
  const { a, b } = escena(30), sitios = sitiosDe({ id: 'a', tropaId: 'arqueros', formacion: 'linea', soldados: 20, columnas: a.columnas, frente: 0, fondo: 0 });
  const filas: number[] = [];
  for (let k = 0; k < 4 * 13; k++) {
    paso(b);
    if (!a.disparos!.length) continue;
    const de = new Set(a.disparos!.map((x) => sitios[x.i]!.fila));
    expect(de.size).toBe(1);
    expect(a.disparos!.length).toBe(sitios.filter((s) => s.fila === [...de][0]).length);
    filas.push([...de][0]!);
  }
  // 20 hombres en 3 filas: una andanada cada 2 s, de delante atrás
  expect(filas.slice(0, 6)).toEqual([0, 1, 2, 0, 1, 2]);
});

test('20 arqueros a 30 m de 30 hacheros: 8 a 12 bajas por minuto, y la munición les dura entre 2 y 3 minutos', () => {
  const { a, h, b } = escena(30);
  for (let k = 0; k < 4 * 60; k++) paso(b);
  expect(30 - h.soldados).toBeGreaterThanOrEqual(8);
  expect(30 - h.soldados).toBeLessThanOrEqual(12);
  // en un minuto, 10 de sus 24 flechas: le duran 24 × 6 = 144 s
  expect(a.tiros).toBeCloseTo(24 - 60 / 6, 5);
  const dura = 60 + a.tiros! * 6;
  expect(dura).toBeGreaterThanOrEqual(120);
  expect(dura).toBeLessThanOrEqual(180);
});
