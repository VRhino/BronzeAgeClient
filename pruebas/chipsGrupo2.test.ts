// Chips en lugar de desplegables, grupo 2 (lista del 2026-12-07, 5.11, 5.12 y parte de 5.14): el animal del carro, el recurso a cargar, descargar,
// aparcar, truequear y añadir a la reserva, y el destino de la caravana, a qué caravana pasar un carro y de qué plaza carga la caravana adjunta.
// Cada uno es un grupo `.eleccion` con su input oculto que lleva el atributo del select de antes; los de lugar, ordenados por cercanía.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/panelMercado');
const { htmlCaravanasAdjuntas } = await import('../src/ui/caravanasAdjuntas');
const { SUBPESTANA_TRUEQUES } = await import('../src/ui/panelTrueques');
const { htmlReservaRecursos } = await import('../src/ui/panelTesoreria');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;

/** El grupo cuyo input oculto lleva `atributo`: su forma, su valor y los valores de sus chips, en orden. */
function grupo(html: string, atributo: string): { forma: string; valor: string; opciones: string[] } {
  const i = html.indexOf(`<input type="hidden" ${atributo} value="`);
  expect(i, `falta el input oculto ${atributo}`).toBeGreaterThan(-1);
  const forma = /<div class="eleccion eleccion-(\w+)"[^>]*>\s*$/.exec(html.slice(0, i))?.[1] ?? '';
  const resto = html.slice(i);
  const cuerpo = resto.slice(0, resto.indexOf('</div>'));
  return { forma, valor: /value="([^"]*)"/.exec(cuerpo)![1]!, opciones: [...cuerpo.matchAll(/data-eleccion-valor="([^"]*)"/g)].map((m) => m[1]!) };
}

const AQUI = { x: 0, y: 0 };
const plaza = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }],
  almacen: { trigo: { cantidad: 100, capacidad: 1000 }, madera: { cantidad: 50, capacidad: 1000 } }, cargos: { tesoreroId: 'h' } };
const caravana = (id: string, extra: object = {}) => ({ id, tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: AQUI, carros: [{ tipoCarro: 'basico', animal: 'buey' }], ...extra });
const proyeccion = (extra: object = {}) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  asentamientos: [plaza],
  asentamientosAvistados: [{ id: 'as-lejos', nombre: 'Micenas', faccionId: 'f-2', posicion: { x: 300, y: 0 } }],
  asentamientosConocidos: [{ asentamientoId: 'as-cerca', nombre: 'Pilos', faccionId: 'f-1', posicion: { x: 40, y: 30 } }],
  caravanas: [], ...extra,
}) as never;

/** Elige un carro de la tira como lo haría el clic (sin DOM: un botón falso que se pulsa al cablearse). */
function elegirCarro(p: never, clave: string): void {
  const boton = { dataset: { carroElegir: clave }, addEventListener: (_: string, f: () => void) => f() };
  const raiz = { querySelectorAll: (s: string) => (s === '[data-carro-elegir]' ? [boton] : []), querySelector: () => null } as unknown as HTMLElement;
  cablearCaravanas(raiz, p, plaza as never, async () => null);
}

describe('Mercado › Caravanas', () => {
  const p = proyeccion({ caravanas: [caravana('car-1', { carros: [{ tipoCarro: 'basico', animal: 'buey' }, { tipoCarro: 'basico' }], contenido: { trigo: 40 } }), caravana('car-2')] });
  // los carros solo se tocan en el taller: el animal y el pasarlo se prueban con las dos en taller
  const pTaller = proyeccion({ caravanas: [caravana('car-1', { estado: 'en_taller', carros: [{ tipoCarro: 'basico', animal: 'buey' }, { tipoCarro: 'basico' }] }), caravana('car-2', { estado: 'en_taller' })] });
  let html = '', htmlTaller = '';
  beforeAll(() => { html = htmlCaravanas(p, plaza as never, e); elegirCarro(pTaller, 'car-1:1'); htmlTaller = htmlCaravanas(pTaller, plaza as never, e); });

  test('5.11 el animal que le falta al carro: chips con el animal y su precio', () => {
    const g = grupo(htmlTaller, 'data-animal-tipo="car-1:1"');
    expect(g.forma).toBe('chips');
    expect(g.opciones).toContain('buey');
    expect(htmlTaller).toMatch(/data-eleccion-valor="buey"[^>]*>.*🐂/);
  });

  test('5.14 pasar el carro a otra caravana parada: fila de chips', () => {
    const g = grupo(htmlTaller, 'data-mover-destino="car-1:1"');
    expect(g).toMatchObject({ forma: 'fila', valor: 'car-2', opciones: ['car-2'] });
  });

  test('5.14 el destino del viaje: fila por cercanía a la plaza, con la distancia', () => {
    const g = grupo(html, 'data-viaje-destino="car-1"');
    // una caravana sin encargo solo va a plazas de tu Facción: la de f-2 (as-lejos) no se ofrece
    expect(g).toMatchObject({ forma: 'fila', valor: 'as-cerca', opciones: ['as-cerca'] });
    expect(html).toContain('<small>a 50</small>');
  });

  test('5.14 sin otra plaza conocida no hay chips y se dice', () => {
    const solo = proyeccion({ asentamientosAvistados: [], asentamientosConocidos: [], caravanas: [caravana('car-1')] });
    const h = htmlCaravanas(solo, plaza as never, e);
    expect(h).not.toContain('data-viaje-destino');
    expect(h).toContain('El viaje solo va a otra plaza de tu Facción');
  });

  test('5.12 descargar: fichas de lo que lleva, con lo que lleva y cabe', () => {
    const g = grupo(html, 'data-descargar-recurso="car-1"');
    expect(g).toMatchObject({ forma: 'fichas', opciones: ['trigo'] });
    expect(html).toContain('<small>lleva 40 · cabe 900</small>');
  });

  test('5.12 la aparcada aquí: fichas de lo que hay en el carro y en el almacén', () => {
    const aparcada = caravana('car-9', { origenAsentamientoId: 'as-otra', estado: 'aparcada', contenido: { cobre: 5 } });
    const h = htmlCaravanas(proyeccion({ caravanas: [aparcada] }), plaza as never, e);
    const g = grupo(h, 'data-aparcada-recurso="car-9"');
    expect(g.forma).toBe('fichas');
    expect(g.opciones).toEqual(['cobre', 'trigo', 'madera']);
    expect(h).toContain('<small>carro 5 · almacén 0</small>');
  });
});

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
});

describe('plaza', () => {
  const ctx = (extra: object = {}) => ({ proyeccion: proyeccion(), asentamiento: plaza, resideAqui: true, escapar: e, refrescar: () => {}, cargo: null, ...extra }) as unknown as ContextoPlaza;

  test('trueque, borrador: «▲ Das» de entrada, con la tira solo de lo que hay y su cantidad, y los dos lados con su hueco «＋»', () => {
    const html = SUBPESTANA_TRUEQUES.html(ctx());
    const tira = [...html.matchAll(/data-trueque-recurso="(\w+)"/g)].map((m) => m[1]);
    expect(tira).toEqual(['madera', 'trigo']);
    expect(html).toMatch(/data-trueque-recurso="trigo"[^>]*>.*?<small>100<\/small>/s);
    expect(html).toContain('data-trueque-lado="A" aria-pressed="true"');
    expect(html.match(/class="trato-med vacia" data-trueque-lado="[AB]"/g)).toHaveLength(2);
    expect(html).toContain('data-trueque-proponer');
    expect(html.indexOf('value="as-cerca"')).toBeLessThan(html.indexOf('value="as-lejos"')); // de la más cercana a la más lejana
  });

  test('trueque: el blasón de la Facción dueña sale aunque solo esté en el directorio', () => {
    const sigilo = { formaId: 'f', campoId: 'c', emblemaId: 'e', colorPrimarioId: 'a', colorSecundarioId: 'b', colorEmblemaId: 'c', orlaId: 'o', colorOrlaId: 'd' };
    const html = SUBPESTANA_TRUEQUES.html(ctx({ proyeccion: proyeccion({ directorioFacciones: [{ id: 'f-2', nombre: 'Los Atridas', nivel: 1, sigilo }] }) }));
    const lejos = html.slice(html.indexOf('value="as-lejos"'));
    expect(lejos.slice(0, lejos.indexOf('</label>'))).toContain('ciudad-emblema');
  });

  test('trueque propuesto: solo el héroe que lo propuso ve «Retirar»; quien lo recibe, Aceptar y Rechazar', () => {
    const acuerdo = (id: string, a: string, b: string, estado = 'propuesto', propuestoPor = 'h') => ({ id, asentamientoAId: a, asentamientoBId: b, lineasA: [], lineasB: [], creadoEn: 0, expiraEn: 600_000, estado, propuestoPor });
    const p = proyeccion({ acuerdos: [acuerdo('t-1', 'as-1', 'as-cerca'), acuerdo('t-2', 'as-cerca', 'as-1'), acuerdo('t-3', 'as-1', 'as-cerca', 'retirado'), acuerdo('t-4', 'as-1', 'as-cerca', 'propuesto', 'h-otro')] });
    const html = SUBPESTANA_TRUEQUES.html(ctx({ proyeccion: p }));
    expect(html).toContain('data-trueque-retirar="t-1"');
    expect(html).not.toContain('data-trueque-retirar="t-2"');
    expect(html).toContain('data-trueque-aceptar="t-2"');
    expect(html).not.toContain('data-trueque-retirar="t-3"');
    expect(html).toContain('↩ retirado');
    // otro héroe de la plaza, aunque tenga el cargo, no lo ve
    expect(html).not.toContain('data-trueque-retirar="t-4"');
  });

  test('5.12 añadir a la reserva: fichas de los recursos que aún no están', () => {
    const g = grupo(htmlReservaRecursos(ctx()), 'data-reserva-anadir');
    expect(g.forma).toBe('fichas');
    expect(g.opciones).not.toContain('trigo');
    expect(g.opciones).toContain('cobre');
  });
});
