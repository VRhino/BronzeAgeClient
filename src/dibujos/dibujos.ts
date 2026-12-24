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

/** Un dibujo en un hueco de `lado` píxeles: lo que es más ancho que alto se encoge hasta caber. */
export function dibujoEn(id: string, lado: number, faccion = ''): string {
  const [ancho, alto] = medidaDe(id);
  return dibujoA(id, lado * Math.min(1, (1.12 * alto) / ancho), faccion);
}

/** Una tropa (`t-<tropa>`) o un héroe (`h-<clase>`, `hy-` si eres tú, `hm-` si es mercenario), a la escala que pide `alto`: las lanzas sobresalen y los pies quedan a la misma altura. */
export function figura(id: string, alto: number, faccion = ''): string {
  const [ancho, suAlto] = (medidas as unknown as Record<string, [number, number]>)[id] ?? [100, 100];
  const k = alto / (id.startsWith('t-') ? 104 : 124);
  return `<svg class="figura" width="${Math.round(ancho * k)}" height="${Math.round(suAlto * k)}"${faccion && ` style="--faccion:${faccion}"`} aria-hidden="true"><use href="#d-${id in medidas ? id : 'ejercito'}"/></svg>`;
}

/** Dónde van los bultos en cada caja: cuántos, el paso entre ellos, el primero, a qué altura y su alto. */
const BULTOS: Record<string, readonly [number, number, number, number, number]> = { basico: [3, 23, -27, -38, 33], reforzado: [4, 24, -41, -40, 36] };

/** Una carreta con su animal y, dentro, los recursos que carga. `escala`: 1, unos 236 px de ancho con animal. */
export function carreta(tipo: string, animal: string | undefined, carga: string[], escala: number, faccion = ''): string {
  const id = `car-${tipo}${animal ? `-${animal}` : ''}`, [x0, y0, ancho, alto] = (medidas as unknown as Record<string, number[]>)[id]!, [n, paso, desde, suelo, h] = BULTOS[tipo]!;
  const bultos = carga.length ? Array.from({ length: n }, (_, i) => { const x = desde + i * paso, y = suelo - (i % 2) * 5; return `<use href="#d-r-${carga[i % carga.length]}" x="${x - h}" y="${y - h}" width="${2 * h}" height="${h}" transform="rotate(${i % 2 ? 5 : -4} ${x} ${y})"/>`; }).join('') : '';
  return `<svg class="figura" viewBox="${x0} ${y0} ${ancho} ${alto}" width="${Math.round(ancho! * escala)}" height="${Math.round(alto! * escala)}"${faccion && ` style="--faccion:${faccion}"`} stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><use href="#d-${id}-t"/>${bultos}<use href="#d-${id}-d"/></svg>`;
}

/** Una ciudad de ese nivel; `arrasada`, en llamas: el motor no deja ninguna por encima del III. */
export const ciudadDeNivel = (nivel: number, arrasada = false): string => `${arrasada ? 'arrasada' : 'ciudad'}${Math.max(1, Math.min(arrasada ? 3 : 5, nivel))}`;

/** El yacimiento de un recurso; los que no tienen el suyo, con el dibujo del recurso. */
export const dibujoDeNodo = (r: string): string => (['cobre', 'hierro', 'estano', 'oro', 'piedra'].includes(r) ? `n-${r}` : `r-${r}`);
