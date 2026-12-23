// Orden público fase 3 (0.261.20, contrato de la fase 3): resistencia y ocupación de pueblos, aldeas y atalayas. El incidente llega a la proyección, las batallas de intento de ocupación y de
// «Recuperar», la franja de la tarjeta, la fila del orden, «Qué está pasando», los avisos, las convocatorias y quién puede recuperar.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, AvanzadaDeMapa, OrdenPublico, PuebloDeMapa } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EstadoBatalla, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { TipoIncidente } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

const BLOQUE = {
  deterioroPorMinuto: 0.1, recuperacionPorMinuto: 0.05, politicas: {},
  estados: [
    { id: 'prosperidad', desde: 80 }, { id: 'estabilidad', desde: 50 }, { id: 'normalidad', desde: 20 }, { id: 'tension', desde: -10 }, { id: 'descontento', desde: -40 },
    { id: 'insurgencia', desde: -70 }, { id: 'rebelion', desde: -99.999 }, { id: 'colapso', desde: -100 },
  ],
  descontento: { tramos: [{ desde: -10, tope: 0 }, { desde: -25, tope: 1 }, { desde: -40, tope: 2 }, { desde: -70, tope: 4 }, { desde: -100, tope: 6 }], puntosPorCampamento: -5, puntosMaximo: -30 },
  incidentes: { resistenciaFactorExtractor: 0.5, resistenciaPuntos: -5, ocupacionPuntos: -10 },
  rebeldes: { poder: { puebloOAldea: [200, 250, 300, 400], atalaya: [300, 375, 450, 600] } },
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
const { factoresDe, htmlPasando } = await import('../src/ui/panelOrden');
const { fichaDeAvanzada, fichaDePueblo } = await import('../src/ui/fichaTerritorio');
const { motivoSinRecuperar, poderDeRebeldes, recuperacionTuya, umbralDeResistencia } = await import('../src/ui/incidentes');
const { convocatoriaDeOrden, faseDelLanzador, nombreDeEstructura, textoDeOrden, veElAvisoDeOrden } = await import('../src/ui/saqueo');
const { historialDeAvisos, procesar, reiniciarAvisos, textoDeIncidente } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { explicarError: mensajeDeError } = await import('../src/ui/erroresServidor');

beforeAll(async () => { await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); }); });

const AHORA = EPOCA_CONTRATO + 1_000_000;
const plaza = (efectivo: number, factores: OrdenPublico['factores'] = []): Asentamiento => ({
  id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', nivel: 3, edificios: [], posicion: { x: 0, y: 0 },
  ordenPublico: { efectivo, hacia: efectivo, sinTopeDeComida: efectivo, sinIncidentes: efectivo, estado: 'insurgencia', factores, guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1 },
}) as Asentamiento;
const mina = (extra: Partial<PuebloDeMapa> = {}): PuebloDeMapa => ({ id: 'pueblo-1', madreId: 'as-1', propio: true, tipo: 'minaCobre', nombre: 'Mina de cobre', posicion: { x: 9, y: 0 }, almacen: {}, capacidad: 400, ...extra });
const aldea = (extra: Partial<PuebloDeMapa> = {}): PuebloDeMapa => ({ id: 'pueblo-2', madreId: 'as-1', propio: true, tipo: 'aldeaAgricola', posicion: { x: 0, y: 12 }, almacen: {}, capacidad: 500, ...extra });
const atalaya = (extra: Partial<AvanzadaDeMapa> = {}): AvanzadaDeMapa => ({ id: 'av-1', madreId: 'as-1', etapa: 1, posicion: { x: 14, y: 0 }, enRuinas: false, propia: true, ...extra });
const res = { tipo: 'resistencia' as const, gravedad: 0, desde: AHORA, nivelPlaza: 0 };
const ocu = (gravedad: number) => ({ tipo: 'ocupacion' as const, gravedad, desde: AHORA, nivelPlaza: 3 });
const proy = (extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: AHORA, facciones: [], acuerdos: [], pueblos: [], avanzadas: [], ejercitos: [], heroesVisibles: [], batallas: [],
  heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [], posicion: { x: 9, y: 0 } },
  asentamientos: [plaza(-74)], asentamientosAvistados: [], asentamientosConocidos: [], plazasPropias: [], caravanas: [], campamentosBandidos: [], ...extra,
}) as never;

describe('el contrato llega al cliente', () => {
  test('el incidente de un pueblo y de una atalaya, y los contextos de intento de ocupación y de Recuperar', () => {
    const almacen = new Almacen();
    const foto = (tipo: AmbitoTipo, id: string, entidades: unknown[]) => almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo, id }, version: 1n, entidades } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
    foto(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [
      { cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'V', faccionId: 'f-1' } } },
      { cuerpo: { case: 'batalla', value: { id: 'bat-1', estado: EstadoBatalla.BATALLA_CONVOCANDO, ticket: { contextoEstrategico: { tipo: { case: 'intentoOcupacion', value: { avanzadaId: 'av-1', tipo: TipoEstructuraOcupable.ESTRUCTURA_ATALAYA, nivel: 1, nivelPlaza: 3, gravedad: 2 } } } } } } },
      { cuerpo: { case: 'batalla', value: { id: 'bat-2', estado: EstadoBatalla.BATALLA_CONVOCANDO, ticket: { contextoEstrategico: { tipo: { case: 'contraRebeldes', value: { puebloId: 'pueblo-1', tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 2, nivelPlaza: 3, gravedad: 4, recuperacion: true } } } } } } },
    ]);
    foto(AmbitoTipo.AMBITO_VISTA, 'heroe-1', [
      { cuerpo: { case: 'pueblo', value: { id: 'pueblo-1', asentamientoMadreId: 'as-1', tipoExtractor: 'minaCobre', incidente: { tipo: TipoIncidente.RESISTENCIA, desde: 7_000n } } } },
      { cuerpo: { case: 'pueblo', value: { id: 'pueblo-2', asentamientoMadreId: 'as-1', tipoExtractor: 'aldeaAgricola' } } },
      { cuerpo: { case: 'avanzada', value: { id: 'av-1', asentamientoMadreId: 'as-1', etapa: 1, incidente: { tipo: TipoIncidente.OCUPACION, gravedad: 3, desde: 9_000n, nivelPlaza: 4 } } } },
    ]);
    const p = proyectar({ almacen, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
    expect(p.pueblos!.map((x) => x.incidente)).toEqual([{ tipo: 'resistencia', gravedad: 0, desde: EPOCA_CONTRATO + 7_000, nivelPlaza: 0 }, undefined]);
    expect(p.avanzadas![0]!.incidente).toEqual({ tipo: 'ocupacion', gravedad: 3, desde: EPOCA_CONTRATO + 9_000, nivelPlaza: 4 });
    expect(p.batallas.map((b) => b.contexto)).toEqual([
      { tipo: 'intento_ocupacion', puebloId: undefined, avanzadaId: 'av-1', estructura: 'atalaya', nivel: 1, nivelPlaza: 3, gravedad: 2 },
      { tipo: 'contra_rebeldes', puebloId: 'pueblo-1', avanzadaId: undefined, estructura: 'aldea', nivel: 2, nivelPlaza: 3, gravedad: 4, recuperacion: true },
    ]);
  });
});

describe('su ficha en Territorio', () => {
  const ficha = (x: PuebloDeMapa | AvanzadaDeMapa, a = plaza(-52), p = proy()): string => { const c = contextoDe(a, p); return 'tipo' in x ? fichaDePueblo(c, x) : fichaDeAvanzada(c, x); };

  test('un pueblo minero que se resiste: saca la mitad, lo que resta y cuándo se acaba', () => {
    expect(texto(ficha(mina({ incidente: res })))).toContain('La gente se resiste Saca la mitad. Resta 5 al Orden. Se acaba sola cuando el Orden pase de −40.');
    expect(umbralDeResistencia()).toBe(-40);
  });

  test('una aldea que se resiste sigue dando comida', () => {
    const h = texto(ficha(aldea({ incidente: res })));
    expect(h).toContain('Sigue dando comida igual. Resta 5');
    expect(h).not.toContain('la mitad');
  });

  test('ocupada: la fuerza de los rebeldes de la tabla, lo que deja de hacer, lo que resta y cuándo se van', () => {
    expect(texto(ficha(aldea({ incidente: ocu(2) })))).toContain('La tienen los rebeldes No produce y su carro no se mueve. Su fuerza es 250. Resta 10 al Orden. Se van solos cuando el Orden pase de −70.');
    expect(texto(ficha(atalaya({ incidente: ocu(4) })))).toContain('No vigila ni deja entrar. Su fuerza es 600.');
    expect([poderDeRebeldes('extractor', 1), poderDeRebeldes('aldea', 4), poderDeRebeldes('atalaya', 3)]).toEqual([200, 400, 450]);
  });

  test('sin incidente no dice nada de rebeldes', () => {
    expect(ficha(mina())).not.toMatch(/rebeldes|resiste/i);
  });
});

describe('«Recuperar»', () => {
  test('solo la Facción dueña y con su columna a la puerta; si no, apagado con el motivo', () => {
    const x = mina({ incidente: ocu(2) });
    expect(motivoSinRecuperar(proy({ ejercitos: [] }), x)).toBe('Acerca tu columna a su puerta.');
    expect(motivoSinRecuperar(proy(), mina({ propio: false, incidente: ocu(2) }))).toBe('Solo la Facción dueña lanza la recuperación.');
    expect(motivoSinRecuperar(proy(), mina({ incidente: res }))).toBe('Solo se recupera lo que está ocupado.');
    expect(motivoSinRecuperar(proy(), mina({ incidente: ocu(2), batallaId: 'b' }))).toBe('Ya se lucha aquí.');
    expect(motivoSinRecuperar(proy({ asentamientos: [{ ...plaza(-100), tomada: { desde: 0, nivel: 3 } }] }), x)).toBe('Su plaza está tomada por los rebeldes: retómala y quedará libre.');
    const h = fichaDePueblo(contextoDe(plaza(-74), proy({ ejercitos: [] })), x);
    expect(h).toMatch(/data-recuperar="pueblo-1"[^>]* disabled/);
    expect(h).toContain('Acerca tu columna a su puerta.');
    expect(fichaDeAvanzada(contextoDe(plaza(-74), proy()), atalaya({ incidente: ocu(2) }))).toContain('data-recuperar="av-1"');
    expect(fichaDePueblo(contextoDe({ ...plaza(-74), faccionId: 'f-2' }, proy()), mina({ propio: false, incidente: ocu(2) }))).not.toContain('data-recuperar');
  });

  test('quien la lanzó ve la cuenta atrás en su ficha, y la puede dejar', () => {
    const b = { battleId: 'b-1', estado: 'convocando', contexto: { tipo: 'contra_rebeldes', recuperacion: true }, punto: { x: 0, y: 0 }, bandos: {}, ladoPropio: 'atacante', convocatoriaHasta: AHORA + 24_000 };
    const p = proy({ batallas: [b] });
    const x = mina({ incidente: ocu(2), batallaId: 'b-1' });
    expect(recuperacionTuya(p, x)?.segundos).toBeGreaterThan(0);
    expect(fichaDePueblo(contextoDe(plaza(-74), p), x)).toContain('data-no-recuperar="b-1"');
    expect(recuperacionTuya(proy({ batallas: [{ ...b, ladoPropio: undefined }] }), x)).toBeUndefined();
    expect(recuperacionTuya(proy({ batallas: [{ ...b, contexto: { tipo: 'contra_rebeldes', recuperacion: false } }] }), x)).toBeUndefined();
  });
});

describe('El Orden', () => {
  const p = proy({ pueblos: [mina({ incidente: res }), aldea({ incidente: ocu(2) })], avanzadas: [atalaya({ incidente: ocu(1) })] });

  test('en «Por qué», cuántos lugares se resisten y cuántos tienen los rebeldes', () => {
    expect(factoresDe(plaza(-74, [{ id: 'resistencias', puntos: -5 }, { id: 'ocupaciones', puntos: -20 }])).map((f) => [f.nombre, f.puntos, f.ir])).toEqual([
      ['Un lugar se resiste', -5, 'orden:pasando'], ['Los rebeldes tienen 2 lugares', -20, 'orden:pasando'],
    ]);
  });

  test('en «Qué está pasando», cada lugar con su «Ver», y «Recuperar» solo en el ocupado que tienes delante', () => {
    const h = htmlPasando(contextoDe(plaza(-74), { ...p, ejercitos: [{ id: 'e-1', participantes: [{ heroeId: 'h', unidoEn: 0 }], posicionActual: { x: 14.5, y: 0 }, escuadronIds: [] }] as never })).html;
    expect([...h.matchAll(/data-lugar-ver="([^"]+)"/g)].map((m) => m[1])).toEqual(['pueblo-1', 'pueblo-2', 'av-1']);
    expect([...h.matchAll(/data-recupera="([^"]+)"/g)].map((m) => m[1])).toEqual(['av-1']);
    expect(texto(h)).toContain('Mina de cobre se resiste Da la mitad hasta que suba el Orden.');
  });

  test('sin nada, «Todo en orden» y lo que podría pasar con este Orden', () => {
    const nada = (efectivo: number): string => texto(htmlPasando(contextoDe(plaza(efectivo), proy())).html);
    expect(nada(-5)).toContain('Todo en orden Nadie se queja');
    expect(nada(-50)).toContain('pueblos que se resistan');
    expect(nada(-50)).not.toContain('lugares ocupados');
    expect(nada(-74)).toContain('pueblos que se resistan y lugares ocupados');
  });
});

describe('los avisos', () => {
  const lleno = (codigo: string, payload: object, modo: 'vivo' | 'historico' = 'vivo') => {
    estadoCliente.proyeccionUltima = proy({ pueblos: [mina()], avanzadas: [atalaya()] });
    procesar({ codigo, mensaje: codigo, version: 1, asentamientoId: 'as-1', heroesIds: ['h'], momento: new Date().toISOString(), payload } as never, 'h', modo);
  };
  test('resistencia empieza y termina, ocupación, rechazada, liberada y recuperación fallida, con «Ver en el mapa»', () => {
    reiniciarAvisos();
    lleno('orden.resistencia', { plazaId: 'as-1', puebloId: 'pueblo-1' });
    lleno('orden.resistencia_fin', { plazaId: 'as-1', puebloId: 'pueblo-1' });
    lleno('orden.ocupacion', { plazaId: 'as-1', avanzadaId: 'av-1', tipo: 2, gravedad: 3 });
    lleno('orden.ocupacion_rechazada', { plazaId: 'as-1', avanzadaId: 'av-1', tipo: 2, gravedad: 3 });
    lleno('orden.liberada', { plazaId: 'as-1', avanzadaId: 'av-1', tipo: 2, causa: 1 });
    lleno('orden.recuperacion_fallida', { plazaId: 'as-1', avanzadaId: 'av-1', tipo: 2 });
    const textos = historialDeAvisos().map((a) => a.texto).reverse();
    expect(textos).toEqual([
      'Mina de cobre de Micenas se pone en resistencia: produce la mitad.',
      'Mina de cobre de Micenas deja la resistencia y vuelve a trabajar.',
      'Los rebeldes ocupan la atalaya de Micenas (gravedad 3 de 4).',
      'La guarnición de Micenas rechaza a los rebeldes que intentaban ocupar la atalaya.',
      'la atalaya de Micenas queda libre: la plaza cambió de dueño.',
      'Los rebeldes aguantan: no recuperas la atalaya de Micenas.',
    ]);
    expect(historialDeAvisos().every((a) => a.categoria === 'orden' && a.punto !== undefined)).toBe(true);
    expect(historialDeAvisos().find((a) => a.texto.startsWith('Mina'))!.punto).toEqual({ x: 9, y: 0 });
  });

  test('una aldea en resistencia dice que no toca la comida; las cuatro causas de liberación', () => {
    expect(textoDeIncidente('orden.resistencia', 'la aldea', 'Micenas', { tipo: 1 })).toContain('la comida no se toca');
    expect([0, 1, 2, 3].map((causa) => textoDeIncidente('orden.liberada', 'x', 'y', { causa }))).toEqual([
      'x de y queda libre: el orden de la plaza mejoró.', 'x de y queda libre: la plaza cambió de dueño.', 'x de y queda libre: la plaza cayó en ruina.', 'x de y queda libre: la reconquistaron en batalla.',
    ]);
  });

  test('si te echan de un pueblo ocupado, aviso urgente claro; otros motivos de expulsión no avisan aquí', () => {
    reiniciarAvisos();
    lleno('heroe.expulsado', { heroeId: 'h', sitioId: 'pueblo-1', lugar: 1, motivo: 4 }, 'historico');
    expect(historialDeAvisos()[0]).toMatchObject({ texto: 'Los rebeldes ocupan Mina de cobre y te echan: sales a la puerta.', urgente: true, titulo: 'Orden público' });
    reiniciarAvisos();
    lleno('heroe.expulsado', { heroeId: 'h', sitioId: 'pueblo-1', lugar: 1, motivo: 0 }, 'historico');
    expect(historialDeAvisos()).toHaveLength(0);
  });

  test('a quien no tiene voz en la plaza no le avisan', () => {
    reiniciarAvisos();
    estadoCliente.proyeccionUltima = proy({ heroe: { ubicacion: { tipo: 'mapa' }, escuadrones: [] }, asentamientos: [{ ...plaza(-74), cargos: {} }] });
    procesar({ codigo: 'orden.resistencia', mensaje: '', version: 1, asentamientoId: 'as-1', heroesIds: [], momento: new Date().toISOString(), payload: { plazaId: 'as-1', puebloId: 'pueblo-1' } } as never, 'h', 'vivo');
    expect(historialDeAvisos()).toHaveLength(0);
  });
});

describe('las convocatorias', () => {
  test('el hecho trae batalla, plaza, estructura y quién la lanzó; empiezaEn pasa a ms de época', () => {
    expect(convocatoriaDeOrden('orden.ocupacion_convocada', { battleId: 'b-1', plazaId: 'as-1', avanzadaId: 'av-1', empiezaEn: 7_000, tipo: 2, gravedad: 2 })).toEqual({
      battleId: 'b-1', empiezaEn: EPOCA_CONTRATO + 7_000, clase: 'defender', plazaId: 'as-1', puebloId: undefined, avanzadaId: 'av-1', heroeId: undefined,
    });
    expect(convocatoriaDeOrden('orden.recuperacion_convocada', { battleId: 'b-2', plazaId: 'as-1', puebloId: 'pueblo-1', heroeId: 'h' })).toMatchObject({ clase: 'recuperar', heroeId: 'h' });
    expect(convocatoriaDeOrden('orden.ocupacion_convocada', { plazaId: 'as-1' })).toBeNull();
    expect(convocatoriaDeOrden('otra', { battleId: 'b' })).toBeNull();
  });

  test('quién ve el aviso de unirse: la Facción dueña antes de que llegue la batalla; después, lo que diga el motor', () => {
    const c = convocatoriaDeOrden('orden.ocupacion_convocada', { battleId: 'b-1', plazaId: 'as-1' })!;
    const bat = (o: object = {}) => ({ battleId: 'b-1', estado: 'convocando', contexto: { tipo: 'intento_ocupacion' }, punto: { x: 0, y: 0 }, bandos: {}, ladoParaUnirse: 'defensor', ...o });
    expect(veElAvisoDeOrden(proy(), c)).toBe(true);
    expect(veElAvisoDeOrden(proy({ faccionId: 'f-2' }), c)).toBe(false);
    expect(veElAvisoDeOrden(proy({ batallas: [bat()] }), c)).toBe(true);
    expect(veElAvisoDeOrden(proy({ batallas: [bat({ ladoParaUnirse: undefined })] }), c)).toBe(false);
    expect(veElAvisoDeOrden(proy({ batallas: [bat({ ladoPropio: 'defensor' })] }), c)).toBe(false);
    expect(veElAvisoDeOrden(proy({ batallas: [bat({ estado: 'aplicada' })] }), c)).toBe(false);
  });

  test('quien lanzó la recuperación ve el reloj aunque ya combata en ella; al acabar la convocatoria, nada', () => {
    const c = { battleId: 'b-2', empiezaEn: AHORA + 20_000 };
    const bat = (o: object = {}) => ({ battleId: 'b-2', estado: 'convocando', contexto: { tipo: 'contra_rebeldes' }, punto: { x: 0, y: 0 }, bandos: {}, ladoPropio: 'atacante', convocatoriaHasta: AHORA + 20_000, ...o });
    expect(faseDelLanzador(proy({ batallas: [bat()] }), c, AHORA)).toMatchObject({ fase: 'convocatoria', segundos: 20 });
    expect(faseDelLanzador(proy({ batallas: [bat({ estado: 'en_curso' })] }), c, AHORA)).toBeNull();
    expect(faseDelLanzador(proy({ batallas: [bat()] }), c, AHORA + 21_000)).toBeNull();
  });

  test('el texto dice qué estructura y de qué plaza', () => {
    const p = proy({ pueblos: [mina(), aldea()], avanzadas: [atalaya()] });
    expect(textoDeOrden(p, convocatoriaDeOrden('orden.ocupacion_convocada', { battleId: 'b', plazaId: 'as-1', avanzadaId: 'av-1' })!)).toBe('Los rebeldes intentan ocupar la atalaya de Micenas: defiéndela.');
    expect(textoDeOrden(p, convocatoriaDeOrden('orden.recuperacion_convocada', { battleId: 'b', plazaId: 'as-1', puebloId: 'pueblo-1' })!)).toBe('Recupera Mina de cobre de Micenas de los rebeldes.');
    expect(nombreDeEstructura(p, { puebloId: 'pueblo-2' })).toBe('la aldea');
    expect(nombreDeEstructura(p, {})).toBe('un pueblo');
  });
});

describe('los rechazos nuevos', () => {
  test('hablan al jugador', () => {
    expect(mensajeDeError('orden.estructura_ocupada')).toContain('rebeldes');
    expect(mensajeDeError('orden.no_ocupada')).toContain('no está ocupada');
    expect(mensajeDeError('orden.no_es_tuya')).toContain('Facción dueña');
  });
});
