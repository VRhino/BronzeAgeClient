// Recordar el despliegue (docs/Analisis_Batallas_Bandidos.md §4.4): al dar «Listo» se guarda dónde puso el jugador cada escuadra, relativo
// al rectángulo de su placa (hacia el fondo de su bando y de lado a lado), y su formación; en la siguiente batalla del mismo tipo se propone
// como despliegue inicial si sirve. Puro: el guardado en `localStorage` lo hace `vista.ts`.
import type { Rect } from '../../servidor-batalla/protocolo';

/** Cómo queda una escuadra: su tropa, dónde (`f` hacia el fondo del rectángulo, `l` a su derecha, en metros desde su centro) y cómo forma. */
export interface Colocada { id: string; tropaId: string; f: number; l: number; formacion: string }

/** La clave de `localStorage` del despliegue de un héroe en un tipo de batalla. */
export const claveDeDespliegue = (heroe: string, tipo: string) => `bronzeage.despliegue.${heroe}.${tipo}`;

/** El despliegue de las escuadras `tuyas` en `r`, para guardarlo. */
export function guardarDespliegue(tuyas: { id: string; tropaId: string; x: number; y: number; formacion: string }[], r: Rect): Colocada[] {
  return tuyas.map((b) => {
    const dx = b.x - r.x, dy = b.y - r.y;
    return { id: b.id, tropaId: b.tropaId, f: dx * r.eje.x + dy * r.eje.y, l: -dx * r.eje.y + dy * r.eje.x, formacion: b.formacion };
  });
}

/** Lo guardado puesto en el rectángulo `r` de esta batalla: dónde va cada escuadra y su formación. Null si no sirve: no son exactamente las
 * mismas escuadras con las mismas tropas, o alguna caería fuera del rectángulo. */
export function proponerDespliegue(guardado: unknown, tuyas: { id: string; tropaId: string }[], r: Rect): { id: string; x: number; y: number; formacion: string }[] | null {
  const hay = Array.isArray(guardado) ? (guardado as Colocada[]) : [];
  const ok = (c: Colocada) => !!c && [c.f, c.l].every(Number.isFinite) && typeof c.id === 'string' && typeof c.tropaId === 'string' && typeof c.formacion === 'string';
  if (!hay.length || hay.length !== tuyas.length || !hay.every(ok) || !tuyas.every((t) => hay.some((c) => c.id === t.id && c.tropaId === t.tropaId))) return null;
  if (hay.some((c) => Math.abs(c.f) > r.fondo / 2 || Math.abs(c.l) > r.ancho / 2)) return null;
  return hay.map((c) => ({ id: c.id, x: r.x + r.eje.x * c.f - r.eje.y * c.l, y: r.y + r.eje.y * c.f + r.eje.x * c.l, formacion: c.formacion }));
}
