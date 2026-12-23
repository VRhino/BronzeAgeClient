// Los trueques del Mercado: proponer uno con lo que hay en el almacén, y quién contesta, quién retira y qué se ve de los cerrados.
import { describe, expect, it, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
vi.mock('../src/ui/avisos', () => ({ mostrar: vi.fn() }));
vi.mock('../src/ui/dialogo', () => ({ confirmar: async () => true }));
const { cablearTrueques, htmlTrueques, truequePorContestar } = await import('../src/ui/mercadoTrueques');

const almacen = { trigo: { cantidad: 60, capacidad: 1000 }, madera: { cantidad: 500, capacidad: 1000 }, oro: { cantidad: 0.4, capacidad: 1000 } };
const mundo = {
  asentamientosAvistados: [{ id: 'as-lejos', nombre: 'Hattusa', faccionId: 'f-2', posicion: { x: 300, y: 0 } }],
  asentamientosConocidos: [{ asentamientoId: 'as-cerca', nombre: 'Pilos', faccionId: 'f', posicion: { x: 40, y: 30 } }],
};
const acuerdo = (id: string, a: string, b: string, extra: object = {}) =>
  ({ id, asentamientoAId: a, asentamientoBId: b, lineasA: [{ recurso: 'trigo', cantidadTotal: 100, cantidadEntregada: 0 }], lineasB: [{ recurso: 'cobre', cantidadTotal: 20, cantidadEntregada: 0 }], creadoEn: 0, expiraEn: 600_000, estado: 'propuesto', propuestoPor: 'h', ...extra });
const ventana = (acuerdos: object[] = [], extra: object = {}) => { const c = contextoDe({ almacen } as never, { ...mundo, acuerdos } as never, extra); return { c, ...enUso(htmlTrueques, cablearTrueques, c) }; };

describe('proponer', () => {
  it('con quién, de la más cercana a la más lejana; das solo de lo que hay, y se manda lo elegido', async () => {
    const f = ventana();
    await f.toca('data-nuevo');
    expect([...f.ve().matchAll(/data-con="([\w-]+)"/g)].map((m) => m[1])).toEqual(['as-cerca', 'as-lejos']);
    expect(f.ve()).toMatch(/Elige con quién.*data-proponer[^>]* disabled/s);
    await f.toca('data-con', 'as-lejos');
    expect([...f.ve().matchAll(/data-poner="(\w+)"/g)].map((m) => m[1]).sort()).toEqual(['madera', 'trigo']);
    await f.toca('data-poner', 'trigo');
    await f.toca('data-poner', 'madera');
    await f.toca('data-quitar');
    expect(texto(f.ve())).toContain('Falta lo que pides');
    await f.toca('data-lado', 'pide');
    await f.toca('data-poner', 'cobre');
    await f.toca('data-proponer');
    expect(f.c.ejecutar).toHaveBeenCalledWith('proponerTrueque', { asentamientoAId: 'as-1', asentamientoBId: 'as-lejos', lineasA: [{ recurso: 'trigo', cantidad: 60 }], lineasB: [{ recurso: 'cobre', cantidad: 100 }] });
    expect(f.ve()).not.toContain('data-proponer');
  });
  it('quien no vive aquí no propone ni contesta', () => {
    const { c, ve } = ventana([acuerdo('t-2', 'as-cerca', 'as-1')], { resideAqui: false });
    expect(ve()).not.toContain('data-nuevo');
    expect(truequePorContestar(c)).toBe(false);
  });
});

describe('contestar y retirar', () => {
  const abierto = async (x: { id: string }) => { const f = ventana([x]); await f.toca('data-pacto', x.id); return f; };
  it('el que te proponen: aceptar o rechazar, y avisa de que te toca', async () => {
    const f = await abierto(acuerdo('t-2', 'as-cerca', 'as-1'));
    expect(truequePorContestar(f.c)).toBe(true);
    expect(texto(f.ve())).toContain('uno espera tu respuesta');
    expect(f.ve()).not.toContain('data-retirar');
    await f.toca('data-aceptar', 't-2');
    expect(f.c.ejecutar).toHaveBeenCalledWith('aceptarTrueque', { acuerdoId: 't-2' });
    const g = await abierto(acuerdo('t-3', 'as-cerca', 'as-1'));
    await g.toca('data-rechazar', 't-3');
    expect(g.c.ejecutar).toHaveBeenCalledWith('rechazarTrueque', { acuerdoId: 't-3' });
  });
  it('el que propones: lo retira solo quien lo propuso', async () => {
    const f = await abierto(acuerdo('t-1', 'as-1', 'as-cerca'));
    expect(f.ve()).not.toContain('data-aceptar');
    await f.toca('data-retirar', 't-1');
    expect(f.c.ejecutar).toHaveBeenCalledWith('retirarTrueque', { acuerdoId: 't-1' });
    const g = await abierto(acuerdo('t-4', 'as-1', 'as-cerca', { propuestoPor: 'h-otro' }));
    expect(g.ve()).not.toContain('data-retirar');
    expect(texto(g.ve())).toContain('Solo la retira quien la propuso');
  });
  it('en marcha cuenta lo entregado y lo recibido; el cerrado no tiene nada que tocar', async () => {
    const f = await abierto(acuerdo('t-5', 'as-1', 'as-lejos', { estado: 'activo', lineasA: [{ recurso: 'trigo', cantidadTotal: 100, cantidadEntregada: 40 }] }));
    expect(texto(f.ve())).toMatch(/En curso.*Entregado.*Recibido/);
    expect(f.ve()).toContain('Van 40 de 100.');
    const g = await abierto(acuerdo('t-6', 'as-1', 'as-cerca', { estado: 'retirado' }));
    expect(texto(g.ve())).toMatch(/Cerrados.*Retirado/);
    expect(g.ve()).not.toMatch(/data-(aceptar|rechazar|retirar)=/);
  });
});
