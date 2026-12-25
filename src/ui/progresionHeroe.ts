// EL NIVEL DEL HÉROE (motor fefe4014, Heroe_Y_Tropa §4.3 y §5). Del nivel 1 al 2 pide `experienciaBase`, y del n al n + 1 lo del anterior más la
// `suma` del último tramo de `incrementos` cuyo `desdeNivel` no pasa de `min(n, nivelDeTope)` (hoy 3, 6… 27, 37… 127, 147… 747, y 747 desde el
// tope), todo de `PROGRESION_HEROE`. La experiencia sale del combate, y una medalla del héroe puesta la aumenta. `Heroe.experiencia_hacia_siguiente_nivel` es lo
// que le FALTA para el siguiente (en la proyección, ya en unidades). Cada nivel hasta el tope da un punto de atributo; el Liderazgo, `liderazgo_base`.
import { bloqueDeDatos } from '../apiCliente';
import type { HeroeProyectado } from '../tiposDominio';

interface ProgresionHeroe { experienciaBase?: number; incrementos?: { desdeNivel: number; suma: number }[]; nivelDeTope?: number }

/** La experiencia que pide pasar del nivel `nivel` al siguiente; `undefined` sin los datos. */
export function experienciaParaSubir(nivel: number, alCargar?: () => void): number | undefined {
  const p = bloqueDeDatos<ProgresionHeroe>('PROGRESION_HEROE', alCargar);
  if (!p || p.experienciaBase === undefined) return undefined;
  let pide = p.experienciaBase;
  for (let n = 2; n <= Math.min(nivel, p.nivelDeTope ?? Infinity); n++) {
    pide += [...(p.incrementos ?? [])].reverse().find((t) => t.desdeNivel <= n)?.suma ?? 0;
  }
  return pide;
}

/** Lo que lleva hacia el nivel siguiente, lo que pide y el porcentaje; `null` sin los datos. */
export function progresoDeNivel(h: Pick<HeroeProyectado, 'nivel' | 'experienciaHaciaSiguienteNivel'>, alCargar?: () => void): { lleva: number; pide: number; pct: number } | null {
  const pide = experienciaParaSubir(h.nivel, alCargar);
  if (!pide) return null;
  const lleva = Math.min(pide, Math.max(0, pide - h.experienciaHaciaSiguienteNivel));
  return { lleva, pide, pct: Math.round((lleva / pide) * 100) };
}

/** ¿Da algo todavía subir de nivel? (hasta el tope: un punto de atributo y Liderazgo). */
function nivelQueDaAlgo(nivel: number, alCargar?: () => void): boolean {
  const tope = bloqueDeDatos<ProgresionHeroe>('PROGRESION_HEROE', alCargar)?.nivelDeTope;
  return tope === undefined || nivel <= tope;
}

/** El aviso de `heroe.nivel_subio { heroe, nivel }`: el nivel nuevo y lo que trae. */
export function textoDeNivelSubido(nivel: number): string {
  return nivelQueDaAlgo(nivel)
    ? `Tu héroe sube al nivel ${nivel}: más Liderazgo y un punto de atributo para repartir.`
    : `Tu héroe sube al nivel ${nivel}.`;
}
