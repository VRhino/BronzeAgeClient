// El protocolo entre el cliente y el servidor de batallas (docs/Analisis_Batallas_Bandidos.md §4.3): JSON por WebSocket, en
// `/batalla/<battleId>`, con la versión en `v`. Es de este repo, fuera del contrato del motor; el cliente lo importa.
// Mover y atacar (andando o a la carrera), alto, formación y listo. Antes de empezar, mover despliega: pone el bloque allí, cerca de la placa.
// La retirada llega después. En una batalla de caravana (§3.10.1): mover un carro de tu bando y votar la rendición.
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
  /** Solo en una batalla de caravana: sus carros y, por bando, los votos de rendición y los jugadores conectados. */
  carros: CarroVisto[];
  rendicion: Record<Lado, { votos: number; conectados: number }> | null;
}

/** Un rectángulo del campo (m): su centro, el eje de su fondo (unitario, hacia el borde de detrás de su bando), su ancho de lado a lado y
 * su fondo. */
export interface Rect {
  x: number;
  y: number;
  eje: { x: number; y: number };
  ancho: number;
  fondo: number;
}

/** Un carro (`car-N:i`, el `carro_id` del ticket): quién lo controla, la barra de conquista (0-100) del que lo toma, si está disputado (los
 * dos bandos en su círculo), los segundos que lleva asegurándose (de 60) y, si ya se aseguró, para quién. */
export interface CarroVisto {
  id: string;
  x: number;
  y: number;
  dueno: Lado;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
  asegurando: number;
  asegurado: Lado | null;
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
  /** El rectángulo de tu placa en el que despliegas antes de empezar. */
  despliegue: Rect;
  /** Solo en una batalla de caravana: el rectángulo en el que salen los carros de cada bando que lleva alguno. */
  arranques: Partial<Record<Lado, Rect>> | null;
  /** Las formaciones que puede tomar cada uno de tus bloques. */
  formaciones: Record<string, string[]>;
  /** Solo en una batalla de caravana: el círculo de llegada de cada bando y el radio (m) del círculo de influencia de un carro. */
  llegadas: Record<Lado, { x: number; y: number; radio: number }> | null;
  radioCarro: number;
}

export type Razon = 'aniquilacion' | 'tiempo_agotado' | 'rendicion' | 'todos_asegurados';
export interface Fin {
  /** null: empate (en una caravana, con todos asegurados o con el tiempo). */
  ganador: Lado | null;
  razon: Razon;
  /** En una caravana, cada carro y el bando que se lo queda. */
  carros: { id: string; lado: Lado }[];
  escuadras: { squadId: string; desplegados: number; supervivientes: number; muertos: number }[];
}

/** `correr`: a la carrera (doble clic derecho); llegar corriendo al contacto es una carga. */
export type Accion = { mover: { x: number; y: number }; correr?: boolean } | { atacar: { bloque: string }; correr?: boolean } | { alto: true } | { formacion: string } | { listo: true } | { retirada: true }
  | { carro: { id: string; mover: { x: number; y: number } } } | { rendirse: boolean };
export interface Orden {
  id: number;
  bloques: string[];
  accion: Accion;
}

export type Rechazo = 'no_es_tuyo' | 'huyendo' | 'fuera_del_campo' | 'acabada' | 'no_existe' | 'formacion_no_permitida' | 'fuera_del_despliegue' | 'no_se_pisa' | 'solo_retirada' | 'carro_ajeno' | 'carro_asegurado' | 'sin_carros';

export type DelCliente = { v: number; entrar: { token: string } } | { v: number; orden: Orden };

export type DelServidor =
  | { v: number; campo: CampoDeBatalla }
  | { v: number; paso: Paso }
  | { v: number; fin: Fin }
  | { v: number; respuesta: { id: number; ok: true } | { id: number; rechazo: Rechazo } }
  | { v: number; error: string };
/** El `error` a quien vuelve a entrar después de agotar sus reintentos: ya salió de la batalla, derrotado. */
export const EXPULSADO = 'expulsado';
