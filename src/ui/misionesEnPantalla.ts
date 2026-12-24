// Las misiones que sigues, siempre a la vista: un rollo que se pliega en aros con su avance (en pantallas pequeñas, siempre aros). Quien llega ve antes su guía
// (`guia.ts`). Su CSS, en `estilos/misiones.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoEn } from '../dibujos/dibujos';
import { CAPITULOS, guiaDe } from './capitulos';
import { barra } from './casillaObjeto';
import { estadoCliente } from './estadoCliente';
import { cablearGuia, htmlGuiaEnPantalla, type ContextoGuia, type Guia } from './guia';
import { parteHecha, plegarRollo, rolloPlegado, seguidas, type MisionVista } from './misiones';
import { dibujoDeMision } from './misionesPiezas';
import { escapar, letrero } from './piezas';
import { pintar } from './repintado';
import { alTocar } from './ventanaPlaza';

const cuentas = (m: MisionVista): string => m.condiciones.map((c) => `${Math.min(c.avance, c.umbral)} de ${c.umbral}`).join(', ');
const aro = (dentro: string, parte: number, clase: string, atributos: string): string => `<button type="button" class="ms-aro ${clase}" style="--v:${Math.round(parte * 100)}%" ${atributos}><span>${dentro}</span></button>`;

function html(p: ProyeccionJugador, g: Guia | null, l: MisionVista[]): string {
  const plegado = rolloPlegado(p);
  const aros = `${g ? aro(dibujoEn(g.va.dibujo, 24), (g.va.n - 1) / CAPITULOS, 'ms-guia', `data-ms-pliega aria-label="Capítulo ${g.va.n}: ${escapar(g.va.titulo)}"`) : ''}${l.map((m) =>
    aro(dibujoDeMision(p, m, 26), parteHecha(m), m.estado === 'cumplida' ? 'ms-ya' : '', `data-ms-abre="${escapar(m.clave)}" aria-label="${escapar(m.titulo)}"${letrero(m.titulo, [m.estado === 'cumplida' ? 'Cumplida. Recoge el premio.' : `${cuentas(m)}.`])}`)).join('')}`;
  const lineas = plegado ? '' : l.map((m) => `<button type="button" class="ms-sig${m.estado === 'cumplida' ? ' ms-ya' : ''}" data-ms-abre="${escapar(m.clave)}"><span>${dibujoDeMision(p, m, 32)}</span><span><b>${escapar(m.titulo)}</b>${
    m.estado === 'cumplida' ? '<em>¡Cumplida! Recoge el premio</em>' : `<span class="fa-av">${barra(parteHecha(m), 'o')}<small>${cuentas(m)}</small></span>`}</span></button>`).join('');
  return `<button type="button" class="ms-pliega" data-ms-pliega aria-label="${plegado ? 'Desplegar' : 'Plegar'} las misiones" aria-pressed="${plegado}"></button>${g ? htmlGuiaEnPantalla(p, g, plegado) : ''}<div class="ms-aros">${aros}</div>${lineas}`;
}

/** Pinta (o quita) el rollo en la columna de la izquierda. */
export function pintarRollo(c: Omit<ContextoGuia, 'proyeccion'> & { abrir: (clave: string) => void }): void {
  const p = estadoCliente.proyeccionUltima, sitio = document.querySelector<HTMLElement>('.asent-izq, .mu-izq'), repinta = (): void => pintarRollo(c);
  let el = document.querySelector<HTMLElement>('.ms-rollo');
  const g = p && guiaDe(p, repinta), l = p ? seguidas(p) : [];
  if (!p || !sitio || (!g && !l.length)) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('aside');
    el.className = 'ms-rollo vp';
    el.setAttribute('aria-label', 'Misiones en pantalla');
    sitio.append(el);
  }
  el.classList.toggle('ms-plegado', rolloPlegado(p));
  const raiz = el;
  pintar(raiz, html(p, g ?? null, l), () => {
    alTocar(raiz, 'data-ms-pliega', () => { plegarRollo(p); repinta(); });
    alTocar(raiz, 'data-ms-abre', c.abrir);
    if (g) cablearGuia(raiz, g, { ...c, proyeccion: p }, () => c.abrir('heroe:C1'));
  });
}
