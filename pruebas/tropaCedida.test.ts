// Peticiones_Playtest §4 y §8: la orden `reponerCedida` y los textos de la tropa cedida.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { traducirOrden } from '../src/motor/ordenes';
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
let textoDeCedida: typeof import('../src/ui/avisos').textoDeCedida;
beforeAll(async () => { ({ textoDeCedida } = await import('../src/ui/avisos')); });

const p = { asentamientos: [{ id: 'as-7', nombre: 'Ur' }], caravanas: [{ id: 'car-2' }] } as unknown as ProyeccionJugador;

describe('tropa cedida', () => {
  it('reponerCedida es una orden del contrato', () => {
    expect(traducirOrden('reponerCedida', { heroeId: 'heroe-1', escuadraId: 'esc-4' })).toMatchObject({ case: 'reponerCedida', value: { heroeId: 'heroe-1', escuadraId: 'esc-4' } });
  });
  it('el aviso de la reposición cuenta soldados y coste', () => {
    expect(textoDeCedida('escuadra.repuesta_a_distancia', { soldados: 15, coste: [['oro', 30000]] }, p)).toBe('Repones a distancia 15 soldados de una escuadra cedida (Oro 30).');
  });
  it('el aviso del combate dice dónde, resultado, bajas, experiencia y aniquilada', () => {
    const d = { tropa: 'honderos', lugar: 1, donde: 7, batalla: 0, gana: 0, bajas: 12, experiencia: 2500, aniquilada: 1 };
    expect(textoDeCedida('escuadra.combatio', d, p)).toBe('Tu escuadra de honderos combatió en la plaza Ur y perdió: 12 bajas, +2.5 de experiencia, y quedó aniquilada.');
    expect(textoDeCedida('escuadra.combatio', { ...d, lugar: 4, donde: 2, gana: 1, aniquilada: 0 }, p)).toContain('la caravana Caravana car-2 y ganó');
  });
});
