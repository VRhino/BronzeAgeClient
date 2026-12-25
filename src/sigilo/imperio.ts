// Identidad de imperios y títulos (backend Doc 2.8.1): nada de esto se guarda, se deriva de lo público.
// - La Liga sale de las relaciones activas; el Gran Rey es la señora que nunca es vasalla dentro de ella.
// - El Gran Rey lleva una corona sobre su estandarte (`svgSigilo(..., { granRey: true })`).
// - Una Liga por vasallaje se muestra con el sigilo de su señora; una por alianza, con los de sus miembros.
import type { RelacionPolitica } from '../tiposDominio';

export interface Liga {
  miembrosIds: string[];
  tieneVasallaje: boolean;
  /** Señora que nunca es vasalla de otra dentro de la Liga (solo si hay vasallaje). */
  granReyId?: string;
}

/** La Liga de una Facción: la red de Facciones conectadas con ella por alianzas y vasallajes activos. La guerra no une (Víctor, 2026-11-10: la
 * Liga enseña solo a los aliados; el motor, `politica::liga`, la calcula igual desde 3d05872). */
export function ligaDe(faccionId: string, relaciones: readonly RelacionPolitica[]): Liga | undefined {
  const activas = relaciones.filter((r) => r.estado === 'activa' && (r.tipo === 'alianza' || r.tipo === 'vasallaje'));
  const miembros = new Set([faccionId]);
  for (let crecio = true; crecio; ) {
    crecio = false;
    for (const r of activas) {
      if (miembros.has(r.faccionAId) !== miembros.has(r.faccionBId)) {
        miembros.add(r.faccionAId);
        miembros.add(r.faccionBId);
        crecio = true;
      }
    }
  }
  if (miembros.size < 2) return undefined;
  const vasallajes = activas.filter((r) => r.tipo === 'vasallaje' && miembros.has(r.faccionAId) && miembros.has(r.faccionBId));
  const vasallas = new Set(vasallajes.map((r) => r.faccionBId));
  const granReyId = vasallajes.map((r) => r.faccionAId).find((id) => !vasallas.has(id));
  return { miembrosIds: [...miembros], tieneVasallaje: vasallajes.length > 0, granReyId };
}
