// Las reglas de la batalla (docs/Analisis_Batallas_Bandidos.md §3), sin colliders: cada escuadra es un bloque rectangular y el contacto, el
// daño y la moral salen de su geometría y de las cifras de la tropa. Puras: sin red ni reloj; el azar, con semilla. Corren solo en el
// servidor de batallas. Fase 0: mover, contacto, cuerpo a cuerpo, moral, desbandada y final, en línea y andando. Fase 1: correr y cargar,
// desengancharse con castigo, el tiro, las formaciones, el aura del héroe, el terreno que no se pisa (agua honda y acantilado), los puntos de suministro, las banderas y la retirada.
// Caravana (§3.10.1): los carros, que se conquistan como banderas, se mueven, se aseguran en el círculo de llegada de su bando y deciden el final.
import { formaDe } from '../src/batalla/formasDeTropa';
import { ARCO_ALTO, ESCUDOS, escudoDe, lanzamientosDe, tiraYCarga, tiroDe } from '../src/batalla/tirosDeTropa';
import { limitesDeColumnas, type Pieza } from '../src/batalla/trazo';
import { SUELO, type Caja, type Rejilla } from '../src/batalla/campo/pueblo';
import { enElCampo, sitiosDe, type Sitio } from '../src/batalla/soldados';
import { buscarCamino, buscarCaminoEnPisos, enRecta } from './camino';
import { moverHombres, RADIO_A_PIE, RADIO_CARRO, RADIO_MONTADO, type Hombre, type Meta } from './hombres';
import { pensarIa } from './ia';
import { CATEGORIA, MODOS, TROPAS_DE_LANZA, type Reasigna, type Categoria, type EstadoBloque, type Hace, type Lado, type Modo, type Razon, type Rect } from './protocolo';
import { blancoDe, blancosDe, cerca as cercanos, mismoPiso, taponar, vecinosDe, type Vecinos } from './pelea';
import { CLASE, danarTorre, escalaDe, escalear, olvidarEscalas, olvidarTorres, puertear, torreDe, torrear, trepa, velocidadDeTorre, type Pisos, type Puerta } from './muro';
import { ARIETE, subidaDeTorre, type Torre } from './torres';
import { ESCALA, type Escala } from './escalas';
import { aCaja, celdasLibres, choca, despejado, libre, sacar, solidosDe, tope, type Solidos } from './solidos';

interface PorTipo {
  perforante: number;
  cortante: number;
  contundente: number;
}
/** El bloque `combate` de una tropa (`TROPAS_RECLUTABLES` del motor); `alivio` en %. */
interface Combate {
  vida: number;
  dano: PorTipo;
  penetracion: PorTipo;
  defensa: PorTipo;
  alivio: PorTipo;
  bloqueo: number;
  cadencia: number;
  alcance: number;
  /** Solo las de tiro: el % de acierto y los disparos de cada hombre. */
  precision?: number;
  municion?: number;
}
export interface Tropa {
  id: string;
  nombre: string;
  velocidad: number;
  tier: number;
  poderBase: number;
  /** Los hombres de una escuadra completa. */
  unidadesPorDefecto: number;
  /** Las suyas, por su id de `FORMACIONES`; la primera, la que toma sin elegir otra. */
  formaciones: string[];
  combate: Combate;
}

interface P {
  x: number;
  y: number;
}

/** Quién decide las órdenes del bloque: un humano (sus órdenes; si no está, se queda quieto y devuelve los golpes) o la IA de §3.8. */
export type Mando = { humano: string } | { ia: 'defensor' | 'atacante' };

export type OrdenDeBloque = { quieto: true } | { mover: P; correr?: boolean; rumbo?: number; columnas?: number; piso?: number } | { atacar: string; correr?: boolean; cuerpo?: boolean } | { retirada: true };

export interface Bloque {
  id: string;
  /** La escuadra del ticket; null en los bandidos de un campamento, que no van en el resultado. */
  squadId: string | null;
  lado: Lado;
  nombre: string;
  mando: Mando;
  tropa: Tropa;
  nivel: number;
  x: number;
  y: number;
  rumbo: number;
  /** Columnas del frente, fijas: al perder hombres el bloque pierde filas. Se recalculan al cambiar de formación. */
  columnas: number;
  /** La familia de formación del motor (`FORMACIONES`: reposo, linea, muro_escudos…) y las que le permite el ticket. */
  formacion: string;
  permitidas: string[];
  /** Los segundos que le quedan de cambiar de formación: recibe un 25 % más de daño. */
  cambiando?: number;
  /** Afianzada (brace): quieta en línea, pega más y a más enemigos a la vez, y frena la carga de la caballería. */
  afianzada?: boolean;
  soldados: number;
  iniciales: number;
  /** El daño recibido que aún no llega a una baja. */
  herida: number;
  moral: number;
  moralInicial: number;
  estado: EstadoBloque;
  /** Ya se rehízo una vez de una desbandada (solo se puede una). */
  rehecho: boolean;
  /** Su héroe ya restó moral a su bando por la huida en la que está (hasta que se rehace): si la acorralan y vuelve a huir, no resta otra vez. */
  heroeRestado?: boolean;
  orden: OrdenDeBloque;
  /** Las órdenes de mover y atacar que siguen a la actual (Mayús+clic derecho, §3.14): al acabar una, empieza la siguiente. Una orden normal la vacía. */
  cola?: OrdenDeBloque[];
  /** Los enemigos con los que estaba trabado al recibir la orden: con ellos no se para (se desengancha). */
  ignorar: string[];
  /** La tirada del día: daño × (1 ± varianza), una por bloque al empezar. */
  dia: number;
  /** Los aliados cuya desbandada ya le restó moral. */
  vistos: string[];
  /** Los metros corridos en cada uno de los últimos pasos (4 s): si suman 12 al tocar a un enemigo, es una carga (§3.4). */
  carrera?: number[];
  /** Los segundos que le quedan del bonus de carga. */
  carga?: number;
  /** Los metros que le quedan de meterse en el enemigo en esta carga (la caballería, `REGLAS.categorias`): el ancla sigue adelante aunque esté trabada. */
  penetra?: number;
  /** Arrolla en esta carga (la caballería a la que no paran, `paraLaCarga`): mientras le dura, sus jinetes apartan a los enemigos que pisan (`peso`). */
  arrolla?: boolean;
  /** De sus hombres, los que ya dieron el golpe de impacto en esta carga: uno cada uno, el primero que alcanza a un enemigo. */
  impactados?: boolean[];
  /** Los segundos que le quedan de desengancharse: los de `ignorar` le siguen dando, por la retaguardia (§3.3). */
  desengancha?: number;
  /** Lo que tiene roto el escudo por las jabalinas (0 a `REGLAS.jabalina.roto`), la andanada de jabalinas que le dio la última (cuándo salió)
   * y cuándo le llegó. */
  escudoRoto?: number;
  jabalinazo?: number;
  jabalinazoEn?: number;
  /** Los disparos que le quedan a cada hombre (las tropas de tiro; empieza en su `municion`). */
  tiros?: number;
  /** A quién disparó en el último paso. */
  blanco?: string | null;
  /** Las de jabalinas como habilidad (`lanzamientosDe`): les mandaron lanzar y lo harán en el próximo paso. */
  andanada?: boolean;
  /** ¡Empujad! (`empujar`): los segundos que le quedan de espera para volver a empujar, los que lleva su muro desde el último empujón (mientras dura
   * el aturdimiento de los empujados, para que se vea) y, la empujada, los que le quedan desequilibrada: no pega ni bloquea y recibe más. */
  empujeEspera?: number;
  empujon?: number;
  desequilibrada?: number;
  /** El héroe que va con este bloque (su primera escuadra, §3.7): da el aura y, si se desbanda, los suyos pierden moral. */
  heroe?: string;
  /** El bloque mínimo de un héroe sin soldados vivos en su columna (§3.7): no hace daño, no cuenta para ganar y solo puede retirarse. */
  sinFuerza?: boolean;
  /** El héroe del que es la escuadra (`heroeId` del ticket); sin él, de nadie (bandidos, escolta de una caravana). */
  de?: string;
  /** Quién la mandaba antes de cederla a un aliado (`mando` es ahora el aliado): solo él la recupera y solo él la retira. */
  cedidaPor?: string;
  /** Los modos de comportamiento (`MODOS`), de las escuadras de un humano; sin tocar, el de siempre: sin guardia, sin escaramuza y disparando a voluntad. */
  guardia?: boolean;
  escaramuza?: boolean;
  sinVoluntad?: boolean;
  /** Al choque: la montada que tira y carga no tira, y atacar es ir al cuerpo a cuerpo (como con Alt+clic, pero se queda puesto). */
  alChoque?: boolean;
  /** Cargar y volver: tras cada carga se retira y vuelve a cargar al mismo (`volver`). */
  cargaYVuelta?: boolean;
  /** Se está retirando para volver a cargar (`volver`): al llegar, su cola le manda otra vez al ataque, sin nadie en `ignorar`. */
  volviendo?: boolean;
  /** Donde estaba al mandarle atacar: en guardia, no persigue a más de `REGLAS.guardia.radio` de aquí, y al acabar vuelve. */
  puesto?: P;
  /** Se está apartando del cuerpo a cuerpo (escaramuza) en este paso: no dispara. */
  replegando?: boolean;
  /** La IA (`ia.ts`): va a su suministro a reponerse; y si ya se curó de las heridas, no vuelve por ellas (el suministro no devuelve a los muertos). */
  repone?: boolean;
  curada?: boolean;
  /** Los bandidos del campamento de nivel 1 (`ia.ts`, `vigilar`): lo que ven de frente y de espaldas (m), su sitio y su rumbo, hasta dónde lo
   * guardan (sin `guarda`, persiguen) y si ya los alertaron. */
  vigia?: { frente: number; espalda: number; guarda?: number; puesto: P; rumbo: number; alerta: boolean; oculto?: boolean; trampa?: P[]; escolta?: string; oye?: number; patrulla?: P[]; ruta?: P[]; sale?: number; sigue?: string; bandera?: string; fija?: boolean };
  /** Los enemigos abatidos: cada baja se reparte entre quienes la dañaron en ese paso, por el daño de cada uno (con decimales). */
  abatidos?: number;
  /** El piso de su ancla (docs/Batallas_Por_Individuos.md, «El muro»), en bits: 1 el suelo, 2 el muro, 3 en una subida. Sin él, el suelo. */
  piso?: number;
  /** La que huye del muro: el pie de la subida por la que baja. */
  bajando?: P;
  /** Desbandada: el punto del borde por el que huye, el mismo toda la huida. */
  salida?: P;
  /** El camino que lleva (`haciaPorCamino`). */
  ruta?: Ruta;
  /** Si anduvo en el último paso; la aliada tras la que espera (su id, `aliadaDelante`); y el lado por el que rodea a la que pelea delante. */
  anda?: boolean;
  tras?: string;
  rodea?: 1 | -1;
  /** Sus hombres (docs/Batallas_Por_Individuos.md §5): el hombre `i` va al sitio `i` de `sitiosDe`. Sin ellos, cada uno está en su sitio: se
   * crean ahí en su primer paso (al empezar la batalla o al unirse la escuadra). */
  hombres?: Hombre[];
  /** Por dónde pasó el ancla, un punto por metro, del más viejo al más nuevo (donde está ahora): sus hombres lo siguen para rodear lo que no se pisa. */
  rastro?: P[];
  /** El rezago de sus hombres en el último paso (m, `moverHombres`): el ancla frena para esperarlos (`freno`). */
  rezago?: number;
  /** Adónde fue cada hombre en el último paso; solo con `Batalla.gizmos`. */
  metas?: Meta[];
  /** El daño que lleva cada hombre (§6), en paralelo a `hombres`: quién cae. Cuántos caen lo sigue diciendo `herida`, la de la escuadra. */
  heridas?: number[];
  /** Lo que anduvo cada hombre en la ventana de la carga (m, con olvido): el bonus de carga, para los que llegan corriendo. */
  corrido?: number[];
  /** Los últimos cambios de puestos al girar (`reasignar`), con cuándo, para el cliente. */
  reasignas?: (Reasigna & { t: number })[];
  /** El hombre al que va el tiro enemigo hasta que caiga (al azar con semilla). */
  diana?: number;
  /** Los hombres que pegaron en el último paso (§6.2). */
  golpean?: number[];
  /** Y adónde (el hombre al que pegan); solo con `Batalla.gizmos`. */
  golpes?: { i: number; x: number; y: number }[];
  /** El tiro (§7.1): los proyectiles que salen en este paso (el hombre `i`, dónde caen, cuánto vuelan en s y si dan a alguien)… */
  disparos?: Disparo[];
  /** …lo que lleva de la andanada (s; cada hombre tira una por recarga, `tiroDe`) y el hombre que tira. */
  recarga?: number;
  turno?: number;
}

/** Un proyectil que sale (§7.1). */
interface Disparo {
  i: number;
  x: number;
  y: number;
  vuela: number;
  acierta: boolean;
}

/** Un proyectil en el aire (§7.1): de `de` al hombre `hombre` de `a` (si acierta: si no, al suelo o a lo que lo paró), con el daño que
 * hará si llega a él vivo, y a qué segundo de la batalla llega. */
interface Vuelo {
  de: Bloque;
  a: Bloque;
  hombre: P | null;
  j: number;
  dano: number;
  llega: number;
  desde: P;
  hasta: P;
  alto: boolean;
  /** Las de jabalina, de frente: cuándo salió su andanada (para romperle el escudo y quitarle la moral una vez por andanada). */
  jabalina?: number;
  /** El que va a uno de los que empujan una torre, desde delante de ella: se lo come la torre. */
  torre?: Torre;
}

/** Quién pega a quién en este paso (§6): el enemigo al que pega cada hombre de cada escuadra en campo, y con qué escuadras está trabada. */
interface Pelea {
  /** Con qué anclas se hizo (`firma`): si se movió alguna fuera de `paso` (las pruebas), se rehace. Dentro de `paso` vale la del principio
   * del paso hasta que se mueven los hombres (`fija`): si no, se rehacía al andar cada ancla. */
  firma: number;
  fija?: boolean;
  vecinos: Vecinos;
  bloques: Bloque[];
  blancos: Map<Bloque, ({ b: Bloque; i: number } | null)[]>;
  /** Solo de las afianzadas: los demás enemigos (hasta `REGLAS.brace.blancos` en total con el de `blancos`) a los que pega cada hombre. */
  mas: Map<Bloque, { b: Bloque; i: number }[][]>;
  trabas: Map<Bloque, Set<Bloque>>;
  /** Si dos hombres se pueden pegar: sin nada sólido entre los dos. */
  ve: (a: P, b: P) => boolean;
}

/** El camino de un bloque o un carro hacia `hacia`: los puntos que le quedan, sin el último (el destino, que puede moverse); `nuevo`, si se buscó en este paso. */
interface Ruta {
  hacia: P;
  puntos: P[];
  nuevo: boolean;
  /** Las `Batalla.obras` con las que se buscó: si cambian (se abre o se cierra una puerta), se rebusca. */
  obras?: number;
  /** El piso de `hacia` (bits, como `pisoDe`). */
  piso?: number;
}

export interface Batalla {
  bloques: Bloque[];
  /** Algún jugador pidió los gizmos (F11): se anota adónde va cada hombre (`Bloque.metas`). */
  gizmos?: boolean;
  /** Segundos de combate. */
  t: number;
  /** El lado del área jugable (m) y la duración máxima (s). */
  jugable: number;
  duracion: number;
  /** Hacia dónde huye cada bando (unitario): hacia el borde de detrás de su placa. */
  huida: Record<Lado, P>;
  /** Lo que no se pisa (§3.1): el agua honda, el acantilado y las casas del campo del servidor, por celdas de `celda` m desde la esquina (−lado/2,
   * −lado/2): `SUELO` (1, no se pisa). Sin rejilla, todo se pisa. */
  noSePisa?: Rejilla;
  /** Los sólidos con su forma real (`solidos.ts`), que no atraviesa ningún hombre. Sin ellos, nada los para. */
  solidos?: Solidos;
  /** Los puntos de suministro (como los de Conquest): curan los heridos y reponen la munición de los bloques de su dueño, y se conquistan. */
  suministros?: Suministro[];
  /** Las banderas de los tipos de batalla que las tienen (`banderas.ts`): no reponen nada; tomar la base enemiga gana la batalla. */
  banderas?: Bandera[];
  /** Solo en una batalla de caravana: sus carros y el centro del círculo de llegada de cada bando. */
  carros?: Carro[];
  llegadas?: Record<Lado, P>;
  /** Y el rectángulo en el que salieron los carros de cada bando. */
  arranques?: Partial<Record<Lado, Rect>>;
  /** En un pueblo, la zona de despliegue de cada bando, recortada para que acabe antes de su campamento (`zonaDeDespliegue`). */
  despliegues?: Record<Lado, Rect>;
  /** En un campamento de bandidos con escena: el centro de su plano, adónde vuelve el carro robado y cuándo se dio la alarma (s; `vigilar`, ia.ts). */
  centro?: P;
  casa?: P;
  alarma?: number;
  /** El bloque del caudillo de un campamento de bandidos: si deja de estar activo, gana el atacante. */
  caudillo?: string;
  /** Los refuerzos de un campamento de bandidos: los grupos que quedan por salir, cada cuánto y desde dónde (cada salida, mientras alguna de
   * sus banderas `si` siga siendo del defensor). */
  oleada?: { reserva: Bloque[]; cada: number; proxima?: number; salidas: { en: P; si: string[] }[] };
  /** El saqueo de una caravana: se juega con carros, pero sin empate ni rendición (el motor no los admite fuera de una caravana). */
  saqueo?: boolean;
  /** Los segundos que faltan para que la IA vuelva a decidir (`ia.ts`). */
  iaEn?: number;
  /** Quién pega a quién con los hombres donde están ahora (`pelea`); se tira al moverse o caer alguno. */
  pelea?: Pelea;
  /** Las escuadras que tenían a otra encima al acabar el paso anterior, y sus hombres (`taponarTodos`). */
  juntas?: { bloques: Bloque[]; vecinos: Vecinos };
  /** Los proyectiles en el aire (§7.1). */
  vuelos?: Vuelo[];
  /** En el fuerte (`muro.ts`): el piso del muro, sus puertas y las veces que han cambiado lo que se pisa (al abrirse o cerrarse una). */
  pisos?: Pisos;
  puertas?: Puerta[];
  /** En una plaza con empalizada (`muro.ts`): cada celda, sus trozos y lo que le queda de vida (en hombres × s; a 0, caída). */
  estacas?: { celda: number; cajas: Caja[]; vida: number; golpe?: number }[];
  /** En una plaza: el centro de cada brecha de su muro y su normal hacia fuera; y si un punto está dentro de su muralla. */
  brechas?: { x: number; y: number; nx: number; ny: number }[];
  dentroDePlaza?: (p: P) => boolean;
  /** En una plaza, ¿no se llega a pie a ninguna de sus puertas de fuera (`Plaza.porPuerta` falso)? El atacante entra solo por el muro. */
  sinPuerta?: boolean;
  /** Los juegos de escalas del atacante (`escalas.ts`). */
  escalas?: Escala[];
  /** Las torres de asedio del atacante (`torres.ts`). */
  torres?: Torre[];
  obras?: number;
  /** Los caminos rebuscados en este paso por un cambio de `obras` (`REBUSCAS_POR_PASO`). */
  rebuscas?: number;
}

/** Un carro de una batalla de caravana (§3.10.1, apartado 5): el bando que lo controla, la barra de quien lo toma (0-100), si está disputado,
 * adónde va y quién lo mandó, los segundos que lleva asegurándose y, si ya se aseguró, para quién (entonces sale del campo). */
export interface Carro {
  id: string;
  x: number;
  y: number;
  /** El bando del que salió. */
  de: Lado;
  dueno: Lado;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
  destino: P | null;
  movidoPor: string | null;
  /** El héroe que lo tiene elegido: hasta que lo suelte, solo él lo manda (por turnos entre los de su bando, Víctor, 2026-12-20). */
  tiene?: string;
  asegurando: number;
  asegurado: Lado | null;
  ruta?: Ruta;
  /** Un carro de los bandidos que huye solo por el camino: los puntos que le quedan hasta la salida; al llegar, escapa (`asegurado`, su bando). */
  huye?: P[];
}

/** Un punto de suministro: su dueño (null, de nadie), lo que lleva tomado (0-100) y quién lo toma, y si está disputado (los dos bandos dentro). */
export interface Suministro {
  id: string;
  x: number;
  y: number;
  /** El bando en cuya salida está (el suministro de cada bando, o el que va junto a su bandera). */
  de: Lado;
  dueno: Lado | null;
  progreso: number;
  tomando: Lado | null;
  disputado: boolean;
}

/** Una bandera: como un suministro, pero sin curar nada y con su toma de 60 s. La base de un bando (`base`) decide la batalla; la del defensor
 * está `bloqueada` (no se toma, y lo tomado se pierde) mientras el defensor conserve alguna de sus otras banderas. En un pueblo (Víctor,
 * 2026-12-14) hay una bandera del `centro`, que empieza de nadie (su `de` es el defensor, en cuyo pueblo está), y la base de cada bando solo
 * la puede tomar el otro mientras tenga el centro. */
export interface Bandera extends Suministro {
  base: boolean;
  /** Lo que se toma por segundo, si no es `REGLAS.bandera.toma`. */
  toma?: number;
  bloqueada: boolean;
  centro?: boolean;
  /** En la ciudadela: no se toma hasta que caiga alguna de estas (ids de banderas del mismo bando); con `trasTodas` (la base de una plaza),
   * hasta que caigan todas. */
  tras?: string[];
  trasTodas?: boolean;
  /** Una hoguera de un campamento de bandidos: apagada (tomada), no se vuelve a encender. */
  hoguera?: boolean;
}

/** ¿Se puede pisar (x, y) en `r`? Fuera de la rejilla, sí (el borde lo decide el área jugable). */
function pisableEn(r: Rejilla | undefined, p: P): boolean {
  if (!r) return true;
  const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
  return i < 0 || j < 0 || i >= r.n || j >= r.n || r.celdas[j * r.n + i] !== SUELO.noSePisa;
}
/** ¿Se puede pisar (x, y) en el piso `piso` (bits: 1 el suelo, 2 el muro; sin muro, todo es suelo)? */
export function pisable(batalla: Batalla, p: P, piso = 1): boolean {
  const pi = batalla.pisos ? piso : 1;
  return (!!(pi & 1) && pisableEn(batalla.noSePisa, p)) || (!!(pi & 2) && pisableEn(batalla.pisos!.muro, p));
}

/** Acerca `p`, si cae donde no se pisa, a `hacia` (que se pisa) de 2 en 2 m hasta dar con suelo que se pise. */
export function alPisable(batalla: Batalla, p: P, hacia: P): void {
  const d = Math.hypot(hacia.x - p.x, hacia.y - p.y);
  for (let k = 0; k < d && !pisable(batalla, p); k += 2) [p.x, p.y] = [p.x + ((hacia.x - p.x) * 2) / (d - k), p.y + ((hacia.y - p.y) * 2) / (d - k)];
}

/** El piso de un ancla o de un hombre (bits): sin él, el suelo. */
export const pisoDe = (x: { x: number; piso?: number }) => x.piso ?? 1;
/** Lo que hay en la celda de `p` (`CLASE`): sin muro, suelo. */
function claseEn(batalla: Batalla, p: P): number {
  const c = batalla.pisos?.clase, r = batalla.noSePisa;
  if (!c || !r) return CLASE.suelo;
  const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
  return i < 0 || j < 0 || i >= r.n || j >= r.n ? CLASE.suelo : c[j * r.n + i]!;
}
/** El piso de quien tenía `antes` y está ahora en `p`: solo se cambia por una subida. En ella, los dos (la caballería no sube: el suelo); al salir
 * de ella, el de su celda (bajo un torreón, el del destino de su escuadra, `va`; donde no se pisa, el suelo); si no, el que tenía (donde el suelo de arriba linda con el muro, quien
 * pasaba del uno al otro cambiaba de piso sin su escuadra y se quedaba arriba, solo). */
function pisoEn(batalla: Batalla, p: P, antes: number, sube = true, va = 1): number {
  const c = claseEn(batalla, p);
  return c === CLASE.subida || c === CLASE.escala || c === CLASE.puente ? (sube ? 3 : 1) : antes !== 3 ? antes : c === CLASE.muro || (c === CLASE.bajoTorreon && va & 2) ? 2 : 1;
}
/** ¿Está `p` en una escala, por encima de la cara del muro (donde el suelo de siempre no se pisa)? Ahí se va con los sólidos del muro. */
/** ¿Es la clase `c` de una subida que pasa sobre la cara del muro (una escala o el puente de una torre)? */
const deCara = (c: number | undefined) => c === CLASE.escala || c === CLASE.puente;
const sobreElMuro = (batalla: Batalla, p: P) => deCara(claseEn(batalla, p)) && !pisableEn(batalla.pisos!.suelo.noSePisa, p);
/** Los sólidos de un piso: los del muro (lo que no es muro) o los del suelo; en una escala, sobre el muro, los del muro. */
const solidosDePiso = (batalla: Batalla, piso: number, en?: P) =>
  batalla.pisos && (piso === 2 || (piso === 3 && en && sobreElMuro(batalla, en))) ? batalla.pisos.solidosMuro : batalla.solidos ?? SIN_SOLIDOS;

// los 8 m de cuando las celdas eran de 4 (dos celdas), o la décima parte de lo que le falta si es más: con las celdas de 1 m, rebuscar cada 2 m
// a un enemigo que se mueve, a 300 m o más, costaba 10 ms por paso en un 15 contra 15 (cada búsqueda larga, ~10 ms)
const REBUSCA = 8, REBUSCA_LEJOS = 0.1;
/** Cuántos caminos se rebuscan como mucho en un paso porque se abrió o cerró una puerta; los demás siguen el suyo de antes y rebuscan en los pasos
 * siguientes (rebuscarlos todos a la vez daba pasos de 300-400 ms en un 15 contra 15). */
const REBUSCAS_POR_PASO = 6;
/** Adónde apunta ahora `q` (un bloque o un carro) camino de `destino`: al siguiente punto de su camino, o al destino si lo ve en línea recta. El
 * camino (con el frente `ancho` de un bloque, por los huecos anchos) se busca al cambiar de destino (más de `REBUSCA` m, o de la décima parte de lo que le falta); si se ve en línea recta, sin buscar. */
// shortcut: un destino que se mueve poco (un enemigo al que se persigue) no se rebusca hasta que se aleja eso; si da vueltas raras persiguiendo, rebuscar cada pocos segundos
function haciaPorCamino(batalla: Batalla, q: { x: number; y: number; ruta?: Ruta; piso?: number }, destino: P, ancho?: number, pisoDestino = 1): P {
  if (!batalla.noSePisa) return destino;
  if (q.ruta) q.ruta.nuevo = false;
  const otro = !q.ruta || Math.hypot(q.ruta.hacia.x - destino.x, q.ruta.hacia.y - destino.y) > Math.max(REBUSCA, REBUSCA_LEJOS * Math.hypot(destino.x - q.x, destino.y - q.y));
  if (otro || (q.ruta!.obras !== batalla.obras && (batalla.rebuscas = (batalla.rebuscas ?? 0) + 1) <= REBUSCAS_POR_PASO))
    q.ruta = { hacia: { x: destino.x, y: destino.y }, puntos: caminoHasta(batalla, q, destino, pisoDestino, ancho).slice(0, -1), nuevo: true, obras: batalla.obras, piso: pisoDestino };
  const ps = q.ruta!.puntos;
  while (ps.length && Math.hypot(ps[0]!.x - q.x, ps[0]!.y - q.y) < 0.5) ps.shift();
  return ps[0] ?? destino;
}

/** El camino de `q` (en su piso) a `destino` (en `pisoDestino`): sin cambiar de piso si se puede; si no, por las subidas (docs/Batallas_Por_Individuos.md,
 * «El muro»). Vacío si lo ve en línea recta o si no hay camino. */
function caminoHasta(batalla: Batalla, q: { x: number; y: number; piso?: number }, destino: P, pisoDestino: number, ancho?: number): P[] {
  const r = batalla.noSePisa!, p = batalla.pisos, medio = batalla.jugable / 2 + 2 * r.celda, desde = p ? pisoDe(q) : 1, hasta = p ? pisoDestino : 1, comun = desde & hasta;
  const capa = comun & 1 ? r : comun & 2 ? p!.muro : null;
  if (capa) {
    if (enRecta(capa, q, destino)) return [];
    const c = buscarCamino(capa, q, destino, medio, ancho);
    if (c || !p) return c ?? [];
  }
  return buscarCaminoEnPisos([r, p!.muro], p!.enlace, q, desde, destino, hasta, medio, ancho) ?? [];
}

/** El punto del borde del campo (1 m fuera) al que se llega desde `b` yendo hacia `h`: adonde huye o se retira, que no se mueve con él. */
function alBorde(batalla: Batalla, b: P, h: P): P {
  const m = batalla.jugable / 2 + 1;
  const t = Math.min(h.x ? (Math.sign(h.x) * m - b.x) / h.x : Infinity, h.y ? (Math.sign(h.y) * m - b.y) / h.y : Infinity);
  return { x: b.x + h.x * t, y: b.y + h.y * t };
}

/** Las cifras de §3, primer borrador por ajustar jugando. */
export const REGLAS = {
  paso: 0.25,
  contacto: 1,
  giro: 30,
  giroCaballeria: 45,
  // a partir de cuántos grados un giro deja de hacerse andando (poco a poco, como un bloque) y cada hombre va por su cuenta a su nuevo puesto
  // (`reasignar`; Víctor, 2026-12-21: «acomodación individual»)
  pivote: 20,
  huida: 2.2,
  acierto: 0.6,
  lado: { frente: 1, flanco: 1.5, retaguardia: 2 },
  bloqueoBase: 500,
  porNivel: 0.03,
  alivioMaximo: 0.75,
  danoMinimo: 0.05,
  // el cuerpo a cuerpo de las de tiro (Víctor, 2026-12-14: «mínimo»): su golpe (el del proyectil) por esto. Con 0,1, la más fuerte (arqueros escitas,
  // 348 de daño cada 2 s) da 17 por hombre y segundo, la mitad de la tropa de cuerpo a cuerpo más floja (granjeros y mineros, 36)
  cuerpoDeTiro: 0.1,
  vacilante: 0.85,
  moral: { aura: 1, radioHeroe: 30, heroeHuye: 10, porBajas: 150, flanco: 2, retaguardia: 4, asusta: 1 / 3, aliadoHuye: 5, radioAliado: 40, recupera: 1, tope: 0.7, radioCalma: 30, rehacer: 2, obedece: 40, firme: 50, desbandada: 25 },
  radioIa: 40,
  // los modos de comportamiento (Víctor, 2026-12-14), por ajustar jugando: hasta dónde persigue una escuadra en guardia y a qué distancia del cuerpo a cuerpo se aparta una en escaramuza
  guardia: { radio: 30 },
  escaramuza: { radio: 20 },
  correr: 2.2,
  despliegue: { ancho: 200, fondo: 100 },
  cambio: { dura: 3, dano: 1.25 },
  desenganche: { dura: 3, alcance: 5 },
  // las jabalinas (Víctor, 2026-12-20): `escudo`, lo que vale el escudo contra ellas (pesan y lo atraviesan); cada andanada que le llega de
  // frente le rompe el escudo `rompe` más, hasta `roto`, para toda la batalla y contra todo (también el cuerpo a cuerpo); quita `moral` de una
  // vez, y otro tanto si le cargan en los `cargaEn` s siguientes; y contra la caballería, ×`caballeria`
  jabalina: { escudo: 0.5, rompe: 0.1, roto: 0.5, moral: 5, cargaEn: 5, caballeria: 1.25 },
  // 12 m y no los 15 de §3.4: la infantería corriendo hace 3,3 m/s, 13,2 m en 4 s, y con 15 nunca cargaría
  carga: { metros: 12, ventana: 4, dura: 3, infanteria: 0.3, caballeria: 1.0, moral: 10 },
  // afianzarse (Víctor, 2026-12-20): +15 % de daño, hasta 3 enemigos a la vez en ±30° de su rumbo, y la caballería que carga de frente contra ella pierde el bonus y recibe ×2
  brace: { dano: 1.15, blancos: 3, arco: 30, contraCarga: 2 },
  // el brace de la falange en Cuadro (Víctor, 2026-12-20: «una versión mejorada del brace con más bonificaciones»): +25 % de daño, hasta 3
  // enemigos por hombre, ×3 a la caballería que le carga de frente (que rebota sin entrar) y la infantería que le carga de frente pierde su
  // bonus; llegan las mismas filas que en Línea. Su precio, afianzado o no: ×`costado` lo que recibe por flancos y espalda (y ×0,8 de velocidad,
  // en `FORMACIONES.cuadro`)
  braceCuadro: { dano: 1.25, blancos: 3, arco: 30, contraCarga: 3 },
  cuadro: { costado: 1.5 },
  // el muro de escudos (Víctor, 2026-12-21): lo que paga, × su daño y × lo que recibe por flancos y espalda (como el cuadro); y su empuje
  // (`empujar`), por el tier: `metros` que echa atrás a los que tiene de frente (y que avanza él), `aturde` s que quedan desequilibrados,
  // `espera` s hasta poder volver; `vecinos`, m alrededor de cada uno de los que tocan su 1.ª fila que también salen empujados; los
  // desequilibrados reciben ×`recibe`
  muro: { dano: 0.75, costado: 1.5 },
  empuje: { bajo: { metros: 1, aturde: 1.5, espera: 25 }, alto: { metros: 2, aturde: 2.5, espera: 15 }, vecinos: 1.2, recibe: 1.5 },
  // la carga de la caballería como impacto (Víctor, 2026-12-20): cada jinete que llega corriendo da un golpe más al entrar, la escuadra se mete en
  // el enemigo lo que diga su categoría (`REGLAS.categorias`, en cuña, ×1,5) apartando a los que pilla (`peso`), salvo contra lanzas afianzadas o un muro de escudos de
  // frente, que la paran en seco; y la cuña parada recibe más por los flancos
  // (0.271.37: arrolla mientras le dura la carga, no solo mientras se mete; el golpe de impacto despide al enemigo `empuje` m hacia atrás; y se
  // mete frenando, a la carrera hasta los últimos `frena` m)
  // (0.271.38: despide 2,5 m, sobre todo hacia donde va el jinete, y 1,5 m a los suyos a `atropello` m o menos, hasta `tope` m cada uno; y los arrollados no vuelven a su
  // sitio en `aturde` s: si no, volvían al paso siguiente y no se veía)
  impacto: { golpes: 1, cuna: 1.5, peso: 10, cunaParada: 1.25, empuje: 2.5, vecinos: 1.5, tope: 4, atropello: 1.3, aturde: 1.75, frena: 2 },
  // retirarse y recargar (Víctor, 2026-12-20): se aleja 35 m del enemigo a la carrera, pagando 1 s de desenganche y no 3, y vuelve a cargarle
  vuelta: { metros: 35, salida: 1 },
  // la lanza contra la caballería y la caballería contra las de tiro, en el cuerpo a cuerpo (Víctor, 2026-12-20)
  bonos: { lanzaContraCaballeria: 1.5, caballeriaContraTiro: 1.25 },
  // las categorías de la caballería (`CATEGORIA`, Víctor, 2026-12-20): `velocidad`, × la del catálogo; `golpe`, × el golpe de impacto; `penetra`,
  // lo que se mete en el enemigo (m; en cuña, ×1,5); `empuje`, lo que despide al golpeado (m; a los de al lado, el 60 %); `moral`, la que quita la
  // carga a cada cargado; `choque`, × el golpe que le devuelve cada arrollado de la primera fila si carga de frente (por el flanco o la espalda, nada);
  // `rebote`, × lo que recibe de las lanzas afianzadas o el muro que le paran la carga; `persigue`, × su daño a los que huyen y a los de tiro
  categorias: {
    ligera: { velocidad: 1.1, golpe: 0.6, penetra: 2, empuje: 1.5, moral: 5, choque: 1, rebote: 2, persigue: 1.5 },
    media: { velocidad: 1, golpe: 1, penetra: 3.5, empuje: 2.5, moral: 10, choque: 0.5, rebote: 1, persigue: 1 },
    pesada: { velocidad: 0.9, golpe: 1.5, penetra: 5, empuje: 3, moral: 15, choque: 0.25, rebote: 1, persigue: 1 },
    carro: { velocidad: 1, golpe: 1.5, penetra: 6, empuje: 3, moral: 15, choque: 0.5, rebote: 1, persigue: 1 },
  } satisfies Record<Categoria, { velocidad: number; golpe: number; penetra: number; empuje: number; moral: number; choque: number; rebote: number; persigue: number }>,
  // los suministros (Víctor, 2026-12-09: «curar… las unidades aliadas dentro… y se pueden conquistar»; 2026-12-14: curan los heridos y reponen la
  // munición al 10 % por segundo, sin devolver a los muertos). El ritmo, el 10 % de la vida (o de la munición) de todo el bloque por segundo, y el
  // radio, 20 m al centro del bloque (los 10 de Conquest son para un héroe), por ajustar jugando. La toma, como en Conquest pero en 30 s
  // (Víctor: los 100 de Conquest, «muy lenta»): sin el dueño dentro; si entra el dueño, vuelve a 0; disputado, se para.
  suministro: { radio: 20, cura: 0.1, toma: 100 / 30 },
  // las banderas (Víctor, 2026-12-14): se toman igual que un suministro, pero en 60 s
  bandera: { radio: 20, toma: 100 / 60 },
  // los carros, con los valores provisionales de §3.10.1 apartado 8: su círculo de influencia, 30 s de conquista con un soldado y hasta 3
  // veces más rápida con 20 (una escuadra), 1 m/s, el círculo de llegada (25 m de radio a 40 m del borde de su bando) y 60 s para asegurar; el
  // de casa del carro robado de un campamento de bandidos, 12 m
  carro: { radio: 15, toma: 30, rapidez: 3, conTodos: 20, velocidad: 1, llegada: 25, delBorde: 40, asegura: 60, casa: 12 },
};

export const VELOCIDAD_CABALLERIA = 60;

/** Las formaciones de §3.2: cuántas columnas por hombres, la separación (lateral × entre filas, m; la de Conquest, sus `*_Line`, `_ShieldWall`,
 * `_Testudo`, `_Wedge` y `_Dispersed.asset`, Víctor, 2026-12-15) y sus efectos. `bloqueo` es frontal;
 * `tiro` y `cuerpo`, sobre lo que recibe; `carga`, sobre el bonus de su carga. */
const FORMACIONES = {
  linea: { columnas: (n: number) => n / 3, lateral: 1.05, filas: 1.05, velocidad: 1, bloqueo: 1, tiro: 1, cuerpo: 1, carga: 1 },
  // el muro de escudos, 2 filas de fondo (Víctor, 2026-12-21; antes 4)
  // el reposo (Víctor, 2026-12-21): sus efectos; cómo se colocan, por el tier (`REPOSO_POR_TIER`, formasDeTropa.ts)
  reposo: { columnas: (n: number) => n / 3, lateral: 1.25, filas: 1.25, velocidad: 1, bloqueo: 1, tiro: 1, cuerpo: 1, carga: 1 },
  muro_escudos: { columnas: (n: number) => n / 2, lateral: 0.65, filas: 0.65, velocidad: 0.6, bloqueo: 1.5, tiro: 1, cuerpo: 1, carga: 1 },
  // la cuña, en punta entera: filas de 1, 2, 3… (Víctor, 2026-12-20: la estrecha, n/5, con pocos se quedaba en columna)
  cuna: { columnas: (n: number) => (Math.sqrt(8 * n + 1) - 1) / 2, lateral: 1.1, filas: 1.1, velocidad: 1, bloqueo: 1, tiro: 1, cuerpo: 1, carga: 1.3 },
  // la dispersa, 4 filas de fondo (Víctor, 2026-12-20: con 2 se abría demasiado a lo ancho)
  dispersa: { columnas: (n: number) => n / 4, lateral: 2.0, filas: 2.0, velocidad: 1, bloqueo: 1, tiro: 0.5, cuerpo: 0.7, carga: 1 },
  // la compacta, la de la caballería (Víctor, 2026-12-20): un bloque apretado, sin nada especial; la carga, la normal
  compacta: { columnas: (n: number) => n / 3, lateral: 1.0, filas: 1.0, velocidad: 1, bloqueo: 1, tiro: 1, cuerpo: 1, carga: 1 },
  // el cuadro de la falange (Víctor, 2026-12-20): 6 filas de fondo (0.271.67) y más lento; pegan las 4 primeras; su brace, `REGLAS.braceCuadro`
  cuadro: { columnas: (n: number) => n / 6, lateral: 1.0, filas: 1.0, velocidad: 0.8, bloqueo: 1, tiro: 1, cuerpo: 1, carga: 1 },
};
/** El brace de `b`: el mejorado del cuadro de la falange, o el de siempre. */
const braceDe = (b: Bloque) => (b.formacion === 'cuadro' ? REGLAS.braceCuadro : REGLAS.brace);
/** Por el tier, lo entrenada que está la caballería (Víctor, 2026-12-20): `separacion`, × lo que se separan los jinetes (la mejor, más
 * apretada); `cuna`, × el bonus de su carga en cuña, en vez del ×1,3 de la infantería. */
const POR_TIER: Record<number, { separacion: number; cuna: number }> = { 2: { separacion: 1.25, cuna: 1.2 }, 3: { separacion: 1.1, cuna: 1.3 }, 4: { separacion: 1, cuna: 1.4 }, 5: { separacion: 0.9, cuna: 1.5 } };
const porTier = (t: Tropa) => POR_TIER[Math.max(2, Math.min(5, t.tier))]!;
const forma = (f: string) => FORMACIONES[(f in FORMACIONES ? f : 'linea') as keyof typeof FORMACIONES];
/** Cómo se colocan los hombres: la forma propia de la tropa si la tiene (`src/batalla/formasDeTropa.ts`, la misma que pinta el navegador), si no la de su
 * formación. Los efectos (velocidad, bloqueo, tiro…) son siempre los de la formación. */
const colocacion = (tropaId: string, formacion: string, minima: Separacion | null = null, tier?: number) => {
  const f = formaDe(tropaId, formacion, tier) ?? forma(formacion);
  return minima && (f.lateral < minima.lateral || f.filas < minima.filas) ? ensanchada(f, minima) : f;
};
type Separacion = { lateral: number; filas: number };
/** Lo que pide el radio de un jinete (2 × 0,8 m, `RADIO_MONTADO`) y un poco más (Víctor, 2026-12-15): una montada forma así de abierta en toda formación,
 * sin encoger el modelo del caballo. Va en lo que se manda al cliente (`frente`, `fondo`, `pieza`): él coloca con eso. */
const SEPARACION_MONTADA: Separacion = { lateral: 1.7, filas: 1.7 };
/** La de un carro (Víctor, 2026-12-20: «más separados»): 3,5 m de lado a lado (el carro mide 2) y 4,5 m de una fila a la siguiente (con sus
 * caballos, 3,3). */
const SEPARACION_CARRO: Separacion = { lateral: 3.5, filas: 4.5 };
/** Las tropas de carro: forman y chocan con el sitio de un carro, aunque su velocidad sea la de la infantería. */
export const CARROS = new Set(['carros_guerra']);
const ensanchadas = new WeakMap<Separacion, WeakMap<object, Separacion>>();
const ensanchada = <T extends Separacion>(f: T, minima: Separacion): T => {
  let deEsta = ensanchadas.get(minima);
  if (!deEsta) ensanchadas.set(minima, (deEsta = new WeakMap()));
  let e = deEsta.get(f) as T | undefined;
  if (!e) deEsta.set(f, (e = { ...f, lateral: Math.max(f.lateral, minima.lateral), filas: Math.max(f.filas, minima.filas) }));
  return e;
};
const esMontada = (t: Tropa) => t.velocidad >= VELOCIDAD_CABALLERIA;
/** Las que cargan y cuentan como caballería en las bonificaciones: las montadas y los carros (Víctor, 2026-12-20). */
const deCaballeria = (t: Tropa) => esMontada(t) || CARROS.has(t.id);
// shortcut: el ×0,9 del tier 5 no baja de 1,6 m, lo que miden dos caballos (`RADIO_MONTADO`): más apretados se pisarían; con caballos más
// pequeños, si hace falta
const MONTADA_POR_TIER = Object.fromEntries(Object.entries(POR_TIER).map(([t, p]) => [t, { lateral: Math.max(1.6, SEPARACION_MONTADA.lateral * p.separacion), filas: Math.max(1.6, SEPARACION_MONTADA.filas * p.separacion) }]));
const separacionDe = (t: Tropa) => (CARROS.has(t.id) ? SEPARACION_CARRO : esMontada(t) ? MONTADA_POR_TIER[Math.max(2, Math.min(5, t.tier))]! : null);
/** El bonus de la carga de `b` por su formación: en cuña, la caballería según su tier (`POR_TIER`). */
const cargaDeForma = (b: Bloque) => (b.formacion === 'cuna' && deCaballeria(b.tropa) ? porTier(b.tropa).cuna : forma(b.formacion).carga);
/** Las columnas de `soldados` de `tropaId` en `formacion`. */
export const columnasPara = (tropaId: string, formacion: string, soldados: number, tier?: number) => Math.max(1, Math.ceil(colocacion(tropaId, formacion, null, tier).columnas(soldados)));
/** La categoría de la caballería `t` (`CATEGORIA`; la montada que no está ahí, ligera); la infantería, ninguna. */
const categoriaDe = (t: Tropa) => (deCaballeria(t) ? REGLAS.categorias[CATEGORIA[t.id] ?? 'ligera'] : null);
/** Lo que se mete en el enemigo la carga de `t`. La infantería no se mete. */
const penetraDe = (t: Tropa) => categoriaDe(t)?.penetra ?? 0;
export { CATEGORIA };
/** ¿Para `e` en seco la carga de `b`? Si está afianzada o en muro de escudos y `b` le llega de frente. */
const paraLaCarga = (e: Bloque, b: Bloque) => (!!e.afianzada || e.formacion === 'muro_escudos') && ladoTocado(e, b) === 'frente';
/** La velocidad de los carros en las batallas del navegador (Víctor, 2026-12-20): la de la caballería ligera del catálogo (exploradores a caballo,
 * jinetes asirios), no la de infantería que trae el motor; también a la carrera. */
export const VELOCIDAD_CARRO = 84;
/** Las familias que no piden tecnología: las de una escuadra sin dueño, como los bandidos. */
export const SIN_TECNOLOGIA = ['reposo', 'linea', 'dispersa'];
export type LadoDelBloque = 'frente' | 'flanco' | 'retaguardia';

// ─────────────────────────── geometría ───────────────────────────

export const frente = (b: Bloque) => b.columnas * colocacion(b.tropa.id, b.formacion, separacionDe(b.tropa), b.tropa.tier).lateral;
export const fondo = (b: Bloque) => Math.max(1, Math.ceil(b.soldados / b.columnas)) * colocacion(b.tropa.id, b.formacion, separacionDe(b.tropa), b.tropa.tier).filas;

// distancia, esquinas y separa se llaman miles de veces por paso: sin funciones dentro ni arrays de paso (prueba de carga 15 contra 15, 2026-12-14)
function esquinas(b: Bloque): P[] {
  const fx = Math.cos(b.rumbo), fy = Math.sin(b.rumbo), a = frente(b) / 2, d = fondo(b) / 2;
  const fdx = fx * d, fdy = fy * d, lax = -fy * a, lay = fx * a;
  return [
    { x: b.x + fdx + lax, y: b.y + fdy + lay },
    { x: b.x + fdx - lax, y: b.y + fdy - lay },
    { x: b.x - fdx - lax, y: b.y - fdy - lay },
    { x: b.x - fdx + lax, y: b.y - fdy + lay },
  ];
}

function aPuntoSegmento(p: P, a: P, b: P): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

/** La distancia entre los bordes de dos bloques (0 si se solapan). */
export function distancia(a: Bloque, b: Bloque): number {
  const ea = esquinas(a), eb = esquinas(b);
  // se solapan si ningún eje de los dos rectángulos los separa
  if (!separa(ea, eb) && !separa(eb, ea)) return 0;
  let d = Infinity;
  for (const p of ea) for (let k = 0; k < 4; k++) d = Math.min(d, aPuntoSegmento(p, eb[k]!, eb[(k + 1) % 4]!));
  for (const p of eb) for (let k = 0; k < 4; k++) d = Math.min(d, aPuntoSegmento(p, ea[k]!, ea[(k + 1) % 4]!));
  return d;
}

/** ¿Separa a `e` y `otro` alguno de los dos ejes de los lados de `e`? */
function separa(e: P[], otro: P[]): boolean {
  for (let k = 0; k < 2; k++) {
    const ex = e[k + 1]!.x - e[k]!.x, ey = e[k + 1]!.y - e[k]!.y;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const q of e) {
      const v = q.x * ex + q.y * ey;
      a0 = Math.min(a0, v);
      a1 = Math.max(a1, v);
    }
    for (const q of otro) {
      const v = q.x * ex + q.y * ey;
      b0 = Math.min(b0, v);
      b1 = Math.max(b1, v);
    }
    if (a1 < b0 || b1 < a0) return true;
  }
  return false;
}

/** ¿Seguro que `a` y `b` están a más de `umbral`? La distancia de los centros menos la media diagonal de cada uno es una cota por debajo de
 * [`distancia`], y mucho más barata: así no se mide de verdad a los que están lejos. */
const lejos = (a: Bloque, b: Bloque, umbral: number) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(frente(a), fondo(a)) / 2 - Math.hypot(frente(b), fondo(b)) / 2 > umbral + 1e-6;
/** `distancia(a, b) <= umbral`, sin medir a los que están lejos. */
const cerca = (a: Bloque, b: Bloque, umbral: number) => !lejos(a, b, umbral) && distancia(a, b) <= umbral;

/** Por qué lado toca `otro` a `tocado`: el lado del rectángulo de `tocado` que da a `otro`, con las distancias medidas en medios
 * fondos (adelante) y medios frentes (de lado). Es el «hasta 45°, frente» de §3.3, pero estirado con el bloque: medido desde el centro,
 * en un bloque ancho el que choca de frente contra un ala contaría como flanco. */
export function ladoTocado(tocado: Bloque, otro: P): LadoDelBloque {
  const vx = otro.x - tocado.x, vy = otro.y - tocado.y, c = Math.cos(tocado.rumbo), s = Math.sin(tocado.rumbo);
  const adelante = (vx * c + vy * s) / (fondo(tocado) / 2), lateral = Math.abs(-vx * s + vy * c) / (frente(tocado) / 2);
  return adelante >= lateral ? 'frente' : adelante <= -lateral ? 'retaguardia' : 'flanco';
}

const largoDelLado = (b: Bloque, l: LadoDelBloque) => (l === 'flanco' ? fondo(b) : frente(b));

/** Cuántos de `a` luchan contra `b`: la primera fila a lo ancho del contacto (§3.3). */
export function combatientes(a: Bloque, b: Bloque): number {
  const ancho = Math.min(largoDelLado(a, ladoTocado(a, b)), largoDelLado(b, ladoTocado(b, a)));
  return Math.min(a.soldados, Math.floor(ancho / forma(a.formacion).lateral));
}

// ─────────────────────────── daño (§3.4) ───────────────────────────

/** El daño de un golpe de `a` a `b`: la fórmula de Conquest, por tipo de daño. */
function danoGolpe(a: Combate, b: Combate): number {
  let d = 0;
  for (const t of ['perforante', 'cortante', 'contundente'] as const) {
    const bruto = a.dano[t];
    if (bruto <= 0) continue;
    d += Math.max(REGLAS.danoMinimo * bruto, bruto - Math.max(0, b.defensa[t] - a.penetracion[t])) * (1 - Math.min(b.alivio[t] / 100, REGLAS.alivioMaximo));
  }
  return d;
}

/** Las tropas de tiro: su cuerpo a cuerpo es mínimo (`REGLAS.cuerpoDeTiro`, §3.5, decisión 12), salvo los carros, que tiran y cargan. */
export const esDeTiro = (t: Tropa) => (t.combate.municion ?? 0) > 0;
export const activo = (b: Bloque) => b.estado === 'firme' || b.estado === 'vacilante';
/** Un grupo de bandidos escondido: el enemigo no lo ve, no se le puede mandar atacar y nadie le tira ni le carga solo. */
export const escondido = (b: Bloque) => !!b.vigia?.oculto;
const enCampo = (b: Bloque) => b.estado !== 'fuera' && b.estado !== 'muerto';

// ─────────────────────────── tiro (§3.5) ───────────────────────────

/** La apertura del abanico de tiro a cada lado, desde las esquinas del frente (35°, Víctor, 2026-12-14). */
export const APERTURA = (35 * Math.PI) / 180;

/** Si el centro de `e` cae en el abanico de tiro de `a`: por delante de su frente, entre las dos rayas que salen de sus esquinas abiertas `APERTURA`.
 * El alcance se mira aparte, de borde a borde. */
export function enAbanico(a: Bloque, e: P): boolean {
  const fx = Math.cos(a.rumbo), fy = Math.sin(a.rumbo), vx = e.x - (a.x + (fx * fondo(a)) / 2), vy = e.y - (a.y + (fy * fondo(a)) / 2);
  const delante = vx * fx + vy * fy, lado = -vx * fy + vy * fx;
  return delante >= 0 && Math.abs(lado) <= frente(a) / 2 + delante * Math.tan(APERTURA);
}

/** A quién dispara `a` (que no está trabado ni andando), dentro de su abanico: al que le mandaron atacar si está a su alcance; si no, al más cercano (a voluntad). */
function blancoDeTiro(batalla: Batalla, a: Bloque, andando = false): Bloque | null {
  if (!activo(a) || !esDeTiro(a.tropa) || (a.tiros ?? a.tropa.combate.municion!) <= 0 || (!andando && 'mover' in a.orden) || a.replegando) return null;
  // Alt+clic derecho, o puesta al choque: va al contacto en vez de tirar
  if (a.alChoque || ('atacar' in a.orden && a.orden.cuerpo)) return null;
  // la IA, a los que empujan una torre si los tiene a tiro, antes que a quien le mandó (docs/Batallas_Por_Individuos.md, «Las torres de asedio»)
  if ('ia' in a.mando) for (const t of batalla.torres ?? []) {
    const e = t.estado === 'empujada' && t.lleva ? batalla.bloques.find((x) => x.id === t.lleva) : undefined;
    if (e && e.lado !== a.lado && enCampo(e) && enAbanico(a, e) && cerca(a, e, alcanceContra(a, e))) return e;
  }
  const orden = 'atacar' in a.orden ? batalla.bloques.find((x) => x.id === (a.orden as { atacar: string }).atacar) : undefined;
  if (orden && activo(orden) && enAbanico(a, orden) && cerca(a, orden, alcanceContra(a, orden))) return orden;
  if (a.sinVoluntad) return null;
  let mejor: Bloque | null = null, dm = Infinity;
  for (const e of batalla.bloques) {
    if (e.lado === a.lado || !enCampo(e) || escondido(e)) continue;
    const al = Math.min(dm, alcanceContra(a, e));
    if (lejos(a, e, al) || !enAbanico(a, e)) continue;
    const d = distancia(a, e);
    if (d <= al) [mejor, dm] = [e, d];
  }
  return mejor;
}

/** El tiro y la altura (docs/Batallas_Por_Individuos.md, «El muro»): desde el muro al suelo se alcanza un 20 % más; desde el suelo, el pretil
 * para la mitad de lo que va a uno del paso del muro o de un torreón (no al de una subida). */
export const ALTURA = { alcance: 1.2, pretil: 0.5 };
/** El alcance del tiro de `a` contra `e` (`ALTURA`). */
const alcanceContra = (a: Bloque, e: Bloque) => a.tropa.combate.alcance * (pisoDe(a) === 2 && pisoDe(e) !== 2 ? ALTURA.alcance : 1);

/** De la torre, lo que es su frente: el tiro que sale más allá de esto (m, hacia donde mira) le da a ella y no a los que la empujan. */
const TORRE_FRENTE = 0;

/** Lo que tarda el hombre `i` en soltar en cada andanada (s): entre 0 y `DESFASE_DE_ANDANADA`, siempre el mismo para él. */
const DESFASE_DE_ANDANADA = 0.6;
const desfaseDeAndanada = (i: number) => ((i * 0.6180339887) % 1) * DESFASE_DE_ANDANADA;

/** La parte de los disparos de `a` que da en un hombre de `b`: por precisión, por distancia (1 hasta la mitad del alcance, 0,5 en el máximo)
 * y por la formación de `b`. */
export function aciertoDeTiro(a: Bloque, b: Bloque): number {
  const c = a.tropa.combate, d = distancia(a, b), al = alcanceContra(a, b);
  const porDistancia = d <= al / 2 ? 1 : 1 - 0.5 * ((d - al / 2) / (al / 2));
  return ((c.precision ?? 0) / 100) * porDistancia * forma(b.formacion).tiro;
}

/** El daño de un proyectil de `a` que da a un hombre de `b` por `lado`. */
const golpeDeTiro = (a: Bloque, b: Bloque, lado: LadoDelBloque) =>
  danoGolpe(a.tropa.combate, b.tropa.combate) * REGLAS.lado[lado] * costado(b, lado) * escudoContraTiro(b, lado, porAlto(a, b), tiroDe(a.tropa.id).proyectil === 'jabalina') *
  (tiroDe(a.tropa.id).proyectil === 'jabalina' && deCaballeria(b.tropa) ? REGLAS.jabalina.caballeria : 1) * recibe(b) * (1 + REGLAS.porNivel * a.nivel) * a.dia * pegaEn(a);

/** Los proyectiles que suelta `a` contra `b` (§7.1): `k`, por turnos entre sus hombres; dónde cae cada uno se decide ahora (a un hombre al
 * azar de `b`; el que falla, al suelo a 1–4 m de él; el tenso, en la primera casa, empalizada o cerca que cruce). */
function disparar(batalla: Batalla, a: Bloque, b: Bloque, k: number): void {
  const hs = a.hombres, objetivo = b.hombres;
  if (!hs?.length || !objetivo?.length) return;
  // el azar, el de este hombre (`turno`) en este momento: con el de toda la escuadra, los que sueltan en el mismo paso caían todos en el mismo sitio
  const jabalina = tiroDe(a.tropa.id).proyectil === 'jabalina' && ladoTocado(b, a) === 'frente';
  const tiro = tiroDe(a.tropa.id), alto = tiro.forma === 'alto', azar = azarDe(`${a.id}-tiro-${batalla.t}-${a.turno ?? 0}`), p = aciertoDeTiro(a, b), dano = golpeDeTiro(a, b, ladoTocado(b, a));
  for (let q = 0; q < k; q++) {
    const i = (a.turno ?? 0) % hs.length, desde = hs[i]!, j = Math.floor(azar() * objetivo.length), h = objetivo[j]!;
    a.turno = i + 1;
    let hasta: P = h, hombre: P | null = h;
    if (azar() >= p) {
      const g = azar() * 2 * Math.PI, r = 1 + azar() * 3;
      [hasta, hombre] = [{ x: h.x + Math.cos(g) * r, y: h.y + Math.sin(g) * r }, null];
    } else if (h.piso === 2 && pisoDe(desde) !== 2 && azar() < ALTURA.pretil) hombre = null;
    // shortcut: el bosque no para nada; que pare por probabilidad cuando haya bosque en los campos de batalla. Del muro o al muro, nada lo para
    const paro = !alto && batalla.solidos && pisoDe(desde) === 1 && pisoDe(h) === 1 ? tope(batalla.solidos, desde, hasta) : null;
    if (paro) [hasta, hombre] = [paro, null];
    // a los que empujan una torre, de frente, se lo come ella; a los del ariete, también lo de arriba (del muro o en arco), que para su tejado
    const t = batalla.torres && torreDe(batalla, b.id), torre = t && ((desde.x - t.x) * Math.cos(t.rumbo) + (desde.y - t.y) * Math.sin(t.rumbo) > TORRE_FRENTE || (t.ariete && (alto || pisoDe(desde) === 2))) ? t : undefined;
    if (torre) [hasta, hombre] = [{ x: torre.x, y: torre.y }, null];
    const vuela = (Math.hypot(hasta.x - desde.x, hasta.y - desde.y) / tiro.velocidad) * (alto ? ARCO_ALTO : 1);
    (batalla.vuelos ??= []).push({ de: a, a: b, hombre, j, dano, llega: batalla.t + vuela, desde: { ...desde }, hasta: { x: hasta.x, y: hasta.y }, alto, ...(jabalina && { jabalina: batalla.t }), ...(torre && { torre }) });
    a.disparos!.push({ i, x: hasta.x, y: hasta.y, vuela, acierta: !!hombre });
  }
}

/** El golpe de impacto del jinete `h` de `a` despide (atropella) al hombre `j` de `e` `REGLAS.impacto.empuje` m y a los suyos que tiene al lado
 * `impacto.vecinos` m, sobre todo hacia donde va el jinete y algo hacia fuera de él; y no vuelven a su sitio en `impacto.aturde` s. */
function atropellar(batalla: Batalla, a: Bloque, h: P, e: Bloque, j: number): void {
  const hs = e.hombres, t = hs?.[j];
  if (!hs || !t) return;
  const fx = Math.cos(a.rumbo), fy = Math.sin(a.rumbo), centro = { x: t.x, y: t.y }, im = REGLAS.impacto, empuje = categoriaDe(a.tropa)?.empuje ?? im.empuje;
  hs.forEach((o: Hombre, k) => {
    const d = Math.hypot(o.x - centro.x, o.y - centro.y);
    if (k !== j && d > im.atropello) return;
    // varios jinetes pueden despedir al mismo, hasta un tope mientras le dura
    const ya = (o.aturdido ?? 0) > batalla.t ? (o.despedido ?? 0) : 0, m = Math.min(k === j ? empuje : empuje * (im.vecinos / im.empuje), im.tope - ya);
    if (m <= 0.05) return;
    // hacia delante del jinete y hacia fuera de él
    const rx = o.x - h.x, ry = o.y - h.y, rd = Math.hypot(rx, ry) || 1, ux = fx + (0.6 * rx) / rd, uy = fy + (0.6 * ry) / rd, un = Math.hypot(ux, uy) || 1;
    const q = { x: o.x + (ux / un) * m, y: o.y + (uy / un) * m };
    if (!pisable(batalla, q, pisoDe(o))) return;
    [o.x, o.y, o.aturdido, o.despedido] = [q.x, q.y, batalla.t + im.aturde, ya + m];
  });
}

/** Retirarse y recargar (Víctor, 2026-12-20): la caballería se aleja `REGLAS.vuelta.metros` de `e` a la carrera, pagando `REGLAS.vuelta.salida` s de
 * desenganche, y luego le vuelve a cargar (su cola). */
function volver(b: Bloque, e: Bloque): void {
  const dx = b.x - e.x, dy = b.y - e.y, d = Math.hypot(dx, dy), [ux, uy] = d > 0.01 ? [dx / d, dy / d] : [-Math.cos(b.rumbo), -Math.sin(b.rumbo)];
  b.orden = { mover: { x: b.x + ux * REGLAS.vuelta.metros, y: b.y + uy * REGLAS.vuelta.metros }, correr: true };
  b.cola = [{ atacar: e.id, correr: true }];
  b.volviendo = true;
  b.desengancha = b.ignorar.length ? REGLAS.vuelta.salida : 0;
}

/** La orden Retirarse y recargar de `heroe` a uno de sus bloques: de caballería, contra el que ataca o, si no, el primero con el que está trabado. */
export function recargar(batalla: Batalla, heroe: string, id: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (b.sinFuerza) return 'solo_retirada';
  if (!deCaballeria(b.tropa)) return 'no_es_caballeria';
  const trabado = trabados(batalla, b), e = ('atacar' in b.orden && batalla.bloques.find((x) => x.id === (b.orden as { atacar: string }).atacar && enCampo(x))) || trabado[0];
  if (!e) return 'sin_blanco';
  b.ignorar = trabado.map((x) => x.id);
  volver(b, e);
  return null;
}

/** Las de jabalinas como habilidad (`lanzamientosDe`): no tiran solas. */
export const esDeJabalinas = (t: Tropa) => lanzamientosDe(t.id) !== null;

/** A quién lanzaría `a` sus jabalinas ahora: a quien le dispararía, si le quedan y no tiene ninguna en el aire. También andando (Víctor,
 * 2026-12-20: con L mientras se acercaban, salía que no tenían a nadie a tiro). */
export const blancoDeJabalinas = (batalla: Batalla, a: Bloque): Bloque | null =>
  !esDeJabalinas(a.tropa) || a.formacion === 'reposo' || trabados(batalla, a).length || batalla.vuelos?.some((v) => v.de === a) ? null : blancoDeTiro(batalla, a, true);

/** Lanzar jabalinas (la habilidad), un bloque de `heroe`: todos sus hombres a la vez en el próximo paso, al que tiene a tiro (§3.5). */
export function lanzarJabalinas(batalla: Batalla, heroe: string, id: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (b.sinFuerza) return 'solo_retirada';
  if (!esDeJabalinas(b.tropa) || (b.tiros ?? b.tropa.combate.municion!) <= 0) return 'sin_jabalinas';
  // en reposo, sin habilidades (Víctor, 2026-12-21)
  if (b.formacion === 'reposo') return 'en_reposo';
  if (!blancoDeJabalinas(batalla, b)) return 'sin_blanco';
  b.andanada = true;
  return null;
}

/** El empuje de `t` por su tier (`REGLAS.empuje`): el de los tier 4 y 5, más fuerte. */
export const empujeDe = (t: Tropa) => (t.tier >= 4 ? REGLAS.empuje.alto : REGLAS.empuje.bajo);

/** A quién empujaría `b` ahora (¡Empujad!, Víctor, 2026-12-21): en muro de escudos, sin cambiar de formación y sin espera, los hombres de infantería
 * enemiga que su 1.ª fila tiene trabados de frente. La caballería no se deja empujar. */
export function empujables(batalla: Batalla, b: Bloque): { b: Bloque; i: number }[] {
  if (b.formacion !== 'muro_escudos' || !activo(b) || b.sinFuerza || (b.cambiando ?? 0) > 0 || (b.empujeEspera ?? 0) > 0) return [];
  const pe = pelea(batalla), filas = susSitios(b).map((s) => s.fila);
  // (el blanco puede ser de antes de una baja de su escuadra: ese hombre ya no está)
  return (pe.blancos.get(b) ?? []).flatMap((t, i) => {
    const h = t && hombresDe(t.b)[t.i];
    return t && h && filas[i] === 0 && !deCaballeria(t.b.tropa) && ladoTocado(b, h) === 'frente' ? [t] : [];
  });
}

/** ¡Empujad! (Víctor, 2026-12-21): la 1.ª fila del muro echa atrás `metros` a los que tiene de frente y a sus vecinos (el trastabilleo de la
 * carga, `aturdido`), que quedan desequilibrados `aturde` s; el muro da un paso adelante, formado (su ancla); y espera `espera` s. */
// shortcut: el desequilibrio es de la escuadra entera empujada, no solo de sus hombres empujados; por hombre si se nota con escuadras anchas
function aplicarEmpuje(batalla: Batalla, b: Bloque, objetivos: { b: Bloque; i: number }[]): void {
  const em = empujeDe(b.tropa), fx = Math.cos(b.rumbo), fy = Math.sin(b.rumbo), ya = new Set<Hombre>();
  for (const o of objetivos) {
    const hs = o.b.hombres, c = hs?.[o.i];
    if (!hs || !c) continue;
    const centro = { x: c.x, y: c.y };
    for (const h of hs) {
      if (ya.has(h) || Math.hypot(h.x - centro.x, h.y - centro.y) > REGLAS.empuje.vecinos) continue;
      ya.add(h);
      const q = { x: h.x + fx * em.metros, y: h.y + fy * em.metros };
      if (pisable(batalla, q, pisoDe(h))) [h.x, h.y, h.aturdido, h.despedido] = [q.x, q.y, batalla.t + em.aturde, em.metros];
    }
    o.b.desequilibrada = em.aturde;
  }
  // el muro y las empujadas, enteros: si no, las banderas se cruzaban y cada uno volvía a su sitio a través del otro
  for (const e of new Set([b, ...objetivos.map((o) => o.b)])) {
    const q = { x: e.x + fx * em.metros, y: e.y + fy * em.metros };
    if (pisable(batalla, q, pisoDe(e))) [e.x, e.y] = [q.x, q.y];
  }
  [b.empujeEspera, b.empujon] = [em.espera, 0];
  batalla.pelea = undefined;
}

/** ¡Empujad!, un bloque de `heroe` (`empujables`). */
export function empujar(batalla: Batalla, heroe: string, id: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (b.sinFuerza) return 'solo_retirada';
  if (b.formacion !== 'muro_escudos') return 'formacion_no_permitida';
  if ((b.empujeEspera ?? 0) > 0) return 'en_espera';
  const objetivos = empujables(batalla, b);
  if (!objetivos.length) return 'sin_blanco';
  aplicarEmpuje(batalla, b, objetivos);
  return null;
}

/** La IA: empuja en cuanto puede. */
export function empujarSiPuede(batalla: Batalla, b: Bloque): void {
  const objetivos = empujables(batalla, b);
  if (objetivos.length) aplicarEmpuje(batalla, b, objetivos);
}

/** Si la flecha de `a` le cae a `b` por alto, por encima del escudo (Víctor, 2026-12-20: solo el tiro largo): la de arco, de más del 60 % de su
 * alcance; más cerca va tensa y el escudo la para entera. */
const TIRO_LARGO = 0.6;
const porAlto = (a: Bloque, b: Bloque) => tiroDe(a.tropa.id).forma === 'alto' && distancia(a, b) > TIRO_LARGO * a.tropa.combate.alcance;

/** Lo que deja pasar el escudo de `b` de un proyectil (Víctor, 2026-12-20; `ESCUDOS`): solo de frente; en muro de escudos, ×1,5 (hasta el
 * 80 %); el que cae por alto (las flechas de lejos, `porAlto`) pasa por encima del escudo, que para la mitad. */
function escudoContraTiro(b: Bloque, lado: LadoDelBloque, alto: boolean, jabalina = false): number {
  const e = escudoDe(b.tropa.id);
  if (!e || lado !== 'frente') return 1;
  const para = Math.min(0.8, ESCUDOS[e].para * (b.formacion === 'muro_escudos' ? 1.5 : 1)) * (alto ? 0.5 : 1);
  return 1 - para * (jabalina ? REGLAS.jabalina.escudo : 1) * sano(b);
}
/** Lo que le queda del escudo a `b` con lo que le han roto las jabalinas (`REGLAS.jabalina`). */
const sano = (b: Bloque) => 1 - (b.escudoRoto ?? 0);

/** Lo que deja pasar el bloqueo de `b` (solo de frente; el muro de escudos, ×1,5). */
function bloqueoDe(b: Bloque, lado: LadoDelBloque): number {
  if ((b.desequilibrada ?? 0) > 0) return 1;
  const bl = b.tropa.combate.bloqueo * forma(b.formacion).bloqueo * sano(b);
  return lado === 'frente' ? 1 - bl / (bl + REGLAS.bloqueoBase) : 1;
}
/** Cambiando de formación, recibe un 25 % más. */
const recibe = (b: Bloque) => ((b.cambiando ?? 0) > 0 ? REGLAS.cambio.dano : 1) * ((b.desequilibrada ?? 0) > 0 ? REGLAS.empuje.recibe : 1);
/** En cuadro o en muro de escudos, recibe más por flancos y espalda (`REGLAS.cuadro.costado`, `REGLAS.muro.costado`). */
const costado = (b: Bloque, lado: LadoDelBloque) => (lado === 'frente' ? 1 : b.formacion === 'cuadro' ? REGLAS.cuadro.costado : b.formacion === 'muro_escudos' ? REGLAS.muro.costado : 1);
/** Lo que pega `a` por su formación: en muro de escudos, menos (`REGLAS.muro.dano`). */
const pegaEn = (a: Bloque) => (a.formacion === 'muro_escudos' ? REGLAS.muro.dano : 1);

/** De la caballería que carga, el lado por el que entró a cada enemigo: atraviesa la tropa, y mirado hombre a hombre la carga de frente acababa
 * contando como golpe por la espalda (Víctor, 2026-12-26). Se olvida al separarse 4 m. */
const entradas = new WeakMap<Bloque, Map<Bloque, LadoDelBloque>>();
/** Por dónde recibe `b` los golpes de `a` (dados desde `desde`, su centro o uno de sus hombres): por la retaguardia si se está desenganchando de él. */
export function ladoRecibido(b: Bloque, a: Bloque, desde: P = a): LadoDelBloque {
  if ((b.desengancha ?? 0) > 0 && b.ignorar.includes(a.id)) return 'retaguardia';
  const entro = entradas.get(a)?.get(b), cara = frentes.get(b)?.get(a);
  // la cargada que ya se giró hacia los caballos les da la cara
  if (entro) return cara === null ? 'frente' : entro;
  return cara ?? ladoTocado(b, desde);
}

/** El daño que hace `a` a `b` en `dt` segundos de cuerpo a cuerpo (la primera fila a lo ancho del contacto, `combatientes`): el desenganche. */
export function danoCuerpoACuerpo(a: Bloque, b: Bloque, dt: number): number {
  if (!activo(a) || a.sinFuerza) return 0;
  return combatientes(a, b) * danoDeUno(a, b, ladoRecibido(b, a), dt, (a.carga ?? 0) > 0);
}

/** El daño que hace un hombre de `a` a uno de `b` en `dt` segundos, por `lado` (§6.1): a ritmo continuo, golpe / cadencia. */
function danoDeUno(a: Bloque, b: Bloque, lado: LadoDelBloque, dt: number, cargando: boolean): number {
  // la desequilibrada por un empujón no pega
  if ((a.desequilibrada ?? 0) > 0) return 0;
  const golpes = dt / a.tropa.combate.cadencia, montada = deCaballeria(a.tropa), montadaB = deCaballeria(b.tropa);
  const bonus = (montada ? REGLAS.carga.caballeria : REGLAS.carga.infanteria) * cargaDeForma(a);
  // la caballería que carga de frente contra una escuadra afianzada pierde el bonus, y esta le pega el doble mientras dure la carga; contra
  // el cuadro afianzado de la falange, también la infantería
  const carga = cargando && !((montada || b.formacion === 'cuadro') && b.afianzada && lado === 'frente') ? 1 + bonus : 1;
  const alCaballo = (a.afianzada || a.formacion === 'muro_escudos') && montadaB && (b.carga ?? 0) > 0 && ladoTocado(a, b) === 'frente' ? (a.afianzada ? braceDe(a).contraCarga : 1) * (categoriaDe(b.tropa)?.rebote ?? 1) : 1;
  const bonos = (montadaB && LANZA.has(a.tropa.id) ? REGLAS.bonos.lanzaContraCaballeria : 1) * (montada && esDeTiro(b.tropa) ? REGLAS.bonos.caballeriaContraTiro : 1)
    * (montada && (esDeTiro(b.tropa) || b.estado === 'desbandada') ? (categoriaDe(a.tropa)?.persigue ?? 1) : 1);
  return golpes * danoGolpe(a.tropa.combate, b.tropa.combate) * REGLAS.acierto * REGLAS.lado[lado] * costado(b, lado) * bloqueoDe(b, lado) * forma(b.formacion).cuerpo * recibe(b) * carga * (1 + REGLAS.porNivel * a.nivel) * (a.estado === 'vacilante' ? REGLAS.vacilante : 1) * a.dia * (esDeTiro(a.tropa) && !CARROS.has(a.tropa.id) ? REGLAS.cuerpoDeTiro : 1)
    * (a.afianzada ? braceDe(a).dano : 1) * alCaballo * bonos * pegaEn(a) * (b.formacion === 'cuna' && !((b.carga ?? 0) > 0) && lado === 'flanco' ? REGLAS.impacto.cunaParada : 1);
}
const LANZA = new Set(TROPAS_DE_LANZA);

/** Afianzada (brace) no es una orden, es un estado (Víctor, 2026-12-20): la tropa de lanza en Línea (o en Muro de escudos, o en el Cuadro de la falange), parada
 * (sin cola) y sin cambiar de formación. Lo gana cuando todos sus hombres llegan a su sitio (`EN_SU_SITIO`) y lo pierde al moverse, al cambiar
 * de formación o al desbandarse; peleando lo guarda aunque los de delante se adelanten a pegar. */
const puedeAfianzar = (b: Bloque) => LANZA.has(b.tropa.id) && 'quieto' in b.orden && !b.cola?.length && (b.formacion === 'linea' || b.formacion === 'muro_escudos' || b.formacion === 'cuadro') && !((b.cambiando ?? 0) > 0) && b.estado !== 'desbandada';
/** Lo más que se aparta un hombre de su sitio para contar como en él (m). */
const EN_SU_SITIO = 0.3;
/** Si todos los hombres de `b` están en su sitio. */
const enSuSitio = (b: Bloque) => !!b.hombres && sitiosEnElCampo(b).every((p, i) => { const h = b.hombres![i]; return !!h && Math.hypot(h.x - p.x, h.y - p.y) <= EN_SU_SITIO; });

/** Pone o quita el estado de afianzada de `b` (`puedeAfianzar`). */
function afianzarse(batalla: Batalla, b: Bloque): void {
  const si = puedeAfianzar(b) && (!!b.afianzada || enSuSitio(b));
  if (!!b.afianzada === si) return;
  b.afianzada = si;
  batalla.pelea = undefined;
}

const enMuro = (b: Bloque) => b.formacion === 'muro_escudos' && activo(b) && !((b.cambiando ?? 0) > 0);
/** La afianzada o en muro de escudos que toca al enemigo guarda la línea (Víctor, 2026-12-26): sus sitios quedan fijos y, con bajas, el de detrás
 * tapa el hueco del de delante (`quitarHombres`) sin que se muevan los demás. `hombro`, lo que ocupa cada uno al apartar a los enemigos (m): entre dos no cabe ninguno;
 * `peso`, lo que aguanta el empujón; `rehace`, los s sin tocar a nadie (`t`, la última vez) para volver a formar. */
const FIJA = { hombro: 0.55, peso: 3, rehace: 3 };
const filaFija = new WeakMap<Bloque, { sitios: Sitio[]; t: number }>();
function fijarLaFila(batalla: Batalla, b: Bloque): void {
  const f = filaFija.get(b), guarda = b.afianzada || (enMuro(b) && !seVa(b));
  if (guarda && trabados(batalla, b).length) filaFija.set(b, { sitios: f?.sitios.length === b.soldados ? f.sitios : [...susSitios(b)], t: batalla.t });
  else if (f && (!guarda || batalla.t - f.t > FIJA.rehace)) filaFija.delete(b);
}

// ─────────────────────────── órdenes ───────────────────────────

export type RechazoDeOrden = 'no_es_tuyo' | 'no_es_aliado' | 'solo_el_dueno' | 'huyendo' | 'fuera_del_campo' | 'no_existe' | 'formacion_no_permitida' | 'fuera_del_despliegue' | 'no_se_pisa' | 'solo_retirada' | 'carro_ajeno' | 'carro_asegurado' | 'modo_no_permitido' | 'orden_invalida' | 'cola_llena' | 'carro_ocupado' | 'sin_jabalinas' | 'sin_blanco' | 'no_es_caballeria' | 'en_espera' | 'en_reposo' | 'puerta_rota' | 'no_a_pie' | 'sin_escala' | 'escala_ocupada' | 'no_se_escala' | 'con_escala' | 'sin_torre' | 'torre_ocupada' | 'no_se_arrima';

/** ¿Está `p` dentro del rectángulo `r`? */
export function dentroDe(r: Rect, p: P): boolean {
  const dx = p.x - r.x, dy = p.y - r.y;
  return Math.abs(dx * r.eje.x + dy * r.eje.y) <= r.fondo / 2 && Math.abs(-dx * r.eje.y + dy * r.eje.x) <= r.ancho / 2;
}

/** Los sitios de un grupo o de un trazo en el despliegue, metidos en la zona (Víctor, 2026-12-14): si alguno se sale, se corren todos juntos lo justo
 * para entrar, así no se pisan. Si el grupo no cabe de fondo o de ancho, por ese lado se queda como está (y lo que se salga se rechaza). */
export function meterEnZona(sitios: Map<string, P>, r: Rect): void {
  const l = { x: -r.eje.y, y: r.eje.x };
  const correr = (eje: P, medio: number) => {
    const v = [...sitios.values()].map((p) => (p.x - r.x) * eje.x + (p.y - r.y) * eje.y);
    const [lo, hi] = [Math.min(...v), Math.max(...v)];
    return hi - lo > 2 * medio ? 0 : Math.max(-medio - lo, 0) + Math.min(medio - hi, 0);
  };
  const f = correr(r.eje, r.fondo / 2), a = correr(l, r.ancho / 2);
  for (const p of sitios.values()) [p.x, p.y] = [p.x + r.eje.x * f + l.x * a, p.y + r.eje.y * f + l.y * a];
}

/** La zona de despliegue de un bando (§3.1): 200 m de lado a lado y 100 de fondo, centrada en su placa y de cara al enemigo; en un pueblo, la
 * recortada por detrás hasta su campamento. */
export function zonaDeDespliegue(batalla: Batalla, lado: Lado, placa: P): Rect {
  return batalla.despliegues?.[lado] ?? { x: placa.x, y: placa.y, eje: batalla.huida[lado], ...REGLAS.despliegue };
}

/** El despliegue a mano (§3.1): antes de empezar, cada humano pone sus bloques donde quiera dentro de la zona de despliegue de su bando. */
export function desplegar(batalla: Batalla, heroe: string, id: string, p: P, zona: Rect, forma: { rumbo?: number; columnas?: number } = {}): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  const f = aFormar(b, forma);
  if (!f) return 'orden_invalida';
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !dentroDe(zona, p)) return 'fuera_del_despliegue';
  if (!pisable(batalla, p)) return 'no_se_pisa';
  [b.x, b.y] = [p.x, p.y];
  parar(b);
  b.rumbo = f.rumbo ?? b.rumbo;
  b.columnas = f.columnas ?? b.columnas;
  return null;
}

/** El rumbo y los hombres de frente que pide una orden de mover, o null si no valen (no son números); los hombres de frente, recortados a los
 * límites de la escuadra. */
function aFormar(b: Bloque, o: { rumbo?: number; columnas?: number }): { rumbo?: number; columnas?: number } | null {
  if ((o.rumbo !== undefined && !Number.isFinite(o.rumbo)) || (o.columnas !== undefined && !Number.isFinite(o.columnas))) return null;
  const [min, max] = limitesDeColumnas(b.soldados);
  return { rumbo: o.rumbo, columnas: o.columnas === undefined ? undefined : Math.min(max, Math.max(min, Math.round(o.columnas))) };
}

/** ¿Vale el trazo de una orden de mover? `rumbo`, si viene, es un número; `frente`, si viene, es positivo y trae `rumbo`. */
export const trazoValido = (a: { rumbo?: number; frente?: number }) =>
  (a.rumbo === undefined || Number.isFinite(a.rumbo)) && (a.frente === undefined || (Number.isFinite(a.frente) && a.frente > 0 && a.rumbo !== undefined));

/** La escuadra tal como la coloca `src/batalla/trazo.ts`. */
export function pieza(b: Bloque): Pieza {
  const { lateral, filas } = colocacion(b.tropa.id, b.formacion, separacionDe(b.tropa), b.tropa.tier);
  return { id: b.id, x: b.x, y: b.y, soldados: b.soldados, lateral, filas, tiro: esDeTiro(b.tropa) };
}

/** Cambiar de formación (§3.2): solo a una que permita el ticket; tarda 3 s y mantiene el centro, el rumbo y la orden. */
export function formar(batalla: Batalla, heroe: string, id: string, formacion: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (!b.permitidas.includes(formacion)) return 'formacion_no_permitida';
  if (formacion === 'muro_escudos' && escalaDe(batalla, id)) return 'con_escala';
  if (formacion === b.formacion) return null;
  ponerFormacion(b, formacion);
  return null;
}

/** Cambia la formación de `b`, que tarda 3 s en cambiar (los humanos, con `formar`; la IA, directamente). */
export function ponerFormacion(b: Bloque, formacion: string): void {
  b.formacion = formacion;
  b.columnas = columnasPara(b.tropa.id, formacion, b.soldados, b.tropa.tier);
  b.cambiando = REGLAS.cambio.dura;
}

/** Los puntos como mucho de la cola de órdenes de un bloque (§3.14). */
export const MAX_COLA = 16;

/** Deja quieto a `b` y vacía su cola. */
const parar = (b: Bloque): void => void ([b.orden, b.cola] = [{ quieto: true }, []]);

/** Rehacer el frente con un trazo cuesta como cambiar de formación (Víctor, 2026-12-14): 3 s recibiendo más daño. El mismo frente, nada. */
const rehacerFrente = (b: Bloque, o: OrdenDeBloque): void => {
  if ('mover' in o && o.columnas && o.columnas !== b.columnas) [b.columnas, b.cambiando] = [o.columnas, REGLAS.cambio.dura];
};

/** Su orden acabó (llegó, o ya no hay a quién atacar): sigue la siguiente de la cola, o se queda quieto. Un ataque que empieza así guarda su puesto (Guardia). */
const acabada = (b: Bloque): void => {
  b.orden = b.cola?.shift() ?? { quieto: true };
  // el que vuelve de recargar ya se alejó: al que deja atrás no lo ignora, o no le contaría la carga
  if (b.volviendo) [b.ignorar, b.volviendo] = [[], false];
  rehacerFrente(b, b.orden); // un trazo encadenado se rehace al empezar
  if ('atacar' in b.orden) b.puesto = { x: b.x, y: b.y };
};

/** Adónde va `b`, en orden: el punto de su orden y los de su cola; en un ataque, donde está ahora el enemigo. */
export function rutaDe(batalla: Batalla, b: Bloque): P[] {
  // con los puntos del rodeo que lleva hacia el de ahora
  const rodeo = ('mover' in b.orden || 'atacar' in b.orden) && b.ruta ? b.ruta.puntos : [];
  return [...rodeo, ...[b.orden, ...(b.cola ?? [])].flatMap((o) => 'mover' in o ? [o.mover] : 'atacar' in o ? batalla.bloques.filter((x) => x.id === o.atacar && enCampo(x)).map((x) => ({ x: x.x, y: x.y })) : [])];
}

/** Una orden de `heroe` a uno de sus bloques; null si vale. Con `encadenar`, una de mover o atacar se pone detrás de la que lleva (§3.14); si no lleva ninguna, es la orden. */
export function ordenar(batalla: Batalla, heroe: string, id: string, orden: OrdenDeBloque, encadenar = false): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (b.sinFuerza && !('retirada' in orden)) return 'solo_retirada';
  if ('retirada' in orden && b.cedidaPor) return 'solo_el_dueno';
  if ('mover' in orden && (!Number.isFinite(orden.mover.x) || !Number.isFinite(orden.mover.y) || Math.abs(orden.mover.x) > batalla.jugable / 2 || Math.abs(orden.mover.y) > batalla.jugable / 2)) return 'fuera_del_campo';
  // la caballería no sube al muro (docs/Batallas_Por_Individuos.md, «El muro»)
  if ('mover' in orden && (!pisable(batalla, orden.mover, orden.piso ?? 1) || (orden.piso === 2 && batalla.pisos && deCaballeria(b.tropa)))) return 'no_se_pisa';
  if ('mover' in orden) {
    const f = aFormar(b, orden);
    if (!f) return 'orden_invalida';
    orden = enElMuro(batalla, b, { ...orden, ...f });
  }
  if ('atacar' in orden) {
    const o = batalla.bloques.find((x) => x.id === orden.atacar);
    if (!o || o.lado === b.lado || !enCampo(o) || escondido(o)) return 'no_existe';
  }
  if (encadenar && ('mover' in b.orden || 'atacar' in b.orden) && ('mover' in orden || 'atacar' in orden)) {
    if ((b.cola?.length ?? 0) >= MAX_COLA) return 'cola_llena';
    (b.cola ??= []).push({ ...orden });
    return null;
  }
  b.cola = [];
  olvidarEscalas(batalla, b.id);
  olvidarTorres(batalla, b.id);
  rehacerFrente(b, orden);
  if ('atacar' in orden && !('atacar' in b.orden)) b.puesto = { x: b.x, y: b.y };
  b.orden = { ...orden };
  // con la escala a cuestas no se corre
  if (('mover' in b.orden || 'atacar' in b.orden) && escalaDe(batalla, b.id)) b.orden.correr = false;
  b.ignorar = trabados(batalla, b).map((e) => e.id);
  // salir de un choque (no seguir atacando al mismo) cuesta 3 s de golpes por la espalda
  const sale = b.ignorar.length > 0 && !('quieto' in orden) && !('atacar' in orden && b.ignorar.includes(orden.atacar));
  b.desengancha = sale ? REGLAS.desenganche.dura : 0;
  return null;
}

/** La orden de mover `b` al muro (`piso` 2), encajada en su paso (docs/Batallas_Por_Individuos.md, «El muro»): sin rumbo, de cara al campo; de
 * cara al campo (o de espaldas), con las filas que caben en lo hondo del paso; de través (cortando el paso), con los hombres de frente que caben a lo ancho. */
export function enElMuro<O extends { mover: P; rumbo?: number; columnas?: number; piso?: number }>(batalla: Batalla, b: Bloque, o: O): O {
  const m = o.piso === 2 ? batalla.pisos?.muros.find((c) => aCaja(c, o.mover) === 0) : undefined;
  if (!m) return o;
  const fuera = Math.atan2(Math.cos(m.giro), -Math.sin(m.giro)), rumbo = o.rumbo ?? fuera, ancho = m.fondo - 1;
  const { lateral, filas } = colocacion(b.tropa.id, b.formacion, separacionDe(b.tropa), b.tropa.tier), [min, max] = limitesDeColumnas(b.soldados), c = o.columnas ?? b.columnas;
  const columnas = Math.abs(Math.cos(rumbo - fuera)) >= Math.SQRT1_2 ? Math.max(c, Math.ceil(b.soldados / Math.max(1, Math.floor(ancho / filas)))) : Math.min(c, Math.floor(ancho / lateral));
  return { ...o, rumbo, columnas: Math.min(max, Math.max(min, columnas)) };
}

/** Cede el mando de un bloque de `heroe` a su aliado `a` (que sea un humano de su bando, conectado, lo mira el servidor): la escuadra sigue
 * siendo suya y la recupera cuando quiera; el aliado le da todas las órdenes menos la retirada (Víctor, 2026-12-16). */
export function ceder(batalla: Batalla, heroe: string, id: string, a: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b || !enCampo(b)) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe || b.cedidaPor) return 'no_es_tuyo';
  [b.mando, b.cedidaPor] = [{ humano: a }, heroe];
  return null;
}

/** El mando de un bloque cedido vuelve a su dueño: lo recupera él o se lo devuelve el aliado que lo manda. */
export function recuperar(batalla: Batalla, heroe: string, id: string): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b || !enCampo(b)) return 'no_existe';
  if (!b.cedidaPor || (b.cedidaPor !== heroe && !('humano' in b.mando && b.mando.humano === heroe))) return 'no_es_tuyo';
  b.mando = { humano: b.cedidaPor };
  delete b.cedidaPor;
  return null;
}

/** A la carrera o al paso (la C o el botón », Víctor 2026-12-16): cambia la orden de mover o atacar que lleva y las de su cola; quieto, nada. */
export function aCorrer(batalla: Batalla, heroe: string, id: string, correr: boolean): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (typeof correr !== 'boolean') return 'orden_invalida';
  if (correr && escalaDe(batalla, id)) return 'con_escala';
  for (const o of [b.orden, ...(b.cola ?? [])]) if ('mover' in o || 'atacar' in o) o.correr = correr;
  return null;
}

/** Lo que manda `heroe` cedido vuelve a sus dueños (se desconectó). Devuelve los dueños, para avisarles. */
export function devolverCedidos(batalla: Batalla, heroe: string): string[] {
  const duenos = new Set<string>();
  for (const b of batalla.bloques) if (b.cedidaPor && 'humano' in b.mando && b.mando.humano === heroe) {
    duenos.add(b.cedidaPor);
    b.mando = { humano: b.cedidaPor };
    delete b.cedidaPor;
  }
  return [...duenos];
}

/** Enciende o apaga un modo de comportamiento de un bloque de `heroe`: Guardia, de cualquiera; Escaramuza y Disparar a voluntad, de las de tiro;
 * Al choque, de las montadas que tiran y cargan. */
export function ponerModo(batalla: Batalla, heroe: string, id: string, modo: Modo, encender: boolean): RechazoDeOrden | null {
  const b = batalla.bloques.find((x) => x.id === id);
  if (!b) return 'no_existe';
  if (!('humano' in b.mando) || b.mando.humano !== heroe) return 'no_es_tuyo';
  if (!activo(b)) return 'huyendo';
  if (b.sinFuerza) return 'solo_retirada';
  if (!MODOS.includes(modo) || typeof encender !== 'boolean' || (modo === 'volver' ? !deCaballeria(b.tropa) : modo !== 'guardia' && !esDeTiro(b.tropa)) || (modo === 'choque' && !tiraYCarga(b.tropa.id))) return 'modo_no_permitido';
  if (modo === 'choque' && encender && b.formacion === 'reposo') return 'en_reposo';
  if (modo === 'guardia') b.guardia = encender;
  else if (modo === 'escaramuza') b.escaramuza = encender;
  else if (modo === 'choque') b.alChoque = encender;
  else if (modo === 'volver') b.cargaYVuelta = encender;
  else b.sinVoluntad = !encender;
  return null;
}

/** Los enemigos trabados con `b`: algún hombre de uno tiene a uno del otro al alcance (§6.1). */
export function trabados(batalla: Batalla, b: Bloque): Bloque[] {
  const t = pelea(batalla).trabas.get(b);
  return t?.size ? batalla.bloques.filter((e) => t.has(e) && enCampo(e)) : [];
}

/** El rectángulo, con los ejes del campo, que encierra a los hombres de `b` con sus cuerpos. */
function cajaDe(b: Bloque): { b: Bloque; x0: number; y0: number; x1: number; y1: number } {
  const r = filaFija.has(b) ? FIJA.hombro : radioDe(b), c = { b, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const h of hombresDe(b)) [c.x0, c.y0, c.x1, c.y1] = [Math.min(c.x0, h.x - r), Math.min(c.y0, h.y - r), Math.max(c.x1, h.x + r), Math.max(c.y1, h.y + r)];
  return c;
}

/** Para cada escuadra en campo, lo que hay como poco de sus hombres a los del enemigo más cercano (m, entre sus `cajaDe`). */
function alEnemigo(batalla: Batalla): Map<Bloque, number> {
  const cajas = batalla.bloques.filter(enCampo).map(cajaDe);
  return new Map(cajas.map((a) => [a.b, cajas.reduce((m, c) => (c.b.lado === a.b.lado ? m : Math.min(m, Math.hypot(Math.max(0, a.x0 - c.x1, c.x0 - a.x1), Math.max(0, a.y0 - c.y1, c.y0 - a.y1)))), Infinity)]));
}

/** Los hombres de unas escuadras para `vecinosDe`. */
const gruposDe = (bs: Bloque[], paso?: (b: Bloque) => number) => vecinosDe(bs.map((b) => ({ paso: paso?.(b), hombres: hombresDe(b), lado: b.lado === 'atacante' ? 0 : 1, radio: radioDe(b), hombro: filaFija.has(b) ? FIJA.hombro : undefined, peso: b.arrolla && (b.carga ?? 0) > 0 ? REGLAS.impacto.peso : filaFija.has(b) ? FIJA.peso : 1 })));

const radioDe = (b: Bloque) => (CARROS.has(b.tropa.id) ? RADIO_CARRO : b.tropa.velocidad >= VELOCIDAD_CABALLERIA ? RADIO_MONTADO : RADIO_A_PIE);
/** Hasta dónde pega un hombre de `b`, de borde a borde de los cuerpos: el alcance de su tropa; las de tiro, 1 m (§6.1). */
export const alcanceDe = (b: Bloque) => (esDeTiro(b.tropa) ? 1 : b.tropa.combate.alcance);

/** Quién pega a quién con los hombres donde están ahora: cada hombre, al enemigo más cercano a su alcance (prefiriendo el de delante) y sin
 * nada sólido entre los dos; si no hay sólidos, sin nada que no se pisa. Se guarda en `Batalla.pelea` hasta que alguno se mueva o caiga. */
function pelea(batalla: Batalla): Pelea {
  if (batalla.pelea?.fija) return batalla.pelea;
  const firma = batalla.bloques.reduce((t, b, k) => t + (k + 1) * (b.x * 7.31 + b.y * 3.17), 0);
  if (batalla.pelea?.firma === firma) return batalla.pelea;
  // solo las escuadras con algún enemigo cerca, para no buscar en las demás
  const lejania = alEnemigo(batalla), bloques = [...lejania].filter(([, d]) => d <= CIERRA * 2).map(([b]) => b), s = batalla.solidos, rejilla = batalla.noSePisa;
  const vecinos = gruposDe(bloques);
  // los del muro, por los sólidos del muro
  const sm = batalla.pisos?.solidosMuro;
  const ve = s ? (a: P, c: P) => despejado(sm && !(pisoDe(a) & pisoDe(c) & 1) ? sm : s, a, c, 0) : rejilla ? (a: P, c: P) => enRecta(rejilla, a, c) : () => true;
  const blancos = new Map<Bloque, ({ b: Bloque; i: number } | null)[]>(), mas = new Map<Bloque, { b: Bloque; i: number }[][]>(), trabas = new Map(bloques.map((b) => [b, new Set<Bloque>()]));
  const traba = (b: Bloque, e: Bloque) => (trabas.get(b)!.add(e), trabas.get(e)!.add(b));
  bloques.forEach((b, g) => {
    const afianzada = !!b.afianzada && activo(b), fila2 = afianzada ? colocacion(b.tropa.id, b.formacion, null, b.tropa.tier).filas : 0;
    // las filas de atrás que llegan por encima de la primera: la 2.ª; en el cuadro de la falange (Víctor, 2026-12-20), las 4
    const tras = b.formacion === 'cuadro' ? 3 : 1;
    const cerca = lejania.get(b)! <= alcanceDe(b) + fila2 * tras;
    // afianzada: hasta 3 enemigos por hombre, solo hacia delante, y los de la 2.ª fila (en cuadro, las 4) alcanzan tantas filas más lejos
    const filas = afianzada ? susSitios(b).map((s) => s.fila) : null, extra: { b: Bloque; i: number }[][] = [];
    blancos.set(b, vecinos.grupos[g]!.hombres.map((_, i) => {
      if (!cerca) return null;
      if (filas) {
        const rs = blancosDe(vecinos, g, i, alcanceDe(b) + (filas[i]! <= tras ? filas[i]! * fila2 : 0), b.rumbo, ve, braceDe(b).blancos, (braceDe(b).arco * Math.PI) / 180);
        extra.push(rs.slice(1).map((r) => ({ b: bloques[r.g]!, i: r.i })));
        for (const r of rs) traba(b, bloques[r.g]!);
        return rs[0] ? { b: bloques[rs[0].g]!, i: rs[0].i } : null;
      }
      const r = blancoDe(vecinos, g, i, alcanceDe(b), b.rumbo, ve);
      if (!r) return null;
      traba(b, bloques[r.g]!);
      return { b: bloques[r.g]!, i: r.i };
    }));
    if (filas) mas.set(b, extra);
  });
  return (batalla.pelea = { firma, vecinos, bloques, blancos, mas, trabas, ve });
}

// ─────────────────────────── el paso ───────────────────────────

/** Escaramuza: si el cuerpo a cuerpo enemigo (en pie y sin estar ya trabado con él) se les acerca a menos de `REGLAS.escaramuza.radio`, `b` retrocede, sin
 * girar, a la carrera; devuelve si se movió. */
// shortcut: retrocede en línea recta sin girar ni mirar a otros enemigos, y contra el borde o el agua se queda quieta y tira; con una huida con rumbo si jugando se queda acorralada
function replegar(batalla: Batalla, b: Bloque, velocidad: number, dt: number): boolean {
  if (trabados(batalla, b).length) return false;
  let amenaza: Bloque | null = null, dm = REGLAS.escaramuza.radio;
  for (const e of batalla.bloques) {
    if (e.lado === b.lado || !activo(e) || e.sinFuerza || esDeTiro(e.tropa) || !(pisoDe(e) & pisoDe(b)) || lejos(b, e, dm)) continue;
    const d = distancia(b, e);
    if (d <= dm) [amenaza, dm] = [e, d];
  }
  if (!amenaza) return false;
  const dx = b.x - amenaza.x, dy = b.y - amenaza.y, n = Math.hypot(dx, dy) || 1, limite = batalla.jugable / 2 - 1, v = velocidad;
  const siguiente = { x: b.x + (dx / n) * v * dt, y: b.y + (dy / n) * v * dt };
  if (!pisable(batalla, siguiente, pisoDe(b)) || Math.abs(siguiente.x) > limite || Math.abs(siguiente.y) > limite) return false;
  [b.x, b.y] = [siguiente.x, siguiente.y];
  return true;
}

/** Lo que anda el ancla esperando a sus hombres: con más de 2 m de rezago frena, hasta un cuarto con 4,25 m; nunca se para del todo. */
export const freno = (b: Bloque) => Math.min(1, Math.max(0.25, 1 - ((b.rezago ?? 0) - 2) / 3));

/** ¿Entraría `b`, al ir a `sig`, en el rectángulo de un enemigo en campo, o se metería más en el que ya pisa? Alejarse o rozar sí se puede. */
function chocaConEnemigo(batalla: Batalla, b: Bloque, sig: P): boolean {
  const x0 = b.x, y0 = b.y;
  for (const e of batalla.bloques) {
    // la que huye no es un muro: se la alcanza (si no, quien la persigue avanzaba a trompicones; Víctor, 2026-12-20)
    if (e.lado === b.lado || !enCampo(e) || e.estado === 'desbandada' || !(pisoDe(e) & pisoDe(b)) || lejos(b, e, SALTO)) continue;
    [b.x, b.y] = [sig.x, sig.y];
    const pisa = distancia(b, e) === 0;
    [b.x, b.y] = [x0, y0];
    // con una cerca (lo que no se pisa) por medio no le tapa: rodea por su camino (si no, se quedaban los dos parados a cada lado de ella)
    if (pisa && Math.hypot(sig.x - e.x, sig.y - e.y) < Math.hypot(x0 - e.x, y0 - e.y) && (!batalla.noSePisa || enRecta(batalla.noSePisa, b, e))) return true;
  }
  return false;
}

/** ¿Lleva una escala, una torre o un ariete, o va a cogerlo? Se abre paso entre los suyos. */
const conMaterial = (batalla: Batalla, b: Bloque) => [...(batalla.torres ?? []), ...(batalla.escalas ?? [])].some((m) => (m.lleva === b.id && m.estado !== 'rota') || m.cogiendo === b.id);

const enMarcha = (b: Bloque) => !!(b.anda || b.tras || 'mover' in b.orden);

/** La aliada que tiene `b` delante al ir a `sig`, camino de `destino`, y en la que se metería (los rectángulos se pisarían): la que va hacia el mismo
 * lado y no más despacio que ella, o espera a otra; la que está parada donde `b` va a pararse; o la trabada, si `b` va a atacar. A las demás las
 * cruza a empujones (`entreAliados`). */
function aliadaDelante(batalla: Batalla, b: Bloque, sig: P, destino: P): Bloque | undefined {
  const c = Math.cos(b.rumbo), s = Math.sin(b.rumbo), { x, y } = b;
  return batalla.bloques.find((o) => {
    if (o === b || o.lado !== b.lado || !enCampo(o) || o.estado === 'desbandada' || 'retirada' in o.orden || !(pisoDe(o) & pisoDe(b)) || lejos(b, o, SALTO)) return false;
    const vx = o.x - x, vy = o.y - y;
    if ((vx * c + vy * s) / (fondo(b) + fondo(o)) <= Math.abs(vy * c - vx * s) / (frente(b) + frente(o))) return false;
    if (enMarcha(o)) {
      if (Math.cos(o.rumbo - b.rumbo) <= 0 || (!o.tras && o.tropa.velocidad < b.tropa.velocidad)) return false;
      // en corro, cada una tras la siguiente, no esperaría ninguna
      for (let k = 0, q: Bloque | undefined = o; q?.tras && k < batalla.bloques.length; k++, q = batalla.bloques.find((e) => e.id === q!.tras)) if (q.tras === b.id) return false;
    } else if ('atacar' in b.orden) {
      if (!trabados(batalla, o).length) return false;
    } else if (pisoDe(b) === 3 || Math.abs((destino.x - o.x) * Math.cos(o.rumbo) + (destino.y - o.y) * Math.sin(o.rumbo)) > fondo(o) / 2 || Math.abs((destino.y - o.y) * Math.cos(o.rumbo) - (destino.x - o.x) * Math.sin(o.rumbo)) > frente(o) / 2) return false;
    [b.x, b.y] = [sig.x, sig.y];
    const pisa = distancia(b, o) === 0;
    [b.x, b.y] = [x, y];
    return pisa;
  });
}

/** La caballería lanzada a la carga: corrió lo que pide una carga en su ventana (`REGLAS.carga`). */
const lanzada = (b: Bloque) => deCaballeria(b.tropa) && (b.carrera ?? []).reduce((s, x) => s + x, 0) >= REGLAS.carga.metros;

/** Lo que le falta a `b` para mirar a `rumbo` (rad, con su signo). */
const faltaGirar = (b: Bloque, rumbo: number) => Math.atan2(Math.sin(rumbo - b.rumbo), Math.cos(rumbo - b.rumbo));
/** Gira `b` `delta` rad, o lo que dé su ritmo en `dt`. */
function girar(b: Bloque, delta: number, dt: number): void {
  const giro = (((b.tropa.velocidad >= VELOCIDAD_CABALLERIA ? REGLAS.giroCaballeria : REGLAS.giro) * Math.PI) / 180) * dt;
  b.rumbo += Math.max(-giro, Math.min(giro, delta));
}

/** Mueve `b` hacia `destino`, por su camino, lo que da su velocidad en `dt` (con su `freno`), girando a su ritmo; devuelve si ya
 * llegó o si no hay camino (se para ante lo que no se pisa: su centro no entra). Corriendo, apunta lo corrido. */
function andar(batalla: Batalla, b: Bloque, destino: P, velocidad: number, dt: number, corriendo = false, pisoDestino = 1): boolean {
  if (Math.hypot(destino.x - b.x, destino.y - b.y) < 0.01) return true;
  const meta = haciaPorCamino(batalla, b, destino, frente(b), pisoDestino), dx = meta.x - b.x, dy = meta.y - b.y, d = Math.hypot(dx, dy) || 0.01;
  const delta = faltaGirar(b, Math.atan2(dy, dx));
  // el giro grande no lo hace el bloque entero sobre su centro: la escuadra encara ya el avance y cada hombre va por su cuenta a su nuevo
  // puesto (`reasignar`); el que huye, se retira, se desengancha o va lanzado a la carga gira andando, como antes
  if (Math.abs(delta) > (REGLAS.pivote * Math.PI) / 180 && b.estado !== 'desbandada' && !('retirada' in b.orden) && !((b.desengancha ?? 0) > 0) && !lanzada(b)) {
    reasignar(batalla, b, Math.atan2(dy, dx));
    return false;
  }
  girar(b, delta, dt);
  if (claseEn(batalla, b) === CLASE.escala) velocidad = Math.min(velocidad, ESCALA.trepa);
  const torre = batalla.torres && torreDe(batalla, b.id);
  if (torre) velocidad = Math.min(velocidad, velocidadDeTorre(b, torre));
  const paso = Math.min(d, velocidad * freno(b) * dt), siguiente = { x: b.x + (dx / d) * paso, y: b.y + (dy / d) * paso };
  // contra lo que no se pisa: si el camino era de antes, se rebusca en el paso siguiente; si es nuevo, no hay camino y se para
  if (!pisable(batalla, siguiente, pisoDe(b))) {
    if (b.ruta?.nuevo !== false) return true;
    b.ruta = undefined;
    return false;
  }
  // shortcut: ante el enemigo que le tapa el camino se queda parado (y pelea); con un rodeo por A* que lo cuente como sólido si se ve que se atasca. El que huye no se para: si no, queda encajado entre dos y ninguno se mueve
  // la caballería lanzada a la carga tampoco: sigue hasta que sus jinetes llegan a los hombres y le cuenta la carga (si no, se paraba en seco
  // contra el rectángulo del que se le cruzaba y perdía el impulso; Víctor, 2026-12-20)
  if (b.estado !== 'desbandada' && !lanzada(b) && chocaConEnemigo(batalla, b, siguiente)) return false;
  if (b.estado !== 'desbandada' && !('retirada' in b.orden) && !lanzada(b) && !conMaterial(batalla, b)) {
    const o = aliadaDelante(batalla, b, siguiente, destino), parada = o && !enMarcha(o);
    if (parada && 'mover' in b.orden) return true;
    b.tras = parada ? undefined : o?.id;
    b.rodea = parada ? (b.rodea ?? ((o.y - b.y) * Math.cos(b.rumbo) > (o.x - b.x) * Math.sin(b.rumbo) ? -1 : 1)) : undefined;
    if (b.tras) return false;
    // a la que pelea la rodea por un lado, por detrás de ella, mientras quepa; si no, se mete entre sus hombres
    const alLado = b.rodea && { x: b.x - Math.sin(b.rumbo) * b.rodea * paso, y: b.y + Math.cos(b.rumbo) * b.rodea * paso };
    if (alLado && pisable(batalla, alLado, pisoDe(b))) {
      [b.x, b.y] = [alLado.x, alLado.y];
      return false;
    }
  }
  if (corriendo) b.carrera![b.carrera!.length - 1] = paso;
  [b.x, b.y] = [siguiente.x, siguiente.y];
  if (batalla.pisos) b.piso = pisoEn(batalla, b, pisoDe(b), !deCaballeria(b.tropa), b.ruta?.piso);
  return meta === destino && paso >= d;
}

/** Encara `b` a `rumbo` de golpe y da a cada hombre su puesto nuevo, al que va por su cuenta (Víctor, 2026-12-21: antes la formación giraba
 * entera sobre su centro). Los puestos se reparten conservando el orden respecto al nuevo frente: los de más adelante, a la primera fila, y
 * en cada fila de izquierda a derecha; así no se cruzan. El cliente hace el mismo cambio (`BloqueVisto.reasigna`). */
function reasignar(batalla: Batalla, b: Bloque, rumbo: number): void {
  const antes = b.hombres;
  b.rumbo = rumbo;
  if (!antes?.length || antes.length !== b.soldados) return;
  const c = Math.cos(rumbo), s = Math.sin(rumbo), adelante = (p: P) => (p.x - b.x) * c + (p.y - b.y) * s, lado = (p: P) => (p.y - b.y) * c - (p.x - b.x) * s;
  const ss = susSitios(b), sitios = sitiosEnElCampo(b);
  // los sitios, por filas (la primera, delante) y en cada una por el lado; los hombres, por lo adelantados que están, en tandas del tamaño de cada fila
  const orden = ss.map((_, i) => i).sort((i, j) => ss[i]!.fila - ss[j]!.fila || lado(sitios[i]!) - lado(sitios[j]!));
  const hombres = antes.map((_, i) => i).sort((i, j) => adelante(antes[j]!) - adelante(antes[i]!));
  const de: number[] = new Array(antes.length);
  for (let k = 0; k < orden.length; ) {
    let fin = k;
    while (fin < orden.length && ss[orden[fin]!]!.fila === ss[orden[k]!]!.fila) fin++;
    const tanda = hombres.slice(k, fin).sort((i, j) => lado(antes[i]!) - lado(antes[j]!));
    tanda.forEach((h, m) => (de[orden[k + m]!] = h));
    k = fin;
  }
  if (de.every((h, i) => h === i)) return;
  const permutar = <T>(l: T[] | undefined) => l?.length === de.length && l.splice(0, l.length, ...de.map((h) => l[h]!));
  permutar(b.hombres);
  permutar(b.heridas);
  permutar(b.corrido);
  b.golpean = undefined;
  const n = (b.reasignas?.at(-1)?.n ?? 0) + 1;
  b.reasignas = [...(b.reasignas ?? []).filter((r) => batalla.t - r.t < 2), { n, de, t: batalla.t }];
  batalla.pelea = undefined;
}

/** Los destinos de los hombres de `b` cuyo sitio cae en un sólido (un lado de la escuadra contra una casa; Víctor, 2026-12-21): en vez de
 * rodearlo uno a uno y frenar al ancla con su rezago, cada uno va al primer hueco libre detrás de la escuadra, en el camino que ha hecho su
 * ancla (`rastro`, a 1,5, 3, 4,5 o 6 m de la última fila), y vuelve a su sitio en cuanto se destapa. La escuadra no cambia de forma. Sin
 * hueco, a su sitio, como antes. En campo abierto (nada sólido en todo su rectángulo) no mira nada más. */
function aCubierto(s: Solidos, b: Bloque, sitios: P[], rastro: P[], radio: number): P[] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of sitios) [x0, y0, x1, y1] = [Math.min(x0, p.x), Math.min(y0, p.y), Math.max(x1, p.x), Math.max(y1, p.y)];
  if (libre(s, x0 - radio, y0 - radio, x1 + radio, y1 + radio)) return sitios;
  // los huecos, por el rastro hacia atrás (sin rastro bastante, en línea recta detrás del ancla)
  const huecos: P[] = [], ux = Math.cos(b.rumbo), uy = Math.sin(b.rumbo), detras = fondo(b) / 2;
  for (let k = 1, i = rastro.length - 1, hecho = 0; k <= 4; k++) {
    const d = detras + 1.5 * k;
    while (i > 0 && hecho + Math.hypot(rastro[i]!.x - rastro[i - 1]!.x, rastro[i]!.y - rastro[i - 1]!.y) < d) hecho += Math.hypot(rastro[i]!.x - rastro[i - 1]!.x, rastro[i]!.y - rastro[i - 1]!.y), i--;
    const a = rastro[i], c = rastro[i - 1], l = a && c ? Math.hypot(a.x - c.x, a.y - c.y) : 0;
    const q = a && c && l > 0 ? { x: a.x + ((c.x - a.x) * (d - hecho)) / l, y: a.y + ((c.y - a.y) * (d - hecho)) / l } : { x: b.x - ux * d, y: b.y - uy * d };
    if (!choca(s, q, radio)) huecos.push(q);
  }
  // repartidos por los huecos, uno a cada uno por turnos
  let n = 0;
  return sitios.map((p) => (huecos.length && choca(s, p, radio) ? huecos[n++ % huecos.length]! : p));
}

/** Lo que pide `sitiosDe` de un bloque. */
const deSitios = (b: Bloque) => ({ id: b.id, tropaId: b.tropa.id, tier: b.tropa.tier, formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b) });
/** Los sitios de `b` en el campo: adonde va cada uno de sus hombres. */
const sitiosEnElCampo = (b: Bloque): P[] => susSitios(b).map((s) => enElCampo(b, s));
/** Los sitios de `b` en su formación (`sitiosDe`), guardados mientras no cambie nada de lo que los da: se piden en cada paso. */
const sitiosGuardados = new WeakMap<Bloque, { clave: string; sitios: Sitio[] }>();
function susSitios(b: Bloque): Sitio[] {
  const fijos = filaFija.get(b)?.sitios;
  if (fijos?.length === b.soldados) return fijos;
  const d = deSitios(b), clave = `${d.tropaId} ${d.formacion} ${d.soldados} ${d.columnas} ${d.frente} ${d.fondo}`, g = sitiosGuardados.get(b);
  if (g?.clave === clave) return g.sitios;
  const sitios = sitiosDe(d);
  sitiosGuardados.set(b, { clave, sitios });
  return sitios;
}
/** Dónde están los hombres de `b`: los suyos o, si aún no se han movido, sus sitios. */
export const hombresDe = (b: Bloque): P[] => b.hombres ?? sitiosEnElCampo(b);

/** Sin sólidos: un campo vacío de una celda. */
const SIN_SOLIDOS = solidosDe(null, { lado: 8, celda: 8, n: 1, celdas: new Uint8Array(1) });
/** Los puntos del rastro: 40 m detrás del ancla. */
const RASTRO = 40;
/** Lo que más anda un ancla en un paso es ~1,7 m (caballería a la carrera): más que esto, saltó. */
const SALTO = 5;

/** El camino de cada hombre pillado tras un muro (que no ve ni su sitio ni el rastro de su ancla), guardado como el de un bloque (`Ruta`). */
const rodeos = new WeakMap<P, { x: number; y: number; ruta?: Ruta; piso?: number }>();
/** El siguiente punto del camino (el A* del ancla) de `h` a `hasta`: se busca la primera vez y al moverse `hasta` (`haciaPorCamino`). */
function rodeoHasta(batalla: Batalla, h: Hombre, hasta: P, piso: number): P {
  let q = rodeos.get(h);
  if (!q) rodeos.set(h, (q = { x: h.x, y: h.y }));
  [q.x, q.y, q.piso] = [h.x, h.y, h.piso];
  return haciaPorCamino(batalla, q, hasta, undefined, piso);
}

/** ¿Tiene a menos de `REGLAS.contacto` a la escuadra a la que ataca? Sus hombres cierran aunque ninguno la alcance todavía. */
const tocaSuBlanco = (batalla: Batalla, b: Bloque): boolean => {
  const id = 'atacar' in b.orden ? b.orden.atacar : null, o = id && batalla.bloques.find((x) => x.id === id);
  return !!o && enCampo(o) && cerca(b, o, REGLAS.contacto);
};

/** Un paso de los hombres de `b` tras su ancla, que estaba en `antes` (docs/Batallas_Por_Individuos.md §5.1): cada uno a su sitio, rodeando lo
 * que no se pisa por el rastro del ancla. Sin hombres (o si no cuadran con sus soldados, o si el ancla saltó, al desplegarla), se ponen en sus
 * sitios (fuera de los sólidos). Con el ancla quieta, a su paso. Trabada, el de la primera fila que no tiene a quién pegar se adelanta
 * hacia el enemigo más cercano, como mucho `CIERRA` m desde su sitio; huyendo o retirándose, cada uno corre por su cuenta hacia su borde (§6.1). */
function moverSusHombres(batalla: Batalla, b: Bloque, antes: P, dt: number): void {
  const aqui = { x: b.x, y: b.y }, ultimo = b.rastro?.at(-1), s = solidosDePiso(batalla, pisoDe(b), b), radio = radioDe(b), sube = !deCaballeria(b.tropa);
  let destinos = sitiosEnElCampo(b);
  if (b.hombres?.length !== destinos.length || !ultimo || Math.hypot(ultimo.x - b.x, ultimo.y - b.y) > SALTO)
    [b.hombres, b.rastro] = [destinos.map((p) => { const q = sacar(s, p, radio); return batalla.pisos ? { ...q, piso: pisoEn(batalla, q, pisoDe(b), sube) } : { ...q }; }), []];
  const r = b.rastro!, hs = b.hombres!, desde = hs.map((h) => ({ x: h.x, y: h.y }));
  estaban.set(b, desde);
  if (r.length > 1 && Math.hypot(r.at(-2)!.x - b.x, r.at(-2)!.y - b.y) < 1) r[r.length - 1] = aqui;
  else r.push(aqui);
  if (r.length > RASTRO) r.shift();
  if (batalla.solidos) destinos = aCubierto(s, b, destinos, r, radio);
  b.anda = Math.hypot(b.x - antes.x, b.y - antes.y) > 0.01;
  // la velocidad de la escuadra, sin el freno: si no, los que se quedan atrás no alcanzarían nunca al ancla que los espera
  const velocidad = Math.hypot(b.x - antes.x, b.y - antes.y) / dt / freno(b), huye = b.estado === 'desbandada' || 'retirada' in b.orden;
  let entra = false, rastro = r, lados: number[] | undefined = susSitios(b).map((q) => q.lado);
  // en el fuerte, el que huye va con su escuadra tras el ancla, que sabe por dónde se baja del muro (cada uno por su cuenta se subía a las subidas)
  // shortcut: en el fuerte huyen en formación; que corran desperdigados cuando el camino de cada uno sepa de pisos
  if (huye && !batalla.pisos) {
    // el que se topa con algo rodea hasta el ancla (que ya va por su camino al borde): un A* corto, no uno hasta el borde por cada hombre
    const q = b.ruta?.puntos[0], n = q ? Math.hypot(q.x - b.x, q.y - b.y) : 0, h = q && n > 0.1 ? { x: (q.x - b.x) / n, y: (q.y - b.y) / n } : batalla.huida[b.lado];
    [destinos, rastro, lados] = [hs.map((p) => ({ x: p.x + h.x * 3, y: p.y + h.y * 3 })), [], undefined];
  } else if (!('mover' in b.orden) && !b.afianzada && (trabados(batalla, b).length || tocaSuBlanco(batalla, b))) { // el que se va no entra
    // ni la arrollada por una carga, hasta que pase, ni tras el que se desengancha
    const toca = trabados(batalla, b);
    entra = !deCaballeria(b.tropa) && !esDeTiro(b.tropa) && b.formacion !== 'muro_escudos' && !toca.some((e) => e.arrolla && (e.carga ?? 0) > 0) && !(toca.length && toca.every(seVa));
    destinos = entra ? entrar(batalla, b, destinos) : cerrarLinea(batalla, b, destinos);
  }
  // en el muro, o con una escala, una torre o un ariete, no se gira
  if (entra && pisoDe(b) === 1 && !conMaterial(batalla, b)) encarar(batalla, b, dt);
  else frentes.delete(b);
  // y la afianzada guarda su punto (Víctor, 2026-12-20): nadie sale de su sitio tras el enemigo, pega al que le llega
  // el arrollado por una carga se queda donde lo despidieron un rato
  if (hs.some((h) => (h.aturdido ?? 0) > batalla.t)) destinos = destinos.map((p, i) => ((hs[i]!.aturdido ?? 0) > batalla.t ? { x: hs[i]!.x, y: hs[i]!.y } : p));
  const metas = batalla.gizmos ? (b.metas = []) : undefined, s0 = batalla.solidos ?? SIN_SOLIDOS, o = { velocidad: entra ? (b.tropa.velocidad / 20) * ENTRA.paso : velocidad, radio, hombro: entra ? ENTRA.hombro : undefined, dt, hasta: huye || conMaterial(batalla, b) ? undefined : entreAliados(batalla, b, velocidad < 0.05), rodeo: (h: Hombre) => rodeoHasta(batalla, h, aqui, pisoDe(b)) };
  const enSuelo = (x0: number, y0: number, x1: number, y1: number) => libre(s0, x0, y0, x1, y1) && (!batalla.noSePisa || celdasLibres(batalla.noSePisa, x0, y0, x1, y1));
  let rezago = 0;
  if (!batalla.pisos) rezago = moverHombres(hs, destinos, rastro, s0, { ...o, metas, lados, libre: enSuelo });
  else {
    // cada uno con los sólidos de su piso (docs/Batallas_Por_Individuos.md, «El muro»); el de una subida, con los del piso de su sitio
    // en una escala, con los del muro salvo el que baja y ya está fuera de la cara del muro
    const arriba = hs.map((h, i) => h.piso === 2 || (h.piso === 3 && (deCara(claseEn(batalla, h)) ? sobreElMuro(batalla, h) || claseEn(batalla, destinos[i]!) !== CLASE.suelo : claseEn(batalla, destinos[i]!) === CLASE.muro || pisoDe(b) === 2)));
    for (const m of [false, true]) {
      const is = hs.flatMap((_, i) => (arriba[i] === m ? [i] : []));
      if (!is.length) continue;
      const todos = is.length === hs.length, de = <T>(l: T[]) => (todos ? l : is.map((i) => l[i]!)), suyas = metas && (todos ? metas : []);
      rezago = Math.max(rezago, moverHombres(de(hs), de(destinos), rastro, m ? batalla.pisos.solidosMuro : s0, { ...o, metas: suyas, lados: lados && de(lados), libre: m ? undefined : enSuelo }));
      if (suyas && !todos) is.forEach((i, k) => (metas![i] = suyas[k]!));
    }
    // quien trepa va a `ESCALA.trepa` m/s
    if (batalla.escalas?.some((e) => e.estado === 'puesta')) hs.forEach((h, i) => {
      const d = Math.hypot(h.x - desde[i]!.x, h.y - desde[i]!.y), tope = ESCALA.trepa * dt;
      if (d > tope && claseEn(batalla, desde[i]!) === CLASE.escala) [h.x, h.y] = [desde[i]!.x + ((h.x - desde[i]!.x) * tope) / d, desde[i]!.y + ((h.y - desde[i]!.y) * tope) / d];
    });
    const va = pisoDe(b) === 3 ? b.ruta?.piso : pisoDe(b);
    for (const h of hs) h.piso = pisoEn(batalla, h, pisoDe(h), sube, va);
  }
  // el que huye no espera a nadie
  b.rezago = huye ? 0 : rezago;
  // y su ancla (la bandera, el rectángulo que persiguen los que le atacan) va con sus hombres: si no, se quedaba atrás y la caballería que le
  // cargaba se paraba contra ella sin llegar a los hombres (Víctor, 2026-12-20)
  if (huye && !batalla.pisos && hs.length) [b.x, b.y] = [hs.reduce((t, h) => t + h.x, 0) / hs.length, hs.reduce((t, h) => t + h.y, 0) / hs.length];
  // y la que entra a pelear la lleva con sus hombres, vayan a por quien vayan; en guardia y sin orden de atacar, no: marca su puesto (Víctor, 2026-12-26)
  if (entra && pisoDe(b) === 1 && !conMaterial(batalla, b) && !(b.guardia && 'quieto' in b.orden)) {
    const ss = sitiosEnElCampo(b), media = (k: 'x' | 'y') => hs.reduce((t, h, i) => t + h[k] - ss[i]![k], 0) / hs.length;
    const dx = media('x'), dy = media('y'), d = Math.hypot(dx, dy), da = Math.min(d - ENTRA.bandera, o.velocidad * dt), q = { x: b.x + (dx / d) * da, y: b.y + (dy / d) * da };
    if (da > 0 && pisable(batalla, q)) [b.x, b.y] = [q.x, q.y];
  }
  const olvido = Math.exp(-dt / REGLAS.carga.ventana), c = b.corrido?.length === hs.length ? b.corrido : (b.corrido = hs.map(() => 0));
  hs.forEach((h, i) => (c[i] = c[i]! * olvido + Math.hypot(h.x - desde[i]!.x, h.y - desde[i]!.y)));
}

/** Lo más que se adelanta un hombre desde su sitio para llegar al enemigo (m, §6.1). */
const CIERRA = 4;

/** Trabada, la infantería entra entera en la pelea (Víctor, 2026-12-26), salvo la afianzada y el muro de escudos: cada hombre, de cualquier fila, va
 * a por el enemigo más cercano que ve a `hasta` m, `cupo` como mucho a por cada uno (el que no encuentra hueco espera detrás), a ×`paso` de su
 * paso y con `hombro` m para él. `bandera`, lo que se apartan de su ancla (m) antes de que vaya con ellos. */
const ENTRA = { hasta: 18, cupo: 2, paso: 1.6, hombro: 0.6, bandera: 4 };
const seVa = (b: Bloque) => 'mover' in b.orden || 'retirada' in b.orden || !!b.replegando;
/** A por quién va cada hombre: lo prefiere a otro algo más cercano, para no ir y venir. */
const presas = new WeakMap<P, P>();
function entrar(batalla: Batalla, b: Bloque, sitios: P[]): P[] {
  const { ve } = pelea(batalla), r = radioDe(b), alcance = alcanceDe(b);
  const enemigos = batalla.bloques.filter((o) => o.lado !== b.lado && activo(o) && !seVa(o) && !lejos(b, o, 2 * ENTRA.hasta)).flatMap((o) => hombresDe(o).map((e) => ({ e, radio: radioDe(o), van: 0 })));
  return b.hombres!.map((h, i) => {
    let suyo: (typeof enemigos)[number] | undefined, lleno: (typeof enemigos)[number] | undefined, ds = ENTRA.hasta, dl = ENTRA.hasta;
    const presa = presas.get(h);
    for (const q of enemigos) {
      const libre = q.van < ENTRA.cupo, d = Math.hypot(q.e.x - h.x, q.e.y - h.y) * (q.e === presa ? 0.6 : 1);
      if (d >= (libre ? ds : dl) || !mismoPiso(q.e, h) || !ve(h, q.e)) continue;
      if (libre) [suyo, ds] = [q, d];
      else [lleno, dl] = [q, d];
    }
    const q = suyo ?? lleno;
    if (!q) return sitios[i]!;
    if (suyo) {
      suyo.van++;
      presas.set(h, suyo.e);
    }
    const d = Math.hypot(q.e.x - h.x, q.e.y - h.y), hasta = r + q.radio + (suyo ? alcance / 2 : alcance + 1);
    return d <= hasta ? { x: h.x, y: h.y } : { x: q.e.x + ((h.x - q.e.x) / d) * hasta, y: q.e.y + ((h.y - q.e.y) / d) * hasta };
  });
}

/** De la que entra a pelear, los enemigos que la tocan y el lado por el que le entraron (null, de frente: lo mira cada hombre); el primero, al que da
 * la cara. */
const frentes = new WeakMap<Bloque, Map<Bloque, LadoDelBloque | null>>();
/** La que entra a pelear se gira hacia el primero que la toca, y desde entonces ese ya no le pega por donde entró; los demás sí, que con la cara dada
 * a otro no se puede girar (Víctor, 2026-12-26). */
function encarar(batalla: Batalla, b: Bloque, dt: number): void {
  const suyos = frentes.get(b) ?? new Map<Bloque, LadoDelBloque | null>(), tocan = trabados(batalla, b).filter((e) => !seVa(e)), hacia = (e: Bloque) => faltaGirar(b, Math.atan2(e.y - b.y, e.x - b.x));
  frentes.set(b, suyos);
  for (const e of suyos.keys()) if (!tocan.includes(e)) suyos.delete(e);
  for (const e of tocan.sort((p, q) => Math.abs(hacia(p)) - Math.abs(hacia(q)))) {
    // de frente también el que choca contra un ala mirando al revés que ella
    const a = Math.min(Math.abs(hacia(e)), Math.abs(faltaGirar(b, e.rumbo + Math.PI)));
    if (!suyos.has(e)) suyos.set(e, a <= Math.PI / 4 ? null : a <= (3 * Math.PI) / 4 ? 'flanco' : 'retaguardia');
  }
  const [cara] = suyos.keys();
  if (!cara) return;
  girar(b, hacia(cara), dt);
  if (Math.abs(hacia(cara)) <= Math.PI / 4) suyos.set(cara, null);
}

/** Los destinos de los hombres de `b`, trabada: el de la primera fila va de su sitio hacia el enemigo más cercano
 * (hasta tenerlo a medio alcance), como mucho `CIERRA` m; los demás, a su sitio (los de atrás se quedan). En la caballería, todos: tras meterse
 * en el enemigo se reparten a pegar, no se quedan los de delante solos (Víctor, 2026-12-20). */
function cerrarLinea(batalla: Batalla, b: Bloque, sitios: P[]): P[] {
  const pe = pelea(batalla), alcance = alcanceDe(b), r = radioDe(b), lado = b.lado === 'atacante' ? 0 : 1, ss = susSitios(b), hs = hombresDe(b);
  if (!pe.blancos.has(b)) return sitios;
  return sitios.map((p, i) => {
    // también el que ya pega: si volviera a su sitio, dejaría de alcanzar y volvería a adelantarse, un paso sí y otro no
    if (ss[i]!.fila > 0 && !deCaballeria(b.tropa)) return p;
    let mejor: P | null = null, dm = Infinity, ro = 0;
    cercanos(pe.vecinos, p, CIERRA + alcance + r + 0.8, (g, j) => {
      const o = pe.vecinos.grupos[g]!;
      // la del paso anterior: los caídos ya no están
      const e = o.hombres[j];
      if (o.lado === lado || !e || !mismoPiso(e, hs[i] ?? p)) return;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < dm) [mejor, dm, ro] = [e, d, o.radio];
    });
    if (!mejor) return p;
    const e: P = mejor, avance = Math.min(CIERRA, dm - r - ro - alcance / 2);
    return avance > 0 ? { x: p.x + ((e.x - p.x) / dm) * avance, y: p.y + ((e.y - p.y) / dm) * avance } : p;
  });
}

/** Lo que anda, de su paso, como poco, el que tiene delante a un hombre de otra escuadra aliada: se abre hueco a empujones. */
const ENTRE_ALIADOS = 0.5;

/** Con otra aliada encima, lo que anda cada hombre de `b` hacia `meta` en un paso: hasta topar con el aliado que tiene delante y, pegado a él,
 * `ENTRE_ALIADOS` de su paso; con `b` parada, el que va a su sitio y lo tiene ocupado se queda donde está. Sin ninguna encima, `undefined`. */
function entreAliados(batalla: Batalla, b: Bloque, parada: boolean): ((h: Hombre, meta: P, paso: number, suSitio: boolean) => number) | undefined {
  const j = batalla.juntas, g = j ? j.bloques.indexOf(b) : -1;
  if (!j || g < 0) return undefined;
  const r = radioDe(b), { lado } = j.vecinos.grupos[g]!;
  const cadaAliado = (p: P, radio: number, h: Hombre, f: (e: P, tocan: number) => void) => cercanos(j.vecinos, p, radio, (k, i) => {
    const o = j.vecinos.grupos[k]!, e = o.hombres[i];
    if (e && k !== g && o.lado === lado && mismoPiso(e, h)) f(e, r + o.radio);
  });
  return (h, m, paso, suSitio) => {
    const l = Math.hypot(m.x - h.x, m.y - h.y), ux = (m.x - h.x) / l, uy = (m.y - h.y) / l;
    let hueco = paso, ocupado = false;
    cadaAliado(h, paso + r + RADIO_CARRO, h, (e, d) => {
      const dx = e.x - h.x, dy = e.y - h.y, delante = dx * ux + dy * uy, lado = dx * uy - dy * ux;
      if (delante > 0 && Math.abs(lado) < d) hueco = Math.min(hueco, delante - Math.sqrt(d * d - lado * lado));
    });
    if (hueco >= paso) return paso;
    if (parada && suSitio && hueco < 0.1) cadaAliado(m, r + RADIO_CARRO, h, (e, d) => (ocupado ||= Math.hypot(e.x - m.x, e.y - m.y) < d));
    return ocupado ? 0 : Math.max(hueco, ENTRE_ALIADOS * paso);
  };
}

/** Acabado el paso, `Batalla.pelea` vuelve a mirar si se movió alguna ancla. */
function soltar(batalla: Batalla): void {
  if (batalla.pelea) batalla.pelea.fija = false;
}

/** Las escuadras en campo que tienen a otra encima: los rectángulos de sus hombres se tocan. */
function juntas(batalla: Batalla): Bloque[] {
  const cajas = batalla.bloques.filter(enCampo).map(cajaDe);
  return cajas.filter((a) => cajas.some((c) => c !== a && c.x0 <= a.x1 && c.x1 >= a.x0 && c.y0 <= a.y1 && c.y1 >= a.y0)).map((c) => c.b);
}

/** Aparta a los de escuadras distintas que se pisan (§6.1) y saca de los sólidos a los que movió. */
function taponarTodos(batalla: Batalla): void {
  const bloques = juntas(batalla), s = batalla.solidos, v = gruposDe(bloques, (b) => (conMaterial(batalla, b) || filaFija.has(b) ? 10 : b.anda ? 3 : 1));
  batalla.juntas = { bloques, vecinos: v };
  for (const k of taponar(v)) {
    const g = v.grupos[k >> 12]!, h = g.hombres[k & 4095]!;
    if (!s) continue;
    const q = sacar(solidosDePiso(batalla, pisoDe(h), h), h, g.radio);
    [h.x, h.y] = [q.x, q.y];
  }
  for (const m of bloques) if (enMuro(m) && pisoDe(m) === 1) sacarDelMuro(batalla, m, bloques);
}

/** Dónde empezaron el paso los hombres de cada escuadra. */
const estaban = new WeakMap<Bloque, P[]>();
/** El muro de escudos no se atraviesa (Víctor, 2026-12-26): el enemigo de a pie que se mete entre sus hombres sale por el lado por el que venía. El
 * rectángulo va con los hombres y no con el ancla, que al empujar se les adelanta. */
function sacarDelMuro(batalla: Batalla, m: Bloque, cerca: Bloque[]): void {
  const c = Math.cos(m.rumbo), s = Math.sin(m.rumbo), hs = hombresDe(m), ss = susSitios(m), { lateral, filas } = colocacion(m.tropa.id, m.formacion, separacionDe(m.tropa), m.tropa.tier);
  const en = (p: P) => ({ x: (p.x - m.x) * c + (p.y - m.y) * s, y: -(p.x - m.x) * s + (p.y - m.y) * c });
  const eje = (k: 'x' | 'y', l: 'delante' | 'lado', hueco: number) => {
    const v = ss.map((q) => q[l]), a = Math.min(...v), z = Math.max(...v);
    return { centro: (a + z) / 2 + hs.reduce((t, h, i) => t + en(h)[k] - v[i]!, 0) / hs.length, medio: (z - a + hueco) / 2 };
  };
  const ex = eje('x', 'delante', filas), ey = eje('y', 'lado', lateral);
  for (const b of cerca) {
    // los que se van pasan: si no, los que lo rodeaban se quedarían detrás empujando contra él
    if (b.lado === m.lado || deCaballeria(b.tropa) || !activo(b) || seVa(b) || conMaterial(batalla, b)) continue;
    const r = radioDe(b), f = ex.medio + r, w = ey.medio + r;
    hombresDe(b).forEach((h, i) => {
      const p = en(h), v = en(estaban.get(b)?.[i] ?? h), px = p.x - ex.centro, py = p.y - ey.centro, vx = v.x - ex.centro, vy = v.y - ey.centro;
      // también el que, de un apretón de los suyos, lo pasa de lado a lado en un paso
      const cruza = vx * px < 0 && Math.abs(vy) < w;
      if (!mismoPiso(h, hs[0]!) || (Math.abs(px) >= f && !cruza) || Math.abs(py) >= w) return;
      const l = Math.abs(vx) - f >= Math.abs(vy) - w ? { x: ex.centro + (vx < 0 ? -f : f), y: p.y } : { x: p.x, y: ey.centro + (vy < 0 ? -w : w) };
      const q = { x: m.x + l.x * c - l.y * s, y: m.y + l.x * s + l.y * c }, z = batalla.solidos ? sacar(solidosDePiso(batalla, pisoDe(h), h), q, r) : q;
      if (pisable(batalla, z, pisoDe(h))) [h.x, h.y] = [z.x, z.y];
    });
  }
}

/** El daño que lleva cada hombre de `b` (`Bloque.heridas`): si no cuadra con sus soldados, ninguno. */
function heridasDe(b: Bloque): number[] {
  if (b.heridas?.length !== b.soldados) b.heridas = Array<number>(b.soldados).fill(0);
  return b.heridas;
}

/** `d` de daño a los hombres de `b`: al hombre `j` (cuerpo a cuerpo y tiro) o, sin él (el desenganche, aún por escuadra), a uno al azar con
 * semilla hasta que llegue a la vida de su tropa, y lo que sobre a otro. */
function herir(batalla: Batalla, b: Bloque, d: number, j?: number): void {
  const hs = heridasDe(b), vida = b.tropa.combate.vida;
  if (j !== undefined) {
    hs[j]! += d;
    return;
  }
  const azar = azarDe(`${b.id}-${batalla.t}`);
  for (let n = 0; d > 1e-9 && n < 4 * hs.length; n++) {
    if (!(b.diana! < hs.length && hs[b.diana!]! < vida)) b.diana = Math.floor(azar() * hs.length);
    const k = b.diana!, pon = Math.min(d, Math.max(0, vida - hs[k]!));
    hs[k]! += pon;
    d -= pon;
  }
}

/** Quita de `b` los hombres `caen` (§6.1, antes de restarlos de sus soldados): el sitio de cada uno lo ocupa el último hombre (el de la última
 * fila), que va andando a él: así solo se mueve uno por baja. El cliente (`Tropa.rehacer`) hace el mismo cambio. */
export function quitarHombres(b: Bloque, caen: number[]): void {
  for (const k of [...caen].sort((i, j) => j - i)) {
    const fijos = filaFija.get(b)?.sitios, hueco = fijos?.[k];
    for (const l of [b.hombres, b.heridas, b.corrido, fijos] as (unknown[] | undefined)[])
      if (l && k < l.length) {
        l[k] = l[l.length - 1]!;
        l.pop();
      }
    if (fijos && hueco?.fila === 0) {
      const lejos = (s: Sitio) => (s.fila > 0 ? Math.hypot(s.lado - hueco.lado, s.delante - hueco.delante) : Infinity);
      const detras = fijos.reduce((m, s, i) => (lejos(s) < (m < 0 ? 2 : lejos(fijos[m]!)) ? i : m), -1);
      if (detras >= 0) fijos[detras] = hueco;
    }
    // y los que pegan: el caído ya no; el último, ahora en `k`
    const ultimo = b.soldados - 1 - caen.filter((c) => c > k).length;
    b.golpean = b.golpean?.filter((i) => i !== k).map((i) => (i === ultimo ? k : i));
  }
}

/** Lo que hace `b` ahora (los iconos de su carta): retirándose, cargando, combatiendo (trabado o disparando), a la carrera, en marcha o parado. */
export function queHace(batalla: Batalla, b: Bloque): Hace {
  const o = b.orden;
  if (!enCampo(b) || b.estado === 'desbandada') return 'quieto';
  if ('retirada' in o) return 'retirada';
  if ((b.carga ?? 0) > 0) return 'carga';
  if (b.replegando) return 'carrera';
  if (trabados(batalla, b).length || blancoDeTiro(batalla, b)) return 'combate';
  if ('quieto' in o) return 'quieto';
  return o.correr ? 'carrera' : 'marcha';
}

/** Avanza la batalla `dt` segundos (el servidor lo llama cada 250 ms). */
export function paso(batalla: Batalla, dt = REGLAS.paso): void {
  const bs = batalla.bloques, m = REGLAS.moral;
  // la del final del paso anterior, si nada se movió desde entonces (`firma`)
  pelea(batalla).fija = true;
  batalla.rebuscas = 0;
  pensarIa(batalla, dt);

  // el movimiento: el que toca a un enemigo nuevo se para y queda trabado (si llega corriendo, carga); el que huye corre hacia su borde
  const cargados = new Map<Bloque, number>(), antes = bs.map((b) => ({ x: b.x, y: b.y }));
  for (const b of bs) {
    if (!enCampo(b)) continue;
    const andando = (b.tropa.velocidad / 20) * forma(b.formacion).velocidad * (categoriaDe(b.tropa)?.velocidad ?? 1);
    const cargaba = (b.carga ?? 0) > 0;
    b.carga = Math.max(0, (b.carga ?? 0) - dt);
    // cargar y volver: acabada la carga, se retira para volver a cargar al mismo
    const contra = cargaba && !b.carga && b.cargaYVuelta && activo(b) && !b.sinFuerza && 'atacar' in b.orden ? bs.find((x) => x.id === (b.orden as { atacar: string }).atacar && enCampo(x)) : undefined;
    if (contra) {
      b.ignorar = trabados(batalla, b).map((x) => x.id);
      volver(b, contra);
    }
    b.tras = undefined;
    b.desengancha = Math.max(0, (b.desengancha ?? 0) - dt);
    b.cambiando = Math.max(0, (b.cambiando ?? 0) - dt);
    b.empujeEspera = Math.max(0, (b.empujeEspera ?? 0) - dt);
    b.desequilibrada = Math.max(0, (b.desequilibrada ?? 0) - dt);
    if (b.empujon !== undefined) b.empujon += dt;
    b.carrera = [...(b.carrera ?? []), 0].slice(-Math.round(REGLAS.carga.ventana / dt));
    if (b.estado === 'desbandada') {
      // del muro, por su subida más cercana hasta el pie (docs/Batallas_Por_Individuos.md, «El muro»); de ahí, como en el suelo
      const s = pisoDe(b) === 2 && !b.bajando ? subidaDe(batalla, b) : undefined;
      if (s) b.bajando = { x: s.x - Math.cos(s.giro) * (s.ancho / 2 + 2), y: s.y - Math.sin(s.giro) * (s.ancho / 2 + 2) };
      if (andar(batalla, b, b.bajando ?? (b.salida ??= alBorde(batalla, b, batalla.huida[b.lado])), andando * REGLAS.huida, dt, false, 1)) b.bajando = undefined;
      continue;
    }
    // escaramuza: las de tiro se apartan, salvo que vayan a un sitio o se retiren por orden
    b.replegando = !!b.escaramuza && esDeTiro(b.tropa) && !b.alChoque && !b.sinFuerza && !('mover' in b.orden) && !('retirada' in b.orden) && replegar(batalla, b, andando * REGLAS.correr, dt);
    if (b.replegando) continue;
    if (!((b.carga ?? 0) > 0)) for (const e of entradas.get(b)?.keys() ?? []) if (lejos(b, e, 4)) entradas.get(b)!.delete(e);
    if ('quieto' in b.orden) continue;
    const nuevos = trabados(batalla, b).filter((e) => !b.ignorar.includes(e.id));
    if (nuevos.length) {
      if (b.carrera.reduce((s, x) => s + x, 0) >= REGLAS.carga.metros) {
        b.carga = REGLAS.carga.dura;
        b.impactados = [];
        // se mete contando desde que toca, no desde que le alcanza la lanza: antes, la mitad se iba en cerrar el alcance y se paraban en el borde
        b.penetra = nuevos.some((e) => paraLaCarga(e, b)) || !deCaballeria(b.tropa) ? 0 : penetraDe(b.tropa) * (b.formacion === 'cuna' ? REGLAS.impacto.cuna : 1) + alcanceDe(b) + radioDe(b);
        b.arrolla = b.penetra > 0;
        entradas.set(b, new Map());
        // y la que acaba de recibir una andanada de jabalinas, otro tanto de la andanada (Víctor, 2026-12-20)
        for (const e of nuevos) cargados.set(e, (cargados.get(e) ?? 0) + (categoriaDe(b.tropa)?.moral ?? REGLAS.carga.moral) + (e.jabalinazoEn !== undefined && batalla.t - e.jabalinazoEn <= REGLAS.jabalina.cargaEn ? REGLAS.jabalina.moral : 0));
      }
      b.carrera = [];
      const suyas = b.arrolla && (b.carga ?? 0) > 0 ? entradas.get(b) : undefined;
      for (const e of nuevos) if (suyas && !suyas.has(e)) suyas.set(e, ladoTocado(e, b));
      // la caballería que carga se mete en el enemigo, a la carrera y recta, apartando a los que pilla (`taponarTodos`, con su `peso`)
      if ((b.penetra ?? 0) > 0 && (b.carga ?? 0) > 0) {
        // frena al final: se para por perder la carrera, no en seco
        const d = Math.min(b.penetra!, andando * REGLAS.correr * dt * Math.max(0.25, Math.min(1, b.penetra! / REGLAS.impacto.frena))), sig = { x: b.x + Math.cos(b.rumbo) * d, y: b.y + Math.sin(b.rumbo) * d };
        if (pisable(batalla, sig)) [b.x, b.y, b.penetra] = [sig.x, sig.y, b.penetra! - d];
        else b.penetra = 0;
      } else b.penetra = 0;
      if ('mover' in b.orden) parar(b); // un choque en el camino rompe la ruta
      continue;
    }
    // la retirada (§3.6): corre hacia el borde de su bando, como el que huye pero obedeciendo; al salir, sus hombres cuentan como vivos
    if ('retirada' in b.orden) {
      if (andar(batalla, b, alBorde(batalla, b, batalla.huida[b.lado]), andando * REGLAS.correr, dt)) b.orden = { quieto: true };
      continue;
    }
    const correr = b.orden.correr === true, v = correr ? andando * REGLAS.correr : andando;
    if ('atacar' in b.orden && blancoDeTiro(batalla, b)?.id === b.orden.atacar) continue; // el de tiro se para a su alcance
    if ('mover' in b.orden) {
      // al llegar, encara el rumbo del trazo y cada hombre va por su cuenta a su puesto (`reasignar`)
      if (andar(batalla, b, b.orden.mover, v, dt, correr, b.orden.piso)) {
        if (b.orden.rumbo !== undefined) reasignar(batalla, b, b.orden.rumbo);
        acabada(b);
      }
    } else {
      const o = bs.find((x) => x.id === (b.orden as { atacar: string }).atacar);
      // en guardia no persigue más allá de su radio desde el puesto: lo da por perdido y vuelve (y luego sigue su cola)
      if (!o || !enCampo(o) || (b.guardia && b.puesto && Math.hypot(o.x - b.puesto.x, o.y - b.puesto.y) > REGLAS.guardia.radio)) {
        if (b.guardia && b.puesto) b.orden = { mover: b.puesto };
        else acabada(b);
      } else if (andar(batalla, b, o, v, dt, correr, pisoDe(o))) acabada(b); // no llega: se para
    }
  }

  // sus hombres, tras el ancla
  bs.forEach((b, i) => enCampo(b) && moverSusHombres(batalla, b, antes[i]!, dt));
  // los enemigos no se pisan; y con los hombres donde quedan, quién pega a quién
  taponarTodos(batalla);
  // con los hombres donde quedan, las de lanza que se afianzan o lo dejan
  for (const b of bs) if (enCampo(b)) {
    afianzarse(batalla, b);
    fijarLaFila(batalla, b);
  }
  batalla.pelea = undefined;
  const pe = pelea(batalla);
  pe.fija = true;

  // el cuerpo a cuerpo: cada hombre al que tiene al alcance (§6.1), todo a la vez, y luego las bajas
  const recibido = new Map<Bloque, number>();
  // de quién viene lo recibido, para repartir las bajas entre quienes las hicieron
  const autores = new Map<Bloque, Map<Bloque, number>>();
  const dar = (a: Bloque, b: Bloque, d: number, j?: number) => {
    // quien trepa no para golpes (docs/Batallas_Por_Individuos.md, «Las escalas»)
    if (j !== undefined && batalla.escalas && b.hombres?.[j] && trepa(batalla, b.hombres[j])) d *= ESCALA.dano;
    recibido.set(b, (recibido.get(b) ?? 0) + d);
    const m = autores.get(b) ?? new Map<Bloque, number>();
    autores.set(b, m.set(a, (m.get(a) ?? 0) + d));
    herir(batalla, b, d, j);
  };
  // quién pega a quién, y con cuántos hombres
  const pares: [Bloque, Bloque, number][] = [];
  for (const a of bs) [a.golpean, a.golpes, a.disparos] = [[], batalla.gizmos ? [] : undefined, []];
  for (const a of pe.bloques) {
    for (const e of trabados(batalla, a)) pares.push([a, e, pe.blancos.get(a)!.filter((t, i) => t?.b === e || pe.mas.get(a)?.[i]?.some((o) => o.b === e)).length]);
    if (!activo(a) || a.sinFuerza) continue;
    const hs = hombresDe(a), cargando = (a.carga ?? 0) > 0;
    pe.blancos.get(a)!.forEach((t, i) => {
      if (!t || (batalla.escalas && trepa(batalla, hs[i]!))) return;
      // el bonus de la carga, solo para los que llegan corriendo
      const corrio = cargando && (a.corrido?.[i] ?? 0) >= REGLAS.carga.metros / 2;
      dar(a, t.b, danoDeUno(a, t.b, ladoRecibido(t.b, a, hs[i]!), dt, corrio), t.i);
      // el golpe de impacto: el jinete que llega corriendo, al alcanzar a su primer enemigo (no contra el que para la carga)
      if (corrio && deCaballeria(a.tropa) && a.impactados && !a.impactados[i] && !paraLaCarga(t.b, a)) {
        a.impactados[i] = true;
        const cat = categoriaDe(a.tropa)!, lado = ladoRecibido(t.b, a, hs[i]!);
        dar(a, t.b, cat.golpe * danoDeUno(a, t.b, lado, REGLAS.impacto.golpes * a.tropa.combate.cadencia, true), t.i);
        // el choque se paga: de frente, el arrollado le devuelve un golpe entero al jinete (lo que le ahorre su armadura, `choque`)
        if (lado === 'frente' && activo(t.b)) dar(t.b, a, cat.choque * danoDeUno(t.b, a, 'frente', t.b.tropa.combate.cadencia, false), i);
        atropellar(batalla, a, hs[i]!, t.b, t.i);
      }
      a.golpean!.push(i);
      const e = hombresDe(t.b)[t.i]!;
      a.golpes?.push({ i, x: e.x, y: e.y });
      for (const o of pe.mas.get(a)?.[i] ?? []) {
        dar(a, o.b, danoDeUno(a, o.b, ladoRecibido(o.b, a, hs[i]!), dt, cargando && (a.corrido?.[i] ?? 0) >= REGLAS.carga.metros / 2), o.i);
        const eo = hombresDe(o.b)[o.i]!;
        a.golpes?.push({ i, x: eo.x, y: eo.y });
      }
    });
  }
  // el tiro: el que no está trabado ni andando dispara, y gasta munición; las de jabalinas, solo cuando se les manda, todos a la vez
  for (const a of bs) {
    if ((batalla.escalas && escalaDe(batalla, a.id)) || (batalla.torres && torreDe(batalla, a.id))) continue; // con la escala a cuestas, o empujando, no se tira
    if (esDeJabalinas(a.tropa)) {
      const blanco = a.andanada ? blancoDeJabalinas(batalla, a) : null;
      [a.andanada, a.blanco] = [false, blanco?.id ?? null];
      if (!blanco) continue;
      a.tiros = Math.max(0, (a.tiros ?? a.tropa.combate.municion!) - 1);
      a.turno = 0;
      disparar(batalla, a, blanco, a.hombres?.length ?? 0);
      continue;
    }
    const blanco = trabados(batalla, a).length ? null : blancoDeTiro(batalla, a);
    a.blanco = blanco?.id ?? null;
    if (!blanco) continue;
    const recarga = tiroDe(a.tropa.id).recarga ?? a.tropa.combate.cadencia;
    a.tiros = (a.tiros ?? a.tropa.combate.municion!) - dt / recarga;
    // en andanadas (Víctor, 2026-12-20: que se vean): toda la escuadra tira una vez por recarga, cada hombre con su pequeño retraso
    // (`DESFASE_DE_ANDANADA`), y `recarga` es lo que lleva de la andanada
    const hs = a.hombres?.length ?? a.soldados, desde = a.recarga ?? 0, hasta = desde + dt;
    for (let i = 0; i < hs; i++) {
      const o = desfaseDeAndanada(i);
      if ((o >= desde && o < hasta) || o + recarga < hasta) {
        a.turno = i;
        disparar(batalla, a, blanco, 1);
      }
    }
    a.recarga = hasta >= recarga ? hasta - recarga : hasta;
  }
  // los que llegan en este paso: al hombre al que iban, si sigue vivo (sin hombres, el que esté en su sitio)
  batalla.vuelos = batalla.vuelos?.filter((v) => {
    if (v.llega > batalla.t + dt) return true;
    const k = !v.hombre ? -1 : v.a.hombres ? v.a.hombres.indexOf(v.hombre as Hombre) : v.j < v.a.soldados ? v.j : -1;
    if (k >= 0 && enCampo(v.a)) dar(v.de, v.a, v.dano, k);
    if (v.torre) danarTorre(batalla, v.torre, v.dano * (v.torre.ariete ? ARIETE.tiros : 1));
    // la andanada de jabalinas que le llega de frente, una vez por andanada: le rompe el escudo y le quita moral
    if (v.jabalina !== undefined && enCampo(v.a) && v.a.jabalinazo !== v.jabalina) {
      const j = REGLAS.jabalina;
      Object.assign(v.a, { jabalinazo: v.jabalina, jabalinazoEn: batalla.t, escudoRoto: Math.min(j.roto, (v.a.escudoRoto ?? 0) + j.rompe), moral: Math.max(0, v.a.moral - j.moral) });
    }
    return false;
  });
  // el que se desengancha: los que tenía trabados le siguen dando mientras estén cerca
  for (const b of bs) {
    if (!(b.desengancha! > 0) || !enCampo(b)) continue;
    for (const a of bs) {
      if (!b.ignorar.includes(a.id) || !enCampo(a) || !(pisoDe(a) & pisoDe(b)) || lejos(a, b, REGLAS.desenganche.alcance)) continue;
      const d = distancia(a, b);
      // los que aún se alcanzan ya se pegan hombre a hombre: no dos veces
      if (pe.trabas.get(a)?.has(b) || d > REGLAS.desenganche.alcance || (batalla.noSePisa && !enRecta(batalla.noSePisa, a, b))) continue;
      pares.push([a, b, combatientes(a, b)]);
      dar(a, b, danoCuerpoACuerpo(a, b, dt));
    }
  }
  const bajas = new Map<Bloque, number>();
  for (const [b, d] of recibido) {
    // cuántos caen, por la herida de la escuadra (uno por cada `vida`, como antes: el equilibrio no cambia); quiénes, los más heridos. Con la vida
    // de cada uno, los de la primera fila caían todos a la vez a la media hora de pelea y hasta entonces ninguno
    b.herida += d;
    const n = Math.min(b.soldados, Math.floor(b.herida / b.tropa.combate.vida)), hs = heridasDe(b);
    // `Batalla.pelea` sigue valiendo hasta el paso siguiente: ya nadie mira a quién pega cada uno
    if (n > 0) quitarHombres(b, hs.map((_, i) => i).sort((i, j) => hs[j]! - hs[i]!).slice(0, n));
    b.herida -= n * b.tropa.combate.vida;
    b.soldados -= n;
    bajas.set(b, n);
    if (n > 0 && d > 0) for (const [a, x] of autores.get(b)!) a.abatidos = (a.abatidos ?? 0) + (n * x) / d;
  }

  // la moral (§3.6)
  const huyenAhora = bs.filter((b) => b.estado === 'desbandada');
  for (const b of bs) {
    if (!enCampo(b)) continue;
    const disciplina = 1.2 - 0.1 * b.tropa.tier;
    let perdida = (m.porBajas * (bajas.get(b) ?? 0)) / b.iniciales + (cargados.get(b) ?? 0);
    // cuantos más le pegan por ahí, más miedo: entero desde un tercio de sus hombres (Víctor, 2026-12-26)
    const pegan = { frente: 0, flanco: 0, retaguardia: 0 };
    for (const [a, e, n] of pares) if (e === b && a.lado !== b.lado) pegan[ladoRecibido(b, a)] += n;
    const miedo = (n: number) => Math.min(1, n / (b.soldados * m.asusta));
    perdida += Math.max(m.flanco * miedo(pegan.flanco), m.retaguardia * miedo(pegan.retaguardia)) * dt;
    for (const h of huyenAhora) {
      if (h === b || h.lado !== b.lado || b.vistos.includes(h.id) || !cerca(b, h, m.radioAliado)) continue;
      b.vistos.push(h.id);
      perdida += m.aliadoHuye;
    }
    b.moral -= perdida * disciplina;
    // el aura: un héroe de su bando a 30 m o menos (también el suyo propio) le sube la moral hasta la inicial
    if (b.estado !== 'desbandada' && b.moral < b.moralInicial && bs.some((h) => h.heroe && h.lado === b.lado && activo(h) && cerca(b, h, m.radioHeroe)))
      b.moral = Math.min(b.moralInicial, b.moral + m.aura * dt);
    const calma = !bs.some((e) => e.lado !== b.lado && activo(e) && cerca(b, e, m.radioCalma));
    if (calma && b.estado === 'desbandada') b.moral += m.rehacer * dt;
    else if (calma && b.moral < m.tope * b.moralInicial) b.moral = Math.min(m.tope * b.moralInicial, b.moral + m.recupera * dt);
    b.moral = Math.max(0, Math.min(100, b.moral));
  }

  // los estados: muerto, fuera del campo, desbandada y rehacerse (una vez)
  for (const b of bs) {
    if (!enCampo(b)) continue;
    if (b.soldados <= 0) b.estado = 'muerto';
    else if (Math.abs(b.x) > batalla.jugable / 2 || Math.abs(b.y) > batalla.jugable / 2) b.estado = 'fuera';
    else if (b.estado === 'desbandada') {
      // la que huye por el muro con su subida tomada se queda y pelea
      if (acorralada(batalla, b)) [b.estado, b.orden, b.cola, b.bajando] = ['vacilante', { quieto: true }, [], undefined];
      else if (!b.rehecho && b.moral >= m.obedece) {
        [b.rehecho, b.bajando, b.heroeRestado] = [true, undefined, false];
        b.estado = 'vacilante';
        b.salida = undefined;
        parar(b);
      }
    } else if (b.moral < m.desbandada && !acorralada(batalla, b)) {
      b.estado = 'desbandada';
      parar(b);
      // se desbanda el bloque del héroe: todo su bando pierde moral
      if (b.heroe && !b.heroeRestado && (b.heroeRestado = true)) for (const o of bs) if (o !== b && o.lado === b.lado && enCampo(o)) o.moral = Math.max(0, o.moral - m.heroeHuye * (1.2 - 0.1 * o.tropa.tier));
    } else b.estado = b.moral >= m.firme ? 'firme' : 'vacilante';
  }
  for (const s of batalla.suministros ?? []) suministrar(bs, s, dt);
  for (const f of batalla.banderas ?? []) banderear(batalla, f, dt);
  for (const c of batalla.carros ?? []) carrear(batalla, c, dt);
  if (batalla.puertas) puertear(batalla, dt);
  if (batalla.escalas) escalear(batalla, dt);
  if (batalla.torres) torrear(batalla, dt);
  batalla.t += dt;
  soltar(batalla);
}

/** La subida más cercana a `b`, o una escala de su bando apoyada o una torre suya arrimada. */
const subidaDe = (batalla: Batalla, b: Bloque) => [...(batalla.pisos?.subidas ?? []), ...(batalla.escalas ?? []).flatMap((e) => (e.estado === 'puesta' && e.lado === b.lado ? [e.sitio!] : [])),
  ...(batalla.torres ?? []).flatMap((t) => (t.estado === 'arrimada' && b.lado === 'atacante' ? [subidaDeTorre(batalla.pisos!.obra.asedio[t.sitio!]!)] : []))]
  .reduce<Caja | undefined>((a, c) => (!a || Math.hypot(c.x - b.x, c.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? c : a), undefined);
/** ¿Está `b` en el muro, o en la subida misma (piso 3), con su subida más cercana tomada (algún enemigo en ella)? */
function acorralada(batalla: Batalla, b: Bloque): boolean {
  const s = pisoDe(b) & 2 ? subidaDe(batalla, b) : undefined;
  return !!s && batalla.bloques.some((e) => e.lado !== b.lado && activo(e) && e.hombres?.some((h) => Math.hypot(h.x - s.x, h.y - s.y) < s.ancho && aCaja(s, h) === 0));
}

const otroLado = (l: Lado): Lado => (l === 'atacante' ? 'defensor' : 'atacante');
/** Los soldados de cada bando que hay en un círculo: los hombres dentro de los bloques firmes o vacilantes, sin el héroe sin soldados. */
function enCirculo(bs: Bloque[], c: P, radio: number): Record<Lado, number> {
  const n = { atacante: 0, defensor: 0 };
  for (const b of bs) if (activo(b) && !b.sinFuerza) for (const h of hombresDe(b)) if (Math.hypot(h.x - c.x, h.y - c.y) <= radio) n[b.lado]++;
  return n;
}

/** Un paso de un carro (§3.10.1, apartado 5): con soldados de un solo bando en su círculo, si no es el suyo, se lo va tomando (más deprisa
 * cuantos más); con los dos, se para la barra; sin el que lo toma, se vacía. Se mueve mientras no haya enemigos en su círculo y, dentro del
 * círculo de llegada de su bando, se asegura en 60 s (la cuenta se para si entra el enemigo en el círculo). Los carros de un bando sin
 * humanos los lleva la IA a su círculo de llegada. */
function carrear(batalla: Batalla, c: Carro, dt: number): void {
  if (c.asegurado) return;
  const r = REGLAS.carro, otro = otroLado(c.dueno), n = enCirculo(batalla.bloques, c, r.radio);
  c.disputado = n.atacante > 0 && n.defensor > 0;
  if (!c.disputado && n[otro] > 0) {
    c.tomando = otro;
    c.progreso += (100 / r.toma) * Math.min(r.rapidez, 1 + ((n[otro] - 1) * (r.rapidez - 1)) / (r.conTodos - 1)) * dt;
    if (c.progreso >= 100) Object.assign(c, { dueno: otro, progreso: 0, tomando: null, destino: null, movidoPor: null, tiene: undefined, asegurando: 0 });
    return;
  }
  if (!c.disputado && c.progreso > 0) c.progreso = Math.max(0, c.progreso - (100 / r.toma) * dt);
  if (!c.progreso) c.tomando = null;
  if (n[otro] > 0) return;
  if (c.huye) return huir(c, dt);
  const llegada = batalla.llegadas![c.dueno];
  if (!c.destino && !batalla.bloques.some((b) => b.lado === c.dueno && 'humano' in b.mando && enCampo(b))) c.destino = llegada;
  if (c.destino) {
    // por su camino, como los bloques; sin camino, se para
    const meta = haciaPorCamino(batalla, c, c.destino), v = r.velocidad;
    const dx = meta.x - c.x, dy = meta.y - c.y, d = Math.hypot(dx, dy), k = Math.min(d, v * dt) / (d || 1);
    const siguiente = { x: c.x + dx * k, y: c.y + dy * k };
    if (!pisable(batalla, siguiente)) c.ruta = undefined;
    if (!pisable(batalla, siguiente) || (meta === c.destino && d <= v * dt)) c.destino = null;
    if (pisable(batalla, siguiente)) [c.x, c.y] = [siguiente.x, siguiente.y];
  }
  if (Math.hypot(c.x - llegada.x, c.y - llegada.y) > r.llegada || enCirculo(batalla.bloques, llegada, r.llegada)[otro] > 0) return;
  c.asegurando += dt;
  if (c.asegurando >= r.asegura) [c.asegurado, c.destino] = [c.dueno, null];
}

/** Un paso de un carro que huye: el de su bando sigue solo su camino; al acabarlo, escapa (o, el robado, llega a casa). Tomado, se queda donde está. */
function huir(c: Carro, dt: number): void {
  const q = c.huye![0];
  if (c.dueno !== c.de) return;
  if (!q) return void (c.asegurado = c.de);
  const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy), v = REGLAS.carro.velocidad * dt;
  if (d <= v) {
    [c.x, c.y] = [q.x, q.y];
    c.huye!.shift();
  } else [c.x, c.y] = [c.x + (dx / d) * v, c.y + (dy / d) * v];
}

/** Mandar un carro (§3.10.1): cualquier jugador de su bando lo lleva a `p`. */
export function moverCarro(batalla: Batalla, heroe: string, lado: Lado, id: string, p: P): RechazoDeOrden | null {
  const c = batalla.carros?.find((x) => x.id === id);
  if (!c) return 'no_existe';
  if (c.asegurado) return 'carro_asegurado';
  if (c.dueno !== lado) return 'carro_ajeno';
  if (c.tiene && c.tiene !== heroe) return 'carro_ocupado';
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || Math.abs(p.x) > batalla.jugable / 2 || Math.abs(p.y) > batalla.jugable / 2) return 'fuera_del_campo';
  if (!pisable(batalla, p)) return 'no_se_pisa';
  [c.destino, c.movidoPor] = [p, heroe];
  return null;
}

/** Los carros que `heroe` tiene elegidos: coge los de `ids` que estén libres (de su bando, sin asegurar y sin que los tenga otro) y suelta los demás que tenía. */
export function elegirCarros(batalla: Batalla, heroe: string, lado: Lado, ids: string[]): void {
  for (const c of batalla.carros ?? []) {
    if (c.tiene === heroe && !ids.includes(c.id)) c.tiene = undefined;
    else if (ids.includes(c.id) && !c.tiene && c.dueno === lado && !c.asegurado) c.tiene = heroe;
  }
}

/** Con quién se queda cada carro al acabar (§3.10.1, apartado 6): el asegurado, con quien lo aseguró; si no, con el que gana o, en empate,
 * con el último que lo controló. */
// los que huyen no van: el motor no los conoce
export const repartoDeCarros = (batalla: Batalla, ganador: Lado | null) => (batalla.carros ?? []).filter((c) => !c.huye).map((c) => ({ id: c.id, lado: c.asegurado ?? ganador ?? c.dueno }));

/** Un paso de toma de un punto (suministro o bandera): un bloque está dentro si tiene algún hombre dentro. Con un solo bando dentro, si no es
 * el dueño lo va tomando a `ritmo` por segundo, y si el dueño entra la barra vuelve a 0. Devuelve los bloques del dueño si están solos dentro,
 * y si no, ninguno. */
function tomar(bs: Bloque[], p: Suministro | Bandera, radio: number, ritmo: number, dt: number): Bloque[] {
  // los del muro no la toman (docs/Batallas_Por_Individuos.md, «El muro»)
  const dentro = bs.filter((b) => activo(b) && hombresDe(b).some((h) => pisoDe(h) & 1 && Math.hypot(h.x - p.x, h.y - p.y) <= radio));
  const lados = new Set(dentro.map((b) => b.lado));
  p.disputado = lados.size === 2;
  p.tomando = null;
  if (p.dueno && lados.has(p.dueno)) p.progreso = 0;
  if (lados.size !== 1) return [];
  const lado = [...lados][0]!;
  if (lado === p.dueno) return dentro;
  p.tomando = lado;
  p.progreso = Math.min(100, p.progreso + ritmo * dt);
  if (p.progreso >= 100) [p.dueno, p.progreso, p.tomando] = [lado, 0, null];
  return [];
}

/** Un paso de un suministro: sus bloques solos dentro curan los heridos (no devuelve a los muertos) y recuperan la munición, un 10 % del total
 * por segundo; si no es de su bando, lo va tomando. */
function suministrar(bs: Bloque[], s: Suministro, dt: number): void {
  const r = REGLAS.suministro;
  for (const b of tomar(bs, s, r.radio, r.toma, dt)) {
    const cura = r.cura * b.iniciales * b.tropa.combate.vida * dt;
    b.herida = Math.max(0, b.herida - cura);
    // y a sus hombres, primero los más heridos
    let queda = cura;
    const hs = heridasDe(b);
    for (const i of hs.map((_, i) => i).sort((i, j) => hs[j]! - hs[i]!)) {
      if (queda <= 0) break;
      const c = Math.min(queda, hs[i]!);
      [hs[i], queda] = [hs[i]! - c, queda - c];
    }
    const municion = b.tropa.combate.municion ?? 0;
    if (b.tiros !== undefined) b.tiros = Math.min(municion, b.tiros + r.cura * municion * dt);
  }
}

/** ¿Está bloqueada `f`? Lo está la base de un bando mientras ese bando conserve alguna de sus otras banderas; en un pueblo, mientras el otro
 * bando no tenga el centro. */
export function bloqueada(banderas: Bandera[], f: Bandera): boolean {
  // con `tras`, hasta que caiga alguna de ellas; la que ya cayó se puede recuperar
  if (f.tras) {
    const suyas = banderas.filter((o) => f.tras!.includes(o.id)), enPie = (o: Bandera) => o.dueno === o.de;
    return f.dueno === f.de && (f.trasTodas ? suyas.some(enPie) : suyas.every(enPie));
  }
  const centro = banderas.find((o) => o.centro);
  if (centro) return f.base && centro.dueno !== otroLado(f.de);
  return f.base && banderas.some((o) => o.de === f.de && !o.base && o.dueno === f.de);
}

/** Un paso de una bandera: la base del defensor, mientras conserve otra bandera, está bloqueada (no se toma, y lo que llevara tomado se pierde);
 * las demás, como un suministro de toma lenta; la hoguera apagada, ya no. */
function banderear(batalla: Batalla, f: Bandera, dt: number): void {
  if (f.hoguera && f.dueno !== f.de) return;
  f.bloqueada = bloqueada(batalla.banderas!, f);
  if (f.bloqueada) [f.progreso, f.tomando, f.disputado] = [0, null, false];
  else tomar(batalla.bloques, f, REGLAS.bandera.radio, f.toma ?? REGLAS.bandera.toma, dt);
}

/** El final (§3.9): gana el bando al que le queda algún bloque firme o vacilante, o el que toma la bandera base del otro; si se acaba el tiempo, el
 * defensor. En una caravana
 * (§3.10.1), con todos los carros asegurados o con el tiempo es empate (`ganador` null); en un saqueo no hay empate: los carros asegurados no
 * acaban la batalla y con el tiempo gana el defensor. La rendición la decide el servidor. */
export function final(batalla: Batalla): { ganador: Lado | null; razon: Razon } | null {
  const queda = (l: Lado) => batalla.bloques.some((b) => b.lado === l && activo(b) && !b.sinFuerza);
  if (!queda('atacante')) return { ganador: 'defensor', razon: 'aniquilacion' };
  if (!queda('defensor')) return { ganador: 'atacante', razon: 'aniquilacion' };
  const caudillo = batalla.caudillo && batalla.bloques.find((b) => b.id === batalla.caudillo);
  if (caudillo && !activo(caudillo)) return { ganador: 'atacante', razon: 'caudillo' };
  const hogueras = batalla.banderas?.filter((f) => f.hoguera);
  if (hogueras?.length && hogueras.every((f) => f.dueno !== f.de)) return { ganador: 'atacante', razon: 'hogueras' };
  // si las dos bases caen en el mismo paso, gana el atacante (Víctor, 2026-12-14): se mira antes la del defensor
  const caida = (de: Lado) => batalla.banderas?.some((f) => f.base && f.de === de && f.dueno !== de);
  if (caida('defensor')) return { ganador: 'atacante', razon: 'bandera_base' };
  if (caida('atacante')) return { ganador: 'defensor', razon: 'bandera_base' };
  // los carros que huyen: gana quien tiene 2 de 3 (el atacante, tomados; el defensor, escapados); el robado, el atacante si llega a casa
  if (batalla.carros?.some((c) => c.huye && c.de === 'atacante' && c.asegurado)) return { ganador: 'atacante', razon: 'carros_tomados' };
  const huyen = batalla.carros?.filter((c) => c.huye && c.de === 'defensor') ?? [];
  if (huyen.filter((c) => c.dueno === 'atacante').length >= 2) return { ganador: 'atacante', razon: 'carros_tomados' };
  if (huyen.filter((c) => c.asegurado).length >= 2) return { ganador: 'defensor', razon: 'carros_escapados' };
  if (batalla.carros?.length && !batalla.saqueo && batalla.carros.every((c) => c.asegurado)) return { ganador: null, razon: 'todos_asegurados' };
  if (batalla.t >= batalla.duracion) return { ganador: batalla.llegadas && !batalla.saqueo ? null : 'defensor', razon: 'tiempo_agotado' };
  return null;
}

/** Un azar con semilla (mulberry32), para repetir una batalla: la semilla sale del `battle_id`. */
export function azarDe(semilla: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
