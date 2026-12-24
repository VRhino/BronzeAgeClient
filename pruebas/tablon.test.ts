// Los encargos de un tablón: quién pide qué, a dónde apuntan, la orden de colgarlos, lo que enseña cada papel y los avisos.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { AceptacionEncargo, EncargoDeTablon, TablonDeEncargos } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { bloqueDeDatos } = await import('../src/apiCliente');
const { traducirOrden } = await import('../src/motor/ordenes');
const l = await import('../src/ui/tablonLogica');
const { papel } = await import('../src/ui/tablon');
const { ayudaPara } = await import('../src/ui/tablonMapa');

beforeAll(() => new Promise<void>((listo) => { if (bloqueDeDatos('ENCARGOS', listo)) listo(); }));

const HORA = 3_600_000, GRATIS = { monedas: 0, medallasHeroe: 0, medallasUnidad: 0, planos2: 0, planos3: 0 };
const encargo = (x: Partial<EncargoDeTablon> = {}): EncargoDeTablon => ({ id: 'encargo-1', objetivo: { tipo: 'material', objetivoId: 'as-1', recurso: 'madera' }, cantidad: 120, puestos: 2, hasta: 60 * HORA, paga: { ...GRATIS, monedas: 50 }, texto: '', autorId: 'otro', cargo: 'gobernador', cerrado: false, aceptaciones: [], ...x });
const mia = (x: Partial<AceptacionEncargo> = {}): AceptacionEncargo => ({ heroeId: 'h', avance: 0, cumplida: false, cobrada: false, sacado: 0, ...x });
/** Tu ciudad, donde tienes `cargo` y vives. */
function proy(encargos: EncargoDeTablon[] = [], cargo = 'gobernador', p: object = {}, tablon: Partial<TablonDeEncargos> = {}): ProyeccionJugador {
  const x = contextoDe({ encargos: { encargos, abiertosMaximo: 7, borradores: [], cupo: { medallasHeroe: 4, medallasUnidad: 30, planos2: 6, planos3: 0 }, ...tablon }, cargos: { [`${cargo}Id`]: 'h' } as never },
    { asentamientosConocidos: [], caravanas: [], relaciones: [], ...p } as Partial<ProyeccionJugador>);
  x.proyeccion.asentamientos = x.proyeccion.plazasPropias = [x.asentamiento];
  return x.proyeccion;
}
const suTablon = (p: ProyeccionJugador): NonNullable<ReturnType<typeof l.tablonDePlaza>> => l.tablonDePlaza(p)!;

describe('quién pide', () => {
  test('cada cargo, lo de su oficio; medallas y planos, solo el Gobernador', () => {
    const de = (cargo: string): string[] => { const p = proy([], cargo); return l.pides(p, suTablon(p)); };
    expect(de('gobernador')).toHaveLength(6);
    expect(de('tesorero')).toEqual(['material', 'porte']);
    expect(de('general')).toEqual(['escolta', 'limpieza', 'guarnicion', 'ataque']);
    expect(de('')).toEqual([]);
    expect(['gobernador', 'general'].map((c) => { const p = proy([], c); return l.premias(p, suTablon(p)); })).toEqual([true, false]);
  });
});

describe('colgar uno', () => {
  const bandidos = [{ id: 'band-1', nivel: 2, posicion: { x: 0, y: -40 } }, { id: 'band-2', nivel: 1, posicion: { x: 9, y: 0 } }];
  test('los campamentos, el más cercano primero y con su rumbo', () => {
    const p = proy([], 'general', { campamentosBandidos: bandidos });
    expect(l.blancosDe(p, suTablon(p), 'limpieza').map((b) => l.titulo({ tipo: 'limpieza', objetivoId: b.id }, b))).toEqual(['Bandidos al este de Micenas', 'Bandidos al norte de Micenas']);
  });
  test('la carga viaja en milésimas; los minutos de guardia, tal cual', () => {
    const p = proy(), d = suTablon(p), b = l.blancoDe(p, 'as-1');
    const orden = (tipo: 'material' | 'guarnicion', x: object = {}): object => traducirOrden('colgarEncargo', l.ordenDeColgar(d, { ...l.porColgar(p, d, tipo, b), ...x }));
    expect(orden('material', { cantidad: 120, puestos: 2, dias: 2, texto: ' Deprisa ' })).toMatchObject({ case: 'colgarEncargo', value: { duenoId: 'as-1', cantidad: 120_000n, puestos: 2, plazoMs: BigInt(48 * HORA), texto: 'Deprisa' } });
    expect(orden('guarnicion')).toMatchObject({ value: { cantidad: 1440n } });
  });
  test('no se cuelga lo que no se puede pagar ni lo que no cabe', () => {
    const p = proy(), d = suTablon(p), x = l.porColgar(p, d, 'material', l.blancoDe(p, 'as-1')), por = (medallasHeroe: number): string => l.noSeCuelga(d, { ...x, puestos: 3, paga: { ...GRATIS, medallasHeroe } });
    expect(por(1)).toBe('');
    expect(por(2)).toBe('Solo quedan 4 medallas del héroe hoy.');
    const lleno = proy([encargo()], 'gobernador', {}, { abiertosMaximo: 1 });
    expect(l.noSeCuelga(suTablon(lleno), x)).toBe('No queda sitio en el tablón.');
  });
  test('desde el mapa se pide lo de tu oficio, y nada si no tienes', () => {
    const de = (cargo: string): string | undefined => ayudaPara(proy([], cargo, { campamentosBandidos: bandidos }), { tipo: 'campamento', id: 'band-1' })?.tipo;
    expect([de('general'), de('tesorero'), de('')]).toEqual(['limpieza', undefined, undefined]);
  });
});

describe('el papel', () => {
  const ve = (x: Partial<EncargoDeTablon>, heroe: object = {}): string => { const p = proy([encargo(x)], '', { heroe }); return texto(papel(p, suTablon(p), p.asentamientos[0]!.encargos!.encargos[0]!)); };
  test('según por dónde vaya: aceptar, dejarlo, recoger o ya cumplido', () => {
    expect(ve({})).toMatch(/Madera para Micenas.*Aceptar$/);
    expect(ve({ aceptaciones: [mia({ heroeId: 'a' }), mia({ heroeId: 'b' })] })).toMatch(/Completo$/);
    expect(ve({ aceptaciones: [mia({ avance: 50 })] })).toMatch(/50 de 120.*Dejarlo$/);
    expect(ve({ aceptaciones: [mia({ cumplida: true })] })).toContain('Recoger');
    expect(ve({ aceptaciones: [mia({ cumplida: true, cobrada: true })] })).toMatch(/Ya lo has cumplido$/);
  });
  test('sin paga no hay nada que recoger, y las medallas que hoy no caben esperan a mañana', () => {
    expect(ve({ paga: GRATIS, aceptaciones: [mia({ cumplida: true })] })).toMatch(/Ya lo has cumplido$/);
    expect(ve({ paga: { ...GRATIS, medallasHeroe: 2 }, aceptaciones: [mia({ cumplida: true })] }, { medallasDeEncargosHoy: 4 })).toContain('Mañana lo recoges');
  });
  test('la guardia corre desde que empezó', () => {
    const e = encargo({ objetivo: { tipo: 'guarnicion', objetivoId: 'as-1' }, cantidad: 1440, aceptaciones: [mia({ desde: HORA })] }), p = proy([e], '', { instante: 7 * HORA });
    expect(l.hecho(p, e, e.aceptaciones[0]!)).toBe(360);
  });
});

test('los avisos: lo nuevo a los vecinos, lo tuyo a ti y a quien lo pidió, y nada de lo de otros', () => {
  const di = (codigo: string, e: Partial<EncargoDeTablon>, heroeId?: string): string | undefined => l.avisoDeEncargo(proy([encargo(e)], ''), codigo, { encargoId: 'encargo-1', heroeId })?.texto;
  expect(di('encargo.colgado', {})).toMatch(/^Piden «Madera para Micenas», hasta /);
  expect(di('encargo.cumplido', { aceptaciones: [mia({ cumplida: true })] }, 'h')).toBe('¡Has cumplido «Madera para Micenas»! Recoge el premio en Misiones.');
  expect(di('encargo.cumplido', { autorId: 'h' }, 'otro')).toContain('ha cumplido «Madera para Micenas»');
  expect(di('encargo.cumplido', {}, 'otro')).toBeUndefined();
  expect(di('encargo.vencido', { aceptaciones: [mia()] })).toBe('Se acabó «Madera para Micenas» sin que lo cumplieras.');
});
