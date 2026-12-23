// Los dibujos de la interfaz: una hoja con un `<symbol id="d-…">` por dibujo (cómo se hace, en docs/Diseno_Interfaz.md). El color de la Facción es `--faccion`.
import hoja from './dibujos.svg?url';

/** Mete la hoja en la página, una vez al arrancar: dentro del documento, los dibujos no parpadean al repintar. */
export async function cargarDibujos(): Promise<void> {
  const caja = document.createElement('div');
  caja.hidden = true;
  caja.innerHTML = await (await fetch(hoja)).text();
  document.body.append(caja);
}

/** Un dibujo de la hoja; su tamaño lo da el CSS de donde va. Los edificios son `e-<tipo>` y los recursos `r-<recurso>`, con los nombres del motor. */
export const dibujo = (id: string): string => `<svg class="dibujo" aria-hidden="true"><use href="#d-${id}"/></svg>`;
