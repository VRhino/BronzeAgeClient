// La columna del mantenimiento: un tambor en pie por cada diez puntos; los que faltan, a trazos en su sitio y caídos alrededor.
const ROJO = '#c04a33';
const forma = (d: string, relleno: string): string => `<path d="${d}" fill="${relleno}"/>`;
const raya = (d: string, color: string, grueso: number): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${grueso}"/>`;
const CAIDOS = [[-74, 6, -18], [72, 4, 24], [-98, 9, 40], [98, 10, -30]];

export function columna(enPie: number): string {
  const tambores = Array.from({ length: 10 }, (_, i) => {
    const y = -10 - i * 19, a = 31 + i * 1.5, b = a + 1.5, d = `M${-a} ${y}L${-b} ${y - 19}H${b}L${a} ${y}Z`;
    return i < enPie ? `${forma(d, ROJO)}<path d="M${a * 0.35} ${y}L${b * 0.35} ${y - 19}H${b}L${a} ${y}Z" fill="#1d0d04" fill-opacity=".22" stroke="none"/>${raya(`M${-a * 0.62} ${y - 3}V${y - 16}`, '#dc9b8f', 2.5)}`
      : `<path d="${d}" fill="#5a241211" stroke="#5a2412" stroke-width="1.6" stroke-dasharray="4 4"/>`;
  }).join('');
  const remate = enPie > 9 ? forma('M-48-200Q-54-214-44-218H44Q54-214 48-200Z', '#33261c') + forma('M-54-218H54V-234H-54Z', '#e9dcc0') + raya('M-48-226H48', '#c8372b', 4)
    : CAIDOS.slice(0, Math.ceil((10 - enPie) / 2.5)).map(([x, y, giro]) => `<g transform="translate(${x} ${y}) rotate(${giro})">${forma('M-17-9L-18 9H18L17-9Z', '#a33f2b')}<ellipse cy="-9" rx="17" ry="5" fill="#cd6e5c"/></g>`).join('');
  return `<svg viewBox="-125 -240 250 262" stroke="#1a1008" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${forma('M-52 0H52V13H-52Z', '#e9dcc0')}${forma('M-44-10H44V0H-44Z', '#cbbfa8')}${tambores}${remate}</svg>`;
}
