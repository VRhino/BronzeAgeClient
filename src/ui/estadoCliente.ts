import type { MapaGenerado } from '../terreno';
import type { ProyeccionJugador } from '../apiCliente';

export interface EstadoClienteJugador {
  usuarioActivo: string;
  gameIdActivo: string;
  /** El nombre que el administrador le puso a la partida activa; vacío = se usa el `gameId`. */
  nombrePartidaActiva: string;
  mapaCache: { id: string; mapa: MapaGenerado } | null;
  modoVista: 'mundo' | 'asentamiento';
  proyeccionUltima: ProyeccionJugador | null;
  /** La última proyección vino `sinHeroe`: la membresía aún no tiene héroe (`proyeccionUltima` queda `null`). */
  sinHeroe: boolean;
  modoFundacionActivo: boolean;
  posicionFundacion: { x: number; y: number } | null;
}

/** Cuánto tiempo de MUNDO pasa por cada ms real (1 = el mundo va a ritmo real). Lo mide cada sondeo; el backend puede acelerar el mundo (`INTERVALO_TICK_MS`),
 * y entonces un plazo «de 10 min de mundo» dura segundos de verdad. */
let ritmoMundo = 1;
let medida: { instante: number; real: number } | null = null;

/** Anota la medida de cada proyección (`instante` de mundo) y actualiza el ritmo con al menos 2 s reales entre medidas; entero, para que lo que tarda la red no mueva los plazos. */
export function medirRitmoDeMundo(instante: number, real = Date.now()): void {
  if (medida && real - medida.real >= 2000) {
    if (instante > medida.instante) ritmoMundo = Math.max(1, Math.round((instante - medida.instante) / (real - medida.real)));
    medida = { instante, real };
  } else if (!medida) medida = { instante, real };
}

/** Cuántos ms de mundo corren por cada ms real (lo medido; 1 hasta tener dos medidas). */
export function ritmoDelMundo(): number {
  return ritmoMundo;
}

/** La fecha real (ms) de un instante del mundo, sabiendo cuál es el de ahora. */
export const fechaReal = (instante: number, ahora: number): number => Date.now() - (ahora - instante) / ritmoMundo;
/** El día de una fecha real, por su distancia a hoy: «Hoy», «Ayer», «Hace 3 días». */
export function diaDe(fecha: number): string {
  const dias = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(fecha).setHours(0, 0, 0, 0)) / 86_400_000);
  return dias < 1 ? 'Hoy' : dias === 1 ? 'Ayer' : `Hace ${dias} días`;
}

/** Un plazo de mundo (ms) dicho en tiempo REAL: «5 s», «2 min», «3 h», «2 d». */
export function textoEnTiempoReal(msDeMundo: number): string {
  const s = Math.max(0, Math.ceil(msDeMundo / ritmoMundo / 1000));
  if (s < 90) return `${s} s`;
  const min = Math.ceil(s / 60);
  if (min < 120) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} d`;
}

export const estadoCliente: EstadoClienteJugador = {
  usuarioActivo: '',
  gameIdActivo: 'local',
  nombrePartidaActiva: '',
  mapaCache: null,
  modoVista: 'mundo',
  proyeccionUltima: null,
  sinHeroe: false,
  modoFundacionActivo: false,
  posicionFundacion: null,
};
