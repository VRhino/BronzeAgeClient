// Las acciones de la carta del mundo (`fichaMundo.ts`), de dos clases: las que actúan al pulsarlas (Entrar, Atacar, Inspeccionar…), que cada ficha cablea con su `data-puerta`; y las
// que abren una ventana (Almacén, Mercado, Taberna, Guarnición…), `data-puerta-ventana`, que este módulo abre y cierra con el panel de siempre dentro.
import { dibujo } from '../dibujos/dibujos';
import { acto, banda, cabecera, escapar, letrero } from './piezas';
import { quitarMapa } from './mapaDeRutas';
import { pintar, vaciar } from './repintado';

/** Un botón de la carta. `icono`: su dibujo (`dibujos.ts`). `ventana`: abre la ventana con ese id; si no, es una acción directa (`atributos`, y sin ellos `data-puerta="id"`). `motivo`:
 * apagado, y por qué. `titulo`: lo que cuenta su letrero. */
export interface AccionPuerta {
  id: string;
  etiqueta: string;
  icono: string;
  principal?: boolean;
  ventana?: boolean;
  motivo?: string;
  titulo?: string;
  atributos?: string;
}

/** Lo que pinta una ventana de la puerta: título, icono (un dibujo), ancho y el panel de dentro con su cableado; o una `losa` de la plaza, que se pinta sola. */
export type VentanaPuerta = PanelPuerta | { losa: (cuerpo: HTMLElement) => void };
interface PanelPuerta {
  titulo: string;
  icono: string;
  ancho?: 'estrecha' | 'normal' | 'ancha' | 'centrada' | 'heroe';
  /** Va en una losa de barro, como las de la plaza (`estilos/ventanas.css`). */
  barro?: boolean;
  html: string;
  cablear: (cuerpo: HTMLElement) => void;
}

/** El pie de la carta: lo que se hace al pulsarlo y, debajo, lo que abre una ventana. Destaca la acción principal; si no la hay o no se puede, la primera. */
export function htmlAccionesPuerta(acciones: AccionPuerta[]): string {
  const directas = acciones.filter((a) => !a.ventana), ventanas = acciones.filter((a) => a.ventana);
  const destaca = directas.find((a) => a.principal && !a.motivo) ?? directas.find((a) => !a.motivo);
  const detalle = (a: AccionPuerta): string => (a.titulo ? letrero(a.etiqueta, [a.titulo]) : '');
  return `${directas.length ? `<div class="losa-pie">${directas.map((a) => acto(a.etiqueta, `${a.atributos ?? `data-puerta="${escapar(a.id)}"`}${detalle(a)}`, { id: a.icono, clase: a === destaca ? 'fuerte' : '', apagado: Boolean(a.motivo) })).join('')}</div>` : ''}
    ${ventanas.length ? `<div class="losa-pie mu-puertas">${ventanas.map((a) => `<button type="button" data-puerta-ventana="${escapar(a.id)}" aria-pressed="${ventanaPuertaAbierta() === a.id}"${detalle(a)}>${dibujo(a.icono)}<span>${escapar(a.etiqueta)}</span></button>`).join('')}</div>` : ''}`;
}

// ---------------------------------------------------------------- la ventana abierta

/** La ventana abierta y de qué ficha (`clave` = `tipo:id` de la selección): al cambiar de selección se cierra sola. */
let abierta_: { clave: string; id: string } | null = null;
/** Las ventanas que ofrece la ficha pintada ahora (las pone cada ficha al pintarse). */
let ofrecidas: Record<string, () => VentanaPuerta> = {};
let claveOfrecida = '';

/** Lo que la ficha que se acaba de pintar ofrece como ventanas. Se llama en cada repintado de la ficha, aunque su HTML no cambie. */
export function ofrecerVentanas(clave: string, ventanas: Record<string, () => VentanaPuerta>): void {
  claveOfrecida = clave;
  ofrecidas = ventanas;
}

export const ventanaPuertaAbierta = (): string | null => (abierta_ && abierta_.clave === claveOfrecida ? abierta_.id : null);

/** Abre la ventana `id` de la ficha `clave` (la del sitio que se acaba de elegir): «Almacén» desde «Lo que llevas». */
export function abrirVentanaPuerta(clave: string, id: string): void {
  abierta_ = { clave, id };
}

export function cerrarVentanaPuerta(): void {
  abierta_ = null;
}

/** Cablea los botones de ventana de la ficha: abren su ventana o, si ya está abierta, la cierran. `repintar` vuelve a pintar la ficha y la ventana. */
export function cablearBotonesDeVentana(cont: HTMLElement, clave: string, repintar: () => void): void {
  cont.querySelectorAll<HTMLButtonElement>('[data-puerta-ventana]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.puertaVentana!;
    abierta_ = abierta_?.clave === clave && abierta_.id === id ? null : { clave, id };
    repintar();
  }));
}

/** Pinta (o esconde) la ventana de la puerta en `ventana` (una `.asent-ventana` del mundo). Si la ficha ya no ofrece esa ventana, se cierra. */
export function pintarVentanaPuerta(ventana: HTMLElement | null, alCerrar: () => void): void {
  if (!ventana) return;
  const titulo = ventana.querySelector<HTMLElement>('.asent-ventana-titulo');
  const cuerpo = ventana.querySelector<HTMLElement>('.asent-edif-cuerpo');
  const losa = ventana.parentElement!.querySelector<HTMLElement>('.puerta-losa');
  if (!titulo || !cuerpo || !losa) return;
  const id = ventanaPuertaAbierta();
  const hacer = id ? ofrecidas[id] : undefined;
  if (!id || !hacer) {
    if (abierta_ && (!id || !hacer)) abierta_ = null;
    ventana.hidden = losa.hidden = true;
    vaciar(cuerpo);
    vaciar(losa);
    quitarMapa();
    return;
  }
  const x = hacer();
  if ('losa' in x) {
    ventana.hidden = true;
    losa.hidden = false;
    vaciar(cuerpo);
    x.losa(losa);
    return;
  }
  quitarMapa();
  ventana.hidden = x.barro === true;
  losa.hidden = !x.barro;
  if (x.barro) {
    vaciar(cuerpo);
    pintar(losa, `${cabecera(x.titulo, 'data-losa-cerrar', x.icono)}${banda}<div class="losa-cuerpo">${x.html}</div>${banda}`, () => {
      losa.querySelector('[data-losa-cerrar]')?.addEventListener('click', () => { abierta_ = null; alCerrar(); });
      x.cablear(losa);
    }, `${claveOfrecida}:${id}`);
    return;
  }
  vaciar(losa);
  ventana.dataset.ancho = x.ancho ?? 'normal';
  ventana.setAttribute('aria-label', x.titulo);
  pintar(titulo, `<span class="asent-ventana-icono" aria-hidden="true">${dibujo(x.icono)}</span><h2>${x.titulo}</h2>`, undefined, 'titulo');
  pintar(cuerpo, `<div class="asent-lado-cuerpo">${x.html}</div>`, () => x.cablear(cuerpo), `${claveOfrecida}:${id}`);
  const cerrar = ventana.querySelector<HTMLButtonElement>('[data-ventana-cerrar]');
  if (cerrar && !cerrar.dataset.cableado) {
    cerrar.dataset.cableado = '1';
    cerrar.addEventListener('click', () => { abierta_ = null; alCerrar(); });
  }
}

/** El HTML del marco vacío de la ventana (va una vez en la pantalla del mundo). */
export const HTML_VENTANA_PUERTA = `<section class="asent-ventana puerta-ventana" role="dialog" aria-label="Puerta" hidden>
  <header class="asent-ventana-cab"><div class="asent-ventana-titulo"></div><button class="asent-ventana-cerrar" type="button" data-ventana-cerrar title="Cerrar (Esc)" aria-label="Cerrar">✕</button></header>
  <div class="asent-edif-cuerpo"></div>
</section><section class="losa mu-ventana vp puerta-losa" role="dialog" aria-label="Puerta" hidden></section>`;
