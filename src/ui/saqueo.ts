// SAQUEO DE CARAVANAS EN CONVOCATORIA (motor 901a0a09, contrato 0.66.0): al dispararse el saqueo la caravana se para 30 s y la Facción del defensor puede unirse a la batalla
// (`unirseABatalla`, el mismo camino que la ficha de una batalla del mapa). Aquí vive la lógica: quién ve el aviso urgente, la cuenta atrás, el texto y el «¡Asaltada!» de la flota.
// Los plazos de la convocatoria son de mundo: se dicen en tiempo real con `ritmoDelMundo`.
import type { ProyeccionJugador } from '../apiCliente';
import { bloqueDeDatos } from '../apiCliente';
import { EPOCA_CONTRATO } from '../motor/proyeccion';
import type { BatallaVisible } from '../tiposDominio';
import { ritmoDelMundo } from './estadoCliente';

/** Lo que trae `bandidos.saqueo_convocado` (el motor manda los ids con su sufijo: `campamentoId`, `caravanaId`, `battleId`; `empiezaEn` en ms del contrato). */
export interface ConvocatoriaDeSaqueo { battleId: string; caravanaId: string; empiezaEn?: number }

export const esSaqueo = (b: BatallaVisible): boolean => b.contexto.tipo === 'saqueo_caravana';
const abierta = (b: BatallaVisible): boolean => b.estado === 'convocando' || b.estado === 'asignada' || b.estado === 'en_curso';

export function convocatoriaDelHecho(payload: unknown): ConvocatoriaDeSaqueo | null {
  const q = (payload ?? {}) as Record<string, unknown>;
  if (typeof q.battleId !== 'string' || typeof q.caravanaId !== 'string') return null;
  return { battleId: q.battleId, caravanaId: q.caravanaId, empiezaEn: q.empiezaEn === undefined ? undefined : Number(q.empiezaEn) + EPOCA_CONTRATO };
}

/** ¿Lo ve este jugador? Los héroes de la Facción del defensor que aún no combaten en ella; si la batalla ya está en la proyección, solo mientras siga abierta y sea de su Facción. */
export function veElAviso(p: ProyeccionJugador | null, c: ConvocatoriaDeSaqueo): boolean {
  if (!p?.faccionId) return false;
  const b = p.batallas?.find((x) => x.battleId === c.battleId);
  return !b || (abierta(b) && b.ladoPropio === undefined && b.bandos.defensor.faccionId === p.faccionId);
}

/** Segundos REALES que quedan de convocatoria (0 si ya acabó). */
export const segundosParaEntrar = (hasta: number, ahoraMundo: number): number => Math.max(0, Math.ceil((hasta - ahoraMundo) / ritmoDelMundo() / 1000));

/** «0:24». */
export const reloj = (segundos: number): string => `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

/** Lo que queda de la convocatoria, de 0 a 1, contra su duración (`BATALLA.convocatoriaSegundos`, de mundo); 1 si el balance aún no llegó. */
export function fraccionQueQueda(hasta: number, ahoraMundo: number): number {
  const total = bloqueDeDatos<{ convocatoriaSegundos?: number }>('BATALLA')?.convocatoriaSegundos;
  return total ? Math.min(1, Math.max(0, (hasta - ahoraMundo) / (total * 1000))) : 1;
}

/** Cuándo acaba la convocatoria: la de la batalla si ya llegó a la proyección; si no, la que dice el hecho. */
export const convocatoriaHasta = (p: ProyeccionJugador, c: { battleId: string; empiezaEn?: number }): number | undefined => p.batallas?.find((b) => b.battleId === c.battleId)?.convocatoriaHasta ?? c.empiezaEn;

/** Qué enseña el aviso ahora: el reloj mientras dura la convocatoria; «Entrar» si la batalla sigue abierta y el motor admite entrar (`ladoParaUnirse`); nada si no. */
export type FaseDelAviso = { fase: 'convocatoria'; segundos: number; fraccion: number } | { fase: 'entrar' } | null;
export function faseDelAviso(p: ProyeccionJugador, c: { battleId: string; empiezaEn?: number }, ahoraMundo: number): FaseDelAviso {
  const b = p.batallas?.find((x) => x.battleId === c.battleId);
  if (b && (!abierta(b) || b.ladoPropio !== undefined)) return null;
  const hasta = convocatoriaHasta(p, c);
  if (hasta !== undefined && hasta > ahoraMundo && (!b || b.estado === 'convocando')) return { fase: 'convocatoria', segundos: segundosParaEntrar(hasta, ahoraMundo), fraccion: fraccionQueQueda(hasta, ahoraMundo) };
  return b && b.ladoParaUnirse !== undefined ? { fase: 'entrar' } : null;
}

/** «Asaltan tu caravana de Eretria» (el destino de la caravana); sin ella a la vista, «una caravana de tu Facción». */
export function textoDelAviso(p: ProyeccionJugador, caravanaId: string): string {
  const c = p.caravanas.find((x) => x.id === caravanaId);
  if (!c) return 'Asaltan una caravana de tu Facción';
  const id = c.destinoAsentamientoId ?? c.origenAsentamientoId;
  const plaza = p.asentamientos.find((x) => x.id === id)?.nombre ?? p.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre;
  return plaza ? `Asaltan tu caravana de ${plaza}` : 'Asaltan tu caravana';
}

/** La batalla de saqueo abierta que tiene parada esta caravana, si la hay («¡Asaltada!» en la flota). */
export const saqueoDeCaravana = (p: ProyeccionJugador, caravanaId: string): BatallaVisible | undefined =>
  p.batallas?.find((b) => esSaqueo(b) && abierta(b) && b.bloqueoCaravanaIds?.includes(caravanaId));

/** El texto de «¡Asaltada!»: con la cuenta atrás hasta que empieza la batalla; ya empezada, sin ella. */
export function textoAsaltada(b: BatallaVisible, ahoraMundo: number): string {
  const falta = b.estado === 'convocando' && b.convocatoriaHasta !== undefined ? segundosParaEntrar(b.convocatoriaHasta, ahoraMundo) : 0;
  return falta > 0 ? `¡Asaltada! · ${reloj(falta)}` : '¡Asaltada! · en batalla';
}

/** Qué impide unirse a una batalla de saqueo: lo decide el motor (`ladoParaUnirse`: relación, sitio y cupo); vacío = puedes. */
export const impideUnirseASaqueo = (b: BatallaVisible): string => (b.ladoParaUnirse !== undefined ? '' : 'Ahora no puedes unirte a esta batalla: ya combates en ella, no llegas o no es de tu bando.');

// ---------------------------------------------------------------- las convocatorias del orden público (fase 3)

/** Lo que traen las convocatorias del orden: `orden.ocupacion_convocada` (los rebeldes intentan ocupar: se defiende), `orden.recuperacion_convocada` (se recupera), `orden.levantamiento_empieza`
 * (los rebeldes asaltan la plaza: se defiende) y `orden.retoma_convocada` (se retoma una plaza tomada); `heroeId` es quien lanzó la recuperación o la retoma. Los ids llegan con su sufijo. */
export interface ConvocatoriaDeOrden { battleId: string; empiezaEn?: number; clase: 'defender' | 'recuperar' | 'levantamiento' | 'retomar'; plazaId: string; puebloId?: string; avanzadaId?: string; heroeId?: string }

const CLASE_DE_CONVOCATORIA: Record<string, ConvocatoriaDeOrden['clase']> = {
  'orden.ocupacion_convocada': 'defender', 'orden.recuperacion_convocada': 'recuperar', 'orden.levantamiento_empieza': 'levantamiento', 'orden.retoma_convocada': 'retomar',
};

export function convocatoriaDeOrden(codigo: string, payload: unknown): ConvocatoriaDeOrden | null {
  const q = (payload ?? {}) as Record<string, unknown>;
  const texto = (k: string): string | undefined => (typeof q[k] === 'string' ? (q[k] as string) : undefined);
  const clase = CLASE_DE_CONVOCATORIA[codigo];
  if (typeof q.battleId !== 'string' || !clase) return null;
  return {
    battleId: q.battleId, empiezaEn: q.empiezaEn === undefined ? undefined : Number(q.empiezaEn) + EPOCA_CONTRATO, clase,
    plazaId: texto('plazaId') ?? '', puebloId: texto('puebloId'), avanzadaId: texto('avanzadaId'), heroeId: texto('heroeId'),
  };
}

/** ¿Lo ve este jugador? Si la batalla ya está en la proyección, el motor dice si puede unirse (`ladoParaUnirse`: la Facción dueña y sus aliadas); si no, los de la Facción dueña de la plaza. */
// shortcut: antes de que la batalla llegue a la proyección solo avisa a la Facción dueña, no a sus aliadas (que la ven al llegar la batalla); cuando el hecho llegue también a las aliadas.
export function veElAvisoDeOrden(p: ProyeccionJugador, c: ConvocatoriaDeOrden): boolean {
  const b = p.batallas?.find((x) => x.battleId === c.battleId);
  if (b) return abierta(b) && b.ladoPropio === undefined && b.ladoParaUnirse !== undefined;
  const plaza = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((x) => x.id === c.plazaId);
  return Boolean(p.faccionId) && plaza?.faccionId === p.faccionId;
}

/** Lo que ve quien lanzó la recuperación: el reloj de los 30 s mientras la batalla siga convocándose (aunque él ya combata en ella); nada si no. */
export function faseDelLanzador(p: ProyeccionJugador, c: { battleId: string; empiezaEn?: number }, ahoraMundo: number): FaseDelAviso {
  const b = p.batallas?.find((x) => x.battleId === c.battleId);
  const hasta = convocatoriaHasta(p, c);
  return (!b || b.estado === 'convocando') && hasta !== undefined && hasta > ahoraMundo ? { fase: 'convocatoria', segundos: segundosParaEntrar(hasta, ahoraMundo), fraccion: fraccionQueQueda(hasta, ahoraMundo) } : null;
}

/** El nombre de la estructura de un hecho del orden: el del pueblo si lo tiene; si no, «la aldea», «la atalaya» o «un pueblo» (por `tipo`: 0 extractor, 1 aldea, 2 atalaya, o lo que haya en la proyección). */
export function nombreDeEstructura(p: ProyeccionJugador | null | undefined, q: { puebloId?: string; avanzadaId?: string; tipo?: number }): string {
  const pueblo = q.puebloId ? p?.pueblos?.find((x) => x.id === q.puebloId) : undefined;
  if (pueblo?.nombre) return pueblo.nombre;
  const tipo = q.tipo ?? (q.avanzadaId ? 2 : pueblo ? (pueblo.tipo === 'aldeaAgricola' ? 1 : 0) : undefined);
  return tipo === 2 ? 'la atalaya' : tipo === 1 ? 'la aldea' : 'un pueblo';
}

/** Lo que dice el aviso de una convocatoria del orden: qué estructura y de qué plaza. */
export function textoDeOrden(p: ProyeccionJugador, c: ConvocatoriaDeOrden): string {
  const plaza = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((x) => x.id === c.plazaId)?.nombre;
  if (c.clase === 'levantamiento') return `Los rebeldes asaltan ${plaza ?? 'la plaza'}.`;
  if (c.clase === 'retomar') return `Retoma ${plaza ?? 'la plaza'} de los rebeldes.`;
  const que = `${nombreDeEstructura(p, c)}${plaza ? ` de ${plaza}` : ''}`;
  return c.clase === 'defender' ? `Los rebeldes intentan ocupar ${que}: defiéndela.` : `Recupera ${que} de los rebeldes.`;
}
