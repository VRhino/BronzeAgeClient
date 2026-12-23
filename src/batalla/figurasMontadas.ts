// Las tropas a caballo de dibujo: cada una, con el caballo y el jinete comunes.
import * as THREE from 'three';
import {
  bola, BR, BRD, BRO, brazo, caballo, caja, cara, CAPA, capa, cinta, conico, CU, CUO, lejos, HI, hoja, HOMBRO_D, HOMBRO_I, hombreras, hombroJinete, jinete, K, lanzaJinete,
  LI, MA, manta, mas, metros, patas, PI, piernaJinete, pintar, RO, tono, tracio, tronco, tubo,
  type G, type Pieza, type Postura, type Tropa, type V,
} from './figurasComun';
import { ZANCADA } from './soldados';
import { M, REPOSO_ARMA } from './figurasTropa';

const companeros = (t: number, n: number): Pieza[] => {
  const CAST = 0x5b3b27, CRIN = 0x24160e, LEOPARDO = 0xe3ab4a, MANCHA = 0x5b3716;
  const manchas = [[-0.95, 0.2], [-0.6, -0.15], [-0.25, 0.25], [0.25, -0.2], [0.6, 0.15], [0.95, -0.25], [-0.75, -0.32], [0.75, 0.3], [0, -0.05]].map(([a, z]) => bola([0.345 * Math.sin(a!), 0.86 + 0.345 * Math.cos(a!), z!], 0.045, MANCHA, 6)).map(metros);
  const hombre = [
    tronco([[9.5, 20, t], [7.6, 26.5, t], [7.7, 29.5, LI], [9, 38, LI], [10.2, 42.5, LI], [7.5, 46.5, PI], [3.8, 48, PI]], n), ...cara(n), ...tracio(n, RO),
    ...piernaJinete(-1, t, n), ...piernaJinete(1, t, n), ...hombreras(t), ...brazo(HOMBRO_I, [13, 36, 4], [8, 34, 12], t, PI, n), ...[capa(32, 46, 10.5, 9, CAPA, n, 1.6), capa(20, 32, 12, 10.5, t, n, 1.6)].map((g) => g.translate(0, -46, 0).rotateX(1.05).translate(0, 46, -1)),
  ].map(jinete);
  return [
    { nombre: 'monta', pivote: [0, 0, 0], con: [...caballo(CAST, CRIN, n, [manta(0.335, 0.86, 0.85, t), manta(0.35, 0.74, 0.45, LEOPARDO)]), ...hombre], sin: manchas },
    lanzaJinete(t, n, HI),
    ...patas(CAST, LI, n),
  ];
};

// ---- lo común de las demás: el paño a la medida del caballo, el jinete y el arquero ----

const PAJA = 0xecdc9e, HUESO = 0xf6ecd4;

/** Un paño que sigue al caballo (en metros): en cada sección `[z, y, r]`, media caña por arriba y caída recta hasta `bajo`. */
function funda(secciones: V[], bajo: number, color: (i: number, j: number) => number, n: number): G {
  const corte = ([, y, r]: V): [number, number][] => {
    const arco = (lejos(n) ? [-90, 0, 90] : [-90, -60, -30, 0, 30, 60, 90]).map((a): [number, number] => [r * Math.sin((a * Math.PI) / 180), y + r * Math.cos((a * Math.PI) / 180)]);
    return [[-r, bajo], [-r, (y + bajo) / 2], ...arco, [r, (y + bajo) / 2], [r, bajo]];
  };
  const pos: number[] = [], col: number[] = [], ind: number[] = [], c = new THREE.Color();
  for (let i = 0; i + 1 < secciones.length; i++) {
    const a = corte(secciones[i]!), b = corte(secciones[i + 1]!);
    for (let j = 0; j + 1 < a.length; j++) {
      const k = pos.length / 3;
      for (const [p, z] of [[a[j]!, secciones[i]![0]], [b[j]!, secciones[i + 1]![0]], [a[j + 1]!, secciones[i]![0]], [b[j + 1]!, secciones[i + 1]![0]]] as const) pos.push(p[0], p[1], z);
      c.setHex(color(i, j));
      for (let v = 0; v < 4; v++) col.push(c.r, c.g, c.b);
      ind.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(ind);
  g.computeVertexNormals();
  return g;
}
const BARDA: V[] = [[-0.84, 0.92, 0.12], [-0.73, 0.92, 0.27], [-0.48, 0.92, 0.33], [-0.1, 0.88, 0.32], [0.2, 0.88, 0.32], [0.48, 0.9, 0.34], [0.68, 0.9, 0.27], [0.8, 0.9, 0.09]];
/** La manta: `color` con el ribete y los flecos de `ribete`. */
function mantilla(color: number, ribete: number, n: number): G[] {
  const flecos = lejos(n) ? [] : [-1, 1].flatMap((s) => [-0.38, -0.18, 0.02, 0.22].map((z) => caja(0.03, 0.09, 0.05, [s * 0.34, 0.6, z], ribete)));
  return [funda([[-0.48, 0.92, 0.33], [-0.2, 0.88, 0.335], [0.15, 0.88, 0.33], [0.34, 0.89, 0.34]], 0.65, (_, j) => (j === 0 || j === (lejos(n) ? 5 : 9) ? ribete : color), n), ...flecos];
}

/** El tronco del jinete: `bajo` hasta el cinto (o hasta `corte`) y `alto` de ahí a los hombros. */
const torso = (bajo: number, alto: number, n: number, corte = 29.5, cinto = LI) => tronco([[9.5, 20, bajo], [7.6, 26.5, corte > 29.5 ? bajo : cinto], [8, corte, alto], [9.4, 38, alto], [10.2, 42.5, alto], [7.5, 46.5, PI], [3.8, 48, PI]], n);
const pierna = (s: number, muslo: number, canilla: number, n: number): G[] => [
  tubo([s * 5, 26, 1], [s * 12, 22, 11], 3.3, 3, muslo, n), bola([s * 12, 22, 11], 3, muslo, n), tubo([s * 12, 22, 11], [s * 12, 7, 7], 2.9, 2.4, canilla, n), caja(4.4, 3, 8, [s * 12, 6, 9], CUO),
];
/** El jinete (en las medidas del dibujo): tronco, cabeza, piernas y la mano de las riendas; lo suyo va en `encima`. */
const hombre = (t: number, n: number, encima: G[], o: { tronco?: G; cabeza?: G[]; muslo?: number; canilla?: number; riendas?: boolean } = {}): G[] => [
  o.tronco ?? torso(t, t, n), ...(o.cabeza ?? cara(n)), ...pierna(-1, o.muslo ?? t, o.canilla ?? CU, n), ...pierna(1, o.muslo ?? t, o.canilla ?? CU, n),
  ...(o.riendas === false ? [] : brazo(HOMBRO_I, [13, 36, 4], [8, 34, 12], t, PI, n)), ...encima,
].map(jinete);
/** La capa al viento: la mitad de arriba de `arriba` y la de abajo de `abajo`. */
const vuela = (arriba: number, abajo: number, n: number): G[] => [capa(32, 46, 10.8, 9, arriba, n, 1.8), capa(18, 32, 12.5, 10.8, abajo, n, 1.8)].map((g) => g.translate(0, -46, 0).rotateX(1.05).translate(0, 46, -1));

/** La montada: caballo con su jinete encima, el arma en la derecha y las patas. */
const montada = (pelaje: number, crin: number, calza: number, n: number, encima: G[], jinetes: G[], arma: Pieza): Pieza[] => [
  { nombre: 'monta', pivote: [0, 0, 0], con: [...caballo(pelaje, crin, n, encima), ...jinetes] },
  arma,
  ...patas(pelaje, calza, n),
];
/** Otra moharra, gorda, en la punta de la lanza del jinete. */
const moharra = (arma: Pieza, arriba: number, largo: number, ancho: number, color: number): Pieza => {
  const dir: V = [0, Math.cos(REPOSO_ARMA), Math.sin(REPOSO_ARMA)];
  return { ...arma, con: [...arma.con, jinete(hoja(mas([-14, 36, 7], dir, arriba - 3), dir, largo, ancho, color))] };
};

/** Lo que baja los brazos (rad) el arquero que no tira. */
const BAJADO = 0.9;
/** Los dos brazos tirando: el izquierdo tendido con el arco compuesto y el derecho tensando hasta la cara. */
function tiro(manga: number, n: number): G[] {
  const mano: V = [7, 47, 18], cuerda: V = [-3, 48.5, 5];
  const palas: [number, number][] = [[0, 0], [8, -0.5], [15, -5], [19.5, -2]];
  const arco = [-1, 1].flatMap((s) => palas.slice(1).map(([y, z], i) => tubo([mano[0], mano[1] + s * palas[i]![0], mano[2] + palas[i]![1]], [mano[0], mano[1] + s * y, mano[2] + z], 1.4, 1.1, i === 2 ? HUESO : 0x5a2c14, 4)));
  return [
    ...brazo(HOMBRO_I, [10, 46, 9], mano, manga, PI, n), ...brazo(HOMBRO_D, [-16, 47, -3], cuerda, manga, PI, n), ...arco,
    ...(lejos(n) ? [] : [-1, 1].map((s) => tubo([mano[0], mano[1] + s * 19.5, mano[2] - 2], cuerda, 0.3, 0.3, HUESO, 3))),
    tubo(cuerda, [9, 47, 26], 0.55, 0.55, MA, 4), hoja([9, 47, 26], [12, -1.5, 21], 5, 3.2, HI),
  ];
}
/** La pieza del tiro: en la de lejos, ya bajada. `donde` la lleva de las medidas del dibujo a su sitio. */
function arquero(nombre: string, manga: number, n: number, donde: (g: G) => G, pivote: V): Pieza {
  const con = tiro(manga, n).map((g) => (lejos(n) ? g.translate(0, -45, 0).rotateX(BAJADO).translate(0, 45, 0) : g)).map(donde);
  return { nombre, pivote, con };
}

// ---- las ocho ----

/** Exploradores: castaño claro sin nada encima, el jinete a cabeza descubierta haciéndose sombra con la mano, y la lanza corta. */
const exploradores = (t: number, n: number): Pieza[] => montada(0x99633a, 0x3a2416, 0x6e4526, n, [], hombre(t, n, [
  bola([0, 57.5, -1], 9.4, 0x3a2416, n, [1.05, 0.95, 1.05]), ...brazo(HOMBRO_I, [18, 46, 5], [6, 58, 9], t, PI, n),
], { cabeza: cara(n, 0x3a2416, null), canilla: PI, riendas: false }), lanzaJinete(t, n, BR, 44, 30));

/** Jinetes asirios: caballo negro, manta roja de flecos y el casco cónico de bronce. */
const asirios = (t: number, n: number): Pieza[] => montada(0x35302d, 0x14100e, 0x35302d, n, mantilla(0xb82a22, PAJA, n), hombre(t, n, [
  ...conico(n), ...hombreras(t),
]), lanzaJinete(t, n, BR, 52, 26));

/** Jinetes escitas: bayo claro, manta verdemar, gorro rojo en punta, calzas, gorito a la cadera y el arco. */
const escitas = (t: number, n: number): Pieza[] => {
  const l = Math.min(n, 6);
  const gorro = [
    bola([0, 58, -0.5], 9.8, RO, l, [1.02, 0.85, 1.05]), tubo([0, 61, -0.5], [0, 71, -2], 8, 4.2, RO, l), tubo([0, 71, -2], [0, 77, -8], 4.2, 0.8, RO, l),
    tubo([0, 58, -6], [0, 45, -9], 6, 2.5, RO, l),
  ];
  const gorito = [tubo([13, 14, -9], [13, 33, -3], 3.6, 5, 0x7d2f22, l), tubo([13, 29, -4.3], [13, 31, -3.7], 5.3, 5.4, BR, l), tubo([13, 33, -3], [14, 45, -5], 1.6, 0.8, 0x5a2c14, 4)];
  return montada(0xe3cfa0, 0x7a5a34, 0xbfa878, n, mantilla(0x3f6f62, PAJA, n), hombre(t, l, [...gorro, ...gorito], { muslo: 0xa8442e, canilla: 0xa8442e, riendas: false }),
    arquero('arma', t, l, jinete, hombroJinete().toArray() as V));
};

/** Pródromos: tordo sin manta, pétaso de paja de ala ancha, capa oscura y la lanza larguísima. */
const prodromos = (t: number, n: number): Pieza[] => montada(0xb3b0a8, 0x4f4c47, 0x8d8a83, n, [], hombre(t, n, [
  tubo([0, 59.5, 0], [0, 61.5, 0], 16, 15, PAJA, n + 4), bola([0, 61.5, 0], 7.5, PAJA, n, [1, 0.8, 1]), tubo([0, 61.5, 0], [0, 63.5, 0], 7.7, 7.4, CUO, n),
  ...vuela(tono(t, 0.55), t, n),
], { cabeza: cara(n, 0x7a4a22, null) }), moharra(lanzaJinete(t, n, HI, 86, 40), 86, 16, 6.5, HI));

/** Caballería asiria: el caballo bajo la barda de escamas de bronce, coraza y casco cónico de hierro, y la lanza gorda. */
const asiria = (t: number, n: number): Pieza[] => montada(0x7a4e2e, 0x2e1c10, 0x5d3a22, n,
  [funda(BARDA, 0.55, (i, j) => (j === 0 || j === (lejos(n) ? 5 : 9) ? RO : j % 2 ? ((i + j) % 4 === 1 ? BR : BRD) : BRO), n)],
  hombre(t, n, [
    pintar(new THREE.ConeGeometry(9.8, 19, n).translate(0, 69, 0.3), HI), tubo([0, 57.5, 0.3], [0, 60.5, 0.3], 10, 10, 0x6f7a86, n),
    ...[-1, 1].map((s) => caja(1.6, 8, 5, [s * 8.6, 52, 1], HI)), ...hombreras(HI),
  ], { tronco: torso(t, HI, n, 31) }),
  moharra(lanzaJinete(t, n, HI, 40, 38), 40, 15, 8, HI));

/** Caballería tesalia: caballo blanco, capa púrpura y el casco beocio de ala caída. */
const tesalia = (t: number, n: number): Pieza[] => montada(0xf3ede0, 0xcfc4ae, 0xd8d0c0, n, [], hombre(t, n, [
  tubo([0, 56, 0], [0, 62, 0], 15.5, 9.6, BRO, n + 4), bola([0, 61.5, 0], 9.6, BR, n, [1, 0.85, 1]), tubo([0, 61, 0], [0, 63, 0], 9.9, 9.6, CU, n),
  ...vuela(0x8a3f9c, t, n),
], { tronco: torso(t, LI, n, 33) }), lanzaJinete(t, n, HI, 46, 30));

/** Caballería noble persa: alazán bajo la barda de tela azul tachonada, petral de bronce, escamas y la tiara blanca. */
const persa = (t: number, n: number): Pieza[] => {
  const tachas = lejos(n) ? [] : [-1, 1].flatMap((s) => [-0.45, -0.1, 0.3].map((z) => bola([s * 0.345, 0.7, z], 0.035, BRD, 4)));
  const petral = funda([[0.6, 0.91, 0.37], [0.72, 0.91, 0.3], [0.86, 0.91, 0.12]], 0.68, () => BRD, n);
  const TIARA = 0xfffaf0, l = Math.min(n, 6);
  return montada(0xb0572c, 0x5f2a14, 0x8a4220, n,
    [funda(BARDA, 0.55, (i, j) => (j === 0 || j === (lejos(n) ? 5 : 9) ? BRD : (i + j) % 2 ? 0x31497f : 0x2a3f6e), n), petral, ...tachas],
    hombre(t, l, [
      bola([0, 58, -0.5], 10.2, TIARA, l, [1.02, 1, 1.05]), bola([0, 67, 2], 5.5, TIARA, l, [1, 1.1, 1.3]), tubo([0, 56, -6], [0, 49, -8], 6.5, 3.5, TIARA, l),
    ], { tronco: torso(t, BRO, l, 36), canilla: 0xc9843a }),
    moharra(lanzaJinete(t, n, HI, 42, 38), 42, 13, 6, HI));
};

// ---- el carro ----

const RUEDA = 0.45, PISO = 0.5, EJE_Z = -0.95;
/** Media caña de pie (la caja del carro, redonda por delante); `dentro`, su cara de dentro. */
const pretil = (r: number, y0: number, y1: number, color: number, n: number, dentro = false) =>
  pintar(new THREE.CylinderGeometry(r, r, y1 - y0, n, 1, true, -Math.PI / 2, Math.PI).scale(dentro ? -1 : 1, 1, 0.75).translate(0, (y0 + y1) / 2, -0.95), color);

/** Carro de guerra: dos caballos claros con petral rojo, la caja sobre dos ruedas, el auriga con su cinta y detrás el arquero. */
function carro(t: number, n: number): Pieza[] {
  const v = lejos(n) ? 6 : 12, l = Math.min(n, 6);
  const caballos = [-0.36, 0.36].flatMap((x) => caballo(x < 0 ? 0xefe6d4 : 0xcbbfa8, 0x8a6a44, l, [
    funda([[0.46, 0.9, 0.29], [0.6, 0.9, 0.32]], 0.72, () => RO, n), funda([[-0.14, 0.86, 0.305], [0.04, 0.86, 0.305]], 0.66, () => t, n),
  ]).map((g) => g.translate(x * M, 0, 0.45 * M)));
  const armazon: G[] = [
    pretil(0.6, PISO, 1.08, 0xb5733a, v), pretil(0.56, PISO, 1.08, CUO, v, true), pretil(0.62, 1.03, 1.11, BR, v), pretil(0.62, 0.7, 0.86, t, v), pretil(0.555, 0.82, 1.02, t, v, true),
    caja(1.2, 0.07, 0.8, [0, PISO, -1.02], CUO),
    ...[-1, 1].flatMap((s) => [caja(0.07, 0.5, 0.36, [s * 0.58, PISO + 0.25, -1.12], 0xb5733a), caja(0.09, 0.07, 0.4, [s * 0.58, 1.08, -1.12], BR), caja(0.09, 0.15, 0.36, [s * 0.58, 0.78, -1.12], t)]),
    // el timón, el yugo y las riendas
    tubo([0, PISO, -0.55], [0, 1.2, 0.95], 0.04, 0.035, MA, 4), tubo([-0.45, 1.22, 0.98], [0.45, 1.22, 0.98], 0.035, 0.035, MA, 4),
    ...(lejos(n) ? [] : [-0.36, 0.36].map((x) => tubo([0.22, 1.35, -0.45], [x, 1.45, 1.5], 0.012, 0.012, CUO, 3))),
  ].map(metros);
  // los hombres de pie en la caja
  const de = (x: number, z: number, alto = 0.88 * K) => (g: G) => g.scale(alto, alto, alto).translate(x * M, PISO * M, z * M);
  const piernasDe = [-1, 1].flatMap((s) => [tubo([s * 5, 22, 0], [s * 5.5, 0, 0], 3.4, 2.6, PI, l)]);
  const auriga = [
    torso(t, LI, l, 33), ...cara(l, 0x3a2416, null), ...piernasDe, ...cinta(RO, l), tubo([0, 58, -9], [3, 48, -11], 1.8, 0.8, RO, 4),
    ...brazo(HOMBRO_D, [-12, 34, 6], [-4, 34, 15], t, PI, l), ...brazo(HOMBRO_I, [12, 34, 6], [4, 34, 15], t, PI, l),
  ].map(de(0.24, -0.72, 0.8 * K));
  const sitio = de(-0.24, -1.1);
  const combatiente = [
    torso(t, t, l), ...cara(l), ...piernasDe, ...hombreras(BR),
    bola([0, 57, 0], 10, BR, l, [1, 0.95, 1.05]), tubo([0, 63, 0], [0, 71, -1], 3, 0.6, BR, l),
    // el carcaj a la espalda
    tubo([5, 27, -10], [-3, 47, -10], 3.2, 3.8, 0x7d2f22, l), ...[0, 1, 2].map((i) => tubo([-3 - i * 1.5, 47, -10 + i], [-5 - i * 2.4, 55, -10 + i], 0.5, 0.5, HUESO, 3)),
  ].map(sitio);
  const ruedas = [-0.68, 0.68].flatMap((x) => [
    pintar(new THREE.TorusGeometry(RUEDA - 0.05, 0.05, lejos(n) ? 3 : 4, lejos(n) ? 8 : 16).rotateY(Math.PI / 2), 0xc98a4a),
    ...(lejos(n) ? [0, 1] : [0, 1, 2]).map((i) => caja(0.05, (RUEDA - 0.07) * 2, 0.055, [0, 0, 0], 0xc98a4a, (i * Math.PI) / (lejos(n) ? 2 : 3))),
    tubo([-0.07, 0, 0], [0.07, 0, 0], 0.075, 0.075, BR, l),
  ].map((g) => g.translate(x, RUEDA, EJE_Z)));
  ruedas.push(tubo([-0.68, RUEDA, EJE_Z], [0.68, RUEDA, EJE_Z], 0.035, 0.035, MA, 4));
  const hombro = sitio(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 45, 0], 3))).getAttribute('position');
  return [
    { nombre: 'monta', pivote: [0, 0, 0], con: [...caballos, ...armazon, ...auriga, ...combatiente] },
    { nombre: 'ruedas', pivote: [0, RUEDA * M, EJE_Z * M], con: ruedas.map(metros) },
    arquero('arco', t, l, sitio, [hombro.getX(0), hombro.getY(0), hombro.getZ(0)]),
    ...[-0.36, 0.36].flatMap((x) => patas(x < 0 ? 0xefe6d4 : 0xcbbfa8, x < 0 ? 0xcbbfa8 : 0xa99c84, l).map((p) => ({
      nombre: p.nombre, pivote: [p.pivote[0] + x * M, p.pivote[1], p.pivote[2] + 0.45 * M] as V, con: p.con.map((g) => g.translate(x * M, 0, 0.45 * M)),
    }))),
  ];
}

/** El arco: bajado en reposo y tendido al tirar. */
function tira(nombre: string, reposo: () => number) {
  return (g: THREE.Group, p: Postura) => {
    const o = g.getObjectByName(nombre)!;
    o.rotation.x = reposo() + (p.volteo === null ? BAJADO : 0) + 0.2 * p.golpe;
    o.updateMatrix();
  };
}
const arcoCarro = tira('arco', () => 0);
function posturaCarro(g: THREE.Group, p: Postura): void {
  arcoCarro(g, p);
  const o = g.getObjectByName('ruedas')!;
  o.rotation.x = p.paso.velocidad < 0.3 ? 0 : (p.paso.fase * ZANCADA) / (2 * Math.PI * RUEDA);
  o.updateMatrix();
}

export const MONTADAS: Record<string, Tropa> = {
  companeros: { tipo: 'montada', piezas: companeros },
  exploradores_caballo: { tipo: 'montada', piezas: exploradores },
  jinetes_asirios: { tipo: 'montada', piezas: asirios },
  jinetes_escitas: { tipo: 'montada', piezas: escitas, postura: tira('arma', () => REPOSO_ARMA) },
  prodromos: { tipo: 'montada', piezas: prodromos },
  caballeria_asiria: { tipo: 'montada', piezas: asiria },
  caballeria_tesalia: { tipo: 'montada', piezas: tesalia },
  caballeria_noble_persa: { tipo: 'montada', piezas: persa },
  carros_guerra: { tipo: 'carro', piezas: carro, postura: posturaCarro },
};
