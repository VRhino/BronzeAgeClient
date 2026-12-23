// La vista de la plaza: el edificio elegido (con un clic en la vista 3D o en el lienzo) y su carta, y el letrero al pasar por encima. Y la ventana «Información».
import type { ProyeccionJugador } from '../apiCliente';
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSOS_RAROS } from '../paletas';
import { edificioBajoCursor, type SeleccionEdificio } from '../render';
import type { Asentamiento, Edificio } from '../tiposDominio';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import type { ContextoPlaza, SubpestanaPlaza } from './ganchos';
import { renderPestanaInformacion } from './pestanaInformacion';
import { pintar } from './repintado';
import { cablearCarta, htmlCarta } from './cartaEdificio';
import { dibujoA } from '../dibujos/dibujos';
import { letreroPintado } from './piezas';
import { cifra, nombreDeRecurso } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';
import { atributoTip } from './tipFicha';
import { flujosDe, textoDeExistencias, type Existencia } from './tipsPlaza';
import { recetaActiva } from './recetasUnicas';

type Escapar = (valor: string) => string;

let seleccion: SeleccionEdificio | null = null;
/** Lo que hay que rehacer al cambiar la selección (lienzo, lista y ficha): lo pone `cablearVistaCiudad`. */
let alCambiar: () => void = () => undefined;

export const edificioSeleccionado = (): SeleccionEdificio | null => seleccion;

const internosDe = (a: Asentamiento): Edificio[] => (a.edificios ?? []).filter((e) => (e.ambito ?? 'asentamiento') !== 'mapa');
/** Cifras de recurso: enteras sin decimales; con fracción, un decimal solo por debajo de 10 (en valor absoluto). */
const fmt = (n: number): string => (Number.isInteger(n) || Math.abs(n) >= 10 ? Math.round(n).toString() : n.toFixed(1));

/** La producción por minuto de UN edificio de ese tipo (la proyección la da por tipo: total y nº de activos; se reparte a partes iguales). Una bodega
 * o una prensa da solo lo de su receta, repartido entre las que trabajan esa misma, y nada si está parada (motor b55e90f). */
function produccionDe(p: ProyeccionJugador, edificio: Edificio): { recurso: string; porMinuto: number }[] {
  if (edificio.estado !== 'activo' || edificio.recetaParada) return [];
  const produce = recetaActiva(edificio);
  const a = p.asentamientos[0];
  const conLaMisma = produce && a ? internosDe(a).filter((x) => x.tipo === edificio.tipo && x.estado === 'activo' && !x.recetaParada && recetaActiva(x) === produce).length : 0;
  return (p.produccionDeAsentamiento ?? [])
    .filter((it) => it.tipo === edificio.tipo && it.cantidadPorMinuto > 0 && (!produce || it.recurso === produce))
    .map((it) => ({ recurso: it.recurso, porMinuto: it.cantidadPorMinuto / Math.max(1, conLaMisma || it.activos) }));
}

/** El letrero de un edificio al pasar por encima: su nivel, cómo está y lo que hace. */
export function htmlTooltipEdificio(p: ProyeccionJugador, e: Edificio): string {
  const hace = recetaActiva(e), da = produccionDe(p, e);
  return letreroPintado(EDIFICIO_NOMBRE[e.tipo] ?? e.tipo, [
    `Nivel ${romano(e.nivelInterno ?? 1)}`, e.estado === 'en_construccion' ? 'En obra' : e.estado === 'activo' ? '' : 'En la cola de obras', e.danado ? 'Dañado' : '', e.pausadoPorAlmacenLleno ? 'Parado: el almacén está lleno' : '',
    e.recetaParada ? 'Parado por el nivel de la plaza' : '', ...(da.length ? da.map((x) => `<span class="tip-da">${dibujoA(`r-${x.recurso}`, 22)}${cifra(x.porMinuto)} por minuto</span>`) : hace ? [`Hace ${nombreDeRecurso(hace)}`] : []),
  ]);
}

/** Elige un edificio por su id (el clic en la vista 3D de la plaza), o ninguno con `null`. */
export function elegirEdificio(id: string | null): void {
  const a = estadoCliente.proyeccionUltima?.asentamientos[0];
  const e = id && a ? (a.edificios ?? []).find((x) => x.id === id) : undefined;
  seleccion = e ? { id: e.id, tipo: e.tipo } : null;
  alCambiar();
}
let fichaEl: HTMLElement | null = null;
let contexto: (cuerpo: HTMLElement) => ContextoPlaza | null = () => null;
let ventanaDe: (e: Edificio) => (() => void) | null = () => null;

/** El edificio elegido en esta plaza, si sigue en pie. */
const elegidoEn = (a: Asentamiento): Edificio | undefined => (seleccion ? (a.edificios ?? []).find((x) => x.id === seleccion!.id) : undefined);

/** Pinta (o esconde) la carta del edificio elegido con la proyección vigente. */
export function repintarFicha(): void {
  if (!fichaEl?.isConnected) return;
  const c = contexto(fichaEl), edificio = c && elegidoEn(c.asentamiento);
  fichaEl.hidden = !edificio;
  if (!c || !edificio) { seleccion = null; return; }
  const entrar = ventanaDe(edificio);
  pintar(fichaEl, htmlCarta(c, edificio, Boolean(entrar)), () => cablearCarta(c, edificio, () => elegirEdificio(null), entrar), `carta:${edificio.id}`);
}

/** Cablea, una vez al montar la plaza, la carta del edificio elegido y el clic sobre el lienzo. `ventanaDe`: lo que abre su «Entrar», si tiene ventana. */
export function cablearVistaCiudad(contenedor: HTMLElement, o: {
  contexto: (cuerpo: HTMLElement) => ContextoPlaza | null; ventanaDe: (e: Edificio) => (() => void) | null; redibujar: () => void;
}): void {
  const canvas = contenedor.querySelector<HTMLCanvasElement>('#mapa'), sitio = contenedor.querySelector<HTMLElement>('.asent-cuerpo');
  if (!canvas || !sitio) return;
  seleccion = null;
  ({ contexto, ventanaDe } = o);
  fichaEl = document.createElement('section');
  fichaEl.className = 'losa vp vp-carta';
  fichaEl.hidden = true;
  sitio.appendChild(fichaEl);
  alCambiar = () => { o.redibujar(); repintarFicha(); };

  canvas.addEventListener('click', (evento) => {
    // de minimapa (bajo la vista 3D), el clic lleva la cámara y no elige
    if (canvas.closest('.asent-minimapa')) return;
    const c = contexto(canvas);
    if (c) elegirEdificio(edificioBajoCursor(canvas, evento, c.asentamiento, c.proyeccion.trazadoPorAsentamiento?.[c.asentamiento.id])?.id ?? null);
  });
  canvas.style.cursor = 'pointer';
}

// ---------------------------------------------------------------- Subpestaña «Recetas» (alternarReceta)

/** Los recursos que se mueven o que hay, en el orden de la paleta (los básicos primero). */
export function recursosDelAlmacen(a: Asentamiento): [string, Existencia][] {
  const orden = Object.keys(RECURSO_ICONO);
  const pos = (r: string): number => { const i = orden.indexOf(r); return i < 0 ? orden.length : i; };
  return Object.entries(a.almacen ?? {})
    .filter(([, x]) => x.cantidad >= 1 || (x.porMinuto ?? 0) !== 0 || (x.produccion ?? x.producido ?? 0) !== 0 || (x.consumido ?? 0) !== 0)
    .sort(([r1], [r2]) => pos(r1) - pos(r2) || r1.localeCompare(r2));
}

/** Una ficha del almacén: icono, neto por minuto con flecha y color, lo que hay frente a lo que cabe, lo que entra frente a lo que sale y cuándo
 * se llena o se acaba. */
export function fichaRecurso(r: string, x: Existencia, e: Escapar): string {
  const { produce: p, consume: c, neto: n, lleno } = flujosDe(x);
  const fraccion = x.capacidad > 0 ? Math.min(1, x.cantidad / x.capacidad) : 0;
  const minutos = n > 0 && x.capacidad > 0 && !lleno ? (x.capacidad - x.cantidad) / n : n < 0 && x.cantidad > 0 ? x.cantidad / -n : null;
  // las cifras van en el tooltip con ficha (0.192.0: para qué sirve, de dónde sale y qué lo multiplica); con el teclado también se abre
  const titulo = textoDeExistencias(r, x);
  const flujo = p + c > 0 ? `<span class="prod-flujo" aria-hidden="true"><i class="entra" style="width:${((p / (p + c)) * 100).toFixed(1)}%"></i><i class="sale"></i></span>` : '<span class="prod-flujo quieto" aria-hidden="true"></span>';
  const aviso = lleno ? '<span class="prod-ficha-aviso lleno">LLENO</span>' : minutos !== null && n < 0 && minutos < 60 ? `<span class="prod-ficha-aviso baja">⏳${e(textoEnTiempoReal(minutos * 60_000).replace(/ (min|h|s|d)$/, (_, u: string) => (u === 'min' ? 'm' : u)))}</span>` : '';
  return `<div class="prod-ficha${RECURSOS_RAROS.has(r) ? ' raro' : ''}${lleno ? ' lleno' : ''}${n < 0 ? ' baja' : n > 0 ? ' sube' : ''}"${atributoTip('recurso', r, e)} tabindex="0" role="group" aria-label="${e(titulo)}">
    <span class="prod-ficha-icono">${RECURSO_ICONO[r] ?? '📦'}</span>
    <span class="prod-ficha-neto ${signo(n)}">${n > 0 ? '▲' : n < 0 ? '▼' : '■'}&nbsp;${n > 0 ? '+' : ''}${fmt(n)}</span>
    <span class="prod-ficha-cifra">${Math.floor(x.cantidad)}${aviso || `<small>/${Math.floor(x.capacidad)}</small>`}</span>
    <span class="prod-stock" aria-hidden="true"><i style="width:${(fraccion * 100).toFixed(1)}%"></i></span>
    ${flujo}
  </div>`;
}

/** Clase de color de una cifra: verde si suma, rojo si resta, gris si es cero. */
const signo = (n: number): string => (n > 0 ? 'cifra-pos' : n < 0 ? 'cifra-neg' : 'cifra-cero');

export const SUBPESTANA_INFORMACION: SubpestanaPlaza = { id: 'informacion', etiqueta: 'Información', html: () => renderPestanaInformacion() };
