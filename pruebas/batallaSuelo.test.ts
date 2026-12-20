// Los triángulos del suelo de la batalla (`indicesDelSuelo` de src/batalla/vistaCampo.ts): basto fuera del área jugable, sin rendijas.
import { expect, test, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { indicesDelSuelo } = await import('../src/batalla/vistaCampo');

// cada arista interior, en dos triángulos; las del borde de la rejilla, en uno. Una rendija (un vértice en medio de la arista del vecino)
// deja aristas sueltas por dentro
function aristasSueltas(n: number, idx: Uint32Array): number {
  const cuenta = new Map<string, number>();
  for (let t = 0; t < idx.length; t += 3) for (const [a, b] of [[idx[t]!, idx[t + 1]!], [idx[t + 1]!, idx[t + 2]!], [idx[t + 2]!, idx[t]!]]) {
    const k = a < b ? `${a},${b}` : `${b},${a}`;
    cuenta.set(k, (cuenta.get(k) ?? 0) + 1);
  }
  const borde = (v: number) => v % n === 0 || v % n === n - 1 || v < n || v >= n * (n - 1);
  return [...cuenta].filter(([k, c]) => { const [a, b] = k.split(',').map(Number) as [number, number]; return c !== 2 && !(c === 1 && borde(a) && borde(b)); }).length;
}

// todos de cara arriba (como los de las celdas: normal hacia +y), con x = i y z = j
function deCaraArriba(n: number, idx: Uint32Array): boolean {
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]!, idx[t + 1]!, idx[t + 2]!].map((v) => [v % n, Math.floor(v / n)] as const);
    if ((b![1] - a![1]) * (c![0] - a![0]) - (b![0] - a![0]) * (c![1] - a![1]) <= 0) return false;
  }
  return true;
}

test('fino solo en el centro: sin rendijas, de cara arriba y con muchos menos triángulos', () => {
  const n = 103; // 102 celdas: no cabe un número entero de trozos de 4, lo que sobra va fino
  const centro = (i: number, j: number) => Math.abs(i - 50) < 20 && Math.abs(j - 50) < 20;
  const todo = indicesDelSuelo(n, 1, centro), basto = indicesDelSuelo(n, 4, centro);
  expect(todo.length / 3).toBe(102 * 102 * 2);
  expect(aristasSueltas(n, todo)).toBe(0);
  expect(aristasSueltas(n, basto)).toBe(0);
  expect(deCaraArriba(n, basto)).toBe(true);
  expect(basto.length).toBeLessThan(todo.length * 0.4);
  // el centro, igual: el primer triángulo de cada celda, con sus mismos vértices
  const tris = new Set(Array.from({ length: basto.length / 3 }, (_, t) => [...basto.slice(t * 3, t * 3 + 3)].sort((a, b) => a - b).join()));
  for (let j = 31; j < 70; j++) for (let i = 31; i < 70; i++) expect(tris.has([j * n + i, j * n + i + 1, (j + 1) * n + i].sort((a, b) => a - b).join())).toBe(true);
});
