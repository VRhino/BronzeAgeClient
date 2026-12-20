import { describe, expect, test, vi } from 'vitest';

// el campo natural, de mentira: solo se cuenta cuántas veces se genera
const generados = vi.hoisted(() => ({ n: 0 }));
vi.mock('../src/batalla/campo/generador', async (original) => ({
  ...(await original<typeof import('../src/batalla/campo/generador')>()),
  recortar: () => ({ centro: { x: 0, y: 0 } }),
  generarCampo: () => { generados.n++; return { escala: 1, alturas: new Float32Array(4) }; },
}));

const { campoNatural, enSerie } = await import('../src/ciudad3d/aplanado');

describe('el terreno de alrededor al construir', () => {
  test('un edificio nuevo no rehace el campo natural mientras lo construido quepa en él; salirse de él, sí', () => {
    const mundo = {} as never, sitio = { x: 10, y: 20 };
    campoNatural(mundo, sitio, 300);
    campoNatural(mundo, sitio, 310);
    campoNatural(mundo, sitio, 200);
    expect(generados.n).toBe(1);
    campoNatural(mundo, sitio, 600);
    expect(generados.n).toBe(2);
    campoNatural(mundo, { x: 11, y: 20 }, 200);
    expect(generados.n).toBe(3);
  });

  test('seis cambios seguidos: el primero se pinta y, al acabar, los otros cinco de una vez (el último)', async () => {
    const hechos: number[] = [];
    let acabar = () => {};
    const pedir = enSerie((e: number) => { hechos.push(e); return new Promise<void>((listo) => { acabar = listo; }); });
    for (let e = 1; e <= 6; e++) pedir(e);
    expect(hechos).toEqual([1]);
    acabar();
    await vi.waitFor(() => expect(hechos).toEqual([1, 6]));
    acabar();
    await Promise.resolve();
    expect(hechos).toEqual([1, 6]);
  });
});
