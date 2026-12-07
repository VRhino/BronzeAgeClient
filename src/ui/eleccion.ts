// ELEGIR CON CHIPS en lugar de desplegables (aprobado por Víctor el 2026-12-07, lista 5.1 a 5.15): un grupo de botones que hace de <select>.
// Lleva dentro un <input type="hidden"> con los atributos que tenía el select (id, data-…), así que quien lee `.value` o escucha `change` sigue
// igual: al pulsar un chip se pone su valor en el input y se lanza `change` (con burbuja) sobre él. Estilos en `style.css` (bloque «Elección»).
type Escapar = (valor: string) => string;

export interface OpcionEleccion {
  valor: string;
  etiqueta: string;
  /** Un emoji o un SVG ya escapado (el icono de tropa, el blasón...), delante de la etiqueta. */
  icono?: string;
  /** Una línea pequeña bajo la etiqueta (lo que hay, la distancia, el nivel...). */
  detalle?: string;
  titulo?: string;
  deshabilitada?: boolean;
}

/** `chips`: en fila que salta de línea. `fila`: en una fila con desplazamiento lateral (listas largas: héroes, lugares).
 * `cartas`: cajas más grandes con detalle. `fichas`: rejilla de fichas de recurso. */
export type FormaEleccion = 'chips' | 'fila' | 'cartas' | 'fichas';

/** `atributos`: los del input oculto, tal cual (`id="sel-rey"`, `data-arm-recargo`...). Sin `elegido` (o si no está), el primero; con `null`, ninguno (un grupo que actúa al pulsar). */
export function htmlEleccion(atributos: string, opciones: OpcionEleccion[], elegido: string | null | undefined, e: Escapar, forma: FormaEleccion = 'chips', etiqueta = ''): string {
  const valor = elegido === null ? '' : opciones.some((o) => o.valor === elegido) ? elegido! : (opciones.find((o) => !o.deshabilitada)?.valor ?? '');
  return `<div class="eleccion eleccion-${forma}" role="radiogroup"${etiqueta ? ` aria-label="${e(etiqueta)}"` : ''}>
    <input type="hidden" ${atributos} value="${e(valor)}" />${opciones.map((o) => {
      const activo = o.valor === valor;
      return `<button type="button" class="eleccion-op${activo ? ' activo' : ''}" role="radio" aria-checked="${activo}" data-eleccion-valor="${e(o.valor)}"${o.titulo ? ` title="${e(o.titulo)}"` : ''}${o.deshabilitada ? ' disabled' : ''}>${o.icono ? `<span class="eleccion-icono" aria-hidden="true">${o.icono}</span>` : ''}<span class="eleccion-texto"><b>${e(o.etiqueta)}</b>${o.detalle ? `<small>${e(o.detalle)}</small>` : ''}</span></button>`;
    }).join('')}</div>`;
}

/** Marca el chip del valor que tenga el input oculto (tras devolverle un valor, como hace `repintado.ts`). */
export function marcarSegunValor(entrada: HTMLInputElement): void {
  entrada.closest('.eleccion')?.querySelectorAll<HTMLElement>('.eleccion-op').forEach((b) => {
    const activo = b.dataset.eleccionValor === entrada.value;
    b.classList.toggle('activo', activo);
    b.setAttribute('aria-checked', String(activo));
  });
}

/** Marca el chip pulsado y pasa su valor al input oculto del grupo. Devuelve el input (o null si el clic no era en un chip). */
export function elegirChip(boton: HTMLElement): HTMLInputElement | null {
  const grupo = boton.closest('.eleccion');
  const entrada = grupo?.querySelector<HTMLInputElement>(':scope > input[type="hidden"]');
  if (!grupo || !entrada || (boton as HTMLButtonElement).disabled) return null;
  grupo.querySelectorAll<HTMLElement>('.eleccion-op').forEach((b) => {
    const activo = b === boton;
    b.classList.toggle('activo', activo);
    b.setAttribute('aria-checked', String(activo));
  });
  entrada.value = boton.dataset.eleccionValor ?? '';
  entrada.dispatchEvent(new Event('change', { bubbles: true }));
  return entrada;
}

// Un solo oyente para todo el documento, en captura: llega antes que los de los paneles (alguno corta la propagación).
if (typeof document !== 'undefined') {
  document.addEventListener('click', (ev) => {
    const boton = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('.eleccion-op');
    if (boton) elegirChip(boton);
  }, true);
}
