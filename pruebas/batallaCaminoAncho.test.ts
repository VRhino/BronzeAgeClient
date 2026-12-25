import { describe, expect, test } from 'vitest';
import { SUELO, type Rejilla } from '../src/batalla/campo/pueblo';
import { buscarCamino } from '../servidor-batalla/camino';
import { fondo, frente, pieza, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { sitiosDe } from '../src/batalla/soldados';

/** Un campo de 100 m (celdas de 1 m) con una pared en x = 0 y dos huecos: uno de 2 m en y = 0 y uno ancho (10 m) con centro en `yAncho`. */
const campoConHuecos = (yAncho: number): Rejilla => {
  const n = 100, celdas = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) {
    const y = j - 50 + 0.5, estrecho = Math.abs(y) < 1.1, ancho = Math.abs(y - yAncho) < 5.1;
    if (!estrecho && !ancho) celdas[j * n + 50] = SUELO.noSePisa;
  }
  return { lado: n, celda: 1, n, celdas };
};
/** ¿Por dónde cruza la pared (x = 0) el camino? Su y. */
const cruce = (camino: { x: number; y: number }[]): number => {
  const ps = [{ x: -20, y: 0 }, ...camino];
  for (let i = 1; i < ps.length; i++) if (ps[i - 1]!.x < 0 && ps[i]!.x >= 0) return ps[i - 1]!.y + ((ps[i]!.y - ps[i - 1]!.y) * (0 - ps[i - 1]!.x)) / (ps[i]!.x - ps[i - 1]!.x);
  throw new Error('no cruza');
};
const ir = (r: Rejilla, ancho?: number) => buscarCamino(r, { x: -20, y: 0 }, { x: 20, y: 0 }, 50, ancho)!;

describe('el camino prefiere los huecos anchos según el frente', () => {
  test('una escuadra ancha, con un hueco ancho a poco rodeo, va por el ancho', () => {
    expect(Math.abs(cruce(ir(campoConHuecos(8), 16)))).toBeGreaterThan(2.5);
  });
  test('un rodeo (sin frente) o una escuadra estrecha siguen por el hueco corto', () => {
    expect(Math.abs(cruce(ir(campoConHuecos(8))))).toBeLessThan(1.5);
    expect(Math.abs(cruce(ir(campoConHuecos(8), 1.7)))).toBeLessThan(1.5);
  });
  test('con un rodeo enorme, la ancha pasa igual por el hueco estrecho', () => {
    expect(Math.abs(cruce(ir(campoConHuecos(45), 16)))).toBeLessThan(1.5);
  });
});

describe('la caballería forma más abierta', () => {
  // tier 4: la separación de la montada sin el ajuste por tier (0.271.49)
  const tropa = (velocidad: number): Tropa => ({ id: 'x', nombre: 'x', velocidad, tier: 4, poderBase: 1, combate: {} as never });
  const bloque = (velocidad: number, formacion: string): Bloque => ({ tropa: tropa(velocidad), formacion, columnas: 6, soldados: 30 } as Bloque);
  /** La separación de los sitios (lateral y entre filas) que manda el servidor; el desorden de cada formación (dispersa, la línea) la mueve unos centímetros. */
  const separacion = (b: Bloque) => [frente(b) / b.columnas, fondo(b) / Math.ceil(b.soldados / b.columnas)];
  test.each(['linea', 'muro_escudos', 'testudo', 'dispersa'])('montada en %s: sitios a 1,6 m o más, lateral y entre filas', (f) => {
    for (const d of separacion(bloque(60, f))) expect(d).toBeGreaterThanOrEqual(1.6);
  });
  test('los sitios vecinos de una montada ordenada quedan a 1,6 m o más', () => {
    const b = bloque(60, 'muro_escudos'), ss = sitiosDe({ id: 'q', tropaId: 'x', formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b) });
    for (const [i, s] of ss.entries()) for (const t of ss.slice(i + 1)) expect(Math.hypot(s.delante - t.delante, s.lado - t.lado)).toBeGreaterThanOrEqual(1.6);
  });
  test('a pie, la separación no cambia', () => {
    expect(frente(bloque(30, 'linea'))).toBeCloseTo(6 * 1.05);
    expect(pieza(bloque(30, 'muro_escudos')).lateral).toBe(0.65);
    expect(pieza(bloque(60, 'muro_escudos')).lateral).toBe(1.7);
  });
});

describe('sin camino', () => {
  test('al otro lado de una pared sin hueco, ni por una esquina, no hay camino (sin buscar por toda la rejilla)', () => {
    const n = 100, celdas = new Uint8Array(n * n);
    // la pared en x = 0, con una rendija en diagonal: dos celdas que se tocan solo por la esquina
    for (let j = 0; j < n; j++) celdas[j * n + 50] = celdas[j * n + 51] = j === 50 ? 0 : SUELO.noSePisa;
    celdas[50 * n + 51] = SUELO.noSePisa;
    celdas[51 * n + 51] = 0;
    celdas[51 * n + 50] = SUELO.noSePisa;
    expect(buscarCamino({ lado: n, celda: 1, n, celdas }, { x: -20, y: 0 }, { x: 20, y: 0 }, 50)).toBeNull();
    expect(buscarCamino({ lado: n, celda: 1, n, celdas }, { x: -20, y: 0 }, { x: -20, y: 30 }, 50)).not.toBeNull();
  });
});
