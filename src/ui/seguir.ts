// «Seguir» a otra columna del mapa (solo cliente): cada segundo se manda marchar a donde está ahora, mientras siga a la vista.
// Se corta si el jugador lo apaga o da otra orden de movimiento, si el objetivo se pierde de vista o si tu columna ya no está en el mapa.
import type { ProyeccionJugador } from '../apiCliente';
import { miColumna } from './ejercitos';
import { caravanaEnElMapa } from '../mundo/caravanas';

type Punto = { x: number; y: number };
/** Cuánto ha de moverse el objetivo desde la última orden para repetirla (unidades del mapa). */
const UMBRAL_SEGUIR = 0.5;

export interface Seguimiento { id: string; nombre: string; ultimaOrden: Punto | null }
export type PasoSeguir = { accion: 'parar' } | { accion: 'nada' } | { accion: 'marchar'; punto: Punto };

/** Por qué no puedes seguir a nadie (vacío = puedes): solo la columna personal o el Líder de un ejército decide a dónde va; una formación no se mueve. */
export function motivoParaSeguir(p: ProyeccionJugador): string {
  const mi = miColumna(p);
  return !mi ? 'Sal al mundo con tu columna.' : mi.formacion ? 'Tu formación espera a ser ejército: no se mueve.'
    : mi.tipo === 'ejercito' && mi.liderId !== p.heroeId ? 'Solo el Líder decide a dónde va el ejército.' : '';
}
export const puedeSeguir = (p: ProyeccionJugador): boolean => motivoParaSeguir(p) === '';

/** Qué hace el tick: parar (objetivo perdido o columna fuera del mapa), nada (ya a la puerta, o el objetivo apenas se movió) o marchar a su posición. */
export function pasoDeSeguir(p: ProyeccionJugador, s: Seguimiento, radioPuerta: number): PasoSeguir {
  const mi = miColumna(p);
  // columna o caravana, ajena (avistada) o de tu Facción; tu caravana, mientras esté suelta en el mapa
  const objetivo = [...(p.ejercitosAvistados ?? []), ...p.ejercitos, ...(p.caravanasAvistadas ?? []), ...p.caravanas.filter(caravanaEnElMapa)].find((x) => x.id === s.id);
  if (!mi || !objetivo || !puedeSeguir(p)) return { accion: 'parar' };
  const punto = objetivo.posicionActual;
  if (Math.hypot(mi.posicionActual.x - punto.x, mi.posicionActual.y - punto.y) <= radioPuerta) return { accion: 'nada' };
  const quieto = s.ultimaOrden && Math.hypot(s.ultimaOrden.x - punto.x, s.ultimaOrden.y - punto.y) <= UMBRAL_SEGUIR;
  // si no vas hacia allí (te paraste o llegaste a la última orden) se repite aunque el objetivo siga quieto
  return quieto && mi.estado === 'marchando' ? { accion: 'nada' } : { accion: 'marchar', punto };
}

let actual: Seguimiento | null = null;
let reloj: ReturnType<typeof setInterval> | undefined;
let enCurso = false;

export const quienSigo = (): string | null => actual?.id ?? null;
export const nombreSeguido = (): string | null => actual?.nombre ?? null;

function pintarIndicador(): void {
  const pantalla = document.querySelector<HTMLElement>('.mapa-screen');
  pantalla?.querySelector('.mapa-siguiendo')?.remove();
  if (!actual || !pantalla) return;
  const el = document.createElement('div');
  el.className = 'mapa-siguiendo';
  el.setAttribute('role', 'status');
  el.append(`Siguiendo a ${actual.nombre} `);
  const parar = document.createElement('button');
  parar.type = 'button';
  parar.textContent = 'Dejar de seguir';
  parar.addEventListener('click', () => dejarDeSeguir());
  el.append(parar);
  pantalla.append(el);
}

export function dejarDeSeguir(): void {
  if (!actual) return;
  actual = null;
  clearInterval(reloj);
  document.querySelector('.mapa-siguiendo')?.remove();
}

/** Empieza a seguir a `id`. `marchar` manda la orden (sin refrescar todo: el sondeo del mapa ya lo hace) y dice si se aceptó; `proyeccion` da la última vista.
 * shortcut: el sondeo de 1 s vive solo mientras el juego está abierto en el mapa; si lo usan muchos jugadores, mejor un seguimiento en el motor. */
export function seguirA(id: string, nombre: string, proyeccion: () => ProyeccionJugador | null, marchar: (punto: Punto) => Promise<boolean>, alParar: (motivo: string) => void, radioPuerta: () => number): void {
  dejarDeSeguir();
  actual = { id, nombre, ultimaOrden: null };
  pintarIndicador();
  const tick = async (): Promise<void> => {
    const p = proyeccion();
    const s = actual;
    if (!s || enCurso) return;
    const paso = !p || !document.querySelector('.mapa-screen') ? { accion: 'parar' as const } : pasoDeSeguir(p, s, radioPuerta());
    if (paso.accion === 'parar') { dejarDeSeguir(); alParar(`Dejas de seguir a ${s.nombre}.`); return; }
    if (paso.accion !== 'marchar') return;
    enCurso = true;
    const ok = await marchar(paso.punto).catch(() => false);
    enCurso = false;
    if (actual !== s) return;
    if (ok) s.ultimaOrden = paso.punto;
    else { dejarDeSeguir(); alParar(`Dejas de seguir a ${s.nombre}: no se pudo marchar.`); }
  };
  reloj = setInterval(() => void tick(), 1000);
  void tick();
}
