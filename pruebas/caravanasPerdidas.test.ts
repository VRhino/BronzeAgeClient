// Las caravanas perdidas (0.261.16): el aviso dice nombre, causa, carros y carga con «Ver en el mapa»; la flota enseña una ficha gris 24 h con su ✕,
// que la quita solo en este navegador.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v), removeItem: (k: string) => void almacenamiento.delete(k) });

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/panelMercado');
const { historialDeAvisos, procesar, textoDeCaravanaPerdida } = await import('../src/ui/avisos');
const { htmlAvisos } = await import('../src/ui/panelAvisos');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;
const AQUI = { x: 0, y: 0 };
const HORA = 3_600_000;
const perdida = { caravanaId: 'car-9', nombre: 'La Gaviota', tipo: 'comercial', causa: 'sin_camino', posicion: { x: 40, y: 12 }, contenido: { trigo: 30, madera: 20 }, carros: 3, perdidaEn: 0 };
const a = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: {}, cargos: { tesoreroId: 'h' }, caravanasPerdidas: [perdida] };
const proyeccion = (instante: number, caravanas: object[] = []) => ({
  heroeId: 'h', faccionId: 'f-1', instante, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], caravanas,
}) as never;

describe('aviso', () => {
  test('caravana entera: nombre, causa, carros y carga; urgente y con sitio para el mapa', () => {
    expect(textoDeCaravanaPerdida('comercio.caravana_perdida', { nombre: 'La Gaviota', causa: 3, carros: 3, carga: 50_000 }))
      .toBe('La Gaviota se ha perdido: no encontró camino de vuelta. Se pierden 3 carros y 50 de carga.');
    procesar({ codigo: 'comercio.caravana_perdida', mensaje: '', version: 7, payload: { nombre: 'La Gaviota', causa: 1, carros: 2, carga: 0, x: 40_000, y: 12_000, caravanaId: 'car-9' } }, 'h', 'recuperado');
    const aviso = historialDeAvisos()[0];
    expect(aviso.texto).toBe('La Gaviota se ha perdido: la destruyeron en una batalla. Se pierden 2 carros.');
    expect(aviso.urgente).toBe(true);
    expect(aviso.punto).toEqual({ x: 40, y: 12 });
    expect(htmlAvisos(historialDeAvisos(), e)).toContain('data-aviso-mapa="0"');
  });

  test('carros perdidos: cuántos y que sigue con los demás', () => {
    expect(textoDeCaravanaPerdida('comercio.carros_perdidos', { nombre: 'La Gaviota', carros: 1, carga: 12_500 }))
      .toBe('La Gaviota pierde 1 carro en una batalla con 12.5 de carga; sigue con los demás.');
  });
});

describe('ficha en la flota', () => {
  test('sale en gris con causa, carros y carga aunque la flota esté vacía', () => {
    const h = htmlCaravanas(proyeccion(HORA), a as never, e);
    expect(h).toContain('flota-fila perdida');
    expect(h).toContain('La Gaviota');
    expect(h).toContain('Perdida: no encontró camino de vuelta');
    expect(h).toContain('🛞 3');
    expect(h).toContain('50 perdidos');
  });

  test('a las 24 h ya no sale', () => {
    expect(htmlCaravanas(proyeccion(24 * HORA), a as never, e)).not.toContain('flota-fila perdida');
  });

  test('el ✕ la quita solo aquí', () => {
    const p = proyeccion(HORA);
    const boton = { dataset: { perdidaQuitar: 'car-9|0' }, addEventListener: (_: string, f: () => void) => f() };
    cablearCaravanas({ querySelectorAll: (s: string) => (s === '[data-perdida-quitar]' ? [boton] : []), querySelector: () => null } as unknown as HTMLElement, p, a as never, async () => null);
    expect(htmlCaravanas(p, a as never, e)).not.toContain('flota-fila perdida');
  });
});
