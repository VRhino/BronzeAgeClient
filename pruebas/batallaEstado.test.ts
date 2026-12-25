// El movimiento suave y los avisos de la batalla en el cliente (`src/batalla/estado.ts`).
import { describe, expect, test } from 'vitest';
import { anotarPerdidas, atacadas, avisosDe, avisosDeSuministros, elegir, entre, fuerzas, PERDIDA_MS, type Perdida } from '../src/batalla/estado';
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
  const campamento = suministro({ id: 'carro-1', de: 'atacante' });
  expect(avisosDeSuministros([campamento], [{ ...campamento, dueno: 'defensor' }], 'atacante')).toEqual(['El enemigo ha tomado un suministro.']);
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
    expect(avisosDe(antes, ahora, 'atacante')).toEqual(['Milicia vacila.', '¡Milicia huye!', 'Milicia se rehace.', 'Milicia ha caído.', '¡El enemigo huye! (Bandidos)']);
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

describe('las cartas que avisan y la barra de fuerzas', () => {
  const mio = (extra: Partial<BloqueVisto> = {}) => b('mio', extra), enemigo = (extra: Partial<BloqueVisto> = {}) => b('en', { lado: 'defensor', x: 200, ...extra });

  test('atacada: pierde hombres, le dispara una escuadra de tiro o lucha pegada a un enemigo que no es de tiro; en paz, no', () => {
    expect(atacadas([mio(), enemigo()], [mio(), enemigo()], 'atacante')).toEqual([]);
    expect(atacadas([mio()], [mio({ soldados: 24 })], 'atacante')).toEqual(['mio']);
    expect(atacadas([mio(), enemigo()], [mio(), enemigo({ blanco: 'mio', tiros: 20, hace: 'combate' })], 'atacante')).toEqual(['mio']);
    // el enemigo que dispara a otro no es un ataque a ti
    expect(atacadas([mio(), enemigo()], [mio(), enemigo({ blanco: 'otro', tiros: 20 })], 'atacante')).toEqual([]);
    // los dos luchando y pegados (9 y 3,6 m de bloque: su radio suma unos 20 m)
    const pegados = [mio({ hace: 'combate' }), enemigo({ x: 5, hace: 'combate' })];
    expect(atacadas(pegados, pegados, 'atacante')).toEqual(['mio']);
    // luchando, pero cada uno por su lado
    const lejos = [mio({ hace: 'combate' }), enemigo({ x: 60, hace: 'combate' })];
    expect(atacadas(lejos, lejos, 'atacante')).toEqual([]);
    // la de tiro enemiga pegada a ti no te pega: no es cuerpo a cuerpo
    const tiro = [mio({ hace: 'combate' }), enemigo({ x: 5, hace: 'combate', tiros: 10 })];
    expect(atacadas(tiro, tiro, 'atacante')).toEqual([]);
    // la del enemigo no cuenta (es de otro bando), ni una escuadra que acaba de entrar
    expect(atacadas([enemigo()], [enemigo({ soldados: 20 })], 'atacante')).toEqual([]);
    expect(atacadas([], [mio({ soldados: 3 })], 'atacante')).toEqual([]);
  });

  test('lo recién perdido: guarda de cuánto a cuánto bajó, sigue desde donde empezó si baja otra vez y se quita al vaciarse', () => {
    const perdidas = new Map<string, Perdida>();
    anotarPerdidas(perdidas, [mio()], [mio({ soldados: 20 })], 1000);
    expect(perdidas.get('mio')).toEqual({ de: 100, a: 80, t: 1000 });
    anotarPerdidas(perdidas, [mio({ soldados: 20 })], [mio({ soldados: 15 })], 1250);
    expect(perdidas.get('mio')).toEqual({ de: 100, a: 60, t: 1250 });
    anotarPerdidas(perdidas, [mio({ soldados: 15 })], [mio({ soldados: 15 })], 1250 + PERDIDA_MS);
    expect(perdidas.size).toBe(0);
    // sin bajas no hay nada, y una escuadra nueva no ha perdido nada
    anotarPerdidas(perdidas, [mio()], [mio(), b('nueva', { soldados: 5 })], 5000);
    expect(perdidas.size).toBe(0);
  });

  test('las fuerzas: los hombres en pie de cada bando sobre los que entraron, sin el héroe suelto ni los caídos', () => {
    const bs = [mio({ soldados: 20 }), b('otro', { soldados: 10, iniciales: 10 }), b('caido', { soldados: 0, estado: 'muerto' }), b('solo', { sinFuerza: true, soldados: 1, iniciales: 1 }), enemigo({ soldados: 7, iniciales: 30 })];
    expect(fuerzas(bs, 'atacante')).toEqual({ tuyos: { quedan: 30, de: 60 }, suyos: { quedan: 7, de: 30 } });
    expect(fuerzas(bs, 'defensor')).toEqual({ tuyos: { quedan: 7, de: 30 }, suyos: { quedan: 30, de: 60 } });
  });
});
