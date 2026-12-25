// La taberna › Lo que sabéis: las ciudades que vio el espía y lo que contó el mercader de cada región. Su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { nombreDeRegion } from '../mundo/region';
import type { InformeRegion, OrdenMercado } from '../tiposDominio';
import { estadoCliente } from './estadoCliente';
import type { ContextoPlaza } from './ganchos';
import { hace, htmlInformeDePlaza } from './informePlaza';
import { miles } from './juegoVisual';
import { ciudad, decimal, nombreDeBien, nombreDePlaza, plazo, volver } from './mercadoComun';
import { cinta, escapar, letrero } from './piezas';
import { informesDeOrdenesVigentes, informesDeRegion, ordenesDe, plazasDeLaRegion, type PlazaDeLaRegion } from './tabernaLogica';
import { encargar, facYNivel } from './tabernaMapa';
import { alTocar, reloj, type Pintado } from './ventanaPlaza';

let abierto: string | null = null, region: number | null = null, lista: InformeRegion['tipo'] = 'plazas', bien: string | null = null, buscado = '';
export const abrirInforme = (plazaId: string | null): void => { abierto = plazaId; };
export const abrirRegion = (id: number, tipo: InformeRegion['tipo']): void => { abierto = null; region = id; lista = tipo; bien = null; buscado = ''; };

/** Con cuántas ciudades hace falta buscar. */
const MUCHAS = 6;
/** Para buscar: en minúsculas y sin tildes. */
const llano = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const calla = (gente: string, texto: string): string => `<div class="st-calla">${dibujoA(gente, 84)}<p>${texto}</p></div>`;

const orden = (o: OrdenMercado): string => { const n = miles(Math.floor(o.cantidad - o.cantidadCumplida)), vende = o.tipo === 'venta'; return `<span class="${vende ? 'st-ven' : 'st-com'}"${letrero(`${vende ? 'Venden' : 'Compran'} ${nombreDeBien(o.recurso).toLowerCase()}`, [`${n} a ${decimal(o.precioUnitario)} de oro cada una.`])} tabindex="0"><em>${vende ? 'Vende' : 'Compra'}</em>${dibujoA(`r-${o.recurso}`, 22)}${n}<u>${decimal(o.precioUnitario)}${dibujoA('r-oro', 15)}</u></span>`; };

function htmlVecina(p: ProyeccionJugador, x: PlazaDeLaRegion, ordenes: OrdenMercado[] | null): string {
  const texto = llano(`${x.nombre} ${facYNivel(p, x.id)}`);
  return `<div class="st-vec" data-texto="${escapar(texto)}"${texto.includes(llano(buscado)) ? '' : ' hidden'}>${ciudad(p, x.id, 46)}<span><b>${escapar(x.nombre)}</b><small>${facYNivel(p, x.id)}${x.conocidoEn === undefined ? '' : `. Hace ${hace(p.instante - x.conocidoEn)}`}</small></span>${
    ordenes ? `<span class="st-ords">${ordenes.map(orden).join('')}</span>` : `<button type="button" class="vp-liso" data-ver="${escapar(x.id)}">Verla</button>`}</div>`;
}

function htmlRegion(p: ProyeccionJugador, informes: InformeRegion[]): string {
  const ids = [...new Set(informes.map((x) => x.region))], esta = region !== null && ids.includes(region) ? region : ids[0]!, nombre = (id: number): string => escapar(nombreDeRegion(estadoCliente.mapaCache?.mapa, id));
  const vigente = informesDeOrdenesVigentes(p).find((x) => x.region === esta), plazas = plazasDeLaRegion(p, esta), deOrdenes = vigente && (lista === 'ordenes' || !informes.some((x) => x.region === esta && x.tipo === 'plazas'));
  const elige = (atributos: string, elegida: boolean, texto: string): string => `<button type="button" ${atributos} aria-pressed="${elegida}">${texto}</button>`;
  const conOrdenes = deOrdenes ? plazas.map((x) => ({ x, l: ordenesDe(p, x.id) })) : [], bienes = [...new Set(conOrdenes.flatMap(({ l }) => l.map((o) => o.recurso)))];
  const filas = deOrdenes ? conOrdenes.map(({ x, l }) => ({ x, l: l.filter((o) => !bien || o.recurso === bien) })).filter(({ l }) => l.length).map(({ x, l }) => htmlVecina(p, x, l)) : plazas.map((x) => htmlVecina(p, x, null));
  return `${cinta(nombreDeRegion(estadoCliente.mapaCache?.mapa, esta))}${ids.length > 1 ? `<div class="st-elige" role="group" aria-label="Región">${ids.map((id) => elige(`data-region="${id}"`, id === esta, nombre(id))).join('')}</div>` : ''}
    <div class="st-elige" role="group" aria-label="Qué miras">${vigente && informes.some((x) => x.region === esta && x.tipo === 'plazas') ? `${elige('data-lista="plazas"', !deOrdenes, 'Las ciudades')}${elige('data-lista="ordenes"', Boolean(deOrdenes), 'Compran y venden')}` : ''}${filas.length > MUCHAS ? `<input type="search" placeholder="Buscar" aria-label="Buscar una ciudad o una Facción" value="${escapar(buscado)}" data-buscar>` : ''}</div>
    ${deOrdenes ? `<p class="st-pide">${reloj(`Lo veis ${plazo(vigente.caducaEn! - p.instante)} más`)}. Se comercia desde el Mercado, en Región.</p>${bienes.length > 1 ? `<div class="st-bienes" role="group" aria-label="Qué buscas">${bienes.map((r) => elige(`data-bien="${escapar(r)}"${letrero(nombreDeBien(r), ['Ver quién lo compra y quién lo vende.'])}`, r === bien, dibujoA(`r-${r}`, 28))).join('')}</div>` : ''}` : ''}
    ${filas.join('') || `<p class="st-pide">${deOrdenes ? 'Ninguna ciudad compra ni vende ahora.' : 'No hay más ciudades que las vuestras y las de vuestros enemigos.'}</p>`}`;
}

export function htmlTabernaSabeis(c: ContextoPlaza): Pintado {
  const p = c.proyeccion, informe = p.informesPlaza.find((i) => i.asentamientoId === abierto);
  if (informe) return { encima: volver('Todo lo que sabéis', 'data-todo'), html: htmlInformeDePlaza(p, informe) };
  const region_ = informesDeRegion(p).filter((x) => x.tipo === 'plazas' || informesDeOrdenesVigentes(p).includes(x)), dosDias = 48 * 3_600_000;
  return { html: `${cinta('Ciudades por dentro')}${p.informesPlaza.length ? `<div class="st-tabs2">${[...p.informesPlaza].sort((x, y) => y.conocidoEn - x.conocidoEn).map((i) => `<button type="button" class="st-barro${p.instante - i.conocidoEn > dosDias ? ' st-viejo' : ''}" data-informe-de="${escapar(i.asentamientoId)}">${ciudad(p, i.asentamientoId, 62)}<b>${nombreDePlaza(p, i.asentamientoId)}</b><small>Hace ${hace(p.instante - i.conocidoEn)}</small></button>`).join('')}</div>` : calla('tb-espia', 'Aún no habéis mandado al espía a ninguna ciudad.')}
    ${region_.length ? htmlRegion(p, region_) : `${cinta('La región')}${calla('tb-mercader', 'Un mercader, en la taberna de una ciudad vuestra, os la puede contar.')}`}` };
}

export function cablearTabernaSabeis(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, refrescar } = c;
  alTocar(cuerpo, 'data-todo', () => { abierto = null; refrescar(); });
  alTocar(cuerpo, 'data-informe-de', (id) => { abierto = id; refrescar(); });
  alTocar(cuerpo, 'data-region', (id) => { abrirRegion(Number(id), 'plazas'); refrescar(); });
  alTocar(cuerpo, 'data-lista', (id) => { lista = id as typeof lista; refrescar(); });
  alTocar(cuerpo, 'data-bien', (r) => { bien = bien === r ? null : r; refrescar(); });
  alTocar(cuerpo, 'data-ver', (id) => { const x = plazasDeLaRegion(p, region ?? informesDeRegion(p)[0]!.region).find((y) => y.id === id); if (x) { encargar('mirada', { ...x.posicion, plaza: id }); c.ir('taberna', 'mapa'); } });
  cuerpo.querySelector<HTMLInputElement>('[data-buscar]')?.addEventListener('input', (ev) => {
    buscado = (ev.currentTarget as HTMLInputElement).value;
    cuerpo.querySelectorAll<HTMLElement>('[data-texto]').forEach((x) => { x.hidden = !x.dataset.texto!.includes(llano(buscado)); });
  });
}
