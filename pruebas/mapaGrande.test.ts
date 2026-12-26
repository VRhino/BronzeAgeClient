// El mapa grande y el minimapa: qué se enseña según las capas y el cargo, qué se toca y qué órdenes salen.
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Caravana } from '../src/tiposDominio';
import medidas from '../src/dibujos/medidas.json';
import { contextoDe, texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { capasPuestas, cambiarCapa, cultivoPuesto, gruposDeCapas, ponerVista, vistaPuesta } = await import('../src/mapa/capas');
const { cosasDelMapa, plazasDelMapa } = await import('../src/mapa/cosas');
const { plazasDelMinimapa } = await import('../src/mapa/minimapa');
const { tocadas } = await import('../src/mapa/pintar');
const { peligroEn, rutaCerca } = await import('../src/mapa/rutas');
const { distancias, quitarMotas } = await import('../src/mapa/suelo');
const { tieneCargo } = await import('../src/ui/cargosPlaza');
const { htmlDeCargo } = await import('../src/ui/mapaGrande');

afterEach(() => ponerVista('Todo'));

test('la aldea ganadera se pinta del tamaño de una cantera, aunque su dibujo sea mayor', () => {
  const pueblo = (id: string, tipo: string, cultivo?: string): object => ({ id, tipo, cultivo, madreId: 'as-1', propio: true, posicion: { x: 1, y: 1 }, almacen: {}, capacidad: 1 });
  const p = contextoDe({}, { pueblos: [pueblo('g', 'aldeaAgricola', 'ganado'), pueblo('c', 'cantera')] } as Partial<ProyeccionJugador>).proyeccion;
  const [ganadera, cantera] = cosasDelMapa(p, new Set(['pueblos'])).map((c) => (medidas as unknown as Record<string, number[]>)[c.dibujo]![0]! * c.parte);
  expect(ganadera! / cantera!).toBeCloseTo(1.1, 1);
});

describe('las capas', () => {
  test('sin cargo no salen las rutas, el Orden ni la comida, aunque estén puestas', () => {
    const ids = (cargo: boolean): string[] => gruposDeCapas([], cargo).flatMap((g) => g.capas.map((c) => c.id));
    for (const id of ['circuitos', 'riesgo', 'orden', 'comida']) {
      expect(ids(true)).toContain(id);
      expect(ids(false)).not.toContain(id);
      expect(capasPuestas(true).has(id)).toBe(true);
      expect(capasPuestas(false).has(id)).toBe(false);
    }
  });

  test('una vista cambia todas de golpe, y tocar una capa la deshace', () => {
    ponerVista('Limpio');
    expect([...capasPuestas(true)]).toEqual(['territorios']);
    expect(vistaPuesta()).toBe('Limpio');
    cambiarCapa('bandidos');
    expect(vistaPuesta()).toBe('');
  });

  test('solo se mira la tierra de un cultivo a la vez, y de los que sabe la Facción', () => {
    cambiarCapa('trigo');
    cambiarCapa('vid');
    expect(cultivoPuesto(['trigo', 'vid'])).toBe('vid');
    expect(cultivoPuesto(['trigo'])).toBeUndefined();
    expect(gruposDeCapas(['vid'], true).flatMap((g) => g.capas).map((c) => c.nombre)).toContain('Tierra de la vid');
  });
});

const plaza = (id: string, x: number, y: number, faccionId = 'f') => ({ id, nombre: id, posicion: { x, y }, nivel: 2, faccionId, zona: [], tieneMuralla: false, mercadoActivo: false });
const mundo = (p: object): ProyeccionJugador => contextoDe({}, { asentamientos: [], ...p } as Partial<ProyeccionJugador>).proyeccion;

describe('lo que hay en el mapa', () => {
  test('cada cosa sale solo con su capa; el enemigo lleva otra figura que el aliado', () => {
    const ajeno = (id: string, faccionId: string) => ({ id, faccionId, tipo: 'ejercito', posicionActual: { x: 1, y: 1 }, participantes: 3, heroeIds: [], caravanasAdjuntasIds: [] });
    const relacion = (tipo: string, faccionBId: string) => ({ id: tipo, tipo, estado: 'activa', faccionAId: 'f', faccionBId });
    const p = mundo({ ejercitos: [], ejercitosAvistados: [ajeno('a', 'amiga'), ajeno('e', 'mala')], relaciones: [relacion('alianza', 'amiga'), relacion('guerra', 'mala')] });
    const de = (...capas: string[]): string[] => cosasDelMapa(p, new Set(capas)).map((c) => `${c.sel!.id} ${c.dibujo}`);
    expect(de()).toEqual([]);
    expect(de('ejercitos')).toEqual(['a ejercito']);
    expect(de('enemigos')).toEqual(['e ejercitoEn']);
  });

  test('lo que le pasa a una plaza sale a su lado; la que recuerdas, tenue', () => {
    const p = mundo({ asentamientosAvistados: [{ ...plaza('Siyannu', 0, 0), levantamiento: { batallaEn: 9 } }], asentamientosConocidos: [{ asentamientoId: 'Halab', nombre: 'Halab', faccionId: 'x', nivel: 4, posicion: { x: 9, y: 9 }, conocidoEn: 0 }],
      plazasPropias: [{ id: 'Siyannu', comida: { estado: 'grave', coberturaMedia: 0.4 } }] });
    const [siyannu, halab] = plazasDelMapa(p, new Set(['levantamientos', 'comida']));
    expect(siyannu!.avisos).toEqual(['levanta', 'hambre']);
    expect(plazasDelMapa(p, new Set())[0]!.avisos).toEqual([]);
    expect([siyannu!.tenue, halab!.tenue, halab!.dibujo]).toEqual([false, true, 'ciudad4']);
  });

  test('dentro de un pueblo sales a su lado; dentro de una plaza lo dice ella', () => {
    const columna = (dentroDe?: string) => ({ ejercitos: [{ id: 'ej', dentroDe, estado: 'guarnecido', posicionActual: { x: 5, y: 5 }, participantes: [{ heroeId: 'h' }] }] });
    const tu = (x: object) => cosasDelMapa(mundo(x), new Set()).filter((c) => c.tono === 'tu').map((c) => Boolean(c.junto));
    expect(tu(columna())).toEqual([false]);
    expect(tu({ ...columna('pu-1'), heroe: { ubicacion: { tipo: 'pueblo', puebloId: 'pu-1' } } })).toEqual([true]);
    expect(tu({ ...columna('as-1'), heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' } } })).toEqual([]);
  });

  test('en el minimapa, las plazas que caben en su sitio y de las tuyas lejanas una por lado', () => {
    const p = mundo({ asentamientosAvistados: [plaza('cerca', 20, 0, 'otra'), plaza('este', 300, 0), plaza('mas-al-este', 500, 10), plaza('norte', 0, -400), plaza('ajena', 0, 400, 'otra')] });
    const l = plazasDelMinimapa(plazasDelMapa(p, new Set()), 'f', { x: 0, y: 0 }, 80);
    expect(l.map((x) => [x.plaza.nombre, x.dentro])).toEqual([['cerca', true], ['este', false], ['norte', false]]);
  });

  test('se toca lo de encima, y con ello lo que pisa el mismo sitio', () => {
    const t = (id: string, x: number, y: number) => ({ sel: { tipo: 't', id }, x, y, x0: x - 20, x1: x + 20, y0: y - 40, y1: y });
    const l = [t('detras', 100, 100), t('delante', 104, 104), t('lejos', 300, 100)];
    expect(tocadas(l, 100, 90).map((s) => s.id)).toEqual(['delante', 'detras']);
    expect(tocadas(l, 100, 118).map((s) => s.id)).toEqual(['delante', 'detras']);
    expect(tocadas(l, 200, 100)).toEqual([]);
  });
});

describe('las rutas', () => {
  const recta = Array.from({ length: 11 }, (_, i) => ({ x: i * 20, y: 0 }));
  test('peligra el trozo que pasa cerca de unos bandidos, no la ruta entera', () => {
    const { peligro, amenazan } = peligroEn([recta], [{ id: 'b1', posicion: { x: 100, y: 10 } }, { id: 'b2', posicion: { x: 100, y: 90 } }]);
    expect(amenazan).toEqual(['b1']);
    expect(peligro.map((l) => l.map((q) => q.x))).toEqual([[80, 100, 120]]);
  });
  test('se elige tocando la línea, entre dos de sus puntos', () => {
    const r = { caravana: { id: 'c1' } as Caravana, plazas: [], tramos: [recta], peligro: [], amenazan: [] };
    expect(rutaCerca([r], { x: 50, y: 3 }, 5)).toBe('c1');
    expect(rutaCerca([r], { x: 50, y: 9 }, 5)).toBeNull();
  });
});

describe('lo del cargo en la carta', () => {
  const caravana = { id: 'c1', nombre: 'Grano', tipo: 'comercial', estado: 'esperando', origenAsentamientoId: 'as-1', posicionActual: { x: 0, y: 0 }, contenido: {}, carros: [], encargo: { modo: 'ruta', destinoAsentamientoId: 'as-2', paradaOrigen: { dejar: [], recoger: [] }, paradaDestino: { dejar: [], recoger: [] }, masParadas: [], vueltas: 1, paradaActual: 'origen', tramo: 0, fase: '', cancelado: false } };
  const carta = (cargos: object, casasCompradas = ['h']): string => {
    const c = contextoDe({ cargos, casasCompradas } as never, { caravanas: [caravana] } as never), p = { ...c.proyeccion, plazasPropias: [c.asentamiento] };
    return htmlDeCargo(p, { tipo: 'caravana', id: 'c1' }, [{ caravana: caravana as unknown as Caravana, plazas: ['as-1', 'as-2'], tramos: [], peligro: [], amenazan: [] }]);
  };
  test('quien lleva la flota de su plaza manda volver a la caravana; los demás leen por qué no', () => {
    expect(carta({ gobernadorId: 'h' })).toContain('data-mg-ya');
    expect(carta({ generalId: 'h' })).not.toContain('data-mg-ya');
    expect(texto(carta({ generalId: 'h' }))).toContain('Las rutas las llevan el Gobernador');
    expect(texto(carta({ gobernadorId: 'h' }, []))).toContain('Solo quien vive en la ciudad');
    expect(carta({})).toBe('');
  });
  test('tiene cargo quien reina o se sienta en alguna plaza', () => {
    expect(tieneCargo(mundo({ facciones: [{ id: 'f', reyId: 'h' }] }))).toBe(true);
    expect(tieneCargo(mundo({ facciones: [{ id: 'f', reyId: 'x' }], plazasPropias: [{ id: 'as-1', cargos: { tesoreroId: 'h' } }] }))).toBe(true);
    expect(tieneCargo(mundo({ facciones: [{ id: 'f', reyId: 'x' }], plazasPropias: [{ id: 'as-1', cargos: { tesoreroId: 'y' } }] }))).toBe(false);
  });
});

describe('el suelo', () => {
  test('la distancia de cada celda a la orilla más cercana', () => {
    const d = distancias(Uint8Array.from([1, 0, 0, 0, 0, 0, 0, 0, 0]), 3, 3);
    expect([d[0], d[2], d[4], d[8]].map((x) => Math.round(x! * 100) / 100)).toEqual([0, 2, 1.41, 2.83]);
  });
  test('un charco de una celda desaparece y el mar se queda', () => {
    const m = Uint8Array.from([1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0]);
    quitarMotas(m, 4, 3, 1, 2);
    expect([...m]).toEqual([1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0]);
  });
});

test('los yacimientos vienen puestos, también para quien ya tenía guardadas sus capas; si luego los quita, se quedan quitados', async () => {
  const guardado = new Map([['bronzeage.mapa.capas2', '["territorios"]']]);
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) });
  const abrir = async (): Promise<typeof import('../src/mapa/capas')> => { vi.resetModules(); return import('../src/mapa/capas'); };
  const antes = await abrir();
  expect([...antes.capasPuestas(true)]).toEqual(['territorios', 'nodos']);
  antes.cambiarCapa('nodos');
  expect([...(await abrir()).capasPuestas(true)]).toEqual(['territorios']);
  guardado.clear();
  expect((await abrir()).capasPuestas(true).has('nodos')).toBe(true);
  vi.unstubAllGlobals();
});
