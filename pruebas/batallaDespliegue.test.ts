// Recordar el despliegue (`src/batalla/despliegue.ts`): lo que se guarda al dar «Listo» y cuándo se propone en la batalla siguiente.
import { expect, test } from 'vitest';
import { guardarDespliegue, proponerDespliegue } from '../src/batalla/despliegue';
import type { Rect } from '../servidor-batalla/protocolo';

/** La placa del atacante en (-100, 0), con el fondo hacia el oeste (eje -1, 0): 200 de ancho y 100 de fondo. */
const placa: Rect = { x: -100, y: 0, eje: { x: -1, y: 0 }, ancho: 200, fondo: 100 };
const tuyas = [{ id: 'a', tropaId: 'milicia_lanceros', x: -90, y: 20, formacion: 'linea' }, { id: 'b', tropaId: 'honderos', x: -115, y: -30, formacion: 'dispersa' }];

test('guarda cada escuadra relativa a la placa: hacia el fondo (f) y a su derecha (l), con su formación', () => {
  const [a, b] = guardarDespliegue(tuyas, placa);
  // a está 10 m por delante del centro (hacia el enemigo: f negativo) y 20 al sur; b, 15 hacia el fondo y 30 al norte
  expect(a).toMatchObject({ id: 'a', f: -10, formacion: 'linea' });
  expect(a!.l).toBeCloseTo(-20);
  expect(b).toMatchObject({ id: 'b', tropaId: 'honderos', f: 15, formacion: 'dispersa' });
  expect(b!.l).toBeCloseTo(30);
});

test('la propuesta lo pone igual en la misma placa y, en otra placa (el otro bando, otro lugar), igual de relativo', () => {
  const guardado = JSON.parse(JSON.stringify(guardarDespliegue(tuyas, placa)));
  const mismo = proponerDespliegue(guardado, tuyas, placa)!;
  expect(mismo.map((p) => [p.id, +p.x.toFixed(6), +p.y.toFixed(6), p.formacion])).toEqual([['a', -90, 20, 'linea'], ['b', -115, -30, 'dispersa']]);
  // el defensor, al otro lado y de cara a la inversa: 10 m por delante del centro de su placa y 20 a su derecha
  const otra: Rect = { x: 100, y: 0, eje: { x: 1, y: 0 }, ancho: 200, fondo: 100 };
  const a = proponerDespliegue(guardado, tuyas, otra)!.find((p) => p.id === 'a')!;
  expect([a.x, a.y]).toEqual([90, -20]);
});

test('no se propone si no son las mismas escuadras o tropas, si falta una o sobra, si cae fuera de la placa o si lo guardado está roto', () => {
  const guardado = guardarDespliegue(tuyas, placa);
  expect(proponerDespliegue(guardado, tuyas, placa)).not.toBeNull();
  expect(proponerDespliegue(guardado, [tuyas[0]!], placa)).toBeNull();
  expect(proponerDespliegue(guardado, [...tuyas, { id: 'c', tropaId: 'x' }], placa)).toBeNull();
  expect(proponerDespliegue(guardado, [tuyas[0]!, { id: 'b', tropaId: 'arqueros' }], placa)).toBeNull();
  expect(proponerDespliegue(guardado, tuyas, { ...placa, fondo: 20 })).toBeNull();
  expect(proponerDespliegue(guardado, tuyas, { ...placa, ancho: 40 })).toBeNull();
  for (const roto of [null, 'x', [], [{ id: 'a' }], [{ id: 'a', tropaId: 't', f: 'no', l: 0, formacion: 'linea' }], [null, null]]) expect(proponerDespliegue(roto, tuyas, placa)).toBeNull();
});
