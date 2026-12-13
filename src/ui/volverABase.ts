// «Volver a la base» (motor `volver_a_base`): el héroe con su columna personal en el mapa entra al instante en su residencia. Gratis, con 24 h de
// enfriamiento. Aquí, solo cuándo se ofrece; el motor rechaza lo que no se ve desde aquí (que te persigan).
import type { ProyeccionJugador } from '../apiCliente';
import type { Ejercito } from '../tiposDominio';

/** Lo que dice la barra de víveres: el botón, o cuánto falta para poder usarlo, o nada (no aplica). */
export type VueltaABase = { estado: 'lista'; destino: string } | { estado: 'impedida'; destino: string; motivo: string } | { estado: 'enfriamiento'; faltaMs: number } | null;

export function vueltaABase(p: ProyeccionJugador, columna: Ejercito): VueltaABase {
  const residencia = p.heroe.residenciaId;
  const personal = columna.tipo !== 'ejercito' && columna.participantes.length === 1;
  if (!residencia || !personal || columna.dentroDe || columna.formacion) return null;
  const plaza = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((a) => a.id === residencia);
  const destino = plaza?.nombre ?? (residencia.startsWith('camp') ? 'tu campamento' : 'tu plaza');
  // fase 4: no se vuelve a una plaza tomada ni a una con un levantamiento convocado (`orden.plaza_tomada`, `orden.levantamiento_convocado`)
  if (plaza?.tomada) return { estado: 'impedida', destino, motivo: `${destino} está tomada por los rebeldes: no se puede volver a ella hasta retomarla.` };
  if (plaza?.levantamiento) return { estado: 'impedida', destino, motivo: `${destino} tiene un levantamiento convocado: no se puede volver a ella.` };
  const falta = (p.heroe.volverABaseDesde ?? 0) - p.instante;
  if (falta > 0) return { estado: 'enfriamiento', faltaMs: falta };
  return { estado: 'lista', destino };
}

/** «3 h 20 min», «45 min». */
export function textoDeEspera(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}
