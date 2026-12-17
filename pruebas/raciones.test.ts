// Comida y logística v2.1 en el cliente (motor d08430c, contrato 0.45.0; cliente 0.248.0): la proyección de la comida de la plaza, la pieza de Nutrición
// con la medalla de la política, las cartas de raciones con su confirmación, cómo come la plaza, la despensa, los chips de estado, los avisos y el
// rechazo del enfriamiento. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import { AsentamientoSchema, PoblacionSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { plazaDeContrato } = await import('../src/motor/proyeccion');
const { traducirOrden } = await import('../src/motor/ordenes');
const { htmlPiezaNutricion, lineasDeEstado, htmlRaciones, cablearRaciones, htmlComoCome, htmlDespensa, ordenPoliticas } = await import('../src/ui/raciones');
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
    expect(html).toContain('data-nombre="Escasez grave · 52 %"');
    // el icono de grave es el cuenco vacío y agrietado, sin la raya suelta de antes
    expect(html).not.toContain('M9 8l6-3');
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

describe('las cartas de raciones', () => {
  test('el Gobernador con el plazo libre ve las cuatro, con la ración y lo que hace cada una', () => {
    const a = plaza();
    const html = htmlRaciones(proy(a, { cargos: ['gobernador@as-1'] }), a, e);
    for (const id of ['bonanza', 'normal', 'austeridad', 'racionamiento']) expect(html).toContain(`data-raciones="${id}"`);
    expect(html).toContain('110 %');
    expect(html).toContain('×1,25 si sobra');
    expect(html).toMatch(/data-raciones="austeridad"[^]*👪 ×0,5[^]*🍞 quieta[^]*💰 −10 %/);
    expect(html).toMatch(/data-raciones="racionamiento"[^]*no crece[^]*🍞 baja/);
    expect(html).toMatch(/data-raciones="normal" disabled/); // la activa no se vuelve a pulsar
  });

  test('en el plazo, el cargo solo ve la elegida con lo que falta; los demás, solo la elegida', () => {
    const a = plaza({ politica: 'austeridad', libreDesde: 2 * 3_600_000 });
    const cargo = htmlRaciones(proy(a, { cargos: ['tesorero@as-1'] }), a, e);
    expect(cargo).not.toContain('data-raciones="bonanza"');
    expect(cargo).toContain('Se podrá cambiar en');
    const otro = htmlRaciones(proy(a), a, e);
    expect(otro).toContain('data-raciones="austeridad"');
    expect(otro).not.toContain('Se podrá cambiar');
    expect(otro).toContain('Las eligen el Gobernador y el Tesorero.');
  });

  test('pulsar pide confirmar y «Elegir» manda la orden', async () => {
    const a = plaza();
    const p = proy(a, { cargos: ['gobernador@as-1'] });
    const clics = new Map<string, (ev?: unknown) => unknown>();
    const boton = (sel: string, dataset: Record<string, string>) => ({ dataset, disabled: false, addEventListener: (_: string, f: (ev?: unknown) => unknown) => clics.set(sel, f) });
    const carta = boton('carta', { raciones: 'austeridad' });
    const ok = boton('ok', { racionesOk: 'austeridad' });
    const raiz = { querySelectorAll: () => [carta], querySelector: (s: string) => (s.includes('ok') ? ok : null) } as unknown as ParentNode;
    let repintados = 0;
    const enviadas: unknown[] = [];
    cablearRaciones(raiz, a, async (tipo, params) => { enviadas.push([tipo, params]); return null; }, () => { repintados++; });
    clics.get('carta')!();
    expect(htmlRaciones(p, a, e)).toContain('No podrás cambiar las raciones durante');
    await clics.get('ok')!({ currentTarget: ok });
    expect(enviadas).toEqual([['elegirPoliticaAlimentaria', { asentamientoId: 'as-1', politica: 'austeridad' }]]);
    expect(repintados).toBe(2);
    expect(htmlRaciones(p, a, e)).not.toContain('raciones-confirma');
  });
});

describe('cómo come la plaza y la despensa', () => {
  test('la aguja va en la cobertura media y el tramo sale solo si recorta', () => {
    const html = htmlComoCome(plaza({ estado: 'leve', coberturaMedia: 0.85, tramoDesde: 40, talleres: 0.9, recaudacion: 0.9 }, { nutricionPoblacion: 55 }), e);
    expect(html).toContain('Escasez leve · 85 %');
    expect(html).toContain('Desnutrida (nutrición 55)');
    expect(html).toContain('Talleres −10 % · recaudación −10 %');
    expect(htmlComoCome(plaza(), e)).not.toContain('cobertura-tramo');
  });

  test('un hueco por bien: lo que hay, lo que se come y cuánto dura; lo vacío y lo pausado, aparte', () => {
    const a = plaza({}, {
      almacen: { trigo: { cantidad: 412, capacidad: 800 }, pan: { cantidad: 38, capacidad: 800 }, cerveza: { cantidad: 24, capacidad: 800 } },
      comidaPoblacion: { trigo: 2, pan: 1.4 }, comidaGuarnicion: { trigo: 0.1 }, consumoPausado: ['cerveza'], saciedad: 1.15,
      guarnicion: [{ tropaId: 'milicia', cantidad: 120, heroeId: 'heroe-2' }],
    });
    const html = htmlDespensa(a, e);
    expect(html).toContain('come 2,1/min');
    expect(html).toContain('⏳ 3 h 16 min');
    expect(html).toContain('despensa-dura poco">⏳ 27 min');
    expect(html).toMatch(/despensa-hueco vacio" title="Queso: no hay"/);
    expect(html).toContain('PAUSA');
    expect(html).toContain('×1,15');
    expect(html).toContain('La guarnición (120 soldados)');
    expect(htmlDespensa(plaza(), e)).toBe('');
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
