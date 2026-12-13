// «↩ Llamar a casa» (motor 0.99): los cargos de la plaza de origen llaman a la caravana que va con un ejército o está en otra plaza.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { htmlCaravanas } = await import('../src/ui/panelMercado');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;
const AQUI = { x: 0, y: 0 };
const plaza = (cargos: object) => ({ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: { trigo: { cantidad: 100, capacidad: 1000 } }, cargos });
const proyeccion = (a: object, estado: string) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [],
  caravanas: [{ id: 'car-7', nombre: 'La lenta', tipo: 'comercial', origenAsentamientoId: 'as-1', estado, posicionActual: { x: 300, y: 200 }, capacidad: 1000, contenido: { madera: 400 }, carros: [{ tipoCarro: 'basico', animal: 'buey' }] }],
}) as never;

describe('llamar a casa', () => {
  test('el Maestro de Caravanas la llama si va con un ejército', () => {
    const a = plaza({ maestroCaravanasId: 'h' });
    const html = htmlCaravanas(proyeccion(a, 'adjunta'), a as never, e);
    if (process.env.CAPTURA) writeFileSync(process.env.CAPTURA, html);
    expect(html).toContain('data-llamar-casa="car-7"');
  });
  test('aparcada en otra plaza también; sin cargo, no', () => {
    const conCargo = plaza({ tesoreroId: 'h' });
    expect(htmlCaravanas(proyeccion(conCargo, 'aparcada'), conCargo as never, e)).toContain('data-llamar-casa');
    const sinCargo = plaza({ generalId: 'h' });
    expect(htmlCaravanas(proyeccion(sinCargo, 'adjunta'), sinCargo as never, e)).not.toContain('data-llamar-casa');
  });
});
