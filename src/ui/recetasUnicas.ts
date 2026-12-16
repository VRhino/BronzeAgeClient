// TALLERES DE UNA RECETA A LA VEZ (motor 435909fc, Economia_Construccion §5.3 y §6.4). Todo taller con varias recetas en algún nivel (bodega,
// prensa, armería, fundición, curtiduría, gran fundición) trabaja una sola: la activa (`Edificio.receta`, el recurso que PRODUCE; sin elegir, la
// primera del catálogo). La elige el Gobernador o el Maestro de Obras con `elegirReceta`, que lleva ese mismo recurso producido.
// `TALLERES_DE_UNA_RECETA` da los topes por plaza solo de la bodega y la prensa: cuántos edificios de cada tipo caben (de cualquier estado) y
// cuántas recetas distintas puede trabajar la plaza según su nivel operativo; si baja de nivel y le sobran, las que sobran paran
// (`Edificio.recetaParada`). Aquí se calcula lo mismo que el motor (`recetas_unicas.rs`) para no ofrecer lo que rechazaría.
import { bloqueDeDatos, nivelesDeEdificio } from '../apiCliente';
import type { Asentamiento, Edificio } from '../tiposDominio';

/** Un tipo de `TALLERES_DE_UNA_RECETA`: cuántos caben en una plaza y cuántas recetas distintas por nivel operativo. */
interface TallerDeUnaReceta { maximoPorPlaza?: number; recetasDistintasPorNivel?: Record<string, number> }

const reglas = (alCargar?: () => void): Record<string, TallerDeUnaReceta> | null => bloqueDeDatos<Record<string, TallerDeUnaReceta>>('TALLERES_DE_UNA_RECETA', alCargar);

/** ¿Trabaja ese tipo una sola receta a la vez? Los que tienen más de una receta en algún nivel. Sin los datos todavía, no. */
export function esDeUnaReceta(tipo: string, alCargar?: () => void): boolean {
  return Object.values(nivelesDeEdificio(tipo, alCargar) ?? {}).some((n) => (n.recetas?.length ?? 0) > 1);
}

/** El recurso que produce cada receta del nivel interno del edificio, en el orden del catálogo (la primera es la de partida). */
function recetasDelNivel(e: Edificio, alCargar?: () => void): string[] {
  const recetas = nivelesDeEdificio(e.tipo, alCargar)?.[String(e.nivelInterno ?? 1)]?.recetas ?? [];
  return recetas.map((r) => r.produce);
}

/** El recurso que produce la receta que trabaja el edificio: el elegido o, sin elegir, la primera receta del NIVEL 1 sea cual sea su nivel
 * (como `receta_activa` y `receta_por_defecto` del motor). */
export function recetaActiva(e: Edificio, alCargar?: () => void): string | undefined {
  if (!esDeUnaReceta(e.tipo, alCargar)) return undefined;
  return e.receta ?? recetasDelNivel({ ...e, nivelInterno: 1 }, alCargar)[0];
}

/** Cuántas recetas distintas de ese tipo caben en ese nivel: un nivel que no está usa el más alto por debajo y, por debajo del primero, el primero.
 * Un tipo sin tabla (todos menos la bodega y la prensa) no tiene tope: `Infinity`. */
export function recetasDistintas(tipo: string, nivel: number, alCargar?: () => void): number {
  const tabla = Object.entries(reglas(alCargar)?.[tipo]?.recetasDistintasPorNivel ?? {}).map(([k, v]) => [Number(k), v] as const).sort((x, y) => x[0] - y[0]);
  if (!tabla.length) return Infinity;
  return ([...tabla].reverse().find(([n]) => n <= nivel) ?? tabla[0]!)[1];
}

/** Cuántos edificios de ese tipo caben en una plaza (de cualquier estado); `null` si no tiene tope. */
export function maximoPorPlaza(tipo: string, alCargar?: () => void): number | null {
  return reglas(alCargar)?.[tipo]?.maximoPorPlaza ?? null;
}

/** ¿La plaza ya tiene todos los edificios de ese tipo que caben (contando la cola y las obras)? */
export function topeDeEdificiosLleno(a: Asentamiento, tipo: string, alCargar?: () => void): boolean {
  const maximo = maximoPorPlaza(tipo, alCargar);
  return maximo !== null && (a.edificios ?? []).filter((x) => x.tipo === tipo).length >= maximo;
}

/** Las recetas distintas que trabajan los edificios de ese tipo de la plaza (de cualquier estado), con `cambio` puesto en uno de ellos. */
function recetasDistintasDe(a: Asentamiento, tipo: string, cambio?: { id: string; receta: string }, alCargar?: () => void): Set<string> {
  const distintas = new Set<string>();
  for (const x of a.edificios ?? []) {
    if (x.tipo !== tipo) continue;
    const receta = cambio && x.id === cambio.id ? cambio.receta : recetaActiva(x, alCargar);
    if (receta) distintas.add(receta);
  }
  return distintas;
}

/** Las recetas a las que se puede pasar el edificio ahora, por el recurso que producen (sin la que ya tiene): las de su nivel que no pasan del tope
 * de recetas distintas de la plaza en su nivel operativo, como `elegir_receta` del motor. Vacío si el taller no tiene varias recetas. */
export function recetasElegibles(a: Asentamiento, e: Edificio, alCargar?: () => void): string[] {
  if (!esDeUnaReceta(e.tipo, alCargar)) return [];
  const activa = recetaActiva(e, alCargar);
  const caben = recetasDistintas(e.tipo, a.nivelActual ?? a.nivel, alCargar);
  return recetasDelNivel(e, alCargar).filter((r) => r !== activa && recetasDistintasDe(a, e.tipo, { id: e.id, receta: r }, alCargar).size <= caben);
}
