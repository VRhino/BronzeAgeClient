// El aviso urgente del saqueo (maqueta 34-saqueo-aviso-elegido): medallón de la carreta en llamas, a quién asaltan, reloj redondo con los segundos que quedan y «Unirse»
// (la orden `unirseABatalla` de siempre; su rechazo se enseña con el texto de siempre). Pasada la convocatoria cambia a «Entrar» si la batalla admite entrar, o desaparece.
import { instanteDeMundo } from '../apiCliente';
import { estadoCliente } from './estadoCliente';
import { ICONO_CARRETA } from './juegoVisual';
import { convocatoriaDelHecho, faseDelAviso, textoDelAviso, veElAviso, type FaseDelAviso } from './saqueo';

/** La longitud de la circunferencia del reloj (radio 17). */
const ANILLO = 2 * Math.PI * 17;

export function htmlAvisoSaqueo(texto: string, fase: NonNullable<FaseDelAviso>, e: (valor: string) => string): string {
  const reloj = fase.fase === 'convocatoria'
    ? `<span class="rl"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="#140d09" stroke="#3a2416" stroke-width="5"/><circle cx="22" cy="22" r="17" fill="none" stroke="#e2675a" stroke-width="5" stroke-dasharray="${(ANILLO * fase.fraccion).toFixed(1)} ${ANILLO.toFixed(1)}" transform="rotate(-90 22 22)" stroke-linecap="round"/></svg><b>${fase.segundos}</b></span>`
    : '';
  return `<span class="fr-med"><span class="car-f">${ICONO_CARRETA}<i class="llama">🔥</i></span></span>
    <span class="tx"><b>¡Bandidos!</b><small>${e(texto)}</small></span>${reloj}
    <button type="button" class="pueblo-boton principal" data-aviso-saqueo-unirse>⚔ ${fase.fase === 'entrar' ? 'Entrar' : 'Unirse'}</button>
    <small class="faction-error" data-aviso-saqueo-error role="alert"></small>`;
}

/** Lo que pone `main.ts`: la orden (`ejecutarYRefrescar`, devuelve el rechazo o `null`) y el escapado de HTML. */
let enlaces: { unirse: (battleId: string) => Promise<string | null>; escapar: (valor: string) => string } | null = null;
export function cablearAvisoSaqueo(e: NonNullable<typeof enlaces>): void { enlaces = e; }

const abiertos = new Map<string, { el: HTMLElement; reloj: ReturnType<typeof setInterval> }>();

/** `bandidos.saqueo_convocado` en vivo: el aviso, un reloj por segundo, y fuera cuando ya no hay a qué unirse. Uno por batalla (llega un hecho por caravana). */
export function avisarDeConvocatoriaDeSaqueo(payload: unknown): void {
  const c = convocatoriaDelHecho(payload);
  const p = estadoCliente.proyeccionUltima;
  if (!c || !p || !enlaces || abiertos.has(c.battleId) || !veElAviso(p, c)) return;
  const el = document.createElement('div');
  el.className = 'aviso-saqueo';
  el.setAttribute('role', 'alert');
  document.body.appendChild(el);
  const cerrar = (): void => { clearInterval(abiertos.get(c.battleId)?.reloj); abiertos.delete(c.battleId); el.remove(); };
  const pintar = (): void => {
    const proy = estadoCliente.proyeccionUltima;
    const fase = proy ? faseDelAviso(proy, c, instanteDeMundo() ?? proy.instante) : null;
    if (!proy || !fase) return cerrar();
    const error = el.querySelector('[data-aviso-saqueo-error]')?.textContent ?? '';
    el.innerHTML = htmlAvisoSaqueo(textoDelAviso(proy, c.caravanaId), fase, enlaces!.escapar);
    el.querySelector('[data-aviso-saqueo-error]')!.textContent = error;
    el.querySelector<HTMLButtonElement>('[data-aviso-saqueo-unirse]')!.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement;
      boton.disabled = true;
      const mensaje = await enlaces!.unirse(c.battleId);
      if (!mensaje) return cerrar();
      boton.disabled = false;
      el.querySelector('[data-aviso-saqueo-error]')!.textContent = mensaje;
    });
  };
  abiertos.set(c.battleId, { el, reloj: setInterval(pintar, 1000) });
  pintar();
}
