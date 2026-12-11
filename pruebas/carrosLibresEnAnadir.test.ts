// Los carros libres (Víctor, 2026-12-11): ya no van en una tarjeta aparte; el cupo de carros los pinta en azul (los asignados en ámbar) y el «+»
// de una caravana abre dos mitades: crear un carro nuevo a la izquierda y, a la derecha, los libres de la plaza para ponerle uno.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/panelMercado');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;
const AQUI = { x: 0, y: 0 };
const plaza = (carrosLibres: object[]) => ({ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, heroesFundadoresIds: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: { trigo: { cantidad: 100, capacidad: 1000 }, madera: { cantidad: 50, capacidad: 1000 } }, cargos: { tesoreroId: 'h' }, carrosLibres });
const proyeccion = (a: object) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [],
  caravanas: [{ id: 'car-24', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: AQUI, carros: [{ tipoCarro: 'basico', animal: 'buey' }] }],
}) as never;

/** Pulsa el «+» de la caravana como lo haría el clic (sin DOM). */
function abrirAnadir(p: never, a: object): void {
  const boton = { dataset: { carroMas: 'car-24' }, addEventListener: (_: string, f: () => void) => f() };
  const raiz = { querySelectorAll: (s: string) => (s === '[data-carro-mas]' ? [boton] : []), querySelector: () => null } as unknown as HTMLElement;
  cablearCaravanas(raiz, p, a as never, async () => null);
}

describe('carros libres en el añadir de la caravana', () => {
  const a = plaza([{ tipoCarro: 'reforzado', animal: 'caballo' }]);
  const p = proyeccion(a);
  let html = '';
  beforeAll(() => { abrirAnadir(p, a); html = htmlCaravanas(p, a as never, e); if (process.env.CAPTURA) writeFileSync(process.env.CAPTURA, html); });

  test('no hay tarjeta aparte y el cupo pinta el asignado en ámbar, el libre en azul y el hueco vacío', () => {
    expect(html).not.toContain('Siguen contando en el cupo de carros');
    const pips = /<span class="flota-pips carros">(.*?)<\/span>/.exec(html)![1]!;
    expect([...pips.matchAll(/<i class="(\w*)">/g)].map((m) => m[1])).toEqual(['usada', 'libre', '']);
  });

  test('el añadir tiene las dos mitades: crear y los libres con «Agregar a esta caravana»', () => {
    expect(html).toContain('carro-nuevo-crear');
    expect(html).toContain('Carros libres · 1');
    expect(html).toContain('name="libre-car-24" value="0" checked');
    expect(html).toContain('data-libre-agregar="car-24"');
    expect(html).toContain('data-libre-destruir="0"');
  });

  // El «+» sigue abierto (se abrió arriba): las dos pruebas siguientes lo pintan sin pulsarlo otra vez.
  test('con el cupo lleno no se crea, pero se puede poner un libre', () => {
    const b = plaza([{ tipoCarro: 'basico', animal: 'buey' }, { tipoCarro: 'reforzado', animal: 'caballo' }]);
    const h = htmlCaravanas(proyeccion(b), b as never, e);
    expect(h).not.toContain('carro-nuevo-crear');
    expect(h).toContain('solo puedes ponerle uno libre');
    expect(h).toContain('data-libre-agregar="car-24"');
  });

  test('sin libres, la mitad derecha lo dice', () => {
    const b = plaza([]);
    expect(htmlCaravanas(proyeccion(b), b as never, e)).toContain('No hay carros libres en la plaza.');
  });
});
