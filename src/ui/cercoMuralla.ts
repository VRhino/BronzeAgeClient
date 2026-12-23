// La muralla de una ciudad cercada, dibujada de lado a lado: tres sitios de brecha entre torres, con sus casas detrás.
import type { Brecha } from '../tiposDominio';

/** Cada sitio: entero, con la siguiente brecha a punto (`va`), abierto o en obra. */
type Sitio = '' | 'va' | 'si' | 'obra';

const TINTA = '#2a1608', X = [66, 208, 350], ARRIBA = 62, ABAJO = 118, ANCHO = 416;
/** La piedra y su sombra, por el nivel del recinto. */
const MATERIAL: Record<number, [string, string]> = { 1: ['#a8703e', '#7a4e26'], 2: ['#dccdae', '#a89a80'], 3: ['#e6dabd', '#a89a80'] };
const CASAS = [[8, 40, 34, 40], [48, 30, 30, 50], [84, 44, 34, 36], [150, 34, 32, 46], [188, 24, 40, 56], [234, 40, 30, 40], [300, 36, 34, 44], [340, 28, 28, 52], [372, 42, 30, 38]];

const caja = (x: number, y: number, w: number, h: number, color: string, extra = ''): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"${extra}/>`;
const forma = (d: string, color: string): string => `<path d="${d}" fill="${color}"/>`;
const linea = (d: string, color: string, ancho = 1.4): string => `<path d="${d}" stroke="${color}" stroke-width="${ancho}" fill="none"/>`;
const SIN_BORDE = ' stroke="none"';

function lienzo(x: number, h: number, piedra: string, junta: string): string {
  const cada = (n: number, hacer: (i: number) => string): string => Array.from({ length: Math.max(0, Math.floor((h - x) / n)) }, (_, i) => hacer(i)).join('');
  return `${caja(x, ARRIBA, h - x, ABAJO - ARRIBA, piedra)}${cada(14, (i) => caja(x + 2 + i * 14, ARRIBA - 9, 8, 10, piedra))}${linea(`M${x} ${ARRIBA + 16}H${h}M${x} ${ARRIBA + 34}H${h}`, junta)}
    ${cada(26, (i) => linea(`M${x + 12 + i * 26} ${ARRIBA}V${ARRIBA + 16}M${x + 24 + i * 26} ${ARRIBA + 16}V${ARRIBA + 34}M${x + 12 + i * 26} ${ARRIBA + 34}V${ABAJO}`, junta, 1.2))}${caja(x, ARRIBA, h - x, 4, '#fffbe8', ' fill-opacity=".35" stroke="none"')}`;
}

function sitio(a: number, s: Sitio, piedra: string, junta: string): string {
  if (s === 'va') return `<g stroke="${TINTA}" stroke-width="3" fill="none"><path d="M${a - 8} ${ARRIBA - 2}l7 14l-6 10l9 12l-5 14M${a + 1} ${ARRIBA + 12}l9 5M${a + 4} ${ARRIBA + 34}l9-4"/></g>`;
  if (!s) return '';
  const andamio = `M${a - 16} ${ARRIBA + 8}V${ABAJO}M${a + 16} ${ARRIBA + 8}V${ABAJO}M${a - 20} ${ARRIBA + 22}H${a + 20}`;
  return `${forma(`M${a - 25} ${ARRIBA - 9}L${a - 14} ${ARRIBA + 6}L${a - 20} ${ARRIBA + 20}L${a - 11} ${ARRIBA + 36}L${a - 16} ${ABAJO}H${a - 26}V${ARRIBA}Z`, piedra)}${forma(`M${a + 25} ${ARRIBA - 9}L${a + 13} ${ARRIBA + 8}L${a + 19} ${ARRIBA + 24}L${a + 10} ${ARRIBA + 38}L${a + 15} ${ABAJO}H${a + 26}V${ARRIBA}Z`, piedra)}
    ${s === 'obra' ? `${linea(andamio, TINTA, 5)}${linea(andamio, '#c98f52', 2.6)}${caja(a - 12, ABAJO - 22, 24, 22, piedra)}${linea(`M${a - 12} ${ABAJO - 11}H${a + 12}M${a} ${ABAJO - 22}V${ABAJO - 11}`, junta)}` : ''}
    ${forma(`M${a - 26} ${ABAJO + 5}L${a - 15} ${ABAJO - 9}L${a - 5} ${ABAJO - 3}L${a + 3} ${ABAJO - 12}L${a + 14} ${ABAJO - 4}L${a + 26} ${ABAJO + 5}Z`, piedra)}${linea(`M${a - 15} ${ABAJO - 9}L${a - 11} ${ABAJO + 4}M${a + 3} ${ABAJO - 12}L${a + 6} ${ABAJO + 4}`, junta)}`;
}

/** `siguiente`: ya se sabe cuándo se abre otra. `nivel`: el del recinto (de piedra si no se sabe). */
export function htmlMuralla(brechas: readonly Brecha[], siguiente: boolean, color: string, nivel = 2): string {
  const [piedra, junta] = MATERIAL[nivel] ?? MATERIAL[2]!, abiertas = brechas.length;
  const sitios = X.map((_, i): Sitio => (brechas[i] ? (brechas[i].cierraEn ? 'obra' : 'si') : siguiente && i === abiertas ? 'va' : ''));
  let muro = '', x = 0;
  sitios.forEach((s, i) => { if (s === 'si' || s === 'obra') { muro += lienzo(x, X[i]! - 24, piedra, junta); x = X[i]! + 24; } });
  const torre = (t: number): string => `${caja(t - 17, 40, 34, 82, piedra)}${caja(t + 5, 40, 12, 82, '#1d0d04', ' fill-opacity=".18" stroke="none"')}${[-21, -7, 7].map((d) => caja(t + d, 28, 13, 10, piedra)).join('')}${caja(t - 21, 37, 42, 7, piedra)}${caja(t - 3, 56, 6, 14, TINTA, SIN_BORDE)}`;
  const bandera = (t: number): string => `<path d="M${t} 30V4" stroke-width="4"/><path d="M${t} 5H${t + 20}L${t + 15} 11L${t + 20} 17H${t}Z" fill="${color}"/>`;
  return `<svg class="cerco-lienzo" viewBox="0 0 ${ANCHO} 132" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${caja(0, 0, ANCHO, 132, '#dcdfc9')}<g stroke="${TINTA}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
    ${CASAS.map(([cx, y, w, h], i) => `${caja(cx!, y!, w!, h!, i % 3 === 1 ? '#a8573a' : '#cdb78e')}${caja(cx!, y!, w!, 5, i % 3 === 1 ? '#c46a48' : '#e6d3aa', SIN_BORDE)}${caja(cx! + w! * 0.4, y! + 14, 6, 8, '#3a2010', SIN_BORDE)}`).join('')}
    ${forma(`M0 79H${ANCHO}V122H0Z`, '#d9bf87')}${linea(`M0 98H${ANCHO}M30 88H70M190 106H226M330 90H372`, '#a88a52', 1.6)}${bandera(137)}${bandera(279)}
    ${muro}${lienzo(x, ANCHO, piedra, junta)}${sitios.map((s, i) => sitio(X[i]!, s, piedra, junta)).join('')}${torre(-2)}${torre(137)}${torre(279)}${torre(418)}${forma(`M-4 121H420V136H-4Z`, '#b99a5a')}</g></svg>`;
}
