// Las órdenes de otras Facciones que se ven desde casa: las de las regiones con informe vigente y las de quien comercia contigo. Se toman a distancia, mandando una caravana libre (Comercio_Caravanas §5.8.10 del motor). Su CSS, en `estilos/comercio.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { nombreDeRegion } from '../mundo/region';
import type { Asentamiento, OrdenMercado, Point } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { comerciaCon } from './comercioEntreFacciones';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { datosCiudad } from './etiquetaCiudad';
import { caravanasLibres, datosDeFlota, velocidadDe } from './flotaLogica';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { ciudad, decimal, lugarDe, nombreDePlaza, plazo, porciento, tasaDelMostrador, trato, tratoCon } from './mercadoComun';
import { colgado, cumplido, precioColgado } from './mercadoPuestos';
import { minutosEntre } from './mercadoRutas';
import { acto, escapar, letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import { motivoSinEncargo } from './rutasLogica';
import { informesDeOrdenesVigentes } from './tabernaLogica';
import { alTocar, cuantoHay, fila, FLECHA, mandar, nada, nombreDeRecurso, reloj, type Pintado } from './ventanaPlaza';

let elegida: { id: string; cantidad: number } | null = null;

const quedan = (o: OrdenMercado): number => Math.floor(o.cantidad - o.cantidadCumplida);

/** Las órdenes abiertas de plazas de otras Facciones, por plaza y de la más cercana a `desde` a la más lejana. */
export function ordenesDeLaRegion(p: ProyeccionJugador, desde: Point): { plaza: string; ordenes: OrdenMercado[] }[] {
  const grupos = new Map<string, OrdenMercado[]>();
  for (const o of p.ordenes ?? []) if (o.estado === 'activa' && quedan(o) > 0) grupos.set(o.asentamientoId, [...(grupos.get(o.asentamientoId) ?? []), o]);
  const lejos = (id: string): number => { const q = lugarDe(p, id); return q ? Math.hypot(q.x - desde.x, q.y - desde.y) : Infinity; };
  return [...grupos].map(([plaza, ordenes]) => ({ plaza, ordenes })).filter((g) => datosCiudad(p, g.plaza).faccionId !== p.faccionId).sort((x, y) => lejos(x.plaza) - lejos(y.plaza));
}

export const hayRegion = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): boolean =>
  a.faccionId === p.faccionId && (informesDeOrdenesVigentes(p).length > 0 || ordenesDeLaRegion(p, a.posicion).some((g) => comerciaCon(p, datosCiudad(p, g.plaza).faccionId)));

/** Por qué no puedes mandar por ninguna; vacío, puedes. */
const motivoGeneral = (c: ContextoPlaza, libres: number): string => motivoSinEncargo(c.proyeccion, c.asentamiento, c.resideAqui) ?? (libres ? '' : 'Hace falta una caravana libre en casa.');
/** Lo más que se puede tomar de una orden: lo que queda, lo que carga la mayor de las libres y, si compran, lo que hay en el almacén. */
const topeDe = (a: Asentamiento, o: OrdenMercado, capacidad: number): number => Math.min(quedan(o), Math.floor(capacidad), o.tipo === 'compra' ? Math.floor(cuantoHay(a, o.recurso)) : Infinity);
const capacidadLibre = (p: ProyeccionJugador, a: Asentamiento): number => Math.max(0, ...caravanasLibres(p, a).map((x) => x.capacidad ?? 0));

function htmlTomar(c: ContextoPlaza, o: OrdenMercado, general: string): string {
  const { proyeccion: p, asentamiento: a } = c, vende = o.tipo === 'venta', tope = topeDe(a, o, capacidadLibre(p, a)), q = Math.max(1, Math.min(elegida!.cantidad, tope)), tasa = tasaDelMostrador(false), oro: [string, string, string] = ['oro', miles(Math.round(q * o.precioUnitario * (vende ? 1 + tasa : 1 - tasa))), vende ? 'Pagas' : 'Cobras'], bien: [string, string, string] = [o.recurso, miles(q), vende ? 'Te traen' : 'Llevas'];
  elegida!.cantidad = q;
  const pega = comerciaCon(p, datosCiudad(p, o.asentamientoId).faccionId) ? general || (o.aCambio ? 'Solo a cambio: ve con tu carro, o pon una ruta que allí también recoja algo.' : tope >= 1 ? '' : vende ? 'No cabe en tus caravanas.' : `No tienes ${nombreDeRecurso(o.recurso)} en el almacén.`) : 'Solo para ver: no tenéis acuerdo comercial.';
  return `<div class="bp-fc">${dibujoA(`r-${o.recurso}`, 58)}<span><b>${vende ? 'Venden' : 'Piden'} ${escapar(nombreDeRecurso(o.recurso))}</b><small>En ${nombreDePlaza(p, o.asentamientoId)}, ${miles(quedan(o))} ${o.aCambio ? 'por valor de' : 'a'} ${decimal(o.precioUnitario)} de oro cada una. ${reloj(plazo(o.expiraEn - p.instante))}</small></span></div>
    ${pega ? `<p class="me-pega">${escapar(pega)}</p>` : `${vivo('toma', vende ? trato(oro, bien, FLECHA) : trato(bien, oro, FLECHA))}${htmlRegla('toma', dibujoA(`r-${o.recurso}`, 28), 'Cuánto', { vale: q, min: 1, max: tope, poner: () => {} })}
      <p class="me-hoy">Con la comisión del ${porciento(tasa)}. El oro ${vende ? 'sale de' : 'entra en'} tu capital. Al llegar se comercia con lo que quede.</p><div class="bp-lin">${acto('Mandar una caravana', 'data-tomar', { id: 'caravana', clase: 'fuerte' })}</div>`}`;
}

export function htmlRegion(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, mapa = estadoCliente.mapaCache?.mapa, d = datosDeFlota(a, c.refrescar), libres = caravanasLibres(p, a), general = motivoGeneral(c, libres.length), grupos = ordenesDeLaRegion(p, a.posicion), informes = informesDeOrdenesVigentes(p), velocidad = libres[0] ? velocidadDe(libres[0].caravana, d) : 0;
  const o = grupos.flatMap((g) => g.ordenes).find((x) => x.id === elegida?.id);
  const contrato = (x: OrdenMercado): string => colgado(x.recurso, `data-orden="${escapar(x.id)}"`, x.id === elegida?.id, `<span class="me-que ${x.tipo}">${x.tipo === 'venta' ? 'Venden' : 'Piden'}</span>${cumplido(quedan(x) / x.cantidad, miles(quedan(x)))}${precioColgado(x)}${reloj(plazo(x.expiraEn - p.instante))}`);
  return {
    encima: informes.length ? `<div class="me-informes">${informes.map((x) => `<span class="me-inf"${letrero('Informe de sus mercados', ['Se compra en la taberna. Mientras dura, se ven sus órdenes.'])} tabindex="0">${dibujoA('contrato', 24)}<b>${escapar(nombreDeRegion(mapa, x.region))}</b>${reloj(textoEnTiempoReal(x.caducaEn! - p.instante))}</span>`).join('')}</div>` : undefined,
    html: `${general ? fila(dibujoA('caravana', 40), '', escapar(general), '', 'vp-aviso') : ''}${grupos.map((g) => {
      const trata = comerciaCon(p, datosCiudad(p, g.plaza).faccionId), min = lugarDe(p, g.plaza) && velocidad ? minutosEntre(p, a.id, g.plaza, velocidad) : null;
      return `<section class="me-lejos${trata ? '' : ' ver'}"><div class="me-lejos-cab">${ciudad(p, g.plaza, 44)}<span><b>${lugarDe(p, g.plaza) ? nombreDePlaza(p, g.plaza) : 'Una ciudad que no conoces'}</b><small>${trata ? tratoCon(p, g.plaza) : 'Solo para ver'}</small></span>${min === null ? '' : reloj(plazo(min * 60_000))}</div><div class="me-cons">${g.ordenes.map(contrato).join('')}</div></section>`;
    }).join('') || nada('contrato', 'Nadie compra ni vende', 'Cuando una ciudad de esas regiones abra una orden, saldrá aquí.')}`,
    ficha: o && htmlTomar(c, o, general),
  };
}

export function cablearRegion(c: ContextoPlaza): void {
  const { cuerpo, proyeccion: p, asentamiento: a, refrescar } = c, orden = (): OrdenMercado | undefined => p.ordenes.find((x) => x.id === elegida?.id);
  alTocar(cuerpo, 'data-orden', (id) => { elegida = elegida?.id === id ? null : { id, cantidad: Infinity }; refrescar(); });
  alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; refrescar(); });
  cablearReglas(cuerpo, (): Record<string, Regla | undefined> => { const o = orden(); return { toma: o && { vale: elegida!.cantidad, min: 1, max: topeDe(a, o, capacidadLibre(p, a)), poner: (n) => { elegida!.cantidad = n; } } }; }, () => htmlRegion(c).ficha ?? '', refrescar);
  alTocar(cuerpo, 'data-tomar', async (_v, b) => {
    const o = orden();
    if (!o || !await mandar(c, b, 'tomarOrdenADistancia', { asentamientoId: a.id, ordenId: o.id, cantidad: elegida!.cantidad })) return;
    elegida = null;
    mostrarAviso(`Sale una caravana hacia ${datosCiudad(p, o.asentamientoId).nombre}.`);
    refrescar();
  });
}
