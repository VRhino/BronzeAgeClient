import { describe, expect, it } from 'vitest';
import { dentro, partirFronteras, sentidoDe } from '../src/mundo/fronteras';

const cuadro = (x0: number, x1: number) => [{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 4 }, { x: x0, y: 4 }];
const largo = (p: { x: number; y: number }[]) => p.slice(1).reduce((t, q, k) => t + Math.hypot(q.x - p[k]!.x, q.y - p[k]!.y), 0);

describe('fronteras fusionadas por Facción', () => {
  it('una zona sola sale entera y cerrada', () => {
    const t = partirFronteras([{ faccionId: 'f-1', contornos: [cuadro(0, 4)] }]);
    expect(t).toHaveLength(1);
    expect(t[0]!.tipo).toBe('exterior');
    expect(largo(t[0]!.puntos)).toBeCloseTo(16);
  });

  it('dos de la misma Facción que se tocan: frontera por fuera y una línea interior, una sola vez', () => {
    const t = partirFronteras([{ faccionId: 'f-1', contornos: [cuadro(0, 4)] }, { faccionId: 'f-1', contornos: [cuadro(4, 8)] }]);
    const exterior = t.filter((x) => x.tipo === 'exterior').reduce((s, x) => s + largo(x.puntos), 0);
    const interior = t.filter((x) => x.tipo === 'interior');
    expect(exterior).toBeCloseTo(24);
    expect(interior).toHaveLength(1);
    expect(largo(interior[0]!.puntos)).toBeCloseTo(4);
  });

  it('de Facciones distintas no se fusionan', () => {
    const t = partirFronteras([{ faccionId: 'f-1', contornos: [cuadro(0, 4)] }, { faccionId: 'f-2', contornos: [cuadro(4, 8)] }]);
    expect(t.every((x) => x.tipo === 'exterior')).toBe(true);
    expect(t).toHaveLength(2);
  });

  it('lo que cae dentro de una hermana no se pinta', () => {
    const t = partirFronteras([{ faccionId: 'f-1', contornos: [cuadro(0, 6)] }, { faccionId: 'f-1', contornos: [cuadro(4, 10)] }]);
    const total = t.reduce((s, x) => s + largo(x.puntos), 0);
    // exterior de la unión (0..10 × 0..4) = 28; los trozos de lado dentro de la otra no salen
    expect(t.filter((x) => x.tipo === 'exterior').reduce((s, x) => s + largo(x.puntos), 0)).toBeCloseTo(28, 0);
    expect(total).toBeLessThan(28 + 8.5);
  });

  it('el hueco de una zona es frontera y sus puntos quedan fuera', () => {
    const hueco = [{ x: 1, y: 1 }, { x: 1, y: 3 }, { x: 3, y: 3 }, { x: 3, y: 1 }];
    const zona = [cuadro(0, 4), hueco];
    expect(partirFronteras([{ faccionId: 'f-1', contornos: zona }]).map((x) => [x.tipo, largo(x.puntos)])).toEqual([['exterior', 16], ['exterior', 8]]);
    expect([{ x: 0.5, y: 0.5 }, { x: 2, y: 2 }].map((p) => dentro(zona, p))).toEqual([true, false]);
    expect(sentidoDe(zona)).toBe(1);
  });
});
