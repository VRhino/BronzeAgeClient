/**
 * El cupo diario de botín de bandidos: las monedas se cobran siempre, pero los recursos (y los objetos) solo en las `completas` primeras
 * destrucciones de las últimas `ventanaHoras` del héroe (CAMPAMENTOS_BANDIDOS.rendimientos del motor, 8 en 24 h). Los del anillo de un campamento
 * de mercenarios dan solo monedas a quien ya tiene plaza y no gastan cupo (`botin_de_bandidos_para`).
 */
import { rendimientosBandidos } from '../apiCliente';
import { textoEnTiempoReal } from './estadoCliente';
import { letrero } from './piezas';

/** Cuántas de la ventana van gastadas y en cuántos minutos queda libre otra con botín entero (null si ninguna gastada). El motor solo poda la lista al destruir otra:
 * aquí se filtra a la ventana. */
export function cupoDeBandidos(destruidos: readonly number[], instante: number, r = rendimientosBandidos()): { usadas: number; completas: number; liberaEnMin: number | null } {
  const ventanaMs = r.ventanaHoras * 3_600_000;
  const dentro = destruidos.filter((t) => instante - t < ventanaMs).sort((a, b) => a - b);
  // Toda destrucción cuenta en la ventana, también las que ya solo dieron monedas: el botín vuelve cuando quedan menos de `completas`.
  const libera = dentro.length === 0 ? null : dentro[Math.max(0, dentro.length - r.completas)]!;
  return { usadas: Math.min(dentro.length, r.completas), completas: r.completas, liberaEnMin: libera === null ? null : Math.max(1, Math.ceil((libera + ventanaMs - instante) / 60_000)) };
}

/** Las bolitas de los campamentos que hoy aún dan el botín entero, y cuándo vuelve. `soloMonedas`: anillo con plaza. */
export function htmlCupoBandidos(destruidos: readonly number[], instante: number, soloMonedas: boolean): string {
  if (soloMonedas) return '<p>Lo demás es para quien aún no tiene ciudad: no gasta tu cupo.</p>';
  const { usadas, completas, liberaEnMin } = cupoDeBandidos(destruidos, instante), quedan = completas - usadas, vuelve = liberaEnMin === null ? '' : textoEnTiempoReal(liberaEnMin * 60_000);
  return `<div class="mu-cupo" tabindex="0"${letrero('Botín entero', [`Los ${completas} primeros de cada día dan todo. Después, solo monedas.`, vuelve && quedan > 0 ? `Otro más en ${vuelve}.` : ''])}>
    <span>${Array.from({ length: completas }, (_, i) => `<i${i < usadas ? '' : ' class="si"'}></i>`).join('')}</span>${quedan > 0 ? `Botín entero: ${quedan} más hoy` : `Hoy ya solo monedas. Botín entero en ${vuelve}`}</div>`;
}
