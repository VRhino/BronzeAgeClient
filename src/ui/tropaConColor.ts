// El componente único de una tropa en pantalla (decisión del diseñador): su icono y su nombre con el color de su rareza en el texto.
// Todo sitio que enseñe una tropa pasa por aquí, así que un cambio de aspecto se hace una sola vez (aquí y en `.tropa-nombre` de style.css).
import { tropasReclutables } from '../apiCliente';
import { claveDeRareza } from './fichaCombate';
import { iconoTropa } from './iconosTropa';

const escapar = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** La clase CSS de la rareza de una tropa (`r-rara`…), por el tier de su catálogo; vacía mientras el catálogo no llegue o si no tiene tier. */
export function rarezaDeTropa(tropaId: string): string {
  const tier = tropasReclutables()?.find((t) => t.id === tropaId)?.tier;
  return tier ? `r-${claveDeRareza(tier)}` : '';
}

/**
 * La tropa en HTML: con `lado` su icono en un cuadro del color de su rareza y con `nombre` su nombre coloreado por rareza; con los dos, uno tras otro. Los sitios cuyo diseño separa
 * el icono del nombre en dos cajas la llaman dos veces, una con cada parte.
 */
export function tropaConColor(tropaId: string, partes: { lado?: number; nombre?: string }): string {
  const rareza = rarezaDeTropa(tropaId);
  // el icono va dentro de un cuadro del color de su rareza, del mismo `lado` que el icono suelto para no mover nada alrededor
  const icono = partes.lado ? `<span class="tropa-cuadro ${rareza}" style="width:${partes.lado}px;height:${partes.lado}px">${iconoTropa(tropaId, Math.round(partes.lado * 0.78))}</span>` : '';
  const nombre = partes.nombre === undefined ? '' : `<span class="tropa-nombre ${rareza}">${escapar(partes.nombre)}</span>`;
  return icono + nombre;
}

type EscuadraEnCarta = { tropaId: string; nombre: string };

/** La carta de una escuadra puesta (guarnición, escolta): icono y nombre por rareza, `detalle` debajo y, si se puede quitar, `quitar` (el botón ✕). */
export const cartaDeEscuadra = (s: EscuadraEnCarta, detalle: string, quitar = '', clase = ''): string =>
  `<div class="salida-hueco lleno${clase ? ` ${clase}` : ''}"><span class="salida-hueco-icono">${tropaConColor(s.tropaId, { lado: 34 })}</span><span class="salida-hueco-nombre">${tropaConColor(s.tropaId, { nombre: s.nombre })}</span><small>${detalle}</small>${quitar}</div>`;

/** Una escuadra que se puede poner (dejar en guarnición, escoltar): botón con su icono, su nombre y `detalle`; `atributos` lleva los `data-*` y, si no cabe, `disabled`. */
export const candidataDeEscuadra = (s: EscuadraEnCarta, atributos: string, detalle: string): string =>
  `<button class="salida-candidata" type="button" ${atributos}>${tropaConColor(s.tropaId, { lado: 26 })}<span><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong><small>${detalle}</small></span></button>`;

/** Las flechas ▲▼ del orden de combate bajo el cuadro de una escuadra (Base y «Lo que llevas»): `atributo` lleva su posición `i` de `n`, y `data-dir` −1 o 1. */
export const htmlFlechasDeOrden = (atributo: string, i: number, n: number, nombre: string, e: (s: string) => string): string =>
  `<span class="tropa-orden"><button type="button" ${atributo}="${i}" data-dir="-1" aria-label="Subir ${e(nombre)}"${i === 0 ? ' disabled' : ''}>▲</button><button type="button" ${atributo}="${i}" data-dir="1" aria-label="Bajar ${e(nombre)}"${i === n - 1 ? ' disabled' : ''}>▼</button></span>`;
