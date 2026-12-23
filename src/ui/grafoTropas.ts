// Las tropas y lo que las une: de cuáles viene cada una y a cuáles lleva, según las tecnologías que piden, y su estado en una plaza. Lo pintan `reclutar.ts` y `fichaTropa.ts`.
// Una tropa B viene de A cuando B necesita la tecnología que habilita a A.
import type { ProyeccionJugador, TropaReclutable } from '../apiCliente';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { eraOrd, requisitos, type Acc, type DatosArbol } from './arbolTecnologias';

interface NodoTropa {
  id: string;
  d: TropaReclutable;
  acc: Acc;
  era: number;
  /** Las tropas de las que viene (tras la reducción transitiva) y a las que lleva. */
  todos: { de: string }[];
  hijosTodos: string[];
}
interface GrafoTropas { D: DatosArbol; nodos: Map<string, NodoTropa> }

export const DONDE_SE_RECLUTA = ['centroUrbano', 'barracon', 'galeriaDeTiro', 'caballerizas'];
const NOMBRE_EDIFICIO: Record<string, string> = { centroUrbano: 'Centro Urbano', galeriaDeTiro: 'Galería de tiro' };
export const nombreEdificio = (t: string): string => NOMBRE_EDIFICIO[t] ?? EDIFICIO_NOMBRE[t] ?? t;

export function grafoDeTropas(D: DatosArbol): GrafoTropas {
  const { reqTropa, reqTec } = requisitos(D);
  const tecReq = new Map(Object.keys(D.tec).map((id) => [id, reqTec(id)]));
  // todas las tecnologías que hay detrás de estas (sin líneas, da igual de qué tipo sea cada requisito)
  const cierre = (desde: string[]): Set<string> => {
    const s = new Set<string>();
    const v = (t: string): void => { for (const x of tecReq.get(t)?.tecs.keys() ?? []) if (!s.has(x)) { s.add(x); v(x); } };
    desde.forEach((t) => { s.add(t); v(t); });
    return s;
  };
  const accTropa = new Map(D.tropas.map((t) => [t.id, reqTropa(t)]));
  const eraTropa = (t: TropaReclutable): number => Math.max(1, ...[...accTropa.get(t.id)!.tecs.keys()].filter((x) => D.tec[x]).map((x) => eraOrd(D, D.tec[x]!.era)));
  const nodos = new Map<string, NodoTropa & { cands: { de: string }[] }>();
  for (const t of D.tropas) {
    const directas = [...accTropa.get(t.id)!.tecs.keys()].filter((x) => D.tec[x]);
    const todas = cierre(directas);
    const cands = D.tropas.filter((a) => a.tecnologia !== t.tecnologia && todas.has(a.tecnologia)).map((a) => ({ de: a.id }));
    nodos.set(t.id, { id: t.id, d: t, acc: accTropa.get(t.id)!, cands, todos: [], hijosTodos: [], era: eraTropa(t) });
  }
  const antT = new Map<string, Set<string>>();
  const antTDe = (id: string): Set<string> => {
    if (antT.has(id)) return antT.get(id)!;
    const s = new Set<string>();
    antT.set(id, s);
    for (const p of nodos.get(id)!.cands) { s.add(p.de); antTDe(p.de).forEach((x) => s.add(x)); }
    return s;
  };
  for (const n of nodos.values()) n.todos = n.cands.filter((p) => !n.cands.some((q) => q.de !== p.de && antTDe(q.de).has(p.de)));
  for (const n of nodos.values()) for (const p of n.todos) nodos.get(p.de)!.hijosTodos.push(n.id);
  return { D, nodos };
}

let grafoCache: { D: DatosArbol; g: GrafoTropas } | null = null;
export const grafoDe = (D: DatosArbol): GrafoTropas => (grafoCache?.D === D ? grafoCache.g : (grafoCache = { D, g: grafoDeTropas(D) }).g);

// ── En una plaza ─────────────────────────────────────────────────────────────

export interface EstadoPlaza {
  adoptadas: string[];
  eraMundo: string;
  /** Nivel de cada edificio de la plaza (sin él, 0). */
  niveles: Record<string, number>;
}

export function estadoPlazaDe(p: ProyeccionJugador, a: Asentamiento): EstadoPlaza | null {
  const t = p.tecnologia;
  if (!t?.propias) return null;
  const niveles: Record<string, number> = {};
  for (const x of a.edificios ?? []) if (x.estado === 'activo') niveles[x.tipo] = Math.max(niveles[x.tipo] ?? 0, x.nivelInterno ?? 1);
  return { adoptadas: t.propias.adoptadas, eraMundo: t.era, niveles };
}

/** ¿Se recluta en la plaza? Con su tecnología adoptada y su edificio al nivel (como el motor); el Centro Urbano lo tiene toda plaza. Lo demás que pide se compra o se fabrica. */
export function seRecluta(G: GrafoTropas, E: EstadoPlaza, id: string): boolean {
  const { d: t, era } = G.nodos.get(id)!;
  return era <= eraOrd(G.D, E.eraMundo) && E.adoptadas.includes(t.tecnologia) && (t.edificio === 'centroUrbano' || (E.niveles[t.edificio] ?? 0) >= t.nivelRequerido);
}
