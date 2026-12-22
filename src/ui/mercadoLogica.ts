// Qué puede hacer el jugador con las órdenes de mercado y los carros de su plaza (diseño comercio y caravanas, §1-§3, 2026-12-11).
// Lógica pura, sin HTML: el panel (`panelMercado.ts`) la usa para pintar solo lo que se puede pulsar. Quien decide sigue siendo el servidor.
import type { Asentamiento, Caravana, OrdenMercado } from '../tiposDominio';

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

/** El oro que ya ha salido por una orden de compra, de lo que le queda apartado, y la comisión que se ha quedado la plaza por el camino. */
export function pagadoDeCompra(o: OrdenMercado): { pagado: number; comision: number } {
  const pagado = Math.max(0, Math.ceil(o.cantidad * o.precioUnitario - 1e-6) - (o.apartado ?? 0));
  return { pagado, comision: Math.max(0, o.cantidadCumplida * o.precioUnitario - pagado) };
}

/** Por qué la orden no se puede poner (sin existencias, sin oro o sin espacio de comercio), o `null` si cabe o no se puede saber. */
export function motivoOrden(a: Asentamiento, tipo: 'compra' | 'venta', recurso: string, cantidad: number, precio?: number): string | null {
  const apartado = apartadoDeOrden(tipo, cantidad, precio);
  if (apartado === null) return null;
  const tiene = Math.floor(a.almacen?.[tipo === 'venta' ? recurso : 'oro']?.cantidad ?? 0);
  if (tiene < Math.ceil(apartado)) return tipo === 'venta' ? 'No tienes tanto en el almacén para ponerlo a la venta.' : `No hay oro para pagarlo: pide ${Math.ceil(apartado)} y hay ${tiene}.`;
  const libre = (a.espacioComercioTotal ?? 0) - ((tipo === 'venta' ? a.espacioComercioUsado : a.espacioComercioOroUsado) ?? 0);
  if (a.espacioComercioTotal !== undefined && apartado > libre) return `No cabe en el espacio de ${tipo === 'venta' ? 'mercancía' : 'oro'} del Mercado: pide ${Math.ceil(apartado)} y quedan ${Math.max(0, Math.floor(libre))}.`;
  return null;
}

/** Qué se le puede hacer a una caravana de la plaza: quitarle un carro (con carros) o descartarla. Solo en el taller, en la plaza, vacía de carga y con Mercado activo. */
export function accionesDeCarros(c: Caravana, reside: boolean, enPlaza: boolean, conMercado: boolean): { quitar: boolean; descartar: boolean } {
  const lista = reside && enPlaza && conMercado && c.tipo === 'comercial' && c.estado === 'en_taller' && Object.values(c.contenido ?? {}).every((n) => n < 1);
  return { quitar: lista && (c.carros?.length ?? 0) > 0, descartar: lista };
}
