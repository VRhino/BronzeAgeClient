// Resistencia y ocupación rebelde de pueblos, aldeas y atalayas en el cliente (orden público, fase 3; Orden_Publico.md §9 y §10, decidido por Víctor el 2026-12-13;
// maquetas 14, 26 y 27). Aquí vive lo que se dice y se dibuja de un incidente: la franja de la tarjeta (el medallón de la ascua, o los rebeldes con su gravedad y su fuerza
// y «Recuperar»), los efectos, la barra del orden con su raya, y quién puede recuperar. Todo lo que cuenta lo manda el motor (`incidente` del pueblo o la avanzada); las cifras
// (umbrales, poder de los rebeldes, ritmo de la liberación) salen del bloque `ORDEN_PUBLICO` de `/v1/datos`, como en la fase 1.
import { instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, AvanzadaDeMapa, BatallaVisible, PuebloDeMapa } from '../tiposDominio';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { ritmoDelMundo, textoEnTiempoReal } from './estadoCliente';
import { colorDe, reglas, svgSol, textoDeOrden, tramoDe } from './ordenPublico';
import { cuentaAtras } from './juegoVisual';
import { reloj, segundosParaEntrar } from './saqueo';

type Escapar = (valor: string) => string;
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
  ascua: '<path fill="#f0a040" transform="translate(4.5 6) scale(.62)" d="M12 2.5C15.5 6.5 17.5 9 17.5 13a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.3-5.2.2 1.8 1 2.8 2.2 3.2C11 8 11 5.5 12 2.5Z"/>'
    + `<path ${TRAZO} stroke-width="2" d="M5 20.5h14M7.5 18l9 3M16.5 18l-9 3"/>`,
  rebeldes: `<path ${TRAZO} stroke-width="2" d="M12 22V5"/><path fill="currentColor" d="M12 1.2l2.4 4.4h-4.8Z"/><path ${TRAZO} stroke-width="2" d="M8 10.5h8v4.2c0 2.3-1.7 3.8-4 3.8s-4-1.5-4-3.8Z"/>`
    + `<path ${TRAZO} stroke-width="1.4" d="M9.8 10.5v2.6M14.2 10.5v2.6"/>`,
  pico: `<path ${TRAZO} stroke-width="1.8" d="M5 19 16 8M4.5 7.5C7.5 4.5 11 4 14 5.5M13.5 4.5l3 3"/><path ${TRAZO} stroke-width="1.8" d="M19 19 9.5 9.5"/><path fill="currentColor" d="M6.3 6.6l3.6-3.6 2.4 2.4-3.6 3.6Z"/>`,
  carro: '<path d="M3 7h13l1.2 6H1.8Z" fill="rgba(205,160,90,0.3)" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M17 10h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
    + '<circle cx="6" cy="17" r="3.2" fill="rgba(20,16,11,.9)" stroke="currentColor" stroke-width="1.5"/><circle cx="14" cy="17" r="3.2" fill="rgba(20,16,11,.9)" stroke="currentColor" stroke-width="1.5"/>',
  ojo: `<path ${TRAZO} stroke-width="1.8" d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`,
  espadas: `<path ${TRAZO} stroke-width="2" d="M5 19 16 8M19 19 8 8"/>`,
  llama: '<path d="M12 2.5C15.5 6.5 17.5 9 17.5 13a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.3-5.2.2 1.8 1 2.8 2.2 3.2C11 8 11 5.5 12 2.5Z"/>',
};
const svg = (g: keyof typeof GLIFOS): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${GLIFOS[g]}</svg>`;
/** El puño con lanza de los rebeldes, suelto, para el estandarte, el sello y las fichas del levantamiento. */
export const svgRebeldes = svg('rebeldes');
export const CANDADO = '<b class="badge"><svg viewBox="0 0 12 12"><path d="M4 5.5V4a2 2 0 0 1 4 0v1.5" fill="none" stroke="#fff2e0" stroke-width="1.2"/><rect x="2.8" y="5.3" width="6.4" height="4.6" rx=".8" fill="#fff2e0"/></svg></b>';
const MEDIA = '<b class="badge na"><svg viewBox="0 0 12 12"><text x="6" y="9.2" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff2e0" font-family="sans-serif">½</text></svg></b>';
/** Un efecto como icono apagado con candado (o con su insignia) y su rótulo. */
const efecto = (g: keyof typeof GLIFOS, texto: string, insignia = CANDADO): string => `<span class="ef"><span class="gl apag">${svg(g)}${insignia}</span><small>${texto}</small></span>`;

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

/** Las filas de la ficha de una plaza en el mapa: tomada por los rebeldes o con un levantamiento convocado (con su hora, si la ves); vacío si no hay ninguna. */
export function htmlFilaDeRebeldes(a: { tomada?: unknown; levantamiento?: { batallaEn?: number } }): string {
  if (a.tomada) return '<div><span>Estado</span><strong>⛓ Tomada por los rebeldes</strong></div>';
  if (!a.levantamiento) return '';
  return `<div><span>Estado</span><strong>🔥 Levantamiento convocado${a.levantamiento.batallaEn !== undefined ? ` · ${cuentaAtras(a.levantamiento.batallaEn)}` : ''}</strong></div>`;
}

/** La recuperación que lanzaste y sigue en convocatoria sobre esta estructura (la lucha contra los rebeldes con `recuperacion`), con sus segundos reales. */
export function recuperacionTuya(p: ProyeccionJugador, x: Estructura): { batalla: BatallaVisible; segundos: number } | undefined {
  const b = x.batallaId ? p.batallas?.find((y) => y.battleId === x.batallaId) : undefined;
  if (!b || b.contexto.tipo !== 'contra_rebeldes' || b.contexto['recuperacion'] !== true || b.estado !== 'convocando' || b.ladoPropio !== 'atacante' || b.convocatoriaHasta === undefined) return undefined;
  return { batalla: b, segundos: segundosParaEntrar(b.convocatoriaHasta, instanteDeMundo() ?? p.instante) };
}

// ---------------------------------------------------------------- la franja de la tarjeta

/** La barra del orden de la plaza con su raya (donde se acaba el incidente) y la marca de dónde está ahora: veinte tramos de diez puntos, del color de cada tramo. */
function barrita(orden: number, umbral: number): string {
  const r = reglas();
  if (!r) return '';
  const pos = (v: number): string => `${(((Math.max(-100, Math.min(100, v)) + 100) / 200) * 100).toFixed(1)}%`;
  const segs = Array.from({ length: 20 }, (_, i) => `<i style="background:${colorDe(tramoDe(-95 + i * 10, r))}"></i>`).join('');
  return `<div class="barrita"><div class="bt-segs">${segs}</div><span class="bt-umbral" style="left:${pos(umbral)}"></span><span class="bt-yo" style="left:${pos(orden)}"><b>${Math.round(orden) < 0 ? `−${-Math.round(orden)}` : Math.round(orden)}</b></span></div>`;
}

/** Lo que falta para la siguiente liberación, si el orden ya la deja correr: «una cada 4 h». */
function ritmoDeLiberacion(orden: number | undefined): string {
  const c = reglas()?.cadencias?.ocupaciones;
  return c && orden !== undefined && orden >= c.bajoDe ? `⏳ una cada ${textoEnTiempoReal(c.liberacionMinutos * 60_000 / ritmoDelMundo())}` : '';
}

/** La franja de un incidente dentro de la tarjeta de un pueblo, una aldea o una atalaya. `a` es la plaza madre si es tuya (trae el orden; si no, sin barra) y `boton` el de «Recuperar»
 * (o vacío si no es de tu Facción). */
export function htmlIncidente(x: Estructura, a: Asentamiento | undefined, p: ProyeccionJugador | undefined, boton: string, e: Escapar): string {
  const i = x.incidente;
  if (!i) return '';
  const clase = claseDe(x);
  const plaza = e(a?.nombre ?? 'la plaza');
  const orden = a?.ordenPublico?.efectivo;
  const resta = (puntos: number, texto: string): string => `<span class="ef">${svgSol(20)}<b class="mal">${textoDeOrden(puntos)}</b><small>${texto}</small></span>`;
  if (i.tipo === 'resistencia') {
    const puntos = reglas()?.incidentes?.resistenciaPuntos;
    const umbral = umbralDeResistencia();
    const que = clase === 'aldea' ? `<span class="gl mini"><svg viewBox="0 0 24 24" aria-hidden="true">${GLIFOS.pico}</svg></span> Su producción sigue igual, la comida no se toca`
      : `<span class="gl mini">${svg('pico')}${MEDIA}</span> Produce la mitad`;
    return `<div class="nuevo alt-c incidente-franja" data-incidente="resistencia"><div class="duelo r"><div class="lado"><span class="inc-med r">${svg('ascua')}</span><span><b class="rn">En resistencia</b><small class="sub">${que}</small></span></div>`
      + `${puntos !== undefined ? `<span class="ef ef-orden">${svgSol(20)}<b class="mal">${textoDeOrden(puntos)}</b></span>` : ''}</div>`
      + `${umbral !== undefined ? `<div class="espera-c"><small>Se acaba sola al pasar de ${textoDeOrden(umbral)}</small>${orden !== undefined ? barrita(orden, umbral) : '<span></span>'}<small class="hueco"></small></div>` : ''}</div>`;
  }
  const poder = poderDeRebeldes(clase, i.gravedad);
  const puntos = reglas()?.incidentes?.ocupacionPuntos;
  const umbral = umbralDeOcupacion();
  const efectos = clase === 'atalaya'
    ? [efecto('ojo', 'No vigila'), efecto('espadas', 'Sin entrada ni guarnición')]
    : [efecto('pico', clase === 'aldea' ? 'No produce, ni comida' : 'No produce'), efecto('carro', 'Carro parado')];
  const mia = p ? recuperacionTuya(p, x) : undefined;
  const lanzada = mia ? `<div class="recuperando"><span>⚔ Recuperando · ${reloj(mia.segundos)}</span><button type="button" class="pueblo-boton" data-recuperar-cancelar="${e(mia.batalla.battleId)}">Cancelar</button></div>` : '';
  return `<div class="nuevo alt-c incidente-franja" data-incidente="ocupacion"><div class="duelo"><div class="lado rebeldes"><span class="inc-med">${svg('rebeldes')}</span>`
    + `<span><b>Rebeldes</b><small>${htmlGravedad(i.gravedad)}${poder !== undefined ? ` <span class="pz" title="La fuerza de los rebeldes">⚔ ${poder}</span>` : ''}</small></span></div>${boton}</div>${lanzada}`
    + `<div class="efectos-linea">${efectos.join('')}${puntos !== undefined ? resta(puntos, `Orden de ${plaza}`) : ''}</div>`
    + `${umbral !== undefined ? `<div class="espera-c"><small>Se van solos al pasar de ${textoDeOrden(umbral)}</small>${orden !== undefined ? barrita(orden, umbral) : '<span></span>'}<small>${ritmoDeLiberacion(orden)}</small></div>` : ''}</div>`;
}

/** El botón «Recuperar» de la franja: con el motivo si aún no se puede. */
export function htmlBotonRecuperar(p: ProyeccionJugador, x: Estructura, e: Escapar): string {
  if (!esDeTuFaccion(x)) return '';
  const motivo = motivoSinRecuperar(p, x);
  const id = esPueblo(x) ? `data-pueblo="${e(x.id)}"` : `data-avanzada="${e(x.id)}"`;
  return `<button class="pueblo-boton principal grande" type="button" data-pueblo-accion="recuperar" ${id}${motivo ? ` disabled title="${e(motivo)}"` : ' title="Lanza la lucha contra los rebeldes: 30 segundos de convocatoria para que se unan los héroes de tu Facción y sus aliadas."'}>⚔ Recuperar</button>`;
}

/** La clase de la miniatura de la fila de pueblos: brasas desde el borde de abajo en resistencia; ocupada, además oscurecida. */
export const claseDeIncidente = (x: Estructura): string => (x.incidente ? (x.incidente.tipo === 'resistencia' ? 'resistencia' : 'ocupada') : '');
