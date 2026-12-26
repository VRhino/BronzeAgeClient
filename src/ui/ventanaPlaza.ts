// Lo que comparten las ventanas de barro de la plaza: el precio, el tiempo, el nivel y mandar una orden. Su CSS, en `estilos/ventanas.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { faccionColor, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, Escuadron } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { fichaDeObjeto } from './clasesHeroe';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import type { Mapa } from './mapaDeRutas';
import { nombreDeTropa } from './ejercitos';
import { nombreDeHeroe } from './nombres';
import { cuantos, escapar, heroe, letrero } from './piezas';
import { olvidarEdicion } from './repintado';
import { rarezaDeTropa } from './tropaConColor';

export const nombreDeRecurso = (r: string): string => (RECURSO_NOMBRE[r] ?? r).toLowerCase();
export const cuantoHay = (a: Asentamiento, r: string): number => a.almacen?.[r]?.cantidad ?? 0;
export const faltan = (a: Asentamiento, coste: Record<string, number>): string[] => Object.entries(coste).filter(([r, n]) => cuantoHay(a, r) < n).map(([r]) => nombreDeRecurso(r));

/** Por qué no se puede pagar: «Falta madera», «Faltan 3 cosas» o nada. */
export function motivoDePago(a: Asentamiento, coste: Record<string, number>): string {
  const f = faltan(a, coste);
  return !f.length ? '' : f.length > 2 ? `Faltan ${f.length} cosas` : `Falta ${f.join(' y ')}`;
}

/** Un coste, cada recurso con su dibujo; en rojo, lo que el almacén no cubre. Sin plaza (`null`), lo que no paga su almacén. */
export const precio = (a: Asentamiento | null, coste: Record<string, number>, alto = 22): string =>
  `<span class="vp-precio">${Object.entries(coste).map(([r, n]) => `<span${a && cuantoHay(a, r) < n ? ' class="no"' : ''}${letrero(RECURSO_NOMBRE[r] ?? r, a ? [`Hay ${miles(cuantoHay(a, r))}`] : [])}>${dibujoA(`r-${r}`, alto)}${cifra(n)}</span>`).join('')}</span>`;

/** Con cuántos minutos por delante algo del almacén ya se acaba. */
export const DURA_POCO_MIN = 360;

/** Una cifra con un decimal como mucho, y con coma. */
export const cifra = (n: number): string => (Math.abs(n) >= 100 ? miles(n) : String(Math.round(n * 10) / 10).replace('.', ','));

/** Las tecnologías de tu Facción; `null` si no se sabe. */
export function adoptadasDe(p: ProyeccionJugador): string[] | null {
  const t = p.tecnologia as { propias?: { adoptadas?: string[] } | null } | undefined;
  return t?.propias?.adoptadas ?? (t ? [] : null);
}

const RELOJ = '<svg class="vp-relo" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="#f3e2ba" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.5V8L10.5 9.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>';
export const reloj = (tiempo: string): string => `<span class="vp-tpo">${RELOJ}${tiempo}</span>`;
export const FLECHA = '<svg class="vp-fle" viewBox="0 0 30 16" aria-hidden="true"><path d="M1 5.5H18V1L29 8L18 15V10.5H1Z" fill="#a8602c" stroke="#3d1a0c" stroke-width="1.5"/></svg>';

/** El nivel, en puntos. */
export const enPuntos = (nivel: number, maximo: number): string => `<span class="vp-nv" role="img" aria-label="Nivel ${nivel} de ${maximo}">${Array.from({ length: maximo }, (_, i) => `<i${i < nivel ? ' class="si"' : ''}></i>`).join('')}</span>`;
export const efecto = (bueno: boolean, texto: string): string => `<span class="vp-ef ${bueno ? 'b' : 'm'}">${escapar(texto)}</span>`;
export const requisito = (cumple: boolean, texto: string): string => `<span class="vp-req${cumple ? ' si' : ''}">${escapar(texto)}</span>`;
export const liderazgo = (texto: string | number): string => `<span class="vp-lid"${letrero('Liderazgo')} tabindex="0">${dibujoA('corona', 13)}${texto}</span>`;
/** Una escuadra que se lleva de un lado a otro: su muñeco, su Liderazgo y lo que hace al tocarla. */
export const cartaDeEscuadra = (s: Escuadron, atributo: string, texto: string, apagada = false): string =>
  `<button type="button" class="vp-cand tropita ${rarezaDeTropa(s.tropaId)}" ${atributo}="${escapar(s.id)}"${apagada ? ' disabled' : ''}${letrero(nombreDeTropa(s.tropaId), [cuantos(s.cantidad, 'hombre')])}>${figura(`t-${s.tropaId}`, 58)}${liderazgo(s.costeLiderazgo)}<small>${texto}</small></button>`;
const barraDeCupo = (texto: string, uso: number, cabe: number): string => `<div class="vp-cupo"><span>${texto}</span><u style="--l:${cabe ? Math.min(100, Math.round((uso / cabe) * 100)) : 0}%"></u></div>`;
export const cupo = (uso: number, cabe: number): string => barraDeCupo(`${miles(uso)} de ${miles(cabe)}`, uso, cabe);
export const cupoDeTropa = (uso: number, cabe: number): string => barraDeCupo(liderazgo(`${uso} de ${cabe}`), uso, cabe);
export const palanca = (encendida: boolean, nombre: string, atributos: string, detalle: string[] = []): string =>
  `<button type="button" class="palanca" role="switch" aria-checked="${encendida}" aria-label="${escapar(nombre)}" ${atributos}${detalle.length ? letrero(nombre, detalle) : ''}></button>`;
/** Una cantidad con su − y su +; `clave` va en `data-menos` y `data-mas`. */
export const contador = (n: number, clave: string, cosa: string, tope: number): string =>
  `<span class="vp-cantidad"><button type="button" data-menos="${escapar(clave)}" aria-label="Menos ${escapar(cosa)}"${n > 0 ? '' : ' disabled'}>−</button><output>${miles(n)}</output><button type="button" data-mas="${escapar(clave)}" aria-label="Más ${escapar(cosa)}"${n < tope ? '' : ' disabled'}>+</button></span>`;

/** Una fila: dibujo, título, texto (HTML) y lo que vaya al final. */
export const fila = (imagen: string, titulo: string, texto: string, fin = '', clase = ''): string => `<div class="vp-fila ${clase}">${imagen}<span>${titulo && `<b>${escapar(titulo)}</b>`}${texto}</span>${fin}</div>`;

/** La clase de los amigos cuya ficha se ha pedido. */
export const clasesDeAmigos = new Map<string, string>();
/** El muñeco de un héroe por su id, con el color de su Facción si es otra; si no se sabe su clase, su sombra. */
export function persona(p: ProyeccionJugador, heroeId: string, alto: number, papel: '' | 'm' = ''): string {
  if (heroeId === p.heroeId) return heroe(p.heroe.classDefinitionId, alto, 'y');
  const clase = p.heroesVisibles.find((x) => x.heroeId === heroeId)?.classDefinitionId ?? p.clasesDeCompaneros?.[heroeId] ?? clasesDeAmigos.get(heroeId)
    ?? fichaDeObjeto(p.heroe.sequito?.find((c) => c.mercenarioId === heroeId)?.equipamiento?.arma?.itemDefinitionId ?? '')?.clase;
  if (!clase) return `<span class="vp-sombra">${heroe('lanza_escudo_redondo', alto)}</span>`;
  const otra = p.facciones.find((f) => f.id !== p.faccionId && f.ciudadanosIds?.includes(heroeId));
  return otra ? `<span style="--faccion:${faccionColor(otra.id, p.facciones)}">${heroe(clase, alto, papel)}</span>` : heroe(clase, alto, papel);
}
export const nombre = (p: ProyeccionJugador, heroeId: string): string => escapar(nombreDeHeroe(p, heroeId));
/** Los tres primeros de una lista ya ordenada, el que va delante en el centro. `marcas`: HTML bajo los puntos. */
export const podio = (p: ProyeccionJugador, l: { heroeId: string; puntos: number }[], comoSeLlama = nombre, marcas = (_heroeId: string): string => ''): string => `<div class="vp-podio">${[1, 0, 2].flatMap((i) => { const x = l[i]; return x ? [
  `<div class="vp-pel vp-p${i + 1}">${persona(p, x.heroeId, 88)}<span class="vp-blo"><i>${i + 1}</i><b>${comoSeLlama(p, x.heroeId)}</b><strong>${miles(x.puntos)}</strong>${marcas(x.heroeId)}</span></div>`] : []; }).join('')}</div>`;

export const candado = (alto: number): string => dibujoA('candado', alto);
export const nada = (id: string, titulo: string, texto: string): string => `<div class="vp-vacio">${dibujo(id)}<span><b>${escapar(titulo)}</b>${texto}</span></div>`;

/** El campo para cambiar un nombre, con su ✓ y su ✕. */
export const campoDeNombre = (ahora: string): string => `<span><input type="text" maxlength="32" value="${escapar(ahora)}" data-nombre-nuevo aria-label="El nombre nuevo"><button type="button" class="vp-liso" data-nombre-si aria-label="Guardar">✓</button><button type="button" class="vp-liso" data-nombre-no aria-label="Dejarlo como estaba">✕</button></span>`;
export function cablearNombre(cuerpo: HTMLElement, guardar: (boton: HTMLElement, nombre: string) => void, dejar: () => void): void {
  const campo = cuerpo.querySelector<HTMLInputElement>('[data-nombre-nuevo]'), si = cuerpo.querySelector<HTMLElement>('[data-nombre-si]');
  if (!campo || !si) return;
  campo.focus();
  campo.select();
  const guarda = (): void => guardar(si, campo.value.trim()), deja = (): void => { olvidarEdicion(cuerpo); dejar(); };
  si.addEventListener('click', guarda);
  alTocar(cuerpo, 'data-nombre-no', deja);
  campo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') guarda(); else if (ev.key === 'Escape') { ev.stopPropagation(); deja(); } });
}

/** Lo que pinta una parte de una ventana: el cuerpo y, si los lleva, sus lengüetas propias, lo que va fijo encima, la ficha de lo elegido (sube desde abajo), el pie y el mapa de detrás. */
export interface Pintado { html: string; lengua?: string; encima?: string; ficha?: string; pie?: string; mapa?: Mapa }
/** El cuerpo de una ventana y, encima, la ficha de lo elegido. */
export const cuerpoConFicha = ({ html, ficha }: Pintado): string =>
  `<div class="bp-medio"><div class="losa-cuerpo${ficha ? ' bp-con' : ''}">${html}</div>${ficha ? `<div class="bp-ficha"><button type="button" class="losa-x" data-ficha-x aria-label="Cerrar">✕</button>${ficha}</div>` : ''}</div>`;

/** Manda una orden con el botón en espera; el rechazo sale flotando. Devuelve si salió bien. */
export async function mandar(c: Pick<ContextoPlaza, 'ejecutar'>, boton: HTMLElement, tipo: string, params: object): Promise<boolean> {
  boton.toggleAttribute('disabled', true);
  const mensaje = await c.ejecutar(tipo, params);
  boton.toggleAttribute('disabled', false);
  if (mensaje) mostrarAviso(mensaje, true);
  return !mensaje;
}

/** Cablea los botones con ese atributo (`data-…`): les llega su valor y el propio botón. */
export function alTocar(cuerpo: ParentNode, atributo: string, hacer: (valor: string, boton: HTMLElement) => void): void {
  cuerpo.querySelectorAll<HTMLElement>(`[${atributo}]`).forEach((b) => b.addEventListener('click', () => hacer(b.getAttribute(atributo)!, b)));
}
