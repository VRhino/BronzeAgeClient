// La ventana de Facción (maqueta aprobada por Víctor): Reino, Ciudades, Gente, Diplomacia, Saber y Tablón; y, para quien no tiene ninguna, entrar en una o fundar la suya. Aquí, la ventana;
// lo de cada pestaña, en su fichero `faccion*.ts`. Una acción solo sale a quien puede hacerla, y quien decide es el motor. Su CSS, en `estilos/faccion.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { ciudadesPiden, PESTANA_CIUDADES } from './faccionCiudades';
import { dibujoDeTrato, escudo, vista, type ContextoFaccion, type PestanaDeFaccion, type PestanaFaccion } from './faccionComun';
import { diplomaciaPide, PESTANA_DIPLOMACIA } from './faccionDiplomacia';
import { gentePide, PESTANA_GENTE } from './faccionGente';
import { miFaccion, soyRecluta, soyRey } from './faccionLogica';
import { cablearSinFaccion, ladoSinFaccion, pintarSinFaccion } from './faccionNueva';
import { PESTANA_REINO } from './faccionReino';
import { PESTANA_SABER, saberPide } from './faccionSaber';
import { PESTANA_TABLON, tablonPide } from './faccionTablon';
import { banda, cabecera, letrero } from './piezas';
import { ambitoDeTablon } from './tablon';
import { alTocar, cuerpoConFicha, nada } from './ventanaPlaza';

interface Def extends PestanaDeFaccion { nombre: string; dibujo: (p: ProyeccionJugador) => string; pide?: (p: ProyeccionJugador) => number }
const PESTANAS: Record<PestanaFaccion, Def> = {
  reino: { ...PESTANA_REINO, nombre: 'Reino', dibujo: () => dibujoA('tronoGrande', 30) },
  ciudades: { ...PESTANA_CIUDADES, nombre: 'Ciudades', dibujo: () => dibujoA('ciudad4', 30), pide: ciudadesPiden },
  gente: { ...PESTANA_GENTE, nombre: 'Gente', dibujo: () => dibujoA('compania', 30), pide: gentePide },
  diplomacia: { ...PESTANA_DIPLOMACIA, nombre: 'Diplomacia', dibujo: (p) => dibujoDeTrato(p, 'alianza', '', 30), pide: diplomaciaPide },
  saber: { ...PESTANA_SABER, nombre: 'Saber', dibujo: () => dibujoA('lira', 30), pide: saberPide },
  tablon: { ...PESTANA_TABLON, nombre: 'Tablón', dibujo: () => dibujoA('tribuna', 30), pide: tablonPide },
};

/** Qué se enseña en la ventana: al cambiar de pestaña se olvida el scroll (`pintar`). */
export const ambitoFaccion = (p: ProyeccionJugador): string => (p.faccionId ? `faccion-${vista.pestana}-${vista.pestana === 'tablon' ? ambitoDeTablon() : ''}` : `sin-faccion-${ladoSinFaccion()}`);
export function elegirEnFaccion(pestana: PestanaFaccion, sel = ''): void {
  if (pestana !== vista.pestana) PESTANAS[vista.pestana].soltar?.();
  Object.assign(vista, { pestana, sel });
}

const marco = (cabeza: string, dentro: string): string => `<section class="losa vp bp fa" role="dialog" aria-label="Facción">${cabeza}${banda}${dentro}${banda}</section>`;
const CERRAR = 'data-fa-cerrar';

export function htmlFaccion(p: ProyeccionJugador, repintar: () => void): string {
  const f = miFaccion(p);
  if (!f && p.faccionId) return marco(cabecera('Facción', CERRAR), `<div class="losa-cuerpo">${nada('trono', 'Un momento', 'Está llegando tu Facción.')}</div>`);
  if (!f) {
    const x = pintarSinFaccion(p);
    return marco(cabecera('Sin Facción', CERRAR, 'territorio'), `${x.lengua ?? ''}${cuerpoConFicha(x)}${x.pie ?? ''}`);
  }
  const x = PESTANAS[vista.pestana].pintar(p, repintar), cargo = soyRey(p) ? 'Rey' : f.embajadorId === p.heroeId ? 'Embajador' : soyRecluta(p) ? 'Recluta' : p.heroe.contratado ? 'Mercenario' : 'Miembro';
  const tira = `<span class="bp-tira"><b class="fa-cargo">${cargo}</b><span class="vp-medalla"${letrero(`Nivel ${f.nivel}`, ['El de la Facción. Sube con lo que hacéis todos.'])} tabindex="0">${f.nivel}</span></span>`;
  return marco(cabecera(f.nombre, CERRAR, '', tira).replace('<header>', `<header>${escudo(p, f.id, 36)}`), `
    <nav class="losa-lengua bp-pes fa-pes">${(Object.entries(PESTANAS) as [PestanaFaccion, Def][]).map(([id, d]) => { const n = d.pide?.(p) ?? 0; return `<button type="button" data-fa-ir="${id}:" aria-pressed="${id === vista.pestana}">${d.dibujo(p)}<span>${d.nombre}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}</nav>
    ${x.encima ?? ''}${cuerpoConFicha(x)}${x.pie ?? ''}`);
}

export function cablearFaccion(c: ContextoFaccion): void {
  alTocar(c.cuerpo, CERRAR, c.cerrar);
  if (!miFaccion(c.proyeccion)) { if (!c.proyeccion.faccionId) cablearSinFaccion(c); return; }
  const ve = (pestana: PestanaFaccion, sel: string): void => { elegirEnFaccion(pestana, sel); c.repintar(); };
  alTocar(c.cuerpo, 'data-fa-ir', (x) => {
    const [pestana, ...resto] = x.split(':'), sel = resto.join(':');
    ve(pestana as PestanaFaccion, pestana === vista.pestana && sel === vista.sel ? '' : sel);
  });
  alTocar(c.cuerpo, 'data-ficha-x', () => ve(vista.pestana, ''));
  alTocar(c.cuerpo, 'data-fa-mapa', (punto) => { const [x, y] = punto.split(',').map(Number); c.verEnMapa({ x: x!, y: y! }); });
  PESTANAS[vista.pestana].cablear(c);
}
