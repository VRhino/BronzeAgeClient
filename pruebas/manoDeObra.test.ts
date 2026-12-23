// La mano de obra de la plaza (`Asentamiento.manoDeObra`): los que hay y los que hacen falta en «Talleres», y lo que rinde de menos cada edificio y cada pueblo.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Asentamiento, Edificio, PuebloDeMapa } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlTalleres } = await import('../src/ui/panelAlmacen');
const { fichaDePueblo } = await import('../src/ui/fichaTerritorio');

beforeAll(async () => {
  for (const b of ['EDIFICIO_CATALOGO', 'PUEBLOS_EXTRACTORES']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const edificio = (tipo: string): Edificio => ({ id: tipo, tipo, estado: 'activo', nivelInterno: 1, posicion: { x: 0, y: 0 } }) as Edificio;
const contexto = (ratioPesants: number, ratioArtesanos: number, x: Partial<Asentamiento> = {}) => contextoDe({
  posicion: { x: 50, y: 50 }, almacen: { cuero: { cantidad: 99 }, madera: { cantidad: 99 } } as never, edificios: [edificio('granja'), edificio('armeria')], poblacion: { pesants: 40, artesanos: 9, nobleza: 0 },
  manoDeObra: { ratioPesants, ratioArtesanos, requeridosPesants: 60, requeridosPueblos: 20, requeridosArtesanos: 12 }, ...x,
});
const talleres = (...x: Parameters<typeof contexto>): string => texto(htmlTalleres(contexto(...x)).html);

describe('la mano de obra de la plaza', () => {
  test('campesinos (con la parte de los pueblos) y artesanos: los que hay, los que hacen falta y a cuánto rinden', () => {
    const t = talleres(2 / 3, 0.75);
    expect(t).toContain('Campesinos Hay 40 y hacen falta 60, 20 en los pueblos. 66 %');
    expect(t).toContain('Artesanos Hay 9 y hacen falta 12. 75 %');
    expect(talleres(1, 1)).toMatch(/Campesinos .* Sobran Artesanos .* Sobran/);
  });

  test('sin talleres que pidan artesanos no salen, y sin el dato no sale nadie', () => {
    const t = talleres(1, 1, { manoDeObra: { ratioPesants: 1, ratioArtesanos: 1, requeridosPesants: 60, requeridosPueblos: 0, requeridosArtesanos: 0 } });
    expect(t).toContain('Campesinos');
    expect(t).not.toContain('Artesanos');
    expect(talleres(1, 1, { manoDeObra: undefined })).not.toContain('hacen falta');
  });

  test('un edificio a medias dice lo que haría con todos: la granja con lo que manda el motor (tierra y fertilidad), no con la base del catálogo', () => {
    const t = talleres(0.5, 0.25, { extraccionConTodos: { trigo: 4.6 } });
    expect(t).toMatch(/Granja 2,3 por minuto Con todos los brazos haría 4,6/);
    expect(t).toMatch(/Armería .* Con todos los brazos haría/);
    expect(talleres(1, 1)).not.toContain('Con todos los brazos');
  });

  test('un pueblo, lo que saca de lo que sacaría con todos', () => {
    const x = { id: 'pueblo-1', tipo: 'minaCobre', madreId: 'as-1', propio: true, posicion: { x: 55, y: 50 }, almacen: {}, capacidad: 1000, produccion: { cobre: 2 } } as unknown as PuebloDeMapa;
    expect(texto(fichaDePueblo(contexto(0.5, 1), x))).toContain('2 de 4 por minuto');
    expect(texto(fichaDePueblo(contexto(1, 1), x))).toMatch(/ 2 por minuto/);
  });
});
