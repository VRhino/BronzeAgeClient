// «Herido» lleva en su tooltip cuánto le queda, en una cuenta atrás viva (0.251.1).
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { estadosActivos, htmlEstados, quedaHasta } = await import('../src/ui/estados');

describe('cuenta atrás de Herido', () => {
  it('quedaHasta en m:ss, sin bajar de 0:00', () => {
    expect(quedaHasta(102_000, 60_000)).toBe('0:42');
    expect(quedaHasta(60_000 + 725_000, 60_000)).toBe('12:05');
    expect(quedaHasta(1_000, 5_000)).toBe('0:00');
  });

  it('el tooltip lleva el instante en que acaba', () => {
    const p = { instante: 1_000, heroe: { heridoHasta: 61_000, escuadrones: [] }, asentamientos: [] } as unknown as ProyeccionJugador;
    expect(estadosActivos(p)[0]).toMatchObject({ id: 'herido', hasta: 61_000 });
    expect(htmlEstados(p, (s) => s)).toContain('data-estado-hasta="61000"');
  });
});
