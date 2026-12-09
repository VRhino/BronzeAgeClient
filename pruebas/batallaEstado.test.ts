// El movimiento suave y los avisos de la batalla en el cliente (`src/batalla/estado.ts`).
import { describe, expect, test } from 'vitest';
import { avisosDe, entre } from '../src/batalla/estado';
import type { BloqueVisto } from '../servidor-batalla/protocolo';

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false,
  soldados: 25, moral: 100, estado: 'firme', ...extra,
});

describe('la batalla en el cliente', () => {
  test('entre dos pasos: posición y rumbo interpolados, por el giro más corto, y sin pasarse', () => {
    const antes = { t: 1000, bloques: [b('a', { x: 0, y: 10, rumbo: Math.PI - 0.1 })] };
    const ahora = { t: 1250, bloques: [b('a', { x: 4, y: 10, rumbo: -Math.PI + 0.1, soldados: 24 }), b('nuevo')] };
    const [a, nuevo] = entre(antes, ahora, 1125);
    expect(a!.x).toBeCloseTo(2, 5);
    expect(Math.abs(Math.cos(a!.rumbo) + 1)).toBeLessThan(1e-6); // pasa por π, no da la vuelta
    expect(a!.soldados).toBe(24);
    expect(nuevo).toEqual(ahora.bloques[1]);
    expect(entre(antes, ahora, 2000)[0]!.x).toBe(4);
    expect(entre(null, ahora, 0)).toBe(ahora.bloques);
  });

  test('los avisos: los tuyos que vacilan, huyen, se rehacen o caen, y el enemigo que huye', () => {
    const antes = [b('a'), b('h', { heroe: true }), b('c', { estado: 'desbandada' }), b('m', { estado: 'vacilante' }), b('e', { lado: 'defensor', nombre: 'Bandidos' })];
    const ahora = [b('a', { estado: 'vacilante' }), b('h', { heroe: true, estado: 'desbandada' }), b('c', { estado: 'vacilante' }), b('m', { estado: 'muerto' }), b('e', { lado: 'defensor', nombre: 'Bandidos', estado: 'desbandada' })];
    expect(avisosDe(antes, ahora, 'atacante')).toEqual(['Milicia vacila.', '¡★ Milicia huye!', 'Milicia se rehace.', 'Milicia ha caído.', '¡El enemigo huye! (Bandidos)']);
    expect(avisosDe(ahora, ahora, 'atacante')).toEqual([]);
  });
});
