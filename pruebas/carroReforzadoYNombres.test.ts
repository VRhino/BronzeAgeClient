// Peticiones del playtest §1 y §6: «Mejorar a reforzado» del carro de acarreo (solo si se puede) y el nombre de los pueblos (solo el Gobernador lo cambia).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, Caravana, PuebloDeMapa } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos, catalogoDeCaravanas } = await import('../src/apiCliente');
const { SUBPESTANA_PUEBLOS, nombreDePueblo } = await import('../src/ui/pueblos');
const { traducirOrden } = await import('../src/motor/ordenes');
const { etiquetasDesdeProyeccion } = await import('../src/mundo3d/carteles');
const { explicarError } = await import('../src/ui/erroresServidor');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const pueblo = (o: Partial<PuebloDeMapa> = {}): PuebloDeMapa =>
  ({ id: 'pueblo-1', tipo: 'aldeaAgricola', madreId: 'as-1', propio: true, posicion: { x: 55, y: 50 }, almacen: { trigo: 40 }, capacidad: 1000, cultivo: 'trigo', nivelAldea: 1, carroId: 'car-1', ...o }) as PuebloDeMapa;
const carro = (o: Partial<Caravana> = {}): Caravana => ({ id: 'car-1', estado: 'disponible', carros: [{ tipoCarro: 'basico', animal: 'buey' }], ...o }) as unknown as Caravana;

/** Territorio de la plaza as-1 con el pueblo abierto. `cargo` y `edificios` mandan sobre lo que se ofrece. */
function ficha(x: PuebloDeMapa, c: Caravana | undefined, o: { cargo?: ContextoPlaza['cargo']; carpinteria?: boolean } = {}): string {
  const a = { id: 'as-1', faccionId: 'f-1', nivel: 3, nivelActual: 3, posicion: { x: 50, y: 50 }, cargos: { gobernadorId: 'h' }, almacen: { madera: { cantidad: 9000 } }, edificios: o.carpinteria ? [{ tipo: 'carpinteria', estado: 'activo' }] : [] } as unknown as Asentamiento;
  const p = { heroe: { escuadrones: [] }, heroeId: 'h', faccionId: 'f-1', facciones: [], asentamientos: [a], asentamientosAvistados: [], pueblos: [x], obrasDeMapa: [], avanzadas: [], caravanas: c ? [c] : [] } as unknown as ProyeccionJugador;
  const ctx = { proyeccion: p, asentamiento: a, cargo: o.cargo === undefined ? 'gobernador' : o.cargo, resideAqui: true, escapar: (s: string) => s, refrescar: () => {} } as unknown as ContextoPlaza;
  SUBPESTANA_PUEBLOS.html(ctx); // fija la plaza antes de abrir el pueblo
  const abrir = { dataset: { puebloAbrir: x.id }, getAttribute: () => 'false', addEventListener: (_: string, f: () => void) => f() };

  SUBPESTANA_PUEBLOS.cablear!({ ...ctx, cuerpo: { querySelectorAll: (s: string) => (s === '[data-pueblo-abrir]' ? [abrir] : []), querySelector: () => null } as unknown as HTMLElement } as ContextoPlaza);
  return SUBPESTANA_PUEBLOS.html(ctx);
}

describe('Carro de acarreo reforzado', () => {
  test('se ofrece con el carro básico parado y Carpintería activa, con su coste, y la ficha dice 500', () => {
    const html = ficha(pueblo(), carro(), { carpinteria: true });
    expect(html).toContain('data-pueblo-accion="mejorar-carro"');
    expect(html).toContain('Mejorar a reforzado');
    expect(html).toContain('básico, 500 de capacidad');
  });

  test.each([
    ['sin Carpintería', () => ficha(pueblo(), carro(), { carpinteria: false })],
    ['con el carro de viaje', () => ficha(pueblo(), carro({ estado: 'en_transito' }), { carpinteria: true })],
    ['con el carro ya reforzado', () => ficha(pueblo(), carro({ carros: [{ tipoCarro: 'reforzado', animal: 'buey' }] }), { carpinteria: true })],
    ['sin carro', () => ficha(pueblo({ carroId: undefined }), undefined, { carpinteria: true })],
    ['sin cargo', () => ficha(pueblo(), carro(), { carpinteria: true, cargo: null })],
  ])('no se ofrece %s', (_, html) => {
    expect(html()).not.toContain('mejorar-carro');
  });

  test('el reforzado lo dice la ficha: 800', () => {
    expect(ficha(pueblo(), carro({ carros: [{ tipoCarro: 'reforzado', animal: 'buey' }] }), { carpinteria: true })).toContain('reforzado, 800 de capacidad');
  });

  test('la orden viaja como mejorar_carro_de_acarreo', () => {
    expect(traducirOrden('mejorarCarroDeAcarreo', { heroeId: 'h', puebloId: 'pueblo-1' })).toMatchObject({ case: 'mejorarCarroDeAcarreo', value: { heroeId: 'h', puebloId: 'pueblo-1' } });
  });
});

describe('Nombres de pueblos', () => {
  test('el nombre sustituye al tipo (que pasa al subtítulo), y sin nombre queda el tipo', () => {
    expect(nombreDePueblo(pueblo({ nombre: 'Valdecuervo' }))).toBe('Valdecuervo (nivel 1)');
    expect(nombreDePueblo(pueblo())).toBe('Aldea de trigo (nivel 1)');
    const html = ficha(pueblo({ nombre: 'Valdecuervo' }), carro());
    expect(html).toContain('<strong>Valdecuervo');
    expect(html).toContain('Aldea de trigo · ');
  });

  test('«Cambiar nombre» solo para el Gobernador residente', () => {
    expect(ficha(pueblo(), carro())).toContain('data-pueblo-renombrar="pueblo-1"');
    expect(ficha(pueblo(), carro(), { cargo: 'maestroObras' })).not.toContain('data-pueblo-renombrar');
    expect(ficha(pueblo(), carro(), { cargo: null })).not.toContain('data-pueblo-renombrar');
  });

  test('la orden viaja como renombrar_pueblo', () => {
    expect(traducirOrden('renombrarPueblo', { puebloId: 'pueblo-1', nombre: 'Valdecuervo' })).toMatchObject({ case: 'renombrarPueblo', value: { puebloId: 'pueblo-1', nombre: 'Valdecuervo' } });
  });

  test('el mapa rotula los pueblos con nombre y no los demás', () => {
    const p = { facciones: [], asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], pueblos: [pueblo({ nombre: 'Valdecuervo' }), pueblo({ id: 'pueblo-2' })] } as unknown as ProyeccionJugador;
    const e = etiquetasDesdeProyeccion(p, [], []).filter((x) => x.tipo === 'pueblo');
    expect(e.map((x) => x.texto)).toEqual(['Valdecuervo']);
  });

  test('los rechazos nuevos tienen texto', () => {
    for (const c of ['pueblo.sin_carpinteria', 'pueblo.carro_ya_reforzado', 'pueblo.carro_de_viaje', 'pueblo.sin_carro', 'asentamiento.nombre_duplicado', 'asentamiento.nombre_largo', 'no_autorizado']) {
      expect(explicarError(c)).not.toBe(c);
    }
  });
});
