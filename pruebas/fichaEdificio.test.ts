// La carta de un edificio (`htmlCarta`): lo que se le puede mandar y lo que le falta para subir. Con los datos de juego de verdad (`pruebas/plaza/datos.json`).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Asentamiento, Edificio } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlCarta } = await import('../src/ui/cartaEdificio');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

const edificio = (tipo: string, nivelInterno: number, x: Partial<Edificio> = {}): Edificio => ({ id: tipo, tipo, estado: 'activo', nivelInterno, posicion: { x: 0, y: 0 }, ...x }) as Edificio;
const RICA = Object.fromEntries(['madera', 'piedra', 'oro', 'cobre', 'estano', 'lingoteCobre', 'lingoteBronce'].map((r) => [r, { cantidad: 9000, capacidad: 9000 }]));
const carta = (e: Edificio, a: Partial<Asentamiento> = {}, x: Parameters<typeof contextoDe>[2] = {}): string => htmlCarta(contextoDe({ nivel: 5, edificios: [e], almacen: RICA as never, ...a }, {}, x), e, false);

describe('la carta de un edificio', () => {
  test('un taller con varias recetas y cargo deja cambiar la receta y, si puede subir, mejorar', () => {
    const html = carta(edificio('fundicion', 2));
    expect(html).toContain('data-cambiar-receta');
    expect(html).toMatch(/data-carta-mejorar[^>]*>/);
    expect(html).not.toMatch(/data-carta-mejorar[^>]* disabled/);
  });

  test('con un requisito sin cumplir, lo dice y el botón sale apagado', () => {
    const html = carta(edificio('armeria', 1)); // el nivel 2 pide una fundición de nivel 2
    expect(texto(html)).toContain('Fundición de nivel II');
    expect(html).toMatch(/data-carta-mejorar[^>]* disabled/);
  });

  test('sin cargo, o con la plaza tomada, no se manda nada', () => {
    expect(carta(edificio('fundicion', 2), {}, { cargo: null })).not.toMatch(/data-(carta-mejorar|cambiar-receta)/);
    expect(carta(edificio('centroUrbano', 1), { tomada: { desde: 0 } as never }, { cargo: null })).not.toContain('data-carta-subir');
  });

  test('en obra se puede dejar, y en la cola, quitar', () => {
    expect(carta(edificio('fundicion', 2, { mejora: { nivelObjetivo: 3, completaEn: Date.now() + 60_000 } } as never))).toContain('data-carta-dejar');
    expect(carta(edificio('horno', 1, { estado: 'en_cola' }))).toContain('data-carta-quitar');
  });
});
