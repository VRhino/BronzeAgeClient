// La caravana enganchada a tu columna: dónde se carga y cuánto pasa cada toque.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { htmlCaravanasAdjuntas } = await import('../src/ui/caravanasAdjuntas');
const { textoDeCaravanaDejada } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const AQUI = { x: 0, y: 0 };
const plaza = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: { trigo: { cantidad: 100, capacidad: 1000 }, madera: { cantidad: 50, capacidad: 1000 } }, cargos: { tesoreroId: 'h' } };
const caravana = (id: string, extra: object = {}) => ({ id, tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: AQUI, carros: [{ tipoCarro: 'basico', animal: 'buey' }], ...extra });
const proyeccion = (extra: object = {}) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [plaza],
  asentamientosAvistados: [{ id: 'as-lejos', nombre: 'Micenas', faccionId: 'f-2', posicion: { x: 300, y: 0 } }],
  asentamientosConocidos: [{ asentamientoId: 'as-cerca', nombre: 'Pilos', faccionId: 'f-1', posicion: { x: 40, y: 30 } }],
  caravanas: [], ...extra,
}) as never;

describe('caravana enganchada a tu columna', () => {
  const col = { id: 'ej-1', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: ['car-1'], posicionActual: { x: 30, y: 0 } };
  const otra = { id: 'as-2', nombre: 'Argos', faccionId: 'f-1', posicion: { x: 35, y: 0 } };
  const html = htmlCaravanasAdjuntas(proyeccion({ ejercitos: [col], asentamientos: [plaza, otra], caravanas: [caravana('car-1', { estado: 'adjunta' })] }));

  test('lejos de toda puerta no se carga: dice que se carga a la puerta de una plaza de tu Facción', () => {
    expect(html).not.toContain('data-cc=');
    expect(html).toContain('Se carga a la puerta de una plaza');
  });

  test('a la puerta de la tuya, una ficha por cada recurso de su almacén, cada toque pasa 50 como mucho', () => {
    const h = htmlCaravanasAdjuntas(proyeccion({ ejercitos: [{ ...col, posicionActual: plaza.posicion }], caravanas: [caravana('car-1', { estado: 'adjunta', contenido: { cobre: 5 } })] }));
    expect([...h.matchAll(/data-cc="(\w+)"[^>]*data-recurso="(\w+)" data-cantidad="(\d+)"/g)].map((x) => x.slice(1))).toEqual([['descargar', 'cobre', '5'], ['cargar', 'trigo', '50'], ['cargar', 'madera', '50']]);
  });

  test('un Recluta deja lo que lleva, pero no carga', () => {
    const h = htmlCaravanasAdjuntas(proyeccion({ facciones: [{ id: 'f-1', miembros: [{ heroeId: 'h', rango: 'recluta' }] }], ejercitos: [{ ...col, posicionActual: plaza.posicion }], caravanas: [caravana('car-1', { estado: 'adjunta', contenido: { cobre: 5 } })] }));
    expect([...h.matchAll(/data-cc="(\w+)"/g)].map((x) => x[1])).toEqual(['descargar']);
    expect(h).toContain('Eres Recluta');
  });
});

describe('el aviso de la caravana que deja tu columna', () => {
  test('vuelve a su flota con lo volcado, queda aparcada o, la de Fundación, espera', () => {
    estadoCliente.proyeccionUltima = proyeccion({ caravanas: [caravana('car-2', { nombre: 'La Veloz' }), caravana('car-8', { tipo: 'construccion' })] });
    expect(textoDeCaravanaDejada('ejercito.caravana_en_casa', { caravana: 2, plaza: 1, volcado: 7000, dejado: 0, enCasa: 1 })).toBe('La Veloz vuelve a la flota de Tirinto y vuelca 7 en su almacén.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 2, plaza: 1, volcado: 0, dejado: 0, enCasa: 1 })).toBe('La Veloz vuelve a la flota de Tirinto.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 2, plaza: 1, dejado: 2500 })).toBe('La Veloz queda aparcada en Tirinto. 2.5 que tu columna ya no puede llevar se quedan en ella.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 8 })).toBe('La Caravana de Fundación se queda esperando y vuelve a contar su caducidad.');
    estadoCliente.proyeccionUltima = null;
  });
});
