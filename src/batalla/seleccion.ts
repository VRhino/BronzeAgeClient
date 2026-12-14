// La selección de escuadras en la batalla, pura: el recuadro, el ejército entero, el mismo tipo, los grupos 1-9, las ociosas y los destinos.
import type { BloqueVisto } from '../../servidor-batalla/protocolo';

type Punto = { x: number; y: number };

/** En pie: ni muerta ni fuera del campo. */
export const viva = (b: BloqueVisto) => b.estado !== 'muerto' && b.estado !== 'fuera';

/** Las escuadras cuya huella en pantalla (`x0..x1`, `y0..y1`) toca el recuadro de esquinas `a` y `b`, en cualquier orden: basta con
 * tocarlo (Víctor, 2026-12-14). */
export function enRecuadro(huellas: { id: string; x0: number; y0: number; x1: number; y1: number }[], a: Punto, b: Punto): string[] {
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)], [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return huellas.filter((h) => h.x1 >= x0 && h.x0 <= x1 && h.y1 >= y0 && h.y0 <= y1).map((h) => h.id);
}

/** Todo el ejército propio en pie (Ctrl+A). */
export const todas = (bloques: BloqueVisto[], tuyos: string[]): string[] => bloques.filter((b) => tuyos.includes(b.id) && viva(b)).map((b) => b.id);

/** Las propias en pie de la misma tropa que la escuadra `id` (Ctrl+doble clic). */
export function delMismoTipo(bloques: BloqueVisto[], tuyos: string[], id: string): string[] {
  const tropa = bloques.find((b) => b.id === id)?.tropaId;
  return todas(bloques, tuyos).filter((x) => bloques.find((b) => b.id === x)!.tropaId === tropa);
}

/** Ociosa: tuya, en pie, quieta (`hace` ya cuenta como combate trabarse y disparar) y sin haber huido (la que huye también sale «quieta»). */
export const ociosas = (bloques: BloqueVisto[], tuyos: string[]): string[] => bloques.filter((b) => tuyos.includes(b.id) && viva(b) && b.hace === 'quieto' && b.estado !== 'desbandada').map((b) => b.id);

/** La que sigue a `actual` entre las `ids` (da la vuelta); la primera si `actual` no está; null si no hay ninguna. */
export const siguiente = (ids: string[], actual: string | undefined): string | null => ids.length ? ids[(ids.indexOf(actual ?? '') + 1) % ids.length]! : null;

/** Los grupos 1-9: cada uno, las escuadras que guardó. */
export type Grupos = Map<number, Set<string>>;

/** Quita de los grupos las escuadras que ya no están en pie (y los grupos que quedan vacíos). */
export function purgarGrupos(grupos: Grupos, bloques: BloqueVisto[]): void {
  const vivas = new Set(bloques.filter(viva).map((b) => b.id));
  for (const [n, g] of grupos) {
    for (const id of g) if (!vivas.has(id)) g.delete(id);
    if (!g.size) grupos.delete(n);
  }
}

/** La tecla de un grupo: 1-9 lo elige y Mayús+1-9 lo guarda, por la tecla física (`code`: en un teclado español Mayús+1 es «!»); con Ctrl o
 * Alt, nada (Ctrl+número cambia de pestaña en el navegador). */
export function teclaDeGrupo(e: Pick<KeyboardEvent, 'code' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>): { n: number; guardar: boolean } | null {
  if (!/^Digit[1-9]$/.test(e.code) || e.ctrlKey || e.metaKey || e.altKey) return null;
  return { n: Number(e.code.slice(5)), guardar: e.shiftKey };
}

/** Pulsar `n` otra vez en menos de 400 ms (`ultima`: la pulsación de antes) es centrar la cámara. */
export const esDoble = (ultima: { n: number; t: number }, n: number, t: number) => ultima.n === n && t - ultima.t < 400;

/** Las líneas de «Espacio»: por cada escuadra en marcha con destino, de dónde a dónde. Quita el destino de la que ya está quieta pasado
 * `gracia` ms (el paso que sigue a la orden aún la ve quieta), muerta o ausente. */
export function destinosEnMarcha(destinos: Map<string, Punto & { t: number }>, bloques: BloqueVisto[], ahora: number, gracia = 1000): { desde: Punto; hasta: Punto }[] {
  const lineas: { desde: Punto; hasta: Punto }[] = [];
  for (const [id, d] of destinos) {
    const b = bloques.find((x) => x.id === id);
    if (!b || !viva(b) || (b.hace === 'quieto' && ahora - d.t > gracia)) destinos.delete(id);
    else if (b.hace !== 'quieto') lineas.push({ desde: b, hasta: d });
  }
  return lineas;
}
