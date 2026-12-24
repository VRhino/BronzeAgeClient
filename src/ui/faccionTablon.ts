// Facción › Tablón: los encargos (`tablon.ts`) y las hazañas del reino.
import type { ProyeccionJugador } from '../apiCliente';
import { abre, vista, type PestanaDeFaccion } from './faccionComun';
import { misionesDe, seguimientoDe, type MisionVista } from './misiones';
import { cablearMisiones, dibujoDeMision, fichaDeMision } from './misionesPiezas';
import { cinta, escapar } from './piezas';
import { cablearPapeles, cablearTablon, pintarTablon, soltarTablon } from './tablon';
import { blancoDe, cobrablesDeTablon, tablonDeFaccion, titulo } from './tablonLogica';
import { nada } from './ventanaPlaza';

/** Lo que tu héroe puede cobrar ya: sus encargos y, si es Rey, las hazañas. */
export const porCobrar = (p: ProyeccionJugador): string[] => [
  ...cobrablesDeTablon(p, tablonDeFaccion(p)).map((e) => titulo(e.objetivo, blancoDe(p, e.objetivo.objetivoId))),
  ...misionesDe(p, 'faccion').filter((m) => m.estado === 'cumplida' && !m.quien).map((m) => m.titulo),
];
export const tablonPide = (p: ProyeccionJugador): number => porCobrar(p).length;

const ORDEN: MisionVista['estado'][] = ['cumplida', 'activa', 'reclamada'];
const CLASE: Record<MisionVista['estado'], string> = { cumplida: 'hecha', activa: 'curso', reclamada: 'cobrada' };

function htmlHazanas(p: ProyeccionJugador): string {
  const l = misionesDe(p, 'faccion').sort((a, b) => ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado));
  return l.length ? `${cinta('Hazañas del reino')}<div class="fa-haz">${l.map((m) => {
    const s = seguimientoDe(p, m.clave), c = m.condiciones[0];
    return `<button type="button" class="e-${CLASE[m.estado]}" ${abre(m.clave)}><span>${dibujoDeMision(p, m, 40)}</span><b>${escapar(m.titulo)}</b>${m.estado === 'reclamada' ? '<i></i>' : `<small>${m.estado === 'cumplida' ? 'Cumplida' : c ? `${Math.min(c.avance, c.umbral)} de ${c.umbral}` : ''}${s.seguida ? ', la sigues' : ''}</small>`}${s.nueva && m.estado !== 'reclamada' ? '<em>Nueva</em>' : ''}</button>`;
  }).join('')}</div>` : '';
}

export const PESTANA_TABLON: PestanaDeFaccion = {
  pintar: (p) => {
    const d = tablonDeFaccion(p), m = misionesDe(p, 'faccion').find((x) => x.clave === vista.sel), hazanas = htmlHazanas(p);
    return { ...(d ? pintarTablon(p, d, hazanas) : { html: hazanas || nada('misiones', 'Un momento', 'Está llegando el tablón.') }), ficha: m && fichaDeMision(p, m) };
  },
  cablear: (c) => {
    const d = tablonDeFaccion(c.proyeccion);
    cablearMisiones(c.cuerpo, c.proyeccion, c.ejecutar, c.repintar);
    cablearPapeles(c);
    if (d) cablearTablon(c, d);
  },
  soltar: soltarTablon,
};
