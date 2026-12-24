// Peticiones del playtest §1 y §6: «Mejorar a reforzado» del carro de acarreo (solo si se puede) y el nombre de los pueblos (solo el Gobernador lo cambia).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Caravana, PuebloDeMapa } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos, catalogoDeCaravanas } = await import('../src/apiCliente');
const { nombreDePueblo } = await import('../src/ui/pueblos');
const { fichaDePueblo } = await import('../src/ui/fichaTerritorio');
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

/** La ficha del pueblo en Territorio. `cargo` y `carpinteria` mandan sobre lo que se ofrece. */
const ficha = (x: PuebloDeMapa, c: Caravana | undefined, o: { cargo?: ContextoPlaza['cargo']; carpinteria?: boolean } = {}): string => fichaDePueblo(contextoDe(
  { posicion: { x: 50, y: 50 }, almacen: { madera: { cantidad: 9000 } } as never, edificios: o.carpinteria ? [{ tipo: 'carpinteria', estado: 'activo' }] as never : [] },
  { pueblos: [x], caravanas: c ? [c] : [] }, { cargo: o.cargo === undefined ? 'gobernador' : o.cargo }), x);

describe('Carro de acarreo reforzado', () => {
  test('se ofrece con el carro básico parado y Carpintería activa, con su coste, y la ficha dice 500', () => {
    const html = ficha(pueblo(), carro(), { carpinteria: true });
    expect(html).toContain('data-reforzar');
    expect(texto(html)).toMatch(/Hacerlo reforzado Pasarían a caber 800\. \d+/);
    expect(html).toContain('Caben 500.');
  });

  test.each([
    ['sin Carpintería', () => ficha(pueblo(), carro(), { carpinteria: false })],
    ['con el carro de viaje', () => ficha(pueblo(), carro({ estado: 'en_transito', posicionActual: { x: 52, y: 50 } }), { carpinteria: true })],
    ['con el carro ya reforzado', () => ficha(pueblo(), carro({ carros: [{ tipoCarro: 'reforzado', animal: 'buey' }] }), { carpinteria: true })],
    ['sin carro', () => ficha(pueblo({ carroId: undefined }), undefined, { carpinteria: true })],
    ['sin cargo', () => ficha(pueblo(), carro(), { carpinteria: true, cargo: null })],
  ])('no se ofrece %s', (_, html) => {
    expect(html()).not.toContain('data-reforzar');
  });

  test('el reforzado lo dice la ficha: 800', () => {
    expect(ficha(pueblo(), carro({ carros: [{ tipoCarro: 'reforzado', animal: 'buey' }] }), { carpinteria: true })).toContain('Caben 800: es un carro reforzado.');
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
    expect(texto(html)).toContain('Valdecuervo ✎ Aldea de trigo, a 5 u');
  });

  test('«Cambiar nombre» solo para el Gobernador residente', () => {
    expect(ficha(pueblo(), carro())).toContain('data-lapiz');
    expect(ficha(pueblo(), carro(), { cargo: 'maestroObras' })).not.toContain('data-lapiz');
    expect(ficha(pueblo(), carro(), { cargo: null })).not.toContain('data-lapiz');
  });

  test('la orden viaja como renombrar_pueblo', () => {
    expect(traducirOrden('renombrarPueblo', { puebloId: 'pueblo-1', nombre: 'Valdecuervo' })).toMatchObject({ case: 'renombrarPueblo', value: { puebloId: 'pueblo-1', nombre: 'Valdecuervo' } });
  });

  test('el mapa rotula los pueblos con nombre y no los demás', () => {
    const p = { heroe: {}, facciones: [], asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], pueblos: [pueblo({ nombre: 'Valdecuervo' }), pueblo({ id: 'pueblo-2' })] } as unknown as ProyeccionJugador;
    const e = etiquetasDesdeProyeccion(p, [], []).filter((x) => x.tipo === 'pueblo');
    expect(e.map((x) => x.texto)).toEqual(['Valdecuervo']);
  });

  test('los rechazos nuevos tienen texto', () => {
    for (const c of ['pueblo.sin_carpinteria', 'pueblo.carro_ya_reforzado', 'pueblo.carro_de_viaje', 'pueblo.sin_carro', 'asentamiento.nombre_duplicado', 'asentamiento.nombre_largo', 'no_autorizado']) {
      expect(explicarError(c)).not.toBe(c);
    }
  });
});
