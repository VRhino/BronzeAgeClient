// Carga y escolta a la vista (peticiones del playtest 2026-12-07, §5): la tarjeta de Rutas enseña lo que lleva la caravana y su escolta escuadra a escuadra;
// quien no tiene el cargo no ve botones de encargo pero sí «Añadir escolta» (con la caravana parada en su origen); «Lo que llevas» enseña lo mismo.
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const { htmlRutas } = await import('../src/ui/panelMercado');
const { htmlCaravanasAdjuntas } = await import('../src/ui/caravanasAdjuntas');

const e = (v: string): string => v;
const AQUI = { x: 0, y: 0 };
const origen = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, edificios: [], casasCompradas: ['h'], cargos: { gobernadorId: 'otro' } };
const parada = { recoger: [], esperarExistencias: false, dejar: [], desecharSobrante: false };
const encargo = { modo: 'ruta', destinoAsentamientoId: 'as-2', paradaOrigen: parada, paradaDestino: parada, vueltas: 0, paradaActual: 'origen', fase: '', cancelado: false };
const caravana = (extra: object = {}) => ({
  id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'esperando', posicionActual: AQUI, encargo, contenido: { trigo: 40 },
  escoltaIds: ['esc-1'], escolta: [{ tropaId: 'lancero', cantidad: 12, heroeId: 'h2' }], escoltaLiderazgo: { usado: 10, cupo: 100 }, ...extra,
});
const p = (caravanas: object[], extra: object = {}) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0,
  heroe: { displayName: 'Víctor', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [{ id: 'esc-9', nombre: 'Mi escuadra', tropaId: 'lancero', cantidad: 5, costeLiderazgo: 5, enGuarnicion: false, contenedor: { tipo: 'campamento' } }] },
  facciones: [], asentamientos: [origen, { id: 'as-2', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 50, y: 0 } }], asentamientosAvistados: [], asentamientosConocidos: [], ejercitos: [], caravanas, nombresDeCompaneros: { h2: 'Hektor' }, heroesVisibles: [], ...extra,
}) as never;

describe('Rutas para todos los residentes', () => {
  it('sin cargo: ve carga y escolta, añade escolta y no toca el encargo', () => {
    const html = htmlRutas(p([caravana()]), origen as never, e);
    expect(html).toContain('Lleva');
    expect(html).toContain('12 hombres');
    expect(html).toContain('data-escolta-mas="car-1"');
    expect(html).not.toContain('data-enc-cancelar');
  });
  it('con la caravana en camino la escolta se ve pero no se cambia', () => {
    const html = htmlRutas(p([caravana({ estado: 'en_transito' })]), origen as never, e);
    expect(html).toContain('12 hombres');
    expect(html).not.toContain('data-escolta-mas');
  });
  it('con el cargo sigue pudiendo cancelar el encargo', () => {
    const html = htmlRutas(p([caravana()]), { ...origen, cargos: { gobernadorId: 'h' } } as never, e);
    expect(html).toContain('data-enc-cancelar="car-1"');
  });
});

describe('lo que llevas en el mundo', () => {
  it('enseña la escolta de sus caravanas escuadra a escuadra', () => {
    const col = { id: 'ej-1', tipo: 'ejercito', liderId: 'h', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: ['car-1'], escuadronIds: [], posicionActual: AQUI, estado: 'quieto' };
    const html = htmlCaravanasAdjuntas(p([caravana({ estado: 'adjunta' })], { ejercitos: [col], acuerdos: [] }));
    expect(html).toContain('<b>12</b>de Hektor');
  });
});
