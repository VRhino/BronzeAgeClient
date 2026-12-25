// La carta de lo que tocas en el mundo (maqueta aprobada por Víctor): arriba su dibujo y lo que es para ti; en medio, lo que se sabe; abajo, lo que puedes hacer. Cada ficha
// da su contenido y aquí se le pone la misma forma.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import { textoTiempoHasta } from '../mundo/tiempoDeMarcha';
import { faccionColor } from '../paletas';
import { svgSigilo } from '../sigilo/sigilo';
import type { Caravana } from '../tiposDominio';
import { htmlAccionesPuerta, type AccionPuerta } from './accionesPuerta';
import { columnaALaPuerta, miColumna } from './ejercitos';
import type { ContextoFicha } from './ganchos';
import { nombreDeHeroe } from './nombres';
import { cabecera, cuantos, escapar, heroe, lacre, letrero, tropa } from './piezas';
import { romano } from './ventanaHeroeAjeno';

export interface Ficha {
  titulo: string;
  /** El dibujo de arriba (HTML), con el color de su Facción (`faccionId`). */
  escena: string;
  faccionId?: string | null;
  /** El sello de arriba a la derecha (HTML). */
  sello?: string;
  /** Lo que se sabe, en líneas cortas (HTML). */
  dice?: (string | false | null | undefined)[];
  cuerpo?: string;
  acciones?: AccionPuerta[];
  /** Dónde está, si es algo quieto al que se puede ir: con tu columna lejos de su puerta, la primera acción es «Marchar» (la cablea `main.ts`). */
  lugar?: { x: number; y: number };
  /** Un motivo que no es de un botón. */
  motivo?: string;
}

const MARCHAR: AccionPuerta = { id: 'marchar', etiqueta: 'Marchar', icono: 'columna' };

export function htmlFicha(p: ProyeccionJugador, f: Ficha): string {
  const acciones = [...(f.lugar && miColumna(p) && !miColumna(p)!.dentroDe && !columnaALaPuerta(p, f.lugar) ? [MARCHAR] : []), ...(f.acciones ?? [])], apagadas = acciones.filter((a) => a.motivo), porques = [...new Set(apagadas.map((a) => a.motivo!))];
  const motivos = [...porques.map((m) => (porques.length > 1 ? `${apagadas.filter((a) => a.motivo === m).map((a) => a.etiqueta).join(' y ')}: ${m}` : m)), ...(f.motivo ? [f.motivo] : [])];
  const lineas = (f.dice ?? []).filter(Boolean).map((l) => `<p>${l}</p>`).join('');
  return `${cabecera(f.titulo, 'data-cerrar-ficha')}
    <div class="losa-cuerpo"${f.faccionId ? ` style="--faccion:${faccionColor(f.faccionId, p.facciones)}"` : ''}><div class="escena">${f.escena}${f.sello ?? ''}</div>
      ${lineas || f.cuerpo ? `<div class="mu-dice">${lineas}${f.cuerpo ?? ''}</div>` : ''}</div>
    ${htmlAccionesPuerta(acciones)}
    <p class="losa-motivo">${motivos.map(escapar).join('<br>')}</p>
    <p class="losa-motivo mu-fallo-orden" id="mapa-seleccion-error" role="alert"></p>`;
}

/** Lo que es para ti, en lacre. */
export function selloDe(p: ProyeccionJugador, faccionId?: string | null, tuya = 'Tuya'): string {
  switch (relacionCon(p, faccionId ?? undefined)) {
    case 'tuya': return lacre(tuya, 'v');
    case 'aliada': return lacre('Aliada', 'v');
    case 'vasallaje': return lacre('Vasalla', 'v');
    case 'guerra': return lacre('En guerra', 'r');
    case 'neutral': return lacre('Sin guerra');
    case 'sinFaccion': return lacre('Sin Facción');
  }
}

export const escudoDe = (p: ProyeccionJugador, faccionId: string | null | undefined, ancho: number): string =>
  svgSigilo((p.facciones.find((f) => f.id === faccionId) ?? p.directorioFacciones?.find((f) => f.id === faccionId))?.sigilo, ancho);

/** «A 12 min de marcha», «Estás a la puerta»; la distancia, en su letrero. Nada si no estás en el mapa. */
export function lejania(p: ProyeccionJugador, punto: { x: number; y: number }, junto = 'Estás a la puerta'): string {
  const mi = miColumna(p), tiempo = textoTiempoHasta(p, punto);
  if (!mi || tiempo === null) return '';
  const d = Math.round(Math.hypot(mi.posicionActual.x - punto.x, mi.posicionActual.y - punto.y));
  return `<span tabindex="0"${letrero('Distancia', [`${d} en línea recta.`])}>${columnaALaPuerta(p, punto) ? junto : escapar(tiempo)}</span>`;
}

/** Lo que le pasa, en dos líneas: el titular y lo que supone. */
export const linea = (d: string, texto: string, faccion = ''): string => `<p class="cerco-linea">${dibujo(d, faccion)}<span>${texto}</span></p>`;

/** Algo que tiene o no tiene, con su dibujo. */
export const rasgo = (id: string, texto: string, detalle: string[] = [], tiene = true): string =>
  `<span class="mu-rasgo${tiene ? '' : ' no'}"${detalle.length ? ` tabindex="0"${letrero(texto, detalle)}` : ''}>${dibujo(id)}${escapar(texto)}</span>`;
export const rasgos = (...lista: (string | false)[]): string => (lista.some(Boolean) ? `<div class="mu-rasgos">${lista.filter(Boolean).join('')}</div>` : '');

const deQuien = (p: ProyeccionJugador, id: string): string => (id === p.heroeId ? 'tuyos' : `de ${escapar(nombreDeHeroe(p, id))}`);
/** La tropa que guarda algo: su muñeco, cuántos y de quién. */
export const guardia = (p: ProyeccionJugador, lista: { tropaId: string; cantidad: number; heroeId: string }[]): string[] =>
  lista.filter((x) => x.tropaId).map((x) => `<span>${tropa(x.tropaId, 46)}<small><b>${x.cantidad}</b>${deQuien(p, x.heroeId)}</small></span>`);

/** La escolta de una caravana de tu Facción: las escuadras y los mercenarios; vacío si va sola. */
export function escoltaDe(p: ProyeccionJugador, c: Caravana): string {
  const mercenarios = (c.escoltaMercenarios ?? []).map((m) => `<span>${heroe(p.heroesVisibles.find((h) => h.heroeId === m.heroeId)?.classDefinitionId ?? '', 56, 'm')}<small><b>${escapar(nombreDeHeroe(p, m.heroeId))}</b>${cuantos(m.escuadras.reduce((t, x) => t + x.cantidad, 0), 'hombre')}</small></span>`);
  const todos = [...guardia(p, c.escolta ?? []), ...mercenarios];
  return todos.length ? `<div class="mu-guardia">${todos.join('')}</div>` : '';
}

/** `n` héroes de los que caben `de`, uno por muñeco. */
export const filaDeHuecos = (n: number, de: number): string =>
  `<span class="mu-lucha">${Array.from({ length: Math.min(8, Math.max(n, de)) }, (_, i) => (i < n ? dibujo('columna') : '<i></i>')).join('')}</span>`;

/** Manda una orden al pulsar los botones de `selector`; si la rechazan, la carta dice por qué. */
export function cablearOrden(cont: HTMLElement, selector: string, c: Pick<ContextoFicha, 'ejecutar' | 'fallo'>, tipo: string, params: object, alAcabar?: () => void): void {
  cont.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const mensaje = await c.ejecutar(tipo, params);
    b.disabled = false;
    c.fallo(mensaje);
    if (!mensaje) alAcabar?.();
  }));
}

/** Los bandidos solo tienen tres dibujos; de ahí para arriba, el mayor. */
export const dibujoDeBandidos = (nivel: number): number => Math.max(1, Math.min(3, nivel));
export const nombreDeBandidos = (nivel: number): string => `Bandidos ${romano(nivel)}`;
