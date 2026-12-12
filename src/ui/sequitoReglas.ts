// Lo que el cliente adelanta del Séquito (entrada 82, Mercenarios_Por_Contrato §3.4, §3.7 y §8.4) para enseñar solo lo que se puede hacer. Aparte de
// `sequito.ts` para que las pruebas lo lean sin cargar el cliente de red. Quien decide sigue siendo el motor.
import type { ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario, HeroeProyectado } from '../tiposDominio';

/** El bloque `MANDO_SEQUITO`: qué nivel abre cada plaza y lo que cuesta subir. */
export interface ReglasMando { plazas: { nivel: number; plazas: number }[]; costeBase: number; costePorNivel: number }

/** La XP total para llegar al nivel `n`: subir del k al k+1 cuesta `costeBase + costePorNivel × (k − 1)`. */
export const xpParaNivel = (n: number, r: ReglasMando): number => (n - 1) * r.costeBase + (r.costePorNivel * (n - 1) * (n - 2)) / 2;

/** El nivel de Mando que abre cada una de las plazas, de la primera a la última (1, 10, 25 y 50 con las cifras de hoy). */
export const nivelesDePlaza = (r: ReglasMando): number[] => [...r.plazas].sort((a, b) => a.plazas - b.plazas).map((x) => x.nivel);

/** Dónde está un héroe, como clave comparable: `asentamiento:as-3`, `columna:ej-2`… */
const sitio = (u: HeroeProyectado['ubicacion'] | undefined): string | null => {
  if (!u) return null;
  switch (u.tipo) {
    case 'asentamiento': return `asentamiento:${u.asentamientoId}`;
    case 'columna': return `columna:${u.ejercitoId}`;
    case 'mercenarios': return `mercenarios:${u.campamentoId}`;
    case 'pueblo': return `pueblo:${u.puebloId}`;
    case 'avanzada': return `avanzada:${u.avanzadaId}`;
    case 'caravana': return `caravana:${u.caravanaId}`;
    default: return null;
  }
};

/** Si el comandante y su mercenario están juntos para equipar y fijar el loadout (§3.7): dentro de la misma plaza, el mismo pueblo o el mismo campamento. */
export function juntos(p: ProyeccionJugador, c: ContratoMercenario): boolean {
  const yo = sitio(p.heroe.ubicacion);
  return !!yo && yo === sitio(c.ubicacion) && !yo.startsWith('columna:') && !yo.startsWith('avanzada:');
}

/** ¿Va «Contigo» (orden `unirse` a un héroe, el suyo o el de cualquiera)? Ese no está disponible: solo sale en el Séquito y en la salida/convocatoria, no en escoltas, guarniciones ni en el pool de la plaza. */
export const estaContigo = (c: ContratoMercenario): boolean => c.orden?.tipo === 'unirse' && c.orden.objetivo?.campo === 'heroeId';

/** Las plazas del Séquito que quedan libres: las del Mando menos los que ya están y las cesiones aceptadas que esperan su batalla. */
export const plazasLibres = (h: HeroeProyectado): number =>
  Math.max(0, (h.mando?.plazas ?? 1) - (h.sequito?.length ?? 0) - (h.cesiones ?? []).filter((x) => x.aceptada).length);

/** La lista de prioridad con `id` movido a la posición `a` (la orden `priorizarSequito` quiere la lista entera). */
export function moverEnLista(ids: string[], id: string, a: number): string[] {
  const resto = ids.filter((x) => x !== id);
  resto.splice(Math.max(0, Math.min(a, resto.length)), 0, id);
  return resto;
}

/** Si se le puede juramentar (§3.5): contrato personal (no cedido), vigente, sin juramentar y con la lealtad al tope. */
export function puedeJuramentar(p: ProyeccionJugador, c: ContratoMercenario): boolean {
  const lealtad = p.heroe.lealtades?.find((l) => l.mercenarioId === c.mercenarioId)?.valor ?? 0;
  return c.trabajo === 'servicio_personal' && !c.juramentado && !c.finAplazado && !c.devolucionAplazada && lealtad >= 100;
}

/** Tu Séquito ante el ejército que preparas (§3.4): los que van en él y los que se le pueden añadir ahora. */
export function sequitoDelEjercito(h: HeroeProyectado, convocatoriaId: string): { van: ContratoMercenario[]; disponibles: ContratoMercenario[] } {
  const sequito = h.sequito ?? [];
  return { van: sequito.filter((c) => c.convocatoriaId === convocatoriaId), disponibles: sequito.filter((c) => c.disponibleParaEjercito) };
}
