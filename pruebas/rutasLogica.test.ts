// Las reglas de una ruta (Comercio_Caravanas §5.8 del motor): dónde se puede parar, qué se deja y se recoge en cada sitio, con cuánto va cargada, el oro que mueve y cómo se manda.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Encargo } from '../src/tiposDominio';
import type { Parada } from '../src/ui/rutasLogica';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('innerWidth', 1440);
vi.stubGlobal('innerHeight', 900);
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/avisos', () => ({ mostrar: vi.fn() }));
const { bloqueDeDatos, catalogoDeCaravanas } = await import('../src/apiCliente');
const {
  avisoDeLinea, encajar, encargoPara, enMarcha, fuenteDe, minutosDeCarga, motivoSinEncargo, movida, oroDeLaVuelta, paradaEn, pegaDeLaRuta, pegaDeParar, podar, sePuede, sinParada, vuelta,
} = await import('../src/ui/rutasLogica');
const { cablearRutas, htmlRutas } = await import('../src/ui/mercadoRutas');
const { mostrar } = await import('../src/ui/avisos');
const { explicarError } = await import('../src/ui/erroresServidor');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
  for (const b of ['ENCARGO', 'COMISION', 'PRECIO_BASE']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const orden = (id: string, tipo: 'compra' | 'venta', recurso: string, precioUnitario: number, extra: object = {}) =>
  ({ id, asentamientoId: 'argos', tipo, recurso, cantidad: 100, cantidadCumplida: 0, precioUnitario, creadoEn: 0, expiraEn: 1e9, estado: 'activa', ...extra });
const ARGOS = [orden('o-1', 'compra', 'trigo', 2), orden('o-2', 'venta', 'vino', 5), orden('o-3', 'venta', 'cobre', 4, { estado: 'cancelada' })];
const tuya = (id: string, x: number, almacen: Record<string, number> | null = {}) => ({ id, nombre: id, faccionId: 'f', posicion: { x, y: 0 }, nivel: 2, almacen: almacen && Object.fromEntries(Object.entries(almacen).map(([r, cantidad]) => [r, { cantidad, capacidad: 1000 }])) });
/** Tu Facción tiene casa, pilos y tirinto; argos es de otra con la que hay acuerdo, y sardes, de otra sin él. */
const mundo = (p: object = {}): ProyeccionJugador => contextoDe(tuya('casa', 0, { trigo: 500, madera: 80, oro: 100 }) as never, {
  facciones: [{ id: 'f', capitalId: 'casa', acuerdosComerciales: [{ faccionId: 'f-2', desde: 0 }] }, { id: 'f-2' }], ordenes: ARGOS,
  asentamientos: [{ ...tuya('casa', 0, { trigo: 500, madera: 80, oro: 100 }), cargos: { gobernadorId: 'h' }, casasCompradas: ['h'], edificios: [] }, tuya('pilos', 50), tuya('tirinto', 90)], asentamientosAvistados: [{ id: 'argos', nombre: 'Argos', faccionId: 'f-2', posicion: { x: 0, y: 80 }, nivel: 2 }, { id: 'sardes', nombre: 'Sardes', faccionId: 'f-3', posicion: { x: 0, y: 99 }, nivel: 2 }],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'casa' } }, ...p,
} as never).proyeccion;
const parada = (plaza: string, recoger: [string, number, number?][] = [], dejar: [string, number?, number?][] = []): Parada =>
  ({ ...paradaEn(plaza), recoger: recoger.map(([recurso, cantidad, precioMax]) => ({ recurso, cantidad, precioMax })), dejar: dejar.map(([recurso, tope, precioMin]) => ({ recurso, tope, precioMin })) });

describe('dónde se puede parar', () => {
  const casa = [paradaEn('casa')];
  it('en las de tu Facción y en las ajenas con trato y algo que comprar o vender', () => {
    expect(pegaDeParar(mundo(), casa, 'pilos', 1)).toBe('');
    expect(pegaDeParar(mundo(), casa, 'argos', 1)).toBe('');
    expect(pegaDeParar(mundo({ facciones: [{ id: 'f' }] }), casa, 'argos', 1)).toContain('Sin acuerdo');
    expect(pegaDeParar(mundo({ ordenes: [ARGOS[2]] }), casa, 'argos', 1)).toContain('no compra ni vende');
    expect(pegaDeParar(mundo({ relaciones: [{ tipo: 'guerra', estado: 'activa', faccionAId: 'f', faccionBId: 'f-2' }] }), casa, 'argos', 1)).toContain('guerra');
  });
  it('cinco como mucho, y nunca dos veces seguidas, contando la vuelta a casa', () => {
    const cinco = ['casa', 'pilos', 'tirinto', 'pilos', 'tirinto'].map((x) => paradaEn(x));
    expect(pegaDeParar(mundo(), cinco, 'pilos', 5)).toContain('Cinco paradas');
    expect(pegaDeParar(mundo(), casa, 'casa', 1)).toContain('De aquí sale');
    expect(pegaDeParar(mundo(), cinco.slice(0, 2), 'pilos', 2)).toContain('ya está parando');
    expect(pegaDeParar(mundo(), cinco.slice(0, 2), 'casa', 2)).toContain('ya va sola');
    expect(pegaDeParar(mundo(), cinco.slice(0, 3), 'tirinto', 1)).toContain('dos veces seguidas');
  });
  it('mover y quitar paradas tampoco deja dos iguales seguidas', () => {
    const r = ['casa', 'pilos', 'tirinto', 'pilos'].map((x) => paradaEn(x));
    expect(movida(r, 1, 1)).toBeNull();
    expect(movida(r, 1, -1)).toBeNull();
    expect(movida(r.slice(0, 3), 1, 1)!.map((x) => x.plaza)).toEqual(['casa', 'tirinto', 'pilos']);
    expect(sinParada(r, 2).map((x) => x.plaza)).toEqual(['casa', 'pilos']);
  });
  it('la manda quien lleva las caravanas y vive en la ciudad, desde dentro o a su puerta', () => {
    const p = mundo(), a = p.asentamientos[0]!;
    expect(motivoSinEncargo(p, a, true)).toBeNull();
    expect(motivoSinEncargo(p, { ...a, cargos: {} }, true)).toContain('Maestro de Caravanas');
    expect(motivoSinEncargo(p, a, false)).toContain('vive en la ciudad');
    expect(motivoSinEncargo({ ...p, heroe: { ...p.heroe, ubicacion: { tipo: 'columna', ejercitoId: 'x' } } } as never, a, true)).toContain('a su puerta');
  });
});

describe('con cuánto va cargada', () => {
  // en la tercera se recoge carne que se deja en la primera: solo llega con ella desde la segunda vuelta
  const ruta = [parada('casa', [['trigo', 200]], [['carne']]), parada('pilos', [], [['trigo', 150]]), parada('tirinto', [['carne', 100]])];
  it('en la primera vuelta sale vacía; sin parar, llega con lo que quedó a bordo de la anterior', () => {
    expect(vuelta(ruta).llega[0]).toEqual({});
    expect(enMarcha(ruta, 'ruta', 500).llega[0]).toEqual({ trigo: 50, carne: 100 });
    expect(enMarcha(ruta, 'envio', 500).llega[0]).toEqual({});
  });
  it('por eso la primera parada puede dejar la carne; en un envío, que solo da una vuelta, no', () => {
    const sin = [parada('casa', [['trigo', 200]]), ...ruta.slice(1)];
    expect(sePuede(mundo(), sin, 'ruta', 500, 0, 'dejar').map((x) => [x.r, x.hay])).toEqual([['trigo', 50], ['carne', 100]]);
    expect(sePuede(mundo(), sin, 'envio', 500, 0, 'dejar')).toEqual([]);
  });
  it('lo más que lleva, y si no cabe no se da', () => {
    expect(vuelta(ruta).pico).toBe(200);
    expect(pegaDeLaRuta(mundo(), ruta, 200)).toBe('');
    expect(pegaDeLaRuta(mundo(), ruta, 150)).toBe('No cabe: sobran 50');
  });
  it('cargar y descargar: dos minutos por carro que haga falta y, como poco, dos por parada', () => {
    expect(minutosDeCarga([[0, 600], [600, 0], [0, 0]], 2, 1000)).toBe(4 + 4 + 2);
  });
});

describe('qué se deja y qué se recoge', () => {
  it('en la de otra Facción, solo lo que hoy compra o vende, con su precio', () => {
    const r = [parada('casa', [['trigo', 100]]), parada('argos')];
    expect(sePuede(mundo(), r, 'ruta', 500, 1, 'dejar')).toEqual([{ r: 'trigo', hay: 100, precio: 2 }]);
    expect(sePuede(mundo(), r, 'ruta', 500, 1, 'recoger')).toEqual([{ r: 'vino', hay: 100, precio: 5 }]);
  });
  it('en una tuya se recoge lo que hay en su almacén', () => {
    expect(sePuede(mundo(), [parada('casa')], 'ruta', 500, 0, 'recoger').map((x) => x.r).sort()).toEqual(['madera', 'oro', 'trigo']);
  });
  it('lo que se vende y no se recoge se busca en la parada tuya más cercana que lo tenga', () => {
    expect(fuenteDe(mundo(), [paradaEn('casa'), paradaEn('pilos'), paradaEn('argos')], 2, 'trigo')).toBe(0);
    expect(fuenteDe(mundo(), [paradaEn('casa'), paradaEn('argos')], 1, 'estano')).toBe(-1);
  });
  it('si deja de recogerse, deja de entregarse; el oro siempre se puede dejar', () => {
    const r = [parada('casa', [['trigo', 10]]), parada('pilos', [], [['trigo'], ['vino'], ['oro']])];
    expect(podar(mundo(), r)).toEqual(['vino en pilos']);
    expect(r[1]!.dejar.map((x) => x.recurso)).toEqual(['trigo', 'oro']);
  });
  it('al cambiar de ciudad se queda lo que allí valga: en la ajena con precio, en la tuya sin él', () => {
    const x = parada('argos', [['vino', 20], ['madera', 5]], [['trigo'], ['cobre']]);
    encajar(mundo(), x);
    expect([x.recoger, x.dejar]).toEqual([[{ recurso: 'vino', cantidad: 20, precioMax: 5 }], [{ recurso: 'trigo', tope: undefined, precioMin: 2 }]]);
    x.plaza = 'casa';
    encajar(mundo(), x);
    expect([x.recoger, x.dejar]).toEqual([[], [{ recurso: 'trigo', tope: undefined }]]);
  });
  it('lo que impide darla, y lo que solo avisa', () => {
    const p = mundo(), casa = parada('casa', [['trigo', 600]]);
    expect(pegaDeLaRuta(p, [casa], 900)).toContain('Falta adónde va');
    expect(pegaDeLaRuta(p, [casa, parada('argos')], 900)).toContain('vender o comprar algo');
    expect(pegaDeLaRuta(p, [casa, parada('argos', [], [['trigo', undefined, 3]])], 900)).toBe('En Argos nadie paga trigo a 3');
    expect(pegaDeLaRuta(p, [casa, parada('argos', [['vino', 5, 4]])], 900)).toBe('En Argos nadie vende vino a 4');
    expect(pegaDeLaRuta(p, [paradaEn('casa'), paradaEn('pilos')], 900)).toBe('Falta qué se lleva');
    const r = [casa, parada('argos', [], [['trigo', undefined, 2]])];
    expect(pegaDeLaRuta(p, r, 900)).toBe('');
    expect(avisoDeLinea(p, r, 'ruta', 900, 0, 'recoger', 'trigo')).toBe('Hay 500: se lleva lo que haya.');
    expect(avisoDeLinea(p, r, 'ruta', 900, 1, 'dejar', 'trigo')).toBe('Hoy solo quieren 100: lo demás sigue a bordo.');
  });
});

describe('el oro de la vuelta', () => {
  const vende = [parada('casa', [['trigo', 100]]), parada('argos', [['vino', 20, 5]], [['trigo', undefined, 2]])];
  it('lo que se vende paga lo que se compra y el resto se cobra, con la comisión', () => {
    // 55 de trigo pagan los 20 de vino; los otros 45 × 2 × 0,92 = 82,8
    expect(oroDeLaVuelta(mundo(), vende, 'ruta', 500)).toEqual({ paga: 0, cobra: 83, hay: 100, falta: false });
  });
  it('si no llega, lo dice', () => {
    expect(oroDeLaVuelta(mundo(), [paradaEn('casa'), parada('argos', [['vino', 20, 5]])], 'ruta', 500)).toMatchObject({ paga: 108, hay: 100, falta: true });
  });
});

it('va al servidor con su origen, su destino y las demás; los precios, solo en la de otra Facción; una parada que no hace nada, sin contenido', () => {
  const k = encargoPara(mundo(), { id: 'car-1' }, [parada('casa', [['trigo', 100, 9]]), parada('argos', [], [['trigo', 50, 2]]), paradaEn('pilos')], 7);
  expect(k).toEqual({
    caravanaId: 'car-1', destinoAsentamientoId: 'argos', salirEnMs: 7, masParadas: [{ asentamientoId: 'pilos', parada: undefined }],
    paradaOrigen: { recoger: [{ recurso: 'trigo', cantidad: 100, precioMax: undefined }], dejar: [], esperarExistencias: false, desecharSobrante: false },
    paradaDestino: { recoger: [], dejar: [{ recurso: 'trigo', tope: 50, precioMin: 2 }], esperarExistencias: false, desecharSobrante: false },
  });
});

describe('la ventana', () => {
  const caravana = (extra: object = {}) => ({ id: 'car-1', nombre: 'La Blanca', tipo: 'comercial', origenAsentamientoId: 'casa', estado: 'disponible', posicionActual: { x: 0, y: 0 }, carros: [{ tipoCarro: 'basico', animal: 'buey' }], ...extra });
  const ventana = (caravanas: object[]) => { const p = mundo({ caravanas }), c = { ...contextoDe({}), proyeccion: p, asentamiento: p.asentamientos[0]! }; return { c, ...enUso(htmlRutas, cablearRutas, c), mapa: () => htmlRutas(c).mapa! }; };
  it('se traza tocando el mapa: se recoge en casa, se vende en la ciudad y se pone en marcha', async () => {
    const f = ventana([caravana()]);
    await f.toca('data-trazar');
    expect(texto(f.ve())).toContain('Falta adónde va');
    await f.toca('data-poner', 'trigo');
    f.mapa().tocar('argos');
    expect([...f.ve().matchAll(/data-poner="(\w+)"/g)].map((m) => m[1])).toEqual(['trigo']);
    await f.toca('data-poner', 'trigo');
    await f.toca('data-en-marcha');
    expect(f.c.ejecutar).toHaveBeenCalledWith('encargarCaravana', expect.objectContaining({ caravanaId: 'car-1', modo: 'ruta', destinoAsentamientoId: 'argos', paradaDestino: expect.objectContaining({ dejar: [{ recurso: 'trigo', tope: undefined, precioMin: 2 }] }) }));
    expect(f.ve()).not.toContain('data-en-marcha');
  });
  it('una ciudad donde no se puede parar dice por qué y no entra en la ruta', async () => {
    const f = ventana([caravana()]);
    await f.toca('data-trazar');
    f.mapa().tocar('sardes');
    expect(mostrar).toHaveBeenLastCalledWith(expect.stringContaining('Sin acuerdo'), true);
    expect(f.ve()).not.toContain('data-parada="1"');
    await f.toca('data-dejar');
  });
  const encargo = (extra: object = {}): Encargo => ({ modo: 'ruta', destinoAsentamientoId: 'pilos', paradaOrigen: parada('casa', [['trigo', 100]]), paradaDestino: parada('pilos', [], [['trigo']]), masParadas: [{ asentamientoId: 'argos', parada: parada('argos', [['vino', 10, 5]]) }], vueltas: 2, paradaActual: 'destino', tramo: 1, fase: 'carga', cancelado: false, ...extra }) as never;
  it('en marcha enseña sus paradas y en cuál está', () => {
    const h = ventana([caravana({ estado: 'esperando', encargo: encargo() })]).ve();
    expect(texto(h)).toMatch(/1 casa .*100 2 pilos .*Todo 3 Argos .*10/);
    expect(h).toMatch(/class="aqui"><i class="ru-n">3</);
    expect(texto(h)).toContain('Vuelta 3');
  });
  it('fuera de casa se cambia lo que lleva y no las ciudades; la que espera su hora la conserva', async () => {
    const f = ventana([caravana({ estado: 'en_transito', encargo: encargo() })]);
    await f.toca('data-cambiar');
    expect(f.mapa().pega('tirinto')).toContain('esperando en casa');
    await f.toca('data-parada', '1');
    expect(f.ve()).not.toMatch(/data-fuera|data-cambiar-ciudad/);
    await f.toca('data-dejar');
    const g = ventana([caravana({ estado: 'esperando', encargo: encargo({ vueltas: 0, paradaActual: 'origen', tramo: 0, fase: '', salirEn: 5000 }) })]);
    await g.toca('data-cambiar');
    await g.toca('data-en-marcha');
    expect(g.c.ejecutar).toHaveBeenCalledWith('cambiarEncargo', expect.objectContaining({ salirEnMs: 5000 }));
  });
});

it('los rechazos del servidor tienen su texto', () => {
  expect(explicarError('encargo.demasiadas_paradas')).toContain('5 paradas');
  expect(explicarError('encargo.parada_repetida')).toContain('dos veces seguidas');
  expect(explicarError('encargo.deja_sin_recoger')).toContain('ninguna parada');
  expect(explicarError('encargo.supera_capacidad')).toContain('vuelta');
  for (const c of ['batalla.obligada_a_pelear', 'orden.demasiadas', 'orden.cantidad_excesiva', 'orden.duracion_invalida', 'orden.a_cambio_solo_compra', 'mostrador.solo_a_cambio', 'mostrador.ordenes_no_casan', 'inspeccion.fuera_de_vista', 'heroe.puntos_insuficientes', 'asentamiento.nombre_control']) expect(explicarError(c), c).not.toBe(c);
});
