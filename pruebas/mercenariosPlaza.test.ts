// Los mercenarios de la plaza (motor 2026-12-03): sus contratos salen de `Asentamiento.contratos` y la ventana de la plaza enseña solo lo que ese jugador puede hacer hoy.
import { create } from '@bufbuild/protobuf';
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { ContratoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import * as pb from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import type { Asentamiento, ContratoMercenario } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { actividadDeMercenario, htmlMercenariosPlaza, htmlTablonMercenarios, mercenariosQuePidenAtencion } = await import('../src/ui/mercenarios');

const DIA = 86_400_000;
const AHORA = 10 * DIA;
const contrato = (id: string, extra: Partial<ContratoMercenario> = {}): ContratoMercenario =>
  ({ mercenarioId: id, faccionId: 'f-1', asentamientoId: 'as-1', trabajo: 'temporal', firmadoPorId: 'heroe-9', puestoFirma: 'rey', campamentoBaseId: 'camp-1', renombre: 0, unido: false, ...extra }) as ContratoMercenario;
const plaza = (contratos?: ContratoMercenario[]): Asentamiento => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 0, y: 0 }, contratos }) as unknown as Asentamiento;

/** `cargos`: los del jugador en su Facción; `reside`: la plaza donde reside. */
const proy = (cargos: string[] = [], reyId = 'heroe-9', reside = 'as-1'): ProyeccionJugador =>
  ({
    heroeId: 'heroe-1', faccionId: 'f-1', instante: AHORA,
    heroe: { id: 'heroe-1', displayName: 'Yo', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, monedas: 0, escuadrones: [] },
    ejercitos: [], asentamientos: [plaza()], asentamientosConocidos: [], asentamientosAvistados: [], caravanasAvistadas: [], pueblos: [], avanzadas: [], caravanas: [],
    convocatorias: [], campamentosBandidos: [], campamentosMercenarios: [{ id: 'camp-1', residentesIds: [] }], heroesVisibles: [], ejercitosAvistados: [], relaciones: [], nombresDeCompaneros: {},
    facciones: [{ id: 'f-1', nombre: 'Uno', nivel: 1, reyId, miembros: [{ heroeId: 'heroe-1', residenciaId: reside, cargos, participacion: 0 }] }],
  }) as unknown as ProyeccionJugador;

const html = (p: ProyeccionJugador, a: Asentamiento): string => htmlMercenariosPlaza(p, a, (t) => t);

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

describe('la ventana de la plaza: solo lo que puedes hacer', () => {
  const a = plaza([contrato('heroe-5', { venceEn: AHORA + DIA, plazoDias: 3 })]);
  const botonOn = (h: string, atributo: string): boolean => new RegExp(`<button[^>]*${atributo}="heroe-5"(?![^>]*disabled)`).test(h);

  test('un ciudadano sin cargo ve el contrato pero no puede despedir, prorrogar ni dar órdenes', () => {
    const h = html(proy(), a);
    expect(h).toContain('Temporal');
    expect(botonOn(h, 'data-merc-despedir')).toBe(false);
    expect(h).not.toContain('data-merc-despedir');
    expect(h).not.toContain('data-merc-prorrogar');
    expect(h).not.toContain('data-merc-atacar-bandidos');
  });
  test('el Gobernador de esa plaza despide, prorroga y da órdenes; el de otra plaza, no', () => {
    const h = html(proy(['gobernador@as-1']), a);
    expect(botonOn(h, 'data-merc-despedir')).toBe(true);
    expect(botonOn(h, 'data-merc-prorrogar-abrir')).toBe(true);
    expect(h).toContain('data-merc-atacar-bandidos="heroe-5"');
    expect(html(proy(['gobernador@as-2']), a)).not.toContain('data-merc-despedir');
  });
  test('el Rey lo gestiona todo; mudar solo en un permanente, y a otra plaza', () => {
    const perm = plaza([contrato('heroe-5', { trabajo: 'permanente' })]);
    const p = proy([], 'heroe-1');
    p.asentamientos = [perm, { id: 'as-2', nombre: 'Argos', faccionId: 'f-1', posicion: { x: 9, y: 9 } } as Asentamiento];
    expect(botonOn(html(p, perm), 'data-merc-mudar')).toBe(true);
    expect(html(proy([], 'heroe-1'), a)).not.toContain('data-merc-mudar');
    expect(html(proy(['gobernador@as-1']), perm)).not.toContain('data-merc-mudar');
  });
  test('la carta no trae botones de Guardar, Atacar ni Unirse; solo dice qué hace', () => {
    const h = html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'permanente' })]));
    expect(h).not.toContain('data-merc-tipo=');
    expect(h).not.toContain('data-merc-ordenar=');
    expect(h).toContain('Disponible');
  });
  test('un cedido solo obedece a su comandante: ni Terminar ni Atacar bandidos en su carta', () => {
    const h = html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'permanente', comandanteId: 'heroe-7' })]));
    expect(h).not.toContain('data-merc-atacar-bandidos');
    expect(h).not.toContain('data-merc-terminar');
  });
  const orden = (tipo: string, objetivo: object) => ({ tipo, objetivo, dadaPorId: 'heroe-9', unido: false }) as never;
  test('«Terminar» solo con orden y solo a quien le alcanza; «Atacar bandidos» solo al disponible', () => {
    const sin = plaza([contrato('heroe-5')]);
    const guarda = plaza([contrato('heroe-5', { orden: orden('guardar', { campo: 'asentamientoId', id: 'as-1' }) })]);
    expect(html(proy([], 'heroe-1'), sin)).not.toContain('data-merc-terminar');
    expect(html(proy([], 'heroe-1'), sin)).toContain('data-merc-atacar-bandidos="heroe-5"');
    expect(html(proy([], 'heroe-1'), guarda)).toContain('data-merc-terminar="heroe-5"');
    expect(html(proy([], 'heroe-1'), guarda)).not.toContain('data-merc-atacar-bandidos');
    expect(html(proy(['gobernador@as-1']), guarda)).toContain('data-merc-terminar="heroe-5"');
    expect(html(proy(['gobernador@as-2']), guarda)).not.toContain('data-merc-terminar');
    // un ciudadano sin cargo ni la quita ni la da
    expect(html(proy(), guarda)).not.toContain('data-merc-terminar');
    // el Maestro de Caravanas quita la escolta, no la guarnición
    const escolta = plaza([contrato('heroe-5', { orden: orden('guardar', { campo: 'caravanaId', id: 'car-1' }) })]);
    expect(html(proy(['maestroCaravanas@as-1']), escolta)).toContain('data-merc-terminar="heroe-5"');
    expect(html(proy(['maestroCaravanas@as-1']), guarda)).not.toContain('data-merc-terminar');
  });
  test('cada carta dice qué hace: disponible, volviendo, guarnición, escolta, ejército y bandidos', () => {
    const fuera = { tipo: 'asentamiento', asentamientoId: 'as-9' } as never;
    const dentro = { tipo: 'asentamiento', asentamientoId: 'as-1' } as never;
    const x = proy([], 'heroe-1');
    x.nombresDeCompaneros = { 'heroe-2': 'Ayax' };
    x.convocatorias = [{ id: 'conv-1', liderId: 'heroe-2' }] as never;
    const texto = (c: Partial<ContratoMercenario>): string => actividadDeMercenario(x, plaza(), contrato('heroe-5', c));
    expect(texto({ ubicacion: dentro })).toBe('Disponible');
    expect(texto({ ubicacion: fuera })).toBe('Volviendo a la plaza');
    expect(texto({ orden: orden('guardar', { campo: 'asentamientoId', id: 'as-1' }) })).toBe('Guarnición de Micenas');
    expect(texto({ orden: orden('guardar', { campo: 'caravanaId', id: 'car-1' }) })).toBe('Escolta de la caravana car-1');
    expect(texto({ orden: orden('unirse', { campo: 'convocatoriaId', id: 'conv-1' }) })).toBe('En el ejército de Ayax');
    expect(texto({ orden: orden('atacar', { campo: 'campamentoId', id: 'b-1' }) })).toBe('Atacando bandidos');
    expect(html(x, plaza([contrato('heroe-5', { ubicacion: fuera })]))).toContain('Volviendo a la plaza');
  });
  test('el retenido lo dice', () => {
    expect(html(proy(), plaza([contrato('heroe-5', { retenidoHasta: AHORA + 3_600_000 })]))).toContain('Retenido');
    expect(html(proy(), a)).not.toContain('Retenido');
  });
  test('lo que hay que decidir de él lo ve quien lo firmó; los demás, no', () => {
    const conPremio = (firmadoPorId: string) => html(proy(), plaza([contrato('heroe-5', { firmadoPorId, premios: 1, tropasDePremio: ['arqueros'] })]));
    expect(conPremio('heroe-1')).toContain('data-decide="heroe-5"');
    expect(conPremio('heroe-9')).not.toContain('data-decide');
  });
  test('lo que vence pronto pide atención', () => {
    expect(mercenariosQuePidenAtencion(proy(), plaza([contrato('heroe-5', { venceEn: AHORA + 0.3 * DIA, plazoDias: 3 })]))).toBe(1);
    expect(mercenariosQuePidenAtencion(proy(), a)).toBe(0);
  });
});

describe('contratar desde el tablón: el contrato cuelga de una plaza', () => {
  const tablon = [{ heroeId: 'heroe-30', tropa: [], tarifas: [{ plazoDias: 3, oro: 112, monedas: 11200 }] }];
  // con el Séquito lleno, «Para mí» no estorba: quedan solo los trabajos que firma un cargo
  const contratar = (p: ProyeccionJugador): string => {
    p.heroe.sequito = [contrato('heroe-6')];
    return htmlTablonMercenarios(p, tablon as never, (t) => t, { id: 'camp-1', residentesIds: [] });
  };
  test('el Rey que reside en una plaza puede firmar temporal y permanente, sin elegir objetivo', () => {
    const p = proy([], 'heroe-1');
    p.asentamientos = [plaza()];
    const h = contratar(p);
    expect(h).toContain('data-merc-trabajo="temporal"');
    expect(h).toContain('data-merc-trabajo="permanente"');
    expect(h).not.toContain('Objetivo');
    expect(h).toContain('Residirá en');
  });
  test('el Gobernador firma un temporal y no un permanente', () => {
    const h = contratar(proy(['gobernador@as-1']));
    expect(h).toContain('data-merc-trabajo="temporal"');
    expect(h).not.toContain('data-merc-trabajo="permanente"');
    expect(h).toContain('Gobernador de Micenas');
  });
  test('contratar manda el trabajo sin objetivo: temporal con plazo, permanente con su residencia', async () => {
    const m = await import('../src/ui/mercenarios');
    const mandadas: [string, Record<string, unknown>][] = [];
    const ejecutar = async (tipo: string, params: object): Promise<string | null> => { mandadas.push([tipo, params as Record<string, unknown>]); return null; };
    const caja = (trabajo: string, residencia?: string) => {
      const oyentes: (() => void)[] = [];
      const boton = { dataset: { mercTrabajoElegido: trabajo, mercPagarCon: '' }, disabled: false, addEventListener: (_: string, f: () => void) => oyentes.push(f) };
      const raiz = {
        querySelectorAll: (s: string) => (s === '[data-merc-oferta]' ? [{ dataset: { mercOferta: 'heroe-30' }, querySelectorAll: () => [], querySelector: (q: string) => (q === '[data-merc-contratar]' ? boton : q.includes('data-merc-objetivo') ? { value: residencia } : null) }] : []),
        querySelector: () => null,
      };
      m.cablearTablonMercenarios(raiz as never, ejecutar, () => undefined, () => undefined);
      return () => oyentes.forEach((f) => f());
    };
    await caja('temporal')(); await Promise.resolve();
    await caja('permanente', 'asentamientoId:as-1')(); await Promise.resolve();
    expect(mandadas).toEqual([
      ['contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'temporal', plazoDias: 3, pagarCon: undefined }],
      ['contratarMercenario', { mercenarioId: 'heroe-30', trabajo: 'permanente', residenciaAsentamientoId: 'as-1', pagarCon: undefined }],
    ]);
  });
  test('el Rey sin plaza no firma nada, y se le dice por qué', () => {
    const h = contratar(proy([], 'heroe-1', 'camp-1'));
    expect(h).not.toContain('data-merc-trabajo=');
    expect(h).toContain('tienes que residir en una plaza de tu Facción');
  });
});

describe('el tablón enseña lo que lleva puesto cada ofrecido', () => {
  test('la oferta trae el id de cada pieza puesta y null en los huecos vacíos', () => {
    const pieza = (id: string) => create(pb.ItemInstanciaSchema, { itemDefinitionId: id });
    const oferta = create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-30', equipamiento: create(pb.EquipamientoSchema, { arma: pieza('lanza_cobre'), torso: pieza('torso_media_cobre') }) });
    const [o] = plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [oferta] }), 0).asentamiento.mercenariosRegion!;
    expect(o!.equipamiento).toEqual({ arma: 'lanza_cobre', casco: null, torso: 'torso_media_cobre', guantes: null, pantalones: null, botas: null, montura: null });
    expect(plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-31' })] }), 0).asentamiento.mercenariosRegion![0]!.equipamiento).toBeUndefined();
  });

  test('el nivel del tablón sale de la oferta (contrato 0.71.0), no del héroe público de uno sin Facción', () => {
    const [o] = plazaDeContrato(create(pb.AsentamientoSchema, { id: 'as-1', mercenariosRegion: [create(pb.OfertaMercenarioSchema, { heroeId: 'heroe-30', nivel: 6 })] }), 0).asentamiento.mercenariosRegion!;
    expect(o!.nivel).toBe(6);
    const p = { ...proy(), heroesVisibles: [{ heroeId: 'heroe-30', displayName: 'Néstor', classDefinitionId: 'lanza', nivel: 0, escuadrasQueLleva: [] }] } as never;
    const carta = (nivel: number) => htmlTablonMercenarios(p, [{ heroeId: 'heroe-30', nivel, tropa: [], tarifas: [{ plazoDias: 3, oro: 112, monedas: 11200 }] }] as never, (t) => t, { id: 'camp-1', residentesIds: [] });
    expect(carta(6)).toContain(' · nivel 6');
    expect(carta(0)).not.toContain('nivel 0');
  });

  test('la carta pinta los siete huecos en orden, con «Vacío» en los que no lleva nada; sin equipo, ninguno', () => {
    const equipamiento = { arma: 'lanza_cobre', casco: null, torso: 'torso_media_cobre', guantes: null, pantalones: null, botas: null, montura: 'caballo_1' };
    const tablon = [{ heroeId: 'heroe-30', tropa: [], tarifas: [{ plazoDias: 3, oro: 112, monedas: 11200 }], equipamiento }];
    const h = htmlTablonMercenarios(proy(), tablon as never, (t) => t, { id: 'camp-1', residentesIds: [] });
    const huecos = [...h.matchAll(/<div class="obj-hueco[^"]*"[^>]*><i[^>]*>[^<]*<\/i><span>([^<]+)<\/span><strong>([^<]+)<\/strong>/g)].map((m) => [m[1], m[2]]);
    expect(huecos.map(([hueco]) => hueco)).toEqual(['Arma', 'Casco', 'Torso', 'Guantes', 'Pantalones', 'Botas', 'Montura']);
    expect(huecos.filter(([, x]) => x === 'Vacío').length).toBe(4);
    expect(h).toContain('obj-hueco vacio');
    expect(h.indexOf('merc-equipo')).toBeGreaterThan(h.indexOf('</header>'));
    expect(htmlTablonMercenarios(proy(), [{ ...tablon[0], equipamiento: undefined }] as never, (t) => t, { id: 'camp-1', residentesIds: [] })).not.toContain('merc-equipo');
  });
});

describe('la ventana de la plaza: buscar, ordenar y solo disponibles', () => {
  const aqui = { tipo: 'asentamiento', asentamientoId: 'as-1' } as never;
  const lista = (h: string): string[] => [...h.matchAll(/<article class="merc-contrato[^"]*" data-merc-texto="[^"]*"( hidden)?>[\s\S]*?<strong>([^<]+)<\/strong>/g)].map((m) => m[2]! + (m[1] ? '*' : ''));
  const p = (): ProyeccionJugador => {
    const x = proy([], 'heroe-1');
    x.heroesVisibles = [{ heroeId: 'heroe-5', nivel: 3 }, { heroeId: 'heroe-6', nivel: 9 }] as never;
    x.nombresDeCompaneros = { 'heroe-5': 'Ayax', 'heroe-6': 'Briseida', 'heroe-7': 'Cástor' };
    return x;
  };
  const a = plaza([
    contrato('heroe-5', { venceEn: AHORA + 3 * DIA, plazoDias: 7, ubicacion: aqui }),
    contrato('heroe-6', { venceEn: AHORA + DIA, plazoDias: 7, finAplazado: 'plazo' as never, ubicacion: aqui }),
    contrato('heroe-7', { trabajo: 'permanente' }),
  ]);

  test('por defecto, el que vence antes primero y el permanente al final; sin los cuatro contadores', () => {
    const h = html(p(), a);
    expect(lista(h)).toEqual(['Briseida', 'Ayax', 'Cástor']);
    expect(h).not.toContain('merc-resumen');
    expect(h).not.toContain('merc-barra-ordenes');
  });
  test('la búsqueda esconde (sin tildes ni mayúsculas) a los que no casan', async () => {
    const m = await import('../src/ui/mercenarios');
    const raiz = fingirRaiz();
    m.cablearMercenariosPlaza(raiz as never, p(), a, async () => null, () => undefined);
    raiz.disparar('[data-merc-buscar]', 'input', { target: { value: 'CASTOR' } });
    expect(lista(html(p(), a))).toEqual(['Briseida*', 'Ayax*', 'Cástor']);
    raiz.disparar('[data-merc-buscar]', 'input', { target: { value: '' } });
  });
  test('ordenar por nivel (el más alto primero, sin nivel al final) y por nombre; «Solo disponibles» quita al de contrato acabado', async () => {
    const m = await import('../src/ui/mercenarios');
    const raiz = fingirRaiz();
    m.cablearMercenariosPlaza(raiz as never, p(), a, async () => null, () => undefined);
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'nivel' } });
    expect(lista(html(p(), a))).toEqual(['Briseida', 'Ayax', 'Cástor']);
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'nombre' } });
    expect(lista(html(p(), a))).toEqual(['Ayax', 'Briseida', 'Cástor']);
    raiz.disparar('[data-merc-solo]', 'click');
    expect(lista(html(p(), a))).toEqual(['Ayax', 'Cástor']);
    raiz.disparar('[data-merc-solo]', 'click');
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'duracion' } });
  });
  test('Prorrogar abre sus plazos', async () => {
    const m = await import('../src/ui/mercenarios');
    const c = plaza([contrato('heroe-5', { venceEn: AHORA + DIA, plazoDias: 3 })]);
    const rc = fingirRaiz({ '[data-merc-prorrogar-abrir]': { mercProrrogarAbrir: 'heroe-5' } });
    m.cablearMercenariosPlaza(rc as never, p(), c, async () => null, () => undefined);
    const gob = proy(['gobernador@as-1']);
    expect(html(gob, c)).not.toContain('data-merc-prorroga=');
    rc.disparar('[data-merc-prorrogar-abrir]', 'click');
    expect(html(gob, c)).toContain('data-merc-prorroga="heroe-5"');
    rc.disparar('[data-merc-prorrogar-abrir]', 'click');
  });
  test('«Terminar» manda terminarOrdenMercenario; «Atacar bandidos» abre el mapa y al tocar un campamento ordena atacar', async () => {
    const m = await import('../src/ui/mercenarios');
    const mandadas: [string, object][] = [];
    const ejecutar = async (tipo: string, params: object): Promise<string | null> => { mandadas.push([tipo, params]); return null; };
    const x = proy([], 'heroe-1');
    x.campamentosBandidos = [{ id: 'band-1', posicion: { x: 50, y: 0 } }, { id: 'band-2', posicion: { x: 90, y: 0 } }] as never;
    const raiz = fingirRaiz({ '[data-merc-terminar]': { mercTerminar: 'heroe-5' }, '[data-merc-atacar-bandidos]': { mercAtacarBandidos: 'heroe-5' } });
    let alElegir: ((q: { x: number; y: number }) => Promise<string | null>) | undefined;
    let pedido = '';
    m.cablearMercenariosPlaza(raiz as never, x, plaza(), ejecutar, () => undefined, (texto, _centro, f) => { pedido = texto; alElegir = f; });
    raiz.disparar('[data-merc-terminar]', 'click');
    await Promise.resolve(); await Promise.resolve();
    expect(mandadas).toEqual([['terminarOrdenMercenario', { mercenarioIds: ['heroe-5'] }]]);
    raiz.disparar('[data-merc-atacar-bandidos]', 'click');
    expect(pedido).toContain('campamento de bandidos');
    expect(await alElegir!({ x: 400, y: 400 })).toContain('no hay un campamento de bandidos');
    expect(await alElegir!({ x: 91, y: 0 })).toBeNull();
    expect(mandadas[1]).toEqual(['ordenarMercenario', { mercenarioIds: ['heroe-5'], tipo: 'atacar', objetivo: { campamentoId: 'band-2' } }]);
  });
});

/** Una raíz de mentira (las pruebas corren sin DOM): guarda los oyentes que cablea la ventana y deja dispararlos. `botones`: selector → dataset de su único elemento. */
function fingirRaiz(botones: Record<string, Record<string, string>> = {}) {
  const oyentes: { selector: string; tipo: string; f: (ev: unknown) => void }[] = [];
  const el = (selector: string, dataset: Record<string, string> = {}) => ({ dataset, hidden: false, addEventListener: (tipo: string, f: (ev: unknown) => void) => oyentes.push({ selector, tipo, f }) });
  const unicos = new Map<string, ReturnType<typeof el>>();
  const unico = (s: string) => unicos.get(s) ?? (unicos.set(s, el(s)), unicos.get(s)!);
  return {
    querySelector: (s: string) => (['[data-merc-buscar]', '[data-merc-ordenar-por]', '[data-merc-solo]'].includes(s) ? unico(s) : null),
    querySelectorAll: (s: string) => (botones[s] ? [el(s, botones[s])] : []),
    disparar: (selector: string, tipo: string, ev: unknown = {}) => oyentes.filter((o) => o.selector === selector && o.tipo === tipo).forEach((o) => o.f(ev)),
  };
}
