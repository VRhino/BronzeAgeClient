// Qué puede hacer el jugador con las órdenes de mercado y los carros de su plaza (diseño comercio y caravanas, §1-§3, 2026-12-11).
// Lógica pura, sin HTML: las ventanas del Mercado la usan para pintar solo lo que se puede pulsar. Quien decide sigue siendo el servidor.
import type { Asentamiento, Caravana, OrdenMercado } from '../tiposDominio';
import { miles } from './juegoVisual';

/** Los recursos que se ofrecen al poner una orden: no el que ya tiene orden activa de ese sentido en la plaza (una por recurso y sentido). */
export function recursosParaOrden(recursos: string[], ordenes: OrdenMercado[], plazaId: string, tipo: 'compra' | 'venta'): string[] {
  const ocupados = new Set(ordenes.filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && o.tipo === tipo).map((o) => o.recurso));
  return recursos.filter((r) => !ocupados.has(r));
}

/** Cómo se ofrece un recurso en la boleta (Víctor, 2026-12-11): oculto si ya tiene orden de ese sentido o, al vender, si no hay; apagado al comprar si su almacén
 * ya está lleno; si no, libre. Sin capacidad conocida, se ofrece. */
export function casillaDeOrden(a: Asentamiento, recurso: string, ordenes: OrdenMercado[], tipo: 'compra' | 'venta'): 'oculta' | 'apagada' | 'libre' {
  if (recursosParaOrden([recurso], ordenes, a.id, tipo).length === 0) return 'oculta';
  const g = a.almacen?.[recurso];
  const hay = Math.floor(g?.cantidad ?? 0);
  if (tipo === 'venta') return hay > 0 ? 'libre' : 'oculta';
  return g && hay >= Math.floor(g.capacidad) ? 'apagada' : 'libre';
}

/** Lo que aparta una orden del almacén, en unidades: la mercancía en una venta; en una compra, el oro (cantidad × precio, 1 de oro = 1 unidad). `null` en una compra sin precio (el de mercado lo pone el servidor). */
export function apartadoDeOrden(tipo: 'compra' | 'venta', cantidad: number, precio?: number): number | null {
  return tipo === 'venta' ? cantidad : precio ? cantidad * precio : null;
}

/** El precio por unidad de una orden de `total` de oro por `cantidad` (Víctor, 2026-12-11: se pide el total, en enteros), en millonésimas hacia abajo para que
 * `⌈cantidad × precio⌉` del motor no pase del total. */
export const precioDeTotal = (total: number, cantidad: number): number => Math.floor((total * 1_000_000) / cantidad) / 1_000_000;

/** Por qué la orden no se puede poner (sin existencias, sin oro o sin espacio de comercio), o `null` si cabe o no se puede saber. */
export function motivoOrden(a: Asentamiento, tipo: 'compra' | 'venta', recurso: string, cantidad: number, precio?: number): string | null {
  const apartado = apartadoDeOrden(tipo, cantidad, precio);
  if (apartado === null) return null;
  const tiene = Math.floor(a.almacen?.[tipo === 'venta' ? recurso : 'oro']?.cantidad ?? 0);
  if (tiene < Math.ceil(apartado)) return tipo === 'venta' ? 'No tienes tanto' : `Falta ${miles(Math.ceil(apartado) - tiene)} de oro`;
  const libre = (a.espacioComercioTotal ?? 0) - ((tipo === 'venta' ? a.espacioComercioUsado : a.espacioComercioOroUsado) ?? 0);
  if (a.espacioComercioTotal !== undefined && apartado > libre) return `En el puesto solo ${tipo === 'venta' ? 'caben' : 'cabe oro por'} ${miles(Math.max(0, libre))}`;
  return null;
}

/** Qué se le puede hacer a una caravana de la plaza: quitarle un carro (con carros) o descartarla. Solo en el taller, en la plaza, vacía de carga y con Mercado activo. */
export function accionesDeCarros(c: Caravana, reside: boolean, enPlaza: boolean, conMercado: boolean): { quitar: boolean; descartar: boolean } {
  const lista = reside && enPlaza && conMercado && c.tipo === 'comercial' && c.estado === 'en_taller' && Object.values(c.contenido ?? {}).every((n) => n < 1);
  return { quitar: lista && (c.carros?.length ?? 0) > 0, descartar: lista };
}

/** Lo más que se puede tomar de una orden con lo que llevas en el carro, como lo mira el motor (Comercio_Caravanas §8.3), y por qué no se puede nada. Lo que quepa en la plaza solo lo sabe el servidor. */
export function cuantoTomas(o: OrdenMercado, carro: { bienes: Record<string, number>; capacidad: number }, tasa: number): { cuanto: number; motivo: string } {
  const vende = o.tipo === 'venta', neto = o.precioUnitario * (vende ? 1 + tasa : 1 - tasa), hay = (r: string): number => Math.floor(carro.bienes[r] ?? 0);
  const quedan = Math.floor(o.cantidad - o.cantidadCumplida), sitio = Math.max(0, carro.capacidad - Object.values(carro.bienes).reduce((t, n) => t + n, 0));
  const crece = vende ? 1 - neto : neto - 1, cabe = crece > 0 ? Math.floor(sitio / crece) : Infinity, alcanza = vende ? Math.floor(hay('oro') / neto + 1e-9) : hay(o.recurso);
  return { cuanto: Math.max(0, Math.min(quedan, alcanza, cabe)), motivo: quedan < 1 ? 'Se acabó' : alcanza < 1 ? (vende ? 'No llevas oro' : 'No llevas') : cabe < 1 ? 'No te cabe en el carro' : '' };
}

/** El oro de tomar `q` unidades: lo que valen, la comisión y lo que cambia de manos, hacia arriba como en el motor. */
export function cuentaDelMostrador(o: OrdenMercado, q: number, tasa: number): { valor: number; comision: number; mueve: number } {
  const valor = q * o.precioUnitario;
  return { valor, comision: valor * tasa, mueve: Math.ceil(valor * (o.tipo === 'venta' ? 1 + tasa : 1 - tasa) - 1e-9) };
}

const PPM = 1_000_000;
/** Llevarse algo de lo que la plaza vende pagando con lo que compra, con lo que llevas (`lleva` de eso, `oro` y `sitio` en el carro), con las cuentas de `servir_a_cambio` del motor:
 * `cuanto`, lo más que te llevas; `sinOro`, lo más sin poner oro; `cuenta`, lo que das por cada cantidad, y el oro que pone lo que falte. */
export function tratoACambio(venta: OrdenMercado, compra: OrdenMercado, { lleva, oro, sitio }: { lleva: number; oro: number; sitio: number }, tasa: number): { cuanto: number; sinOro: number; cuenta: (n: number) => { das: number; oro: number } } {
  const t = Math.round(tasa * PPM), pide = Math.round(venta.precioUnitario * PPM), conOro = Math.floor((pide * (PPM + t)) / PPM), paga = Math.floor((Math.round(compra.precioUnitario * PPM) * (PPM - t)) / PPM);
  const tope = Math.floor(Math.min(lleva, compra.cantidad - compra.cantidadCumplida)), cubre = (das: number): number => Math.floor((das * paga) / pide);
  const cuenta = (n: number): { das: number; oro: number } => { const das = Math.min(tope, Math.ceil((n * pide) / paga)); return { das, oro: Math.ceil((Math.max(0, n - cubre(das)) * conOro) / PPM) }; };
  let cuanto = tope < 1 ? 0 : Math.min(Math.floor(venta.cantidad - venta.cantidadCumplida), cubre(tope) + Math.floor((oro * PPM) / conOro));
  for (; cuanto > 0; cuanto--) { const x = cuenta(cuanto); if (x.oro <= oro && cuanto - x.das - x.oro <= sitio) break; }
  return { cuanto, sinOro: Math.min(cuanto, Math.max(1, cubre(tope))), cuenta };
}
