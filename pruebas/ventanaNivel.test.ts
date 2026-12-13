// La ventana de la plaza con Subir de nivel, Fundación y Población (0.266.2): lo que pinta cada pestaña. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlPoblacion } = await import('../src/ui/pestanaPoblacion');
const { htmlAscensoPlaza } = await import('../src/ui/panelCentro');
const { htmlFundacionDePlaza, fundacionLista } = await import('../src/ui/panelFundacionDePlaza');
const { barraBronce } = await import('../src/ui/ventanaNivel');
for (const k of ['POBLACION', 'NIVEL_ASENTAMIENTO', 'ASCENSO_ASENTAMIENTO', 'EDIFICIO_CATALOGO', 'FUNDACION']) await new Promise<void>((listo) => { if (api.bloqueDeDatos(k, listo)) listo(); });

const e = (t: string): string => t;
const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, nivelActual: 2, posicion: { x: 5, y: 5 }, edificios: viviendas, almacen: {}, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, ...x }) as unknown as Asentamiento;
const contexto = (a: Asentamiento, cargo: 'gobernador' | null = null, p: object = {}) =>
  ({ proyeccion: { heroeId: 'h', faccionId: 'f-1', instante: 0, pueblos: [], caravanas: [], asentamientos: [a], facciones: [{ id: 'f-1', nivel: 1 }], heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: a.id } }, ...p }, asentamiento: a, cargo, escapar: e, refrescar: () => {}, resideAqui: true, cuerpo: null }) as never;

describe('pestaña Población', () => {
  test('crece: el sello dice Crece con su ritmo, las clases con su sitio y «Qué la está moviendo» sale plegada', () => {
    const h = htmlPoblacion(contexto(plaza()));
    expect(h).toContain('Crece');
    expect(h).toContain('almas por minuto');
    expect(h).toContain('30 de 60');
    expect(h).toContain('el nivel 3 pide');
    expect(h).toContain('Qué la está moviendo');
    expect(h).not.toMatch(/<details[^>]* open/);
    expect(h).toContain('Faltan');
  });

  test('con hambruna baja y marca lo que más frena', () => {
    const a = plaza({ nutricionPoblacion: 0, comida: { politica: 'normal', estado: 'hambruna', crecimiento: 0, enRecuperacion: true, mortalidad: true, umbralRecuperacion: 40 } as never });
    const h = htmlPoblacion(contexto(a));
    expect(h).toContain('Baja');
    expect(h).toContain('el que más frena: <b>Hambruna</b>');
    expect(h).toContain('vn-f clave');
  });

  test('sin crecer dice por qué', () => {
    const h = htmlPoblacion(contexto(plaza({ poblacion: { pesants: 60, artesanos: 40, nobleza: 0 } })));
    expect(h).toContain('No crece');
    expect(h).toContain('sin sitio');
  });

  test('«Construir una Vivienda» solo sale a quien puede construir', () => {
    expect(htmlPoblacion(contexto(plaza(), 'gobernador'))).toContain('data-construir-vivienda');
    expect(htmlPoblacion(contexto(plaza(), null))).not.toContain('data-construir-vivienda');
  });

  test('en el nivel más alto no hay «Subir de nivel ›»', () => {
    expect(htmlPoblacion(contexto(plaza({ nivel: 5, nivelActual: 5 })))).not.toContain('data-ir-subir');
    expect(htmlPoblacion(contexto(plaza()))).toContain('data-ir-subir');
  });
});

describe('pestaña Subir de nivel', () => {
  test('lleva la fila de niveles, el botón apagado con lo que falta y los requisitos con sus marcas', () => {
    const p = { heroeId: 'h', faccionId: 'f-1', pueblos: [] } as never;
    const h = htmlAscensoPlaza(p, plaza(), true, e);
    expect(h).toContain('vn-escalon');
    expect(h).toContain('Requisitos del nivel 3');
    expect(h).toMatch(/id="btn-solicitar-ascenso"[^>]* disabled/);
    expect(h).toMatch(/requisitos?<\/small>/);
    expect(h).toContain('✗');
  });

  test('quien no es Gobernador lo ve en el botón', () => {
    const h = htmlAscensoPlaza({ heroeId: 'h', faccionId: 'f-1', pueblos: [] } as never, plaza(), false, e);
    expect(h).toContain('solo el Gobernador');
  });
});

describe('pestaña Fundación', () => {
  test('los cinco pasos con su sello, el pie que lanza y «En marcha»', () => {
    const h = htmlFundacionDePlaza({ ...contexto(plaza()) } as never);
    expect((h.match(/<li class="(ok|falta)"/g) ?? []).length).toBe(5);
    expect(h).toContain('data-lanzar-fundacion');
    expect(h).toContain('En marcha · 0');
    expect(h).toContain('no tiene ninguna Caravana de Fundación');
  });

  test('el «!» de la pestaña sale con `fundacionLista`: sin coste en el almacén no está lista', () => {
    expect(fundacionLista(contexto(plaza()) as never)).toBe(false);
  });
});

describe('barraBronce', () => {
  test('es determinista y limita la fracción', () => {
    expect(barraBronce(0.5, true)).toBe(barraBronce(0.5, true));
    expect(barraBronce(7, false)).toBe(barraBronce(1, false));
    expect(barraBronce(Number.NaN, true)).toBe(barraBronce(0, true));
  });
});
