// Lo que el cliente adelanta del Séquito (entrada 82, Mercenarios_Por_Contrato §3.4-§3.7 y §8.4) para enseñar solo lo que se puede hacer. Aparte de
// `sequito.ts` para que las pruebas lo lean sin cargar el cliente de red. Quien decide sigue siendo el motor.
import type { ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario, HeroeProyectado } from '../tiposDominio';
import { columnaQuePaga } from './columnaQuePaga';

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
    default: return null;
  }
};

/**
 * Si el comandante y su mercenario están juntos (§3.6 y §3.7): para entregar, en la misma columna, con las columnas a `radioPuerta` una de otra o
 * dentro del mismo lugar; para equipar y fijar el loadout, dentro de la misma plaza, el mismo pueblo o el mismo campamento.
 */
export function juntos(p: ProyeccionJugador, c: ContratoMercenario, radioPuerta: number): { entregar: boolean; equipar: boolean } {
  const yo = sitio(p.heroe.ubicacion), el = sitio(c.ubicacion);
  if (!yo || !el) return { entregar: false, equipar: false };
  const mismo = yo === el;
  const equipar = mismo && !yo.startsWith('columna:') && !yo.startsWith('avanzada:');
  const columna = (s: string) => (s.startsWith('columna:') ? p.ejercitos.find((x) => x.id === s.slice(8)) : undefined);
  const a = columna(yo), b = columna(el);
  const pegadas = !!a && !!b && Math.hypot(a.posicionActual.x - b.posicionActual.x, a.posicionActual.y - b.posicionActual.y) <= radioPuerta;
  return { entregar: mismo || pegadas, equipar };
}

/** De dónde sale lo que el comandante entrega (§3.6): el carro de su columna (solo si es su Líder) o, dentro de su residencia, el suyo. */
export function carroParaEntregar(p: ProyeccionJugador): { carga: Record<string, number> } | { motivo: string } {
  const col = columnaQuePaga(p);
  if (col) return col.liderId === p.heroeId ? { carga: col.suministro ?? {} } : { motivo: 'Del carro de la columna solo entrega su Líder.' };
  const carga = p.heroe.carro ?? {};
  return Object.values(carga).some((n) => n >= 1) ? { carga } : { motivo: 'No llevas nada en el carro.' };
}

/** Las plazas del Séquito que quedan libres: las del Mando menos los que ya están y las cesiones aceptadas que esperan su batalla. */
export const plazasLibres = (h: HeroeProyectado): number =>
  Math.max(0, (h.mando?.plazas ?? 1) - (h.sequito?.length ?? 0) - (h.cesiones ?? []).filter((x) => x.aceptada).length);

/** La lista de prioridad con `id` movido a la posición `a` (la orden `priorizarSequito` quiere la lista entera). */
export function moverEnLista(ids: string[], id: string, a: number): string[] {
  const resto = ids.filter((x) => x !== id);
  resto.splice(Math.max(0, Math.min(a, resto.length)), 0, id);
  return resto;
}
