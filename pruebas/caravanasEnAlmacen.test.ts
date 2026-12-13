// Cargar caravanas desde la ventana «Almacén» de una plaza (a la puerta o dentro): salen contra esa plaza, sin mirar la distancia.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { htmlAlmacenes, sitioDePlaza } = await import('../src/ui/almacenPuerta');

const e = (t: string): string => t;
const plaza = { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 0, y: 0 }, almacen: { trigo: { cantidad: 40 } } };
const proy = (o: { faccion?: string; adjuntas?: string[] } = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { id: 'h', escuadrones: [] }, facciones: [], acuerdos: [],
  ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual: { x: 900, y: 900 }, suministro: {}, caravanasAdjuntasIds: o.adjuntas ?? ['car-1'] }],
  caravanas: [{ id: 'car-1', tipo: 'comercial', estado: 'adjunta', contenido: { madera: 30 } }],
  asentamientos: [{ ...plaza, faccionId: o.faccion ?? 'f-1' }], asentamientosAvistados: [], asentamientosConocidos: [], campamentosMercenarios: [],
}) as unknown as ProyeccionJugador;

describe('caravanas en la ventana Almacén', () => {
  test('con una enganchada sale su carga y «Cargar» contra esa plaza, aunque la columna esté lejos', () => {
    const p = proy();
    const html = htmlAlmacenes(p, [sitioDePlaza(p, p.asentamientos[0])], e);
    expect(html).toContain('Caravanas de tu columna');
    expect(html).toContain('data-cc="cargar"');
    expect(html).toContain('Madera 30');
    expect(html).toContain('value="as-1"');
    expect(html).not.toContain('Para cargar tienes que estar');
  });
  test('sin caravanas enganchadas, o en una plaza que no es de tu Facción, no sale nada', () => {
    const sin = proy({ adjuntas: [] });
    expect(htmlAlmacenes(sin, [sitioDePlaza(sin, sin.asentamientos[0])], e)).not.toContain('data-cc=');
    const ajena = proy({ faccion: 'f-2' });
    expect(htmlAlmacenes(ajena, [sitioDePlaza(ajena, ajena.asentamientos[0])], e)).not.toContain('data-cc=');
  });
});
