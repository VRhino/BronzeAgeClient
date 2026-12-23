// La carta de lo que tocas en el mundo (qué acciones ofrece y por qué no puedes) y la línea del blasón que dice qué hace tu columna.
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const { htmlFicha } = await import('../src/ui/fichaMundo');
const { queHaces } = await import('../src/ui/queHaces');

const PLAZA = { x: 100, y: 100 };
const columna = (x: number, extra: object = {}) => ({ id: 'ej-1', tipo: 'personal', estado: 'estacionado', participantes: [{ heroeId: 'h' }], escuadronIds: [], posicionActual: { x, y: 100 }, ...extra });
const proy = (mia: object | null): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { displayName: 'Víctor', escuadrones: [] }, facciones: [], relaciones: [], heroesVisibles: [], nombresDeCompaneros: {}, caravanas: [],
  ejercitos: mia ? [mia] : [], asentamientos: [], asentamientosConocidos: [], asentamientosAvistados: [{ id: 'as-1', nombre: 'Ugarit', nivel: 1, posicion: PLAZA }], campamentosMercenarios: [],
}) as never;
const carta = (mia: object | null, acciones: object[] = []): string => htmlFicha(proy(mia), { titulo: 'Ugarit', escena: '', lugar: PLAZA, acciones: acciones as never });

describe('la carta de lo que tocas', () => {
  test('«Marchar» sale con tu columna lejos; no a la puerta, ni sin columna en el mapa', () => {
    expect(carta(columna(50))).toContain('data-puerta="marchar"');
    expect(carta(columna(100.5))).not.toContain('data-puerta="marchar"');
    expect(carta(null)).not.toContain('data-puerta="marchar"');
  });

  test('lo que no puedes sale apagado; con un solo motivo basta decirlo, con varios se dice de qué es cada uno', () => {
    const inspeccionar = { id: 'inspeccionar', etiqueta: 'Inspeccionar', icono: 'ojo', motivo: 'Acércate más.' }, atacar = { id: 'atacar', etiqueta: 'Atacar', icono: 'batalla' };
    const uno = carta(null, [inspeccionar, { ...atacar, motivo: 'Acércate más.' }]);
    expect(uno.match(/ disabled/g)).toHaveLength(2);
    expect(uno).toContain('<p class="losa-motivo">Acércate más.</p>');
    expect(carta(null, [inspeccionar, { ...atacar, motivo: 'Estás herido.' }])).toContain('Inspeccionar: Acércate más.<br>Atacar: Estás herido.');
  });
});

describe('qué hace tu columna', () => {
  test('parada, a la puerta de algo, de camino, persiguiendo o sin salir', () => {
    expect(queHaces(proy(columna(50)), columna(50) as never, 'Ugarit')).toBe('Acampada');
    expect(queHaces(proy(columna(100.5)), columna(100.5) as never, null)).toBe('A la puerta de Ugarit');
    const anda = columna(50, { estado: 'marchando' });
    expect(queHaces(proy(anda), anda as never, 'Ugarit')).toBe('Va hacia Ugarit');
    expect(queHaces(proy(anda), anda as never, null)).toBe('En marcha');
    expect(queHaces(proy(anda), { ...anda, persiguiendo: { tipo: 'caravana', id: 'c' } } as never, null)).toBe('Persigue una caravana');
    expect(queHaces(proy(null), undefined, null)).toBe('Tu columna no está en el mapa');
  });
});
