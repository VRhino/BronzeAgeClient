// Los decorados de los campamentos de bandidos (`vistaBandidos.ts`), por código y al estilo de las figuras de tropa: piezas de pocas caras,
// sombreado plano y colores mates, fundidas en unas pocas mallas. En metros del campo; todo sigue el terreno. Sin azar de verdad (`azar`), para
// que todos vean lo mismo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COLOR } from '../ciudad3d/config';
import { azar } from '../mundo3d/ruido';
const tono = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

type G = THREE.BufferGeometry;
export type P = { x: number; y: number };
export type Tramo = { a: P; b: P };

/** Un número fijo entre 0 y 1 por sitio (y un `k` para sacar varios del mismo). */
export const az = (x: number, y: number, k = 0) => azar(Math.round(x * 37), Math.round(y * 41), k);

/** Lo que se va montando: piezas de colores fundidas en una malla de sombreado plano (`solido`; `vientos`, lo que puede asomar de su huella),
 * las llamas, el humo y las sombras. */
export class Taller {
  readonly solido: G[] = [];
  readonly vientos: G[] = [];
  readonly llamas: G[] = [];
  readonly humo = new Humo();
  /** [x, z, radio a lo largo, radio de través, giro, fuerza]. */
  readonly sombras: number[][] = [];
  constructor(readonly h: (x: number, z: number) => number) {}

  /** `g` (su base en y = 0), pintada de `color`, girada `giro` sobre la vertical y con su base en (x, y, z). */
  pon(g: G, color: number, x: number, y: number, z: number, giro = 0, a: G[] = this.solido): void {
    a.push(pintar(g.rotateY(-giro).translate(x, y, z), color));
  }
  /** Lo mismo, apoyada en el suelo de (x, z), `hunde` m por debajo. */
  suelo(g: G, color: number, x: number, z: number, giro = 0, hunde = 0.05, a: G[] = this.solido): void {
    this.pon(g, color, x, this.h(x, z) - hunde, z, giro, a);
  }
  sombra(x: number, z: number, ra: number, rt: number, giro = 0, fuerza = 0.35): void {
    this.sombras.push([x, z, ra, rt, giro, fuerza]);
  }

  /** Las mallas: lo sólido, lo que asoma, las llamas que se mueven, el humo y las sombras. */
  mallas(): THREE.Object3D[] {
    const fuera: THREE.Object3D[] = [];
    if (this.solido.length) fuera.push(malla(this.solido, MATERIAL, 'decorado'));
    if (this.vientos.length) fuera.push(malla(this.vientos, MATERIAL, 'vientos'));
    if (this.llamas.length) fuera.push(llamas(this.llamas));
    if (this.humo.n) fuera.push(this.humo.puntos());
    if (this.sombras.length) fuera.push(sombras(this.sombras, this.h));
    return fuera;
  }
}

const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Sin índice, sin uv ni normales (se rehacen planas al fundir) y con su color en cada vértice. */
function pintar(g: G, color: number): G {
  const s = g.index ? g.toNonIndexed() : g;
  s.deleteAttribute('uv');
  s.deleteAttribute('normal');
  const c = new THREE.Color(color), n = s.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  return s.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

function malla(gs: G[], material: THREE.Material, nombre: string): THREE.Mesh {
  const g = mergeGeometries(gs)!;
  gs.forEach((x) => x.dispose());
  g.computeVertexNormals();
  return Object.assign(new THREE.Mesh(g, material), { name: nombre });
}

// las formas, con su base en y = 0
export const caja = (an: number, al: number, fo: number) => new THREE.BoxGeometry(an, al, fo).translate(0, al / 2, 0);
export const cilindro = (r0: number, r1: number, al: number, n = 6, abierto = false) => new THREE.CylinderGeometry(r1, r0, al, n, 1, abierto).translate(0, al / 2, 0);
export const cono = (r: number, al: number, n = 6) => new THREE.ConeGeometry(r, al, n, 1, true).translate(0, al / 2, 0);
/** Un tronco tumbado a lo largo de x, de `l` m, con su centro en el origen y su base en y = 0. */
export const rollo = (r: number, l: number, n = 6) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2).translate(0, r, 0);
/** Un canto de pocas caras, de radios (rx, ry, rz), con su base algo por debajo de y = 0. */
export function canto(rx: number, ry: number, rz: number, semilla: number): G {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.75 + 0.45 * azar(Math.round(x * 9), Math.round(y * 9) + Math.round(z * 9) * 17, semilla);
    p.setXYZ(i, x * rx * k, Math.max(-0.3, y) * ry * k + ry * 0.25, z * rz * k);
  }
  return g;
}
/** Una pieza de (a) a (b) en el espacio: `g` va a lo largo de y desde y = 0 hasta y = 1. */
export function entre(g: G, a: THREE.Vector3, b: THREE.Vector3): G {
  const d = new THREE.Vector3().subVectors(b, a), l = d.length();
  return g.scale(1, l, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
}

/** Los extremos sueltos de unos tramos (los que no se juntan con otro): las puertas y las brechas. */
export function sueltos(tramos: Tramo[]): P[] {
  const ps = tramos.flatMap((t) => [t.a, t.b]);
  return ps.filter((p) => ps.filter((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.5).length === 1);
}

/** La empalizada: troncos acabados en punta, tocándose, de alturas, giros y tonos desiguales; dos largueros y sus ataduras por el lado de
 * `dentro`; en sus extremos sueltos (las puertas), un poste más grueso y alto. Con `calavera`, una de buey en los postes de esa puerta. */
export function empalizada(t: Taller, tramos: Tramo[], dentro: P, calavera?: P[]): void {
  const tonos = [COLOR.madera, COLOR.tronco, tono(COLOR.madera, 0.85), tono(COLOR.tronco, 1.15)];
  for (const { a, b } of tramos) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, giro = Math.atan2(uy, ux), n = Math.max(1, Math.round(l / 0.34));
    const lado = Math.sign((dentro.x - a.x) * -uy + (dentro.y - a.y) * ux) || 1, nx = -uy * lado, ny = ux * lado;
    for (let i = 0; i < n; i++) {
      const x = a.x + ux * (i + 0.5) * (l / n), y = a.y + uy * (i + 0.5) * (l / n), r = az(x, y);
      const alto = 2.25 + 0.5 * r, grueso = 0.16 + 0.03 * az(x, y, 1), color = tonos[Math.floor(az(x, y, 2) * 4)]!;
      t.suelo(cilindro(grueso, grueso * 0.92, alto, 5, true), color, x, y, r * 6, 0.3);
      t.pon(cono(grueso * 0.92, 0.45 + 0.2 * r, 5), tono(color, 1.1), x, t.h(x, y) - 0.3 + alto, y, r * 6);
    }
    t.sombra((a.x + b.x) / 2 + nx * 0.6, (a.y + b.y) / 2 + ny * 0.6, l / 2 + 0.5, 1.1, giro, 0.3);
    // los largueros, en trozos de 2 m que siguen el suelo, y sus ataduras
    const m = Math.max(1, Math.ceil(l / 2));
    for (let i = 0; i < m; i++) {
      const x = a.x + ux * (i + 0.5) * (l / m) + nx * 0.26, y = a.y + uy * (i + 0.5) * (l / m) + ny * 0.26, s = t.h(x, y);
      for (const alto of [0.7, 1.8]) {
        t.pon(rollo(0.08, l / m + 0.06, 5), COLOR.maderaOscura, x, s + alto, y, giro);
        t.pon(caja(0.08, 0.22, 0.3), COLOR.cuerda, x - ux * (l / m) * 0.3 - nx * 0.1, s + alto - 0.05, y - uy * (l / m) * 0.3 - ny * 0.1, giro);
      }
    }
  }
  const puerta = (p: P) => {
    t.suelo(cilindro(0.3, 0.27, 3.3, 6, true), tono(COLOR.tronco, 0.9), p.x, p.y, az(p.x, p.y) * 6, 0.3);
    t.pon(cono(0.27, 0.6, 6), COLOR.tronco, p.x, t.h(p.x, p.y) + 3, p.y);
    t.sombra(p.x, p.y, 0.8, 0.8);
  };
  sueltos(tramos).forEach(puerta);
  for (const p of calavera ?? []) {
    const giro = Math.atan2(p.y - dentro.y, p.x - dentro.x), cx = Math.cos(giro), cy = Math.sin(giro), y = t.h(p.x, p.y) + 2.55, x = p.x + cx * 0.32, z = p.y + cy * 0.32;
    t.pon(caja(0.16, 0.42, 0.26), COLOR.cuerno, x, y, z, giro);
    t.pon(caja(0.1, 0.16, 0.2), tono(COLOR.cuerno, 0.9), x + cx * 0.06, y - 0.12, z + cy * 0.06, giro);
    for (const s of [-1, 1]) {
      const base = new THREE.Vector3(x - cy * s * 0.12, y + 0.36, z + cx * s * 0.12);
      t.pon(entre(cilindro(0.05, 0.015, 1, 4), base, base.clone().add(new THREE.Vector3(-cy * s * 0.4, 0.28, cx * s * 0.4))), COLOR.cuerno, 0, 0, 0);
    }
  }
}

/** Lo que hay de `q` al segmento (a, b). */
export function aSegmento(q: P, a: P, b: P): number {
  const dx = b.x - a.x, dy = b.y - a.y, f = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(q.x - a.x - f * dx, q.y - a.y - f * dy);
}

/** El corral: postes cada 2 m y dos largueros. */
export function corral(t: Taller, tramos: Tramo[]): void {
  for (const { a, b } of tramos) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, giro = Math.atan2(uy, ux), n = Math.max(1, Math.ceil(l / 2));
    for (let i = 0; i <= n; i++) { const x = a.x + ux * i * (l / n), y = a.y + uy * i * (l / n); t.suelo(cilindro(0.09, 0.08, 1.4, 5), tono(COLOR.madera, 0.9 + 0.2 * az(x, y)), x, y, 0, 0.2); }
    for (let i = 0; i < n; i++) {
      const x = a.x + ux * (i + 0.5) * (l / n), y = a.y + uy * (i + 0.5) * (l / n), s = t.h(x, y);
      for (const alto of [0.5, 1.0]) t.pon(rollo(0.05, l / n + 0.1, 4), COLOR.madera, x, s + alto, y, giro + (az(x, y, alto) - 0.5) * 0.04);
    }
  }
}

/** El muro de piedra de la fortaleza: mampuestos irregulares en hiladas por las dos caras sobre un núcleo, la coronación desigual y, en los
 * extremos sueltos (las brechas), escalonado y con piedras caídas pegadas al pie. */
export function muro(t: Taller, tramos: Tramo[]): void {
  const brechas = sueltos(tramos), tonos = [COLOR.piedra, COLOR.piedraClara, COLOR.roca, tono(COLOR.piedra, 0.9), COLOR.piedraOscura];
  for (const { a, b } of tramos) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, giro = Math.atan2(uy, ux);
    const suelto = (s: number) => brechas.some((p) => Math.hypot(p.x - (a.x + ux * s), p.y - (a.y + uy * s)) < 0.5);
    const finA = suelto(0), finB = suelto(l);
    /** Lo alto en `s` m del tramo: unos 3 m, desigual, y bajando a escalones hacia una brecha. */
    const alto = (s: number) => {
      const base = 2.75 + 0.5 * az(Math.round(s / 1.6) + a.x, a.y, 3);
      const d = Math.min(finA ? s : 99, finB ? l - s : 99);
      return d < 3 ? base * Math.max(0.3, Math.floor((d / 3) * 4 + 1) / 4) : base;
    };
    // el núcleo, en trozos de 1,6 m que siguen el suelo
    const m = Math.max(1, Math.ceil(l / 1.6));
    for (let i = 0; i < m; i++) {
      const s = (i + 0.5) * (l / m), x = a.x + ux * s, y = a.y + uy * s;
      t.suelo(caja(l / m + 0.02, alto(s) - 0.15, 1.2), COLOR.piedraOscura, x, y, giro, 0.3);
    }
    // las hiladas de 0,5 m por cada cara, de piedras de 0,6 a 1,3 m
    for (const cara of [-1, 1]) {
      for (let fila = 0; fila < 7; fila++) {
        let s = (fila % 2) * 0.4 * az(a.x, fila, cara);
        while (s < l - 0.2) {
          const largo = Math.min(l - s, 0.6 + 0.7 * az(a.x + s, a.y + fila, cara)), c = s + largo / 2, x = a.x + ux * c - uy * cara * 0.62, y = a.y + uy * c + ux * cara * 0.62;
          const tope = alto(c) - fila * 0.5;
          if (tope > 0.12) {
            const r = az(x, y, fila), cuanto = Math.min(0.5, tope) - 0.04 - 0.08 * r;
            t.pon(caja(largo - 0.06, cuanto, 0.22 + 0.1 * r), tonos[Math.floor(az(x, y, 7) * 5)]!, x, t.h(x, y) - 0.3 + fila * 0.5 + 0.02, y, giro + (r - 0.5) * 0.06);
          }
          s += largo;
        }
      }
    }
    t.sombra((a.x + b.x) / 2, (a.y + b.y) / 2, l / 2 + 0.6, 1.8, giro, 0.4);
    // las piedras caídas al pie de cada brecha
    for (const [fin, s0, d] of [[finA, 0, 1], [finB, l, -1]] as const) {
      if (!fin) continue;
      for (let k = 0; k < 6; k++) {
        const s = s0 + d * (0.4 + 1.8 * az(a.x, k, 11)), cara = az(a.y, k, 12) < 0.5 ? -1 : 1, x = a.x + ux * s - uy * cara * (0.85 + 0.25 * az(k, a.x, 13)), y = a.y + uy * s + ux * cara * (0.85 + 0.25 * az(k, a.y, 13));
        const r = 0.22 + 0.16 * az(x, y, 14);
        t.suelo(canto(r * 1.3, r, r, k), tonos[k % 5]!, x, y, az(x, y, 15) * 6, 0.05);
      }
    }
  }
}

/** Una tienda que llena su huella (`largo` × `fondo` m, girada `giro`, con su centro en `q`), de una de tres clases según `semilla`: a dos aguas,
 * redonda de pieles o cobertizo abierto por delante (+v). */
export function tienda(t: Taller, q: P, largo: number, fondo: number, giro: number, semilla: number): void {
  const cos = Math.cos(giro), sin = Math.sin(giro), en = (u: number, v: number) => ({ x: q.x + u * cos - v * sin, y: q.y + u * sin + v * cos });
  const s0 = t.h(q.x, q.y), clase = Math.floor(azar(semilla, 7, 1) * 3), r = (k: number) => azar(semilla, k, 2);
  const lonas = [COLOR.lona, COLOR.lonaVieja, tono(COLOR.ocre, 0.85), tono(COLOR.rojo, 0.8), tono(COLOR.cuero, 1.1)];
  const tela = lonas[Math.floor(r(0) * (clase === 1 ? 2 : 5))]!, remiendo = lonas[(Math.floor(r(0) * 5) + 2) % 5]!;
  const V = (u: number, y: number, v: number) => { const p = en(u, v); return new THREE.Vector3(p.x, s0 + y, p.y); };
  t.sombra(q.x, q.y, largo / 2 + 0.6, fondo / 2 + 0.6, giro, 0.35);
  const estaca = (u: number, v: number, alto: number, hu: number, hv: number) => {
    const p = en(u, v), b = en(hu, hv);
    t.pon(entre(cilindro(0.012, 0.012, 1, 3), new THREE.Vector3(b.x, s0 + alto, b.y), new THREE.Vector3(p.x, t.h(p.x, p.y) + 0.15, p.y)), COLOR.cuerda, 0, 0, 0, 0, t.vientos);
    t.suelo(cilindro(0.04, 0.03, 0.25, 4), COLOR.estaca, p.x, p.y, 0, 0.05, t.vientos);
  };
  if (clase === 0) {
    // a dos aguas, la cumbrera a lo largo de u: la lona combada por cada lado, la boca oscura en +u, el faldón recogido y los palos cruzados
    const L = largo - 0.6, A = fondo / 2, H = Math.min(2.6, fondo * 0.55);
    for (const lado of [-1, 1]) {
      const g = new THREE.BufferGeometry(), ps: number[] = [], n = 4;
      for (let i = 0; i < n; i++) {
        const f0 = i / n, f1 = (i + 1) / n, comba = (f: number) => Math.sin(f * Math.PI) * 0.12;
        const p = (f: number, u: number) => [u, H * (1 - f) - comba(f), lado * (A * f + comba(f) * 0.5)];
        const [a, b, c, d] = [p(f0, -L / 2), p(f0, L / 2), p(f1, L / 2), p(f1, -L / 2)];
        ps.push(...a!, ...c!, ...b!, ...a!, ...d!, ...c!);
        ps.push(...a!, ...b!, ...c!, ...a!, ...c!, ...d!);
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
      const p0 = en(0, 0);
      t.pon(g, tela, p0.x, s0, p0.y, giro);
    }
    // la boca y la trasera, triángulos
    for (const u of [-L / 2, L / 2]) {
      const g = new THREE.BufferGeometry(), c = u > 0 ? COLOR.hueco : tono(tela, 0.92);
      g.setAttribute('position', new THREE.Float32BufferAttribute([u, 0, -A * 0.98, u, 0, A * 0.98, u, H - 0.05, 0, u, 0, A * 0.98, u, 0, -A * 0.98, u, H - 0.05, 0], 3));
      const p0 = en(0, 0);
      t.pon(g, c, p0.x, s0, p0.y, giro);
    }
    // el faldón recogido a cada lado y un remiendo
    for (const s of [-1, 1]) { const p = en(0, s * A * 0.96); t.pon(rollo(0.11, L, 5), tono(tela, 0.85), p.x, s0, p.y, giro); }
    const pr = en(-L * 0.15, A * 0.47);
    t.pon(caja(0.7, 0.03, 0.55).rotateX(Math.atan2(H, A)), remiendo, pr.x, s0 + H * 0.53 - 0.08, pr.y, giro);
    for (const u of [-L / 2 - 0.05, L / 2 + 0.05]) {
      for (const s of [-1, 1]) t.pon(entre(cilindro(0.05, 0.04, 1, 4), V(u, 0, s * A * 0.9), V(u, H + 0.45, -s * A * 0.35)), COLOR.madera, 0, 0, 0);
      estaca(u + Math.sign(u) * 1.2, 0, H, u, 0);
    }
    for (const s of [-1, 1]) for (const f of [-0.3, 0.3]) estaca(f * L, s * (A + 0.7), 0.5, f * L, s * A * 0.75);
  } else if (clase === 1) {
    // redonda, de pieles cosidas sobre varas que asoman por arriba
    const R = Math.min(largo, fondo) / 2, H = Math.min(3.2, R * 1.4), n = 8, g = new THREE.ConeGeometry(R, H, n, 2, true).translate(0, H / 2, 0).toNonIndexed();
    const pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      c.setHex([COLOR.piel, COLOR.pielOscura, tono(COLOR.piel, 1.12), tono(COLOR.cuero, 1.05)][Math.floor(azar(semilla, i, 4) * 4)]!);
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (i + k) * 3);
    }
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    t.solido.push(g.rotateY(-giro).translate(q.x, s0 - 0.05, q.y));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      t.pon(entre(cilindro(0.04, 0.03, 1, 3), new THREE.Vector3(q.x + Math.cos(a) * R * 0.95, s0, q.y + Math.sin(a) * R * 0.95), new THREE.Vector3(q.x - Math.cos(a) * 0.35, s0 + H + 0.6, q.y - Math.sin(a) * 0.35)), COLOR.madera, 0, 0, 0);
    }
    const boca = new THREE.BufferGeometry(), bu = R * 0.78;
    boca.setAttribute('position', new THREE.Float32BufferAttribute([bu, 0.02, -0.45, bu, 0.02, 0.45, bu * 0.62, H * 0.42, 0, bu, 0.02, 0.45, bu, 0.02, -0.45, bu * 0.62, H * 0.42, 0].map((v, k) => (k % 3 === 0 ? v + 0.18 : v)), 3));
    t.pon(boca, COLOR.hueco, q.x, s0, q.y, giro);
  } else {
    // cobertizo: lona tendida de atrás (baja) a delante (alta, +v) sobre cuatro postes, abierto por delante, con fardos dentro
    const U = largo / 2 - 0.2, Vf = fondo / 2 - 0.2, alta = 2.1, baja = 1.1;
    for (const [u, v, al] of [[-U, Vf, alta], [U, Vf, alta], [-U, -Vf, baja], [U, -Vf, baja]] as const) { const p = en(u, v); t.suelo(cilindro(0.06, 0.05, al + 0.1, 4), COLOR.madera, p.x, p.y, 0, 0.05); }
    const techo = new THREE.BufferGeometry(), ps: number[] = [], n = 4;
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n, y = (f: number) => baja + (alta - baja) * f - Math.sin(f * Math.PI) * 0.15 + 0.1, v = (f: number) => -Vf - 0.3 + (2 * Vf + 0.6) * f;
      const a = [-U - 0.25, y(f0), v(f0)], b = [U + 0.25, y(f0), v(f0)], c = [U + 0.25, y(f1), v(f1)], d = [-U - 0.25, y(f1), v(f1)];
      ps.push(...a, ...c, ...b, ...a, ...d, ...c, ...a, ...b, ...c, ...a, ...c, ...d);
    }
    techo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    t.pon(techo, tela, q.x, s0, q.y, giro);
    for (const u of [-U, U]) {
      const lado = new THREE.BufferGeometry();
      lado.setAttribute('position', new THREE.Float32BufferAttribute([u, 0, -Vf, u, 0, Vf * 0.2, u, baja, -Vf, u, 0, Vf * 0.2, u, 0, -Vf, u, baja, -Vf], 3));
      t.pon(lado, tono(tela, 0.88), q.x, s0, q.y, giro);
    }
    t.pon(caja(2 * U, 0.03, 0.6).rotateX(-0.3), remiendo, en(U * 0.3, 0).x, s0 + (alta + baja) / 2 + 0.05, en(U * 0.3, 0).y, giro);
    for (let i = 0; i < 4; i++) {
      const p = en(-U + 0.5 + i * ((2 * U - 1) / 3), -Vf * 0.4 + r(10 + i) * 0.4);
      if (i % 2) t.suelo(cilindro(0.32, 0.28, 0.55, 6), COLOR.lona, p.x, p.y, 0, 0.02);
      else t.suelo(caja(0.8, 0.5, 0.55), [COLOR.paja, COLOR.cuero][i / 2]!, p.x, p.y, giro + r(20 + i) - 0.5, 0.02);
    }
    for (const u of [-U, U]) estaca(u * 1.35, Vf + 0.9, alta, u, Vf);
  }
}

/** El humo y las chispas: puntos que suben, crecen y se deshacen solos en la tarjeta (sin texturas), con su reloj. */
export class Humo {
  private readonly base: number[] = [];
  private readonly param: number[] = [];
  private readonly col: number[] = [];
  get n(): number {
    return this.base.length / 3;
  }
  /** `n` puntos que salen de (x, y, z) y suben `altura` m en `periodo` s, de `tamano` m y `color` con `opacidad`. */
  add(x: number, y: number, z: number, n: number, altura: number, tamano: number, periodo: number, color: number, opacidad: number): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      this.base.push(x, y, z);
      this.param.push(i / n, altura, tamano, periodo);
      this.col.push(c.r, c.g, c.b, opacidad);
    }
  }
  puntos(): THREE.Points {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.base, 3));
    g.setAttribute('param', new THREE.Float32BufferAttribute(this.param, 4));
    g.setAttribute('tinte', new THREE.Float32BufferAttribute(this.col, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const p = new THREE.Points(g, MATERIAL_HUMO);
    p.onBeforeRender = () => (RELOJ.value = performance.now() / 1000);
    return Object.assign(p, { name: 'humo' });
  }
}

const RELOJ = { value: 0 };
const MATERIAL_HUMO = new THREE.ShaderMaterial({
  uniforms: { reloj: RELOJ },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec4 param; attribute vec4 tinte; uniform float reloj; varying vec4 vTinte;
    void main() {
      float f = fract(reloj / param.w + param.x * 7.31);
      float k = param.x * 43.7;
      vec3 p = position + vec3(sin(k) * (0.3 + f * 2.0) * param.z * 0.3 + f * f * param.y * 0.08, f * param.y, cos(k * 1.3) * (0.3 + f * 2.0) * param.z * 0.3);
      vec4 m = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * m;
      gl_PointSize = param.z * (0.35 + f * 1.4) * projectionMatrix[1][1] * 450.0 / -m.z;
      vTinte = vec4(tinte.rgb, tinte.a * smoothstep(0.0, 0.12, f) * (1.0 - f));
    }`,
  fragmentShader: /* glsl */ `
    varying vec4 vTinte;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(vTinte.rgb, vTinte.a * smoothstep(0.5, 0.05, d));
    }`,
});

/** Las llamas: lenguas de colores que se mueven y cambian de forma con el reloj (cuanto más arriba, más). */
function llamas(gs: G[]): THREE.Mesh {
  const m = malla(gs, MATERIAL_LLAMA, 'llamas');
  m.onBeforeRender = () => (RELOJ.value = performance.now() / 1000);
  return m;
}
const MATERIAL_LLAMA = new THREE.MeshBasicMaterial({ vertexColors: true });
MATERIAL_LLAMA.onBeforeCompile = (s) => {
  s.uniforms.reloj = RELOJ;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lengua;\nuniform float reloj;').replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    float sube = clamp((position.y - lengua.y) / lengua.z, 0.0, 1.0), fase = reloj * 7.0 + lengua.x;
    transformed.x += sin(fase + sube * 4.0) * 0.16 * sube * lengua.z;
    transformed.z += cos(fase * 1.3 + sube * 3.0) * 0.16 * sube * lengua.z;
    transformed.y = lengua.y + (position.y - lengua.y) * (0.8 + 0.25 * sin(fase * 1.7));`,
  );
};

/** Una lengua de fuego de `alto` m con su base en (x, y, z): un cono retorcido con su fase propia. */
export function lengua(t: Taller, x: number, y: number, z: number, r: number, alto: number, color: number, fase: number): void {
  const g = pintar(new THREE.ConeGeometry(r, alto, 5, 2, true).translate(x, y + alto / 2, z), color), n = g.getAttribute('position').count;
  g.setAttribute('lengua', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [fase, y, alto]).flat()), 3));
  t.llamas.push(g);
}

/** Las sombras suaves: manchas negras que se apagan hacia el borde, pegadas al suelo. */
function sombras(ss: number[][], h: (x: number, z: number) => number): THREE.Mesh {
  const ps: number[] = [], cs: number[] = [], n = 12;
  for (const [x, z, ra, rt, giro, fuerza] of ss) {
    const c = Math.cos(giro!), s = Math.sin(giro!), p = (u: number, v: number) => { const X = x! + u * c - v * s, Z = z! + u * s + v * c; return [X, h(X, Z) + 0.06, Z]; };
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      // cuadrada en los tramos largos, redonda en lo demás
      const borde = (a: number) => { const k = ra! > 3 * rt! ? 1 / Math.max(Math.abs(Math.cos(a)), 0.25) : 1; return p(Math.cos(a) * ra! * Math.min(k, 1.15), Math.sin(a) * rt!); };
      ps.push(...p(0, 0), ...borde(a1), ...borde(a0));
      cs.push(0, 0, 0, fuerza!, 0, 0, 0, 0, 0, 0, 0, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 4));
  const m = new THREE.Mesh(g, MATERIAL_SOMBRA);
  m.renderOrder = 1;
  return Object.assign(m, { name: 'sombras' });
}
const MATERIAL_SOMBRA = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
