// «Crear facción» como en Conquest (Víctor, 2026-12-02): las piezas del sigilo en cuadros en vez de desplegables; el elegido de cada pieza va
// marcado, y elegir otro cuadro cambia el sigilo que se manda al motor.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { renderPestanaFaccion, sigiloEnCreacion, elegirPiezaSigilo, olvidarSigiloEnCreacion } = await import('../src/ui/pestanaFaccion');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { CATALOGO_SIGILO, svgPiezaSigilo } = await import('../src/sigilo/sigilo');

const p = { faccionId: null, facciones: [], heroeId: 'h-1' } as unknown as ProyeccionJugador;
const crear = (): string => {
  estadoCliente.modoPanelFaccion = 'crear';
  return renderPestanaFaccion(p, (s) => s);
};
const elegidos = (html: string): Record<string, string> =>
  Object.fromEntries([...html.matchAll(/sigilo-opcion sigilo-opcion--elegida" data-pieza="(\w+)" data-valor="(\w+)"/g)].map((m) => [m[1], m[2]]));

describe('Crear facción', () => {
  test('cada pieza del sigilo es una rejilla con un cuadro por opción del catálogo, sin desplegables', () => {
    const html = crear();
    expect(html).not.toContain('<select');
    const cuenta = (pieza: string) => html.split(`data-pieza="${pieza}"`).length - 1;
    expect(cuenta('formaId')).toBe(CATALOGO_SIGILO.formas.length);
    expect(cuenta('campoId')).toBe(CATALOGO_SIGILO.campos.length);
    expect(cuenta('emblemaId')).toBe(CATALOGO_SIGILO.emblemas.length);
    expect(cuenta('orlaId')).toBe(CATALOGO_SIGILO.orlas.length);
    for (const color of ['colorPrimarioId', 'colorSecundarioId', 'colorEmblemaId', 'colorOrlaId']) expect(cuenta(color)).toBe(CATALOGO_SIGILO.colores.length);
    expect(html).toContain('Color del borde');
  });

  test('va marcado el cuadro de cada pieza del sigilo propuesto, y elegir otro cambia el sigilo y la marca', () => {
    olvidarSigiloEnCreacion();
    const s = sigiloEnCreacion();
    expect(elegidos(crear())).toEqual({ ...s });
    const otro = CATALOGO_SIGILO.emblemas.find((e) => e !== s.emblemaId)!;
    elegirPiezaSigilo('emblemaId', otro);
    expect(sigiloEnCreacion()).toEqual({ ...s, emblemaId: otro });
    expect(elegidos(crear()).emblemaId).toBe(otro);
  });

  test('cada pieza en gris es un SVG', () => {
    for (const [tipo, ids] of [['forma', CATALOGO_SIGILO.formas], ['campo', CATALOGO_SIGILO.campos], ['orla', CATALOGO_SIGILO.orlas], ['emblema', CATALOGO_SIGILO.emblemas]] as const)
      for (const id of ids) expect(svgPiezaSigilo(tipo, id)).toMatch(/^<svg[^>]*>.+<\/svg>$/s);
  });
});
