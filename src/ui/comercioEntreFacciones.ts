// Con quién comercia tu Facción y qué órdenes de una plaza ajena puede servir una caravana (diseño de comercio y caravanas §4 y §5): se comercia con
// la propia Facción, con quien tiene un acuerdo comercial firmado y con aliadas y vasallaje; la guerra lo impide. Quien valida es el servidor.
import type { ProyeccionJugador } from '../apiCliente';
import type { OrdenMercado, ParadaEncargo } from '../tiposDominio';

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

/** El oro que se calcula para cada parada del circuito (Comercio_Caravanas §5.8.8 y mostrador §8.3): en una plaza ajena `paga` lo que compra a sus órdenes de
 * venta (precio × (1 + tasa)) y `cobra` lo que vende a sus órdenes de compra (precio × (1 − tasa)), cada lote redondeado hacia arriba como en el motor; `saldo`
 * es el oro de la capital tras la parada (empieza en `oroCapital`; primero vende y luego compra). Las paradas propias no mueven oro (`undefined`). La carga se
 * sigue parada a parada para saber cuánto vende un «Todo». `plazas[i]` es la plaza de la parada `i` (la 0, el origen).
 * shortcut: no mira las políticas de la plaza ajena (el cliente no las ve) ni lo que cabe en sus almacenes; si un día llegan, multiplicar la tasa por su factorComisionExterna. */
export function oroDelCircuito(p: ProyeccionJugador, plazas: string[], paradas: ParadaEncargo[], ajenas: boolean[], tasa: number, oroCapital: number): ({ paga: number; cobra: number; saldo: number } | undefined)[] {
  const carga = new Map<string, number>();
  const oro = (q: number, precio: number, f: number): number => Math.ceil(q * precio * f - 1e-9);
  let saldo = oroCapital;
  return paradas.map((x, i) => {
    const ordenes = ajenas[i] ? ordenesActivasDe(p, plazas[i] ?? '') : [];
    const orden = (tipo: 'venta' | 'compra', recurso: string): OrdenMercado | undefined => ordenes.find((o) => o.tipo === tipo && o.recurso === recurso);
    let cobra = 0, paga = 0;
    for (const l of x.dejar) {
      const lleva = carga.get(l.recurso) ?? 0;
      let q = Math.min(l.tope ?? lleva, lleva);
      if (ajenas[i]) {
        const o = orden('compra', l.recurso);
        q = o && (l.precioMin === undefined || o.precioUnitario >= l.precioMin) ? Math.min(q, Math.floor(o.cantidad - o.cantidadCumplida)) : 0;
        if (o && q > 0) cobra += oro(q, o.precioUnitario, 1 - tasa);
      }
      carga.set(l.recurso, lleva - q);
    }
    for (const l of x.recoger) {
      let q = l.cantidad;
      if (ajenas[i]) {
        const o = orden('venta', l.recurso);
        q = o && (l.precioMax === undefined || o.precioUnitario <= l.precioMax) ? Math.min(q, Math.floor(o.cantidad - o.cantidadCumplida)) : 0;
        if (o && q > 0) paga += oro(q, o.precioUnitario, 1 + tasa);
      }
      carga.set(l.recurso, (carga.get(l.recurso) ?? 0) + q);
    }
    if (!ajenas[i]) return undefined;
    saldo += cobra - paga;
    return { paga, cobra, saldo };
  });
}
