// La soga del Orden: tiran a la izquierda los que restan y a la derecha los que suman, cuatro en el lado que más pesa y en el otro los que le tocan. En la cinta del medio, el número.
const CENTRO = 250, CUERDA = -36, SEPARACION = 87, PASO = 37;
const uso = (id: string): string => `<use href="#d-soga-${id}"/>`;
const linea = (d: string, color: string, grueso: number, mas = ''): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${grueso}"${mas}/>`;

/** `resta` y `suma` son los puntos de cada lado, sin signo; `numero`, a lo que llega el Orden. */
export function soga(resta: number, suma: number, numero: number): string {
  const tiran = (n: number): number => (n ? Math.max(1, Math.round((n / Math.max(resta, suma)) * 4)) : 0), x = CENTRO + ((suma - resta) / Math.max(1, suma + resta)) * 38;
  const cuadrilla = (lado: 'm' | 'b', n: number, gana: boolean, s: 1 | -1): [string, string][] => Array.from({ length: n }, (_, i) => {
    const quien = n - 1 - i, estado = gana ? 'g' : 'p', en = (dentro: string): string => `<g transform="translate(${(x + s * (SEPARACION + quien * PASO)).toFixed(1)} 0) scale(${-s} 1)">${dentro}</g>`;
    return [en(uso(`${lado}${quien}${estado}`)), en(uso(`manos-${estado}`))];
  });
  const gente = [...cuadrilla('m', tiran(resta), resta >= suma, -1), ...cuadrilla('b', tiran(suma), suma > resta, 1)];
  const cabo = (s: 1 | -1): string => (x + s * (SEPARACION + (tiran(s < 0 ? resta : suma) - 1) * PASO + 26)).toFixed(1), cuerda = `M${cabo(-1)} ${CUERDA}H${cabo(1)}`;
  const cifra = `${Math.abs(Math.round(numero))}`, medio = 12 + cifra.length * 6;
  return `<svg viewBox="-16 -96 532 116" stroke="#1a1008" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><ellipse cx="250" cy="3" rx="246" ry="11" fill="#c99a55" stroke="none"/>${linea('M250-4V10', '#7a4a24', 5)}
    ${gente.map(([cuerpo]) => cuerpo).join('')}${linea(cuerda, '#1a1008', 7)}${linea(cuerda, '#e3c07a', 3.6)}${linea(cuerda, '#8a5f2e', 3.6, ' stroke-dasharray="1.2 5" stroke-linecap="butt"')}${gente.map(([, manos]) => manos).join('')}
    <path d="M${x - medio} ${CUERDA - 7}H${x + medio}V${CUERDA + 38}L${x} ${CUERDA + 30}L${x - medio} ${CUERDA + 38}Z" fill="#fff0c4"/>${linea(`M${x - medio} ${CUERDA}H${x + medio}`, '#b98235', 5)}<text class="vp-num" x="${x}" y="${CUERDA + 23}" fill="${numero < 0 ? '#b3200f' : '#2f6b1c'}" text-anchor="middle">${cifra}</text></svg>`;
}
