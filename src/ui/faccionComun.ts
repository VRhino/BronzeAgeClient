// Lo que comparten las pestañas de la ventana de Facción (`faccion.ts`): lo que reciben, dónde está la ventana, los escudos y los tratos.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { svgSigilo } from '../sigilo/sigilo';
import { ligaDe } from '../sigilo/imperio';
import { colorDeFaccion, laFaccion, nombreDeFaccion, tratoCon, type Lazo } from './faccionLogica';
import type { Ejecutar } from './panelCarro';
import { escapar } from './piezas';
import type { Pintado } from './ventanaPlaza';

export type PestanaFaccion = 'reino' | 'ciudades' | 'gente' | 'diplomacia' | 'saber' | 'tablon';

/** Lo que la ventana pide fuera de ella (lo pone `main.ts`). */
export interface ContextoFaccion {
  proyeccion: ProyeccionJugador;
  cuerpo: HTMLElement;
  ejecutar: Ejecutar;
  repintar: () => void;
  cerrar: () => void;
  /** Cierra la ventana y centra el mapa en ese punto. */
  verEnMapa: (punto: { x: number; y: number }) => void;
}
export interface PestanaDeFaccion { pintar: (p: ProyeccionJugador, repintar: () => void) => Pintado; cablear: (c: ContextoFaccion) => void; soltar?: () => void }

/** Dónde está la ventana: su pestaña y lo elegido en ella, con su ficha abierta. Un botón con `data-fa-ir="<pestaña>:<lo elegido>"` lleva allí. */
export const vista: { pestana: PestanaFaccion; sel: string } = { pestana: 'reino', sel: '' };
export const ir = (pestana: PestanaFaccion, sel = ''): string => `data-fa-ir="${pestana}:${escapar(sel)}"`;
/** Un botón que abre su ficha, o la cierra si ya es la abierta. */
export const abre = (sel: string): string => `${ir(vista.pestana, sel)} aria-pressed="${vista.sel === sel}"`;

/** El escudo de una Facción, con su canto de bronce; con corona, el del Gran Rey. */
export function escudo(p: ProyeccionJugador, id: string, alto: number): string {
  const granRey = ligaDe(id, p.relaciones ?? [])?.granReyId === id;
  return svgSigilo(laFaccion(p, id)?.sigilo, Math.round(alto * 0.855), { granRey, canto: true });
}

export const LAZO: Record<Lazo, { nombre: string; color: string; trato: string }> = {
  alianza: { nombre: 'Aliada', color: '#c98a24', trato: 'alianza' },
  vasalla: { nombre: 'Vuestra vasalla', color: '#5d7c99', trato: 'vasallaje' },
  senora: { nombre: 'Vuestra señora', color: '#5d7c99', trato: 'vasallaje' },
  comercio: { nombre: 'Acuerdo comercial', color: '#477a2a', trato: 'comercio' },
  guerra: { nombre: 'En guerra', color: '#a3281a', trato: 'guerra' },
};

/** Los dos escudos de un trato y lo que los une. En un vasallaje la señora va primero: `ella` dice que es la otra. */
export function dibujoDeTrato(p: ProyeccionJugador, tipo: string, otraId: string, alto: number, ella = false): string {
  const a = colorDeFaccion(p, p.faccionId ?? ''), b = colorDeFaccion(p, otraId);
  return dibujoA(`tr-${tipo}`, alto, `${ella ? b : a};--otra:${ella ? a : b}`);
}
export const dibujoDeLazo = (p: ProyeccionJugador, lazo: Lazo, otraId: string, alto: number): string => dibujoDeTrato(p, LAZO[lazo].trato, otraId, alto, lazo === 'senora');

/** Un muñeco con el paño sin teñir: el de quien aún no lleva los colores de la Facción. */
export const enCrudo = (muneco: string): string => `<span class="fa-crudo">${muneco}</span>`;
/** El botón que enseña a los que faltan de una lista larga. */
export const verMas = (n: number, deEntrada: number, abierta: boolean, atributo: string): string => (n > deEntrada
  ? `<div class="bp-lin"><button type="button" class="vp-liso" ${atributo}>${abierta ? 'Ver menos' : n === deEntrada + 1 ? 'Ver al que falta' : `Ver a los ${n - deEntrada} que faltan`}</button></div>` : '');

/** La chapa de color de lo que os une. */
export const chapa = (texto: string, color: string): string => `<em class="bp-ti" style="--ti:${color}">${escapar(texto)}</em>`;
export const chapaDeLazo = (p: ProyeccionJugador, id: string): string => { const t = tratoCon(p, id); return t ? chapa(LAZO[t.lazo].nombre, LAZO[t.lazo].color) : ''; };

/** Una ficha con una Facción: su escudo, su nombre y lo que se diga de ella debajo (HTML). */
export const cartaDeFaccion = (p: ProyeccionJugador, id: string, debajo: string, atributos: string): string =>
  `<button type="button" ${atributos}>${escudo(p, id, 50)}<b>${escapar(nombreDeFaccion(p, id))}</b><small>${debajo}</small></button>`;

export const lista = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : (l[0] ?? ''));
export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V'];
/** Una reputación con su signo. */
export const conSigno = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(Math.round(n))}`;
