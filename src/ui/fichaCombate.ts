// El tier de una tropa y el nombre de su rareza, el de `OBJETOS.rarezas`.
import { catalogoDeObjetos } from './clasesHeroe';

export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Los nombres de las rarezas en pantalla, por su clave de `OBJETOS.rarezas`. */
const NOMBRE_RAREZA: Record<string, string> = { comun: 'común', pocoComun: 'poco común', rara: 'rara', epica: 'épica', legendaria: 'legendaria' };

/** La clave de rareza de un tier (1-5): la de `OBJETOS.rarezas` o, sin el bloque, la del orden de siempre. */
export function claveDeRareza(tier: number): string {
  return catalogoDeObjetos()?.rarezas?.[String(tier)] ?? ['comun', 'pocoComun', 'rara', 'epica', 'legendaria'][tier - 1] ?? 'comun';
}
/** «Tier III, rara». */
export function textoDeTier(tier: number): string {
  const clave = claveDeRareza(tier);
  return `Tier ${ROMANO[tier] ?? tier}, ${NOMBRE_RAREZA[clave] ?? clave}`;
}
