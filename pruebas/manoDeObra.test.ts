// La mano de obra de la plaza (`Asentamiento.manoDeObra`): los medidores de pesants y artesanos en Extracción, y «rinde al N %» en los
// extractores, en los talleres y en las cartas de pueblo cuando faltan trabajadores.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, Edificio, PuebloDeMapa } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlExtraccion, htmlRecetas } = await import('../src/ui/vistaCiudad');
const { SUBPESTANA_PUEBLOS } = await import('../src/ui/pueblos');

beforeAll(async () => {
  for (const b of ['EDIFICIO_CATALOGO', 'PUEBLOS_EXTRACTORES']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const esc = (s: string): string => s;
const sinEtiquetas = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const edificio = (id: string, tipo: string, nivelInterno = 1): Edificio => ({ id, tipo, estado: 'activo', nivelInterno, posicion: { x: 0, y: 0 } }) as unknown as Edificio;
const pueblo = { id: 'pueblo-1', tipo: 'minaCobre', madreId: 'as-1', propio: true, posicion: { x: 55, y: 50 }, almacen: {}, capacidad: 1000 } as unknown as PuebloDeMapa;

function contexto(ratioPesants: number, ratioArtesanos: number): ContextoPlaza {
  const a = {
    id: 'as-1', faccionId: 'f-1', nivel: 3, nivelActual: 3, posicion: { x: 50, y: 50 }, cargos: { gobernadorId: 'h' }, almacen: {},
    edificios: [edificio('g', 'granja'), edificio('a', 'armeria', 3)],
    poblacion: { pesants: 40, artesanos: 9, nobleza: 0 },
    manoDeObra: { ratioPesants, ratioArtesanos, requeridosPesants: 60, requeridosPueblos: 20, requeridosArtesanos: 12 },
  } as unknown as Asentamiento;
  const proyeccion = { heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], pueblos: [pueblo], obrasDeMapa: [], avanzadas: [], caravanas: [] } as unknown as ProyeccionJugador;
  return { proyeccion, asentamiento: a, cargo: 'gobernador', resideAqui: true, escapar: esc, refrescar: () => {} } as unknown as ContextoPlaza;
}

/** La subpestaña Territorio con la carta del pueblo abierta (como un clic en su icono). */
function cartaDelPueblo(c: ContextoPlaza): string {
  SUBPESTANA_PUEBLOS.html(c);
  let clic: (() => void) | undefined;
  const boton = { dataset: { puebloAbrir: 'pueblo-1' }, getAttribute: () => 'false', addEventListener: (_: string, f: () => void) => { clic = f; } };
  SUBPESTANA_PUEBLOS.cablear!({ ...c, cuerpo: { querySelectorAll: (s: string) => (s === '[data-pueblo-abrir]' ? [boton] : []), querySelector: () => null } } as unknown as ContextoPlaza);
  clic!();
  const html = SUBPESTANA_PUEBLOS.html(c);
  clic!(); // la cierra para la siguiente prueba
  return html;
}

describe('la mano de obra de la plaza', () => {
  test('dos medidores: pesants (con la parte de los pueblos) y artesanos, con lo que hay, lo que piden y a cuánto rinden', () => {
    const texto = sinEtiquetas(htmlExtraccion(contexto(2 / 3, 0.75)));
    expect(texto).toMatch(/Pesants 66 hay 40 de 60 que piden · rinden al 66 % de ellos 20 para tus pueblos/);
    expect(texto).toMatch(/Artesanos 75 hay 9 de 12 que piden · rinden al 75 %/);
  });

  test('sin talleres que pidan artesanos no sale su medidor', () => {
    const c = contexto(1, 1);
    c.asentamiento.manoDeObra!.requeridosArtesanos = 0;
    const texto = sinEtiquetas(htmlExtraccion(c));
    expect(texto).toContain('Pesants');
    expect(texto).not.toContain('Artesanos');
  });

  test('sin manoDeObra no se pintan los medidores', () => {
    const c = contexto(1, 1);
    delete (c.asentamiento as { manoDeObra?: unknown }).manoDeObra;
    expect(htmlExtraccion(c)).not.toContain('medidor');
  });

  test('«rinde al N %» en el extractor (pesants), el taller (artesanos) y la carta de pueblo (pesants de la madre)', () => {
    const c = contexto(0.5, 0.25);
    expect(sinEtiquetas(htmlExtraccion(c))).toMatch(/\d+(\.\d)? de \d+(\.\d)?\/min · 50 %/);
    expect(htmlExtraccion(c)).toMatch(/prod-ritmo baja[\s\S]*width:50\.0%/);
    expect(htmlRecetas(c)).toContain('rinde al 25 %');
    expect(cartaDelPueblo(c)).toMatch(/pueblo-tarjeta[\s\S]*rinde al 50 %/);
  });

  test('el extractor con lo que manda el motor (densidad y fertilidad), no la base del catálogo (0.251.2)', () => {
    const c = contexto(0.5, 1);
    (c.asentamiento as Asentamiento).extraccionConTodos = { trigo: 4.6 };
    const html = sinEtiquetas(htmlExtraccion(c));
    expect(html).toContain('2.3 de 4.6/min · 50 %');
    expect(html).not.toContain('de 8/min');
  });

  test('la carta del pueblo con lo que rinde: una barra por recurso (lo que da de lo que daría con todos) y sin el chip', () => {
    const c = contexto(0.5, 1);
    pueblo.produccion = { cobre: 2 };
    try {
      const html = cartaDelPueblo(c);
      expect(html).not.toContain('rinde al');
      expect(sinEtiquetas(html)).toMatch(/2 de 4\/min · 50 %/);
    } finally {
      delete pueblo.produccion;
    }
  });

  test('con todos los trabajadores no sale el chip', () => {
    const c = contexto(1, 1);
    expect(htmlExtraccion(c)).not.toContain('rinde al');
    expect(htmlRecetas(c)).not.toContain('rinde al');
    const carta = cartaDelPueblo(c);
    expect(carta).toContain('pueblo-tarjeta');
    expect(carta).not.toContain('rinde al');
  });
});
