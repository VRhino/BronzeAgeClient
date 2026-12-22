// Pestaña «MERCADO» de la plaza (backend Doc 3.3 y 3.13): órdenes de compra y venta, y la flota de caravanas comerciales. Solo actúan los residentes del origen
// (`colocarOrdenMercado`, `crearCaravana`, `agregarCarroCaravana`, `comprarAnimalCaravana`, `moverCarroCaravana`, `reservarCaravana`, `prepararCaravana`,
// `cancelarCaravana`), la escolta de cada caravana (`asignarEscolta`, `quitarEscolta`: Doc 3.13.4) y las caravanas aparcadas aquí por un ejército
// (`moverCargaCaravanaAparcada`, `enviarCaravanaAlOrigen`: Doc 3.13.7), todo en la misma tarjeta por caravana. Costes de carros y animales, capacidad, velocidad, preparación y cupos salen del balance; quien valida es el servidor y su rechazo sale flotando.
// Tomar una orden AJENA es otra cosa (`comerciarEnPlaza`: con una columna tuya a la puerta de esa plaza) y no se hace desde dentro de la tuya.
import { bloqueDeDatos, catalogoDeCaravanas, catalogoDePoliticas, cupoDeFlota, instanteDeMundo, type ProyeccionJugador } from '../apiCliente';

/** Lo que tarda en salir una caravana a mano: el tiempo de preparar los carros y, como mínimo, la parada mínima del encargo (2 min desde el 23-11, también con 1 carro). */
function msDePreparacion(preparacionKPorCarro: number, carros: number): number {
  const minimo = bloqueDeDatos<{ paradaMinimaMinutos?: number }>('ENCARGO')?.paradaMinimaMinutos ?? 2;
  return Math.max(minimo, preparacionKPorCarro * Math.max(0, carros - 1)) * 60_000;
}
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, Caravana, CaravanaPerdida, Escuadron } from '../tiposDominio';
import { ayuda } from './ayuda';
import { textoEnTiempoReal } from './estadoCliente';
import { saqueoDeCaravana, textoAsaltada } from './saqueo';
import { chipLiderazgo } from './liderazgo';
import type { Ejecutar } from './panelCarro';
import { iconoCarro, iconoEdificio } from './iconosEdificio';
import { iconoEnFila } from './iconosTropa';
import { tropaConColor } from './tropaConColor';
import { cablearEncargo, htmlEncargo, motivoSinEncargo } from './encargoCaravana';
import { destinosDeCaravanaSimple } from './comercioEntreFacciones';
import { mostrar as mostrarAviso, TEXTO_CAUSA_PERDIDA } from './avisos';
import { olvidarEdicion } from './repintado';
import { duracion, ICONO_CARRETA, miles } from './juegoVisual';
import { iconoRitmo, velocidadDePiezas } from './velocidadColumna';
import { miColumna, nombreDeTropa } from './ejercitos';
import { insigniaConNivel, mercenariosParaCaravana, puedeSacarDeCaravana } from './mercenarios';
import { accionesDeCarros, casillaDeOrden, motivoOrden, pagadoDeCompra, precioDeTotal } from './mercadoLogica';
import { confirmar } from './dialogo';
import { nombreDeHeroe } from './nombres';
import { htmlEleccion } from './eleccion';
import { cifra, pctComision, tasaDelMostrador } from './mercadoDePlaza';
import { factorDePoliticas } from './tipsPlaza';

type Escapar = (valor: string) => string;

const RECURSOS_ORDEN = Object.keys(RECURSO_NOMBRE).filter((r) => r !== 'oro');
const ESTADO_ICONO: Record<string, string> = { disponible: '⚓', preparando: '⏳', adjunta: '🔗', aparcada: '🅿️', en_transito: '➜', retornando: '↩', esperando: '⌛', en_taller: '🔨' };
const CARRO: Record<string, string> = { basico: 'Carro básico', reforzado: 'Carro reforzado' };
const ANIMAL: Record<string, string> = { buey: 'Buey', caballo: 'Caballo', camello: 'Camello' };
export const ANIMAL_ICONO: Record<string, string> = { buey: '🐂', caballo: '🐎', camello: '🐪' };

/** Cómo se llama una caravana: su nombre, si un residente de su origen se lo puso, o «Caravana car-N». */
export function nombreDeCaravana(c: { id: string; nombre?: string }): string {
  return c.nombre ?? `Caravana ${c.id}`;
}

/** Tope del nombre de una caravana: el mismo que el de una plaza (`NOMBRE_ASENTAMIENTO.largoMaximo`; `caravana.nombre_largo`). */
const LARGO_NOMBRE_CARAVANA = 32;

/** La caravana cuyo nombre se está cambiando: vive entre repintados (el sondeo de 3 s no lo cierra). */
let caravanaRenombrando: string | null = null;

/** El nombre de la tarjeta: con ✎ si puedes cambiarlo (resides en su origen, dentro o a su puerta) y, al pulsarlo, el campo con ✓ y ✕. */
function nombreEnTarjeta(c: Caravana, renombrable: boolean, e: Escapar): string {
  if (renombrable && caravanaRenombrando === c.id) {
    return `<span class="caravana-renombrar"><input class="form-input" type="text" maxlength="${LARGO_NOMBRE_CARAVANA}" data-caravana-nombre="${e(c.id)}" value="${e(c.nombre ?? '')}" placeholder="Sin nombre (${e(c.id)})" aria-label="Nombre de la caravana" />
      <button class="caravana-ok" type="button" data-caravana-guardar="${e(c.id)}" title="Guardar (Intro)" aria-label="Guardar">✓</button><button type="button" data-caravana-cancelar title="Cancelar (Esc)" aria-label="Cancelar">✕</button></span>`;
  }
  const lapiz = renombrable ? `<button class="caravana-lapiz" type="button" data-caravana-renombrar="${e(c.id)}" title="Ponerle nombre" aria-label="Ponerle nombre">✎</button>` : '';
  return `<strong title="${e(c.id)}">${e(nombreDeCaravana(c))}${lapiz}</strong>`;
}

/** ¿Está el héroe dentro de la plaza? Fuera (la ventana Mercado de la ficha del mundo, a la puerta) no se dan escolta ni se tocan las aparcadas. */
const estaDentro = (p: ProyeccionJugador, a: Asentamiento): boolean => p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id;

function resideAqui(p: ProyeccionJugador, a: Asentamiento): boolean {
  return (a.casasCompradas ?? []).includes(p.heroeId);
}

/** Lo que falta para un instante de mundo, en el tiempo que verá el jugador (el mundo corre más rápido que el reloj). */
function falta(hasta: number, p: ProyeccionJugador): string {
  const ms = hasta - p.instante;
  return ms <= 0 ? 'ya' : tiempo(ms);
}

/** Lo que lleva desde un instante de mundo, con la misma escala que [`falta`]. */
const lleva = (desde: number, p: ProyeccionJugador): string => tiempo(Math.max(0, p.instante - desde));

function tiempo(ms: number): string {
  const min = ms / 60_000;
  return min >= 1 ? duracion(min) : `${Math.round(ms / 1000)} s`;
}

// ---------------------------------------------------------------- Órdenes

/** Lo elegido en la boleta de la orden (sobrevive a los repintados del sondeo). */
const boleta = { tipo: 'venta' as 'venta' | 'compra', recurso: RECURSOS_ORDEN[0] ?? 'madera' };
/** El precio por unidad, el único número con decimales de la boleta: tres por debajo de 1 de oro, dos por encima. */
const precioTxt = (n: number): string => n.toFixed(n < 1 ? 3 : 2);
/** Qué enseña el hueco junto a la lista: nada, la boleta («crear») o el detalle de una orden (su id). */
const vistaOrden = { ver: null as null | string };

/**
 * Órdenes, con aire de juego (2026-11-02): una boleta con Vender / Comprar, el almacén como inventario de casillas (icono y lo que hay) para elegir el
 * recurso, cantidad y precio con lo que sale en total, y las órdenes en pie como fichas con su barra de cumplido, su precio y lo que les queda.
 */
export function htmlOrdenes(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const reside = resideAqui(p, a);
  const mias = p.ordenes.filter((o) => o.asentamientoId === a.id && o.estado === 'activa');
  // Una orden activa por recurso y sentido; al vender, solo lo que hay; al comprar, apagado lo que ya llena su almacén (`casillaDeOrden`). Borrar, solo el Gobernador o
  // el Tesorero residente.
  const casilla = (r: string, t: 'venta' | 'compra') => casillaDeOrden(a, r, p.ordenes, t);
  const libres = RECURSOS_ORDEN.filter((r) => casilla(r, boleta.tipo) === 'libre');
  const recurso = libres.includes(boleta.recurso) ? boleta.recurso : libres[0] ?? boleta.recurso;
  boleta.recurso = recurso;
  const puedeBorrar = reside && [a.cargos?.gobernadorId, a.cargos?.tesoreroId].includes(p.heroeId);
  // Los dos espacios del Mercado (Víctor, 2026-12-11): «Venta» sobre el de mercancía y «Compra» sobre el de oro, cada uno con su color.
  const barra = (tipo: 'venta' | 'compra', total: number, usado: number, titulo: string): string =>
    `<div class="orden-espacio ${tipo}" title="${titulo}"><div class="orden-espacio-cab"><b>${tipo === 'venta' ? '▲ Venta' : '▼ Compra'}</b><span>${tipo === 'venta' ? '📦' : '🪙'} ${Math.floor(usado)}<small>/${Math.floor(total)}</small></span></div><span class="obra-barra"><i style="width:${Math.min(100, (usado / total) * 100).toFixed(1)}%"></i></span></div>`;
  const total = a.espacioComercioTotal;
  const espacio = total
    ? `<div class="orden-espacios">${barra('venta', total, a.espacioComercioUsado ?? 0, 'Mercancía que tus ventas tienen apartada, sobre lo que da el Mercado')}${barra('compra', total, a.espacioComercioOroUsado ?? 0, 'Oro que tus compras tienen apartado, sobre lo que da el Mercado')}</div>`
    : '';
  const hay = (r: string): number => Math.floor(a.almacen?.[r]?.cantidad ?? 0);
  const info = ayuda('mercado:ordenes', 'Una orden de <strong>venta</strong> ofrece recursos de tu almacén por oro; una de <strong>compra</strong> pide recursos pagando con el oro de la plaza. Lo que ofreces queda apartado en el espacio de mercancía de tu Mercado, y el oro que pagas en el de oro, hasta que se sirva, se borre o caduque; solo cabe una orden por recurso y sentido. Cualquiera de tu Facción (o de fuera) con una columna a la puerta puede tomarla en persona. Sin precio, se usa el de mercado.<br>⚖️ <strong>Comisión</strong> (🛡️ tu Facción, 🏳️ otra): la pone quien toma la orden y se queda en tu plaza. Lo cobrado va a tu precio, sin ella.');
  // Lo que hay en el almacén va primero (para vender); lo que falta, después y apagado (para pedirlo).
  const casillas = [...RECURSOS_ORDEN.filter((r) => hay(r) > 0), ...RECURSOS_ORDEN.filter((r) => hay(r) <= 0)].map((r) => `<button class="orden-recurso${r === boleta.recurso ? ' elegido' : ''}${hay(r) > 0 ? '' : ' vacio'}" type="button" data-orden-recurso="${e(r)}" data-venta="${casilla(r, 'venta')}" data-compra="${casilla(r, 'compra')}"${casilla(r, boleta.tipo) === 'oculta' ? ' hidden' : ''}${casilla(r, boleta.tipo) === 'apagada' ? ' disabled' : ''} title="${e(`${RECURSO_NOMBRE[r] ?? r}: hay ${hay(r)}`)}${casilla(r, 'compra') === 'apagada' ? e(' (almacén lleno)') : ''}" aria-label="${e(RECURSO_NOMBRE[r] ?? r)}" aria-pressed="${r === boleta.recurso}">
      <span aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span><small>${hay(r)}</small></button>`).join('');
  const boletaHtml = `<div class="orden-boleta ${boleta.tipo}">
      <input type="hidden" data-orden="tipo" value="${boleta.tipo}" /><input type="hidden" data-orden="recurso" value="${e(boleta.recurso)}" />
      <div class="orden-tipos" role="radiogroup">
        <button class="orden-tipo venta${boleta.tipo === 'venta' ? ' elegido' : ''}" type="button" data-orden-tipo="venta" aria-pressed="${boleta.tipo === 'venta'}">▲ Vender</button>
        <button class="orden-tipo compra${boleta.tipo === 'compra' ? ' elegido' : ''}" type="button" data-orden-tipo="compra" aria-pressed="${boleta.tipo === 'compra'}">▼ Comprar</button>
      </div>
      <div class="orden-inventario">${casillas}</div>
      <div class="orden-elegido"><span class="orden-elegido-icono" data-orden-icono>${RECURSO_ICONO[boleta.recurso] ?? '📦'}</span><strong data-orden-nombre>${e(RECURSO_NOMBRE[boleta.recurso] ?? boleta.recurso)}</strong><small data-orden-hay>hay ${hay(boleta.recurso)}</small></div>
      <div class="orden-campos">
        <label><span>Cantidad</span><input class="form-input" type="number" min="1" step="1" placeholder="0" data-orden="cantidad" /></label>
        <label><span>🪙 Total</span><input class="form-input" type="number" min="1" step="1" placeholder="mercado" data-orden="importe" /></label>
      </div>
      <div class="orden-pie"><span class="orden-total" data-orden-total>a precio de mercado</span><button class="orden-colocar" type="button" data-orden-colocar>${boleta.tipo === 'venta' ? 'Poner a la venta' : 'Pedir'}</button></div>
    </div>`;
  // La lista de órdenes en pie con el «＋» delante (Víctor, 2026-12-11): el «＋» abre la boleta y una ficha su detalle, en el mismo hueco.
  if (vistaOrden.ver !== null && vistaOrden.ver !== 'crear' && !mias.some((o) => o.id === vistaOrden.ver)) vistaOrden.ver = null;
  if (vistaOrden.ver === 'crear' && !reside) vistaOrden.ver = null;
  const ficha = (o: (typeof mias)[number]): string => {
    const hecho = o.cantidad > 0 ? Math.min(1, o.cantidadCumplida / o.cantidad) : 0;
    const nombre = RECURSO_NOMBRE[o.recurso] ?? o.recurso;
    return `<button type="button" class="orden-ficha ${o.tipo}${vistaOrden.ver === o.id ? ' elegida' : ''}" data-orden-ver="${e(o.id)}" aria-pressed="${vistaOrden.ver === o.id}" title="${e(`${o.tipo === 'venta' ? 'Vende' : 'Compra'} ${nombre}: ver el detalle`)}">
      <span class="orden-ficha-icono">${RECURSO_ICONO[o.recurso] ?? '📦'}<i>${o.tipo === 'venta' ? '▲' : '▼'}</i></span>
      <span class="orden-ficha-cuerpo"><b>${o.tipo === 'venta' ? 'Vende' : 'Compra'} ${e(nombre)}</b><span class="orden-ficha-avance"><span class="obra-barra"><i style="width:${(hecho * 100).toFixed(1)}%"></i></span><small>${Math.floor(o.cantidadCumplida)}/${Math.floor(o.cantidad)}</small></span>
        <span class="orden-ficha-datos"><span class="orden-ficha-total" title="${o.tipo === 'venta' ? 'Por cobrar' : 'Por pagar'}">${o.tipo === 'venta' ? '⬇' : '⬆'} 🪙 ${miles(Math.round((o.cantidad - o.cantidadCumplida) * o.precioUnitario))}</span><span title="Caduca en">⏳ ${falta(o.expiraEn, p)}</span></span></span>
    </button>`;
  };
  const misma = tasaDelMostrador(true, 1), externa = tasaDelMostrador(false, factorDePoliticas(a, 'factorComisionExterna'));
  const tasas = misma === null || externa === null ? null : ([['🛡️', 'de tu Facción', misma], ['🏳️', 'de otra Facción', externa]] as const);
  const detalle = (o: (typeof mias)[number]): string => {
    // Un contrato sellado (Víctor, 2026-12-11, de las cinco propuestas la 4): la cuenta cantidad × precio = total, la barra de lo servido, apartado y ritmo, y al pie
    // el ⏳ del juego con la vida de la orden, el lacre y romper el contrato. Todo sale de lo que trae la orden.
    const hecho = o.cantidad > 0 ? Math.min(1, o.cantidadCumplida / o.cantidad) : 0;
    const icono = RECURSO_ICONO[o.recurso] ?? '📦';
    const nombre = e(RECURSO_NOMBRE[o.recurso] ?? o.recurso);
    const venta = o.tipo === 'venta';
    const vida = Math.max(0, p.instante - o.creadoEn), plazo = Math.max(1, o.expiraEn - o.creadoEn);
    const arena = Math.min(1, vida / plazo);
    const ritmo = vida >= 60_000 ? Math.round((o.cantidadCumplida / vida) * 3_600_000) : null;
    const oro = (n: number): string => String(Math.round(n));
    const signo = venta ? '+' : '−', total = o.cantidad * o.precioUnitario;
    const sello = ([icono, quien, tasa]: readonly [string, string, number]): string => `<i tabindex="0" data-tip="efecto:" data-nombre="${icono} Si ${venta ? 'te compra' : 'te vende'} alguien ${quien}" data-detalle="${[
      `${venta ? 'Paga' : 'Cobra'} un ${pctComision(tasa)} ${venta ? 'más' : 'menos'}: ${(o.precioUnitario * (venta ? 1 + tasa : 1 - tasa)).toFixed(3)} 🪙 c/u en vez de ${o.precioUnitario.toFixed(3)}`,
      `Por las ${Math.floor(o.cantidad)} son ${cifra(total * tasa)} 🪙, ${venta ? 'que entran' : 'que se quedan'} en tu plaza`].join('&#10;')}">${icono} ${signo}${pctComision(tasa)}</i>`;
    const comision = tasas ? `<span class="contrato-tasas">⚖️ ${tasas.map(sello).join('')}</span>` : '';
    // shortcut: la comisión cobrada por una venta no llega en la orden y su barra va sin ese segmento, pintarlo cuando el motor la mande.
    const pago = venta ? { pagado: o.cantidadCumplida * o.precioUnitario, comision: 0 } : pagadoDeCompra(o);
    const porComision = pago.comision > 0 ? hecho * (pago.comision / (pago.pagado + pago.comision)) : 0;
    const partes = [`${venta ? '🟨 A tu precio' : '🟦 Pagado'}: ${cifra(pago.pagado)} 🪙`, ...(porComision > 0 ? [`🟧 Comisión, se queda en tu plaza: ${cifra(pago.comision)} 🪙`] : []), `⬜ ${venta ? 'Por cobrar' : 'Por pagar'}: ${cifra(total - o.cantidadCumplida * o.precioUnitario)} 🪙`].join('&#10;');
    const pieza = (ico: string, cifra: string, que: string, clase = ''): string => `<div class="contrato-pieza${clase}"><span class="contrato-ico">${ico}</span><b>${cifra}</b><small>${que}</small></div>`;
    return `<div class="orden-detalle contrato ${o.tipo}" data-orden-panel="${e(o.id)}"${vistaOrden.ver === o.id ? '' : ' hidden'}>
      <button type="button" class="orden-detalle-cerrar" data-orden-ver="${e(o.id)}" aria-label="Cerrar el detalle">✕</button>
      <h4 class="contrato-titulo">${venta ? '▲ Contrato de venta' : '▼ Contrato de compra'}</h4>
      <div class="contrato-cuenta">${pieza(icono, String(Math.floor(o.cantidad)), nombre, ' grande')}<span class="contrato-op">×</span>${pieza('🪙', precioTxt(o.precioUnitario), 'c/u')}<span class="contrato-op">=</span>${pieza('🏛️', oro(o.cantidad * o.precioUnitario), 'total')}</div>
      <div class="contrato-barra" tabindex="0" data-tip="efecto:" data-nombre="${venta ? 'Vendido' : 'Comprado'}: ${Math.floor(o.cantidadCumplida)} de ${Math.floor(o.cantidad)}" data-detalle="${partes}"><i style="width:${((hecho - porComision) * 100).toFixed(1)}%"></i>${porComision > 0 ? `<i class="comision" style="left:${((hecho - porComision) * 100).toFixed(1)}%;width:${(porComision * 100).toFixed(1)}%"></i>` : ''}<span><strong>${Math.floor(o.cantidadCumplida)}</strong> / ${Math.floor(o.cantidad)} ${venta ? 'vendido' : 'comprado'} · ${Math.round(hecho * 100)} %</span></div>
      <div class="contrato-ley"><span>✅ <b>${oro(pago.pagado)}</b> ${venta ? 'cobrado' : 'pagado'}</span>${comision}<span>💰 <b>${oro((o.cantidad - o.cantidadCumplida) * o.precioUnitario)}</b> ${venta ? 'por cobrar' : 'por pagar'}</span></div>
      <div class="contrato-filas">
        <div title="Apartado del almacén para esta orden: si la borras, vuelve"><b>${Math.floor(o.apartado ?? 0)}</b><small>${venta ? icono : '🪙'} apartado</small></div>
        <div title="Unidades servidas por hora desde que se puso"><b>${ritmo === null ? '—' : `${ritmo}/h`}</b><small>📈 ritmo</small></div>
      </div>
      <div class="contrato-pie">
        <div class="contrato-reloj" title="Lo que lleva en pie, sobre todo su plazo"><span aria-hidden="true">⏳</span><div><b>Lleva ${lleva(o.creadoEn, p)}</b><small>quedan ${falta(o.expiraEn, p)}</small><span class="contrato-vida"><i style="width:${(arena * 100).toFixed(1)}%"></i></span></div></div>
        <span class="contrato-lacre" aria-hidden="true">${icono}</span>
        ${puedeBorrar ? `<button class="contrato-romper" type="button" data-orden-borrar="${e(o.id)}" aria-label="Borrar la orden" title="Se borra la orden y lo apartado vuelve al almacén">Romper el contrato</button>` : '<span></span>'}
      </div>
    </div>`;
  };
  const nueva = reside ? `<button type="button" class="orden-ficha orden-nueva${vistaOrden.ver === 'crear' ? ' elegida' : ''}" data-orden-ver="crear" aria-pressed="${vistaOrden.ver === 'crear'}" title="Colocar una orden nueva"><span class="orden-ficha-icono">＋</span><span class="orden-ficha-cuerpo"><b>Nueva orden</b></span></button>` : '';
  // A pantalla completa, la lista a la izquierda y la boleta o el detalle a la derecha (`cols-completa`, sin efecto en una ventana estrecha).
  return `<div class="cols-completa"><div class="col-completa"><div class="obra-titulo"><span class="faction-kicker">Órdenes de mercado</span><span class="obra-chip" title="Oro de la plaza">🪙 ${hay('oro')}</span>${info}</div>
    ${espacio}
    <div class="obra-titulo"><span class="faction-kicker">En pie</span><span class="obra-chip">${mias.length}</span></div>
    <div class="orden-fichas">${nueva}${mias.map(ficha).join('')}</div>
    ${mias.length === 0 ? '<p class="mapa-lista-vacia">No hay órdenes en pie.</p>' : ''}${reside ? '' : '<p class="asent-lado-nota">Solo quien reside en esta plaza coloca órdenes.</p>'}</div>
    <div class="col-completa">${reside ? `<div data-orden-panel="crear"${vistaOrden.ver === 'crear' ? '' : ' hidden'}>${boletaHtml}</div>` : ''}${mias.map(detalle).join('')}</div></div>`;
}

export function cablearOrdenes(raiz: HTMLElement, a: Asentamiento, ejecutar: Ejecutar): void {
  const campo = (n: string): HTMLInputElement | HTMLSelectElement | null => raiz.querySelector(`[data-orden="${n}"]`);
  const total = (): void => {
    const el = raiz.querySelector<HTMLElement>('[data-orden-total]');
    const n = Number(campo('cantidad')?.value), importe = Number(campo('importe')?.value);
    const precio = n >= 1 && importe > 0 ? precioDeTotal(importe, n) : 0;
    if (el) el.textContent = precio > 0 ? `🪙 ${precioTxt(precio)} c/u` : 'a precio de mercado';
  };
  raiz.querySelectorAll<HTMLButtonElement>('[data-orden-recurso]').forEach((b) => b.addEventListener('click', () => {
    boleta.recurso = b.dataset.ordenRecurso!;
    const r = boleta.recurso;
    (campo('recurso') as HTMLInputElement).value = r;
    raiz.querySelectorAll<HTMLButtonElement>('[data-orden-recurso]').forEach((x) => { x.classList.toggle('elegido', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    const icono = raiz.querySelector('[data-orden-icono]'), nombre = raiz.querySelector('[data-orden-nombre]'), hay = raiz.querySelector('[data-orden-hay]');
    if (icono) icono.textContent = RECURSO_ICONO[r] ?? '📦';
    if (nombre) nombre.textContent = RECURSO_NOMBRE[r] ?? r;
    if (hay) hay.textContent = `hay ${Math.floor(a.almacen?.[r]?.cantidad ?? 0)}`;
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-orden-tipo]').forEach((b) => b.addEventListener('click', () => {
    boleta.tipo = b.dataset.ordenTipo as 'venta' | 'compra';
    (campo('tipo') as HTMLInputElement).value = boleta.tipo;
    raiz.querySelectorAll<HTMLButtonElement>('[data-orden-tipo]').forEach((x) => { x.classList.toggle('elegido', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    raiz.querySelector('.orden-boleta')?.classList.remove('venta', 'compra');
    raiz.querySelector('.orden-boleta')?.classList.add(boleta.tipo);
    // cada casilla, como la deja `casillaDeOrden` para este sentido; si la elegida ya no vale, pasa a la primera libre
    const casillas = Array.from(raiz.querySelectorAll<HTMLButtonElement>('[data-orden-recurso]'));
    casillas.forEach((x) => { const c = x.dataset[boleta.tipo]; x.hidden = c === 'oculta'; x.disabled = c === 'apagada'; });
    const elegida = casillas.find((x) => x.dataset.ordenRecurso === boleta.recurso);
    if (!elegida || elegida.hidden || elegida.disabled) casillas.find((x) => !x.hidden && !x.disabled)?.click();
    const colocar = raiz.querySelector('[data-orden-colocar]');
    if (colocar) colocar.textContent = boleta.tipo === 'venta' ? 'Poner a la venta' : 'Pedir';
    total();
  }));
  campo('cantidad')?.addEventListener('input', total);
  campo('importe')?.addEventListener('input', total);
  total();
  const boton = raiz.querySelector<HTMLButtonElement>('[data-orden-colocar]');
  boton?.addEventListener('click', async () => {
    const cantidad = Number(campo('cantidad')?.value);
    if (!(cantidad >= 1)) { mostrarAviso('Pon una cantidad de 1 o más.', true); return; }
    // Se pide el total de la orden en oro entero; el precio por unidad sale de él (Víctor, 2026-12-11).
    const importe = campo('importe')?.value ? Number(campo('importe')!.value) : undefined;
    if (!Number.isInteger(cantidad) || (importe !== undefined && !(Number.isInteger(importe) && importe >= 1))) { mostrarAviso('La cantidad y el total van en números enteros, de 1 o más.', true); return; }
    const precio = importe !== undefined ? precioDeTotal(importe, cantidad) : undefined;
    const motivo = motivoOrden(a, boleta.tipo, boleta.recurso, cantidad, precio);
    if (motivo) { mostrarAviso(motivo, true); return; }
    boton.disabled = true;
    const mensaje = await ejecutar('colocarOrdenMercado', { asentamientoId: a.id, tipo: boleta.tipo, recurso: boleta.recurso, cantidad, ...(precio !== undefined ? { precio } : {}) });
    boton.disabled = false;
    if (mensaje) mostrarAviso(mensaje, true);
  });
  // El «＋» o una ficha abren su panel en el hueco de al lado; pulsar el mismo otra vez (o su ✕) lo cierra.
  raiz.querySelectorAll<HTMLButtonElement>('[data-orden-ver]').forEach((b) => b.addEventListener('click', () => {
    const ver = b.dataset.ordenVer!;
    vistaOrden.ver = vistaOrden.ver === ver ? null : ver;
    raiz.querySelectorAll<HTMLElement>('[data-orden-panel]').forEach((x) => { x.hidden = x.dataset.ordenPanel !== vistaOrden.ver; });
    raiz.querySelectorAll<HTMLButtonElement>('.orden-ficha[data-orden-ver]').forEach((x) => { const si = x.dataset.ordenVer === vistaOrden.ver; x.classList.toggle('elegida', si); x.setAttribute('aria-pressed', String(si)); });
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-orden-borrar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const mensaje = await ejecutar('cancelarOrdenMercado', { ordenId: b.dataset.ordenBorrar! });
    if (mensaje) { b.disabled = false; mostrarAviso(mensaje, true); }
  }));
}

// ---------------------------------------------------------------- Caravanas

/** Caravanas con el desplegable «Añadir escolta» abierto: sobrevive a los repintados del sondeo (el HTML lo pinta según este conjunto). */
const escoltaAbierta = new Set<string>();

/** Los residentes de ese asentamiento (fundadores o con casa comprada); sin su ficha no se sabe y se deja probar al servidor. */
function resideEn(p: ProyeccionJugador, asentamientoId: string): boolean | null {
  const x = p.asentamientos.find((y) => y.id === asentamientoId);
  return x ? resideAqui(p, x) : null;
}

function nombrePlaza(p: ProyeccionJugador, id: string): string {
  return p.asentamientos.find((x) => x.id === id)?.nombre ?? p.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre ?? id;
}

/** Lo que sale de los catálogos del balance y de las políticas activas de la plaza para una caravana. */
interface DatosCaravana {
  cat: NonNullable<ReturnType<typeof catalogoDeCaravanas>>;
  /** Multiplicadores de las políticas `carga_ampliada` y `rutas_rapidas` que la plaza tiene activas (1 si no hay). */
  fCapacidad: number;
  fVelocidad: number;
  /** Puntos de Liderazgo de escolta que da el Mercado por caravana, si el balance los trae. */
  escoltaPts?: number;
}

const iconos = (costo: Record<string, number>): string => Object.entries(costo).map(([r, n]) => `${n} ${RECURSO_ICONO[r] ?? RECURSO_NOMBRE[r] ?? r}`).join(' ');
/** Lo que falta del almacén para pagar un coste, o `null` si alcanza. */
function motivoCosto(costo: Record<string, number>, almacen: Record<string, number>): string | null {
  const faltan = Object.entries(costo).filter(([r, n]) => Math.floor(almacen[r] ?? 0) < n).map(([r, n]) => `${n} ${RECURSO_NOMBRE[r] ?? r}`);
  return faltan.length > 0 ? `Faltan ${faltan.join(' y ')} en el almacén.` : null;
}

function barraEscolta(usado: number, cupo: number): string {
  return `<div class="escolta-barra${usado >= cupo ? ' llena' : ''}" title="Liderazgo de la escolta: lo que gastan las escuadras cedidas sobre el cupo de la caravana"><i style="width:${cupo > 0 ? Math.min(100, (usado / cupo) * 100).toFixed(1) : 0}%"></i></div>
    <small class="escolta-cifras"><strong>${usado}/${cupo} pts</strong> de Liderazgo · quedan ${Math.max(0, cupo - usado)}</small>`;
}

/** Las escuadras de la escolta que no son tuyas, con su tropa, soldados y héroe si el motor lo manda (`Caravana.escolta`). */
function escoltaAjena(c: Caravana, p: ProyeccionJugador, cedidas: Escuadron[]): { id: string; info?: { tropaId: string; cantidad: number; heroeId: string } }[] {
  return (c.escoltaIds ?? []).map((id, i) => ({ id, info: c.escolta?.[i]?.tropaId ? c.escolta[i] : undefined }))
    .filter((x) => !cedidas.some((s) => s.id === x.id) && x.info?.heroeId !== p.heroeId);
}

/** Una escuadra ajena de la escolta en hueco: su tropa, sus hombres y de quién es (como la guarnición); sin datos, «De otro héroe». */
function huecoAjeno(p: ProyeccionJugador, info: { tropaId: string; cantidad: number; heroeId: string } | undefined, e: Escapar): string {
  if (!info) return '<div class="salida-hueco lleno ajena"><span class="salida-hueco-icono escolta-ajena-icono" aria-hidden="true">⚔</span><span class="salida-hueco-nombre">Escuadra</span><small>De otro héroe</small></div>';
  const tropa = nombreDeTropa(info.tropaId), heroe = nombreDeHeroe(p, info.heroeId);
  return `<div class="salida-hueco lleno ajena" title="${e(`${tropa} · ${info.cantidad} hombres · de ${heroe}`)}">
    <span class="salida-hueco-icono">${tropaConColor(info.tropaId, { lado: 34 })}</span><span class="salida-hueco-nombre">${tropaConColor(info.tropaId, { nombre: tropa })}</span>
    <small>${info.cantidad} hombres · de <strong class="guarnicion-dueno">${e(heroe)}</strong></small></div>`;
}

/** Un mercenario que va dentro de la caravana: su nombre y sus escuadras (tropa y soldados); con `quitar`, el ✕ para sacarlo. */
function huecoMercenario(p: ProyeccionJugador, m: NonNullable<Caravana['escoltaMercenarios']>[number], caravanaId: string, quitar: boolean, e: Escapar): string {
  const nombre = nombreDeHeroe(p, m.heroeId);
  const tropas = m.escuadras.filter((x) => x.tropaId).map((x) => `${nombreDeTropa(x.tropaId)} ${x.cantidad}`).join(', ');
  return `<div class="salida-hueco lleno ajena" title="${e(`${nombre}${tropas ? ` · ${tropas}` : ''}`)}">
    ${insigniaConNivel(p, m.heroeId)}<span class="salida-hueco-nombre">${e(nombre)}</span>
    <small>${e(tropas || 'Sin tropa')}</small>
    ${quitar ? `<button class="salida-hueco-quitar" type="button" data-quitar-mercenario="${e(m.heroeId)}" data-caravana="${e(caravanaId)}" title="Sacarlo de la caravana" aria-label="Sacar a ${e(nombre)} de la caravana">✕</button>` : ''}</div>`;
}

/** Lo que lleva una caravana, en fichas, solo para mirar; vacío si va vacía. */
function htmlCargaPuesta(c: Caravana, capacidad: number, e: Escapar): string {
  const lleva = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
  return lleva.length ? `<div class="aparcada-carga flota-lleva"><small>Lleva</small>${lleva.map(([r, n]) => `<span class="pacto-linea" title="${e(RECURSO_NOMBRE[r] ?? r)}"><i aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</i><b>${Math.floor(n)}</b><small>${e(RECURSO_NOMBRE[r] ?? r)}</small></span>`).join('')}<small class="flota-lleva-total">${cargaDe(c)}${capacidad ? ` / ${capacidad}` : ''}</small></div>` : '';
}

/** La escolta de tropas que lleva una caravana, escuadra a escuadra (tropa, soldados y héroe), solo para mirar: las fichas del mapa y de la columna. Vacío sin escolta.
 * Y la de mercenarios (`escolta_mercenarios`, §7), cada uno con su columna. */
export function htmlEscoltaPuesta(c: Caravana, p: ProyeccionJugador, e: Escapar): string {
  const huecos = (c.escolta ?? []).filter((x) => x.tropaId).map((x) => huecoAjeno(p, x, e));
  // La ajena no trae `escolta`: solo cuántas escuadras (`escoltaIds`).
  const cuenta = !c.escolta && (c.escoltaIds?.length ?? 0) > 0 ? `<small>Escolta: ${c.escoltaIds!.length} escuadra(s)</small>` : '';
  return (huecos.length ? `<strong class="heroe-sub">Escolta</strong><div class="salida-huecos">${huecos.join('')}</div>` : cuenta) + htmlMercenariosPuestos(c, p, e);
}

/** Los mercenarios que van dentro de una caravana, solo para mirar; vacío si no lleva. */
export function htmlMercenariosPuestos(c: Caravana, p: ProyeccionJugador, e: Escapar): string {
  const mercenarios = (c.escoltaMercenarios ?? []).map((m) => huecoMercenario(p, m, c.id, false, e));
  return mercenarios.length ? `<strong class="heroe-sub">Mercenarios</strong><div class="salida-huecos">${mercenarios.join('')}</div>` : '';
}

/** Escolta de una caravana comercial de esta plaza (Doc 3.13.4): cupo, escuadras cedidas con «Retirar» y «Añadir escolta», que despliega las que puedes ceder.
 * También la del carro de acarreo de un pueblo (`ui/pueblos.ts`), que el motor escolta igual. */
export function escolta(c: Caravana, p: ProyeccionJugador, reside: boolean, parada: boolean, escoltaPts: number | undefined, e: Escapar): string {
  const cupo = c.escoltaLiderazgo?.cupo ?? escoltaPts;
  if (cupo === undefined) return '<p class="asent-lado-nota">El backend no publica su cupo de escolta.</p>';
  const cedidas = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'escolta' && s.contenedor.caravanaId === c.id);
  const mias = cedidas.reduce((t, s) => t + s.costeLiderazgo, 0);
  // El motor no publica lo usado: cuentan las escuadras tuyas cedidas (su coste sale del escalón de la tropa); las de otros residentes solo se ven como ids.
  const usado = c.escoltaLiderazgo?.usado ?? mias;
  const deOtrosLista = escoltaAjena(c, p, cedidas);
  const ajenas = deOtrosLista.length;
  const deOtros = c.escoltaLiderazgo ? Math.max(0, usado - mias) : 0;
  const libre = cupo - usado;
  const candidatas: Escuadron[] = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0);
  const motivo = !parada ? 'Solo se cambia con la caravana parada en su origen.'
    : !reside ? 'Solo quien reside en esta plaza cede escolta.'
      : candidatas.length === 0 ? 'No tienes escuadras libres en el campamento.'
        : candidatas.every((s) => s.costeLiderazgo > libre) ? `No cabe ninguna: quedan ${Math.max(0, libre)} pts.` : null;
  const abierta = motivo === null && escoltaAbierta.has(c.id);
  const cedidasHtml = cedidas.length > 0
    ? `<div class="mapa-lista">${cedidas.map((s) => `<div class="mapa-lista-item con-tropa">${tropaConColor(s.tropaId, { lado: 26 })}<div><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong> ${chipLiderazgo(s)}<span>${s.cantidad} hombres</span></div>${parada ? `<button class="btn-secondary" type="button" data-quitar-escolta="${e(s.id)}" data-caravana="${e(c.id)}">Retirar</button>` : ''}</div>`).join('')}</div>`
    : '<p class="asent-lado-nota">No has cedido ninguna escuadra.</p>';
  const libresHtml = candidatas.map((s) => {
    const cabe = s.costeLiderazgo <= libre;
    return `<div class="mapa-lista-item con-tropa">${iconoEnFila(s.tropaId)}<div><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong> ${chipLiderazgo(s)}<span>${s.cantidad} hombres${cabe ? '' : ` · no cabe: quedan ${Math.max(0, libre)} pts`}</span></div><button class="btn-secondary" type="button" data-ceder-escolta="${e(s.id)}" data-caravana="${e(c.id)}"${cabe ? '' : ' disabled'}>Ceder</button></div>`;
  }).join('');
  const conDueno = deOtrosLista.filter((x) => x.info);
  const otrosHtml = conDueno.length ? `<small class="asent-lado-nota">De otros héroes:</small><div class="mapa-lista">${conDueno.map(({ info }) => `<div class="mapa-lista-item con-tropa">${iconoEnFila(info!.tropaId)}<div><strong>${tropaConColor(info!.tropaId, { nombre: nombreDeTropa(info!.tropaId) })}</strong><span>${info!.cantidad} hombres · de <strong class="guarnicion-dueno">${e(nombreDeHeroe(p, info!.heroeId))}</strong></span></div></div>`).join('')}</div>` : '';
  const otros = conDueno.length ? '' : deOtros > 0 ? `Otros residentes han cedido ${deOtros} pts.`
    : !c.escoltaLiderazgo && ajenas > 0 ? `Además van ${ajenas === 1 ? '1 escuadra' : `${ajenas} escuadras`} de otros residentes: la barra no cuenta su coste y el servidor sí.` : '';
  return `<div class="caravana-seccion-cab"><strong class="heroe-sub">Escolta</strong><button class="btn-secondary btn-chico" type="button" data-escolta-abrir="${e(c.id)}"${motivo ? ` disabled title="${e(motivo)}"` : ''}>${abierta ? '▾' : '＋'} Añadir escolta</button></div>
    ${barraEscolta(usado, cupo)}
    ${otros ? `<p class="asent-lado-nota">${otros}</p>` : ''}
    ${motivo && parada && reside ? `<small class="asent-lado-nota">${e(motivo)}</small>` : ''}
    ${motivo ? '' : `<div class="mapa-lista" data-escolta-lista="${e(c.id)}"${abierta ? '' : ' hidden'}>${libresHtml}</div>`}
    ${cedidasHtml}${otrosHtml}`;
}

/** Caravana aparcada AQUÍ por un ejército (Doc 3.13.7): sigue siendo de su origen; intercambia carga con el almacén y solo sale enganchada o enviada al origen.
 * Con aire de juego (2026-11-02): lo que lleva en fichas, el recurso y la cantidad en una fila con «Cargar» y «Descargar», y «Enviar al origen». */
function cuerpoAparcada(k: Caravana, a: Asentamiento, p: ProyeccionJugador, e: Escapar): string {
  const carga = Object.entries(k.contenido ?? {}).filter(([, n]) => n > 0);
  const almacen = Object.entries(a.almacen ?? {}).filter(([r]) => r !== 'oro');
  const recursos = [...new Set([...carga.map(([r]) => r), ...almacen.map(([r]) => r)])];
  // Sin la ficha del origen no se sabe: se deja probar y el servidor contesta.
  const motivo = resideEn(p, k.origenAsentamientoId) === false ? 'Solo los residentes del origen la manejan.' : null;
  const dis = motivo ? ` disabled title="${e(motivo)}"` : '';
  const fichas = carga.length === 0 ? '<span class="aparcada-vacia">Va vacía</span>'
    : carga.map(([r, n]) => `<span class="pacto-linea" title="${e(RECURSO_NOMBRE[r] ?? r)}"><i aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</i><b>${Math.floor(n)}</b></span>`).join('');
  return `<div class="aparcada-carga"><small>Lleva</small>${fichas}</div>
    ${motivo ? `<p class="asent-lado-nota">${e(motivo)}</p>` : ''}
    <div class="aparcada-mover">
      ${htmlEleccion(`data-aparcada-recurso="${e(k.id)}"`, recursos.map((r) => ({ valor: r, etiqueta: RECURSO_NOMBRE[r] ?? r, icono: RECURSO_ICONO[r] ?? '📦', detalle: `carro ${Math.floor(k.contenido?.[r] ?? 0)} · almacén ${Math.floor(a.almacen?.[r]?.cantidad ?? 0)}` })), undefined, e, 'fichas', 'Recurso')}
      <input class="form-input" type="number" min="1" step="1" placeholder="0" aria-label="Cantidad" data-aparcada-cantidad="${e(k.id)}" />
      <button class="btn-secondary btn-chico" type="button" data-aparcada-mover="${e(k.id)}:cargar" title="Del almacén al carro"${dis}>⬆ Cargar</button>
      <button class="btn-secondary btn-chico" type="button" data-aparcada-mover="${e(k.id)}:descargar" title="Del carro al almacén"${dis}>⬇ Descargar</button>
    </div>
    <div class="aparcada-pie"><button class="aparcada-origen" type="button" data-aparcada-origen="${e(k.id)}"${dis}>↩ Enviar al origen</button></div>`;
}

// ---------------------------------------------------------------- la vista de flota (Víctor, 2026-11-03)
// A la izquierda (un cuarto) la lista de caravanas con lo mínimo: dónde está o adónde va, si está reservada, sus carros y lo que lleva; a la
// derecha (tres cuartos) la elegida. Solo se maneja la que está en la plaza; de las que andan fuera (en un pueblo, una aldea, de camino) se ve
// dónde están y nada de dentro. Carros y escolta van en huecos como la tropa de «Salir al mundo», y abajo, Viaje o Encargo.

/** La caravana abierta a la derecha; si no está en la lista, la primera. */
let caravanaElegida: string | null = null;
/** El carro elegido en la tira (`caravanaId:indice`), para comprarle el animal o pasarlo a otra caravana. */
let carroElegido: string | null = null;
/** Caravanas con el «añadir carro» abierto, y lo que se lleva elegido en él. */
const carroNuevoAbierto = new Set<string>();
const carroNuevoEleccion = new Map<string, { tipo?: string; animal?: string }>();
/** Viaje o Encargo, por caravana (sin elegir: Viaje). */
const modoCaravana = new Map<string, 'viaje' | 'encargo'>();

export const mismoSitio = (x: { x: number; y: number }, y: { x: number; y: number }): boolean => Math.abs(x.x - y.x) < 0.5 && Math.abs(x.y - y.y) < 0.5;

/** Dónde está la caravana (o adónde va) y si está dentro de esta plaza. */
function ubicacionDe(c: Caravana, p: ProyeccionJugador, a: Asentamiento): { texto: string; enPlaza: boolean } {
  const estado = c.estado ?? 'disponible';
  const quieta = estado === 'disponible' || estado === 'preparando' || estado === 'esperando' || estado === 'aparcada' || estado === 'en_taller';
  if (quieta && mismoSitio(c.posicionActual, a.posicion)) {
    return { texto: estado === 'preparando' ? `En la plaza · sale en ${c.preparaHasta ? falta(c.preparaHasta, p) : 'un momento'}` : estado === 'en_taller' ? 'En el taller' : 'En la plaza', enPlaza: true };
  }
  if (quieta) {
    const pueblo = (p.pueblos ?? []).find((x) => mismoSitio(x.posicion, c.posicionActual));
    if (pueblo) return { texto: pueblo.tipo === 'aldeaAgricola' ? 'En aldea agrícola' : `En pueblo ${EDIFICIO_NOMBRE[pueblo.tipo] ?? pueblo.tipo}`, enPlaza: false };
    const plaza = [...p.asentamientos, ...p.asentamientosAvistados].find((x) => mismoSitio(x.posicion, c.posicionActual))
      ?? p.asentamientosConocidos.find((x) => mismoSitio(x.posicion, c.posicionActual));
    if (plaza) return { texto: `En ${plaza.nombre ?? 'otra plaza'}`, enPlaza: false };
  }
  const destino = c.encargo?.paradaActual === 'origen' ? c.origenAsentamientoId : c.encargo?.destinoAsentamientoId ?? c.destinoAsentamientoId;
  if (estado === 'en_transito' || (estado === 'esperando' && destino)) return { texto: destino ? `Hacia ${nombrePlaza(p, destino)}` : 'De camino', enPlaza: false };
  if (estado === 'retornando') return { texto: `Volviendo a ${nombrePlaza(p, c.origenAsentamientoId)}`, enPlaza: false };
  if (estado === 'adjunta') return { texto: 'Con un ejército', enPlaza: false };
  return { texto: 'Fuera de la plaza', enPlaza: false };
}

/** Lo que puede llevar: solo cuentan los carros con animal (Doc 3.13.1); las políticas de la plaza lo multiplican. */
function capacidadDe(c: Caravana, d: DatosCaravana | null): number | null {
  if (!d) return null;
  return Math.floor((c.carros ?? []).reduce((t, r) => {
    const def = d.cat.carros[r.tipoCarro];
    const an = r.animal ? d.cat.animales[r.animal] : undefined;
    return def && an ? t + def.capacidadBase * an.factorCarga : t;
  }, 0) * d.fCapacidad);
}

/**
 * Las caravanas con las que saldría un envío a distancia (tanda 69, `tomar_orden_a_distancia`): las comerciales `disponible` de la plaza, de menor id
 * a mayor (el motor toma la primera cuya capacidad llega a lo pedido), con lo que puede llevar cada una (`null` mientras no llega el catálogo).
 */
export function caravanasLibres(p: ProyeccionJugador, a: Asentamiento, alCargar?: () => void): { caravana: Caravana; capacidad: number | null }[] {
  const d = datosDeCaravanas(a, alCargar);
  const numero = (id: string): number => Number(id.replace(/\D+/g, '')) || 0;
  return p.caravanas
    .filter((c) => c.tipo === 'comercial' && c.origenAsentamientoId === a.id && (c.estado ?? 'disponible') === 'disponible')
    .sort((x, y) => numero(x.id) - numero(y.id))
    .map((c) => ({ caravana: c, capacidad: capacidadDe(c, d) }));
}

const cargaDe = (c: Caravana): number => Math.floor(Object.values(c.contenido ?? {}).reduce((t, n) => t + n, 0));

/** Una fila de la lista de la izquierda. */
// Las caravanas perdidas (contrato 0.63.0, Víctor 2026-12-12): ficha gris 24 h al final de la flota, con su ✕ que la quita SOLO de esta pantalla
// (se recuerda en este navegador; los demás la siguen viendo hasta que caduque).
const OCULTAS_PERDIDAS = 'bac_caravanas_perdidas_ocultas';
const clavePerdida = (x: CaravanaPerdida): string => `${x.caravanaId}|${x.perdidaEn}`;
function perdidasOcultas(): Set<string> {
  try { const v = JSON.parse(localStorage.getItem(OCULTAS_PERDIDAS) ?? '[]'); return new Set(Array.isArray(v) ? v : []); } catch { return new Set(); }
}
function ocultarPerdida(clave: string, vivas: readonly CaravanaPerdida[]): void {
  // solo se guardan las que aún salen: las caducadas se olvidan solas
  const ocultas = [...perdidasOcultas()].filter((k) => vivas.some((x) => clavePerdida(x) === k));
  try { localStorage.setItem(OCULTAS_PERDIDAS, JSON.stringify([...ocultas, clave])); } catch { /* sin almacenamiento: vuelve a salir al recargar */ }
}
/** Las perdidas de la plaza que aún se enseñan (menos de 24 h y sin quitar). */
function perdidasVisibles(a: Asentamiento, p: ProyeccionJugador): CaravanaPerdida[] {
  const ocultas = perdidasOcultas();
  return (a.caravanasPerdidas ?? []).filter((x) => p.instante - x.perdidaEn < 24 * 3_600_000 && !ocultas.has(clavePerdida(x)));
}
function fichaPerdida(x: CaravanaPerdida, p: ProyeccionJugador, e: Escapar): string {
  const carga = Math.floor(Object.values(x.contenido).reduce((t, n) => t + n, 0));
  const lleva = Object.entries(x.contenido).filter(([, n]) => n >= 1).map(([r, n]) => `${Math.floor(n)} ${RECURSO_NOMBRE[r]?.toLowerCase() ?? r}`).join(', ');
  return `<div class="flota-fila perdida">
      <span class="flota-fila-cab"><span class="caravana-icono">${ICONO_CARRETA}</span><strong>${e(x.nombre || x.caravanaId)}</strong><button type="button" class="flota-perdida-quitar" data-perdida-quitar="${e(clavePerdida(x))}" title="Quitar esta ficha (solo para ti)" aria-label="Quitar esta ficha">✕</button></span>
      <small class="flota-fila-donde">✖ Perdida: ${e(TEXTO_CAUSA_PERDIDA[x.causa ?? ''] ?? 'se perdió')}</small>
      <span class="flota-fila-datos"><span title="Carros perdidos">🛞 ${x.carros}</span><small title="${e(lleva || 'Iba vacía')}">📦 ${carga ? `${carga} perdidos` : 'vacía'}</small><small class="flota-perdida-hace">hace ${e(textoEnTiempoReal(p.instante - x.perdidaEn))}</small></span>
    </div>`;
}

function filaFlota(c: Caravana, p: ProyeccionJugador, a: Asentamiento, elegida: boolean, d: DatosCaravana | null, e: Escapar): string {
  const estado = c.estado ?? 'disponible';
  const ajena = estado === 'aparcada' && c.origenAsentamientoId !== a.id;
  const { texto } = ubicacionDe(c, p, a);
  const carros = c.carros ?? [];
  const tiran = carros.filter((r) => r.animal).length;
  const cap = capacidadDe(c, d);
  const carga = cargaDe(c);
  const llenado = cap ? Math.min(100, (carga / cap) * 100) : 0;
  // a salvo de los bandidos tras un saqueo (contrato 0.66.0): cuenta atrás hasta `protegidaHasta`
  const protegida = c.protegidaHasta !== undefined && c.protegidaHasta > p.instante ? ` <span class="flota-protegida" title="A salvo de los bandidos tras un saqueo">🛡 ${e(textoEnTiempoReal(c.protegidaHasta - p.instante))}</span>` : '';
  const asaltada = saqueoDeCaravana(p, c.id);
  return `<button type="button" class="flota-fila ${e(estado)}${asaltada ? ' asaltada' : ''}${elegida ? ' activo' : ''}" data-flota-elegir="${e(c.id)}" aria-pressed="${elegida}">
      <span class="flota-fila-cab"><span class="caravana-icono">${ICONO_CARRETA}</span><strong>${e(nombreDeCaravana(c))}</strong>${c.reservadaManual ? '<i class="flota-reservada" title="Reservada: la plaza no la usa en sus envíos automáticos">🔒</i>' : ''}</span>
      <small class="flota-fila-donde">${asaltada ? `⚔ ${e(textoAsaltada(asaltada, instanteDeMundo() ?? p.instante))}` : `${ESTADO_ICONO[estado] ?? ''} ${e(ajena ? `Aparcada aquí · de ${nombrePlaza(p, c.origenAsentamientoId)}` : texto)}${protegida}`}</small>
      <span class="flota-fila-datos"><span title="Carros con animal / carros">🛞 ${tiran}/${carros.length}</span>
        <span class="flota-fila-carga" title="Carga: ${carga}${cap !== null ? ` de ${cap}` : ''}"><span class="escolta-barra${llenado >= 100 ? ' llena' : ''}"><i style="width:${llenado.toFixed(1)}%"></i></span><small>📦 ${carga}${cap !== null ? `/${cap}` : ''}</small></span></span>
    </button>`;
}

/** Los carros en huecos, con «+» para añadir uno (tipo y animal a la vez) y, al elegir uno, lo que se le puede hacer. */
function carrosEnHuecos(c: Caravana, a: Asentamiento, editable: boolean, otras: Caravana[], almacen: Record<string, number>, carrosLleno: boolean, d: DatosCaravana | null, e: Escapar): string {
  const carros = c.carros ?? [];
  const acc = accionesDeCarros(c, editable, true, a.edificios.some((x) => x.tipo === 'mercado' && x.estado === 'activo'));
  const elegido = carroElegido?.startsWith(`${c.id}:`) ? Number(carroElegido.slice(c.id.length + 1)) : null;
  const huecos = carros.map((r, i) => {
    const def = d?.cat.carros[r.tipoCarro];
    const an = r.animal ? d?.cat.animales[r.animal] : undefined;
    const cap = def && an ? Math.floor(def.capacidadBase * an.factorCarga * (d?.fCapacidad ?? 1)) : null;
    const accion = editable;
    const cuerpo = `<span class="salida-hueco-icono carro-hueco-icono"><span aria-hidden="true">${r.animal ? ANIMAL_ICONO[r.animal] ?? '🐾' : '∅'}</span><i>${iconoCarro(r.tipoCarro, 14)}</i></span>
      <span class="salida-hueco-nombre">${e(r.tipoCarro === 'reforzado' ? 'Reforzado' : r.tipoCarro === 'basico' ? 'Básico' : r.tipoCarro)}</span>
      <small>${r.animal ? `${e(ANIMAL[r.animal] ?? r.animal)}${cap !== null ? ` · 📦 ${cap}` : ''}` : 'sin animal: no tira'}</small>`;
    return accion
      ? `<button type="button" class="salida-hueco lleno carro-hueco${r.animal ? '' : ' sin-animal'}${elegido === i ? ' activo' : ''}" data-carro-elegir="${e(c.id)}:${i}" title="Ver el carro y pasarlo a otra caravana">${cuerpo}</button>`
      : `<div class="salida-hueco lleno carro-hueco${r.animal ? '' : ' sin-animal'}">${cuerpo}</div>`;
  });
  // Los carros libres de la plaza (Víctor, 2026-12-11): huecos «fantasma» en azul en la misma tira; un clic los engancha a esta caravana
  // (`asignarCarroLibre`) y la ✕ los destruye. Siguen contando en el cupo, así que se pueden enganchar aunque esté lleno.
  const libres = a.carrosLibres ?? [];
  if (editable) for (const [i, r] of libres.entries()) {
    huecos.push(`<div class="salida-hueco carro-fantasma"><span class="carro-fantasma-marca">⛓ libre</span>
      <button type="button" class="carro-fantasma-enganchar" data-libre-enganchar="${e(c.id)}:${i}" title="Engancharlo a esta caravana"><span class="salida-hueco-icono carro-hueco-icono"><span aria-hidden="true">${r.animal ? ANIMAL_ICONO[r.animal] ?? '🐾' : '∅'}</span><i>${iconoCarro(r.tipoCarro, 14)}</i></span>
        <span class="salida-hueco-nombre">${e(r.tipoCarro === 'reforzado' ? 'Reforzado' : r.tipoCarro === 'basico' ? 'Básico' : r.tipoCarro)}</span><small>${r.animal ? `${e(ANIMAL[r.animal] ?? r.animal)} · enganchar` : 'sin animal · enganchar'}</small></button>
      <button type="button" class="carro-fantasma-destruir" data-libre-destruir="${i}" title="Destruirlo: se pierde y no se recupera nada" aria-label="Destruir">✕</button></div>`);
  }
  const abierto = carroNuevoAbierto.has(c.id);
  if (editable && !carrosLleno) huecos.push(`<button class="salida-hueco mas${abierto ? ' activo' : ''}" type="button" data-carro-mas="${e(c.id)}" title="Añadir un carro" aria-label="Añadir un carro">+</button>`);
  // El carro elegido (Víctor, 2026-11-04): una ficha pequeña en el sitio del «añadir», con lo que es, lo que lleva y lo que tira, el animal que
  // le falte y pasarlo a otra caravana parada en la plaza (`moverCarroCaravana`: las dos disponibles y de esta flota).
  const r = elegido !== null ? carros[elegido] : undefined;
  let acciones = '';
  if (editable && r && elegido !== null) {
    const def = d?.cat.carros[r.tipoCarro];
    const an = r.animal ? d?.cat.animales[r.animal] : undefined;
    const cap = def && an ? Math.floor(def.capacidadBase * an.factorCarga * (d?.fCapacidad ?? 1)) : null;
    const vel = an ? Math.round(an.velocidad * (d?.fVelocidad ?? 1) * 10) / 10 : null;
    const animales = htmlEleccion(`data-animal-tipo="${e(c.id)}:${elegido}"`, Object.entries(d?.cat.animales ?? {}).map(([id, x]) => {
      const m = motivoCosto(x.costo, almacen);
      return { valor: id, etiqueta: ANIMAL[id] ?? id, icono: ANIMAL_ICONO[id] ?? '🐾', detalle: `${iconos(x.costo)} · ×${x.factorCarga} · vel. ${x.velocidad}`, titulo: m ?? undefined, deshabilitada: m !== null };
    }), undefined, e, 'chips', 'Animal');
    const dato = (t: string, v: string): string => `<span><small>${t}</small><strong>${v}</strong></span>`;
    acciones = `<div class="carro-ficha">
      <div class="carro-ficha-cab"><span class="carro-ficha-icono" aria-hidden="true">${r.animal ? ANIMAL_ICONO[r.animal] ?? '🐾' : '∅'}</span>
        <strong>${e(CARRO[r.tipoCarro] ?? r.tipoCarro)}${r.animal ? ` con ${e((ANIMAL[r.animal] ?? r.animal).toLowerCase())}` : ', sin animal'}</strong>
        <button class="carro-ficha-cerrar" type="button" data-carro-elegir="${e(c.id)}:${elegido}" aria-label="Cerrar">✕</button></div>
      <div class="carro-ficha-datos">${dato('Capacidad', cap !== null ? `📦 ${cap}` : def ? `${def.capacidadBase} con animal` : '—')}${dato('Velocidad', vel !== null ? String(vel) : 'no tira')}${an ? dato('Carga', `×${an.factorCarga}`) : ''}</div>
      ${acc.quitar ? `<div class="carro-acciones"><span>Dejarlo libre en la plaza (con su animal)</span><button class="btn-secondary btn-chico" type="button" data-carro-quitar="${e(c.id)}:${elegido}">Quitar</button></div>` : ''}
      ${!r.animal ? `<div class="carro-acciones"><span>Le falta el animal:</span>${animales}<button class="btn-secondary btn-chico" type="button" data-animal="${e(c.id)}" data-carro="${elegido}">Comprar</button></div>` : ''}
      ${otras.length > 0
        ? `<div class="carro-acciones"><span>Pasarlo a</span>${htmlEleccion(`data-mover-destino="${e(c.id)}:${elegido}"`, otras.map((x) => ({ valor: x.id, etiqueta: nombreDeCaravana(x), icono: '🛞', detalle: `${(x.carros ?? []).length} carros` })), undefined, e, 'fila', 'Pasarlo a')}
            <button class="btn-primary btn-chico" type="button" data-mover-carro="${e(c.id)}:${elegido}">⇄ Mover</button></div>`
        : '<p class="asent-lado-nota">Para pasarlo hace falta otra caravana de esta flota parada en la plaza (crea una con «＋ Crear»).</p>'}
    </div>`;
  }
  // El «+» abre el taller (Víctor, 2026-12-11): fichas del tipo de carro (solo los que se pueden fabricar aquí) y del animal, y a la derecha la
  // carta del carro que saldría, con su capacidad, su velocidad, el coste (en rojo lo que no se puede pagar) y «Fabricar».
  let taller = '';
  if (editable && !carrosLleno && abierto && d) {
    const tipos = Object.entries(d.cat.carros).filter(([, x]) => x.fabrica === 'mercado' || a.edificios.some((y) => y.tipo === x.fabrica && y.estado === 'activo'));
    const ele = carroNuevoEleccion.get(c.id) ?? {};
    const tipo = ele.tipo && tipos.some(([id]) => id === ele.tipo) ? ele.tipo : tipos[0]?.[0];
    const animales = Object.entries(d.cat.animales);
    const animal = ele.animal && animales.some(([id]) => id === ele.animal) ? ele.animal : animales[0]?.[0];
    const ficha = (grupo: string, id: string, actual: string | undefined, icono: string, nombre: string, detalle: string, costo: Record<string, number>): string => {
      const m = motivoCosto(costo, almacen);
      return `<label class="taller-ficha${m ? ' caro' : ''}" title="${e(m ?? `${nombre}: ${detalle}`)}"><input type="radio" name="${grupo}-${e(c.id)}" value="${e(id)}" data-carro-nuevo-${grupo}="${e(c.id)}"${id === actual ? ' checked' : ''} />
        <span class="taller-ficha-icono" aria-hidden="true">${icono}</span><strong>${e(nombre)}</strong><small class="taller-ficha-coste">${iconos(costo)}</small></label>`;
    };
    const def = tipo ? d.cat.carros[tipo] : undefined;
    const an = animal ? d.cat.animales[animal] : undefined;
    const costo: Record<string, number> = { ...(def?.costo ?? {}) };
    for (const [k, n] of Object.entries(an?.costo ?? {})) costo[k] = (costo[k] ?? 0) + n;
    const motivo = !def || !an ? 'Elige el carro y su animal.' : motivoCosto(costo, almacen);
    const cap = def && an ? Math.floor(def.capacidadBase * an.factorCarga * (d.fCapacidad ?? 1)) : null;
    const vel = an ? Math.round(an.velocidad * (d.fVelocidad ?? 1) * 10) / 10 : null;
    taller = `<div class="carro-taller"><span class="carro-taller-titulo">🔨 Taller del carretero</span>
      <div class="carro-taller-cuerpo"><div class="carro-taller-fichas">
        <small>Carro</small><div class="carro-taller-fila">${tipos.map(([id, x]) => ficha('tipo', id, tipo, iconoCarro(id, 30), CARRO[id] ?? id, `capacidad ${x.capacidadBase}`, x.costo)).join('')}</div>
        <small>Animal</small><div class="carro-taller-fila">${animales.map(([id, x]) => ficha('animal', id, animal, ANIMAL_ICONO[id] ?? '🐾', ANIMAL[id] ?? id, `×${x.factorCarga} de carga · vel. ${x.velocidad}`, x.costo)).join('')}</div>
      </div>
      <div class="carro-taller-carta"><span class="carro-taller-dibujo" aria-hidden="true"><span class="carro-taller-carro">${iconoCarro(tipo ?? 'basico', 52)}</span>${an ? `<span class="carro-taller-animal">${ANIMAL_ICONO[animal!] ?? '🐾'}</span>` : ''}</span>
        <strong>${e(def ? CARRO[tipo!] ?? tipo! : '—')}${an ? ` con ${e((ANIMAL[animal!] ?? animal!).toLowerCase())}` : ''}</strong>
        <span class="carro-taller-datos"><span><b>${cap ?? '—'}</b>carga</span><span><b>${vel ?? '—'}</b>velocidad</span></span>
        <span class="carro-taller-sello${motivoCosto(costo, almacen) ? ' caro' : ''}">${iconos(costo)}</span>
        <button class="btn-primary btn-chico" type="button" data-carro-agregar="${e(c.id)}" data-tipo="${e(tipo ?? '')}" data-animal="${e(animal ?? '')}"${motivo ? ` disabled title="${e(motivo)}"` : ''}>⚒ Fabricar</button></div>
      </div></div>`;
  }
  const vacio = editable && carros.length === 0 ? '<p class="asent-lado-nota">Casco vacío: no se puede terminar hasta que le montes un carro con su animal.</p>' : '';
  return `<div class="caravana-seccion">
      <div class="caravana-seccion-cab"><strong class="heroe-sub">Carros</strong>${editable && carrosLleno ? `<small class="asent-lado-nota">La flota ya tiene el tope de carros de ${a.edificios.some((x) => x.tipo === 'albergueCaravanas' && x.estado === 'activo') ? 'tu Mercado y tu Albergue' : 'tu Mercado'}.</small>` : ''}</div>
      ${vacio}<div class="salida-huecos carro-huecos">${huecos.join('')}</div>${acciones}${taller}
    </div>`;
}

/** De dónde salen las escuadras para escoltar una caravana de `a` en casa: residente, de tu campamento; de visita dentro de una plaza de tu Facción
 * (motor 7a6a0c48, 0.139.0), de la columna con la que entraste. `null` si no puedes ceder. */
function fuenteDeEscolta(p: ProyeccionJugador, a: Asentamiento, reside: boolean): { lista: Escuadron[]; de: 'campamento' | 'columna' } | null {
  // la escolta se da dentro (a la puerta, el motor 906fb24 acepta la flota pero no la escolta)
  if (!estaDentro(p, a)) return null;
  if (reside) return { lista: p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0), de: 'campamento' };
  const dentro = p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id;
  const columna = dentro && a.faccionId === p.faccionId ? miColumna(p) : undefined;
  return columna ? { lista: p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0), de: 'columna' } : null;
}

/** La fila «Mercenarios» de la caravana (§7): los que van dentro y, con la caravana parada en su origen, los presentes en la plaza que puedes meter. Sin nada que enseñar, vacía. */
function mercenariosEnHuecos(c: Caravana, p: ProyeccionJugador, a: Asentamiento, editable: boolean, e: Escapar): string {
  const dentro = c.escoltaMercenarios ?? [];
  const ofrecidos = editable ? mercenariosParaCaravana(p, a).filter((m) => !dentro.some((x) => x.heroeId === m.mercenarioId)) : [];
  if (!dentro.length && !ofrecidos.length) return '';
  const huecos = dentro.map((m) => huecoMercenario(p, m, c.id, editable && puedeSacarDeCaravana(p, a, m.heroeId), e));
  const lista = ofrecidos.map((m) => `<button class="salida-candidata" type="button" data-anadir-mercenario="${e(m.mercenarioId)}" data-caravana="${e(c.id)}">${insigniaConNivel(p, m.mercenarioId)}<span><strong>${e(nombreDeHeroe(p, m.mercenarioId))}</strong><small>Añadirlo a la escolta</small></span></button>`).join('');
  return `<div class="caravana-seccion"><div class="salida-tropa-cab"><strong class="heroe-sub">Mercenarios</strong></div>
      ${huecos.length ? `<div class="salida-huecos">${huecos.join('')}</div>` : ''}${lista ? `<div class="salida-elegir">${lista}</div>` : ''}</div>`;
}

/** La escolta en huecos: las escuadras tuyas (✕ para retirarlas), las de otros, «+» para ceder y la barra de Liderazgo del cupo. */
function escoltaEnHuecos(c: Caravana, p: ProyeccionJugador, a: Asentamiento, fuente: ReturnType<typeof fuenteDeEscolta>, escoltaPts: number | undefined, e: Escapar): string {
  const editable = fuente !== null;
  const cupo = c.escoltaLiderazgo?.cupo ?? escoltaPts;
  if (cupo === undefined) return mercenariosEnHuecos(c, p, a, editable, e);
  const cedidas = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'escolta' && s.contenedor.caravanaId === c.id);
  const mias = cedidas.reduce((t, s) => t + s.costeLiderazgo, 0);
  const usado = c.escoltaLiderazgo?.usado ?? mias;
  const ajenas = escoltaAjena(c, p, cedidas);
  const libre = cupo - usado;
  const candidatas = fuente?.lista ?? [];
  const caben = candidatas.filter((s) => s.costeLiderazgo <= libre);
  const abierta = escoltaAbierta.has(c.id) && candidatas.length > 0;
  const huecos = [
    ...cedidas.map((s) => `<div class="salida-hueco lleno" title="${e(`${s.nombre} · ${s.cantidad} hombres`)}">
        <span class="salida-hueco-icono">${tropaConColor(s.tropaId, { lado: 34 })}</span><span class="salida-hueco-nombre">${tropaConColor(s.tropaId, { nombre: s.nombre })}</span>
        <small>Tuya · ${s.cantidad} hombres ${chipLiderazgo(s)}</small>
        ${editable ? `<button class="salida-hueco-quitar" type="button" data-quitar-escolta="${e(s.id)}" data-caravana="${e(c.id)}" title="Retirarla" aria-label="Retirar ${e(s.nombre)}">✕</button>` : ''}
      </div>`),
    ...ajenas.map(({ info }) => huecoAjeno(p, info, e)),
  ];
  if (editable && caben.length > 0) huecos.push(`<button class="salida-hueco mas${abierta ? ' activo' : ''}" type="button" data-escolta-mas="${e(c.id)}" title="Ceder una escuadra ${fuente.de === 'columna' ? 'de tu columna' : 'de tu campamento'}" aria-label="Ceder una escuadra">+</button>`);
  const lista = abierta ? `<div class="salida-elegir">${candidatas.map((s) => {
    const cabe = s.costeLiderazgo <= libre;
    return `<button class="salida-candidata" type="button" data-ceder-escolta="${e(s.id)}" data-caravana="${e(c.id)}"${cabe ? '' : ` disabled title="No cabe: quedan ${Math.max(0, libre)} pts"`}>${tropaConColor(s.tropaId, { lado: 26 })}<span><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong><small>${s.cantidad} hombres ${chipLiderazgo(s)}</small></span></button>`;
  }).join('')}</div>` : '';
  const deOtros = Math.max(0, usado - mias);
  return `<div class="caravana-seccion">
      <div class="salida-tropa-cab"><strong class="heroe-sub">Escolta</strong><span class="salida-liderazgo${usado > cupo ? ' excedido' : ''}" title="Liderazgo de escolta: lo comparten quienes la escoltan; ceder no gasta el tuyo">Liderazgo ${usado} / ${cupo}${deOtros > 0 ? ` · ${deOtros} de otros héroes` : ''}</span></div>
      <div class="escolta-barra${usado >= cupo ? ' llena' : ''}"><i style="width:${cupo > 0 ? Math.min(100, (usado / cupo) * 100).toFixed(1) : 0}%"></i></div>
      ${huecos.length ? `<div class="salida-huecos">${huecos.join('')}</div>` : '<p class="asent-lado-nota">Sin escolta.</p>'}${lista}
    </div>${mercenariosEnHuecos(c, p, a, editable, e)}`;
}

/** El viaje a mano: destino, carga del almacén contra la capacidad y «Lanzar». */
function seccionViaje(c: Caravana, p: ProyeccionJugador, a: Asentamiento, almacen: Record<string, number>, capacidad: number, e: Escapar): string {
  const carros = c.carros ?? [];
  const lejos = (x: { x: number; y: number }): number => Math.hypot(x.x - a.posicion.x, x.y - a.posicion.y);
  const destinos = destinosDeCaravanaSimple(p, [...p.asentamientosAvistados.map((x) => ({ id: x.id, nombre: x.nombre, faccionId: x.faccionId, d: lejos(x.posicion) })), ...p.asentamientosConocidos.map((x) => ({ id: x.asentamientoId, nombre: x.nombre, faccionId: x.faccionId, d: lejos(x.posicion) }))])
    .filter((x, i, l) => x.id !== a.id && l.findIndex((y) => y.id === x.id) === i)
    .sort((x, y) => x.d - y.d);
  const filas = Object.entries(almacen).filter(([r, n]) => n >= 1 && r !== 'oro');
  const preparacion = textoEnTiempoReal(msDePreparacion(catalogoDeCaravanas()?.preparacionKPorCarro ?? 0, carros.length));
  return `<div class="caravana-seccion">
      <div class="caravana-seccion-cab"><strong class="heroe-sub">Destino</strong>${destinos.length === 0 ? '<small class="asent-lado-nota">El viaje solo va a otra plaza de tu Facción y no tienes ninguna; para ir a una plaza de otra Facción, usa «Encargo».</small>' : htmlEleccion(`data-viaje-destino="${e(c.id)}"`, destinos.map((x) => ({ valor: x.id, etiqueta: x.nombre ?? x.id, icono: '🏛', detalle: `a ${Math.ceil(x.d)}` })), undefined, e, 'fila', 'Destino')}</div>
      ${filas.length === 0 ? '<p class="asent-lado-nota">No hay nada que cargar en el almacén.</p>' : `<div class="carga-grid">${filas.map(([r, n]) => `<label class="carga-celda" title="${e(RECURSO_NOMBRE[r] ?? r)}: hay ${Math.floor(n)} en el almacén"><span>${RECURSO_ICONO[r] ?? '📦'} ${e(RECURSO_NOMBRE[r] ?? r)}</span><input class="form-input" type="number" min="0" max="${Math.floor(n)}" value="0" data-viaje-carga="${e(c.id)}:${e(r)}" /><small>/${Math.floor(n)}</small></label>`).join('')}</div>`}
      <div class="carga-total" data-carga-total="${e(c.id)}" data-capacidad="${capacidad}"><div class="escolta-barra"><i style="width:0%"></i></div><small class="escolta-cifras"><strong>0/${capacidad}</strong> de carga</small></div>
      <button class="btn-primary btn-chico" type="button" data-preparar="${e(c.id)}"${destinos.length === 0 ? ' disabled title="No tienes otra plaza de tu Facción"' : ''}>Preparar (${preparacion}) y lanzar</button>
    </div>`;
}

/** Las caravanas que creó este navegador y aún no ha terminado: dicen «Terminar creación» en vez de «Terminar edición».
 * shortcut: el motor no distingue crear de editar y esto vive en el navegador (otro navegador o borrar datos la deja en «edición»), mejorar si el motor lo marca. */
const CLAVE_CREADAS = 'bronze.caravanasEnCreacion';
const creadas = (): string[] => { try { return JSON.parse(localStorage.getItem(CLAVE_CREADAS) ?? '[]') as string[]; } catch { return []; } };
const guardarCreadas = (ids: string[]): void => { try { localStorage.setItem(CLAVE_CREADAS, JSON.stringify(ids)); } catch { /* sin almacenamiento: queda como edición */ } };
/** La plaza y las caravanas en taller que había al pulsar «＋ Crear»: la que aparezca después es la nueva. */
let creandoDesde: { plaza: string; antes: Set<string> } | null = null;

const botonAlTaller = (c: Caravana, e: Escapar): string => c.encargo ? '' : `<div class="caravana-seccion"><div class="carro-acciones"><button class="btn-secondary btn-chico" type="button" data-caravana-taller="${e(c.id)}" title="Para cambiarle carros, animales o escolta: mientras está en el taller nada la usa">🔨 Al taller</button></div></div>`;

/** «Terminar creación/edición» y «Descartar» de una caravana en el taller. */
function htmlTallerAcciones(c: Caravana, a: Asentamiento, e: Escapar): string {
  const motivo = (c.carros ?? []).some((r) => r.animal) ? null : 'Hace falta al menos un carro con su animal.';
  const descartar = accionesDeCarros(c, true, true, a.edificios.some((x) => x.tipo === 'mercado' && x.estado === 'activo')).descartar;
  return `<div class="caravana-seccion"><div class="carro-acciones">
      <button class="btn-primary btn-chico" type="button" data-caravana-terminar="${e(c.id)}"${motivo ? ` disabled title="${e(motivo)}"` : ' title="Sale del taller y queda disponible"'}>Terminar ${creadas().includes(c.id) ? 'creación' : 'edición'}</button>
      ${descartar ? `<button class="btn-secondary btn-chico" type="button" data-caravana-descartar="${e(c.id)}" title="Se pierde con sus carros y animales">Descartar</button>` : ''}
    </div></div>`;
}

/** La caravana elegida, a la derecha. */
function detalleFlota(c: Caravana, p: ProyeccionJugador, a: Asentamiento, reside: boolean, flota: Caravana[], almacen: Record<string, number>, carrosLleno: boolean, d: DatosCaravana | null, e: Escapar): string {
  const estado = c.estado ?? 'disponible';
  const ajena = estado === 'aparcada' && c.origenAsentamientoId !== a.id;
  const { texto, enPlaza } = ubicacionDe(c, p, a);
  // dentro o con la columna a la puerta (motor 906fb24): el panel solo se abre en esos dos sitios
  const renombrable = reside && c.origenAsentamientoId === a.id && enPlaza;
  const reservar = enPlaza && reside && !ajena && estado === 'disponible'
    ? `<label class="interruptor caravana-reservar" title="Reservada: la plaza no la usa en sus envíos automáticos; sin reservar, una caravana con animal puede salir sola en el reparto"><input type="checkbox" data-reservar="${e(c.id)}"${c.reservadaManual ? ' checked' : ''} /><span class="interruptor-pista" aria-hidden="true"><i></i></span><span>Reservada</span></label>`
    : c.reservadaManual ? '<span class="obra-chip">🔒 Reservada</span>' : '';
  const cab = `<div class="caravana-cab"><span class="caravana-icono">${ICONO_CARRETA}</span><span class="caravana-titulo">${nombreEnTarjeta(c, renombrable, e)}<small>${e(ajena ? `aparcada aquí · de ${nombrePlaza(p, c.origenAsentamientoId)}` : texto)}</small></span>${reservar}</div>`;
  if (ajena) return `<div class="caravana-tarjeta flota-detalle ${e(estado)}">${cab}${cuerpoAparcada(c, a, p, e)}</div>`;
  // Fuera de la plaza no se toca y no se enseña lo de dentro.
  if (!enPlaza) {
    const situacion = c.encargo ? `${c.encargo.modo === 'ruta' ? 'Ruta' : 'Envío'} → ${nombrePlaza(p, c.encargo.destinoAsentamientoId)}.` : '';
    // Con un ejército o aparcada en otra plaza, sus cargos la llaman a casa (motor 0.99): el Líder que la lleva tiene 30 s para quedársela.
    const cargos = a.cargos;
    const mando = cargos && [cargos.gobernadorId, cargos.tesoreroId, cargos.maestroCaravanasId].includes(p.heroeId);
    const llamar = mando && c.tipo === 'comercial' && (estado === 'adjunta' || estado === 'aparcada')
      ? `<button class="btn-secondary btn-chico" type="button" data-llamar-casa="${e(c.id)}" title="${e(estado === 'adjunta' ? 'Quien manda el ejército tiene 30 s para quedársela; si no contesta, vuelve sola' : 'Sale ya de vuelta a la plaza')}">↩ Llamar a casa</button>`
      : '';
    return `<div class="caravana-tarjeta flota-detalle ${e(estado)}">${cab}<p class="asent-lado-nota">${e(situacion)} Está fuera de la plaza: se maneja cuando vuelva.</p>${llamar}</div>`;
  }
  const carros = c.carros ?? [];
  const parada = estado === 'disponible';
  const taller = estado === 'en_taller';
  const editable = taller && reside;
  const otras = flota.filter((x) => x.id !== c.id && x.estado === 'en_taller' && mismoSitio(x.posicionActual, a.posicion));
  const tira = carros.filter((r) => r.animal && d?.cat.carros[r.tipoCarro] && d.cat.animales[r.animal]);
  const capacidad = capacidadDe(c, d) ?? 0;
  const velocidad = d && tira.length > 0 ? Math.min(...tira.map((r) => d.cat.animales[r.animal!]!.velocidad)) * d.fVelocidad : 0;
  const ritmo = tira.length > 0 ? velocidadDePiezas([{ nombre: 'la caravana', velocidad }]) : null;
  const preparacion = d ? textoEnTiempoReal(msDePreparacion(d.cat.preparacionKPorCarro, carros.length)) : '';
  const politicas = d && (d.fCapacidad !== 1 || d.fVelocidad !== 1) ? ' title="Con las políticas de la plaza"' : '';
  const chips = `<div class="caravana-chips"${politicas}>
      <span title="Lo que puede llevar: solo cuentan los carros con animal"><i>📦</i><strong>${d ? capacidad : '?'}</strong><small>carga</small></span>
      <span class="ritmo-${ritmo?.ritmo ?? 'ligera'}" title="Velocidad: la del animal más lento"><i>${ritmo ? iconoRitmo(ritmo, 12) : '🐾'}</i><strong>${tira.length > 0 ? Math.round(velocidad * 10) / 10 : '—'}</strong><small>velocidad</small></span>
      <span title="Tiempo de preparación antes de salir"><i>⏱</i><strong>${preparacion}</strong><small>preparar</small></span>
    </div>`;
  // Abajo, Viaje o Encargo: con encargo, el encargo; parada y sin él, las dos (se ve una u otra); preparándose, la espera.
  let abajo = '';
  if (c.encargo) abajo = htmlEncargo(c, p, a, reside, capacidad, tira.length > 0, e);
  else if (estado === 'preparando') abajo = `<div class="caravana-seccion"><p class="asent-lado-nota">Sale en ${c.preparaHasta ? falta(c.preparaHasta, p) : 'un momento'}.</p>${reside ? `<button class="btn-secondary btn-chico" type="button" data-cancelar-caravana="${e(c.id)}">Cancelar preparación</button>` : ''}</div>`;
  else if (taller) abajo = reside ? htmlTallerAcciones(c, a, e) : '';
  else if (parada && reside && tira.length === 0) abajo = `<p class="asent-lado-nota">Llévala al taller y ponle un carro con su animal para cargarla y lanzarla.</p>${botonAlTaller(c, e)}`;
  else if (parada && reside) {
    const puedeEncargo = motivoSinEncargo(p, a, reside) === null;
    const modo = puedeEncargo ? modoCaravana.get(c.id) ?? 'viaje' : 'viaje';
    const pestanas = puedeEncargo ? `<div class="asent-tabs asent-subtabs caravana-modos">${(['viaje', 'encargo'] as const).map((m) => `<button type="button" class="asent-tab${m === modo ? ' activo' : ''}" data-caravana-modo="${e(c.id)}:${m}" aria-pressed="${m === modo}">${m === 'viaje' ? 'Viaje' : 'Encargo'}</button>`).join('')}</div>` : '<strong class="heroe-sub">Viaje</strong>';
    abajo = `${botonAlTaller(c, e)}${pestanas}${modo === 'viaje' ? seccionViaje(c, p, a, almacen, capacidad, e) : htmlEncargo(c, p, a, reside, capacidad, true, e, true)}`;
  }
  // Lo que lleva, con ruta o sin ella (0.140.0, Víctor 2026-11-04): cada recurso con su cantidad.
  const lleva = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
  // En casa (disponible, o esperando en su origen con encargo) quien reside y está dentro la descarga al almacén, todo o una parte (motor 5776ab69,
  // `moverCargaCaravanaAparcada` con `descargar`): entra lo que el almacén admite y cabe.
  const enCasa = estado === 'disponible' || (estado === 'esperando' && c.encargo?.paradaActual === 'origen');
  const descarga = lleva.length && enCasa && reside && estaDentro(p, a);
  const hueco = (r: string): number => { const x = a.almacen?.[r]; return x && x.capacidad > 0 ? Math.max(0, Math.floor(x.capacidad - x.cantidad)) : Infinity; };
  const carga = lleva.length ? `<div class="flota-lleva-caja">
      <div class="aparcada-carga flota-lleva"><small>Lleva</small>${lleva.map(([r, n]) => `<span class="pacto-linea" title="${e(RECURSO_NOMBRE[r] ?? r)}"><i aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</i><b>${Math.floor(n)}</b><small>${e(RECURSO_NOMBRE[r] ?? r)}</small></span>`).join('')}<small class="flota-lleva-total">${cargaDe(c)}${capacidad ? ` / ${capacidad}` : ''}</small></div>
      ${descarga ? `<div class="aparcada-mover flota-descargar">
        ${htmlEleccion(`data-descargar-recurso="${e(c.id)}"`, lleva.map(([r, n]) => { const h = hueco(r); return { valor: r, etiqueta: RECURSO_NOMBRE[r] ?? r, icono: RECURSO_ICONO[r] ?? '📦', detalle: `lleva ${Math.floor(n)}${Number.isFinite(h) ? ` · cabe ${h}` : ''}` }; }), undefined, e, 'fichas', 'Recurso')}
        <input class="form-input" type="number" min="1" step="1" placeholder="todo" aria-label="Cantidad" data-descargar-cantidad="${e(c.id)}" />
        <button class="btn-secondary btn-chico" type="button" data-descargar="${e(c.id)}" title="Del carro al almacén de la plaza (vacío = todo ese recurso)">⬇ Descargar</button>
        <button class="btn-secondary btn-chico" type="button" data-descargar-todo="${e(c.id)}" title="Todo lo que lleva, recurso a recurso: entra lo que cabe">⬇ Todo</button>
      </div>` : ''}
    </div>` : '';
  return `<div class="caravana-tarjeta flota-detalle ${e(estado)}">${cab}${chips}${carga}
    ${carrosEnHuecos(c, a, editable, otras, almacen, carrosLleno, d, e)}
    ${escoltaEnHuecos(c, p, a, taller || (estado === 'esperando' && c.encargo?.paradaActual === 'origen') ? fuenteDeEscolta(p, a, reside) : null, d?.escoltaPts, e)}
    ${abajo}</div>`;
}

/** Los puntos de Liderazgo de escolta por caravana que da el Mercado activo de la plaza (`escoltaPorNivelMercado`); `undefined` sin Mercado o sin datos. */
export function puntosDeEscolta(a: Asentamiento, alCargar?: () => void): number | undefined {
  const nivelMercado = Math.max(0, ...(a.edificios ?? []).filter((x) => x.tipo === 'mercado' && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));
  const cat = catalogoDeCaravanas(alCargar);
  return cat && nivelMercado > 0 ? cat.escoltaPorNivelMercado[nivelMercado - 1] : undefined;
}

/** El cupo de escolta del carro de acarreo de un pueblo: el del Mercado de su madre y, sin Mercado, el del primer nivel (100; motor ebfc4354,
 * antes 0). `undefined` sin datos. */
export function puntosDeEscoltaDelCarro(madre: Asentamiento, alCargar?: () => void): number | undefined {
  return puntosDeEscolta(madre, alCargar) ?? catalogoDeCaravanas(alCargar)?.escoltaPorNivelMercado[0];
}

/** «Añadir escolta», «Ceder» y «Retirar» de las escoltas pintadas con `escolta` dentro de `raiz`. */
export function cablearEscolta(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, repintar: () => void): void {
  // El «+» de los huecos de escolta (`escoltaEnHuecos`) despliega o pliega las que puedes ceder, repintando.
  raiz.querySelectorAll<HTMLButtonElement>('[data-escolta-mas]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.escoltaMas!;
    if (escoltaAbierta.has(id)) escoltaAbierta.delete(id); else escoltaAbierta.add(id);
    repintar();
  }));
  // Escolta: «Añadir escolta» despliega o pliega la lista en la propia tarjeta (sin repintar: el conjunto hace que el siguiente pintado salga igual).
  raiz.querySelectorAll<HTMLButtonElement>('[data-escolta-abrir]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.escoltaAbrir!;
    const abrir = !escoltaAbierta.has(id);
    if (abrir) escoltaAbierta.add(id); else escoltaAbierta.delete(id);
    raiz.querySelectorAll<HTMLElement>('[data-escolta-lista]').forEach((l) => { if (l.dataset.escoltaLista === id) l.hidden = !abrir; });
    b.textContent = `${abrir ? '▾' : '＋'} Añadir escolta`;
  }));
  const escoltar = (tipo: 'asignarEscolta' | 'quitarEscolta' | 'anadirMercenarioACaravana' | 'quitarMercenarioDeCaravana', atributo: string): void =>
    raiz.querySelectorAll<HTMLButtonElement>(`[${atributo}]`).forEach((boton) => boton.addEventListener('click', async () => {
      const botones = Array.from(raiz.querySelectorAll<HTMLButtonElement>('button'));
      const antes = botones.map((b) => b.disabled);
      botones.forEach((b) => { b.disabled = true; });
      const id = boton.getAttribute(atributo)!;
      const mensaje = await ejecutar(tipo, { caravanaId: boton.dataset.caravana!, heroeId: p.heroeId, ...(tipo.endsWith('Caravana') ? { mercenarioId: id } : { escuadronIds: [id] }) });
      // Con éxito el refresco repinta el panel; si falla, se reabren los botones y se dice por qué.
      if (mensaje !== null) { botones.forEach((b, i) => { b.disabled = antes[i]!; }); mostrarAviso(mensaje, true); }
    }));
  escoltar('asignarEscolta', 'data-ceder-escolta');
  escoltar('quitarEscolta', 'data-quitar-escolta');
  escoltar('anadirMercenarioACaravana', 'data-anadir-mercenario');
  escoltar('quitarMercenarioDeCaravana', 'data-quitar-mercenario');
}

/** Lo que puede llevar una caravana con las políticas de la plaza `a`; `null` mientras no llegue el balance. */
export function capacidadDeCaravana(c: Caravana, a: Asentamiento): number | null {
  return capacidadDe(c, datosDeCaravanas(a));
}

/** El catálogo de caravanas con los multiplicadores de las políticas de la plaza y la escolta de su Mercado; `null` mientras no llegue el balance. */
function datosDeCaravanas(a: Asentamiento, alCargar?: () => void): DatosCaravana | null {
  const cat = catalogoDeCaravanas(alCargar);
  if (!cat) return null;
  const politicas = catalogoDePoliticas(alCargar)?.catalogo ?? [];
  const factor = (campo: string): number => (a.politicasActivas ?? []).reduce((t, x) => { const v = politicas.find((q) => q.id === x.politicaId)?.[campo]; return typeof v === 'number' ? t * v : t; }, 1);
  const nivelMercado = Math.max(0, ...(a.edificios ?? []).filter((x) => x.tipo === 'mercado' && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));
  return { cat, fCapacidad: factor('factorCapacidadCaravana'), fVelocidad: factor('factorVelocidadCaravana'), escoltaPts: nivelMercado > 0 ? cat.escoltaPorNivelMercado[nivelMercado - 1] : undefined };
}

/** La pestaña Rutas del Mercado (0.138.0, Víctor 2026-11-04): las caravanas de la flota con encargo (rutas permanentes y envíos), cada una con su
 * dibujo de ruta y, para quien tiene el cargo, «Cambiar» y «Cancelar encargo» ahí mismo. */
export function htmlRutas(p: ProyeccionJugador, a: Asentamiento, e: Escapar, alCargar?: () => void): string {
  const reside = resideAqui(p, a);
  const d = datosDeCaravanas(a, alCargar);
  const conEncargo = p.caravanas.filter((c) => c.tipo === 'comercial' && c.origenAsentamientoId === a.id && c.encargo)
    .sort((x, y) => Number(x.encargo!.modo !== 'ruta') - Number(y.encargo!.modo !== 'ruta') || Number(x.encargo!.cancelado) - Number(y.encargo!.cancelado));
  const rutas = conEncargo.filter((c) => c.encargo!.modo === 'ruta').length;
  const envios = conEncargo.length - rutas;
  const motivo = motivoSinEncargo(p, a, reside);
  const cab = `<div class="obra-titulo"><span class="faction-kicker">Rutas de caravanas</span>${ayuda('mercado:rutas', 'Las caravanas de esta plaza que van y vienen solas. Una <strong>ruta</strong> une dos plazas tuyas y se repite sin fin; un <strong>envío</strong> hace una ida y vuelta, también a una plaza ajena (allí vende y compra a sus órdenes). En cada parada primero deja y luego recoge. Las dan, cambian y cancelan el Gobernador, el Tesorero o el Maestro de Caravanas, residentes y dentro de la plaza; el resto de residentes solo añade escolta o retira la suya. Una caravana nueva se encarga desde la pestaña Caravanas.')}</div>
    <div class="rutas-resumen"><span class="obra-chip">⇄ ${rutas} ${rutas === 1 ? 'ruta' : 'rutas'}</span><span class="obra-chip">→ ${envios} ${envios === 1 ? 'envío' : 'envíos'}</span>${motivo ? `<small class="asent-lado-nota">${e(motivo)}</small>` : ''}</div>`;
  if (conEncargo.length === 0) return `${cab}<p class="mapa-lista-vacia">Ninguna caravana de esta plaza tiene ruta ni envío. Dale uno desde Caravanas → Encargo.</p>`;
  return `${cab}<div class="rutas-lista">${conEncargo.map((c) => {
    const tira = (c.carros ?? []).some((r) => r.animal);
    const capacidad = capacidadDe(c, d) ?? 0;
    // Quien no tiene el cargo ve y toca solo la escolta, y solo con la caravana parada en su origen (Disponible, o Esperando con encargo).
    const enOrigen = c.estado === 'esperando' && c.encargo?.paradaActual === 'origen';
    return `<div class="caravana-tarjeta ruta-tarjeta">${htmlEncargo(c, p, a, reside, capacidad, tira, e, false, `<span class="caravana-icono">${ICONO_CARRETA}</span> ${e(nombreDeCaravana(c))}`)}
      ${htmlCargaPuesta(c, capacidad, e)}
      ${escoltaEnHuecos(c, p, a, enOrigen ? fuenteDeEscolta(p, a, reside) : null, d?.escoltaPts, e)}</div>`;
  }).join('')}</div>`;
}

export function cablearRutas(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, repintar: () => void): void {
  cablearEscolta(raiz, p, ejecutar, repintar);
  cablearEncargo(raiz, p, ejecutar, repintar);
}

export function htmlCaravanas(p: ProyeccionJugador, a: Asentamiento, e: Escapar, alCargar?: () => void): string {
  const reside = resideAqui(p, a);
  const flota = p.caravanas.filter((c) => c.tipo === 'comercial' && c.origenAsentamientoId === a.id);
  // La caravana que acaba de crear «＋ Crear» (en taller y que no estaba): se marca como en creación y se abre.
  const nueva = creandoDesde?.plaza === a.id ? flota.find((c) => c.estado === 'en_taller' && !creandoDesde!.antes.has(c.id)) : undefined;
  if (nueva) { guardarCreadas([...creadas(), nueva.id]); caravanaElegida = nueva.id; creandoDesde = null; }
  // Las de otra plaza que un ejército dejó aparcadas aquí: salen después de las de la flota.
  const aparcadas = !estaDentro(p, a) ? [] : p.caravanas.filter((k) => k.estado === 'aparcada' && k.origenAsentamientoId !== a.id && k.posicionActual.x === a.posicion.x && k.posicionActual.y === a.posicion.y);
  const almacen = Object.fromEntries(Object.entries(a.almacen ?? {}).map(([r, v]) => [r, v.cantidad]));
  // Topes de la flota (Doc 3.13.2): los pone el nivel interno del Mercado, más el del Albergue de caravanas activo (motor b5e27ace) y la
  // «Ampliación de Flota»; vienen en el balance. El servidor sigue siendo quien rechaza.
  const activo = (tipo: string): number => Math.max(0, ...(a.edificios ?? []).filter((x) => x.tipo === tipo && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));
  const nivelMercado = activo('mercado'), nivelAlbergue = activo('albergueCaravanas');
  const politicas = catalogoDePoliticas(alCargar)?.catalogo ?? [];
  const extra = (a.politicasActivas ?? []).reduce((t, x) => { const v = politicas.find((q) => q.id === x.politicaId)?.['cupoCaravanaExtra']; return typeof v === 'number' ? t + v : t; }, 0);
  const cupo = nivelMercado > 0 ? cupoDeFlota(nivelMercado, nivelAlbergue, extra, alCargar) : null;
  const deQuien = nivelAlbergue > 0 ? 'tu Mercado y tu Albergue' : 'tu Mercado';
  const libres = a.carrosLibres ?? [];
  const carros = flota.reduce((t, c) => t + (c.carros?.length ?? 0), 0) + libres.length;
  const carrosLleno = cupo?.carros !== undefined && carros >= cupo.carros;
  const flotaLlena = cupo?.caravanas !== undefined && flota.length >= cupo.caravanas;
  const cat = catalogoDeCaravanas(alCargar);
  const datos = datosDeCaravanas(a, alCargar);
  // Los carros (Víctor, 2026-12-11): en ámbar los que van en una caravana y en azul los libres en la plaza, que también cuentan en el cupo.
  const pips = (usadas: number, tope: number | undefined, clase: string, sueltos = 0): string => tope === undefined ? `<b>${usadas}</b>`
    : `<span class="flota-pips ${clase}">${Array.from({ length: Math.max(tope, usadas) }, (_, i) => `<i class="${i < usadas - sueltos ? 'usada' : i < usadas ? 'libre' : ''}"></i>`).join('')}</span><b>${usadas}/${tope}</b>`;
  const topes = cupo ? `<span class="flota-cupo" title="Caravanas de la flota sobre el tope de ${deQuien}"><small>Caravanas</small>${pips(flota.length, cupo.caravanas, 'caravanas')}</span>
    <span class="flota-cupo" title="Carros de la flota sobre el tope de ${deQuien}${libres.length ? ` (en azul, ${libres.length} libre${libres.length > 1 ? 's' : ''} en la plaza)` : ''}"><small>Carros</small>${pips(carros, cupo.carros, 'carros', libres.length)}</span>
    ${datos?.escoltaPts !== undefined ? `<span class="obra-chip" title="Liderazgo de escolta por caravana">♛ ${datos.escoltaPts}</span>` : ''}` : '';
  // Entre dos caravanas creadas hay una espera (`CARAVANA_COOLDOWN`), compartida con la fundación.
  const listaEn = cat && a.ultimaCaravanaCreadaEn ? a.ultimaCaravanaCreadaEn + cat.cooldownMinutos * 60_000 : 0;
  const motivoCrear = nivelMercado === 0 ? 'Hace falta un Mercado activo.' : flotaLlena ? `La flota ya tiene el tope de caravanas de ${deQuien}.` : listaEn > p.instante ? `Podrás crear otra en ${falta(listaEn, p)}.` : null;
  // Primero las que están en la plaza (las que se pueden usar), luego las aparcadas aquí y al final las que andan fuera (Víctor, 2026-11-04).
  const rango = (c: Caravana): number => (c.origenAsentamientoId !== a.id ? 1 : ubicacionDe(c, p, a).enPlaza ? 0 : 2);
  const todas = [...flota, ...aparcadas].map((c, i) => ({ c, i, r: rango(c) })).sort((x, y) => x.r - y.r || x.i - y.i).map((x) => x.c);
  const elegida = todas.find((c) => c.id === caravanaElegida) ?? todas[0];
  const perdidas = perdidasVisibles(a, p);
  const info = ayuda('mercado:caravanas', 'Tu flota: un casco se arma con carros (que pagas con materiales del almacén) y un animal por carro, y sale a mano hacia otra plaza con la carga que elijas. Solo cuentan los carros con animal. El cupo de flota y los costes los decide el servidor. Los carros se reparten como quieras entre las caravanas; mover un carro no gasta cupo.<br>La carga sale del almacén al prepararla; si la cancelas antes de salir, vuelve entera.<br><strong>Escolta:</strong> cede escuadras de tu campamento a una caravana parada en su origen: viajarán con ella y volverán al campamento al acabar el viaje. El cupo es de la caravana, en puntos de Liderazgo (lo da tu Mercado) y lo comparten los residentes; ceder no gasta tu Liderazgo.<br><strong>Aparcadas:</strong> caravanas de tu Facción que un ejército dejó aquí al entrar. No las usa esta plaza: puedes pasar carga entre su carro y el almacén, y solo salen enganchadas a un ejército (su Líder la elige en «Salir al mundo») o enviadas a su origen. Vacía, aparece en su origen al instante; con carga, vuelve por el camino y la deja allí al llegar.');
  return `<div class="obra-titulo"><span class="faction-kicker">Caravanas comerciales</span>${info}</div>
    <div class="flota-cab">
      <span class="flota-icono">${iconoEdificio('mercado', 32)}</span>
      <span class="flota-cuerpo"><strong>${nivelMercado > 0 ? `Mercado nivel ${nivelMercado}${nivelAlbergue > 0 ? ` · Albergue nivel ${nivelAlbergue}` : ''}` : 'Sin Mercado activo'}</strong><span class="flota-cupos">${topes}</span></span>
      ${reside ? `<button class="flota-crear" type="button" data-caravana-crear${motivoCrear ? ` disabled title="${e(motivoCrear)}"` : ' title="Crear una caravana nueva (un casco vacío)"'}>＋ Crear</button>` : ''}
    </div>
    ${reside ? (motivoCrear ? `<p class="asent-lado-nota">${e(motivoCrear)}</p>` : '') : `<p class="asent-lado-nota">Solo quien reside en esta plaza maneja la flota.${fuenteDeEscolta(p, a, false) ? ' De visita puedes cederles escolta de tu columna mientras están en casa.' : ''}</p>`}
    ${todas.length === 0 ? `<p class="mapa-lista-vacia">No hay caravanas en esta plaza.</p>${perdidas.length ? `<div class="flota-lista">${perdidas.map((x) => fichaPerdida(x, p, e)).join('')}</div>` : ''}` : `<div class="flota-marco">
      <div class="flota-lista" role="listbox" aria-label="Caravanas">${todas.map((c) => filaFlota(c, p, a, c.id === elegida!.id, datos, e)).join('')}${perdidas.map((x) => fichaPerdida(x, p, e)).join('')}</div>
      ${detalleFlota(elegida!, p, a, reside, flota, almacen, carrosLleno, datos, e)}
    </div>`}`;
}

export function cablearCaravanas(raiz: HTMLElement, p: ProyeccionJugador, a: Asentamiento, ejecutar: Ejecutar, repintar: () => void = () => {}): void {
  const lanzar = async (boton: HTMLButtonElement, tipo: string, params: object): Promise<string | null> => {
    boton.disabled = true;
    const mensaje = await ejecutar(tipo, params);
    boton.disabled = false;
    if (mensaje) mostrarAviso(mensaje, true);
    return mensaje;
  };
  const valor = (selector: string): string => raiz.querySelector<HTMLInputElement>(selector)?.value ?? '';
  raiz.querySelector<HTMLButtonElement>('[data-caravana-crear]')?.addEventListener('click', async (ev) => {
    creandoDesde = { plaza: a.id, antes: new Set(p.caravanas.filter((c) => c.estado === 'en_taller').map((c) => c.id)) };
    // con éxito, `htmlCaravanas` la encuentra al repintar; un fallo no deja nada que abrir
    if (await lanzar(ev.currentTarget as HTMLButtonElement, 'crearCaravana', { asentamientoId: a.id })) creandoDesde = null;
  });
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-taller]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'llevarCaravanaAlTaller', { caravanaId: b.dataset.caravanaTaller! })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-terminar]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.caravanaTerminar!;
    if (await lanzar(b, 'terminarCaravana', { caravanaId: id }) === null) guardarCreadas(creadas().filter((x) => x !== id));
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-carro-nuevo]').forEach((b) => b.addEventListener('click', () => {
    const [caravanaId, tipoCarro] = b.dataset.carroNuevo!.split(':');
    void lanzar(b, 'agregarCarroCaravana', { caravanaId, tipoCarro });
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-animal]').forEach((b) => b.addEventListener('click', () => {
    const caravanaId = b.dataset.animal!;
    void lanzar(b, 'comprarAnimalCaravana', { caravanaId, carroIndice: Number(b.dataset.carro), tipoAnimal: valor(`[data-animal-tipo="${caravanaId}:${b.dataset.carro}"]`) });
  }));
  // Mover el carro elegido a otra caravana parada: hecho, la ficha se cierra (los índices de la tira cambian).
  raiz.querySelectorAll<HTMLButtonElement>('[data-mover-carro]').forEach((b) => b.addEventListener('click', async () => {
    const clave = b.dataset.moverCarro!;
    const corte = clave.lastIndexOf(':');
    const desdeCaravanaId = clave.slice(0, corte);
    const haciaCaravanaId = raiz.querySelector<HTMLInputElement>(`[data-mover-destino="${CSS.escape(clave)}"]`)?.value;
    if (!haciaCaravanaId) return;
    b.disabled = true;
    const mensaje = await ejecutar('moverCarroCaravana', { desdeCaravanaId, haciaCaravanaId, carroIndice: Number(clave.slice(corte + 1)) });
    if (mensaje) { b.disabled = false; mostrarAviso(mensaje, true); return; }
    carroElegido = null;
    repintar();
  }));
  // Quitar un carro de la caravana (queda libre en la plaza), asignar uno libre a otra caravana, destruirlo o descartar la caravana en el taller.
  raiz.querySelectorAll<HTMLButtonElement>('[data-carro-quitar]').forEach((b) => b.addEventListener('click', async () => {
    const clave = b.dataset.carroQuitar!;
    const corte = clave.lastIndexOf(':');
    b.disabled = true;
    const mensaje = await ejecutar('quitarCarroCaravana', { caravanaId: clave.slice(0, corte), carroIndice: Number(clave.slice(corte + 1)) });
    if (mensaje) { b.disabled = false; mostrarAviso(mensaje, true); return; }
    carroElegido = null;
    repintar();
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-libre-enganchar]').forEach((b) => b.addEventListener('click', () => {
    const clave = b.dataset.libreEnganchar!;
    const corte = clave.lastIndexOf(':');
    void lanzar(b, 'asignarCarroLibre', { caravanaId: clave.slice(0, corte), carroIndice: Number(clave.slice(corte + 1)) });
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-libre-destruir]').forEach((b) => b.addEventListener('click', async () => {
    if (await confirmar('El carro se pierde y no se recupera nada.', { titulo: '¿Destruir el carro?', aceptar: 'Destruir', peligro: true })) void lanzar(b, 'destruirCarroLibre', { asentamientoId: a.id, carroIndice: Number(b.dataset.libreDestruir) });
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-descartar]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.caravanaDescartar!;
    if (!await confirmar('Se pierde la caravana con sus carros y animales; no se recupera nada.', { titulo: '¿Descartar la caravana?', aceptar: 'Descartar', peligro: true })) return;
    if (await lanzar(b, 'disolverCaravana', { caravanaId: id }) === null) guardarCreadas(creadas().filter((x) => x !== id));
  }));
  // La carga elegida contra la capacidad de la caravana, a cada tecla; de más, no se deja lanzar.
  raiz.querySelectorAll<HTMLElement>('[data-carga-total]').forEach((caja) => {
    const id = caja.dataset.cargaTotal!;
    const capacidad = Number(caja.dataset.capacidad);
    const entradas = Array.from(raiz.querySelectorAll<HTMLInputElement>('input[data-viaje-carga]')).filter((i) => i.dataset.viajeCarga!.startsWith(`${id}:`));
    const boton = raiz.querySelector<HTMLButtonElement>(`[data-preparar="${id}"]`);
    const sinDestino = boton?.disabled ?? true;
    const actualizar = (): void => {
      const total = entradas.reduce((t, i) => t + Math.max(0, Number(i.value) || 0), 0);
      const sobra = total > capacidad;
      const barra = caja.querySelector<HTMLElement>('.escolta-barra');
      barra?.classList.toggle('llena', sobra);
      const i = barra?.querySelector<HTMLElement>('i');
      if (i) i.style.width = `${capacidad > 0 ? Math.min(100, (total / capacidad) * 100).toFixed(1) : 0}%`;
      const cifras = caja.querySelector<HTMLElement>('.escolta-cifras');
      if (cifras) cifras.innerHTML = `<strong>${total}/${capacidad}</strong> de carga${sobra ? ` · sobran ${total - capacidad}` : ''}`;
      if (boton && !sinDestino) { boton.disabled = sobra; boton.title = sobra ? 'Lleva más de lo que cabe en la caravana.' : ''; }
    };
    entradas.forEach((x) => x.addEventListener('input', actualizar));
    actualizar();
  });
  raiz.querySelectorAll<HTMLInputElement>('[data-reservar]').forEach((c) => c.addEventListener('change', async () => {
    const mensaje = await ejecutar('reservarCaravana', { caravanaId: c.dataset.reservar!, reservada: c.checked });
    if (mensaje !== null) { c.checked = !c.checked; mostrarAviso(mensaje, true); }
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-preparar]').forEach((b) => b.addEventListener('click', () => {
    const caravanaId = b.dataset.preparar!;
    const carga = Object.fromEntries(
      Array.from(raiz.querySelectorAll<HTMLInputElement>('input[data-viaje-carga]'))
        .filter((i) => i.dataset.viajeCarga!.startsWith(`${caravanaId}:`))
        .map((i) => [i.dataset.viajeCarga!.slice(caravanaId.length + 1), Number(i.value)] as const)
        .filter(([, n]) => n > 0)
    );
    void lanzar(b, 'prepararCaravana', { caravanaId, heroeId: p.heroeId, destinoAsentamientoId: valor(`[data-viaje-destino="${caravanaId}"]`), carga });
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-cancelar-caravana]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'cancelarCaravana', { caravanaId: b.dataset.cancelarCaravana! })));

  // El nombre: ✎ abre el campo; Intro o ✓ lo guarda (vacío la deja sin nombre), Esc o ✕ lo deja como estaba.
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-renombrar]').forEach((b) => b.addEventListener('click', () => {
    caravanaRenombrando = b.dataset.caravanaRenombrar!;
    repintar();
    const campo = raiz.querySelector<HTMLInputElement>(`[data-caravana-nombre="${CSS.escape(caravanaRenombrando)}"]`);
    campo?.focus();
    campo?.select();
  }));
  const cerrarNombre = (): void => { caravanaRenombrando = null; olvidarEdicion(raiz); repintar(); };
  const guardarNombre = async (caravanaId: string, boton?: HTMLButtonElement): Promise<void> => {
    const campo = raiz.querySelector<HTMLInputElement>(`[data-caravana-nombre="${CSS.escape(caravanaId)}"]`);
    if (boton) boton.disabled = true;
    const mensaje = await ejecutar('renombrarCaravana', { caravanaId, nombre: (campo?.value ?? '').trim() });
    if (boton) boton.disabled = false;
    if (mensaje) { mostrarAviso(mensaje, true); return; }
    cerrarNombre();
  };
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-guardar]').forEach((b) => b.addEventListener('click', () => void guardarNombre(b.dataset.caravanaGuardar!, b)));
  raiz.querySelector('[data-caravana-cancelar]')?.addEventListener('click', cerrarNombre);
  raiz.querySelectorAll<HTMLInputElement>('[data-caravana-nombre]').forEach((campo) => campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); void guardarNombre(campo.dataset.caravanaNombre!); }
    else if (ev.key === 'Escape') { ev.stopPropagation(); cerrarNombre(); }
  }));

  // La vista de flota: elegir caravana, un carro de la tira, abrir «añadir carro» o ceder escolta, y Viaje o Encargo.
  raiz.querySelectorAll<HTMLButtonElement>('[data-perdida-quitar]').forEach((b) => b.addEventListener('click', () => { ocultarPerdida(b.dataset.perdidaQuitar!, a.caravanasPerdidas ?? []); repintar(); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-flota-elegir]').forEach((b) => b.addEventListener('click', () => { caravanaElegida = b.dataset.flotaElegir!; carroElegido = null; repintar(); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-carro-elegir]').forEach((b) => b.addEventListener('click', () => {
    carroElegido = carroElegido === b.dataset.carroElegir ? null : b.dataset.carroElegir!;
    // la ficha del carro va en el sitio de «añadir carro»: una u otra
    if (carroElegido) carroNuevoAbierto.delete(carroElegido.slice(0, carroElegido.lastIndexOf(':')));
    repintar();
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-carro-mas]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.carroMas!;
    if (carroNuevoAbierto.has(id)) carroNuevoAbierto.delete(id); else { carroNuevoAbierto.add(id); carroElegido = null; }
    repintar();
  }));
  raiz.querySelectorAll<HTMLInputElement>('[data-carro-nuevo-tipo], [data-carro-nuevo-animal]').forEach((r) => r.addEventListener('change', () => {
    const id = r.dataset.carroNuevoTipo ?? r.dataset.carroNuevoAnimal!;
    const x = { ...(carroNuevoEleccion.get(id) ?? {}) };
    if (r.dataset.carroNuevoTipo) x.tipo = r.value; else x.animal = r.value;
    carroNuevoEleccion.set(id, x);
    repintar();
  }));
  // Agregar: el carro y, en cuanto está, su animal (el carro nuevo va al final de la tira); hecho, el panel se cierra.
  raiz.querySelectorAll<HTMLButtonElement>('[data-carro-agregar]').forEach((b) => b.addEventListener('click', async () => {
    const caravanaId = b.dataset.carroAgregar!;
    const indice = p.caravanas.find((c) => c.id === caravanaId)?.carros?.length ?? 0;
    b.disabled = true;
    const sinCarro = await ejecutar('agregarCarroCaravana', { caravanaId, tipoCarro: b.dataset.tipo });
    if (sinCarro) { b.disabled = false; mostrarAviso(sinCarro, true); return; }
    const sinAnimal = await ejecutar('comprarAnimalCaravana', { caravanaId, carroIndice: indice, tipoAnimal: b.dataset.animal });
    if (sinAnimal) mostrarAviso(`El carro está, pero sin animal: ${sinAnimal}`, true);
    carroNuevoAbierto.delete(caravanaId);
    repintar();
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-caravana-modo]').forEach((b) => b.addEventListener('click', () => {
    const [id, modo] = b.dataset.caravanaModo!.split(':');
    modoCaravana.set(id!, modo as 'viaje' | 'encargo');
    repintar();
  }));

  cablearEscolta(raiz, p, ejecutar, repintar);
  cablearEncargo(raiz, p, ejecutar, repintar);

  // Aparcadas: pasar carga entre su carro y el almacén de esta plaza, o mandarla a su origen.
  const base = { heroeId: p.heroeId, asentamientoId: a.id };
  raiz.querySelectorAll<HTMLButtonElement>('[data-aparcada-mover]').forEach((b) => b.addEventListener('click', () => {
    const [caravanaId, sentido] = b.dataset.aparcadaMover!.split(':');
    const recurso = valor(`[data-aparcada-recurso="${caravanaId}"]`);
    const cantidad = Number(raiz.querySelector<HTMLInputElement>(`[data-aparcada-cantidad="${caravanaId}"]`)?.value);
    if (!recurso || !(cantidad >= 1)) { mostrarAviso('Elige un recurso y una cantidad de 1 o más.', true); return; }
    void lanzar(b, 'moverCargaCaravanaAparcada', { ...base, caravanaId, recurso, cantidad, sentido });
  }));
  // Descargar al almacén una caravana de la flota en casa (0.141.0): un recurso (vacío = todo lo que lleva de él) o todo, recurso a recurso.
  const descargar = (caravanaId: string, recurso: string, cantidad: number) => ejecutar('moverCargaCaravanaAparcada', { ...base, caravanaId, recurso, cantidad, sentido: 'descargar' });
  raiz.querySelectorAll<HTMLButtonElement>('[data-descargar]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.descargar!;
    const recurso = raiz.querySelector<HTMLInputElement>(`[data-descargar-recurso="${CSS.escape(id)}"]`)?.value ?? '';
    const pedido = Number(raiz.querySelector<HTMLInputElement>(`[data-descargar-cantidad="${CSS.escape(id)}"]`)?.value || 0);
    const cantidad = pedido >= 1 ? pedido : Math.floor(p.caravanas.find((x) => x.id === id)?.contenido?.[recurso] ?? 0);
    if (!recurso || !(cantidad >= 1)) return;
    b.disabled = true;
    const m = await descargar(id, recurso, cantidad);
    b.disabled = false;
    if (m) mostrarAviso(m, true);
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-descargar-todo]').forEach((b) => b.addEventListener('click', async () => {
    const c = p.caravanas.find((x) => x.id === b.dataset.descargarTodo);
    if (!c) return;
    b.disabled = true;
    let error: string | null = null;
    for (const [r, n] of Object.entries(c.contenido ?? {})) {
      if (n < 1) continue;
      const m = await descargar(c.id, r, Math.floor(n));
      if (m && !error) error = m;
    }
    b.disabled = false;
    if (error) mostrarAviso(error, true);
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-aparcada-origen]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'enviarCaravanaAlOrigen', { ...base, caravanaId: b.dataset.aparcadaOrigen! })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-llamar-casa]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'llamarCaravanaACasa', { ...base, caravanaId: b.dataset.llamarCasa! })));
}
