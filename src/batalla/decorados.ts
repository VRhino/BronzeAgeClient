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
const az = (x: number, y: number, k = 0) => azar(Math.round(x * 37), Math.round(y * 41), k);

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
const caja = (an: number, al: number, fo: number) => new THREE.BoxGeometry(an, al, fo).translate(0, al / 2, 0);
const cilindro = (r0: number, r1: number, al: number, n = 6, abierto = false) => new THREE.CylinderGeometry(r1, r0, al, n, 1, abierto).translate(0, al / 2, 0);
const cono = (r: number, al: number, n = 6) => new THREE.ConeGeometry(r, al, n, 1, true).translate(0, al / 2, 0);
/** Un tronco tumbado a lo largo de x, de `l` m, con su centro en el origen y su base en y = 0. */
const rollo = (r: number, l: number, n = 6) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2).translate(0, r, 0);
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
function entre(g: G, a: THREE.Vector3, b: THREE.Vector3): G {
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
  const tonos = [tono(COLOR.madera, 1.25), tono(COLOR.tronco, 1.3), tono(COLOR.madera, 1.1), tono(COLOR.tronco, 1.45)];
  for (const { a, b } of tramos) {
    const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, giro = Math.atan2(uy, ux), n = Math.max(1, Math.round(l / 0.34));
    const lado = Math.sign((dentro.x - a.x) * -uy + (dentro.y - a.y) * ux) || 1, nx = -uy * lado, ny = ux * lado;
    for (let i = 0; i < n; i++) {
      const x = a.x + ux * (i + 0.5) * (l / n), y = a.y + uy * (i + 0.5) * (l / n), r = az(x, y);
      const alto = 2.25 + 0.5 * r, grueso = 0.16 + 0.03 * az(x, y, 1), color = tonos[Math.floor(az(x, y, 2) * 4)]!;
      t.suelo(cilindro(grueso, grueso * 0.92, alto, 5, true), color, x, y, r * 6, 0.3);
      t.pon(cono(grueso * 0.92, 0.45 + 0.2 * r, 5), tono(COLOR.estaca, 0.8 + 0.1 * r), x, t.h(x, y) - 0.3 + alto, y, r * 6);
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

/** Una tienda que llena su huella (`largo` × `fondo` m, girada `giro`, con su centro en `q`), de una de tres `clase`s: a dos aguas (0),
 * redonda de pieles (1) o cobertizo abierto por delante (+v, 2); sus tonos, según `semilla`. */
export function tienda(t: Taller, q: P, largo: number, fondo: number, giro: number, clase: number, semilla: number): void {
  const cos = Math.cos(giro), sin = Math.sin(giro), en = (u: number, v: number) => ({ x: q.x + u * cos - v * sin, y: q.y + u * sin + v * cos });
  const s0 = t.h(q.x, q.y), r = (k: number) => azar(semilla, k, 2);
  // sin rojos ni ocres vivos: en la batalla el rojo es un bando
  const lonas = [tono(COLOR.lona, 0.8), tono(COLOR.lonaVieja, 0.85), tono(COLOR.lonaVieja, 0.75), tono(COLOR.cuero, 1.2), COLOR.piel];
  const tela = lonas[Math.floor(r(0) * 5)]!, franja = r(3) < 0.5 ? COLOR.pielOscura : tono(tela, 0.85);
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
    // una franja oscura a media lona en unas, el faldón recogido a cada lado y un remiendo
    if (r(3) < 0.5) for (const s of [-1, 1]) { const p = en(0, s * A * 0.5); t.pon(caja(L + 0.02, 0.03, 0.25).rotateX(s * Math.atan2(H, A)), COLOR.pielOscura, p.x, s0 + H * 0.5 - 0.08, p.y, giro); }
    for (const s of [-1, 1]) { const p = en(0, s * A * 0.96); t.pon(rollo(0.11, L, 5), franja, p.x, s0, p.y, giro); }
    const pr = en(-L * 0.15, A * 0.47);
    t.pon(caja(0.45, 0.03, 0.35).rotateY(0.5).rotateX(Math.atan2(H, A)), tono(tela, 0.9), pr.x, s0 + H * 0.53 - 0.08, pr.y, giro);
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
      const f0 = i / n, f1 = (i + 1) / n, y = (f: number) => baja + (alta - baja) * f - Math.sin(f * Math.PI) * 0.35 + 0.1, v = (f: number) => -Vf - 0.3 + (2 * Vf + 0.6) * f;
      const a = [-U - 0.25, y(f0), v(f0)], b = [U + 0.25, y(f0), v(f0)], c = [U + 0.25, y(f1), v(f1)], d = [-U - 0.25, y(f1), v(f1)];
      ps.push(...a, ...c, ...b, ...a, ...d, ...c, ...a, ...b, ...c, ...a, ...c, ...d);
    }
    techo.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3));
    t.pon(techo, tela, q.x, s0, q.y, giro);
    // los paños de los lados y el de atrás, hasta el suelo
    for (const u of [-U, U]) t.pon(paño([u, 0, -Vf], [u, 0, Vf], [u, alta, Vf], [u, baja, -Vf]), tono(tela, 0.88), q.x, s0, q.y, giro);
    t.pon(paño([-U, 0, -Vf], [U, 0, -Vf], [U, baja, -Vf], [-U, baja, -Vf]), tono(tela, 0.8), q.x, s0, q.y, giro);
    for (let i = 0; i < 4; i++) {
      const p = en(-U + 0.5 + i * ((2 * U - 1) / 3), -Vf * 0.4 + r(10 + i) * 0.4);
      if (i % 2) t.suelo(cilindro(0.32, 0.28, 0.55, 6), COLOR.lona, p.x, p.y, 0, 0.02);
      else t.suelo(caja(0.8, 0.5, 0.55), [COLOR.paja, COLOR.cuero][i / 2]!, p.x, p.y, giro + r(20 + i) - 0.5, 0.02);
    }
    for (const u of [-U, U]) estaca(u * 1.35, Vf + 0.9, alta, u, Vf);
  }
}

/** Un paño de cuatro esquinas, por las dos caras. */
function paño(a: number[], b: number[], c: number[], d: number[]): G {
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c], 3));
}

/** El humo y las chispas: puntos que suben, crecen y se deshacen solos en la tarjeta (sin texturas), con su reloj. */
class Humo {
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
      vec3 p = position + vec3(sin(k) * (0.3 + f * 2.0) * (param.z * 0.3 + param.y * 0.03) + f * f * param.y * 0.08, f * param.y, cos(k * 1.3) * (0.3 + f * 2.0) * (param.z * 0.3 + param.y * 0.03));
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
      #include <colorspace_fragment>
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
function lengua(t: Taller, x: number, y: number, z: number, r: number, alto: number, color: number, fase: number): void {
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

/** El carro de bueyes, en m, a lo largo de +z con el buey delante: caja de tablas con sus laterales, cuatro ruedas macizas de tres tablas con
 * su cubo, lanza y yugo, y la carga bajo una lona (`lona`, aparte, para teñirla). Sin buey ni lanza entera, `volcado`: le falta una rueda. */
function piezasDelCarro(volcado: boolean): { madera: G[]; lona: G } {
  const madera: G[] = [], pon = (g: G, color: number, x: number, y: number, z: number) => madera.push(pintar(g.translate(x, y, z), color));
  const tablas = [COLOR.madera, tono(COLOR.madera, 0.88), tono(COLOR.madera, 1.1)];
  pon(caja(2, 0.12, 3), COLOR.maderaOscura, 0, 0.95, 0);
  for (const s of [-1, 1]) {
    for (const [k, y] of [[0, 1.07], [1, 1.33]] as const) pon(caja(0.08, 0.25, 3), tablas[k + (s > 0 ? 1 : 0)]!, s * 0.98, y, 0);
    pon(caja(2, 0.5, 0.08), tablas[s > 0 ? 0 : 2]!, 0, 1.07, s * 1.48);
    pon(rollo(0.07, 2.4, 5), COLOR.maderaOscura, 0, 0.53, s * 0.95);
  }
  for (const [x, z] of [[-1.12, -0.95], [1.12, -0.95], [-1.12, 0.95], [1.12, 0.95]] as const) {
    if (volcado && x > 0 && z > 0) continue;
    rueda(madera, x, 0.6, z, Math.sign(x));
  }
  const lanza = volcado ? [new THREE.Vector3(0, 0.8, 1.5), new THREE.Vector3(0.15, 0.9, 2.6)] : [new THREE.Vector3(0, 0.8, 1.5), new THREE.Vector3(0, 1.6, 3.95)];
  madera.push(pintar(entre(cilindro(0.07, 0.06, 1, 5), lanza[0]!, lanza[1]!), COLOR.madera));
  if (!volcado) {
    pon(rollo(0.08, 1.4, 5), COLOR.maderaOscura, 0, 1.62, 3.95);
    buey(madera, 3.6);
  }
  // la carga: los fardos que asoman detrás y la lona combada encima, con sus cuerdas
  pon(cilindro(0.22, 0.18, 0.7, 6), COLOR.barro, -0.5, 1.01, -1.25);
  pon(caja(0.7, 0.45, 0.4), COLOR.paja, 0.4, 1.01, -1.2);
  const lona = new THREE.CylinderGeometry(0.98, 0.98, 2.7, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1.15, 1).translate(0, 1.05, 0.1).toNonIndexed();
  for (const z of [-0.8, 0.1, 1.0]) madera.push(pintar(new THREE.CylinderGeometry(1.0, 1.0, 0.07, 8, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1.15, 1).translate(0, 1.05, z), COLOR.cuerda));
  lona.deleteAttribute('uv');
  lona.computeVertexNormals();
  return { madera, lona };
}

/** Una rueda maciza de tres tablas, de cara a ±x (`lado`), con su cubo. */
function rueda(a: G[], x: number, y: number, z: number, lado: number): void {
  a.push(pintar(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 10).rotateZ(Math.PI / 2).translate(x, y, z), COLOR.madera));
  for (const dz of [-0.2, 0.2]) a.push(pintar(new THREE.BoxGeometry(0.02, 1.1, 0.03).translate(x + lado * 0.065, y, z + dz), COLOR.maderaOscura));
  a.push(pintar(new THREE.CylinderGeometry(0.15, 0.17, 0.3, 6).rotateZ(Math.PI / 2).translate(x + lado * 0.05, y, z), COLOR.maderaOscura));
}

/** El buey, a lo largo de +z con su cruz en `z`: de pelo castaño, ancho de tronco y de cuello, con la cruz alta, el testuz, los cuernos claros
 * abiertos, la papada, las patas y el rabo. */
function buey(a: G[], z: number): void {
  const pon = (g: G, color: number, x: number, y: number, zz: number) => a.push(pintar(g.translate(x, y, zz), color));
  const piel = 0x9a5a34, oscura = tono(piel, 0.72), clara = tono(piel, 1.15);
  pon(caja(1.0, 0.78, 1.9), piel, 0, 0.75, z - 0.2);
  pon(caja(0.8, 0.28, 0.6), clara, 0, 1.38, z + 0.4);
  pon(caja(0.66, 0.6, 0.6), piel, 0, 0.85, z + 0.95);
  pon(caja(0.2, 0.42, 0.7), oscura, 0, 0.5, z + 0.95);
  a.push(pintar(new THREE.BoxGeometry(0.48, 0.46, 0.66).rotateX(0.7).translate(0, 1.0, z + 1.4), piel));
  pon(caja(0.36, 0.24, 0.22), oscura, 0, 0.64, z + 1.68);
  pon(caja(0.54, 0.14, 0.2), clara, 0, 1.24, z + 1.22);
  for (const s of [-1, 1]) {
    a.push(pintar(entre(cilindro(0.075, 0.025, 1, 5), new THREE.Vector3(s * 0.24, 1.3, z + 1.25), new THREE.Vector3(s * 0.72, 1.55, z + 1.45)), COLOR.cuerno));
    for (const dz of [-0.9, 0.55]) pon(cilindro(0.12, 0.09, 0.8, 5), oscura, s * 0.33, 0, z + dz);
  }
  a.push(pintar(entre(cilindro(0.045, 0.03, 1, 4), new THREE.Vector3(0, 1.45, z - 1.12), new THREE.Vector3(0, 0.5, z - 1.25)), oscura));
}

/** El carro de bueyes, con su lona de `lona` y la sombra debajo. */
export function carroConBuey(lona: THREE.Material): THREE.Group {
  const p = piezasDelCarro(false), t = new Taller(() => 0);
  t.solido.push(...p.madera);
  t.sombra(0, 2, 3.8, 1.5, Math.PI / 2, 0.35);
  const g = new THREE.Group().add(...t.mallas(), new THREE.Mesh(p.lona, lona));
  return g;
}

/** El carro en el campo, en `t`, con su centro en `q` y mirando a `giro` (el buey delante): de pie con su buey y su lona, o volcado de lado,
 * con una rueda suelta, la lanza rota y la carga por el suelo. */
export function carroEn(t: Taller, q: P, giro: number, escala: number, volcado: boolean): void {
  const p = piezasDelCarro(volcado), m = new THREE.Matrix4().makeTranslation(q.x, t.h(q.x, q.y) - 0.05, q.y).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2 - giro)).multiply(new THREE.Matrix4().makeScale(escala, escala, escala));
  // de pie, centrado en su huella con el buey (va de -1,5 a 5,6 m); volcado, de lado y centrado de través
  if (!volcado) m.multiply(new THREE.Matrix4().makeTranslation(0, 0, -2));
  else m.multiply(new THREE.Matrix4().makeTranslation(1.1, 1.05, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2 - 0.08));
  const lona = pintar(p.lona, volcado ? COLOR.lonaVieja : COLOR.lona);
  for (const g of [...p.madera, lona]) t.solido.push(g.applyMatrix4(m));
  const c = Math.cos(giro), s = Math.sin(giro), en = (u: number, v: number) => ({ x: q.x + u * c - v * s, y: q.y + u * s + v * c });
  t.sombra(q.x, q.y, 2 * escala, 1.4 * escala, giro, 0.35);
  if (!volcado) return;
  const r = en(-0.5, 2.2), lanza = en(3.2, 0.8);
  t.suelo(new THREE.CylinderGeometry(0.6, 0.6, 0.12, 10).translate(0, 0.06, 0), COLOR.madera, r.x, r.y, 0, 0);
  t.suelo(rollo(0.06, 1.4, 5), COLOR.madera, lanza.x, lanza.y, giro + 0.5, 0);
  for (let i = 0; i < 4; i++) {
    const p2 = en(-1.4 + i * 0.9, -1.6 - (i % 2) * 0.6);
    if (i === 2) t.suelo(rollo(0.24, 0.7, 6), COLOR.barro, p2.x, p2.y, giro + 1, 0);
    else t.suelo(cilindro(0.26, 0.22, 0.5, 6).rotateX(1.3), [COLOR.lona, COLOR.paja, COLOR.lonaVieja][i % 3]!, p2.x, p2.y, giro + i, 0.05);
  }
}

/** La hoguera del campamento, en `q`: piedras en corro, leña cruzada, llama de varias lenguas, brasas, algo de humo y un caldero colgado de
 * tres palos; alrededor, troncos para sentarse. */
export function hoguera(t: Taller, q: P): void {
  const y = t.h(q.x, q.y);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; t.suelo(canto(0.22, 0.16, 0.18, i), [COLOR.piedraOscura, COLOR.piedra, COLOR.roca][i % 3]!, q.x + Math.cos(a) * 0.75, q.y + Math.sin(a) * 0.75, a); }
  t.suelo(cilindro(0.62, 0.62, 0.06, 8), COLOR.carbon, q.x, q.y, 0, 0.02);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    t.pon(entre(cilindro(0.07, 0.06, 1, 5), new THREE.Vector3(q.x + Math.cos(a) * 0.55, y + 0.02, q.y + Math.sin(a) * 0.55), new THREE.Vector3(q.x - Math.cos(a) * 0.1, y + 0.55, q.y - Math.sin(a) * 0.1)), i % 2 ? COLOR.tronco : COLOR.quemado, 0, 0, 0);
  }
  for (let i = 0; i < 5; i++) t.suelo(canto(0.07, 0.05, 0.07, 20 + i), 0xe0702a, q.x + Math.cos(i * 1.3) * 0.35, q.y + Math.sin(i * 1.3) * 0.35, 0, 0);
  for (const [r, al, c, f] of [[0.28, 0.85, 0xf07a22, 0], [0.18, 0.65, 0xffc23d, 2], [0.2, 0.7, 0xe8561c, 4]] as const) lengua(t, q.x + Math.cos(f) * 0.1, y + 0.1, q.y + Math.sin(f) * 0.1, r, al, c, f);
  t.humo.add(q.x, y + 1.2, q.y, 10, 7, 0.9, 6, 0x9a948c, 0.3);
  // el caldero, de tres palos
  const cima = new THREE.Vector3(q.x, y + 1.7, q.y);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.2; t.pon(entre(cilindro(0.04, 0.03, 1, 4), new THREE.Vector3(q.x + Math.cos(a) * 0.95, y - 0.05, q.y + Math.sin(a) * 0.95), cima), COLOR.madera, 0, 0, 0); }
  t.pon(cilindro(0.2, 0.24, 0.32, 8), COLOR.negro, q.x, y + 0.95, q.y);
  t.pon(entre(cilindro(0.01, 0.01, 1, 3), new THREE.Vector3(q.x, y + 1.27, q.y), cima), COLOR.negro, 0, 0, 0);
  for (const a of [0.4, 2.5, 4.4]) t.suelo(rollo(0.2, 1.5, 7), COLOR.tronco, q.x + Math.cos(a) * 1.9, q.y + Math.sin(a) * 1.9, a + Math.PI / 2, 0.04);
  t.sombra(q.x, q.y, 1.2, 1.2, 0, 0.3);
}

/** La leña de la hoguera de señales: una pira de troncos cruzados en piso hasta unos 3 m, con más apoyados alrededor. */
function pira(t: Taller, color: (i: number) => number): void {
  for (let piso = 0; piso < 7; piso++) for (const s of [-1, 1]) {
    const l = 2.8 - piso * 0.22, d = (l / 2 - 0.25) * s, giro = (piso % 2) * Math.PI / 2 + (azar(piso, s, 5) - 0.5) * 0.15;
    t.pon(rollo(0.2, l, 6), color(piso * 2 + s), Math.cos(giro + Math.PI / 2) * d, piso * 0.4, Math.sin(giro + Math.PI / 2) * d, giro);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    t.pon(entre(cilindro(0.13, 0.1, 1, 5), new THREE.Vector3(Math.cos(a) * 2.1, -0.1, Math.sin(a) * 2.1), new THREE.Vector3(Math.cos(a) * 0.5, 2.6 + azar(i, 3, 5) * 0.6, Math.sin(a) * 0.5)), color(i + 3), 0, 0, 0);
  }
}

/** La hoguera de señales, en `grupo` (con su pie en el suelo): encendida (`llama`), la pira con su fuego vivo de muchas lenguas, chispas y una
 * columna de humo que se deshace; apagada (`humo`, lo que se ve entonces), la leña negra y un hilo de humo. */
export function hogueraDeSenales(grupo: THREE.Group): { llama: THREE.Object3D; humo: THREE.Object3D[] } {
  const viva = new Taller(() => 0), muerta = new Taller(() => 0), tonos = [COLOR.tronco, COLOR.madera, tono(COLOR.tronco, 0.8), COLOR.quemado];
  pira(viva, (i) => tonos[i % 4]!);
  pira(muerta, (i) => (i % 3 ? COLOR.carbon : COLOR.quemado));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = i ? 0.4 + 0.5 * azar(i, 1, 6) : 0;
    lengua(viva, Math.cos(a) * r, 1.6, Math.sin(a) * r, 0.9 - 0.05 * i, 3.4 + 2.2 * azar(i, 2, 6), [0xf07a22, 0xffc23d, 0xe8561c][i % 3]!, i * 1.7);
  }
  viva.humo.add(0, 5, 0, 40, 9, 0.35, 1.6, 0xffb040, 0.95);
  viva.humo.add(0, 6, 0, 60, 34, 4.5, 14, 0xc9c3b8, 0.6);
  muerta.humo.add(0, 2.5, 0, 14, 12, 1, 9, 0x8f8a84, 0.25);
  for (const t of [viva, muerta]) t.sombra(0, 0, 2.6, 2.6, 0, 0.4);
  const llama = new THREE.Group().add(...viva.mallas()), apagada = new THREE.Group().add(...muerta.mallas());
  grupo.add(llama, apagada);
  return { llama, humo: [apagada] };
}

/** Si `q` cae dentro del polígono `p`. */
function dentroDe(q: P, p: P[]): boolean {
  let d = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i]!.y > q.y) !== (p[j]!.y > q.y) && q.x < ((p[j]!.x - p[i]!.x) * (q.y - p[i]!.y)) / (p[j]!.y - p[i]!.y) + p[i]!.x) d = !d;
  return d;
}

/** Triángulos de Delaunay (Bowyer-Watson) de `ps`: índices de tres en tres. */
function delaunay(ps: P[]): number[] {
  const n = ps.length, M = 1e5, todos = [...ps, { x: -M, y: -M }, { x: M, y: -M }, { x: 0, y: M }];
  let tris: number[][] = [[n, n + 1, n + 2]];
  const circulo = (t: number[]) => {
    const [a, b, c] = t.map((i) => todos[i]!) as [P, P, P], d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
    const ux = ((a.x ** 2 + a.y ** 2) * (b.y - c.y) + (b.x ** 2 + b.y ** 2) * (c.y - a.y) + (c.x ** 2 + c.y ** 2) * (a.y - b.y)) / d;
    const uy = ((a.x ** 2 + a.y ** 2) * (c.x - b.x) + (b.x ** 2 + b.y ** 2) * (a.x - c.x) + (c.x ** 2 + c.y ** 2) * (b.x - a.x)) / d;
    return [ux, uy, (a.x - ux) ** 2 + (a.y - uy) ** 2];
  };
  let circ = tris.map(circulo);
  for (let i = 0; i < n; i++) {
    const q = todos[i]!, malos: number[] = [];
    circ.forEach(([x, y, r2], k) => { if ((q.x - x!) ** 2 + (q.y - y!) ** 2 < r2!) malos.push(k); });
    const bordes = new Map<string, number[]>();
    for (const k of malos) for (let e = 0; e < 3; e++) {
      const a = tris[k]![e]!, b = tris[k]![(e + 1) % 3]!, clave = a < b ? `${a},${b}` : `${b},${a}`;
      if (bordes.has(clave)) bordes.delete(clave); else bordes.set(clave, [a, b]);
    }
    const quedan = new Set(malos);
    tris = tris.filter((_, k) => !quedan.has(k));
    circ = circ.filter((_, k) => !quedan.has(k));
    for (const [a, b] of bordes.values()) { const t = [a!, b!, i]; tris.push(t); circ.push(circulo(t)); }
  }
  return tris.filter((t) => t.every((i) => i < n)).flat();
}

const TONOS_DE_ROCA = [COLOR.piedraOscura, COLOR.roca, COLOR.piedra, COLOR.piedraClara, COLOR.rocaClara].map((h) => new THREE.Color(h));
/** El tono de una cara de roca: más claro cuanto más `llana` (0 a 1), y un poco a su `suerte` (0 a 1). */
export const tonoDeRoca = (llana: number, suerte: number): THREE.Color => TONOS_DE_ROCA[Math.min(4, Math.max(0, Math.floor(llana * 4.2 - 0.6 + suerte * 1.2)))]!;

/** La roca: una cáscara de caras planas encima del suelo del campo, que tapa su relieve liso: el pie, 2 m fuera del borde y bajo tierra; por
 * dentro, puntos cada unos 4,5 m algo por encima del campo; las caras, de tonos de piedra según lo empinadas y un poco al azar. Encima, unos
 * peñascos sueltos; al pie, cantos pequeños. */
export function roca(t: Taller, poligono: P[]): void {
  const n = poligono.length, area = poligono.reduce((s, p, i) => s + p.x * poligono[(i + 1) % n]!.y - poligono[(i + 1) % n]!.x * p.y, 0) / 2, giro = Math.sign(area) || 1;
  // el borde, cada 4 m, y su pie sacado 2 m hacia fuera
  const borde: P[] = [], pie: P[] = [];
  poligono.forEach((a, i) => {
    const b = poligono[(i + 1) % n]!, l = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.round(l / 4));
    for (let k = 0; k < m; k++) borde.push({ x: a.x + ((b.x - a.x) * k) / m, y: a.y + ((b.y - a.y) * k) / m });
  });
  borde.forEach((p, i) => {
    const a = borde[(i + borde.length - 1) % borde.length]!, b = borde[(i + 1) % borde.length]!, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    pie.push({ x: p.x + (giro * dy * 2) / l, y: p.y - (giro * dx * 2) / l });
  });
  const ps: P[] = [...pie, ...borde], alto: number[] = [...pie.map((p) => t.h(p.x, p.y) - 0.3), ...borde.map((p) => t.h(p.x, p.y) + 0.15 + 0.3 * az(p.x, p.y, 30))];
  const xs = borde.map((p) => p.x), ys = borde.map((p) => p.y);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 4.5) for (let y = Math.min(...ys); y < Math.max(...ys); y += 4.5) {
    const q = { x: x + (az(x, y, 31) - 0.5) * 3, y: y + (az(x, y, 32) - 0.5) * 3 };
    if (dentroDe(q, poligono) && Math.min(...borde.map((b) => Math.hypot(b.x - q.x, b.y - q.y))) > 2) { ps.push(q); alto.push(t.h(q.x, q.y) + 0.2 + 0.6 * az(q.x, q.y, 33)); }
  }
  const tris = delaunay(ps);
  const caras: number[] = [];
  for (let k = 0; k < tris.length; k += 3) if (dentroDe({ x: (ps[tris[k]!]!.x + ps[tris[k + 1]!]!.x + ps[tris[k + 2]!]!.x) / 3, y: (ps[tris[k]!]!.y + ps[tris[k + 1]!]!.y + ps[tris[k + 2]!]!.y) / 3 }, pie)) caras.push(tris[k]!, tris[k + 1]!, tris[k + 2]!);
  // que el campo no asome por encima de una cara: se mira en su centro y a media arista, y se suben sus esquinas
  for (let vuelta = 0; vuelta < 3; vuelta++) for (let k = 0; k < caras.length; k += 3) {
    const [a, b, c] = [caras[k]!, caras[k + 1]!, caras[k + 2]!];
    let falta = 0;
    for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
      const x = ps[a]!.x * wa! + ps[b]!.x * wb! + ps[c]!.x * wc!, y = ps[a]!.y * wa! + ps[b]!.y * wb! + ps[c]!.y * wc!;
      falta = Math.max(falta, t.h(x, y) + 0.1 - (alto[a]! * wa! + alto[b]! * wb! + alto[c]! * wc!));
    }
    if (falta > 0) for (const i of [a, b, c]) if (i >= pie.length) alto[i]! += falta;
  }
  const pos: number[] = [], col: number[] = [];
  const v = (i: number) => new THREE.Vector3(ps[i]!.x, alto[i]!, ps[i]!.y);
  for (let k = 0; k < caras.length; k += 3) {
    let [A, B, C] = [v(caras[k]!), v(caras[k + 1]!), v(caras[k + 2]!)];
    const nrm = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A));
    if (nrm.y < 0) { [B, C] = [C, B]; nrm.negate(); }
    const c = tonoDeRoca(nrm.normalize().y, az(A.x, A.z, 34));
    pos.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
    for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  t.solido.push(g);
  // peñascos encima, cantos al pie
  const dentro = ps.slice(pie.length + borde.length).filter((q) => Math.min(...borde.map((b) => Math.hypot(b.x - q.x, b.y - q.y))) > 4);
  for (let i = 0; i < Math.min(6, Math.floor(dentro.length / 12)); i++) {
    const q = dentro[Math.floor(az(i, dentro.length, 35) * dentro.length)]!, r = 0.5 + 0.6 * az(q.x, q.y, 36);
    t.pon(canto(r * 1.3, r, r * 1.1, i), [COLOR.roca, COLOR.piedra][i % 2]!, q.x, t.h(q.x, q.y) + 0.3, q.y, az(q.x, q.y, 37) * 6);
  }
  pie.forEach((p, i) => { if (az(p.x, p.y, 38) < 0.3) t.suelo(canto(0.3, 0.22, 0.25, i), COLOR.piedraOscura, p.x, p.y, i, 0.05); });
}

/** El botín, en `q` (que se pisa: nada pasa de 0,6 m): sobre una piel tendida, sacos atados, ánforas, cestos, un arcón y lingotes de cobre
 * en piel de buey. */
export function botin(t: Taller, q: P, semilla: number): void {
  const r = (k: number) => az(q.x, q.y, 40 + k), giro = r(0) * 6, c = Math.cos(giro), s = Math.sin(giro), en = (u: number, v: number) => ({ x: q.x + u * c - v * s, y: q.y + u * s + v * c });
  t.suelo(cilindro(1.5, 1.5, 0.03, 7).scale(1.2, 1, 0.85), semilla % 2 ? COLOR.piel : COLOR.pielOscura, q.x, q.y, giro, 0.01);
  for (const [u, v, k] of [[-0.8, -0.4, 1], [-0.3, -0.7, 2], [-1.0, 0.3, 3]] as const) {
    const p = en(u, v);
    t.suelo(cilindro(0.27, 0.22, 0.42, 6), [COLOR.lona, COLOR.lonaVieja, tono(COLOR.paja, 0.85)][k % 3]!, p.x, p.y, r(k), 0);
    t.pon(cilindro(0.1, 0.08, 0.1, 5), COLOR.cuerda, p.x, t.h(p.x, p.y) + 0.4, p.y);
  }
  for (const [u, v] of [[0.5, -0.6], [0.85, -0.25]] as const) {
    const p = en(u, v), y = t.h(p.x, p.y);
    t.pon(cilindro(0.1, 0.2, 0.32, 7), COLOR.barro, p.x, y, p.y);
    t.pon(cilindro(0.2, 0.06, 0.16, 7), COLOR.barro, p.x, y + 0.32, p.y);
    t.pon(cilindro(0.06, 0.07, 0.1, 5), tono(COLOR.barro, 0.85), p.x, y + 0.48, p.y);
  }
  const cesto = en(0.2, 0.75);
  t.suelo(cilindro(0.24, 0.32, 0.34, 8, true), COLOR.zarzo, cesto.x, cesto.y, 0, 0);
  t.pon(cilindro(0.22, 0.22, 0.05, 8), COLOR.trigo, cesto.x, t.h(cesto.x, cesto.y) + 0.26, cesto.y);
  const arcon = en(0.9, 0.5), y = t.h(arcon.x, arcon.y);
  t.pon(caja(0.8, 0.42, 0.5), COLOR.madera, arcon.x, y, arcon.y, giro + 0.3);
  for (const d of [-0.25, 0.25]) { const p = { x: arcon.x + Math.cos(giro + 0.3) * d, y: arcon.y + Math.sin(giro + 0.3) * d }; t.pon(caja(0.06, 0.45, 0.53), COLOR.bronce, p.x, y, p.y, giro + 0.3); }
  for (let i = 0; i < 3; i++) {
    const p = en(-0.1, 0.05), gi = giro + i * 0.25, yi = t.h(p.x, p.y) + i * 0.06;
    t.pon(caja(0.5, 0.05, 0.3), COLOR.bronce, p.x, yi, p.y, gi);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) t.pon(caja(0.12, 0.05, 0.1), COLOR.bronce, p.x + (a! * 0.27 * Math.cos(gi) - b! * 0.16 * Math.sin(gi)), yi, p.y + (a! * 0.27 * Math.sin(gi) + b! * 0.16 * Math.cos(gi)), gi + a! * b! * 0.5);
  }
}

/** La barricada de (a) a (b): un tronco tumbado y, cada 1,2 m, un caballete de dos estacas afiladas cruzadas que lo atraviesan. */
export function barricada(t: Taller, a: P, b: P): void {
  const l = Math.hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / l, uy = (b.y - a.y) / l, giro = Math.atan2(uy, ux), m = Math.max(1, Math.ceil(l / 2));
  for (let i = 0; i < m; i++) { const x = a.x + ux * (i + 0.5) * (l / m), y = a.y + uy * (i + 0.5) * (l / m); t.pon(rollo(0.2, l / m + 0.05, 6), COLOR.tronco, x, t.h(x, y) + 0.45, y, giro); }
  for (let d = 0.4; d < l; d += 1.2) {
    const x = a.x + ux * d, y = a.y + uy * d, s = t.h(x, y);
    for (const lado of [-1, 1]) {
      const pie = new THREE.Vector3(x - uy * lado * 0.9, s - 0.1, y + ux * lado * 0.9), punta = new THREE.Vector3(x + uy * lado * 0.25, s + 1.5, y - ux * lado * 0.25);
      t.pon(entre(cilindro(0.07, 0.06, 1, 5), pie, punta), COLOR.madera, 0, 0, 0);
      t.pon(entre(cono(0.06, 1, 5), punta, punta.clone().add(punta.clone().sub(pie).normalize().multiplyScalar(0.3))), COLOR.estaca, 0, 0, 0);
    }
    t.sombra(x, y, 0.5, 1, giro, 0.25);
  }
}
