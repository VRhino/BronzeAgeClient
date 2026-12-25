// El mercado de una plaza con tu carro: se toman en persona las órdenes que tiene abiertas, con oro (`comerciarEnPlaza`) o pagando una con lo de otra (`comerciarACambio`, Comercio_Caravanas §8.3). Su CSS, en `estilos/comercio.css`.
// Pide una columna tuya a la puerta y ser su Líder.
import { radioDePuerta, type ProyeccionJugador } from '../apiCliente';
import { carreta, dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, OrdenMercado } from '../tiposDominio';
import { carroDe } from './almacenPuerta';
import { mostrar as mostrarAviso } from './avisos';
import { miFaccion, reglasReputacion } from './faccionLogica';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { barra, colorDePlaza, CRUCE, decimal, ficha, nombreDeBien, nombreDePlaza, plazo, porciento, tasaDelMostrador, trato } from './mercadoComun';
import { cuantoTomas, cuentaDelMostrador, tratoACambio } from './mercadoLogica';
import { colgado, cumplido, precioColgado, puesto, SENTIDOS } from './mercadoPuestos';
import { acto, escapar, letrero } from './piezas';
import { aLaPuerta, distanciaAlBorde } from './puerta';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { factorDeDecisiones } from './decisiones';
import { alTocar, FLECHA, mandar, nombreDeRecurso, reloj, type Pintado } from './ventanaPlaza';

/** La orden elegida y cuánto de ella; `con`, la de compra que la paga, y sin ella, con oro. */
let elegida: { id: string; cantidad: number; con?: string } | null = null;

export const ordenesAbiertas = (p: ProyeccionJugador, plazaId: string): OrdenMercado[] => (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && p.instante < o.expiraEn);

/** Por qué no se puede tomar ninguna; vacío, se puede. */
function motivoSinMostrador(p: ProyeccionJugador, plazaId: string): string {
  const columna = p.ejercitos.find((e) => e.participantes.some((x) => x.heroeId === p.heroeId)), plaza = [...p.asentamientosAvistados, ...p.asentamientos].find((a) => a.id === plazaId);
  if (!columna || !plaza) return 'Para comprar o vender trae tu columna y su carro.';
  const conMercado = 'mercadoActivo' in plaza && plaza.mercadoActivo !== undefined ? plaza.mercadoActivo : plaza.edificios?.some((x) => x.tipo === 'mercado' && x.estado === 'activo');
  if (conMercado === false) return 'Esa plaza no tiene un Mercado activo.';
  if (!aLaPuerta(p, columna.posicionActual, plaza.posicion)) return `Acércate a la puerta: estás a ${Math.ceil(distanciaAlBorde(p, columna.posicionActual, plaza.posicion))} y se comercia a ${radioDePuerta()}.`;
  return columna.liderId === p.heroeId ? '' : 'Solo el Líder de la columna comercia con su carro.';
}

// shortcut: de una plaza ajena no se ven sus políticas y la comisión de fuera va sin su factor; si llegan, multiplicarla por su `factorComisionExterna`.
const tasaDe = (p: ProyeccionJugador, a: Asentamiento): number => tasaDelMostrador(a.faccionId === p.faccionId, factorDeDecisiones(a, 'factorComisionExterna'));

const quedan = (o: OrdenMercado): number => o.cantidad - o.cantidadCumplida;
/** Las órdenes que casan con esta para no usar oro: al comprar, lo que la plaza quiere y llevas; al vender, lo que vende. */
function parejas(p: ProyeccionJugador, o: OrdenMercado): OrdenMercado[] {
  const { bienes } = carroDe(p), otras = ordenesAbiertas(p, o.asentamientoId).filter((x) => x.tipo !== o.tipo && x.recurso !== o.recurso && quedan(x) >= 1);
  return o.tipo === 'venta' ? otras.filter((x) => (bienes[x.recurso] ?? 0) >= 1) : (bienes[o.recurso] ?? 0) >= 1 ? otras : [];
}
/** El trato con lo que llevas en el carro, sin pasar por el oro. */
function aCambioDe(p: ProyeccionJugador, venta: OrdenMercado, compra: OrdenMercado, tasa: number): ReturnType<typeof tratoACambio> {
  const { bienes, capacidad } = carroDe(p);
  return tratoACambio(venta, compra, { lleva: bienes[compra.recurso] ?? 0, oro: Math.floor(bienes.oro ?? 0), sitio: capacidad - Object.values(bienes).reduce((t, n) => t + n, 0) }, tasa);
}
/** La orden de compra con que se paga la elegida, si no es con oro. */
const conQue = (p: ProyeccionJugador, o: OrdenMercado): OrdenMercado | undefined => (elegida?.con ? parejas(p, o).find((x) => x.id === elegida!.con) : undefined);

/** Con qué se paga lo que venden, o qué te llevas por lo que traes. */
function htmlPagar(p: ProyeccionJugador, o: OrdenMercado): string {
  const vende = o.tipo === 'venta', lista = parejas(p, o), titulo = vende ? 'Pagas con' : 'A cambio de', con = conQue(p, o);
  const boton = (atributo: string, r: string, nombre: string, puesta: boolean): string => `<button type="button" ${atributo} aria-pressed="${puesta}">${dibujoA(`r-${r}`, 34)}<small>${escapar(nombre)}</small></button>`;
  return lista.length ? `<div class="me-paga me-con-que"><b>${titulo}</b><div role="group" aria-label="${titulo}">${o.aCambio ? '' : boton('data-con=""', 'oro', 'Oro', !con)}${lista.map((x) => boton(vende ? `data-con="${escapar(x.id)}"` : `data-por="${escapar(x.id)}"`, x.recurso, nombreDeBien(x.recurso), x === con)).join('')}</div></div>` : '';
}

/** La reputación del primer trato del día con otra Facción, si este la da. */
function htmlReputacion({ proyeccion: p, asentamiento: a }: ContextoPlaza, valor: number): string {
  const R = reglasReputacion();
  if (!R?.bonusPrimerTratoDelDia || !p.faccionId || !a.faccionId || a.faccionId === p.faccionId || valor < R.valorMinimoPrimerTratoOro || miFaccion(p)?.tratosDeHoy?.some((x) => x.faccionId === a.faccionId && x.hasta > p.instante)) return '';
  return `<p class="me-rep">${dibujoA('corona', 26)}<span><b>+${R.bonusPrimerTratoDelDia} de reputación</b> para las dos: es el primer trato de hoy</span></p>`;
}

function htmlACambio(c: ContextoPlaza, venta: OrdenMercado, compra: OrdenMercado, tasa: number): string {
  const { proyeccion: p, asentamiento: a } = c, { cuanto, cuenta } = aCambioDe(p, venta, compra, tasa), q = Math.max(1, Math.min(elegida!.cantidad, cuanto)), { das, oro } = cuenta(q), vale = das * compra.precioUnitario, comision = decimal(Math.round(vale * tasa * 10) / 10);
  if (!cuanto) return '<p class="me-pega">No te cabe en el carro</p>';
  elegida!.cantidad = q;
  const lado = (r: string, n: number): string => `<span>${dibujoA(`r-${r}`, 50)}<b>${miles(n)}</b></span>`;
  return `${vivo('toma', `<div class="me-trato me-truec"><span class="me-das"><span>${lado(compra.recurso, das)}${oro ? `<i>+</i>${lado('oro', oro)}` : ''}</span><small>Das</small></span>${CRUCE}<span>${dibujoA(`r-${venta.recurso}`, 50)}<b>${miles(q)}</b><small>Te llevas</small></span></div>`)}
    ${htmlRegla('toma', dibujoA(`r-${venta.recurso}`, 28), 'Cuánto', { vale: q, min: 1, max: cuanto, poner: () => {} })}
    ${vivo('cuenta', `<p class="me-hoy">${escapar(nombreDeBien(compra.recurso))} por valor de ${miles(Math.round(vale))} de oro. ${comision} son la comisión de ${nombreDePlaza(p, a.id)}.</p>${htmlReputacion(c, Math.max(vale, q * venta.precioUnitario))}`)}
    <div class="bp-lin">${acto('Cerrar el trato', 'data-tomar', { id: 'contrato', clase: 'fuerte' })}</div>`;
}

function htmlConOro(c: ContextoPlaza, o: OrdenMercado, tasa: number): string {
  const { proyeccion: p, asentamiento: a } = c, vende = o.tipo === 'venta', { cuanto, motivo } = cuantoTomas(o, carroDe(p), tasa), q = Math.max(1, Math.min(elegida!.cantidad, cuanto));
  elegida!.cantidad = q;
  if (!cuanto) return `<p class="me-pega">${motivo === 'No llevas' ? `No llevas ${nombreDeRecurso(o.recurso)}` : motivo}</p>`;
  const { valor, comision, mueve } = cuentaDelMostrador(o, q, tasa), oro: [string, string, string] = ['oro', miles(mueve), vende ? 'Pagas' : 'Cobras'], bien: [string, string, string] = [o.recurso, miles(q), vende ? 'Te llevas' : 'Das'], paraElla = decimal(Math.round(comision * 10) / 10);
  return `${vivo('toma', `${vende ? trato(oro, bien, FLECHA) : trato(bien, oro, FLECHA)}<div class="me-parte"><span>${miles(Math.round(vende ? valor : mueve))}</span><span style="width:${Math.max(16, Math.round(tasa * 100))}%">${paraElla}</span></div><p class="me-hoy">${paraElla} de comisión para ${nombreDePlaza(p, a.id)}</p>`)}
      ${htmlRegla('toma', dibujoA(`r-${o.recurso}`, 28), 'Cuánto', { vale: q, min: 1, max: cuanto, poner: () => {} })}${vivo('cuenta', htmlReputacion(c, valor))}<div class="bp-lin">${acto(vende ? 'Comprar' : 'Vender', 'data-tomar', { id: 'moneda', clase: 'fuerte' })}</div>`;
}

function htmlTomar(c: ContextoPlaza, o: OrdenMercado, general: string): string {
  const { proyeccion: p, asentamiento: a } = c, tasa = tasaDe(p, a), con = conQue(p, o);
  const falta = !parejas(p, o).length && (carroDe(p).bienes[o.recurso] ?? 0) >= 1 ? 'No venden nada que llevarte a cambio' : `No llevas ${nombreDeRecurso(o.recurso)}`;
  return `<div class="bp-fc">${dibujoA(`r-${o.recurso}`, 58)}<span><b>${o.tipo === 'venta' ? 'Venden' : 'Piden'} ${escapar(nombreDeRecurso(o.recurso))}</b><small>${miles(quedan(o))} ${o.aCambio ? 'por valor de' : 'a'} ${decimal(o.precioUnitario)} de oro cada una. ${reloj(plazo(o.expiraEn - p.instante))}</small></span></div>
    ${general ? `<p class="me-pega">${general}</p>` : `${htmlPagar(p, o)}${con ? htmlACambio(c, o, con, tasa) : o.aCambio ? `<p class="me-pega">${parejas(p, o).length ? 'Elige qué te llevas a cambio' : falta}</p>` : htmlConOro(c, o, tasa)}`}`;
}

export function htmlMostrador(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, general = motivoSinMostrador(p, a.id), ordenes = ordenesAbiertas(p, a.id), tasa = tasaDe(p, a), carro = carroDe(p), lleva = Object.values(carro.bienes).reduce((t, n) => t + n, 0);
  const llevo = (r: string): number => Math.floor(carro.bienes[r] ?? 0), quieren = new Set(ordenes.filter((x) => x.tipo === 'compra').map((x) => x.recurso)), o = ordenes.find((x) => x.id === elegida?.id);
  const mio = general ? `${dibujoA('columna', 50)}<span class="me-bol"><b>Puedes mirar</b>${escapar(general)}</span>`
    : `${carreta('basico', 'buey', Object.keys(carro.bienes).filter((r) => r !== 'oro' && llevo(r)).slice(0, 3), 0.62)}<span class="me-bol"><span class="me-chips">${Object.keys(carro.bienes).filter(llevo).map((r) => ficha(r, llevo(r), quieren.has(r) ? ['Aquí lo quieren: vale para pagar.'] : [], quieren.has(r) ? 'vale' : '')).join('') || 'Tu carro va vacío'}</span><span class="me-cg">${barra(lleva / carro.capacidad)}<u>${miles(lleva)} de ${miles(carro.capacidad)}</u></span></span>`;
  return {
    html: `<div class="me-mio">${mio}<span class="me-tasa"${letrero(`Comisión del ${porciento(tasa)}`, [`La paga quien viene con su carro y se queda en la plaza. Con los de tu Facción es el ${porciento(tasaDelMostrador(true))}.`])} tabindex="0">${dibujoA('comision', 50, colorDePlaza(p, a.id))}<b>${porciento(tasa)}</b></span></div>
      <div class="me-puestos">${SENTIDOS.map((t) => { const vende = t === 'venta'; return puesto(t, `<h3>${vende ? 'Venden' : 'Piden'}</h3><small>${vende ? 'Tú compras' : 'Tú vendes'}</small>`, ordenes.filter((x) => x.tipo === t).map((x) => { const n = quedan(x); return colgado(x.recurso, `data-orden="${escapar(x.id)}"`, x.id === elegida?.id, `${cumplido(n / x.cantidad, `${vende ? 'quedan' : 'quieren'} ${miles(n)}`)}${precioColgado(x)}${!vende && !general && llevo(x.recurso) ? `<span class="me-llevas">Llevas ${miles(llevo(x.recurso))}</span>` : reloj(plazo(x.expiraEn - p.instante))}`); }).join('') || '<p class="vp-nadie">Nadie ahora</p>'); }).join('')}</div>`,
    ficha: o && htmlTomar(c, o, general),
  };
}

export function cablearMostrador(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, asentamiento: a, refrescar } = c, orden = (): OrdenMercado | undefined => ordenesAbiertas(p, a.id).find((x) => x.id === elegida?.id);
  const pagarCon = (id: string, con: string): void => {
    const [venta, compra] = [id, con].map((x) => ordenesAbiertas(p, a.id).find((y) => y.id === x));
    elegida = con ? { id, con, cantidad: aCambioDe(p, venta!, compra!, tasaDe(p, a)).sinOro } : { id, cantidad: Infinity };
    refrescar();
  };
  alTocar(cuerpo, 'data-orden', (id) => {
    if (elegida?.id === id) { elegida = null; refrescar(); return; }
    elegida = { id, cantidad: Infinity };
    const o = orden()!, sinOro = o.tipo === 'venta' && !cuantoTomas(o, carroDe(p), tasaDe(p, a)).cuanto;
    pagarCon(id, (sinOro && parejas(p, o)[0]?.id) || '');
  });
  alTocar(cuerpo, 'data-con', (con) => pagarCon(elegida!.id, con));
  alTocar(cuerpo, 'data-por', (venta) => pagarCon(venta, elegida!.id));
  alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; refrescar(); });
  cablearReglas(cuerpo, (): Record<string, Regla | undefined> => {
    const o = orden(), con = o && conQue(p, o), tasa = tasaDe(p, a);
    return { toma: o && { vale: elegida!.cantidad, min: 1, max: (con ? aCambioDe(p, o, con, tasa) : cuantoTomas(o, carroDe(p), tasa)).cuanto, poner: (n) => { elegida!.cantidad = n; } } };
  }, () => htmlMostrador(c).ficha ?? '', refrescar);
  alTocar(cuerpo, 'data-tomar', async (_v, b) => {
    const o = orden();
    if (!o) return;
    const cantidad = elegida!.cantidad, con = conQue(p, o), base = { heroeId: p.heroeId, asentamientoId: a.id, cantidad }, tasa = tasaDe(p, a), bien = `${miles(cantidad)} de ${nombreDeRecurso(o.recurso)}`;
    if (!await (con ? mandar(c, b, 'comerciarACambio', { ...base, ordenVentaId: o.id, ordenCompraId: con.id }) : mandar(c, b, 'comerciarEnPlaza', { ...base, ordenId: o.id }))) return;
    elegida = null;
    mostrarAviso(con ? `Trato cerrado: ${bien} por ${miles(aCambioDe(p, o, con, tasa).cuenta(cantidad).das)} de ${nombreDeRecurso(con.recurso)}.` : `${o.tipo === 'venta' ? 'Compras' : 'Vendes'} ${bien} por ${miles(cuentaDelMostrador(o, cantidad, tasa).mueve)} de oro, con la comisión.`);
    refrescar();
  });
}
