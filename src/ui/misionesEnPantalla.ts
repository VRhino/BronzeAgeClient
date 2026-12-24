// Las misiones que sigues, siempre a la vista: un rollo que se pliega en aros con su avance (en pantallas pequeñas, siempre aros). Mientras tu Facción no tenga plaza, empieza por «Tu primera
// plaza» (`caminoPrimeraPlaza.ts`). Su CSS, en `estilos/misiones.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoEn } from '../dibujos/dibujos';
import { PASOS, pasoDelCamino, TITULO, type AccionCamino, type DondeEstas, type Paso, type PasoCamino } from './caminoPrimeraPlaza';
import { barra } from './casillaObjeto';
import { parteHecha, plegarRollo, rolloPlegado, seguidas, type MisionVista } from './misiones';
import { dibujoDeMision } from './misionesPiezas';
import { escapar, letrero } from './piezas';
import { pintar } from './repintado';
import { alTocar } from './ventanaPlaza';

const DE_PASO: Record<PasoCamino, string> = { faccion: 'territorio', botin: 'r-madera', aportar: 'cofre', comprar: 'caravana', llevar: 'puerta', fundar: 'ciudad1' };

function htmlCamino(paso: Paso, plegado: boolean): string {
  const n = PASOS.indexOf(paso.id);
  return `<div class="ms-cam"><b>Tu primera plaza</b><span>${PASOS.map((id, i) => `<i class="${i < n ? 'si' : i === n ? 'ya' : ''}"${letrero(TITULO[id], [i < n ? 'Hecho.' : i === n ? 'Es lo que toca ahora.' : 'Más adelante.'])} tabindex="0">${dibujoEn(DE_PASO[id], 21)}</i>`).join('')}</span>
    ${plegado ? '' : `<p><b>${escapar(paso.titulo)}</b>${escapar(paso.texto)}</p>${paso.boton ? `<button type="button" class="vp-liso fa-si" data-ms-paso>${escapar(paso.boton.etiqueta)}</button>` : ''}`}</div>`;
}
const cuentas = (m: MisionVista): string => m.condiciones.map((c) => `${Math.min(c.avance, c.umbral)} de ${c.umbral}`).join(', ');
const aro = (dentro: string, parte: number, clase: string, atributos: string): string => `<button type="button" class="ms-aro ${clase}" style="--v:${Math.round(parte * 100)}%" ${atributos}><span>${dentro}</span></button>`;

function html(p: ProyeccionJugador, paso: Paso | null, l: MisionVista[]): string {
  const plegado = rolloPlegado(p), n = paso ? PASOS.indexOf(paso.id) : 0;
  const aros = `${paso ? aro(dibujoEn(DE_PASO[paso.id], 24), n / PASOS.length, 'ms-guia', 'data-ms-pliega aria-label="Tu primera plaza"') : ''}${l.map((m) =>
    aro(dibujoDeMision(p, m, 26), parteHecha(m), m.estado === 'cumplida' ? 'ms-ya' : '', `data-ms-abre="${escapar(m.clave)}" aria-label="${escapar(m.titulo)}"${letrero(m.titulo, [m.estado === 'cumplida' ? 'Cumplida. Recoge el premio.' : `${cuentas(m)}.`])}`)).join('')}`;
  const lineas = plegado ? '' : l.map((m) => `<button type="button" class="ms-sig${m.estado === 'cumplida' ? ' ms-ya' : ''}" data-ms-abre="${escapar(m.clave)}"><span>${dibujoDeMision(p, m, 32)}</span><span><b>${escapar(m.titulo)}</b>${
    m.estado === 'cumplida' ? '<em>¡Cumplida! Recoge el premio</em>' : `<span class="fa-av">${barra(parteHecha(m), 'o')}<small>${cuentas(m)}</small></span>`}</span></button>`).join('');
  return `<button type="button" class="ms-pliega" data-ms-pliega aria-label="${plegado ? 'Desplegar' : 'Plegar'} las misiones" aria-pressed="${plegado}"></button>${paso ? htmlCamino(paso, plegado) : ''}<div class="ms-aros">${aros}</div>${lineas}`;
}

export interface AccionesDelRollo { abrir: (clave: string) => void; hacer: (a: AccionCamino) => void }
/** Pinta (o quita) el rollo en la columna de la izquierda. `precio`: el de la Caravana de Fundación en tu campamento. */
export function pintarRollo(p: ProyeccionJugador, donde: DondeEstas, precio: Record<string, number> | null, a: AccionesDelRollo): void {
  const sitio = document.querySelector<HTMLElement>('.asent-izq, .mu-izq');
  const paso = pasoDelCamino(p, donde, precio), l = seguidas(p);
  let el = document.querySelector<HTMLElement>('.ms-rollo');
  if (!sitio || (!paso && !l.length)) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('aside');
    el.className = 'ms-rollo vp';
    el.setAttribute('aria-label', 'Misiones en pantalla');
    sitio.append(el);
  }
  el.classList.toggle('ms-plegado', rolloPlegado(p));
  const raiz = el;
  pintar(raiz, html(p, paso, l), () => {
    alTocar(raiz, 'data-ms-pliega', () => { plegarRollo(p); pintarRollo(p, donde, precio, a); });
    alTocar(raiz, 'data-ms-abre', a.abrir);
    alTocar(raiz, 'data-ms-paso', () => { if (paso?.boton) a.hacer(paso.boton.accion); });
  });
}
