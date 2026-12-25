// Lo que ayuda y lo que estorba a tu héroe: los círculos junto a tu medallón y lo mismo, con su texto, en Tu base › Héroe (`panelHeroe.ts`). Todo sale de la proyección.
// Su CSS, en `estilos/plaza.css` y `estilos/base.css`.
import { bloqueDeDatos, horasDeEnfriamientoDeIngresoEnFaccion, instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import { dibujoEn } from '../dibujos/dibujos';
import { catalogoDeObjetos } from './clasesHeroe';
import { estadoCliente } from './estadoCliente';
import { minutosDeMedalla } from './objetosHeroe';
import { letrero } from './piezas';
import { pintar } from './repintado';

export const SOLO_JUGANDO = 'El tiempo solo corre mientras juegas.';

export interface EfectoDelHeroe {
  id: 'herido' | 'hambre' | 'espera' | 'medalla';
  malo: boolean;
  dibujo: string;
  nombre: string;
  texto: string;
  /** Lo que le queda, escrito, y qué parte del total es (de 0 a 1). */
  queda: string;
  parte: number;
}

const MIN = 60_000;
const enSegundos = (ms: number): string => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const enHoras = (ms: number): string => { const m = Math.ceil(ms / MIN), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60}` : ''}` : `${m} min`; };

/** Los de ahora mismo, del más urgente al que menos. */
export function efectosDelHeroe(p: ProyeccionJugador): EfectoDelHeroe[] {
  const h = p.heroe, ahora = instanteDeMundo() ?? p.instante, l: EfectoDelHeroe[] = [], parte = (ms: number, minutos: number): number => Math.min(1, ms / (minutos * MIN));
  const herido = (h.heridoHasta ?? 0) - ahora, medalla = (h.medalla?.hasta ?? 0) - ahora;
  if (herido > 0) {
    const dura = bloqueDeDatos<{ heridoMinutos: number }>('HEROE')?.heridoMinutos ?? 2;
    l.push({ id: 'herido', malo: true, dibujo: 'herido', nombre: 'Estás herido', texto: 'No atacas, no persigues y tus tropas no combaten hasta que te cures.', queda: enSegundos(herido), parte: parte(herido, dura) });
  }
  const sinComer = h.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.cantidad > 0).flatMap((s) => s.desertaEn ?? []);
  if (sinComer.length) {
    const falta = Math.max(0, Math.min(...sinComer) - ahora), dura = 100 / (bloqueDeDatos<{ degradacionMoralSinRacion: number }>('MILITAR')?.degradacionMoralSinRacion ?? 20);
    l.push({ id: 'hambre', malo: true, dibujo: 'r-trigo', nombre: 'Sin víveres', texto: falta ? 'Tu tropa pierde el ánimo. Al acabar esa cuenta, empieza a desertar.' : 'Tu tropa deserta minuto a minuto.', queda: falta ? enSegundos(falta) : 'Huyen', parte: parte(falta, dura) });
  }
  const espera = (h.faccionLibreEn ?? 0) - ahora;
  if (espera > 0) l.push({ id: 'espera', malo: true, dibujo: 'arena', nombre: 'Recién salido de tu Facción', texto: 'Hasta entonces no entras en otra. Fundar la tuya sí puedes.', queda: enHoras(espera), parte: parte(espera, horasDeEnfriamientoDeIngresoEnFaccion() * 60) });
  if (h.medalla && medalla > 0) {
    const { pct } = h.medalla, id = catalogoDeObjetos()?.objetos.find((o) => o.efecto?.experienciaHeroePct === pct)?.id ?? 'medalla_heroe_pequena';
    l.push({ id: 'medalla', malo: false, dibujo: `ob-${id}`, nombre: `+${pct} % de experiencia`, texto: `En cada batalla. ${SOLO_JUGANDO}`, queda: enHoras(medalla), parte: parte(medalla, minutosDeMedalla()) });
  }
  return l;
}

let reloj: ReturnType<typeof setInterval> | undefined;
/** Pone al día los círculos y todas las cuentas a la vista (`data-queda` dentro de su `data-efecto`); mientras quede algo que contar, se repite cada segundo. */
export function pintarEfectos(): void {
  const p = estadoCliente.proyeccionUltima, l = p ? efectosDelHeroe(p) : [], fila = document.querySelector<HTMLElement>('.mapa-efectos');
  if (l.length) reloj ??= setInterval(pintarEfectos, 1000); else { clearInterval(reloj); reloj = undefined; }
  if (fila) {
    pintar(fila, l.map((x) => `<button type="button" class="mapa-efecto${x.malo ? ' malo' : ''}" data-efecto="${x.id}" aria-label="${x.nombre}"${letrero(x.nombre, [x.texto])}><span>${dibujoEn(x.dibujo, 32)}</span><b data-queda></b></button>`).join(''));
    fila.parentElement!.style.setProperty('--efectos', String(l.length));
  }
  for (const x of l) {
    document.querySelectorAll<HTMLElement>(`[data-efecto="${x.id}"]`).forEach((el) => {
      el.style.setProperty('--queda', `${Math.round(x.parte * 100)}%`);
      el.querySelector('[data-queda]')!.textContent = x.queda;
    });
  }
}
