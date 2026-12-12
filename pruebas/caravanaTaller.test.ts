// La caravana «en taller» (0.261.14): carros, animales y escolta solo allí; «Al taller» en las disponibles; «Terminar» pide un carro con su animal;
// una caravana en taller no se ofrece en ningún selector.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v) });

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, caravanasLibres, htmlCaravanas } = await import('../src/ui/panelMercado');
const { enganchables } = await import('../src/ui/caravanasDeSalida');
const { traducirOrden } = await import('../src/motor/ordenes');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;
const AQUI = { x: 0, y: 0 };
const a = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: { trigo: { cantidad: 100, capacidad: 1000 } }, cargos: { tesoreroId: 'h' }, carrosLibres: [{ tipoCarro: 'basico', animal: 'buey' }] };
const car = (id: string, estado: string, carros: object[] = [{ tipoCarro: 'basico', animal: 'buey' }]) => ({ id, tipo: 'comercial', origenAsentamientoId: 'as-1', estado, posicionActual: AQUI, carros });
const proyeccion = (caravanas: object[]) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], caravanas,
}) as never;
const pintar = (caravanas: object[], elegida: string): string => {
  const p = proyeccion(caravanas);
  // elegir la caravana como lo haría el clic en su fila
  const fila = { dataset: { flotaElegir: elegida }, addEventListener: (_: string, f: () => void) => f() };
  cablearCaravanas({ querySelectorAll: (s: string) => (s === '[data-flota-elegir]' ? [fila] : []), querySelector: () => null } as unknown as HTMLElement, p, a as never, async () => null);
  return htmlCaravanas(p, a as never, e);
};

describe('botones según el estado', () => {
  test('disponible: solo «Al taller», sin carros ni animales ni libres ni escolta que tocar', () => {
    const h = pintar([car('car-1', 'disponible')], 'car-1');
    expect(h).toContain('data-caravana-taller="car-1"');
    expect(h).not.toMatch(/data-caravana-terminar|data-caravana-descartar|data-carro-mas|data-carro-elegir|data-libre-enganchar|data-escolta-mas/);
  });

  test('en taller: Terminar edición, Descartar, «+», libres y la marca «En el taller»', () => {
    const h = pintar([car('car-2', 'en_taller')], 'car-2');
    expect(h).toContain('En el taller');
    expect(h).toContain('Terminar edición');
    expect(h).toContain('data-caravana-descartar="car-2"');
    expect(h).toContain('data-carro-mas="car-2"');
    expect(h).toContain('data-libre-enganchar="car-2:0"');
    expect(h).not.toContain('data-caravana-taller');
  });

  test('«Terminar» sin carro con animal sale deshabilitado con su motivo; con uno, habilitado', () => {
    const sin = pintar([car('car-3', 'en_taller', [{ tipoCarro: 'basico' }])], 'car-3');
    expect(sin).toMatch(/data-caravana-terminar="car-3" disabled title="Hace falta al menos un carro con su animal\."/);
    expect(pintar([car('car-3', 'en_taller')], 'car-3')).not.toMatch(/data-caravana-terminar="car-3" disabled/);
  });

  test('con encargo no hay «Al taller»', () => {
    expect(pintar([{ ...car('car-4', 'disponible'), encargo: { modo: 'ruta' } }], 'car-4')).not.toContain('data-caravana-taller');
  });
});

describe('crear y terminar', () => {
  test('«＋ Crear» abre la caravana nueva en taller con «Terminar creación»; terminarla la quita de la lista de creadas', async () => {
    const llamadas: [string, object][] = [];
    const ejecutar = async (t: string, o: object) => { llamadas.push([t, o]); return null; };
    const antes = proyeccion([car('car-1', 'en_taller')]);
    const crear = { addEventListener: (_: string, f: (ev: unknown) => unknown) => { crear.f = f; }, f: (() => {}) as (ev: unknown) => unknown, disabled: false };
    cablearCaravanas({ querySelector: (s: string) => (s === '[data-caravana-crear]' ? crear : null), querySelectorAll: () => [] } as unknown as HTMLElement, antes, a as never, ejecutar);
    await crear.f({ currentTarget: crear });
    expect(llamadas).toEqual([['crearCaravana', { asentamientoId: 'as-1' }]]);
    const h = htmlCaravanas(proyeccion([car('car-1', 'en_taller'), car('car-7', 'en_taller')]), a as never, e);
    expect(h).toContain('data-caravana-terminar="car-7"');
    expect(h).toContain('Terminar creación');
    const terminar = { dataset: { caravanaTerminar: 'car-7' }, addEventListener: (_: string, f: () => unknown) => { terminar.f = f; }, f: (() => {}) as () => unknown, disabled: false };
    cablearCaravanas({ querySelector: () => null, querySelectorAll: (s: string) => (s === '[data-caravana-terminar]' ? [terminar] : []) } as unknown as HTMLElement, proyeccion([car('car-7', 'en_taller')]), a as never, ejecutar);
    await terminar.f();
    expect(llamadas[1]).toEqual(['terminarCaravana', { caravanaId: 'car-7' }]);
    expect(pintar([car('car-7', 'en_taller')], 'car-7')).toContain('Terminar edición');
  });

  test('las órdenes nuevas se traducen', () => {
    expect(traducirOrden('llevarCaravanaAlTaller', { caravanaId: 'car-2' })).toMatchObject({ case: 'llevarCaravanaAlTaller', value: { caravanaId: 'car-2' } });
    expect(traducirOrden('terminarCaravana', { caravanaId: 'car-2' })).toMatchObject({ case: 'terminarCaravana', value: { caravanaId: 'car-2' } });
  });
});

describe('en taller no se ofrece en ningún selector', () => {
  const cs = [car('car-1', 'disponible'), car('car-2', 'en_taller')];
  test('envíos a distancia', () => expect(caravanasLibres(proyeccion(cs), a as never).map((x) => x.caravana.id)).toEqual(['car-1']));
  test('llevársela al salir', () => {
    const p = { ...(proyeccion(cs) as object), ejercitos: [{ id: 'ej-4', tipo: 'ejercito', liderId: 'h', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: [], posicionActual: AQUI }] } as never;
    const lugar = { tipo: 'plazaAjena', asentamiento: a } as never;
    expect(enganchables(p, lugar).map((x) => x.id)).toEqual(['car-1']);
  });
});
