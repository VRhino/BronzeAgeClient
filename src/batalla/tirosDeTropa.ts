// Cómo tira cada tropa de tiro en las batallas del navegador (Víctor, 2026-12-15, docs/Batallas_Por_Individuos.md §7): tenso (hondas y
// jabalinas, que paran las casas, las empalizadas y la cerca) o por alto (arcos, que pasan por encima), y la velocidad de su proyectil. La usan
// el navegador y el servidor de batallas (reglas.ts), no el motor.

export interface TiroDeTropa {
  forma: 'tensa' | 'alto';
  /** m/s, sobre el suelo. */
  velocidad: number;
  /** Lo que se ve volar (Víctor, 2026-12-20: no es lo mismo una piedra que una jabalina). Las flechas, de momento, como piedras. */
  proyectil: 'piedra' | 'jabalina';
}

const ARCO: TiroDeTropa = { forma: 'alto', velocidad: 40, proyectil: 'piedra' };
const HONDA: TiroDeTropa = { forma: 'tensa', velocidad: 28, proyectil: 'piedra' };
const JABALINA: TiroDeTropa = { forma: 'tensa', velocidad: 22, proyectil: 'jabalina' };

const TIROS: Record<string, TiroDeTropa> = {
  arqueros: ARCO,
  arqueros_compuesto: ARCO,
  arqueros_escitas: ARCO,
  inmortales: ARCO,
  jinetes_escitas: ARCO,
  honderos: HONDA,
  honderos_rodios: HONDA,
  agrianos: JABALINA,
  escaramuzadores_jabalina: JABALINA,
  peltastas: JABALINA,
  peltastas_ificrates: JABALINA,
};

/** El tiro de `tropaId`; la que no está, tenso como la honda. */
export const tiroDe = (tropaId: string): TiroDeTropa => TIROS[tropaId] ?? HONDA;

/** Las jabalinas como habilidad (Víctor, 2026-12-20): estas tropas no tiran solas; al mandárselo (la habilidad «Lanzar jabalinas»), todos sus
 * hombres lanzan a la vez, y no vuelven a poder hasta que caen las que van por el aire. Su munición son estos lanzamientos (en vez de la del
 * catálogo); sin ellos, pelean cuerpo a cuerpo. Las de jabalina que no están aquí aún tiran como hoy, hasta que Víctor diga cuántos les da. */
const LANZAMIENTOS: Record<string, number> = { escaramuzadores_jabalina: 3 };

/** Los lanzamientos de jabalinas de `tropaId` si las tira como habilidad; null si tira como siempre (o no tira). */
export const lanzamientosDe = (tropaId: string): number | null => LANZAMIENTOS[tropaId] ?? null;

/** Lo que alarga el vuelo el arco del tiro por alto. */
export const ARCO_ALTO = 1.3;
