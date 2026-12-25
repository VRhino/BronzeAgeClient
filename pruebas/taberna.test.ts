// La taberna: quién compra, con qué oro y cuánto cuesta; el mapa donde se sueltan los halcones y se elige a quién espiar; y lo que ya se sabe, ciudad por ciudad y región por región.
import { create } from '@bufbuild/protobuf';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { MapaGenerado } from '../src/terreno';
import type { Asentamiento } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { ClaseCelda, InformePlazaSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: vi.fn() }));

const { cablearTabernaLocal, htmlTabernaLocal } = await import('../src/ui/tabernaLocal');
const { cablearTabernaMapa, encargar, htmlTabernaMapa } = await import('../src/ui/tabernaMapa');
const { abrirInforme, abrirRegion, cablearTabernaSabeis, htmlTabernaSabeis } = await import('../src/ui/tabernaSabeis');
const { compraIntelEn, plazasDeLaRegion, vetasPorContar } = await import('../src/ui/tabernaLogica');
const { plazaDeCampamento } = await import('../src/ui/campamento');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { Almacen } = await import('../src/contrato/almacen');
const { proyectar } = await import('../src/motor/proyeccion');

const AHORA = 1_000_000_000, MIN = 60_000;
// Un mundo de 40 × 20 en celdas de 10: la región 3 al oeste (x < 20) y la 5 al este; estaño en (5, 5) y (15, 15) al oeste y en (35, 5) al este.
const mapa = {
  rasters: { region: { columnas: 4, filas: 2, celda: 10, datos: new Uint8Array([3, 3, 5, 5, 3, 3, 5, 5]) } },
  regiones: [{ id: 3, nombre: 'Llanura de Argos' }, { id: 5, nombre: 'Altiplano interior' }],
  nodos: [['n1', 'estano', 5, 5], ['n2', 'estano', 15, 15], ['n3', 'estano', 35, 5], ['n4', 'cobre', 12, 3]].map(([id, tipo, x, y]) => ({ id, tipo, posicion: { x, y }, cantidadInicial: 1 })),
} as unknown as MapaGenerado;
estadoCliente.mapaCache = { id: 'm', mapa };
/** Lo explorado (celdas de 5, 8 × 4), con esas celdas marcadas. */
const explorado = (...marcadas: [number, number][]) => {
  const bytes = new Uint8Array(4);
  for (const [c, f] of marcadas) { const i = f * 8 + c; bytes[i >> 3]! |= 1 << (i & 7); }
  return { tamanoCelda: 5, columnas: 8, filas: 4, visibles: '', celdas: [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('') };
};

const conocida = (id: string, nombre: string, faccionId: string, x: number, y: number, nivel = 1) => ({ asentamientoId: id, nombre, faccionId, nivel, posicion: { x, y }, conocidoEn: AHORA - 300 * MIN });
const orden = (id: string, asentamientoId: string, tipo: 'compra' | 'venta', recurso: string, cantidad: number, estado = 'activa') => ({ id, asentamientoId, tipo, recurso, cantidad, cantidadCumplida: 0, precioUnitario: 3.2, expiraEn: AHORA + 90 * MIN, estado });
const ORDENES = { region: 3, tipo: 'ordenes', compradoEn: AHORA - 40 * MIN, caducaEn: AHORA + 160 * MIN, libreEn: AHORA + 320 * MIN }, PLAZAS = { region: 5, tipo: 'plazas', compradoEn: AHORA - 300 * MIN, libreEn: AHORA + 60 * MIN };
const mirada = (id: string, x: number, y: number, queda = 60) => ({ id, faccionId: 'f', origenId: 'as-1', centro: { x, y }, radio: 30, compradaEn: AHORA - 60 * MIN, expiraEn: AHORA + queda * MIN, libreEn: AHORA + (queda + 120) * MIN });

/** Micenas con su taberna, mirada por `h`: su Gobernador, si no se dice otra cosa. */
function enTaberna({ p = {}, a = {}, x = {} }: { p?: object; a?: object; x?: Partial<ContextoPlaza> } = {}): ContextoPlaza {
  return contextoDe({ posicion: { x: 5, y: 5 }, almacen: { oro: { cantidad: 500, capacidad: 5000 } }, edificios: [{ id: 't', tipo: 'taberna', estado: 'activo', nivelInterno: 1 }], ...a } as never, {
    instante: AHORA, facciones: [{ id: 'f', nombre: 'Casa de Micenas', informesRegion: [ORDENES, PLAZAS] }, { id: 'f-2', nombre: 'Reino de Tirinto' }, { id: 'f-4', nombre: 'Liga de Tebas' }], directorioFacciones: [{ id: 'f-5', nombre: 'Clan de Eubea' }],
    relaciones: [{ id: 'r', tipo: 'guerra', estado: 'activa', faccionAId: 'f-4', faccionBId: 'f' }], campamentosMercenarios: [], miradasIntel: [], informesPlaza: [], ejercitosAvistados: [], exploracion: explorado(),
    tarifasIntel: { mirada: { radio: 30, duracionMinutos: 120, oroBase: 40, oroPorUnidad: 0.5, cooldownMinutos: 120 }, informe: { oroPorNivel: 60, cooldownMinutos: 360 }, cupoMiradas: { porNivelDeTaberna: [1, 2, 3], campamento: 1 }, region: { oro: 60, cooldownMinutos: 360, caducidadMinutos: 200 }, rumores: { vetasEstano: { oro: 80, radio: 10 } } },
    // Argos se ve ahora (gana a su ficha vieja); Tebas es de una Facción en guerra y Corinto es vuestra: no entran en el informe de la región.
    asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', nivel: 3, posicion: { x: 5, y: 15 }, zona: [] }],
    asentamientosConocidos: [
      conocida('as-9', 'Argos', 'f-2', 5, 15), conocida('as-7', 'Tirinto', 'f-2', 15, 5, 2), conocida('as-8', 'Lerna', 'f-2', 12, 15), conocida('as-20', 'Orcómeno', 'f-2', 25, 5, 3), conocida('as-21', 'Áulide', 'f-5', 35, 5),
      conocida('as-22', 'Gla', 'f-2', 25, 15, 2), conocida('as-26', 'Tebas', 'f-4', 35, 15, 4), conocida('as-27', 'Corinto', 'f', 30, 10, 2),
    ],
    ordenes: [orden('o1', 'as-7', 'venta', 'estano', 100), orden('o2', 'as-7', 'compra', 'trigo', 400), orden('o3', 'as-9', 'venta', 'vino', 30), orden('o4', 'as-8', 'venta', 'cobre', 10, 'cumplida')],
    ...p,
  } as never, x);
}
const SIN_CARGO = { a: { cargos: { gobernadorId: 'heroe-9' } } };
const local = (o?: Parameters<typeof enTaberna>[0]) => { const c = enTaberna(o); return { c, ...enUso(htmlTabernaLocal, cablearTabernaLocal, c) }; };
const enMapa = (o?: Parameters<typeof enTaberna>[0]) => { const c = enTaberna(o); return { c, ...enUso(htmlTabernaMapa, cablearTabernaMapa, c), mapa: () => htmlTabernaMapa(c).mapa! }; };
const sabeis = (o?: Parameters<typeof enTaberna>[0]) => { const c = enTaberna(o); return { c, ...enUso(htmlTabernaSabeis, cablearTabernaSabeis, c) }; };
/** De paso por un campamento con su columna, o viviendo en él. */
const enCampamento = (vive: boolean, p: object = {}) => {
  const camp = { id: 'camp-1', posicion: { x: 8, y: 12 }, residentesIds: vive ? ['h'] : [] };
  return enTaberna({ p: { campamentosMercenarios: [camp], ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual: camp.posicion, suministro: { oro: 40 } }], heroe: { ubicacion: { tipo: 'mercenarios', campamentoId: 'camp-1' }, almacenPersonal: { oro: 700 } }, ...p }, x: { asentamiento: plazaDeCampamento(camp) } });
};

describe('quién compra y con qué oro', () => {
  const caja = (c: ContextoPlaza): string => texto(htmlTabernaLocal(c).encima!).split(' ')[0]!;
  test('en la ciudad, el Rey, el Embajador o el Gobernador, con el oro de su almacén; dentro o con la columna a la puerta', () => {
    expect(caja(enTaberna())).toBe('500');
    const fuera = (posicionActual: { x: number; y: number }) => { const c = enTaberna({ p: { heroe: { ubicacion: { tipo: 'columna', ejercitoId: 'ej-1' } }, ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual }] } }); return [compraIntelEn(c.proyeccion, c.asentamiento), compraIntelEn(c.proyeccion, c.asentamiento, true)]; };
    expect(fuera({ x: 5, y: 5 })).toEqual([false, true]);
    expect(fuera({ x: 35, y: 5 })).toEqual([false, false]);
  });
  test('en un campamento, cualquiera con Facción: con su almacén si vive allí y con su carro si no', () => {
    expect([caja(enCampamento(true)), caja(enCampamento(false))]).toEqual(['700', '40']);
    expect(htmlTabernaLocal(enCampamento(false)).html).toContain('data-habla="espia"');
    expect(htmlTabernaLocal(enCampamento(false, { faccionId: null })).html).not.toContain('data-habla');
  });
  test('quien no compra ve quién hay y a quién pedírselo, sin nada que tocar', () => {
    const { ve } = local(SIN_CARGO);
    expect(ve()).not.toContain('data-habla');
    expect(texto(ve())).toContain('Aquí compran el Rey, el Embajador y el Gobernador.');
  });
});

describe('la gente de la taberna', () => {
  beforeEach(async () => { const f = local(); if (htmlTabernaLocal(f.c).ficha) { const b = botones(); cablearTabernaLocal({ ...f.c, cuerpo: b.cuerpo }); await b.tocar('data-ficha-x'); } });

  test('el mercader cuenta la región: lo que se compró hace poco espera, y lo demás se le compra', async () => {
    const f = local();
    await f.toca('data-habla', 'mercader');
    expect(texto(f.ve())).toContain('Llanura de Argos');
    expect(f.ve()).not.toContain('data-region="ordenes"');
    expect(texto(f.ve())).toContain('Ya lo sabéis. Otra vez en');
    await f.toca('data-region', 'plazas');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarInformeRegion', { asentamientoId: 'as-1', tipo: 'plazas' });
    expect(f.c.ir).toHaveBeenCalledWith('taberna', 'sabeis');
  });
  test('sin oro bastante, cuánto falta y sin botón', async () => {
    const f = local({ a: { almacen: { oro: { cantidad: 25 } } } });
    await f.toca('data-habla', 'mercader');
    expect(f.ve()).not.toContain('data-region="plazas"');
    expect(texto(f.ve())).toContain('Faltan 35 de oro');
  });
  test('el mercader solo está en las ciudades', () => {
    expect(htmlTabernaLocal(enCampamento(true)).html).not.toContain('data-habla="mercader"');
    expect(htmlTabernaLocal(enCampamento(true)).html).toContain('data-habla="minero"');
  });
  test('el minero vende las vetas de estaño de la región, si queda alguna sin ver', async () => {
    const f = local();
    await f.toca('data-habla', 'minero');
    await f.toca('data-rumor');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarRumor', { origen: { tipo: 'asentamiento', id: 'as-1' }, tipo: 'vetas_estano' });
    const sabido = local({ p: { exploracion: explorado([1, 1], [3, 3]) } });
    await sabido.toca('data-habla', 'minero');
    expect(texto(sabido.ve())).toContain('Ya tenéis en el mapa todas las vetas de la región.');
    expect(sabido.ve()).not.toContain('data-rumor');
  });
  test('cuántas vetas de la región no tenéis exploradas', () => {
    const cuenta = (...celdas: [number, number][]): number | null => vetasPorContar(enTaberna({ p: { exploracion: explorado(...celdas) } }).proyeccion, { x: 8, y: 12 }, mapa);
    expect([cuenta(), cuenta([1, 1]), cuenta([1, 1], [3, 3])]).toEqual([2, 1, 0]);
  });
  test('el halconero y el espía llevan al mapa', async () => {
    const f = local();
    await f.toca('data-habla', 'espia');
    expect(f.c.ir).toHaveBeenCalledWith('taberna', 'mapa');
    expect(enMapa().mapa().pista).toContain('Toca la ciudad');
  });
});

describe('el mapa de la taberna', () => {
  beforeEach(() => { encargar('mirada'); });

  test('un halcón se suelta donde se toca el suelo; cuanto más lejos de lo vuestro, más caro', async () => {
    const f = enMapa({ p: { asentamientosAvistados: [], asentamientosConocidos: [] } });
    f.mapa().suelo!({ x: 5.4, y: 24.6 });
    expect(texto(f.ve())).toContain('A 20 de lo tuyo');
    expect(texto(f.ve())).toContain('Soltar el halcón 50');
    await f.toca('data-suelta');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarMirada', { origen: { tipo: 'asentamiento', id: 'as-1' }, centro: { x: 5, y: 25 } });
    expect(f.ve()).not.toContain('data-suelta');
  });
  test('no se suelta si ya se está viendo, si ese halcón descansa, si no caben más o si falta oro', () => {
    const motivo = (p: object, a: object = {}, q = { x: 5, y: 25 }): string => { const f = enMapa({ p, a }); encargar('mirada'); f.mapa().suelo!(q); expect(f.ve()).not.toContain('data-suelta'); return texto(f.ve()); };
    expect(motivo({ miradasIntel: [mirada('m-1', 5, 25)] })).toContain('Ya lo estás viendo');
    expect(motivo({ miradasIntel: [mirada('m-1', 5, 25, -30)] })).toContain('Ese halcón descansa');
    expect(motivo({ miradasIntel: [mirada('m-1', 90, 90)] })).toContain('Ya hay 1 Mirada de esta taberna');
    expect(motivo({}, { almacen: { oro: { cantidad: 10 } } })).toContain('de oro');
  });
  test('con una taberna de más nivel caben más Miradas', () => {
    const f = enMapa({ p: { miradasIntel: [mirada('m-1', 90, 90)] }, a: { edificios: [{ id: 't', tipo: 'taberna', estado: 'activo', nivelInterno: 2 }] } });
    f.mapa().suelo!({ x: 5, y: 25 });
    expect(f.ve()).toContain('data-suelta');
  });
  test('el espía va a una ciudad ajena, a tanto por nivel; a una vuestra, no', async () => {
    const f = enMapa();
    await f.toca('data-uso', 'informe');
    expect(f.mapa().pega!('as-27')).toContain('Es vuestra');
    f.mapa().tocar('as-27');
    expect(f.ve()).not.toContain('data-espia');
    f.mapa().tocar('as-9');
    expect(texto(f.ve())).toContain('180'); // nivel 3
    await f.toca('data-espia');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarInformePlaza', { origen: { tipo: 'asentamiento', id: 'as-1' }, asentamientoId: 'as-9' });
    expect(f.c.ir).toHaveBeenCalledWith('taberna', 'sabeis');
  });
  test('a la misma ciudad no vuelve hasta que pasa su espera', () => {
    const f = enMapa({ p: { informesPlaza: [{ asentamientoId: 'as-9', faccionId: 'f-2', nivel: 3, conocidoEn: AHORA - 60 * MIN, edificios: [], recintos: [], guarnicion: [], heroesIds: [] }] } });
    encargar('informe', { x: 5, y: 15, plaza: 'as-9' });
    expect(texto(f.ve())).toContain('Ya fue. Vuelve en');
    expect(f.ve()).not.toContain('data-espia');
  });
  test('las Miradas abiertas van delante de las que descansan; quien no compra las ve igual, sin encargar nada', () => {
    const f = enMapa({ ...SIN_CARGO, p: { miradasIntel: [mirada('m-vieja', 90, 90, -30), mirada('m-abierta', 60, 60)] } });
    expect([...f.ve().matchAll(/data-mirada="([^"]+)"/g)].map((m) => m[1])).toEqual(['m-abierta', 'm-vieja']);
    f.mapa().suelo!({ x: 5, y: 25 });
    expect(f.ve()).not.toMatch(/data-(uso|suelta)/);
  });
});

describe('lo que sabéis', () => {
  const INFORME = { asentamientoId: 'as-9', faccionId: 'f-2', nivel: 3, conocidoEn: AHORA - 60 * MIN, heroesIds: [], guarnicion: [{ tropaId: 'lanceros', cantidad: 20, heroeId: 'heroe-2' }, { tropaId: 'lanceros', cantidad: 15, heroeId: 'heroe-3' }],
    edificios: [{ tipo: 'herreria', posicion: { x: 0, y: 0 }, estado: 'activo', nivelInterno: 1, ambito: 'asentamiento' }], recintos: [{ nivel: 1, avance: 1, celdas: [{ col: 0, row: 0, clase: 'puerta' }, { col: 1, row: 0, clase: 'muro' }] }] };
  /** Los nombres de las ciudades de la región que se ven. */
  const ciudades = (h: string): string[] => [...h.matchAll(/<div class="st-vec"[^>]*?>[\s\S]*?<b>([^<]+)<\/b>/g)].map((m) => m[1]!);
  beforeEach(() => { abrirInforme(null); });

  test('un informe se abre y cuenta su gente, sus murallas y sus edificios', async () => {
    const f = sabeis({ p: { informesPlaza: [INFORME] } });
    await f.toca('data-informe-de', 'as-9');
    const t = texto(f.ve());
    expect(t).toContain('Argos');
    expect(t).toContain('35 hombres');
    expect(t).toContain('Levantada al 50 %, 1 puerta');
    await f.toca('data-todo');
    expect(f.ve()).toContain('data-informe-de="as-9"');
  });
  test('las ciudades de la región: ni las vuestras ni las de una Facción en guerra; lo que se ve gana a la memoria', () => {
    const { proyeccion: p } = enTaberna();
    expect(plazasDeLaRegion(p, 5).map((x) => x.nombre)).toEqual(['Áulide', 'Gla', 'Orcómeno']);
    expect(plazasDeLaRegion(p, 3).map((x) => [x.nombre, x.nivel, x.conocidoEn === undefined])).toEqual([['Argos', 3, true], ['Lerna', 1, false], ['Tirinto', 2, false]]);
  });
  test('la lista de ciudades lleva a mirarlas desde el mapa', async () => {
    abrirRegion(5, 'plazas');
    const f = sabeis();
    expect(ciudades(f.ve())).toEqual(['Áulide', 'Gla', 'Orcómeno']);
    expect(texto(f.ve())).toContain('Clan de Eubea, nivel I. Hace 5 h');
    await f.toca('data-ver', 'as-22');
    expect(f.c.ir).toHaveBeenCalledWith('taberna', 'mapa');
    expect(enMapa().mapa().elegida).toBe('as-22');
  });
  test('lo que compran y venden: solo las ciudades con órdenes, y se puede buscar un bien', async () => {
    abrirRegion(3, 'ordenes');
    const f = sabeis();
    expect(ciudades(f.ve())).toEqual(['Argos', 'Tirinto']); // la de Lerna está cumplida
    expect(f.ve().indexOf('Venden estaño')).toBeLessThan(f.ve().indexOf('Compran trigo'));
    await f.toca('data-bien', 'vino');
    expect(ciudades(f.ve())).toEqual(['Argos']);
  });
  test('un informe de órdenes caducado ya no enseña nada', () => {
    abrirRegion(3, 'ordenes');
    const f = sabeis({ p: { facciones: [{ id: 'f', nombre: 'Casa', informesRegion: [{ ...ORDENES, caducaEn: AHORA - 1 }] }] } });
    expect(ciudades(f.ve())).toEqual([]);
  });
  test('con muchas ciudades se busca por nombre o Facción, sin tildes', () => {
    const muchas = Array.from({ length: 8 }, (_, i) => conocida(`as-3${i}`, i === 3 ? 'Áulide' : `Villa ${i}`, i === 5 ? 'f-5' : 'f-2', 35, 5));
    abrirRegion(5, 'plazas');
    const f = sabeis({ p: { asentamientosAvistados: [], asentamientosConocidos: muchas } });
    expect(f.ve()).toContain('data-buscar');
    const filas = [...f.ve().matchAll(/data-texto="([^"]+)"/g)].map((m) => ({ dataset: { texto: m[1]! }, hidden: false }));
    let escribe: (ev: unknown) => void = () => {};
    const campo = { addEventListener: (_: string, g: typeof escribe) => { escribe = g; } };
    cablearTabernaSabeis({ ...f.c, cuerpo: { querySelector: (s: string) => (s === '[data-buscar]' ? campo : null), querySelectorAll: (s: string) => (s === '[data-texto]' ? filas : []) } as never });
    const quedan = (value: string): number => { escribe({ currentTarget: { value } }); return filas.filter((x) => !x.hidden).length; };
    expect([quedan('AULIDE'), quedan('eubea'), quedan('esparta'), quedan('')]).toEqual([1, 1, 0, 8]);
  });
  test('sin nada comprado, dice cómo se consigue', () => {
    const t = texto(sabeis({ p: { facciones: [{ id: 'f', nombre: 'Casa' }] } }).ve());
    expect(t).toContain('Aún no habéis mandado al espía a ninguna ciudad.');
    expect(t).toContain('Un mercader, en la taberna de una ciudad vuestra, os la puede contar.');
  });
});

test('los informes comprados llegan del servidor (VISTA) con su muralla y su guarnición', () => {
  const almacen = new Almacen();
  const foto = (tipo: AmbitoTipo, id: string, entidades: unknown[]) => almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo, id }, version: 1n, entidades } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
  const informe = create(InformePlazaSchema, { asentamientoId: 'as-9', faccionId: 'f-2', nivel: 3, conocidoEnMs: 5000n, heroesIds: ['heroe-2'], recintos: [{ nivel: 2, avance: 1, celdas: [{ col: 4, fila: 7, clase: ClaseCelda.CELDA_PUERTA }] }], guarnicion: [{ tropaId: 'lanceros', cantidad: 20, heroeId: 'heroe-2' }] } as never);
  foto(AmbitoTipo.AMBITO_HEROE, 'heroe-1', [{ cuerpo: { case: 'heroe', value: { id: 'heroe-1', displayName: 'Yo', faccionId: 'f-1' } } }]);
  foto(AmbitoTipo.AMBITO_VISTA, 'heroe-1', [{ cuerpo: { case: 'informe', value: informe } }]);
  const p = proyectar({ almacen, bienvenida: { heroeId: 'heroe-1', faccionId: 'f-1' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
  expect(p.informesPlaza).toMatchObject([{ asentamientoId: 'as-9', faccionId: 'f-2', nivel: 3, heroesIds: ['heroe-2'], recintos: [{ nivel: 2, avance: 1, celdas: [{ col: 4, row: 7, clase: 'puerta' }] }], guarnicion: [{ tropaId: 'lanceros', cantidad: 20 }] }]);
});
