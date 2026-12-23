// Las reglas de las tabernas (Niebla_De_Guerra §6 del motor), la de una plaza y la de un campamento de mercenarios: quién compra en ellas, qué cuesta cada cosa y qué se sabe ya.
import type { ProyeccionJugador } from '../apiCliente';
import { exploradoDe } from '../mundo/capasDelMapa';
import { regionEn, type Region } from '../mundo/region';
import type { MapaGenerado } from '../terreno';
import type { Asentamiento, InformeRegion, MiradaIntel, OrdenMercado, OrigenDeIntel, Point } from '../tiposDominio';
import { estadoCliente } from './estadoCliente';
import { datosCiudad } from './etiquetaCiudad';
import { miles } from './juegoVisual';
import { plazo } from './mercadoComun';
import { enGuerraCon } from './mercenarios';
import { cuantos } from './piezas';
import { aLaPuerta } from './puerta';
import { cuantoHay } from './ventanaPlaza';

const miFaccion = (p: ProyeccionJugador) => p.facciones.find((f) => f.id === p.faccionId);
const miColumna = (p: ProyeccionJugador) => (p.ejercitos ?? []).find((e) => e.participantes.some((x) => x.heroeId === p.heroeId));

export const tabernaActiva = (a: Asentamiento): boolean => (a.edificios ?? []).some((x) => x.tipo === 'taberna' && x.estado === 'activo');

/** ¿Compra intel en la taberna de `a`? El Rey, el Embajador o su Gobernador, dentro de ella o, si `puertaVale`, con su columna a la puerta (`compraIntel` del motor). */
export function compraIntelEn(p: ProyeccionJugador, a: Asentamiento, puertaVale = false): boolean {
  if (!p.faccionId || a.faccionId !== p.faccionId) return false;
  const u = p.heroe.ubicacion, columna = puertaVale ? miColumna(p) : undefined;
  if (!(u.tipo === 'asentamiento' && u.asentamientoId === a.id) && !(columna && aLaPuerta(p, columna.posicionActual, a.posicion))) return false;
  const f = miFaccion(p);
  return f?.reyId === p.heroeId || f?.embajadorId === p.heroeId || a.cargos?.gobernadorId === p.heroeId || Boolean(f?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos.includes(`gobernador@${a.id}`));
}

export interface Taberna {
  origen: OrigenDeIntel;
  posicion: Point;
  /** El oro con el que se paga, y de quién es. */
  oro: number;
  paga: string;
  /** Cuántas Miradas admite a la vez. */
  cupo: number;
  /** ¿Se te vende? */
  compra: boolean;
}

/** La taberna de la plaza `a`, o la del campamento de mercenarios que la ventana trata como plaza (`plazaDeCampamento`): allí paga el héroe, con su almacén si reside y con su carro si no. */
export function tabernaDe(p: ProyeccionJugador, a: Asentamiento): Taberna {
  const camp = p.campamentosMercenarios.find((c) => c.id === a.id), { cupoMiradas } = p.tarifasIntel;
  if (camp) {
    const reside = camp.residentesIds.includes(p.heroeId);
    return { origen: { tipo: 'campamento', id: camp.id }, posicion: camp.posicion, oro: Math.floor((reside ? p.heroe.almacenPersonal : miColumna(p)?.suministro)?.oro ?? 0), paga: reside ? 'Lo paga tu almacén' : 'Lo paga tu carro', cupo: cupoMiradas.campamento, compra: Boolean(p.faccionId) };
  }
  const nivel = a.edificios.find((e) => e.tipo === 'taberna' && e.estado === 'activo')?.nivelInterno ?? 1;
  return { origen: { tipo: 'asentamiento', id: a.id }, posicion: a.posicion, oro: Math.floor(cuantoHay(a, 'oro')), paga: 'Lo paga el almacén de la ciudad', cupo: cupoMiradas.porNivelDeTaberna[nivel - 1] ?? 0, compra: compraIntelEn(p, a, true) };
}

/** Por qué no puedes gastar `n` de oro en esta taberna; vacío si puedes. */
export const faltaOro = (t: Taberna, n: number): string => (t.oro < n ? `Faltan ${miles(n - t.oro)} de oro` : '');

// ---------------------------------------------------------------- las Miradas

export const abierta = (p: ProyeccionJugador, m: MiradaIntel): boolean => m.expiraEn > p.instante;
export const abiertasDe = (p: ProyeccionJugador, t: Taberna): number => p.miradasIntel.filter((m) => m.origenId === t.origen.id && abierta(p, m)).length;

/** A cuánto queda `punto` de lo más cercano que ya ves (`precioMirada` del motor). */
export function distanciaALoTuyo(p: ProyeccionJugador, t: Taberna, punto: Point): number {
  const ojos = [t.posicion, ...p.asentamientos.map((a) => a.posicion), ...[...p.asentamientosAvistados, ...p.asentamientosConocidos].filter((a) => a.faccionId === p.faccionId).map((a) => a.posicion), ...p.ejercitos.map((e) => e.posicionActual)];
  return Math.min(...ojos.map((o) => Math.hypot(o.x - punto.x, o.y - punto.y)));
}
export const precioMirada = (p: ProyeccionJugador, lejos: number): number => Math.ceil(p.tarifasIntel.mirada.oroBase + p.tarifasIntel.mirada.oroPorUnidad * lejos);

export function motivoSinMirada(p: ProyeccionJugador, t: Taberna, punto: Point): string {
  const cerca = p.miradasIntel.filter((m) => m.faccionId === p.faccionId && m.libreEn > p.instante && Math.hypot(m.centro.x - punto.x, m.centro.y - punto.y) < p.tarifasIntel.mirada.radio);
  if (cerca.some((m) => abierta(p, m))) return 'Ya lo estás viendo';
  if (cerca.length) return `Ese halcón descansa ${plazo(Math.max(...cerca.map((m) => m.libreEn)) - p.instante)}`;
  if (abiertasDe(p, t) >= t.cupo) return `Ya hay ${cuantos(t.cupo, 'Mirada')} de esta taberna`;
  return faltaOro(t, precioMirada(p, distanciaALoTuyo(p, t, punto)));
}

// ---------------------------------------------------------------- el informe de una plaza

export const precioInforme = (p: ProyeccionJugador, plazaId: string): number => p.tarifasIntel.informe.oroPorNivel * (datosCiudad(p, plazaId).nivel ?? 1);
export function motivoSinInforme(p: ProyeccionJugador, t: Taberna, plazaId: string): string {
  const previo = p.informesPlaza.find((i) => i.asentamientoId === plazaId), espera = previo ? previo.conocidoEn + p.tarifasIntel.informe.cooldownMinutos * 60_000 - p.instante : 0;
  return espera > 0 ? `Ya fue. Vuelve en ${plazo(espera)}` : faltaOro(t, precioInforme(p, plazaId));
}

// ---------------------------------------------------------------- la región

export const regionDe = (donde: Point): Region | null => regionEn(estadoCliente.mapaCache?.mapa, donde);
/** Los informes de región de tu Facción: siguen en la lista hasta la próxima compra, aunque ya caducaran. */
export const informesDeRegion = (p: ProyeccionJugador): InformeRegion[] => miFaccion(p)?.informesRegion ?? [];
/** Los informes de órdenes que aún dejan ver las órdenes de su región. */
export const informesDeOrdenesVigentes = (p: ProyeccionJugador): InformeRegion[] => informesDeRegion(p).filter((x) => x.tipo === 'ordenes' && x.caducaEn !== undefined && x.caducaEn > p.instante);

export interface PlazaDeLaRegion { id: string; nombre: string; faccionId: string; nivel: number; posicion: Point; conocidoEn?: number }

/** Las plazas de esa región que entran en su informe, con lo que sabes de ellas (lo que ves gana a la memoria): sin las de tu Facción ni las de una Facción en guerra con la tuya. */
export function plazasDeLaRegion(p: ProyeccionJugador, region: number): PlazaDeLaRegion[] {
  const guerra = enGuerraCon(p), m = new Map<string, PlazaDeLaRegion>();
  for (const a of p.asentamientosConocidos) m.set(a.asentamientoId, { id: a.asentamientoId, nombre: a.nombre ?? a.asentamientoId, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion, conocidoEn: a.conocidoEn });
  for (const a of p.asentamientosAvistados) m.set(a.id, { id: a.id, nombre: a.nombre ?? a.id, faccionId: a.faccionId, nivel: a.nivel, posicion: a.posicion });
  return [...m.values()].filter((x) => x.faccionId !== p.faccionId && !guerra.has(x.faccionId) && regionDe(x.posicion)?.id === region).sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'));
}

/** Las órdenes activas que se ven de una plaza: primero las de venta. */
export const ordenesDe = (p: ProyeccionJugador, plazaId: string): OrdenMercado[] =>
  (p.ordenes ?? []).filter((o) => o.asentamientoId === plazaId && o.estado === 'activa' && o.cantidad > o.cantidadCumplida).sort((x, y) => (x.tipo === y.tipo ? 0 : x.tipo === 'venta' ? -1 : 1));

// ---------------------------------------------------------------- los rumores

/** Las vetas de estaño de la región que tu Facción aún no tiene exploradas: las que contaría el rumor. `null` sin el mapa o fuera de toda región. */
export function vetasPorContar(p: ProyeccionJugador, donde: Point, mapa: MapaGenerado | null | undefined = estadoCliente.mapaCache?.mapa): number | null {
  const region = regionEn(mapa, donde);
  if (!mapa || !region) return null;
  const explorado = exploradoDe(p.exploracion);
  return (mapa.nodos ?? []).filter((n) => n.tipo === 'estano' && regionEn(mapa, n.posicion)?.id === region.id && !explorado(n.posicion.x, n.posicion.y)).length;
}
