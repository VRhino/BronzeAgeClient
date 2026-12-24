// La lógica de la ventana de Facción (`faccion.ts`), sin pintar: con quién hay trato, qué propuestas hay en curso, qué se puede proponer y qué reinos se conocen. Quien decide es el motor.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Faccion, Point, RelacionPolitica } from '../tiposDominio';
import { faccionColor } from '../paletas';
import { tieneAcuerdoComercial } from './comercioEntreFacciones';
import { textoEnTiempoReal } from './estadoCliente';
import { distancia } from './pueblos';

export const miFaccion = (p: ProyeccionJugador): Faccion | undefined => p.facciones.find((f) => f.id === p.faccionId);
export const soyRey = (p: ProyeccionJugador): boolean => miFaccion(p)?.reyId === p.heroeId;
/** El Rey o el Embajador: los que llevan los tratos. */
export const trataYo = (p: ProyeccionJugador): boolean => soyRey(p) || miFaccion(p)?.embajadorId === p.heroeId;

export type Miembro = NonNullable<Faccion['miembros']>[number];
const miFicha = (p: ProyeccionJugador): Miembro | undefined => miFaccion(p)?.miembros?.find((m) => m.heroeId === p.heroeId);
/** Quien acaba de entrar: juega como los demás, pero no saca del almacén, no tiene cargos ni caravanas, no funda y no empieza guerras. */
export const soyRecluta = (p: ProyeccionJugador): boolean => miFicha(p)?.rango === 'recluta';
export const puedeTenerCargo = (m: Miembro): boolean => !m.marca && m.rango !== 'recluta';
const gobierno = (p: ProyeccionJugador): string | undefined => miFicha(p)?.cargos.find((c) => c.startsWith('gobernador@'))?.slice('gobernador@'.length);
/** Quien contesta a los que piden entrar: el Rey, el Embajador y los Gobernadores. */
export const acojo = (p: ProyeccionJugador): boolean => trataYo(p) || gobierno(p) !== undefined;
/** A un Recluta lo ascienden y lo echan el Rey, el Embajador y el Gobernador de la ciudad donde vive. */
export const mandoEnRecluta = (p: ProyeccionJugador, m: Miembro): boolean => m.rango === 'recluta' && (trataYo(p) || (m.residenciaId !== undefined && m.residenciaId === gobierno(p)));

/** Una Facción como la conoce el cliente: completa o, si no llega, lo que dice de ella el directorio. */
export function laFaccion(p: ProyeccionJugador, id: string): Faccion | undefined {
  const d = p.directorioFacciones?.find((f) => f.id === id);
  return p.facciones.find((f) => f.id === id) ?? (d && { id: d.id, nombre: d.nombre, sigilo: d.sigilo, nivel: d.nivel, esBot: d.esBot, puerta: d.puerta, busca: d.busca });
}
export const nombreDeFaccion = (p: ProyeccionJugador, id: string): string => laFaccion(p, id)?.nombre ?? id;
export const colorDeFaccion = (p: ProyeccionJugador, id: string): string => faccionColor(id, [...p.facciones, ...(p.directorioFacciones ?? [])]);
export const ciudadanosDe = (p: ProyeccionJugador, id: string): number => p.directorioFacciones?.find((f) => f.id === id)?.ciudadanos ?? p.facciones.find((f) => f.id === id)?.ciudadanosIds?.length ?? 0;
export const llena = (p: ProyeccionJugador, id: string): boolean => { const d = p.directorioFacciones?.find((f) => f.id === id); return d?.ciudadanosMaximo !== undefined && ciudadanosDe(p, id) >= d.ciudadanosMaximo; };
export const esDeBots = (p: ProyeccionJugador, id: string): boolean => Boolean(laFaccion(p, id)?.esBot || p.directorioFacciones?.find((f) => f.id === id)?.esBot);

interface ReglasReputacion { penalizacionRomperAlianza: number; penalizacionGuerraTrasRomperAlianza: number; ventanaGuerraTrasRomperAlianzaDias: number; bonusLiberarVasalloVoluntario: number; penalizacionRebelionParaSenora: number; penalizacionAtaqueSinGuerra: number; umbralBajoParaEmbajador: number; bonusPrimerTratoDelDia: number; valorMinimoPrimerTratoOro: number }
export const reglasReputacion = (): ReglasReputacion | null => bloqueDeDatos<ReglasReputacion>('REPUTACION');

/** Lo que le queda a una propuesta, en tiempo real. */
export const plazo = (expiraEn: number, ahora: number): string => `caduca en ${textoEnTiempoReal(expiraEn - ahora)}`;

/** Lo que le falta a quien salió de una Facción para poder entrar en otra; vacío, si ya puede. Fundar la suya puede siempre. */
export const esperaParaEntrar = (p: ProyeccionJugador): string => { const falta = (p.heroe.faccionLibreEn ?? 0) - p.instante; return falta > 0 ? textoEnTiempoReal(falta) : ''; };

interface PlazaConocida { id: string; faccionId: string; nombre: string; nivel: number; posicion: { x: number; y: number }; recordada: boolean }
/** Las plazas que el cliente conoce: las que tiene dentro, las que ve y las que recuerda (lo visto ahora gana a lo recordado). El motor no dice cuántas tiene cada Facción. */
export function plazasConocidas(p: ProyeccionJugador): PlazaConocida[] {
  const m = new Map<string, PlazaConocida>();
  for (const a of p.asentamientosConocidos) m.set(a.asentamientoId, { id: a.asentamientoId, faccionId: a.faccionId, nombre: a.nombre ?? '', nivel: a.nivel, posicion: a.posicion, recordada: true });
  for (const a of [...(p.plazasPropias ?? []), ...p.asentamientos, ...p.asentamientosAvistados]) m.set(a.id, { id: a.id, faccionId: a.faccionId, nombre: a.nombre ?? '', nivel: a.nivel, posicion: a.posicion, recordada: false });
  return [...m.values()];
}
/** Las ciudades que tu Facción tiene ahora, de la más cercana a `desde` a la más lejana. */
export const nuestrasCiudades = (p: ProyeccionJugador, desde?: Point): PlazaConocida[] =>
  plazasConocidas(p).filter((x) => p.faccionId && x.faccionId === p.faccionId).sort((a, b) => (desde ? distancia(a.posicion, desde) - distancia(b.posicion, desde) : 0));

// ---------------------------------------------------------------- los tratos

/** Qué es esa Facción para la tuya. `senora`: la vuestra; `vasalla`: ella os sirve. */
export type Lazo = 'alianza' | 'guerra' | 'vasalla' | 'senora' | 'comercio';
export interface Trato { otraId: string; lazo: Lazo; relacion?: RelacionPolitica }

const activas = (p: ProyeccionJugador): RelacionPolitica[] => (p.relaciones ?? []).filter((r) => r.estado === 'activa');

/** Con quién tenéis trato, uno por Facción: la alianza, la guerra o el vasallaje van por delante del acuerdo comercial. */
export function tratos(p: ProyeccionJugador): Trato[] {
  const yo = p.faccionId, m = new Map<string, Trato>();
  for (const r of activas(p)) {
    if (r.faccionAId !== yo && r.faccionBId !== yo) continue;
    const otraId = r.faccionAId === yo ? r.faccionBId : r.faccionAId;
    m.set(otraId, { otraId, relacion: r, lazo: r.tipo === 'vasallaje' ? (r.faccionAId === yo ? 'vasalla' : 'senora') : (r.tipo as 'alianza' | 'guerra') });
  }
  for (const { faccionId } of miFaccion(p)?.acuerdosComerciales ?? []) if (!m.has(faccionId)) m.set(faccionId, { otraId: faccionId, lazo: 'comercio' });
  return [...m.values()];
}
export const tratoCon = (p: ProyeccionJugador, id: string): Trato | undefined => tratos(p).find((t) => t.otraId === id);

export type Clase = 'alianza' | 'guerra' | 'vasallaje' | 'comercio';
export const claseDe = (l: Lazo): Clase => (l === 'vasalla' || l === 'senora' ? 'vasallaje' : l);
/** La señora de una Facción, si es vasalla de alguien. */
export const senoraDe = (p: ProyeccionJugador, id: string): string | undefined => activas(p).find((r) => r.tipo === 'vasallaje' && r.faccionBId === id)?.faccionAId;
/** Los tratos de una clase. En las guerras, cada señora con sus vasallas detrás. */
export function deClase(p: ProyeccionJugador, clase: Clase): Trato[] {
  const l = tratos(p).filter((t) => claseDe(t.lazo) === clase);
  return clase === 'guerra' ? frentes(p, l).flat() : l;
}
/** Las guerras por frentes: una señora y sus vasallas. */
export function frentes(p: ProyeccionJugador, l: Trato[]): Trato[][] {
  const ids = new Set(l.map((t) => t.otraId)), cabezas = l.filter((t) => !ids.has(senoraDe(p, t.otraId) ?? ''));
  return cabezas.map((c) => [c, ...l.filter((t) => senoraDe(p, t.otraId) === c.otraId)]);
}
/** Las que ya han firmado la paz con vosotros. */
export const ofrecenPaz = (p: ProyeccionJugador): Trato[] => tratos(p).filter((t) => t.lazo === 'guerra' && t.relacion?.pazPropuestaPor === t.otraId);
/** A quién arrastra una guerra con esa Facción: ella, su señora y las demás vasallas de la casa, salvo con las que ya hay otra cosa que comercio. */
export function bandoDe(p: ProyeccionJugador, id: string): string[] {
  const cabeza = senoraDe(p, id) ?? id, casa = [cabeza, ...activas(p).filter((r) => r.tipo === 'vasallaje' && r.faccionAId === cabeza).map((r) => r.faccionBId)];
  return [id, ...casa.filter((x) => x !== id && x !== p.faccionId && (tratoCon(p, x)?.lazo ?? 'comercio') === 'comercio')];
}

/** Las alianzas activas de una Facción, las que topa su prestigio (el vasallaje no cuenta). */
export const alianzasActivas = (p: ProyeccionJugador, id: string): number => activas(p).filter((r) => r.tipo === 'alianza' && (r.faccionAId === id || r.faccionBId === id)).length;
const cabeAlianza = (p: ProyeccionJugador, f: Faccion | undefined): boolean => f?.topeAlianzas === undefined || alianzasActivas(p, f.id) < f.topeAlianzas;

// ---------------------------------------------------------------- las propuestas

export type TipoPropuesta = 'alianza' | 'vasallaje' | 'comercio' | 'anexion' | 'fusion';
export interface Propuesta { id: string; tipo: TipoPropuesta; otraId: string; recibida: boolean; expiraEn: number; tributo?: { recurso: string; cantidadPorMinuto: number }; nombre?: string; reyId?: string }

/** Las que hace o recibe tu Facción, de las tres listas del motor; la que antes caduca, primero. */
export function propuestas(p: ProyeccionJugador): Propuesta[] {
  const yo = p.faccionId, lados = (a: string, b: string): { otraId: string; recibida: boolean } => (a === yo ? { otraId: b, recibida: false } : { otraId: a, recibida: true });
  return [
    ...(p.propuestasRelacion ?? []).map((x) => ({ id: x.id, tipo: x.tipo, expiraEn: x.expiraEn, tributo: x.tributo, ...lados(x.faccionAId, x.faccionBId) })),
    ...(p.propuestasAnexion ?? []).map((x) => ({ id: x.id, tipo: 'anexion' as const, expiraEn: x.expiraEn, ...lados(x.absorbenteId, x.absorbidaId) })),
    ...(p.propuestasFusion ?? []).map((x) => ({ id: x.id, tipo: 'fusion' as const, expiraEn: x.expiraEn, nombre: x.nuevoNombre, reyId: x.nuevoReyId, ...lados(x.faccionAId, x.faccionBId) })),
  ].sort((a, b) => a.expiraEn - b.expiraEn);
}

/** Por qué no se puede firmar una propuesta recibida (una alianza que a una de las dos ya no le cabe); vacío si se puede. */
export function noSeFirma(p: ProyeccionJugador, x: Propuesta): string {
  if (x.tipo !== 'alianza') return '';
  return !cabeAlianza(p, miFaccion(p)) ? 'Ya no os cabe otra alianza.' : cabeAlianza(p, laFaccion(p, x.otraId)) ? '' : `A ${nombreDeFaccion(p, x.otraId)} ya no le cabe otra alianza.`;
}

/** Lo que tu héroe puede proponer a esa Facción, en orden, y lo que ahora mismo lo impide (vacío si se puede). Lo que no tiene sentido con ella no sale. */
export function proponibles(p: ProyeccionJugador, otraId: string): [TipoPropuesta | 'guerra', string][] {
  const mia = miFaccion(p), otra = p.facciones.find((f) => f.id === otraId), lazo = tratoCon(p, otraId)?.lazo;
  if (!mia || !trataYo(p) || otraId === mia.id || otra?.derrotadaPor !== undefined) return [];
  const enCurso = propuestas(p), con = (t: TipoPropuesta): boolean => enCurso.some((x) => x.tipo === t && x.otraId === otraId), libre = !lazo || lazo === 'comercio';
  // con una propuesta de alianza o de vasallaje en curso entre las dos, el motor no admite otra de esas
  const pacto = con('alianza') || con('vasallaje') ? 'Ya hay una propuesta' : '';
  const l: [TipoPropuesta | 'guerra', string][] = [];
  if (lazo !== 'guerra' && !tieneAcuerdoComercial(p, otraId)) l.push(['comercio', con('comercio') ? 'Ya está propuesto' : '']);
  if (libre) {
    l.push(['alianza', pacto || ((mia.reputacion ?? 0) < (reglasReputacion()?.umbralBajoParaEmbajador ?? -Infinity) ? 'Vuestra reputación es muy baja' : !cabeAlianza(p, mia) ? 'No os cabe otra alianza' : cabeAlianza(p, otra) ? '' : 'No les cabe otra alianza')]);
    l.push(['vasallaje', pacto]);
  }
  // una vasalla de otra casa no se puede absorber ni fundir; en la fusión, además, ninguna de las dos
  const ajena = (a: string, b: string): boolean => { const s = senoraDe(p, a); return s !== undefined && s !== b; };
  if (otra?.reyId && !ajena(otraId, mia.id)) {
    l.push(['anexion', (p.propuestasAnexion ?? []).some((x) => x.absorbenteId === otraId || x.absorbidaId === otraId) ? 'Ya hay una propuesta' : '']);
    if (soyRey(p) && !ajena(mia.id, otraId)) l.push(['fusion', (p.propuestasFusion ?? []).some((x) => x.faccionAId === otraId || x.faccionBId === otraId) ? 'Ya hay una propuesta' : '']);
  }
  if (libre) l.push(['guerra', '']);
  return l;
}

// ---------------------------------------------------------------- las demás

/** Hay contacto con una Facción si está en vuestra Liga, tenéis trato o conocéis alguna de sus plazas. Sin él, el cliente solo enseña su nombre, su nivel y cuántos son. */
export function contactos(p: ProyeccionJugador): Set<string> {
  const s = new Set([...tratos(p).map((t) => t.otraId), ...plazasConocidas(p).map((x) => x.faccionId), ...(miFaccion(p)?.liga?.miembrosIds ?? [])]);
  s.delete(p.faccionId ?? '');
  return s;
}

/** Las demás Facciones del mundo: las vivas delante y, de esas, las de más gente. */
export function lasDemas(p: ProyeccionJugador): Faccion[] {
  const ids = new Set([...p.facciones.map((f) => f.id), ...(p.directorioFacciones ?? []).filter((d) => !d.derrotada).map((d) => d.id)]);
  ids.delete(p.faccionId ?? '');
  return [...ids].map((id) => laFaccion(p, id)!).sort((a, b) => Number(a.derrotadaPor !== undefined) - Number(b.derrotadaPor !== undefined) || ciudadanosDe(p, b.id) - ciudadanosDe(p, a.id) || a.nombre.localeCompare(b.nombre));
}

/** Los títulos del mundo, por su id. */
export const TITULO: Record<string, string> = { faccionMasGrande: 'La más grande', mayorPoderEconomico: 'La más rica', mayorEjercito: 'Mayor ejército', granRey: 'Gran Rey', mecenasAedas: 'Mecenas de los Aedas' };
