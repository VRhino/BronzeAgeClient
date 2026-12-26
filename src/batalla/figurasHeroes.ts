// Los héroes a caballo, de los dibujos de la interfaz: `h-<clase>` y, el mercenario, `hm-<clase>`, encapuchado. El color del dueño, en la cimera,
// la capa, las mangas y la manta; el del mercenario, solo en la manta.
import {
  aspis, bola, BR, BRO, brazo, capucha, cara, casquete, cimera, CU, CUO, deCerca, disco, ESCUDO, espada, estrella, HI, HOMBRO_D, HOMBRO_I, hombreras, hombroJinete, jinete, lanza, lanzaJinete,
  LI, tubo,
  type G, type Pieza, type Tropa, type V,
} from './figurasComun';
import { dobleHacha } from './figurasInfanteria';
import { arquero, hombre, mantilla, montada, tira, torso, vuela } from './figurasMontadas';
import { REPOSO_ARMA } from './figurasTropa';

const LANA = 0x94866b, PARDO = 0x6b5a3c;

/** Lo de cada clase: su arma en la derecha, lo que va en la izquierda o a la espalda y si va de cuero. */
interface Equipo { arma: (manga: number, n: number) => Pieza; encima: (manga: number, n: number) => G[]; cuero?: true; postura?: Tropa['postura'] }

const enLaDerecha = (con: G[]): Pieza => ({ nombre: 'arma', pivote: hombroJinete().toArray() as V, con: con.map(jinete) });
/** El escudo al costado izquierdo, por fuera de la pierna, con su brazo. */
const alCostado = (escudo: G[], manga: number, n: number): G[] => [
  ...brazo(HOMBRO_I, [15, 36, 0], [15, 32, 7], manga, LI, n),
  ...escudo.map((g) => g.translate(-ESCUDO[0], -ESCUDO[1], -ESCUDO[2]).rotateY(1.15).translate(18, 33, 5)),
];
const daga = (m: V, dir: V, n: number) => espada(m, dir, HI, n, 15, 6);

const CLASES: Record<string, Equipo> = {
  lanza_escudo_redondo: {
    arma: (m, n) => lanzaJinete(m, n, BR),
    encima: (m, n) => alCostado([...aspis(m, n), ...deCerca(n, [estrella([ESCUDO[0], ESCUDO[1], ESCUDO[2] + 1.2], 10, 10, LI)])], m, n),
  },
  espada_escudo_mediano: {
    arma: (m, n) => enLaDerecha([...brazo(HOMBRO_D, [-17, 40, 4], [-16, 49, 9], m, LI, n), ...espada([-16, 49, 9], [-0.2, 1, 0.15], HI, n, 30, 8)]),
    encima: (m, n) => alCostado([disco(ESCUDO, 14, 2.2, BR, n + 4), disco(ESCUDO, 12, 2.6, m, n + 4), bola([ESCUDO[0], ESCUDO[1], ESCUDO[2] + 1.4], 3, BR, n)], m, n),
  },
  arco_lanza: {
    arma: (m, n) => arquero('arma', m, n, jinete, hombroJinete().toArray() as V),
    encima: (_, n) => [...lanza([2, 40, -11], [-0.45, 1, 0], 38, 26, BR), tubo([9, 27, -11], [3, 45, -11], 3, 3.6, 0x7d2f22, n)],
    cuero: true, postura: tira('arma', () => REPOSO_ARMA),
  },
  hacha_dos_manos: {
    arma: (m, n) => enLaDerecha([
      ...brazo(HOMBRO_D, [-16, 36, 4], [-9, 39, 13], m, LI, n), ...brazo(HOMBRO_I, [12, 34, 5], [4, 30, 13], m, LI, n),
      ...dobleHacha([4, 30, 13], [-0.8, 0.95, 0.1], 38, BR),
    ]),
    encima: () => [],
  },
  dagas: {
    arma: (m, n) => enLaDerecha([...brazo(HOMBRO_D, [-17, 40, 4], [-16, 49, 9], m, LI, n), ...daga([-16, 49, 9], [-0.2, 1, 0.15], n)]),
    encima: (m, n) => [...brazo(HOMBRO_I, [17, 39, 5], [20, 36, 13], m, LI, n), ...daga([20, 36, 13], [0.55, 0.6, 0.6], n)],
    cuero: true,
  },
};

/** El casco de oro con su diadema, la gema y la cimera en abanico. */
const casco = (t: number, n: number): G[] => [
  ...casquete(BR, BR, n), tubo([0, 56.5, 0], [0, 59.5, 0], 10.8, 10.4, LI, 8), cimera([0, 59, -2], 16, 5.5, t, n + 2, false, 1.2 * Math.PI), bola([0, 58, 10], 1.8, 0xb82a22, 4),
  ...[-1, 1].map((s) => tubo([s * 8.6, 58, 0], [s * 8.2, 47, 1], 2.6, 1.8, BR, 4)),
];

const heroe = (e: Equipo, mercenario: boolean) => (t: number, n: number): Pieza[] => {
  const l = Math.min(n, 6), manga = mercenario ? LANA : t, faldon = e.cuero ? CU : LI, coraza = e.cuero ? CU : BR;
  return montada(0x7a4e2e, 0x2e1c10, 0x5d3a22, l, mantilla(t, LI, n), hombre(manga, l, [
    ...(mercenario ? capucha(PARDO, l) : casco(t, l)), ...hombreras(e.cuero ? BRO : BR), ...vuela(mercenario ? PARDO : t, mercenario ? PARDO : t, l), ...e.encima(manga, l),
  ], { tronco: torso(faldon, coraza, l), cabeza: cara(l), muslo: faldon, canilla: mercenario ? CUO : BR, riendas: false }), e.arma(manga, l));
};

export const HEROES: Record<string, Tropa> = Object.fromEntries(Object.entries(CLASES).flatMap(([clase, e]) =>
  [false, true].map((m): [string, Tropa] => [`${m ? 'hm' : 'h'}-${clase}`, { tipo: 'montada', piezas: heroe(e, m), ...(e.postura ? { postura: e.postura } : {}) }])));
