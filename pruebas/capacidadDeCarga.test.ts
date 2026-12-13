// La carga de un ejército: un carro por héroe más el hueco libre de cada caravana adjunta (pruebas del 2026-12-11: con una caravana de 1000, el cliente decía 500).
import { describe, expect, it, vi } from 'vitest';
import type { Caravana } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { capacidadDeCarga } = await import('../src/apiCliente');

const caravana = (id: string, capacidad: number | undefined, contenido: Record<string, number>) => ({ id, capacidad, contenido }) as unknown as Caravana;

describe('capacidadDeCarga', () => {
  it('suma el hueco libre de las adjuntas', () => {
    const columna = { participantes: [{}], caravanasAdjuntasIds: ['car-1', 'car-2'] };
    const caravanas = [caravana('car-1', 1000, { madera: 200 }), caravana('car-2', 600, { piedra: 700 }), caravana('car-3', 5000, {})];
    // 500 del héroe + 800 libres de car-1; car-2 va llena (nunca resta) y car-3 no va enganchada.
    expect(capacidadDeCarga(columna, caravanas)).toBe(1300);
  });
  it('sin la capacidad de la caravana cuenta solo los carros', () => {
    expect(capacidadDeCarga({ participantes: [{}, {}], caravanasAdjuntasIds: ['car-1'] }, [caravana('car-1', undefined, {})])).toBe(1000);
  });
});
