// El aviso urgente del saqueo (maqueta 34-saqueo-aviso-elegido): medallón de la carreta en llamas, a quién asaltan, reloj redondo con los segundos que quedan y «Unirse»
// (la orden `unirseABatalla` de siempre; su rechazo se enseña con el texto de siempre). Pasada la convocatoria cambia a «Entrar» si la batalla admite entrar, o desaparece.
// Fase 3 del orden público: el mismo aviso, con otro medallón y otro título, para defender un pueblo o una atalaya de los rebeldes (`orden.ocupacion_convocada`), para unirse a una
// «Recuperar» (`orden.recuperacion_convocada`) y, a quien la lanzó, con «Cancelar» durante los 30 s.
import { instanteDeMundo } from '../apiCliente';
import { estadoCliente } from './estadoCliente';
import { ICONO_CARRETA } from './juegoVisual';
import { convocatoriaDelHecho, convocatoriaDeOrden, faseDelAviso, faseDelLanzador, textoDeOrden, textoDelAviso, veElAvisoDeOrden, veElAviso, type ConvocatoriaDeOrden, type FaseDelAviso } from './saqueo';

/** La longitud de la circunferencia del reloj (radio 17). */
const ANILLO = 2 * Math.PI * 17;

/** Lo que cambia de un aviso a otro: el medallón, el título y el botón de la convocatoria (el saqueo: la carreta en llamas, «¡Bandidos!» y «Unirse»). */
export interface EstiloDeAviso { icono: string; titulo: string; boton: string }
const DE_SAQUEO: EstiloDeAviso = { icono: `<span class="car-f">${ICONO_CARRETA}<i class="llama">🔥</i></span>`, titulo: '¡Bandidos!', boton: '⚔ Unirse' };
const REBELDES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 22V5M8 10.5h8v4.2c0 2.3-1.7 3.8-4 3.8s-4-1.5-4-3.8Z"/><path fill="currentColor" d="M12 1.2l2.4 4.4h-4.8Z"/></svg>';

export function htmlAvisoSaqueo(texto: string, fase: NonNullable<FaseDelAviso>, e: (valor: string) => string, estilo: EstiloDeAviso = DE_SAQUEO): string {
  const reloj = fase.fase === 'convocatoria'
    ? `<span class="rl"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="#140d09" stroke="#3a2416" stroke-width="5"/><circle cx="22" cy="22" r="17" fill="none" stroke="#e2675a" stroke-width="5" stroke-dasharray="${(ANILLO * fase.fraccion).toFixed(1)} ${ANILLO.toFixed(1)}" transform="rotate(-90 22 22)" stroke-linecap="round"/></svg><b>${fase.segundos}</b></span>`
    : '';
  return `<span class="fr-med">${estilo.icono}</span>
    <span class="tx"><b>${e(estilo.titulo)}</b><small>${e(texto)}</small></span>${reloj}
    <button type="button" class="pueblo-boton principal" data-aviso-saqueo-unirse>${fase.fase === 'entrar' ? '⚔ Entrar' : estilo.boton}</button>
    <small class="faction-error" data-aviso-saqueo-error role="alert"></small>`;
}

/** Lo que pone `main.ts`: la orden (`ejecutarYRefrescar`, devuelve el rechazo o `null`) y el escapado de HTML. */
let enlaces: { unirse: (battleId: string) => Promise<string | null>; cancelar: (battleId: string) => Promise<string | null>; escapar: (valor: string) => string } | null = null;
export function cablearAvisoSaqueo(e: NonNullable<typeof enlaces>): void { enlaces = e; }

const abiertos = new Map<string, { el: HTMLElement; reloj: ReturnType<typeof setInterval> }>();

/** Un aviso con su reloj de un segundo, uno por batalla: `fase` dice qué enseña ahora (nada = fuera), `texto` lo que cuenta y `accion` lo que hace el botón (su rechazo se enseña debajo). */
function abrirAviso(battleId: string, fase: (p: NonNullable<typeof estadoCliente.proyeccionUltima>) => FaseDelAviso, texto: (p: NonNullable<typeof estadoCliente.proyeccionUltima>) => string, estilo: EstiloDeAviso, accion: (battleId: string) => Promise<string | null>): void {
  if (!enlaces || abiertos.has(battleId)) return;
  const el = document.createElement('div');
  el.className = 'aviso-saqueo';
  el.setAttribute('role', 'alert');
  document.body.appendChild(el);
  const cerrar = (): void => { clearInterval(abiertos.get(battleId)?.reloj); abiertos.delete(battleId); el.remove(); };
  const pintar = (): void => {
    const proy = estadoCliente.proyeccionUltima;
    const f = proy ? fase(proy) : null;
    if (!proy || !f) return cerrar();
    const error = el.querySelector('[data-aviso-saqueo-error]')?.textContent ?? '';
    el.innerHTML = htmlAvisoSaqueo(texto(proy), f, enlaces!.escapar, estilo);
    el.querySelector('[data-aviso-saqueo-error]')!.textContent = error;
    el.querySelector<HTMLButtonElement>('[data-aviso-saqueo-unirse]')!.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement;
      boton.disabled = true;
      const mensaje = await accion(battleId);
      if (!mensaje) return cerrar();
      boton.disabled = false;
      el.querySelector('[data-aviso-saqueo-error]')!.textContent = mensaje;
    });
  };
  abiertos.set(battleId, { el, reloj: setInterval(pintar, 1000) });
  pintar();
}

/** `bandidos.saqueo_convocado` en vivo: el aviso, un reloj por segundo, y fuera cuando ya no hay a qué unirse. Uno por batalla (llega un hecho por caravana). */
export function avisarDeConvocatoriaDeSaqueo(payload: unknown): void {
  const c = convocatoriaDelHecho(payload);
  const p = estadoCliente.proyeccionUltima;
  if (!c || !p || !enlaces || !veElAviso(p, c)) return;
  abrirAviso(c.battleId, (proy) => faseDelAviso(proy, c, instanteDeMundo() ?? proy.instante), (proy) => textoDelAviso(proy, c.caravanaId), DE_SAQUEO, enlaces.unirse);
}

/** El aviso de cada convocatoria a la que te unes: defender un pueblo, recuperarlo, defender la plaza del levantamiento («Unirse a la defensa») o retomarla. */
const ESTILO_DE_UNIRSE: Record<ConvocatoriaDeOrden['clase'], EstiloDeAviso> = {
  defender: { icono: REBELDES, titulo: '¡Rebeldes!', boton: '⚔ Unirse' },
  recuperar: { icono: REBELDES, titulo: 'Recuperar', boton: '⚔ Unirse' },
  levantamiento: { icono: REBELDES, titulo: '¡Levantamiento!', boton: '🛡 Unirse a la defensa' },
  retomar: { icono: REBELDES, titulo: 'Retomar', boton: '⚔ Unirse' },
};

/** `orden.ocupacion_convocada`, `orden.recuperacion_convocada`, `orden.levantamiento_empieza` y `orden.retoma_convocada` en vivo: «Unirse» para defender o recuperar, con el reloj de los 30 s; a quien lanzó la recuperación o la retoma, «Cancelar» hasta que acabe. */
export function avisarDeConvocatoriaDeOrden(codigo: string, payload: unknown): void {
  const c: ConvocatoriaDeOrden | null = convocatoriaDeOrden(codigo, payload);
  const p = estadoCliente.proyeccionUltima;
  if (!c || !p || !enlaces) return;
  if ((c.clase === 'recuperar' || c.clase === 'retomar') && c.heroeId === p.heroeId) {
    abrirAviso(c.battleId, (proy) => faseDelLanzador(proy, c, instanteDeMundo() ?? proy.instante), (proy) => textoDeOrden(proy, c), { icono: REBELDES, titulo: c.clase === 'retomar' ? 'Retomar' : 'Recuperar', boton: '✕ Cancelar' }, enlaces.cancelar);
    return;
  }
  if (!veElAvisoDeOrden(p, c)) return;
  abrirAviso(c.battleId, (proy) => faseDelAviso(proy, c, instanteDeMundo() ?? proy.instante), (proy) => textoDeOrden(proy, c), ESTILO_DE_UNIRSE[c.clase], enlaces.unirse);
}
