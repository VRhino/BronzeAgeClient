// Gobierno: los cargos se dan tocando una silla y luego a quién. Solo salen los que acepta el servidor: ciudadanos que residen aquí y sin marca. Y a quién se le va a ir la suya por llevar días fuera.
import { describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', async (de) => ({ ...(await de<object>()), confirmar: async () => true }));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { cablearCargos, htmlCargos } = await import('../src/ui/panelGobierno');
await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); });

// h-1 Gobernador (y Rey), h-2 y h-3 residen, h-4 es ciudadano de otra plaza, h-5 mercenario con marca, h-6 visita con puntos
const proy = (reyId = 'h-1'): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 0, heroe: { displayName: 'Yo' },
  nombresDeCompaneros: { 'h-2': 'Aquiles', 'h-3': 'Briseida', 'h-4': 'Calcante', 'h-5': 'Diomedes', 'h-6': 'Eneas' },
  heroesVisibles: [],
  facciones: [{
    id: 'f-1', reyId, ciudadanosIds: ['h-1', 'h-2', 'h-3', 'h-4', 'h-5'],
    miembros: [
      { heroeId: 'h-1', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-2', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-3', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-4', cargos: [], residenciaId: 'as-9' },
      { heroeId: 'h-5', cargos: [], residenciaId: 'as-1', marca: 'mercenario' },
    ],
  }],
}) as unknown as ProyeccionJugador;
const plaza = (cargos: object = { gobernadorId: 'h-1', tesoreroId: 'h-3' }) => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', cargos, participacion: { 'h-1': 9, 'h-2': 5, 'h-3': 2, 'h-6': 4 }, casasCompradas: ['h-4'] });

function abrir(p: ProyeccionJugador, a: object) {
  const { cuerpo, tocar } = botones(), c = contextoDe(a, p, { cuerpo });
  cablearCargos(c);
  const candidatos = (): string[] => [...htmlCargos(c).html.matchAll(/data-sentar="([^"]+)"/g)].map((m) => m[1]!);
  return { c, tocar, candidatos, leer: (): string => texto(htmlCargos(c).html) };
}

describe('Gobierno: dar un cargo', () => {
  test('el Gobernador toca una silla y elige a quién; solo salen los que el servidor acepta', async () => {
    const { c, tocar, candidatos, leer } = abrir(proy('h-9'), plaza());
    // de serie, la primera silla vacía de las suyas: el Maestro de Obras. h-4 vive en otra plaza, h-5 lleva marca y h-6 está de visita
    expect(candidatos()).toEqual(['h-1', 'h-2', 'h-3']);
    tocar('data-silla', 'tesorero');
    expect(leer()).toContain('Sentar a otro');
    expect(candidatos()).toEqual(['h-1', 'h-2']); // quien ya se sienta en ella no sale
    tocar('data-sentar', 'h-2');
    await vi.waitFor(() => expect(c.ejecutar).toHaveBeenCalledWith('asignarCargoLocal', { asentamientoId: 'as-1', cargo: 'tesorero', heroeId: 'h-2' }));
    tocar('data-silla', 'gobernador');
    expect(candidatos()).toEqual([]);
    expect(leer()).toContain('Esta silla la da el Rey');
  });

  test('el Rey sin ser Gobernador solo da la silla del Gobernador; quien no manda no da ninguna', () => {
    const rey = abrir(proy(), plaza({}));
    rey.tocar('data-silla', 'gobernador');
    expect(rey.candidatos()).toEqual(['h-1', 'h-2', 'h-3']);
    rey.tocar('data-silla', 'tesorero');
    expect(rey.candidatos()).toEqual([]);
    expect(rey.leer()).toContain('Esta silla la da el Gobernador, y no hay.');

    const nadie = abrir({ ...proy('h-9'), heroeId: 'h-2' } as ProyeccionJugador, plaza());
    for (const silla of ['gobernador', 'tesorero', 'general']) {
      nadie.tocar('data-silla', silla);
      expect(nadie.candidatos()).toEqual([]);
    }
  });
});

test('de quien lleva la mitad del plazo fuera, la silla dice cuánto le queda', () => {
  const dice = (horas: number): string => { const { tocar, leer } = abrir(proy(), { ...plaza(), relevos: { gobernador: horas * 3_600_000 } }); tocar('data-silla', 'gobernador'); return leer(); };
  expect(dice(20)).toContain('Si no vuelve en 20 h, la silla pasa a otro.');
  expect(dice(100)).not.toContain('la silla pasa a otro');
});
