// Orden público fase 4 (0.261.22, contrato de la fase 4): el levantamiento y la plaza tomada en el cliente. Llegan a la proyección (también en plazas ajenas y en las batallas), la placa con su estandarte o
// su sello, la ficha de la pestaña Orden, la franja de la tomada, «Retomar» y sus motivos, las convocatorias, los avisos, volver a la base, el almacén y la salida, el 3D y los textos de los rechazos.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, OrdenPublico } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EstadoBatalla } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

const BLOQUE = {
  deterioroPorMinuto: 0.1, recuperacionPorMinuto: 0.05, politicas: {},
  estados: [
    { id: 'prosperidad', desde: 80 }, { id: 'estabilidad', desde: 50 }, { id: 'normalidad', desde: 20 }, { id: 'tension', desde: -10 }, { id: 'descontento', desde: -40 },
    { id: 'insurgencia', desde: -70 }, { id: 'rebelion', desde: -99.999 }, { id: 'colapso', desde: -100 },
  ],
  descontento: { tramos: [{ desde: -10, tope: 0 }, { desde: -25, tope: 1 }, { desde: -40, tope: 2 }, { desde: -70, tope: 4 }, { desde: -100, tope: 6 }], puntosPorCampamento: -5, puntosMaximo: -30 },
  incidentes: { resistenciaFactorExtractor: 0.5, resistenciaPuntos: -5, ocupacionPuntos: -10 },
  rebeldes: { poder: { puebloOAldea: [200, 250, 300, 400], atalaya: [300, 375, 450, 600] }, poderDePlazaPorNivel: 400 },
  levantamiento: { colapsoMinutos: 720, campamentos: 4, avisoMinutos: 1440, cancelaDesde: -40, cancelaConMenosDe: 2, calmaMinutos: 2880 },
  tomada: { deterioroMinutos: 1440, sueloHabitantes: 100, sueloFraccion: 0.1, ordenAlRetomar: -40, retomaPuntos: 20, retomaMinutos: 2880 },
  cadencias: {
    resistencias: { tramos: [{ desde: -40, tope: 0 }, { desde: -70, tope: 1 }, { desde: -100, tope: 2 }], intervaloMinutos: 120, retiradaMinutos: 120 },
    ocupaciones: { bajoDe: -70, esperaMinutos: 240, intervaloMinutos: 240, tope: 2, liberacionMinutos: 240, gravedad: [-70, -80, -90, -100] },
  },
};
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ ...datos, documentos: { ...datos.documentos, Orden_Publico: { ORDEN_PUBLICO: BLOQUE } } }) })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v), removeItem: (k: string) => void almacenamiento.delete(k) });

const { bloqueDeDatos } = await import('../src/apiCliente');
const { Almacen } = await import('../src/contrato/almacen');
const { EPOCA_CONTRATO, proyectar } = await import('../src/motor/proyeccion');
const { gravedadDeOrden, htmlPlacaOrden, reglas } = await import('../src/ui/ordenPublico');
const { factoresDe, htmlPasando } = await import('../src/ui/panelOrden');
const { htmlBase } = await import('../src/ui/cartaBase');
const { htmlCarro, htmlReserva } = await import('../src/ui/panelAlmacen');
const { htmlPuerta } = await import('../src/ui/panelPuerta');
const { rasgoDeRebeldes, motivoSinRetomar } = await import('../src/ui/incidentes');
const { htmlOcupacion } = await import('../src/ui/hudPlaza');
const { convocatoriaDeOrden, faseDelLanzador, textoDeOrden, veElAvisoDeOrden } = await import('../src/ui/saqueo');
const { historialDeAvisos, procesar, reiniciarAvisos, textoDeRebeldes } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { vueltaABase } = await import('../src/ui/volverABase');
const { sitioDePlaza } = await import('../src/ui/almacenPuerta');
const { explicarError } = await import('../src/ui/erroresServidor');
const { nombreDeBatalla } = await import('../src/ui/panelBatalla');
const { estadoDePlaza } = await import('../src/mundo3d/estado');
const { fuegosDePlaza } = await import('../src/mundo3d/maquetas');
const { chimeneas } = await import('../src/mundo3d/vida');

beforeAll(async () => { await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); }); });

const AHORA = EPOCA_CONTRATO + 1_000_000;
const HORA = 60_000;
const orden = (efectivo: number): OrdenPublico => ({ efectivo, hacia: efectivo, sinTopeDeComida: efectivo, sinIncidentes: efectivo, estado: efectivo <= -100 ? 'colapso' : 'insurgencia', factores: [], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1 });
const plaza = (extra: Partial<Asentamiento> = {}, efectivo = -100): Asentamiento => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', nivel: 3, nivelActual: 3, edificios: [], posicion: { x: 10, y: 10 }, ordenPublico: orden(efectivo), ...extra }) as Asentamiento;
const proy = (extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: AHORA, facciones: [], acuerdos: [], pueblos: [], avanzadas: [], ejercitos: [], heroesVisibles: [], batallas: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [], posicion: { x: 10, y: 10 } },
  asentamientos: [plaza()], asentamientosAvistados: [], asentamientosConocidos: [], plazasPropias: [], caravanas: [], campamentosBandidos: [], ...extra,
}) as never;
const columna = (extra: object = {}) => ({ id: 'e-1', faccionId: 'f-1', participantes: [{ heroeId: 'h', unidoEn: 0 }], posicionActual: { x: 10.5, y: 10 }, estado: 'estacionado', escuadronIds: ['s-1'], tipo: 'ejercito', ...extra });

describe('el contrato llega al cliente', () => {
  test('tomada y levantamiento en la plaza de dentro y en las avistadas, y los contextos de batalla nuevos', () => {
    const almacen = new Almacen();
    const foto = (tipo: AmbitoTipo, id: string, entidades: unknown[]) => almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo, id }, version: 1n, entidades } } } as never).cuerpo as MensajeDeServidor['cuerpo'] & object);
    foto(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [
      { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'V', faccionId: 'f-1' } } },
      { cuerpo: { case: 'batalla', value: { id: 'bat-1', estado: EstadoBatalla.BATALLA_CONVOCANDO, ticket: { contextoEstrategico: { tipo: { case: 'levantamiento', value: { asentamientoId: 'as-1', nivelPlaza: 3, gravedad: 4, campamentos: [2, 3, 1, 2] } } } } } } },
      { cuerpo: { case: 'batalla', value: { id: 'bat-2', estado: EstadoBatalla.BATALLA_CONVOCANDO, ticket: { contextoEstrategico: { tipo: { case: 'retoma', value: { asentamientoId: 'as-2', nivelPlaza: 2 } } } } } } },
    ]);
    foto(AmbitoTipo.AMBITO_VISTA, 'heroe-1', [
      { cuerpo: { case: 'asentamiento', value: { id: 'as-2', nombre: 'Kea', faccionId: 'f-2', tomada: { desdeMs: 5_000n, nivel: 2 }, retomadaHastaMs: 9_000n } } },
      { cuerpo: { case: 'asentamiento', value: { id: 'as-3', nombre: 'Tirinto', faccionId: 'f-2', levantamiento: {} } } },
      { cuerpo: { case: 'asentamiento', value: { id: 'as-4', nombre: 'Argos', faccionId: 'f-1', tomada: { desdeMs: 5_000n, nivel: 3, poblacionMinima: 100n, proximoDeterioroMs: 8_000n }, levantamiento: { batallaEnMs: 7_000n } } } },
    ]);
    const p = proyectar({ almacen, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
    const por = Object.fromEntries(p.asentamientosAvistados.map((a) => [a.id, a]));
    // en una plaza ajena: que está tomada o con levantamiento, sin lo demás
    expect(por['as-2']!.tomada).toEqual({ desde: EPOCA_CONTRATO + 5_000, nivel: 2, poblacionMinima: undefined, proximoDeterioro: undefined });
    expect(por['as-3']!.levantamiento).toEqual({ batallaEn: undefined });
    expect(por['as-3']!.tomada).toBeUndefined();
    // en la propia, también lo que solo ve su Facción
    expect(por['as-4']!.tomada).toEqual({ desde: EPOCA_CONTRATO + 5_000, nivel: 3, poblacionMinima: 100, proximoDeterioro: EPOCA_CONTRATO + 8_000 });
    expect(por['as-4']!.levantamiento).toEqual({ batallaEn: EPOCA_CONTRATO + 7_000 });
    expect(p.batallas.map((b) => b.contexto)).toEqual([
      { tipo: 'levantamiento', asentamientoId: 'as-1', nivelPlaza: 3, gravedad: 4, campamentos: [2, 3, 1, 2] },
      { tipo: 'retoma', asentamientoId: 'as-2', nivelPlaza: 2 },
    ]);
    expect(p.batallas.map((b) => nombreDeBatalla(b))).toEqual(['Levantamiento', 'Retomar la plaza'.replace('Retomar la plaza', 'Retoma de la plaza')]);
  });
});

// el reloj de las franjas y de los estandartes cuenta desde el instante de la proyección
beforeAll(() => { estadoCliente.proyeccionUltima = proy(); });

describe('la placa de la barra', () => {
  test('la gravedad de los rebeldes, por el tramo del orden', () => {
    expect([-72, -80, -90, -100].map((o) => gravedadDeOrden(o, reglas()!))).toEqual([1, 2, 3, 4]);
  });

  test('tomada: el sello TOMADA tapa la placa, sin la cifra del orden', () => {
    const h = htmlPlacaOrden(plaza({ tomada: { desde: AHORA, nivel: 3 }, levantamiento: {} }));
    expect(h).toContain('ord-sello');
    expect(h).toContain('TOMADA');
    expect(h).toContain(' tomada');
    expect(h).not.toContain('ord-eti');
    expect(h).toContain('data-abrir="orden"');
  });
});

describe('El Orden', () => {
  test('el levantamiento dice cuándo es y que ya no se para; dentro, se puede sofocar', () => {
    const leva = (a: Asentamiento, p = proy()): { html: string; pie?: string } => htmlPasando(contextoDe(a, p));
    const x = leva(plaza({ levantamiento: { batallaEn: AHORA + 5 * 60 * HORA } }, -90));
    expect(texto(x.html)).toContain('Levantamiento en 5 h El Orden tocó fondo y la gente ya se arma. Llega aunque ahora suba.');
    expect(texto(x.html)).toContain('Si ganas, 2 d de calma.');
    expect(x.pie).toContain('data-sofocar');
    expect(leva(plaza({ levantamiento: {} }, -90), proy({ heroe: { ubicacion: { tipo: 'mapa' }, escuadrones: [] } })).pie).toBeUndefined();
    expect(leva(plaza({}, -90)).html).not.toContain('Levantamiento');
  });

  test('en «Por qué», la plaza recuperada con lo que le queda', () => {
    const a = plaza({ retomadaHasta: AHORA + 30 * 60 * HORA }, -40);
    a.ordenPublico!.factores = [{ id: 'retoma', puntos: 20 }];
    expect(factoresDe(a).map((f) => [f.nombre, f.puntos])).toEqual([['Plaza recuperada, aún 1 d 6 h', 20]]);
  });
});

describe('las cintas bajo la barra', () => {
  test('levantamiento convocado: con la hora y las llamas si la ves, sin reloj si no, y el paso a la pestaña del Orden', () => {
    const con = htmlOcupacion(plaza({ levantamiento: { batallaEn: AHORA + 18 * 60 * HORA + 20 * HORA } }, -85));
    expect(con).toContain('Levantamiento en 18 h 20 min');
    expect(con.match(/<i class="on">/g)).toHaveLength(2);
    expect(con).toContain('data-ver-orden');
    expect(htmlOcupacion(plaza({ levantamiento: {} }, -85))).toContain('<strong>Levantamiento</strong>');
  });

  test('tomada: el nivel que baja con su reloj, los habitantes, cómo se retoma y lo que pesan los rebeldes', () => {
    const h = htmlOcupacion(plaza({ nivelActual: 3, tomada: { desde: AHORA, nivel: 3, poblacionMinima: 100, proximoDeterioro: AHORA + 9 * 60 * HORA } }));
    expect(h).toContain('Tomada por los rebeldes');
    expect(h).toContain('III → II en 9 h');
    expect(h).toContain('No baja de 100 almas');
    expect(h).toContain('Se retoma desde fuera (los rebeldes pesan 1200)');
  });

  test('tomada, tu base no deja cambiar nada: ni el nombre, ni la capital, ni mudarse; sí dejar la plaza', () => {
    const tomada = { desde: 0, nivel: 3 } as never, rey = { facciones: [{ id: 'f', reyId: 'h' }] as never };
    expect(htmlBase(contextoDe({}, rey))).toMatch(/data-base-nombre[^]*data-base-capital/);
    const mia = htmlBase(contextoDe({ tomada }, rey));
    expect(mia).not.toMatch(/data-base-(nombre|capital)/);
    expect(mia).toContain('data-base-dejar');
    expect(htmlBase(contextoDe({ tomada }, rey, { resideAqui: false }))).not.toContain('data-base-mudar');
  });

  test('tomada, ni la puerta ni la reserva ni el almacén se mandan, aunque seas el Rey y el Tesorero', () => {
    const c = (tomada?: object) => contextoDe({ cargos: { gobernadorId: 'h', tesoreroId: 'h' } as never, almacen: { trigo: { cantidad: 100, capacidad: 500 } } as never, reservaManual: { trigo: 50 }, tomada: tomada as never }, { facciones: [{ id: 'f', reyId: 'h' }] as never }, { cargo: tomada ? null : 'gobernador' });
    const mandos = (x: ReturnType<typeof c>): string[] => [htmlPuerta(x), htmlReserva(x), htmlCarro(x)].map((y) => [...y.html.matchAll(/<button[^>]* data-(pasa|vetando|viveres|mas|otra|abierto)\b[^>]*>/g)].filter((m) => !m[0].includes(' disabled')).map((m) => m[1]).join());
    expect(mandos(c())).toEqual(['pasa,pasa,pasa,pasa,vetando,viveres', 'mas', 'abierto']);
    expect(mandos(c({ desde: 0, nivel: 3 }))).toEqual(['', '', '']);
  });

  test('en el nivel 1 no baja más; sin población mínima (plaza ajena) no la dice; sin tomada, la ocupación de siempre', () => {
    expect(htmlOcupacion(plaza({ nivelActual: 1, tomada: { desde: AHORA, nivel: 3, poblacionMinima: 100 } }))).not.toContain('→');
    expect(htmlOcupacion(plaza({ tomada: { desde: AHORA, nivel: 3 } }))).not.toContain('No baja de');
    expect(htmlOcupacion(plaza({}))).toBe('');
  });
});

describe('«Retomar»', () => {
  const tomada = { id: 'as-2', faccionId: 'f-1', posicion: { x: 10, y: 10 }, tomada: { desde: AHORA, nivel: 2 } };
  test('solo la Facción dueña, con un ejército con soldados a la puerta y sin otra batalla; si no, el motivo', () => {
    expect(motivoSinRetomar(proy(), { ...tomada, tomada: undefined })).toBe('Solo se retoma una plaza tomada.');
    expect(motivoSinRetomar(proy(), { ...tomada, faccionId: 'f-2' })).toBe('Solo la Facción dueña la retoma.');
    expect(motivoSinRetomar(proy({ batallas: [{ battleId: 'b', estado: 'convocando', contexto: { tipo: 'retoma', asentamientoId: 'as-2' } }] }), tomada)).toBe('Ya se lucha aquí.');
    expect(motivoSinRetomar(proy({ ejercitos: [] }), tomada)).toBe('Acerca tu ejército a su puerta.');
    expect(motivoSinRetomar(proy({ ejercitos: [columna({ tipo: 'personal' })] }), tomada)).toContain('ejército con soldados');
    expect(motivoSinRetomar(proy({ ejercitos: [columna({ escuadronIds: [] })] }), tomada)).toContain('ejército con soldados');
    expect(motivoSinRetomar(proy({ ejercitos: [columna()] }), tomada)).toBe('');
  });

  test('la ficha de la plaza en el mapa dice si está tomada o con levantamiento (con la hora solo si se ve)', () => {
    expect(rasgoDeRebeldes({ tomada: {} })).toContain('Tomada por los rebeldes');
    expect(rasgoDeRebeldes({ levantamiento: { batallaEn: AHORA + 18 * 60 * HORA } })).toContain('Levantamiento en 18 h');
    expect(rasgoDeRebeldes({ levantamiento: {} })).toContain('Levantamiento convocado');
    expect(rasgoDeRebeldes({})).toBe('');
  });
});

describe('las convocatorias de batalla', () => {
  const payload = { battleId: 'b-1', plazaId: 'as-1', empiezaEn: 24_000, heroeId: 'h' };
  test('el comienzo del levantamiento y la retoma convocada se leen como convocatorias', () => {
    expect(convocatoriaDeOrden('orden.levantamiento_empieza', payload)).toMatchObject({ clase: 'levantamiento', battleId: 'b-1', plazaId: 'as-1', empiezaEn: EPOCA_CONTRATO + 24_000 });
    expect(convocatoriaDeOrden('orden.retoma_convocada', payload)).toMatchObject({ clase: 'retomar', heroeId: 'h' });
    expect(convocatoriaDeOrden('orden.plaza_tomada', payload)).toBeNull();
  });

  test('los textos y quién ve el aviso (la Facción dueña antes de que llegue la batalla)', () => {
    const p = proy({ asentamientos: [], plazasPropias: [plaza()] });
    const l = convocatoriaDeOrden('orden.levantamiento_empieza', payload)!, r = convocatoriaDeOrden('orden.retoma_convocada', payload)!;
    expect(textoDeOrden(p, l)).toBe('Los rebeldes asaltan Micenas.');
    expect(textoDeOrden(p, r)).toBe('Retoma Micenas de los rebeldes.');
    expect(veElAvisoDeOrden(p, l)).toBe(true);
    expect(veElAvisoDeOrden(proy({ faccionId: 'f-9', asentamientos: [], plazasPropias: [plaza()] }), l)).toBe(false);
  });

  test('quien lanzó la retoma ve la cuenta atrás de los 30 s mientras se convoca', () => {
    const r = convocatoriaDeOrden('orden.retoma_convocada', payload)!;
    expect(faseDelLanzador(proy(), { ...r, empiezaEn: AHORA + 24_000 }, AHORA)).toMatchObject({ fase: 'convocatoria' });
  });
});

describe('los avisos', () => {
  const hecho = (codigo: string, payload: object = {}, asentamientoId = 'as-1', modo: 'vivo' | 'recuperado' = 'vivo') => {
    procesar({ codigo, mensaje: codigo, version: 1, asentamientoId, momento: new Date().toISOString(), payload } as never, 'h', modo);
  };

  test('los textos de cada hecho, con las cifras de las reglas', () => {
    expect(textoDeRebeldes('orden.levantamiento_convocado', 'Micenas', {})).toBe('Los rebeldes de Micenas se levantarán en 24 h. Llegan aunque suba el Orden: hay que vencerlos.');
    expect([2, 3].map((c) => textoDeRebeldes('orden.levantamiento_cancelado', 'Micenas', { causa: c }))).toEqual([
      'Se cancela el levantamiento de Micenas: la plaza cambió de dueño.',
      'Se cancela el levantamiento de Micenas: la plaza cayó en ruina.',
    ]);
    expect(textoDeRebeldes('orden.levantamiento_sofocado', 'Micenas', {})).toContain('en 2 d');
    expect(textoDeRebeldes('orden.plaza_tomada', 'Micenas', {})).toContain('toman Micenas');
    expect(textoDeRebeldes('orden.retoma_fallida', 'Micenas', {})).toContain('no retomas Micenas');
    expect(textoDeRebeldes('orden.plaza_retomada', 'Micenas', {})).toContain('Retomas Micenas');
    expect(textoDeRebeldes('orden.otra_cosa', 'Micenas', {})).toBeNull();
  });

  test('convocado, comienzo y tomada van a Urgentes; el resto, a «Orden público»; todos con «Ver en el mapa»', () => {
    reiniciarAvisos();
    estadoCliente.proyeccionUltima = proy({ heroe: { ubicacion: { tipo: 'mapa' }, escuadrones: [] }, asentamientos: [], asentamientosAvistados: [{ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 3, y: 4 }, nivel: 3, zona: [] }] });
    for (const c of ['orden.levantamiento_convocado', 'orden.levantamiento_cancelado', 'orden.levantamiento_empieza', 'orden.levantamiento_sofocado', 'orden.plaza_tomada', 'orden.retoma_fallida', 'orden.plaza_retomada']) hecho(c, { causa: 1, battleId: 'b-1' }, 'as-1', 'recuperado');
    const h = historialDeAvisos();
    expect(h).toHaveLength(7);
    expect(h.filter((x) => x.urgente).map((x) => x.titulo).sort()).toEqual(['Levantamiento', 'Levantamiento', 'Plaza tomada']);
    expect(h.filter((x) => !x.urgente).every((x) => x.categoria === 'orden' && x.titulo === 'Orden público')).toBe(true);
    expect(h.every((x) => x.punto?.x === 3 && x.punto?.y === 4)).toBe(true);
  });

  test('solo los de la Facción dueña de la plaza', () => {
    reiniciarAvisos();
    estadoCliente.proyeccionUltima = proy({ heroe: { ubicacion: { tipo: 'mapa' }, escuadrones: [] }, asentamientos: [], asentamientosAvistados: [{ id: 'as-1', nombre: 'Micenas', faccionId: 'f-2', posicion: { x: 3, y: 4 }, nivel: 3, zona: [] }] });
    hecho('orden.plaza_tomada', {}, 'as-1', 'recuperado');
    expect(historialDeAvisos()).toHaveLength(0);
  });
});

describe('volver a la base', () => {
  const columnaSola = { id: 'e-1', participantes: [{ heroeId: 'h', unidoEn: 0 }], posicionActual: { x: 0, y: 0 }, tipo: 'personal' } as never;
  test('a una plaza tomada o con levantamiento convocado sale apagado con su motivo; sin eso, como siempre', () => {
    const p = (a: Asentamiento) => proy({ heroe: { ubicacion: { tipo: 'mapa' }, residenciaId: 'as-1', escuadrones: [] }, asentamientos: [], plazasPropias: [a] });
    expect(vueltaABase(p(plaza({ tomada: { desde: AHORA, nivel: 3 } })), columnaSola)).toMatchObject({ estado: 'impedida', motivo: expect.stringContaining('tomada') });
    expect(vueltaABase(p(plaza({ levantamiento: {} })), columnaSola)).toMatchObject({ estado: 'impedida', motivo: expect.stringContaining('levantamiento') });
    expect(vueltaABase(p(plaza()), columnaSola)).toEqual({ estado: 'lista', destino: 'Micenas' });
  });
});

describe('el almacén de una plaza tomada', () => {
  test('no se saca nada y solo se deja comida', () => {
    const normal = sitioDePlaza(proy(), { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', almacen: { trigo: { cantidad: 10 } } });
    expect(normal.motivoSacar).toBeNull();
    expect(normal.motivoDejar('madera')).toBeNull();
    const tomada = sitioDePlaza(proy(), { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', almacen: { trigo: { cantidad: 10 } }, tomada: {} });
    expect(tomada.motivoSacar).toContain('tomada');
    expect(tomada.motivoDejar('trigo')).toBeNull();
    expect(tomada.motivoDejar('madera')).toContain('solo se puede dejar comida');
  });
});

describe('los rechazos nuevos', () => {
  test('cada uno se explica con su texto', () => {
    for (const c of ['orden.plaza_tomada', 'orden.levantamiento_convocado', 'orden.no_tomada']) expect(explicarError(new Error(c), 'no se pudo')).not.toBe('no se pudo');
  });
});

describe('el mundo 3D', () => {
  test('el estado de una plaza: tomada manda sobre levantamiento; sin nada, ninguno', () => {
    expect([estadoDePlaza({ tomada: {} }), estadoDePlaza({ levantamiento: {} }), estadoDePlaza({ tomada: {}, levantamiento: {} }), estadoDePlaza({})]).toEqual(['tomada', 'levantamiento', 'tomada', undefined]);
  });

  test('de cada fuego del adorno sale una columna de humo, junto a la plaza y no en cajas', () => {
    const pos = { x: 60, y: 60 };
    const levantamiento = fuegosDePlaza(pos, 2, 3, true, 'levantamiento'), tomada = fuegosDePlaza(pos, 2, 3, true, 'tomada');
    expect(levantamiento).toHaveLength(4);
    expect(tomada).toHaveLength(6);
    const m = { plazas: [{ id: 'as-1', posicion: pos, radioCiudad: 2, color: '#fff', recordada: false, nivel: 3, muralla: true, estado: 'tomada' as const }], pueblos: [], avanzadas: [], cercos: [], campamentos: [], bandidos: [] } as never;
    const sin = chimeneas({ ...(m as object), plazas: [{ ...(m as { plazas: object[] }).plazas[0], estado: undefined }] } as never);
    expect(chimeneas(m)).toHaveLength(sin.length + 6);
  });
});
