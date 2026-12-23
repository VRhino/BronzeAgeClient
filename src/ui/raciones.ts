// Comida y logística v2.1 (motor d08430c, contrato 0.45.0; cliente 0.248.0, diseño aprobado por Víctor el 2026-12-05 con su maqueta):
//  · la pieza de Nutrición de la placa de Estado: el icono del estado alimentario (lo que come ahora) y una barra sin número, con el marco de bronce y los
//    cortes de los tramos de nutrición, el llenado con el color de cada tramo, un marcador donde está la plaza, el candado en el umbral de recuperación y,
//    si la política no es Normal, su medalla a la derecha;
//  · en la ventana del Estado, las cuatro cartas de raciones (`elegirPoliticaAlimentaria { asentamientoId, politica }`): el Gobernador o el Tesorero,
//    residentes y dentro, con el plazo libre, ven las cuatro y eligen confirmando (24 h sin poder cambiarla); los demás, y el cargo durante el plazo,
//    solo la elegida;
//  · cómo come la plaza (la cobertura media de 15 min sobre los umbrales de los estados y el tramo de nutrición con lo que recorta) y la despensa: un
//    hueco por bien de consumo con su dibujo, lo que hay, lo que se come y cuánto dura, y la gema de la saciedad con una muesca por bien que se come.
// Las cifras de los estados, tramos y políticas salen de los bloques del motor `ESTADO_ALIMENTARIO` y `POLITICAS_ALIMENTARIAS`.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { bienesDeConsumo, pausaConsumo } from './consumoPausado';
import { textoEnTiempoReal } from './estadoCliente';
import { ahora, cuentaAtras, duracion as duracionLarga, medidor, miles } from './juegoVisual';

type Escapar = (valor: string) => string;
type Ejecutar = (tipo: string, params: object) => Promise<string | null>;
type Comida = NonNullable<Asentamiento['comida']>;

interface EstadoAlimentario { id: string; coberturaDesde: number; nutricionPorMinuto: number; factorCrecimiento: number }
interface BandaNutricion { nutricionDesde: number; factorProduccion: number; factorRecaudacion: number }
interface ReglasEstado { toleranciaCobertura?: number; coberturaInstantaneaMaxima?: number; estados?: EstadoAlimentario[]; bandasNutricion?: BandaNutricion[] }
interface ReglasPoliticas { enfriamientoMinutos?: number; politicas?: Record<string, { racion: number; factorRecaudacion: number }>; bonanza?: { coberturaMinima: number; factorCrecimiento: number } }

const reglasEstado = (): ReglasEstado => bloqueDeDatos<ReglasEstado>('ESTADO_ALIMENTARIO') ?? {};
const reglasPoliticas = (): ReglasPoliticas => bloqueDeDatos<ReglasPoliticas>('POLITICAS_ALIMENTARIAS') ?? {};

/** Los nombres de cada estado y de cada tramo de nutrición (del mejor al peor, en el orden de `bandasNutricion`). */
/** El color de cada estado alimentario (el mismo en la barra, la tira y los chips: `--estado-*` en `style.css`). */
export const COLOR_ESTADO: Record<string, string> = { bien: '#5fae5a', leve: '#9aa83c', moderada: '#d9b13a', grave: '#d9792e', hambruna: '#c8402f' };
export const NOMBRE_ESTADO: Record<string, string> = { bien: 'Bien alimentada', leve: 'Escasez leve', moderada: 'Escasez moderada', grave: 'Escasez grave', hambruna: 'Hambruna' };
const NOMBRE_TRAMO = ['Saludable', 'Debilitada', 'Desnutrida', 'Muy debilitada', 'Crítica'];
export const NOMBRE_POLITICA: Record<string, string> = { bonanza: 'Bonanza', normal: 'Normal', austeridad: 'Austeridad', racionamiento: 'Racionamiento' };
/** El orden de las políticas: el de `POLITICAS_ALIMENTARIAS.politicas`, que es también su número en el evento `consumo.politica_alimentaria`. */
export const ordenPoliticas = (): string[] => Object.keys(reglasPoliticas().politicas ?? {}).filter((id) => id in NOMBRE_POLITICA);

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
const DIBUJO_ALIMENTO: Record<string, string> = {
  trigo: '<path d="M24 44V10" stroke="currentColor" stroke-width="2.4"/><g fill="currentColor"><path d="M24 14c-4-2-6-6-6-10 4 1 6 5 6 10zm0 0c4-2 6-6 6-10-4 1-6 5-6 10z"/><path d="M24 22c-4-2-7-5-7-9 4 1 7 4 7 9zm0 0c4-2 7-5 7-9-4 1-7 4-7 9z"/><path d="M24 30c-4-2-7-5-7-9 4 1 7 4 7 9zm0 0c4-2 7-5 7-9-4 1-7 4-7 9z"/></g><path d="M16 36l16-4" stroke="#a9793f" stroke-width="3"/>',
  pan: '<path d="M6 32c0-10 8-18 18-18s18 8 18 18c0 3-2 4-4 4H10c-2 0-4-1-4-4z" fill="#b5803f" stroke="currentColor" stroke-width="2"/><path d="M16 20l3 6M24 18v7M32 20l-3 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  carne: '<path d="M30 8c8 0 12 6 10 13-2 8-10 12-17 11l-7 7c-2 2-5 0-4-2l1-3-3-1c-2-1-1-4 1-4l6 0 3-8C21 14 24 8 30 8z" fill="#a8473a" stroke="currentColor" stroke-width="2"/><circle cx="31" cy="19" r="3.5" fill="#f1dcae"/>',
  queso: '<path d="M6 34l30-20 6 6v14z" fill="#d9b13a" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 34h36" stroke="currentColor" stroke-width="2"/><circle cx="20" cy="30" r="2.2" fill="#8a6a1c"/><circle cx="32" cy="27" r="1.8" fill="#8a6a1c"/>',
  vino: '<path d="M19 6h10M20 6v6c-6 3-9 8-9 15 0 8 6 15 13 15s13-7 13-15c0-7-3-12-9-15V6" fill="#6b2a2e" stroke="currentColor" stroke-width="2"/><path d="M13 18c-4 0-5 6-1 7M35 18c4 0 5 6 1 7" fill="none" stroke="currentColor" stroke-width="2"/>',
  cerveza: '<path d="M12 12h20v28H12z" fill="#b8862f" stroke="currentColor" stroke-width="2"/><path d="M32 18h5a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 12c0-4 4-5 6-4 2-3 7-3 9 0 3-1 7 0 7 4z" fill="#f1dcae"/>',
  aceite: '<path d="M20 6h8v6c7 3 10 9 10 16 0 8-6 14-14 14S10 36 10 28c0-7 3-13 10-16z" fill="#7d8a2a" stroke="currentColor" stroke-width="2"/><path d="M16 26c3-4 13-4 16 0" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  aceiteSesamo: '<path d="M16 12h16l2 6v20a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4V18z" fill="#c9a35a" stroke="currentColor" stroke-width="2"/><path d="M16 12V8h16v4" stroke="currentColor" stroke-width="2" fill="none"/><g fill="#3a2a18"><ellipse cx="20" cy="26" rx="1.4" ry="2.2"/><ellipse cx="26" cy="24" rx="1.4" ry="2.2"/><ellipse cx="28" cy="31" rx="1.4" ry="2.2"/><ellipse cx="21" cy="33" rx="1.4" ry="2.2"/></g>',
};
const svgEstado = (estado: string, clase = ''): string => `<svg class="${clase}" viewBox="0 0 24 24" aria-hidden="true">${ICONO_ESTADO[estado] ?? ''}</svg>`;
const svgPolitica = (id: string, clase: string): string => `<svg class="${clase}" viewBox="0 0 60 48" aria-hidden="true">${DIBUJO_POLITICA[id] ?? ''}</svg>`;
const svgAlimento = (r: string, clase: string): string => `<svg class="${clase}" viewBox="0 0 48 48" aria-hidden="true">${DIBUJO_ALIMENTO[r] ?? ''}</svg>`;

const coma = (n: number, dec = 2): string => String(+n.toFixed(dec)).replace('.', ',');
const pct = (n: number): string => `${Math.round(n * 100)} %`;
const recorte = (f: number): string => `−${Math.round((1 - f) * 100)} %`;

/** La cobertura del último minuto con la que se para la mortalidad (`POBLACION.hambre.umbralCoberturaMortalidad`). */
export const coberturaDeMortalidad = (): number => bloqueDeDatos<{ hambre?: { umbralCoberturaMortalidad?: number } }>('POBLACION')?.hambre?.umbralCoberturaMortalidad ?? 0.35;

/** El índice del tramo de nutrición de la plaza en `bandasNutricion` (0 = Saludable), o -1 sin datos. */
function tramoDe(c: Comida): number {
  return (reglasEstado().bandasNutricion ?? []).findIndex((b) => b.nutricionDesde === c.tramoDesde);
}

/** ¿El jugador elige aquí las raciones? Los mismos que pausan el consumo: el Gobernador o el Tesorero, residentes y dentro. */
const eligeRaciones = (p: ProyeccionJugador, a: Asentamiento): boolean => pausaConsumo(p, a);
/** Lo que falta para poder cambiar la política (ms), o 0 si ya se puede. */
const faltaParaCambiar = (p: ProyeccionJugador, c: Comida): number => Math.max(0, (c.libreDesde ?? 0) - p.instante);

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

// shortcut: sin los datos del motor aún (`estados`), los cortes de cobertura son los de hoy; mejorar si el motor cambia los estados y la barra se pinta antes de recibirlos
const ESTADOS_POR_DEFECTO = [['bien', 1], ['leve', 0.85], ['moderada', 0.65], ['grave', 0.35], ['hambruna', 0]] as const;

/** La barra de comida (132 × 20, alta 28 como la tira del Orden): la misma escala que «Cómo come la plaza» del Estado (la cobertura media de 15 min, de 0 a la
 * cobertura máxima, con los cortes de los estados alimentarios). Hexágono alargado con las puntas en triángulo; el marco y los cortes, gruesos y de bronce en relieve,
 * van por encima del esmalte y echan su sombra; dentro, el llenado hasta la cobertura con el color de cada estado, y un triángulo marcador encima. */
function svgBarraNutricion(c: Comida): string {
  const W = 132, H = 20, y0 = 6, y1 = y0 + H, G = 3;
  const re = reglasEstado();
  const tope = re.coberturaInstantaneaMaxima ?? 1.1;
  const estados = re.estados?.length ? re.estados.map((s) => [s.id, s.coberturaDesde] as const) : ESTADOS_POR_DEFECTO;
  const x = (n: number): number => +(n / 100 * W).toFixed(2);
  const v = Math.max(0, Math.min(100, c.coberturaMedia / tope * 100)), xv = x(v);
  const desde = estados.map(([, d]) => d / tope * 100);
  const colores = estados.map(([id]) => COLOR_ESTADO[id] ?? COLOR_ESTADO.hambruna!);
  const forma = `M0 ${y0 + H / 2} L${H / 2} ${y0} H${W - H / 2} L${W} ${y0 + H / 2} L${W - H / 2} ${y1} H${H / 2} Z`;
  const llenado = desde.map((d, i) => {
    const hasta = Math.min(i ? desde[i - 1]! : 100, v);
    return hasta > d ? `<rect x="${x(d)}" y="${y0}" width="${(x(hasta) - x(d)).toFixed(2)}" height="${H}" fill="${colores[i] ?? colores.at(-1)}"/>` : '';
  }).join('');
  const cortes = desde.filter((d) => d > 0).map(x);
  const sombra = `<g stroke="#000" stroke-opacity=".7" stroke-width="${G + 2}" fill="none" transform="translate(1 1.4)" filter="url(#nut-d)"><path d="${forma}"/>${cortes.map((cx) => `<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${y1}"/>`).join('')}</g>`;
  const marco = `<path d="${forma}" fill="none" stroke="#2a1608" stroke-width="${G + 1.2}"/><path d="${forma}" fill="none" stroke="url(#nut-b)" stroke-width="${G}"/><path d="${forma}" fill="none" stroke="#fff2c0" stroke-opacity=".35" stroke-width=".6" transform="translate(0 -.6)"/>`;
  const divisores = cortes.map((cx) => `<rect x="${(cx - G / 2).toFixed(2)}" y="${y0 - 1}" width="${G}" height="${H + 2}" fill="url(#nut-v)" stroke="#2a1608" stroke-width=".6"/><line x1="${(cx - G / 2 + .6).toFixed(2)}" y1="${y0}" x2="${(cx - G / 2 + .6).toFixed(2)}" y2="${y1}" stroke="#fff2c0" stroke-opacity=".45" stroke-width=".6"/>`).join('');
  const marcador = `<path d="M${xv - 5} 0 H${xv + 5} L${xv} ${y0 + 4} Z" fill="url(#nut-o)" stroke="#2a1a0c" stroke-width=".7"/>`;
  return `<svg class="nutricion-barra" viewBox="-2 0 ${W + 4} 28" width="${W + 4}" height="28" aria-hidden="true"><defs><clipPath id="nut-c"><path d="${forma}"/></clipPath><filter id="nut-d" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="1"/></filter>`
    + '<linearGradient id="nut-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>'
    + '<linearGradient id="nut-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d49a"/><stop offset=".45" stop-color="#b98a48"/><stop offset="1" stop-color="#6b4a29"/></linearGradient>'
    + '<linearGradient id="nut-v" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8c888"/><stop offset=".5" stop-color="#b98a48"/><stop offset="1" stop-color="#6b4a29"/></linearGradient>'
    + '<linearGradient id="nut-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c0"/><stop offset=".5" stop-color="#d8a85a"/><stop offset="1" stop-color="#7a5418"/></linearGradient></defs>'
    + `<path d="${forma}" fill="#140d07"/><g clip-path="url(#nut-c)">${llenado}<rect x="0" y="${y0}" width="${W}" height="${H}" fill="url(#nut-g)"/><line x1="${xv}" y1="${y0}" x2="${xv}" y2="${y1}" stroke="#fff2c0" stroke-width="1.3"/>${sombra}</g>`
    + `${marco}${divisores}${marcador}</svg>`;
}

/** La pieza de Nutrición (el icono del estado y su barra, sin número) y, a su derecha, la medalla de la política (solo si no es Normal: así se ve desde la barra que
 * cambiaron las raciones). `''` sin datos. */
export function htmlPiezaNutricion(a: Asentamiento, esc: Escapar, letrero: string[]): string {
  const c = a.comida;
  if (!c || typeof a.nutricionPoblacion !== 'number') return '';
  const nombre = NOMBRE_POLITICA[c.politica] ?? c.politica;
  const medalla = c.politica !== 'normal'
    ? `<span class="asent-recurso raciones-medalla" data-nombre="${esc(`Raciones: ${nombre}`)}" data-detalle="${esc('Las elige el Gobernador o el Tesorero en el Estado.')}">${svgPolitica(c.politica, 'raciones-medalla-dibujo')}</span>` : '';
  return `<span class="asent-recurso nutricion estado-${esc(c.estado)}${c.mortalidad ? ' muere' : ''}" data-nombre="${esc(`${NOMBRE_ESTADO[c.estado] ?? c.estado} · ${pct(c.coberturaMedia)}`)}" data-detalle="${letrero.map(esc).join('&#10;')}">`
    + `${svgEstado(c.estado, 'nutricion-icono')}${svgBarraNutricion(c)}</span>${medalla}`;
}

/** En la barra de la plaza, el cuenco: el guiso baja y cambia de color con la cobertura media de 15 min; con otra ración que la normal, su medalla. */
export function htmlCuenco(c: Comida): string {
  const y = 40 - 22 * Math.min(1, c.coberturaMedia), dentro = 'M8 17H64C64 34 52 43 36 43S8 34 8 17Z', lema = { bien: 'Come bien', moderada: 'Falta comida', grave: 'Pasa hambre' }[c.estado as string] ?? NOMBRE_ESTADO[c.estado] ?? c.estado;
  return `<span class="pz-cuenco estado-${c.estado}"><svg viewBox="0 0 72 50" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><defs><clipPath id="cuenco"><path d="${dentro}"/></clipPath></defs>`
    + `<path d="M27 44h18l3 5h-24z" fill="#8c4a24" stroke="#1a1008" stroke-width="2"/><path d="${dentro}" fill="#2a1608"/>`
    + `<g clip-path="url(#cuenco)"><rect x="6" y="${y.toFixed(1)}" width="60" height="40" fill="${COLOR_ESTADO[c.estado] ?? COLOR_ESTADO.hambruna}"/><path d="M6 ${y.toFixed(1)}q7.5-4 15 0t15 0t15 0t15 0" fill="none" stroke="#fff3d4" stroke-width="2.4" opacity=".75"/></g>`
    + (c.estado === 'bien' ? '<g fill="#f0c45a" stroke="#1a1008" stroke-width="1.6"><circle cx="25" cy="13" r="6"/><circle cx="46" cy="13" r="6"/><circle cx="36" cy="9" r="7"/></g>' : '')
    + `<path d="${dentro}" fill="none" stroke="#1a1008" stroke-width="8"/><path d="${dentro}" fill="none" stroke="#c9743c" stroke-width="4"/><path d="M4 16H68" stroke="#1a1008" stroke-width="7"/><path d="M5 16H67" stroke="#e8a468" stroke-width="3.4"/></svg>`
    + `${lema}${c.politica !== 'normal' ? svgPolitica(c.politica, 'pz-racion') : ''}</span>`;
}

// ---------------------------------------------------------------- las cartas de raciones

/** Lo que pide confirmar cada plaza (la carta pulsada), entre repintados. */
const pidiendo = new Map<string, string>();

/** Lo que hace cada política si llega la comida: el estado al que lleva su ración, su crecimiento y su nutrición, la recaudación y Bonanza. */
function chipsDePolitica(id: string, e: Escapar): string {
  const rp = reglasPoliticas(), re = reglasEstado();
  const pol = rp.politicas?.[id];
  if (!pol) return '';
  const tol = re.toleranciaCobertura ?? 0;
  const estado = (re.estados ?? []).find((x) => pol.racion >= x.coberturaDesde - tol);
  const chip = (clase: string, texto: string, titulo: string): string => `<span class="raciones-chip ${clase}" title="${e(titulo)}">${texto}</span>`;
  const l: string[] = [];
  if (id === 'bonanza' && rp.bonanza) l.push(chip('bueno', `👪 ×${coma(rp.bonanza.factorCrecimiento)} si sobra`, `La población crece ×${coma(rp.bonanza.factorCrecimiento)} si come el ${pct(rp.bonanza.coberturaMinima)} de lo que necesita`));
  else if (estado) l.push(estado.factorCrecimiento >= 1 ? chip('neutro', '👪 crece', 'La población crece con normalidad') : estado.factorCrecimiento > 0 ? chip('malo', `👪 ×${coma(estado.factorCrecimiento)}`, `La población crece ×${coma(estado.factorCrecimiento)}`) : chip('malo', '👪 no crece', 'La población no crece'));
  if (estado) {
    const m = estado.nutricionPorMinuto;
    l.push(m > 0 ? chip('bueno', '🍞 sube', `La nutrición sube ${coma(m)} cada minuto`) : m < 0 ? chip('malo', '🍞 baja', `La nutrición baja ${coma(-m)} cada minuto`) : chip('neutro', '🍞 quieta', 'La nutrición no se mueve'));
  }
  if (pol.factorRecaudacion < 1) l.push(chip('malo', `💰 ${recorte(pol.factorRecaudacion)}`, `La recaudación de oro ${recorte(pol.factorRecaudacion)} mientras dure`));
  return l.join('');
}

/** Las cartas de raciones de la ventana del Estado, o `''` sin datos. */
export function htmlRaciones(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const c = a.comida;
  if (!c) return '';
  const cargo = eligeRaciones(p, a);
  const falta = faltaParaCambiar(p, c);
  const elige = cargo && falta === 0;
  const plazo = reglasPoliticas().enfriamientoMinutos;
  const horas = plazo ? textoEnTiempoReal(plazo * 60_000) : '';
  const pide = elige ? pidiendo.get(a.id) : undefined;
  // sin los datos del motor todavía, la elegida sola (el sondeo repinta al llegar)
  const ids = elige && ordenPoliticas().length ? ordenPoliticas() : [c.politica];
  const carta = (id: string): string => {
    const r = reglasPoliticas().politicas?.[id]?.racion ?? 1;
    const activa = id === c.politica;
    const nombre = NOMBRE_POLITICA[id] ?? id;
    const confirma = pide === id ? `<div class="raciones-confirma" role="dialog" aria-label="${e(`Poner ${nombre}`)}"><p><b>Poner ${e(nombre)}</b>${horas ? `<br>No podrás cambiar las raciones durante ${e(horas)}.` : ''}</p>
        <div class="raciones-confirma-botones"><button type="button" class="btn-primary" data-raciones-ok="${e(id)}">Elegir</button><button type="button" class="btn-secondary" data-raciones-no>Volver</button></div></div>` : '';
    return `<div class="raciones-hueco"><button type="button" class="raciones-carta${activa ? ' activa' : ''}" data-raciones="${e(id)}"${elige && !activa ? '' : ' disabled'} aria-pressed="${activa}">
        <span class="raciones-marca" aria-hidden="true">${activa ? '✓' : ''}</span>${svgPolitica(id, 'raciones-dibujo')}<b class="raciones-nombre">${e(nombre)}</b>
        <span class="raciones-racion">${Math.round(r * 100)} %<small> de ración</small></span><span class="raciones-chips">${chipsDePolitica(id, e)}</span>
        ${activa && cargo && falta > 0 ? `<span class="raciones-plazo">⏳ Se podrá cambiar en ${e(textoEnTiempoReal(falta))}</span>` : ''}</button>${confirma}</div>`;
  };
  const sub = elige ? `Elige cuánto come la plaza.${horas ? ` Tras cada cambio, ${horas} sin poder cambiarla.` : ''}` : cargo ? '' : 'Las eligen el Gobernador y el Tesorero.';
  return `<div class="raciones"><div class="obra-titulo"><span class="faction-kicker">Raciones</span>${sub ? `<small class="raciones-sub">${e(sub)}</small>` : ''}</div>
      <div class="raciones-cartas${elige ? '' : ' una'}">${ids.map(carta).join('')}</div></div>`;
}

/** Cablea las cartas: la primera pulsación pide confirmar, «Elegir» manda la orden y «Volver» lo deja. `repintar` vuelve a pintar la ventana. */
export function cablearRaciones(raiz: ParentNode, a: Asentamiento, ejecutar: Ejecutar, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-raciones]').forEach((b) => b.addEventListener('click', () => { pidiendo.set(a.id, b.dataset.raciones!); repintar(); }));
  raiz.querySelector('[data-raciones-no]')?.addEventListener('click', () => { pidiendo.delete(a.id); repintar(); });
  raiz.querySelector<HTMLButtonElement>('[data-raciones-ok]')?.addEventListener('click', async (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    b.disabled = true;
    const mensaje = await ejecutar('elegirPoliticaAlimentaria', { asentamientoId: a.id, politica: b.dataset.racionesOk! });
    pidiendo.delete(a.id);
    if (mensaje !== null) mostrarAviso(mensaje, true);
    repintar();
  });
}

// ---------------------------------------------------------------- cómo come la plaza y la despensa

/** La cobertura media de 15 min sobre los umbrales de los estados (de 0 a la cobertura máxima) y el tramo de nutrición si recorta. */
export function htmlComoCome(a: Asentamiento, e: Escapar): string {
  const c = a.comida;
  if (!c) return '';
  const re = reglasEstado();
  const tope = re.coberturaInstantaneaMaxima ?? 1.1;
  const estados = re.estados ?? [];
  const x = (v: number): string => `${(Math.min(tope, Math.max(0, v)) / tope * 100).toFixed(1)}%`;
  // los tramos de color: cada estado desde su cobertura hasta la del anterior (el primero, hasta el tope)
  const tramos = estados.map((s, i) => `<i class="estado-${e(s.id)}" style="left:${x(s.coberturaDesde)};right:calc(100% - ${x(i ? estados[i - 1]!.coberturaDesde : tope)})"></i>`).join('');
  const marcas = estados.filter((s) => s.coberturaDesde > 0).map((s) => `<span class="cobertura-marca" style="left:${x(s.coberturaDesde)}">${pct(s.coberturaDesde)}</span>`).join('');
  const aguja = `<span class="cobertura-aguja" style="left:${x(c.coberturaMedia)}"><span>${e(NOMBRE_ESTADO[c.estado] ?? c.estado)} · ${pct(c.coberturaMedia)}</span></span>`;
  const t = tramoDe(c);
  const tramo = t > 0 ? `<div class="cobertura-tramo estado-${e(c.estado)}">${svgEstado(c.estado, 'cobertura-tramo-icono')}<span><b>${e(NOMBRE_TRAMO[t] ?? '')} (nutrición ${Math.round(a.nutricionPoblacion ?? 0)})</b>
      <small>Talleres ${recorte(c.talleres)}${c.recaudacion < 1 ? ` · recaudación ${recorte(c.recaudacion)}${c.politica === 'austeridad' ? ', con Austeridad' : ''}` : ''}</small></span></div>` : '';
  return `<div class="como-come"><div class="obra-titulo"><span class="faction-kicker">Cómo come la plaza</span><small class="raciones-sub">media de los últimos 15 minutos</small></div>
      <div class="cobertura-tira">${tramos}${marcas}${aguja}</div>${tramo}</div>`;
}

/** «3 h 16 min» o «27 min». */
const duracion = (min: number): string => (min >= 60 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min` : `${Math.max(1, Math.round(min))} min`);
/** Por debajo de esto, el «dura» sale en naranja. */
const DURA_POCO_MIN = 45;

/** La despensa de la ventana del Estado, o `''` si aún no ha comido. Con `pausa` (quien pausa el consumo), cada hueco se toca para pausar o
 * reanudar su bien (`cablearPausarConsumo`). */
export function htmlDespensa(a: Asentamiento, e: Escapar, pausa = false): string {
  if (a.comidaPoblacion === undefined && a.comidaGuarnicion === undefined) return '';
  const categorias = bloqueDeDatos<{ bienes?: Record<string, { categoria?: string }> }>('BIENES_DE_CONSUMO')?.bienes ?? {};
  const pausados = new Set(a.consumoPausado ?? []);
  const bienes = bienesDeConsumo();
  const come = (r: string): number => (a.comidaPoblacion?.[r] ?? 0) + (a.comidaGuarnicion?.[r] ?? 0);
  const hueco = (r: string): string => {
    const hay = Math.floor(a.almacen?.[r]?.cantidad ?? 0), c = come(r), pausado = pausados.has(r), vacio = !hay && !pausado;
    const nombre = RECURSO_NOMBRE[r] ?? r;
    // shortcut: «dura» es lo que hay entre lo que se comió el último minuto (sin lo que entra ni los cambios de saciedad), mejorar cuando el motor mande la autonomía por alimento
    const pie = pausado ? '<span class="despensa-dura">pausado</span>' : vacio ? '<span class="despensa-dura">no hay</span>'
      : c > 0 ? `<span class="despensa-come">come ${coma(c)}/min</span><span class="despensa-dura${hay / c < DURA_POCO_MIN ? ' poco' : ''}">⏳ ${duracion(hay / c)}</span>` : '<span class="despensa-dura">no se come</span>';
    const titulo = vacio ? `${nombre}: no hay` : pausado ? `${nombre}: pausado, no se come` : `${nombre}: hay ${hay}${c > 0 ? `, se comen ${coma(c)} cada minuto` : ''}`;
    const toque = !pausa ? '' : pausado ? '. Tócalo para volver a comerlo.' : '. Tócalo para pausarlo: la población deja de comerlo y nada lo sustituye.';
    const boton = pausa ? ` role="button" tabindex="0" aria-pressed="${pausado}" data-consumo-pausar="${e(r)}"` : '';
    return `<div class="despensa-hueco${vacio ? ' vacio' : ''}${pausado ? ' pausa' : ''}${pausa ? ' pausable' : ''}"${boton} title="${e(titulo + toque)}"><div class="despensa-caja">${svgAlimento(r, 'despensa-dibujo')}${hay ? `<span class="despensa-cuenta">${hay}</span>` : ''}${pausado ? '<span class="despensa-sello">PAUSA</span>' : ''}</div>
        <span class="despensa-nombre">${e(nombre)}</span>${pie}</div>`;
  };
  const de = (basico: boolean): string => bienes.filter((r) => (categorias[r]?.categoria === 'basico') === basico).map(hueco).join('');
  // la gema de la saciedad: una muesca por bien, encendida si la población lo come
  const R = 68, C = 85;
  const muescas = bienes.map((r, i) => {
    const ang = (i / bienes.length) * Math.PI * 2 - Math.PI / 2, on = (a.comidaPoblacion?.[r] ?? 0) > 0;
    return `<g transform="translate(${(C + Math.cos(ang) * R).toFixed(1)} ${(C + Math.sin(ang) * R).toFixed(1)})"><circle r="13" class="gema-muesca${on ? ' on' : ''}"/><g transform="translate(-9 -9) scale(.375)" class="gema-alimento${on ? ' on' : ''}">${DIBUJO_ALIMENTO[r] ?? ''}</g></g>`;
  }).join('');
  const gema = `<svg class="despensa-gema" viewBox="0 0 170 170" role="img" aria-label="${e(`La comida sacia ×${coma(a.saciedad ?? 1)}`)}"><defs><radialGradient id="gema-bronce" cx="40%" cy="35%"><stop offset="0" stop-color="#f1dcae"/><stop offset=".5" stop-color="#a9793f"/><stop offset="1" stop-color="#3a2614"/></radialGradient></defs>
      <circle cx="85" cy="85" r="68" fill="none" stroke="#3a2a18" stroke-width="10"/><circle cx="85" cy="85" r="46" fill="url(#gema-bronce)" stroke="#1a120a" stroke-width="3"/>
      <text x="85" y="80" text-anchor="middle" class="gema-rotulo">Sacia</text><text x="85" y="102" text-anchor="middle" class="gema-cifra">×${coma(a.saciedad ?? 1)}</text>${muescas}</svg>`;
  const soldados = (a.guarnicion ?? []).reduce((t, s) => t + (s.cantidad ?? 0), 0);
  const deGuarnicion = Object.values(a.comidaGuarnicion ?? {}).reduce((t, n) => t + n, 0);
  const guarnicion = soldados > 0 ? `<div class="despensa-guarnicion"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>
      <span>La guarnición (${soldados} soldados) come después de la población: <b>${coma(deGuarnicion)}</b> de lo básico cada minuto.</span></div>` : '';
  return `<div class="despensa"><div class="despensa-gema-col">${gema}<p>Cada alimento distinto enciende una muesca: cuanto más variada la mesa, menos se come.</p></div>
      <div class="despensa-estantes"><div><span class="despensa-rotulo">El grueso de la comida</span><div class="despensa-huecos">${de(true)}</div></div>
      <div><span class="despensa-rotulo">Acompaña y sacia más</span><div class="despensa-huecos peq">${de(false)}</div></div>${guarnicion}</div></div>`;
}

// ---------------------------------------------------------------- el mantenimiento

/** El mantenimiento de la ventana del Estado: el medidor y un hueco por recurso que pide (lo que hay, lo que se paga y cuánto dura), con el aviso
 * de la gracia de la plaza recién fundada o de la ocupación (no paga) o de que algo no llega. `''` si el motor no manda `mantenimiento`. */
export function htmlMantenimiento(a: Asentamiento, e: Escapar): string {
  const pide = a.mantenimiento;
  if (!pide) return '';
  const t = ahora();
  const graciaMin = bloqueDeDatos<{ graciaMinutos?: number }>('MANTENIMIENTO')?.graciaMinutos;
  const finGracia = a.fundadoEn !== undefined && graciaMin !== undefined ? a.fundadoEn + graciaMin * 60_000 : undefined;
  const ocupada = a.ocupacionHasta !== undefined && t < a.ocupacionHasta;
  const enGracia = finGracia !== undefined && t < finGracia;
  const hayDe = (r: string): number => Math.floor(a.almacen?.[r]?.cantidad ?? 0);
  const recursos = Object.keys(pide).filter((r) => pide[r]! > 0);
  const noLlega = !ocupada && !enGracia && recursos.some((r) => hayDe(r) < pide[r]!);
  const hueco = (r: string): string => {
    const hay = hayDe(r), paga = pide[r]!, falta = hay < paga, nombre = RECURSO_NOMBRE[r] ?? r;
    // shortcut: «dura» es lo que hay entre lo que se paga ahora (sin lo que entra), mejorar cuando el motor mande la autonomía por recurso
    const dura = falta ? '<span class="despensa-dura poco">no llega</span>' : `<span class="despensa-dura${hay / paga < DURA_POCO_MIN ? ' poco' : ''}">⏳ ${duracionLarga(hay / paga)}</span>`;
    return `<div class="despensa-hueco${falta ? ' vacio' : ''}" title="${e(`${nombre}: hay ${miles(hay)}, se pagan ${coma(paga)} cada minuto`)}"><div class="despensa-caja"><span class="mantenimiento-icono" aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span>${hay ? `<span class="despensa-cuenta">${miles(hay)}</span>` : ''}</div>
        <span class="despensa-nombre">${e(nombre)}</span><span class="despensa-come">paga ${coma(paga)}/min</span>${dura}</div>`;
  };
  const aviso = ocupada ? `⚔️ Ocupada: ahora no paga mantenimiento. Vuelve a pagar en ${cuentaAtras(a.ocupacionHasta)}.`
    : enGracia ? `🌱 Recién fundada: ahora no paga mantenimiento. Empieza a pagar en ${cuentaAtras(finGracia)}.`
    : noLlega ? 'Algo no llega: se paga lo que hay y baja el medidor.' : '';
  const m = a.medidorMantenimiento;
  const izq = typeof m === 'number' ? medidor('🛠️', 'Mantenimiento', m, { bien: 'Al día', medio: 'Con retrasos', mal: 'En ruina' }, 'Baja si lo que hay no cubre el mantenimiento; sube si se paga entero.', e) : '';
  return `<div class="despensa mantenimiento"><div class="despensa-gema-col">${izq}</div>
      <div class="despensa-estantes"><div><span class="despensa-rotulo">Mantenimiento</span><div class="despensa-huecos peq">${recursos.map(hueco).join('')}</div></div>
      ${aviso ? `<p class="mantenimiento-aviso${noLlega ? ' falta' : ''}">${e(aviso)}</p>` : ''}</div></div>`;
}
