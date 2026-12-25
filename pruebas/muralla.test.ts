// Defensa › Muralla (`htmlMuralla`): lo que se dice de un anillo y lo que se puede mandar.
import { describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Recinto } from '../src/tiposDominio';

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
});
