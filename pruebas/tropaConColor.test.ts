import { expect, test, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  tropasReclutables: () => [{ id: 'arqueros', tier: 1 }, { id: 'inmortales', tier: 4 }],
  bloqueDeDatos: () => null,
}));
const { rarezaDeTropa } = await import('../src/ui/tropaConColor');
const { faccionColor } = await import('../src/paletas');

test('el color de una tropa es el de la rareza de su tier, y nada si no se conoce', () => {
  expect(['arqueros', 'inmortales', 'otra'].map(rarezaDeTropa)).toEqual(['r-comun', 'r-epica', '']);
});

test('sin Facción vas de azul, no del rojo del enemigo; con ella, de su color', () => {
  expect(faccionColor('', [{ id: 'f' }])).toBe('#4f8fe8');
  expect(faccionColor('f', [{ id: 'f' }])).toBe('#c0392b');
});
