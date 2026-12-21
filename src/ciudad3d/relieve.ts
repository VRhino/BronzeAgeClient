// La malla del relieve de una aldea de mina (`batalla/campo/mina.ts`), la misma en la batalla y en la visita: la roca, la explanada de la mina
// y sus rampas, en ul (x = u, z = v), de corrido sobre el suelo de la aldea. Solo donde se alza algo; el llano es el suelo de siempre.
import * as THREE from 'three';
import { COLOR } from './config';
import type { RelieveDeAldea } from './estado';
import { mezclar } from './piezas';

/** Cada cuánto (ul) va un vértice: los muros de roca, a escalón de una celda, salen casi a plomo. */
const PASO = 0.5;

/** La malla del relieve `r`: la roca, de roca; la explanada, del color de la escombrera de su mina; las rampas y el pie de los muros, de tierra.
 * `alto`, la altura (ul) de cada vértice: sin ella, la del relieve (la visita); en la batalla, la del campo, que ya la lleva. */
export function mallaDeRelieve(r: RelieveDeAldea, escombrera: number, alto = (u: number, v: number) => r.altura(u, v)): THREE.Mesh {
  const [u0, v0, u1, v1] = r.caja.map((q, i) => q + (i < 2 ? -1 : 1));
  const nu = Math.ceil((u1! - u0!) / PASO) + 1, nv = Math.ceil((v1! - v0!) / PASO) + 1;
  const pos = new Float32Array(nu * nv * 3), col = new Float32Array(nu * nv * 3), alzado = new Uint8Array(nu * nv), c = new THREE.Color();
  const colores = [COLOR.tierra, mezclar(escombrera, COLOR.tierra, 0.5), COLOR.tierra, COLOR.roca];
  for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++, k++) {
    const u = u0! + i * PASO, v = v0! + j * PASO;
    alzado[k] = r.altura(u, v) > 0.01 ? 1 : 0;
    pos.set([u, alto(u, v), v], k * 3);
    c.setHex(colores[r.clase(u, v)]!, THREE.SRGBColorSpace).toArray(col, k * 3);
  }
  // los cuadros con algún vértice alzado
  const indices: number[] = [];
  for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
    const a = j * nu + i, b = a + 1, d = a + nu, e = d + 1;
    if (alzado[a]! | alzado[b]! | alzado[d]! | alzado[e]!) indices.push(a, d, b, b, d, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}
