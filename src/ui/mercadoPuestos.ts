// Los dos puestos del Mercado de la plaza: lo que se vende y lo que se compra, cada orden en su contrato, y sellar uno nuevo. Su CSS, en `estilos/comercio.css`.
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, OrdenMercado } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { barra, BIENES, CRUCE, decimal, enOro, nombreDeBien, plazo, porciento, precioBase, tasaDelMostrador, trato, vasija, volver } from './mercadoComun';
import { casillaDeOrden, motivoOrden, precioDeTotal } from './mercadoLogica';
import { acto, cinta, cuantos, escapar, lacre, letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { factorDeDecisiones } from './decisiones';
import { alTocar, cuantoHay, FLECHA, mandar, nombreDeRecurso, reloj, type Pintado } from './ventanaPlaza';

type Sentido = OrdenMercado['tipo'];
export const SENTIDOS: readonly Sentido[] = ['venta', 'compra'];

let abierta: string | null = null;
/** Los días que puede durar un contrato. */
const DURACIONES = [1, 3, 7], DIA = 86_400_000;
/** El contrato que se está escribiendo; `total`, en oro (`aCambio`, lo que vale), y con `deMercado` el precio lo pone el servidor. */
let nuevo: { tipo: Sentido; recurso: string | null; cantidad: number; total: number; deMercado: boolean; aCambio: boolean; dias: number } | null = null;

/** Un contrato colgado en un puesto. */
export const colgado = (recurso: string, atributos: string, elegido: boolean, dentro: string): string =>
  `<button type="button" class="me-con" ${atributos} aria-pressed="${elegido}">${dibujoA(`r-${recurso}`, 46)}<b>${escapar(nombreDeBien(recurso))}</b>${dentro}</button>`;
/** Lo que va cumplido, con su texto encima. */
export const cumplido = (parte: number, texto: string): string => `<span class="me-lle" style="--l:${Math.round(parte * 100)}%"><i>${texto}</i></span>`;
export const precioColgado = (o: OrdenMercado): string => (o.aCambio ? `<span class="me-pre me-cambio"${letrero('Solo a cambio', ['No paga con oro: quien lo trae se lleva algo de lo que la ciudad vende.'])}>${CRUCE}</span>` : `<span class="me-pre">${decimal(o.precioUnitario)}${dibujoA('r-oro', 17)}</span>`);
/** Un puesto: su toldo, su rótulo y lo que cuelga. */
export const puesto = (tipo: Sentido, rotulo: string, contratos: string): string =>
  `<section class="me-puesto ${tipo}"><div class="me-toldo"></div><div class="me-rot">${rotulo}</div><div class="me-cons">${contratos}</div></section>`;

const deLaPlaza = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): OrdenMercado[] => p.ordenes.filter((o) => o.asentamientoId === a.id && o.estado === 'activa');
const usado = (a: Asentamiento, t: Sentido): number => (t === 'venta' ? a.espacioComercioUsado : a.espacioComercioOroUsado) ?? 0;
const libre = (a: Asentamiento, t: Sentido): number => (a.espacioComercioTotal === undefined ? Infinity : Math.max(0, Math.floor(a.espacioComercioTotal - usado(a, t))));

function htmlPuesto(c: ContextoPlaza, t: Sentido): string {
  const { asentamiento: a, proyeccion: p } = c, vende = t === 'venta', total = a.espacioComercioTotal;
  const espacio = total === undefined ? '' : `<span class="me-esp"${letrero(vende ? 'Mercancía apartada' : 'Oro apartado', [`Hay sitio para ${miles(total)}. Lo apartado no se puede gastar en otra cosa.`])} tabindex="0">${dibujoA(vende ? 'alijo' : 'r-oro', 26)}<span>${barra(usado(a, t) / (total || 1), vende ? '' : 'oro')}<small>${miles(usado(a, t))} de ${miles(total)}</small></span></span>`;
  return puesto(t, `<h3>${vende ? 'Vendes' : 'Compras'}</h3>${espacio}`, `${deLaPlaza(c).filter((o) => o.tipo === t).map((o) => colgado(o.recurso, `data-contrato="${escapar(o.id)}"`, abierta === o.id,
    `${cumplido(o.cantidadCumplida / o.cantidad, `${miles(o.cantidadCumplida)} de ${miles(o.cantidad)}`)}${precioColgado(o)}${reloj(plazo(o.expiraEn - p.instante))}`)).join('')}
    <button type="button" class="me-con me-nuevo" data-redactar="${t}"${vende && libre(a, t) < 1 ? ' disabled' : ''}><i>+</i>${vende ? 'Vender algo' : 'Comprar algo'}</button>`);
}

const A_LA_VISTA = 3;
/** Un contrato que no paga con oro: por lo que se pide, lo que vale eso de cada cosa que la ciudad vende. */
function tratoPorVentas(c: ContextoPlaza, bien: [string, string, string], valor: number): string {
  const ventas = deLaPlaza(c).filter((o) => o.tipo === 'venta' && o.recurso !== bien[0]), neto = valor * (1 - tasaDelMostrador(false, factorDeDecisiones(c.asentamiento, 'factorComisionExterna'))), otras = ventas.length - A_LA_VISTA;
  const cada = ventas.slice(0, A_LA_VISTA).map((o) => `<span${letrero(nombreDeBien(o.recurso))}>${dibujoA(`r-${o.recurso}`, 34)}<b>${miles(Math.min(o.cantidad - o.cantidadCumplida, Math.floor(neto / o.precioUnitario)))}</b></span>`).join('<i>o</i>');
  return `<div class="me-trato"><span>${dibujoA(`r-${bien[0]}`, 54)}<b>${bien[1]}</b><small>${bien[2]}</small></span>${CRUCE}<span class="me-eq"><span>${cada || '<small>Nada a la venta</small>'}</span><small>${otras > 0 ? `o ${cuantos(otras, 'cosa')} más de lo que vendéis` : 'de lo que vendéis'}</small></span></div>`;
}

function htmlContrato(c: ContextoPlaza, o: OrdenMercado): string {
  const { proyeccion: p, asentamiento: a } = c, bien: [string, string, string] = [o.recurso, miles(o.cantidad), escapar(nombreDeBien(o.recurso))], vende = o.tipo === 'venta', quedan = o.cantidad - o.cantidadCumplida, vida = p.instante - o.creadoEn, propia = o.comisionPropia ?? 0, ajena = o.comisionAjena ?? 0;
  const servido = o.cantidadCumplida * o.precioUnitario - (vende ? 0 : propia + ajena), ritmo = vida >= 60_000 ? Math.round((o.cantidadCumplida / vida) * 3_600_000) : 0;
  const comision = (n: number, deQuien: string, tasa: number, color: string): string => `<span${letrero(`${porciento(tasa)} de comisión`, [`${vende ? 'Quien viene a comprar paga ese tanto de más' : 'Quien viene a vender cobra ese tanto de menos'}, y se queda en tu plaza.`])} tabindex="0">${dibujoA('comision', 44, color)}<b>+${miles(Math.round(n))}</b><small>de ${deQuien}</small></span>`;
  const puedeRomperlo = [a.cargos?.gobernadorId, a.cargos?.tesoreroId].includes(p.heroeId);
  return `<div class="me-perg"><h3>${vende ? 'Se vende' : 'Se compra'}</h3>${o.aCambio ? tratoPorVentas(c, bien, o.cantidad * o.precioUnitario) : trato(bien, ['oro', miles(Math.round(o.cantidad * o.precioUnitario)), `${decimal(o.precioUnitario)} cada una`], FLECHA)}
    <div class="me-gran" style="--l:${Math.round((o.cantidadCumplida / o.cantidad) * 100)}%"><span>${miles(o.cantidadCumplida)} ${vende ? 'vendidas' : 'compradas'}</span><span>faltan ${miles(quedan)}</span></div>
    <div class="me-cua">${o.aCambio ? `<span><b>${enOro(decimal(o.precioUnitario))}</b>Vale cada una</span><span><b>Nada</b>Oro apartado</span>` : `<span><b>${enOro(servido)}</b>${vende ? 'Cobrado' : 'Pagado'}</span><span><b>${enOro(vende ? quedan * o.precioUnitario : o.apartado ?? 0)}</b>${vende ? 'Por cobrar' : 'Apartado para pagar'}</span>`}<span><b>${ritmo ? `${miles(ritmo)} por hora` : 'Aún nadie'}</b>Ritmo</span><span><b>${reloj(plazo(o.expiraEn - p.instante))}</b>Le queda</span></div>
    <div class="me-coms">${comision(propia, 'los tuyos', tasaDelMostrador(true), 'var(--faccion)')}${comision(ajena, 'los demás', tasaDelMostrador(false, factorDeDecisiones(a, 'factorComisionExterna')), '#e0b23f')}</div>
    <span class="me-sello">${lacre(`${Math.round((o.cantidadCumplida / o.cantidad) * 100)} %`, vende ? 'r' : '')}</span></div>
    ${puedeRomperlo ? `<div class="bp-lin">${acto('Romper el contrato', `data-romper="${escapar(o.id)}"`, { clase: 'peligroso' })}</div>` : ''}`;
}

const normal = (recurso: string, cantidad: number): number => Math.max(1, Math.round(cantidad * (precioBase(recurso) ?? 1)));
/** Cuánto cabe en el contrato nuevo: al vender, lo que hay y el sitio del puesto; al comprar, lo que cabe en el almacén. */
const tope = (a: Asentamiento, t: Sentido, r: string): number => Math.max(1, Math.floor(t === 'venta' ? Math.min(cuantoHay(a, r), libre(a, t)) : a.almacen?.[r]?.capacidad ?? 0));

function reglas(a: Asentamiento): Record<string, Regla | undefined> {
  const n = nuevo;
  if (!n?.recurso) return {};
  const r = n.recurso, alPrecioNormal = n.total === normal(r, n.cantidad);
  return {
    cantidad: { vale: n.cantidad, min: 1, max: tope(a, n.tipo, r), poner: (x) => { const antes = n.cantidad; n.cantidad = x; n.total = alPrecioNormal ? normal(r, x) : Math.max(1, Math.round((n.total * x) / antes)); } },
    total: n.deMercado ? undefined : { vale: n.total, min: 1, max: Math.max(2, Math.round(normal(r, n.cantidad) * 2.5), n.total), hasta: 1_000_000, poner: (x) => { n.total = x; } },
  };
}

const precioDelNuevo = (): number | undefined => (nuevo && !nuevo.deMercado ? precioDeTotal(nuevo.total, nuevo.cantidad) : undefined);
function pegaDelNuevo(c: ContextoPlaza): string {
  if (!nuevo?.recurso) return 'Elige qué';
  const { tipo, recurso, cantidad, aCambio } = nuevo;
  return aCambio ? (deLaPlaza(c).some((o) => o.tipo === 'venta' && o.recurso !== recurso) ? '' : 'Pon antes algo a la venta') : motivoOrden(c.asentamiento, tipo, recurso, cantidad, precioDelNuevo()) ?? '';
}

/** Dónde cae el precio frente al normal: más barato a un lado y más caro al otro. */
function htmlTermometro(vende: boolean, r: string, cantidad: number, total: number): string {
  const cada = total / cantidad, base = precioBase(r), diferencia = base ? Math.round((cada / base - 1) * 100) : 0;
  return `${base ? `<div class="me-termo${vende ? '' : ' compra'}"><u style="left:${Math.max(3, Math.min(97, 50 + Math.log2(cada / base) * 42))}%"></u></div>` : ''}<p class="me-hoy">${decimal(cada)} cada una.${base ? ` ${Math.abs(diferencia) < 3 ? '<b>Su precio normal</b>' : `<b>${Math.abs(diferencia)} % ${diferencia > 0 ? 'más caro' : 'más barato'}</b> de lo normal`}` : ''}</p>`;
}

function htmlRedactar(c: ContextoPlaza): Pintado {
  const { asentamiento: a, proyeccion: p } = c, n = nuevo!, vende = n.tipo === 'venta', r = n.recurso, reg = reglas(a), hay = (x: string): number => Math.floor(cuantoHay(a, x)), pega = pegaDelNuevo(c);
  const casilla = (x: string) => casillaDeOrden(a, x, p.ordenes, n.tipo), ofrece = BIENES.filter((x) => x !== 'oro' && casilla(x) !== 'oculta');
  const lista = [...ofrece.filter((x) => hay(x) > 0), ...ofrece.filter((x) => hay(x) <= 0)];
  return {
    encima: volver('Los contratos', 'data-dejar'),
    html: `<div class="vp-lados">${SENTIDOS.map((t) => `<button type="button" data-redactar="${t}" aria-pressed="${n.tipo === t}">${dibujoA(t === 'venta' ? 'alijo' : 'r-oro', 38)}<b>${t === 'venta' ? 'Vender' : 'Comprar'}</b></button>`).join('')}</div>
      ${r ? `<div class="me-perg me-nuevo2">${vivo('trato', n.aCambio ? tratoPorVentas(c, [r, miles(n.cantidad), escapar(nombreDeBien(r))], n.total) : trato([r, miles(n.cantidad), escapar(nombreDeBien(r))], ['oro', n.deMercado ? 'Lo que diga' : miles(n.total), n.deMercado ? 'el mercado' : 'en total'], FLECHA))}
        ${vende ? '' : `<div class="me-paga" role="group" aria-label="Cómo se paga">${([['oro', dibujoA('r-oro', 30), 'Con oro'], ['cambio', CRUCE, 'A cambio']] as const).map(([como, dibujo, texto]) => `<button type="button" data-paga="${como}" aria-pressed="${n.aCambio === (como === 'cambio')}">${dibujo}<b>${texto}</b></button>`).join('')}</div>`}
        ${htmlRegla('cantidad', dibujoA(`r-${r}`, 28), 'Cuánto', reg.cantidad!)}${reg.total ? htmlRegla('total', dibujoA('r-oro', 28), n.aCambio ? 'Cuánto vale' : 'Por cuánto oro', reg.total, n.total > 100 ? 10 : 1) + vivo('precio', htmlTermometro(vende, r, n.cantidad, n.total)) : ''}
        ${n.aCambio ? '' : `<button type="button" class="me-ck" data-de-mercado aria-pressed="${n.deMercado}"><i></i>Que el mercado ponga el precio</button>`}
        <div class="me-paga me-dura" role="group" aria-label="Cuánto dura">${reloj('Dura')}${DURACIONES.map((d) => `<button type="button" data-dura="${d}" aria-pressed="${n.dias === d}">${cuantos(d, 'día')}</button>`).join('')}</div></div>` : ''}
      ${cinta(vende ? 'Lo que hay en el almacén' : 'Qué quieres comprar')}${lista.length ? `<div class="vp-estante">${lista.map((x) => { const base = precioBase(x), lleno = casilla(x) === 'apagada'; return vasija(x, `data-que="${x}"`, miles(hay(x)), hay(x) / (a.almacen?.[x]?.capacidad || 1), [lleno ? 'El almacén está lleno.' : `Hay ${miles(hay(x))}.`, ...(base ? [`Lo normal son ${decimal(base)} de oro cada una.`] : [])], { elegida: r === x, apagada: lleno }); }).join('')}</div>` : '<p class="vp-nadie">No queda nada que vender.</p>'}`,
    pie: `<div class="losa-pie">${vivo('pega', pega ? `<p class="me-pega">${pega}</p>` : '')}${acto('Sellar el contrato', 'data-sellar', { id: 'contrato', clase: 'fuerte', apagado: Boolean(pega) })}</div>`,
  };
}

export function htmlPuestos(c: ContextoPlaza): Pintado {
  if (nuevo && !(nuevo.recurso && casillaDeOrden(c.asentamiento, nuevo.recurso, c.proyeccion.ordenes, nuevo.tipo) !== 'libre')) return htmlRedactar(c);
  if (nuevo) { nuevo.recurso = null; return htmlRedactar(c); }
  const o = deLaPlaza(c).find((x) => x.id === abierta);
  return { html: `<div class="me-puestos">${SENTIDOS.map((t) => htmlPuesto(c, t)).join('')}</div>`, ficha: o && htmlContrato(c, o) };
}

export function cablearPuestos(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a, refrescar } = c;
  alTocar(cuerpo, 'data-contrato', (id) => { abierta = abierta === id ? null : id; refrescar(); });
  alTocar(cuerpo, 'data-ficha-x', () => { abierta = null; refrescar(); });
  alTocar(cuerpo, 'data-redactar', (t) => { abierta = null; nuevo = { tipo: t as Sentido, recurso: null, cantidad: 1, total: 1, deMercado: false, aCambio: false, dias: 3 }; refrescar(); });
  alTocar(cuerpo, 'data-dejar', () => { nuevo = null; refrescar(); });
  alTocar(cuerpo, 'data-que', (r) => {
    const cantidad = Math.min(100, tope(a, nuevo!.tipo, r));
    Object.assign(nuevo!, { recurso: r, cantidad, total: normal(r, cantidad) });
    refrescar();
  });
  alTocar(cuerpo, 'data-paga', (como) => { nuevo!.aCambio = como === 'cambio'; if (nuevo!.aCambio) nuevo!.deMercado = false; refrescar(); });
  alTocar(cuerpo, 'data-dura', (d) => { nuevo!.dias = Number(d); refrescar(); });
  alTocar(cuerpo, 'data-de-mercado', () => { nuevo!.deMercado = !nuevo!.deMercado; refrescar(); });
  cablearReglas(cuerpo, () => reglas(a), () => { const x = htmlPuestos(c); return `${x.html}${x.pie}`; }, refrescar);
  alTocar(cuerpo, 'data-sellar', async (_v, b) => {
    const { tipo, recurso, cantidad, aCambio, dias } = nuevo!, precio = precioDelNuevo();
    if (!await mandar(c, b, 'colocarOrdenMercado', { asentamientoId: a.id, tipo, recurso, cantidad, aCambio, duracionMs: dias * DIA, ...(precio === undefined ? {} : { precio }) })) return;
    nuevo = null;
    mostrarAviso(`Contrato sellado por ${cuantos(dias, 'día')}: ${tipo === 'venta' ? 'se vende' : 'se compra'} ${nombreDeRecurso(recurso!)}.`);
    refrescar();
  });
  alTocar(cuerpo, 'data-romper', async (id, b) => {
    const o = deLaPlaza(c).find((x) => x.id === id);
    if (!o || !await confirmar(o.aCambio ? 'No hay oro apartado: solo se quita.' : `Vuelven al almacén ${miles(o.apartado ?? 0)} de ${o.tipo === 'venta' ? nombreDeRecurso(o.recurso) : 'oro'}. Lo que no quepa se pierde.`, { titulo: '¿Romper el contrato?', aceptar: 'Romperlo', peligro: true })) return;
    if (await mandar(c, b, 'cancelarOrdenMercado', { ordenId: id })) { abierta = null; refrescar(); }
  });
}
