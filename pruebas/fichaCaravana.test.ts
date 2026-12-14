// La carta de una caravana al tocarla en el mundo (Víctor 2026-12-14, maqueta A): qué ofrece cada una (tuya, de Fundación que vuelve sola, ajena sin
// guerra, enemiga, aliada), el selector de tus caravanas sueltas y seguir a una caravana.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Caravana, CaravanaAvistada } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { bloqueDeDatos } = await import('../src/apiCliente');
await new Promise<void>((listo) => { if (bloqueDeDatos('LOGISTICA', listo)) listo(); });
const { FICHA_CARAVANA_AJENA, FICHA_CARAVANA_PROPIA, caravanasPropiasBajoElClic, motivoParaReclamar } = await import('../src/ui/fichaCaravana');
const { pasoDeSeguir } = await import('../src/ui/seguir');
const { fijarEscalaDeAgarre } = await import('../src/ui/agarre');

const e = (s: string): string => s;
const ctx = { escapar: e } as never;
const relacion = (tipo: string, otra: string) => ({ tipo, estado: 'activa', faccionAId: 'f-1', faccionBId: otra });
const proy = (mi: { x: number; y: number } | null, extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { escuadrones: [] }, heroesVisibles: [],
  facciones: [{ id: 'f-1', nombre: 'Casa de Príamo' }],
  directorioFacciones: [{ id: 'f-2', nombre: 'Atridas' }, { id: 'f-3', nombre: 'Hatti' }, { id: 'f-4', nombre: 'Lidia' }],
  relaciones: [relacion('guerra', 'f-3'), relacion('alianza', 'f-4')],
  ejercitos: mi ? [{ id: 'e-1', tipo: 'personal', estado: 'estacionado', participantes: [{ heroeId: 'h' }], escuadronIds: [], posicionActual: mi }] : [],
  ejercitosAvistados: [], caravanasAvistadas: [], caravanas: [],
  asentamientos: [{ id: 'as-1', nombre: 'Ilión' }], asentamientosAvistados: [{ id: 'as-2', nombre: 'Micenas' }], asentamientosConocidos: [],
  ...extra,
}) as never;
const ajena = (faccionId: string, o: Partial<CaravanaAvistada> = {}): CaravanaAvistada => ({ id: 'car-9', posicionActual: { x: 0.5, y: 0 }, faccionId, escoltada: true, recursos: ['madera', 'trigo'], enMarcha: true, ...o });
const html = (p: ProyeccionJugador, x: CaravanaAvistada): string => FICHA_CARAVANA_AJENA.html(p, x as never, ctx);

describe('la carta de una caravana ajena', () => {
  test('sin guerra: Inspeccionar y Seguir arriba, e Interceptar abajo avisando de que declara la guerra', () => {
    const h = html(proy({ x: 0, y: 0 }), ajena('f-2'));
    expect(h).toContain('Caravana ajena');
    expect(h).toContain('Sin guerra');
    expect(h).toContain('data-ajeno="inspeccionar"');
    expect(h).toContain('data-ajeno="seguir"');
    expect(h).toMatch(/class="vn-pie-placa" type="button" data-ajeno="atacar" data-peligro="Atridas">/);
    expect(h).toContain('Declara la guerra a Atridas');
    expect(h).not.toContain('data-ajeno="perseguir"');
  });
  test('enemiga: Perseguir en vez de Seguir, e Interceptar sin declarar nada; lejos, apagado con su motivo', () => {
    const h = html(proy({ x: 6, y: 0 }), ajena('f-3'));
    expect(h).toContain('Caravana enemiga');
    expect(h).toContain('En guerra');
    expect(h).toContain('data-ajeno="perseguir"');
    expect(h).not.toContain('data-peligro');
    expect(h).toMatch(/data-ajeno="atacar" disabled/);
    expect(h).toMatch(/Interceptar: Acércate: estás a 6 y se ataca a 1\./);
  });
  test('aliada: Inspeccionar y Seguir, sin Interceptar', () => {
    const h = html(proy({ x: 0, y: 0 }), ajena('f-4'));
    expect(h).toContain('Caravana aliada');
    expect(h).toContain('Es de un aliado: no se la ataca.');
    expect(h).not.toContain('data-ajeno="atacar"');
    expect(h).toMatch(/class="vn-pie-placa" type="button" data-ajeno="seguir">/);
  });
  test('de una ajena se ve qué lleva, nunca cuánto', () => {
    const h = html(proy({ x: 0, y: 0 }), ajena('f-2'));
    expect(h).toContain('Madera');
    expect(h).toContain('nunca cuánto');
  });
});

describe('la carta de tu caravana', () => {
  const tuya: Caravana = {
    id: 'car-1', nombre: 'Caravana de Ilión', origenAsentamientoId: 'as-1', destinoAsentamientoId: 'as-2', posicionActual: { x: 3, y: 0 }, estado: 'en_transito', tipo: 'comercial', faccionId: 'f-1',
    contenido: { madera: 320, trigo: 0 }, carros: [{ tipoCarro: 'reforzado', animal: 'buey' }, { tipoCarro: 'reforzado', animal: 'buey' }, { tipoCarro: 'basico', animal: 'camello' }],
  };
  const fundacion: Caravana = { id: 'car-2', origenAsentamientoId: 'as-1', posicionActual: { x: 0.5, y: 0 }, estado: 'retornando', tipo: 'construccion', faccionId: 'f-1', contenido: { oro: 100 } };
  test('carga con cantidades, sus carros, de dónde a dónde, y Seguir', () => {
    const h = FICHA_CARAVANA_PROPIA.html(proy({ x: 0, y: 0 }), tuya as never, ctx);
    expect(h).toContain('Tu caravana');
    expect(h).toContain('Casa de Príamo · De Ilión a Micenas');
    expect(h).toContain(' 320</span>');
    expect(h).not.toContain('Trigo');
    expect(h).toContain('2 reforzados y 1 básico');
    expect(h).toContain('Sin escolta');
    expect(h).toMatch(/class="vn-pie-placa" type="button" data-ajeno="seguir">/);
    expect(h).not.toContain('data-reclamar');
  });
  test('la de Fundación que vuelve sola se reclama a tu lado; lejos o en formación, no', () => {
    const h = FICHA_CARAVANA_PROPIA.html(proy({ x: 0, y: 0 }), fundacion as never, ctx);
    expect(h).toContain('Tu Caravana de Fundación');
    expect(h).toContain('Vuelve sola a Ilión');
    expect(h).toMatch(/data-reclamar><i><\/i>/);
    expect(h).toContain('tu columna personal pasa a ser un ejército');
    expect(motivoParaReclamar(proy({ x: 6, y: 0 }), fundacion)).toBe('Acércate: estás a 6 u y se reclama a 1 u.');
    expect(motivoParaReclamar(proy(null), fundacion)).toBe('Sal al mundo con tu columna.');
  });
  test('el clic encuentra tus caravanas sueltas, no las enganchadas ni las de dentro', () => {
    fijarEscalaDeAgarre(1);
    const p = proy(null, { caravanas: [tuya, { ...tuya, id: 'car-3', estado: 'adjunta' }, { ...tuya, id: 'car-4', estado: 'disponible' }] });
    expect(caravanasPropiasBajoElClic(p, { x: 3, y: 1 })).toEqual([{ tipo: 'caravana', id: 'car-1' }]);
    expect(FICHA_CARAVANA_PROPIA.buscar(p, 'car-3')).toBeUndefined();
  });
});

describe('seguir a una caravana', () => {
  const s = { id: 'car-9', nombre: 'Atridas', ultimaOrden: null };
  test('a una ajena o a la tuya suelta; si entra en su plaza, se para', () => {
    expect(pasoDeSeguir(proy({ x: 0, y: 0 }, { caravanasAvistadas: [ajena('f-2', { posicionActual: { x: 10, y: 0 } })] }), s, 1)).toEqual({ accion: 'marchar', punto: { x: 10, y: 0 } });
    const mia = { id: 'car-9', posicionActual: { x: 8, y: 0 }, estado: 'en_transito' };
    expect(pasoDeSeguir(proy({ x: 0, y: 0 }, { caravanas: [mia] }), s, 1)).toEqual({ accion: 'marchar', punto: { x: 8, y: 0 } });
    expect(pasoDeSeguir(proy({ x: 0, y: 0 }, { caravanas: [{ ...mia, estado: 'disponible' }] }), s, 1)).toEqual({ accion: 'parar' });
  });
});
