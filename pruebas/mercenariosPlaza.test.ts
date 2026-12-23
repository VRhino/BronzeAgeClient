// Los mercenarios de la ciudad: sus contratos salen de `Asentamiento.contratos`; «A sueldo» enseña solo lo que ese jugador puede mandarles hoy, y la hoguera, a quién puede contratar y con qué paga.
import { create } from '@bufbuild/protobuf';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { ContratoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import * as pb from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import type { Asentamiento, ContratoMercenario } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';
import { contextoDe, enUso, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
vi.mock('../src/ui/dialogo', () => ({ confirmar: async () => true }));
const { actividadDeMercenario, mercenariosQuePidenAtencion, objetivosPropios, porCercania } = await import('../src/ui/mercenarios');
const { cablearSueldo, htmlSueldo } = await import('../src/ui/mercenariosSueldo');
const { htmlLoQueDecides } = await import('../src/ui/mercenarioDecide');
const { cablearHoguera, htmlHoguera } = await import('../src/ui/mercenariosHoguera');

const DIA = 86_400_000;
const AHORA = 10 * DIA;
const contrato = (id: string, extra: Partial<ContratoMercenario> = {}): ContratoMercenario =>
  ({ mercenarioId: id, faccionId: 'f', asentamientoId: 'as-1', trabajo: 'temporal', firmadoPorId: 'heroe-9', puestoFirma: 'rey', campamentoBaseId: 'camp-1', renombre: 0, unido: false, ...extra }) as ContratoMercenario;
const plaza = (contratos?: ContratoMercenario[]): Asentamiento => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f', posicion: { x: 0, y: 0 }, contratos }) as unknown as Asentamiento;
const orden = (tipo: string, campo: string, id: string) => ({ tipo, objetivo: { campo, id }, dadaPorId: 'heroe-9', unido: false }) as never;

/** `cargos`: los del jugador en su Facción; `reside`: la plaza donde reside. */
interface Quien { cargos?: string[]; reyId?: string; reside?: string; p?: object; heroe?: object; a?: object }
const REY: Quien = { reyId: 'h' };
const de = (contratos: ContratoMercenario[], { cargos = [], reyId = 'heroe-9', reside = 'as-1', p = {}, heroe = {}, a = {} }: Quien = {}): ContextoPlaza => contextoDe({ contratos, ...a } as never, {
  instante: AHORA, relaciones: [], convocatorias: [], campamentosMercenarios: [{ id: 'camp-1', posicion: { x: 30, y: 40 }, residentesIds: [] }],
  facciones: [{ id: 'f', nombre: 'Uno', nivel: 1, reyId, miembros: [{ heroeId: 'h', residenciaId: reside, cargos, participacion: 0 }] }], ...p, heroe: { monedas: 0, sequito: [], ...heroe },
} as never);

describe('proyección', () => {
  test('los contratos de la plaza salen de Asentamiento.contratos, con su retención', () => {
    const a = plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', contratos: [create(ContratoSchema, { mercenarioId: 'heroe-5', asentamientoId: 'as-1', trabajo: 'permanente', retenidoHastaMs: 5n })] }), 0).asentamiento;
    expect(a.contratos?.map((c) => [c.mercenarioId, c.asentamientoId, c.trabajo])).toEqual([['heroe-5', 'as-1', 'permanente']]);
    expect(a.contratos![0]!.retenidoHasta).toBeGreaterThan(0);
  });
  test('una plaza sin mercenarios no trae contratos', () => {
    expect(plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1' }), 0).asentamiento.contratos).toBeUndefined();
  });
});

describe('A sueldo: solo lo que puedes mandar', () => {
  /** La ficha de `heroe-5`, abierta. */
  const ficha = async (extra: Partial<ContratoMercenario>, x?: Quien) => { const c = de([contrato('heroe-5', { venceEn: AHORA + 2 * DIA, plazoDias: 3, ...extra })], x), f = { c, ...enUso(htmlSueldo, cablearSueldo, c) }; if (!f.ve().includes('bp-fc')) await f.toca('data-su-mira', 'heroe-5'); return f; };
  const GOB: Quien = { cargos: ['gobernador@as-1'] }, OTRO_GOB: Quien = { cargos: ['gobernador@as-2'] };
  const BANDIDOS = { campamentosBandidos: [{ id: 'band-2', nivel: 2, posicion: { x: 90, y: 0 } }, { id: 'band-1', nivel: 1, posicion: { x: 50, y: 0 } }] };

  test('un ciudadano sin cargo lo ve, pero ni lo despide ni le manda', async () => {
    const h = (await ficha({}, { p: BANDIDOS })).ve();
    expect(texto(h)).toContain('Le quedan 2 d de 3 días');
    expect(h).not.toMatch(/data-su-(echa|haz|fin|vuelve)/);
  });
  test('el Gobernador de la ciudad lo despide y lo manda contra los bandidos; el de otra, no', async () => {
    expect((await ficha({}, { ...GOB, p: BANDIDOS })).ve()).toMatch(/data-su-haz="atacar"[\s\S]*data-su-echa/);
    expect((await ficha({}, { ...OTRO_GOB, p: BANDIDOS })).ve()).not.toMatch(/data-su-(echa|haz)/);
  });
  test('ceder y mudar, solo a uno fijo y solo el Rey o el Embajador', async () => {
    const dos = { p: { asentamientos: [plaza(), { id: 'as-2', nombre: 'Argos', faccionId: 'f', posicion: { x: 9, y: 9 } }] } }, fijo = { trabajo: 'permanente', venceEn: undefined } as const;
    expect((await ficha(fijo, { ...REY, ...dos })).ve()).toMatch(/data-su-haz="ceder"[\s\S]*data-su-haz="mudar"/);
    expect((await ficha({}, { ...REY, ...dos })).ve()).not.toMatch(/data-su-haz="(ceder|mudar)"/);
    expect((await ficha(fijo, { ...GOB, ...dos })).ve()).not.toMatch(/data-su-haz="(ceder|mudar)"/);
    const f = await ficha(fijo, { ...REY, ...dos });
    await f.toca('data-su-haz', 'mudar');
    await f.toca('data-su-muda', 'as-2');
    expect(f.c.ejecutar).toHaveBeenCalledWith('mudarMercenario', { mercenarioId: 'heroe-5', asentamientoId: 'as-2' });
  });
  test('un cedido solo obedece a su comandante; el Rey lo hace volver', async () => {
    const f = await ficha({ trabajo: 'permanente', venceEn: undefined, comandanteId: 'heroe-7' }, { ...REY, p: { ...BANDIDOS, nombresDeCompaneros: { 'heroe-7': 'Danae' } } });
    expect(f.ve()).not.toMatch(/data-su-(haz|fin)/);
    expect(texto(f.ve())).toContain('Solo le manda Danae.');
    await f.toca('data-su-vuelve');
    expect(f.c.ejecutar).toHaveBeenCalledWith('acabarCesion', { mercenarioId: 'heroe-5' });
  });
  test('quitarle la orden, solo a quien le alcanza; con orden no se le manda atacar', async () => {
    const guarda = { orden: orden('guardar', 'asentamientoId', 'as-1') }, escolta = { orden: orden('guardar', 'caravanaId', 'car-1') }, MAESTRO: Quien = { cargos: ['maestroCaravanas@as-1'] };
    expect((await ficha({}, REY)).ve()).not.toContain('data-su-fin');
    expect((await ficha(guarda, { ...REY, p: BANDIDOS })).ve()).not.toContain('data-su-haz="atacar"');
    for (const [c, x, si] of [[guarda, REY, true], [guarda, GOB, true], [guarda, OTRO_GOB, false], [guarda, {}, false], [guarda, MAESTRO, false], [escolta, MAESTRO, true]] as [object, Quien, boolean][]) expect((await ficha(c, x)).ve().includes('data-su-fin')).toBe(si);
    const f = await ficha(guarda, REY);
    await f.toca('data-su-fin');
    expect(f.c.ejecutar).toHaveBeenCalledWith('terminarOrdenMercenario', { mercenarioIds: ['heroe-5'] });
  });
  test('atacar bandidos: elige guarida de la lista, la más cerca primero', async () => {
    const f = await ficha({}, { ...REY, p: BANDIDOS });
    await f.toca('data-su-haz', 'atacar');
    expect([...f.ve().matchAll(/data-su-ataca="([^"]+)"/g)].map((m) => m[1])).toEqual(['band-1', 'band-2']);
    await f.toca('data-su-ataca', 'band-2');
    expect(f.c.ejecutar).toHaveBeenCalledWith('ordenarMercenario', { mercenarioIds: ['heroe-5'], tipo: 'atacar', objetivo: { campamentoId: 'band-2' } });
  });
  test('se renueva con las dos columnas juntas; lejos, dice cómo', async () => {
    const juntas = { p: { ejercitos: [{ id: 'ej-1', participantes: [{ heroeId: 'h' }], posicionActual: { x: 5, y: 5 } }, { id: 'ej-2', participantes: [{ heroeId: 'heroe-5' }], posicionActual: { x: 5, y: 5 } }] } };
    expect(texto((await ficha({}, GOB)).ve())).toContain('Se renueva en persona');
    const f = await ficha({}, { ...GOB, ...juntas });
    await f.toca('data-su-haz', 'prorrogar');
    await f.toca('data-su-mas', '7');
    expect(f.c.ejecutar).toHaveBeenCalledWith('prorrogarContrato', { mercenarioId: 'heroe-5', plazoDias: 7 });
    const rico = await ficha({}, { ...GOB, ...juntas, heroe: { monedas: 700 } });
    await rico.toca('data-su-haz', 'prorrogar');
    await rico.toca('data-su-paga', 'monedas');
    await rico.toca('data-su-mas', '1');
    expect(rico.c.ejecutar).toHaveBeenCalledWith('prorrogarContrato', { mercenarioId: 'heroe-5', plazoDias: 1, pagarCon: 'monedas' });
  });
  test('cada uno dice qué hace: esperando, volviendo, guarnición, escolta, ejército y bandidos', () => {
    const en = (id: string) => ({ tipo: 'asentamiento', asentamientoId: id }) as never;
    const p = de([], { p: { nombresDeCompaneros: { 'heroe-2': 'Ayax' }, convocatorias: [{ id: 'conv-1', liderId: 'heroe-2' }] } }).proyeccion;
    const hace = (c: Partial<ContratoMercenario>): string => actividadDeMercenario(p, plaza(), contrato('heroe-5', c));
    expect(hace({ ubicacion: en('as-1') })).toBe('Esperando órdenes');
    expect(hace({ ubicacion: en('as-9') })).toBe('Vuelve a Micenas');
    expect(hace({ orden: orden('guardar', 'asentamientoId', 'as-1') })).toBe('Guarda Micenas');
    expect(hace({ orden: orden('guardar', 'caravanaId', 'car-1') })).toBe('Escolta la caravana car-1');
    expect(hace({ orden: orden('unirse', 'convocatoriaId', 'conv-1') })).toBe('En el ejército de Ayax');
    expect(hace({ orden: orden('atacar', 'campamentoId', 'b-1') })).toBe('Ataca a los bandidos');
  });
  test('el retenido lo dice, y lo que hay que decidir de él lo ve quien lo firmó', async () => {
    expect(texto((await ficha({ retenidoHasta: AHORA + 3_600_000 })).ve())).toContain('Su contrato venció. Sigue en su puesto');
    const conPremio = async (firmadoPorId: string): Promise<string> => (await ficha({ firmadoPorId, premios: 1, tropasDePremio: ['arqueros'] })).ve();
    expect(await conPremio('h')).toContain('data-decide="heroe-5"');
    expect(await conPremio('heroe-9')).not.toContain('data-decide');
    const elige = htmlLoQueDecides({ heroeId: 'h', instante: 0, heroe: { eleccionesPieza: [] } } as never, 'heroe-5', contrato('heroe-5', { firmadoPorId: 'h', premios: 1, tropasDePremio: ['lanceros_mimbre', 'arqueros'] }));
    expect([...elige.matchAll(/data-dec-premio="([^"]*)"/g)].map((m) => m[1])).toEqual(['lanceros_mimbre', 'arqueros']);
  });
  test('lo que vence pronto pide atención', () => {
    const { proyeccion } = de([]);
    expect(mercenariosQuePidenAtencion(proyeccion, plaza([contrato('heroe-5', { venceEn: AHORA + 0.3 * DIA, plazoDias: 3 })]))).toBe(1);
    expect(mercenariosQuePidenAtencion(proyeccion, plaza([contrato('heroe-5', { venceEn: AHORA + DIA, plazoDias: 3 })]))).toBe(0);
  });
  test('ceder y mudar ofrecen lo de tu Facción, lo más cerca primero', () => {
    const lejos = (id: string, x: number) => ({ id, nombre: id, faccionId: 'f', posicion: { x, y: 0 } }), { proyeccion } = de([], { p: { asentamientos: [plaza(), lejos('as-lejos', 50), lejos('as-cerca', 10)] } });
    expect(porCercania(proyeccion, objetivosPropios(proyeccion).plazas).map((x) => x.plaza)).toEqual(['as-1', 'as-cerca', 'as-lejos']);
  });
  test('con muchos se ordenan y se dejan solo los que no tienen órdenes', async () => {
    const nombres = ['Ayax', 'Briseida', 'Cástor', 'Danae', 'Eneas'], aqui = { tipo: 'asentamiento', asentamientoId: 'as-1' } as never;
    const c = de(nombres.map((_, i) => contrato(`heroe-${i}`, { venceEn: i === 2 ? undefined : AHORA + (5 - i) * DIA, plazoDias: 7, ubicacion: aqui, ...(i === 1 ? { finAplazado: 'plazo' as never } : {}) })), { p: { nombresDeCompaneros: Object.fromEntries(nombres.map((n, i) => [`heroe-${i}`, n])), heroesVisibles: [{ heroeId: 'heroe-0', nivel: 3 }, { heroeId: 'heroe-3', nivel: 9 }] } });
    const { ve, toca } = enUso(htmlSueldo, cablearSueldo, c), lista = (): string => [...ve().matchAll(/data-su-mira="heroe-(\d)"/g)].map((m) => nombres[Number(m[1])]![0]).join('');
    expect(lista()).toBe('EDBAC');
    await toca('data-su-orden');
    expect(lista()).toBe('DABCE');
    await toca('data-su-orden');
    expect(lista()).toBe('ABCDE');
    await toca('data-su-libres');
    expect(lista()).toBe('ACDE');
    await toca('data-su-libres');
    await toca('data-su-orden');
  });
  test('sin ninguno, lo dice', () => expect(texto(htmlSueldo(de([])).html)).toContain('Micenas no tiene mercenarios.'));
});

describe('la hoguera: a quién contratas', () => {
  const oferta = (id = 'heroe-30', extra: object = {}) => ({ heroeId: id, nivel: 6, tropa: [], tarifas: [{ plazoDias: 1, oro: 40, monedas: 4000 }, { plazoDias: 3, oro: 112, monedas: 11200 }, { oro: 900, monedas: 90000 }], ...extra });
  const EN_TABERNA = { almacen: { oro: { cantidad: 1000, capacidad: 5000 } }, mercenariosRegion: [oferta()] }, LLENO = { sequito: [contrato('heroe-6')], mando: { plazas: 1 } };
  const hoguera = async (x: Quien) => { const c = de([], { ...x, a: { ...EN_TABERNA, ...x.a } }), f = { c, ...enUso(htmlHoguera, cablearHoguera, c) }; if (f.ve().includes('data-ho-abre')) await f.toca('data-ho-abre', 'heroe-30'); return f; };
  const trabajos = (h: string): string[] => [...h.matchAll(/data-ho-trabajo="(\w+)"/g)].map((m) => m[1]!);
  const GOB: Quien = { cargos: ['gobernador@as-1'] };
  beforeEach(async () => { const f = enUso(htmlHoguera, cablearHoguera, de([], { a: EN_TABERNA })); if (f.ve().includes('data-ho-cierra')) await f.toca('data-ho-cierra'); });

  test('el Rey con casa en una ciudad firma por unos días o para siempre, y elige dónde vivirá', async () => {
    const f = await hoguera({ ...REY, heroe: LLENO });
    expect(trabajos(f.ve())).toEqual(['temporal', 'permanente']);
    await f.toca('data-ho-trabajo', 'permanente');
    expect(f.ve()).toContain('data-ho-vive="as-1"');
    await f.toca('data-ho-firma');
    expect(f.c.ejecutar).toHaveBeenCalledWith('contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'permanente', residenciaAsentamientoId: 'as-1', pagarCon: 'almacenPlaza' });
  });
  test('el Gobernador firma por unos días y no para siempre', async () => {
    const f = await hoguera({ ...GOB, heroe: LLENO });
    expect(trabajos(f.ve())).toEqual(['temporal']);
    expect(texto(f.ve())).toContain('Gobernador de Micenas');
    await f.toca('data-ho-dias', '1');
    await f.toca('data-ho-firma');
    expect(f.c.ejecutar).toHaveBeenCalledWith('contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'temporal', plazoDias: 1, pagarCon: 'almacenPlaza' });
  });
  test('para ti lo pagas tú: con el almacén de la ciudad no se ofrece', async () => {
    const f = await hoguera({ ...GOB, heroe: { monedas: 20000 } });
    expect(trabajos(f.ve())).toEqual(['temporal']);
    await f.toca('data-ho-con', 'monedas');
    expect(trabajos(f.ve())).toEqual(['servicio_personal', 'temporal']);
    await f.toca('data-ho-trabajo', 'servicio_personal');
    await f.toca('data-ho-dias', '3');
    await f.toca('data-ho-firma');
    expect(f.c.ejecutar).toHaveBeenCalledWith('contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'servicio_personal', plazoDias: 3, pagarCon: 'monedas' });
  });
  test('con un vale la firma es gratis, para ti o unos días, y solo por los días del vale', async () => {
    const f = await hoguera({ ...GOB, heroe: { monedas: 500, inventario: [{ itemDefinitionId: 'vale_contrato_3d', tipo: 'vale', cantidad: 1, casillaInventario: 0 }] } });
    await f.toca('data-ho-con', 'vale');
    expect(trabajos(f.ve())).toEqual(['servicio_personal', 'temporal']);
    expect(f.ve()).toMatch(/data-ho-dias="1"[^>]* disabled/);
    expect(texto(f.ve())).toContain('Contratar Gratis');
    await f.toca('data-ho-trabajo', 'servicio_personal');
    await f.toca('data-ho-firma');
    expect(f.c.ejecutar).toHaveBeenCalledWith('contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'servicio_personal', plazoDias: 3, pagarCon: 'vale' });
  });
  test('a quien no puede firmar se le dice por qué', async () => {
    const f = await hoguera({ ...REY, reside: 'camp-1', heroe: LLENO });
    expect(trabajos(f.ve())).toEqual([]);
    expect(f.ve()).not.toContain('data-ho-firma');
    expect(texto(f.ve())).toContain('tienes que vivir en una de sus ciudades');
  });
  test('si no llega el oro, cuánto falta, y no se firma', async () => {
    const f = await hoguera({ ...GOB, a: { almacen: { oro: { cantidad: 12, capacidad: 5000 } } }, heroe: LLENO });
    await f.toca('data-ho-dias', '3');
    expect(texto(f.ve())).toContain('Te faltan 100 de oro');
    expect(f.ve()).toMatch(/<button[^>]*disabled[^>]*data-ho-firma|data-ho-firma[^>]*disabled/);
  });
  test('un herido se ve, pero no se contrata', async () => {
    const f = await hoguera({ ...GOB, a: { mercenariosRegion: [oferta('heroe-30', { heridoHasta: AHORA + 3_600_000 })] } });
    expect(texto(f.ve())).toContain('Está herido. Podrás contratarlo en');
    expect(f.ve()).not.toContain('data-ho-firma');
  });
  test('el contrato enseña los siete huecos de su equipo, su nivel y dónde acampa', async () => {
    const equipamiento = { arma: 'lanza_cobre', casco: null, torso: 'torso_media_cobre', guantes: null, pantalones: null, botas: null, montura: 'caballo_1' };
    const f = await hoguera({ ...GOB, a: { mercenariosRegion: [oferta('heroe-30', { equipamiento, campamentoId: 'camp-1' })] } }), siete = f.ve().split('st-siete')[1]!.split('</div>')[0]!;
    expect(siete.match(/bp-hue/g)).toHaveLength(4);
    expect(texto(f.ve())).toContain('nivel 6');
    expect(texto(f.ve())).toContain('Acampa a 50 u de Micenas');
    await f.toca('data-ho-mapa');
    expect(f.c.verEnMapa).toHaveBeenCalledWith({ x: 30, y: 40 });
  });
  test('si no se ofrece nadie, lo dice', () => expect(texto(htmlHoguera(de([], { a: { mercenariosRegion: [] } })).html)).toContain('Hoy no se ofrece nadie en los campamentos de la región.'));
});

describe('el tablón que llega del servidor', () => {
  test('la oferta trae el id de cada pieza puesta y null en los huecos vacíos', () => {
    const pieza = (id: string) => create(pb.ItemInstanciaSchema, { itemDefinitionId: id });
    const oferta = create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-30', equipamiento: create(pb.EquipamientoSchema, { arma: pieza('lanza_cobre'), torso: pieza('torso_media_cobre') }) });
    const [o] = plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [oferta] }), 0).asentamiento.mercenariosRegion!;
    expect(o!.equipamiento).toEqual({ arma: 'lanza_cobre', casco: null, torso: 'torso_media_cobre', guantes: null, pantalones: null, botas: null, montura: null });
    expect(plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-31' })] }), 0).asentamiento.mercenariosRegion![0]!.equipamiento).toBeUndefined();
  });
  test('el nivel sale de la oferta', () => {
    expect(plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-30', nivel: 6 })] }), 0).asentamiento.mercenariosRegion![0]!.nivel).toBe(6);
  });
});
