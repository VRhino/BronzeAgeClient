// Territorio: el mapa con lo de fuera de la muralla y, debajo, lo que se ha tocado (una cosa a la vez), el resumen con lo que se puede marcar o, de visita, lo que se ve.
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, AvanzadaDeMapa, ObraDeMapa, PuebloDeMapa } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/dialogo', async (de) => ({ ...(await de<object>()), confirmar: async () => true }));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { avanceDeObraDeFuera } = await import('../src/ui/pueblos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { hayTerritorioQueVer } = await import('../src/ui/pueblos');
const { cablearTerritorio, htmlTerritorio, mirarEnTerritorio } = await import('../src/ui/panelTerritorio');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
});
beforeEach(() => mirarEnTerritorio('', ''));

const aldea = { id: 'pueblo-1', tipo: 'aldeaAgricola', madreId: 'as-1', propio: true, posicion: { x: 55, y: 50 }, almacen: { trigo: 40 }, capacidad: 1000, cultivo: 'trigo', nivelAldea: 2 } as PuebloDeMapa;
const obra = { id: 'obra-1', tipo: 'pueblo', madreId: 'as-1', propia: true, posicion: { x: 45, y: 50 }, requerido: { madera: 50 }, entregado: {} } as unknown as ObraDeMapa;

/** Territorio de una plaza de nivel 3 con eso fuera; `cargo: null`, quien mira no gestiona. */
function abrir(p: Partial<ProyeccionJugador>, o: { cargo?: null; nivel?: number; plaza?: Partial<Asentamiento>; ejecutar?: ContextoPlaza['ejecutar'] } = {}) {
  const { cuerpo, tocar } = botones(), c = contextoDe({ nivel: o.nivel ?? 3, posicion: { x: 50, y: 50 }, ...o.plaza }, p, { cuerpo, cargo: o.cargo === null ? null : 'gobernador', ...(o.ejecutar ? { ejecutar: o.ejecutar } : {}) });
  const html = (): string => htmlTerritorio(c).html;
  html();
  cablearTerritorio(c);
  return { c, html, tocar: (atributo: string, valor?: string): void => { cablearTerritorio(c); void tocar(atributo, valor); } };
}
/** Lo que hay en el mapa: id y si está abierto. */
const enElMapa = (html: string): [string, boolean][] => [...html.matchAll(/class="vp-lu[^>]*data-lugar="([^"]*)" aria-pressed="(true|false)"/g)].map((m) => [m[1]!, m[2] === 'true']);
const nuevos = (html: string): string[] => [...html.matchAll(/data-nuevo="(\w+)"/g)].map((m) => m[1]!);

describe('Territorio', () => {
  test('sin nada fuera, la plaza sola en el mapa y lo que se puede marcar', () => {
    const { html, tocar } = abrir({});
    expect(enElMapa(html())).toEqual([['', false]]);
    expect(nuevos(html())).toEqual(['aldea', 'avanzada']);
    tocar('data-nuevo', 'aldea');
    expect(html()).toContain('¿Qué se cultiva?');
  });

  test('cada pueblo, avanzada y obra tiene su sitio en el mapa; el pueblo, con su nivel, y la obra sin materiales, parada', () => {
    const { html } = abrir({ pueblos: [aldea], obrasDeMapa: [obra] });
    expect(enElMapa(html())).toEqual([['', false], ['pueblo-1', false], ['obra-1', false]]);
    expect(html()).toMatch(/data-lugar="pueblo-1"[^>]*aria-label="Aldea de trigo"/);
    expect(html()).toMatch(/data-lugar="obra-1"[^]*?<em>Parada<\/em>/);
    expect(texto(html())).toContain('Hay que ir');
  });

  test('un toque abre su ficha; otro sitio la cambia (una a la vez); el mismo otra vez la cierra', () => {
    const { html, tocar } = abrir({ pueblos: [aldea], obrasDeMapa: [obra] });
    tocar('data-lugar', 'pueblo-1');
    expect(enElMapa(html())).toEqual([['', false], ['pueblo-1', true], ['obra-1', false]]);
    expect(html()).toContain('data-subir');
    tocar('data-lugar', 'obra-1');
    expect(html()).not.toContain('data-subir');
    expect(html()).toContain('data-dejar-obra="obra-1"');
    tocar('data-lugar', 'obra-1');
    expect(html()).not.toContain('data-dejar-obra');
    expect(enElMapa(html()).some(([, abierto]) => abierto)).toBe(false);
  });

  test('quien no gestiona ve los pueblos y su ficha, sin nada que mandar', () => {
    const { html, tocar } = abrir({ pueblos: [aldea] }, { cargo: null });
    expect(enElMapa(html()).map(([x]) => x)).toEqual(['', 'pueblo-1']);
    expect(nuevos(html())).toEqual([]);
    tocar('data-lugar', 'pueblo-1');
    expect(html()).toContain('Quién la defiende');
    expect(html()).not.toMatch(/data-(subir|destruir|carro|lapiz)/);
  });

  test('con el cupo lleno no se ofrece otra aldea, y se dice', () => {
    const { html } = abrir({ pueblos: [aldea, { ...aldea, id: 'pueblo-2' }] }, { nivel: 1 });
    expect(nuevos(html())).not.toContain('aldea');
    expect(html()).toContain('Lleno: sube la ciudad de nivel');
  });

  // de otra Facción se ve lo que el motor manda de fuera, solo para mirar
  describe('plaza de otra Facción', () => {
    const ajeno = { id: 'pu-9', tipo: 'cantera', madreId: 'as-1', propio: false, posicion: { x: 55, y: 50 }, almacen: {}, capacidad: 0, batallaId: 'b-1' } as PuebloDeMapa;
    const avanzadaAjena = { id: 'av-9', madreId: 'as-1', etapa: 2, posicion: { x: 45, y: 50 }, enRuinas: false, propia: false };
    const visita = (p: object) => abrir(p as never, { cargo: null, plaza: { faccionId: 'f-otra' } });

    test('enseña sus pueblos y sus avanzadas, sin sitio libre, nivel ni almacén', () => {
      const { c, html, tocar } = visita({ pueblos: [ajeno], avanzadas: [avanzadaAjena] });
      expect(enElMapa(html()).map(([x]) => x)).toEqual(['', 'pu-9', 'av-9']);
      expect(html()).toMatch(/data-lugar="av-9"[^>]*aria-label="Fuerte"/);
      expect(html()).not.toContain('Queda sitio');
      tocar('data-lugar', 'pu-9');
      expect(html()).not.toContain('vp-silo');
      expect(html()).not.toContain('vp-medalla');
      expect(hayTerritorioQueVer(c.proyeccion, c.asentamiento)).toBe(true);
    });

    test('sin nada a la vista, o con pueblos de otra plaza, no hay Territorio que abrir', () => {
      for (const p of [{}, { pueblos: [{ ...ajeno, madreId: 'as-otra' }] }]) {
        const { c } = visita(p);
        expect(hayTerritorioQueVer(c.proyeccion, c.asentamiento)).toBe(false);
      }
    });
  });
});

describe('dejar una obra', () => {
  // el motor no cancela la obra de algo que aún no existe: se destruye lo que iba a ser
  test.each([
    ['la primera de una avanzada', 'avanzada', ['destruirAvanzada', { heroeId: 'h', avanzadaId: 'av-6' }]],
    ['la primera de un pueblo', 'aldea', ['destruirPueblo', { heroeId: 'h', puebloId: 'pueblo-6' }]],
    ['la mejora de algo en pie', 'mejoraAldea', ['cancelarObra', { heroeId: 'h', obraId: 'obra-6' }]],
  ])('%s', async (_, tipo, orden) => {
    const enviadas: unknown[] = [], { tocar } = abrir({ obrasDeMapa: [{ ...obra, id: 'obra-6', tipo } as ObraDeMapa] }, { ejecutar: async (...x) => { enviadas.push(x); return null; } });
    tocar('data-dejar-obra', 'obra-6');
    await vi.waitFor(() => expect(enviadas).toEqual([orden]));
  });
});

describe('una obra que ya se levanta', () => {
  const MIN = 60_000, a = { ...obra, id: 'obra-a', destinoId: 'pueblo-1', tipo: 'mejoraAldea', entregado: { madera: 50 } } as ObraDeMapa;
  const avanzada = { id: 'av-1', etapa: 1, madreId: 'as-1', posicion: { x: 60, y: 60 } } as unknown as AvanzadaDeMapa, mina = { ...aldea, id: 'pueblo-2', tipo: 'minaCobre', nivelAldea: 1 } as PuebloDeMapa;
  beforeEach(() => { estadoCliente.proyeccionUltima = { instante: 0 } as ProyeccionJugador; });
  afterEach(() => { estadoCliente.proyeccionUltima = null; });

  // con la mitad de lo que dura cada una por delante
  test.each([
    ['la mejora de una aldea al nivel 3', { ...a, terminaEn: 90 * MIN }],
    ['la mejora de una mina al nivel 2', { ...a, destinoId: 'pueblo-2', terminaEn: 30 * MIN }],
    ['una atalaya', { ...a, tipo: 'avanzada', destinoId: undefined, terminaEn: 60 * MIN }],
    ['la mejora a fuerte', { ...a, tipo: 'mejoraAvanzada', destinoId: 'av-1', terminaEn: 360 * MIN }],
  ])('%s va por la mitad', (_, o) => {
    const { c } = abrir({ pueblos: [aldea, mina], avanzadas: [avanzada] });
    expect(avanceDeObraDeFuera(o as ObraDeMapa, c.proyeccion)).toBeCloseTo(0.5, 5);
  });

  test('sin materiales aún, lo que le han llevado; si no se sabe lo que dura, nada', () => {
    const { c } = abrir({});
    expect(avanceDeObraDeFuera({ ...a, entregado: { madera: 10 } }, c.proyeccion)).toBeCloseTo(0.2);
    expect(avanceDeObraDeFuera({ ...a, terminaEn: MIN }, c.proyeccion)).toBeNull();
  });
});

describe('el alto del mapa', () => {
  afterEach(() => { vi.stubGlobal('innerHeight', undefined); });
  const forma = (alto: number): number[] => { vi.stubGlobal('innerHeight', alto); mirarEnTerritorio('', ''); const { html, tocar } = abrir({ pueblos: [aldea] }), de = (): number => Number(html().match(/aspect-ratio:([\d.]+)/)![1]); const entero = de(); tocar('data-lugar', 'pueblo-1'); return [entero, de()]; };
  test('en una pantalla baja, el de siempre; en una alta, más alto', () => {
    expect(forma(600)).toEqual([1.9, 2.5]);
    const [entero, bajo] = forma(1100);
    expect(560 / entero!).toBeGreaterThan(480);
    expect(560 / bajo!).toBeGreaterThan(380);
  });
});
