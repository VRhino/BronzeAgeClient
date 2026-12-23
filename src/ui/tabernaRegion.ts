// La taberna regional (tanda 69, motor d0326fd; Niebla_De_Guerra §6.3, Comercio_Caravanas §5.8.10, Mercenarios_Por_Contrato §3.3):
//  - en la taberna de una plaza propia, el Rey, el Embajador o el Gobernador (dentro) compran el informe de la región del relieve donde está la plaza:
//    el de `plazas` (sus fichas pasan a la memoria de la Facción) o el de `ordenes` (sus órdenes de mercado llegan en la VISTA unos minutos);
//  - con un informe de órdenes vigente, el Mercado de cualquier plaza propia enseña esas órdenes (`mercadoRegion.ts`);
//  - con la Taberna activa, la ventana Mercenarios de la plaza (pestaña «Contratar») enseña el tablón de los campamentos de su región (`Asentamiento.mercenariosRegion`) y se contrata desde ahí, pagando con
//    el almacén de la plaza (los mismos tres cargos) o con monedas;
//  - en «Tus informes de región», cada informe con algo que ver abre lo que trae (0.198.0): sus plazas con un buscador y, en el de órdenes, las
//    órdenes de compra y de venta de cada plaza.
// Quien valida es el motor; aquí se enseña solo lo que el jugador puede hacer (regla de Víctor).
import type { ProyeccionJugador } from '../apiCliente';
import { aLaPuerta } from './puerta';
import { svgSigilo } from '../sigilo/sigilo';
import { nombreDeRegion, regionEn, type Region } from '../mundo/region';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, InformeRegion, OrdenMercado, Point } from '../tiposDominio';
import { ayuda } from './ayuda';
import { mostrar as mostrarAviso } from './avisos';
import { fuenteDeVale, type FuenteDeContrato } from './columnaQuePaga';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { medallonNivel } from './juegoVisual';
import { cablearTablonMercenarios, enGuerraCon, htmlTablonMercenarios } from './mercenarios';

type Escapar = (valor: string) => string;
type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

const mapa = () => estadoCliente.mapaCache?.mapa;
const miFaccion = (p: ProyeccionJugador) => p.facciones.find((f) => f.id === p.faccionId);

/** La región del relieve donde está la plaza (la de su posición, como el motor); `null` sin el mundo cargado. */
const regionDePlaza = (a: { posicion: Point }): Region | null => regionEn(mapa(), a.posicion);

export const tabernaActiva = (a: Asentamiento): boolean => (a.edificios ?? []).some((x) => x.tipo === 'taberna' && x.estado === 'activo');

/** ¿Compra intel en la taberna de `a`? El Rey, el Embajador o el Gobernador de esa plaza de su Facción, dentro de ella o con su columna a la puerta si `puertaVale` (la intel sí; contratar con el almacén de la plaza, solo dentro) (`compraIntel` del motor). */
export function compraIntelEn(p: ProyeccionJugador, a: Asentamiento, puertaVale = false): boolean {
  if (!p.faccionId || a.faccionId !== p.faccionId) return false;
  const u = p.heroe.ubicacion;
  const dentro = u.tipo === 'asentamiento' && u.asentamientoId === a.id;
  // con la columna a su puerta también (`resolver_compra` del motor; 0.193.0)
  const columna = puertaVale ? (p.ejercitos ?? []).find((c) => c.participantes.some((x) => x.heroeId === p.heroeId)) : undefined;
  const aLaPuertaDeLaPlaza = columna !== undefined && aLaPuerta(p, columna.posicionActual, a.posicion);
  if (!dentro && !aLaPuertaDeLaPlaza) return false;
  const f = miFaccion(p);
  const gobernador = a.cargos?.gobernadorId === p.heroeId || Boolean(f?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos.includes(`gobernador@${a.id}`));
  return f?.reyId === p.heroeId || f?.embajadorId === p.heroeId || gobernador;
}

/** Los informes de región de tu Facción (`Faccion.informesRegion`): siguen en la lista hasta la próxima compra, aunque ya caducaran. */
const informesDeRegion = (p: ProyeccionJugador): InformeRegion[] => miFaccion(p)?.informesRegion ?? [];

/** Los informes de órdenes que aún dejan ver las órdenes de su región. */
export const informesDeOrdenesVigentes = (p: ProyeccionJugador): InformeRegion[] =>
  informesDeRegion(p).filter((x) => x.tipo === 'ordenes' && x.caducaEn !== undefined && x.caducaEn > p.instante);

const TIPO: Record<InformeRegion['tipo'], { icono: string; nombre: string }> = {
  plazas: { icono: '🏛', nombre: 'Plazas' },
  ordenes: { icono: '⚖', nombre: 'Órdenes de mercado' },
};

// ---------------------------------------------------------------- La taberna: comprar el informe

/** La tarjeta «Informe de la región» de la taberna de la plaza `a`, con lo que hay en su almacén (`oroPlaza`). Vacía si no lo puedes comprar. */
export function htmlServicioRegion(p: ProyeccionJugador, a: Asentamiento, oroPlaza: number, e: Escapar): string {
  if (!compraIntelEn(p, a, true) || !tabernaActiva(a)) return '';
  const t = p.tarifasIntel.region;
  const region = regionDePlaza(a);
  const dura = textoEnTiempoReal(t.caducidadMinutos * 60_000);
  const fila = (tipo: InformeRegion['tipo'], titulo: string, texto: string): string => {
    const previo = region ? informesDeRegion(p).find((x) => x.region === region.id && x.tipo === tipo) : undefined;
    const libre = previo && previo.libreEn > p.instante ? previo.libreEn : null;
    const vigente = previo?.caducaEn !== undefined && previo.caducaEn > p.instante ? previo.caducaEn : null;
    const caro = t.oro > oroPlaza;
    const boton = libre !== null
      ? `<button class="intel-comprar" type="button" disabled>Otra vez en ${textoEnTiempoReal(libre - p.instante)}</button>`
      : `<button class="intel-comprar" type="button" data-region-comprar="${tipo}"${caro ? ` disabled title="El almacén de la plaza no tiene ${t.oro} de oro"` : ''}>Comprar <span class="intel-precio${caro ? ' falta' : ''}">🪙 ${t.oro}</span></button>`;
    return `<div class="intel-region-fila">
      <span class="intel-region-icono" aria-hidden="true">${TIPO[tipo].icono}</span>
      <span class="intel-region-texto"><b>${titulo}</b><small>${texto}</small>${vigente !== null ? `<em>A la vista ${textoEnTiempoReal(vigente - p.instante)} más</em>` : ''}</span>
      ${boton}
    </div>`;
  };
  const info = ayuda('plaza:intel-region', `Lo que se sabe de toda la región del relieve donde está esta plaza. Entran sus plazas que no son de tu Facción ni de una Facción en guerra con la tuya. Cada informe cuesta ${t.oro} de oro del almacén de la plaza y no se repite hasta dentro de ${textoEnTiempoReal(t.cooldownMinutos * 60_000)}. Nadie se entera.`);
  return `<section class="intel-servicio intel-region">
    <div class="intel-servicio-cab"><span class="intel-servicio-icono" aria-hidden="true">🗺</span><span><strong>Informe de la región</strong><small>${e(region?.nombre ?? 'La región de esta plaza')}</small></span>${info}</div>
    ${fila('plazas', 'Sus plazas', 'Nombre, Facción, nivel y sitio de cada una, en tu memoria.')}
    ${fila('ordenes', 'Sus órdenes de mercado', `Las ves ${dura}; para tomarlas desde el Mercado de tus plazas hace falta un acuerdo comercial con su Facción.`)}
  </section>`;
}

// ---------------------------------------------------------------- Lo comprado: ver lo que trae cada informe (0.198.0, Víctor 2026-11-10)

const claveInforme = (x: InformeRegion): string => `${x.region}:${x.tipo}`;
const vigenteInforme = (p: ProyeccionJugador, x: InformeRegion): boolean => x.caducaEn !== undefined && x.caducaEn > p.instante;
/** ¿Hay algo que ver? El de plazas siempre (sus fichas están en tu memoria); el de órdenes, solo mientras se ven. */
const seAbre = (p: ProyeccionJugador, x: InformeRegion): boolean => x.tipo === 'plazas' || vigenteInforme(p, x);

// Lo abierto y lo buscado sobreviven a los repintados del sondeo: un informe abierto a la vez y, en el de órdenes, una plaza a la vez.
let informeAbierto: string | null = null;
let plazaAbierta: string | null = null;
const buscado = new Map<string, string>();

/** Para buscar: en minúsculas y sin tildes. */
const normalizar = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const nombreDeFaccion = (p: ProyeccionJugador, id: string): string =>
  p.facciones.find((f) => f.id === id)?.nombre ?? p.directorioFacciones?.find((f) => f.id === id)?.nombre ?? '';
/** El blasón de la Facción dueña (el sigilo completo, como en la etiqueta de la ciudad), o nada si no se sabe. */
const blasonDe = (p: ProyeccionJugador, id: string): string => {
  const sigilo = p.facciones.find((f) => f.id === id)?.sigilo ?? p.directorioFacciones?.find((f) => f.id === id)?.sigilo;
  return `<span class="region-plaza-blason" aria-hidden="true">${sigilo ? svgSigilo(sigilo, 30) : ''}</span>`;
};

export interface PlazaDeLaRegion { id: string; nombre: string; faccionId: string; nivel: number; posicion: Point; conocidoEn?: number }

/** Las plazas de la región `region` que entran en su informe, con lo que sabes de ellas (lo que ves ahora gana a la memoria): sin las de tu
 * Facción ni las de una Facción en guerra con la tuya, como el motor. Por nombre. Vacío sin el mundo cargado. */
export function plazasDeLaRegion(p: ProyeccionJugador, region: number): PlazaDeLaRegion[] {
  const guerra = enGuerraCon(p);
  const m = new Map<string, PlazaDeLaRegion>();
  for (const a of p.asentamientosConocidos) m.set(a.asentamientoId, { id: a.asentamientoId, nombre: a.nombre ?? a.asentamientoId, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, conocidoEn: a.conocidoEn });
  for (const a of p.asentamientosAvistados) m.set(a.id, { id: a.id, nombre: a.nombre ?? a.id, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion });
  return [...m.values()]
    .filter((x) => x.faccionId !== p.faccionId && !guerra.has(x.faccionId) && regionEn(mapa(), x.posicion)?.id === region)
    .sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}

/** Las órdenes activas que se ven de la plaza `id` (lo que trae el informe de órdenes): primero las de venta. */
const ordenesDe = (p: ProyeccionJugador, id: string): OrdenMercado[] =>
  (p.ordenes ?? []).filter((o) => o.asentamientoId === id && o.estado === 'activa' && o.cantidad - o.cantidadCumplida > 0)
    .sort((x, y) => (x.tipo === y.tipo ? 0 : x.tipo === 'venta' ? -1 : 1));

/** Una orden de la región, solo para verla (se toma desde el Mercado de tus plazas, en «Región»). */
function filaDeOrden(p: ProyeccionJugador, o: OrdenMercado, e: Escapar): string {
  const pendiente = Math.floor(o.cantidad - o.cantidadCumplida);
  return `<div class="region-orden ${o.tipo}">
    <span class="orden-ficha-icono">${RECURSO_ICONO[o.recurso] ?? '📦'}<i>${o.tipo === 'venta' ? '▲' : '▼'}</i></span>
    <span class="region-orden-cuerpo"><b>${o.tipo === 'venta' ? 'Vende' : 'Compra'} ${pendiente} ${e(RECURSO_NOMBRE[o.recurso] ?? o.recurso)}</b><small>🪙 ${o.precioUnitario.toFixed(2)} c/u · caduca en ${textoEnTiempoReal(o.expiraEn - p.instante)}</small></span>
  </div>`;
}

/** Lo que trae el informe `x`: la lista de las plazas de su región con un buscador arriba; en el de órdenes, cada plaza con órdenes se abre en
 * un detalle con sus órdenes de compra y de venta. */
function htmlResultadoInforme(p: ProyeccionJugador, x: InformeRegion, e: Escapar): string {
  const clave = claveInforme(x);
  const q = buscado.get(clave) ?? '';
  const n = normalizar(q);
  const plazas = plazasDeLaRegion(p, x.region);
  const region = nombreDeRegion(mapa(), x.region);
  const fila = (pl: PlazaDeLaRegion): string => {
    const faccion = nombreDeFaccion(p, pl.faccionId);
    const texto = normalizar(`${pl.nombre} ${faccion}`);
    const oculta = n !== '' && !texto.includes(n);
    const de = [faccion, `📍 ${Math.round(pl.posicion.x)}, ${Math.round(pl.posicion.y)}`, pl.conocidoEn === undefined ? 'a la vista' : `de hace ${textoEnTiempoReal(p.instante - pl.conocidoEn)}`].filter(Boolean).join(' · ');
    const cuerpo = `${blasonDe(p, pl.faccionId)}<span class="region-plaza-fila-texto"><b>${e(pl.nombre)}</b><small>${e(de)}</small></span>${medallonNivel(pl.nivel)}`;
    if (x.tipo === 'plazas') return `<div class="region-plaza-fila" data-region-texto="${e(texto)}"${oculta ? ' hidden' : ''}>${cuerpo}</div>`;
    const ordenes = ordenesDe(p, pl.id);
    if (ordenes.length === 0) return `<div class="region-plaza-fila sin-ordenes" data-region-texto="${e(texto)}"${oculta ? ' hidden' : ''}>${cuerpo}<small class="region-plaza-cuenta">sin órdenes</small></div>`;
    const ventas = ordenes.filter((o) => o.tipo === 'venta').length;
    const compras = ordenes.length - ventas;
    const abierta = plazaAbierta === pl.id;
    const cuenta = `${ventas ? `<span class="region-cuenta venta" title="Órdenes de venta">▲ ${ventas}</span>` : ''}${compras ? `<span class="region-cuenta compra" title="Órdenes de compra">▼ ${compras}</span>` : ''}`;
    return `<div class="region-plaza-item" data-region-texto="${e(texto)}"${oculta ? ' hidden' : ''}>
      <button type="button" class="region-plaza-fila region-plaza-boton${abierta ? ' abierta' : ''}" data-region-plaza="${e(pl.id)}" aria-expanded="${abierta}" title="${e(abierta ? 'Cerrar' : `Ver las órdenes de ${pl.nombre}`)}">${cuerpo}<span class="region-plaza-cuenta">${cuenta}</span><span class="region-plaza-flecha" aria-hidden="true">${abierta ? '▴' : '▾'}</span></button>
      ${abierta ? `<div class="region-plaza-ordenes">${ordenes.map((o) => filaDeOrden(p, o, e)).join('')}</div>` : ''}
    </div>`;
  };
  const visibles = plazas.filter((pl) => n === '' || normalizar(`${pl.nombre} ${nombreDeFaccion(p, pl.faccionId)}`).includes(n)).length;
  const titulo = x.tipo === 'plazas' ? `Las plazas de ${region}` : `Las órdenes de mercado de ${region}`;
  const sub = x.tipo === 'plazas'
    ? `Compraste el informe hace ${textoEnTiempoReal(p.instante - x.compradoEn)}: sus fichas están en tu memoria.`
    : `Se ven ${textoEnTiempoReal(x.caducaEn! - p.instante)} más. Pulsa una plaza para ver sus órdenes; se toman desde el Mercado de tus plazas, en «Región».`;
  const vacio = x.tipo === 'plazas' ? 'No hay ninguna plaza en esa región que no sea de tu Facción o de una Facción en guerra con ella.' : 'Ninguna plaza de esa región tiene órdenes que se vean.';
  return `<section class="region-resultado" data-region-resultado="${clave}">
    <div class="region-resultado-cab"><span aria-hidden="true">${TIPO[x.tipo].icono}</span><span><strong>${e(titulo)}</strong><small>${e(sub)}</small></span><span class="obra-chip">${plazas.length}</span></div>
    ${plazas.length === 0 ? `<p class="mapa-lista-vacia">${vacio}</p>` : `<input class="form-input region-buscar" type="search" placeholder="Buscar plaza o Facción…" autocomplete="off" aria-label="Buscar plaza o Facción" data-region-buscar="${clave}" value="${e(q)}" />
    <div class="region-plazas">${plazas.map(fila).join('')}</div>
    <p class="mapa-lista-vacia" data-region-sin-coincidencias${visibles > 0 ? ' hidden' : ''}>Ninguna plaza ni Facción se llama así.</p>`}
  </section>`;
}

/** «Tus informes de región», en la columna de lo comprado: de qué región, de qué tipo, si aún se ve y cuándo se puede repetir. Cada uno con algo
 * que ver es un botón que abre lo que trae debajo de la lista (uno a la vez). */
export function htmlInformesRegion(p: ProyeccionJugador, e: Escapar): string {
  const lista = [...informesDeRegion(p)].sort((x, y) => y.compradoEn - x.compradoEn);
  if (lista.length === 0) return '';
  const abierto = lista.find((x) => claveInforme(x) === informeAbierto && seAbre(p, x));
  const filas = lista.map((x) => {
    const vigente = vigenteInforme(p, x);
    const estado = x.tipo === 'ordenes' ? (vigente ? `a la vista ${textoEnTiempoReal(x.caducaEn! - p.instante)} más` : 'ya no se ven') : 'en tu memoria';
    const repetir = x.libreEn > p.instante ? `otra vez en ${textoEnTiempoReal(x.libreEn - p.instante)}` : 'se puede repetir';
    const cuerpo = `<span aria-hidden="true">${TIPO[x.tipo].icono}</span><span class="intel-region-informe-texto"><b>${e(nombreDeRegion(mapa(), x.region))}</b><small>${TIPO[x.tipo].nombre} · ${estado} · ${repetir}</small></span>`;
    if (!seAbre(p, x)) return `<div class="intel-region-informe">${cuerpo}</div>`;
    const esAbierto = x === abierto;
    return `<button type="button" class="intel-region-informe${vigente ? ' vigente' : ''}${esAbierto ? ' abierto' : ''}" data-region-informe="${claveInforme(x)}" aria-expanded="${esAbierto}" title="${esAbierto ? 'Cerrar' : 'Ver lo que trae'}">${cuerpo}<span class="intel-region-informe-flecha" aria-hidden="true">${esAbierto ? '▴' : '▾'}</span></button>`;
  }).join('');
  return `<div class="obra-titulo"><span class="faction-kicker">Tus informes de región</span><span class="obra-chip">${lista.length}</span></div><div class="intel-region-informes">${filas}</div>${abierto ? htmlResultadoInforme(p, abierto, e) : ''}`;
}

/** Abrir y cerrar los informes y las plazas (repinta) y buscar (sin repintar, para no perder el foco: esconde las filas que no casan). */
export function cablearInformesRegion(root: ParentNode, repintar: () => void): void {
  root.querySelectorAll<HTMLButtonElement>('[data-region-informe]').forEach((b) => b.addEventListener('click', () => {
    const clave = b.dataset.regionInforme!;
    informeAbierto = informeAbierto === clave ? null : clave;
    plazaAbierta = null;
    repintar();
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-region-plaza]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.regionPlaza!;
    plazaAbierta = plazaAbierta === id ? null : id;
    repintar();
  }));
  root.querySelectorAll<HTMLInputElement>('[data-region-buscar]').forEach((input) => input.addEventListener('input', () => {
    buscado.set(input.dataset.regionBuscar!, input.value);
    const n = normalizar(input.value);
    let visibles = 0;
    root.querySelectorAll<HTMLElement>('[data-region-texto]').forEach((f) => {
      const casa = n === '' || (f.dataset.regionTexto ?? '').includes(n);
      f.hidden = !casa;
      if (casa) visibles += 1;
    });
    const nada = root.querySelector<HTMLElement>('[data-region-sin-coincidencias]');
    if (nada) nada.hidden = visibles > 0;
  }));
}

export function cablearServicioRegion(root: HTMLElement, a: Asentamiento, ejecutar: Ejecutar): void {
  root.querySelectorAll<HTMLButtonElement>('[data-region-comprar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const m = await ejecutar('comprarInformeRegion', { asentamientoId: a.id, tipo: b.dataset.regionComprar });
    b.disabled = false;
    if (m) mostrarAviso(m, true);
  }));
}

// ---------------------------------------------------------------- La taberna: el tablón de la región

/** Con qué se paga un contrato desde la taberna de `a`: el almacén de la plaza y, desde la 0.207.0 (motor 457c278), el fondo de la plaza (lo que
 * cobró su forja, a la tarifa en monedas), si eres Rey, Embajador o Gobernador y estás dentro; y tus monedas. El fondo solo si llega a algo. */
export function fuentesDeRegion(p: ProyeccionJugador, a: Asentamiento): FuenteDeContrato[] {
  const fuentes: FuenteDeContrato[] = [];
  if (compraIntelEn(p, a)) fuentes.push({ pagarCon: 'almacenPlaza', nombre: 'el almacén de la plaza', saldo: a.almacen?.['oro']?.cantidad ?? 0, enMonedas: false });
  if (compraIntelEn(p, a) && (a.forja?.fondo ?? 0) > 0) fuentes.push({ pagarCon: 'fondoPlaza', nombre: 'el fondo de la plaza', saldo: a.forja!.fondo, enMonedas: true });
  const monedas = p.heroe.monedas ?? 0;
  if (monedas > 0) fuentes.push({ pagarCon: 'monedas', nombre: 'tus monedas', saldo: monedas, enMonedas: true });
  return [...fuenteDeVale(p), ...fuentes];
}

/** La pestaña «Contratar» de la ventana Mercenarios: el tablón de los campamentos de la región, con contratar desde aquí. */
export function htmlMercenariosDeRegion(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  return `${htmlTablonMercenarios(p, a.mercenariosRegion, e, undefined, { plaza: a, fuentes: fuentesDeRegion(p, a) })}<p id="camp-error" class="faction-error" role="alert"></p>`;
}

export function cablearMercenariosDeRegion(root: HTMLElement, ejecutar: Ejecutar, repintar: () => void): void {
  cablearTablonMercenarios(root, ejecutar, (m) => { const el = root.querySelector('#camp-error'); if (el) el.textContent = m; }, repintar);
}
