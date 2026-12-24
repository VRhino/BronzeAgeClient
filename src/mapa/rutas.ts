// Las rutas de la Facción en el mapa: por dónde va cada caravana con encargo y en qué tramos hay bandidos cerca.
import type { ProyeccionJugador } from '../apiCliente';
import { caminoSabido } from '../mundo/tiempoDeMarcha';
import type { Caravana } from '../tiposDominio';
import { circuitoDe } from '../ui/flotaLogica';
import { aligerar } from '../ui/mapaDeRutas';
import { lugarDe } from '../ui/mercadoComun';

type Punto = { x: number; y: number };
export interface Ruta { caravana: Caravana; plazas: string[]; tramos: Punto[][]; peligro: Punto[][]; amenazan: string[] }

/** ¿Está quieta sin cargar ni descargar? */
export const estaParada = (c: Caravana): boolean => c.estado === 'esperando' && c.encargo?.fase !== 'carga' && c.encargo?.fase !== 'descarga';

/** Hasta cuántas unidades del camino amenaza un campamento de bandidos. */
const CERCA = 24;
const RATO_MS = 14;

/** Los trozos de `tramos` que pasan cerca de alguno de `bandidos`, y cuáles son. */
export function peligroEn(tramos: readonly Punto[][], bandidos: readonly { id: string; posicion: Punto }[]): { peligro: Punto[][]; amenazan: string[] } {
  const peligro: Punto[][] = [], amenazan = new Set<string>();
  for (const tramo of tramos) {
    let trozo: Punto[] = [];
    for (const q of [...tramo, null]) {
      const cerca = q ? bandidos.filter((b) => Math.hypot(b.posicion.x - q.x, b.posicion.y - q.y) < CERCA) : [];
      for (const b of cerca) amenazan.add(b.id);
      if (q && cerca.length) trozo.push(q);
      else { if (trozo.length > 1) peligro.push(trozo); trozo = []; }
    }
  }
  return { peligro, amenazan: [...amenazan] };
}

/** La caravana cuya ruta pasa más cerca de `q`, a menos de `hasta` unidades. */
export function rutaCerca(rutas: readonly Ruta[], q: Punto, hasta: number): string | null {
  const alTramo = (a: Punto, b: Punto): number => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * t - q.x, a.y + dy * t - q.y); };
  let mejor: string | null = null;
  for (const r of rutas) for (const l of r.tramos) for (let i = 1; i < l.length; i++) { const d = alTramo(l[i - 1]!, l[i]!); if (d < hasta) { hasta = d; mejor = r.caravana.id; } }
  return mejor;
}

let hechas = { caminos: null as unknown, bandidos: null as unknown, trazados: new Map<string, Omit<Ruta, 'caravana' | 'plazas'>>() }, porBuscar: (() => void)[] = [], buscando = 0;

/** Todas las caravanas con ruta o envío. Los caminos que aún no se saben se buscan a ratos cortos, y al tenerlos se llama a `alLlegar`. */
export function rutasDe(p: ProyeccionJugador, alLlegar: () => void): Ruta[] {
  if (hechas.caminos !== p.caminos || hechas.bandidos !== p.campamentosBandidos) hechas = { caminos: p.caminos, bandidos: p.campamentosBandidos, trazados: new Map() };
  const buscar = (): void => {
    for (const t0 = performance.now(); porBuscar.length && performance.now() - t0 < RATO_MS;) porBuscar.shift()!();
    buscando = porBuscar.length ? window.setTimeout(buscar) : 0;
    if (!buscando) alLlegar();
  };
  return p.caravanas.filter((c) => c.encargo).map((caravana) => {
    const { plazas } = circuitoDe(caravana)!, clave = plazas.join(), sabida = hechas.trazados.get(clave);
    if (sabida) return { caravana, plazas, ...sabida };
    const pares = (plazas.length > 2 ? plazas.map((z, i) => [z, plazas[(i + 1) % plazas.length]!]) : [plazas]).map(([a, b]) => [lugarDe(p, a!), lugarDe(p, b!)] as const);
    const caminos = pares.map(([a, b]) => (a && b ? caminoSabido(a, b, p.caminos, false) : null));
    if (caminos.some((c) => c === undefined)) {
      if (!buscando) {
        porBuscar = pares.filter((_, i) => caminos[i] === undefined).map(([a, b]) => () => void caminoSabido(a!, b!, p.caminos));
        buscando = window.setTimeout(buscar);
      }
      return { caravana, plazas, tramos: [], peligro: [], amenazan: [] };
    }
    const tramos = caminos.flatMap((c) => (c ? [aligerar(c.puntos)] : [])), trazado = { tramos, ...peligroEn(tramos, p.campamentosBandidos ?? []) };
    hechas.trazados.set(clave, trazado);
    return { caravana, plazas, ...trazado };
  });
}
