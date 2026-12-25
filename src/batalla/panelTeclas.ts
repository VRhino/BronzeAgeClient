// El panel de cómo se manda en la batalla: las teclas, que se cambian pulsando su placa, y la calidad de la imagen. En HTML puro; su CSS, `estilos/batalla.css`.
import type { Calidad } from './vistaCampo';
import { cabecera, escapar, letrero } from '../ui/piezas';
import { ACCIONES, nombreDeTecla, type Tabla } from './teclas';

/** Lo que se hace con el ratón y con el dedo, solo para leerlo (no se cambia). */
const RATON = [['Mover o atacar', 'Clic derecho'], ['A la carrera', 'Doble clic derecho'], ['Colocar en línea', 'Derecho y arrastrar'], ['Encadenar órdenes', 'Mayús y derecho'], ['Pelear de cerca', 'Alt y derecho'],
  ['Elegir varias', 'Arrastrar un recuadro'], ['Llevar el grupo', 'Alt y arrastrar'], ['Llevarlo girando', 'Alt, Ctrl y arrastrar'], ['Girar la cámara', 'Botón de la rueda']];
const DEDO = [['Elegir', 'Toca la tropa'], ['Elegir varias', 'Toca su nombre de dueño'], ['Mover', 'Toca el suelo'], ['Atacar', 'Toca al enemigo'], ['A la carrera', 'Toca dos veces'],
  ['Mover la cámara', 'Arrastra el campo'], ['Girarla y acercarla', 'Con dos dedos']];
const CALIDAD: [Calidad, string, string][] = [['alta', 'Alta', 'La más nítida.'], ['media', 'Media', 'Menos nítida y más ligera.'], ['baja', 'Baja', 'La más ligera. Los bordes sin suavizar, desde la próxima batalla.']];
const gestos = (titulo: string, lista: string[][]): string => `<section><h3>${titulo}</h3>${lista.map(([que, como]) => `<div><span>${que}</span><kbd>${como}</kbd></div>`).join('')}</section>`;

/** Las acciones por secciones, cada una con su tecla (pulsarla es cambiarla: la siguiente que pulses será la suya); con el dedo (`tactil`), los
 * gestos en su lugar. `capturando`: la que espera tecla; `error`: por qué no valió la última. Los gizmos (F11), solo en la mesa. */
export function htmlTeclas(tabla: Tabla, capturando: string | null, error: string, conGizmos: boolean | undefined, calidad: Calidad, tactil: boolean): string {
  const acciones = tactil ? [] : ACCIONES.filter((a) => conGizmos || a.id !== 'gizmos');
  const placa = (a: (typeof acciones)[number]) => `<button type="button" class="bk-tecla${capturando === a.id ? ' esperando' : ''}" data-tecla="${a.id}"${a.fija ? ` disabled${letrero('Esta no se cambia')}` : ''}>${capturando === a.id ? 'Pulsa una' : `${a.ctrl ? 'Ctrl y ' : ''}${escapar(nombreDeTecla(tabla[a.id]!))}`}</button>`;
  const secciones = [...new Set(acciones.map((a) => a.seccion))].map((s) => `<section><h3>${s}</h3>${acciones.filter((a) => a.seccion === s).map((a) => `<div><span>${a.nombre}</span>${placa(a)}</div>`).join('')}</section>`).join('');
  return `${cabecera('Cómo se manda', 'data-cerrar', 'b-teclas')}<div class="bk-lista" data-rueda>${error && `<p class="bk-error" role="alert">${escapar(error)}</p>`}${secciones}${tactil ? gestos('Con el dedo', DEDO) : gestos('Con el ratón', RATON)}
    <section><h3>Calidad de la imagen</h3><div class="bk-calidad">${CALIDAD.map(([id, nombre, ayuda]) => `<button type="button" data-calidad="${id}" aria-pressed="${id === calidad}"${letrero(nombre, [ayuda])}>${nombre}</button>`).join('')}</div>
      ${tactil ? '' : '<p>Con Mayús, el número guarda el grupo, las que esperan se eligen todas y la cámara va más deprisa.</p><button type="button" class="bk-restablecer" data-restablecer>Dejar las teclas como venían</button>'}</section></div>`;
}
