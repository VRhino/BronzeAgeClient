// El estandarte de cada bloque en el campo (maqueta de Víctor, 2026-12-14): arriba la moral (verde firme, ámbar si vacila, roja si huye),
// debajo la barra del color de su tier y el paño, oscuro, del color de quién lo lleva (tú, tus mercenarios, aliados, enemigo) con el icono de su
// tropa. Los tuyos con borde de oro (los únicos que se eligen) y el elegido con uno blanco más grueso. Se dibuja en un lienzo que lleva un sprite.
import { iconoTropa } from '../ui/iconosTropa';
import { rarezaDeTropa } from '../ui/tropaConColor';

export const ANCHO = 64, ALTO = 96;
const TIER: Record<string, string> = { 'r-comun': '#8f897b', 'r-pocoComun': '#7fc27a', 'r-rara': '#6fa8e6', 'r-epica': '#b98ae6', 'r-legendaria': '#e6a64a' };
/** Quién lleva el bloque: tú, un mercenario tuyo, un aliado o el enemigo (el color de sus tropas y de su paño). */
export type Relacion = 'tuyo' | 'mercenario' | 'aliado' | 'enemigo';
// oscuros, para que el icono claro contraste (Víctor, 2026-12-14)
const PANO: Record<Relacion, [string, string]> = { tuyo: ['#9a760c', '#4a3806'], mercenario: ['#356e26', '#14300e'], aliado: ['#26468a', '#0e1e46'], enemigo: ['#86281a', '#3c0c06'] };

/** El icono de cada tropa como imagen para el lienzo (se carga una vez; mientras no llega, el paño va sin icono). */
const iconos = new Map<string, HTMLImageElement>();
function icono(tropaId: string): HTMLImageElement {
  let img = iconos.get(tropaId);
  if (!img) {
    const svg = iconoTropa(tropaId, 64).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor', '#f6e2b0').replace(/var\(--relleno[^)]*\)\)?/g, 'rgba(246,226,176,0.25)');
    img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    iconos.set(tropaId, img);
  }
  return img;
}

export interface DeEstandarte { tropaId: string; relacion: Relacion; tuyo: boolean; elegido: boolean; moral: number; estado: string }

/** La clave de lo que se ve: si no cambia, no se redibuja (incluye si el icono y el catálogo, que da el tier, ya cargaron). */
export const claveDe = (e: DeEstandarte): string => `${e.tropaId} ${rarezaDeTropa(e.tropaId)} ${e.relacion} ${e.tuyo} ${e.elegido} ${Math.round(e.moral)} ${e.estado} ${icono(e.tropaId).complete}`;

export function dibujarEstandarte(lienzo: HTMLCanvasElement, e: DeEstandarte): void {
  const g = lienzo.getContext('2d')!;
  g.clearRect(0, 0, ANCHO, ALTO);
  // arriba del todo, la moral (Víctor, 2026-12-14: encima del estandarte, no debajo)
  g.fillStyle = '#000c';
  g.fillRect(8, 0, 48, 8);
  g.fillStyle = e.estado === 'desbandada' ? '#d33' : e.estado === 'vacilante' ? '#ec3' : '#4c4';
  g.fillRect(9, 1, Math.round((46 * e.moral) / 100), 6);
  // el asta
  g.fillStyle = '#8a6430';
  g.fillRect(31, 68, 3, ALTO - 68);
  // la barra del tier, con un filo oscuro
  g.fillStyle = '#2a1c10';
  g.fillRect(6, 10, 52, 9);
  g.fillStyle = TIER[rarezaDeTropa(e.tropaId)] ?? TIER['r-comun']!;
  g.fillRect(8, 12, 48, 5);
  // el paño, con la punta abajo; el que huye, apagado
  const [arriba, abajo] = PANO[e.relacion], grad = g.createLinearGradient(0, 19, 0, 66);
  grad.addColorStop(0, arriba);
  grad.addColorStop(1, abajo);
  g.beginPath();
  g.moveTo(10, 19);
  g.lineTo(54, 19);
  g.lineTo(54, 58);
  g.lineTo(32, 68);
  g.lineTo(10, 58);
  g.closePath();
  g.globalAlpha = e.estado === 'desbandada' ? 0.55 : 1;
  g.fillStyle = grad;
  g.fill();
  g.globalAlpha = 1;
  if (e.tuyo) {
    g.lineWidth = e.elegido ? 4 : 2;
    g.strokeStyle = e.elegido ? '#ffffff' : '#e0b46a';
    g.stroke();
  }
  const img = icono(e.tropaId);
  if (img.complete && img.naturalWidth) g.drawImage(img, 16, 23, 32, 32);
}
