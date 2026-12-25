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
  /** Afianzada (brace): un estado, no una orden; de lanza, quieta en Línea (o Muro de escudos) con todos en su sitio. Se omite si no. */
  afianzada?: true;
  soldados: number;
  /** Los hombres a más de 0,25 m de su sitio: tríos planos `[i, dx, dy]`, en decímetros enteros respecto a su sitio, en los ejes del campo
   * (docs/Batallas_Por_Individuos.md §5.2). Se omite si ninguno (formación en campo abierto): ahorra el campo en casi todos los pasos. */
  desvios?: number[];
  /** Los hombres (índices) que pegaron en el último paso (docs/Batallas_Por_Individuos.md §6.2): el cliente anima solo a esos. Se omite si ninguno. */
  golpean?: number[];
  /** Los hombres (índices) arrollados por una carga, que aún no vuelven a su sitio: el cliente los pinta despedidos, deprisa y tambaleándose. */
  derribados?: number[];
  /** El tier de su tropa: su reposo (`REPOSO_POR_TIER`, formasDeTropa.ts). */
  tier?: number;
  /** ¡Empujad! (las de muro de escudos): los segundos que le faltan para poder volver a empujar, y los que lleva desde su último empujón (solo
   * mientras dura, para verlo). */
  empujeEspera?: number;
  /** …y lo que dura entera esa espera (s, por su tier). */
  empujeTotal?: number;
  empujon?: number;
  /** Los últimos cambios de puesto al girar (`reasignar` de `reglas.ts`), de los 2 últimos segundos: en cada uno, `de[i]` es el hombre que
   * estaba en el sitio que ahora ocupa el sitio `i`. El cliente los aplica en orden de `n`, los que no ha visto. */
  reasigna?: Reasigna[];
  /** Lo que le han roto del escudo las jabalinas (0 a 0,5), si algo. */
  escudoRoto?: number;
  /** Los proyectiles que salieron en el último paso (§7.2): del hombre `i` a `x, y`, en `vuela` s, y si dan a alguien. Se omite si ninguno. */
  disparos?: { i: number; x: number; y: number; vuela: number; acierta: boolean }[];
  moral: number;
  estado: EstadoBloque;
  /** La tropa (para su icono y su rareza) y los hombres con los que entró. */
  tropaId: string;
  iniciales: number;
  /** El héroe del que es la escuadra (la fila del Tab); null, la de nadie: bandidos, escolta de una caravana. */
  de: string | null;
  /** Los enemigos que lleva abatidos. */
  abatidos: number;
  /** Lo que hace ahora (los iconos de encima de su carta). */
  hace: Hace;
  /** Adónde va, en orden: el punto de su orden y los de su cola (Mayús+clic derecho); solo en los de tu bando, en los del enemigo, vacía. */
  ruta: { x: number; y: number }[];
  /** Si el último punto de la ruta es un sitio adonde ir (no un enemigo al que atacar), con el rumbo con que quedará si la orden lo trae: Espacio
   * pinta allí sus hombres. Solo en los de tu bando. */
  sitioFinal?: { rumbo?: number };
  /** A quién disparó en el último paso (las tropas de tiro); null, a nadie. */
  blanco: string | null;
  /** Los disparos que le quedan a cada hombre (redondeado hacia arriba: con algo, aún dispara); null, la que no es de tiro. */
  tiros: number | null;
  /** Sus modos de comportamiento (`MODOS`), solo los que se apartan de lo de siempre: en guardia, en escaramuza, sin disparar a voluntad. */
  guardia?: boolean;
  escaramuza?: boolean;
  sinVoluntad?: boolean;
  alChoque?: boolean;
  cargaYVuelta?: boolean;
  /** Solo en los de tu bando: la que su dueño (`de`, un héroe) cedió a un aliado (`a`), que la manda hasta que se la recupere. */
  cedida?: { de: string; a: string };
  /** Solo a quien pidió los gizmos (F11): cómo anda la escuadra en el servidor. */
  gizmos?: GizmosDelBloque;
  /** En el fuerte, los hombres (índices) que están en lo alto del muro o en una subida: el cliente los pinta a su altura. Se omite si ninguno. */
  arriba?: number[];
}

/** Los gizmos de una escuadra (de los dos bandos): el camino que le queda (`ruta`, también la de las enemigas), el `rastro` de su ancla, adónde fue
 * cada hombre en el último paso (`metas`, el hombre `i` en `i`; `rastro`, si va por el rastro o por un rodeo y no a su sitio), su `rezago` (m) y
 * su `freno` (lo que anda su ancla esperándolos, de 0,25 a 1). */
interface GizmosDelBloque {
  ruta: { x: number; y: number }[];
  rastro: { x: number; y: number }[];
  metas: { x: number; y: number; rastro: boolean }[];
  rezago: number;
  freno: number;
  /** A quién pegó cada hombre que pegó (§6.2): el hombre `i` al punto `x, y`; y hasta dónde llega su arma, de borde a borde (m). */
  golpes: { i: number; x: number; y: number }[];
  alcance: number;
  /** Sus proyectiles en el aire (§7.2): de dónde a dónde, si van por alto y si dan a alguien. */
  vuelos: { x0: number; y0: number; x: number; y: number; alto: boolean; acierta: boolean }[];
}

/** Los modos de comportamiento de una escuadra tuya: Guardia (mantiene el sitio, no persigue), Escaramuza (las de tiro se apartan del cuerpo a
 * cuerpo que se acerca), Disparar a voluntad (encendido, las de tiro disparan a lo que alcancen; apagado, solo al objetivo que se les manda) y Al
 * choque (las montadas que tiran y cargan, `tiraYCarga`: encendido, no tiran y atacar es ir al cuerpo a cuerpo; Víctor, 2026-12-20) y Cargar y
 * volver (la caballería, `CATEGORIA`: tras cada carga se retira, da la vuelta y vuelve a cargar al mismo; Víctor, el mismo día). */
export const MODOS = ['guardia', 'escaramuza', 'voluntad', 'choque', 'volver'] as const;
/** Las categorías de la caballería (Víctor, 2026-12-20): la ligera, rápida y de carga floja; la media; la pesada, más lenta y de carga fuerte; y
 * los carros. Lo que cambia cada una está en `REGLAS.categorias` (reglas.ts). */
export type Categoria = 'ligera' | 'media' | 'pesada' | 'carro';
/** La caballería (y los carros) de las batallas del navegador, con su categoría. */
export const CATEGORIA: Readonly<Record<string, Categoria>> = {
  carros_guerra: 'carro',
  companeros: 'pesada', caballeria_noble_persa: 'pesada',
  caballeria_asiria: 'media', caballeria_tesalia: 'media',
  exploradores_caballo: 'ligera', jinetes_asirios: 'ligera', jinetes_escitas: 'ligera', prodromos: 'ligera',
};
/** El nombre de cada categoría, para la ficha. */
export const NOMBRE_CATEGORIA: Readonly<Record<Categoria, string>> = { ligera: 'Caballería ligera', media: 'Caballería media', pesada: 'Caballería pesada', carro: 'Carros' };
/** Las tropas de lanza: las únicas que pueden afianzarse (brace) y las que pegan más a la caballería. */
/** Un cambio de puestos al girar: `n`, su número; `de[i]`, el sitio que tenía antes el hombre que pasa al sitio `i`. */
export interface Reasigna { n: number; de: number[] }

export const TROPAS_DE_LANZA: readonly string[] = ['milicia_lanceros', 'lanceros_mimbre', 'lanceros_pesados', 'hoplitas_ciudadanos', 'falangitas'];
export type Modo = (typeof MODOS)[number];

/** Lo que hace un bloque: parado, en marcha, a la carrera, combatiendo (trabado o disparando), cargando o retirándose. */
export type Hace = 'quieto' | 'marcha' | 'carrera' | 'combate' | 'carga' | 'retirada';

/** Un héroe de la batalla (las filas del Tab): `clase`, el `classDefinitionId`; `estado`, si está conectado, sin conexión (aún no entró o se
 * cortó y le quedan segundos para volver), si salió o si lo lleva un bot; `unido`, si se unió con la batalla abierta. */
export interface HeroeVisto {
  id: string;
  lado: Lado;
  nombre: string;
  clase: string;
  nivel: number;
  faccionId: string | null;
  estado: 'conectado' | 'sin_conexion' | 'salio' | 'bot';
  unido: boolean;
}

export interface Paso {
  fase: Fase;
  /** Cuándo acaba la fase (ms de reloj), o null si no tiene plazo. */
  plazo: number | null;
  bloques: BloqueVisto[];
  suministros: SuministroVisto[];
  /** Las banderas de los tipos de batalla que las tienen; en el resto, ninguna. */
  banderas: BanderaVisto[];
  /** Solo en una batalla de caravana: sus carros y, por bando, los votos de rendición y los jugadores conectados. */
  carros: CarroVisto[];
  rendicion: Record<Lado, { votos: number; conectados: number }> | null;
  /** Los héroes de la batalla: en el campo y, después, solo en el paso en que cambian. Antes de empezar, solo los de tu bando (y los
   * bloques, solo los tuyos y los de tus aliados: el enemigo no se ve hasta empezar). */
  heroes?: HeroeVisto[];
  /** Las puertas del fuerte; en el resto, ninguna. */
  puertas?: PuertaVisto[];
  /** En una plaza con empalizada: las celdas de su anillo ya caídas (`Plaza.celdas`). */
  estacas?: number[];
  /** Los juegos de escalas del fuerte; en el resto, ninguno. */
  escalas?: EscalaVisto[];
  /** Las torres de asedio del fuerte y la ciudadela; en el resto, ninguna. */
  torres?: TorreVisto[];
}

/** Una torre de asedio (docs/Batallas_Por_Individuos.md, «Las torres de asedio»): parada, empujada por la escuadra `lleva` (hacia el sitio
 * marcado `sitio`, si se le mandó), arrimada al muro en el suyo, con el puente bajado, o rota. `vida`, lo que le queda (0-1). */
export interface TorreVisto {
  id: string;
  x: number;
  y: number;
  rumbo: number;
  estado: 'parada' | 'empujada' | 'arrimada' | 'rota';
  lleva?: string;
  sitio?: number;
  vida: number;
  /** El ariete (`ARIETE`, `torres.ts`), que no se arrima: `golpea`, mientras golpea una puerta. */
  ariete?: true;
  golpea?: true;
}

/** Un juego de escalas (docs/Batallas_Por_Individuos.md, «Las escalas»): tirado en el suelo, a cuestas de la escuadra `lleva`, apoyándose
 * (`apoyo`, 0-1), apoyado en el muro o roto. `sitio`, la caja de la escala en el muro (su `giro`, de abajo arriba); `empuje` (0-1), lo que
 * lleva el defensor tirándola; `caidas`, las veces que ha caído. */
export interface EscalaVisto {
  id: string;
  x: number;
  y: number;
  rumbo: number;
  estado: 'suelo' | 'llevada' | 'apoyando' | 'puesta' | 'rota';
  lleva?: string;
  sitio?: { x: number; y: number; ancho: number; fondo: number; giro: number };
  apoyo?: number;
  empuje?: number;
  caidas: number;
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
  /** El bando del que salió (para ver si se lo robaste o te lo robaron) y el que lo controla ahora. */
  de: Lado;
  dueno: Lado;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
  asegurando: number;
  asegurado: Lado | null;
  /** El héroe que lo tiene elegido (solo él lo manda hasta que lo suelte). Se omite si nadie. */
  tiene?: string;
  /** Un carro de los bandidos que se escapó: ya no está en el campo. */
  escapado?: true;
}

/** Un punto de suministro: dónde y su radio (m), el bando en cuya salida está, su dueño (null, de nadie), lo tomado (0-100) y por quién, y si están
 * los dos bandos dentro. */
export interface SuministroVisto {
  id: string;
  x: number;
  y: number;
  radio: number;
  de: Lado;
  dueno: Lado | null;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
}

/** Una puerta del fuerte: cerrada, abierta o rota; de quién es (quien la abre y la cierra) y, si alguien le está tomando el torreón, quién y
 * cuánto lleva (0-1). */
export interface PuertaVisto {
  id: string;
  nombre: string;
  x: number;
  y: number;
  abierta: boolean;
  rota: boolean;
  dueno: Lado;
  toma?: { lado: Lado; progreso: number };
}

/** Una bandera (`defensor-A`, `atacante-A`…): como un suministro, con su dueño, lo tomado (0-100) y por quién y si está disputada; `de`, el bando
 * del que es; `base`, si es su base (tomar la del otro gana); `bloqueada`, si aún no se puede tomar (la base del defensor, con sus otras banderas en pie). */
export interface BanderaVisto {
  id: string;
  x: number;
  y: number;
  radio: number;
  de: Lado;
  base: boolean;
  bloqueada: boolean;
  /** La del centro de un pueblo: empieza de nadie (`dueno` null). */
  centro?: boolean;
  /** Una hoguera de un campamento de bandidos: su `dueno`, el atacante si la apagó. */
  hoguera?: boolean;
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
  /** Tu héroe, tu bando y los bloques que mandas (también los que te cede un aliado; no los que tú cedes). */
  heroe: string;
  lado: Lado;
  tuyos: string[];
  /** El rectángulo de tu placa en el que despliegas antes de empezar. */
  despliegue: Rect;
  /** Solo en una batalla de caravana: el rectángulo en el que salen los carros de cada bando que lleva alguno. */
  arranques: Partial<Record<Lado, Rect>> | null;
  /** Las formaciones que puede tomar cada uno de tus bloques. */
  formaciones: Record<string, string[]>;
  /** Solo en una batalla de caravana: el círculo de llegada de cada bando (en el rescate de un campamento de bandidos, solo el de casa, del
   * atacante) y el radio (m) del círculo de influencia de un carro. */
  llegadas: Partial<Record<Lado, { x: number; y: number; radio: number }>> | null;
  radioCarro: number;
}

export type Razon = 'aniquilacion' | 'tiempo_agotado' | 'rendicion' | 'todos_asegurados' | 'bandera_base' | 'carros_tomados' | 'carros_escapados' | 'caudillo' | 'hogueras';
export interface Fin {
  /** null: empate (en una caravana, con todos asegurados o con el tiempo). */
  ganador: Lado | null;
  razon: Razon;
  /** En una caravana, cada carro y el bando que se lo queda. */
  carros: { id: string; lado: Lado }[];
  escuadras: { squadId: string; desplegados: number; supervivientes: number; muertos: number }[];
}

/** `correr`: a la carrera (doble clic derecho); llegar corriendo al contacto es una carga. `rumbo` y `frente` (arrastrar con el botón derecho):
 * el trazo, cuyo centro es `mover`; `frente`, su longitud en m (los hombres de frente se recortan a lo que admite cada tropa); `rumbo`, hacia dónde
 * miran, en radianes. `rumbo` solo, sin `frente`, solo gira; `frente` sin `rumbo` se rechaza. `cuerpo` (Alt+clic derecho): las de tiro van al
 * contacto en vez de tirar. `encadenar`: detrás de la orden que lleva (Mayús+clic derecho). `piso`: en el fuerte, 2 para ir a lo alto del muro
 * (docs/Batallas_Por_Individuos.md, «El muro»). `puerta`: abrir o cerrar una puerta del fuerte (`bloques` vacío). `coger`: ir a por un juego
 * de escalas y cargarlo, o a por una torre de asedio y empujarla (con `correr`, a la carrera hasta ella); `escalar`: llevar el que se carga al muro, donde se pincha, y apoyarlo
 * («Las escalas»); `arrimar`: llevar la torre que se empuja al sitio marcado `sitio` (su índice en los del plano) y arrimarla («Las torres de
 * asedio»), o el ariete que se empuja a la puerta `puerta`, a golpearla. */
type Accion = { mover: { x: number; y: number }; correr?: boolean; rumbo?: number; frente?: number; encadenar?: boolean; piso?: 1 | 2 } | { atacar: { bloque: string }; correr?: boolean; cuerpo?: boolean; encadenar?: boolean } | { alto: true } | { formacion: string } | { listo: true } | { retirada: true }
  | { carro: { id: string; mover: { x: number; y: number } } } | { rendirse: boolean } | { modo: { cual: Modo; activo: boolean } } | { ceder: { a: string } } | { recuperar: true } | { aLaCarrera: boolean } | { jabalinas: true } | { recargar: true } | { empujar: true } | { carros: string[] } | { puerta: { id: string; abrir: boolean } } | { coger: { escala?: string; torre?: string }; correr?: boolean } | { escalar: { x: number; y: number } } | { arrimar: { sitio?: number; puerta?: string } };
interface Orden {
  id: number;
  bloques: string[];
  accion: Accion;
}

type Rechazo = 'no_es_tuyo' | 'no_es_aliado' | 'solo_el_dueno' | 'huyendo' | 'fuera_del_campo' | 'acabada' | 'no_existe' | 'formacion_no_permitida' | 'fuera_del_despliegue' | 'no_se_pisa' | 'solo_retirada' | 'carro_ajeno' | 'carro_asegurado' | 'sin_carros' | 'modo_no_permitido' | 'orden_invalida' | 'cola_llena' | 'carro_ocupado' | 'sin_jabalinas' | 'sin_blanco' | 'no_es_caballeria' | 'en_espera' | 'en_reposo' | 'puerta_rota' | 'no_a_pie' | 'sin_escala' | 'escala_ocupada' | 'no_se_escala' | 'con_escala' | 'sin_torre' | 'torre_ocupada' | 'no_se_arrima';

/** `gizmos`: enciende o apaga los gizmos (F11) para esta conexión; de entrada, apagados. */
export type DelCliente = { v: number; entrar: { token: string } } | { v: number; orden: Orden } | { v: number; gizmos: boolean };

export type DelServidor =
  | { v: number; campo: CampoDeBatalla }
  | { v: number; paso: Paso }
  | { v: number; fin: Fin }
  | { v: number; respuesta: { id: number; ok: true } | { id: number; rechazo: Rechazo } }
  | { v: number; error: string };
/** El `error` a quien vuelve a entrar después de agotar sus reintentos: ya salió de la batalla, derrotado. */
export const EXPULSADO = 'expulsado';
