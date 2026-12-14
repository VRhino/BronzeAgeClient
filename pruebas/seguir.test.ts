import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { pasoDeSeguir, puedeSeguir } = await import('../src/ui/seguir');

const proy = (mi: object | null, objetivo: { x: number; y: number } | null): ProyeccionJugador => ({
  heroeId: 'h1',
  ejercitos: mi ? [{ id: 'e1', participantes: [{ heroeId: 'h1' }], posicionActual: { x: 0, y: 0 }, estado: 'estacionado', tipo: 'personal', ...mi }] : [],
  ejercitosAvistados: objetivo ? [{ id: 'x', posicionActual: objetivo }] : [],
  caravanas: [],
}) as unknown as ProyeccionJugador;

describe('seguir a otra columna', () => {
  const s = { id: 'x', nombre: 'Aya', ultimaOrden: null as { x: number; y: number } | null };
  it('marcha a donde está el objetivo', () => {
    expect(pasoDeSeguir(proy({}, { x: 10, y: 0 }), s, 1)).toEqual({ accion: 'marchar', punto: { x: 10, y: 0 } });
  });
  it('para si el objetivo se pierde de vista o tu columna ya no está en el mapa', () => {
    expect(pasoDeSeguir(proy({}, null), s, 1)).toEqual({ accion: 'parar' });
    expect(pasoDeSeguir(proy(null, { x: 10, y: 0 }), s, 1)).toEqual({ accion: 'parar' });
  });
  it('no repite la orden si el objetivo apenas se movió y ya vas hacia allí', () => {
    const marchando = proy({ estado: 'marchando' }, { x: 10.2, y: 0 });
    expect(pasoDeSeguir(marchando, { ...s, ultimaOrden: { x: 10, y: 0 } }, 1)).toEqual({ accion: 'nada' });
    expect(pasoDeSeguir(proy({ estado: 'marchando' }, { x: 12, y: 0 }), { ...s, ultimaOrden: { x: 10, y: 0 } }, 1).accion).toBe('marchar');
  });
  it('si te paraste lejos del objetivo, repite la orden', () => {
    expect(pasoDeSeguir(proy({}, { x: 10, y: 0 }), { ...s, ultimaOrden: { x: 10, y: 0 } }, 1).accion).toBe('marchar');
  });
  it('a la puerta del objetivo no manda nada', () => {
    expect(pasoDeSeguir(proy({}, { x: 0.5, y: 0 }), s, 1)).toEqual({ accion: 'nada' });
  });
  it('solo el Líder de un ejército (o una columna personal) puede seguir', () => {
    expect(puedeSeguir(proy({ tipo: 'ejercito', liderId: 'h2' }, null))).toBe(false);
    expect(puedeSeguir(proy({ tipo: 'ejercito', liderId: 'h1' }, null))).toBe(true);
    expect(puedeSeguir(proy({ formacion: { expiraEn: 1 } }, null))).toBe(false);
  });
});
