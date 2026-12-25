// La guía de quien llega: por qué capítulo va, qué pasos tiene y adónde lleva cada botón (`ui/capitulos.ts`), las dos cartas (`ui/eligeCasa.ts`) y el tablón del campamento (`ui/tablonCampamento.ts`).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContextoCampamento } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', () => ({ confirmar: async () => true }));
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: vi.fn() }));

const { costoDeRefundacion } = await import('../src/apiCliente');
const { bandidosDeLaGuia, guiaDe, pasoQueToca } = await import('../src/ui/capitulos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { cablearGuia, htmlLibro } = await import('../src/ui/guia');
const { elegirCarta } = await import('../src/ui/eligeCasa');
const { cablearTablonDeCampamento, htmlTablonDeCampamento } = await import('../src/ui/tablonCampamento');

let PRECIO: Record<string, number> = {};
beforeAll(async () => { await new Promise<void>((listo) => { if (costoDeRefundacion(listo)) listo(); }); PRECIO = costoDeRefundacion()!; });

const camp = (extra: object = {}) => ({ id: 'camp-1', posicion: { x: 100, y: 100 }, residentesIds: ['h'], fondos: {}, faccionesQueBuscan: [], encargos: [], ...extra });
const mision = (id: string, estado: string, avances: Record<string, number> = {}) => ({ id, titulo: id, texto: '', estado, condiciones: Object.entries(avances).map(([contador, avance]) => ({ contador, avance, umbral: 1 })), recompensas: [], participacion: 0 });
interface Caso { capitulo?: number; rama?: 'unirse' | 'fundar'; avances?: Record<string, number>; heroe?: object; p?: object }
/** Tu héroe, dentro del campamento donde vive o, si `p` trae su columna, en el mundo. */
function proy({ capitulo = 1, rama, avances = {}, heroe = {}, p = {} }: Caso = {}): ProyeccionJugador {
  const id = `C${capitulo}${capitulo > 2 && capitulo < 6 ? (rama === 'unirse' ? 'U' : 'F') : ''}`, fuera = 'ejercitos' in p;
  return contextoDe({}, {
    faccionId: undefined, asentamientos: [], asentamientosConocidos: [], caravanas: [], directorioFacciones: [], campamentosMercenarios: [camp()], misiones: { heroe: [mision(id, 'activa', avances)], plaza: [], faccion: [] }, ...p,
    heroe: { classDefinitionId: 'arco_lanza', residenciaId: 'camp-1', ubicacion: fuera ? { tipo: 'columna', ejercitoId: 'ej-1' } : { tipo: 'mercenarios', campamentoId: 'camp-1' }, almacenPersonal: {}, capitulo, rama, capitulosSaltados: [], ...heroe },
  } as never).proyeccion;
}
const columna = (x: number, extra: object = {}) => ({ id: 'ej-1', liderId: 'h', posicionActual: { x, y: 100 }, participantes: [{ heroeId: 'h' }], suministro: {}, ...extra });
const toca = (p: ProyeccionJugador) => pasoQueToca(guiaDe(p)!.va);
const F1 = { faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Troya', reyId: 'h', miembros: [{ heroeId: 'h', rango: 'ciudadano', cargos: [] }] }] };
const RECLUTA = { faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Troya', reyId: 'otro', miembros: [{ heroeId: 'h', rango: 'recluta', cargos: [] }] }] };
const caravana = (estado: string) => ({ caravanas: [{ id: 'car-1', tipo: 'construccion', estado, faccionId: 'f-1' }] });

describe('por qué capítulo vas', () => {
  test('el que te toca, con sus pasos; el que está por cobrar va delante; el saltado no cuenta como hecho', () => {
    const { va, todos } = guiaDe(proy({ capitulo: 3, rama: 'fundar', heroe: { capitulosSaltados: [2] } }))!;
    expect([va.n, va.estado, va.pasos.length]).toEqual([3, 'ahora', 2]);
    expect(todos.map((x) => x.estado)).toEqual(['hecho', 'saltado', 'ahora', 'luego', 'luego', 'luego']);
    expect(guiaDe(proy({ capitulo: 2, p: { misiones: { heroe: [mision('C1', 'cumplida'), mision('C2', 'activa')], plaza: [], faccion: [] } } }))!.va).toMatchObject({ n: 1, estado: 'cobrar', mision: 'C1' });
  });
  test('sin carta, el tercero solo ofrece elegirla; pasados los seis, no hay guía', () => {
    expect(guiaDe(proy({ capitulo: 3, p: { misiones: { heroe: [], plaza: [], faccion: [] } } }))!.va).toMatchObject({ sinCarta: true, pasos: [] });
    expect(guiaDe(proy({ capitulo: 0, p: { misiones: { heroe: [mision('C6', 'reclamada')], plaza: [], faccion: [] } } }))).toBeNull();
  });
});

describe('adónde lleva el botón', () => {
  test('los primeros bandidos: dentro, salir; fuera, los más flojos y del campamento antes que otros más cerca, y son los que llevan la flecha', () => {
    expect(toca(proy())?.boton?.[1]).toEqual({ tipo: 'salir' });
    const p = proy({ p: { ejercitos: [columna(130)], campamentosBandidos: [
      { id: 'fuerte', nivel: 3, posicion: { x: 129, y: 100 }, campamentoMercenariosId: 'camp-1' }, { id: 'cerca', nivel: 1, posicion: { x: 131, y: 100 } }, { id: 'suyo', nivel: 1, posicion: { x: 90, y: 90 }, campamentoMercenariosId: 'camp-1' },
    ] } });
    expect(toca(p)?.boton?.[1]).toMatchObject({ tipo: 'bandidos', id: 'suyo' });
    expect(bandidosDeLaGuia(p)).toBe('suyo');
    expect(toca(proy({ capitulo: 3, rama: 'fundar', p: { ...F1, ejercitos: p.ejercitos, campamentosBandidos: p.campamentosBandidos } }))?.boton?.[1]).toMatchObject({ tipo: 'bandidos', id: 'suyo' });
  });
  test('con botín: lejos, vuelve; a la puerta, entra; dentro, abre el Fondo', () => {
    const con = (x: number) => proy({ capitulo: 3, rama: 'fundar', p: { ...F1, ejercitos: [columna(x, { suministro: { madera: 15 } })] } });
    expect(toca(con(140))?.boton?.[1]).toEqual({ tipo: 'marchar', posicion: { x: 100, y: 100 } });
    expect(toca(con(101))?.boton?.[1]).toEqual({ tipo: 'entrar', en: { campamentoId: 'camp-1' } });
    expect(toca(proy({ capitulo: 3, rama: 'fundar', heroe: { almacenPersonal: { madera: 15 } }, p: F1 }))?.boton).toEqual(['Poner lo que llevas', { tipo: 'ventana', ventana: 'fondo' }]);
  });
  test('con todo puesto se compra, también si el Fondo se vio dentro y fuera no llega; un Recluta no la compra', () => {
    const lleno = [camp({ id: 'camp-9', fondos: { 'f-1': PRECIO } })], de = (p: object) => toca(proy({ capitulo: 3, rama: 'fundar', p }));
    expect(de({ ...RECLUTA, campamentosMercenarios: lleno })?.boton).toBeUndefined();
    expect(de({ ...F1, campamentosMercenarios: lleno })?.nota).toBe('Ya está todo: cómprala.');
    expect(de({ ...F1, campamentosMercenarios: [camp({ id: 'camp-9' })], ejercitos: [columna(140)] })?.nota).toBe('Ya está todo: cómprala.');
  });
  test('con la caravana dentro, salir con ella; llevándola, elegir dónde, si eres su Líder; perdida, llenar otra', () => {
    const de = (p: object) => toca(proy({ capitulo: 4, rama: 'fundar', p }));
    expect(de({ ...F1, ...caravana('disponible') })?.boton?.[0]).toBe('Salir con la caravana');
    expect(de({ ...RECLUTA, ...caravana('disponible') })?.boton).toBeUndefined();
    expect(de({ ...F1, ...caravana('adjunta'), ejercitos: [columna(200, { caravanaFundacionId: 'car-1' })] })?.boton?.[1]).toEqual({ tipo: 'fundar' });
    expect(de({ ...F1, ...caravana('adjunta'), ejercitos: [columna(200, { caravanaFundacionId: 'car-1', liderId: 'otro' })] })?.boton).toBeUndefined();
    expect(de(F1)).toMatchObject({ texto: 'Funda tu ciudad', nota: 'Os habéis quedado sin caravana: llenad otra.', boton: ['Salir a por ellos', { tipo: 'salir' }] });
  });
  test('en la ciudad nueva, antes de levantar nada hay que sentarse a mandar', () => {
    const en = (cargos: object, f: object = F1) => toca(proy({ capitulo: 4, rama: 'fundar', avances: { ciudad_fundada: 1 }, p: { ...f, asentamientos: [{ id: 'as-1', faccionId: 'f-1', posicion: { x: 0, y: 0 }, cargos }] } }));
    expect(en({})?.boton).toEqual(['Ver las sillas', { tipo: 'ventana', ventana: 'gobierno', parte: 'cargos' }]);
    expect(en({}, RECLUTA)?.boton).toBeUndefined();
    expect(en({ maestroObrasId: 'h' })?.boton?.[1]).toEqual({ tipo: 'ventana', ventana: 'territorio' });
  });
  test('marcada la aldea, llevarle a la obra lo que le falta; con todo entregado, esperar; una mina no cuenta como la cantera', () => {
    estadoCliente.mapaCache = { mapa: { nodos: [{ id: 'n-cobre', tipo: 'cobre' }, { id: 'n-piedra', tipo: 'piedra' }] } } as never;
    const obra = (extra: object) => ({ id: 'obra-1', propia: true, tipo: 'aldea', posicion: { x: 40, y: 100 }, requerido: { madera: 200 }, entregado: { madera: 50 }, ...extra });
    const en = (o: object, avances: object = {}, p: object = {}) => toca(proy({ capitulo: 4, rama: 'fundar', avances: { ciudad_fundada: 1, ...avances }, p: { ...F1, obrasDeMapa: [obra(o)], asentamientos: [{ id: 'as-1', faccionId: 'f-1', posicion: { x: 0, y: 0 }, cargos: { gobernadorId: 'h' } }], ...p } }));
    expect(en({})).toMatchObject({ bienes: [{ recurso: 'madera', hay: 50, de: 200 }], boton: ['Salir con ello', { tipo: 'salir' }] });
    expect(en({}, {}, { asentamientos: [], ejercitos: [columna(140)] })?.boton).toEqual(['Ir a la obra', { tipo: 'obra', id: 'obra-1', posicion: { x: 40, y: 100 } }]);
    expect(en({ terminaEn: 1 })).toMatchObject({ texto: 'Levanta una aldea', nota: 'La obra ya tiene todo: espera a que acabe.' });
    expect(en({ terminaEn: 1 })?.boton).toBeUndefined();
    expect(en({ propia: false })?.boton?.[0]).toBe('Abrir Territorio');
    expect(en({ tipo: 'pueblo', nodoId: 'n-piedra' }, { aldea_en_pie: 1 })?.boton?.[0]).toBe('Salir con ello');
    expect(en({ tipo: 'pueblo', nodoId: 'n-cobre' }, { aldea_en_pie: 1 })?.boton?.[0]).toBe('Abrir Territorio');
  });
  test('quien se quedó sin Facción a medio camino vuelve a buscar casa', () => {
    expect(toca(proy({ capitulo: 4, rama: 'unirse' }))?.boton?.[1]).toEqual({ tipo: 'ventana', ventana: 'tablon' });
    expect(toca(proy({ capitulo: 5, rama: 'unirse', p: { ejercitos: [columna(140)] } }))?.boton?.[1]).toEqual({ tipo: 'faccion', lado: 'entrar' });
    expect(toca(proy({ capitulo: 4, rama: 'fundar' }))?.boton?.[1]).toEqual({ tipo: 'faccion', lado: 'crear' });
  });
});

test('saltar un capítulo se pregunta antes', async () => {
  const p = proy(), g = guiaDe(p)!, b = botones(), ejecutar = vi.fn(async () => null), mirar = vi.fn();
  cablearGuia(b.cuerpo, g, { proyeccion: p, ejecutar, hacer: vi.fn() }, mirar);
  await b.tocar('data-ec-salta', 'duda');
  expect(ejecutar).not.toHaveBeenCalled();
  expect(mirar).toHaveBeenCalled();
  expect(texto(htmlLibro(p, g))).toContain('Te quedas sin su premio.');
  await b.tocar('data-ec-salta', 'si');
  expect(ejecutar).toHaveBeenCalledWith('saltarCapitulo', expect.objectContaining({ capitulo: 1 }));
});

test('elegir carta la manda una vez, y no si ya está fijada', async () => {
  const b = { disabled: false, toggleAttribute: () => {} } as unknown as HTMLButtonElement, elige = async (rama: 'unirse' | 'fundar', heroe: object = {}, buscan: object[] = []) => {
    const ejecutar = vi.fn(async () => null), hacer = vi.fn();
    await elegirCarta({ proyeccion: proy({ capitulo: 3, heroe, p: { campamentosMercenarios: [camp({ faccionesQueBuscan: buscan })] } }), ejecutar, hacer }, b, rama);
    return [ejecutar.mock.calls.length, hacer.mock.calls[0]?.[0]];
  };
  expect(await elige('fundar')).toEqual([1, { tipo: 'faccion', lado: 'crear' }]);
  expect(await elige('unirse', {}, [{ id: 'f-2' }])).toEqual([1, { tipo: 'ventana', ventana: 'tablon' }]);
  expect(await elige('unirse', { rama: 'unirse' })).toEqual([0, { tipo: 'faccion', lado: 'entrar' }]);
  expect(await elige('unirse', { rama: 'fundar', ramaFija: true })).toEqual([0, { tipo: 'faccion', lado: 'entrar' }]);
});

describe('el tablón del campamento', () => {
  const HATTI = { id: 'f-2', nombre: 'Hatti', nivel: 2, ciudadanos: 3, ciudadanosMaximo: 20, puerta: 'abierta', conectadosHoy: 2, busca: 'Gente con ganas', ciudad: { x: 140, y: 100 } };
  function tablon({ campamento = {}, ...caso }: Caso & { campamento?: object } = {}) {
    const c = camp({ faccionesQueBuscan: [HATTI], encargos: ['T1', 'T2', 'T3'].map((id) => ({ ...mision(id, 'activa'), recompensas: [{ tipo: 'monedas', cantidad: 100 }] })), ...campamento }), p = proy({ capitulo: 3, ...caso, p: { directorioFacciones: [HATTI], campamentosMercenarios: [c], ...caso.p } });
    const x = { ...contextoDe({}, {}), proyeccion: p, campamento: c, hacer: vi.fn() } as unknown as ContextoCampamento;
    return { c: x, ...enUso(htmlTablonDeCampamento as never, cablearTablonDeCampamento as never, x) };
  }
  test('sin Facción: quién busca gente y los tres encargos, cada uno con lo que se hace', async () => {
    const t = tablon();
    expect(texto(t.ve())).toMatch(/Buscan gente.*Hatti.*2 hoy.*Entrar.*Gente con ganas.*Encargos del campamento.*\+100/);
    await t.toca('data-fa-pide', 'f-2');
    expect(t.c.ejecutar).toHaveBeenCalledWith('solicitarIngreso', expect.objectContaining({ faccionId: 'f-2' }));
    await t.toca('data-ec-encargo', 'T1');
    expect(t.c.ir).toHaveBeenCalledWith('mercenarios');
    await t.toca('data-ec-encargo', 'T2');
    expect(t.c.verEnMapa).toHaveBeenCalledWith({ x: 140, y: 100 });
  });
  test('la ciudad que visitar vale aunque su Facción pida permiso para entrar', async () => {
    const t = tablon({ campamento: { faccionesQueBuscan: [{ ...HATTI, ciudad: undefined }, { ...HATTI, puerta: 'con_permiso', ciudad: { x: 7, y: 8 } }] } });
    await t.toca('data-ec-encargo', 'T2');
    expect(t.c.verEnMapa).toHaveBeenCalledWith({ x: 7, y: 8 });
  });
  test('en la espera tras dejar una Facción no se puede entrar', () => {
    expect(tablon({ heroe: { faccionLibreEn: 3_600_000 } }).ve()).toMatch(/data-fa-pide="f-2" disabled/);
  });
  test('si nadie busca gente, salen las dos cartas y no hay ciudad que visitar', () => {
    const t = tablon({ campamento: { faccionesQueBuscan: [] } }).ve();
    expect(texto(t)).toMatch(/Nadie busca gente ahora.*Funda la tuya/);
    expect(t).not.toContain('data-ec-encargo="T2"');
  });
  test('con Facción y sin ciudad: llenar la caravana, con lo que ya tienes contado', () => {
    const t = tablon({ heroe: { almacenPersonal: { madera: 1e4 } }, p: F1 });
    expect(texto(t.ve())).toMatch(new RegExp(`aún no tiene ciudad.*${PRECIO['madera']} /${PRECIO['madera']}`));
    expect(t.ve()).not.toContain('data-ec-carta');
  });
  test('la que perdió su ciudad tiene dos salidas: llenar otra caravana o irse a otra Facción', async () => {
    const t = tablon({ campamento: { faccionesQueBuscan: [HATTI, { ...HATTI, id: 'f-1', nombre: 'Troya' }] }, p: { ...F1, misiones: { heroe: [], plaza: [], faccion: [mision('F1', 'reclamada')] } } });
    expect(texto(t.ve())).toMatch(/Troya se ha quedado sin ciudad.*Dejas Troya y esperas \d+ h.*Seguís siendo Troya/);
    expect(t.ve()).toContain('data-fa-pide="f-2"');
    expect(t.ve()).not.toContain('data-fa-pide="f-1"');
    await t.toca('data-ec-carta', 'fundar');
    await t.toca('data-ec-carta', 'unirse');
    expect((t.c.hacer as ReturnType<typeof vi.fn>).mock.calls.map(([a]) => a)).toEqual([{ tipo: 'ventana', ventana: 'fondo' }, { tipo: 'faccion', lado: 'entrar' }]);
    expect(t.c.ejecutar).not.toHaveBeenCalled();
  });
});
