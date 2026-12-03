// Lo que el cliente adelanta de «lo que decides» de un mercenario (§3.7, §8.3, §8.6) para enseñar solo lo que se puede hacer. Aparte de
// `mercenarioDecide.ts` para que las pruebas lo lean sin cargar el cliente de red. Quien decide sigue siendo el motor.
import type { ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario, EleccionPieza } from '../tiposDominio';

/** La elección de pieza que tienes pendiente para ese mercenario (sobrevive al contrato). */
export const eleccionPendiente = (p: ProyeccionJugador, mercenarioId: string): EleccionPieza | undefined =>
  (p.heroe.eleccionesPieza ?? []).find((x) => x.mercenarioId === mercenarioId && x.venceEn > p.instante);

/** ¿Mandas tú a ese mercenario? Su comandante (personal y cedido) o, en un contrato de plaza, quien lo firmó. */
export const mandasTu = (p: ProyeccionJugador, c: ContratoMercenario): boolean => (c.comandanteId ?? c.firmadoPorId) === p.heroeId;

/** Qué hay que decidir ahora: la pieza, los puntos (si mandas tú) y los premios con tropas que elegir. */
export function loQueDecides(p: ProyeccionJugador, mercenarioId: string, c?: ContratoMercenario): { pieza: EleccionPieza | undefined; puntos: number; premios: number; tropas: string[] } {
  const manda = !!c && mandasTu(p, c);
  return {
    pieza: eleccionPendiente(p, mercenarioId),
    puntos: manda ? c.puntosPorRepartir ?? 0 : 0,
    premios: manda && c.tropasDePremio?.length ? c.premios ?? 0 : 0,
    tropas: manda ? c.tropasDePremio ?? [] : [],
  };
}

/** ¿Hay algo que decidir? Para el aviso de la pestaña o para no pintar un contenedor vacío. */
export function tieneQueDecidir(p: ProyeccionJugador, mercenarioId: string, c?: ContratoMercenario): boolean {
  const d = loQueDecides(p, mercenarioId, c);
  return !!d.pieza || d.puntos > 0 || d.premios > 0;
}
