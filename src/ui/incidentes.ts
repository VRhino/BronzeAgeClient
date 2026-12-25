// Resistencia y ocupación rebelde de pueblos, aldeas y atalayas en el cliente (orden público, fase 3; Orden_Publico.md §9 y §10, decidido por Víctor el 2026-12-13;
// maquetas 14, 26 y 27). Aquí vive lo que dicen las reglas de un incidente, su gravedad dibujada y quién puede recuperar. Todo lo que cuenta lo manda el motor (`incidente` del pueblo o la avanzada); las cifras
// (umbrales, poder de los rebeldes) salen del bloque `ORDEN_PUBLICO` de `/v1/datos`, como en la fase 1.
import { instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import type { AvanzadaDeMapa, BatallaVisible, PuebloDeMapa } from '../tiposDominio';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { reglas } from './ordenPublico';
import { rasgo } from './fichaMundo';
import { ahora, cuentaAtras } from './juegoVisual';
import { segundosParaEntrar } from './saqueo';

/** Qué es la estructura que sufre el incidente (el pueblo extractor, la aldea o la atalaya). */
export type ClaseDeEstructura = 'extractor' | 'aldea' | 'atalaya';

/** Cualquier estructura que puede tener un incidente. */
export type Estructura = PuebloDeMapa | AvanzadaDeMapa;
export const esPueblo = (x: Estructura): x is PuebloDeMapa => 'tipo' in x;
export const claseDe = (x: Estructura): ClaseDeEstructura => (!esPueblo(x) ? 'atalaya' : x.tipo === 'aldeaAgricola' ? 'aldea' : 'extractor');
export const esDeTuFaccion = (x: Estructura): boolean => (esPueblo(x) ? x.propio : x.propia);
export const ocupada = (x: Estructura): boolean => x.incidente?.tipo === 'ocupacion';

// ---------------------------------------------------------------- las piezas (glifos de la maqueta, 24 × 24 en trazo)

const TRAZO = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const GLIFOS = {
  rebeldes: `<path ${TRAZO} stroke-width="2" d="M12 22V5"/><path fill="currentColor" d="M12 1.2l2.4 4.4h-4.8Z"/><path ${TRAZO} stroke-width="2" d="M8 10.5h8v4.2c0 2.3-1.7 3.8-4 3.8s-4-1.5-4-3.8Z"/>`
    + `<path ${TRAZO} stroke-width="1.4" d="M9.8 10.5v2.6M14.2 10.5v2.6"/>`,
  llama: '<path d="M12 2.5C15.5 6.5 17.5 9 17.5 13a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.3-5.2.2 1.8 1 2.8 2.2 3.2C11 8 11 5.5 12 2.5Z"/>',
};
const svg = (g: keyof typeof GLIFOS): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${GLIFOS[g]}</svg>`;
/** El puño con lanza de los rebeldes, suelto, para el estandarte, el sello y las fichas del levantamiento. */
export const svgRebeldes = svg('rebeldes');

/** Las llamas de la gravedad (1 a 4): llenas las de su gravedad. */
export function htmlGravedad(gravedad: number): string {
  return `<span class="marcas fl" role="img" aria-label="Gravedad ${gravedad} de 4">${[1, 2, 3, 4].map((n) => `<i class="${n <= gravedad ? 'on' : 'off'}"><svg viewBox="0 0 24 24">${GLIFOS.llama}</svg></i>`).join('')}</span>`;
}

// ---------------------------------------------------------------- lo que dicen las reglas

/** El poder fijo de los rebeldes de una estructura con esa gravedad (tabla de `rebeldes.poder`, sin la tirada de ±15 %); `undefined` si el balance aún no llegó. */
export function poderDeRebeldes(clase: ClaseDeEstructura, gravedad: number): number | undefined {
  const t = reglas()?.rebeldes?.poder;
  return (clase === 'atalaya' ? t?.atalaya : t?.puebloOAldea)?.[gravedad - 1];
}

/** Con qué orden de la plaza se acaba sola la resistencia: el borde del primer tramo sin resistencias (el de las que quedan, si hay más de una, es más bajo). */
// shortcut: con dos resistencias la segunda se acaba antes (al pasar de −40 queda una y se retira la otra a su ritmo); la raya dice solo el borde de la última, cuando el motor dé el de cada una.
export function umbralDeResistencia(): number | undefined {
  return reglas()?.cadencias?.resistencias?.tramos.find((t) => t.tope === 0)?.desde;
}
/** Con qué orden de la plaza se liberan solas las ocupaciones (una cada tantos minutos). */
export const umbralDeOcupacion = (): number | undefined => reglas()?.cadencias?.ocupaciones?.bajoDe;

// ---------------------------------------------------------------- quién puede recuperar

/** Por qué no se puede lanzar «Recuperar» sobre esta estructura ocupada desde aquí; vacío = se puede. Solo la Facción dueña lanza (las aliadas se unen a la lucha), y con su columna a la puerta. */
export function motivoSinRecuperar(p: ProyeccionJugador, x: Estructura): string {
  if (!ocupada(x)) return 'Solo se recupera lo que está ocupado.';
  if (!esDeTuFaccion(x)) return 'Solo la Facción dueña lanza la recuperación.';
  if (x.batallaId) return 'Ya se lucha aquí.';
  if ([...(p.asentamientos ?? []), ...(p.plazasPropias ?? []), ...(p.asentamientosAvistados ?? [])].some((a) => a.id === x.madreId && a.tomada)) return 'Su plaza está tomada por los rebeldes: retómala y quedará libre.';
  if (!columnaALaPuerta(p, x.posicion)) return 'Acerca tu columna a su puerta.';
  return '';
}

/** Por qué no se puede lanzar «Retomar» sobre esta plaza tomada desde aquí; vacío = se puede. Solo la Facción dueña lanza (las aliadas se unen), con un ejército con soldados a su puerta. */
export function motivoSinRetomar(p: ProyeccionJugador, a: { id: string; faccionId: string; posicion: { x: number; y: number }; tomada?: unknown }): string {
  if (!a.tomada) return 'Solo se retoma una plaza tomada.';
  if (a.faccionId !== p.faccionId) return 'Solo la Facción dueña la retoma.';
  if (p.batallas?.some((b) => b.contexto['asentamientoId'] === a.id && ['convocando', 'asignada', 'en_curso'].includes(b.estado))) return 'Ya se lucha aquí.';
  if (!columnaALaPuerta(p, a.posicion)) return 'Acerca tu ejército a su puerta.';
  const columna = miColumna(p);
  return columna?.tipo === 'personal' || columna?.escuadronIds.length === 0 ? 'Retomarla es cosa de un ejército con soldados: tu columna sola no basta.' : '';
}

/** Cuándo cae en ruinas una plaza tomada; con la hora ya pasada, la batalla que hay en ella lo retrasa. */
export const textoDeRuina = (en: number): string => (en > ahora() ? `Cae en ruinas en ${cuentaAtras(en)}` : 'Cae en ruinas al acabar la batalla');

/** Lo de los rebeldes en la carta de una plaza: tomada, o con un levantamiento convocado (con su hora, si la ves); vacío si no hay nada. */
export function rasgoDeRebeldes(a: { tomada?: { ruinaEn?: number }; levantamiento?: { batallaEn?: number } }): string {
  if (a.tomada) return rasgo('levanta', `Tomada por los rebeldes${a.tomada.ruinaEn === undefined ? '' : `. ${textoDeRuina(a.tomada.ruinaEn)}`}`);
  if (!a.levantamiento) return '';
  const en = cuentaAtras(a.levantamiento.batallaEn);
  return rasgo('levanta', `Levantamiento ${en ? `en ${en}` : 'convocado'}`);
}

/** La recuperación que lanzaste y sigue en convocatoria sobre esta estructura (la lucha contra los rebeldes con `recuperacion`), con sus segundos reales. */
export function recuperacionTuya(p: ProyeccionJugador, x: Estructura): { batalla: BatallaVisible; segundos: number } | undefined {
  const b = x.batallaId ? p.batallas?.find((y) => y.battleId === x.batallaId) : undefined;
  if (!b || b.contexto.tipo !== 'contra_rebeldes' || b.contexto['recuperacion'] !== true || b.estado !== 'convocando' || b.ladoPropio !== 'atacante' || b.convocatoriaHasta === undefined) return undefined;
  return { batalla: b, segundos: segundosParaEntrar(b.convocatoriaHasta, instanteDeMundo() ?? p.instante) };
}
