// La ventana de los Aedas de la plaza: al de paso se le compran saberes; el que vive en ella canta una épica. Compra y encarga el Rey o el Gobernador, dentro.
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', () => ({ confirmar: async () => true }));
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: vi.fn() }));

const { catalogoDeTecnologia } = await import('../src/apiCliente');
const { cablearAedas, hayAedasEnPlaza, htmlAedas } = await import('../src/ui/ventanaAedas');
const { saber } = await import('../src/ui/faccionSaber');

const HORA = 3_600_000, AHORA = 100 * HORA;
/** Micenas, con un Aeda de paso y dos de casa: Ión canta y Femio está libre. La mira `h`, su Gobernador, que está dentro. */
const sala = (p: object = {}, a: object = {}): ContextoPlaza => contextoDe({ poblacion: { nobleza: 3 }, edificios: [{ id: 'p', tipo: 'palacio', estado: 'activo' }], almacen: { oro: { cantidad: 250 } }, ...a } as never, {
  instante: AHORA, facciones: [{ id: 'f', nombre: 'Casa de Micenas', reyId: 'heroe-9' }],
  aedasAvistados: [{ id: 'aeda-1', posicion: { x: 0, y: 0 }, enAsentamientoId: 'as-1' }, { id: 'aeda-2', posicion: { x: 0, y: 0 }, enAsentamientoId: 'as-7' }],
  aedasResidentes: [
    { id: 'aeda-r1', nombre: 'Ión', asentamientoId: 'as-1', epica: { tecnologiaId: 'metalurgia_cobre', nombre: 'Canto del fuego rojo', capitulo: 1, capitulos: 3, tituloCapitulo: '', hechos: 1, hechosNecesarios: 2, ultimoHechoEn: AHORA - HORA } },
    { id: 'aeda-r2', nombre: 'Femio', asentamientoId: 'as-1' },
  ],
  tecnologia: { era: 'reinos_palaciales', propias: { adoptadas: ['leva_comunal'], aparecidas: [] }, reveladas: [{ tecnologiaId: 'metalurgia_cobre', cumplidas: [], hito: [] }, { tecnologiaId: 'aleacion_bronce', cumplidas: [], hito: [] }], logros: {}, contadores: {}, plazas: 1, logrosPendientes: [], epicasPosibles: ['aleacion_bronce'] },
  ...p,
} as never);
const abierta = (c = sala()) => ({ c, ...enUso(htmlAedas, cablearAedas, c) });
const VISITANTE = { cargos: { gobernadorId: 'heroe-9' } };

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeTecnologia(listo)) listo(); });
  await vi.waitFor(() => expect(saber(sala().proyeccion, 'metalurgia_cobre', 40)).not.toBeNull());
});
beforeEach(async () => { await abierta().toca('data-oir', 'aeda-1'); });

test('sale cuando hay alguno en una ciudad de tu Facción', () => {
  const hay = (c: ContextoPlaza): boolean => hayAedasEnPlaza(c.proyeccion, c.asentamiento);
  expect(hay(sala())).toBe(true);
  expect(hay(sala({ aedasAvistados: [], aedasResidentes: [] }))).toBe(false);
  expect(hay(sala({}, { faccionId: 'f-2' }))).toBe(false);
});

test('en la sala están el de paso y los de casa, y los sitios que quedan', () => {
  const h = abierta().ve();
  expect([...h.matchAll(/data-oir="([^"]+)"/g)].map((m) => m[1])).toEqual(['aeda-1', 'aeda-r1', 'aeda-r2']);
  expect(texto(h)).not.toContain('Sitio libre'); // a nivel 3 caben dos
  expect(texto(abierta(sala({ aedasResidentes: [] })).ve()).match(/Sitio libre/g)).toHaveLength(2);
  expect(texto(abierta(sala({ aedasResidentes: [] }, { edificios: [] })).ve())).not.toContain('Sitio libre');
});

describe('el de paso', () => {
  test('vende lo que aún no sabéis, si no pide antes otro saber, y lo paga la ciudad', async () => {
    const f = abierta();
    expect(texto(f.ve())).toContain('Antes hay que aprender Metalurgia del cobre');
    expect(f.ve()).not.toContain('data-comprar="aleacion_bronce"');
    await f.toca('data-comprar', 'metalurgia_cobre');
    expect(f.c.ejecutar).toHaveBeenCalledWith('comprarTecnologiaAeda', { asentamientoId: 'as-1', tecnologiaId: 'metalurgia_cobre' });
  });
  test('sin oro, cuánto falta; sin cargo, se ve sin poder comprar', () => {
    const pobre = abierta(sala({}, { almacen: { oro: { cantidad: 60 } } })).ve(), otro = abierta(sala({}, VISITANTE)).ve();
    expect(texto(pobre)).toContain('Faltan 140 de oro');
    expect(pobre + otro).not.toContain('data-comprar');
    expect(texto(otro)).toContain('Los compra el Rey o el Gobernador desde dentro');
  });
  test('si no os queda nada por comprar, lo dice', () => {
    const p = sala().proyeccion;
    expect(texto(abierta(sala({ tecnologia: { ...p.tecnologia, reveladas: [] } })).ve())).toContain('Ya os he contado todo lo que sé.');
  });
});

describe('los de casa', () => {
  test('el que canta: por qué capítulo va, qué pide, cuánto falta para el siguiente hecho, y se le puede hacer callar', async () => {
    const f = abierta();
    await f.toca('data-oir', 'aeda-r1');
    const t = texto(f.ve());
    expect(t).toContain('2 de 3');
    expect(t).toContain('Que lleguen 2 caravanas de esta ciudad con 100 o más de carga. Lleváis 1.');
    expect(t).toContain('para que cuente el siguiente hecho');
    await f.toca('data-callar', 'aeda-r1');
    expect(f.c.ejecutar).toHaveBeenCalledWith('abandonarEpica', { asentamientoId: 'as-1', aedaId: 'aeda-r1' });
  });
  test('al libre se le encarga un canto; sin cargo, ni eso ni callar al otro', async () => {
    const f = abierta(), otro = abierta(sala({}, VISITANTE));
    await f.toca('data-oir', 'aeda-r2');
    expect(f.ve()).toContain('data-cantar="aleacion_bronce"');
    await f.toca('data-cantar', 'aleacion_bronce');
    expect(f.c.ejecutar).toHaveBeenCalledWith('empezarEpica', expect.objectContaining({ asentamientoId: 'as-1', tecnologiaId: 'aleacion_bronce' }));
    expect(texto(otro.ve())).toContain('Espera a que el Rey o el Gobernador le encargue un canto');
    await otro.toca('data-oir', 'aeda-r1');
    expect(otro.ve()).not.toContain('data-callar');
  });
});
