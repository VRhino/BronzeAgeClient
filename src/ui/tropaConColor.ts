// La rareza de una tropa, para pintarla con su color en cualquier pantalla.
import { tropasReclutables } from '../apiCliente';
import { claveDeRareza } from './fichaCombate';

/** La clase CSS de la rareza de una tropa (`r-rara`…), por el tier de su catálogo; vacía mientras el catálogo no llegue o si no tiene tier. */
export function rarezaDeTropa(tropaId: string): string {
  const tier = tropasReclutables()?.find((t) => t.id === tropaId)?.tier;
  return tier ? `r-${claveDeRareza(tier)}` : '';
}
