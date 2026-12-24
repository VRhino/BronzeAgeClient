// Lo que cuentan las cartas y los avisos de la frontera: lo que quitaría una avanzada rival en obras, un pueblo saqueado y una ciudad abandonada.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ObraDeMapa, Point } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const prevista = vi.fn<(id: string, punto: Point, etapa: number) => Point[][] | null>();
vi.mock('../src/apiCliente', async (original) => ({ ...(await original<object>()), fronteraPrevista: prevista }));

const { FICHA_OBRA, FICHA_PUEBLO, tierraEnPeligro } = await import('../src/ui/pueblos');
const { htmlAbandono } = await import('../src/ui/cercoMundo');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { historialDeAvisos, procesar } = await import('../src/ui/avisos');
const { texto } = await import('./plaza/contexto');

const HORA = 3_600_000, caja = (x0: number, x1: number) => [[{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 10 }, { x: x0, y: 10 }]];
const plaza = (id: string, faccionId: string, x0: number, x1: number) => ({ id, nombre: id, faccionId, nivel: 1, posicion: { x: (x0 + x1) / 2, y: 5 }, zona: caja(x0, x1) });
const aldea = { id: 'pu-1', madreId: 'as-1', propio: true, tipo: 'aldeaAgricola', cultivo: 'trigo', posicion: { x: 5, y: 5 }, almacen: {}, capacidad: 0, sinSujetarHasta: 107 * HORA };
const obra = (tipo: ObraDeMapa['tipo'], propia = false): ObraDeMapa => ({ id: 'ob-1', madreId: 'as-9', propia, tipo, posicion: { x: 34, y: 5 }, requerido: {}, entregado: {}, ...(tipo === 'mejoraAvanzada' ? { destinoId: 'av-9' } : {}) });
const p = {
  instante: 100 * HORA, heroeId: 'h', faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Minos' }, { id: 'f-2', nombre: 'Hatti' }], relaciones: [], batallas: [], ejercitos: [], caravanas: [], heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' } },
  asentamientos: [], asentamientosAvistados: [plaza('as-1', 'f-1', 0, 10), plaza('as-2', 'f-1', 20, 30), plaza('as-9', 'f-2', 40, 50)], asentamientosConocidos: [], pueblos: [aldea], avanzadas: [{ id: 'av-9', madreId: 'as-9', etapa: 1, posicion: { x: 34, y: 5 }, propia: false, enRuinas: false }], obrasDeMapa: [],
} as unknown as ProyeccionJugador;
const ficha = { repintar: () => {}, alcance: () => ({ distancia: null, impide: '' }) } as never;

beforeEach(() => { prevista.mockReset(); prevista.mockReturnValue(null); estadoCliente.proyeccionUltima = p; });

describe('una avanzada rival en obras', () => {
  test('pregunta por la ciudad vuestra más cercana y por la etapa que tendrá, y cuenta lo que pierde', () => {
    prevista.mockReturnValue(caja(20, 27));
    expect(tierraEnPeligro(p, obra('avanzada'), () => {})).toMatchObject({ pierde: 30 });
    expect(prevista.mock.calls[0]!.slice(0, 3)).toEqual(['as-2', { x: 34, y: 5 }, 1]);
    tierraEnPeligro(p, obra('mejoraAvanzada'), () => {});
    expect(prevista.mock.lastCall![2]).toBe(2);
    expect(texto(FICHA_OBRA.html(p, obra('avanzada') as never, ficha))).toContain('Os quitaría 30 u de tierra');
  });

  test('sin respuesta, sin pérdida, en una obra vuestra o en un pueblo no dice nada', () => {
    expect(tierraEnPeligro(p, obra('avanzada'), () => {})).toBeNull();
    prevista.mockReturnValue(caja(20, 31));
    expect(tierraEnPeligro(p, obra('avanzada'), () => {})).toBeNull();
    prevista.mockClear();
    expect(tierraEnPeligro(p, obra('avanzada', true), () => {})).toBeNull();
    expect(tierraEnPeligro(p, obra('pueblo'), () => {})).toBeNull();
    expect(prevista).not.toHaveBeenCalled();
  });
});

test('un pueblo saqueado dice cuándo se rehace, y al acabar el plazo ya no', () => {
  expect(texto(FICHA_PUEBLO.html(p, aldea as never, ficha))).toContain('Saqueada: se rehace en 7 h');
  expect(texto(FICHA_PUEBLO.html({ ...p, instante: 107 * HORA }, aldea as never, ficha))).not.toContain('Saqueada');
});

test('una ciudad abandonada dice qué pierde y cuántos días lleva sola', () => {
  const abandonada = { desde: 52 * HORA, pierdeNivelEn: 124 * HORA };
  expect(texto(htmlAbandono(p, { nivel: 1, abandonada }))).toMatch(/cae en ruinas.*desde hace 12 días/s);
  expect(texto(htmlAbandono(p, { nivel: 3, abandonada }))).toContain('pierde un nivel');
  expect(htmlAbandono(p, { nivel: 1 })).toBe('');
});

test('avisa de la atalaya rival con lo que quitaría y su sitio, y de que las ciudades iban a perder niveles', () => {
  const llega = (codigo: string, payload: object, version: number): void => procesar({ codigo, mensaje: '', version, payload } as never, 'h', 'recuperado');
  llega('zona.avanzada_rival', { faccionId: 'f-2', avanzadaId: 'av-3', etapa: 1, tierraPerdida: 301, x: 34_000, y: 5_000 }, 901);
  expect(historialDeAvisos()[0]).toMatchObject({ titulo: 'Frontera', punto: { x: 34, y: 5 }, texto: expect.stringMatching(/^Hatti marca una atalaya .* 301 u de tierra\.$/) });
  llega('faccion.abandono_aviso', { caeEn: 5 }, 902);
  expect(historialDeAvisos()[0]!.titulo).toBe('Abandono');
});
