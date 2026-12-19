// La ficha pequeña del edificio (`htmlFicha`): un taller con varias recetas enseña «Cambiar receta» y el bloque de mejora; sin cumplir un requisito, el
// bloque sale apagado y sin botón. Con los datos de juego de verdad (`pruebas/plaza/datos.json`).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento, Edificio } from '../src/tiposDominio';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlFicha } = await import('../src/ui/vistaCiudad');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

const esc = (s: string): string => s;
const edificio = (id: string, tipo: string, nivelInterno: number): Edificio => ({ id, tipo, estado: 'activo', nivelInterno, posicion: { x: 0, y: 0 } }) as Edificio;
const plaza = (nivel: number, edificios: Edificio[]): Asentamiento =>
  ({ id: 'as-1', faccionId: 'f-1', nivel, nivelActual: nivel, posicion: { x: 50, y: 50 }, cargos: { gobernadorId: 'h' }, almacen: { madera: { cantidad: 9000 }, piedra: { cantidad: 9000 } }, edificios }) as unknown as Asentamiento;
const proy = { heroeId: 'h', asentamientos: [], produccionDeAsentamiento: [] } as unknown as ProyeccionJugador;

describe('la ficha del edificio', () => {
  test('un taller con varias recetas y cargo enseña «Cambiar receta» y, si puede subir, el botón de mejorar', () => {
    const f = edificio('f1', 'fundicion', 2);
    const html = htmlFicha(proy, plaza(5, [f]), f, esc);
    expect(html).toContain('Cambiar receta');
    expect(html).toContain('ficha-mejora');
    expect(html).toContain('data-ficha-mejorar="f1"');
  });

  test('con un requisito sin cumplir, el bloque sale apagado y sin botón', () => {
    const ar = edificio('a1', 'armeria', 1); // el nivel 2 pide una fundición de nivel 2
    const html = htmlFicha(proy, plaza(5, [ar]), ar, esc);
    expect(html).toContain('ficha-mejora apagada');
    expect(html).toContain('class="falta"');
    expect(html).not.toContain('data-ficha-mejorar');
  });
});
