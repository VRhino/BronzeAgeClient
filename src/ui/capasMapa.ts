// La ventana «Vista» del mundo: los yacimientos, la fertilidad del suelo y hasta dónde se carga el mundo. Lo puesto se recuerda (`mundo/capasDelMapa.ts`). La fertilidad va por
// cultivo (cada uno tiene su tierra buena): solo los que tu Facción ya desbloqueó, y uno a la vez. Las capas del mapa grande, en `mapa/capas.ts`.
import { capasDelMapa, colorDeFertilidad, cultivoDeLaCapa, distanciaDeCarga, fijarCapa, fijarCultivoDeLaCapa, fijarDistanciaDeCarga } from '../mundo/capasDelMapa';
import type { Cultivo } from '../mundo/fertilidad';
import { DISTANCIA_CARGA } from '../mundo3d/config';
import { dibujo } from '../dibujos/dibujos';
import { banda, cabecera, cinta } from './piezas';

/** Cómo se nombra cada cultivo en la leyenda, con el icono de lo que da. */
export const NOMBRE_DE_CULTIVO: Record<Cultivo, { nombre: string; de: string; da: string }> = {
  trigo: { nombre: 'Trigo', de: 'del trigo', da: 'trigo' },
  vid: { nombre: 'Vid', de: 'de la vid', da: 'uva' },
  oliva: { nombre: 'Olivo', de: 'del olivo', da: 'aceituna' },
  cebada: { nombre: 'Cebada', de: 'de la cebada', da: 'cebada' },
  sesamo: { nombre: 'Sésamo', de: 'del sésamo', da: 'sesamo' },
  // la ganadera no tiene capa propia (mira la del trigo) y no sale como casilla: `cultivosDesbloqueados` la deja fuera
  ganado: { nombre: 'Ganado', de: 'del trigo', da: 'piel' },
};

/** El cultivo que pinta la capa: el elegido si está entre los que se pueden ver; si no (una partida nueva, una Facción que aún no llega), el
 * primero de ellos (el trigo). */
export function cultivoVisible(cultivos: readonly Cultivo[]): Cultivo {
  const elegido = cultivoDeLaCapa();
  return cultivos.includes(elegido) ? elegido : cultivos[0] ?? 'trigo';
}

/** La rampa de la fertilidad como degradado CSS, con el corte de la aldea donde salta el color. */
export function degradadoFertilidad(minima: number): string {
  const pasos = [0, minima - 0.001, minima, minima + 0.3, Math.min(1, minima + 0.6), 1];
  const rgb = (f: number) => { const [r, g, b] = colorDeFertilidad(Math.max(0, f), minima); return `rgb(${r}, ${g}, ${b})`; };
  return `linear-gradient(90deg, ${pasos.map((f) => `${rgb(f)} ${(Math.max(0, f) * 100).toFixed(1)}%`).join(', ')})`;
}

const DISTANCIAS: [number, string, string][] = [[DISTANCIA_CARGA.min, 'Cerca', 'Va más ligero'], [DISTANCIA_CARGA.porDefecto, 'Media', 'Lo normal'], [DISTANCIA_CARGA.max, 'Lejos', 'Pide mejor equipo']];

const distanciaPuesta = (): number => { const carga = distanciaDeCarga(); return DISTANCIAS.reduce((m, x, i) => (Math.abs(x[0] - carga) < Math.abs(DISTANCIAS[m]![0] - carga) ? i : m), 0); };
/** La distancia puesta, por su nombre, y la que le sigue, para los ajustes de tu base. */
export const nombreDeDistancia = (): string => DISTANCIAS[distanciaPuesta()]![1];
export const pasarDeDistancia = (): void => fijarDistanciaDeCarga(DISTANCIAS[(distanciaPuesta() + 1) % DISTANCIAS.length]![0]);

/** La ventana «Vista» del mundo: qué se ve en el suelo y hasta dónde se dibuja el mundo. */
export function htmlVista(minimaAldea: number, cultivos: readonly Cultivo[]): string {
  const c = capasDelMapa(), visible = cultivoVisible(cultivos), cual = DISTANCIAS[distanciaPuesta()]![0];
  const pieza = (atributo: string, puesta: boolean, id: string, texto: string): string => `<button type="button" ${atributo} aria-pressed="${puesta}">${dibujo(id)}<span>${texto}</span></button>`;
  return `${cabecera('Vista', 'data-panel-cerrar', 'relieve')}${banda}<div class="losa-cuerpo">${cinta('Qué se ve en el suelo')}
    <div class="mu-piezas">${pieza('data-ver="nombresDeNodos"', c.nombresDeNodos, 'n-cobre', 'Yacimientos')}${cultivos.map((x) => pieza(`data-ver-cultivo="${x}"`, c.fertilidad && x === visible, x === 'trigo' ? 'fertil' : `r-${NOMBRE_DE_CULTIVO[x].da}`, `Fertilidad ${NOMBRE_DE_CULTIVO[x].de}`)).join('')}</div>
    ${c.fertilidad ? `<div class="mu-leyenda"><span style="background:${degradadoFertilidad(minimaAldea)}"></span><small>Yerma</small><small>Cabe una aldea</small><small>Fértil</small></div>` : ''}
    ${cinta('Hasta dónde se dibuja el mundo')}
    <div class="mu-elige" role="radiogroup" aria-label="Distancia">${DISTANCIAS.map(([u, n, d]) => `<button type="button" role="radio" data-distancia="${u}" aria-checked="${u === cual}">${dibujo('relieve')}<b>${n}</b><span>${d}</span></button>`).join('')}</div></div>${banda}`;
}

export function cablearVista(raiz: HTMLElement, cultivos: readonly Cultivo[], alCambiar: () => void): void {
  const cada = (selector: string, hacer: (b: HTMLElement) => void): void => raiz.querySelectorAll<HTMLElement>(selector).forEach((b) => b.addEventListener('click', () => { hacer(b); alCambiar(); }));
  cada('[data-ver]', () => fijarCapa('nombresDeNodos', !capasDelMapa().nombresDeNodos));
  cada('[data-ver-cultivo]', (b) => {
    const x = b.dataset.verCultivo as Cultivo, quita = capasDelMapa().fertilidad && cultivoVisible(cultivos) === x;
    if (!quita) fijarCultivoDeLaCapa(x);
    fijarCapa('fertilidad', !quita);
  });
  cada('[data-distancia]', (b) => fijarDistanciaDeCarga(Number(b.dataset.distancia)));
}
