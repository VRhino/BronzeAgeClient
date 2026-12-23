// La flota de una plaza, sin interfaz: cómo se llama cada caravana, dónde está, cuánto carga, qué cabe y qué se puede hacer con ella. Reglas en Comercio_Caravanas §3 y §5 del motor.
import { bloqueDeDatos, catalogoDeCaravanas, catalogoDePoliticas, cupoDeFlota, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, Caravana, CaravanaPerdida, Escuadron } from '../tiposDominio';
import { miColumna } from './ejercitos';

/** Cómo se llama una caravana: su nombre, si un residente de su origen se lo puso, o «Caravana N». */
export const nombreDeCaravana = (c: { id: string; nombre?: string }): string => c.nombre ?? `Caravana ${c.id.replace('car-', '')}`;

type Punto = { x: number; y: number };
export const mismoSitio = (x: Punto, y: Punto): boolean => Math.abs(x.x - y.x) < 0.5 && Math.abs(x.y - y.y) < 0.5;

export const estaDentro = (p: ProyeccionJugador, a: Asentamiento): boolean => p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id;
/** ¿Resides en esa plaza?; `null` si no tienes su ficha. */
export function resideEn(p: ProyeccionJugador, plazaId: string): boolean | null {
  const x = p.asentamientos.find((y) => y.id === plazaId);
  return x ? (x.casasCompradas ?? []).includes(p.heroeId) : null;
}
/** ¿Tienes un cargo que manda la flota de esa plaza? */
export const mandaLaFlota = (p: ProyeccionJugador, a: Asentamiento): boolean => [a.cargos?.gobernadorId, a.cargos?.tesoreroId, a.cargos?.maestroCaravanasId].includes(p.heroeId);

/** El nivel del edificio de ese tipo que funciona; 0 sin él. */
const nivelDe = (a: Asentamiento, tipo: string): number => Math.max(0, ...(a.edificios ?? []).filter((x) => x.tipo === tipo && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));

/** Lo que suman o multiplican las políticas activas de la plaza en `campo`. */
function dePoliticas(a: Asentamiento, campo: string, juntar: (t: number, v: number) => number, base: number, alCargar?: () => void): number {
  const catalogo = catalogoDePoliticas(alCargar)?.catalogo ?? [];
  return (a.politicasActivas ?? []).reduce((t, x) => { const v = catalogo.find((q) => q.id === x.politicaId)?.[campo]; return typeof v === 'number' ? juntar(t, v) : t; }, base);
}

/** El catálogo de caravanas con lo que la plaza le cambia: sus políticas y la escolta de su Mercado. */
export interface DatosDeFlota { cat: NonNullable<ReturnType<typeof catalogoDeCaravanas>>; fCapacidad: number; fVelocidad: number; escoltaPts?: number }
/** `null` mientras no llegue el balance. */
export function datosDeFlota(a: Asentamiento, alCargar?: () => void): DatosDeFlota | null {
  const cat = catalogoDeCaravanas(alCargar), por = (campo: string): number => dePoliticas(a, campo, (t, v) => t * v, 1, alCargar);
  return cat && { cat, fCapacidad: por('factorCapacidadCaravana'), fVelocidad: por('factorVelocidadCaravana'), escoltaPts: puntosDeEscolta(a, alCargar) };
}

/** El Liderazgo de escolta por caravana que da el Mercado activo de la plaza; `undefined` sin Mercado o sin datos. */
const puntosDeEscolta = (a: Asentamiento, alCargar?: () => void): number | undefined => catalogoDeCaravanas(alCargar)?.escoltaPorNivelMercado[nivelDe(a, 'mercado') - 1];
/** El del carro de acarreo de un pueblo: el del Mercado de su madre y, sin Mercado, el del primer nivel (motor ebfc4354). */
export const puntosDeEscoltaDelCarro = (madre: Asentamiento, alCargar?: () => void): number | undefined => puntosDeEscolta(madre, alCargar) ?? catalogoDeCaravanas(alCargar)?.escoltaPorNivelMercado[0];

type Carro = NonNullable<Caravana['carros']>[number];
/** Lo que carga y corre un carro con su animal; sin él, nada. */
export function fuerzaDelCarro(r: { tipoCarro: string; animal?: string }, d: DatosDeFlota): { carga: number; velocidad: number } {
  const def = d.cat.carros[r.tipoCarro], an = r.animal ? d.cat.animales[r.animal] : undefined;
  return def && an ? { carga: def.capacidadBase * an.factorCarga * d.fCapacidad, velocidad: an.velocidad * d.fVelocidad } : { carga: 0, velocidad: 0 };
}
export const tiran = (c: Caravana): Carro[] => (c.carros ?? []).filter((r) => r.animal);
/** Lo que puede llevar: solo cuentan los carros con animal. `null` sin el balance. */
export const capacidadDe = (c: Caravana, d: DatosDeFlota | null): number | null => d && Math.floor((c.carros ?? []).reduce((t, r) => t + fuerzaDelCarro(r, d).carga, 0) + 1e-9);
export const capacidadDeCaravana = (c: Caravana, a: Asentamiento): number | null => capacidadDe(c, datosDeFlota(a));
/** La del animal más lento; 0 si nada tira. */
export const velocidadDe = (c: Caravana, d: DatosDeFlota | null): number => (d && tiran(c).length ? Math.min(...tiran(c).map((r) => fuerzaDelCarro(r, d).velocidad)) : 0);
export const cargaDe = (c: Caravana): number => Math.floor(Object.values(c.contenido ?? {}).reduce((t, n) => t + n, 0));
/** Lo que tarda en prepararse para salir (ms de mundo): por carro y, como mínimo, la parada de los encargos. */
export const preparacionDe = (c: Caravana): number =>
  Math.max(bloqueDeDatos<{ paradaMinimaMinutos?: number }>('ENCARGO')?.paradaMinimaMinutos ?? 2, (catalogoDeCaravanas()?.preparacionKPorCarro ?? 0) * Math.max(0, (c.carros?.length ?? 0) - 1)) * 60_000;

export const flotaDe = (p: ProyeccionJugador, a: Asentamiento): Caravana[] => p.caravanas.filter((c) => c.tipo === 'comercial' && c.origenAsentamientoId === a.id);
/** Las de otras plazas que un ejército dejó aparcadas en esta: solo se ven desde dentro. */
export const aparcadasEn = (p: ProyeccionJugador, a: Asentamiento): Caravana[] => (estaDentro(p, a) ? p.caravanas.filter((k) => k.estado === 'aparcada' && k.origenAsentamientoId !== a.id && mismoSitio(k.posicionActual, a.posicion)) : []);

/** Las caravanas con las que saldría un envío a distancia (`tomar_orden_a_distancia`): las libres de la plaza, de menor id a mayor (el motor toma la primera que pueda con lo pedido), con lo que lleva cada una. */
export function caravanasLibres(p: ProyeccionJugador, a: Asentamiento, alCargar?: () => void): { caravana: Caravana; capacidad: number | null }[] {
  const d = datosDeFlota(a, alCargar), numero = (id: string): number => Number(id.replace(/\D+/g, '')) || 0;
  return flotaDe(p, a).filter((c) => (c.estado ?? 'disponible') === 'disponible').sort((x, y) => numero(x.id) - numero(y.id)).map((c) => ({ caravana: c, capacidad: capacidadDe(c, d) }));
}

/** Cuántas caravanas y carros hay y cuántos caben; los carros sueltos de la plaza también cuentan. */
interface CupoDeFlota { caravanas: number; carros: number; sueltos: number; maxCaravanas?: number; maxCarros?: number; mercado: number; albergue: number }
export function cupoEn(p: ProyeccionJugador, a: Asentamiento): CupoDeFlota {
  const flota = flotaDe(p, a), sueltos = a.carrosLibres?.length ?? 0, mercado = nivelDe(a, 'mercado'), albergue = nivelDe(a, 'albergueCaravanas');
  const tope = mercado > 0 ? cupoDeFlota(mercado, albergue, dePoliticas(a, 'cupoCaravanaExtra', (t, v) => t + v, 0)) : null;
  return { caravanas: flota.length, carros: flota.reduce((t, c) => t + (c.carros?.length ?? 0), 0) + sueltos, sueltos, maxCaravanas: tope?.caravanas, maxCarros: tope?.carros, mercado, albergue };
}
export const carrosLlenos = (x: CupoDeFlota): boolean => x.maxCarros !== undefined && x.carros >= x.maxCarros;
/** Lo que falta (ms de mundo) para poder crear otra caravana: la espera entre dos, compartida con la fundación. */
export const esperaParaCrear = (p: ProyeccionJugador, a: Asentamiento): number => (a.ultimaCaravanaCreadaEn ? Math.max(0, a.ultimaCaravanaCreadaEn + (catalogoDeCaravanas()?.cooldownMinutos ?? 0) * 60_000 - p.instante) : 0);

/** ¿Está en la plaza, parada? Solo entonces se la maneja. */
export const enLaPlaza = (c: Caravana, a: Asentamiento): boolean => !['en_transito', 'retornando', 'adjunta'].includes(c.estado ?? 'disponible') && mismoSitio(c.posicionActual, a.posicion);
export const enCamino = (c: Caravana): boolean => c.estado === 'en_transito' || c.estado === 'retornando';
/** ¿Espera en su origen, dentro de su ruta? */
export const esperaEnCasa = (c: Caravana): boolean => c.estado === 'esperando' && c.encargo?.paradaActual === 'origen';

/** Las plazas de una ruta, desde el origen, y en cuál está o hacia cuál va. */
export function circuitoDe(c: Caravana): { plazas: string[]; actual: number } | null {
  const k = c.encargo;
  if (!k) return null;
  const vuelve = k.paradaActual === 'origen' || c.estado === 'retornando';
  return { plazas: [c.origenAsentamientoId, k.destinoAsentamientoId, ...(k.masParadas ?? []).map((m) => m.asentamientoId)], actual: vuelve ? 0 : (k.tramo ?? 0) + 1 };
}

/** De dónde sale la escolta de una caravana en casa, si puedes darla: de tu base si resides; de visita en una plaza de tu Facción, de tu columna. Solo desde dentro. */
export function fuenteDeEscolta(p: ProyeccionJugador, a: Asentamiento, reside: boolean): { lista: Escuadron[]; de: 'base' | 'columna' } | null {
  if (!estaDentro(p, a)) return null;
  if (reside) return { lista: p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0), de: 'base' };
  const columna = a.faccionId === p.faccionId ? miColumna(p) : undefined;
  return columna ? { lista: p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0), de: 'columna' } : null;
}

// Las perdidas se ven 24 h y cada uno las quita solo de su pantalla: se recuerda en este navegador.
const OCULTAS = 'bac_caravanas_perdidas_ocultas';
export const clavePerdida = (x: CaravanaPerdida): string => `${x.caravanaId}|${x.perdidaEn}`;
const listaGuardada = (clave: string): string[] => { try { const v = JSON.parse(localStorage.getItem(clave) ?? '[]') as unknown; return Array.isArray(v) ? v as string[] : []; } catch { return []; } };
const guardarLista = (clave: string, lista: string[]): void => { try { localStorage.setItem(clave, JSON.stringify(lista)); } catch { /* sin almacenamiento */ } };
export const perdidasVisibles = (a: Asentamiento, p: ProyeccionJugador): CaravanaPerdida[] => (a.caravanasPerdidas ?? []).filter((x) => p.instante - x.perdidaEn < 24 * 3_600_000 && !listaGuardada(OCULTAS).includes(clavePerdida(x)));
export const ocultarPerdida = (clave: string, a: Asentamiento): void => guardarLista(OCULTAS, [...listaGuardada(OCULTAS).filter((k) => a.caravanasPerdidas?.some((x) => clavePerdida(x) === k)), clave]);

// shortcut: el motor no distingue crear una caravana de volver a meterla en el taller; se recuerda en este navegador, mejorar si el motor lo marca.
const CREADAS = 'bronze.caravanasEnCreacion';
export const recienCreada = (id: string): boolean => listaGuardada(CREADAS).includes(id);
export const apuntarCreada = (id: string): void => guardarLista(CREADAS, [...listaGuardada(CREADAS), id]);
export const olvidarCreada = (id: string): void => guardarLista(CREADAS, listaGuardada(CREADAS).filter((x) => x !== id));
