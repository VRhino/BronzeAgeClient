// La fertilidad del suelo y las parcelas de bosque: van encima de la niebla para leerse igual en lo que se ve y en lo que se recuerda, y solo sobre lo explorado.
import type { ProyeccionJugador } from '../apiCliente';
import { exploradoDe, pixelesDeFertilidad, RADIO_PARCELA, type Tramo } from '../mundo/capasDelMapa';
import { capaDe, type Cultivo } from '../mundo/fertilidad';
import type { MapaGenerado } from '../terreno';
import { clasificadorDeParcelas, type EstadoParcela } from '../ui/pestanaAsentamientos';

type Punto = { x: number; y: number };
interface Caja { x0: number; y0: number; x1: number; y1: number }

let hecha: { mapa: MapaGenerado; celdas: string; minima: number; raster: object; tramo?: Tramo; capa: HTMLCanvasElement } | null = null;

/** `minima`: la fertilidad desde la que cabe una aldea; `tramo`, para pintarla con los colores de elegir sitio. */
export function pintarFertilidad(ctx: CanvasRenderingContext2D, mapa: MapaGenerado, niebla: ProyeccionJugador['exploracion'], minima: number, escala: number, cultivo: Cultivo, tramo?: Tramo): void {
  const f = capaDe(mapa, cultivo) ?? mapa.rasters?.fertilidad, celdas = niebla?.celdas ?? '*';
  if (!f) return;
  if (hecha?.mapa !== mapa || hecha.celdas !== celdas || hecha.minima !== minima || hecha.raster !== f || hecha.tramo !== tramo) {
    const capa = document.createElement('canvas');
    capa.width = f.columnas;
    capa.height = f.filas;
    const cctx = capa.getContext('2d')!, imagen = cctx.createImageData(f.columnas, f.filas);
    imagen.data.set(pixelesDeFertilidad(f, mapa.rasters?.terreno, exploradoDe(niebla), minima, tramo));
    cctx.putImageData(imagen, 0, 0);
    hecha = { mapa, celdas, minima, raster: f, tramo, capa };
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(hecha.capa, 0, 0, f.columnas * f.celda * escala, f.filas * f.celda * escala);
}

export const COLOR_DE_PARCELA: Record<EstadoParcela, readonly [string, string]> = { libre: ['#8fd65c', '#c9f59a'], ocupada: ['#e0a23c', '#ffd58a'], ajena: ['#c4553c', '#ff9a80'] };
const LLENO = ['38', '55', '72', '90'];
let conocidas: { de: unknown; estadoDe: ReturnType<typeof clasificadorDeParcelas> } | undefined;

/** Cada parcela, un círculo más lleno cuanto más densa: libre, con tu Leñera o en tierra de otra Facción. */
export function pintarParcelas(ctx: CanvasRenderingContext2D, mapa: MapaGenerado, p: ProyeccionJugador, vista: Caja, escala: number): void {
  if (!conocidas || conocidas.de !== p.pueblos) conocidas = { de: p.pueblos, estadoDe: clasificadorDeParcelas(p) };
  const { estadoDe } = conocidas;
  const explorado = exploradoDe(p.exploracion), r = Math.max(1.6, RADIO_PARCELA * escala), grupos = new Map<string, Punto[]>(), m = RADIO_PARCELA;
  for (const q of mapa.parcelas ?? []) {
    const { x, y } = q.centro;
    if (x < vista.x0 - m || x > vista.x1 + m || y < vista.y0 - m || y > vista.y1 + m || !explorado(x, y)) continue;
    const clave = `${estadoDe(q)} ${Math.min(3, Math.floor(q.densidad * 4))}`, grupo = grupos.get(clave);
    if (grupo) grupo.push(q.centro); else grupos.set(clave, [q.centro]);
  }
  for (const [clave, puntos] of grupos) {
    const [estado, grado] = clave.split(' ') as [EstadoParcela, string], [color, borde] = COLOR_DE_PARCELA[estado];
    ctx.beginPath();
    for (const q of puntos) { ctx.moveTo(q.x * escala + r, q.y * escala); ctx.arc(q.x * escala, q.y * escala, r, 0, 7); }
    ctx.fillStyle = color + LLENO[Number(grado)];
    ctx.fill();
    if (r > 6) { ctx.strokeStyle = borde; ctx.lineWidth = 1; ctx.stroke(); }
  }
}
