// Las capas del mapa (Víctor, 2026-11-03). En el mundo, la ventana «Vista»: los yacimientos, la fertilidad del suelo y hasta dónde se carga el mundo. En el modo mapa, un botón
// encima del zoom: los nombres, la fertilidad y las parcelas de bosque, cada una con su leyenda. Lo puesto se recuerda
// (`mundo/capasDelMapa.ts`). La fertilidad va por cultivo (0.190.0: cada cultivo tiene su tierra buena): desde 0.192.0 (Víctor, 2026-11-10) una
// casilla por cada cultivo que tu Facción ya desbloqueó, y solo esos; se enciende una a la vez (es una sola capa pintada) con una leyenda común.
import { capasDelMapa, colorDeFertilidad, cultivoDeLaCapa, distanciaDeCarga, fijarCapa, fijarCultivoDeLaCapa, fijarDistanciaDeCarga, type CapasDelMapa } from '../mundo/capasDelMapa';
import { esCultivo, type Cultivo } from '../mundo/fertilidad';
import { DISTANCIA_CARGA } from '../mundo3d/config';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_ICONO } from '../paletas';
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

/** Las casillas de fertilidad, una por cultivo visible; marcada la del cultivo que se pinta si la capa está puesta. */
function htmlCasillasDeFertilidad(cultivos: readonly Cultivo[]): string {
  const puesta = capasDelMapa().fertilidad, visible = cultivoVisible(cultivos);
  return cultivos.map((x) => `<label class="mapa-capas-fila"><input type="checkbox" data-capa-fertilidad="${x}"${puesta && x === visible ? ' checked' : ''}><span><span class="mapa-capas-fila-icono" aria-hidden="true">${RECURSO_ICONO[NOMBRE_DE_CULTIVO[x].da] ?? '🌾'}</span>Fertilidad ${NOMBRE_DE_CULTIVO[x].de}</span></label>`).join('');
}

const ICONO = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
  <path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="m2.5 12 9.5 5 9.5-5"/><path d="m2.5 16 9.5 5 9.5-5"/></svg>`;

const fila = (capa: keyof CapasDelMapa, texto: string, puesta: boolean): string =>
  `<label class="mapa-capas-fila"><input type="checkbox" data-capa="${capa}"${puesta ? ' checked' : ''}><span>${texto}</span></label>`;

/** La rampa de la fertilidad como degradado CSS, con el corte de la aldea donde salta el color. */
function degradadoFertilidad(minima: number): string {
  const pasos = [0, minima - 0.001, minima, minima + 0.3, Math.min(1, minima + 0.6), 1];
  const rgb = (f: number) => { const [r, g, b] = colorDeFertilidad(Math.max(0, f), minima); return `rgb(${r}, ${g}, ${b})`; };
  return `linear-gradient(90deg, ${pasos.map((f) => `${rgb(f)} ${(Math.max(0, f) * 100).toFixed(1)}%`).join(', ')})`;
}

/** El botón y su lista. `minimaAldea`, dónde va el corte de la aldea en la leyenda; `cultivos`, los que
 * tu Facción ya desbloqueó (`cultivosDesbloqueados`, ui/pueblos.ts): uno por casilla, y los demás no salen. */
export function htmlCapas(minimaAldea = 0.3, cultivos: readonly Cultivo[] = ['trigo']): string {
  const c = capasDelMapa();
  const decimal = (x: number) => x.toFixed(1).replace('.', ',');
  const fertilidad = `<div class="mapa-capas-fertilidad" data-capas-fertilidad role="group" aria-label="Fertilidad del suelo por cultivo">${htmlCasillasDeFertilidad(cultivos)}</div>
      <div class="mapa-capas-leyenda" data-leyenda="fertilidad"${c.fertilidad ? '' : ' hidden'}>
        <span class="mapa-capas-rampa" style="background:${degradadoFertilidad(minimaAldea)}"><i style="left:${(minimaAldea * 100).toFixed(1)}%"></i></span>
        <span class="mapa-capas-extremos"><span>Yerma</span><span>Aldea desde ${decimal(minimaAldea)}</span><span>Fértil</span></span>
      </div>`;
  return `<div class="mapa-capas">
    <button type="button" class="mapa-capas-boton" aria-expanded="false" aria-label="Capas del mapa" title="Capas del mapa">${ICONO}</button>
    <div class="mapa-capas-lista" hidden>
      <span class="faction-kicker">Capas</span>
      ${fila('nombresDeNodos', 'Nombres de los nodos', c.nombresDeNodos)}
      ${fertilidad}
      ${fila('parcelas', 'Parcelas de bosque', c.parcelas)}
      <div class="mapa-capas-leyenda" data-leyenda="parcelas"${c.parcelas ? '' : ' hidden'}>
        <span class="mapa-capas-muestra"><i style="--c:rgb(96, 200, 84)"></i>Libre: cabe una Leñera</span>
        <span class="mapa-capas-muestra"><i style="--c:rgb(222, 170, 82)"></i>Con Leñera</span>
        <span class="mapa-capas-muestra"><i style="--c:rgb(196, 92, 74)"></i>En zona de otra Facción</span>
        <span class="mapa-capas-nota">Más llena cuanto más densa: más madera.</span>
      </div>
      <p class="mapa-capas-nota">Solo sobre lo que has explorado.</p>
    </div>
  </div>`;
}

/** Abre y cierra la lista (un clic fuera de ella la cierra) y avisa cada vez que se marca o desmarca una capa.
 * `cultivos`, los que se pueden ver ahora: al abrir la lista se rehacen sus casillas (la Facción pudo llegar a otro nivel desde que se pintó). */
export function cablearCapas(raiz: HTMLElement, alCambiar: () => void, cultivos?: () => readonly Cultivo[]): void {
  const caja = raiz.querySelector<HTMLElement>(':scope > .mapa-capas');
  const boton = caja?.querySelector<HTMLButtonElement>('.mapa-capas-boton');
  const lista = caja?.querySelector<HTMLElement>('.mapa-capas-lista');
  if (!caja || !boton || !lista) return;
  const fertilidad = lista.querySelector<HTMLElement>('[data-capas-fertilidad]');
  const abrir = (si: boolean) => {
    if (si && cultivos && fertilidad) fertilidad.innerHTML = htmlCasillasDeFertilidad(cultivos());
    lista.hidden = !si; boton.setAttribute('aria-expanded', String(si)); boton.classList.toggle('activo', si);
  };
  boton.addEventListener('click', () => abrir(lista.hidden));
  raiz.addEventListener('pointerdown', (ev) => { if (!lista.hidden && !caja.contains(ev.target as Node)) abrir(false); });
  lista.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { abrir(false); boton.focus(); } });
  lista.querySelectorAll<HTMLInputElement>('[data-capa]').forEach((casilla) => casilla.addEventListener('change', () => {
    const capa = casilla.dataset.capa as keyof CapasDelMapa;
    fijarCapa(capa, casilla.checked);
    const leyenda = lista.querySelector<HTMLElement>(`[data-leyenda="${capa}"]`);
    if (leyenda) leyenda.hidden = !casilla.checked;
    alCambiar();
  }));
  // una casilla por cultivo, y una sola puesta: marcar una quita la de antes y pinta ese cultivo; desmarcarla quita la capa
  fertilidad?.addEventListener('change', (ev) => {
    const casilla = ev.target instanceof HTMLInputElement ? ev.target : null;
    const x = casilla?.dataset.capaFertilidad;
    if (!casilla || !esCultivo(x)) return;
    if (casilla.checked) {
      fijarCultivoDeLaCapa(x);
      fertilidad.querySelectorAll<HTMLInputElement>('[data-capa-fertilidad]').forEach((o) => { if (o !== casilla) o.checked = false; });
    }
    fijarCapa('fertilidad', casilla.checked);
    const leyenda = lista.querySelector<HTMLElement>('[data-leyenda="fertilidad"]');
    if (leyenda) leyenda.hidden = !casilla.checked;
    alCambiar();
  });
}

const DISTANCIAS: [number, string, string][] = [[DISTANCIA_CARGA.min, 'Cerca', 'Va más ligero'], [DISTANCIA_CARGA.porDefecto, 'Media', 'Lo normal'], [DISTANCIA_CARGA.max, 'Lejos', 'Pide mejor equipo']];

/** La ventana «Vista» del mundo: qué se ve en el suelo y hasta dónde se dibuja el mundo. */
export function htmlVista(minimaAldea: number, cultivos: readonly Cultivo[]): string {
  const c = capasDelMapa(), visible = cultivoVisible(cultivos), carga = distanciaDeCarga();
  const cual = DISTANCIAS.reduce((m, x) => (Math.abs(x[0] - carga) < Math.abs(m[0] - carga) ? x : m))[0];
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
