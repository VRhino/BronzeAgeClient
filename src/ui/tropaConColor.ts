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
