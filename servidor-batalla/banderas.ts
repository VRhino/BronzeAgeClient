// Las banderas de cada tipo de batalla (Víctor, 2026-12-14), como datos: por tipo (el `case` del contexto del ticket), las banderas de cada bando en
// orden y, junto a cada una, su suministro. La última bandera de cada bando es su base: tomar la del otro gana la batalla, y la del defensor está
// bloqueada hasta que caigan las anteriores (reglas.ts). Los tipos que no salen aquí no tienen banderas: dos suministros, uno en cada placa.

/** Un sitio del campo respecto a la placa de su bando: metros hacia el enemigo y a la izquierda de quien lo mira. */
export interface Sitio {
  adelante: number;
  lateral: number;
}
export interface PlanDeBandera {
  bandera: Sitio;
  suministro: Sitio;
}
export interface PlanDeBanderas {
  atacante: PlanDeBandera[];
  defensor: PlanDeBandera[];
}

/** La base del atacante, en su placa, con su suministro al lado. */
const BASE_ATACANTE: PlanDeBandera[] = [{ bandera: { adelante: 0, lateral: 0 }, suministro: { adelante: 0, lateral: 25 } }];

/** Asedio y retoma: el defensor, con las banderas A y B delante de su placa y la base C en ella; un suministro a 25 m de cada una. */
const DEFENSOR_CON_DOS: PlanDeBandera[] = [
  { bandera: { adelante: 70, lateral: -45 }, suministro: { adelante: 45, lateral: -45 } },
  { bandera: { adelante: 70, lateral: 45 }, suministro: { adelante: 45, lateral: 45 } },
  { bandera: { adelante: 0, lateral: 0 }, suministro: { adelante: 0, lateral: 25 } },
];
/** Avanzada, levantamiento y, si el ticket no dice cómo es el pueblo (un motor anterior al contrato 0.73), saqueo de pueblo y batallas contra
 * rebeldes: el defensor, con la bandera A delante de su placa y la base en ella. Con el pueblo, sus banderas son las de su trazado (`batalla.ts`). */
const DEFENSOR_CON_UNA: PlanDeBandera[] = [
  { bandera: { adelante: 70, lateral: 0 }, suministro: { adelante: 45, lateral: 0 } },
  { bandera: { adelante: 0, lateral: 0 }, suministro: { adelante: 0, lateral: 25 } },
];

const DOS: PlanDeBanderas = { atacante: BASE_ATACANTE, defensor: DEFENSOR_CON_DOS };
const UNA: PlanDeBanderas = { atacante: BASE_ATACANTE, defensor: DEFENSOR_CON_UNA };

export const BANDERAS_POR_TIPO: Record<string, PlanDeBanderas> = {
  asedio: DOS, retoma: DOS,
  saqueoPueblo: UNA, avanzada: UNA, intentoOcupacion: UNA, contraRebeldes: UNA, levantamiento: UNA,
};
