// Las torres de asedio (docs/Batallas_Por_Individuos.md, «Las torres de asedio»): las empuja una escuadra de a pie desde la base del atacante
// hasta uno de los sitios marcados del plano (un carril de suelo llano hasta el muro). Arrimada, baja su puente y es una subida más del mapa de
// pisos (`muro.ts`, `apoyar`): se sube andando y se llega arriba listo para pelear. Las cifras y la geometría, las mismas en el cliente.
import type { Caja } from '../src/batalla/campo/pueblo';

interface P {
  x: number;
  y: number;
}

/** Las cifras de las torres (Víctor, 2026-12-23), por ajustar jugando. `torres`: cuántas hay en cada batalla con muro. `lado` y `alto`, m de la
 * torre; `puente`, el ancho de su puente (5 hombres a la vez), y `entra`, lo que entra en el paso del muro; `carril`, lo largo del carril marcado; `salida`, a cuántos m de la cara del muro sale cada una, frente a su sitio (Víctor, el diseño: 150 m y
 * unos 2,5 min), y nunca a menos de `fueraDeTiro` (lejos de los arqueros del muro); `velocidad`, m/s con todos empujando
 * (`REGLAS.carro.conTodos`, más despacio con menos, como la toma de un carro); `vida`, lo que aguanta de tiros (su daño) y de golpes (los
 * hombres pegados a ella, cada uno `golpe` por s): una escuadra de 20 arqueros le quita unos 480 por s y la tiene a tiro los últimos ~28 m, así
 * que con una llega con la mitad y con dos cae a unos 4 m del muro; 20 hombres pegados la rompen en unos 2 min. `muere`, la parte de los de dentro que
 * muere si cae. */
export const TORRE = { torres: { fuerte: 1, ciudadela: 2, piedra: 1, adarve: 2 }, lado: 8, alto: 12, puente: 3.4, entra: 2.5, carril: 42, salida: 150, fueraDeTiro: 100, velocidad: 1, vida: 26000, golpe: 11, muere: 0.5 };

/** Las cifras del ariete (Víctor, 2026-12-24), por ajustar jugando: uno en cada batalla con puertas de fuera (no en la atalaya ni en el
 * interior de una plaza), que sale a `salida` m de la principal (la de fuera más cercana a la base del atacante); se empuja como una torre, a
 * `velocidad` m/s; con `hombres` hombres empujando rompe una puerta en `rompe` s (con menos, más despacio); `largo` y `ancho`, m; su
 * `vida`, la mitad de la de una torre; y su tejado de pieles se come los tiros de arriba (los del muro y los que caen en arco) y los de frente,
 * que solo le hacen `tiros` de su daño (Víctor, 2026-12-24: una escuadra de 20 arqueros no lo para antes de que rompa la puerta, dos sí); los
 * golpes, todo. */
export const ARIETE = { largo: 7, ancho: 3.4, salida: 100, velocidad: 0.5, hombres: 20, rompe: 60, vida: TORRE.vida / 2, tiros: 0.2 };

/** Una torre: parada (sin nadie que la empuje), empujada por `lleva` (hacia el sitio `sitio`, si se le mandó), arrimada al muro en el suyo, o
 * rota. `vida`, lo que le queda. */
export interface Torre {
  id: string;
  x: number;
  y: number;
  rumbo: number;
  estado: 'parada' | 'empujada' | 'arrimada' | 'rota';
  lleva?: string;
  /** La escuadra que va a por ella. */
  cogiendo?: string;
  /** El índice del sitio marcado (`Obra.asedio`) adonde va o donde está arrimada; `carril`, si ya va por él. */
  sitio?: number;
  carril?: boolean;
  vida: number;
  /** El ariete (`ARIETE`): no se arrima a un sitio sino a una puerta, la `golpea`, mientras la tiene delante cerrada. */
  ariete?: true;
  golpea?: string;
}

/** Lo largo (de atrás adelante) y lo ancho de la torre o el ariete `t`. */
export const medidasDe = (t: Torre): { largo: number; ancho: number } => (t.ariete ? ARIETE : { largo: TORRE.lado, ancho: TORRE.lado });

/** Un sitio marcado: su punto en el muro, la normal hacia fuera y a cuántos m de él está la cara de fuera (`cara`). */
export interface SitioDeTorre {
  x: number;
  y: number;
  nx: number;
  ny: number;
  cara: number;
}

/** El punto a `d` m del sitio `s`, hacia fuera. */
export const fueraDe = (s: SitioDeTorre, d: number): P => ({ x: s.x + s.nx * d, y: s.y + s.ny * d });
/** Donde queda el centro de la torre arrimada (su frente contra la cara del muro), y donde empieza su carril. */
export const arrimoDe = (s: SitioDeTorre): P => fueraDe(s, s.cara + TORRE.lado / 2);
export const pieDeCarril = (s: SitioDeTorre): P => fueraDe(s, s.cara + TORRE.carril);
/** La subida de la torre arrimada: de su espalda, en el suelo, al paso del muro por su puente, que entra `TORRE.entra` m en él (`giro`, de
 * abajo arriba). */
export function subidaDeTorre(s: SitioDeTorre): Caja {
  const desde = s.cara + TORRE.lado, hasta = s.cara - TORRE.entra, c = fueraDe(s, (desde + hasta) / 2);
  return { ...c, ancho: desde - hasta, fondo: TORRE.puente, giro: Math.atan2(-s.ny, -s.nx) };
}
/** Los sitios marcados mientras quede una torre entera que los pueda usar, cada uno por su subida: ahí no se apoya una escala (`sitioDeEscala`). */
export const reservados = (torres: readonly Pick<Torre, 'estado' | 'ariete'>[] | undefined, asedio: readonly SitioDeTorre[]): Caja[] =>
  torres?.some((t) => !t.ariete && t.estado !== 'rota') ? asedio.map(subidaDeTorre) : [];
/** ¿Va `p` (un clic) al sitio `s`? En su carril o junto a su arrimo. */
export function enCarril(s: SitioDeTorre, p: P): boolean {
  const u = (p.x - s.x) * s.nx + (p.y - s.y) * s.ny, v = -(p.x - s.x) * s.ny + (p.y - s.y) * s.nx;
  return u > -s.cara - 2 && u < s.cara + TORRE.carril + 4 && Math.abs(v) < 8;
}
