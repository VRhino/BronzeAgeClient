// Correcciones del cliente jugador del 2026-12-07.
import { describe, expect, test } from 'vitest';
import { caravanaEnElMapa } from '../src/mundo/caravanas';
import { radioDePueblo, dibujadoDeAldea, dibujadoDePueblo, radioDeCampamento } from '../src/mundo3d/huellas';

describe('el carro de acarreo que entrega (§1)', () => {
  test('dentro de su plaza, con la vuelta aún sin empezar, no está en el mapa', () => {
    expect(caravanaEnElMapa({ estado: 'retornando', tipo: 'acarreo', enEstancia: true })).toBe(false);
    expect(caravanaEnElMapa({ estado: 'retornando', tipo: 'acarreo' })).toBe(true);
  });
});

describe('las maquetas al borde real (§2)', () => {
  test('el pueblo, la aldea y el campamento miden lo del motor, más que lo dibujado de siempre', () => {
    expect(radioDePueblo(false)).toBe(1.27);
    expect(radioDePueblo(true, 3)).toBe(3.58);
    expect(radioDeCampamento()).toBe(2.2);
    expect(radioDePueblo(false)).toBeGreaterThan(dibujadoDePueblo());
    expect(radioDePueblo(true, 1)).toBeGreaterThan(dibujadoDeAldea());
  });
});
