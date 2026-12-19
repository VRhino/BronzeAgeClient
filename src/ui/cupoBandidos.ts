/**
 * El cupo diario de botín de bandidos: las monedas se cobran siempre, pero los recursos (y los objetos) solo en las `completas` primeras
 * destrucciones de las últimas `ventanaHoras` del héroe (CAMPAMENTOS_BANDIDOS.rendimientos del motor, 8 en 24 h). Los del anillo de un campamento
 * de mercenarios dan solo monedas a quien ya tiene plaza y no gastan cupo (`botin_de_bandidos_para`).
 */
import { rendimientosBandidos } from '../apiCliente';
import { textoEnTiempoReal } from './estadoCliente';
import { marcasNivel } from './juegoVisual';

/** Cuántas de la ventana van gastadas y en cuántos minutos queda libre otra con botín entero (null si ninguna gastada). El motor solo poda la lista al destruir otra:
 * aquí se filtra a la ventana. */
export function cupoDeBandidos(destruidos: readonly number[], instante: number, r = rendimientosBandidos()): { usadas: number; completas: number; liberaEnMin: number | null } {
  const ventanaMs = r.ventanaHoras * 3_600_000;
  const dentro = destruidos.filter((t) => instante - t < ventanaMs).sort((a, b) => a - b);
  // Toda destrucción cuenta en la ventana, también las que ya solo dieron monedas: el botín vuelve cuando quedan menos de `completas`.
  const libera = dentro.length === 0 ? null : dentro[Math.max(0, dentro.length - r.completas)]!;
  return { usadas: Math.min(dentro.length, r.completas), completas: r.completas, liberaEnMin: libera === null ? null : Math.max(1, Math.ceil((libera + ventanaMs - instante) / 60_000)) };
}

/** La fila «Botín de hoy» de la ficha de un campamento: rombos gastados de las completas y cuándo vuelve el botín. `soloMonedas`: anillo con plaza. */
export function htmlCupoBandidos(destruidos: readonly number[], instante: number, soloMonedas: boolean): string {
  if (soloMonedas) return '<div class="dato-largo cupo-bandidos"><span>Botín</span><strong>Solo monedas</strong><small>Es de los novatos sin plaza: no gasta tu cupo.</small></div>';
  const { usadas, completas, liberaEnMin } = cupoDeBandidos(destruidos, instante);
  const lleno = usadas >= completas;
  const en = (min: number): string => textoEnTiempoReal(min * 60_000).replace(/ /g, '\u00a0');
  const pie = liberaEnMin === null ? `${completas} al día con botín entero.`
    : lleno ? `Solo monedas. Botín de nuevo en ${en(liberaEnMin)}.`
      : `Quedan ${completas - usadas}. Otro más en ${en(liberaEnMin)}.`;
  return `<div class="dato-largo cupo-bandidos${lleno ? ' lleno' : ''}"><span>Botín de hoy</span>${marcasNivel(usadas, completas)}<strong>${usadas} de ${completas}</strong><small>${pie}</small></div>`;
}
