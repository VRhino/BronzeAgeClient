// Qué es una Facción para la tuya: lo que mira el motor al atacar.
import type { ProyeccionJugador } from '../apiCliente';

/** Qué es esa Facción para la tuya, por su relación activa directa (la que mira el motor al atacar). Sin Facción una de las dos, no hay guerra que declarar. */
export type Relacion = 'tuya' | 'aliada' | 'guerra' | 'vasallaje' | 'neutral' | 'sinFaccion';
export function relacionCon(p: ProyeccionJugador, faccionId?: string): Relacion {
  if (!faccionId || !p.faccionId) return 'sinFaccion';
  if (faccionId === p.faccionId) return 'tuya';
  const r = (p.relaciones ?? []).find((x) => x.estado === 'activa' && ['alianza', 'guerra', 'vasallaje'].includes(x.tipo)
    && ((x.faccionAId === faccionId && x.faccionBId === p.faccionId) || (x.faccionBId === faccionId && x.faccionAId === p.faccionId)));
  return r?.tipo === 'alianza' ? 'aliada' : r?.tipo === 'guerra' ? 'guerra' : r?.tipo === 'vasallaje' ? 'vasallaje' : 'neutral';
}
