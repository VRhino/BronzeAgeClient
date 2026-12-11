// Con quién comercia tu Facción y qué órdenes de una plaza ajena puede servir una caravana (diseño de comercio y caravanas §4 y §5): se comercia con
// la propia Facción, con quien tiene un acuerdo comercial firmado y con aliadas y vasallaje; la guerra lo impide. Quien valida es el servidor.
import type { ProyeccionJugador } from '../apiCliente';
import type { OrdenMercado } from '../tiposDominio';

/** ¿Comercia tu Facción con `faccionId`? Se sabe desde la propia: sus acuerdos comerciales y sus relaciones activas. */
export function comerciaCon(p: ProyeccionJugador, faccionId: string | undefined): boolean {
  if (!faccionId || !p.faccionId) return false;
  if (faccionId === p.faccionId) return true;
  const entre = (r: { faccionAId: string; faccionBId: string }): boolean => (r.faccionAId === p.faccionId && r.faccionBId === faccionId) || (r.faccionBId === p.faccionId && r.faccionAId === faccionId);
  const activas = (p.relaciones ?? []).filter((r) => r.estado === 'activa' && entre(r));
  if (activas.some((r) => r.tipo === 'guerra')) return false;
  return activas.length > 0 || !!p.facciones.find((f) => f.id === p.faccionId)?.acuerdosComerciales?.some((x) => x.faccionId === faccionId);
}

/** ¿Hay un acuerdo comercial firmado aparte con `faccionId` (el que se puede romper)? La alianza y el vasallaje no cuentan. */
export const tieneAcuerdoComercial = (p: ProyeccionJugador, faccionId: string): boolean =>
  !!p.facciones.find((f) => f.id === p.faccionId)?.acuerdosComerciales?.some((x) => x.faccionId === faccionId);

/** Las órdenes activas de una plaza con algo por servir, de venta o de compra. */
export const ordenesActivasDe = (p: ProyeccionJugador, plazaId: string): OrdenMercado[] =>
  (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && o.cantidad - o.cantidadCumplida > 0);

/** Lo que una parada en una plaza ajena admite: para VENDER (dejar), los recursos con orden de COMPRA de la plaza; para COMPRAR (recoger), los de orden de
 * VENTA. Cada uno con el precio de su orden, el que se pone por defecto (mínimo al vender, máximo al comprar) y lo que le queda por servir. */
export function recursosDeParadaAjena(p: ProyeccionJugador, plazaId: string, lado: 'dejar' | 'recoger'): { recurso: string; precio: number; pendiente: number }[] {
  const tipo = lado === 'dejar' ? 'compra' : 'venta';
  return ordenesActivasDe(p, plazaId).filter((o) => o.tipo === tipo).map((o) => ({ recurso: o.recurso, precio: o.precioUnitario, pendiente: Math.floor(o.cantidad - o.cantidadCumplida) }));
}

/** ¿Se ofrece la plaza como parada? Las de tu Facción, y las ajenas con las que comercias y que tienen órdenes. */
export const seOfreceComoParada = (p: ProyeccionJugador, plaza: { id: string; faccionId?: string }): boolean =>
  plaza.faccionId === p.faccionId || (comerciaCon(p, plaza.faccionId) && ordenesActivasDe(p, plaza.id).length > 0);

/** Los destinos de una caravana simple («Preparar caravana», sin encargo): solo plazas de tu Facción. */
export const destinosDeCaravanaSimple = <T extends { faccionId?: string }>(p: ProyeccionJugador, plazas: T[]): T[] => plazas.filter((x) => x.faccionId === p.faccionId);
