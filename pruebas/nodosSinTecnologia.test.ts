// Territorio, un pueblo minero nuevo: el yacimiento que pide una tecnología que la Facción no ha adoptado sale apagado, con la tecnología que pide, y nunca es el elegido de serie.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { cablearTerritorio, htmlTerritorio, mirarEnTerritorio } = await import('../src/ui/panelTerritorio');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

/** Lo que se puede marcar y la lista de yacimientos, ya abierta. */
function abrir(tecnologiasAdoptadas: string[], nodos: { id: string; tipo: string; x: number }[]): { nuevos: string[]; html: string } {
  mirarEnTerritorio('', '');
  estadoCliente.mapaCache = { id: 'm', mapa: { nodos: nodos.map((n) => ({ id: n.id, tipo: n.tipo, posicion: { x: n.x, y: 50 } })) } } as never;
  const { cuerpo, tocar } = botones(), c = contextoDe({ posicion: { x: 50, y: 50 }, zonaReal: [[{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]] }, { tecnologiasAdoptadas }, { cuerpo });
  const nuevos = [...htmlTerritorio(c).html.matchAll(/data-nuevo="(\w+)"/g)].map((m) => m[1]!);
  cablearTerritorio(c);
  tocar('data-nuevo', 'mina');
  return { nuevos, html: htmlTerritorio(c).html };
}
const entrada = (html: string, id: string): string => html.match(new RegExp(`<button[^>]*data-nodo="${id}"[^]*?</button>`))![0];

describe('nodos cuyo extractor pide tecnología', () => {
  const nodos = [{ id: 'n-fe', tipo: 'hierro', x: 51 }, { id: 'n-cu', tipo: 'cobre', x: 60 }];

  test('el hierro sin la tecnología sale desactivado, con su porqué, y no es el elegido', () => {
    const { html } = abrir([], nodos);
    expect(entrada(html, 'n-fe')).toMatch(/aria-pressed="false" disabled[^]*Pide Forja/);
    expect(entrada(html, 'n-cu')).toMatch(/aria-pressed="true">/);
    expect(html).toContain('data-marcar="n-cu"');
  });

  test('con la tecnología adoptada, el hierro vale y es el más cercano', () => {
    const { html } = abrir(['forja_hierro_temprana'], nodos);
    expect(entrada(html, 'n-fe')).toMatch(/aria-pressed="true">/);
    expect(html).toContain('data-marcar="n-fe"');
  });

  test('si todos los nodos piden tecnología, no se ofrece marcar un pueblo minero', () => {
    expect(abrir([], [nodos[0]!]).nuevos).not.toContain('mina');
    expect(abrir([], nodos).nuevos).toContain('mina');
  });
});
