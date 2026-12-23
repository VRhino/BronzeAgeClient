// Las figuras de batalla con el aspecto de los dibujos de la interfaz nueva (Víctor, 2026-12-23), de momento cuatro de muestra: formas de
// pocos lados con volumen, colores por vértice y el contorno oscuro de los dibujos (una copia de cada pieza con las caras del revés, algo
// más gorda). Cada pieza que se mueve es una sola geometría: el cuerpo, el brazo del arma con su arma, el del escudo con su escudo y las dos
// piernas; y otra entera, quieta y más simple, para verlas de lejos. Se dibujan en las medidas del dibujo (un hombre mide 62, los pies en
// 0, mirando a +z: su derecha es −x) y se pasan a las de la figura (0,136 de alto).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CADERAS, LOMO, M, PATA, REPOSO_ARMA } from './figurasTropa';

type V = [number, number, number];
type G = THREE.BufferGeometry;

/** Las tropas que ya tienen figura de dibujo, a pie o a caballo. */
export const DIBUJO: Record<string, 'pie' | 'montada'> = { espadachines_bronce: 'pie', hoplitas_ciudadanos: 'pie', espartiatas: 'pie', companeros: 'montada' };
const DE_LANZA = new Set(['hoplitas_ciudadanos', 'espartiatas']);

const K = 0.136 / 62;
/** El grosor del contorno, de cerca y de lejos (en las medidas del dibujo). */
const CONTORNO = { cerca: 1.1, lejos: 1.8 };
/** Los lados de las formas redondas, de cerca y de lejos. */
const LADOS = { cerca: 8, lejos: 4 };

const BR = 0xe6b04e, BRO = 0xa86e2a, CU = 0x8a5230, CUO = 0x5f3820, LI = 0xf3ead6, RO = 0xb82a22, CAPA = 0x8a1f1c, PI = 0xd19a68, PE = 0x4a2c18, MA = 0x8a5a2e, HI = 0xb4bdc7, T = 0x2a1608;
const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });

function pintar(g: G, color: number): G {
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

const ARRIBA = new THREE.Vector3(0, 1, 0);
/** `g`, que va a lo largo de +y desde el origen, puesta de `a` hacia `dir`. */
function apuntar(g: G, a: V, dir: V): G {
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ARRIBA, new THREE.Vector3(...dir).normalize())).translate(...a);
}
const resta = (b: V, a: V): V => [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
const mez = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const largo = (v: V) => Math.hypot(...v);
const mas = (a: V, d: V, l: number): V => { const k = l / largo(d); return [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; };

const tubo = (a: V, b: V, ra: number, rb: number, color: number, n: number) => pintar(apuntar(new THREE.CylinderGeometry(rb, ra, largo(resta(b, a)), n).translate(0, largo(resta(b, a)) / 2, 0), a, resta(b, a)), color);
/** Las bolas chicas (manos, codos, rodillas), con menos lados. */
const bola = (c: V, r: number, color: number, n: number, e: V = [1, 1, 1]) => {
  const m = r < 4 && e[0] === 1 ? Math.max(4, n - 3) : n;
  return pintar(new THREE.SphereGeometry(r, m, Math.max(3, Math.round(m * 0.7))).scale(...e).translate(...c), color);
};
const caja = (w: number, h: number, d: number, c: V, color: number, rx = 0, rz = 0) => pintar(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(...c), color);
/** Un disco de cara a +z (los escudos). */
const disco = (c: V, r: number, grueso: number, color: number, n: number) => pintar(new THREE.CylinderGeometry(r, r, grueso, n).rotateX(Math.PI / 2).translate(...c), color);
/** Una hoja plana en punta (espada o moharra), ancha en x, de `a` hacia `dir`. */
const hoja = (a: V, dir: V, l: number, ancho: number, color: number) => pintar(apuntar(new THREE.CylinderGeometry(0.3, ancho / 2, l, 4).translate(0, l / 2, 0).scale(1, 1, 0.35), a, dir), color);
/** La rueda de cimera, de lado a lado (media) o de delante atrás (`arco` de ella, desde la frente y bajando por la nuca). */
function cimera(c: V, r: number, grueso: number, color: number, n: number, deLado: boolean, arco = Math.PI): G {
  const g = new THREE.CylinderGeometry(r, r, grueso, n, 1, false, deLado ? Math.PI / 2 : 0.05 * Math.PI, deLado ? Math.PI : arco);
  return pintar((deLado ? g.rotateX(Math.PI / 2) : g.rotateZ(Math.PI / 2)).translate(...c), color);
}
/** El tronco de abajo arriba: cada tramo, de su [radio, y] al siguiente, con su color; aplastado de delante atrás. */
function tronco(perfil: [number, number, number][], n: number): G {
  const tramos: G[] = [];
  for (let i = 0; i + 1 < perfil.length; i++) {
    const [r0, y0, c] = perfil[i]!, [r1, y1] = perfil[i + 1]!;
    tramos.push(pintar(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true).translate(0, (y0 + y1) / 2, 0), c));
  }
  return mergeGeometries(tramos)!.scale(1, 1, 0.75);
}

/** La copia del contorno: las caras del revés, hacia fuera por la normal suavizada (los vértices unidos antes por posición, para que no se
 * abra en las aristas) y en marrón muy oscuro. Con caras delanteras solo se ve por el borde. */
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

/** Una pieza: lo que lleva contorno y los detalles que no (ojos, emblemas, correas), ya en las medidas de la figura. */
function pieza(con: G[], sin: G[], grosor: number): G {
  const g = mergeGeometries(con)!;
  return mergeGeometries([g, ...sin, contorno(g, grosor)])!;
}

interface Pieza { nombre: string; pivote: V; con: G[]; sin?: G[] }

// ---- a pie ----

const HOMBRO_D: V = [-10, 45, 0], HOMBRO_I: V = [10, 45, 0];

function brazo(h: V, c: V, m: V, manga: number, antebrazo: number, lados: number): G[] {
  const n = Math.max(4, lados - 2);
  return [tubo(h, c, 2.8, 2.5, PI, n), tubo(h, mez(h, c, 0.55), 3.7, 3.4, manga, n), bola(c, 2.5, PI, n), tubo(c, m, 2.5, 2.3, antebrazo, n), bola(m, 3.3, PI, n)];
}
function pierna(x: number, espinilla: number, lados: number): G[] {
  const n = Math.max(4, lados - 2);
  const cadera: V = [x, 27, 0], rodilla: V = [x, 14, 0.8], tobillo: V = [x, 3.2, 0];
  return [tubo(cadera, rodilla, 3.3, 2.9, PI, n), bola(rodilla, 2.9, PI, n), tubo(rodilla, tobillo, 2.9, 2.2, espinilla, n), caja(4.6, 3.2, 8.6, [x, 1.6, 2.2], CUO)];
}
const cara = (n: number): G[] => [bola([0, 54.5, 0.6], 8.7, PI, n), bola([0, 55, -1.8], 8.6, PE, n), bola([0, 49.3, 4.4], 5.4, PE, n, [1.05, 0.8, 0.7])];
const ojos = (): G[] => [-3.2, 3.2].map((x) => caja(1.7, 2.2, 1, [x, 55.5, 8.4], T));
/** El yelmo corintio, que tapa la cara, con su abertura en T. */
const corintio = (n: number): { con: G[]; sin: G[] } => ({ con: [bola([0, 54.2, 0.3], 9.6, BR, n, [1, 1.12, 1.05])], sin: [caja(10, 2.2, 2, [0, 56, 9.6], T), caja(2.8, 8, 2, [0, 51, 9.7], T)] });
const espada = (m: V, dir: V, color: number, n: number): G[] => [bola(mas(m, dir, -3.2), 1.6, BR, n), tubo(mas(m, dir, -3), mas(m, dir, 2), 1.2, 1.2, CUO, 4), caja(8, 1.6, 2.6, mas(m, dir, 2.6), BR), hoja(mas(m, dir, 3), dir, 26, 6.5, color)];
const lanza = (m: V, dir: V, arriba: number, abajo: number, punta: number, moharra = 11): G[] => [
  tubo(mas(m, dir, -abajo), mas(m, dir, arriba), 1.25, 1.25, MA, 4), hoja(mas(m, dir, arriba - 1), dir, moharra, 3.9, punta), tubo(mas(m, dir, -abajo - 3), mas(m, dir, -abajo), 0.4, 1.5, BRO, 4),
];
/** El aspis: el borde de bronce y el fondo, que se ve por delante y por detrás. */
const ESCUDO: V = [12, 31, 10];
const aspis = (fondo: number, n: number) => [disco(ESCUDO, 17, 2.4, BR, Math.round(1.5 * n)), disco(ESCUDO, 15, 2.7, fondo, Math.round(1.5 * n))];

/** La capa a la espalda: un trozo de cono abierto de `y0` (radio `r0`) a `y1` (radio `r1`). */
const capa = (y0: number, y1: number, r0: number, r1: number, color: number, n: number) => pintar(new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true, Math.PI - 1.15, 2.3).translate(0, (y0 + y1) / 2, 0).scale(1, 1, 0.85), color);

/** El tronco: [radio, y, color] de abajo arriba; la falda acampanada con el ribete blanco abajo, el cinto, el pecho y el cuello. */
const perfil = (falda: number, cinto: number, pecho: number, pteruges?: number): [number, number, number][] => [
  [11, 13.5, LI], [10.6, 15.5, falda], ...(pteruges ? [[9.3, 20, pteruges] as [number, number, number]] : []), [7.6, 26.5, cinto], [7.7, 29.5, pecho], [9, 38, pecho], [10.2, 42.5, pecho], [7.5, 46.5, PI], [3.8, 48, PI],
];

function aPie(id: string, t: number, n: number): Pieza[] {
  const piernas = (espinilla: number): Pieza[] => [
    { nombre: 'piernaD', pivote: [-4.6, 27, 0], con: pierna(-4.6, espinilla, n) },
    { nombre: 'piernaI', pivote: [4.6, 27, 0], con: pierna(4.6, espinilla, n) },
  ];
  // el brazo del escudo: del hombro izquierdo a la mano, detrás del escudo
  const brazoI = (manga: number, escudo: G[], sin: G[] = []): Pieza => ({ nombre: 'brazoI', pivote: HOMBRO_I, con: [...brazo(HOMBRO_I, [15, 34, 3], [11, 32, 8], manga, PI, n), ...escudo], sin });
  // la lanza: de pie, apoyada en el suelo; luchando y en el muro, en alto sobre el hombro y tendida al frente
  const lanzas = (manga: number, punta: number, moharra: number): Pieza[] => [
    { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-14, 36, -1], [-15, 31, 7], manga, PI, n), ...lanza([-15, 31, 7], [0, 1, 0], 52, 29, punta, moharra)] },
    { nombre: 'brazoDLucha', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 50, -5], [-13, 55, 3], manga, PI, n), ...lanza([-13, 55, 3], [0, -0.1, 1], 48, 32, punta, moharra)] },
  ];
  if (id === 'espadachines_bronce') {
    // casco cónico alto, la cara con barba, túnica con cinto y tahalí de cuero, y la vaina a la cadera izquierda
    const cuerpo: Pieza = {
      nombre: 'cuerpo', pivote: [0, 0, 0],
      con: [tronco(perfil(t, CU, t), n), ...cara(n), pintar(new THREE.ConeGeometry(9.5, 18, n).translate(0, 68.5, 0.3), BR), tubo([0, 58, 0.3], [0, 60, 0.3], 9.7, 9.7, BRO, n), tubo([9, 27, -3], [12, 12, -7], 1.8, 1.5, CUO, n)],
      sin: [...ojos(), caja(2.4, 34, 15.5, [0, 35.5, 0], CUO, 0, 0.69)],
    };
    // la espada de hoja ancha en alto; el escudo redondo de bronce, con anillos y bollón; brazaletes de cuero
    const dir: V = [-0.15, 1, 0.1];
    return [
      cuerpo,
      { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 40, 4], [-15, 50, 8], t, CU, n), ...espada([-15, 50, 8], dir, BR, n)] },
      brazoI(t, [disco(ESCUDO, 14, 2, BRO, Math.round(1.5 * n)), disco(ESCUDO, 12.5, 2.2, BR, Math.round(1.5 * n)), bola([12, 31, 11.4], 3, BR, n)], [disco(ESCUDO, 8, 2.4, BRO, Math.round(1.5 * n)), disco(ESCUDO, 6.5, 2.5, BR, Math.round(1.5 * n))]),
      ...piernas(CU),
    ];
  }
  const yelmo = corintio(n);
  if (id === 'hoplitas_ciudadanos') {
    // coraza de lino blanca, con el cinto y las hombreras del color del dueño y las tiras blancas; cimera roja de delante atrás; el aspis del
    // color del dueño con la cabeza de toro blanca
    const cuerpo: Pieza = {
      nombre: 'cuerpo', pivote: [0, 0, 0],
      con: [tronco(perfil(t, t, LI, LI), n), ...yelmo.con, cimera([0, 59, -1], 13, 5.5, RO, n, false, 1.25 * Math.PI), ...[-1, 1].map((s) => caja(7, 2.2, 12, [s * 6.5, 46, 0], t, 0, -s * 0.35))],
      sin: yelmo.sin,
    };
    const toro = [bola([12, 30, 11.6], 4, LI, n, [1, 1.15, 0.4]), ...[-1, 1].map((s) => caja(7, 1.8, 1.4, [12 + s * 5, 35, 11.6], LI, 0, -s * 0.5))];
    return [cuerpo, ...lanzas(t, BR, 11), brazoI(t, aspis(t, n), toro), ...piernas(BR)];
  }
  // los espartiatas: coraza de bronce, la falda del color del dueño, capa roja a la espalda con el ribete del dueño, la cimera cruzada, grande, y
  // el aspis blanco con la lambda roja; lanza con punta de hierro
  const cuerpo: Pieza = {
    nombre: 'cuerpo', pivote: [0, 0, 0],
    con: [tronco(perfil(t, BR, BR), n), ...yelmo.con, cimera([0, 58, -0.5], 15.5, 5.5, RO, n, true), capa(27, 46, 10.6, 9.5, CAPA, n), capa(24, 27, 10.8, 10.6, t, n)],
    sin: yelmo.sin,
  };
  const lambda = [-1, 1].map((s) => caja(2.4, 18, 1.4, [12 + s * 3, 31, 11.6], RO, 0, s * 0.33));
  return [cuerpo, ...lanzas(t, HI, 13), brazoI(t, aspis(LI, n), lambda), ...piernas(BR)];
}

// ---- a caballo: los compañeros ----

/** El hombro del brazo de la lanza del jinete, en las medidas de la figura: la lanza gira desde él. */
let hombro: THREE.Vector3 | null = null;
export const hombroJinete = () => (hombro ??= new THREE.Vector3(HOMBRO_D[0] * KJ, LOMO + (HOMBRO_D[1] - 26) * KJ, 0));
/** El jinete, algo menor que el de a pie, como en el dibujo, para que el caballo no quede chico. */
const KJ = 0.88 * K;
/** Del dibujo del jinete (la cintura en 26) a la figura, sentado en el lomo. */
const jinete = (g: G) => g.translate(0, -26, 0).scale(KJ, KJ, KJ).translate(0, LOMO, 0);
const metros = (g: G) => g.scale(M, M, M);

function companeros(t: number, n: number): Pieza[] {
  const CAST = 0x5b3b27, CRIN = 0x24160e, LEOPARDO = 0xe3ab4a, MANCHA = 0x5b3716, CASCO = 0x33261c;
  // el caballo castaño oscuro: el cuerpo, el pecho, el cuello arqueado, la cabeza con su hocico y las orejas, la crin y la cola negras
  const caballo = [
    bola([0, 0.86, -0.05], 1, CAST, n, [0.29, 0.29, 0.74]), bola([0, 0.9, 0.48], 1, CAST, n, [0.27, 0.31, 0.3]), bola([0, 0.92, -0.48], 1, CAST, n, [0.3, 0.3, 0.32]),
    tubo([0, 1.0, 0.55], [0, 1.55, 0.9], 0.21, 0.13, CAST, n), bola([0, 1.58, 0.95], 0.13, CAST, n), tubo([0, 1.6, 0.95], [0, 1.33, 1.27], 0.12, 0.085, CAST, n), bola([0, 1.32, 1.27], 0.09, PE, n),
    ...[-1, 1].map((s) => tubo([s * 0.06, 1.66, 0.92], [s * 0.08, 1.8, 0.88], 0.035, 0.008, CAST, 4)),
    tubo([0, 1.12, 0.5], [0, 1.7, 0.87], 0.075, 0.05, CRIN, n), tubo([0, 1.0, -0.74], [0, 0.5, -0.95], 0.09, 0.04, CRIN, n),
    // la piel de leopardo de silla, con el ribete del color del dueño
    caja(0.64, 0.3, 0.8, [0, 1.02, -0.02], LEOPARDO), caja(0.66, 0.1, 0.82, [0, 0.85, -0.02], t),
  ].map(metros);
  const manchas = [-1, 1].flatMap((s) => [[0.15, 1.05], [-0.15, 0.98], [0.02, 1.1], [-0.28, 1.08], [0.28, 0.98]].map(([z, y]) => caja(0.02, 0.07, 0.08, [s * 0.325, y!, z!], MANCHA))).map(metros);
  // el jinete: coraza de lino blanca con el cinto del dueño, casco tracio de bronce con cimera roja, capa roja al viento y botas altas
  const tracio = [
    pintar(new THREE.SphereGeometry(9.4, n, Math.round(n * 0.7), 0, Math.PI * 2, 0, Math.PI * 0.55).translate(0, 54.5, 0.3), BR),
    caja(14, 1.4, 5, [0, 56.5, 8.6], BR, 0.25), ...[-1, 1].map((s) => caja(2, 8, 7, [s * 8.3, 50.5, 2], BR)), cimera([0, 61, -2], 9, 4, RO, n, false),
  ];
  const piernaJinete = (s: number) => [tubo([s * 5, 26, 1], [s * 12, 22, 11], 3.3, 3, t, n), bola([s * 12, 22, 11], 3, t, n), tubo([s * 12, 22, 11], [s * 12, 7, 7], 2.9, 2.4, CU, n), caja(4.4, 3, 8, [s * 12, 6, 9], CUO)];
  const hombre = [
    tronco([[9.5, 20, t], [7.6, 26.5, t], [7.7, 29.5, LI], [9, 38, LI], [10.2, 42.5, LI], [7.5, 46.5, PI], [3.8, 48, PI]], n), ...cara(n), ...tracio,
    ...piernaJinete(-1), ...piernaJinete(1), ...brazo(HOMBRO_I, [13, 36, 4], [8, 34, 12], t, PI, n), capa(14, 46, 15, 9, CAPA, n).translate(0, -46, 0).rotateX(0.75).translate(0, 46, -1),
  ].map(jinete);
  // la lanza larga con punta de hierro, del hombro derecho; hecha en su reposo (`REPOSO_ARMA`) y vuelta atrás, que `ponerPostura` la gira desde él
  const dir: V = [0, Math.cos(REPOSO_ARMA), Math.sin(REPOSO_ARMA)];
  const arma = [...brazo(HOMBRO_D, [-14, 37, -2], [-14, 36, 7], t, PI, n), ...lanza([-14, 36, 7], dir, 62, 36, HI)].map(jinete);
  // las patas, de la cadera: rodilla, caña con la calza blanca y casco; las de delante, rectas, las de detrás con el corvejón hacia atrás
  const pata = (z: number) => {
    const rodilla: V = z > 0 ? [0, -0.36, 0.04] : [0, -0.3, -0.09];
    return [tubo([0, 0.05, 0], rodilla, z > 0 ? 0.085 : 0.1, 0.055, CAST, n), bola(rodilla, 0.055, CAST, n), tubo(rodilla, [0, -0.45, 0.01], 0.045, 0.042, CAST, n), tubo([0, -0.45, 0.01], [0, -0.62, 0], 0.042, 0.042, LI, n), tubo([0, -0.62, 0.01], [0, -0.7, 0.03], 0.048, 0.06, CASCO, n)].map(metros);
  };
  return [
    { nombre: 'monta', pivote: [0, 0, 0], con: [...caballo, ...hombre], sin: manchas },
    { nombre: 'arma', pivote: hombroJinete().toArray() as V, con: arma },
    ...CADERAS.map((c, i): Pieza => ({ nombre: `pata${i}`, pivote: [c.x, PATA, c.z], con: pata(c.z).map((g) => g.translate(c.x, PATA, c.z)) })),
  ];
}

// ---- las figuras ----

interface Hecha { piezas: { nombre: string; geo: G; pivote: THREE.Vector3 }[]; lejos: G }
const HECHAS = new Map<string, Hecha>();

function hacer(id: string, color: number, n: number): Pieza[] {
  const ps = DIBUJO[id] === 'montada' ? companeros(color, n) : aPie(id, color, n);
  // las de a pie, de las medidas del dibujo a las de la figura y desde su pivote
  if (DIBUJO[id] === 'pie') for (const p of ps) for (const g of [...p.con, ...(p.sin ?? [])]) g.scale(K, K, K);
  if (DIBUJO[id] === 'pie') for (const p of ps) p.pivote = [p.pivote[0] * K, p.pivote[1] * K, p.pivote[2] * K];
  for (const p of ps) for (const g of [...p.con, ...(p.sin ?? [])]) g.translate(-p.pivote[0], -p.pivote[1], -p.pivote[2]);
  return ps;
}

function hecha(id: string, color: number): Hecha {
  const clave = `${id}|${color}`;
  let h = HECHAS.get(clave);
  if (h) return h;
  const piezas = hacer(id, color, LADOS.cerca).map((p) => {
    const geo = pieza(p.con, p.sin ?? [], CONTORNO.cerca * K);
    // la lanza del jinete, hecha en su reposo: `ponerPostura` la gira `REPOSO_ARMA` desde el hombro
    if (p.nombre === 'arma') geo.rotateX(-REPOSO_ARMA);
    return { nombre: p.nombre, geo, pivote: new THREE.Vector3(...p.pivote) };
  });
  // de lejos, todas juntas en su reposo, menos la lanza en alto
  const lejos = mergeGeometries(hacer(id, color, LADOS.lejos).filter((p) => p.nombre !== 'brazoDLucha').map((p) => pieza(p.con, p.sin ?? [], CONTORNO.lejos * K).translate(...p.pivote)))!;
  HECHAS.set(clave, (h = { piezas, lejos }));
  return h;
}

/** La figura de dibujo de `id`, del color del dueño: sus piezas, cada una en su pivote, y la de lejos (apagada). */
export function figuraDibujo(id: string, color: number): THREE.Group {
  const h = hecha(id, color), g = new THREE.Group();
  for (const p of [...h.piezas, { nombre: 'lejos', geo: h.lejos, pivote: new THREE.Vector3() }]) {
    const m = new THREE.Mesh(p.geo, MATERIAL);
    m.name = p.nombre;
    m.position.copy(p.pivote);
    m.userData.pivote = p.pivote;
    m.updateMatrix();
    g.add(m);
  }
  return g;
}

/** De lejos, solo la pieza entera; de cerca, las que se mueven. Devuelve si va de lejos. */
export function verDeLejos(g: THREE.Group, lejos: boolean): boolean {
  for (const o of g.children) o.visible = (o.name === 'lejos') === lejos;
  return lejos;
}

/** Lo que gira el muslo al andar (rad): con la zancada de `ZANCADA`, el pie que pisa no resbala. */
const PASO = 0.45;
/** El tajo de la espada, de arriba abajo (rad), y lo que adelanta la lanza en la estocada. */
const TAJO = 1.7, ESTOCADA = 7 * K;

/** La postura de uno a pie: las piernas y el brazo de la lanza al paso (`fase` y `velocidad`), el golpe (`golpe`, de 0 a 1), la lanza en alto
 * al luchar y en las dos primeras filas del muro, y el escudo en el muro (`muro`, su fila; `empujon`, de 1 a 0). */
export function posturaDibujo(g: THREE.Group, id: string, golpe: number, paso: { fase: number; velocidad: number }, muro: number | null, empujon: number, escudo: { adelanta: number; abre: number; sube: number; pega: number; empujon: number }): void {
  const lanza = DE_LANZA.has(id), enAlto = lanza && (golpe > 0 || (muro !== null && muro < 2));
  const a = Math.sin(paso.fase) * PASO * Math.min(1, paso.velocidad / 0.6);
  for (const o of g.children) {
    const pivote = o.userData.pivote as THREE.Vector3;
    if (o.name === 'piernaD') o.rotation.x = a;
    else if (o.name === 'piernaI') o.rotation.x = -a;
    else if (o.name === 'brazoD') {
      o.visible = !enAlto;
      o.rotation.x = lanza ? -0.15 * a : TAJO * golpe;
    } else if (o.name === 'brazoDLucha') {
      o.visible = enAlto;
      o.position.set(pivote.x, pivote.y, pivote.z + ESTOCADA * golpe);
    } else if (o.name === 'brazoI') {
      // la 1.ª fila adelanta el escudo y lo corre hacia el vecino de su izquierda (+x), solapándolo; las de detrás lo suben y lo pegan
      o.position.set(pivote.x + (muro === 0 ? escudo.abre : 0), pivote.y + (muro !== null && muro > 0 ? escudo.sube : 0), pivote.z + (muro === 0 ? escudo.adelanta + escudo.empujon * empujon : muro !== null ? escudo.pega : 0));
    } else continue;
    o.updateMatrix();
  }
}
