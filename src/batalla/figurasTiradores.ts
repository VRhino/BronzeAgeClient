// Las levas y los tiradores de dibujo: cada tropa, con las piezas comunes.
import * as THREE from 'three';
import {
  bola, BR, BRD, BRO, capucha, tono, brazo, brazoI, caja, capa, conico, CU, CUO, lejos, disco, HI, hoja, hombreras, HOMBRO_D, HOMBRO_I, K, lanza, LI, MA, mas, mez, MI, mimbre, ojos, perfil, PI, piernas, pintar, resta, tronco, tubo,
  type G, type Pieza, type Postura, type Tropa, type V,
} from './figurasComun';

const PA = 0xecc860, HU = 0xf4ead0, PIEDRA = 0x9da6ae, TEJA = 0x9a5236;

// ---- piezas ----

/** Lo menudo, que de lejos no va. */
const fino = (n: number, ...g: G[]): G[] => lejos(n) ? [] : g;
const cara = (n: number, pelo: number, barba = true): G[] => [bola([0, 54.5, 0.6], 8.7, PI, n - 1), bola([0, 55.8, -1.4], 8.8, pelo, n - 1), ...(barba ? fino(n, bola([0, 49.3, 4.4], 5.4, pelo, n - 2, [1.05, 0.8, 0.7])) : [])];
const cuerpo = (n: number, falda: G, con: G[], sin: G[] = []): Pieza => ({ nombre: 'cuerpo', pivote: [0, 0, 0], con: [falda, ...con], sin: [...ojos(n), ...sin] });
/** El tronco del perfil común; de lejos, con menos cortes. */
const talle = (p: [number, number, number][], n: number) => tronco(lejos(n) ? p.filter((_, i) => [0, 1, 3, 4, p.length - 4, p.length - 1].includes(i)) : p, n);
const tunica = (t: number, n: number, cinto = CU) => talle(perfil(t, cinto, t), n);
/** La correa en bandolera: una tira por delante y otra por la espalda. */
const correa = (s: number) => [-7.4, 7.4].map((z) => caja(2.4, 22, 1, [0, 36.5, z], CUO, 0, s * 0.69));
const domo = (y: number, r: number, color: number, n: number) => pintar(new THREE.SphereGeometry(r, n, Math.max(3, Math.round(n * 0.6)), 0, Math.PI * 2, 0, Math.PI * 0.53).translate(0, y, -0.3), color);
/** La cinta con sus dos puntas colgando a la nuca. */
const cinta = (color: number, n: number): G[] => [tubo([0, 56.5, -1.4], [0, 60.5, -1.4], 9.3, 8.7, color, n - 1), ...[-1, 1].map((s) => hoja([s * 1.5, 58, -9.6], [s * 0.45, -1, -0.2], 15, 7.5, color))];
/** La piel (o el vellón) sobre los hombros, con las puntas colgando. */
const pelliza = (color: number, t: number, n: number): G[] => [
  capa(42, 48.5, 10.9, 6, color, n, Math.PI * 2), capa(39.5, 42, 12, 10.9, t, n, Math.PI * 2),
];
function carcaj(color: number, n: number): { con: G[]; sin: G[] } {
  const a: V = [3, 27, -10], b: V = [-10, 47, -12], sin: G[] = [tubo(mez(a, b, 0.86), b, 4.6, 4.8, BR, 6)];
  const con = [tubo(a, b, 3, 4.2, color, 5)];
  for (const d of [-2.6, 0, 2.6]) {
    const c: V = [b[0] + d * 1.3 - 5, b[1] + 11 + (d ? 0 : 2), -12.5];
    sin.push(...fino(n, tubo([b[0] + d, b[1], -12], c, 0.6, 0.6, MA, 3)));
    (d ? sin : con).push(hoja(mez(b, c, 0.55), resta(c, b), 8, 4.2, HU));
  }
  return { con, sin };
}
/** El arco empuñado en `m`; `tira`, la mano que lo tensa (con su flecha). El compuesto, en M. */
function arco(n: number, m: V, color: number, compuesto: boolean, tira: V | null = null): { con: G[]; sin: G[] } {
  const toda = (compuesto ? [0, 4, 8, 12, 16, 20, 24].map((y) => [y, -7 * (y / 24) ** 2 + 8 * (y / 24) ** 5]) : [[0, 0], [7, -0.5], [15, -2.5], [24, -8]]).map(([y, z]) => [y! * 1.08, z! * 1.08]);
  const curva = lejos(n) ? [toda[0]!, toda[Math.floor(toda.length / 2)]!, toda[toda.length - 1]!] : toda;
  const p = (i: number, s: number): V => [m[0], m[1] + s * curva[i]![0]!, m[2] + curva[i]![1]!];
  const gordo = compuesto ? 1.9 : 1.5, fin = curva.length - 1;
  const con = [-1, 1].flatMap((s) => curva.slice(1).map((_, i) => tubo(p(i, s), p(i + 1, s), gordo, gordo * 0.85, color, 3)));
  const sin = fino(n, tubo(mas(m, [0, 1, 0], -3.5), mas(m, [0, 1, 0], 3.5), 2.1, 2.1, HU, 4));
  for (const s of [-1, 1]) sin.push(...fino(n, tubo(p(fin, s), tira ?? [m[0], m[1], m[2] + curva[fin]![1]!], 0.45, 0.45, HU, 3)));
  if (tira) {
    const punta: V = [m[0], m[1], m[2] + 8];
    con.push(tubo(tira, punta, 0.7, 0.7, MA, 3), hoja(punta, resta(punta, tira), 7, 4, HI));
    sin.push(...fino(n, hoja(mez(tira, punta, 0.18), resta(tira, punta), 6, 4.5, HU)));
  }
  return { con, sin };
}

const colgando = (h: V, manga: number, antebrazo: number, n: number): G[] => {
  const s = Math.sign(h[0]);
  return brazo(h, [s * 14, 36, -1], [s * 15, 28, 3], manga, antebrazo, n);
};
/** El brazo izquierdo libre, colgando: al tirar se tiende al frente. */
const suelto = (manga: number, n: number): Pieza => ({ nombre: 'brazoI', pivote: HOMBRO_I, con: colgando(HOMBRO_I, manga, PI, n) });

// ---- posturas ----

const mover = (o: THREE.Object3D, rx: number, dy = 0, dz = 0, ry = 0) => {
  const v = o.userData.pivote as THREE.Vector3;
  o.rotation.set(rx, ry, 0);
  o.position.set(v.x, v.y + dy * K, v.z + dz * K);
};

/** Lo suyo de cada tropa, pieza a pieza. */
const cada = (f: (o: THREE.Object3D, p: Postura) => void) => (g: THREE.Group, p: Postura) => {
  for (const o of g.children) {
    f(o, p);
    o.updateMatrix();
  }
};

const deHacha = cada((o, p) => {
  if (o.name === 'brazoD') o.rotation.x = 1.2 * p.golpe;
});

const deArco = cada((o, p) => {
  const tira = p.volteo !== null;
  if (tira && (o.name === 'brazoD' || o.name === 'brazoDLucha' || o.name === 'brazoI')) o.visible = false;
  else if (o.name === 'brazoDTira' || o.name === 'brazoITira') o.visible = tira;
});

const deHonda = cada((o, p) => {
  const tira = p.volteo !== null;
  if (o.name === 'brazoD') o.visible = !tira;
  else if (o.name === 'brazoDTira') o.visible = tira;
  else if (o.name === 'honda') {
    o.visible = tira;
    o.rotation.y = p.volteo ?? 0;
  } else if (o.name === 'brazoI') o.rotation.set(tira ? -1.3 : 0, 0, tira ? 0.15 : 0);
});

/** La mano de la jabalina: en guardia y, echada atrás, para lanzarla. */
const GUARDIA: V = [-16, 50, 8], ATRAS: V = [-15, 62, -7];
const deJabalina = (g: THREE.Group, p: Postura) => {
  const tira = p.volteo !== null;
  let haz = 0;
  cada((o) => {
    if (o.name === 'haz') o.visible = !p.jabalinas || haz++ < p.jabalinas.quedan - 1;
    else if (o.name === 'brazoD') o.visible = !tira;
    else if (o.name === 'brazoDTira') o.visible = tira;
    else if (o.name === 'arma') {
      o.visible = !p.jabalinas || p.jabalinas.enMano;
      if (tira) mover(o, Math.PI / 2 - 0.25, ATRAS[1] - GUARDIA[1], ATRAS[2] - GUARDIA[2]);
      else {
        // sigue a la mano en el tajo del brazo, y se tumba
        const mano = resta(GUARDIA, HOMBRO_D), giro = new THREE.Vector3(...mano).applyAxisAngle(new THREE.Vector3(1, 0, 0), 1.7 * p.golpe);
        mover(o, 0.2 + (Math.PI / 2 - 0.2) * p.golpe, giro.y - mano[1], giro.z - mano[2]);
      }
    } else if (o.name === 'brazoI') o.rotation.set(tira ? -1.2 : 0, 0, tira ? 0.15 : 0);
  })(g, p);
};

// ---- levas ----

const granjeros = (t: number, n: number): Pieza[] => {
  const m: V = [-16, 34, 8], alto: V = [-13, 55, 3];
  /** La horca empuñada en `h`, de punta hacia `d`. */
  const horca = (h: V, d: V): G[] => {
    const cruz = mas(h, d, 34), lado = (p: V, x: number): V => [p[0] + x, p[1], p[2]];
    return [tubo(mas(h, d, -32), cruz, 1.4, 1.4, MA, 4), tubo(lado(cruz, -7), lado(cruz, 7), 1.4, 1.4, MI, 4), ...[-6, 0, 6].map((x) => tubo(lado(cruz, x), lado(mas(cruz, d, 15), x * 1.15), 1.4, 0.7, MI, 3))];
  };
  return [
    cuerpo(n, tunica(t, n, 0xb9925a), [
      ...cara(n, 0x8a7460), bola([0, 60.5, 0], 16.5, PA, n, [1, 0.11, 1]), bola([0, 62, 0], 9.2, PA, n - 1, [1, 0.85, 1]),
    ], [tubo([0, 61, 0], [0, 64.5, 0], 9.7, 9, TEJA, n)]),
    { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-17, 36, 0], m, PI, PI, n), ...horca(m, [0, 1, 0])] },
    { nombre: 'brazoDLucha', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 50, -5], alto, PI, PI, n), ...horca(alto, [0, -0.1, 1])], lejos: false },
    // la gavilla de trigo, bajo el brazo y asomando por la espalda
    brazoI(PI, [
      tubo([16, 34, -5], [20, 19, -7], 3, 5.5, PA, n), tubo([16, 34, -5], [14, 53, -8], 3, 6, PA, n), tubo([16.4, 32.5, -5], [15.6, 35.5, -5], 3.8, 3.8, TEJA, n),
    ], n, fino(n, ...[-4, 0, 4].map((d) => hoja([14 + d, 52, -8], [d * 0.05, 1, -0.1], 9, 4.5, MI)))),
    ...piernas(PI, n),
  ];
};

const lenadores = (t: number, n: number): Pieza[] => {
  const pelo = 0x7a3f1c, m: V = [-11, 49, 9], alto: V = [-19, 72, 6];
  return [
    cuerpo(n, tunica(t, n), [...cara(n, pelo), ...pelliza(0x8c6b48, t, n)]),
    {
      nombre: 'brazoD', pivote: [0, 45, 0], con: [
        ...brazo(HOMBRO_D, [-17, 41, 1], m, t, PI, n), ...brazo(HOMBRO_I, [14, 37, 6], [-1, 40, 11], t, PI, n), tubo(mas(m, resta(m, alto), 19), alto, 1.6, 1.6, MA, 4),
        // la hoja de hierro, ancha, hacia fuera
        tubo([-17, 68, 6.4], [-29, 70, 6.4], 3, 9, HI, 4).scale(1, 1, 0.45).translate(0, 0, 3.5), caja(6, 7, 4, [-17.5, 68.5, 6], HI, 0, 0.45),
      ],
    },
    ...piernas(CUO, n),
  ];
};

const mineros = (t: number, n: number): Pieza[] => {
  const m: V = [-15, 50, 5], alto: V = [-19, 74, 3];
  return [
    cuerpo(n, tunica(t, n), [
      ...cara(n, 0x3a2a20), domo(58.5, 9.8, 0x8b8172, n), tubo([0, 57.5, -0.3], [0, 61, -0.3], 10.6, 10.2, 0xb5aa94, n), bola([0, 68, -0.3], 2.6, 0xb5aa94, n),
      // el mandil de cuero del cinto
      tronco([[9.6, 21, CU], [8.6, 31, CU]], n), tubo([0, 29, 0], [0, 31.5, 0], 8.6, 8.6, CUO, n).scale(1, 1, 0.8),
    ]),
    {
      nombre: 'brazoD', pivote: HOMBRO_D, con: [
        ...brazo(HOMBRO_D, [-18, 40, 0], m, PI, PI, n), tubo(mas(m, resta(m, alto), 9), alto, 1.6, 1.6, MA, 4), caja(4, 5, 4, alto, BRO),
        // el pico: dos puntas curvas, de delante atrás
        ...[-1, 1].flatMap((s) => [tubo(alto, [-19, 73, 3 + s * 9], 2.4, 1.8, HI, 4), tubo([-19, 73, 3 + s * 9], [-19, 66, 3 + s * 17], 1.8, 0.4, HI, 4)]),
      ],
    },
    brazoI(PI, [], n),
    ...piernas(CUO, n),
  ];
};

// ---- honderos ----

function honda(t: number, n: number, rodio: boolean): Pieza[] {
  const h: V = [-15, 28, 3], arriba: V = [-9, 68, 1], bolsa: V = [rodio ? -21 : -17, 7, 4];
  const cuerda = 0xc9a36a;
  return [
    {
      nombre: 'brazoD', pivote: HOMBRO_D, con: [
        ...colgando(HOMBRO_D, t, PI, n), ...[-1, 1].map((s) => tubo(h, [bolsa[0] + s * (rodio ? 4 : 2), bolsa[1] + 2, bolsa[2]], 0.6, 0.6, cuerda, 3)),
        bola(bolsa, 4.2, CU, n - 2, [1.2, 0.7, 1]),
      ], sin: [bola([bolsa[0], bolsa[1] + 1.8, bolsa[2]], 3, PIEDRA, n)],
    },
    { nombre: 'brazoDTira', pivote: HOMBRO_D, con: brazo(HOMBRO_D, [-16, 55, -2], arriba, t, PI, n), lejos: false },
    { nombre: 'honda', pivote: arriba, con: [...[-1.6, 1.6].map((s) => tubo(arriba, [arriba[0] + s, 71, 23], 0.7, 0.7, cuerda, 3)), bola([arriba[0], 71, 23], 4.4, CU, n, [1.1, 0.7, 1]), bola([arriba[0], 72, 23], 3.4, PIEDRA, n)], lejos: false },
  ];
}

const honderos = (t: number, n: number): Pieza[] => [
  cuerpo(n, tunica(t, n), [...cara(n, 0x3a2416, false), ...cinta(TEJA, n), bola([-8.5, 23, -8], 5.6, CU, n - 1, [1, 1.15, 0.8])], [bola([-8.5, 26.5, -8.4], 5.8, CUO, n - 2, [1, 0.45, 0.85]), ...correa(-1)]),
  ...honda(t, n, false), suelto(t, n), ...piernas(PI, n),
];

const honderosRodios = (t: number, n: number): Pieza[] => [
  cuerpo(n, tunica(t, n), [
    ...cara(n, 0x2f2019), domo(56.5, 10, CU, n), bola([0, 66.5, -0.3], 2.2, CUO, n - 2),
    // el zurrón grande de los glandes, a la espalda
    bola([5, 29, -10], 7.5, CU, n - 1, [1, 1.1, 0.7]),
  ], [tubo([0, 55.5, -0.6], [0, 58, -0.6], 10.4, 10.3, CUO, n), bola([5, 34, -10.4], 7.6, CUO, n - 2, [1, 0.4, 0.75]), disco([5, 32, -15.6], 1.5, 1, BR, 5), ...correa(1)]),
  ...honda(t, n, true),
  { nombre: 'brazoI', pivote: HOMBRO_I, con: colgando(HOMBRO_I, t, PI, n), sin: fino(n, ...[[15, 25.5, 5], [17.5, 27.5, 3], [13.5, 25, 2]].map((c) => bola(c as V, 2.4, PIEDRA, n - 2))) },
  ...piernas(PI, n),
];

// ---- jabalinas ----

const jabalina = (m: V, punta: number): G[] => [tubo(mas(m, [0, 1, 0], -22), mas(m, [0, 1, 0], 30), 1.2, 1.2, MA, 3), hoja(mas(m, [0, 1, 0], 29), [0, 1, 0], 10, 5, punta)];
/** Los brazos de la jabalina, la de la mano y el haz de repuesto a la espalda, en su aljaba (cada una se gasta). */
function lanzador(manga: number, antebrazo: number, punta: number, n: number, escudo: Pieza): Pieza[] {
  return [
    { nombre: 'brazoD', pivote: HOMBRO_D, con: brazo(HOMBRO_D, [-18, 41, 0], GUARDIA, manga, antebrazo, n) },
    { nombre: 'brazoDTira', pivote: HOMBRO_D, con: brazo(HOMBRO_D, [-19, 52, -8], ATRAS, manga, antebrazo, n), lejos: false },
    { nombre: 'arma', pivote: GUARDIA, con: jabalina(GUARDIA, punta) },
    escudo,
    ...[0, 1, 2].map((i): Pieza => {
      const a: V = [-6 + i * 2.5, 22, -12.5], b: V = [7 + i * 6.5, 64 - (i === 1 ? 0 : 3), -13];
      return { nombre: 'haz', pivote: [0, 30, -12], con: [tubo(a, b, 1.1, 1.1, MA, 3), hoja(mas(b, resta(b, a), -1), resta(b, a), 10, 5, punta)], lejos: false };
    }),
  ];
}
const aljaba = (n: number, t: number) => [tubo([-5, 22, -11.5], [0, 37, -11.5], 2.6, 3.3, tono(t, 0.8), n - 2), ...fino(n, tubo([-1, 34, -11.5], [0.3, 37.5, -11.5], 3.7, 3.9, CUO, n - 2))];

const escaramuzadores = (t: number, n: number): Pieza[] => [
  cuerpo(n, tunica(t, n), [...cara(n, 0x7a4a22, false), ...cinta(HU, n), ...aljaba(n, t)], [...correa(1)]),
  ...lanzador(PI, PI, BR, n, suelto(PI, n)), ...piernas(PI, n),
];

/** La pelta tracia: la media luna de mimbre, escotada por arriba. */
const pelta = (n: number): G[] => {
  const s = new THREE.Shape().moveTo(-14, 9).bezierCurveTo(-12, 13, -8, 11, -6, 7).bezierCurveTo(-3, -1, 3, -1, 6, 7).bezierCurveTo(8, 11, 12, 13, 14, 9).bezierCurveTo(16, -6, 8, -14, 0, -14).bezierCurveTo(-8, -14, -16, -6, -14, 9);
  const colocar = (g: G) => g.rotateY(0.45).translate(16, 31, 9);
  const cuero = pintar(new THREE.ExtrudeGeometry(s, { depth: 2, bevelEnabled: false, curveSegments: lejos(n) ? 1 : 4 }), MI);
  const tira = tono(MI, 0.72), trenza = [caja(0.9, 12, 0.6, [0, -8.5, 2.3], tira), ...[-1, 1].map((x) => caja(0.9, 17, 0.6, [x * 7, -3, 2.3], tira)), caja(26, 0.9, 0.6, [0, -7, 2.3], tira), caja(22, 0.9, 0.6, [0, 1, 2.3], tira)];
  return [colocar(indexar(cuero)), ...fino(n, ...trenza.map(colocar))];
};
/** La extrusión llega sin índice, y todo se une indexado. */
const indexar = (g: G) => g.setIndex([...Array(g.getAttribute('position').count).keys()]);

const peltastas = (t: number, n: number): Pieza[] => {
  const zorro = 0x9a5a2c;
  return [
    cuerpo(n, tunica(t, n), [
      ...cara(n, 0x6a3a1c), domo(0, 10.6, zorro, n).scale(1, 1.4, 1).translate(0, 57.5, 0), ...[-1, 1].map((s) => tubo([s * 7.5, 64, -1.5], [s * 9.5, 68.5, -1.5], 3.4, 1, zorro, 3)),
      ...[-1, 1].map((s) => hoja([s * 8.5, 57, -1], [s * 0.25, -1, -0.1], 13, 7, zorro)),
      // la cola del zorro, por la espalda
      tubo([0, 60, -9], [1, 50, -14], 2.8, 3.8, zorro, n - 2), tubo([1, 50, -14], [3, 39, -15], 3.8, 2.8, zorro, n - 2), tubo([3, 39, -15], [4, 32, -15], 2.8, 0.4, HU, n - 2),
      ...aljaba(n, t),
    ]),
    ...lanzador(t, PI, BR, n, brazoI(t, pelta(n), n)), ...piernas(CUO, n),
  ];
};

const peltastasIficrates = (t: number, n: number): Pieza[] => {
  const ovalo = (r: number, grueso: number, color: number) => disco([0, 0, 0], r, grueso, color, Math.round(1.5 * n)).scale(0.72, 1, 1).rotateZ(-0.12).rotateY(0.45).translate(15, 31, 10);
  return [
    cuerpo(n, talle(perfil(t, t, LI, LI), n), [...cara(n, 0x4a2c18), ...conico(n), ...hombreras(LI), ...aljaba(n, t)], fino(n, tronco([[9, 33, t], [9.6, 36, t]], n))),
    ...lanzador(t, PI, HI, n, brazoI(t, [ovalo(17, 2, BR), ovalo(13, 2.6, t)], n, fino(n, ovalo(4, 4, BR)))), ...piernas(CUO, n),
  ];
};

const agrianos = (t: number, n: number): Pieza[] => [
  cuerpo(n, tunica(t, n), [...cara(n, 0x8a4a20), ...cinta(TEJA, n), ...pelliza(0x8a8078, t, n), ...aljaba(n, t)]),
  ...lanzador(t, CU, HI, n, suelto(t, n)), ...piernas(CUO, n),
];

// ---- arcos ----

const TENSA: V = [-2, 52, 7], PUNO: V = [3, 51, 25];
/** Los cuatro brazos del arquero: con el arco bajado en la izquierda, o tendida y la derecha tensando hasta la cara. */
function brazosArquero(manga: number, antebrazo: number, color: number, compuesto: boolean, n: number): Pieza[] {
  const bajado = arco(n, [16, 28, 5], color, compuesto), tendido = arco(n, PUNO, color, compuesto, TENSA);
  return [
    { nombre: 'brazoD', pivote: HOMBRO_D, con: colgando(HOMBRO_D, manga, antebrazo, n) },
    { nombre: 'brazoDTira', pivote: HOMBRO_D, con: brazo(HOMBRO_D, [-20, 49, -3], TENSA, manga, antebrazo, n), lejos: false },
    { nombre: 'brazoI', pivote: HOMBRO_I, con: [...colgando(HOMBRO_I, manga, antebrazo, n), ...bajado.con], sin: bajado.sin },
    { nombre: 'brazoITira', pivote: HOMBRO_I, con: [...brazo(HOMBRO_I, [9, 48, 14], PUNO, manga, antebrazo, n), ...tendido.con], sin: tendido.sin, lejos: false },
  ];
}

const arqueros = (t: number, n: number): Pieza[] => {
  const aljaba = carcaj(tono(t, 0.8), n);
  return [cuerpo(n, tunica(t, n), [...cara(n, 0x3a2416, false), ...cinta(HU, n), ...aljaba.con], [...correa(1), ...aljaba.sin]), ...brazosArquero(t, CU, MA, false, n), ...piernas(PI, n)];
};

const arquerosCompuesto = (t: number, n: number): Pieza[] => {
  const aljaba = carcaj(tono(t, 0.8), n);
  return [
    cuerpo(n, talle(perfil(t, t, CU), n), [
      ...cara(n, 0x4a2c18).filter((_, i) => i !== 1), domo(56.5, 10, BRD, n), bola([0, 69, -0.3], 3, BRD, n - 2),
      // las carrilleras y el cubrenuca
      ...fino(n, ...[-1, 1].map((s) => bola([s * 8.6, 53, 1], 4, BRD, n - 2, [0.5, 1.3, 1]))), capa(50, 57, 11.6, 10.4, BRO, n, 3.6),
      ...hombreras(t), ...aljaba.con,
    ], [...aljaba.sin, ...fino(n, tubo([0, 65, -0.3], [0, 68, -0.3], 1.6, 1.6, BRO, 4))]),
    ...brazosArquero(t, BRD, 0x6a3014, true, n), ...piernas(CUO, n),
  ];
};

/** Las calzas: las piernas comunes, forradas. */
const calzas = (color: number, botas: number, n: number): Pieza[] => {
  const ps = piernas(botas, n);
  for (const p of ps) {
    const x = p.pivote[0], l = Math.max(4, n - 2);
    (p.sin ??= []).push(tubo([x, 27, 0], [x, 14, 0.8], 3.8, 3.4, color, l), ...fino(n, tubo([x, 14, 0.8], [x, 8, 0.4], 3.4, 3, color, l)));
  }
  return ps;
};

const arquerosEscitas = (t: number, n: number): Pieza[] => {
  const gorro = 0x8a4a2c, funda = 0x7a4630, a: V = [13, 13, -10], b: V = [8, 39, -10];
  return [
    cuerpo(n, tunica(t, n), [
      ...cara(n, 0x7a3f1c),
      // el gorro de fieltro, alto y en punta, con las orejeras y el faldón a la nuca
      tubo([0, 56, -0.5], [0, 68, -0.5], 10.4, 6.6, gorro, n), tubo([0, 68, -0.5], [0, 83, 3], 6.6, 0.5, gorro, n),
      ...[-1, 1].map((s) => hoja([s * 7, 58, -5], [s * 0.15, -1, -0.25], 17, 8, gorro)), capa(47, 58, 11.5, 10, gorro, n, 2),
      // el gorito a la cadera
      tubo(a, b, 6.2, 4.6, funda, n - 2), hoja([b[0] - 2, 45, -10.8], [-0.25, 1, -0.05], 7, 5, HU),
    ], [
      tubo([0, 60, -0.5], [0, 62.5, -0.5], 9.9, 9.2, BR, n), tubo(mez(a, b, 0.85), b, 5.2, 5.2, BR, 6), ...fino(n, tubo(mez(a, b, 0.3), mez(a, b, 0.4), 6.3, 6.1, BR, 6)),
      ...fino(n, ...[-2.5, 0, 2.5].flatMap((d) => [tubo([b[0] + d, b[1], -10], [b[0] + d - 3, 49, -11], 0.6, 0.6, MA, 3), hoja([b[0] + d - 2, 45, -10.8], [-0.25, 1, -0.05], 7, 4, HU)])),
    ]),
    ...brazosArquero(t, t, 0x4a2412, true, n), ...calzas(0x8e4a32, CUO, n),
  ];
};

/** El escudo de mimbre, alto, con su trenzado por las dos caras; `c`, su centro. */
const paves = (c: V, n: number): { con: G[]; sin: G[] } => ({ con: [mimbre(19, 34, 2, 1, c, n), bola([c[0], c[1] + 17, c[2]], 9.5, MI, n - 2, [1, 0.35, 0.11])], sin: [] });

const inmortales = (t: number, n: number): Pieza[] => {
  const m: V = [-15, 31, 7], alto: V = [-13, 55, 3], oro = 0xffe08a;
  const ps = calzas(0xc9843a, CUO, n);
  for (const p of ps) (p.sin ??= []).push(caja(5.2, 3.8, 9.2, [p.pivote[0], 1.8, 2.3], 0xe6c04a));
  const aljaba = carcaj(tono(t, 0.8), n), delante = paves([13, 26, 12], n), plantado = paves([13, 18, 16], n), bajado = arco(n, [17, 32, 6], MA, false), tendido = arco(n, PUNO, MA, false, TENSA);
  return [
    cuerpo(n, tunica(t, n, TEJA), [
      ...cara(n - 1, 0x241812).filter((_, i) => i !== 1), // sin el pelo, que tapa la tiara
      tronco([[12, 9, t], [10.8, 16, t]], 6),
      ...capucha(LI, n - 3),
      ...aljaba.con,
    ], [...aljaba.sin, ...fino(n, ...[[-4, 22], [4, 22], [0, 18], [0, 40]].map(([x, y]) => caja(2.4, 2.4, 1, [x!, y!, y! > 30 ? -7.4 : -8.2], oro, 0, Math.PI / 4)))]),
    { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-14, 36, -1], m, t, t, n), ...lanza(m, [0, 1, 0], 44, 27, HI), bola([m[0], 3, m[2]], 2.6, HI, n - 2)] },
    { nombre: 'brazoDLucha', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 50, -5], alto, t, t, n), ...lanza(alto, [0, -0.1, 1], 44, 27, HI)], lejos: false },
    brazoI(t, [...delante.con, ...bajado.con], n, [...delante.sin, ...bajado.sin]),
    // tirando, los dos brazos y el mimbre plantado delante
    { nombre: 'brazoITira', pivote: HOMBRO_I, con: [...brazo(HOMBRO_I, [9, 48, 14], PUNO, t, t, n), ...brazo(HOMBRO_D, [-20, 49, -3], TENSA, t, t, n), ...tendido.con, ...plantado.con], sin: [...tendido.sin, ...plantado.sin], lejos: false },
    ...ps,
  ];
};

export const TIRADORES: Record<string, Tropa> = {
  granjeros: { tipo: 'pie', piezas: granjeros, lanza: true },
  lenadores: { tipo: 'pie', piezas: lenadores, postura: deHacha },
  mineros: { tipo: 'pie', piezas: mineros },
  honderos: { tipo: 'pie', piezas: honderos, postura: deHonda },
  honderos_rodios: { tipo: 'pie', piezas: honderosRodios, postura: deHonda },
  escaramuzadores_jabalina: { tipo: 'pie', piezas: escaramuzadores, postura: deJabalina },
  peltastas: { tipo: 'pie', piezas: peltastas, postura: deJabalina },
  peltastas_ificrates: { tipo: 'pie', piezas: peltastasIficrates, postura: deJabalina },
  agrianos: { tipo: 'pie', piezas: agrianos, postura: deJabalina },
  arqueros: { tipo: 'pie', piezas: arqueros, postura: deArco },
  arqueros_compuesto: { tipo: 'pie', piezas: arquerosCompuesto, postura: deArco },
  arqueros_escitas: { tipo: 'pie', piezas: arquerosEscitas, postura: deArco },
  inmortales: { tipo: 'pie', piezas: inmortales, lanza: true, postura: deArco },
};
