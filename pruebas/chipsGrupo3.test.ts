// Elegir un héroe sin desplegables (aprobado por Víctor el 2026-12-07, 5.13): el sucesor del ejército y a quién se veta en la puerta.
import { describe, expect, test, vi } from 'vitest';
import { botones } from './plaza/contexto';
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

const { htmlPanelEjercito } = await import('../src/ui/ejercitos');
const { cablearPuerta, htmlPuerta } = await import('../src/ui/panelPuerta');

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

describe('5.13 héroes en chips con desplazamiento', () => {
  test('el Líder puede dar el mando a cada uno de los que van con él', () => {
    const ej = { id: 'ej-1', tipo: 'ejercito', liderId: 'h-1', estado: 'acampado', posicionActual: { x: 0, y: 0 }, participantes: [{ heroeId: 'h-1' }, { heroeId: 'h-2' }, { heroeId: 'h-4' }] };
    const html = htmlPanelEjercito(proy({ ejercitos: [ej] }));
    expect([...html.matchAll(/data-ej="ceder" data-sucesor="([^"]+)"/g)].map((x) => x[1])).toEqual(['h-2', 'h-4']);
  });

  test('el Líder en marcha puede acampar, pero no replegar (el motor retiró `replegarEjercito`)', () => {
    const ej = { id: 'ej-1', tipo: 'ejercito', liderId: 'h-1', estado: 'marchando', posicionActual: { x: 0, y: 0 }, participantes: [{ heroeId: 'h-1' }, { heroeId: 'h-2' }, { heroeId: 'h-4' }] };
    const html = htmlPanelEjercito(proy({ ejercitos: [ej] }));
    expect(html).toContain('data-ej="estacionar"');
    expect(html).not.toContain('data-ej="replegar"');
    expect(html).not.toContain('Replegar');
  });

  test('vetar en la puerta: los que no residen ni están vetados', () => {
    const { cuerpo, tocar } = botones(), a = { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', casasCompradas: ['h-1', 'h-2'], vetadosIds: ['h-3'] };
    const c = { proyeccion: proy(), asentamiento: a, cargo: 'gobernador', resideAqui: true, cuerpo, refrescar: () => {} } as never, vetables = (): string[] => [...htmlPuerta(c).html.matchAll(/data-vetar="([^"]+)"/g)].map((m) => m[1]!);
    expect(vetables()).toEqual([]);
    cablearPuerta(c);
    tocar('data-vetando');
    expect(vetables()).toEqual(['h-4']);
  });
});
