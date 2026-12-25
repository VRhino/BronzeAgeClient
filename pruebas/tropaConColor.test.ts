import { expect, test, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  tropasReclutables: () => [{ id: 'arqueros', tier: 1 }, { id: 'inmortales', tier: 4 }],
  bloqueDeDatos: () => null,
}));
const { rarezaDeTropa } = await import('../src/ui/tropaConColor');

test('el color de una tropa es el de la rareza de su tier, y nada si no se conoce', () => {
  expect(['arqueros', 'inmortales', 'otra'].map(rarezaDeTropa)).toEqual(['r-comun', 'r-epica', '']);
});
