// El reparto de varias escuadras al trazar con el botón derecho (`src/batalla/trazo.ts`): guardando la forma, a lo largo de la línea y en
// formación de ejército (cuerpo a cuerpo delante, tiro detrás).
import { describe, expect, test } from 'vitest';
import { alTrazo, columnasEnAncho, conForma, limitesDeColumnas, sitiosDeMover, type Pieza, enBloque } from '../src/batalla/trazo';

/** 25 hombres con 1 m entre hombres y 1,2 entre filas (la línea del motor). */
const pieza = (id: string, x: number, y: number, tiro = false): Pieza => ({ id, x, y, soldados: 25, lateral: 1, filas: 1.2, tiro });

describe('el reparto del trazo', () => {
  test('los hombres de frente van de la raíz de los hombres a la mitad', () => {
    expect(limitesDeColumnas(25)).toEqual([5, 13]);
    expect(limitesDeColumnas(4)).toEqual([2, 2]);
    expect(limitesDeColumnas(1)).toEqual([1, 1]);
    expect(limitesDeColumnas(0)).toEqual([1, 1]);
    expect(columnasEnAncho(pieza('a', 0, 0), 8)).toBe(8);
    expect(columnasEnAncho(pieza('a', 0, 0), 2)).toBe(5); // no menos que el cuadrado
    expect(columnasEnAncho(pieza('a', 0, 0), 99)).toBe(13); // no más que dos filas
  });

  test('sin trazo, cada una a su sitio respecto al centro del grupo; una sola, derecha al punto', () => {
    const d = conForma([pieza('a', 10, 0), pieza('b', 30, 20)], { x: 100, y: 100 }, 299);
    expect(d.get('a')).toEqual({ x: 90, y: 90 });
    expect(d.get('b')).toEqual({ x: 110, y: 110 });
    expect(conForma([pieza('a', 10, 0)], { x: 400, y: -400 }, 299).get('a')).toEqual({ x: 299, y: -299 });
    expect(sitiosDeMover([pieza('a', 0, 0)], { mover: { x: 5, y: 5 } }, 299)).toBeNull();
  });

  test('con trazo: reparte el frente a lo largo de la línea, de cara al rumbo, en el orden que llevan', () => {
    // mirando al este, la línea va de norte a sur; la de más al norte (y menor) va primero
    const d = alTrazo([pieza('b', 0, 10), pieza('a', 0, -10)], { x: 100, y: 0 }, 0, 40, 299);
    expect(d.get('a')).toEqual({ x: 98.8, y: -10, columnas: 13 }); // 20 m de parte: 13 de frente (dos filas), con su borde de delante en la línea
    expect(d.get('b')).toEqual({ x: 98.8, y: 10, columnas: 13 });
  });

  test('con trazo corto o largo, el frente de cada una se recorta a sus límites', () => {
    expect(alTrazo([pieza('a', 0, 0)], { x: 0, y: 0 }, 0, 2, 299).get('a')!.columnas).toBe(5);
    expect(alTrazo([pieza('a', 0, 0)], { x: 0, y: 0 }, 0, 1000, 299).get('a')!.columnas).toBe(13);
    expect(alTrazo([pieza('a', 0, 0)], { x: 0, y: 0 }, 0, 11, 299).get('a')!.columnas).toBe(7);
  });

  test('en formación de ejército: el cuerpo a cuerpo en la fila de delante y los tiradores en otra detrás, del mismo frente', () => {
    // rumbo al sur (+y): detrás es el norte
    const d = alTrazo([pieza('t1', 0, 0, true), pieza('m1', 0, 0), pieza('t2', 5, 0, true), pieza('m2', 5, 0)], { x: 0, y: 100 }, Math.PI / 2, 60, 299);
    const delante = [d.get('m1')!, d.get('m2')!], detras = [d.get('t1')!, d.get('t2')!];
    for (const m of delante) expect(m.y).toBeCloseTo(100 - 1.2, 6);
    for (const t of detras) expect(t.y).toBeCloseTo(100 - 2.4 - 4 - 1.2, 6); // fondo de la de delante, hueco y mitad de la suya
    // las dos filas ocupan el mismo frente: a 15 y 45 m del extremo (mirando al sur, la izquierda es el este)
    expect(delante.map((p) => p.x).sort((a, b) => a - b)).toEqual([-15, 15].map((v) => expect.closeTo(v, 6)));
    expect(detras.map((p) => p.x).sort((a, b) => a - b)).toEqual([-15, 15].map((v) => expect.closeTo(v, 6)));
  });

  test('solo cuerpo a cuerpo o solo tiro: una fila, sin hueco de más; dentro del campo', () => {
    expect(alTrazo([pieza('t', 0, 0, true)], { x: 0, y: 0 }, 0, 20, 299).get('t')!.x).toBeCloseTo(-1.2, 6);
    expect(alTrazo([pieza('m', 0, 0)], { x: 500, y: 0 }, 0, 20, 299).get('m')!.x).toBe(299);
  });

  test('sitiosDeMover: con frente y rumbo es el trazo; sin frente, la forma', () => {
    const ps = [pieza('a', 0, -10), pieza('b', 0, 10)];
    expect(sitiosDeMover(ps, { mover: { x: 100, y: 0 }, rumbo: 0, frente: 40 }, 299)).toEqual(alTrazo(ps, { x: 100, y: 0 }, 0, 40, 299));
    expect(sitiosDeMover(ps, { mover: { x: 100, y: 0 }, rumbo: 0 }, 299)).toEqual(conForma(ps, { x: 100, y: 0 }, 299));
  });
});

test('con Alt y arrastrando, el grupo se lleva tal cual; con Alt+Ctrl, va adonde sueltas y gira hacia donde arrastras', () => {
  const grupo = [{ id: 'a', x: 0, y: 0, rumbo: Math.PI / 2 }, { id: 'b', x: 10, y: 0, rumbo: Math.PI / 2 }, { id: 'c', x: 5, y: -8, rumbo: Math.PI / 2 }];
  // tal cual: todas desplazadas lo que el ratón, mirando como miraban
  const tal = enBloque(grupo, { x: 3, y: 3 }, { x: 23, y: 13 }, false, 500);
  expect([...tal.values()]).toEqual([{ x: 20, y: 10, rumbo: Math.PI / 2 }, { x: 30, y: 10, rumbo: Math.PI / 2 }, { x: 25, y: 2, rumbo: Math.PI / 2 }]);
  // girando: el centro del grupo, donde se suelta; arrastrando hacia -x, el grupo (que miraba a +y) gira un cuarto y mira a -x
  const gira = enBloque(grupo, { x: 110, y: 100 }, { x: 100, y: 100 }, true, 500);
  const g = (id: string) => gira.get(id)!;
  expect((g('a').x + g('b').x + g('c').x) / 3).toBeCloseTo(100, 9);
  expect((g('a').y + g('b').y + g('c').y) / 3).toBeCloseTo(100, 9);
  for (const id of ['a', 'b', 'c']) expect(Math.cos(g(id).rumbo)).toBeCloseTo(-1, 9);
  // la forma no cambia: las mismas distancias; y la de la izquierda (a) sigue a la izquierda de su frente
  expect(Math.hypot(g('a').x - g('b').x, g('a').y - g('b').y)).toBeCloseTo(10, 9);
  expect(Math.hypot(g('a').x - g('c').x, g('a').y - g('c').y)).toBeCloseTo(Math.hypot(5, 8), 9);
  expect(g('a').y).toBeLessThan(g('b').y);
  // un arrastre corto no gira; y nada sale del campo
  expect(enBloque(grupo, { x: 0, y: 0 }, { x: 1, y: 0 }, true, 500).get('a')!.rumbo).toBe(Math.PI / 2);
  expect(enBloque(grupo, { x: 0, y: 0 }, { x: 600, y: 0 }, false, 500).get('b')!.x).toBe(500);
});
