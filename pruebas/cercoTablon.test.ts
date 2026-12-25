// El tablón de un cerco: lo que suma en el momento, lo que cuelga el mando y quién ayuda más, en el campamento y en la ciudad cercada.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { CercoDeMapa, EncargoDeTablon, PuestoDeCerco, TareaDeCerco } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ ...datos, documentos: { ...datos.documentos, Cerco: { CERCO: { cierreDeTurnoMinutos: 1440, duracionConMurallaMinutos: 40, descansoMinutos: 2880 } } } }) })));
const { bloqueDeDatos } = await import('../src/apiCliente');
const { traducirOrden } = await import('../src/motor/ordenes');
const l = await import('../src/ui/tablonLogica');
const { tablonDelCampamento, tablonDeLaCiudad } = await import('../src/ui/cercoTablon');
const { avisoDeCerco } = await import('../src/ui/cercoAvisos');
const { fraseDeCronica } = await import('../src/ui/cronica');

beforeAll(() => new Promise<void>((listo) => { if (bloqueDeDatos('ENCARGOS', listo)) listo(); }));

const HORA = 3_600_000, NADA: Record<TareaDeCerco, number> = { abastecer: 0, materiales: 0, escolta: 0, convoy: 0, salida: 0, asalto: 0 };
const puesto = (heroeId: string, puntos: number, x: Partial<PuestoDeCerco> = {}): PuestoDeCerco => ({ heroeId, puntos, veces: { ...NADA, abastecer: puntos / 10 }, resto: {}, escoltadoHoy: false, ...x });
const cerco = (x: Partial<CercoDeMapa> = {}): CercoDeMapa => ({
  id: 'cerco-1', asentamientoId: 'as-9', atacanteId: 'f', defensoraId: 'f-9', liderId: 'otro', posicion: { x: 0, y: 0 }, plantadoEn: 0, hora: 21, primeraHora: 60 * HORA, peso: 10, pesoDeTurno: 10, lazoRoto: false, reconquista: false,
  clasificacion: [], clasificacionDefensora: [], encargos: { encargos: [], abiertosMaximo: 3, borradores: [] }, faltanEnElCampamento: { madera: 160 }, faltanEnLaCiudad: { piedra: 90 }, ...x,
});
function proy(c: CercoDeMapa, manda = false): ProyeccionJugador {
  return contextoDe({}, {
    cercos: [c], facciones: [{ id: 'f', nombre: 'Micenas', reyId: manda ? 'h' : 'rey' }, { id: 'f-9', nombre: 'Hatti', reyId: 'h-9' }], caravanasAvistadas: [], caravanas: [], relaciones: [], batallas: [], asentamientosConocidos: [],
    asentamientosAvistados: [{ id: 'as-9', nombre: 'Hattusa', faccionId: 'f-9', nivel: 3, posicion: { x: 0, y: 0 } }],
  } as unknown as Partial<ProyeccionJugador>).proyeccion;
}
const campamento = (c: CercoDeMapa, manda = false): string => texto(tablonDelCampamento(proy(c, manda), c).html);

describe('lo que suma en el momento', () => {
  test('lo que hoy ya no cuenta, lo que sobra y lo que hay que reponer lo dicen', () => {
    expect(campamento(cerco())).toMatch(/Traer trigo cada 200.*Madera y piedra cada 100.*Escoltar una vez al día/);
    const x = campamento(cerco({ faltanEnElCampamento: {}, clasificacion: [puesto('h', 10, { escoltadoHoy: true, resto: { abastecer: -40 } })] }));
    expect(x).toMatch(/Traer trigo Antes, repón 40.*Madera y piedra Ahora no hace falta.*Escoltar Hoy ya cuenta/);
  });
});

describe('lo que pide el mando', () => {
  const tareas = (c: CercoDeMapa, manda = true): TareaDeCerco[] => { const p = proy(c, manda); return l.tareasQuePides(p, l.tablonDeCerco(c)!); };
  test('solo él, y solo lo que ahora sirve', () => {
    const p = proy(cerco()), d = l.tablonDeCerco(cerco())!;
    expect(l.pides(p, d)).toEqual([]);
    for (const manda of [proy(cerco(), true), proy(cerco({ liderId: 'h' }))]) expect(l.pides(manda, d)).not.toEqual([]);
    expect(tareas(cerco())).toEqual(['abastecer', 'materiales', 'salida', 'asalto']);
    expect(tareas(cerco({ faltanEnElCampamento: {}, primeraHora: 400 * HORA }))).toEqual(['abastecer', 'salida']);
  });
  test('el del asalto dura al menos hasta el asalto', () => {
    const c = cerco(), p = proy(c, true), d = l.tablonDeCerco(c)!, x = l.porColgarEnCerco(p, d, 'asalto');
    expect([x.dias, l.diasDe(p, d, 'asalto')[0], l.diasDe(p, d, 'material')[0]]).toEqual([3, 3, 1]);
    expect(traducirOrden('colgarEncargo', l.ordenDeColgar(d, x))).toMatchObject({ value: { duenoId: 'cerco-1', cantidad: 1n, plazoMs: BigInt(72 * HORA) } });
  });
  test('el material apunta a la ciudad cercada, pero se lee en el campamento', () => {
    const c = cerco(), p = proy(c, true), d = l.tablonDeCerco(c)!, x = l.porColgarEnCerco(p, d, 'materiales');
    expect(x).toMatchObject({ objetivo: { tipo: 'material', objetivoId: 'as-9', recurso: 'madera' }, cantidad: 100 });
    expect(l.titulo(x.objetivo, l.blancoDelEncargo(p, d, x.objetivo))).toBe('Madera para el campamento');
  });
  test('quien no manda lo coge; sin nada colgado, ni lo ve', () => {
    const e = { id: 'encargo-1', objetivo: { tipo: 'asalto', objetivoId: '' }, cantidad: 1, puestos: 3, hasta: 70 * HORA, paga: { monedas: 0 }, texto: '', autorId: 'rey', cargo: 'rey', cerrado: false, aceptaciones: [] } as unknown as EncargoDeTablon;
    expect(campamento(cerco())).not.toContain('Lo pide el mando');
    expect(campamento(cerco({ encargos: { encargos: [e], abiertosMaximo: 3, borradores: [] } }))).toMatch(/Lo pide el mando.*Todos dentro a las 21:00.*Aceptar/);
  });
});

describe('quién ayuda más', () => {
  test('los que han sumado, y podio desde tres', () => {
    const dos = cerco({ clasificacion: [puesto('h', 20), puesto('a', 10), puesto('b', 0)] }), tres = cerco({ clasificacion: [...dos.clasificacion.slice(0, 2), puesto('b', 10)] });
    expect(campamento(cerco())).toContain('Aún no ha sumado nadie.');
    const html = (c: CercoDeMapa): string => tablonDelCampamento(proy(c), c).html;
    expect([html(dos).match(/<li/g)?.length, html(dos).includes('vp-podio'), html(tres).includes('vp-podio')]).toEqual([2, false, true]);
  });
  test('la ciudad cercada tiene la suya, una por cada cerco', () => {
    const c = cerco({ clasificacionDefensora: [puesto('h', 30)], clasificacion: [puesto('a', 90)] }), p = proy(c);
    const x = texto(tablonDeLaCiudad(p, [c, { ...c, id: 'cerco-2', atacanteId: 'f-9' }], 'data-x'));
    expect(x).toMatch(/Cerrar brechas cada 100.*Contra Micenas.*Contra Hatti/);
    expect(x).not.toContain('90');
  });
  test('te avisa de lo tuyo, y la Crónica nombra a los tres primeros', () => {
    const p = proy(cerco()), aviso = (heroeId: string): string | undefined => avisoDeCerco({ codigo: 'cerco.ayuda', payload: { cercoId: 'cerco-1', plazaId: 'as-9', heroeId, puntos: 10, tarea: 'abastecer' } } as never, p)?.texto;
    expect(aviso('h')).toBe('Has dejado trigo en el campamento: 10 puntos en el tablón del cerco.');
    expect(aviso('otro')).toBeUndefined();
    const fin = fraseDeCronica({ tipo: 'cerco.acabado', datos: { faccionIds: ['f', 'f-9'], asentamientoId: 'as-9', motivo: 1, primeros: ['h', 'a', 'b'] } } as never, p);
    expect(fin.texto).toMatch(/Quienes más ayudaron: .+, .+ y .+\.$/);
  });
});
