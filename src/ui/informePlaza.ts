// Lo que cuenta un Informe comprado en una taberna: la plaza por dentro el día que fue el espía. Lo enseñan la taberna y Tu base › Hazañas. Su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, faccionColor } from '../paletas';
import type { InformePlaza } from '../tiposDominio';
import { barra } from './casillaObjeto';
import { datosCiudad } from './etiquetaCiudad';
import { ROMANO } from './faccionComun';
import { miles } from './juegoVisual';
import { MURO } from './panelMuralla';
import { cinta, cuantos, escapar, lacre, letrero, tropa } from './piezas';
import { nombre, persona } from './ventanaPlaza';

export function hace(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  return min < 1 ? 'un momento' : min < 90 ? `${min}\u00a0min` : min < 60 * 36 ? `${Math.round(min / 60)}\u00a0h` : `${Math.round(min / 1440)}\u00a0d`;
}
/** El lado de una celda de muralla, y el de un edificio en el plano (el informe no dice cuánto ocupa). */
const CELDA = 3, LADO = 5;
const COLOR_DE_MURO = ['#7a5230', '#7a5230', '#8f8578', '#5f6a72'];

const sumar = <T>(xs: T[], clave: (x: T) => string, n: (x: T) => number): [string, number][] => [...xs.reduce((m, x) => m.set(clave(x), (m.get(clave(x)) ?? 0) + n(x)), new Map<string, number>())];

/** El plano: cada edificio en su sitio (en claro, los que están en obra) y las murallas, con lo que falta por levantar en claro y las puertas en oro. */
function plano(i: InformePlaza): string {
  const dentro = i.edificios.filter((e) => e.ambito !== 'mapa'), celdas = i.recintos.flatMap((r) => r.celdas.map((c, j) => ({ x: c.col * CELDA, y: c.row * CELDA, puerta: c.clase === 'puerta', color: COLOR_DE_MURO[r.nivel] ?? COLOR_DE_MURO[3]!, ya: j < r.avance })));
  const xs = [...dentro.flatMap((e) => [e.posicion.x - LADO, e.posicion.x + LADO]), ...celdas.flatMap((c) => [c.x, c.x + CELDA])], ys = [...dentro.flatMap((e) => [e.posicion.y - LADO, e.posicion.y + LADO]), ...celdas.flatMap((c) => [c.y, c.y + CELDA])];
  if (!xs.length) return '';
  const x0 = Math.min(...xs) - 4, y0 = Math.min(...ys) - 4, ancho = Math.max(...xs) + 4 - x0, alto = Math.max(...ys) + 4 - y0;
  return `<svg class="st-plano" viewBox="${x0} ${y0} ${ancho} ${alto}" role="img" aria-label="Plano de la ciudad">${celdas.map((c) => `<rect x="${c.x}" y="${c.y}" width="${CELDA}" height="${CELDA}" fill="${c.puerta ? '#f6c94f' : c.color}"${c.ya ? '' : ' opacity="0.3"'}/>`).join('')}${
    dentro.map((e) => { const l = e.tipo === 'centroUrbano' ? LADO * 1.6 : LADO; return `<rect x="${(e.posicion.x - l / 2).toFixed(1)}" y="${(e.posicion.y - l / 2).toFixed(1)}" width="${l}" height="${l}" fill="${e.tipo === 'vivienda' ? '#d8a86a' : e.tipo === 'centroUrbano' ? '#8a2f1c' : '#a8602c'}" stroke="#5a2412" stroke-width="0.5"${e.estado === 'activo' ? '' : ' opacity="0.45"'}><title>${escapar(EDIFICIO_NOMBRE[e.tipo] ?? e.tipo)}</title></rect>`; }).join('')}</svg>`;
}

export function htmlInformeDePlaza(p: ProyeccionJugador, i: InformePlaza): string {
  const guarnicion = sumar(i.guarnicion, (g) => g.tropaId, (g) => g.cantidad), edificios = sumar(i.edificios, (x) => x.tipo, () => 1).sort((x, y) => y[1] - x[1]), hombres = guarnicion.reduce((t, [, n]) => t + n, 0), pasa = p.instante - i.conocidoEn;
  const faccion = p.facciones.find((f) => f.id === i.faccionId) ?? p.directorioFacciones?.find((f) => f.id === i.faccionId), color = faccionColor(i.faccionId, p.facciones);
  const muros = i.recintos.map((r) => {
    const parte = r.avance / Math.max(1, r.celdas.length), puertas = r.celdas.filter((c) => c.clase === 'puerta').length;
    return `<div class="st-mur">${dibujoA('defensa', 34)}<span><b>${MURO[r.nivel] ?? 'Muralla'}</b><small>${parte < 1 ? `Levantada al ${Math.round(parte * 100)} %` : 'Cerrada'}, ${cuantos(puertas, 'puerta')}</small>${barra(parte)}</span></div>`;
  }).join('');
  return `<div class="st-cabI" style="--faccion:${color}">${dibujoA(`ciudad${Math.max(1, Math.min(5, i.nivel))}`, 76)}<span><h3>${escapar(datosCiudad(p, i.asentamientoId).nombre)}</h3><small>${faccion ? `${escapar(faccion.nombre)}, nivel` : 'Nivel'} ${ROMANO[i.nivel] ?? i.nivel}</small></span>${lacre(`Hace ${hace(pasa)}`, pasa < p.tarifasIntel.informe.cooldownMinutos * 60_000 ? 'v' : pasa < 48 * 3_600_000 ? 'a' : '')}</div>
    <div class="st-dosI" style="--faccion:${color}">${plano(i)}<div>${muros || `<div class="st-mur">${dibujoA('defensa', 34)}<span><b>Sin murallas</b></span></div>`}<div class="st-mur">${dibujoA('columna', 34)}<span><b>${cuantos(hombres, 'hombre')}</b><small>de guarnición</small></span></div></div></div>
    ${cinta(i.heroesIds.length ? 'Héroes dentro' : 'Ningún héroe dentro')}${i.heroesIds.length ? `<div class="st-fila">${i.heroesIds.map((id) => `<span>${persona(p, id, 78)}<b>${nombre(p, id)}</b></span>`).join('')}</div>` : ''}
    ${guarnicion.length ? `${cinta('Su guarnición')}<div class="st-fila" style="--faccion:${color}">${guarnicion.map(([t, n]) => `<span>${tropa(t, 66)}<b>${miles(n)}</b></span>`).join('')}</div>` : ''}
    ${cinta('Lo que tiene levantado')}<div class="st-fila st-eds">${edificios.map(([t, n]) => `<span${letrero(EDIFICIO_NOMBRE[t] ?? t, [`Hay ${n}.`])} tabindex="0">${dibujoA(`e-${t}`, 52)}<b>${n}</b></span>`).join('')}</div><p class="vp-pista">Es lo que se veía entonces. Lo que guarda su almacén no se sabe.</p>`;
}
