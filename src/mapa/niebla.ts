// La niebla del mapa: lo que nunca se vio, en piel oscura; lo que se vio y ahora no, un punto más apagado.
import type { NieblaProyectada } from '../tiposDominio';

type Rgba = readonly [number, number, number, number];
const SIN_VER: Rgba = [38, 29, 21, 255], RECORDADO: Rgba = [26, 20, 30, 72], VISTO: Rgba = [26, 20, 30, 0];
export const COLOR_SIN_VER = '#261d15';

/** Un bit por celda, empaquetados en hexadecimal. */
export function bytesDeMascara(hex: string, celdas: number): Uint8Array {
  return Uint8Array.from({ length: Math.ceil(celdas / 8) }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0);
}

let hecha: { celdas: string; visibles: string; capa: HTMLCanvasElement } | null = null;
function capaDe({ celdas, visibles, columnas, filas }: NieblaProyectada): HTMLCanvasElement {
  if (hecha?.celdas === celdas && hecha.visibles === visibles && hecha.capa.width === columnas) return hecha.capa;
  const n = columnas * filas, explorado = bytesDeMascara(celdas, n), visible = bytesDeMascara(visibles, n), capa = document.createElement('canvas');
  capa.width = columnas;
  capa.height = filas;
  const ctx = capa.getContext('2d')!, imagen = ctx.createImageData(columnas, filas);
  for (let i = 0; i < n; i++) {
    const bit = 1 << (i & 7), byte = i >> 3;
    imagen.data.set(visible[byte]! & bit ? VISTO : explorado[byte]! & bit ? RECORDADO : SIN_VER, i * 4);
  }
  ctx.putImageData(imagen, 0, 0);
  // cada celda se mezcla con sus vecinas, y así los bordes no salen en escalera
  const suave = document.createElement('canvas'), s = suave.getContext('2d')!;
  suave.width = columnas;
  suave.height = filas;
  s.globalCompositeOperation = 'lighter';
  s.globalAlpha = 0.25;
  for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) s.drawImage(capa, x, y);
  hecha = { celdas, visibles, capa: suave };
  return suave;
}

/** La máscara se estira con interpolación: los bordes salen suaves y no a cuadros. */
export function pintarNiebla(ctx: CanvasRenderingContext2D, niebla: NieblaProyectada | null | undefined, escala: number): void {
  if (!niebla || niebla.columnas <= 0 || niebla.filas <= 0) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(capaDe(niebla), 0, 0, niebla.columnas * niebla.tamanoCelda * escala, niebla.filas * niebla.tamanoCelda * escala);
}
