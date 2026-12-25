// La guía de quien llega, pintada: en el rollo de la pantalla y, arriba de «Misiones › Las tuyas», como un libro. La lógica, en `capitulos.ts`; su CSS, en `estilos/guia.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { CAPITULOS, guiaDe, pasoQueToca, type AccionDeGuia, type BienPedido, type Capitulo } from './capitulos';
import { misionesDe } from './misiones';
import { cobrarMision, htmlPremios } from './misionesPiezas';
import type { Ejecutar } from './panelCarro';
import { escapar, heroe, letrero } from './piezas';
import { alTocar, mandar } from './ventanaPlaza';

export type Guia = NonNullable<ReturnType<typeof guiaDe>>;
export interface ContextoGuia { proyeccion: ProyeccionJugador; ejecutar: Ejecutar; hacer: (a: AccionDeGuia) => void }

const CLASE: Record<Capitulo['estado'], string> = { hecho: 'si', saltado: '', cobrar: 'ya', ahora: 'ya', luego: '' };
const DICHO: Record<Capitulo['estado'], string> = { hecho: 'Hecho.', saltado: 'Te lo saltaste.', cobrar: 'Recoge su premio.', ahora: 'Es el que toca ahora.', luego: 'Más adelante.' };

/** Lo reunido de cada cosa que pide la caravana. */
export const htmlBienes = (l: BienPedido[]): string => `<span class="ec-bienes">${l.map(({ recurso, hay, de }) =>
  `<span class="${hay >= de ? 'si' : ''}"${letrero(RECURSO_NOMBRE[recurso] ?? recurso, [hay >= de ? 'Completo.' : `Faltan ${de - hay}.`])} tabindex="0">${dibujoA(`r-${recurso}`, 24)}<b>${hay}<small>/${de}</small></b><u style="--v:${Math.round((hay / de) * 100)}%"></u></span>`).join('')}</span>`;

function htmlPasos(c: Capitulo): string {
  const toca = pasoQueToca(c);
  return !c.pasos.length ? '' : `<ul class="ec-pasos${c.basta ? ' ec-una' : ''}">${c.pasos.map((x, i) => {
    const ya = c.basta ? c.estado === 'ahora' : x === toca;
    return `<li class="${x.hecho ? 'si' : ya ? 'ya' : ''}"><i>${x.hecho ? '✓' : c.basta ? '' : i + 1}</i><span>${x.texto}${ya && x.nota ? `<small>${x.nota}</small>` : ''}${ya && x.bienes?.length ? htmlBienes(x.bienes) : ''}</span></li>`;
  }).join('')}</ul>`;
}
function htmlBotones(c: Capitulo): string {
  const boton = c.sinCarta ? 'Elegir' : pasoQueToca(c)?.boton?.[0];
  return `<div class="ec-bot">${c.estado === 'cobrar' ? '<button type="button" class="vp-liso fa-si" data-ec-cobra>Recoger el premio</button>'
    : `${boton ? `<button type="button" class="vp-liso fa-si" data-ec-hace>${boton}</button>` : ''}<button type="button" class="vp-liso" data-ec-salta="duda">Saltar</button>`}</div>`;
}

export const htmlGuiaEnPantalla = (p: ProyeccionJugador, { va, todos }: Guia, plegado: boolean): string => `<div class="ms-cam ec-g"><b>Capítulo ${va.n} de ${CAPITULOS}</b><span>${
  todos.map((c) => `<i class="${CLASE[c.estado]}"${letrero(c.titulo, [DICHO[c.estado]])} tabindex="0">${dibujoEn(c.dibujo, 21)}</i>`).join('')}</span>${plegado ? ''
  : `<button type="button" class="ec-tit" data-ms-abre="heroe:C1"><b>${escapar(va.titulo)}</b>${va.estado === 'cobrar' ? '¡Lo has conseguido!' : va.para}</button>${va.estado === 'cobrar' ? htmlPremios(p, va.premios) : htmlPasos(va)}${htmlBotones(va)}`}</div>`;

// ---------------------------------------------------------------- el libro

/** El capítulo que se mira en el libro (sin él, el que toca) y si se está preguntando por saltarlo. */
const libro: { mira?: number; duda: boolean } = { duda: false };
const alQueToca = (duda = false): void => { Object.assign(libro, { mira: undefined, duda }); };
export const PAISAJE = '<svg viewBox="0 0 560 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40Q70 14 150 36T320 30T560 26V90H0Z" fill="#b9bf8a"/><path d="M0 54Q120 34 260 50T560 42V90H0Z" fill="#a3ad6c"/><path d="M0 68Q150 58 300 66T560 60V90H0Z" fill="#c9a466"/></svg>';

export function htmlLibro(p: ProyeccionJugador, { va, todos }: Guia): string {
  const c = todos[(libro.mira ?? va.n) - 1]!, { rama, ramaFija } = p.heroe, deCarta = rama && c.n > 2 && c.n < 6, cambia = deCarta && !ramaFija && c === va && va.estado === 'ahora';
  return `<div class="ec-libro"><div class="ec-camino">${PAISAJE}<div>${todos.map((x) => `<button type="button" class="${CLASE[x.estado]}" data-ec-mira="${x.n}" aria-pressed="${x === c}" aria-label="Capítulo ${x.n}: ${escapar(x.titulo)}"${letrero(`${x.n}. ${x.titulo}`, [DICHO[x.estado]])}>${
    x === va ? `<em>${heroe(p.heroe.classDefinitionId, 40, 'y')}</em>` : ''}${x.estado === 'hecho' ? dibujoA('laurel', 52) : ''}<span>${dibujoEn(x.dibujo, 28)}</span></button>`).join('')}</div></div>
    <div class="ec-hoja"><div class="ec-tcap">${dibujoEn(c.dibujo, 58)}<span><small>Capítulo ${c.n} de ${CAPITULOS}</small><h3>${escapar(c.titulo)}</h3>${c.para}</span>${htmlPremios(p, c.premios)}</div>
    ${deCarta ? `<p class="ec-ele">${dibujoA(rama === 'unirse' ? 'ciudad4' : 'caravana', 30)}<span>${rama === 'unirse' ? 'Te unes a una Facción' : 'Fundas la tuya'}</span>${cambia ? '<button type="button" class="vp-liso" data-ec-cartas>Cambiar de carta</button>' : ''}</p>` : ''}${htmlPasos(c)}${
    c !== va ? '' : libro.duda && va.estado === 'ahora' ? '<div class="ec-duda"><b>¿Saltar este capítulo?</b> Te quedas sin su premio.<div><button type="button" class="vp-liso" data-ec-salta="no">Seguir con él</button><button type="button" class="vp-liso mal" data-ec-salta="si">Saltarlo</button></div></div>' : htmlBotones(va)}</div></div>`;
}

/** Cablea la guía en el rollo y en el libro. `alMirar`: lo que se hace al preguntar por saltarlo (el rollo abre el libro) o al pasar de página. */
export function cablearGuia(raiz: HTMLElement, { va }: Guia, c: ContextoGuia, alMirar: () => void): void {
  const { proyeccion: p } = c;
  alTocar(raiz, 'data-ec-hace', () => c.hacer(va.sinCarta ? { tipo: 'cartas' } : pasoQueToca(va)!.boton![1]));
  alTocar(raiz, 'data-ec-cartas', () => c.hacer({ tipo: 'cartas' }));
  alTocar(raiz, 'data-ec-mira', (n) => { alQueToca(); libro.mira = Number(n); alMirar(); });
  const pasa = (): void => { alQueToca(); if (va.n === 2 && !p.heroe.rama) c.hacer({ tipo: 'cartas' }); };
  alTocar(raiz, 'data-ec-cobra', async (_v, b) => {
    const m = misionesDe(p, 'heroe').find((x) => x.id === va.mision)!;
    if (await cobrarMision(c, b, m)) pasa();
  });
  alTocar(raiz, 'data-ec-salta', async (que, b) => {
    if (que !== 'si') { alQueToca(que === 'duda'); alMirar(); return; }
    if (await mandar(c, b, 'saltarCapitulo', { capitulo: va.n })) pasa();
  });
}
