// El movimiento suave y los avisos de la batalla en el cliente (`src/batalla/estado.ts`).
import { describe, expect, test } from 'vitest';
import { avisosDe, avisosDeSuministros, elegir, entre } from '../src/batalla/estado';
import type { BloqueVisto, SuministroVisto } from '../servidor-batalla/protocolo';

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', ruta: [], blanco: null, tiros: null, ...extra,
});

const suministro = (extra: Partial<SuministroVisto> = {}): SuministroVisto => ({ id: 'defensor-A', x: 0, y: 0, radio: 20, de: 'defensor', dueno: null, progreso: 0, tomando: null, disputado: false, ...extra });

test('los avisos de los suministros: cambian de dueño o el enemigo empieza a tomar uno tuyo', () => {
  expect(avisosDeSuministros([suministro()], [suministro({ dueno: 'atacante' })], 'atacante')).toEqual(['Has tomado el suministro enemigo.']);
  expect(avisosDeSuministros([suministro({ dueno: 'defensor' })], [suministro({ dueno: 'atacante' })], 'defensor')).toEqual(['El enemigo ha tomado tu suministro.']);
  expect(avisosDeSuministros([suministro({ id: 'atacante', de: 'atacante', dueno: 'atacante' })], [suministro({ id: 'atacante', de: 'atacante', dueno: 'defensor' })], 'atacante')).toEqual(['El enemigo ha tomado tu suministro.']);
  const mio = suministro({ id: 'atacante', de: 'atacante', dueno: 'atacante' }), tomando = { ...mio, tomando: 'defensor' as const, progreso: 1 };
  expect(avisosDeSuministros([mio], [tomando], 'atacante')).toEqual(['El enemigo está tomando tu suministro.']);
  expect(avisosDeSuministros([tomando], [{ ...tomando, progreso: 2 }], 'atacante')).toEqual([]);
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

test('elegir escuadras: el clic solo, con Mayús suma, con Ctrl (o ⌘) suma o quita sin tocar las demás', () => {
  const sin = { shiftKey: false, ctrlKey: false, metaKey: false }, ctrl = { ...sin, ctrlKey: true }, elegidos = new Set(['a']);
  elegir(elegidos, 'b', ctrl);
  expect([...elegidos]).toEqual(['a', 'b']);
  elegir(elegidos, 'c', { ...sin, metaKey: true });
  elegir(elegidos, 'a', ctrl);
  expect([...elegidos]).toEqual(['b', 'c']);
  elegir(elegidos, null, ctrl);
  expect([...elegidos]).toEqual(['b', 'c']);
  elegir(elegidos, 'a', { ...sin, shiftKey: true });
  expect([...elegidos]).toEqual(['b', 'c', 'a']);
  elegir(elegidos, 'd', sin);
  expect([...elegidos]).toEqual(['d']);
  elegir(elegidos, null, sin);
  expect(elegidos.size).toBe(0);
});
