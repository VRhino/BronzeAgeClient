// Con quién comercia tu Facción y qué órdenes de una plaza ajena puede servir una caravana (diseño de comercio y caravanas §4 y §5): se comercia con
// la propia Facción, con quien tiene un acuerdo comercial firmado y con aliadas y vasallaje; la guerra lo impide. Quien valida es el servidor.
import type { ProyeccionJugador } from '../apiCliente';
import type { OrdenMercado, ParadaEncargo } from '../tiposDominio';
import { tratoACambio } from './mercadoLogica';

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
const ordenesActivasDe = (p: ProyeccionJugador, plazaId: string): OrdenMercado[] =>
  (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && o.cantidad - o.cantidadCumplida > 0);

/** Lo que una parada en una plaza ajena admite: para VENDER (dejar), los recursos con orden de COMPRA de la plaza; para COMPRAR (recoger), los de orden de
 * VENTA. Cada uno con el precio de su orden, el que se pone por defecto (mínimo al vender, máximo al comprar) y lo que le queda por servir. */
export function recursosDeParadaAjena(p: ProyeccionJugador, plazaId: string, lado: 'dejar' | 'recoger'): { recurso: string; precio: number; pendiente: number; aCambio?: boolean }[] {
  const tipo = lado === 'dejar' ? 'compra' : 'venta';
  return ordenesActivasDe(p, plazaId).filter((o) => o.tipo === tipo).map((o) => ({ recurso: o.recurso, precio: o.precioUnitario, pendiente: Math.floor(o.cantidad - o.cantidadCumplida), ...(o.aCambio ? { aCambio: true } : {}) }));
}

/** Los destinos de una caravana simple («Preparar caravana», sin encargo): solo plazas de tu Facción. */
export const destinosDeCaravanaSimple = <T extends { faccionId?: string }>(p: ProyeccionJugador, plazas: T[]): T[] => plazas.filter((x) => x.faccionId === p.faccionId);

/** El oro que se calcula para cada parada del circuito (Comercio_Caravanas §5.8.8 y mostrador §8.3), con las cuentas del motor: en una plaza ajena, lo que compra se paga primero con lo que
 * vende, sin oro y cosa por cosa (`tratoACambio`); lo que aún quede por vender lo `cobra` en oro (precio × (1 − tasa)), y lo que aún quede por comprar lo `paga` (precio × (1 + tasa)). `saldo` es el oro de la capital
 * tras la parada (empieza en `oroCapital`). Las paradas propias no mueven oro (`undefined`). La carga (empieza con lo que `trae`) se sigue parada a parada para saber cuánto vende un «Todo».
 * `plazas[i]` es la plaza de la parada `i` (la 0, el origen).
 * shortcut: no mira las políticas de la plaza ajena (el cliente no las ve) ni lo que cabe en sus almacenes; si un día llegan, multiplicar la tasa por su factorComisionExterna. */
export function oroDelCircuito(p: ProyeccionJugador, plazas: string[], paradas: ParadaEncargo[], ajenas: boolean[], tasa: number, oroCapital: number, trae: Record<string, number> = {}): ({ paga: number; cobra: number; saldo: number } | undefined)[] {
  const carga = new Map(Object.entries(trae)), lleva = (r: string): number => carga.get(r) ?? 0, suma = (r: string, n: number): void => { carga.set(r, lleva(r) + n); };
  const oro = (q: number, precio: number, f: number): number => Math.ceil(q * precio * f - 1e-9), queda = (o: OrdenMercado): number => Math.floor(o.cantidad - o.cantidadCumplida);
  let saldo = oroCapital;
  return paradas.map((x, i) => {
    const deja = x.dejar.map((l) => ({ ...l, n: Math.min(l.tope ?? lleva(l.recurso), lleva(l.recurso)) })), coge = x.recoger.map((l) => ({ ...l, n: l.cantidad }));
    if (!ajenas[i]) {
      for (const l of deja) suma(l.recurso, -l.n);
      for (const l of coge) suma(l.recurso, l.n);
      return undefined;
    }
    const ordenes = ordenesActivasDe(p, plazas[i] ?? '').map((o) => ({ ...o })), orden = (tipo: 'venta' | 'compra', recurso: string): OrdenMercado | undefined => ordenes.find((o) => o.tipo === tipo && o.recurso === recurso);
    const quieren = deja.flatMap((l) => { const o = orden('compra', l.recurso); return o && (l.precioMin === undefined || o.precioUnitario >= l.precioMin) ? [{ l, o }] : []; });
    const venden = coge.flatMap((l) => { const o = orden('venta', l.recurso); return o && (l.precioMax === undefined || o.precioUnitario <= l.precioMax) ? [{ l, o }] : []; });
    const mueve = ({ l, o }: { l: { recurso: string; n: number }; o: OrdenMercado }, n: number, signo: number): void => { l.n -= n; o.cantidadCumplida += n; suma(l.recurso, signo * n); };
    let cobra = 0, paga = 0;
    for (const v of venden) for (const c of quieren) {
      const trato = tratoACambio(v.o, c.o, { lleva: c.l.n, oro: 0, sitio: Infinity }, tasa), n = Math.min(v.l.n, trato.cuanto);
      if (n < 1) continue;
      const { das } = trato.cuenta(n);
      mueve(v, n, 1);
      mueve(c, das, -1);
    }
    for (const c of quieren) { const n = c.o.aCambio ? 0 : Math.min(c.l.n, queda(c.o)); if (n > 0) { cobra += oro(n, c.o.precioUnitario, 1 - tasa); mueve(c, n, -1); } }
    for (const v of venden) { const n = Math.min(v.l.n, queda(v.o)); if (n > 0) { paga += oro(n, v.o.precioUnitario, 1 + tasa); mueve(v, n, 1); } }
    saldo += cobra - paga;
    return { paga, cobra, saldo };
  });
}
