// Orden público fase 2 (0.261.19, contrato 0.66.0): los campamentos de descontento (su origen llega al cliente, la bandera negra del mapa, la carta «Qué está pasando»,
// la fila del factor, «sin incidentes sería» y sus avisos), el saqueo de caravanas (avisos de robo y de rechazo, «🛡 N min» en la flota) y la causa «por bandidos» que ya no existe.
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, CampamentoBandido, OrdenPublico } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { OrigenCampamento } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

const BLOQUE = {
  deterioroPorMinuto: 0.1, recuperacionPorMinuto: 0.05, politicas: {},
  estados: [
    { id: 'prosperidad', desde: 80 }, { id: 'estabilidad', desde: 50 }, { id: 'normalidad', desde: 20 }, { id: 'tension', desde: -10 }, { id: 'descontento', desde: -40 },
    { id: 'insurgencia', desde: -70 }, { id: 'rebelion', desde: -99.999 }, { id: 'colapso', desde: -100 },
  ],
  descontento: { tramos: [{ desde: -10, tope: 0 }, { desde: -25, tope: 1 }, { desde: -40, tope: 2 }, { desde: -70, tope: 4 }, { desde: -100, tope: 6 }], puntosPorCampamento: -5, puntosMaximo: -30 },
};
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ ...datos, documentos: { ...datos.documentos, Orden_Publico: { ORDEN_PUBLICO: BLOQUE } } }) })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v), removeItem: (k: string) => void almacenamiento.delete(k) });

const { bloqueDeDatos, catalogoDeCaravanas } = await import('../src/apiCliente');
const { Almacen } = await import('../src/contrato/almacen');
const { proyectar } = await import('../src/motor/proyeccion');
const { campamentosDeDescontento, filasDeOrden, elegirPestanaOrden, htmlPestanaOrden, topeDeDescontento } = await import('../src/ui/ordenPublico');
// la ventana del Orden abre en Resumen; «Qué está pasando» es su tercera pestaña
afterEach(() => elegirPestanaOrden('resumen'));
const { historialDeAvisos, procesar, textoDeSaqueo } = await import('../src/ui/avisos');
const { htmlCaravanas } = await import('../src/ui/panelMercado');
const { estadoCliente } = await import('../src/ui/estadoCliente');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); });
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const e = (s: string): string => s;
const orden = (o: Partial<OrdenPublico>): OrdenPublico => ({
  efectivo: -28, hacia: -35, sinTopeDeComida: -35, sinIncidentes: -25, estado: 'descontento', factores: [], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 0.95, factorDemografico: 0.9, ...o,
});
const plaza = (o: Partial<OrdenPublico>): Asentamiento => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f', nivel: 3, edificios: [], ordenPublico: orden(o) }) as Asentamiento;
const camp = (id: string, origen: CampamentoBandido['origen'], asentamientoId: string | undefined, nivel: 1 | 2 | 3 = 2): CampamentoBandido => ({ id, posicion: { x: 30, y: 40 }, poder: 10, nivel, asentamientoId, origen });

describe('el contrato llega al cliente', () => {
  test('el origen del campamento y la protección de la caravana pasan a la proyección', () => {
    const almacen = new Almacen();
    const foto = (tipo: AmbitoTipo, id: string, entidades: unknown[]) => almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo, id }, version: 1n, entidades } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
    foto(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'V', faccionId: 'f-1' } } }]);
    foto(AmbitoTipo.AMBITO_VISTA, 'heroe-1', [
      { cuerpo: { case: 'campamentoBandidos', value: { id: 'band-1', nivel: 1, origen: OrigenCampamento.ORIGEN_DESCONTENTO, asentamientoId: 'as-1' } } },
      { cuerpo: { case: 'campamentoBandidos', value: { id: 'band-2', nivel: 1, origen: OrigenCampamento.ORIGEN_FUNDACIONAL, asentamientoId: 'as-1' } } },
      { cuerpo: { case: 'campamentoBandidos', value: { id: 'band-3', nivel: 2 } } },
    ]);
    foto(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [
      { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'V', faccionId: 'f-1' } } },
      { cuerpo: { case: 'caravana', value: { id: 'car-1', origenAsentamientoId: 'as-1', protegidaHastaMs: 5_000n } } },
    ]);
    const p = proyectar({ almacen, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
    expect(p.campamentosBandidos.map((c) => [c.id, c.origen])).toEqual([['band-1', 'descontento'], ['band-2', 'fundacional'], ['band-3', 'exterior']]);
    expect(p.caravanas.find((c) => c.id === 'car-1')?.protegidaHasta).toBeGreaterThan(0);
  });
});

describe('Orden: «Qué está pasando»', () => {
  test('solo cuentan los de descontento de esa plaza', () => {
    const todos = [camp('band-1', 'descontento', 'as-1'), camp('band-2', 'fundacional', 'as-1'), camp('band-3', 'exterior', 'as-1'), camp('band-4', 'descontento', 'as-2')];
    expect(campamentosDeDescontento(todos, plaza({})).map((c) => c.id)).toEqual(['band-1']);
  });

  test('cuántos admite el orden de ahora y desde dónde admite más', () => {
    const r = BLOQUE;
    expect(topeDeDescontento(orden({ efectivo: -5 }), r)).toEqual({ tope: 0, siguiente: { debajoDe: -10, tope: 1 } });
    expect(topeDeDescontento(orden({ efectivo: -28 }), r)).toEqual({ tope: 2, siguiente: { debajoDe: -40, tope: 4 } });
    expect(topeDeDescontento(orden({ efectivo: -45 }), r)).toEqual({ tope: 4, siguiente: { debajoDe: -70, tope: 6 } });
    expect(topeDeDescontento(orden({ efectivo: -100 }), r)).toEqual({ tope: 6 });
  });

  test('la carta lleva una ficha por campamento con su nivel y «Ver en el mapa», y cuántos caben', () => {
    elegirPestanaOrden('pasa');
    const a = plaza({ efectivo: -45 });
    const h = htmlPestanaOrden(a, e, [camp('band-1', 'descontento', 'as-1', 2), camp('band-5', 'descontento', 'as-1', 3)]);
    expect(h).toContain('Qué está pasando');
    expect(h).toContain('<b>2 de 4</b>');
    expect(h).toContain('nivel 3');
    expect(h).toContain('data-orden-ir="mapa:band-5"');
    expect(h).toContain('Con el orden por debajo de −70 se admiten hasta 6.');
  });

  test('sin campamentos ni incidentes: «Todo en orden», sin cuentas ni fichas y sin la palabra «objetivo»', () => {
    elegirPestanaOrden('pasa');
    const h = htmlPestanaOrden(plaza({ efectivo: -5, hacia: -5, sinIncidentes: -5, estado: 'tension' }), e);
    expect(h).toContain('<b>Todo en orden</b>');
    expect(h).not.toContain(' de 0</b>');
    expect(h).not.toContain('ord-camp"');
    expect(h.toLowerCase()).not.toContain('objetivo');
  });

  test('la fila «Campamentos de descontento» sale del factor y lleva al mapa si hay uno a la vista', () => {
    const a = plaza({ factores: [{ id: 'campamentos', puntos: -10 }] });
    const fila = filasDeOrden(a, [camp('band-1', 'descontento', 'as-1')]).find((f) => f.id === 'campamentos')!;
    expect([fila.nombre, fila.puntos, fila.detalle, fila.ir]).toEqual(['Campamentos de descontento', -10, '−5 cada uno, hasta −30', ['mapa:band-1', 'Ver en el mapa']]);
    expect(filasDeOrden(a).find((f) => f.id === 'campamentos')!.ir).toBeUndefined();
  });

  test('«sin incidentes sería X» solo cuando hay incidentes', () => {
    expect(htmlPestanaOrden(plaza({ hacia: -35, sinIncidentes: -25 }), e)).toContain('sin incidentes sería <b>−25</b>');
    expect(htmlPestanaOrden(plaza({ hacia: -35, sinIncidentes: -35 }), e)).not.toContain('sin incidentes');
  });
});

describe('avisos del campamento de descontento', () => {
  const dentro = (campamentos: CampamentoBandido[]): void => {
    estadoCliente.proyeccionUltima = { heroeId: 'h', heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' } }, asentamientos: [{ id: 'as-1', nombre: 'Micenas', cargos: {} }], plazasPropias: [], asentamientosAvistados: [], campamentosBandidos: campamentos, caravanas: [] } as never;
  };
  const hecho = (codigo: string, campamentoId: string, version: number, asentamientoId = 'as-1') => procesar({ codigo, mensaje: '', version, asentamientoId, payload: { campamentoId, nivel: 2, x: 30_000, y: 40_000 } }, 'h', 'recuperado');

  test('aparece uno de descontento: avisa con «Ver en el mapa»; los fundacionales y los exteriores, no', () => {
    dentro([camp('band-1', 'descontento', 'as-1'), camp('band-2', 'fundacional', 'as-1'), camp('band-3', 'exterior', 'as-1')]);
    const antes = historialDeAvisos().length;
    hecho('bandidos.campamento_aparece', 'band-1', 101);
    hecho('bandidos.campamento_aparece', 'band-2', 102);
    hecho('bandidos.campamento_aparece', 'band-3', 103);
    const nuevos = historialDeAvisos().slice(0, historialDeAvisos().length - antes);
    expect(nuevos.map((x) => x.texto)).toEqual(['Aparece un campamento de descontento junto a Micenas.']);
    expect(nuevos[0]).toMatchObject({ categoria: 'orden', titulo: 'Orden público', urgente: false, punto: { x: 30, y: 40 } });
  });

  test('se dispersa uno que se vio de descontento: avisa sin punto; uno que no se vio, no', () => {
    dentro([]);
    const antes = historialDeAvisos().length;
    hecho('bandidos.campamento_disperso', 'band-1', 104);
    hecho('bandidos.campamento_disperso', 'band-2', 105);
    const nuevos = historialDeAvisos().slice(0, historialDeAvisos().length - antes);
    expect(nuevos.map((x) => x.texto)).toEqual(['Se dispersa un campamento de descontento junto a Micenas.']);
    expect(nuevos[0]!.punto).toBeUndefined();
  });

  test('solo si estás dentro de la plaza o tienes cargo en ella', () => {
    dentro([camp('band-9', 'descontento', 'as-7')]);
    const antes = historialDeAvisos().length;
    hecho('bandidos.campamento_aparece', 'band-9', 106, 'as-7');
    expect(historialDeAvisos().length).toBe(antes);
  });
});

describe('saqueo', () => {
  test('robo: nombre, porcentaje, lo robado y que sigue; urgente y con sitio para el mapa', () => {
    estadoCliente.proyeccionUltima = { heroeId: 'h', caravanas: [{ id: 'car-3', nombre: 'Eretria' }] } as never;
    const p = { caravanaId: 'car-3', campamentoId: 'band-1', nivel: 2, porcentaje: 250_000, robado: 125_500, directo: 0, bajasEscolta: 2, x: 10_000, y: 20_000 };
    expect(textoDeSaqueo('bandidos.caravana_saqueada', p)).toBe('Los bandidos saquean Eretria y se llevan el 25 % de la carga (125.5); caen 2 de su escolta. Sigue su camino.');
    expect(textoDeSaqueo('bandidos.caravana_saqueada', { ...p, directo: 1, bajasEscolta: 0 })).toContain('sin escolta que la defienda');
    const antes = historialDeAvisos().length;
    procesar({ codigo: 'bandidos.caravana_saqueada', mensaje: '', version: 201, payload: p }, 'h', 'recuperado');
    const aviso = historialDeAvisos()[0]!;
    expect(historialDeAvisos().length).toBe(antes + 1);
    expect(aviso).toMatchObject({ titulo: 'Saqueo', urgente: true, punto: { x: 10, y: 20 } });
  });

  test('rechazo: la escolta rechaza el asalto y cae el campamento', () => {
    estadoCliente.proyeccionUltima = { heroeId: 'h', caravanas: [{ id: 'car-3', nombre: 'Eretria' }] } as never;
    expect(textoDeSaqueo('bandidos.saqueo_rechazado', { caravanaId: 'car-3', nivel: 3, poderBandido: 50, defensa: 80, bajasEscolta: 0 })).toBe('La escolta de Eretria rechaza el asalto del campamento de nivel 3 y el campamento cae.');
    expect(textoDeSaqueo('bandidos.saqueo_rechazado', { caravanaId: 'car-9', nivel: 1, bajasEscolta: 4 })).toBe('La escolta de Una caravana rechaza el asalto del campamento de nivel 1 y el campamento cae; caen 4 de su escolta.');
  });

  test('tras la batalla de saqueo: los carros que destruyen los bandidos, sin porcentaje', () => {
    estadoCliente.proyeccionUltima = { heroeId: 'h', caravanas: [{ id: 'car-3', nombre: 'Eretria' }] } as never;
    expect(textoDeSaqueo('bandidos.caravana_saqueada', { caravanaId: 'car-3', nivel: 2, carrosPerdidos: 2, bajasEscolta: 3 })).toBe('Los bandidos saquean Eretria y destruyen 2 carros; caen 3 de su escolta.');
    expect(textoDeSaqueo('bandidos.caravana_saqueada', { caravanaId: 'car-3', nivel: 2, carrosPerdidos: 0, bajasEscolta: 0 })).toBe('Los bandidos saquean Eretria.');
    expect(textoDeSaqueo('bandidos.saqueo_rechazado', { caravanaId: 'car-3', nivel: 2, carrosPerdidos: 1, bajasEscolta: 0 })).toBe('La escolta de Eretria rechaza el asalto del campamento de nivel 2 y el campamento cae, aunque pierde un carro.');
  });
});

describe('flota', () => {
  const a = { id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 0, y: 0 }, nivel: 3, casasCompradas: ['h'], edificios: [{ tipo: 'mercado', estado: 'activo', nivelInterno: 1 }], almacen: {}, cargos: { tesoreroId: 'h' } };
  const caravana = (extra: object) => ({ id: 'car-1', nombre: 'Eretria', origenAsentamientoId: 'as-1', tipo: 'comercial', estado: 'disponible', posicionActual: { x: 0, y: 0 }, carros: [], ...extra });
  const proyeccion = (caravanas: object[]) => ({ heroeId: 'h', faccionId: 'f-1', instante: 1_000_000, facciones: [], acuerdos: [], pueblos: [], ejercitos: [], heroesVisibles: [], heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] }, asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], caravanas }) as never;

  test('la caravana protegida lleva «🛡» con lo que le queda; la que no, nada', () => {
    const h = htmlCaravanas(proyeccion([caravana({ protegidaHasta: 1_000_000 + 42 * 60_000 })]), a as never, e);
    expect(h).toContain('flota-protegida');
    expect(h).toMatch(/🛡 \d+ ?(min|s|h)/);
    expect(htmlCaravanas(proyeccion([caravana({ protegidaHasta: 999_000 })]), a as never, e)).not.toContain('flota-protegida');
    expect(htmlCaravanas(proyeccion([caravana({})]), a as never, e)).not.toContain('flota-protegida');
  });
});
