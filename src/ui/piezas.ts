// Las piezas de barro y bronce que comparten las pantallas nuevas: ventanas, cartas, botones, sellos y muñecos. Su CSS, en `estilos/piezas.css`.
import { tropasReclutables } from '../apiCliente';
import { dibujo, figura } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { textoDeTier } from './fichaCombate';
import { miles } from './juegoVisual';
import { registrarTip } from './tipFicha';
import { rarezaDeTropa } from './tropaConColor';

export const escapar = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const cuantos = (n: number, uno: string): string => `${miles(n)} ${uno}${n === 1 ? '' : 's'}`;

/** El letrero que sale al pasar por encima (`tipFicha.ts`): su nombre y una línea por detalle. */
export const letrero = (nombre: string, detalle: string[] = []): string => ` data-tip="letrero:" data-nombre="${escapar(nombre)}" data-detalle="${detalle.map(escapar).join('&#10;')}"`;
/** El letrero ya pintado; las líneas, en HTML. */
export const letreroPintado = (nombre: string, lineas: string[] = []): string => `<div class="letrero"><b>${escapar(nombre)}</b>${lineas.filter(Boolean).map((l) => `<p>${l}</p>`).join('')}</div>`;
registrarTip('letrero', (_x, el) => letreroPintado(el.dataset.nombre ?? '', (el.dataset.detalle ?? '').split('\n').map(escapar)));

/** Un botón. `clase`: `fuerte` (la acción principal) o `peligroso`. */
export const acto = (texto: string, atributos: string, { id, clase = '', apagado = false }: { id?: string; clase?: string; apagado?: boolean } = {}): string =>
  `<button type="button" class="acto ${clase}" ${atributos}${apagado ? ' disabled' : ''}>${id ? dibujo(id) : ''}<span>${escapar(texto)}</span></button>`;

/** El sello de lacre con una o dos palabras: `v` verde, `r` rojo, `a` ámbar; sin tono, de bronce. */
export const lacre = (texto: string, tono: '' | 'v' | 'r' | 'a' = ''): string => `<span class="lacrado ${tono}"><b>${escapar(texto)}</b></span>`;

export const dato = (valor: string | number, nombre: string): string => `<div class="dato"><b>${valor}</b><span>${escapar(nombre)}</span></div>`;
export const datos = (...lista: string[]): string => (lista.some(Boolean) ? `<div class="datos">${lista.join('')}</div>` : '');

export const banda = '<div class="banda"></div>';
export const cinta = (texto: string): string => `<h3 class="cinta">${escapar(texto)}</h3>`;

/** Una fila: dibujo, título, texto (HTML) y, al final, lo que haga falta. */
export const nota = (imagen: string, titulo: string, texto: string, fin = '', clase = ''): string =>
  `<div class="nota ${clase}"><span class="nota-dib">${imagen}</span><span class="nota-tx"><b>${escapar(titulo)}</b><span>${texto}</span></span>${fin}</div>`;

/** La cabecera de una ventana o de una carta, con su ✕ (`cerrar`: sus atributos) y, delante, `mas` (HTML). */
export const cabecera = (titulo: string, cerrar: string, id = '', mas = ''): string =>
  `<header>${id ? dibujo(id) : ''}<h2>${escapar(titulo)}</h2>${mas}<button type="button" class="losa-x" ${cerrar} aria-label="Cerrar">✕</button></header>`;

/** Las lengüetas de una ventana; `atributo` lleva el número de la suya. Las de `avisan` llevan su «!». */
export const lenguetas = (nombres: string[], elegida: number, atributo: string, avisan: boolean[] = []): string =>
  `<nav class="losa-lengua">${nombres.map((n, i) => `<button type="button" ${atributo}="${i}" aria-pressed="${i === elegida}">${escapar(n)}${avisan[i] ? '<b class="pz-cuenta">!</b>' : ''}</button>`).join('')}</nav>`;

/** Un hueco que se llena por dentro (`parte` de 0 a 1). */
export const hueco = (id: string, parte: number): string => `<span class="pz-hueco" style="--l:${Math.round(Math.max(0, Math.min(1, parte)) * 100)}%">${dibujo(id)}</span>`;

/** La hilera de adobes: llenos, los de `parte` (0 a 1). */
export const adobes = (parte: number): string => `<span class="adobes">${Array.from({ length: 12 }, (_, i) => `<i${i < Math.round(parte * 12) ? ' class="ll"' : ''}></i>`).join('')}</span>`;

const nombreDeTropa = (id: string): string => tropasReclutables()?.find((t) => t.id === id)?.nombre ?? id.replace(/_/g, ' ');
const tierDeTropa = (id: string): string => { const t = tropasReclutables()?.find((x) => x.id === id)?.tier; return t ? textoDeTier(t) : ''; };

/** El muñeco de una tropa, con su letrero (nombre y tier) y su color de tier al pasar por encima. */
export const tropa = (id: string, alto: number, detalle: string[] = []): string =>
  `<span class="tropita ${rarezaDeTropa(id)}" tabindex="0"${letrero(nombreDeTropa(id), [tierDeTropa(id), ...detalle].filter(Boolean))}>${figura(`t-${id}`, alto)}</span>`;
export const tropitas = (ids: string[], alto: number): string => `<span class="tropitas">${ids.map((id) => tropa(id, alto)).join('')}</span>`;
export const tier = (id: string): string => { const t = tierDeTropa(id); return t ? `<span class="tier ${rarezaDeTropa(id)}">${escapar(t)}</span>` : ''; };

/** El muñeco de un héroe, con el arma de su clase; `papel`: `y` tú, `m` mercenario. */
export const heroe = (clase: string, alto: number, papel: '' | 'y' | 'm' = '', faccion = ''): string => figura(`h${papel}-${clase}`, alto, faccion);

/** Los recursos con su cantidad, en línea; sin cantidad (`null`), solo cuáles. */
export const recursos = (lista: [string, number | null][]): string =>
  `<span class="recursos">${lista.map(([r, n]) => `<span tabindex="0"${letrero(RECURSO_NOMBRE[r] ?? r)}>${dibujo(`r-${r}`)}${n === null ? '' : `<b>${miles(n)}</b>`}</span>`).join('')}</span>`;
