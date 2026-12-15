// Dónde se ponen varias escuadras al mandarlas a un punto o al trazar una línea con el botón derecho (Víctor, 2026-12-14), puro: lo usan el
// servidor de batallas (reglas.ts), que decide, y el navegador, que dibuja las huellas de destino con la misma cuenta.

import type { BloqueVisto } from '../../servidor-batalla/protocolo';

type P = { x: number; y: number };

/** Lo que hace falta de una escuadra: dónde está, cuántos hombres, cómo se separan (lateral × entre filas, m) y si es de tiro. */
export interface Pieza {
  id: string;
  x: number;
  y: number;
  soldados: number;
  lateral: number;
  filas: number;
  tiro: boolean;
}

/** La escuadra que ve el navegador como `Pieza` (`tiro`: si es de tiro): la separación sale de su frente y su fondo actuales. */
export const piezaDeVisto = (b: BloqueVisto, tiro: boolean): Pieza => ({
  id: b.id, x: b.x, y: b.y, soldados: b.soldados, lateral: b.frente / b.columnas, filas: b.fondo / Math.max(1, Math.ceil(b.soldados / b.columnas)), tiro,
});

/** Su sitio de destino y, si se fijó el frente, los hombres de frente. */
export interface Sitio extends P {
  columnas?: number;
}

/** Hueco entre escuadras de una misma fila y entre filas (m). */
const HUECO = 4;

/** Los hombres de frente que admite una escuadra: de la raíz de sus hombres (cuadrada) a la mitad (dos filas como mínimo). */
// shortcut: los mismos límites para todas las formaciones y tropas; con los de cada una cuando Víctor los dé
export function limitesDeColumnas(soldados: number): [number, number] {
  const min = Math.max(1, Math.ceil(Math.sqrt(soldados)));
  return [min, Math.max(min, Math.ceil(soldados / 2))];
}

/** Los hombres de frente que caben en `ancho` m, dentro de los límites de la escuadra. */
export function columnasEnAncho(p: Pieza, ancho: number): number {
  const [min, max] = limitesDeColumnas(p.soldados);
  return Math.min(max, Math.max(min, Math.floor(ancho / p.lateral)));
}

const dentro = (v: number, lim: number) => Math.min(lim, Math.max(-lim, v));

/** Varias escuadras a un punto guardando la forma: cada una a su sitio desplazado respecto al centro del grupo; dentro del campo (`lim`). */
export function conForma(piezas: Pieza[], destino: P, lim: number): Map<string, Sitio> {
  const n = piezas.length, cx = piezas.reduce((s, p) => s + p.x, 0) / n, cy = piezas.reduce((s, p) => s + p.y, 0) / n;
  return new Map(piezas.map((p) => [p.id, { x: dentro(destino.x + p.x - cx, lim), y: dentro(destino.y + p.y - cy, lim) }]));
}

/** Las escuadras a lo largo de una línea de `frente` m centrada en `centro` y de cara a `rumbo` (radianes): las de cuerpo a cuerpo en la
 * fila de delante y las de tiro en otra detrás, cada una con una parte del frente y en el orden de izquierda a derecha que ya llevan, para
 * que no se crucen. La fila de delante tiene su borde delantero en la línea. */
export function alTrazo(piezas: Pieza[], centro: P, rumbo: number, frente: number, lim: number): Map<string, Sitio> {
  const f = { x: Math.cos(rumbo), y: Math.sin(rumbo) }, l = { x: -f.y, y: f.x }, sitios = new Map<string, Sitio>();
  let atras = 0;
  for (const fila of [piezas.filter((p) => !p.tiro), piezas.filter((p) => p.tiro)]) {
    if (!fila.length) continue;
    const parte = frente / fila.length, columnas = new Map(fila.map((p) => [p.id, columnasEnAncho(p, parte - HUECO)]));
    const fondos = fila.map((p) => Math.ceil(p.soldados / columnas.get(p.id)!) * p.filas), fondo = Math.max(...fondos);
    fila.sort((a, b) => a.x * l.x + a.y * l.y - (b.x * l.x + b.y * l.y)).forEach((p, i) => {
      const m = -frente / 2 + parte * (i + 0.5), d = atras + fondo / 2;
      sitios.set(p.id, { x: dentro(centro.x + l.x * m - f.x * d, lim), y: dentro(centro.y + l.y * m - f.y * d, lim), columnas: columnas.get(p.id)! });
    });
    atras += fondo + HUECO;
  }
  return sitios;
}

/** Los sitios de una orden de mover de varias escuadras: a lo largo del trazo si trae `frente` (y `rumbo`); si no, guardando la forma.
 * `null`: una sola escuadra sin trazo va derecha al punto. */
export function sitiosDeMover(piezas: Pieza[], a: { mover: P; rumbo?: number; frente?: number }, lim: number): Map<string, Sitio> | null {
  if (a.frente !== undefined && a.rumbo !== undefined) return alTrazo(piezas, a.mover, a.rumbo, a.frente, lim);
  return piezas.length > 1 ? conForma(piezas, a.mover, lim) : null;
}

/** El grupo llevado tal cual con Alt y el botón izquierdo arrastrando de `desde` a `hasta` (Víctor, 2026-12-15, como en otros juegos de
 * estrategia): cada escuadra a su sitio desplazado lo mismo que el ratón, mirando como miraba. Con `girar` (Alt+Ctrl), el centro del grupo va a
 * `hasta` y el grupo gira entero hasta mirar hacia donde va el arrastre (con menos de 2 m de arrastre, sin girar). Los hombres de frente no
 * cambian. Dentro del campo (`lim`). */
export function enBloque(piezas: { id: string; x: number; y: number; rumbo: number }[], desde: P, hasta: P, girar: boolean, lim: number): Map<string, P & { rumbo: number }> {
  const n = piezas.length, cx = piezas.reduce((s, p) => s + p.x, 0) / n, cy = piezas.reduce((s, p) => s + p.y, 0) / n;
  const centro = girar ? hasta : { x: cx + hasta.x - desde.x, y: cy + hasta.y - desde.y };
  // hacia dónde mira el grupo: la media de sus rumbos
  const mira = Math.atan2(piezas.reduce((s, p) => s + Math.sin(p.rumbo), 0), piezas.reduce((s, p) => s + Math.cos(p.rumbo), 0));
  const giro = girar && Math.hypot(hasta.x - desde.x, hasta.y - desde.y) >= 2 ? Math.atan2(hasta.y - desde.y, hasta.x - desde.x) - mira : 0;
  const c = Math.cos(giro), s = Math.sin(giro);
  return new Map(piezas.map((p) => {
    const dx = p.x - cx, dy = p.y - cy;
    return [p.id, { x: dentro(centro.x + dx * c - dy * s, lim), y: dentro(centro.y + dx * s + dy * c, lim), rumbo: p.rumbo + giro }];
  }));
}
