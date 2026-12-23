// El minimapa redondo del mundo: el mismo dibujo del modo mapa, con su niebla, alrededor de tu héroe.
import type { ProyeccionJugador } from '../apiCliente';
import { pintarTerreno } from '../render';
import type { MapaGenerado } from '../terreno';

/** Unidades del mundo del centro al borde. */
const RADIO = 90;

export function pintarMinimapa(lienzo: HTMLCanvasElement, mapa: MapaGenerado, p: ProyeccionJugador, centro: { x: number; y: number }): void {
  const ctx = lienzo.getContext('2d');
  if (!ctx) return;
  const escala = lienzo.width / (2 * RADIO);
  ctx.setTransform(1, 0, 0, 1, lienzo.width / 2 - centro.x * escala, lienzo.height / 2 - centro.y * escala);
  pintarTerreno(ctx, mapa, p, escala, true, { sinNombres: true });
}
