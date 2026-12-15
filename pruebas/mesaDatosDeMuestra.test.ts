import { expect, test } from 'vitest';
import { aVite } from './batalla/datosDeMuestra';

test('la mesa pide los datos de juego a Vite, venga del cliente de siempre o del modo mesa; lo demás, al motor', () => {
  expect(aVite('http://localhost:7878/v1/datos')).toBe('/v1/datos');
  expect(aVite('http://192.168.1.20:7878/v1/datos')).toBe('/v1/datos');
  expect(aVite('/v1/datos')).toBe('/v1/datos');
  expect(aVite('http://localhost:7878/v1/acceso')).toBe('http://localhost:7878/v1/acceso');
  expect(aVite('http://localhost:7878/v1/datos/misiones')).toBe('http://localhost:7878/v1/datos/misiones');
});
