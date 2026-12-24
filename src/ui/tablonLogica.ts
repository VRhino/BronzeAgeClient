// El tablón de misiones recurrentes (mecánica 55) de una plaza o de una Facción, sin pintar: 7 diarias y 7 semanales. Las individuales las acepta cada héroe del ámbito y cuentan desde
// entonces; las grupales cuentan lo de todos. Lo cumplido se cobra con `reclamarRecompensa` y el `duenoId` del tablón, aunque haya vencido el periodo.
import type { ProyeccionJugador } from '../apiCliente';
import type { DefinicionRecurrente, EstadoRecurrente, MisionRecurrente, Tablon } from '../tiposDominio';
import { miFaccion } from './faccionLogica';
import { premiosDeDiaria, premiosDeMision, type Premio } from './recompensasMision';

/** De quién es el tablón: una plaza (`as-N`) o una Facción (`f-N`). */
export interface DuenoTablon { tipo: 'plaza' | 'faccion'; id: string; tablon: Tablon }
export type Duracion = DefinicionRecurrente['duracion'];

/** Lo que se puede elegir a la vez de cada duración. */
export const MAX_ELEGIDAS = 7;

export const CARGO_NOMBRE: Record<string, string> = {
  rey: 'Rey', embajador: 'Embajador', gobernador: 'Gobernador', maestroObras: 'Maestro de Obras', maestroCaravanas: 'Maestro de Caravanas', tesorero: 'Tesorero', general: 'General',
};

/** El tablón de la plaza donde estás dentro. */
export function tablonDePlaza(p: ProyeccionJugador): DuenoTablon | undefined {
  const a = p.heroe.ubicacion.tipo === 'asentamiento' ? p.asentamientos[0] : undefined;
  return a?.tablon && { tipo: 'plaza', id: a.id, tablon: a.tablon };
}
export function tablonDeFaccion(p: ProyeccionJugador): DuenoTablon | undefined {
  const f = miFaccion(p);
  return f?.tablon && { tipo: 'faccion', id: f.id, tablon: f.tablon };
}

const gobernadorDe = (p: ProyeccionJugador, id: string): string | null | undefined => p.asentamientos.find((a) => a.id === id)?.cargos?.gobernadorId;
/** ¿Eliges tú lo de la semana que viene (el Gobernador de la plaza, el Rey de la Facción)? */
export const eligesTu = (p: ProyeccionJugador, d: DuenoTablon): boolean => (d.tipo === 'faccion' ? miFaccion(p)?.reyId : gobernadorDe(p, d.id)) === p.heroeId;

/** Por qué no cobras tú lo que es de todos los de una plaza o una Facción; vacío, si lo cobras tú. Sin Gobernador, vale cualquier vecino. */
export function quienCobra(p: ProyeccionJugador, tipo: DuenoTablon['tipo'], id: string | undefined): string {
  if (tipo === 'faccion') return miFaccion(p)?.reyId === p.heroeId ? '' : 'La cobra el Rey';
  const g = id && gobernadorDe(p, id);
  if (g) return g === p.heroeId ? '' : 'La cobra el Gobernador';
  return p.asentamientos.find((a) => a.id === id)?.casasCompradas?.includes(p.heroeId) ? '' : 'La cobra un vecino';
}

/** Tus cargos (para las misiones que solo acepta el titular de uno). */
export function misCargos(p: ProyeccionJugador, d: DuenoTablon): Set<string> {
  const f = miFaccion(p), r = new Set<string>();
  if (f?.reyId === p.heroeId) r.add('rey');
  if (f?.embajadorId === p.heroeId) r.add('embajador');
  const c = d.tipo === 'plaza' ? p.asentamientos.find((a) => a.id === d.id)?.cargos : undefined;
  for (const [k, id] of Object.entries(c ?? {})) if (id === p.heroeId) r.add(k.replace(/Id$/, ''));
  return r;
}

/** Los premios: el fijo de su tipo y la lista libre. Una individual la cobra el héroe; una grupal, la plaza o la Facción del tablón. */
export function premiosDeTablon(x: DefinicionRecurrente, d: DuenoTablon): Premio[] {
  const lista = premiosDeMision({ participacion: x.participacion, xp: x.experiencia }, x.recompensas, x.tipo === 'individual' ? 'personal' : d.tipo, x.tipo === 'grupal');
  return x.duracion === 'diaria' && x.tipo === 'individual' ? [...lista, ...premiosDeDiaria()] : lista;
}

/** Tu parte en una individual, si la aceptaste. */
export const laTuya = (p: ProyeccionJugador, m: MisionRecurrente): MisionRecurrente['aceptaciones'][number] | undefined => m.aceptaciones.find((a) => a.heroeId === p.heroeId);
export const estadoDeTablon = (p: ProyeccionJugador, m: MisionRecurrente): EstadoRecurrente | undefined => (m.definicion.tipo === 'grupal' ? m.estado : laTuya(p, m)?.estado);
/** Lo del tablón que puedes cobrar ya. */
export const cobrablesDeTablon = (p: ProyeccionJugador, d: DuenoTablon | undefined): MisionRecurrente[] =>
  (d?.tablon.misiones ?? []).filter((m) => estadoDeTablon(p, m) === 'cumplida' && (m.definicion.tipo === 'individual' || !quienCobra(p, d!.tipo, d!.id)));
