// El informe de un combate, pintado: quién ganó, los dos campos (el tuyo, azul y a la izquierda; el enemigo, rojo y a la derecha) con lo que le queda a cada tropa, y el botín. Los datos, en
// `informeCombate.ts`; su CSS, en `estilos/avisos.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import { nombreDeTropa } from './ejercitos';
import { diaDe, fechaReal } from './estadoCliente';
import { escudo } from './faccionComun';
import type { InformeDeCombate, LadoDelInforme } from './informeCombate';
import { miles } from './juegoVisual';
import { cinta, cuantos, escapar, heroe, letrero } from './piezas';
import { cifra, persona } from './ventanaPlaza';

const cuando = (ms: number): string => `${diaDe(ms)}, ${new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}`;
/** Los héroes que caben en la cabecera de un bando. */
const CABEN = 6;
const nivelDe = (i: InformeDeCombate): number => Math.max(1, Math.min(3, i.nivel || 1));
const caen = (l: LadoDelInforme): number => l.bajasTotales ?? l.bajas.reduce((t, b) => t + b.antes - b.despues, 0);

function gente(p: ProyeccionJugador, i: InformeDeCombate, l: LadoDelInforme | null, mio: boolean): string {
  if (!mio && i.tipo === 'bandidos') return dibujoA(`guarida${nivelDe(i)}`, 104);
  const ids = l?.heroesIds.slice(0, CABEN) ?? [], alto = ids.length > 1 ? 58 : 84;
  return ids.length ? ids.map((id) => { const h = p.heroesVisibles.find((x) => x.heroeId === id); return id === p.heroeId ? heroe(p.heroe.classDefinitionId, alto, 'y') : h ? heroe(h.classDefinitionId, alto) : persona(p, id, alto); }).join('')
    : dibujoA(mio ? 'columna' : 'ejercito', 72);
}

function bando(p: ProyeccionJugador, i: InformeDeCombate, l: LadoDelInforme | null, mio: boolean): string {
  const gana = (i.resultado === 'victoria') === mio, poder = mio ? i.propio.poder : i.poderRival, antes = l?.bajas.reduce((t, b) => t + b.antes, 0) ?? 0, mueren = l ? caen(l) : 0;
  const cuerpo = l && antes ? `<p>${mueren ? `Caen <b>${miles(mueren)}</b> de ${miles(antes)}` : `Siguen los ${miles(antes)}`}<i style="--v:${Math.round((1 - mueren / antes) * 100)}%"></i></p><div class="av-bajas">${l.bajas.map((b) => {
    const nombre = (mio && p.heroe.escuadrones.find((s) => s.id === b.escuadronId)?.nombre) || nombreDeTropa(b.tropaId);
    return `<span${b.despues ? '' : ' class="av-cae"'}${letrero(nombre, [`Entraron ${b.antes} y quedan ${b.despues}.`])} tabindex="0">${b.tropaId ? figura(`t-${b.tropaId}`, 46) : dibujoA('columna', 46)}<i style="--v:${Math.round((b.despues / Math.max(1, b.antes)) * 100)}%"></i><b>${b.despues}${b.antes > b.despues ? `<em>−${b.antes - b.despues}</em>` : ''}</b></span>`;
  }).join('')}</div>`
    : `<div class="av-nadie${gana ? '' : ' av-cae'}">${mio ? '' : dibujoA(i.tipo === 'bandidos' ? `bandidos${nivelDe(i)}` : 'ejercito', 72)}${
      !mio && i.sinCombate ? 'No había defensores con soldados' : l && !i.jugada ? (mueren ? `Caen ${miles(mueren)}` : 'No cae nadie') : i.tipo !== 'bandidos' ? 'No se sabe cuántos cayeron' : gana ? 'Siguen en pie' : 'No queda ninguno'}</div>`;
  return `<section class="${mio ? '' : 'av-ene'}"><h4>${mio ? (p.faccionId ? escudo(p, p.faccionId, 26) : dibujoA('casco', 26)) : i.rivalFaccionId ? escudo(p, i.rivalFaccionId, 26) : dibujoA(i.tipo === 'bandidos' ? `bandidos${nivelDe(i)}` : 'ejercito', 28)}<span>${
    mio ? 'Los tuyos' : escapar(i.rivalNombre)}${i.jugada || i.sinCombate ? '' : `<small>Fuerza ${cifra(poder)}</small>`}</span></h4>${cuerpo}</section>`;
}

const balda = (l: [string, string, number][]): string => `<div class="bp-balda">${l.map(([id, nombre, n]) => `<span${letrero(nombre)} tabindex="0">${dibujoA(id, 38)}<b>${miles(Math.floor(n))}</b></span>`).join('')}</div>`;
const recursos = (r: Record<string, number>): [string, string, number][] => Object.entries(r).filter(([, n]) => n >= 1).map(([k, n]) => [`r-${k}`, RECURSO_NOMBRE[k] ?? k, n]);

function botin(i: InformeDeCombate): string {
  if (i.botin) {
    const l = [...recursos(i.botin.recursos), ...(i.botin.monedas ? [['moneda', i.botin.heroes > 1 ? `Monedas, entre los ${i.botin.heroes} héroes` : 'Monedas', i.botin.monedas] as [string, string, number]] : [])];
    return l.length ? `${cinta('Botín')}${balda(l)}` : `${cinta('Sin botín')}<p class="av-donde">Baja con cada campamento que destruyes en el día.</p>`;
  }
  return (i.cargaGanada ?? 0) >= 1 ? `${cinta('Botín, en tu carro')}<p class="av-donde">${dibujo('cofre')}<b>${miles(Math.floor(i.cargaGanada!))}</b> de carga, entre lo que llevaban y la chatarra.</p>` : '';
}
function pierdes(i: InformeDeCombate): string {
  const l = recursos(i.carroPerdido ?? {});
  return l.length ? `${cinta('Pierdes del carro')}${balda(l)}` : (i.cargaPerdida ?? 0) >= 1 ? `${cinta('Pierdes del carro')}<p class="av-donde">${dibujo('cofre')}<b>${miles(Math.floor(i.cargaPerdida!))}</b> de carga, para el ganador.</p>` : '';
}

export function htmlParte(p: ProyeccionJugador, i: InformeDeCombate): string {
  const gana = i.resultado === 'victoria', herido = i.quedasHerido || (i.tipo === 'bandidos' && !gana && !i.jugada), otros = Math.max(0, (i.heridos ?? 0) - (herido ? 1 : 0));
  return `<div class="av-lid${gana ? '' : ' av-pierde'}"><div>${gente(p, i, i.propio, true)}</div><span>${gana ? dibujoA('laurel', 84) : ''}<b>${gana ? 'Victoria' : 'Derrota'}</b></span><div class="av-ene">${gente(p, i, i.rival, false)}</div></div>
    ${i.momento ? `<p class="av-donde">${cuando(fechaReal(Date.parse(i.momento), p.instante))}${i.jugada ? '. Batalla jugada' : ''}</p>` : ''}
    ${i.experiencia ? `<p class="av-xp">${dibujoA('casco', 24)}<b>+${cifra(i.experiencia.ganada)}</b> de experiencia${i.experiencia.medalla ? `<span>${dibujoA('ob-medalla_heroe_pequena', 24)}${cifra(i.experiencia.medalla)} por tu medalla</span>` : ''}</p>` : ''}
    ${herido || otros ? `<div class="bp-avi${gana ? '' : ' r'}">${dibujoA('peligro', 34)}<p>${herido ? '<b>Quedas herido.</b> No atacas ni persigues hasta que te cures.' : ''}${otros ? ` ${herido ? 'También cae herida más gente' : gana ? 'Heridos del enemigo' : 'Heridos de los tuyos'}: ${cuantos(otros, 'héroe')}.` : ''}</p></div>` : ''}
    <div class="av-lados">${bando(p, i, i.propio, true)}<i class="av-choque">${dibujoA('batalla', 34)}</i>${bando(p, i, i.rival, false)}</div>
    ${botin(i)}${pierdes(i)}`;
}
