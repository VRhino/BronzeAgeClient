// Un pueblo o una avanzada por dentro: qué ventanas hay en cada caso y qué órdenes salen de ellas.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Estructura } from '../src/ui/incidentes';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { cablearGuardia, cablearSuAlmacen, htmlBarraDeFuera, htmlBlasonDeFuera, htmlGuardia, htmlLugar, htmlSuAlmacen, ventanaDePieza, ventanasDeFuera } = await import('../src/ui/lugarDeFuera');

beforeAll(async () => {
  for (const b of ['PUEBLOS_EXTRACTORES', 'AVANZADA', 'LOGISTICA']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const escuadra = (id: string) => ({ id, tropaId: 'honderos', cantidad: 20, nivel: 1, costeLiderazgo: 60, contenedor: { tipo: 'ejercito', ejercitoId: 'ej-1' } });
const mina = (x: object = {}) => ({ id: 'pu-1', tipo: 'minaCobre', madreId: 'as-1', propio: true, posicion: { x: 0, y: 0 }, nivelAldea: 1, almacen: { cobre: 300 }, capacidad: 1000, guarnicionJugadoresIds: [], ...x });
const fuerte = (x: object = {}) => ({ id: 'av-1', madreId: 'as-1', propia: true, etapa: 2, enRuinas: false, posicion: { x: 0, y: 0 }, almacen: { trigo: 200 }, capacidad: { trigo: 500 }, guarnicionJugadoresIds: [], ...x });
/** Estás dentro de `x` con tu columna y una escuadra; `heroe` cambia algo de tu héroe. */
const dentro = (x: object, heroe: object = {}) => {
  const lugar = x as Estructura, pueblo = 'tipo' in x, col = { id: 'ej-1', tipo: 'personal', liderId: 'h', estado: 'estacionado', participantes: [{ heroeId: 'h', unidoEn: 0 }], escuadronIds: ['s-1'], posicionActual: { x: 0, y: 0 }, ruta: [], suministro: {}, dentroDe: pueblo ? { tipo: 'pueblo', id: 'pu-1' } : { tipo: 'avanzada', id: 'av-1' } };
  const b = botones(), c = contextoDe({}, { [pueblo ? 'pueblos' : 'avanzadas']: [x], ejercitos: [col], heroe: { viveres: 5, escuadrones: [escuadra('s-1')], ubicacion: { tipo: 'columna', ejercitoId: 'ej-1' }, ...heroe } } as never);
  return { ...c, lugar, cuerpo: b.cuerpo, tocar: b.tocar };
};
const ventanas = (x: object): string[] => { const c = dentro(x); return ventanasDeFuera(c.proyeccion, c.lugar).map(([id]) => id); };

describe('qué se puede abrir por dentro', () => {
  test('en un pueblo tuyo, todo; ocupado, sin guarnición; de visita, solo el pueblo', () => {
    expect(ventanas(mina())).toEqual(['base', 'defensa', 'carro', 'almacen']);
    expect(ventanas(mina({ incidente: { tipo: 'ocupacion', gravedad: 1 } }))).not.toContain('defensa');
    expect(ventanas(mina({ propio: false }))).toEqual(['base']);
  });
  test('una avanzada no tiene carro; en ruinas no guarda nada, y de visita solo se mira', () => {
    expect(ventanas(fuerte())).toEqual(['base', 'defensa', 'almacen']);
    expect(ventanas(fuerte({ enRuinas: true }))).toEqual(['base']);
    expect(ventanas(fuerte({ propia: false }))).toEqual(['base']);
  });
  test('tocar su almacén o su barracón abre su ventana, y si no la hay, la del lugar', () => {
    const c = dentro(fuerte()), visita = dentro(fuerte({ propia: false }));
    expect(['granero', 'barracon', 'torre'].map((t) => ventanaDePieza(c.proyeccion, c.lugar, t))).toEqual(['almacen', 'defensa', 'base']);
    expect(ventanaDePieza(visita.proyeccion, visita.lugar, 'granero')).toBe('base');
  });
});

describe('lo que se lee', () => {
  test('el blasón dice qué es, de quién y si es de tu Facción', () => {
    const c = dentro(mina()), v = dentro(fuerte({ propia: false, enRuinas: true }));
    expect(texto(htmlBlasonDeFuera(c.proyeccion, c.lugar))).toMatch(/^I Mina de cobre De Micenas De tu Facción/);
    for (const [nombre, dice] of [['Mina de cobre', 'I Mina de cobre De Micenas'], ['Opis', 'I Opis Mina de cobre de Micenas']] as const) {
      const n = dentro(mina({ nombre }));
      expect(texto(htmlBlasonDeFuera(n.proyeccion, n.lugar))).toContain(dice);
    }
    expect(texto(htmlBlasonDeFuera(v.proyeccion, v.lugar))).toMatch(/En ruinas, de Micenas Estás de visita/);
  });
  test('la barra, lo guardado; de visita, nada', () => {
    const c = dentro(mina()), v = dentro(mina({ propio: false }));
    expect(texto(htmlBarraDeFuera(c.proyeccion, c.lugar))).toMatch(/300/);
    expect(htmlBarraDeFuera(v.proyeccion, v.lugar)).toBe('');
  });
  test('la ventana del lugar dice quién está dentro contigo', () => {
    expect(texto(htmlLugar(dentro(mina())).html)).toContain('Dentro, contigo');
    const suya = { mercenarioId: 'm-1', orden: { tipo: 'unirse', objetivo: { campo: 'heroeId', id: 'h' } }, ubicacion: { tipo: 'avanzada', avanzadaId: 'av-1' }, escuadras: [] };
    expect(texto(htmlLugar(dentro(fuerte(), { sequito: [suya], ubicacion: suya.ubicacion })).html)).toMatch(/Tú 20 hombres .*m-1/);
  });
});

describe('la guarnición y el almacén, desde dentro', () => {
  test('dejar tropa en el pueblo y en la avanzada', async () => {
    for (const [x, orden, params] of [[mina(), 'guarnecerPueblo', { puebloId: 'pu-1', escuadronIds: ['s-1'] }], [fuerte(), 'guarnecerAvanzada', { heroeId: 'h', avanzadaId: 'av-1', escuadronIds: ['s-1'] }]] as const) {
      const c = dentro(x);
      expect(htmlGuardia(c).html).toContain('data-dejar="s-1"');
      cablearGuardia(c);
      await c.tocar('data-dejar', 's-1');
      expect(c.ejecutar).toHaveBeenCalledWith(orden, params);
    }
  });
  test('quien no vive en la plaza de la avanzada no deja tropa en ella', () => {
    expect(htmlGuardia(dentro(fuerte(), { residenciaId: 'as-9' })).html).not.toContain('data-dejar');
  });
  test('del trigo del fuerte se llenan los víveres', async () => {
    const c = dentro(fuerte());
    expect(htmlSuAlmacen(c).html).toContain('data-llenar');
    cablearSuAlmacen(c);
    await c.tocar('data-llenar');
    expect(c.ejecutar).toHaveBeenCalledWith('repostar', { heroeId: 'h', lugarId: 'av-1' });
  });
});
