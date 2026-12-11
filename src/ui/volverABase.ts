// «Volver a la base» (motor `volver_a_base`): el héroe con su columna personal en el mapa entra al instante en su residencia. Gratis, con 24 h de
// enfriamiento. Aquí, solo cuándo se ofrece; el motor rechaza lo que no se ve desde aquí (que te persigan).
import type { ProyeccionJugador } from '../apiCliente';
import type { Ejercito } from '../tiposDominio';

/** Lo que dice la barra de víveres: el botón, o cuánto falta para poder usarlo, o nada (no aplica). */
export type VueltaABase = { estado: 'lista'; destino: string } | { estado: 'enfriamiento'; faltaMs: number } | null;

export function vueltaABase(p: ProyeccionJugador, columna: Ejercito): VueltaABase {
  const residencia = p.heroe.residenciaId;
  const personal = columna.tipo !== 'ejercito' && columna.participantes.length === 1;
  if (!residencia || !personal || columna.dentroDe || columna.formacion) return null;
  const falta = (p.heroe.volverABaseDesde ?? 0) - p.instante;
  if (falta > 0) return { estado: 'enfriamiento', faltaMs: falta };
  return { estado: 'lista', destino: p.asentamientos.find((a) => a.id === residencia)?.nombre ?? (residencia.startsWith('camp') ? 'tu campamento' : 'tu plaza') };
}

/** «3 h 20 min», «45 min». */
export function textoDeEspera(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}
