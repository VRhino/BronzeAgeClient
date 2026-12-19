import { describe, expect, it } from 'vitest';
import { CamaraDeCiudad } from '../src/ciudad3d/camara';

describe('la cámara de la plaza junto al borde del mundo', () => {
  it('no mira más allá del borde', () => {
    const c = new CamaraDeCiudad();
    c.ajustar(180, 300, true);
    c.acotar({ x0: -100, x1: 5000, y0: -5000, y1: 5000 });
    c.centrar({ x: -250, y: 0 });
    expect(c.pedido.x).toBe(-100);
    c.centrar({ x: 50, y: 20 });
    expect(c.pedido).toMatchObject({ x: 50, y: 20 });
  });
});
