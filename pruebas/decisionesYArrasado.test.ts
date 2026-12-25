// Las decisiones de la ciudad y lo que queda tras arrasarla: quién elige, qué se dice de cada una, en qué orden se rehace y a qué precio.
import { describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', async (de) => ({ ...(await de<object>()), confirmar: async () => true }));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { catalogoDeDecisiones, efectosDe, factorDeDecisiones } = await import('../src/ui/decisiones');
const { cablearDecisiones, cintaDeDecision, htmlDecisiones } = await import('../src/ui/panelDecisiones');
const { arrasados, costeDeRehacer, minutosDeRehacer, nivelPerdido, quEspera } = await import('../src/ui/arrasada');
const { cablearRehacer, cintaDeArrasada, htmlRehacer } = await import('../src/ui/panelRehacer');
const { historialDeAvisos, procesar, reiniciarAvisos } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { htmlDecisionesAjenas } = await import('../src/ui/interaccionAjena');
await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); });

const idsDeNivel = (n: number): string[] => catalogoDeDecisiones().filter((d) => d.nivel === n).map((d) => d.id);

describe('decisiones de la ciudad', () => {
  const porElegir = { nivel: 3, decisiones: ['compacta', 'cosecha'], decisionesElegibles: idsDeNivel(3) };

  test('todo lo que cambia una decisión se dice, y cada una gana algo y paga algo', () => {
    const dichos = Object.keys(datos.documentos.Orden_Publico.ORDEN_PUBLICO.decisiones);
    for (const d of catalogoDeDecisiones()) {
      const factores = Object.entries(d).filter(([k, v]) => k !== 'nivel' && typeof v === 'number');
      // el tiempo de la muralla va dicho con su precio, y «Flota» paga con comprar y escoltar lo que ahora cabe
      const esperados = factores.length - Number('factorTiempoMuralla' in d) + Number(dichos.includes(d.id)) + Number('factorFlota' in d);
      expect(efectosDe(d), d.id).toHaveLength(esperados);
      expect(new Set(efectosDe(d).map(([bueno]) => bueno)), d.id).toEqual(new Set([true, false]));
      if ('factorTiempoMuralla' in d) expect(d.factorTiempoMuralla).toBe(d.factorCosteMuralla);
    }
  });

  test('su Gobernador elige entre las de ese nivel; a los demás se les dice quién la elige', async () => {
    const c = contextoDe(porElegir), html = htmlDecisiones(c).html!;
    for (const id of idsDeNivel(3)) expect(html).toContain(`data-decidir="${id}"`);
    expect(cintaDeDecision(c)).toContain('La del nivel III');
    const b = botones();
    cablearDecisiones({ ...c, cuerpo: b.cuerpo });
    await b.tocar('data-decidir', 'leva');
    expect(vi.mocked(c.ejecutar).mock.calls.map(([orden, datosDe]) => [orden, datosDe])).toEqual([['elegirDecision', { asentamientoId: 'as-1', decisionId: 'leva' }]]);

    const otro = contextoDe({ ...porElegir, cargos: { gobernadorId: 'h-2' } } as never, { nombresDeCompaneros: { 'h-2': 'Néstor' } });
    expect(cintaDeDecision(otro)).toBe('');
    cablearDecisiones({ ...otro, cuerpo: b.cuerpo });
    b.tocar('data-estela', '3');
    expect(htmlDecisiones(otro).html).not.toContain('data-decidir');
    expect(texto(htmlDecisiones(otro).html!)).toContain('La elige el Gobernador, Néstor.');
  });

  test('en manos de los rebeldes no cambian nada ni se eligen', () => {
    const suya = { ...porElegir } as Asentamiento;
    expect(factorDeDecisiones(suya, 'factorCosteMuralla')).toBe(0.7);
    const tomada = { ...suya, tomada: { desde: 0 } } as unknown as Asentamiento;
    expect(factorDeDecisiones(tomada, 'factorCosteMuralla')).toBe(1);
    expect(cintaDeDecision(contextoDe(tomada))).toBe('');
  });

  test('las de una ciudad ajena se ven al cercarla o en el informe de mirarla de cerca', () => {
    const { proyeccion } = contextoDe({}, { instante: 10 }), informe = { heroeId: 'h', objetivo: { tipo: 'asentamiento', id: 'as-9' }, vistoEn: 0, expiraEn: 100, contenido: { asentamientoId: 'as-9', faccionId: 'f-2', heroesIds: [], guarnicion: [], decisiones: ['leva'] } };
    expect(htmlDecisionesAjenas(proyeccion, { id: 'as-9' })).toBe('');
    expect(texto(htmlDecisionesAjenas(proyeccion, { id: 'as-9', decisiones: ['gremial'] }))).toBe('Sus decisiones Gremial');
    expect(texto(htmlDecisionesAjenas({ ...proyeccion, informesDeInspeccion: [informe] } as never, { id: 'as-9' }))).toBe('Sus decisiones Leva');
  });
});

describe('ciudad arrasada', () => {
  const roto = (id: string, tipo: string, prioridad: number, extra: object = {}): object => ({ id, tipo, nivelInterno: 1, estado: 'en_cola', prioridad, arrasado: true, posicion: { x: 0, y: 0 }, ...extra });
  const oro = { almacen: { madera: { cantidad: 9e6, capacidad: 9e6 }, piedra: { cantidad: 9e6, capacidad: 9e6 }, oro: { cantidad: 9e6, capacidad: 9e6 } } };
  const arrasada = { ...oro, nivel: 2, edificios: [
    { id: 'cu', tipo: 'centroUrbano', nivelInterno: 1, estado: 'activo', posicion: { x: 0, y: 0 } },
    roto('t1', 'taberna', 5), roto('m1', 'mercado', 9), roto('t2', 'taberna', 5), roto('x', 'granFundicion', 7), { ...roto('n', 'vivienda', 8), arrasado: undefined },
  ] } as never;

  test('se rehace en el orden de la fila; lo que pide un nivel perdido espera aparte', () => {
    const c = contextoDe(arrasada), html = htmlRehacer(c).html!;
    expect(arrasados(c.asentamiento).map((e) => e.id)).toEqual(['m1', 'x', 't1', 't2']);
    expect([...html.matchAll(/data-roto="(\w+)"/g)].map((m) => m[1])).toEqual(['m1', 't1']);
    expect(texto(html)).toContain('Taberna ×2');
    expect(nivelPerdido(c.asentamiento)).toBeGreaterThan(2);
    expect(texto(html)).toMatch(/Esperan al nivel (III|IV|V)/);
    expect(texto(cintaDeArrasada(c))).toContain('Quedan 4 edificios por rehacer.');
    expect(cintaDeArrasada({ ...c, cargo: null })).not.toContain('data-cinta-ir');
  });

  test('una obra o una mejora en cola que pide un nivel perdido dice que lo espera', () => {
    const { asentamiento: a } = contextoDe({ nivel: 1 }), taller = { id: 'g', nivelInterno: 1, posicion: { x: 0, y: 0 } };
    expect(quEspera(a, { ...taller, tipo: 'vivienda', estado: 'en_cola' } as never)).toBe('Espera su turno en la cola.');
    expect(quEspera(a, { ...taller, tipo: 'granFundicion', estado: 'en_cola' } as never)).toMatch(/^Espera a que la ciudad vuelva a nivel (III|IV|V)\.$/);
    expect(quEspera(a, { ...taller, tipo: 'mercado', estado: 'activo', mejoraEnCola: 3 } as never)).toMatch(/^Espera a que la ciudad vuelva a nivel I+/);
  });

  test('cuesta y tarda la mitad que levantarlo con sus mejoras', () => {
    const def = datos.documentos.Economia_Construccion.EDIFICIO_CATALOGO.mercado, c = contextoDe(arrasada), uno = c.asentamiento.edificios.find((e) => e.id === 'm1')!;
    expect(costeDeRehacer(uno)).toEqual(Object.fromEntries(Object.entries(def.costo).map(([r, n]) => [r, Math.ceil(n / 2)])));
    expect(minutosDeRehacer(c.asentamiento, uno)).toBe(Math.round(def.tiempoConstruccionMinutos / 2));
    expect(costeDeRehacer({ ...uno, nivelInterno: 2 }).madera).toBeGreaterThan(costeDeRehacer(uno).madera!);
  });

  test('adelantar uno salta también las obras de en medio que no se ven aquí', async () => {
    const c = contextoDe(arrasada), b = botones();
    const toca = async (atributo: string, valor = ''): Promise<void> => { cablearRehacer({ ...c, cuerpo: b.cuerpo }); await b.tocar(atributo, valor); };
    await toca('data-roto', 't1');
    await toca('data-roto-mover', 'arriba');
    expect(vi.mocked(c.ejecutar).mock.calls.map(([orden, d]) => [orden, (d as { edificioId: string }).edificioId])).toEqual([['moverEnCola', 't1'], ['moverEnCola', 't1'], ['moverEnCola', 't1']]);
    vi.mocked(c.ejecutar).mockClear();
    await toca('data-roto-quitar');
    expect(vi.mocked(c.ejecutar).mock.calls[0]).toEqual(expect.arrayContaining(['quitarDeCola', expect.objectContaining({ edificioId: 't2' })]));
  });
});

test('avisa a la Facción de la decisión tomada y de a quién pasa una silla; a los demás, de nada', () => {
  reiniciarAvisos();
  const hecho = (codigo: string, version: number, payload: object, asentamientoId = 'as-1'): void => procesar({ codigo, version, mensaje: '', asentamientoId, payload } as never, 'h', 'recuperado');
  estadoCliente.proyeccionUltima = contextoDe({}, { nombresDeCompaneros: { 'h-2': 'Néstor', 'h-3': 'Áyax' } }).proyeccion;
  hecho('decision.elegida', 1, { decision: catalogoDeDecisiones().findIndex((d) => d.id === 'leva'), nivel: 3 });
  hecho('decision.elegida', 2, { decision: 0, nivel: 1 }, 'as-lejos');
  hecho('cargo.relevo', 3, { cargo: 'gobernador', faccionId: 'f', asentamientoId: 'as-1', relevadoId: 'h-2', heroeId: 'h' });
  hecho('cargo.relevo', 4, { cargo: 'rey', faccionId: 'f', relevadoId: 'h-2', heroeId: 'h-3' });
  hecho('cargo.relevo', 5, { cargo: 'tesorero', faccionId: 'f', asentamientoId: 'as-1', relevadoId: 'h' });
  hecho('cargo.relevo', 6, { cargo: 'rey', faccionId: 'f-2', relevadoId: 'h-9' });
  const avisos = [...historialDeAvisos()].sort((x, y) => x.version - y.version);
  expect(avisos.map((a) => a.texto.replaceAll('\u00a0', ' '))).toEqual([
    'Micenas elige Leva, su decisión del nivel III: Armar a la tropa cuesta −25 % y Guarnición −20 %.',
    'Néstor lleva días fuera: pierde la silla de Gobernador de Micenas, y pasa a ti.',
    'Néstor lleva días fuera: pierde el trono, y pasa a Áyax.',
    'Pierdes la silla de Tesorero de Micenas por llevar días fuera, y queda vacía.',
  ]);
  expect(avisos.map((a) => a.urgente === true)).toEqual([false, true, false, true]);
  estadoCliente.proyeccionUltima = null;
});
