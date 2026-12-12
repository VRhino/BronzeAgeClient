// Los mercenarios de la plaza (motor 2026-12-03): sus contratos salen de `Asentamiento.contratos` y la ventana de la plaza enseña solo lo que ese jugador puede hacer hoy.
import { create } from '@bufbuild/protobuf';
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { ContratoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import * as pb from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import type { Asentamiento, ContratoMercenario } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { htmlMercenariosPlaza, htmlTablonMercenarios, mercenariosQuePidenAtencion } = await import('../src/ui/mercenarios');

const DIA = 86_400_000;
const AHORA = 10 * DIA;
const contrato = (id: string, extra: Partial<ContratoMercenario> = {}): ContratoMercenario =>
  ({ mercenarioId: id, faccionId: 'f-1', asentamientoId: 'as-1', trabajo: 'defender', firmadoPorId: 'heroe-9', puestoFirma: 'rey', campamentoBaseId: 'camp-1', renombre: 0, unido: false, ...extra }) as ContratoMercenario;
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
    expect(h).toContain('Defender');
    expect(botonOn(h, 'data-merc-despedir')).toBe(false);
    expect(h).not.toContain('data-merc-despedir');
    expect(h).not.toContain('data-merc-prorrogar');
    expect(h).not.toContain('data-merc-tipo=');
  });
  test('el Gobernador de esa plaza despide, prorroga y da órdenes; el de otra plaza, no', () => {
    const h = html(proy(['gobernador@as-1']), a);
    expect(botonOn(h, 'data-merc-despedir')).toBe(true);
    expect(botonOn(h, 'data-merc-prorrogar-abrir')).toBe(true);
    expect(h).toContain('data-merc-tipo="guardar"');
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
  test('las órdenes de la carta no ofrecen «Ir a» (ya no se da), pero un contrato con esa orden sigue enseñando su etiqueta', () => {
    const conOrden = plaza([contrato('heroe-5', { orden: { tipo: 'ir_a', objetivo: { campo: 'punto', x: 1, y: 2 } } as never })]);
    const h = html(proy([], 'heroe-1'), conOrden);
    expect(h).toContain('data-merc-tipo="guardar"');
    expect(h).not.toContain('data-merc-tipo="ir_a"');
    expect(h).not.toContain('data-merc-lugar');
    expect(h).toContain('Ir a');
  });
  test('un cedido solo obedece a su comandante: ninguna orden en su carta', () => {
    const h = html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'permanente', comandanteId: 'heroe-7' })]));
    expect(h).not.toContain('data-merc-tipo=');
  });
  test('cada carta solo trae los botones de las órdenes que admite su trabajo y le alcanzan al jugador', () => {
    const tipos = (h: string): string[] => [...h.matchAll(/data-merc-tipo="(\w+)"/g)].map((m) => m[1]!);
    expect(tipos(html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'defender' })])))).toEqual(['guardar', 'atacar']);
    expect(tipos(html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'escoltar' })])))).toEqual(['guardar']);
    expect(tipos(html(proy([], 'heroe-1'), plaza([contrato('heroe-5', { trabajo: 'permanente' })])))).toEqual(['guardar', 'atacar', 'unirse']);
    expect(tipos(html(proy(['gobernador@as-1']), plaza([contrato('heroe-5', { trabajo: 'permanente' })])))).toEqual(['guardar', 'atacar']);
    expect(html(proy([], 'heroe-1'), plaza([contrato('heroe-5')]))).not.toContain('data-merc-marcado');
  });
  test('el retenido lo dice', () => {
    expect(html(proy(), plaza([contrato('heroe-5', { retenidoHasta: AHORA + 3_600_000 })]))).toContain('Retenido');
    expect(html(proy(), a)).not.toContain('Retenido');
  });
  test('quien firmó tiene sitio para sus decisiones; los demás, no', () => {
    expect(html(proy(), plaza([contrato('heroe-5', { firmadoPorId: 'heroe-1' })]))).toContain('data-merc-decisiones="heroe-5"');
    expect(html(proy(), a)).not.toContain('data-merc-decisiones');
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
  test('el Rey que reside en una plaza puede firmar defender y permanente', () => {
    const p = proy([], 'heroe-1');
    p.asentamientos = [plaza()];
    const h = contratar(p);
    expect(h).toContain('data-merc-trabajo="defender"');
    expect(h).toContain('data-merc-trabajo="permanente"');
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
  test('ordenar por nivel (el más alto primero, sin nivel al final) y por nombre; «Solo disponibles» quita al ausente y al de contrato acabado', async () => {
    const m = await import('../src/ui/mercenarios');
    const raiz = fingirRaiz();
    m.cablearMercenariosPlaza(raiz as never, p(), a, async () => null, () => undefined);
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'nivel' } });
    expect(lista(html(p(), a))).toEqual(['Briseida', 'Ayax', 'Cástor']);
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'nombre' } });
    expect(lista(html(p(), a))).toEqual(['Ayax', 'Briseida', 'Cástor']);
    raiz.disparar('[data-merc-solo]', 'click');
    expect(lista(html(p(), a))).toEqual(['Ayax']);
    raiz.disparar('[data-merc-solo]', 'click');
    raiz.disparar('[data-merc-ordenar-por]', 'change', { target: { value: 'duracion' } });
  });
  test('pulsar «Guardar» abre bajo la carta la fila del objetivo con «Dar la orden»; Prorrogar abre sus plazos', async () => {
    const m = await import('../src/ui/mercenarios');
    const b = plaza([contrato('heroe-5', { trabajo: 'permanente' })]);
    const guardar = { merc: 'heroe-5', mercTipo: 'guardar' };
    const raiz = fingirRaiz({ '[data-merc-tipo]': guardar });
    m.cablearMercenariosPlaza(raiz as never, p(), b, async () => null, () => undefined);
    expect(html(p(), b)).not.toContain('data-merc-ordenar=');
    raiz.disparar('[data-merc-tipo]', 'click');
    expect(html(p(), b)).toContain('data-merc-ordenar="heroe-5" data-tipo="guardar"');
    raiz.disparar('[data-merc-tipo]', 'click');
    expect(html(p(), b)).not.toContain('data-merc-ordenar=');
    const c = plaza([contrato('heroe-5', { venceEn: AHORA + DIA, plazoDias: 3 })]);
    const rc = fingirRaiz({ '[data-merc-prorrogar-abrir]': { mercProrrogarAbrir: 'heroe-5' } });
    m.cablearMercenariosPlaza(rc as never, p(), c, async () => null, () => undefined);
    const gob = proy(['gobernador@as-1']);
    expect(html(gob, c)).not.toContain('data-merc-prorroga=');
    rc.disparar('[data-merc-prorrogar-abrir]', 'click');
    expect(html(gob, c)).toContain('data-merc-prorroga="heroe-5"');
    rc.disparar('[data-merc-prorrogar-abrir]', 'click');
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
