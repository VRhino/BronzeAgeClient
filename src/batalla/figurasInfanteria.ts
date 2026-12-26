// La infantería de choque de dibujo: cada tropa, con las piezas comunes.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  apuntar, aspis, bola, BR, BRD, BRO, brazo, brazoI, CAPA, capa, cara, caja, casquete, cimera, cinta, conico, corintio, corro, CU, CUO, deCerca, lejos, disco, ESCUDO, espada, estrella, HI, hoja, HOMBRO_D, HOMBRO_I, hombreras, K,
  lamina, LI, lanza, lanzas, MA, mas, mimbre, ojos, PE, perfil, PI, pintar, piernas, RO, tabla, TORO, tono, tracio, tronco, tubo,
  type G, type Pieza, type Postura, type Tropa, type V,
} from './figurasComun';

const espadachinesBronce = (t: number, n: number): Pieza[] => {
  const dir: V = [-0.15, 1, 0.1];
  return [
    {
      nombre: 'cuerpo', pivote: [0, 0, 0],
      con: [tronco(perfil(t, CU, t), n), ...cara(n), ...conico(n), tubo([9, 27, -3], [12, 12, -7], 1.8, 1.5, CUO, n)],
      sin: [...ojos(n), caja(2.4, 34, 15.5, [0, 35.5, 0], CUO, 0, 0.69)],
    },
    { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 40, 4], [-15, 50, 8], t, CU, n), ...espada([-15, 50, 8], dir, BR, n)] },
    brazoI(t, [disco(ESCUDO, 14, 2, BRO, Math.round(1.5 * n)), disco(ESCUDO, 12.5, 2.2, BR, Math.round(1.5 * n)), bola([12, 31, 11.4], 3, BR, n)], n, [disco(ESCUDO, 8, 2.4, BRO, Math.round(1.5 * n)), disco(ESCUDO, 6.5, 2.5, BR, Math.round(1.5 * n))]),
    ...piernas(CU, n),
  ];
};

const hoplitas = (t: number, n: number): Pieza[] => {
  const yelmo = corintio(n);
  const toro = [mergeVertices(pintar(new THREE.ExtrudeGeometry(TORO, { depth: 0.6, bevelEnabled: false, curveSegments: 3 }).scale(1.05, 1.05, 1).translate(12, 32, 11.4), LI))];
  return [
    { nombre: 'cuerpo', pivote: [0, 0, 0], con: [tronco(perfil(t, t, LI, LI), n), ...yelmo.con, cimera([0, 59, -1], 16, 5.5, t, n, false, 1.25 * Math.PI), ...hombreras(t)], sin: yelmo.sin },
    ...lanzas(t, BR, 11, n), brazoI(t, aspis(t, n), n, toro), ...piernas(BR, n),
  ];
};

const espartiatas = (t: number, n: number): Pieza[] => {
  const yelmo = corintio(n);
  const lambda = [-1, 1].map((s) => caja(2.4, 18, 1.4, [12 + s * 3, 31, 11.6], RO, 0, s * 0.33));
  return [
    { nombre: 'cuerpo', pivote: [0, 0, 0], con: [tronco(perfil(t, BR, BR), n), ...yelmo.con, cimera([0, 58, -0.5], 18, 5.5, t, n, true), capa(35, 46, 10.1, 9.5, CAPA, n), capa(24, 35, 10.8, 10.1, t, n)], sin: yelmo.sin },
    ...lanzas(t, HI, 13, n), brazoI(t, aspis(LI, n, t), n, lambda), ...piernas(BR, n),
  ];
};

const HU = 0xf4ead0, CO = 0xd8743a, BUEY = 0xf2deb4;
const cuerpo = (con: G[], sin: G[] = []): Pieza => ({ nombre: 'cuerpo', pivote: [0, 0, 0], con, sin });
const ZERO: V = [0, 0, 0];
/** El brazo del arma con lo que lleva en la mano. */
const brazoD = (codo: V, mano: V, manga: number, arma: G[], n: number, antebrazo = PI): Pieza => ({ nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, codo, mano, manga, antebrazo, n), ...arma] });
/** El brazo izquierdo sin escudo. */
const libre = (codo: V, mano: V, manga: number, n: number, antebrazo = PI): Pieza => ({ nombre: 'brazoI', pivote: HOMBRO_I, con: brazo(HOMBRO_I, codo, mano, manga, antebrazo, n) });
/** Manchas de piel de buey sobre una tabla curvada de `w` de ancho centrada en `c`. */
const manchas = (c: V, w: number, curva: number, puntos: [number, number, number][], n: number) => deCerca(n, puntos.map(([x, y, r]) => disco([c[0] + x, c[1] + y, c[2] + 1.1 - curva * (x / (w / 2)) ** 2], r, 0.6, CU, 6)));
/** La hoja de media luna, como en el dibujo: cuello estrecho en el mango y el filo ancho y curvo hacia fuera (−x), con sus dos puntas. */
const MEDIA = new THREE.Shape().moveTo(0, 3).bezierCurveTo(-8, 4, -9, 12, -13, 13).bezierCurveTo(-20, 5, -20, -7, -12, -14).bezierCurveTo(-9, -12, -8, -5, 0, -5)
  .getPoints(3).map((p): [number, number] => [p.x * 1.2, (p.y + 0.5) * 1.2]);
/** Un hacha: el mango desde la mano y la hoja de media luna arriba, hacia fuera. */
const hacha = (m: V, dir: V, l: number, color: number): G[] => [tubo(mas(m, dir, -5), mas(m, dir, l), 1.2, 1.2, MA, 4), apuntar(lamina(MEDIA, 1.6, color), mas(m, dir, l - 5), dir), tubo(mas(m, dir, l - 9), mas(m, dir, l + 0.5), 1.7, 1.7, BRO, 4)];
/** El hacha de dos hojas. */
export const dobleHacha = (m: V, dir: V, l: number, color: number): G[] => [...hacha(m, dir, l, color), apuntar(lamina(MEDIA, 1.6, color).rotateY(Math.PI), mas(m, dir, l - 5), dir)];
/** El escudo redondo de cuero o madera, con su borde, clavos y bollón. */
const rodela = (r: number, fondo: number, borde: number, clavos: number, n: number) => ({
  con: [disco(ESCUDO, r, 2.2, borde, n + 2), disco(ESCUDO, r - 1.6, 2.6, fondo, n + 2), bola([ESCUDO[0], ESCUDO[1], ESCUDO[2] + 1.4], r * 0.2, BR, n)],
  sin: deCerca(n, corro([ESCUDO[0], ESCUDO[1], ESCUDO[2] + 1.5], r * 0.62, 6, 1.1, clavos)),
});

/** La milicia: la cabeza descubierta, la lanza larga y sin escudo; la primera fila, de rodillas con la lanza casi tendida. */
const milicia = (t: number, n: number): Pieza[] => {
  const pelo = 0x5a3418, B = -12;
  const baja = (gs: G[]) => gs.map((g) => g.translate(0, B, 0));
  const piernaRodilla = (x: number, rodilla: V, tobillo: V, pie: V): G[] => [tubo([x, 27 + B, 0], rodilla, 3.3, 2.9, PI, n - 2), bola(rodilla, 2.9, PI, n - 2), tubo(rodilla, tobillo, 2.9, 2.2, PI, n - 2), caja(4.6, 3.2, 8.6, pie, CUO)];
  const de = [-14, 25, 9] as V, dir: V = [0, 0.22, 1];
  return [
    cuerpo([tronco(perfil(t, CU, t), n), ...cara(n, pelo, null)], ojos(n)),
    ...lanzas(t, BR, 11, n, 62, 26),
    libre([14, 35, 3], [13, 28, 7], t, n),
    ...piernas(PI, n),
    {
      nombre: 'rodilla', pivote: ZERO, lejos: false,
      con: [
        ...baja([tronco(perfil(t, CU, t), n), ...cara(n, pelo, null), ...brazo([10, 45, 0], [14, 37, 4], [7, 31, 12], t, PI, n)]), ...brazo([-10, 45 + B, 0], [-15, 27, 1], de, t, PI, n), ...lanza(de, dir, 62, 30, BR),
        ...piernaRodilla(-4.6, [-4.6, 3, 4], [-4.6, 2.4, -9], [-4.6, 1.6, -10]), ...piernaRodilla(4.6, [4.6, 14, 13], [4.6, 3.2, 12], [4.6, 1.6, 14]),
      ],
      sin: baja(ojos(n)),
    },
  ];
};
const ponerMilicia = (g: THREE.Group, p: Postura) => {
  for (const o of g.children) {
    if (o.name === 'lejos') continue;
    if (o.name === 'rodilla') {
      o.visible = p.rodilla;
      o.position.z = (o.userData.pivote as THREE.Vector3).z + 7 * K * p.golpe;
      o.updateMatrix();
    } else if (p.rodilla) o.visible = false;
  }
};

const lancerosMimbre = (t: number, n: number): Pieza[] => {
  const c: V = [13, 31, 10];
  return [
    cuerpo([tronco(perfil(t, CUO, t), n), ...cara(n), ...casquete(CU, CUO, n)], ojos(n)),
    ...lanzas(t, BR, 11, n),
    brazoI(t, [mimbre(22, 38, 2, 3, c, n)], n),
    ...piernas(PI, n),
  ];
};

const lancerosPesados = (t: number, n: number): Pieza[] => {
  const c: V = [13, 30, 10];
  const colmillos = [pintar(new THREE.ConeGeometry(9.9, 21, n).translate(0, 63.5, 0), HU), ...[[56, 8.4], [60, 6.5], [64, 4.6]].map(([y, r]) => tubo([0, y!, 0], [0, y! + 1, 0], r! + 0.5, r! + 0.1, CUO, n))];
  return [
    cuerpo([tronco(perfil(t, CUO, t), n), ...cara(n), ...colmillos, cimera([0, 66, -4], 13, 3, 0x8f5a34, n, false, 1.15 * Math.PI)], ojos(n)),
    ...lanzas(t, BR, 14, n, 60, 30),
    brazoI(t, [tabla(23, 46, 2.4, 4, c, BUEY)], n, manchas(c, 23, 4, [[-4, 14, 5.2], [5, 4, 4.4], [-3, -7, 5.6], [5, -16, 4.6]], n)),
    ...piernas(BR, n),
  ];
};

const espadachinesCobre = (t: number, n: number): Pieza[] => [
  cuerpo([tronco(perfil(t, CUO, t), n), ...cara(n, PE, 0x6a3a1c), ...casquete(CU, CUO, n)], ojos(n)),
  brazoD([-18, 47, 2], [-16, 57, 6], t, espada([-16, 57, 6], [-0.1, 1, 0.25], CO, n, 24, 7.5), n, CU),
  libre([16, 37, 3], [15, 40, 10], t, n, CU),
  ...piernas(PI, n),
];

const hacherosLigeros = (t: number, n: number): Pieza[] => {
  const ro = rodela(11.5, CU, CUO, BR, n);
  return [
    cuerpo([tronco(perfil(t, CUO, t), n), ...cara(n, 0x2f2019, 0x2f2019), ...cinta(0xe8c78a, n)], [...ojos(n), caja(2.4, 34, 15.8, [0, 35.5, 0], CUO, 0, -0.69)]),
    brazoD([-18, 51, 0], [-15, 61, 4], PI, hacha([-15, 61, 4], [0.05, 1, 0.15], 16, BR), n),
    brazoI(PI, ro.con, n, ro.sin),
    ...piernas(PI, n),
  ];
};

const hacherosArmados = (t: number, n: number): Pieza[] => {
  const md: V = [-11, 42, 9], mi: V = [-6, 33, 11], dir: V = [-5, 9, -2];
  const labrys = [tubo(mas(mi, dir, -8), mas(mi, dir, 40), 1.3, 1.3, MA, 4), apuntar(lamina([[0, -3], [12, -11], [15, 0], [12, 11], [0, 3], [-12, 11], [-15, 0], [-12, -11]], 1.8, BRD), mas(mi, dir, 33), dir), tubo(mas(mi, dir, 31), mas(mi, dir, 37), 1.9, 1.9, BRO, 4)];
  return [
    cuerpo([tronco(perfil(t, t, BRD), n), ...cara(n, PE, 0x6a3a1c), ...casquete(BRD, BRO, n)], ojos(n)),
    { nombre: 'brazoD', pivote: [0, 45, 0], con: [...brazo(HOMBRO_D, [-15, 37, 2], md, t, PI, n), ...brazo(HOMBRO_I, [10, 34, 6], mi, t, PI, n), ...labrys] },
    ...piernas(BRD, n),
  ];
};

const filisteos = (t: number, n: number): Pieza[] => {
  const k = lejos(n) ? 5 : 12, plumas = Array.from({ length: k }, (_, i) => {
    const a = (i / k) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    return pintar(apuntar(new THREE.CylinderGeometry(2.4, 0.7, 15, 3).translate(0, 7.5, 0).scale(1, 1, 0.45), [x * 9, 58, z * 9 - 0.6], [x * 0.4, 1, z * 0.4]), i % 2 ? HU : 0xcf8a3a);
  });
  const ro = rodela(14.5, MA, 0x6a4022, BRO, n);
  return [
    cuerpo([tronco(perfil(t, CUO, LI), n), ...cara(n, 0x2f2019, null), ...cinta(BR, n), ...plumas], ojos(n)),
    brazoD([-17, 38, 3], [-20, 45, 8], t, espada([-20, 45, 8], [-0.1, 1, 0.2], HI, n, 33, 6), n),
    brazoI(t, ro.con, n, ro.sin),
    ...piernas(PI, n),
  ];
};

const shardana = (t: number, n: number): Pieza[] => {
  const cuerno = (s: number) => [tubo([s * 8, 59, 0], [s * 15, 62, 0], 2.4, 1.7, HU, 4), tubo([s * 15, 62, 0], [s * 16.5, 73, 0], 1.7, 0.3, HU, 4)];
  const ro = rodela(14.5, CU, CUO, BR, n);
  return [
    cuerpo([tronco(perfil(t, CUO, CU), n), ...cara(n, 0x2f2019, 0x2f2019), ...casquete(BR, BRO, n), ...cuerno(-1), ...cuerno(1), tubo([0, 65, -0.8], [0, 68, -0.8], 1, 1, BR, 4), bola([0, 69.5, -0.8], 3, BR, n - 2)], ojos(n)),
    brazoD([-18, 41, 3], [-23, 48, 7], t, espada([-23, 48, 7], [-0.15, 1, 0.15], BR, n, 31, 6), n),
    brazoI(t, ro.con, n, ro.sin),
    ...piernas(CUO, n),
  ];
};

const hequetai = (t: number, n: number): Pieza[] => {
  const bandas: [number, number, number][] = [[11, 13.5, LI], [10.6, 15.5, t], [9.4, 24, BRD], [8.2, 25.6, BRO], [7.8, 26.6, BRD], [7.7, 29, BRO], [8.6, 34, BRD], [10.2, 42.5, BRD], [7.4, 46.5, BRD], [6.4, 49, BRD]];
  const ocho = [disco([13, 38, 10], 10.5, 2.6, BUEY, Math.round(1.5 * n)), disco([13, 23, 10], 12.5, 2.6, BUEY, Math.round(1.5 * n))];
  const pinta = deCerca(n, [[9.5, 40, 4.4], [16, 26, 5.4], [9.5, 19, 4.4], [17, 38, 3.2]].map(([x, y, r]) => disco([x!, y!, 11.5], r!, 0.6, CU, 6)));
  return [
    cuerpo([tronco(bandas, n), ...cara(n, 0x2f2019, null), ...casquete(BRD, BRO, n), cimera([0, 61, -1.5], 18, 6, t, n, false, 1.25 * Math.PI), ...[-1, 1].map((s) => bola([s * 10, 45, 0], 6.2, BRD, Math.max(4, n - 2), [1, 0.55, 1.1]))], ojos(n)),
    brazoD([-18, 37, 3], [-24, 44, 8], t, espada([-24, 44, 8], [-0.1, 1, 0.2], BR, n, 34, 6), n, BRD),
    brazoI(t, ocho, n, pinta),
    ...piernas(BRD, n),
  ];
};

const epilektoi = (t: number, n: number): Pieza[] => {
  const yelmo = corintio(n, BRD);
  return [
    cuerpo([tronco(perfil(t, BRD, BRD, LI), n), ...yelmo.con, cimera([0, 59, -1], 17.5, 6, HU, n, false, 1.25 * Math.PI)], yelmo.sin),
    ...lanzas(t, BR, 11, n), brazoI(t, aspis(t, n), n, deCerca(n, [estrella([12, 31, 11.3], 9, 5, BR)])), ...piernas(BRD, n),
  ];
};

const hipaspistas = (t: number, n: number): Pieza[] => {
  const sol = deCerca(n, [disco([12, 31, 11.4], 4, 1.2, BR, n), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return caja(1.6, 6, 0.8, [12 + 8 * Math.sin(a), 31 + 8 * Math.cos(a), 11.6], BR, 0, -a); })]);
  return [
    cuerpo([tronco(perfil(t, t, LI, LI), n), ...cara(n), ...tracio(n, t), ...deCerca(n, hombreras(t)), capa(22, 46, 11.6, 9.6, tono(t, 0.6), n, 2.5)], ojos(n)),
    ...lanzas(t, HI, 13, n), brazoI(t, aspis(t, n), n, sol), ...piernas(BR, n),
  ];
};

/** La sarisa: tendida en las dos primeras filas y alzada en las de atrás, formados (rad desde la vertical); en cuadro, tendida en las 4
 * primeras y escalonada: cada fila de atrás, más larga (`largo`, × por fila), algo más alta (`y`) y algo más alzada (`alza`, rad); las de
 * detrás, en abanico (`alzaAtras`, rad por fila). */
const SARISA_TENDIDA = 1.45, SARISA_ALZADA = 0.6;
const ESCALON = { largo: 0.35, y: 0.004, alza: 0.03, alzaAtras: 0.4 };
/** Dónde la agarra: con el asta derecha, y tendida. */
const AGARRE: V = [-9, 33, 10], AGARRE_TENDIDA: V = [-8, 34, 9];
const falangitas = (t: number, n: number): Pieza[] => [
  cuerpo([tronco(perfil(t, t, LI), n), ...cara(n), ...tracio(n), ...hombreras(t), disco([7, 33, 11.5], 11, 2.2, BR, Math.round(1.5 * n))], [...ojos(n), ...deCerca(n, [estrella([7, 33, 12.9], 7, 8, BRO)])]),
  { nombre: 'brazos', pivote: ZERO, con: [...brazo(HOMBRO_D, [-14, 36, 1], [-9, 29, 10], t, PI, n), ...brazo(HOMBRO_I, [12, 37, 5], [-8, 40, 10], t, PI, n)] },
  { nombre: 'brazosLucha', pivote: ZERO, lejos: false, con: [...brazo(HOMBRO_D, [-15, 36, -4], [-9, 33, -1], t, PI, n), ...brazo(HOMBRO_I, [10, 36, 6], [-7, 35, 16], t, PI, n)] },
  { nombre: 'arma', pivote: AGARRE, con: [tubo([-9, 33 - 30, 10], [-9, 33 + 108, 10], 1.2, 1.2, MA, 4), hoja([-9, 33 + 107, 10], [0, 1, 0], 13, 3.6, HI), tubo([-9, 33 - 33, 10], [-9, 33 - 30, 10], 0.5, 1.5, BRO, 4)] },
  ...piernas(BR, n),
];
const ponerFalangitas = (g: THREE.Group, p: Postura) => {
  const fila = p.erizo, k = fila !== null && p.cuadro && fila < 4 ? fila : 0;
  const tendida = fila !== null ? fila < (p.cuadro ? 4 : 2) : p.golpe > 0;
  const alzada = fila === null ? 0.05 : p.cuadro ? Math.max(SARISA_ALZADA, SARISA_ALZADA + ESCALON.alzaAtras * (5 - fila)) : SARISA_ALZADA;
  for (const o of g.children) {
    if (o.name === 'brazos') o.visible = !tendida;
    else if (o.name === 'brazosLucha') o.visible = tendida;
    else if (o.name === 'arma') {
      const a = tendida ? AGARRE_TENDIDA : AGARRE;
      o.position.set(a[0] * K, a[1] * K + ESCALON.y * k, a[2] * K);
      o.scale.set(1, 1 + ESCALON.largo * k, 1);
      o.rotation.x = tendida ? SARISA_TENDIDA - ESCALON.alza * k + 0.04 * p.golpe : alzada;
      o.updateMatrix();
    }
  }
};

export const INFANTERIA: Record<string, Tropa> = {
  espadachines_bronce: { tipo: 'pie', piezas: espadachinesBronce },
  hoplitas_ciudadanos: { tipo: 'pie', piezas: hoplitas, lanza: true },
  espartiatas: { tipo: 'pie', piezas: espartiatas, lanza: true },
  milicia_lanceros: { tipo: 'pie', piezas: milicia, lanza: true, postura: ponerMilicia },
  lanceros_mimbre: { tipo: 'pie', piezas: lancerosMimbre, lanza: true },
  lanceros_pesados: { tipo: 'pie', piezas: lancerosPesados, lanza: true },
  espadachines_cobre: { tipo: 'pie', piezas: espadachinesCobre },
  hacheros_ligeros: { tipo: 'pie', piezas: hacherosLigeros },
  hacheros_armados: { tipo: 'pie', piezas: hacherosArmados },
  guerreros_filisteos: { tipo: 'pie', piezas: filisteos },
  shardana: { tipo: 'pie', piezas: shardana },
  hequetai: { tipo: 'pie', piezas: hequetai },
  epilektoi: { tipo: 'pie', piezas: epilektoi, lanza: true },
  hipaspistas: { tipo: 'pie', piezas: hipaspistas, lanza: true },
  falangitas: { tipo: 'pie', piezas: falangitas, postura: ponerFalangitas },
};
