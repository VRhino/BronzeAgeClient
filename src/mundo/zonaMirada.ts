// Lo que el jugador mira del mapa (2026-12-07, recorte de tráfico): el servidor solo manda lo que hay en el rectángulo de la VISTA, así que se le
// pide lo que enseña la pantalla con un margen alrededor, y otro solo cuando lo que se ve se sale de lo pedido. Unidades del mapa (u).

export interface Zona { minX: number; minY: number; maxX: number; maxY: number }

/** Lo que se pide de más por cada lado, como fracción del ancho y del alto de lo que se ve: da para mover la cámara (o andar la columna) un
 * buen trecho sin pedir otro rectángulo, y que lo del borde ya esté cuando asoma. */
export const MARGEN_MIRADA = 0.25;

export function ampliar(z: Zona, margen = MARGEN_MIRADA): Zona {
  const dx = (z.maxX - z.minX) * margen, dy = (z.maxY - z.minY) * margen;
  return { minX: z.minX - dx, minY: z.minY - dy, maxX: z.maxX + dx, maxY: z.maxY + dy };
}

/** ¿Cabe `dentro` entera en `fuera`? */
export function cubre(fuera: Zona, dentro: Zona): boolean {
  return fuera.minX <= dentro.minX && fuera.minY <= dentro.minY && fuera.maxX >= dentro.maxX && fuera.maxY >= dentro.maxY;
}

/** La zona alrededor de un punto, `r` u por cada lado. */
export function alrededor(p: { x: number; y: number }, r: number): Zona {
  return { minX: p.x - r, minY: p.y - r, maxX: p.x + r, maxY: p.y + r };
}

/** El `Rectangulo` del contrato (milésimas de unidad). */
export function rectanguloDe(z: Zona): { min: { x: bigint; y: bigint }; max: { x: bigint; y: bigint } } {
  const mil = (v: number): bigint => BigInt(Math.round(v * 1000));
  return { min: { x: mil(z.minX), y: mil(z.minY) }, max: { x: mil(z.maxX), y: mil(z.maxY) } };
}
