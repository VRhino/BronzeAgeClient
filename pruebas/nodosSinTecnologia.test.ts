// Territorio, «Marcar»: el nodo cuyo extractor pide una tecnología que la Facción no ha adoptado sale en gris, sin poder elegirse, con la
// tecnología que pide; y nunca es el marcado de serie.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { SUBPESTANA_PUEBLOS } = await import('../src/ui/pueblos');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

function abrir(adoptadas: string[], nodos: { id: string; tipo: string; x: number }[]): string {
  const zona = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
  const a = { id: 'as-1', faccionId: 'f-1', nivel: 3, nivelActual: 3, posicion: { x: 50, y: 50 }, zonaReal: [zona], cargos: { gobernadorId: 'h' }, almacen: {}, edificios: [] } as unknown as Asentamiento;
  estadoCliente.mapaCache = { id: 'm', mapa: { nodos: nodos.map((n) => ({ id: n.id, tipo: n.tipo, posicion: { x: n.x, y: 50 } })) } } as never;
  const proyeccion = { heroeId: 'h', faccionId: 'f-1', facciones: [], asentamientos: [a], asentamientosAvistados: [], pueblos: [], obrasDeMapa: [], avanzadas: [], caravanas: [], tecnologiasAdoptadas: adoptadas } as unknown as ProyeccionJugador;
  const c = { proyeccion, asentamiento: a, cargo: 'gobernador', resideAqui: true, escapar: (s: string) => s, refrescar: () => {} } as unknown as ContextoPlaza;
  return SUBPESTANA_PUEBLOS.html(c);
}
const entrada = (html: string, id: string): string => html.match(new RegExp(`<label class="pueblo-nodo[^"]*"[^>]*><input[^>]*value="${id}"[^>]*>[^]*?</label>`))![0];

describe('nodos cuyo extractor pide tecnología', () => {
  const nodos = [{ id: 'n-fe', tipo: 'hierro', x: 51 }, { id: 'n-cu', tipo: 'cobre', x: 60 }];

  test('el hierro sin la tecnología sale desactivado, con su porqué, y no es el marcado', () => {
    const html = abrir([], nodos);
    expect(entrada(html, 'n-fe')).toMatch(/disabled/);
    expect(entrada(html, 'n-fe')).toMatch(/Pide Forja/);
    expect(entrada(html, 'n-fe')).not.toContain(' checked');
    expect(entrada(html, 'n-cu')).not.toContain('disabled');
    expect(entrada(html, 'n-cu')).toContain(' checked');
  });

  test('con la tecnología adoptada, el hierro vale y es el más cercano', () => {
    const html = abrir(['forja_hierro_temprana'], nodos);
    expect(entrada(html, 'n-fe')).not.toContain('disabled');
    expect(entrada(html, 'n-fe')).toContain(' checked');
  });

  test('si todos los nodos piden tecnología, no hay nada que marcar', () => {
    const html = abrir([], [nodos[0]!]);
    expect(html).toMatch(/data-pueblo-accion="marcar-nodo" disabled/);
  });
});
