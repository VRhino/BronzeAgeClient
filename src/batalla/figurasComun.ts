// Las piezas comunes de las figuras de dibujo: formas, colores, contorno, cuerpo, brazos, piernas, cascos, escudos, armas y caballo.
// En las medidas del dibujo (un hombre mide 62, mirando a +z, su derecha en −x); el caballo, en metros.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CADERAS, LOMO, M, PATA, REPOSO_ARMA, type Jabalinas } from './figurasTropa';

export type V = [number, number, number];
export type G = THREE.BufferGeometry;

/** Cada pieza que se mueve: `con`, con contorno; `sin`, sin él; `lejos: false`, fuera de la de lejos. */
export interface Pieza { nombre: string; pivote: V; con: G[]; sin?: G[]; lejos?: false }
export interface Postura { rodilla: boolean; golpe: number; volteo: number | null; paso: { fase: number; velocidad: number }; jabalinas: Jabalinas | null; erizo: number | null; cuadro: boolean; muro: number | null; empujon: number }
/** Una tropa de dibujo. A pie, la de `lanza` estoca con `brazoDLucha` y las demás dan el tajo con `brazoD`; `postura`, lo suyo, después. */
export interface Tropa { tipo: 'pie' | 'montada' | 'carro'; piezas: (t: number, n: number) => Pieza[]; lanza?: boolean; postura?: (g: THREE.Group, p: Postura) => void }

export const K = 0.136 / 62;

/** El color `c`, más oscuro (`k` < 1) o más claro. */
export const tono = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

export const BR = 0xe6b04e, BRO = 0xa86e2a, BRD = 0xb8803a, MI = 0xdcb870, CU = 0x8a5230, CUO = 0x5f3820, LI = 0xf3ead6, RO = 0xb82a22, TEJA = 0x9a5236, CAPA = 0x8a1f1c, PI = 0xd19a68, PE = 0x4a2c18, MA = 0x8a5a2e, HI = 0xb4bdc7, T = 0x2a1608;

export function pintar(g: G, color: number): G {
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

const ARRIBA = new THREE.Vector3(0, 1, 0);
export function apuntar(g: G, a: V, dir: V): G {
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, new THREE.Vector3(...dir).normalize())).translate(...a);
}
export const resta = (b: V, a: V): V => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
export const mez = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const largo = (v: V) => Math.hypot(...v);
export const mas = (a: V, d: V, l: number): V => { const k = l / largo(d); return [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; };

/** La de lejos se hace con 4 lados o menos: los tubos, sin tapas; las bolas, de dos franjas; brazos y piernas, de tres lados y sin codos ni rodillas, y sin ojos. */
export const lejos = (n: number) => n <= 4;
export const tubo = (a: V, b: V, ra: number, rb: number, color: number, n: number) => pintar(apuntar(new THREE.CylinderGeometry(rb, ra, largo(resta(b, a)), n, 1, lejos(n)).translate(0, largo(resta(b, a)) / 2, 0), a, resta(b, a)), color);
export const bola = (c: V, r: number, color: number, n: number, e: V = [1, 1, 1]) => {
  const m = r < 4 && e[0] === 1 ? Math.max(4, n - 3) : n;
  return pintar(new THREE.SphereGeometry(r, m, lejos(n) ? 2 : Math.max(3, Math.round(m * 0.7))).scale(...e).translate(...c), color);
};
export const caja = (w: number, h: number, d: number, c: V, color: number, rx = 0, rz = 0) => pintar(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(...c), color);
export const disco = (c: V, r: number, grueso: number, color: number, n: number) => pintar(new THREE.CylinderGeometry(r, r, grueso, n).rotateX(Math.PI / 2).translate(...c), color);
export const hoja = (a: V, dir: V, l: number, ancho: number, color: number) => pintar(apuntar(new THREE.CylinderGeometry(0.3, ancho / 2, l, 4).translate(0, l / 2, 0).scale(1, 1, 0.35), a, dir), color);
export function cimera(c: V, r: number, grueso: number, color: number, n: number, deLado: boolean, arco = Math.PI): G {
  const g = new THREE.CylinderGeometry(r, r, grueso, n, 1, false, deLado ? Math.PI / 2 : 0.05 * Math.PI, deLado ? Math.PI : arco);
  return pintar((deLado ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2)).translate(...c), color);
}
/** El tronco: [radio, y, color] de abajo arriba. */
export function tronco(perfil: [number, number, number][], n: number): G {
  const tramos: G[] = [];
  for (let i = 0; i + 1 < perfil.length; i++) {
    const [r0, y0, c] = perfil[i]!, [r1, y1] = perfil[i + 1]!;
    tramos.push(pintar(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true).translate(0, (y0 + y1) / 2, 0), c));
  }
  return mergeGeometries(tramos)!.scale(1, 1, 0.75);
}

/** El contorno: una copia algo más gorda con las caras del revés. */
function contorno(g: G, grosor: number): G {
  const s = mergeVertices(new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position').clone()).setIndex(g.getIndex()!.clone()), 1e-7);
  s.computeVertexNormals();
  const p = s.getAttribute('position'), nr = s.getAttribute('normal'), i = s.getIndex()!;
  for (let k = 0; k < p.count; k++) {
    p.setXYZ(k, p.getX(k) + nr.getX(k) * grosor, p.getY(k) + nr.getY(k) * grosor, p.getZ(k) + nr.getZ(k) * grosor);
    nr.setXYZ(k, -nr.getX(k), -nr.getY(k), -nr.getZ(k));
  }
  for (let k = 0; k < i.count; k += 3) {
    const b = i.getX(k + 1);
    i.setX(k + 1, i.getX(k + 2));
    i.setX(k + 2, b);
  }
  return pintar(s, T);
}

export function unir(con: G[], sin: G[], grosor: number): G {
  const g = mergeGeometries(con)!;
  return mergeGeometries([g, ...sin, contorno(g, grosor)])!;
}

// ---- el hombre ----

export const HOMBRO_D: V = [-10, 45, 0], HOMBRO_I: V = [10, 45, 0];

export function brazo(h: V, c: V, m: V, manga: number, antebrazo: number, lados: number): G[] {
  const n = Math.max(lejos(lados) ? 3 : 4, lados - 2);
  return [tubo(h, c, 2.8, 2.5, PI, n), tubo(h, mez(h, c, 0.55), 3.7, 3.4, manga, n), ...(lejos(lados) ? [] : [bola(c, 2.5, PI, n)]), tubo(c, m, 2.5, 2.3, antebrazo, n), bola(m, 3.3, PI, n)];
}
function pierna(x: number, espinilla: number, lados: number): G[] {
  const n = Math.max(lejos(lados) ? 3 : 4, lados - 2);
  const cadera: V = [x, 27, 0], rodilla: V = [x, 14, 0.8], tobillo: V = [x, 3.2, 0];
  return [tubo(cadera, rodilla, 3.3, 2.9, PI, n), ...(lejos(lados) ? [] : [bola(rodilla, 2.9, PI, n)]), tubo(rodilla, tobillo, 2.9, 2.2, espinilla, n), caja(4.6, 3.2, 8.6, [x, 1.6, 2.2], CUO)];
}
export const piernas = (espinilla: number, n: number): Pieza[] => [
  { nombre: 'piernaD', pivote: [-4.6, 27, 0], con: pierna(-4.6, espinilla, n) },
  { nombre: 'piernaI', pivote: [4.6, 27, 0], con: pierna(4.6, espinilla, n) },
];
/** La cabeza: la cara, el pelo y la barba (`barba` nula, lampiño). */
export const cara = (n: number, pelo = PE, barba: number | null = PE): G[] => [bola([0, 54.5, 0.6], 8.7, PI, n), bola([0, 55, -1.8], 8.6, pelo, n), ...(barba === null ? [] : [bola([0, 49.3, 4.4], 5.4, barba, Math.max(3, n - 2), [1.05, 0.8, 0.7])])];
export const ojos = (n: number): G[] => lejos(n) ? [] : [-3.2, 3.2].map((x) => caja(1.7, 2.2, 1, [x, 55.5, 8.4], T));
export const perfil = (falda: number, cinto: number, pecho: number, pteruges?: number): [number, number, number][] => [
  [11, 13.5, LI], [10.6, 15.5, falda], ...(pteruges ? [[9.3, 20, pteruges] as [number, number, number]] : []), [7.6, 26.5, cinto], [7.7, 29.5, pecho], [9, 38, pecho], [10.2, 42.5, pecho], [7.5, 46.5, PI], [3.8, 48, PI],
];
export const hombreras = (color: number): G[] => [-1, 1].map((s) => caja(7, 2.2, 12, [s * 6.5, 46, 0], color, 0, -s * 0.35));
export const capa = (y0: number, y1: number, r0: number, r1: number, color: number, n: number, arco = 2.3) => pintar(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true, Math.PI - arco / 2, arco).translate(0, (y0 + y1) / 2, 0).scale(1, 1, 0.85), color);

// ---- cascos ----

export const corintio = (n: number, color = BR): { con: G[]; sin: G[] } => ({ con: [bola([0, 54.2, 0.3], 9.6, color, n, [1, 1.12, 1.05])], sin: [caja(10, 2.2, 2, [0, 56, 9.6], T), caja(2.8, 8, 2, [0, 51, 9.7], T)] });
export const conico = (n: number): G[] => [pintar(new THREE.ConeGeometry(9.5, 18, n).translate(0, 68.5, 0.3), BR), tubo([0, 58, 0.3], [0, 60, 0.3], 9.7, 9.7, BRO, n)];
export const tracio = (n: number, cresta?: number): G[] => [
  pintar(new THREE.SphereGeometry(10.6, n, Math.round(n * 0.7), 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 55, -1.8), BR),
  pintar(new THREE.CylinderGeometry(10.2, 8.8, 7, lejos(n) ? 2 : n, 1, true, Math.PI - 1.5, 3).translate(0, 50.5, -1.8), BR),
  caja(14, 1.4, 5, [0, 56.5, 8.6], BR, 0.25), ...[-1, 1].map((s) => caja(2, 8, 7, [s * 8.3, 50.5, 2], BR)), ...(cresta === undefined ? [] : [cimera([0, 61, -2], 9, 4, cresta, n, false)]),
];
/** El casquete: media bola sobre la cabeza con su borde. */
export const casquete = (color: number, borde: number, n: number): G[] => [pintar(new THREE.SphereGeometry(9.6, n, Math.round(n * 0.45), 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0, 57, -0.8), color), tubo([0, 56.2, -0.8], [0, 57.8, -0.8], 9.9, 9.9, borde, n)];
/** El capuchón de tela (la tiara persa): envuelve la cabeza dejando el hueco de la cara, más alto por detrás, con la punta vencida adelante, y baja por la nuca hasta los hombros. */
export function capucha(color: number, n: number): G[] {
  const hueco = 1.7, c: V = [0, 55, -1.2];
  const partes = [new THREE.SphereGeometry(10.8, n + 2, Math.max(2, Math.round(n * 0.4)), 0, Math.PI * 2, 0, Math.PI * 0.4), new THREE.SphereGeometry(10.8, n + 2, Math.max(2, Math.round(n * 0.6)), Math.PI / 2 + hueco / 2, Math.PI * 2 - hueco, Math.PI * 0.4, Math.PI * 0.42)];
  return partes.map((g) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), arriba = Math.max(0, y / 10.8), abajo = Math.max(0, -y / 10.8), ancho = 1 + 0.75 * abajo ** 1.5;
      p.setXYZ(i, x * ancho, y + 7 * arriba ** 2 * (1 - 0.4 * z / 10.8), z * ancho + 6 * arriba ** 4);
    }
    g.computeVertexNormals();
    return pintar(g.translate(...c), color);
  });
}
/** La cinta de la frente, que asoma por detrás del pelo. */
export const cinta = (color: number, n: number): G[] => [tubo([0, 56, -0.6], [0, 58.6, -0.6], 10, 10, color, n)];

// ---- armas y escudos ----

export const espada = (m: V, dir: V, color: number, n: number, l = 26, ancho = 6.5): G[] => [bola(mas(m, dir, -3.2), 1.6, BR, n), tubo(mas(m, dir, -3), mas(m, dir, 2), 1.2, 1.2, CUO, 4), caja(8, 1.6, 2.6, mas(m, dir, 2.6), BR), hoja(mas(m, dir, 3), dir, l, ancho, color)];
/** Media hoja de hacha en el plano del frente, hacia `lado` (−1, la derecha del hombre). */
export const filo = (c: V, r: number, grueso: number, color: number, n: number, lado: number) => pintar(new THREE.CylinderGeometry(r, r, grueso, n, 1, false, lado < 0 ? Math.PI : 0, Math.PI).rotateX(Math.PI / 2).translate(...c), color);
export const lanza = (m: V, dir: V, arriba: number, abajo: number, punta: number, moharra = 11): G[] => [
  tubo(mas(m, dir, -abajo), mas(m, dir, arriba), 1.25, 1.25, MA, 4), hoja(mas(m, dir, arriba - 1), dir, moharra, 3.9, punta), tubo(mas(m, dir, -abajo - 3), mas(m, dir, -abajo), 0.4, 1.5, BRO, 4),
];
export const ESCUDO: V = [12, 31, 10];
/** Una tabla curvada hacia atrás por los lados (escudos de torre): de `w` × `h`, centrada en `c`; con `otro`, en cuadros de los dos colores. */
export function tabla(w: number, h: number, grueso: number, curva: number, c: V, color: number, otro?: number): G {
  const cols = otro === undefined ? 6 : 4, filas = otro === undefined ? 1 : Math.round(h / (w / 4));
  const g = new THREE.BoxGeometry(w, h, grueso, cols, filas, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - curva * (p.getX(i) / (w / 2)) ** 2);
  g.computeVertexNormals();
  if (otro === undefined) return pintar(g.translate(...c), color);
  const s = g.toNonIndexed(), q = s.getAttribute('position'), a = new Float32Array(q.count * 3), uno = new THREE.Color(color), dos = new THREE.Color(otro);
  for (let k = 0; k < q.count; k += 3) {
    const x = (q.getX(k) + q.getX(k + 1) + q.getX(k + 2)) / 3, y = (q.getY(k) + q.getY(k + 1) + q.getY(k + 2)) / 3;
    const cc = (Math.floor(((x + w / 2) / w) * cols) + Math.floor(((y + h / 2) / h) * filas)) % 2 ? dos : uno;
    for (let j = 0; j < 3; j++) a.set([cc.r, cc.g, cc.b], (k + j) * 3);
  }
  s.deleteAttribute('uv');
  return mergeVertices(s.setAttribute('color', new THREE.BufferAttribute(a, 3)).translate(...c));
}
/** El escudo de mimbre: de cerca, trenzado en cuadros. */
export const mimbre = (w: number, h: number, grueso: number, curva: number, c: V, n: number) => (lejos(n) ? caja(w, h, grueso, c, MI) : tabla(w, h, grueso, curva, c, MI, tono(MI, 0.72)));
/** Lo que solo se ve de cerca: fuera de la de lejos. */
export const deCerca = (n: number, gs: G[]): G[] => (lejos(n) ? [] : gs);
/** Una lámina plana con la forma de `puntos` (x, y), mirando a +z, centrada en el grueso. */
export const lamina = (puntos: [number, number][], grueso: number, color: number) => mergeVertices(pintar(new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(([x, y]) => new THREE.Vector2(x, y))), { depth: grueso, bevelEnabled: false }).translate(0, 0, -grueso / 2), color));
/** Una estrella de `puntas` en el plano xy, mirando a +z. */
export function estrella(c: V, r: number, puntas: number, color: number): G {
  const s = new THREE.Shape();
  for (let i = 0; i < 2 * puntas; i++) {
    const a = (i * Math.PI) / puntas, l = i % 2 ? r * 0.45 : r;
    s[i ? 'lineTo' : 'moveTo'](l * Math.sin(a), l * Math.cos(a));
  }
  return mergeVertices(pintar(new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }).translate(...c), color));
}
/** Bolitas en corro (los clavos de una rodela, los rayos de un sol). */
export const corro = (c: V, r: number, k: number, tam: number, color: number): G[] => Array.from({ length: k }, (_, i) => bola([c[0] + r * Math.sin((i * 2 * Math.PI) / k), c[1] + r * Math.cos((i * 2 * Math.PI) / k), c[2]], tam, color, 4));
export const aspis = (fondo: number, n: number, borde = BR) => [disco(ESCUDO, 17, 2.4, borde, Math.round(1.5 * n)), disco(ESCUDO, 15, 2.7, fondo, Math.round(1.5 * n))];
export const TORO = new THREE.Shape().moveTo(-9, 6).bezierCurveTo(-8, 1, -5, 0, -3.5, 0).bezierCurveTo(-4, -5, -2, -9, 0, -9).bezierCurveTo(2, -9, 4, -5, 3.5, 0).bezierCurveTo(5, 0, 8, 1, 9, 6).bezierCurveTo(6, 3, 4, 4, 2, 4).lineTo(-2, 4).bezierCurveTo(-4, 4, -6, 3, -9, 6);

/** El brazo del escudo: el escudo, con su brazo, en la izquierda. */
export const brazoI = (manga: number, escudo: G[], n: number, sin: G[] = []): Pieza => ({ nombre: 'brazoI', pivote: HOMBRO_I, con: [...brazo(HOMBRO_I, [15, 34, 3], [11, 32, 8], manga, PI, n), ...escudo], sin });
/** La lanza en la derecha: derecha en reposo (`brazoD`) y en alto para la estocada (`brazoDLucha`). */
export const lanzas = (manga: number, punta: number, moharra: number, n: number, arriba = 52, abajo = 29): Pieza[] => [
  { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-14, 36, -1], [-15, 31, 7], manga, PI, n), ...lanza([-15, 31, 7], [0, 1, 0], arriba, abajo, punta, moharra)] },
  { nombre: 'brazoDLucha', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 50, -5], [-13, 55, 3], manga, PI, n), ...lanza([-13, 55, 3], [0, -0.1, 1], arriba - 4, abajo + 3, punta, moharra)], lejos: false },
];

// ---- el caballo y su jinete ----

let hombro: THREE.Vector3 | null = null;
export const hombroJinete = () => (hombro ??= new THREE.Vector3(HOMBRO_D[0] * KJ, LOMO + (HOMBRO_D[1] - 26) * KJ, 0));
const KJ = 0.88 * K;
export const jinete = (g: G) => g.translate(0, -26, 0).scale(KJ, KJ, KJ).translate(0, LOMO, 0);
export const metros = (g: G) => g.scale(M, M, M);

/** Un paño sobre el lomo, en media caña: de radio `r`, largo `l` y bajando `baja` rad de más por cada lado. */
export const manta = (r: number, l: number, baja: number, color: number) => pintar(new THREE.CylinderGeometry(r, r, l, 12, 1, true, Math.PI / 2 - baja, Math.PI + 2 * baja).rotateX(Math.PI / 2).translate(0, 0.86, -0.02), color);

/** El caballo (en metros): cuerpo, cuello, cabeza con hocico y orejas, crin y cola; lo de encima va en `encima`. */
export function caballo(pelaje: number, crin: number, n: number, encima: G[] = []): G[] {
  return [
    bola([0, 0.86, -0.05], 1, pelaje, n, [0.29, 0.29, 0.74]), bola([0, 0.9, 0.48], 1, pelaje, n, [0.27, 0.31, 0.3]), bola([0, 0.92, -0.48], 1, pelaje, n, [0.3, 0.3, 0.32]),
    tubo([0, 1.0, 0.55], [0, 1.55, 0.9], 0.21, 0.13, pelaje, n), bola([0, 1.58, 0.95], 0.13, pelaje, n), tubo([0, 1.6, 0.95], [0, 1.33, 1.27], 0.12, 0.085, pelaje, n), bola([0, 1.32, 1.27], 0.09, PE, n),
    ...[-1, 1].map((s) => tubo([s * 0.06, 1.66, 0.92], [s * 0.08, 1.8, 0.88], 0.035, 0.008, pelaje, 4)),
    tubo([0, 1.12, 0.5], [0, 1.7, 0.87], 0.075, 0.05, crin, n), tubo([0, 1.0, -0.74], [0, 0.5, -0.95], 0.09, 0.04, crin, n),
    ...encima,
  ].map(metros);
}
/** Las cuatro patas, con rodilla, calza y casco, cada una colgando de su cadera. */
export function patas(pelaje: number, calza: number, n: number): Pieza[] {
  const pata = (z: number) => {
    const rodilla: V = z > 0 ? [0, -0.36, 0.04] : [0, -0.3, -0.09];
    return [tubo([0, 0.05, 0], rodilla, z > 0 ? 0.085 : 0.1, 0.055, pelaje, n), bola(rodilla, 0.055, pelaje, n), tubo(rodilla, [0, -0.45, 0.01], 0.045, 0.042, pelaje, n), tubo([0, -0.45, 0.01], [0, -0.62, 0], 0.042, 0.042, calza, n), tubo([0, -0.62, 0.01], [0, -0.7, 0.03], 0.048, 0.06, 0x33261c, n)].map(metros);
  };
  return CADERAS.map((c, i): Pieza => ({ nombre: `pata${i}`, pivote: [c.x, PATA, c.z], con: pata(c.z).map((g) => g.translate(c.x, PATA, c.z)) }));
}
export const piernaJinete = (s: number, t: number, n: number, canilla = CU) => [tubo([s * 5, 26, 1], [s * 12, 22, 11], 3.3, 3, t, n), bola([s * 12, 22, 11], 3, t, n), tubo([s * 12, 22, 11], [s * 12, 7, 7], 2.9, 2.4, canilla, n), caja(4.4, 3, 8, [s * 12, 6, 9], CUO)];
/** El arma del jinete, en la derecha: el brazo y la lanza en reposo. */
export const lanzaJinete = (t: number, n: number, punta: number, arriba = 62, abajo = 36): Pieza => {
  const dir: V = [0, Math.cos(REPOSO_ARMA), Math.sin(REPOSO_ARMA)];
  return { nombre: 'arma', pivote: hombroJinete().toArray() as V, con: [...brazo(HOMBRO_D, [-14, 37, -2], [-14, 36, 7], t, PI, n), ...lanza([-14, 36, 7], dir, arriba, abajo, punta)].map(jinete) };
};
