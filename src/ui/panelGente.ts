// La ciudad › Gente: cuántos son, las tres clases en su friso, qué los mueve y una Vivienda más.
import { dibujoA, figura } from '../dibujos/dibujos';
import { movimientoDePoblacion, textoRitmo, type FactorPob } from './crecimientoPoblacion';
import type { ContextoPlaza } from './ganchos';
import { duracion, miles } from './juegoVisual';
import { nivelMaximo, poblacionDePlaza } from './panelCentro';
import { construibles } from './panelObras';
import { acto, cinta, escapar, letrero } from './piezas';
import { alTocar, mandar, motivoDePago, precio, reloj } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const QUE_HACEN = { pesants: 'Trabajan la tierra, el bosque y los molinos.', artesanos: 'Trabajan en los talleres.', nobleza: 'Viven en el Palacio y pagan más oro.' };
const MUNECOS = 9;

const ritmo = (n: number): string => (n > 0 ? `<i class="vp-sube">▲ ${textoRitmo(n).replace(/^\+/, '')} por minuto</i>` : n < 0 ? `<i class="vp-baja">▼ ${textoRitmo(n).replace(/^[−-]/, '')} por minuto</i>` : '<i class="vp-baja">No crece</i>');

/** Lo que mueve a la gente; si hay ventana donde cambiarlo, lleva a ella. */
function mueve(c: ContextoPlaza, titulo: string, lista: FactorPob[], clase: string, clave = -1): string {
  if (!lista.length) return '';
  return `${cinta(titulo)}<div class="vp-mvs">${lista.map((f, i) => {
    const ir = f.ir && (f.ir[0] !== 'construccion' || c.cargo) ? f.ir : undefined, dentro = `${dibujoA(f.id, 28)}<span>${escapar(f.titulo)}</span><b>${escapar(f.valor)}</b>`, comun = `class="vp-mv ${clase}${i === clave ? ' vp-peor' : ''}"${letrero(f.titulo, [f.nota, ...(i === clave && lista.length > 1 ? ['Es lo que más frena ahora.'] : [])])}`;
    return ir ? `<button type="button" ${comun} data-ir="${ir.join(':')}">${dentro}</button>` : `<span ${comun} tabindex="0">${dentro}</span>`;
  }).join('')}</div>`;
}

export function htmlGente(c: ContextoPlaza): { html: string } {
  const { asentamiento: a } = c, pob = poblacionDePlaza(a, c.refrescar), mov = movimientoDePoblacion(a, c.refrescar);
  if (!pob || !mov) return { html: '' };
  const total = Math.floor(pob.total), camas = pob.clases.every((x) => x.sitio !== null) ? pob.clases.reduce((t, x) => t + x.sitio!, 0) : undefined, tope = pob.techo ?? camas ?? total, tubo = (n: number): number => Math.min(100, Math.round((n / Math.max(1, tope)) * 100));
  const casa = c.cargo ? construibles(a, c.cargo).find((x) => x.tipo === 'vivienda') : undefined, no = casa && motivoDePago(a, casa.coste), sube = a.nivel < nivelMaximo();
  const friso = pob.clases.map((x, i) => {
    const tiene = Math.floor(x.tiene), de = x.sitio ?? tiene, llenos = tiene ? Math.max(1, Math.min(MUNECOS, Math.round((tiene / Math.max(1, de)) * MUNECOS))) : 0;
    return `<div class="vp-friso vp-f${i}"${letrero(x.nombre, [QUE_HACEN[x.id]])} tabindex="0"><div class="vp-proc" aria-hidden="true">${Array.from({ length: MUNECOS }, (_, j) => `<span${j < llenos ? '' : ' class="no"'}>${figura(`g-${x.id}`, 82)}</span>`).join('')}</div><div class="vp-lei"><b>${x.nombre}</b><span><strong>${miles(tiene)}</strong>${x.sitio === null ? '' : ` de ${miles(x.sitio)}`}</span>${ritmo(mov.porClase[i] ?? 0)}${x.meta && sube ? `<small${tiene >= x.meta ? ' class="vp-ok"' : ''}>Nivel ${romano(pob.nivelMeta)}: ${miles(x.meta)}</small>` : ''}</div></div>`;
  }).join('');
  return {
    html: `<div class="vp-censo"><span><b>${miles(total)}</b> almas</span>${ritmo(mov.total)}<span class="vp-tubo" style="--l:${tubo(total)}%;--m:${tubo(camas ?? 0)}%"${letrero('Cuántos caben', ['La raya de puntos son las camas que hay.', ...(pob.techo ? [`El final, el tope del nivel ${romano(a.nivel)}.`] : [])])} tabindex="0">${camas === undefined ? '' : '<u></u>'}</span><small>${[camas === undefined ? '' : `Hay casa para ${miles(camas)}.`, pob.techo ? `En el nivel ${romano(a.nivel)} caben ${miles(pob.techo)}.` : '', pob.metaTotal && sube ? `El nivel ${romano(pob.nivelMeta)} pide ${miles(pob.metaTotal)} almas.` : ''].filter(Boolean).join(' ')}</small></div>${friso}
      ${mueve(c, 'Qué hace que crezca', mov.ayuda, '')}${mueve(c, 'Qué la frena', mov.frena, 'vp-fr', mov.clave)}${mueve(c, 'Qué ayudaría', mov.podria, 'vp-po')}
      ${casa ? `<div class="vp-casa">${dibujoA('e-vivienda', 58)}<span><b>Una Vivienda más</b>${pob.porVivienda}</span>${precio(a, casa.coste)}${no ? '' : reloj(duracion(casa.minutos))}${acto(no || 'Construir', 'data-una-casa', { apagado: Boolean(no) })}</div>` : ''}
      <p class="vp-pista">Los ritmos son aproximados: se calculan con lo que se ve de la plaza.</p>`,
  };
}

export function cablearGente(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-una-casa', (_v, b) => void mandar(c, b, 'anadirEdificioManualmente', { asentamientoId: c.asentamiento.id, cargo: c.cargo, tipo: 'vivienda' }));
}
