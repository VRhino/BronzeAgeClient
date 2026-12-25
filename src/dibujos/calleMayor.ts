// La ciudad vista desde arriba, con el norte arriba: su muralla, los barrios y la calle mayor de puerta a puerta.
import type { EjeDeCalle } from '../ui/sitioDeFundacion';

const CASAS = [[-14, -9], [-14, 1], [-8, -14], [-8, 7], [9, -15], [9, -5], [14, 3], [8, 9]] as const;

export function calleMayor(eje: EjeDeCalle): string {
  const puerta = (y: number): string => `<path d="M-7 ${y - 3.5}h3.4v7H-7ZM3.6 ${y - 3.5}H7v7H3.6Z" fill="#dcb877"/>`;
  return `<svg class="dibujo" viewBox="-26 -26 52 52" stroke="#1a1008" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><g${eje === 'este_oeste' ? ' transform="rotate(90)"' : ''}>
    <path d="M-8-21H8L21-9V9L8 21H-8L-21 9V-9Z" fill="#a9b566" stroke-width="5.4"/><path d="M-8-21H8L21-9V9L8 21H-8L-21 9V-9Z" fill="none" stroke="#c08a52" stroke-width="2.6"/>
    ${CASAS.map(([x, y]) => `<path d="M${x - 3} ${y - 2.4}h6v5h-6Z" fill="#e3c28b" stroke-width="1"/>`).join('')}
    <path d="M-3.2-25.2H3.2V25.2H-3.2Z" fill="#ffe08a"/><path d="M-6-5H6V5H-6Z" fill="#c8502e"/>${puerta(-21)}${puerta(21)}</g></svg>`;
}
