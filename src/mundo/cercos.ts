// Dónde se dibuja el campamento de un cerco, en 2D y en 3D: el motor lo planta a menos de una unidad de la ciudad y no le da borde.
import type { ProyeccionJugador } from '../apiCliente';
import type { CercoDeMapa } from '../tiposDominio';
import { radioDePlaza } from './tamanos';

/** Lo que ocupa dibujado. */
export const RADIO_CERCO = 1;

/** Donde se plantó, apartado lo justo para no pisar la ciudad. */
export function sitioDeCerco(p: Pick<ProyeccionJugador, 'asentamientosAvistados' | 'asentamientosConocidos'>, c: CercoDeMapa): { x: number; y: number } {
  const vista = (p.asentamientosAvistados ?? []).find((a) => a.id === c.asentamientoId), ciudad = vista ?? (p.asentamientosConocidos ?? []).find((a) => a.asentamientoId === c.asentamientoId);
  if (!ciudad) return c.posicion;
  const { x, y } = ciudad.posicion, dx = c.posicion.x - x, dy = c.posicion.y - y, d = Math.hypot(dx, dy), minimo = radioDePlaza(ciudad.nivel, vista?.tieneMuralla === true) + RADIO_CERCO + 0.1;
  return d >= minimo || d === 0 ? c.posicion : { x: x + (dx * minimo) / d, y: y + (dy * minimo) / d };
}
