// La malla del relieve de una aldea de mina (`batalla/campo/mina.ts`) en su visita: la roca, la explanada de la mina y sus rampas, en ul
// (x = u, z = v), de corrido sobre el suelo de la aldea. Solo donde se alza algo; el llano es el suelo de siempre. En la batalla el relieve va
// en el campo, y se pinta con los mismos colores (`coloresDeRelieve`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLOR } from './config';
import type { RelieveDeAldea } from './estado';
import { caraDelMacizo, sueloSinRoca } from './macizo';
import { mezclar } from './piezas';

/** Cada cuánto (ul) va un vértice (1,1 m): los muros de roca salen casi a plomo y las rampas, lisas. */
const PASO = 0.25;

/** El color de cada clase del relieve (el llano, la explanada, la rampa y la roca): la explanada, del de la escombrera de su mina. */
export const coloresDeRelieve = (escombrera: number) => [COLOR.tierra, mezclar(escombrera, COLOR.tierra, 0.5), COLOR.tierra, COLOR.roca];

/** La malla del relieve `r`: la roca, de roca; la explanada, del color de la escombrera de su mina; las rampas y el pie de los muros, de tierra.
 * En la de mina (con `muros`), la roca es la de `macizo.ts` y aquí va solo el suelo. */
export function mallaDeRelieve(r: RelieveDeAldea, escombrera: number): THREE.Mesh {
  const [u0, v0, u1, v1] = r.caja.map((q, i) => q + (i < 2 ? -1 : 1));
  const nu = Math.ceil((u1! - u0!) / PASO) + 1, nv = Math.ceil((v1! - v0!) / PASO) + 1;
  const pos = new Float32Array(nu * nv * 3), col = new Float32Array(nu * nv * 3), alzado = new Uint8Array(nu * nv), c = new THREE.Color();
  const colores = coloresDeRelieve(escombrera), { muros } = r, altura = muros ? (u: number, v: number) => sueloSinRoca(r, u, v) : r.altura;
  for (let j = 0, k = 0; j < nv; j++) for (let i = 0; i < nu; i++, k++) {
    const u = u0! + i * PASO, v = v0! + j * PASO;
    const alto = altura(u, v), clase = r.clase(u, v), t = r.tinte?.(u, v);
    alzado[k] = alto > 0.01 ? 1 : 0;
    pos.set([u, alto, v], k * 3);
    c.setHex(t ? mezclar(r.ladera ?? colores[0]!, t[0], t[1]) : colores[muros && clase === 3 ? 1 : clase]!, THREE.SRGBColorSpace).toArray(col, k * 3);
  }
  // los cuadros con algún vértice alzado
  const indices: number[] = [];
  for (let j = 0; j + 1 < nv; j++) for (let i = 0; i + 1 < nu; i++) {
    const a = j * nu + i, b = a + 1, d = a + nu, e = d + 1;
    if (alzado[a]! | alzado[b]! | alzado[d]! | alzado[e]!) indices.push(a, d, b, b, d, e);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(indices);
  if (muros) g = mergeGeometries([g.toNonIndexed(), caraDelMacizo({ ...r, muros })])!;
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}
