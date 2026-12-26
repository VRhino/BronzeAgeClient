// Cómo tira cada tropa de tiro en las batallas del navegador (Víctor, 2026-12-15, docs/Batallas_Por_Individuos.md §7): tenso (hondas y
// jabalinas, que paran las casas, las empalizadas y la cerca) o por alto (arcos, que pasan por encima), y la velocidad de su proyectil. La usan
// el navegador y el servidor de batallas (reglas.ts), no el motor.

export interface TiroDeTropa {
  forma: 'tensa' | 'alto';
  /** m/s, sobre el suelo. */
  velocidad: number;
  /** Lo que se ve volar (Víctor, 2026-12-20: no es lo mismo una piedra que una flecha o una jabalina). */
  proyectil: 'piedra' | 'jabalina' | 'flecha';
  /** Los s entre un disparo y el siguiente de cada hombre, en vez de la `cadencia` del catálogo (que sigue siendo la del cuerpo a cuerpo);
   * sin ella, la del catálogo (Víctor, 2026-12-20: tiraban demasiado rápido; arco 6 s, honda 5 s; luego, 1 s menos: hacían poco daño). */
  recarga?: number;
}

const ARCO: TiroDeTropa = { forma: 'alto', velocidad: 40, proyectil: 'flecha', recarga: 5 };
const HONDA: TiroDeTropa = { forma: 'tensa', velocidad: 28, proyectil: 'piedra', recarga: 4 };
const JABALINA: TiroDeTropa = { forma: 'tensa', velocidad: 22, proyectil: 'jabalina' };

const TIROS: Record<string, TiroDeTropa> = {
  arqueros: ARCO,
  arqueros_compuesto: ARCO,
  carros_guerra: ARCO,
  arqueros_escitas: ARCO,
  // los inmortales tiran algo más rápido que los arqueros en el catálogo (1,6 s frente a 2): algo menos
  inmortales: { ...ARCO, recarga: 3.8 },
  jinetes_escitas: ARCO,
  honderos: HONDA,
  honderos_rodios: HONDA,
  agrianos: JABALINA,
  escaramuzadores_jabalina: JABALINA,
  peltastas: JABALINA,
  peltastas_ificrates: JABALINA,
};

/** El tiro de `tropaId`; la que no está, tenso como la honda, con la cadencia de su catálogo. */
const TENSO: TiroDeTropa = { forma: 'tensa', velocidad: 28, proyectil: 'piedra' };
export const tiroDe = (tropaId: string): TiroDeTropa => TIROS[tropaId] ?? TENSO;

/** Las jabalinas como habilidad (Víctor, 2026-12-20): estas tropas no tiran solas; al mandárselo (la habilidad «Lanzar jabalinas»), todos sus
 * hombres lanzan a la vez, y no vuelven a poder hasta que caen las que van por el aire. Su munición son estos lanzamientos (en vez de la del
 * catálogo); sin ellos, pelean cuerpo a cuerpo. Todas las de jabalina (Víctor, 2026-12-20: peltastas, ificrates y agrianos también). */
const LANZAMIENTOS: Record<string, number> = { escaramuzadores_jabalina: 3, peltastas: 3, peltastas_ificrates: 3, agrianos: 4 };

/** Los lanzamientos de jabalinas de `tropaId` si las tira como habilidad; null si tira como siempre (o no tira). */
export const lanzamientosDe = (tropaId: string): number | null => LANZAMIENTOS[tropaId] ?? null;

/** Las que el motor trae sin tiro y en las batallas del navegador tiran (Víctor, 2026-12-20: los carros de guerra, con el arco compuesto de su
 * combatiente; las cifras, las de `arqueros_compuesto`). El resto de su ficha, la del catálogo. */
const TIRO_AÑADIDO: Record<string, { alcance: number; precision: number; municion: number }> = { carros_guerra: { alcance: 55, precision: 60, municion: 24 } };

/** × la vida del catálogo en las batallas del navegador (Víctor, 2026-12-26: con toda la tropa entrando a pelear, si no, duraban poco). */
const VIDA = 2;

/** El combate de `tropaId` en las batallas del navegador (el servidor, `datosDe`, y la ficha del cliente, `deTiro`): el del catálogo con su `VIDA` y con
 * el tiro añadido, o con sus lanzamientos de jabalina como munición. */
export function combateDe<C extends { vida: number; alcance: number; precision?: number; municion?: number }>(tropaId: string, c: C): C {
  const n = lanzamientosDe(tropaId);
  return { ...c, vida: c.vida * VIDA, ...(TIRO_AÑADIDO[tropaId] ?? (n === null ? {} : { municion: n })) };
}

/** Las montadas que tiran y cargan (Víctor, 2026-12-20): pueden ponerse «Al choque» (`MODOS`), y entonces no tiran y atacar es ir al cuerpo a cuerpo. */
const TIRAN_Y_CARGAN = new Set(['carros_guerra', 'jinetes_escitas']);
export const tiraYCarga = (tropaId: string) => TIRAN_Y_CARGAN.has(tropaId);

/** Lo que alarga el vuelo el arco del tiro por alto. */
export const ARCO_ALTO = 1.3;

/** Los escudos contra proyectiles (Víctor, 2026-12-20): lo que para cada tipo de lo que le llega de frente (flechas, piedras y jabalinas); el
 * cuerpo a cuerpo sigue con el bloqueo del catálogo. */
export const ESCUDOS = {
  rodela: { nombre: 'rodela', para: 0.15 },
  pelta: { nombre: 'pelta', para: 0.2 },
  mimbre: { nombre: 'de mimbre', para: 0.25 },
  redondo: { nombre: 'redondo', para: 0.35 },
  aspis: { nombre: 'redondo grande', para: 0.45 },
  torre: { nombre: 'de torre', para: 0.55 },
} as const;
export type Escudo = keyof typeof ESCUDOS;
/** El escudo de cada tropa: el de su figura (`figurasTropa.ts`) y, las que aún no la tienen, el que trae su historia. Las que no están, sin
 * escudo: no paran nada de lo que se les tira. */
const ESCUDO_DE: Record<string, Escudo> = {
  hacheros_ligeros: 'rodela',
  peltastas: 'pelta', peltastas_ificrates: 'pelta', falangitas: 'pelta',
  lanceros_mimbre: 'mimbre', inmortales: 'mimbre',
  guerreros_filisteos: 'redondo', shardana: 'redondo',
  espadachines_bronce: 'aspis', hoplitas_ciudadanos: 'aspis', espartiatas: 'aspis', epilektoi: 'aspis', hipaspistas: 'aspis',
  hequetai: 'aspis', // el escudo en ocho, grande
  lanceros_pesados: 'torre',
};
export const escudoDe = (tropaId: string): Escudo | null => ESCUDO_DE[tropaId] ?? null;
