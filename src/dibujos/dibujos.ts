// Los dibujos de la interfaz: una hoja con un `<symbol id="d-…">` por dibujo (cómo se hace, en docs/Diseno_Interfaz.md). El color de la Facción es `--faccion`.
import hoja from './dibujos.svg?url';
import medidas from './medidas.json';

/** Mete la hoja en la página, una vez al arrancar: dentro del documento, los dibujos no parpadean al repintar. */
export async function cargarDibujos(): Promise<void> {
  const caja = document.createElement('div');
  caja.hidden = true;
  caja.innerHTML = await (await fetch(hoja)).text();
  document.body.append(caja);
}

/** Un dibujo de la hoja; su tamaño lo da el CSS de donde va. Los edificios son `e-<tipo>` y los recursos `r-<recurso>`, con los nombres del motor. `faccion`: el color de otra Facción que la de la pantalla. */
export const dibujo = (id: string, faccion = ''): string => `<svg class="dibujo"${faccion && ` style="--faccion:${faccion}"`} aria-hidden="true"><use href="#d-${id}"/></svg>`;

/** El ancho y el alto de un dibujo en la hoja. */
export const medidaDe = (id: string): [number, number] => (medidas as unknown as Record<string, [number, number]>)[id] ?? [1, 1];

/** Un dibujo de `alto` píxeles, con el ancho que le toca. */
export function dibujoA(id: string, alto: number, faccion = ''): string {
  const [ancho, suAlto] = medidaDe(id);
  return `<svg class="dibujo" style="width:${Math.round((ancho * alto) / suAlto)}px;height:${alto}px${faccion && `;--faccion:${faccion}`}" aria-hidden="true"><use href="#d-${id}"/></svg>`;
}

/** Una tropa (`t-<tropa>`) o un héroe (`h-<clase>`, `hy-` si eres tú, `hm-` si es mercenario), a la escala que pide `alto`: las lanzas sobresalen y los pies quedan a la misma altura. */
export function figura(id: string, alto: number): string {
  const [ancho, suAlto] = (medidas as unknown as Record<string, [number, number]>)[id] ?? [100, 100];
  const k = alto / (id.startsWith('t-') ? 104 : 124);
  return `<svg class="figura" width="${Math.round(ancho * k)}" height="${Math.round(suAlto * k)}" aria-hidden="true"><use href="#d-${id in medidas ? id : 'ejercito'}"/></svg>`;
}

/** El yacimiento de un recurso; los que no tienen el suyo, con el dibujo del recurso. */
export const dibujoDeNodo = (r: string): string => (['cobre', 'hierro', 'estano', 'oro', 'piedra'].includes(r) ? `n-${r}` : `r-${r}`);
