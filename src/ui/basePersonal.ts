// Tu base: todo lo tuyo en una ventana de barro, en cualquier pantalla. Se abre tocando tu medallón, el estandarte «Base» o con la tecla B. Aquí, la ventana y sus seis pestañas; lo de cada
// una, en su fichero (`panelHeroe.ts`, `base*.ts`, `sequito.ts`). Una acción solo sale donde se puede hacer, y quien decide es el motor. Su CSS, en `estilos/base.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { PESTANA_BIENES } from './baseBienes';
import type { ContextoBase, PestanaDeBase } from './baseComun';
import { PESTANA_EQUIPO } from './baseEquipo';
import { PESTANA_HAZANAS } from './baseHazanas';
import { mermadas, PESTANA_TROPAS } from './baseTropas';
import { dibujoDeObjeto, monedas } from './casillaObjeto';
import type { VentanaPlaza } from './ganchos';
import { minutosHerido, PESTANA_HEROE } from './panelHeroe';
import { banda, cabecera, letrero } from './piezas';
import { PESTANA_SEQUITO, sequitoPideAtencion } from './sequito';
import { alTocar, cuerpoConFicha, liderazgo } from './ventanaPlaza';

type Pestana = 'heroe' | 'equipo' | 'tropas' | 'sequito' | 'bienes' | 'hazanas';
interface Def extends PestanaDeBase { nombre: string; dibujo: (p: ProyeccionJugador) => string; pide?: (p: ProyeccionJugador) => number }
const PESTANAS: Record<Pestana, Def> = {
  heroe: { ...PESTANA_HEROE, nombre: 'Héroe', dibujo: (p) => dibujoA(`hy-${p.heroe.classDefinitionId}`, 30), pide: (p) => p.heroe.puntosDeAtributoSinGastar },
  equipo: { ...PESTANA_EQUIPO, nombre: 'Equipo', dibujo: () => dibujoDeObjeto('torso_pesada_bronce', 30) },
  tropas: { ...PESTANA_TROPAS, nombre: 'Tropas', dibujo: () => dibujoA('t-lanceros_mimbre', 30), pide: mermadas },
  sequito: { ...PESTANA_SEQUITO, nombre: 'Séquito', dibujo: () => dibujoA('mercenarios', 30), pide: sequitoPideAtencion },
  bienes: { ...PESTANA_BIENES, nombre: 'Bienes', dibujo: () => dibujoA('alijo', 30) },
  hazanas: { ...PESTANA_HAZANAS, nombre: 'Hazañas', dibujo: () => dibujoA('ob-medalla_heroe_grande', 30) },
};

let abierta: Pestana = 'heroe';
/** Qué se enseña en la ventana: al cambiar de pestaña se olvida el scroll (`pintar`). */
export const ambitoBase = (): string => `base-${abierta}`;
export function elegirPestanaBase(x: Pestana): void {
  if (x !== abierta) PESTANAS[abierta].soltar?.();
  abierta = x;
}

export function htmlBasePersonal(c: ContextoBase): string {
  const p = c.proyeccion, h = p.heroe, x = PESTANAS[abierta].pintar(c);
  const tira = abierta === 'heroe' ? '' : `<span class="bp-tira">${minutosHerido(p) === null ? '' : '<b class="bp-her">Herido</b>'}<span class="vp-medalla"${letrero(`Nivel ${h.nivel}`)}>${h.nivel}</span>${liderazgo(h.liderazgoBase)}${monedas(h.monedas)}</span>`;
  return `<section class="losa vp bp" role="dialog" aria-label="Tu base">${cabecera('Tu base', 'data-base-cerrar', 'casco', tira)}${banda}
    <nav class="losa-lengua bp-pes">${(Object.entries(PESTANAS) as [Pestana, Def][]).map(([id, d]) => { const n = d.pide?.(p) ?? 0; return `<button type="button" data-pestana="${id}" aria-pressed="${id === abierta}">${d.dibujo(p)}<span>${d.nombre}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}</nav>
    ${x.encima ?? ''}${cuerpoConFicha(x)}${x.pie ?? ''}${banda}</section>`;
}

export function cablearBasePersonal(c: ContextoBase): void {
  alTocar(c.cuerpo, 'data-base-cerrar', c.cerrar);
  alTocar(c.cuerpo, 'data-pestana', (x) => { elegirPestanaBase(x as Pestana); c.repintar(); });
  alTocar(c.cuerpo, 'data-ir', (donde) => { const [ventana, parte] = donde.split(':') as [VentanaPlaza, string?]; c.irA(ventana, parte)?.(); });
  PESTANAS[abierta].cablear(c);
}
