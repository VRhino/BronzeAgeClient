// Cómo come la plaza: las reglas (`ESTADO_ALIMENTARIO` y `POLITICAS_ALIMENTARIAS`) y el cuenco de la barra.
import { bloqueDeDatos } from '../apiCliente';
import type { Asentamiento } from '../tiposDominio';

type Comida = NonNullable<Asentamiento['comida']>;

interface EstadoAlimentario { id: string; coberturaDesde: number; nutricionPorMinuto: number; factorCrecimiento: number }
interface BandaNutricion { nutricionDesde: number; factorProduccion: number; factorRecaudacion: number }
interface ReglasEstado { toleranciaCobertura?: number; coberturaInstantaneaMaxima?: number; estados?: EstadoAlimentario[]; bandasNutricion?: BandaNutricion[] }
interface ReglasPoliticas { enfriamientoMinutos?: number; politicas?: Record<string, { racion: number; factorRecaudacion: number }>; bonanza?: { coberturaMinima: number; factorCrecimiento: number } }

export const reglasEstado = (): ReglasEstado => bloqueDeDatos<ReglasEstado>('ESTADO_ALIMENTARIO') ?? {};
export const reglasPoliticas = (): ReglasPoliticas => bloqueDeDatos<ReglasPoliticas>('POLITICAS_ALIMENTARIAS') ?? {};

/** El color de cada estado alimentario (el mismo en la barra, la tira y los chips: `--estado-*` en `style.css`). */
export const COLOR_ESTADO: Record<string, string> = { bien: '#5fae5a', leve: '#9aa83c', moderada: '#d9b13a', grave: '#d9792e', hambruna: '#c8402f' };
export const NOMBRE_ESTADO: Record<string, string> = { bien: 'Bien alimentada', leve: 'Escasez leve', moderada: 'Escasez moderada', grave: 'Escasez grave', hambruna: 'Hambruna' };
/** El nombre de cada tramo de nutrición, del mejor al peor, en el orden de `bandasNutricion`. */
export const NOMBRE_TRAMO = ['Saludable', 'Débil', 'Desnutrida', 'Muy débil', 'Crítica'];
export const NOMBRE_POLITICA: Record<string, string> = { bonanza: 'Bonanza', normal: 'Normal', austeridad: 'Austeridad', racionamiento: 'Racionamiento' };
/** Las políticas, de la ración mayor a la menor: es también su número en el evento `consumo.politica_alimentaria` (el motor sirve sus datos por orden alfabético). */
export const ordenPoliticas = (): string[] => {
  const racion = reglasPoliticas().politicas ?? {};
  return Object.keys(racion).filter((id) => id in NOMBRE_POLITICA).sort((x, y) => racion[y]!.racion - racion[x]!.racion);
};

// Los dibujos (trazo en `currentColor`, como los glifos del cliente).
export const ICONO_ESTADO: Record<string, string> = {
  bien: '<path d="M3 11h18l-2 8H5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="8" cy="8" r="2.4" fill="currentColor"/><circle cx="12.5" cy="6.5" r="2.6" fill="currentColor"/><circle cx="16.5" cy="8.5" r="2.2" fill="currentColor"/>',
  leve: '<path d="M3 11h18l-2 8H5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="9" cy="9" r="2.2" fill="currentColor"/><circle cx="13.5" cy="9" r="2.2" fill="currentColor"/>',
  moderada: '<path d="M4 11h16a8 8 0 0 1-16 0z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9.5" r="1.8" fill="currentColor"/>',
  grave: '<path d="M4 11h16a8 8 0 0 1-16 0z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 8l6-3" stroke="currentColor" stroke-width="1.5"/>',
  hambruna: '<path d="M12 21V6" stroke="currentColor" stroke-width="1.6"/><path d="M12 8c-2-1-3-3-3-5 2 0 3 2 3 5zm0 5c2-1 3-3 3-5-2 0-3 2-3 5z" fill="currentColor"/><path d="M3 21L21 3" stroke="currentColor" stroke-width="1.8"/>',
};
export const CANDADO = '<rect x="5" y="10" width="14" height="11" rx="2" fill="currentColor"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.2"/>';
const DIBUJO_POLITICA: Record<string, string> = {
  bonanza: '<ellipse cx="30" cy="38" rx="26" ry="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 36c2-10 10-16 22-16s20 6 22 16" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="19" cy="19" r="5" fill="currentColor"/><circle cx="30" cy="14" r="6" fill="currentColor"/><circle cx="41" cy="19" r="5" fill="currentColor"/><path d="M30 8V3M24 10l-3-4M36 10l3-4" stroke="currentColor" stroke-width="2"/>',
  normal: '<path d="M10 34c0-12 9-20 20-20s20 8 20 20z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M20 22l4 6M30 19v8M40 22l-4 6" stroke="currentColor" stroke-width="2"/><path d="M6 38h48" stroke="currentColor" stroke-width="2"/>',
  austeridad: '<path d="M10 34c0-12 9-20 20-20v20z" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M30 14l-3 4 3 3-3 4 3 3-3 3 3 3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M19 22l4 6" stroke="currentColor" stroke-width="2"/><path d="M6 38h48" stroke="currentColor" stroke-width="2"/>',
  racionamiento: '<path d="M6 38h48" stroke="currentColor" stroke-width="2"/><path d="M14 34l6-6 6 6zM30 34l4-5 5 5zM43 34l3-3 3 3z" fill="currentColor"/><circle cx="24" cy="24" r="1.6" fill="currentColor"/><circle cx="38" cy="22" r="1.4" fill="currentColor"/>',
};
const svgPolitica = (id: string, clase: string): string => `<svg class="${clase}" viewBox="0 0 60 48" aria-hidden="true">${DIBUJO_POLITICA[id] ?? ''}</svg>`;

export const coma = (n: number, dec = 2): string => String(+n.toFixed(dec)).replace('.', ',');
const pct = (n: number): string => `${Math.round(n * 100)} %`;
const recorte = (f: number): string => `−${Math.round((1 - f) * 100)} %`;

/** La cobertura del último minuto con la que se para la mortalidad (`POBLACION.hambre.umbralCoberturaMortalidad`). */
export const coberturaDeMortalidad = (): number => bloqueDeDatos<{ hambre?: { umbralCoberturaMortalidad?: number } }>('POBLACION')?.hambre?.umbralCoberturaMortalidad ?? 0.35;

/** El índice del tramo de nutrición de la plaza en `bandasNutricion` (0 = Saludable), o -1 sin datos. */
function tramoDe(c: Comida): number {
  return (reglasEstado().bandasNutricion ?? []).findIndex((b) => b.nutricionDesde === c.tramoDesde);
}

// ---------------------------------------------------------------- la pieza de la placa de Estado

/** Las líneas del letrero de la Nutrición: el estado y lo que come, la recuperación o la mortalidad, el tramo y lo que recorta, y la política. */
export function lineasDeEstado(a: Asentamiento): string[] {
  const c = a.comida;
  if (!c) return [];
  const l = [`${NOMBRE_ESTADO[c.estado] ?? c.estado}: come el ${pct(c.coberturaMedia)} de lo que necesita (último minuto: ${pct(c.coberturaInstantanea)}).`];
  if (c.mortalidad) l.push(`Muere gente de hambre. Se para en cuanto llegue al ${pct(coberturaDeMortalidad())} de lo que necesita.`);
  if (c.enRecuperacion) l.push(`Recuperándose del hambre: no crece hasta ${Math.round(c.umbralRecuperacion)} de nutrición.`);
  else if (c.crecimiento < 1) l.push(c.crecimiento > 0 ? `La población crece ×${coma(c.crecimiento)}.` : 'La población no crece.');
  if (c.bonusBonanza > 1) l.push(`Bonanza: la población crece ×${coma(c.bonusBonanza)}.`);
  const t = tramoDe(c);
  if (t > 0) l.push(`${NOMBRE_TRAMO[t] ?? ''}: talleres ${recorte(c.talleres)}.`);
  if (c.recaudacion < 1) l.push(`Recaudación ${recorte(c.recaudacion)}${c.politica === 'austeridad' ? ' (con Austeridad)' : ''}.`);
  l.push(`Raciones: ${NOMBRE_POLITICA[c.politica] ?? c.politica}.`);
  return l;
}

/** Un cuenco de guiso: baja y cambia de color con `parte` (0 a 1). */
export function svgCuenco(parte: number, estado: string, donde: string): string {
  const y = (40 - 22 * Math.min(1, parte)).toFixed(1), dentro = 'M8 17H64C64 34 52 43 36 43S8 34 8 17Z';
  return `<svg viewBox="0 0 72 50" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><defs><clipPath id="cuenco-${donde}"><path d="${dentro}"/></clipPath></defs>`
    + `<path d="M27 44h18l3 5h-24z" fill="#8c4a24" stroke="#1a1008" stroke-width="2"/><path d="${dentro}" fill="#2a1608"/>`
    + `<g clip-path="url(#cuenco-${donde})"><rect x="6" y="${y}" width="60" height="40" fill="${COLOR_ESTADO[estado] ?? COLOR_ESTADO.hambruna}"/><path d="M6 ${y}q7.5-4 15 0t15 0t15 0t15 0" fill="none" stroke="#fff3d4" stroke-width="2.4" opacity=".75"/></g>`
    + (estado === 'bien' ? '<g fill="#f0c45a" stroke="#1a1008" stroke-width="1.6"><circle cx="25" cy="13" r="6"/><circle cx="46" cy="13" r="6"/><circle cx="36" cy="9" r="7"/></g>' : '')
    + `<path d="${dentro}" fill="none" stroke="#1a1008" stroke-width="8"/><path d="${dentro}" fill="none" stroke="#c9743c" stroke-width="4"/><path d="M4 16H68" stroke="#1a1008" stroke-width="7"/><path d="M5 16H67" stroke="#e8a468" stroke-width="3.4"/></svg>`;
}

/** El cuenco de la plaza, con la cobertura media de 15 min; con otra ración que la normal, su medalla. */
export function htmlCuenco(c: Comida, donde: string): string {
  const lema = { bien: 'Come bien', moderada: 'Falta comida', grave: 'Pasa hambre' }[c.estado as string] ?? NOMBRE_ESTADO[c.estado] ?? c.estado;
  return `<span class="pz-cuenco estado-${c.estado}">${svgCuenco(c.coberturaMedia, c.estado, donde)}${lema}${c.politica !== 'normal' ? svgPolitica(c.politica, 'pz-racion') : ''}</span>`;
}
