// Comida y logística v2.1 en el cliente (motor d08430c, contrato 0.45.0; cliente 0.248.0): la proyección de la comida de la plaza, la pieza de Nutrición
// con la medalla de la política, la ventana «La comida» (la mesa y las raciones, con su confirmación), los chips de estado, los avisos y el
// rechazo del enfriamiento. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import { AsentamientoSchema, PoblacionSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { plazaDeContrato } = await import('../src/motor/proyeccion');
const { traducirOrden } = await import('../src/motor/ordenes');
const { htmlPiezaNutricion, lineasDeEstado, ordenPoliticas } = await import('../src/ui/raciones');
const { cablearRaciones, htmlMesa, htmlRaciones } = await import('../src/ui/panelComida');
const { estadosActivos } = await import('../src/ui/estados');
const { procesar, historialDeAvisos } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');

// los datos del motor se cargan una vez (bloqueDeDatos los pide la primera vez y avisa al llegar)
await new Promise<void>((listo) => { if (api.bloqueDeDatos('ESTADO_ALIMENTARIO', listo)) listo(); });

const e = (t: string): string => t;
type Comida = NonNullable<Asentamiento['comida']>;
const COMIDA: Comida = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };

const plaza = (c: Partial<Comida> = {}, x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, posicion: { x: 5, y: 5 }, edificios: [], heroesFundadoresIds: [], casasCompradas: ['heroe-1'], nutricionPoblacion: 92, comida: { ...COMIDA, ...c }, ...x }) as Asentamiento;

/** heroe-1 dentro de `a`, residente, con esos cargos. */
const proy = (a: Asentamiento, o: { cargos?: string[]; instante?: number } = {}): ProyeccionJugador =>
  ({
    heroeId: 'heroe-1', faccionId: 'f-1', instante: o.instante ?? 0,
    heroe: { id: 'heroe-1', residenciaId: a.id, ubicacion: { tipo: 'asentamiento', asentamientoId: a.id }, escuadrones: [] },
    facciones: [{ id: 'f-1', nombre: 'Casa', miembros: [{ heroeId: 'heroe-1', cargos: o.cargos ?? [], participacion: 0 }] }],
    ejercitos: [], asentamientos: [a], plazasPropias: [a], asentamientosAvistados: [], asentamientosConocidos: [], campamentosMercenarios: [],
  }) as unknown as ProyeccionJugador;

describe('el contrato 0.45.0', () => {
  test('la comida de la plaza llega a la proyección en tanto por uno y puntos de nutrición', () => {
    const pb = create(AsentamientoSchema, {
      id: 'as-1', politicaAlimentaria: 'austeridad', politicaAlimentariaLibreDesdeMs: 3_600_000n, estadoAlimentario: 'leve',
      coberturaInstantanea: 850_000n, coberturaMedia: 860_000n, tramoNutricionDesde: 40_000n, mortalidadActiva: false, umbralRecuperacion: 40_000n,
      bonusBonanza: 1_000_000n, multiplicadorCrecimiento: 500_000n, multiplicadorTalleres: 900_000n, multiplicadorRecaudacion: 810_000n,
      poblacion: create(PoblacionSchema, { enRecuperacion: true }),
    });
    const c = plazaDeContrato(pb, 0).asentamiento.comida!;
    expect(c).toMatchObject({ politica: 'austeridad', estado: 'leve', coberturaInstantanea: 0.85, coberturaMedia: 0.86, tramoDesde: 40, umbralRecuperacion: 40, enRecuperacion: true, crecimiento: 0.5, talleres: 0.9, recaudacion: 0.81 });
    expect(c.libreDesde).toBeGreaterThan(0);
    expect(plazaDeContrato(create(AsentamientoSchema, { id: 'as-1' }), 0).asentamiento.comida).toBeUndefined();
  });

  test('elegirPoliticaAlimentaria se traduce a la orden 233', () => {
    expect(traducirOrden('elegirPoliticaAlimentaria', { asentamientoId: 'as-1', politica: 'bonanza' })).toEqual({ case: 'elegirPoliticaAlimentaria', value: { asentamientoId: 'as-1', politica: 'bonanza' } });
  });

  test('las políticas van en el orden del motor, el del número del evento', () => {
    expect(ordenPoliticas()).toEqual(['bonanza', 'normal', 'austeridad', 'racionamiento']);
  });
});

describe('la pieza de Nutrición', () => {
  test('lleva el color y el icono del estado, la flecha y, con Normal, sin medalla', () => {
    const html = htmlPiezaNutricion(plaza(), e, []);
    expect(html).toContain('nutricion estado-bien');
    expect(html).not.toContain('raciones-medalla');
  });

  test('la barra no lleva número, tiene los cortes de los estados y el marcador donde está la plaza', () => {
    const html = htmlPiezaNutricion(plaza(), e, []);
    expect(html).toContain('<svg class="nutricion-barra"');
    expect(html).not.toMatch(/<\/svg>\s*92/);
    expect(html.match(/fill="url\(#nut-v\)"/g)).toHaveLength(4);
    // come el 100 % sobre la escala de 0 a 110 % en 132 px: el marcador (triángulo) arranca a 120 − 5
    expect(html).toContain('M115 0 H125 L120 10 Z');
    expect(html.match(/<rect x="[\d.]+" y="6" width="[\d.]+" height="20" fill="#/g)).toHaveLength(4);
  });

  test('con escasez grave, la barra de arriba dice lo mismo que el Estado aunque la nutrición siga alta', () => {
    // la captura de Víctor (17-12): «Escasez grave · 52 %» en el Estado, con la nutrición aún en 92
    const html = htmlPiezaNutricion(plaza({ estado: 'grave', coberturaMedia: 0.52 }, { nutricionPoblacion: 92 }), e, []);
    // 52 % de 110 % sobre 132 px = 62,4: el marcador va ahí, no al final
    expect(html).toContain('M57.4 0 H67.4 L62.4 10 Z');
    // llenado solo de grave y hambruna, con sus colores
    expect(html.match(/<rect x="[\d.]+" y="6" width="[\d.]+" height="20" fill="(#[0-9a-f]+)"/g)?.map((r) => r.slice(-8, -1))).toEqual(['#d9792e', '#c8402f']);
    expect(html).toContain('nutricion estado-grave');
    // el letrero ya no dice «Nutrición: 92 de 100», sino lo mismo que la aguja del Estado
    expect(html).toContain('data-nombre="Escasez grave · 52 %"');
  });

  test('con la medalla a la derecha de la barra', () => {
    const html = htmlPiezaNutricion(plaza({ politica: 'bonanza', enRecuperacion: true, umbralRecuperacion: 40 }), e, []);
    expect(html.indexOf('raciones-medalla')).toBeGreaterThan(html.indexOf('nutricion-barra'));
  });

  test('con otra política sale su medalla; con mortalidad, late', () => {
    const html = htmlPiezaNutricion(plaza({ politica: 'racionamiento', estado: 'hambruna', mortalidad: true, enRecuperacion: true }, { nutricionPoblacion: 0 }), e, []);
    expect(html).toContain('Raciones: Racionamiento');
    expect(html).toContain(' muere');
  });

  test('el letrero dice el estado, lo que recorta y la política', () => {
    const l = lineasDeEstado(plaza({ politica: 'austeridad', estado: 'leve', coberturaMedia: 0.85, coberturaInstantanea: 0.85, tramoDesde: 40, crecimiento: 0.5, talleres: 0.9, recaudacion: 0.81 }));
    expect(l[0]).toBe('Escasez leve: come el 85 % de lo que necesita (último minuto: 85 %).');
    expect(l).toContain('La población crece ×0,5.');
    expect(l).toContain('Desnutrida: talleres −10 %.');
    expect(l).toContain('Recaudación −19 % (con Austeridad).');
    expect(l).toContain('Raciones: Austeridad.');
  });

  test('sin los datos de comida, no hay pieza', () => {
    expect(htmlPiezaNutricion(plaza({}, { comida: undefined }), e, [])).toBe('');
  });
});

/** `heroe-1`, dentro de `a` y con esos cargos. */
const ventana = (a: Asentamiento, cargos: string[] = [], x: Parameters<typeof contextoDe>[2] = {}) => contextoDe(a, proy(a, { cargos }), x);
const carta = (html: string, id: string): string => texto(html.match(new RegExp(`data-racion="${id}"[^]*?</button>`))?.[0].replace(/^[^>]*>/, '') ?? '');

describe('las raciones', () => {
  test('el Gobernador con el plazo libre ve las cuatro, de más a menos, con la ración y lo que hace cada una', () => {
    const { html } = htmlRaciones(ventana(plaza(), ['gobernador@as-1']));
    expect([...html.matchAll(/data-racion="([^"]+)"/g)].map((m) => m[1])).toEqual(['bonanza', 'normal', 'austeridad', 'racionamiento']);
    expect(carta(html, 'bonanza')).toContain('110 de cada 100 La gente crece ×1,25 si sobra comida');
    expect(carta(html, 'austeridad')).toBe('Austeridad 85 de cada 100 Se gasta un 15 % menos La gente crece ×0,5 Impuestos −10 %');
    expect(carta(html, 'racionamiento')).toContain('La gente no crece La salud baja');
    expect(html).toMatch(/data-racion="normal" aria-pressed="true" disabled/); // la activa no se vuelve a pulsar
  });

  test('en el plazo no se puede tocar ninguna y dice lo que falta; quien no tiene cargo, solo ve la elegida', () => {
    const a = plaza({ politica: 'austeridad', libreDesde: 2 * 3_600_000 });
    const cargo = htmlRaciones(ventana(a, ['tesorero@as-1'])).html;
    expect(cargo).not.toMatch(/aria-pressed="\w+">/);
    expect(cargo).toContain('Se puede volver a cambiar en');
    const otro = htmlRaciones(ventana(a)).html;
    expect([...otro.matchAll(/data-racion="([^"]+)"/g)].map((m) => m[1])).toEqual(['austeridad']);
    expect(otro).toContain('Las eligen el Gobernador y el Tesorero');
  });

  test('pulsar pide confirmar y «Poner» manda la orden', async () => {
    const { cuerpo, tocar } = botones(), enviadas: unknown[] = [];
    const c = ventana(plaza(), ['gobernador@as-1'], { cuerpo, ejecutar: async (tipo, params) => { enviadas.push([tipo, params]); return null; } });
    cablearRaciones(c);
    expect(htmlRaciones(c).pie).toBeUndefined();
    tocar('data-racion', 'austeridad');
    expect(texto(htmlRaciones(c).pie!)).toMatch(/^Poner Austeridad Volver No se podrá cambiar en/);
    await tocar('data-racion-si');
    expect(enviadas).toEqual([['elegirPoliticaAlimentaria', { asentamientoId: 'as-1', politica: 'austeridad' }]]);
  });
});

describe('la mesa', () => {
  test('cuántos comen y, si la salud recorta, lo que se pierde', () => {
    const h = texto(htmlMesa(ventana(plaza({ estado: 'leve', coberturaMedia: 0.85, coberturaInstantanea: 0.85, tramoDesde: 40, talleres: 0.9, recaudacion: 0.9 }, { nutricionPoblacion: 55 }))).html);
    expect(h).toContain('85 de cada 100 comen lo que necesitan.');
    expect(h).toContain('Desnutrida: 55 de 100. Los talleres dan −10 %. Los impuestos, −10 %.');
    expect(texto(htmlMesa(ventana(plaza())).html)).toContain('Trabaja y paga entero.');
  });

  test('un plato por alimento: cuánto dura, lo que no hay y lo guardado; la guarnición come aparte', () => {
    const a = plaza({}, {
      almacen: { trigo: { cantidad: 412, capacidad: 800 }, pan: { cantidad: 38, capacidad: 800 }, cerveza: { cantidad: 24, capacidad: 800 } },
      comidaPoblacion: { trigo: 2, pan: 1.4 }, comidaGuarnicion: { trigo: 0.1 }, consumoPausado: ['cerveza'], saciedad: 1.15,
      guarnicion: [{ tropaId: 'milicia', cantidad: 120, heroeId: 'heroe-2' }],
    });
    const { html } = htmlMesa(ventana(a)), plato = (r: string): string => texto(html.match(new RegExp(`data-plato="${r}"[^]*?</button>`))![0].replace(/^[^>]*>/, ''));
    expect(['trigo', 'pan', 'queso', 'cerveza'].map(plato)).toEqual(['Trigo Dura 3 h 16 min', 'Pan Dura 27 min', 'Queso No hay', 'Cerveza Guardado']);
    expect(html).toContain('Hay 412. Se comen 2,1 por minuto.');
    expect(texto(html)).toContain('La guarnición come después 120 soldados');
  });
});

describe('chips, avisos y rechazos', () => {
  test('los chips salen del estado, la mortalidad y la recuperación del motor', () => {
    const a = plaza({ estado: 'hambruna', coberturaMedia: 0.2, crecimiento: 0, mortalidad: true, enRecuperacion: true }, { nutricionPoblacion: 0 });
    const chips = estadosActivos(proy(a)).map((x) => x.nombre);
    expect(chips).toEqual(['Hambruna', 'Mueren de hambre', 'Recuperándose (0/40)']);
    expect(estadosActivos(proy(plaza()))).toEqual([]);
  });

  test('cambian las raciones y muere gente: dos avisos', () => {
    estadoCliente.proyeccionUltima = proy(plaza());
    procesar({ codigo: 'consumo.politica_alimentaria', mensaje: '', version: 7, asentamientoId: 'as-1', payload: { politica: 2 } }, 'heroe-1', 'historico');
    procesar({ codigo: 'poblacion.hambruna', mensaje: '', version: 8, asentamientoId: 'as-1', payload: { pesants: 3, artesanos: 1, nobleza: 0 } }, 'heroe-1', 'historico');
    expect(historialDeAvisos().map((x) => x.texto)).toEqual(expect.arrayContaining(['Cambian las raciones de Tebas: Austeridad.', 'Mueren de hambre en Tebas: 3 campesinos y 1 artesano.']));
  });
});
