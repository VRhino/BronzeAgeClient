// Las escalas de asalto (docs/Batallas_Por_Individuos.md, «Las escalas»): juegos de cuatro escalas que el atacante coge en su campamento, lleva
// a cuestas y apoya en el muro. Apoyada, es una subida más del mapa de pisos (`muro.ts`, `rehacer`): los caminos, la huida y las zonas la usan
// sin más. El sitio lo valida igual el cliente, antes de mandar la orden.
import { SUELO, type Caja, type Rejilla } from '../src/batalla/campo/pueblo';
import { aCaja } from './solidos';

interface P {
  x: number;
  y: number;
}

/** Las cifras de las escalas (Víctor, 2026-12-23), por ajustar jugando. `juegos`: cuántas hay en cada batalla con muro (y en la plaza, por su
 * recinto: el de piedra y el de adarve; Víctor, 2026-12-24). Un juego son 4 escalas juntas, `ancho` m; apoyado, su pie queda `fuera` m por fuera de la cara del muro y su cabeza `dentro` m sobre el
 * paso. `apoyar` y `tirar`, s; `trepa`, los m/s de quien va por ella (unos 25 hombres arriba en 25 s); `dano`, lo que recibe de más quien
 * trepa; `caidas`, las que aguanta antes de romperse. */
export const ESCALA = { juegos: { fuerte: 3, ciudadela: 4, piedra: 4, adarve: 5 }, ancho: 6, fuera: 4, dentro: 2, apoyar: 5, tirar: 5, trepa: 0.6, dano: 1.5, caidas: 2 };

/** Un juego de escalas: tirado en el suelo, a cuestas de una escuadra (`lleva`), apoyándose (`t`, lo que lleva), apoyado en el muro (`sitio`,
 * la caja de la subida; `t`, lo que lleva el defensor empujándola) o roto. `lado`, el bando que la apoyó. */
export interface Escala {
  id: string;
  x: number;
  y: number;
  rumbo: number;
  estado: 'suelo' | 'llevada' | 'apoyando' | 'puesta' | 'rota';
  lleva?: string;
  /** La escuadra que va a por ella. */
  cogiendo?: string;
  sitio?: Caja;
  lado?: 'atacante' | 'defensor';
  caidas: number;
  t: number;
}

/** Lo del fuerte que mira una escala: los trozos de muro (`fuera`, si dan al campo), los torreones y las torres. */
export interface ObraDeEscalas {
  muros: (Caja & { fuera: boolean })[];
  torreones: Caja[];
  torres: Caja[];
  /** Las torres que flanquean cada puerta, montadas en el muro (en una plaza). */
  flancos?: Caja[];
  /** Si una escala en el sitio `c` llega del suelo al borde (`plazaSobreRelieve`); sin ello, en todas. */
  llega?: (c: Caja) => boolean;
}

/** Dónde iría la escala si se pincha `p` en el muro: la caja de la subida (de su pie, fuera, a su cabeza, sobre el paso: su `giro`, de abajo
 * arriba) y si ahí vale (`vale`); null si `p` no está en el muro. Vale en un trozo de muro (no en un torreón, ni junto a uno o a una torre), por
 * el lado de fuera o, en los de dentro, por el que no da a `dentro` (la base del defensor); delante, suelo que se pise (`pisa`: ni agua ni
 * roca) y ninguna otra escala ni sitio de torre (`puestas`). */
export function sitioDeEscala(o: ObraDeEscalas, dentro: P, pisa: (p: P) => boolean, p: P, puestas: Caja[]): { c: Caja; vale: boolean } | null {
  const m = o.muros.find((c) => aCaja(c, p) <= 1);
  if (!m) return null;
  const ux = Math.cos(m.giro), uy = Math.sin(m.giro), lado = m.fuera ? 1 : Math.sign(-uy * (m.x - dentro.x) + ux * (m.y - dentro.y)) || 1;
  const nx = -uy * lado, ny = ux * lado, h = (m.ancho - ESCALA.ancho) / 2;
  const t = Math.max(-h, Math.min(h, (p.x - m.x) * ux + (p.y - m.y) * uy)), s = m.fondo / 2 + (ESCALA.fuera - ESCALA.dentro) / 2;
  const c: Caja = { x: m.x + ux * t + nx * s, y: m.y + uy * t + ny * s, ancho: ESCALA.fuera + ESCALA.dentro, fondo: ESCALA.ancho, giro: Math.atan2(-ny, -nx) };
  const no = { c, vale: false };
  if (h < 0 || o.torreones.some((x) => aCaja(x, p) <= 1) || [...o.torreones, ...o.torres, ...(o.flancos ?? [])].some((x) => aCaja(x, c) < ESCALA.ancho / 2 + 1)) return no;
  if (puestas.some((q) => Math.hypot(q.x - c.x, q.y - c.y) < ESCALA.ancho + 1) || (o.llega && !o.llega(c))) return no;
  // delante, de junto a la cara del muro (su primer medio metro, en la rejilla, es muro) hasta 2 m más allá del pie
  for (let a = 1.5; a <= ESCALA.fuera + 2; a += 1) for (let b = -ESCALA.ancho / 2; b <= ESCALA.ancho / 2; b += 1) {
    const q = { x: m.x + ux * (t + b) + nx * (m.fondo / 2 + a), y: m.y + uy * (t + b) + ny * (m.fondo / 2 + a) };
    if (!pisa(q)) return no;
  }
  return { c, vale: true };
}

/** ¿Se pisa `q` en `r`? Fuera de la rejilla, no. */
export const pisaEn = (r: Rejilla) => (q: P): boolean => {
  const i = Math.floor((q.x + r.lado / 2) / r.celda), j = Math.floor((q.y + r.lado / 2) / r.celda);
  return i >= 0 && j >= 0 && i < r.n && j < r.n && r.celdas[j * r.n + i] !== SUELO.noSePisa;
};

/** El punto a `d` m del centro de la escala `c` hacia arriba (hacia abajo, si `d` < 0). */
export const enEscala = (c: Caja, d: number): P => ({ x: c.x + Math.cos(c.giro) * d, y: c.y + Math.sin(c.giro) * d });
/** Su pie, en el suelo de fuera, donde se apoya y adonde se cae; y su cabeza, sobre el paso del muro, donde se la empuja. */
export const pieDe = (c: Caja): P => enEscala(c, -c.ancho / 2 - 2);
export const cabezaDe = (c: Caja): P => enEscala(c, c.ancho / 2 + 1);
/** Lo que lleva subido (0 al pie, 1 en la cara de arriba del muro) quien está en `p` de la escala `c`. */
export const subidoEn = (c: Caja, p: P): number => ((p.x - c.x) * Math.cos(c.giro) + (p.y - c.y) * Math.sin(c.giro) + c.ancho / 2) / ESCALA.fuera;
