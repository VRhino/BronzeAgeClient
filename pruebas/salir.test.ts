// «Salir al mundo»: tu tropa, las caravanas y su carga, quién viene y las órdenes con que se sale de cada sitio.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import type { LugarDeSalida } from '../src/ui/salidaLogica';
import { botones, contextoDe, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const avisar = vi.hoisted(() => vi.fn());
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: avisar }));
vi.mock('../src/ui/repintado', async (original) => ({ ...(await original<object>()), pintar: (raiz: { html?: string }, html: string, cablear?: () => void) => { raiz.html = html; cablear?.(); } }));

const { pintarVentanaSalida, reiniciarVentanaSalida } = await import('../src/ui/ventanaSalida');
const { admiteEjercito, enLaPuerta, salidaDe } = await import('../src/ui/salidaLogica');

const AQUI = { x: 0, y: 0 };
const CAMPAMENTO = { tipo: 'campamento' }, COLUMNA = { tipo: 'ejercito', ejercitoId: 'ej-1' };
const escuadra = (id: string, contenedor: object = CAMPAMENTO, costeLiderazgo = 3, extra: object = {}) => ({ id, nombre: id, tropaId: 'lanceros', cantidad: 20, unidades: 20, nivel: 1, moral: 100, costeLiderazgo, enGuarnicion: false, contenedor, ...extra });
const columna = (extra: object = {}) => ({ id: 'ej-1', tipo: 'personal', faccionId: 'f', liderId: 'h', participantes: [{ heroeId: 'h', unidoEn: 1 }], escuadronIds: [], caravanasAdjuntasIds: [], posicionActual: AQUI, estado: 'estacionado', suministro: {}, ...extra });
const caravana = (id: string, extra: object = {}) => ({ id, tipo: 'comercial', estado: 'disponible', faccionId: 'f', origenAsentamientoId: 'as-1', posicionActual: AQUI, carros: [{ tipoCarro: 'basico', animal: 'buey' }], capacidad: 200, contenido: {}, ...extra });
const fundacion = (extra: object = {}) => caravana('car-f', { tipo: 'construccion', capacidad: undefined, ...extra });
const convocatoria = (extra: object = {}) => ({ id: 'conv-1', lugar: { tipo: 'asentamiento', id: 'as-1' }, liderId: 'h', politicaDeUnion: 'aceptar', peticiones: [], soyLider: true, integrantes: [{ heroeId: 'h', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }], ...extra });
const conEjercito = (c: object = convocatoria()): object => ({ convocatorias: [c], miConvocatoriaId: (c as { id: string }).id });

const mundo = (p: object = {}, heroe: object = {}, a: object = {}): ProyeccionJugador => contextoDe(a as Partial<Asentamiento>, { campamentosMercenarios: [], ...p, heroe: { liderazgoBase: 10, loadouts: [], sequito: [], viveres: 35, escuadrones: [], almacenPersonal: {}, ...heroe } } as never).proyeccion;
const casa = (p: ProyeccionJugador): LugarDeSalida => ({ tipo: 'residencia', asentamiento: p.asentamientos[0]! });
const visita = (p: ProyeccionJugador): LugarDeSalida => ({ tipo: 'plazaAjena', asentamiento: p.asentamientos[0]! });
const campamento = (residentesIds: string[] = ['h'], id = 'camp-1') => (): LugarDeSalida => ({ tipo: 'campamento', campamento: { id, residentesIds, posicion: AQUI } } as unknown as LugarDeSalida);

/** La ventana abierta por una parte: `ve`, su HTML; `toca`, un clic en un botón a la vista; `ordenes`, lo mandado. */
function ventana(p: ProyeccionJugador, donde: (p: ProyeccionJugador) => LugarDeSalida, parte = '', rechaza: (tipo: string) => string | null = () => null) {
  reiniciarVentanaSalida(parte);
  const ordenes: [string, object][] = [], cerrar = vi.fn(), ejecutar = async (tipo: string, params: object): Promise<string | null> => { ordenes.push([tipo, params]); return rechaza(tipo); };
  const pinta = () => { const b = botones(), todos = b.cuerpo.querySelectorAll; b.cuerpo.querySelectorAll = ((x: string) => (x.startsWith('[') ? todos(x) : [])) as typeof todos; pintarVentanaSalida(b.cuerpo, p, donde(p), ejecutar, cerrar, () => {}); return b; };
  const ve = (): string => (pinta().cuerpo as unknown as { html: string }).html;
  return { ordenes, cerrar, ve, toca: async (atributo: string, valor = '', otros: Record<string, string> = {}) => {
    if (!ve().includes(valor ? `${atributo}="${valor}"` : atributo)) throw new Error(`No está a la vista: ${atributo} ${valor}`);
    await pinta().tocar(atributo, valor, otros);
    await new Promise((r) => setTimeout(r));
  } };
}
beforeEach(() => avisar.mockClear());

describe('tu tropa', () => {
  it('la que ya va en tu columna sale sin elegirla y cuenta para el Liderazgo', () => {
    const h = ventana(mundo({ ejercitos: [columna()] }, { escuadrones: [escuadra('s-1', COLUMNA), escuadra('s-2')] }), casa).ve();
    expect(h).not.toContain('data-escuadra="s-1"');
    expect(h).toMatch(/data-escuadra="s-2" aria-pressed="true"/);
    expect(texto(h)).toContain('6 de 10');
  });
  it('la que no cabe con ella no entra sola, y su botón sale apagado', () => {
    const h = ventana(mundo({ ejercitos: [columna()] }, { escuadrones: [escuadra('s-1', COLUMNA, 8), escuadra('s-2')] }), casa).ve();
    expect(h).toMatch(/data-escuadra="s-2" aria-pressed="false" disabled/);
    expect(texto(h)).toContain('8 de 10');
  });
  it('sin tropa libre se puede salir solo', async () => {
    const v = ventana(mundo(), casa);
    expect(texto(v.ve())).toContain('No tienes tropa libre aquí. Puedes salir solo.');
    await v.toca('data-salida', 'ir');
    expect(v.ordenes).toEqual([['salirAlMundo', { asentamientoId: 'as-1', heroeId: 'h', escuadronIds: [], carga: {} }]]);
    expect(v.cerrar).toHaveBeenCalled();
  });
  it('guardar el grupo manda solo las escuadras de aquí, no las de la guarnición ni las de escolta', async () => {
    const v = ventana(mundo({}, { loadouts: [{ id: 'l-1', displayName: 'Asalto', activo: true, squadIds: ['s-1', 's-2', 's-3'] }],
      escuadrones: [escuadra('s-1'), escuadra('s-2', CAMPAMENTO, 3, { enGuarnicion: true }), escuadra('s-3', { tipo: 'caravana' }), escuadra('s-4')] }), casa);
    expect(v.ve()).not.toContain('data-guardar-grupo');
    await v.toca('data-escuadra', 's-4');
    await v.toca('data-guardar-grupo');
    expect(v.ordenes).toEqual([['guardarLoadout', { loadoutId: 'l-1', displayName: 'Asalto', squadIds: ['s-1', 's-4'] }]]);
  });
  it('con un ejército en marcha se guarda en él cada cambio, y el orden se elige', async () => {
    const mio = { heroeId: 'h', escuadronIds: ['s-1', 's-2'], tropaIds: [], tropas: [], carga: {} };
    const v = ventana(mundo(conEjercito(convocatoria({ integrantes: [mio] })), { escuadrones: [escuadra('s-1'), escuadra('s-2')] }), casa);
    await v.toca('data-mover', '0:1');
    await v.toca('data-escuadra', 's-1');
    expect(v.ordenes.map(([t, x]) => [t, (x as { escuadronIds: string[] }).escuadronIds])).toEqual([['cambiarSeleccionDeConvocatoria', ['s-2', 's-1']], ['cambiarSeleccionDeConvocatoria', ['s-2']]]);
  });
  it('si te pasas del Liderazgo no se sale, y dice por qué', () => {
    const mio = { heroeId: 'h', escuadronIds: ['s-1', 's-2'], tropaIds: [], tropas: [], carga: {} };
    const h = ventana(mundo(conEjercito(convocatoria({ integrantes: [mio] })), { escuadrones: [escuadra('s-1', CAMPAMENTO, 6), escuadra('s-2', CAMPAMENTO, 6)] }), casa).ve();
    expect(texto(h)).toContain('Llevas más tropa de la que te deja tu Liderazgo.');
    expect(h).toMatch(/data-salida="ir"[^>]* disabled/);
  });
});

describe('qué caravanas esperan', () => {
  const seOfrecen = (h: string): string[] => [...h.matchAll(/data-vagon="(car-[^"]+)"/g)].map((m) => m[1]!);
  it('en casa: las libres de la flota y las que otro dejó aquí; ni en camino, ni con ruta, ni en el taller, ni de otra plaza', () => {
    const p = mundo({ caravanas: [caravana('car-1'), caravana('car-2', { estado: 'aparcada', origenAsentamientoId: 'as-9' }), caravana('car-3', { estado: 'en_transito' }), caravana('car-4', { origenAsentamientoId: 'as-9' }),
      caravana('car-5', { estado: 'en_taller' }), caravana('car-6', { estado: 'aparcada', posicionActual: { x: 90, y: 10 } }), caravana('car-7', { encargo: { modo: 'ruta' } }), fundacion(), fundacion({ id: 'car-9', origenAsentamientoId: 'as-9' })] });
    expect(seOfrecen(ventana(p, casa, 'carga').ve())).toEqual(['car-1', 'car-2', 'car-f']);
  });
  it('en el ejército de otro las elige su Líder', () => {
    const p = mundo({ ...conEjercito(convocatoria({ liderId: 'otro', soyLider: false })), caravanas: [caravana('car-1')], nombresDeCompaneros: { otro: 'Danae' } });
    const h = ventana(p, casa, 'carga').ve();
    expect(seOfrecen(h)).toEqual([]);
    expect(texto(h)).toContain('Las caravanas las elige Danae, que es el Líder.');
  });
  it('de visita, solo al Líder de un ejército ya hecho y en una plaza de su Facción', () => {
    const de = (c: object, a: object = {}) => seOfrecen(ventana(mundo({ caravanas: [caravana('car-1')], ejercitos: [columna(c)] }, {}, { casasCompradas: [], ...a }), visita, 'carga').ve());
    expect(de({ tipo: 'ejercito' })).toEqual(['car-1']);
    expect(de({ tipo: 'personal' })).toEqual([]);
    expect(de({ tipo: 'ejercito', liderId: 'otro' })).toEqual([]);
    expect(de({ tipo: 'ejercito' }, { faccionId: 'f-2' })).toEqual([]);
  });
  it('con la ciudad tomada no sale ninguna', () => {
    const h = ventana(mundo({ caravanas: [caravana('car-1')] }, {}, { tomada: { desde: 0 } }), casa).ve();
    expect(h).not.toContain('La carga');
    expect(texto(h)).toContain('no sale nada de su almacén ni ninguna caravana');
  });
  it('comercial va una como mucho: al elegir otra, la primera se queda', async () => {
    const v = ventana(mundo({ caravanas: [caravana('car-1'), caravana('car-2')] }), casa, 'carga');
    await v.toca('data-vagon', 'car-1');
    await v.toca('data-vagon', 'car-2');
    expect(v.ve()).toMatch(/data-vagon="car-1" aria-pressed="false"/);
    expect(v.ve()).toMatch(/data-vagon="car-2" aria-pressed="true"/);
  });
  it('el segundo toque en la elegida la deja; si ya va en tu columna, la suelta quien puede', async () => {
    const v = ventana(mundo({ caravanas: [caravana('car-1')] }), casa, 'carga');
    await v.toca('data-vagon', 'car-1');
    expect(v.ve()).toMatch(/data-vagon="car-1" aria-pressed="true"/);
    await v.toca('data-vagon', 'car-1');
    expect(v.ve()).toMatch(/data-vagon="car-1" aria-pressed="false"/);
    expect(v.ordenes).toEqual([]);
    const enColumna = async (liderId: string) => { const c = ventana(mundo({ caravanas: [caravana('car-1', { estado: 'adjunta' })], ejercitos: [columna({ tipo: 'ejercito', caravanasAdjuntasIds: ['car-1'], liderId })] }, {}, { casasCompradas: [] }), visita, 'carga'); await c.toca('data-vagon', 'carro'); await c.toca('data-vagon', 'car-1'); await c.toca('data-vagon', 'car-1'); return c.ordenes; };
    expect(await enColumna('h')).toEqual([['soltarCaravana', { ejercitoId: 'ej-1', caravanaId: 'car-1', heroeId: 'h' }]]);
    expect(await enColumna('otro')).toEqual([]);
  });
});

describe('las órdenes de salir', () => {
  it('de casa con una caravana: convoca y parte seguido, con lo que se le mete', async () => {
    const v = ventana(mundo({ caravanas: [caravana('car-1')] }, { escuadrones: [escuadra('s-1')] }, { almacen: { madera: { cantidad: 80, capacidad: 1000 } } }), casa, 'carga');
    await v.toca('data-vagon', 'car-1');
    await v.toca('data-meter', 'madera');
    await v.toca('data-meter', 'madera');
    expect(texto(v.ve())).toContain('Salir con la caravana');
    await v.toca('data-salida', 'ir');
    expect(v.ordenes).toEqual([['convocarEjercito', { heroeId: 'h', politicaDeUnion: 'preguntar', escuadronIds: ['s-1'], carga: {} }], ['partirConvocatoria', { heroeId: 'h', caravanas: [{ caravanaId: 'car-1', carga: { madera: 80 } }] }]]);
  });
  it('la de Fundación va marcada con el ejército y en el campamento; al salir tú solo de casa, no', async () => {
    const solo = ventana(mundo({ caravanas: [fundacion()] }), casa);
    await solo.toca('data-salida', 'ir');
    expect(solo.ordenes[0]![0]).toBe('salirAlMundo');
    const ejercito = ventana(mundo({ ...conEjercito(), caravanas: [fundacion()] }), casa);
    await ejercito.toca('data-salida', 'ir');
    expect(ejercito.ordenes).toEqual([['partirConvocatoria', { heroeId: 'h', caravanaFundacionId: 'car-f', caravanas: [] }]]);
    const camp = ventana(mundo({ caravanas: [fundacion({ origenAsentamientoId: undefined, origenCampamentoId: 'camp-1' })] }), campamento());
    await camp.toca('data-salida', 'ir');
    expect(camp.ordenes).toEqual([['salirDelCampamento', { campamentoId: 'camp-1', heroeId: 'h', escuadronIds: [], carga: {}, politicaDeUnion: 'aceptar', caravanaFundacionId: 'car-f' }]]);
  });
  it('de visita se engancha al salir; la que no puede se queda, y se avisa', async () => {
    const p = mundo({ caravanas: [caravana('car-1'), caravana('car-2', { nombre: 'La Veloz' })], ejercitos: [columna({ tipo: 'ejercito' })] }, {}, { casasCompradas: [], almacen: { trigo: { cantidad: 500, capacidad: 1000 } } });
    const v = ventana(p, visita, 'carga', (tipo) => (tipo === 'adjuntarCaravana' ? 'Ya va otra.' : null));
    await v.toca('data-vagon', 'car-2');
    await v.toca('data-salida', 'ir');
    expect(v.ordenes).toEqual([['salirDeAsentamiento', { asentamientoId: 'as-1', heroeId: 'h' }], ['adjuntarCaravana', { ejercitoId: 'ej-1', caravanaId: 'car-2', heroeId: 'h' }]]);
    expect(v.cerrar).toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledWith('La Veloz se ha quedado. Ya va otra.', true);
    const bien = ventana(p, visita, 'carga');
    await bien.toca('data-vagon', 'car-1');
    await bien.toca('data-meter', 'trigo');
    await bien.toca('data-salida', 'ir');
    expect(bien.ordenes[2]).toEqual(['cargarCaravana', { ejercitoId: 'ej-1', caravanaId: 'car-1', asentamientoId: 'as-1', recurso: 'trigo', cantidad: 50 }]);
  });
  it('de un pueblo y de una avanzada se sale con la columna', async () => {
    const pueblo = ventana(mundo(), () => ({ tipo: 'pueblo', pueblo: { id: 'pu-1' } }) as unknown as LugarDeSalida), avanzada = ventana(mundo(), () => ({ tipo: 'avanzada', avanzada: { id: 'av-1' } }) as unknown as LugarDeSalida);
    await pueblo.toca('data-salida', 'ir');
    await avanzada.toca('data-salida', 'ir');
    expect([...pueblo.ordenes, ...avanzada.ordenes]).toEqual([['salirDePueblo', { heroeId: 'h', puebloId: 'pu-1' }], ['salirDeAvanzada', { heroeId: 'h', avanzadaId: 'av-1' }]]);
    expect(pueblo.ve()).not.toContain('data-salida-parte');
  });
  it('si el servidor dice que no, la ventana sigue abierta', async () => {
    const v = ventana(mundo(), casa, '', () => 'La ciudad está cercada.');
    await v.toca('data-salida', 'ir');
    expect(v.cerrar).not.toHaveBeenCalled();
    expect(avisar).toHaveBeenCalledWith('La ciudad está cercada.', true);
  });
});

describe('dejar aquí una caravana de tu columna', () => {
  it('la suelta el Líder en una plaza de su Facción', async () => {
    const v = ventana(mundo({ caravanas: [caravana('car-1', { estado: 'adjunta', contenido: { piedra: 30 } })], ejercitos: [columna({ tipo: 'ejercito', caravanasAdjuntasIds: ['car-1'] })] }, {}, { casasCompradas: [], almacen: { trigo: { cantidad: 20, capacidad: 100 } } }), visita, 'carga');
    await v.toca('data-vagon', 'carro');
    await v.toca('data-vagon', 'car-1');
    await v.toca('data-meter', 'trigo');
    await v.toca('data-descargar', 'piedra');
    await v.toca('data-dejar', 'car-1');
    const base = { ejercitoId: 'ej-1', caravanaId: 'car-1' };
    expect(v.ordenes).toEqual([['cargarCaravana', { ...base, asentamientoId: 'as-1', recurso: 'trigo', cantidad: 20 }], ['descargarCaravana', { ...base, asentamientoId: 'as-1', recurso: 'piedra', cantidad: 30 }], ['soltarCaravana', { ...base, heroeId: 'h' }]]);
  });
  it('no se ofrece a quien no es el Líder, ni en otra Facción, ni la de Fundación fuera de donde se hizo', async () => {
    const abierta = async (c: object, x: object, a: object = {}): Promise<string> => { const v = ventana(mundo({ caravanas: [caravana('car-1', { estado: 'adjunta', ...c })], ejercitos: [columna({ tipo: 'ejercito', caravanasAdjuntasIds: ['car-1'], ...x })] }, {}, { casasCompradas: [], ...a }), visita, 'carga'); await v.toca('data-vagon', 'carro'); await v.toca('data-vagon', 'car-1'); return v.ve(); };
    expect(await abierta({}, {})).toContain('data-dejar');
    expect(await abierta({}, { liderId: 'otro' })).not.toContain('data-dejar');
    expect(await abierta({}, {}, { faccionId: 'f-2' })).not.toContain('data-dejar');
    const deFuera = { caravanasAdjuntasIds: [], caravanaFundacionId: 'car-1' };
    expect(await abierta({ tipo: 'construccion', origenAsentamientoId: 'as-9' }, deFuera)).not.toContain('data-dejar');
    expect(await abierta({ tipo: 'construccion' }, deFuera)).toContain('data-dejar');
  });
});

describe('quién viene', () => {
  const EN_CASA = { tipo: 'asentamiento', asentamientoId: 'as-1' };
  const contigo = { tipo: 'unirse', objetivo: { campo: 'heroeId', id: 'h' } };
  const suyo = (id: string, extra: object = {}) => ({ mercenarioId: id, comandanteId: 'h', liderazgo: 10, ubicacion: EN_CASA, escuadras: [{ id: `e-${id}`, tropaId: 'honderos', cantidad: 40, unidades: 40, nivel: 1, liderazgo: 2 }], ...extra });
  const NOMBRES = { m: 'Arnth', n: 'Bela', o: 'Cato', otro: 'Danae' };

  it('los de tu Séquito que están aquí, con su palanca; con uno que viene se sale en ejército', () => {
    const h = ventana(mundo({ nombresDeCompaneros: NOMBRES }, { sequito: [suyo('m', { orden: contigo }), suyo('n'), suyo('o', { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-2' } })] }), casa, 'gente').ve();
    expect(texto(h)).toContain('Arnth Viene contigo');
    expect(texto(h)).toContain('Bela Se queda aquí');
    expect(h).not.toContain('Cato');
    expect(texto(h)).toContain('Salir en ejército');
    expect(texto(h)).toContain('40 hombres');
  });
  it('la palanca le da la orden de venir o la de guardar la ciudad', async () => {
    const v = ventana(mundo({ nombresDeCompaneros: NOMBRES }, { sequito: [suyo('m', { orden: contigo }), suyo('n')] }), casa, 'gente');
    await v.toca('data-sequito', 'n');
    await v.toca('data-sequito', 'm');
    expect(v.ordenes).toEqual([['ordenarMercenario', { mercenarioIds: ['n'], tipo: 'unirse', objetivo: { heroeId: 'h' } }], ['ordenarMercenario', { mercenarioIds: ['m'], tipo: 'guardar', objetivo: { asentamientoId: 'as-1' } }]]);
  });
  it('desde un campamento se queda en tu ciudad; sin Facción no hay dónde dejarlo', () => {
    const enCampo = (faccionId?: string): string => ventana(mundo({ faccionId, nombresDeCompaneros: NOMBRES }, { ubicacion: { tipo: 'mercenarios', campamentoId: 'camp-1' }, sequito: [suyo('m', { orden: contigo, ubicacion: { tipo: 'mercenarios', campamentoId: 'camp-1' } })] }), campamento(), 'gente').ve();
    expect(enCampo('f')).toContain('data-sequito="m"');
    expect(enCampo()).toContain('Arnth');
    expect(enCampo()).not.toContain('data-sequito');
  });
  it('un mercenario tuyo enseña su tropa en el ejército que preparas y suma a tus hombres', () => {
    const p = mundo({ ...conEjercito(convocatoria({ integrantes: [{ heroeId: 'h', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }, { heroeId: 'm', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }] })), nombresDeCompaneros: NOMBRES }, { sequito: [suyo('m', { convocatoriaId: 'conv-1' })] });
    const h = ventana(p, casa, 'gente').ve();
    expect(h.split('data-sequito="m"')).toHaveLength(2);
    expect(texto(h)).toContain('40 hombres');
  });
  it('convocar lleva a quién se deja entrar, y al Líder le salen las peticiones', async () => {
    const v = ventana(mundo(), casa, 'gente');
    await v.toca('data-entra', 'preguntar');
    await v.toca('data-salida', 'convocar');
    expect(v.ordenes).toEqual([['convocarEjercito', { heroeId: 'h', politicaDeUnion: 'preguntar', escuadronIds: [], carga: {} }]]);
    const lider = ventana(mundo({ ...conEjercito(convocatoria({ peticiones: [{ heroeId: 'otro', pedidoEn: 0, expiraEn: 9e4, tropaIds: [] }, { heroeId: 'n', pedidoEn: 0, expiraEn: -1, tropaIds: [] }] })), nombresDeCompaneros: NOMBRES }), casa, 'gente');
    expect(lider.ve()).not.toContain('data-pide="n"');
    await lider.toca('data-pide', 'otro', { 'data-si': '' });
    await lider.toca('data-pide', 'otro');
    expect(lider.ordenes.map(([t, x]) => [t, (x as { aceptar: boolean }).aceptar])).toEqual([['responderPeticionDeConvocatoria', true], ['responderPeticionDeConvocatoria', false]]);
  });
  it('se une a los que se preparan aquí, salvo a los de un mercenario, y no si ya vas en un ejército', async () => {
    const otros = [convocatoria({ id: 'c-1', liderId: 'otro', soyLider: false, integrantes: [] }), convocatoria({ id: 'c-2', liderId: 'n', soyLider: false, integrantes: [] })];
    const facciones = [{ id: 'f', miembros: [{ heroeId: 'n', marca: 'mercenario', cargos: [] }] }], p = { convocatorias: otros, nombresDeCompaneros: NOMBRES, facciones };
    const v = ventana(mundo(p), casa, 'gente');
    expect(v.ve()).not.toContain('data-unirme="c-2"');
    await v.toca('data-unirme', 'c-1');
    expect(v.ordenes).toEqual([['unirseAConvocatoria', { heroeId: 'h', convocatoriaId: 'c-1', escuadronIds: [], carga: {} }]]);
    expect(ventana(mundo({ ...p, ejercitos: [columna({ tipo: 'ejercito' })] }), casa, 'gente').ve()).not.toContain('data-unirme');
  });
  it('los mercenarios a sueldo de la ciudad van y se quedan con su palanca', async () => {
    const aSueldo = (id: string, extra: object = {}) => ({ mercenarioId: id, trabajo: 'permanente', ubicacion: EN_CASA, escuadras: [], ...extra });
    const con = (c?: object) => mundo({ ...conEjercito(convocatoria(c)), facciones: [{ id: 'f', reyId: 'h', miembros: [{ heroeId: 'h', residenciaId: 'as-1', cargos: ['rey'] }] }], nombresDeCompaneros: NOMBRES }, {}, { contratos: [aSueldo('m'), aSueldo('n', { orden: { tipo: 'unirse', objetivo: { campo: 'convocatoriaId', id: 'conv-1' } } })] });
    const v = ventana(con(), casa, 'gente');
    await v.toca('data-a-sueldo', 'm', { 'aria-checked': 'false', 'data-a-sueldo': 'm' });
    await v.toca('data-a-sueldo', 'n', { 'aria-checked': 'true', 'data-a-sueldo': 'n' });
    expect(v.ordenes.map(([t]) => t)).toEqual(['ordenarMercenario', 'terminarOrdenMercenario']);
    const pide = ventana(con({ peticiones: [{ heroeId: 'n', pedidoEn: 0, expiraEn: 9e4, tropaIds: [] }] }), casa, 'gente').ve();
    expect([pide.includes('data-pide="n"'), pide.includes('data-a-sueldo="n"')]).toEqual([true, false]);
  });
  it('ejército solo se hace en casa, en un campamento o en una plaza de tu Facción', () => {
    const p = mundo(), de = (faccionId: string): LugarDeSalida => ({ tipo: 'plazaAjena', asentamiento: { id: 'as-3', faccionId } } as unknown as LugarDeSalida);
    expect([casa(p), campamento()(), de('f')].map((l) => admiteEjercito(p, l))).toEqual([true, true, true]);
    expect(admiteEjercito(p, de('f-2'))).toBe(false);
    expect(admiteEjercito({ ...p, faccionId: undefined } as unknown as ProyeccionJugador, casa(p))).toBe(false);
  });
});

describe('un ejército que espera a la puerta', () => {
  const suyo = (extra: object = {}) => columna({ id: 'ej-9', tipo: 'ejercito', liderId: 'otro', participantes: [{ heroeId: 'otro', unidoEn: 1 }], politicaDeUnion: 'aceptar', ...extra });
  const cuales = (ejercitos: object[], heroe: object = { escuadrones: [escuadra('s-1')] }, donde = casa): string[] => { const p = mundo({ ejercitos }, heroe); return enLaPuerta(salidaDe(p, donde(p))).map((x) => x.id); };
  it('sale el de tu Facción que admite gente, si tienes tropa en casa', () => {
    expect(cuales([suyo()])).toEqual(['ej-9']);
    expect(cuales([suyo({ politicaDeUnion: 'rechazar' })])).toEqual([]);
    expect(cuales([suyo({ posicionActual: { x: 400, y: 0 } })])).toEqual([]);
    expect(cuales([suyo({ tipo: 'personal' })])).toEqual([]);
    expect(cuales([suyo()], { escuadrones: [] })).toEqual([]);
    expect(cuales([suyo()], undefined, visita)).toEqual([]);
  });
  it('te sumas con la tropa elegida y la ventana se cierra', async () => {
    const v = ventana(mundo({ ejercitos: [suyo()], nombresDeCompaneros: { otro: 'Danae' } }, { escuadrones: [escuadra('s-1')] }), casa, 'gente');
    expect(texto(v.ve())).toContain('Danae Espera a la puerta con 1 héroe');
    await v.toca('data-a-la-puerta', 'ej-9');
    expect(v.ordenes).toEqual([['unirseAEjercito', { ejercitoId: 'ej-9', asentamientoId: 'as-1', heroeId: 'h', escuadronIds: ['s-1'], carga: {} }]]);
    expect(v.cerrar).toHaveBeenCalled();
  });
});
