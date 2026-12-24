// El toque del dedo en el campo de batalla (`src/batalla/tacto.ts`).
import { expect, test } from 'vitest';
import { bajoElDedo, botonDelToque } from '../src/batalla/tacto';

test('un toque elige si cae en algo tuyo o no hay nada elegido; si no, manda allí a lo elegido', () => {
  expect(botonDelToque(true, false)).toBe(0);
  expect(botonDelToque(true, true)).toBe(0);
  expect(botonDelToque(false, false)).toBe(0);
  expect(botonDelToque(false, true)).toBe(2);
});

test('lo que hay justo bajo el dedo manda sobre lo de al lado; más allá de un dedo, nada', () => {
  const tropa = (en: number) => (_x: number, y: number) => (Math.abs(y - en) < 4 ? `y${en}` : undefined);
  expect(bajoElDedo(50, 100, (x, y) => tropa(100)(x, y) ?? tropa(116)(x, y))).toBe('y100');
  expect(bajoElDedo(50, 100, tropa(116))).toBe('y116');
  expect(bajoElDedo(50, 100, tropa(130))).toBeUndefined();
});
