// Qué campamentos de bandidos se pintan en el mapa. El que está en una batalla no: en su sitio se ve la batalla, y un clic allí la abre a ella
// y no al campamento, que ya no se puede atacar (Víctor, 2026-12-14: «debería cambiar la miniatura del campamento por el de batalla»).
import type { ProyeccionJugador } from '../apiCliente';

/** Los campamentos de bandidos a la vista que no están en una batalla. */
export function bandidosEnElMapa(p: Pick<ProyeccionJugador, 'campamentosBandidos' | 'batallas'>): ProyeccionJugador['campamentosBandidos'] {
  const enBatalla = new Set((p.batallas ?? []).map((b) => b.bloqueoCampamentoId));
  return (p.campamentosBandidos ?? []).filter((c) => !enBatalla.has(c.id));
}
