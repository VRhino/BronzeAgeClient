import { describe, expect, test } from 'vitest';
import { aMundo, desdeElCentro } from '../src/ui/geometriaVista';

// Playtest 2026-12-09: en el móvil apaisado `.mapa-screen` lleva `zoom: 0.6`; el toque se medía en px de pantalla y la cámara en px del lienzo,
// así que el punto elegido caía 0,6 veces más cerca del centro que donde se tocaba.
describe('el toque en el modo mapa, con zoom de CSS', () => {
  const lienzo = { ancho: 1000, alto: 600 };
  test('sin zoom, como siempre', () => {
    expect(desdeElCentro(900, 500, { left: 0, top: 0, width: 1000, height: 600 }, lienzo)).toEqual([400, 200]);
  });
  test('con zoom 0,6, el punto del mundo es el que se ve bajo el dedo', () => {
    // el lienzo mide 1000×600 px propios y ocupa 600×360 px de pantalla
    const [x, y] = desdeElCentro(540, 300, { left: 0, top: 0, width: 600, height: 360 }, lienzo);
    expect([x, y]).toEqual([400, 200]);
    expect(aMundo({ escala: 10, cx: 100, cy: 100 }, x, y)).toEqual({ x: 140, y: 120 });
  });
});
