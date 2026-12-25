// Tu base › Bienes: tu almacén y tu carro, con el almacén a mano para pasar cosas de uno a otro, y la comida de tu columna.
import { capacidadDeViveres, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { carroDe, sitioPersonal } from './almacenPuerta';
import { residencia, type PestanaDeBase } from './baseComun';
import { barra } from './casillaObjeto';
import { miColumna } from './ejercitos';
import { esLider, viveresDe } from './hudMundo';
import { miles } from './juegoVisual';
import { cablearTrasvase, htmlTrasvase } from './panelAlmacen';
import { almacenPersonalAMano } from './panelCarro';
import { acto, cinta, escapar, letrero } from './piezas';
import { alTocar, contador, mandar } from './ventanaPlaza';

/** El trigo que se va a pasar a los víveres; sin tocar, todo lo que cabe. */
let trigo: number | null = null;
const PASO = 10;

export function balda(bienes: Record<string, number>): string {
  const hay = Object.entries(bienes).filter(([, n]) => n >= 1);
  return hay.length ? `<div class="bp-balda">${hay.map(([r, n]) => `<span${letrero(RECURSO_NOMBRE[r] ?? r, [`Tienes ${miles(n)}`])} tabindex="0">${dibujoA(`r-${r}`, 42)}<b>${miles(n)}</b></span>`).join('')}</div>` : '<p class="vp-pista">Vacío.</p>';
}

/** Tu carro solo para mirarlo. */
export function carroALaVista(p: ProyeccionJugador): string {
  const carro = carroDe(p), uso = Object.values(carro.bienes).reduce((t, n) => t + Math.floor(n), 0), cabe = Math.floor(carro.capacidad);
  return `${cinta('Tu carro')}<div class="bp-carro">${dibujoA('caravana', 78)}<span><b>${miles(uso)} de ${miles(cabe)}</b>${barra(cabe ? uso / cabe : 0, 'o')}</span></div>${balda(carro.bienes)}`;
}

/** Tu almacén solo para mirarlo: no lo tienes a mano. */
function deLejos(p: ProyeccionJugador): string {
  const r = residencia(p);
  return `${cinta(r ? `Tu almacén en ${r.nombre}` : 'Tu almacén')}${balda(p.heroe.almacenPersonal ?? {})}<p class="vp-pista">Solo lo tocas tú. Con esto repones a la tropa que está lejos.</p>${carroALaVista(p)}`;
}

const cuanto = (caben: number): number => Math.min(caben, trigo ?? caben);
function viveres(p: ProyeccionJugador): string {
  const columna = miColumna(p);
  if (!columna) return '';
  const v = viveresDe(p, columna, capacidadDeViveres()), n = cuanto(v.pasan);
  return `${cinta('Víveres')}<div class="bp-carro">${dibujoA('r-trigo', 64)}<span><b>${v.hay ? `${v.hay} de ${v.caben}` : 'Sin comida'}</b>${barra(v.caben ? v.hay / v.caben : 0, v.hay < v.caben / 4 ? 'r' : '')}<small>${v.hay ? 'Tu columna come de aquí, y más en marcha.' : 'Si sigues así, tu tropa deserta.'}</small></span></div>
    ${v.motivo ? esLider(p, columna) ? '' : `<p class="vp-pista">${escapar(v.motivo)}</p>` : `<div class="bp-act">${contador(n, 'viveres', 'de trigo', v.pasan)}${acto('Pasar trigo a víveres', 'data-viveres', { clase: 'fuerte' })}</div>`}`;
}

export const PESTANA_BIENES: PestanaDeBase = {
  pintar: ({ proyeccion: p }) => {
    const { html, pie } = almacenPersonalAMano(p) ? htmlTrasvase(p, [sitioPersonal(p)]) : { html: deLejos(p), pie: undefined };
    return { html: `${html}${viveres(p)}`, pie };
  },
  cablear: (c) => {
    const { proyeccion: p, cuerpo, repintar } = c, columna = miColumna(p);
    if (almacenPersonalAMano(p)) cablearTrasvase(c, p, [sitioPersonal(p)], repintar);
    if (!columna) return;
    const { pasan } = viveresDe(p, columna, capacidadDeViveres()), poner = (n: number): void => { trigo = Math.max(1, Math.min(pasan, n)); repintar(); };
    alTocar(cuerpo, 'data-menos', () => poner(cuanto(pasan) - PASO));
    alTocar(cuerpo, 'data-mas', () => poner(cuanto(pasan) + PASO));
    alTocar(cuerpo, 'data-viveres', (_v, b) => void mandar(c, b, 'pasarAViveres', { cantidad: cuanto(pasan) }).then((bien) => { if (bien) trigo = null; }));
  },
  soltar: () => { trigo = null; },
};
