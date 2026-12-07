// Chips en lugar de desplegables, grupo 3 (aprobado por Víctor el 2026-12-07, 5.9, 5.13 y 5.14): la tropa de serie del escalón de la avanzada en
// cartas; los héroes (cargos de la plaza, Embajador y trono, sucesor del ejército, vetar en la puerta) y los lugares de la taberna en chips en fila,
// los lugares por cercanía al héroe. Sin DOM: sobre el HTML, con el input oculto que lleva los atributos que tenía el select.
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.hoisted(() => {
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
});
vi.mock('../src/apiCliente', async (original) => ({
  ...(await original<object>()),
  bloqueDeDatos: (nombre: string) => (nombre === 'AVANZADA' ? { guarnicionDeSerie: { atalaya: { '1': 2 } }, tropaPorDefecto: 'lanceros' } : null),
  tropasReclutables: () => [
    { id: 'lanceros', nombre: 'Lanceros', escalon: 1, tecnologia: 't', edificio: 'centroUrbano', nivelRequerido: 1 },
    { id: 'honderos', nombre: 'Honderos', escalon: 1, tecnologia: 't', edificio: 'centroUrbano', nivelRequerido: 1 },
  ],
  puertaCerradaAPorDefecto: () => [],
}));

const { htmlEleccionDeTropa } = await import('../src/ui/avanzadas');
const { htmlCargosPlaza, cablearCargosPlaza } = await import('../src/ui/panelCentro');
const { htmlCargos } = await import('../src/ui/panelCargos');
const { htmlPanelEjercito } = await import('../src/ui/ejercitos');
const { SUBPESTANA_PUERTA } = await import('../src/ui/panelPuerta');
const { renderPanelIntel } = await import('../src/ui/panelIntel');

const e = (t: string): string => t.replace(/"/g, '&quot;');
const NOMBRES = { 'h-2': 'Aquiles', 'h-3': 'Briseida', 'h-4': 'Calcante' };
const proy = (extra: object = {}): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 1_000_000,
  heroe: { displayName: 'Yo', ubicacion: { tipo: 'mapa' }, escuadrones: [] },
  nombresDeCompaneros: NOMBRES, heroesVisibles: [],
  facciones: [{ id: 'f-1', reyId: 'h-1', ciudadanosIds: ['h-1', 'h-2', 'h-3', 'h-4'], miembros: [{ heroeId: 'h-1', cargos: ['gobernador@as-1'] }] }],
  asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], plazasPropias: [], campamentosMercenarios: [], ejercitos: [],
  relaciones: [], pueblos: [], avanzadas: [], obrasDeMapa: [], campamentosBandidos: [], alijos: [], tecnologiasAdoptadas: ['t'],
  miradasIntel: [], informesPlaza: [], tarifasIntel: { mirada: { radio: 10, duracionMinutos: 120, oroBase: 5, oroPorUnidad: 1 }, informe: { oroPorNivel: 10, cooldownMinutos: 60 }, cupoMiradas: { porNivelDeTaberna: [1, 2], campamento: 1 } },
  ...extra,
}) as unknown as ProyeccionJugador;

/** El grupo de chips cuyo input oculto lleva `atributo`: sus valores en orden, el elegido y el input. */
function grupo(html: string, atributo: string): { valores: string[]; activo: string | undefined; forma: string } {
  const ini = html.indexOf(`<input type="hidden" ${atributo}`);
  expect(ini, `sin input oculto ${atributo}`).toBeGreaterThan(-1);
  const abre = html.lastIndexOf('<div class="eleccion', ini);
  const trozo = html.slice(abre, html.indexOf('</div>', ini));
  return {
    forma: /eleccion eleccion-(\w+)/.exec(trozo)![1]!,
    valores: [...trozo.matchAll(/data-eleccion-valor="([^"]*)"/g)].map((m) => m[1]!),
    activo: /class="eleccion-op activo"[^>]*data-eleccion-valor="([^"]*)"/.exec(trozo)?.[1],
  };
}

describe('5.9 tropa del escalón de la avanzada, en cartas de tropa', () => {
  test('las que recluta la madre, la elegida marcada y su icono', () => {
    const x = { id: 'av-1', etapa: 1, madreId: 'as-1', propia: true, enRuinas: false, posicion: { x: 0, y: 0 }, tropaPorEscalon: { 1: 'honderos' } };
    const html = htmlEleccionDeTropa(proy(), x as never, true, e);
    expect(html).not.toContain('<select');
    expect(grupo(html, 'data-avanzada-tropa="1"')).toEqual({ forma: 'cartas', valores: ['lanceros', 'honderos'], activo: 'honderos' });
    expect(html).toMatch(/eleccion-icono" aria-hidden="true"><svg/);
  });
});

describe('5.13 héroes en chips con desplazamiento', () => {
  test('cargos de la plaza: al pulsar el lápiz, los ciudadanos; el actual marcado; ✓ lee el input oculto', async () => {
    const a = { id: 'as-1', nombre: 'Micenas', cargos: { gobernadorId: 'h-1', tesoreroId: 'h-3' } };
    const ejecutar = vi.fn(async () => null);
    const c = { proyeccion: proy(), asentamiento: a, escapar: e, cuerpo: null as unknown, refrescar: () => {}, ejecutar };
    // el lápiz de la silla del Tesorero abre la elección
    const escuchas: (() => Promise<void>)[] = [];
    const boton = { disabled: false, addEventListener: (_: string, f: () => Promise<void>) => escuchas.push(f) };
    const entrada = { value: 'h-4' };
    const silla = { dataset: { cargo: 'tesorero' }, querySelector: (s: string) => (s === '[data-cargo-boton]' ? boton : s === '[data-cargo-elegido]' ? entrada : null) };
    c.cuerpo = { querySelectorAll: () => [silla], querySelector: () => null };
    cablearCargosPlaza(c as never);
    await escuchas[0]!();
    const html = htmlCargosPlaza(c as never, '');
    expect(grupo(html, 'data-cargo-elegido="tesorero"')).toEqual({ forma: 'fila', valores: ['h-1', 'h-2', 'h-3', 'h-4'], activo: 'h-3' });
    await escuchas[0]!();
    expect(ejecutar).toHaveBeenCalledWith('asignarCargoLocal', { asentamientoId: 'as-1', cargo: 'tesorero', heroeId: 'h-4' });
  });

  test('Embajador y trono', () => {
    const p = proy();
    const html = htmlCargos(p, p.facciones[0]!, e);
    expect(html).not.toContain('<select');
    expect(grupo(html, 'id="sel-embajador"')).toEqual({ forma: 'fila', valores: ['h-1', 'h-2', 'h-3', 'h-4'], activo: 'h-1' });
    expect(grupo(html, 'id="sel-rey"')).toEqual({ forma: 'fila', valores: ['h-2', 'h-3', 'h-4'], activo: 'h-2' });
  });

  test('sucesor del ejército', () => {
    const ej = { id: 'ej-1', tipo: 'ejercito', liderId: 'h-1', estado: 'acampado', posicionActual: { x: 0, y: 0 }, participantes: [{ heroeId: 'h-1' }, { heroeId: 'h-2' }, { heroeId: 'h-4' }] };
    const html = htmlPanelEjercito(proy({ ejercitos: [ej] }), e);
    expect(grupo(html, 'id="ej-sucesor"')).toEqual({ forma: 'fila', valores: ['h-2', 'h-4'], activo: 'h-2' });
  });

  test('vetar en la puerta: los que no residen ni están vetados', () => {
    const a = { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', heroesFundadoresIds: ['h-1', 'h-2'], vetadosIds: ['h-3'] };
    const html = SUBPESTANA_PUERTA.html({ proyeccion: proy(), asentamiento: a, escapar: e, cargo: 'gobernador', resideAqui: true } as never);
    expect(grupo(html, 'data-campo="vetado"')).toEqual({ forma: 'fila', valores: ['h-4'], activo: 'h-4' });
  });
});

describe('5.14 lugares de la taberna, por cercanía al héroe', () => {
  const ajena = (id: string, nombre: string, x: number, nivel = 1) => ({ id, nombre, faccionId: 'f-2', nivel, posicion: { x, y: 0 }, zona: [] });
  const p = proy({
    heroe: { displayName: 'Yo', ubicacion: { tipo: 'mercenarios', campamentoId: 'mc-1' }, escuadrones: [], almacenPersonal: { oro: 50 } },
    campamentosMercenarios: [{ id: 'mc-1', posicion: { x: 0, y: 0 }, residentesIds: ['h-1'] }, { id: 'mc-2', posicion: { x: 25, y: 0 }, residentesIds: [] }],
    asentamientos: [{ id: 'as-1', nombre: 'Micenas', posicion: { x: 3, y: 4 }, edificios: [{ tipo: 'taberna', estado: 'activo', nivelInterno: 1 }], almacen: { oro: { cantidad: 80 } } }],
    asentamientosAvistados: [ajena('as-9', 'Argos', 40, 2), ajena('as-7', 'Tirinto', 10, 3), ajena('as-8', 'Lerna', 30)],
  });

  test('taberna: la más cercana primero, con su distancia, y la elegida se conserva al repintar', async () => {
    const { estadoIntel } = await import('../src/ui/panelIntel');
    const html = renderPanelIntel(p, e);
    expect(grupo(html, 'id="intel-origen"')).toEqual({ forma: 'fila', valores: ['mc-1', 'as-1'], activo: 'mc-1' });
    expect(html).toContain('<small>a 5</small>');
    estadoIntel.origen = 'as-1';
    expect(grupo(renderPanelIntel(p, e), 'id="intel-origen"').activo).toBe('as-1');
    estadoIntel.origen = null;
  });

  test('mirar alrededor de: «A mano» y luego plazas y campamentos por cercanía; el punto elegido marcado', async () => {
    const { estadoIntel } = await import('../src/ui/panelIntel');
    const g = grupo(renderPanelIntel(p, e), 'id="intel-cerca"');
    expect(g).toEqual({ forma: 'fila', valores: ['', '0,0', '10,0', '25,0', '30,0', '40,0'], activo: '' });
    estadoIntel.centro = { x: 30, y: 0 };
    expect(grupo(renderPanelIntel(p, e), 'id="intel-cerca"').activo).toBe('30,0');
    estadoIntel.centro = null;
  });

  test('plaza del informe: por cercanía, con nivel, precio y distancia', () => {
    const html = renderPanelIntel(p, e);
    expect(grupo(html, 'id="intel-plaza"')).toEqual({ forma: 'fila', valores: ['as-7', 'as-8', 'as-9'], activo: 'as-7' });
    expect(html).toMatch(/data-eleccion-valor="as-7".*?<small>nivel 3 · \S+ 30 · a 10<\/small>/);
  });
});
