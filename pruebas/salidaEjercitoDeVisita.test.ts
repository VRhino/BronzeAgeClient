// Playtest del 2026-12-07 (punto 10): de visita en una plaza de tu Facción, «Salir al mundo» deja convocar un ejército o unirse a uno que se prepara (el arreglo
// 0.199.1 del 10-11 no llegó a main). En una plaza de otra Facción, no.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { LugarDeSalida } from '../src/ui/ventanaSalida';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));

const { admiteEjercito } = await import('../src/ui/ventanaSalida');

const visita = (faccionId: string): LugarDeSalida => ({ tipo: 'plazaAjena', asentamiento: { id: 'as-3', faccionId } } as unknown as LugarDeSalida);
const proy = (faccionId?: string): ProyeccionJugador => ({ heroeId: 'h', faccionId }) as unknown as ProyeccionJugador;

describe('salir como ejército de visita', () => {
  it('en una plaza de tu Facción se puede', () => {
    expect(admiteEjercito(proy('f-1'), visita('f-1'))).toBe(true);
  });
  it('en una de otra Facción, o sin Facción, no', () => {
    expect(admiteEjercito(proy('f-1'), visita('f-2'))).toBe(false);
    expect(admiteEjercito(proy(undefined), visita('f-2'))).toBe(false);
  });
});
