// Lo que el mundo 3D calcula sin pintar: el encuadre de la cámara, lo que cabe en pantalla según la visión, el estado que sale de la proyección
// (columnas y lo que hay en el mundo, con el lado de la niebla de cada capa), la ruta que queda, las cintas pegadas al suelo, dónde van los
// árboles y la altura del raster del artefacto.
import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { Arboles, arbolesDelTrozo, caucesDe, franjas, POR_ARBOL, type Entorno } from '../src/mundo3d/arboles';
import { CamaraDeJuego, distanciaDeEncuadre } from '../src/mundo3d/camara';
import { colorHex } from '../src/sigilo/sigilo';
import { ACERCADO, encuadres, MUNDO3D } from '../src/mundo3d/config';
import { ANCHOS, dondeEstaLaSeleccion, estadoDesdeProyeccion, mundoDesdeProyeccion } from '../src/mundo3d/estado';
import { etiquetasDesdeProyeccion } from '../src/mundo3d/carteles';
import { refuerzo } from '../src/mundo3d/trazos';
import { Terreno } from '../src/mundo3d/terreno';
import { CapaDeFertilidad } from '../src/mundo3d/capaFertilidad';
import { CapaDeFundar, pixelesDeFundar } from '../src/mundo3d/capaFundar';
import type { NieblaDeGuerra } from '../src/mundo3d/niebla';
import { bloquesDeTropa, FigurasDeColumna } from '../src/mundo3d/figuras';
import { fuenteDesdeMapa, type FuenteDeAltura } from '../src/mundo3d/fuente';
import { chaikin, cinta, circulo, rutaPendiente, simplificar, suavizarCamino, tramosEnCaja } from '../src/mundo3d/lineas';
import { suavizar } from '../src/mundo3d/paisaje';
import { alargarHastaElAgua, CampoDeRios, RIO } from '../src/mundo3d/rios';
import type { RioZona } from '../src/terreno/tipos';
import type { MapaGenerado } from '../src/terreno';
import type { Ejercito } from '../src/tiposDominio';

// `apiCliente` lee `location` al cargar
vi.hoisted(() => { (globalThis as Record<string, unknown>).location = { protocol: 'http:', host: 'x' }; });

const tg = Math.tan((35 * Math.PI) / 360), grados = (g: number) => (g * Math.PI) / 180;

describe('la cámara de juego', () => {
  test('desde arriba, el círculo de «en pantalla» llena el lado corto, como en el 2D', () => {
    expect(distanciaDeEncuadre(7.5, grados(90), tg, 16 / 9)).toBeCloseTo(7.5 / tg, 2);
    expect(distanciaDeEncuadre(7.5, grados(90), tg, 9 / 16)).toBeCloseTo(7.5 / (tg * (9 / 16)), 2);
  });

  test('inclinada, se acerca lo justo para que quepa el borde de abajo', () => {
    // a 30°, el punto del círculo más cercano a la cámara es el que manda: r·sen 30 / (d − r·cos 30) = tg
    const r = 15, d = distanciaDeEncuadre(r, grados(30), tg, 16 / 9);
    expect(d).toBeCloseTo((r * 0.5) / tg + r * Math.cos(grados(30)), 1);
  });

  test('lo que cabe en pantalla sigue a la visión: 15 o 22 u el héroe solo, 30 o 45 con soldados', () => {
    expect(encuadres(15)).toEqual([15, 22]);
    expect(encuadres(30)).toEqual([30, 45]);
    expect(encuadres(60)).toEqual([60, 90]);
  });

  test('tres zooms, de uno en uno: de cerca (0,6 veces el normal), normal y alejado', () => {
    const c = new CamaraDeJuego();
    c.radioVision = 15;
    expect([c.pasoDeZoom(-1), c.zoom, c.enPantalla]).toEqual([true, 'cerca', 15 * ACERCADO]);
    expect(c.pasoDeZoom(-1)).toBe(false); // no hay más cerca
    expect([c.pasoDeZoom(1), c.pasoDeZoom(1), c.zoom, c.enPantalla]).toEqual([true, true, 'alejado', 22]);
    expect([c.pasoDeZoom(1), c.zoom]).toEqual([false, 'alejado']);
  });
});

const columna = (cambios: Partial<Ejercito>): Ejercito => ({
  id: 'ej-1', faccionId: 'f-1', origenAsentamientoId: 'as-1', escuadronIds: [], participantes: [{ heroeId: 'heroe-1', unidoEn: 0 }],
  ruta: [], posicionActual: { x: 10, y: 20 }, estado: 'estacionado', ...cambios,
});
const proyeccion = (ejercitos: Ejercito[], resto: Record<string, unknown> = {}) =>
  ({ heroeId: 'heroe-1', faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Troya' }, { id: 'f-2', nombre: 'Micenas' }], asentamientos: [], caravanas: [], heroe: { escuadrones: [] }, heroesVisibles: [], instante: 0, ejercitos, exploracion: undefined, ...resto }) as unknown as ProyeccionJugador;
const REGLAS = { vision: { solo: 15, ejercito: 30 }, techos: [6, 8, 15], radioProteccion: 10 };

test('sin Facción, tu columna va de azul y la del héroe que ves, de gris: el rojo es del enemigo', () => {
  const avistado = { id: 'ej-9', heroeIds: ['heroe-9'], participantes: 1, posicionActual: { x: 5, y: 5 }, caravanasAdjuntasIds: [], tipo: 'personal' };
  const e = estadoDesdeProyeccion(proyeccion([columna({ faccionId: undefined })], { faccionId: null, ejercitosAvistados: [avistado] }), REGLAS, null);
  expect(e.columnas.map((c) => c.color)).toEqual(['#4f8fe8', '#9a927f']);
});

describe('la formación de la tropa', () => {
  test('columna personal: dos filas de tres por escuadra; ejército: una fila de cuatro por escuadra, un bloque por héroe', () => {
    expect(bloquesDeTropa({ porHeroe: [['mineros', 'honderos']], ejercito: false })).toEqual([{ filas: ['mineros', 'mineros'], ancho: 3 }, { filas: ['honderos', 'honderos'], ancho: 3 }]);
    expect(bloquesDeTropa({ porHeroe: [['mineros', '', 'honderos'], [], ['mineros']], ejercito: true })).toEqual([{ filas: ['mineros', '', 'honderos'], ancho: 4 }, { filas: ['mineros'], ancho: 4 }]);
    expect(bloquesDeTropa({ porHeroe: [Array(10).fill(''), Array(10).fill('')], ejercito: true }).map((b) => b.filas.length)).toEqual([10, 2]); // como mucho 12 escuadras
  });
});

describe('el estado de la vista', () => {
  test('la columna propia: la cámara la sigue y con soldados ve 30 u', () => {
    const e = estadoDesdeProyeccion(proyeccion([columna({ escuadronIds: ['e1', 'e2'], estado: 'marchando', ruta: [{ x: 10, y: 20 }, { x: 30, y: 20 }] })]), REGLAS, null);
    expect(e.heroe).toEqual({ x: 10, y: 20 });
    expect(e.radioVision).toBe(30);
    expect(e.columnas).toEqual([{
      id: 'ej-1', mia: true, propia: true, posicion: { x: 10, y: 20 }, ruta: [{ x: 10, y: 20 }, { x: 30, y: 20 }], jinetes: ['h-'], tropa: { porHeroe: [['', '']], ejercito: false }, // dos escuadras de un solo héroe
      color: e.columnas[0]!.color, faccionId: 'f-1', carros: { carga: 0, fundacion: false }, formacion: false,
    }]);
  });

  test('sola y quieta, ve 15 u y no enseña ruta', () => {
    const e = estadoDesdeProyeccion(proyeccion([columna({ ruta: [{ x: 1, y: 1 }, { x: 2, y: 2 }] })]), REGLAS, null);
    expect([e.radioVision, e.columnas[0]!.ruta]).toEqual([15, []]);
  });

  test('dentro de un lugar no está en el mapa: la cámara mira donde está el héroe', () => {
    const e = estadoDesdeProyeccion(proyeccion([columna({ dentroDe: 'as-1' })]), REGLAS, { x: 5, y: 5 });
    expect([e.heroe, e.columnas.length]).toEqual([{ x: 5, y: 5 }, 0]);
  });

  test('las obras propias que esperan materiales llevan el aro de lo seleccionado; las arrancadas y las ajenas, no', () => {
    const obra = (id: string, x: Record<string, unknown>) => ({ id, madreId: 'm', propia: true, tipo: 'aldea', posicion: { x: 1, y: 1 }, requerido: {}, entregado: {}, ...x });
    const e = estadoDesdeProyeccion(proyeccion([], { obrasDeMapa: [obra('o1', {}), obra('o2', { terminaEn: 5 }), obra('o3', { propia: false }), obra('o4', { tipo: 'mejoraAldea', posicion: { x: 3, y: 3 } })] }), REGLAS, null);
    expect(e.porEntregar!.map((s) => s.posicion)).toEqual([{ x: 1, y: 1 }, { x: 3, y: 3 }]);
    expect(e.porEntregar![0]!.radio).toBeGreaterThan(0);
  });
});

test('la ruta que queda empieza en la cabeza y sigue desde su tramo', () => {
  const ruta = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  expect(rutaPendiente(ruta, { x: 10, y: 3 })).toEqual([{ x: 10, y: 3 }, { x: 10, y: 10 }]);
  expect(rutaPendiente([{ x: 0, y: 0 }], { x: 0, y: 0 })).toEqual([]);
});

test('sin paquete de relieve, la altura sale del raster de 4 u del artefacto, interpolada entre centros de celda', () => {
  const datos = new Uint16Array([0, 65535, 0, 65535]);
  const mapa = { config: { ancho: 8, alto: 8, seed: 0 }, rasters: { altura: { columnas: 2, filas: 2, celda: 4, datos }, terreno: { columnas: 2, filas: 2, celda: 4, datos: new Uint8Array([1, 3, 3, 3]) } } } as unknown as MapaGenerado;
  const f = fuenteDesdeMapa(mapa)!;
  expect(f.alturaEn(2, 2)).toBeCloseTo(0, 6); // centro de la primera celda
  expect(f.alturaEn(6, 2)).toBeCloseTo(1000, 6); // centro de la segunda
  expect(f.alturaEn(4, 2)).toBeCloseTo(500, 6); // a medio camino
  expect([f.aguaEn(1, 1), f.aguaEn(5, 1)]).toEqual([true, false]);
});

describe('lo ajeno, los nombres y lo seleccionado', () => {
  const otra = columna({ id: 'ej-2', participantes: [{ heroeId: 'heroe-2', unidoEn: 0 }], escuadronIds: ['e1'], estado: 'marchando', ruta: [{ x: 0, y: 0 }, { x: 9, y: 0 }], caravanasAdjuntasIds: ['car-1', 'car-2'], formacion: { creadaEn: 0 } as never });
  const p = proyeccion([columna({}), otra], {
    caravanas: [
      { id: 'car-1', origenAsentamientoId: 'x', posicionActual: { x: 0, y: 0 }, tipo: 'comercio', estado: 'adjunta' },
      { id: 'car-2', origenAsentamientoId: 'x', posicionActual: { x: 0, y: 0 }, tipo: 'construccion', estado: 'adjunta' },
      { id: 'car-3', origenAsentamientoId: 'x', posicionActual: { x: 5, y: 5 }, tipo: 'comercio', estado: 'en_transito', ruta: [{ x: 5, y: 5 }, { x: 8, y: 8 }] },
      { id: 'car-4', origenAsentamientoId: 'x', posicionActual: { x: 6, y: 6 }, tipo: 'construccion', estado: 'disponible' },
    ],
    ejercitosAvistados: [
      { id: 'av-1', faccionId: 'f-2', posicionActual: { x: 40, y: 40 }, participantes: 3, heroeIds: [], enFormacion: true, caravanasAdjuntasIds: [] },
      { id: 'av-2', faccionId: 'f-2', posicionActual: { x: 60, y: 60 }, participantes: 1, heroeIds: ['h-9'], caravanasAdjuntasIds: ['cav-2'] },
    ],
    heroesVisibles: [{ heroeId: 'h-9', escuadrasQueLleva: [{ tropaId: 'lanceros', cantidad: 40, nivel: 1 }, { tropaId: 'arqueros', cantidad: 20, nivel: 1 }] }],
    caravanasAvistadas: [
      { id: 'cav-1', posicionActual: { x: 50, y: 50 }, faccionId: 'f-2', escoltada: false },
      { id: 'cav-2', posicionActual: { x: 60, y: 60 }, faccionId: 'f-2', escoltada: true },
    ],
    asentamientosAvistados: [{ id: 'a-1', nombre: 'Micenas', faccionId: 'f-2', posicion: { x: 100, y: 100 }, nivel: 2, zona: [circulo({ x: 100, y: 100 }, 10, 24).slice(0, -1)] }],
    asentamientosConocidos: [{ asentamientoId: 'a-2', nombre: 'Tirinto', faccionId: 'f-2', posicion: { x: 300, y: 100 }, nivel: 1, conocidoEn: 0 }],
    miradasIntel: [{ id: 'm1', faccionId: 'f-1', origenId: 'o', centro: { x: 1, y: 1 }, radio: 6, compradaEn: 0, expiraEn: 90_000, libreEn: 200_000 }, { id: 'm2', faccionId: 'f-1', origenId: 'o', centro: { x: 2, y: 2 }, radio: 6, compradaEn: 0, expiraEn: -1, libreEn: 30_000 }],
    territorioPorEjercito: { 'ej-1': 'f-2', 'ej-2': 'f-1' },
    batallas: [{ battleId: 'b1', punto: { x: 7, y: 7 }, ladoPropio: true }],
  });
  const e = estadoDesdeProyeccion(p, REGLAS, null, { seleccion: { tipo: 'asentamiento', id: 'a-1' } });

  test('las columnas de la Facción con su ruta y sus carros; las avistadas, sin ruta', () => {
    const [mia, faccion, ajena] = e.columnas;
    expect([mia!.mia, faccion!.mia, faccion!.propia, faccion!.ruta.length, faccion!.carros, faccion!.formacion]).toEqual([true, false, true, 2, { carga: 1, fundacion: true }, true]);
    expect([ajena!.propia, ajena!.ruta, ajena!.jinetes, ajena!.tropa.porHeroe, ajena!.formacion]).toEqual([false, [], ['h-', 'h-', 'h-'], [], true]);
    expect(ajena!.color).not.toBe(mia!.color);
  });

  test('una columna ajena con sus tropas (las escuadras de sus héroes públicos) y sus caravanas enganchadas detrás', () => {
    const conTropa = e.columnas.find((c) => c.id === 'av-2')!;
    expect([conTropa.tropa, conTropa.carros]).toEqual([{ porHeroe: [['lanceros', 'arqueros']], ejercito: false }, { carga: 1, fundacion: false }]);
  });

  test('caravanas sueltas: ni las enganchadas ni la de fundación que espera en su plaza; las avistadas, sin ruta', () => {
    expect(e.caravanas.map((c) => [c.id, c.ruta.length])).toEqual([['car-3', 2], ['cav-1', 0]]);
  });

  test('el carrito del héroe si lleva algo; los carros de caravana con su animal y la caravana suelta con su escolta delante', () => {
    const conCarga = columna({ suministro: { trigo: 0, madera: 30 }, caravanasAdjuntasIds: ['ad-1'] });
    const q = proyeccion([conCarga], {
      caravanas: [
        { id: 'ad-1', origenAsentamientoId: 'x', posicionActual: { x: 0, y: 0 }, tipo: 'comercial', estado: 'adjunta', carros: [{ tipoCarro: 'basico' }, { tipoCarro: 'basico', animal: 'camello' }] },
        { id: 'su-1', origenAsentamientoId: 'x', posicionActual: { x: 5, y: 5 }, tipo: 'comercial', estado: 'en_transito', escoltaIds: ['e1', 'e2'], escolta: [{ tropaId: 'honderos', cantidad: 20, heroeId: 'heroe-1' }], carros: [{ tipoCarro: 'basico', animal: 'caballo' }, { tipoCarro: 'reforzado' }] },
        { id: 'su-2', origenAsentamientoId: 'x', posicionActual: { x: 6, y: 6 }, tipo: 'acarreo', estado: 'en_transito' },
      ],
      caravanasAvistadas: [{ id: 'cav-9', posicionActual: { x: 50, y: 50 }, faccionId: 'f-2', escoltada: true, recursos: [] }],
    });
    const v = estadoDesdeProyeccion(q, REGLAS, null);
    expect(v.columnas[0]!.carros).toEqual({ carga: 1, fundacion: false, propio: true, animales: ['camello'] });
    expect(estadoDesdeProyeccion(proyeccion([columna({ suministro: { trigo: 0 } })]), REGLAS, null).columnas[0]!.carros).toEqual({ carga: 0, fundacion: false });
    expect(v.caravanas.map((c) => [c.id, c.escolta, c.animales])).toEqual([['su-1', ['honderos', ''], ['caballo', 'buey']], ['su-2', undefined, undefined], ['cav-9', [''], undefined]]);
  });

  test('Miradas: abierta con los minutos que le quedan, caducada con los que faltan para volver a comprar', () => {
    expect(e.miradas.map((m) => [m.id, m.abierta, m.minutos])).toEqual([['m1', true, 2], ['m2', false, 1]]);
  });

  test('las marcas: plazas (tenue la recordada), batallas y Miradas; la tierra ajena que pisas, en la tuya', () => {
    expect(e.etiquetas.filter((x) => !['columna', 'ejercito', 'caravana'].includes(x.tipo)).map((x) => [x.id, x.texto, x.trato, x.tenue ?? false])).toEqual([
      ['plaza:a-1', 'Micenas', 'neutral', false], ['plaza:a-2', 'Tirinto', 'neutral', true], ['batalla:b1', 'Batalla', 'tuyo', false], ['mirada:m1', '2 min', 'neutral', false], ['mirada:m2', '1 min', 'neutral', true],
    ]);
    expect(e.etiquetas.find((x) => x.id === 'plaza:a-1')?.elegida).toBe(true);
    expect(e.etiquetas.find((x) => x.trato === 'tu')).toMatchObject({ id: 'columna:ej-1', texto: 'Tú', subtexto: expect.stringContaining('en tierra de') });
  });

  test('lo seleccionado: un aro a la medida de la ciudad, de una batalla o de una columna por su id', () => {
    expect(e.seleccion?.posicion).toEqual({ x: 100, y: 100 });
    expect(e.seleccion?.radio).toBeCloseTo(1.88, 6); // el borde real de una plaza de nivel 2 sin muralla (`TAMANOS_MAPA`: 1,76) y la holgura del aro (0,12)
    const m = e.mundo;
    expect(dondeEstaLaSeleccion(p, { tipo: 'batalla', id: 'b1' }, m)?.radio).toBeCloseTo(0.77, 6);
    expect(dondeEstaLaSeleccion(p, { tipo: 'formacion', id: 'av-1' }, m)).toEqual({ posicion: { x: 40, y: 40 }, radio: 0.7 });
    expect(dondeEstaLaSeleccion(p, { tipo: 'caravanaAjena', id: 'cav-1' }, m)?.posicion).toEqual({ x: 50, y: 50 });
    expect(dondeEstaLaSeleccion(p, { tipo: 'alijo', id: 'no-esta' }, m)).toBeNull();
    // un campamento de bandidos seleccionado lleva además el alcance con que asalta caravanas (7 u)
    const bandidos = dondeEstaLaSeleccion({ campamentosBandidos: [{ id: 'b-1', posicion: { x: 3, y: 4 } }] } as unknown as typeof p, { tipo: 'campamento', id: 'b-1' }, m);
    expect([bandidos?.posicion, bandidos?.alcance]).toEqual([{ x: 3, y: 4 }, 7]);
  });
});

describe('lo que hay en el mundo, sacado de la proyección', () => {
  const zona = [circulo({ x: 100, y: 100 }, 15, 48).slice(0, -1)];
  const p = {
    heroeId: 'heroe-1', faccionId: 'f-1', ejercitos: [], exploracion: undefined,
    facciones: [{ id: 'f-1' }, { id: 'f-2' }],
    asentamientosAvistados: [{ id: 'a-1', faccionId: 'f-2', posicion: { x: 100, y: 100 }, nivel: 3, zona }],
    asentamientosConocidos: [{ asentamientoId: 'a-2', faccionId: 'f-2', posicion: { x: 300, y: 100 }, nivel: 2, conocidoEn: 0, zona: [circulo({ x: 300, y: 100 }, 5, 24).slice(0, -1)] }, { asentamientoId: 'a-3', faccionId: 'f-2', posicion: { x: 400, y: 100 }, nivel: 1, conocidoEn: 0 }],
    caminos: [{ id: 'c', escalon: 2, puntos: [{ x: 0, y: 0 }, { x: 10, y: 0 }] }, { id: 's', escalon: 0, puntos: [{ x: 0, y: 5 }, { x: 10, y: 5 }] }],
    zonasFusionadas: [{ faccionId: 'f-1', contornos: [[{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }]] }],
    campamentosMercenarios: [{ id: 'camp-0', posicion: { x: 50, y: 50 } }],
    pueblos: [{ id: 'pu', madreId: 'a-1', propio: false, tipo: 'aldeaAgricola', posicion: { x: 110, y: 100 } }, { id: 'ex', madreId: 'm', propio: true, tipo: 'cantera', posicion: { x: 90, y: 100 } }],
    avanzadas: [{ id: 'av', madreId: 'm', etapa: 2, posicion: { x: 100, y: 110 }, enRuinas: true, propia: true }],
    obrasDeMapa: [{ id: 'o1', madreId: 'm', propia: true, tipo: 'aldea', posicion: { x: 1, y: 1 }, requerido: {}, entregado: {} }, { id: 'o2', madreId: 'm', propia: true, tipo: 'mejoraAldea', posicion: { x: 2, y: 2 }, requerido: {}, entregado: {}, terminaEn: 5 }],
  } as unknown as ProyeccionJugador;
  const m = mundoDesdeProyeccion(p, REGLAS);

  test('la ciudad es el 10 % de lo que llega a medir la tierra de su nivel, se vea o se recuerde', () => {
    expect(m.plazas.map((x) => [x.id, +x.radioCiudad.toFixed(3), x.recordada])).toEqual([['a-1', 1.5, false], ['a-2', 0.8, true], ['a-3', 0.6, true]]);
  });

  test('cada camino con su escalón (su textura) y su trazado suavizado; la calzada del servidor va como camino de tierra', () => {
    expect(m.trazos.filter((x) => x.tipo === 'camino').map((x) => [x.escalon, x.puntos.length])).toEqual([[1, 2], [0, 2]]);
  });

  test('un camino que cruza una plaza pasa por ella: ese vértice no se suaviza', () => {
    // del campamento (50, 50) a la plaza (100, 100) y de ahí, doblando en ángulo recto, hacia (100, 150), cada 4 u
    const tramo = [...Array.from({ length: 13 }, (_, k) => ({ x: 52 + 4 * k, y: 100 })), ...Array.from({ length: 12 }, (_, k) => ({ x: 100, y: 104 + 4 * k }))];
    const q = { ...p, caminos: [{ id: 'cruza', escalon: 1, puntos: tramo }] } as unknown as ProyeccionJugador;
    const cerca = (pts: { x: number; y: number }[]) => Math.min(...pts.map((v) => Math.hypot(v.x - 100, v.y - 100)));
    expect(cerca(mundoDesdeProyeccion(q, REGLAS).trazos.find((x) => x.tipo === 'camino')!.puntos)).toBe(0);
    // sin la plaza, la esquina se redondea
    const sinPlaza = { ...q, asentamientosAvistados: [] } as unknown as ProyeccionJugador;
    expect(cerca(mundoDesdeProyeccion(sinPlaza, REGLAS).trazos.find((x) => x.tipo === 'camino')!.puntos)).toBeGreaterThan(1);
  });

  test('el degradado de un color de Facción oscuro tiñe más fuerte (si no, se confunde con la sombra de una nube); uno claro, igual', () => {
    expect(refuerzo('#000000')).toBeCloseTo(1.6, 6);
    expect(refuerzo('#d4a017')).toBe(1);
    expect(refuerzo('#1c1c1c')).toBeGreaterThan(1.4);
    expect(refuerzo('rojo')).toBe(1);
  });

  test('cada raya en su lado de la niebla: caminos y fronteras debajo, la zona propia y el anillo de los mercenarios encima', () => {
    const t = m.trazos.map((x) => [x.tipo, x.bajoNiebla, x.ancho, x.recordada ?? false]);
    expect(t).toEqual([
      ['camino', true, ANCHOS.caminos[1], false],
      ['camino', true, ANCHOS.caminos[0], false],
      ['frontera', true, ANCHOS.frontera, false],
      ['frontera', true, ANCHOS.frontera, false],
      ['zona', false, ANCHOS.zona, false],
      ['anillo', false, ANCHOS.anillo, false],
    ]);
    // los contornos se cierran
    const frontera = m.trazos[2]!.puntos;
    expect(frontera[frontera.length - 1]).toEqual(frontera[0]);
  });

  test('lo recordado se pinta con la tierra que tenía al verse; sin ella, no lleva frontera', () => {
    const fr = m.trazos.filter((x) => x.tipo === 'frontera');
    expect(fr.map((x) => [x.recordada ?? false, Math.round(Math.max(...x.puntos.map((q) => q.x)))])).toEqual([[false, 115], [false, 305]]);
  });

  test('la bandera de cada plaza, vista o recordada, lleva el emblema de su Facción; sin sigilo, ninguno', () => {
    const sigilo = { emblemaId: 'toro', colorPrimarioId: 'rojo', colorEmblemaId: 'blanco' };
    const q = { ...p, facciones: [{ id: 'f-2', sigilo }, { id: 'f-1' }], asentamientosAvistados: ['f-2', 'f-1'].map((faccionId, i) => ({ id: `v-${i}`, faccionId, posicion: { x: 0, y: 0 }, nivel: 1 })),
      asentamientosConocidos: [{ asentamientoId: 'r-1', faccionId: 'f-2', posicion: { x: 90, y: 0 }, nivel: 1, conocidoEn: 0 }] } as unknown as ProyeccionJugador;
    const toro = { id: 'toro', color: colorHex('blanco') };
    expect(mundoDesdeProyeccion(q, REGLAS).plazas.map((x) => x.emblema)).toEqual([toro, undefined, toro]);
  });

  test('pueblos, avanzadas y obras con el color de su Facción; la mejora de una aldea no se pinta aparte', () => {
    expect(m.pueblos.map((x) => [x.id, x.aldea])).toEqual([['pu', true], ['ex', false]]);
    expect(m.pueblos[0]!.color).toBe(m.plazas[0]!.color); // el de su plaza madre ajena
    expect(m.avanzadas).toEqual([{ id: 'av', posicion: { x: 100, y: 110 }, etapa: 2, ruinas: true, color: m.pueblos[1]!.color }]);
    expect(m.obras.map((x) => [x.id, x.arrancada])).toEqual([['o1', false]]);
    expect(m.campamentos).toEqual([{ id: 'camp-0', posicion: { x: 50, y: 50 }, radioProteccion: 10 }]);
  });
});

describe('las cintas pegadas al suelo', () => {
  const suelo = (x: number) => x * 0.1;

  test('dos vértices por muestra, a medio ancho del eje, y las caras mirando arriba', () => {
    const g = cinta([{ x: 0, y: 0 }, { x: 4, y: 0 }], suelo, 2, { dy: 0 })!;
    const pos = g.getAttribute('position')!;
    expect(pos.count).toBe(2 * 9); // de 0 a 4 cada 0,5 u
    expect([pos.getZ(0), pos.getZ(1)]).toEqual([1, -1]);
    expect(pos.getY(16)).toBeCloseTo(0.4, 6); // en x = 4, sobre el suelo
    const i = g.getIndex()!, v = (k: number) => [pos.getX(i.getX(k)), pos.getY(i.getX(k)), pos.getZ(i.getX(k))];
    const [a, b, c] = [v(0), v(1), v(2)], u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], w = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    expect(u[2]! * w[0]! - u[0]! * w[2]!).toBeGreaterThan(0); // la normal del triángulo tiene y > 0
  });

  test('el agua va plana a la altura del punto más bajo de su corte; un camino, sobre el suelo de cada borde', () => {
    const ladera = (_x: number, y: number) => y * 0.5;
    const agua = cinta([{ x: 0, y: 0 }, { x: 1, y: 0 }], ladera, 2, { asiento: 'bajo', dy: 0 })!.getAttribute('position')!;
    expect([agua.getY(0), agua.getY(1)]).toEqual([-0.5, -0.5]);
    const camino = cinta([{ x: 0, y: 0 }, { x: 1, y: 0 }], ladera, 2, { dy: 0 })!.getAttribute('position')!;
    expect([camino.getY(0), camino.getY(1)]).toEqual([0.5, -0.5]);
  });

  test('discontinua: deja huecos', () => {
    const llena = cinta([{ x: 0, y: 0 }, { x: 10, y: 0 }], suelo, 1)!.getIndex()!.count;
    const rayas = cinta([{ x: 0, y: 0 }, { x: 10, y: 0 }], suelo, 1, { trazo: [1, 1] })!.getIndex()!.count;
    expect(rayas).toBe(llena / 2);
  });

  test('recortar a una caja: los segmentos con algún extremo dentro, seguidos', () => {
    const l = [{ x: -10, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }, { x: 3, y: 1 }];
    expect(tramosEnCaja(l, 0, -5, 5, 5)).toEqual([[l[0], l[1], l[2], l[3]], [l[4], l[5]]]);
  });

  test('con textura: u de lado a lado, v por lo andado desde donde empieza el recorte', () => {
    const uv = cinta([{ x: 0, y: 0 }, { x: 4, y: 0 }], suelo, 1, { textura: { periodo: 2, desde: 6 } })!.getAttribute('uv')!;
    expect([uv.getX(0), uv.getY(0), uv.getX(1), uv.getY(1)]).toEqual([0, 3, 1, 3]);
    expect(uv.getY(16)).toBe(5); // a 4 u del principio: (6 + 4) / 2
  });

  test('un camino en escalera (nodo a nodo cada 4 u) sale casi recto, con los extremos en su sitio', () => {
    const escalera = [{ x: 0, y: 0 }, { x: 4, y: 4 }, { x: 8, y: 4 }, { x: 12, y: 8 }, { x: 16, y: 8 }, { x: 20, y: 12 }, { x: 24, y: 12 }, { x: 28, y: 16 }, { x: 32, y: 16 }];
    const s = suavizarCamino(escalera);
    expect([s[0], s[s.length - 1]]).toEqual([escalera[0], escalera[escalera.length - 1]]);
    // lejos de los extremos, a menos de un cuarto de u de la recta y = x / 2 + 1 que siguen los puntos medios
    const medio = s.filter((q) => q.x > 6 && q.x < 26);
    expect(medio.length).toBeGreaterThan(0);
    for (const q of medio) expect(Math.abs(q.y - (q.x / 2 + 1))).toBeLessThan(0.25);
  });

  test('una esquina se redondea sin cortar más de lo que se pide; lo recto se queda en dos puntos', () => {
    expect(simplificar([{ x: 0, y: 0 }, { x: 5, y: 0.1 }, { x: 10, y: 0 }], 0.3)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
    const esquina = chaikin([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 20 }], 1, 1.5);
    expect(esquina).toEqual([{ x: 0, y: 0 }, { x: 18.5, y: 0 }, { x: 20, y: 1.5 }, { x: 20, y: 20 }]);
  });

  test('suavizar un río no mueve sus extremos', () => {
    const r = suavizar([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]);
    expect([r[0], r[r.length - 1]]).toEqual([{ x: 0, y: 0 }, { x: 10, y: 10 }]);
    expect(r.length).toBe(12); // dos pasadas de Chaikin: 3 puntos, 6, 12
  });
});

describe('los árboles', () => {
  const llano: FuenteDeAltura = { ancho: 64, alto: 64, paso: 0.5, alturaEn: () => 450, aguaEn: () => false };
  const bosque = { config: { ancho: 64, alto: 64, seed: 0 }, rios: [], rasters: { densidadBosque: { columnas: 16, filas: 16, celda: 4, datos: new Uint8Array(256).fill(255) } } } as unknown as MapaGenerado;
  const entorno = (cambios: Partial<Entorno> = {}): Entorno => ({ fuente: llano, mapa: bosque, cauces: caucesDe(bosque), claros: [], explorada: () => true, ...cambios });

  test('en bosque cerrado, las copas de 0,5 u casi se tocan: 0,55 / 0,5² árboles por u²', () => {
    const n = arbolesDelTrozo(entorno(), 0, 0, 16, 1).length / POR_ARBOL;
    expect(n / 256).toBeGreaterThan(2.0);
    expect(n / 256).toBeLessThan(2.4);
  });

  test('lejos quedan la mitad, y son de los mismos', () => {
    const todos = arbolesDelTrozo(entorno(), 0, 0, 16, 1), mitad = arbolesDelTrozo(entorno(), 0, 0, 16, 0.5);
    expect(mitad.length / todos.length).toBeGreaterThan(0.4);
    expect(mitad.length / todos.length).toBeLessThan(0.6);
    const claves = new Set<string>();
    for (let k = 0; k < todos.length; k += POR_ARBOL) claves.add(`${todos[k]},${todos[k + 1]}`);
    for (let k = 0; k < mitad.length; k += POR_ARBOL) expect(claves.has(`${mitad[k]},${mitad[k + 1]}`)).toBe(true);
  });

  test('ni en lo que no se exploró, ni en un claro, ni en el cauce de un río', () => {
    expect(arbolesDelTrozo(entorno({ explorada: () => false }), 0, 0, 16, 1).length).toBe(0);
    const conClaro = arbolesDelTrozo(entorno({ claros: [{ x: 8, y: 8, r: 3 }] }), 0, 0, 16, 1);
    for (let k = 0; k < conClaro.length; k += POR_ARBOL) expect(Math.hypot(conClaro[k]! - 8, conClaro[k + 1]! - 8)).toBeGreaterThanOrEqual(3);
    const conRio = { ...bosque, rios: [{ id: 'r', puntos: [{ x: 0, y: 8 }, { x: 16, y: 8 }], terminaEnLago: false, navegable: false }] } as MapaGenerado;
    const junto = arbolesDelTrozo(entorno({ mapa: conRio, cauces: caucesDe(conRio) }), 0, 0, 16, 1);
    for (let k = 0; k < junto.length; k += POR_ARBOL) expect(Math.abs(junto[k + 1]! - 8)).toBeGreaterThanOrEqual(0.95);
  });

  test('ni sobre un camino', () => {
    const caminos = franjas([{ puntos: [{ x: 8, y: 0 }, { x: 8, y: 16 }], medio: 0.35 }]);
    const t = arbolesDelTrozo(entorno({ caminos }), 0, 0, 16, 1);
    for (let k = 0; k < t.length; k += POR_ARBOL) expect(Math.abs(t[k]! - 8)).toBeGreaterThanOrEqual(0.55);
  });

  test('ni en el agua ni en una ladera muy empinada', () => {
    expect(arbolesDelTrozo(entorno({ fuente: { ...llano, aguaEn: () => true } }), 0, 0, 8, 1).length).toBe(0);
    expect(arbolesDelTrozo(entorno({ fuente: { ...llano, alturaEn: (x) => x * 24 } }), 0, 0, 8, 1).length).toBe(0); // 2 m/m
  });
});

describe('los ríos, parte del suelo', () => {
  // un llano a 500 m; un lago en x >= 40
  const fuente: FuenteDeAltura = { ancho: 64, alto: 64, paso: 0.5, alturaEn: () => 500, aguaEn: (x) => x >= 40 };
  const rio = (id: string, puntos: { x: number; y: number }[], ancho: number): RioZona =>
    ({ id, puntos, anchos: puntos.map(() => ancho), navegable: false, vados: [] }) as unknown as RioZona;
  test('si acaba a poco del agua se alarga hasta ella; si no, se queda', () => {
    const lago = (x: number) => x >= 10;
    expect(alargarHastaElAgua([{ x: 0, y: 0 }, { x: 7, y: 0 }], lago).at(-1)!.x).toBe(10);
    expect(alargarHastaElAgua([{ x: 0, y: 0 }, { x: 1, y: 0 }], lago).length).toBe(2);
  });
  test('en el cauce, agua a su nivel sobre el suelo tallado; en la orilla, suelo sobre el agua y mojado; lejos, nada', () => {
    const campo = new CampoDeRios([rio('a', [{ x: 2, y: 10 }, { x: 20, y: 10 }, { x: 30, y: 10 }], 2)], fuente);
    const medio = campo.en(15, 10, 500, 0)!;
    expect(medio.nivel).toBeCloseTo(500, 6);
    expect(medio.suelo).toBeLessThan(medio.nivel - 0.5 * 12);
    expect(Math.abs(medio.cx)).toBeCloseTo(1, 6);
    const orilla = campo.en(15, 11.3, 500, 0)!;
    expect(Number.isNaN(orilla.nivel)).toBe(true);
    expect(orilla.suelo).toBeGreaterThan(500);
    expect(orilla.mojado).toBeGreaterThan(0);
    expect(campo.en(15, 20, 500, 0)).toBeNull();
  });
  test('un río estrecho se pinta con el medio ancho mínimo, y en una junta el agua va al nivel del más bajo', () => {
    const fuenteBaja: FuenteDeAltura = { ...fuente, alturaEn: (x) => 520 - x * 0.5 };
    const campo = new CampoDeRios([rio('a', [{ x: 2, y: 10 }, { x: 30, y: 10 }], 0.4), rio('b', [{ x: 20, y: 0 }, { x: 20, y: 10 }], 1)], fuenteBaja);
    expect(Number.isNaN(campo.en(10, 10.3, 515, 0)!.nivel)).toBe(true);
    expect(Number.isNaN(campo.en(10, 10.3, 515, RIO.orillaMinima)!.nivel)).toBe(false);
    // en la junta, el de `b` (que lleva todo su recorrido el nivel de su nacimiento, 510 m) y el de `a` (que baja hasta 510 m en x = 20)
    const junta = campo.en(20, 9.9, 510, 0)!;
    expect(junta.nivel).toBeLessThanOrEqual(510 + 1e-6);
  });
});

describe('lo que camina pisa el suelo que se pinta', () => {
  // un relieve con lomas de 3 u y un lago hondo en una esquina, con la costa en acantilado: lejos (teselas de 2 u) y junto al agua la malla no es
  // el relieve
  const fuente: FuenteDeAltura = {
    ancho: 256, alto: 256, paso: 0.5,
    alturaEn: (x, y) => (x < 20 && y < 20 ? 360 : 500 + 40 * Math.sin(x * 2.1) * Math.cos(y * 1.7)),
    aguaEn: (x, y) => x < 20 && y < 20,
  };
  const mapa = { config: { ancho: 256, alto: 256, seed: 0 }, rios: [] } as unknown as MapaGenerado;
  const agua = new THREE.MeshBasicMaterial();
  const terreno = new Terreno(fuente, mapa, new CampoDeRios([], fuente), {} as NieblaDeGuerra, agua, new CapaDeFertilidad(mapa), new CapaDeFundar());
  terreno.actualizar(10, 10, 200, Number.POSITIVE_INFINITY);
  terreno.grupo.updateMatrixWorld(true);
  const rayo = new THREE.Raycaster();
  const sueloEn = (x: number, y: number): number | null => {
    rayo.set(new THREE.Vector3(x, 1000, y), new THREE.Vector3(0, -1, 0));
    const tocado = rayo.intersectObjects(terreno.grupo.children.filter((m) => (m as THREE.Mesh).material !== agua), false)[0];
    return tocado ? tocado.point.y : null;
  };

  test('cerca, lejos y junto al agua, la altura es la de la malla', () => {
    for (const [x, y] of [[30.3, 31.7], [130.25, 100.6], [190.9, 177.15], [22.4, 6.2], [25.1, 21.3]] as const) {
      const malla = sueloEn(x, y), pintada = terreno.alturaPintada(x, y);
      expect(malla).not.toBeNull();
      expect(pintada!).toBeCloseTo(malla!, 4);
    }
  });

  test('lejos, la malla de 2 u se aparta del relieve: por eso se pisa la malla', () => {
    let peor = 0;
    for (let k = 0; k < 400; k++) {
      const x = 180 + (k % 20) * 0.37, y = 180 + Math.floor(k / 20) * 0.41;
      peor = Math.max(peor, Math.abs(terreno.alturaPintada(x, y)! - fuente.alturaEn(x, y) / MUNDO3D.metrosPorUnidad));
    }
    expect(peor).toBeGreaterThan(0.3);
  });

  test('junto al agua la tierra baja hacia ella, y lo que camina baja con ella', () => {
    const relieve = fuente.alturaEn(20.2, 10.3) / MUNDO3D.metrosPorUnidad;
    expect(terreno.alturaPintada(20.2, 10.3)!).toBeLessThan(relieve - 5);
  });

  test('la firma de una caja cambia cuando se rehace una de sus teselas, y no por las de fuera', () => {
    const caja = [130, 130, 140, 140] as const, fuera = [10, 10, 20, 20] as const;
    const antes = terreno.firma(...caja), antesFuera = terreno.firma(...fuera);
    terreno.actualizar(135, 135, 200, Number.POSITIVE_INFINITY); // la de (130, 130) pasa a 0,5 u; la de (10, 10), de 0,5 a 1 u
    expect(terreno.firma(...caja)).not.toBe(antes);
    expect(terreno.firma(...fuera)).not.toBe(antesFuera);
    const ahora = terreno.firma(...caja);
    terreno.actualizar(135, 135, 200, Number.POSITIVE_INFINITY);
    expect(terreno.firma(...caja)).toBe(ahora); // nada cambió
  });

  test('cada tesela que se pone o se quita cambia la versión del suelo', () => {
    const antes = terreno.version;
    terreno.actualizar(200, 200, 40, Number.POSITIVE_INFINITY);
    expect(terreno.version).toBeGreaterThan(antes);
    expect(terreno.alturaPintada(5, 5)).toBeNull(); // esa tesela ya no está
  });
});

describe('lo que se pone sobre el suelo se recoloca cuando el suelo cambia', () => {
  test('los árboles de un trozo suben con su suelo, sin rehacerse', () => {
    const llano: FuenteDeAltura = { ancho: 64, alto: 64, paso: 0.5, alturaEn: () => 450, aguaEn: () => false };
    const bosque = { config: { ancho: 64, alto: 64, seed: 0 }, rios: [], rasters: { densidadBosque: { columnas: 16, filas: 16, celda: 4, datos: new Uint8Array(256).fill(255) } } } as unknown as MapaGenerado;
    let alto = 1, firma = 1;
    const suelo = { alturaU: () => alto, firma: () => firma, get version() { return firma; } };
    const arboles = new Arboles(llano, bosque, {} as NieblaDeGuerra, suelo);
    arboles.actualizar(16, 16, 10, Number.POSITIVE_INFINITY);
    const malla = () => arboles.grupo.children[0]!.children[0] as THREE.InstancedMesh;
    const y = () => { const m = new THREE.Matrix4(); malla().getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixPosition(m).y; };
    const antes = y(), primera = malla();
    alto = 3; firma = 2;
    arboles.actualizar(16, 16, 10, Number.POSITIVE_INFINITY);
    expect(malla()).toBe(primera); // la misma malla: solo se recolocó
    expect(y() - antes).toBeCloseTo(2, 5);
  });
});

describe('las figuras de una columna', () => {
  test('cada escuadra con su tropa, la mía por mis escuadrones y la ajena por la ficha de su héroe; cada héroe con la figura de su clase', () => {
    const ajeno = (heroeId: string, clase: string, extra = {}) => ({ heroeId, displayName: heroeId, classDefinitionId: clase, escuadrasQueLleva: [{ tropaId: 'falangitas', cantidad: 0, nivel: 0 }], ...extra });
    const e = estadoDesdeProyeccion(proyeccion([columna({ participantes: [{ heroeId: 'heroe-1', unidoEn: 0 }, { heroeId: 'heroe-2', unidoEn: 0 }], escuadronIds: ['b', 'a', 'x', 'z'] })], {
      heroe: { classDefinitionId: 'dagas', escuadrones: [{ id: 'a', tropaId: 'mineros' }, { id: 'b', tropaId: 'honderos' }] },
      heroesVisibles: [ajeno('heroe-2', 'arco_lanza', { contratado: 'temporal' }), ajeno('heroe-9', 'otra')],
      ejercitosAvistados: [{ id: 'av', faccionId: 'f-2', posicionActual: { x: 9, y: 9 }, participantes: 1, heroeIds: ['heroe-9'], caravanasAdjuntasIds: [] }],
    }), REGLAS, null);
    expect(e.columnas.map((c) => [c.jinetes, c.tropa.porHeroe])).toEqual([
      [['h-dagas', 'hm-arco_lanza'], [['honderos', 'mineros'], ['falangitas', '']]],
      [['h-otra'], [['falangitas']]],
    ]);
  });

  test('héroes delante y detrás una pieza por hombre; sin tropa conocida, el soldado de siempre; un estandarte por columna', () => {
    const f = new FigurasDeColumna(['h-dagas'], { porHeroe: [['mineros', 'jinetes_asirios', '']], ejercito: false }, 0x3366cc);
    f.mover({ x: 10, y: 10 }, () => 0);
    expect(f.figuras.map((g) => g.children.filter((o) => o.visible).length)).toEqual([6, 3, ...Array(11).fill(1), ...Array(6).fill(4)]);
    const z = [0, 1, 4, 7, 10, 13, 16].map((k) => f.figuras[k]!.position.z);
    expect(z).toEqual([...z].sort((a, b) => a - b));
    expect(z[4]! - z[3]!).toBeGreaterThan(z[2]! - z[1]!); // los caballos, más separados
  });

  test('mientras la columna avanza mueven las piernas y las patas; al pararse, quietos y de una pieza', () => {
    const f = new FigurasDeColumna(['h-dagas'], { porHeroe: [['mineros', 'jinetes_asirios']], ejercito: false }, 0x3366cc);
    const [heroe, minero, jinete] = [0, 2, 7].map((k) => f.figuras[k]!) as [THREE.Group, THREE.Group, THREE.Group];
    const giro = (g: THREE.Group, pieza: string) => g.getObjectByName(pieza)!.rotation.x, visibles = (g: THREE.Group) => g.children.filter((o) => o.visible).length;
    f.mover({ x: 10, y: 10 }, () => 0, 0, 0);
    expect([visibles(minero), visibles(jinete), giro(heroe, 'pata0')]).toEqual([1, 1, 0]);
    f.mover({ x: 10.02, y: 10 }, () => 0, 0, 100);
    expect(giro(minero, 'piernaD')).not.toBe(0);
    expect(giro(minero, 'piernaI')).toBeCloseTo(-giro(minero, 'piernaD'), 9);
    const antes = giro(heroe, 'pata0');
    f.mover({ x: 10.04, y: 10 }, () => 0, 0, 200);
    expect(giro(heroe, 'pata0')).not.toBeCloseTo(antes, 3);
    expect(giro(jinete, 'pata0')).not.toBe(0);
    expect(minero.getObjectByName('lejos')!.visible).toBe(false);
    f.mover({ x: 10.04, y: 10 }, () => 0, 0, 1000);
    expect([visibles(minero), visibles(jinete), giro(heroe, 'pata0'), minero.rotation.z, minero.position.y]).toEqual([1, 1, 0, 0, 0]);
  });
});

describe('los carros de las caravanas', () => {
  test('van de dos en dos, cada uno con su animal; si son impares, el último solo en el centro', () => {
    const f = new FigurasDeColumna([], { porHeroe: [], ejercito: false }, 0xffffff, { carga: 3, fundacion: false, animales: ['buey', 'camello', 'buey'] });
    f.mover({ x: 10, y: 10 }, () => 0); // la primera vez se forma detrás, hacia el sur (+y)
    const [a, b, c] = f.figuras.map((g) => g.position);
    expect(a!.y).toBeCloseTo(b!.y, 6); // la pareja, a la misma altura de la columna
    expect(a!.z).toBeCloseTo(b!.z, 6);
    expect(Math.abs(a!.x - b!.x)).toBeGreaterThan(0.2 * MUNDO3D.tropa); // uno a cada lado, sin tocarse
    expect(c!.x).toBeCloseTo(10, 6); // el tercero, solo y en el centro
    expect(c!.z).toBeGreaterThan(a!.z);
  });
});

describe('las marcas de columnas, ejércitos y caravanas', () => {
  const p = { heroe: {}, faccionId: 'f-3', relaciones: [{ tipo: 'guerra', estado: 'activa', faccionAId: 'f-2', faccionBId: 'f-3' }], facciones: [{ id: 'f-1', nombre: 'Casa de Minos' }], directorioFacciones: [{ id: 'f-2', nombre: 'Hititas' }], asentamientosAvistados: [], asentamientosConocidos: [], campamentosMercenarios: [], campamentosBandidos: [] } as unknown as ProyeccionJugador;
  const columna = (id: string, ejercito: boolean, extra: Record<string, unknown>) => ({ id, mia: false, propia: false, posicion: { x: 1, y: 2 }, ruta: [], jinetes: ['h-dagas'], tropa: { porHeroe: [['mineros']], ejercito }, color: '#fff', carros: { carga: 0, fundacion: false }, ...extra });
  const e = etiquetasDesdeProyeccion(p, [
    columna('c', false, { faccionId: 'f-1', heroe: 'Ariadna' }),
    columna('e', true, { faccionId: 'f-2', heroe: 'Mursili' }),
    columna('n', false, {}),
  ] as never, [], [{ id: 'k', posicion: { x: 5, y: 5 }, ruta: [], fundacion: false, color: '#fff', faccionId: 'f-2' }, { id: 'sin', posicion: { x: 6, y: 6 }, ruta: [], fundacion: false, color: '#fff' }]);
  const de = (id: string) => e.find((x) => x.id === id);

  test('una columna personal: el nombre de su héroe, con la Facción debajo y su escudo', () => {
    expect(de('columna:c')).toMatchObject({ tipo: 'columna', texto: 'Ariadna', subtexto: 'Casa de Minos', trato: 'neutral', posicion: { x: 1, y: 2 } });
    expect(de('columna:c')!.sigilo).toContain('<svg');
  });

  test('un ejército y una caravana dicen de quién son (también de las del directorio) y, si estáis en guerra, van en rojo', () => {
    expect(de('columna:e')).toMatchObject({ tipo: 'ejercito', texto: 'Ejército de Hititas', trato: 'enemigo' });
    expect(de('caravana:k')).toMatchObject({ tipo: 'caravana', texto: 'Caravana de Hititas', subtexto: 'En guerra', trato: 'enemigo' });
  });

  test('sin Facción ni héroe conocido, sin marca', () => {
    expect(de('columna:n')).toBeUndefined();
    expect(de('caravana:sin')).toBeUndefined();
  });
});

describe('las marcas amontonadas', () => {
  test('manda la que más importa; la otra pasa su placa al otro lado, se queda en el medallón o se esconde', async () => {
    const { Etiquetas } = await import('../src/mundo3d/etiquetas');
    const elemento = () => {
      const clases = new Set<string>();
      return { innerHTML: '', style: { setProperty: () => {} }, offsetWidth: 140, offsetHeight: 40, appendChild: () => {}, addEventListener: () => {}, querySelector: () => ({ offsetWidth: 40 }), clases,
        set className(v: string) { clases.clear(); for (const c of v.split(' ')) clases.add(c); }, classList: { add: (c: string) => clases.add(c), remove: (...c: string[]) => c.forEach((x) => clases.delete(x)) } };
    };
    const puestos: ReturnType<typeof elemento>[] = [];
    vi.stubGlobal('document', { createElement: () => { const x = elemento(); puestos.push(x); return x; } });
    const camara = new THREE.OrthographicCamera(-50, 50, 50, -50, 0.1, 200);
    camara.position.set(0, 100, 0); camara.lookAt(0, 0, 0); camara.updateMatrixWorld();
    const marcas = new Etiquetas({ appendChild: () => {} } as never);
    const marca = (id: string, tipo: 'plaza' | 'caravana' | 'avanzada' | 'alijo' | 'aeda', x: number) => ({ id, tipo, posicion: { x, y: 0 }, dibujo: 'alijo', trato: 'neutral' as const, texto: id });
    // 1000 px para 100 u: 10 px por u; cada marca mide 140 px y su medallón 40
    marcas.actualizar([marca('aeda', 'aeda', 0.5), marca('alijo', 'alijo', 15), marca('avanzada', 'avanzada', 20), marca('caravana', 'caravana', -5), marca('plaza', 'plaza', 0)], camara, 1000, 1000, () => 0, { x: 0, y: 0 }, 1000);
    const lado = (x: ReturnType<typeof elemento>) => ['a-la-izquierda', 'sin-placa', 'tapada'].find((c) => x.clases.has(c)) ?? '';
    // se colocan por importancia: la plaza, la caravana, la avanzada, el Aeda y el alijo
    expect(puestos.slice(1).map(lado)).toEqual(['', 'a-la-izquierda', '', 'tapada', 'sin-placa']);
    // con bandera, la de la plaza acaba en su asta (en x = 2, a 520 px) y baja desde la punta, sin tapar la tela
    new Etiquetas({ appendChild: () => {} } as never).actualizar([marca('plaza', 'plaza', 0)], camara, 1000, 1000, () => 0, { x: 0, y: 0 }, 1000, new Map([['plaza', { x: 2, y: 0, base: 3 }]]));
    expect((puestos.at(-1)!.style as { transform?: string }).transform).toMatch(/^translate\(380\.0px, 500/);
    vi.unstubAllGlobals();
  });
});

test('las marcas del suelo se destruyen sin lanzar, también con marcas pintadas (antes cortaba el resto de VistaMundo3D.destruir)', async () => {
  const { MarcasEnSuelo } = await import('../src/mundo3d/marcas');
  const m = new MarcasEnSuelo({ alturaU: () => 0, firma: () => 0, version: 0 });
  m.actualizar({ columnas: [{ id: 'c', posicion: { x: 0, y: 0 }, formacion: true, color: '#ff0000' }], miradas: [], seleccion: { posicion: { x: 0, y: 0 }, radio: 2 } } as never, 0);
  expect(() => m.destruir()).not.toThrow();
});

test('el suelo de Fundar: cada punto cae en su texel y el borde se funde con lo de al lado', () => {
  const posibles = [0, 1, 2, 3, 4].flatMap((y) => [0, 1, 2, 3, 4].map((x) => ({ x: 100 + x, y: 200 + y })));
  const s = pixelesDeFundar({ centro: { x: 100.4, y: 199.6 }, tierra: [circulo({ x: 100, y: 200 }, 30)], posibles, sitios: { validos: [{ x: 90, y: 190, f: 0.8 }], cerca: [], mejor: 0.8, paso: 2, aros: [] } });
  const en = (x: number, y: number) => [...s.datos.slice(((y - s.y0) * s.lado + x - s.x0) * 4).slice(0, 3)];
  expect(en(102, 202)[0]).toBe(255);
  expect(en(99, 202)[0]).toBeGreaterThan(0);
  expect(en(99, 202)[0]).toBeLessThan(128);
  expect(en(110, 202)).toEqual([0, 0, 0]);
  const [, fertil, cabe] = en(90, 190);
  expect(fertil! / cabe!).toBeCloseTo(0.8, 1);
  const suya = (x: number) => s.datos[((200 - s.y0) * s.lado + x - s.x0) * 4 + 3]!;
  expect([suya(125), suya(135)]).toEqual([255, 0]);
});
