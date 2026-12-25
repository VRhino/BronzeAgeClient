// Lo que se pinta en el mapa grande al elegir dónde levantar algo. Los caminos van en unidades del mundo, con la cámara puesta en `ctx` y `escala` píxeles por unidad.
import type { ProyeccionJugador } from '../apiCliente';
import type { Contornos } from '../mundo/fronteras';
import type { MapaGenerado } from '../terreno';
import type { SueloDeFundar } from '../ui/ventanaFundar';
import { pintarFertilidad } from './cultivos';
import { marca } from './marcas';

type Punto = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;
const TINTA = '#1a1008';

export function caminoDe(...zonas: Contornos[]): Path2D {
  const camino = new Path2D();
  for (const c of zonas.flat()) { c.forEach((q, i) => (i ? camino.lineTo(q.x, q.y) : camino.moveTo(q.x, q.y))); camino.closePath(); }
  return camino;
}
/** El punto más al norte de unos contornos. */
export const arribaDe = (zonas: Contornos): Punto | null => zonas.flat().reduce<Punto | null>((x, q) => (x && x.y <= q.y ? x : q), null);
const circuloDe = (q: Punto, radio: number): Path2D => { const c = new Path2D(); c.arc(q.x, q.y, radio, 0, 7); return c; };

/** Ejecuta `pinta` en unidades del mundo. */
export function enElMundo(ctx: Ctx, escala: number, pinta: () => void): void {
  ctx.save();
  ctx.scale(escala, escala);
  ctx.lineJoin = 'round';
  pinta();
  ctx.restore();
}
/** Recorta a lo de dentro de `camino` mientras dura `pinta`. */
export function dentroDelCamino(ctx: Ctx, camino: Path2D, pinta: () => void): void {
  ctx.save();
  ctx.clip(camino, 'evenodd');
  pinta();
  ctx.restore();
}
/** Oscurece todo lo que queda fuera de `camino`. */
export function penumbra(ctx: Ctx, camino: Path2D, color: string): void {
  const fuera = new Path2D(camino);
  fuera.rect(-1e4, -1e4, 3e4, 3e4);
  ctx.fillStyle = color;
  ctx.fill(fuera, 'evenodd');
}
/** Una raya de `ancho` píxeles con su borde oscuro. */
export function raya(ctx: Ctx, camino: Path2D, escala: number, color: string, ancho: number, rayas: number[] = []): void {
  ctx.setLineDash([]);
  ctx.lineWidth = (ancho + 3) / escala;
  ctx.strokeStyle = TINTA;
  ctx.stroke(camino);
  ctx.setLineDash(rayas.map((r) => r / escala));
  ctx.lineWidth = ancho / escala;
  ctx.strokeStyle = color;
  ctx.stroke(camino);
  ctx.setLineDash([]);
}
/** El borde de lo que está en las dos tierras. */
export function rayaComun(ctx: Ctx, a: Path2D, b: Path2D, escala: number, color: string, ancho: number, rayas?: number[]): void {
  dentroDelCamino(ctx, a, () => raya(ctx, b, escala, color, ancho, rayas));
  dentroDelCamino(ctx, b, () => raya(ctx, a, escala, color, ancho, rayas));
}
/** Un círculo donde no se construye. */
export function veto(ctx: Ctx, centro: Punto, radio: number, escala: number): void {
  const c = circuloDe(centro, radio);
  ctx.fillStyle = '#b8352a40';
  ctx.fill(c);
  raya(ctx, c, escala, '#ff8a6a', 2, [7, 5]);
}
/** Hasta dónde vería lo que se levante. */
export function mirada(ctx: Ctx, centro: Punto, radio: number, escala: number): void {
  const c = circuloDe(centro, radio);
  ctx.fillStyle = '#fff3c02e';
  ctx.fill(c);
  raya(ctx, c, escala, '#fff3cf', 1.8, [3, 5]);
}
/** A rayas de `color`, lo que está en un solo contorno de `camino` (la tierra de antes y la de después); en ámbar, lo que era de las `ajenas`. */
export function rayado(ctx: Ctx, camino: Path2D, ajenas: Path2D[], escala: number, { x, y }: Punto, color = '#4f8fe8b0'): void {
  const R = 160, llena = (color: string): void => { ctx.fillStyle = color; ctx.fillRect(x - R, y - R, 2 * R, 2 * R); };
  dentroDelCamino(ctx, camino, () => {
    llena(color);
    for (const a of ajenas) dentroDelCamino(ctx, a, () => llena('#ffb02ea0'));
    ctx.beginPath();
    for (let a = -R; a < 3 * R; a += 11 / escala) { ctx.moveTo(x + a, y - R); ctx.lineTo(x + a - 2 * R, y + R); }
    ctx.lineWidth = 2.4 / escala;
    ctx.strokeStyle = '#eaf4ff99';
    ctx.stroke();
    ctx.lineWidth = 5.2 / escala;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke(camino);
  });
}

/** La tierra con la que nacería una plaza, con el trigo que da y su calle mayor, y donde no se funda. */
export function sueloDeFundar(ctx: Ctx, mapa: MapaGenerado, niebla: ProyeccionJugador['exploracion'], minima: number, { tierra, sitio, calle }: SueloDeFundar, escala: number): void {
  const camino = caminoDe(tierra);
  enElMundo(ctx, escala, () => {
    for (const q of sitio.prohibidos) veto(ctx, q.centro, q.radio, escala);
    dentroDelCamino(ctx, camino, () => pintarFertilidad(ctx, mapa, niebla, minima, 1, 'trigo'));
    raya(ctx, camino, escala, sitio.motivo ? '#ff8a6a' : '#ffd23f', 3.4);
    if (calle) raya(ctx, caminoDe([calle]), escala, '#ffd76a', 5);
  });
}

/** Una placa con su texto, centrada en `q`. */
export function letrero(ctx: Ctx, texto: string, q: Punto, escala: number, fondo = '#1b1209ee', letra = '#ffe9b0'): void {
  const x = q.x * escala, y = q.y * escala;
  ctx.save();
  ctx.font = '600 13px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(texto).width / 2 + 8;
  ctx.beginPath();
  ctx.roundRect(x - w, y - 11, 2 * w, 22, 4);
  ctx.fillStyle = fondo;
  ctx.fill();
  ctx.strokeStyle = '#c99a55';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = letra;
  ctx.fillText(texto, x, y + 0.5);
  ctx.restore();
}
/** Lo que se va a levantar, de pie en su sitio sobre un suelo verde o rojo. */
export function maqueta(ctx: Ctx, dibujo: string, color: string, q: Punto, escala: number, vale: boolean, alLlegar: () => void): void {
  const x = q.x * escala, y = q.y * escala, e = Math.max(0.5, Math.min(1.25, escala / 6.4)), m = marca(dibujo, color, e, ctx.getTransform().a, alLlegar);
  ctx.beginPath();
  ctx.ellipse(x, y, 28 * e, 12.5 * e, 0, 0, 7);
  ctx.fillStyle = vale ? '#5fc04acc' : '#d9402ccc';
  ctx.fill();
  ctx.strokeStyle = TINTA;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  if (m) ctx.drawImage(m.lienzo, x + m.x, y + 5 * e + m.y, m.w, m.h);
}
