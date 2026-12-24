// La ventana de Misiones: las tuyas, con la guía de quien llega, las que sigues en pantalla y tus encargos; las de la plaza donde estás, con su tablón; y las hazañas de tu Facción. Su CSS, en `estilos/misiones.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import { nombrePlaza } from './baseComun';
import { guiaDe } from './capitulos';
import { cablearGuia, htmlLibro, type ContextoGuia } from './guia';
import { esDeGuia, esDelCampamento, laMision, MAX_SEGUIDAS, misionesDe, parteHecha, porCobrar, seguidas, seguimientoDe, verNuevas, type MisionVista } from './misiones';
import { avance, banderin, botonCobrar, cablearMisiones, dibujoDeMision, fichaDeMision, htmlPremios } from './misionesPiezas';
import { banda, cabecera, cinta, escapar, heroe, letrero } from './piezas';
import { ambitoDeTablon, cablearPapeles, cablearTablon, papelDe, pintarTablon, soltarTablon, type ContextoTablon } from './tablon';
import { tablonDePlaza } from './tablonLogica';
import { laSemana } from './tablonSemana';
import { alTocar, cuerpoConFicha, nada, type Pintado } from './ventanaPlaza';

export interface ContextoMisiones extends ContextoTablon, ContextoGuia { cerrar: () => void; abrirTablonDeFaccion: () => void }

type Pestana = 'heroe' | 'plaza' | 'faccion';
const vista: { pestana: Pestana; sel: string } = { pestana: 'heroe', sel: '' };
export const ambitoMisiones = (): string => `misiones-${vista.pestana}-${vista.pestana === 'plaza' ? ambitoDeTablon() : ''}`;
/** Lleva la ventana al tablón de la ciudad. */
export const irAlTablon = (): void => { Object.assign(vista, { pestana: 'plaza', sel: '' }); };

/** Lleva la ventana a esa misión: en «Las tuyas», si la sigues o la cogiste de un tablón. */
export function elegirMision(p: ProyeccionJugador, clave: string): void {
  const [dueno, id] = clave.split(':') as [string, string];
  if (vista.pestana === 'plaza') soltarTablon();
  Object.assign(vista, { pestana: dueno === 'tablon' || seguimientoDe(p, clave).seguida ? 'heroe' : dueno, sel: dueno === 'heroe' && esDeGuia(id) ? '' : clave });
}

const abre = (m: MisionVista): string => `data-ms-ver="${escapar(m.clave)}" aria-pressed="${vista.sel === m.clave}"`;
const DUENO: Partial<Record<MisionVista['dueno'], [string, string, string]>> = {
  plaza: ['ciudad2', 'De la plaza', 'Cuenta lo de todos los vecinos.'], faccion: ['territorio', 'De tu Facción', 'Cuenta lo de todos.'], tablon: ['tribuna', 'Del tablón', 'Lo cogiste tú.'],
};
const deQuien = (m: MisionVista): string => { const d = DUENO[m.dueno]; return d ? `<i class="ms-due"${letrero(d[1], [d[2]])} tabindex="0">${dibujoA(d[0], 20)}</i>` : ''; };
const alFinal = (p: ProyeccionJugador, m: MisionVista): string => (m.estado !== 'cumplida' ? banderin(p, m.clave, m.titulo) : m.quien ? `<small class="fa-mot">${m.quien}</small>` : botonCobrar(m.clave));

const CAMPO = '<svg viewBox="0 0 560 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46Q70 18 150 40T320 34T560 30V90H0Z" fill="#b9bf8a"/><path d="M0 58Q120 38 260 54T560 46V90H0Z" fill="#a3ad6c"/><path d="M0 70Q150 60 300 68T560 62V90H0Z" fill="#c9a466"/><path d="M0 79Q150 71 300 77T560 72" fill="none" stroke="#e9d3a0" stroke-width="7"/></svg>';
/** Una que sigues: tu héroe anda hacia lo que pide, con una piedra por cada paso si son pocos. */
function senda(p: ProyeccionJugador, m: MisionVista): string {
  const hecho = parteHecha(m), pasos = m.condiciones.length === 1 ? m.condiciones[0]!.umbral : 0, x = (v: number): string => `${7 + v * 74}%`;
  const piedras = pasos > 1 && pasos < 11 ? Array.from({ length: pasos - 1 }, (_, i) => `<i${(i + 1) / pasos <= hecho ? ' class="si"' : ''} style="left:${x((i + 1) / pasos)}"></i>`).join('') : '';
  return `<div class="ms-senda${m.estado === 'cumplida' ? ' ms-ya' : ''}"><div class="ms-campo" style="--x:${x(hecho)}">${CAMPO}${piedras}<span class="ms-meta">${dibujoDeMision(p, m, 58)}</span><span class="ms-anda">${heroe(p.heroe.classDefinitionId, 54, 'y')}</span></div>
    <button type="button" class="ms-tit" ${abre(m)}><b>${escapar(m.titulo)}</b><span>${escapar(m.texto)}</span></button>${deQuien(m)}
    <div class="ms-pie"><span class="ms-cuentas">${avance(p, m.condiciones, true)}</span>${htmlPremios(p, m.premios)}${alFinal(p, m)}</div></div>`;
}
function carta(p: ProyeccionJugador, m: MisionVista): string {
  return `<div class="ms-carta${m.estado === 'cumplida' ? ' ms-ya' : ''}"><button type="button" class="ms-abre" ${abre(m)}><span class="ms-med">${dibujoDeMision(p, m, 40)}</span><span><b>${escapar(m.titulo)}${seguimientoDe(p, m.clave).nueva ? '<em>Nueva</em>' : ''}</b>${escapar(m.texto)}</span></button>
    <div class="ms-pie">${avance(p, m.condiciones, true)}</div><div class="ms-pie">${htmlPremios(p, m.premios)}${alFinal(p, m)}</div></div>`;
}
const cartas = (p: ProyeccionJugador, titulo: string, l: MisionVista[]): string => (l.length ? `${cinta(titulo)}<div class="ms-dos">${l.map((m) => carta(p, m)).join('')}</div>` : '');

/** Las de un dueño: lo cumplido, lo que sigues (en «Las tuyas»), lo que está en curso y, en coronas, lo hecho. */
function lista(p: ProyeccionJugador, dueno: Pestana): string {
  const mia = (m: MisionVista): boolean => (esDeGuia(m.id) ? !guiaDe(p) : !esDelCampamento(m.id) || m.estado !== 'activa');
  const l = dueno === 'heroe' ? [...misionesDe(p, dueno).filter(mia), ...misionesDe(p, 'tablon')] : misionesDe(p, dueno), mias = dueno === 'heroe' ? seguidas(p) : [], resto = l.filter((m) => !mias.some((x) => x.clave === m.clave)), hechas = l.filter((m) => m.estado === 'reclamada'), activas = resto.filter((m) => m.estado === 'activa');
  const enPantalla = dueno !== 'heroe' ? '' : `${cinta(mias.length ? `En pantalla: ${mias.length} de ${MAX_SEGUIDAS}` : 'En pantalla')}${mias.map((m) => senda(p, m)).join('') || `<p class="ms-vacia">${dibujo('banderin')}Toca el banderín de una misión y la verás siempre en pantalla.</p>`}`;
  return `${cartas(p, 'Cumplidas', resto.filter((m) => m.estado === 'cumplida'))}${enPantalla}${cartas(p, 'Encargos', activas.filter((m) => m.dueno === 'tablon'))}${cartas(p, 'En curso', activas.filter((m) => m.dueno !== 'tablon'))}${
    hechas.length ? `${cinta(`Hechas: ${hechas.length}`)}<div class="ms-hechas">${hechas.map((m) => `<button type="button" ${abre(m)} aria-label="${escapar(m.titulo)}"${letrero(m.titulo, [`${m.texto}.`])}>${dibujoA('laurel', 50)}${dibujoDeMision(p, m, 30)}</button>`).join('')}</div>` : ''}`;
}

function pintarPestana(p: ProyeccionJugador): Pintado {
  const tablon = vista.pestana === 'plaza' ? tablonDePlaza(p) : undefined, m = laMision(p, vista.sel), ficha = m && (papelDe(p, m) || fichaDeMision(p, m));
  if (tablon) { const x = pintarTablon(p, tablon, `${laSemana(p, tablon)}${lista(p, 'plaza')}`); return x.pie ? x : { ...x, ficha }; }
  const g = vista.pestana === 'heroe' && guiaDe(p), l = `${g ? htmlLibro(p, g) : ''}${lista(p, vista.pestana)}`;
  return {
    html: vista.pestana !== 'faccion' ? l : `<div class="bp-lin"><button type="button" class="vp-liso" data-ms-tablon>${dibujoA('tribuna', 28)}Tablón de la Facción</button></div>${l || nada('misiones', 'Un momento', 'Están llegando las hazañas.')}`,
    ficha,
  };
}

const CERRAR = 'data-ms-cerrar';
export function htmlMisiones(p: ProyeccionJugador): string {
  const plaza = p.misiones?.plazaId ?? tablonDePlaza(p)?.id, pestanas: [Pestana, string, string][] = [['heroe', 'Las tuyas', 'casco'], ...(plaza ? [['plaza', nombrePlaza(p, plaza), 'ciudad4'] as [Pestana, string, string]] : []), ...(p.faccionId ? [['faccion', 'Facción', 'territorio'] as [Pestana, string, string]] : [])];
  if (!pestanas.some(([id]) => id === vista.pestana)) Object.assign(vista, { pestana: 'heroe', sel: '' });
  const x = pintarPestana(p);
  return `<section class="losa vp bp fa ms" role="dialog" aria-label="Misiones">${cabecera('Misiones', CERRAR, 'misiones')}${banda}
    <nav class="losa-lengua bp-pes fa-pes">${pestanas.map(([id, nombre, d]) => { const n = porCobrar(p, id); return `<button type="button" data-ms-ir="${id}" aria-pressed="${id === vista.pestana}">${dibujoA(d, 30)}<span>${escapar(nombre)}</span>${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}</nav>
    ${cuerpoConFicha(x)}${x.pie ?? ''}${banda}</section>`;
}

/** Cuánto se ve una lista antes de que lo nuevo deje de serlo. */
const MS_DE_NUEVA = 4000;
export function cablearVentanaMisiones(c: ContextoMisiones): void {
  const p = c.proyeccion, tablon = vista.pestana === 'plaza' ? tablonDePlaza(p) : undefined, pestana = vista.pestana;
  setTimeout(() => { if (c.cuerpo.isConnected && !c.cuerpo.hidden && vista.pestana === pestana) verNuevas(p, pestana); }, MS_DE_NUEVA);
  alTocar(c.cuerpo, CERRAR, c.cerrar);
  alTocar(c.cuerpo, 'data-ms-ir', (x) => { soltarTablon(); Object.assign(vista, { pestana: x, sel: '' }); c.repintar(); });
  alTocar(c.cuerpo, 'data-ms-ver', (x) => { vista.sel = vista.sel === x ? '' : x; c.repintar(); });
  alTocar(c.cuerpo, 'data-ficha-x', () => { vista.sel = ''; c.repintar(); });
  alTocar(c.cuerpo, 'data-ms-tablon', c.abrirTablonDeFaccion);
  const g = pestana === 'heroe' && guiaDe(p);
  if (g) cablearGuia(c.cuerpo, g, c, c.repintar);
  cablearMisiones(c.cuerpo, p, c.ejecutar, c.repintar);
  cablearPapeles(c);
  if (tablon) cablearTablon(c, tablon);
}
