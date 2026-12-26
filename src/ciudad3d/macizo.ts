// La roca de las aldeas de mina y de cantera (`batalla/campo/mina.ts`), en su visita y en su batalla: una cáscara de caras planas e
// irregulares, como la roca de los bandidos (`batalla/decorados.ts`), en ul (x = u, z = v). Solo dibujo: por dónde se pasa lo dicen los muros del
// relieve, y el contorno, la altura y la explanada son los suyos.
import * as THREE from 'three';
import { EXPLANADA, ROCA } from '../batalla/campo/mina';
import { canto, tonoDeRoca } from '../batalla/decorados';
import { azar, manchas } from '../mundo3d/ruido';
import { COLOR } from './config';
import type { RelieveDeAldea } from './estado';

type V = [number, number, number];
/** Un punto del borde de la roca o de la explanada: dónde está, hacia dónde cae, los que le siguen (con la roca a la izquierda), los de al
 * lado y si no se mueve al suavizar. */
interface Borde { i: number; j: number; x: number; z: number; nx: number; nz: number; sigue: string[]; junto: string[]; fijo: boolean }

/** Cada cuánto (ul) va un punto de la roca (4,4 m): lo que mide una cara. */
const PASO = 1;
/** Cuánto entra bajo la roca el suelo de al lado, y cuánto antes del borde de la explanada baja el suelo (lo tapa su canto), en ul. */
const BAJO = 1.5, FILO = 0.5;
/** Las hiladas de caras de una pared. */
const HILADAS = 4;

const az = (x: number, z: number, k: number) => azar(Math.round(x * 13), Math.round(z * 17), k);
const llave = (i: number, j: number) => `${i},${j}`;
const ALREDEDOR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;

/** Si (u, v) está en la roca, la explanada o las rampas de `r`, o a menos de una celda de ellas: ahí no hay árboles. */
export const enElRelieve = (r: RelieveDeAldea, u: number, v: number): boolean =>
  [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => r.clase(u + a!, v + b!) > 0);

/** El suelo sin la roca: bajo ella sigue el de al lado, y junto al borde de la explanada baja al de fuera. Lo demás, el relieve. */
export function sueloSinRoca(r: RelieveDeAldea, u: number, v: number): number {
  const aqui = r.altura(u, v);
  if (r.clase(u, v) === 3) {
    const d = ALREDEDOR.some(([a, b]) => r.clase(u + a * BAJO, v + b * BAJO) === 0) ? FILO : BAJO;
    return Math.max(0, ...ALREDEDOR.map(([a, b]) => (r.clase(u + a * d, v + b * d) === 3 ? 0 : r.altura(u + a * d, v + b * d))));
  }
  if (r.clase(u, v) !== 1) return aqui;
  return Math.min(aqui, ...ALREDEDOR.map(([a, b]) => (r.clase(u + a * FILO, v + b * FILO) === 0 ? r.altura(u + a * FILO, v + b * FILO) : aqui)));
}

/** Las caras de la roca y del canto de la explanada del relieve `r`, sin índice y con su color. */
export function caraDelMacizo(r: RelieveDeAldea & { muros: readonly [number, number, number, number][] }): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const cara = (a: V, b: V, c: V) => {
    const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    pos.push(...a, ...b, ...c);
    const t = tonoDeRoca(n.y, az(a[0] + b[0], a[2] + c[2], 34));
    for (let k = 0; k < 3; k++) col.push(t.r, t.g, t.b);
  };
  /** Un cuadro de cuatro puntos seguidos (a izquierdas, visto desde fuera), partido por una diagonal al azar. */
  const cuadro = (a: V, b: V, c: V, d: V) => {
    if (az(a[0] + c[0], a[1] + a[2] + c[2], 35) < 0.5) { cara(a, b, c); cara(a, c, d); } else { cara(a, b, d); cara(b, c, d); }
  };
  const suelta = (radio: number, x: number, y: number, z: number, k: number) => {
    const g = canto(radio * 1.3, radio, radio * 1.1, k).translate(x, y, z), c = new THREE.Color([COLOR.roca, COLOR.piedra, COLOR.piedraOscura][k % 3]!);
    pos.push(...(g.getAttribute('position').array as Float32Array));
    for (let i = g.getAttribute('position').count; i > 0; i--) col.push(c.r, c.g, c.b);
  };

  const roca = pared(r, 3), filo = pared(r, 1), juntas = [...filo].filter(([k]) => roca.has(k)).map(([, q]) => q);
  for (const q of roca.values()) {
    // sobre la explanada (las bocaminas y los frentes de corte van contra la pared) y donde ella toca la roca, casi en su sitio
    const junta = juntas.some((f) => Math.hypot(f.i - q.i, f.j - q.j) * PASO < 2.5), encima = r.clase(q.x + q.nx * 0.5, q.z + q.nz * 0.5) === 1;
    q.fijo = junta;
    mover(q, 0.1 - (junta ? 0 : encima ? 0.3 : 0.9) * manchas(q.x, q.z, 5, 11));
  }
  suavizar(roca);
  for (const [k, q] of filo) {
    const f = roca.get(k);
    if (f) { q.x = f.x - f.nx * 0.8; q.z = f.z - f.nz * 0.8; q.fijo = true; } else mover(q, 0.05 + 0.2 * az(q.x, q.z, 12)); // su punta se mete en la roca
  }
  suavizar(filo);

  // las paredes de la roca, de abajo (bajo tierra) arriba, recostadas y con cada hilada algo dentro o fuera
  const columna = new Map([...roca].map(([k, q]): [string, V[]] => {
    const recuesta = 0.4 + 0.5 * az(q.x, q.z, 13), cima = ROCA - 0.3 - 0.9 * az(q.x, q.z, 14);
    return [k, Array.from({ length: HILADAS + 1 }, (_, h) => {
      const f = h / HILADAS, d = 0.05 - recuesta * f + (h % HILADAS ? (az(q.x, q.z, 15 + h) - 0.5) * 0.6 : 0), l = h % HILADAS ? (az(q.x, q.z, 25 + h) - 0.5) * 0.5 : 0;
      return [q.x + q.nx * d - q.nz * l, -0.4 + (cima + 0.4) * f + (h % HILADAS ? (az(q.x, q.z, 45 + h) - 0.5) * 0.6 : 0), q.z + q.nz * d + q.nx * l];
    })];
  }));
  for (const [k, q] of roca) {
    for (const s of q.sigue) {
      const a = columna.get(k)!, b = columna.get(s)!;
      for (let h = 0; h < HILADAS; h++) cuadro(a[h]!, b[h]!, b[h + 1]!, a[h + 1]!);
    }
    // piedras al pie, donde se ven
    if (az(q.x, q.z, 38) < 0.4) { const x = q.x + q.nx * 0.45, z = q.z + q.nz * 0.45; if (r.clase(x, z) < 2) suelta(0.08 + 0.16 * az(q.x, q.z, 39), x, r.altura(x, z), z, Math.floor(az(q.x, q.z, 40) * 99)); }
  }

  // la cima: los puntos de dentro siguen a su borde, cada vez menos, y suben desde él con lomos y picos
  const bordes = [...roca].map(([k, q]) => ({ x: q.i * PASO, z: q.j * PASO, arriba: columna.get(k)![HILADAS]! })), cima = new Map<string, V>();
  const puntoDeCima = (i: number, j: number): V => {
    const k = llave(i, j), ya = cima.get(k);
    if (ya) return ya;
    const x = i * PASO, z = j * PASO;
    let d = Infinity, peso = 0, dx = 0, dz = 0;
    for (const b of bordes) {
      const e = Math.hypot(b.x - x, b.z - z), w = 1 / (e * e + 0.01);
      d = Math.min(d, e); peso += w; dx += (b.arriba[0] - b.x) * w; dz += (b.arriba[2] - b.z) * w;
    }
    const f = Math.max(0, 1 - d / 3) / peso, sube = Math.min(1, d / 2.5);
    const p: V = d < 0.01 ? columna.get(k)![HILADAS]! : [
      x + dx * f + (az(x, z, 31) - 0.5) * 0.6 * sube, ROCA - 0.6 * (1 - sube) + sube * (1.9 * manchas(x, z, 6, 3) + 0.8 * manchas(x, z, 2, 5) - 1.2) + 0.25 * az(x, z, 33), z + dz * f + (az(x, z, 32) - 0.5) * 0.6 * sube];
    cima.set(k, p);
    return p;
  };
  const [u0, v0, u1, v1] = r.caja;
  for (let i = Math.floor(u0 / PASO); i < u1 / PASO; i++) for (let j = Math.floor(v0 / PASO); j < v1 / PASO; j++) {
    if (r.clase((i + 0.5) * PASO, (j + 0.5) * PASO) !== 3) continue;
    const p = puntoDeCima(i, j);
    cuadro(p, puntoDeCima(i, j + 1), puntoDeCima(i + 1, j + 1), puntoDeCima(i + 1, j));
    if (!roca.has(llave(i, j)) && az(i, j, 36) < 0.02) suelta(0.2 + 0.25 * az(i, j, 37), p[0], p[1], p[2], Math.floor(az(i, j, 40) * 99));
  }

  // el canto de la explanada: su pared y una orla de piedra por encima, que tapa el suelo que baja
  for (const [k, q] of filo) for (const s of q.sigue) {
    const perfil = (b: Borde): V[] => {
      const dentro = 0.7 + 0.5 * az(b.i, b.j, 51);
      return [[b.x + b.nx * 0.1, -0.4, b.z + b.nz * 0.1], [b.x + (az(b.i, b.j, 52) - 0.3) * 0.2 * b.nx, EXPLANADA * 0.5, b.z + (az(b.i, b.j, 52) - 0.3) * 0.2 * b.nz], [b.x - b.nx * 0.1, EXPLANADA + 0.03 + 0.09 * az(b.i, b.j, 53), b.z - b.nz * 0.1], [b.i * PASO - b.nx * dentro, EXPLANADA + 0.01, b.j * PASO - b.nz * dentro]];
    };
    const a = perfil(q), b = perfil(filo.get(s)!);
    for (let h = 0; h < 3; h++) cuadro(a[h]!, b[h]!, b[h + 1]!, a[h + 1]!);
    if (!roca.has(k) && az(q.i, q.j, 54) < 0.35) suelta(0.08 + 0.14 * az(q.i, q.j, 55), q.x + q.nx * 0.35, 0, q.z + q.nz * 0.35, Math.floor(az(q.i, q.j, 40) * 99));
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const mover = (q: Borde, d: number) => { q.x += q.nx * d; q.z += q.nz * d; };
const normalizar = (q: Borde) => { const l = Math.hypot(q.nx, q.nz) || 1; q.nx /= l; q.nz /= l; };

/** Redondea las esquinas de la línea de `puntos`, menos los fijos y donde se cruzan muros. */
function suavizar(puntos: Map<string, Borde>): void {
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const antes = new Map([...puntos].map(([k, q]) => [k, { ...q }]));
    for (const q of puntos.values()) {
      if (q.fijo || q.junto.length !== 2) continue;
      const a = antes.get(q.junto[0]!)!, b = antes.get(q.junto[1]!)!;
      for (const e of ['x', 'z', 'nx', 'nz'] as const) q[e] = q[e] / 2 + (a[e] + b[e]) / 4;
      normalizar(q);
    }
  }
}

/** Los puntos, cada `PASO`, de los muros de `r` cuyo lado alto es de la clase `alta`. */
function pared(r: RelieveDeAldea & { muros: readonly [number, number, number, number][] }, alta: number): Map<string, Borde> {
  const puntos = new Map<string, Borde>();
  const punto = (x: number, z: number, nx: number, nz: number): string => {
    const i = Math.round(x / PASO), j = Math.round(z / PASO), k = llave(i, j), q = puntos.get(k) ?? { i, j, x, z, nx: 0, nz: 0, sigue: [], junto: [], fijo: false };
    q.nx += nx; q.nz += nz;
    puntos.set(k, q);
    return k;
  };
  for (const [x0, z0, x1, z1] of r.muros) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / PASO), dx = (x1 - x0) / n, dz = (z1 - z0) / n;
    for (let k = 0; k < n; k++) {
      const x = x0 + dx * k, z = z0 + dz * k, mx = x + dx / 2, mz = z + dz / 2, px = dz * 0.1, pz = -dx * 0.1;
      const s = r.altura(mx + px, mz + pz) < r.altura(mx - px, mz - pz) ? 1 : -1;
      if (r.clase(mx - s * px, mz - s * pz) !== alta) continue;
      const a = punto(x, z, s * dz, -s * dx), b = punto(x + dx, z + dz, s * dz, -s * dx);
      if (s > 0) puntos.get(b)!.sigue.push(a); else puntos.get(a)!.sigue.push(b);
      puntos.get(a)!.junto.push(b);
      puntos.get(b)!.junto.push(a);
    }
  }
  for (const q of puntos.values()) normalizar(q);
  return puntos;
}
