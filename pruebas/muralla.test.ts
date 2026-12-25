// Defensa › Muralla (`htmlMuralla`): lo que se dice de un anillo y lo que se puede mandar.
import { describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { RectanguloLocal, Recinto } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlMuralla, puertasDe } = await import('../src/ui/panelMuralla');
await new Promise<void>((listo) => { if (bloqueDeDatos('MURALLA', listo)) listo(); });

/** Un anillo de 6×6 celdas, con las de `puertas` («col,row») como puerta. */
const anillo = (puertas: string[], x: Partial<Recinto> = {}): Recinto => {
  const celdas = Array.from({ length: 36 }, (_, i) => ({ col: i % 6, row: Math.floor(i / 6) })).filter(({ col, row }) => [0, 5].includes(col) || [0, 5].includes(row));
  return { id: 'r1', nivel: 1, celdas: celdas.map((c) => ({ ...c, clase: puertas.includes(`${c.col},${c.row}`) ? 'puerta' : 'muro' })), avance: celdas.length, ...x };
};

describe('la muralla', () => {
  test('las celdas de puerta que se tocan son una sola puerta', () => {
    expect(puertasDe(anillo([]))).toBe(0);
    expect(puertasDe(anillo(['2,0', '3,0']))).toBe(1);
    expect(puertasDe(anillo(['3,0', '2,0', '0,2', '4,5']))).toBe(3);
  });

  test('cerrada, se puede cambiar por la siguiente; sin cargo o tomada no se manda nada', () => {
    const plaza = { nivel: 5, nivelActual: 5, recintos: [anillo(['2,0', '3,0'])] };
    const html = htmlMuralla(contextoDe(plaza)).html;
    expect(texto(html)).toContain('1 puerta');
    expect(html).toContain('data-cambiar-muro="r1"');
    expect(htmlMuralla(contextoDe(plaza, {}, { cargo: null })).html).not.toMatch(/data-(cambiar-muro|trazar|dejar-muro)/);
  });

  test('a falta de un tramo sigue en obra, y sin empezar no hay nada en pie', () => {
    const con = (avance: number): string => htmlMuralla(contextoDe({ nivel: 5, nivelActual: 5, recintos: [anillo(['2,0'], { avance })] })).html;
    expect(texto(con(19))).toContain('Se está levantando');
    expect(con(19)).not.toContain('data-cambiar-muro');
    expect(con(19).match(/stroke="#ffd23f"/g)).toHaveLength(1);
    expect(con(0).match(/stroke-dasharray/g)).toHaveLength(19);
    expect(texto(con(20))).toContain('Cerrada');
  });

  test('es una sola, que se amplía: mientras crece se miran la de ahora y la ampliada, y no se manda otra obra', () => {
    const html = htmlMuralla(contextoDe({ nivel: 5, nivelActual: 5, recintos: [anillo(['2,0']), anillo(['3,0'], { id: 'r2', avance: 7 })] })).html;
    expect(texto(html)).toMatch(/La de ahora.*La ampliada/);
    expect(texto(html)).toContain('Abandonar la ampliación');
    expect(html).not.toMatch(/data-(cambiar-muro|trazar)/);
  });

  test('donde la cierra el río, el dibujo lo enseña', () => {
    const con = (agua: RectanguloLocal[]): string => htmlMuralla(contextoDe({ recintos: [anillo(['2,0'])] }, { trazadoPorAsentamiento: { 'as-1': { calles: [], caminos: [], huellas: {}, agua, murallas: [], celda: 3 } } })).html;
    expect(con([{ x: 18, y: 0, ancho: 9, alto: 18 }])).toContain('clip-path="url(#suelo-muralla)"');
    expect(con([])).not.toContain('clip-path');
  });

  test('se amplía con seis edificios fuera, y nunca por una peor que la que hay', () => {
    const con = (fuera: number): string => {
      const casas = Array.from({ length: fuera }, (_, i) => ({ id: `c${i}`, tipo: 'vivienda' })), sitio = (col: number, row: number) => ({ x: col * 3, y: row * 3, ancho: 3, alto: 3 });
      const huellas = { cu: sitio(2, 2), ...Object.fromEntries(casas.map((c, i) => [c.id, sitio(8 + i, 0)])) };
      const plaza = { nivel: 5, nivelActual: 5, recintos: [anillo(['2,0'], { nivel: 2 })], edificios: [{ id: 'cu', tipo: 'centroUrbano' }, ...casas] as never };
      return htmlMuralla(contextoDe(plaza, { trazadoPorAsentamiento: { 'as-1': { calles: [], caminos: [], huellas, murallas: [], celda: 3 } } })).html;
    };
    expect(texto(con(5))).toContain('Ahora hay 5');
    expect(con(5)).not.toContain('data-trazar');
    expect([...con(6).matchAll(/data-trazar="(\d)"/g)].map((m) => m[1])).toEqual(['2', '3']);
  });
});
