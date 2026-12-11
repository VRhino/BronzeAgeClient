// El protocolo entre el cliente y el servidor de batallas (docs/Analisis_Batallas_Bandidos.md §4.3): JSON por WebSocket, en
// `/batalla/<battleId>`, con la versión en `v`. Es de este repo, fuera del contrato del motor; el cliente lo importa.
// Mover y atacar (andando o a la carrera), alto, formación y listo. Antes de empezar, mover despliega: pone el bloque allí, cerca de la placa.
// La retirada llega después.
// Las posiciones van en metros del campo, desde su centro (x al este, y al sur), como en la mesa.

export const VERSION = 1;
/** El cierre del servidor de batallas cuando el relé quiere retomar una batalla que ya no tiene (se reinició). */
export const PERDIDA = 4004;

export type Lado = 'atacante' | 'defensor';
export type Fase = 'esperando' | 'preparacion' | 'en_curso' | 'acabada';
export type EstadoBloque = 'firme' | 'vacilante' | 'desbandada' | 'fuera' | 'muerto';

/** Un bloque tal como lo ve el cliente. `rumbo`: radianes, el frente mira a (cos, sin). `frente` y `fondo`, en metros, con `columnas`
 * hombres de frente. `formacion`: la familia del motor (`linea`, `muro_escudos`…). */
export interface BloqueVisto {
  id: string;
  lado: Lado;
  nombre: string;
  x: number;
  y: number;
  rumbo: number;
  frente: number;
  fondo: number;
  columnas: number;
  formacion: string;
  /** Va con él su héroe. */
  heroe: boolean;
  /** El bloque mínimo de un héroe sin soldados: solo puede retirarse. */
  sinFuerza: boolean;
  soldados: number;
  moral: number;
  estado: EstadoBloque;
}

export interface Paso {
  fase: Fase;
  /** Cuándo acaba la fase (ms de reloj), o null si no tiene plazo. */
  plazo: number | null;
  bloques: BloqueVisto[];
  suministros: SuministroVisto[];
}

/** Un punto de suministro: dónde y su radio (m), su dueño (null, de nadie), lo tomado (0-100) y por quién, y si están los dos bandos dentro. */
export interface SuministroVisto {
  id: string;
  x: number;
  y: number;
  radio: number;
  dueno: Lado | null;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
}

export interface CampoDeBatalla extends Paso {
  /** El tipo de batalla, el `case` del contexto del ticket (`campamentoBandidos`, `campoAbierto`…). */
  tipo: string;
  /** Los spawns del servidor (m del campo): las placas, su radio y el eje del defensor al atacante. */
  spawns: { atacante: { x: number; y: number }; defensor: { x: number; y: number }; eje: { x: number; y: number }; radio: number };
  /** El lado del área jugable (m). */
  jugable: number;
  /** Tu bando y los bloques que mandas. */
  lado: Lado;
  tuyos: string[];
  /** El radio (m) alrededor de tu placa en el que despliegas antes de empezar. */
  despliegue: number;
  /** Las formaciones que puede tomar cada uno de tus bloques. */
  formaciones: Record<string, string[]>;
}

export interface Fin {
  ganador: Lado;
  razon: 'aniquilacion' | 'tiempo_agotado';
  escuadras: { squadId: string; desplegados: number; supervivientes: number; muertos: number }[];
}

/** `correr`: a la carrera (doble clic derecho); llegar corriendo al contacto es una carga. */
export type Accion = { mover: { x: number; y: number }; correr?: boolean } | { atacar: { bloque: string }; correr?: boolean } | { alto: true } | { formacion: string } | { listo: true } | { retirada: true };
export interface Orden {
  id: number;
  bloques: string[];
  accion: Accion;
}

export type Rechazo = 'no_es_tuyo' | 'huyendo' | 'fuera_del_campo' | 'acabada' | 'no_existe' | 'formacion_no_permitida' | 'fuera_del_despliegue' | 'no_se_pisa' | 'solo_retirada';

export type DelCliente = { v: number; entrar: { token: string } } | { v: number; orden: Orden };

export type DelServidor =
  | { v: number; campo: CampoDeBatalla }
  | { v: number; paso: Paso }
  | { v: number; fin: Fin }
  | { v: number; respuesta: { id: number; ok: true } | { id: number; rechazo: Rechazo } }
  | { v: number; error: string };
/** El `error` a quien vuelve a entrar después de agotar sus reintentos: ya salió de la batalla, derrotado. */
export const EXPULSADO = 'expulsado';
