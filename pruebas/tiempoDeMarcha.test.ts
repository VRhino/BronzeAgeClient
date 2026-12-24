import { test, expect, vi } from 'vitest';
const nodos: any[] = [], aristas: any[] = [];
for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) nodos.push({ id: y * 50 + x, posicion: { x: BigInt(x * 4000), y: BigInt(y * 4000) } });
for (let y = 0; y < 50; y++) for (let x = 0; x < 50; x++) {
  if (x < 49) aristas.push({ a: y * 50 + x, b: y * 50 + x + 1, costeMilesimas: x >= 20 && x < 25 && y < 45 ? 3500 : 1000, vado: false });
  if (y < 49) aristas.push({ a: y * 50 + x, b: (y + 1) * 50 + x, costeMilesimas: 1000, vado: false });
  if (x === y && x < 49) aristas.push({ a: y * 50 + x, b: (y + 1) * 50 + x + 1, costeMilesimas: 1414, vado: false }); // el coste ya cuenta que la diagonal es más larga
}
vi.mock('../src/apiCliente', () => ({ grafoDeNavegacion: () => ({ nodos, aristas, espaciadoMin: 4000 }), bloqueDeDatos: (b: string) => (b === 'COSTE_MOVIMIENTO' ? { factorCamino: 0.5 } : null), tropasReclutables: () => [] }));
// Una rejilla de 50 × 50 nodos cada 4 u con una franja cara (×3,5) de 20 u de ancho que corta casi todo el mapa: cruzarla sale más barato que rodearla.
test('el tiempo hasta un punto sigue el camino más barato del grafo a la velocidad del héroe solo (66)', async () => {
  const { minutosHasta } = await import('../src/mundo/tiempoDeMarcha');
  const p: any = { heroe: { escuadrones: [] }, heroeId: 'h', heroesVisibles: [], caravanas: [], caminos: [] };
  const c: any = { escuadronIds: [], participantes: [{ heroeId: 'h' }], posicionActual: { x: 0, y: 0 } };
  const m = minutosHasta(p, c, { x: 196, y: 0 });
  expect(m).toBeCloseTo((196 + 20 * 2.5) / 66, 3);
});

test('una diagonal cuesta lo que dice el grafo, y por lo que ya es camino se tarda la mitad', async () => {
  const { caminoSabido } = await import('../src/mundo/tiempoDeMarcha');
  const a = { x: 0, y: 0 }, b = { x: 80, y: 80 }, camino = (hasta: number): any => [{ id: 'k', escalon: 0, puntos: Array.from({ length: hasta + 1 }, (_, i) => ({ x: i * 4, y: i * 4 })) }];
  expect(caminoSabido(a, b, [])!.coste).toBeCloseTo(20 * 4 * 1.414, 2);
  expect(caminoSabido(a, b, [])!.hecho).toBeCloseTo(10 * 4 * 1.414, 2);
  expect(caminoSabido(a, b, camino(10))!.coste).toBeCloseTo(15 * 4 * 1.414, 2); // media ruta hecha
  expect(caminoSabido(b, a, camino(20))!.coste).toBeCloseTo(10 * 4 * 1.414, 2);
});
