// Copia local de los tipos de dominio devueltos por la proyección JSON.
// Mantiene a `cliente-jugador` desacoplado del motor de backend.

export interface Point {
  x: number;
  y: number;
}

/** Sigilo de una Facción: ids de `sigilo/catalogoSigilos.json`. Se elige al crear la Facción y no cambia. */
export interface Sigilo {
  formaId: string;
  campoId: string;
  emblemaId: string;
  colorPrimarioId: string;
  colorSecundarioId: string;
  colorEmblemaId: string;
  orlaId: string;
  colorOrlaId: string;
}

/** Relación diplomática entre dos Facciones (pública). En un vasallaje, A es la señora; en una guerra, quien la declaró. */
/** La forja de una plaza para un grupo de fuera: abierta o cerrada y su recargo sobre el impuesto base (uno de `OBJETOS.forja.recargosPct`, en %). */
export interface AperturaForja { abierta: boolean; recargoPct: number }
/** Los grupos de fuera a los que una plaza abre o cierra su forja (`configurarForja`). */
export type GrupoForja = 'aliados' | 'neutrales' | 'enemigos';
/** La forja de la Armería de una plaza (`Asentamiento.forja`, Heroe_Y_Tropa §4.6): la misma Facción forja siempre, a la base; cada grupo de fuera,
 * si está abierta a él, con su recargo. `fondo`: las monedas que cobró, con las que la plaza paga contratos de mercenarios. */
export interface ForjaPlaza { aliados: AperturaForja; neutrales: AperturaForja; enemigos: AperturaForja; fondo: number }

export interface RelacionPolitica {
  id?: string;
  tipo: 'vasallaje' | 'alianza' | 'guerra' | string;
  faccionAId: string;
  faccionBId: string;
  estado: 'activa' | 'rota' | string;
  /** Solo en vasallaje: A es la señora, B la vasalla. */
  tributo?: { recurso: string; cantidadPorMinuto: number };
  /** Solo en guerra: la Facción que ya ofreció la paz (la guerra acaba cuando la ofrece la otra). */
  pazPropuestaPor?: string;
}

/** Título de prestigio del servidor (backend Doc 2.9): `tituloId` es estable y da su insignia; `nombre` es solo texto. */
export interface Titulo {
  tituloId?: string;
  nombre: string;
  poseedorId: string;
  valorMetrica: number;
}

/** Una Facción del directorio ligero (`FaccionDelDirectorio`, una entidad por Facción desde el motor 0e65547): llegan todas, también sin contacto, con lo justo para la lista. */
export interface FaccionDelDirectorio {
  id: string;
  nombre: string;
  sigilo: Sigilo;
  nivel: number;
  /** Cuántos ciudadanos tiene. */
  ciudadanos: number;
  /** Cuántos admite su nivel (entrada 82): con `ciudadanos >= ciudadanosMaximo` no acepta más ingresos. */
  ciudadanosMaximo?: number;
  derrotada: boolean;
  /** Facción de bots: su Rey es un bot (motor afd53b8). */
  esBot?: boolean;
  puerta?: PuertaDeFaccion;
  busca?: string;
  horaDeAsalto?: HoraDeAsalto;
  /** Solo en las que buscan gente cerca de un campamento: sus conectados de hoy y dónde está su ciudad más cercana. */
  conectadosHoy?: number;
  ciudad?: Point;
}
/** Cómo entran los nuevos: al momento, si se lo conceden o de ninguna manera. */
export type PuertaDeFaccion = 'abierta' | 'con_permiso' | 'cerrada';
export type RangoDeFaccion = 'recluta' | 'miembro' | 'embajador' | 'rey';

/** La hora (de Madrid, en punto) a la que se asaltan sus ciudades, y el cambio que el Rey tenga pedido. */
export interface HoraDeAsalto {
  hora: number;
  nueva?: { hora: number; en: number };
}

export interface Faccion {
  id: string;
  nombre: string;
  sigilo: Sigilo;
  reyId?: string | null;
  embajadorId?: string | null;
  nivel: number;
  experiencia?: number;
  ciudadanosIds?: string[];
  puerta?: PuertaDeFaccion;
  /** A quién busca, en palabras de su Rey. */
  busca?: string;
  /** Solo la propia: los que piden entrar. */
  solicitudes?: { heroeId: string; nivel: number; clase: string }[];
  /** Solo la propia: cuándo pasa el trono a otro si el Rey no vuelve. */
  relevoReyEn?: number;
  reputacion?: number;
  horaDeAsalto?: HoraDeAsalto;
  /** Ajuste del Rey (backend Doc 2.2, 5.15.1b): sus ataques admiten héroes de otras Facciones. Ausente = no. */
  admiteOtrasEnAtaques?: boolean;
  /** Instante de MUNDO de la última designación de capital (el traslado tiene enfriamiento, Doc 2.2). */
  capitalDesignadaEn?: number;
  /** Su capital efectiva (la designada con Palacio o la plaza viva más antigua); ausente sin plazas. */
  capitalId?: string;
  /** Ausente: no derrotada. `''`: colapsó sin ganador; si no, la Facción que la derrotó. */
  derrotadaPor?: string;
  /** Facción de bots: su Rey es un bot (motor afd53b8). Un jugador no entra en una de bots ni un bot en una que no lo es. */
  esBot?: boolean;
  /** La Liga en que está, derivada de las relaciones activas; ausente si no está en ninguna. */
  liga?: { miembrosIds: string[]; tieneVasallaje: boolean; granReyId?: string };
  /** Solo la propia: un ciudadano por entrada, en orden de ingreso, con sus cargos y su participación sumada en las plazas de la Facción. */
  miembros?: MiembroFaccion[];
  /** Solo la propia: el tablón de encargos de la Facción. */
  encargos?: TablonDeEncargos;
  /** Solo la propia (entrada 82, Diplomacia_Facciones §3.5): miembros sin marca y permanentes, cada uno con el máximo de su nivel. */
  capacidad?: { miembros: number; miembrosMaximo: number; permanentes: number; permanentesMaximo: number };
  /** Solo la propia (motor 95e8eaa4): el cap de plazas por el nivel de la Facción, sus plazas de hoy y sus Caravanas de Fundación vivas. */
  capFundacion?: { cap: number; plazas: number; caravanas: number };
  /** Solo la propia: niveles 2 a 5, cuántas plazas caben en cada uno a la vez y cuántas lo ocupan (en ese nivel operativo o subiendo a él). */
  cuposDeNivel?: { nivel: number; cupo: number; ocupadas: number }[];
  /** Su prestigio (tanda 69, motor d0326fd): se acumula con victorias, conquistas, fundaciones, ascensos y comercio, y no se gasta. Público. */
  prestigio?: number;
  /** Cuántas alianzas puede tener activas a la vez con ese prestigio (una, y una más cada 100). Público. */
  topeAlianzas?: number;
  /** Solo la propia: los informes de región que compró en sus tabernas y aún no puede repetir (tanda 69 §7). */
  informesRegion?: InformeRegion[];
  /** Los acuerdos comerciales que firmó con otras Facciones (aparte de la alianza y el vasallaje, que ya traen el comercio). No caducan. Públicos. */
  acuerdosComerciales?: { faccionId: string; desde: number }[];
  /** Con quién ya se cobró hoy la reputación del primer trato, y hasta cuándo; solo en la tuya. */
  tratosDeHoy?: { faccionId: string; hasta: number }[];
  // ... ignoramos otros campos que no impactan el render ...
}

/** Un informe de región comprado en una taberna (tanda 69 §7): de qué región del relieve y de qué tipo, cuándo se compró, cuándo caduca (solo el de
 * órdenes) y cuándo se puede volver a comprar. Instantes de MUNDO (ms). */
export interface InformeRegion {
  region: number;
  tipo: 'plazas' | 'ordenes';
  compradoEn: number;
  caducaEn?: number;
  libreEn: number;
}

interface MiembroFaccion {
  heroeId: string;
  /** La plaza (`as-N`) o el campamento (`camp-N`) donde reside. */
  residenciaId?: string;
  /** `rey`, `embajador` y los locales de su plaza de residencia (`gobernador@as-3`). */
  cargos: string[];
  participacion: number;
  /** Mercenario con contrato: `temporal` o `permanente`. Ausente en un ciudadano sin marca. */
  marca?: string;
  /** Ausente en un mercenario. */
  rango?: RangoDeFaccion;
}

export type TipoEncargo = 'porte' | 'material' | 'escolta' | 'limpieza' | 'guarnicion' | 'ataque' | 'salida' | 'asalto';
/** Lo que pide un encargo. `origenId`: un porte que sale del almacén de esa ciudad. `salida` y `asalto`, solo en un cerco y sin `objetivoId`. */
export interface ObjetivoEncargo { tipo: TipoEncargo; objetivoId: string; recurso?: string; origenId?: string }
/** Lo que se lleva cada uno. */
export interface PagaEncargo { monedas: number; medallasHeroe: number; medallasUnidad: number; planos2: number; planos3: number }
/** Quien lo ha cogido. `desde`: de una guarnición, desde cuándo corre su guardia. */
export interface AceptacionEncargo { heroeId: string; avance: number; cumplida: boolean; cobrada: boolean; sacado: number; desde?: number }

/** Un encargo de un tablón (Encargos_Y_Participacion §1). `cantidad`, por persona: unidades en porte y material, minutos en guarnición y 1 en los demás. */
export interface EncargoDeTablon {
  id: string;
  objetivo: ObjetivoEncargo;
  cantidad: number;
  puestos: number;
  /** Cuándo vence; cerrado, hasta cuándo se cobra lo cumplido. */
  hasta: number;
  paga: PagaEncargo;
  texto: string;
  /** Quién lo colgó y con qué cargo; ausentes si lo colgó la ciudad sola. */
  autorId?: string;
  cargo?: string;
  cerrado: boolean;
  aceptaciones: AceptacionEncargo[];
}

/** El tablón de una ciudad o de una Facción. `borradores` (lo que falta de verdad) y `cupo` (lo que queda por prometer), solo en una ciudad. */
export interface TablonDeEncargos {
  encargos: EncargoDeTablon[];
  abiertosMaximo: number;
  borradores: Pick<EncargoDeTablon, 'objetivo' | 'cantidad' | 'puestos'>[];
  cupo?: Omit<PagaEncargo, 'monedas'>;
  /** Las monedas que hay para pagar; desde fuera de la ciudad puede ir atrasada. */
  fondo?: number;
}

export interface Edificio {
  id: string;
  tipo: string; // EdificioTipo string
  estado: 'en_cola' | 'en_construccion' | 'activo';
  ambito?: 'asentamiento' | 'mapa';
  posicion: Point;
  /** Nivel del edificio (subidas de nivel internas). Ausente = 1. */
  nivelInterno?: number;
  /** Instante de MUNDO (ms) en que la obra pasa a `activo` — solo mientras `estado === 'en_construccion'`.
   * `completaEn - proyeccion.instante` da los ms restantes. */
  completaEn?: number;
  /** Score de necesidad con que entró en la cola: gobierna el orden en que arrancan los proyectos. */
  prioridad?: number;
  /** Nodo de recurso o bosque que explota (cantera/leñera/corral/minas). */
  fuenteId?: string;
  /** El edificio produce pero su recurso no cabe en el almacén, así que está parado. */
  pausadoPorAlmacenLleno?: boolean;
  /** Ocupación post-conquista (backend 2026-09-08, Doc 5.12.9): un saqueo de conquista baja un edificio a
   * `en_cola` marcándolo `danado`; se reconstruye pagando solo una fracción del costo. Ausente = sano. */
  danado?: boolean;
  /** Lo tiró un arrasamiento: espera en la cola a rehacerse solo, a mitad de coste y de tiempo. */
  arrasado?: true;
  /** Mejora de nivel interno en marcha (backend 2026-09-26): sigue `activo` y produciendo con su nivel actual, ocupa
   * una cuadrilla de obra, y `nivelInterno` sube al llegar `completaEn`. Ausente = no se está mejorando. */
  mejora?: { nivelObjetivo: number; completaEn: number };
  /** Mejora pagada que espera cuadrilla en la cola de obras: el nivel objetivo. El edificio sigue `activo` y lleva su `prioridad` de cola. */
  mejoraEnCola?: number;
  /** El molino tiene su buey y produce el doble (tanda 69 §10). */
  buey?: boolean;
  /** El lado de su fachada, el que da a la calle. */
  frente?: 'norte' | 'este' | 'sur' | 'oeste';
  /** Bodega y prensa (motor b55e90f): el insumo de su única receta activa (`uva` o `cebada`; `aceituna` o `sesamo`). Ausente en los demás. */
  receta?: string;
  /** Su receta está parada: la plaza bajó de nivel y ya no le caben tantas recetas distintas de ese edificio (no produce hasta recuperarlo o
   * elegirle otra). */
  recetaParada?: boolean;
}

/** Celda del anillo de un `Recinto` — copia local de `CeldaMuro` (motor). Sirve solo para contar puertas en
 * el cliente (`celdas.filter(c => c.clase === 'puerta').length`); el DIBUJO del anillo no usa esto, llega ya
 * resuelto a rectángulos de pantalla en `TrazadoMuralla` (ver más abajo). */
export interface CeldaMuro {
  col: number;
  row: number;
  clase: 'muro' | 'puerta' | 'torre';
}

/** Copia local de `Recinto` (motor) — `Consideraciones/Murallas_Definicion.md`. Congelado al comprometerse:
 * `celdas`/`nivel` no cambian nunca salvo por una mejora terminada (§7 del doc). */
export interface Recinto {
  id: string;
  nivel: number;
  celdas: CeldaMuro[];
  /** -1 = comprometido pero sin nada en pie; `celdas.length - 1` = anillo cerrado del todo. */
  avance: number;
  /** Nivel al que se está mejorando, si hay una mejora en obra (§7). */
  mejorandoA?: number;
  /** Con una mejora en obra, cuántas celdas (en el orden de `celdas`) ya son del nivel nuevo. */
  mejoradas?: number;
  /** No se levanta otra celda antes de este instante de mundo (backend 2026-09-26: la muralla va por minutos por
   * celda). Ausente = se puede ya. */
  siguienteCeldaEn?: number;
  /** Lo tiró un arrasamiento: se levanta solo, a mitad de coste y de tiempo. */
  arrasado?: true;
}

export interface Asentamiento {
  /** Su zona de influencia real (motor `Asentamiento.zona`: bordes y huecos, recortada por las fronteras): donde caben sus pueblos. */
  zonaReal?: Point[][];
  /** Hasta dónde llegaría su tierra sin vecinos en cada nivel que ha alcanzado, desde el 1: la aldea va en lo que ganó con el suyo; la avanzada, dentro del último. Solo en la que estás. */
  basePorNivel?: Point[][][];
  abandonada?: PlazaAbandonada;
  id: string;
  nombre?: string;
  faccionId: string;
  posicion: Point;
  nivel: number;
  nivelActual?: number;
  /** El medidor de mantenimiento 0-100. El dominio lo llama `medidorMantenimiento` — antes este tipo lo
   * declaraba como `mantenimiento?` (typo), así que siempre valía `undefined` (bug silencioso, ver
   * `Analisis_Brecha_Backend.md` §3). Corregido en el sync del 2026-09-08. */
  medidorMantenimiento?: number;
  /** Ocupación militar tras una conquista (backend 2026-09-08, Doc 5.12.9): instante de MUNDO (ms desde la
   * época Unix) en que termina. Mientras `instante < ocupacionHasta`: inmune a nuevo asedio, recauda oro
   * reducido, crece más lento, el mantenimiento no degrada. Ausente = no ocupado (caso normal). */
  ocupacionHasta?: number;
  /** Hasta cuándo es inatacable (`protegida_hasta_ms`: un día tras su fundación o su conquista); ausente si nunca lo fue. */
  protegidaHasta?: number;
  /** Cuándo se fundó (`fundado_en_ms`). */
  fundadoEn?: number;
  /** Tomada por los rebeldes (fase 4); la ve todo el mundo. */
  tomada?: PlazaTomada;
  /** Tiene un levantamiento convocado (fase 4); lo ve todo el mundo. */
  levantamiento?: LevantamientoConvocado;
  /** La fiesta en curso (`banquete`, `festival` o `juegos`) y hasta cuándo dura; ausente si no hay. */
  fiesta?: { id: string; hastaMs: number };
  /** Hasta cuándo no se puede celebrar otra fiesta (lo que queda de la en curso más su descanso); ausente si ya se puede. */
  fiestaDescansoHastaMs?: number;
  /** Hasta cuándo dura el empuje de la fundación (pesants ×2,5 e impuestos enteros); ausente si ya pasó. */
  empujeHastaMs?: number;
  /** El oro que no se puede robar, el de su Tesoro activo (0 sin Tesoro). */
  oroProtegido?: number;
  /** Hasta cuándo no se puede volver a saquear su oro tras un saqueo; ausente si ya se puede. */
  tesoroSinSaqueoHastaMs?: number;
  /** Cuánto baja o sube por minuto el medidor de mantenimiento (`medidor_mantenimiento.por_minuto`). */
  mantenimientoPorMinuto?: number;
  /** La cesta del último minuto: por bien que suma a la saciedad, la parte que se comió (0 a 1); el que falta no se comió. */
  cesta?: Record<string, number>;
  /** Hasta cuándo dura la bonificación por haberla retomado (factor `retoma` del orden). */
  retomadaHasta?: number;
  poblacion?: { pesants: number; artesanos: number; nobleza: number };
  /** Nutrición de la población 0-100 (hambruna). Ausente = 100. */
  nutricionPoblacion?: number;
  /** Racha de ticks con mantenimiento sano (para recuperar `nivelActual`). */
  rachaMantenimientoSano?: number;
  /** `porMinuto`: la tendencia neta de ese recurso ahora (producción − consumo), la del ritmo del motor. */
  /** `porMinuto` es el neto del último paso de minuto; `producido` y `consumido`, lo que entró por los flujos de la plaza y lo que salió (comida, insumos, mantenimiento).
   * `produccion` (contrato 0.11.0): lo que rindieron de verdad esos flujos, quepa o no; con el almacén lleno, `producido` baja a lo que entró. */
  almacen?: Record<string, { cantidad: number; capacidad: number; porMinuto?: number; producido?: number; produccion?: number; consumido?: number }>;
  edificios: Edificio[];
  /** El almacén está abierto a los ejércitos ALIADOS que pasan (`alternarReabastecerAliados`, Doc 5.13). Ausente = cerrado. */
  permiteReabastecerAliados?: boolean;
  /** Auto-construcción congelada: el motor deja de comprometer necesidades nuevas. Ausente = activa. */
  autoConstruccionPausada?: boolean;
  /** Recetas de transformación paradas por el Gobernador o el Maestro de Obras (`alternarReceta`, Doc 4.2.1), por el recurso que producen. Ausente = todas en marcha. */
  recetasPausadas?: string[];
  /** Reserva de recursos calibrada por el Tesorero (0-999 por recurso). */
  reservaManual?: Record<string, number>;
  /** Las decisiones de la ciudad tomadas (ids de `DECISIONES_DE_CIUDAD`), una por nivel; las ven los suyos y quien la cerca. */
  decisiones?: string[];
  /** Las que su Gobernador puede tomar ya. */
  decisionesElegibles?: string[];
  /** Herramienta de administración: las obras van casi al instante. */
  viaRapida?: true;
  /** Los cargos con el titular fuera y cuándo se le releva. */
  relevos?: Record<string, number>;
  /** Instante de mundo en que esta plaza creó su última caravana (de Fundación o comercial): arranca el cooldown compartido. */
  ultimaCaravanaCreadaEn?: number;
  /** Espacios de comercio de la plaza en unidades, dos espejo: lo apartado por sus ventas (mercancía), por sus compras (oro) y lo que da su Mercado a cada uno (1.000, 3.000 o 5.000). */
  espacioComercioUsado?: number;
  espacioComercioOroUsado?: number;
  espacioComercioTotal?: number;
  /** Carros sin caravana en la plaza (con su animal), por su posición; siguen contando en el cupo de carros. */
  carrosLibres?: NonNullable<Caravana['carros']>;
  /** Las caravanas de esta plaza perdidas en las últimas 24 h (contrato 0.63.0): nombre, causa, dónde, lo que llevaba y sus carros. Las descartadas en el taller no salen. */
  caravanasPerdidas?: CaravanaPerdida[];
  /** El orden público de la plaza (contrato 0.65.0). Solo llega a quien está dentro; sin él no se pinta nada del orden. */
  ordenPublico?: OrdenPublico;
  /** El Gobernador cerró el sacar al carro a los ciudadanos (`cerrarAlmacenACiudadanos`); dejar sigue abierto. */
  almacenCerradoACiudadanos?: boolean;
  /** El Gobernador o un General cerró a los ciudadanos que no residen el reclutar escuadras nuevas (`cerrarReclutamientoACiudadanos`, contrato 0.21.0):
   * solo reponen. Abierto, la escuadra nueva va a la columna con la que entraron. Solo de dentro. */
  reclutamientoCerradoACiudadanos?: boolean;
  /** Los bienes de consumo cuyo consumo pausó el Gobernador o el Tesorero (`pausarConsumo`, contrato 0.21.0), en el orden del catálogo: la población no
   * los come y la guarnición no come la carne. Ausente = ninguno. */
  consumoPausado?: string[];
  /** Lo que comió la plaza en el último paso de minuto (contrato 0.36.0; hasta el 0.35.0, la previsión del minuto siguiente), en unidades por minuto: la población,
   * bien a bien, y aparte la guarnición. Antes del primer paso, la previsión. Solo de dentro o de tu plaza a la puerta. */
  comidaPoblacion?: Record<string, number>;
  comidaGuarnicion?: Record<string, number>;
  /** La saciedad con la que comió la población en ese paso (1 sin variedad; más cuanto mejor come). Contrato 0.36.0; ausente antes del primer paso de minuto. */
  saciedad?: number;
  /** Comida y logística v2.1 (contrato 0.45.0), a quien ve la nutrición. `politica`: bonanza | normal | austeridad | racionamiento; `libreDesde`: desde cuándo
   * se podrá cambiar (ausente o pasado = libre). `estado`: bien | leve | moderada | grave | hambruna, por la cobertura media de 15 min. Coberturas y
   * multiplicadores en tanto por uno; `tramoDesde` y `umbralRecuperacion` en puntos de nutrición (0-100). `enRecuperacion`: tocó 0 y no crece hasta el umbral. */
  comida?: {
    politica: string; libreDesde?: number; estado: string; coberturaInstantanea: number; coberturaMedia: number; tramoDesde: number;
    mortalidad: boolean; umbralRecuperacion: number; enRecuperacion: boolean; bonusBonanza: number; crecimiento: number; talleres: number; recaudacion: number;
  };
  /** Lo que pide el mantenimiento de la plaza por minuto ahora (contrato 0.47.0), en unidades por recurso. Si algo no llega, se paga lo que hay y baja el medidor.
   * En la gracia de la plaza recién fundada (`fundadoEn` + `MANTENIMIENTO.graciaMinutos`) y ocupada no se cobra. De dentro y de la plaza propia. */
  mantenimiento?: Record<string, number>;
  /** La mano de obra (contrato 0.47.0): cuánto de lo que piden los edificios cubren sus habitantes. Ratios en tanto por uno; `requeridos*` en personas.
   * Los pesants trabajan extractores, granjas, Leñeras, Molino, Horno y los pueblos (`requeridosPueblos` es su parte); los artesanos, los talleres. */
  manoDeObra?: { ratioPesants: number; ratioArtesanos: number; requeridosPesants: number; requeridosPueblos: number; requeridosArtesanos: number };
  /** Lo que darían sus Granjas y Leñeras con todos los pesants (contrato 0.48.0), en unidades por minuto y recurso: con la fertilidad de la zona, el Edicto y la
   * densidad de cada parcela. Por `manoDeObra.ratioPesants` es lo que entra. De dentro y de la plaza propia. */
  extraccionConTodos?: Record<string, number>;
  /** La advertencia de solvencia del nivel siguiente (contrato 0.21.0): cada recurso del mantenimiento de ese nivel que lo que llega por minuto no cubre.
   * No bloquea el ascenso. Ausente = lo cubre todo o está en el nivel máximo. */
  insolvenciaAscenso?: { recurso: string; llega: number; pide: number }[];
  /** Tiene la Armería activa (contrato 0.24.0, motor 457c278): llega en toda ficha, también desde fuera. Ahí se compra, se vende y se forja. */
  armeriaActiva?: boolean;
  /** Su forja: la apertura y el recargo de cada grupo de fuera y su fondo de monedas (el impuesto de la forja). Solo de dentro. */
  forja?: ForjaPlaza;
  /** Los metales de `OBJETOS.metales` que abre su Armería (los de la tecnología de la Facción de la plaza, `inicio` incluido). Solo de dentro. */
  metalesArmeria?: string[];
  /** Quienes la fundaron: solo un título desde el motor 0.99; quién reside es `casasCompradas`. */
  heroesFundadoresIds?: string[];
  /** Todos los héroes que residen en ella (Doc 2.5), hayan llegado fundando o comprando casa. */
  casasCompradas?: string[];
  /** Cargos designados (Doc 2.5) — quién puede ordenar qué. Llegan como id o `null`. */
  cargos?: {
    gobernadorId?: string | null;
    maestroObrasId?: string | null;
    maestroCaravanasId?: string | null;
    tesoreroId?: string | null;
    generalId?: string | null;
  };
  /** Recintos de muralla, del más interior al más exterior (Paso 2a en adelante). Vacío/ausente = sin muro. */
  recintos?: Recinto[];
  /** Obra de ascenso de nivel en curso (Doc 4.5, `solicitarAscenso`): al llegar `completaEn`, `nivel` sube a
   * `nivelObjetivo`. Ya pagada; se pierde si conquistan la plaza. Ausente = no hay obra. */
  ascenso?: { nivelObjetivo: number; iniciadoEn: number; completaEn: number };
  /** El estilo de época (motor 810cbf1, `Asentamiento.estilo_epoca`): la Era más alta a la que llegó la plaza por las tecnologías adoptadas de su
   * Facción y su punto (1 a 3); nunca baja, ni al conquistarla. Solo a quien la ve por dentro; sin él, la Era I. Lo usa la ciudad 3D. */
  estiloEpoca?: EstiloEpoca;
  /** La puerta (Doc 1.10.5): grupos a los que se cierra. Ausente = el cierre por defecto (neutrales y enemigos). */
  puertaCerradaA?: GrupoPuerta[];
  /** Jugadores vetados por el Gobernador. Ausente = nadie. */
  vetadosIds?: string[];
  /** Id de la Facción de la que es capital designada (Doc 2.2). */
  capitalDeFaccionId?: string;
  /** Puntos de participación de cada héroe en esta plaza (id de héroe → puntos), resida o no en ella. Solo desde dentro. */
  participacion?: Record<string, number>;
  /** El tablón de encargos de la ciudad. */
  encargos?: TablonDeEncargos;
  /** Los tres que más participaron la semana pasada, el primero delante. Solo desde dentro. */
  destacadosDeLaSemana?: { heroeId: string; puntos: number }[];
  /** Las escuadras (`esc-N`) de la guarnición de la plaza, de todos sus residentes (motor `guarnicion_ids`): solo ids, sin dueño ni tropa. */
  guarnicionIds?: string[];
  /** Los mercenarios de la plaza (motor 2026-12-03, `Asentamiento.contratos`): su pool, temporales y permanentes, cedidos incluidos. Solo en la plaza propia. */
  contratos?: ContratoMercenario[];
  /** De quién es cada escuadra de la guarnición (motor 7a6a0c48, `Asentamiento.guarnicion`): tropa, hombres y héroe, en el orden de `guarnicionIds`. */
  guarnicion?: { tropaId: string; cantidad: number; heroeId: string }[];
  /** Solo de dentro y con una Taberna activa (tanda 69 §8): el tablón de mercenarios de los campamentos de la región de la plaza, gratis. */
  mercenariosRegion?: OfertaMercenario[];
  /** El cupo de guarnición por héroe en esta plaza, en Liderazgo (motor `cupo_guarnicion`): el mismo para residentes y de visita. Solo desde dentro. */
  cupoGuarnicion?: number;
  brechas?: Brecha[];
  descansoDeAsalto?: DescansoDeAsalto;
  /** La arrasaron: hasta entonces no la asalta nadie. */
  arrasadaHasta?: number;
  /** Quién la perdió, y hasta cuándo puede reconquistarla con ventaja. */
  reconquista?: Reconquista;
}

export type GrupoPuerta = 'neutrales' | 'aliados' | 'enemigos' | 'aedas';

/** Por qué no se puede pedir la subida de nivel (backend `BloqueoAscenso`, `engine/ascenso.ts`). */
type BloqueoAscenso =
  | 'nivel_maximo'
  | 'ascenso_en_curso'
  | 'falta_poblacion'
  | 'faltan_edificios'
  | 'sin_cupo_de_faccion'
  | 'recursos_insuficientes'
  | 'insolvente';

/** Si la plaza que pisas puede pedir ya la subida de nivel y, si no, por qué (backend `EvaluacionAscenso`). Viaja en
 * `ProyeccionJugador.ascensoDeAsentamiento` solo estando dentro. */
export interface EvaluacionAscenso {
  nivel: number;
  /** `nivel + 1`, o `null` en el máximo. */
  nivelObjetivo: number | null;
  /** Se paga entero del almacén al empezar. */
  costo: Partial<Record<string, number>>;
  obraMinutos: number;
  /** Ingresos de hoy frente al mantenimiento del nivel objetivo, por minuto de mundo y recurso. */
  solvencia: { recurso: string; ingresoPorMinuto: number; costoPorMinuto: number }[];
  bloqueos: BloqueoAscenso[];
  puede: boolean;
}

/** Una plaza tomada por los rebeldes. `poblacionMinima` y `proximoDeterioro` (instante de mundo; ausente si ya está en el nivel 1) solo llegan a su Facción. `ruinaEn`: cuándo cae en ruinas; ya pasado, en cuanto acabe la batalla que hay en ella. */
interface PlazaTomada { desde: number; nivel: number; poblacionMinima?: number; proximoDeterioro?: number; ruinaEn?: number }
/** Nadie de su Facción entra desde hace días; `pierdeNivelEn`: cuándo cae el próximo nivel o, desde el 1, la ciudad entera. */
export interface PlazaAbandonada { desde: number; pierdeNivelEn?: number }
/** Un levantamiento convocado contra una plaza; `batallaEn` (instante de mundo) solo lo ve la Facción dueña. */
interface LevantamientoConvocado { batallaEn?: number }

/** Una batalla de Unity que se ve en el mapa o en la que combates (backend `BatallaVisible`, doc 02 §4.1). Solo existen
 * si el backend declara `SERVIDORES_BATALLA`; sin ellos todo combate se resuelve con números y el array llega vacío.
 * Las columnas y caravanas que están en una no viajan en `ejercitosAvistados`: la batalla las sustituye. */
export interface BatallaVisible {
  battleId: string;
  estado: 'convocando' | 'asignada' | 'en_curso' | 'aplicada' | 'cancelada' | 'fallida';
  /** `tipo`: `asedio` (con `asentamientoId`, `cercoId`, `armas` y `fase`: `murallas` o `interior` si son dos), `cerco` (una salida contra el campamento, con `cercoId` y `asentamientoId`), `campo_abierto` (con `columnas`: `ejercitos` = batalla campal, `solitarios` = persecución),
   * `caravana`, `saqueo_caravana` (con `campamentoId`, `nivel`, `origen`, `caravanaIds`), `campamento_bandidos` (un evento PvE, con `campamentoId` y `nivel`), `intento_ocupacion` (los rebeldes
   * intentan ocupar) o `contra_rebeldes` (la lucha contra los de una ocupada; con `recuperacion` la lanzó la Facción dueña): ambos con `puebloId` o `avanzadaId`,
   * `estructura` (`extractor`, `aldea` o `atalaya`), `nivel`, `nivelPlaza` y `gravedad`; `levantamiento` (los rebeldes asaltan la plaza `asentamientoId`, con `nivelPlaza`, `gravedad`
   * y los `campamentos`) y `retoma` (la Facción dueña retoma la plaza `asentamientoId` tomada, con `nivelPlaza`). */
  contexto: { tipo: string; [campo: string]: unknown };
  punto: Point;
  bandos: Record<'atacante' | 'defensor', { faccionId: string | null; heroes: number; capacidadMaxima: number }>;
  /** Tu bando, si combates en ella. */
  ladoPropio?: 'atacante' | 'defensor';
  /** Hasta cuándo dura la convocatoria (ms de época), mientras `estado` es `convocando`. */
  convocatoriaHasta?: number;
  /** El lado al que podrías unirte ahora (lo calcula el motor para ti); ausente si no puedes. */
  ladoParaUnirse?: 'atacante' | 'defensor';
  /** Las caravanas que la batalla tiene paradas: la que asaltan, mientras dura. */
  bloqueoCaravanaIds?: string[];
  /** El campamento de bandidos que se ataca: mientras dura, el mapa pinta la batalla en su lugar. */
  bloqueoCampamentoId?: string;
}

/** El orden público de una plaza (contrato 0.65.0), en puntos con signo (de −100 a +100) salvo los factores del tramo, que son multiplicadores (1,1 = +10 %).
 * `hacia`: adonde va el efectivo; `sinTopeDeComida`: lo mismo sin el máximo del estado alimentario. `guarnicion` y `guarnicionRequerida` en Liderazgo (0 = plaza de nivel 1). */
export interface OrdenPublico {
  efectivo: number;
  hacia: number;
  sinTopeDeComida: number;
  /** Lo que valdría `hacia` sin los campamentos de descontento (contrato 0.66.0). */
  sinIncidentes: number;
  /** El tramo: prosperidad | estabilidad | normalidad | tension | descontento | insurgencia | rebelion | colapso. */
  estado: string;
  /** Lo que suma o resta, solo lo que no vale 0: `hambre`, `decision:<id>`, `mantenimiento`, `conquista`, `bonanza`, `aedas`, `guarnicion`, `abundancia`, `campamentos`. */
  factores: { id: string; puntos: number }[];
  guarnicion: number;
  guarnicionRequerida: number;
  factorProduccion: number;
  factorDemografico: number;
}

/** Por qué se perdió una caravana (contrato 0.63.0). */
export type CausaPerdida = 'batalla' | 'sin_camino' | 'sin_plaza' | 'sin_pueblo' | 'ruina';
export interface CaravanaPerdida {
  caravanaId: string;
  nombre: string;
  tipo?: Caravana['tipo'];
  causa?: CausaPerdida;
  posicion: Point;
  contenido: Record<string, number>;
  carros: number;
  /** Instante de mundo de la pérdida: la ficha dura 24 h desde aquí. */
  perdidaEn: number;
}

export interface Caravana {
  id: string;
  /** El nombre que le puso un residente de su origen (`renombrar_caravana`, motor e4923d4d): solo en las propias; sin él, se muestra su id. */
  nombre?: string;
  origenAsentamientoId: string;
  destinoAsentamientoId?: string;
  posicionActual: Point;
  ruta?: Point[];
  /** Cuándo acaba el camino que lleva (instante de mundo); sin él, está parada. */
  llegaEn?: number;
  /** Estado de la caravana (motor, Doc 3.13). `'aparcada'` (2026-09-09, Doc 3.13.7) = una caravana adjunta
   * que su ejército dejó en una plaza de la Facción al `guarnecer`: sigue siendo de su origen, no la usa la
   * anfitriona. Sin interfaz que lo lea todavía — el mapa solo pinta la posición. */
  estado?: 'disponible' | 'preparando' | 'adjunta' | 'aparcada' | 'en_transito' | 'retornando' | 'esperando' | 'en_taller';
  /** Dentro de una plaza mientras descarga, con su plan aún sin empezar (el carro de acarreo que entrega): no está en el mapa. */
  enEstancia?: true;
  /** Su ruta o envío automático (motor 2c4bca6, Comercio_Caravanas §5.8): solo en las propias. `esperando` = dentro de una parada. */
  encargo?: Encargo;
  /** `construccion` = Caravana de Fundación (Doc 1.8): la de un campamento y la que lanza una plaza son la misma entidad. */
  /** `acarreo`: el carro de un pueblo, que va y vuelve solo entre el pueblo y su plaza madre. */
  tipo?: 'comercial' | 'construccion' | 'militar' | 'contrabando' | 'acarreo';
  /** Caravana de Fundación comprada en un campamento (Doc 1.9b): de dónde salió, su Facción y quién la lleva y funda. */
  origenCampamentoId?: string;
  faccionId?: string;
  titularId?: string;
  /** Escuadras cedidas como escolta (ids; backend 2026-10-08, Doc 3.13.4). */
  escoltaIds?: string[];
  /** La escolta escuadra a escuadra, en el orden de `escoltaIds`: tropa, soldados y de qué héroe es (motor 3827e6b, `Caravana.escolta`). Solo en las
   * propias y el carro de acarreo; si la escuadra ya no está, `tropaId` vacío y `cantidad` 0. */
  escolta?: { tropaId: string; cantidad: number; heroeId: string }[];
  /** Los mercenarios que van dentro, con su columna entera (motor ab518c88, §7 `escolta_mercenarios`): no gastan el cupo de Liderazgo de la escolta de tropas. */
  escoltaMercenarios?: { heroeId: string; escuadras: { tropaId: string; cantidad: number; heroeId: string }[] }[];
  /** Lo que cabe en ella, con la «Carga Ampliada» de su origen (contrato 0.57): solo en las propias. */
  capacidad?: number;
  /** Liderazgo que gasta su escolta y cupo que le da el Mercado de su origen: derivado por el backend, solo en las comerciales de una plaza propia. */
  escoltaLiderazgo?: { usado: number; cupo: number };
  /** Revamp de caravanas (Doc 3.13): solo en las comerciales. Solo los carros con animal tiran. */
  carros?: { tipoCarro: 'basico' | 'reforzado'; animal?: 'buey' | 'caballo' | 'camello' }[];
  /** Lo que lleva cargado (recurso -> cantidad). */
  contenido?: Record<string, number>;
  /** Caravana de Fundación suelta: hasta cuándo espera a alguien que la lleve (instante de mundo). */
  caducaEn?: number;
  /** Instante de mundo en que sale, solo en `preparando`. */
  preparaHasta?: number;
  /** Hasta cuándo está a salvo de los bandidos tras un saqueo (instante de mundo; contrato 0.66.0): solo en las propias y el carro de acarreo. */
  protegidaHasta?: number;
}

/** Lo que se deja y se recoge en una parada de un encargo (cantidades, topes y precios en unidades; los precios solo en una plaza ajena). */
export interface ParadaEncargo {
  recoger: { recurso: string; cantidad: number; precioMax?: number }[];
  esperarExistencias: boolean;
  dejar: { recurso: string; tope?: number; precioMin?: number }[];
  desecharSobrante: boolean;
}

/** El encargo de una caravana comercial: una ruta permanente entre dos plazas propias o un envío de una ida y vuelta (Comercio_Caravanas §5.8). */
export interface Encargo {
  modo: 'ruta' | 'envio';
  destinoAsentamientoId: string;
  salirEn?: number;
  paradaOrigen?: ParadaEncargo;
  paradaDestino?: ParadaEncargo;
  /** La ruta compuesta (motor 23-11, contrato 0.32.0): las paradas después del destino, en orden (vacío = el encargo de siempre, de dos paradas). */
  masParadas?: { asentamientoId: string; parada?: ParadaEncargo }[];
  /** Con `paradaActual` = destino, en qué parada de fuera está o hacia cuál va: 0 el destino, k la k-ésima de `masParadas`. */
  tramo?: number;
  vueltas: number;
  /** Donde espera o hacia donde va. */
  paradaActual: 'origen' | 'destino';
  /** Solo cuenta con la caravana `esperando`. */
  fase: 'espera' | 'descarga' | 'carga' | '';
  finPaso?: number;
  /** Cuándo empezó la descarga o la carga en curso, si el motor lo manda; sin él, el cliente apunta cuándo la vio empezar. */
  inicioPaso?: number;
  cancelado: boolean;
  /** «Detener ruta» (motor 5776ab69): acaba la ida y vuelta comerciando y, al dejar en el origen, se queda sin encargo. */
  detener?: boolean;
  /** Las cuentas de los últimos siete días, solo los que tienen algo, y lo que le han robado en ellos (contrato 0.90.0). `dia`, en días enteros. */
  dias?: { dia: number; vueltas: number; entregado: Record<string, number>; cobrado: number; pagado: number }[];
  robos?: RoboEnRuta[];
}
export interface RoboEnRuta { en: number; punto: { x: number; y: number }; carga: Record<string, number> }

/** Copia local de `Ejercito` (motor, Doc 5.12) — los de TU Facción, que la proyección manda completos.
 * Solo los campos que pinta el mapa; el resto (suministro, objetivo, caravanas adjuntas) llegará cuando haya
 * un panel de campaña que los muestre. */
/** Una misión (motor f859ef5, `Docs/Mechanics/Misiones.md`): de un héroe, de una plaza o de una Facción. Solo llegan las activas, las cumplidas
 * (por reclamar) y las reclamadas. Los contadores van en unidades; la recompensa es la fija de su tipo y la lista libre (`RecompensaMision`). */
export interface Mision {
  id: string;
  estado: 'activa' | 'cumplida' | 'reclamada';
  condiciones: { contador: string; avance: number; umbral: number }[];
  previa?: string;
  /** La recompensa fija de una de Facción: experiencia de Facción (unidades). */
  recompensaExperiencia: number;
  /** La recompensa fija de una de plaza: participación para quien la reclama. */
  participacion: number;
  /** La lista libre (recompensas flexibles, motor 168a3be). */
  recompensas: RecompensaMision[];
  /** Solo en una misión creada o cambiada desde el admin con texto propio: manda sobre el de `textoDeMision`. */
  titulo?: string;
  texto?: string;
}

/** Un elemento de la lista libre de una recompensa de misión (Misiones §4): recurso, oro y xp en unidades; una tropa, en soldados. */
export interface RecompensaMision {
  /** `objeto` (motor 457c278): piezas de `OBJETOS` a la mochila; solo en una misión personal y nunca un material. */
  tipo: 'recurso' | 'oro' | 'xp' | 'tropa' | 'objeto' | 'monedas';
  /** El recurso, la tropa o el objeto; sin ella en oro, xp y monedas. */
  clave?: string;
  cantidad: number;
}

export interface Ejercito {
  id: string;
  /** La columna entró en un lugar (plaza, pueblo, avanzada o campamento): no está en el mapa hasta que sale. */
  dentroDe?: string;
  /** La columna está dentro de una batalla activa (su `battleId`): en el mapa se ve la batalla, no la columna, hasta que acaba o sale de ella. */
  enBatalla?: string;
  /** Marcha forzada (motor 6bf35ee): ×1,5 de velocidad y, mientras marcha, ×2 de víveres. Solo se sabe de las columnas propias. */
  marchaForzada?: boolean;
  faccionId: string;
  origenAsentamientoId: string;
  /** Solo ids (backend 2026-09-14): las escuadras viven en su héroe. Las tuyas están en `proyeccion.heroe.escuadrones`;
   * de los demás participantes solo se ve `heroesVisibles[].escuadrasQueLleva`. */
  escuadronIds: string[];
  /** Héroes que MARCHAN en la columna (Doc 5.12.2), lleven tropa o no: un rombo por cada uno. */
  participantes: { heroeId: string; unidoEn: number }[];
  ruta: Point[];
  posicionActual: Point;
  estado: 'marchando' | 'estacionado' | 'regresando';
  /** Caravanas enganchadas a la columna (Doc 3.13): la de Fundación de un campamento se lleva así hasta `fundar`. */
  caravanasAdjuntasIds?: string[];
  /** La Caravana de Fundación que lleva enganchada (motor d8ef09c, `Ejercito.caravana_fundacion_id`). */
  caravanaFundacionId?: string;
  /** Hasta cuándo espera parada a que sus fundadores decidan si se mudan antes de fundar (motor 0.99); el Líder puede cancelar. */
  fundacionPendienteHasta?: number;
  /** El carro: lo de todos sus héroes, ya sumado (recurso -> cantidad). En marcha se come de aquí. */
  suministro?: Record<string, number>;
  /** `personal` (un héroe que sale por su cuenta) o `ejercito`: un ejército y una columna personal nunca combaten entre sí (Doc 5.12.1). */
  tipo?: 'personal' | 'ejercito';
  liderId?: string;
  /** Una formación en campo (Doc 5.14.4): columna quieta que espera a ser tres. Pasado `expiraEn` sin lograrlo se deshace. */
  formacion?: { expiraEn: number };
  /** Quién puede unirse en campo (Doc 5.14.1): la fija el Líder al formar y no cambia. */
  politicaDeUnion?: 'rechazar' | 'aceptar' | 'preguntar';
  /** Con política `preguntar`: las peticiones vivas al Líder (caducan a los 10 s; el backend no las borra, se miran contra el instante de mundo). */
  peticionesDeUnion?: { heroeId: string; pedidoEn: number; expiraEn: number }[];
  /** A quién persigue (Doc 5.12.3): un objetivo móvil en vez de un punto. Ausente = nadie. */
  persiguiendo?: { tipo: 'ejercito' | 'caravana'; id: string };
}

/**
 * Un ejército AJENO tal como llega redactado del servidor (Doc 5.12.7): dónde está, de qué Facción es,
 * cuántos estandartes se le cuentan y qué héroes van en él. No hay más — ni escuadrones (su poder), ni ruta
 * (su intención), ni estado. La redacción la hace `proyectarParaJugador`, no este cliente: lo que no sale del
 * backend no se puede mirar en un DevTools.
 */
export interface EjercitoAvistado {
  id: string;
  tipo?: 'personal' | 'ejercito';
  /** Una formación en campo (Doc 5.14.4): se le puede unir una columna personal de su Facción. */
  enFormacion?: true;
  faccionId: string;
  posicionActual: Point;
  /** Va andando su plan ahora: su posición cambia con el instante (`proyeccionAlInstante`), aunque el servidor no mande nada. */
  enMarcha?: true;
  participantes: number;
  /** Quiénes van (Doc 5.16.7): un héroe que se ve es público. Su ficha, en `proyeccion.heroesVisibles`. */
  heroeIds: string[];
  /** Va tras una columna tuya (backend 2026-10-06): lo único de su intención que se revela, y solo a quien persigue. */
  teSigue?: true;
  /** Lleva enganchada una Caravana de Fundación (se pinta detrás). */
  caravanaFundacionId?: string;
  /** Las caravanas que lleva enganchadas (motor 2026-10-31): cada una llega aparte en `caravanasAvistadas`, en la posición de la columna. */
  caravanasAdjuntasIds: string[];
}

/**
 * Una caravana AJENA que se ve AHORA, redactada (Doc 5.12.3): QUÉ lleva, nunca cuánto. `escoltada` = va adjunta a un ejército O lleva escuadras cedidas sin héroe
 * (backend 2026-10-09); de ahí no se saca cuál de las dos (adjunta = viaja pegada a un ejército avistado).
 */
export interface CaravanaAvistada {
  id: string;
  posicionActual: Point;
  /** Va andando su plan ahora (ver `EjercitoAvistado.enMarcha`). */
  enMarcha?: true;
  /** De quién es, por su plaza de origen; ausente si esa plaza ya no existe. */
  faccionId?: string;
  escoltada: boolean;
  recursos: string[];
}

/**
 * Un asentamiento AJENO que se está viendo AHORA, tal como llega redactado del servidor: su FICHA. Quién es,
 * de quién es, dónde está y cómo de grande — que es lo que se distingue mirando una ciudad desde fuera.
 *
 * El `nivel` entra porque una ciudad grande se ve grande; no dice cuánta tropa tiene dentro, que es lo que
 * decidiría un ataque. Lo que NO viene —almacén, guarnición, edificios, colas— es telemetría de un rival, y
 * la quita `proyectarParaJugador`, no este cliente: lo que no sale del backend no se puede mirar en un
 * DevTools.
 */
export interface AsentamientoAvistado {
  id: string;
  nombre?: string;
  faccionId: string;
  posicion: Point;
  nivel: number;
  /** Su frontera, la que calcula el motor. Se dibuja BAJO
   * la niebla, así que del contorno solo se llega a ver el tramo que cae en tierra explorada — que es
   * exactamente lo que verías: la parte de la frontera por delante de la que has pasado. */
  zona: Point[][];
  /** Sus edificios ACTIVOS: solo de las de tu Facción (FACCION). Desde fuera, de una ajena, ya no llegan (motor 0e283fb, Víctor 2026-11-07):
   * solo `mercadoActivo` y `tieneMuralla`. */
  edificios?: Edificio[];
  /** Tiene algún Mercado activo (motor 0e283fb): lo único de sus edificios que se sabe desde fuera. */
  mercadoActivo?: boolean;
  /** Tiene muralla (algún recinto, uno empezado cuenta; motor 0e283fb): sin tipo, nivel ni avance. */
  tieneMuralla?: boolean;
  /** Tiene la Armería activa (motor 457c278): desde fuera, el icono del mapa. */
  armeriaActiva?: boolean;
  /** Solo de una plaza PROPIA con una columna tuya a su puerta (`radioPuerta`): su almacén. Ausente en el resto. */
  almacen?: Record<string, { cantidad: number; capacidad: number }>;
  /** Hasta cuándo es inatacable (`protegida_hasta_ms`): llega en las de tu Facción; en una ajena, no (se deduce de `fundadoEn`). */
  protegidaHasta?: number;
  /** Cuándo se fundó (`fundado_en_ms`): toda plaza nace protegida `OCUPACION.proteccionMinutos`. */
  fundadoEn?: number;
  /** Tomada por los rebeldes y con levantamiento convocado (fase 4): los ve todo el mundo; la hora del levantamiento y lo demás de la tomada, solo su Facción. */
  tomada?: PlazaTomada;
  levantamiento?: LevantamientoConvocado;
  /** Las decisiones de la ciudad: en una ajena, solo mientras la cercas. */
  decisiones?: string[];
  abandonada?: PlazaAbandonada;
  brechas?: Brecha[];
  descansoDeAsalto?: DescansoDeAsalto;
  /** La arrasaron: hasta entonces no la asalta nadie. */
  arrasadaHasta?: number;
  /** Quién la perdió, y hasta cuándo puede reconquistarla con ventaja. */
  reconquista?: Reconquista;
}

/** Lo que dio `inspeccionar` (backend 2026-10-09): composición de una columna, carga de una caravana o defensa de una plaza. */
export type ContenidoInforme =
  | { ejercitoId: string; faccionId: string; heroesIds: string[]; escuadrones: { tropaId: string; cantidad: number; heroeId: string }[]; heroes: HeroeInspeccionado[] }
  | { caravanaId: string; escoltada: boolean; recursos: string[] }
  | { asentamientoId: string; faccionId: string; heroesIds: string[]; guarnicion: { tropaId: string; cantidad: number; heroeId: string }[]; decisiones: string[] };

/** Lo que de un héroe de otra Facción solo se sabe mirando su columna de cerca (contrato 0.70.0): el héroe público ya no lo trae. */
export interface HeroeInspeccionado {
  heroeId: string;
  nivel: number;
  heridoHasta?: number;
  contratado?: string;
  fichaMercenario?: FichaMercenario;
  /** Las suyas con soldados en pie, con cantidad y nivel. */
  escuadras: { tropaId: string; cantidad: number; nivel: number }[];
}

/** Lo último que inspeccionó un héroe tuyo, vigente hasta `expiraEn` (10 min de mundo). Uno por objetivo. */
export interface InformeDeInspeccion {
  heroeId: string;
  objetivo: { tipo: 'ejercito' | 'caravana' | 'asentamiento'; id: string };
  vistoEn: number;
  expiraEn: number;
  donde: Point;
  contenido: ContenidoInforme;
}

/**
 * La ÚLTIMA FOTO de un asentamiento ajeno que se vio y ya no se ve. Los mismos campos que
 * `AsentamientoAvistado` más el instante en que se tomó — porque solo lo recordado puede estar rancio.
 *
 * No caduca: se refresca al volver a verlo. El dato viejo se delata solo, y por eso `conocidoEn` viaja — con
 * él la interfaz puede decir "última información: hace 3 horas" y que el jugador juzgue si fiarse.
 */
export interface AsentamientoConocido {
  asentamientoId: string;
  nombre?: string;
  faccionId: string;
  posicion: Point;
  nivel: number;
  /** Instante de MUNDO (ms desde la época Unix) en que se tomó la foto. */
  conocidoEn: number;
  /** Su tierra cuando se vio. */
  zona?: Point[][];
}

/**
 * La niebla de guerra: DOS máscaras de celdas sobre la misma rejilla, más la geometría con que se descifran.
 * De ellas salen los tres estados en que el jugador ve el mundo, sin que este cliente tenga que saber una
 * sola regla del juego:
 *
 * | Estado | Cómo se deduce | Cómo se pinta |
 * |---|---|---|
 * | Nunca visto | el bit NO está en `celdas` | tapado del todo, terreno incluido |
 * | Visto antes | está en `celdas` pero no en `visibles` | terreno con filtro oscuro, como de noche |
 * | Viéndolo | está en `visibles` | tal cual |
 *
 * **Enmascarar es responsabilidad de ESTE cliente** (decisión del usuario, 2026-09-04), no del servidor. La
 * geografía no es información táctica —es la misma para todos y el mapa se cachea entero por su `mapaId`—,
 * así que el servidor solo dice QUÉ has explorado. Lo que no puede salir de él son las ENTIDADES, y eso ya
 * viene filtrado. El cliente de ADMINISTRACIÓN, que es herramienta de operación y no un jugador, no aplica
 * ninguna máscara.
 */
export interface NieblaProyectada {
  /** Lado de una celda, en unidades de MAPA (no de pantalla). */
  tamanoCelda: number;
  columnas: number;
  filas: number;
  /** Explorado alguna vez. Un bit por celda, en hexadecimal, recorriendo el mundo fila a fila desde (0,0);
   * el bit de `(columna, fila)` es el `fila * columnas + columna`, desde el bit MENOS significativo de cada
   * byte, y cada byte son dos caracteres hex. Cadena vacía = nada explorado. */
  celdas: string;
  /** Lo que se ve ahora mismo, mismo formato y misma rejilla. Siempre subconjunto de `celdas`. */
  visibles: string;
}

export interface ZonaFaccion {
  faccionId: string;
  contornos: Point[][];
}

export interface CampamentoBandido {
  id: string;
  posicion: Point;
  /** Lo que hay que vencer, fijo (Doc 1.9). Se ataca con la columna que llega hasta él (`atacar`). */
  poder: number;
  /** Nivel 1-3 (D21, D37): fija el poder y el oro del botín (`GET /v1/balance`, `internas.CAMPAMENTOS_BANDIDOS.niveles`). */
  nivel: 1 | 2 | 3;
  /** Dónde acampa: el bosque, y a quién acosa — la plaza o el campamento de mercenarios en cuyo anillo vive. */
  bosqueId?: string;
  asentamientoId?: string;
  campamentoMercenariosId?: string;
  /** De dónde sale (contrato 0.66.0): `exterior`, `fundacional` (los tres de la plaza recién fundada) o `descontento` (el que aparece dentro de la zona por el orden bajo). */
  origen: 'exterior' | 'fundacional' | 'descontento';
}

/** Copia local de `CaminoProyectado` (motor, Doc 1.6): un tramo de la red de caminos ya fusionado por el servidor,
 * bajo la niebla. `escalon` por peso (rutas vigentes que lo recorren): 0 sendero, 1 camino, 2 calzada. */
export interface CaminoProyectado {
  id: string;
  escalon: 0 | 1 | 2;
  puntos: Point[];
}

/**
 * Copia local de `OrdenMercado` (motor, Doc 3.3): una oferta de compra/venta EN PIE en un asentamiento.
 * Desde 2026-09-07 el servidor ya no la liquida solo por emparejamiento: hace falta el comando
 * `comerciarEnPlaza`, con la columna del jugador plantada en la puerta de esa plaza
 * (`Comercio_Fisico_Definicion.md` en el backend), y una orden que nadie toma **caduca** en `expiraEn`.
 * Sin interfaz que la lea todavía — ver `Analisis_Brecha_Backend.md` §3.
 */
export interface OrdenMercado {
  id: string;
  asentamientoId: string;
  tipo: 'compra' | 'venta';
  recurso: string;
  cantidad: number;
  cantidadCumplida: number;
  precioUnitario: number;
  /** Instante de MUNDO (ms desde la época Unix), como el resto de instantes del contrato. */
  creadoEn: number;
  expiraEn: number;
  estado: 'activa' | 'cumplida' | 'expirada' | 'cancelada';
  /** Lo que la orden tiene apartado del almacén (mercancía en una venta, oro en una compra), en unidades; solo lo ve su Facción. */
  apartado?: number;
  /** El oro que se ha quedado la plaza de comisión en lo ya servido: a los de su Facción y a los demás; solo lo ve su Facción. */
  comisionPropia?: number;
  comisionAjena?: number;
  /** Una compra que no paga con oro: se sirve con `comerciarACambio`, llevándose algo de lo que la plaza vende. */
  aCambio?: boolean;
}

/** Tirada rectangular de celdas, en coordenadas locales — la calle/camino/muro OCUPA suelo (área), no es una
 * línea sin grosor (Etapa 6 del trazado urbano). Corrige el tipo `SegmentoTrazado` (`{desde,hasta}`) que
 * tenía este archivo: esa forma es de ANTES de Etapa 6, cuando las calles vivían en aristas, no en celdas —
 * quedó desincronizada del contrato real (`RectanguloLocal`, `engine/trazado.ts`) y nunca se notó porque
 * hasta ahora ningún asentamiento real con calles se había llegado a pintar aquí.
 */
export interface RectanguloLocal {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Un recinto ya resuelto para dibujar — copia local de `TrazadoMuralla` (motor). Solo las celdas YA
 * LEVANTADAS van en `muro`/`puertas`/`torres`; `planificado` son las que ya ocupan suelo pero aún no están en
 * pie (se dibujan como obra pendiente, no como césped vacío — ver Paso 2b del doc de murallas). */
export interface TrazadoMuralla {
  nivel: number;
  /** 0..1 — qué fracción del anillo está levantada. */
  integridad: number;
  muro: RectanguloLocal[];
  puertas: RectanguloLocal[];
  torres: RectanguloLocal[];
  planificado: RectanguloLocal[];
}

export interface TrazadoAsentamiento {
  calles: RectanguloLocal[];
  caminos: RectanguloLocal[];
  huellas: Record<string, RectanguloLocal>;
  /** El río o el mar que toca la ciudad. */
  agua?: RectanguloLocal[];
  murallas: TrazadoMuralla[];
  /** Radio del disco urbano (`radio_ul`), en unidades locales. Ausente en un trazado sin él. */
  radio?: number;
  /** Lado de una celda del trazado (`unidades_por_celda`), en unidades locales: 3. */
  celda?: number;
}

/** Producción por minuto de mundo de un tipo de edificio productor/transformador — la calcula el servidor
 * (`produccionPorMinuto`, entrada privilegiada) y viaja en `ProyeccionJugador.produccionDeAsentamiento` solo
 * para la plaza que pisas. */
export interface ProduccionItem {
  tipo: string;
  recurso: string;
  activos: number;
  cantidadPorMinuto: number;
}

/** `params` de `crearHeroe`. `classDefinitionId` es una clase de `CLASES_HEROE` (motor c82d6ed; otra, `heroe.clase_desconocida`); las piezas
 * de `avatar` son ids de los catálogos de Conquest, que el motor guarda sin interpretarlos. */
export interface ParamsCrearHeroe {
  displayName: string;
  classDefinitionId: string;
  genero: 'masculino' | 'femenino';
  avatar: { cabezaId: string; peloId: string; barbaId: string; cejasId: string };
  /** El campamento de mercenarios donde nace, dentro y como residente (backend 2026-10-04, Doc 1.3/1.9b). */
  campamentoId: string;
}

/** Un campamento de la pantalla de elección de `crearHeroe` (`sinHeroe`): las dos cifras solo informan. */
export interface CampamentoParaElegir {
  id: string;
  posicion: Point;
  origen: number;
  eligieronComoInicial: number;
  residentes: number;
}

/** Copia local de `CampamentoMercenarios` (backend, Doc 1.9b): enclave neutral donde se nace, se reside sin plaza, se
 * recluta, se compra y se junta el fondo para fundar. Viajan los que tu Facción conoce. */
export interface CampamentoMercenarios {
  id: string;
  posicion: Point;
  origen: number;
  edificios: string[];
  residentesIds: string[];
  eligieronComoInicial: number;
  /** Stock en venta: bien -> unidades. */
  mercado: Record<string, number>;
  /** Fondo de refundación: `heroeId` -> recurso -> lo que aportó. */
  fondos: Record<string, Record<string, number>>;
  /** Los mercenarios ofrecidos (solo desde dentro). */
  tablon?: OfertaMercenario[];
  /** Las Facciones que buscan gente por aquí y los encargos fijos del campamento sin cobrar: solo para quien no tiene Facción o la tiene sin ciudad. */
  faccionesQueBuscan: FaccionDelDirectorio[];
  encargos: Mision[];
}

/** Resistencia u ocupación rebelde de un pueblo, una aldea o una atalaya (Orden_Publico §9 y §10, contrato de la fase 3): la ve todo el mundo. Sin incidente, ausente. */
export interface IncidenteDeEstructura {
  tipo: 'resistencia' | 'ocupacion';
  /** 1 baja, 2 media, 3 alta, 4 colapso; 0 en la resistencia. */
  gravedad: number;
  /** Instante de mundo en que empezó. */
  desde: number;
  /** El nivel de la plaza madre fijado al ocupar; 0 en la resistencia. */
  nivelPlaza: number;
}

/** Un cerco: el campamento que una Facción planta junto a una ciudad ajena para asaltarla. */
export type TareaDeCerco = 'abastecer' | 'materiales' | 'escolta' | 'convoy' | 'salida' | 'asalto';
/** Lo que un héroe lleva hecho en un cerco: las veces de cada tarea y lo dejado que aún no llega a otra entrega (negativo: comió de allí y ha de reponerlo antes). */
export interface PuestoDeCerco {
  heroeId: string;
  puntos: number;
  veces: Record<TareaDeCerco, number>;
  resto: Partial<Record<TareaDeCerco, number>>;
  escoltadoHoy: boolean;
}

/** Las armas de asedio que se arman en el campamento de un cerco; unas `escalas` son un juego de cuatro. */
export type ArmaDeAsedio = 'escalas' | 'ariete' | 'torre';
export type ArmasDeAsedio = Record<ArmaDeAsedio, number>;

export interface CercoDeMapa {
  id: string;
  asentamientoId: string;
  atacanteId: string;
  defensoraId: string;
  /** Quien lo plantó. */
  liderId: string;
  posicion: Point;
  plantadoEn: number;
  /** La hora de asalto del defensor al plantarse, y el primer día en que puede tocarle. */
  hora: number;
  primeraHora: number;
  /** El asalto ya con día; en una ciudad de nivel 5, dos fases. `fase` cuenta desde 0. */
  cita?: { en: number; fase: number; fases: number };
  /** Lo que pesa la Facción atacante, y con lo que lleva esperando. */
  peso: number;
  pesoDeTurno: number;
  /** Rompió hace poco una alianza o un vasallaje con el defensor: va detrás de todos. */
  lazoRoto: boolean;
  /** Lo plantó quien había perdido la ciudad: va delante de todos. */
  reconquista: boolean;
  /** Hasta cuándo elige el vencedor qué hacer con la ciudad. */
  eleccionHasta?: number;
  sinSalidasHasta?: number;
  batallaId?: string;
  /** Quién ayuda más, de más a menos: en el campamento y en la ciudad, y cada bando ve la suya. */
  clasificacion: PuestoDeCerco[];
  clasificacionDefensora: PuestoDeCerco[];
  /** Lo que pide el mando atacante. */
  encargos?: TablonDeEncargos;
  /** La madera y la piedra que aún hacen falta. */
  faltanEnElCampamento: Record<string, number>;
  faltanEnLaCiudad: Record<string, number>;
  /** Solo lo saben la Facción atacante y quien está dentro. */
  campamento?: {
    almacen: Record<string, number>;
    ampliaciones: number;
    trigoPorMinuto: number;
    sinViveresDesde?: number;
    guarnicionIds: string[];
    /** Las ya armadas, y la que se está armando. */
    armas: ArmasDeAsedio;
    armando?: { arma: ArmaDeAsedio; listaEn: number };
    /** Lo que daría cada final, mientras se elige. */
    finales?: { oro: number; sinVasallaje?: string; tributoMaximo: Record<string, number> };
  };
}

/** Un trozo de muralla abierto por un cerco: `celdas` seguidas de su recinto desde la `desde`. */
export interface Brecha {
  id: number;
  recintoId: string;
  desde: number;
  celdas: number;
  abiertaEn: number;
  /** Cuándo acaba la obra que la cierra. */
  cierraEn?: number;
}

/** Tras un asalto, nadie que pese lo mismo o menos que `peso` puede asaltarla hasta entonces. */
export interface DescansoDeAsalto {
  hasta: number;
  peso: number;
}

export interface Reconquista {
  faccionId: string;
  hasta: number;
}

/** Una avanzada en el mapa (atalaya, fuerte o ciudadela de una plaza madre). `propia` = de tu Facción. */
export interface AvanzadaDeMapa {
  id: string;
  madreId: string;
  /** 1 atalaya, 2 fuerte, 3 ciudadela. */
  etapa: number;
  posicion: Point;
  enRuinas: boolean;
  batallaId?: string;
  propia: boolean;
  /** En ruinas: hasta cuándo no se la puede atacar (instante de mundo). */
  invulnerableHasta?: number;
  /** El estilo de época de su plaza madre (motor 810cbf1, `Avanzada.estilo_epoca_madre`): a su Facción y a quien está dentro de una ajena. */
  estiloEpocaMadre?: EstiloEpoca;
  /** Su ocupación rebelde (solo la atalaya se ocupa), a la vista de todos. */
  incidente?: IncidenteDeEstructura;
  /** Solo la propia (FACCION/ASENTAMIENTO): lo que guarda de cada recurso y su tope (fuerte y ciudadela; la atalaya no tiene almacén). */
  almacen?: Record<string, number>;
  capacidad?: Record<string, number>;
  /** Solo la propia: las escuadras de serie (IA, fuera de cupo) y las de jugadores dejadas con `guarnecerAvanzada`. */
  guarnicionSerieIds?: string[];
  guarnicionJugadoresIds?: string[];
  /** Solo la propia: la tropa elegida por escalón (2, 3 o 4); el que falta va con la de por defecto. */
  tropaPorEscalon?: Record<number, string>;
}

/** Un pueblo activo (Economia_Construccion §14): un extractor sobre su nodo o una aldea agrícola en su punto (motor 7086ebc). `propio` = de tu
 * Facción (llega de `FACCION`/`ASENTAMIENTO` con todo); los ajenos llegan de la `VISTA` solo con dónde están y qué son. */
export interface PuebloDeMapa {
  id: string;
  madreId: string;
  propio: boolean;
  /** Id de catálogo del extractor (`cantera`, `minaCobre`…) o `aldeaAgricola`. */
  tipo: string;
  /** Su nombre (Peticiones del playtest §6): único entre plazas y pueblos, lo cambia el Gobernador de la madre; vacío en un motor anterior (se muestra el tipo). */
  nombre?: string;
  nodoId?: string;
  posicion: Point;
  /** Lo que guarda su almacén local (entre todo): en una aldea, lo de su cultivo y, la ganadera (motor 3d05872), ganado, carne y leche; en un extractor, su recurso (`recurso` vacío si no se sabe). */
  almacen: Record<string, number>;
  capacidad: number;
  carroId?: string;
  guarnicionId?: string;
  /** Cuándo vuelve el siguiente minero o granjero de la guarnición mermada; ausente con la guarnición completa. */
  guarnicionReponeEn?: number;
  batallaId?: string;
  /** El nivel del pueblo (1 a 3): el de la aldea y, desde el motor c1ad93d, también el de la Cantera o la mina. */
  nivelAldea?: number;
  /** Fertilidad del punto de la aldea (1 = 1,0). */
  fertilidad?: number;
  rebano?: { especie: string; cabezas: number };
  /** Lo que rinde por minuto, por recurso (motor 57940ef1, contrato 0.36.0): lo que dan sus edificios aunque el almacén esté lleno; en la ganadera, la leche y, de la
   * piel y la carne, la media de lo que crece el rebaño. Ausente si no llega (un pueblo ajeno o un motor anterior). */
  produccion?: Record<string, number>;
  /** El cultivo de la aldea (tanda 69 §12): `trigo`, `vid`, `oliva`, `cebada`, `sesamo` o, la ganadera (motor 3d05872), `ganado`. Se elige al marcarla y no cambia; ausente en un extractor. */
  cultivo?: string;
  /** Escuadrones de jugadores en su guarnición (de todos los héroes). */
  guarnicionJugadoresIds?: string[];
  /** Liderazgo que puede dejar cada héroe en su guarnición: 30 en nivel 1 y 15 más por nivel del pueblo (la aldea o, desde el motor c1ad93d, el extractor). */
  cupoGuarnicionPorHeroe?: number;
  /** Saqueado: hasta entonces ni vigila ni sujeta la frontera. */
  sinSujetarHasta?: number;
  /** Su resistencia u ocupación rebelde, a la vista de todos. */
  incidente?: IncidenteDeEstructura;
}

/** Una obra de mapa (§14): la de un pueblo o una aldea (pendiente de materiales o levantándose), la subida de nivel de una aldea, o una avanzada. */
export interface ObraDeMapa {
  id: string;
  madreId: string;
  propia: boolean;
  tipo: 'pueblo' | 'avanzada' | 'mejoraAvanzada' | 'reparacion' | 'aldea' | 'mejoraAldea';
  posicion: Point;
  nodoId?: string;
  /** La aldea que sube de nivel, o la avanzada que se mejora o repara. */
  destinoId?: string;
  requerido: Record<string, number>;
  entregado: Record<string, number>;
  /** Presente cuando ya arrancó (todo entregado). */
  terminaEn?: number;
  /** La aldea que se levanta: su cultivo (motor contrato 0.53.0); ausente con un motor de antes. */
  cultivo?: string;
}

/** Un alijo de exploración a la vista que aún no abriste (Doc 1.9b): trae una sola cosa (oro, madera, piedra o trigo) y va al carro de tu columna. */
export interface Alijo {
  id: string;
  posicion: Point;
  /** Vacío en un alijo de monedas. */
  recurso: string;
  cantidad: number;
  /** Las monedas que da al héroe que lo abre (el alijo de 1 de trigo del mundo); 0 si da un recurso. */
  monedas: number;
}

export type AtributoHeroe = 'fuerza' | 'destreza' | 'armadura' | 'vitalidad';
/** Los siete huecos del equipo (Objetos_Del_Heroe §3.2; la montura desde el motor 457c278). El arma está siempre puesta. */
export type SlotEquipo = 'arma' | 'casco' | 'torso' | 'guantes' | 'pantalones' | 'botas' | 'montura';

/** Una pieza (`ItemInstancia`, Heroe_Y_Tropa §4.5): de la mochila, del almacén de objetos o puesta. */
export interface ItemInstancia {
  /** El id de su ficha en `OBJETOS`. */
  itemDefinitionId: string;
  tipo: 'arma' | 'armadura' | 'montura' | 'material' | 'consumible' | 'vale';
  /** Lo apilable va junto en una sola casilla. */
  cantidad: number;
  /** Solo una pieza forjada (`obj-N`); la de tienda o de botín es la ficha al 100 %. */
  itemInstanceId?: string;
  /** Las cifras de una forjada, ya por su calidad: `fuerza`…, `danoPerforante`…, `penetracion…`, `defensa…` y `salud`. */
  estadisticas?: { nombre: string; valor: number }[];
  /** El de su ficha. */
  precio: number;
  /** El número fijo de su casilla (de 0 a la capacidad menos 1), el que llevan las órdenes; una pieza puesta lleva 0, que no significa nada. */
  casillaInventario: number;
}

/** Una escuadra de tu héroe (backend `Escuadron`, Doc 5.16.2). Como mucho una por `tropaId`; persiste a 0 y se
 * repone reclutando. */
export interface Escuadron {
  id: string;
  nombre: string;
  heroeId: string;
  tropaId: string;
  origen: 'pesants' | 'artesanos' | 'nobleza';
  cantidad: number;
  nivel: number;
  experiencia: number;
  /** 0-100, por raciones (Doc 5.4). */
  moral: number;
  /** Sin comida, cuándo se queda sin moral y empieza a desertar. */
  desertaEn?: number;
  /** Dónde está: en el campamento de tu residencia, en una columna o escoltando una caravana. */
  /** `pueblo`: en la guarnición de un pueblo o una aldea (`guarnecerPueblo`), fuera de su campamento y de su columna. */
  /** `avanzada`: en la guarnición de una avanzada de la plaza madre donde resides (`guarnecerAvanzada`), dentro de tu cupo de Liderazgo. */
  /** `plaza`: dejada de visita en la guarnición de una plaza de tu Facción donde no resides (motor 7a6a0c48): fuera de tu columna, se recoge desde dentro. */
  contenedor: { tipo: 'campamento' } | { tipo: 'ejercito'; ejercitoId: string } | { tipo: 'escolta'; caravanaId: string } | { tipo: 'pueblo'; puebloId: string } | { tipo: 'plaza'; asentamientoId: string } | { tipo: 'avanzada'; avanzadaId: string } | { tipo: 'cerco'; cercoId: string } | { tipo: 'fuera' };
  /** En la guarnición de tu residencia (`asignarGuarnicion`). Solo con `contenedor: campamento`. */
  enGuarnicion: boolean;
  /** Progresión táctica de Conquest: el backend la guarda sin interpretarla. */
  habilidadesDesbloqueadas: string[];
  formacionesDesbloqueadas: number[];
  formacionSeleccionada: number;
  /** La familia de formación elegida, por su id de `FORMACIONES` (`elegirFormacion`, Heroe_Y_Tropa §10.4); vacía, la de reposo. */
  formacion: string;
  /** Peticiones_Playtest §4: lo que cuesta reponerla a distancia (`reponerCedida`), solo en una cedida a la que le faltan soldados y que se puede reponer. */
  precioReponer?: Record<string, number>;
  /** Reservada para una batalla de Unity: no se le cambia la formación (el ticket ya congeló la suya). */
  enBatalla: boolean;
  /** Lo que cuesta en Liderazgo, calculado por el servidor: con esto se sabe si un loadout cabe antes de guardarlo. */
  costeLiderazgo: number;
}

/** Una selección de escuadras guardada (Doc 5.16.5). El `activo` es el que defiende tu residencia mientras estás
 * dentro (Doc 5.12.4); solo hay uno. */
export interface Loadout {
  id: string;
  displayName: string;
  squadIds: string[];
  activo: boolean;
  /** Liderazgo que suman sus escuadras, calculado por el servidor. */
  liderazgoTotal: number;
}

/** Tu héroe, completo (`HeroeProyectado` del backend, doc 02 §4.1). */
export interface HeroeProyectado {
  id: string;
  jugadorId: string | null;
  controlador: 'humano' | 'bot';
  displayName: string;
  classDefinitionId: string;
  genero: 'masculino' | 'femenino';
  avatar: ParamsCrearHeroe['avatar'];
  liderazgoBase: number;
  ubicacion:
    | { tipo: 'asentamiento'; asentamientoId: string }
    | { tipo: 'columna'; ejercitoId: string }
    | { tipo: 'mercenarios'; campamentoId: string }
    /** Dentro de un pueblo o una aldea (`entrarEnPueblo`), con su columna entera fuera del mapa. */
    | { tipo: 'pueblo'; puebloId: string }
    /** Dentro de una avanzada (`entrarEnAvanzada`). */
    | { tipo: 'avanzada'; avanzadaId: string }
    /** Dentro del campamento de un cerco (`entrarEnCerco`). */
    | { tipo: 'cerco'; cercoId: string }
    /** Dentro de una caravana como escolta de mercenarios: sin posición propia, la de la caravana. */
    | { tipo: 'caravana'; caravanaId: string }
    | { tipo: 'desconectado'; punto: Point };
  /** Lo que guarda en su campamento de residencia (Doc 2.5). */
  almacenPersonal?: Record<string, number>;
  /** Tope del almacén personal (DERIVADO por el backend desde 2026-10-07). */
  capacidadAlmacenPersonal?: number;
  /** El carro que el héroe trae consigo dentro de su residencia (`Heroe.fuera_carro` del motor): entrar no lo vacía; `vaciarCarro` lo pasa al
   * almacén personal y al salir va con él. */
  carro?: Record<string, number>;
  /** Víveres (backend 2026-10-08, Doc 5.13): el trigo que come tu columna. Siempre contigo, hasta `LOGISTICA.capacidadViveresPorHeroe`; ausente = 0. */
  viveres?: number;
  /** TODAS tus escuadras, estén donde estén (`contenedor`). */
  escuadrones: Escuadron[];
  nivel: number;
  /** Lo que le FALTA para el nivel siguiente, en unidades (motor c82d6ed; la curva, en `PROGRESION_HEROE`: `ui/progresionHeroe.ts`). */
  experienciaHaciaSiguienteNivel: number;
  puntosDeAtributoSinGastar: number;
  /** La base de la clase (la del arma puesta) más lo repartido (motor c82d6ed, D16); lo que da el equipo lo suma Conquest. */
  atributosBase: Record<AtributoHeroe, number>;
  loadouts: Loadout[];
  /** La mochila (`OBJETOS.casillasMochila`, 72 casillas). */
  inventario: ItemInstancia[];
  /** El almacén de objetos de su residencia (`OBJETOS.casillasAlmacen`, 144 casillas; D22). */
  almacenObjetos: ItemInstancia[];
  equipamiento: Record<SlotEquipo, ItemInstancia | null>;
  /** Las monedas del héroe (tanda 69): un solo saldo, aparte del oro de las plazas (100 monedas valen 1 de oro en los precios que admiten las dos).
   * Se ganan combatiendo y pagan contratos de mercenario. */
  monedas: number;
  /** Cupo de guarnición que te da tu residencia, en Liderazgo (0 si no resides en ninguna). */
  cupoGuarnicion: number;
  /** Liderazgo de tus escuadras en guarnición: lo libre es `cupoGuarnicion - guarnicionOcupada` (puede ser negativo
   * si el cupo bajó, porque lo asignado se queda). */
  guarnicionOcupada: number;
  /** Herido hasta este instante de mundo (Doc 5.16.4): 2 minutos tras perder una batalla. Mientras dura no ataca, no
   * persigue y sus escuadras no combaten. Vencido o ausente = sano. */
  heridoHasta?: number;
  /** La medalla del héroe que lleva: el tanto por ciento de más en la experiencia de cada batalla y hasta cuándo, si no deja de jugar. */
  medalla?: { pct: number; hasta: number };
  /** Las medallas del héroe que se ha llevado hoy de los tablones. */
  medallasDeEncargosHoy?: number;
  /** Los encargos cumplidos hoy que le han dado Participación. */
  encargosConParticipacionHoy?: number;
  /** Su Participación de esta semana, por de dónde sale; `sinHeroeHoy` y `guarnicionAlDia`, lo de hoy. Solo en el héroe propio. */
  semana?: Record<'encargos' | 'batallas' | 'guarnicion' | 'sinHeroe' | 'sinHeroeHoy' | 'guarnicionAlDia', number>;
  /** Su Séquito (entrada 82): los contratos personales que paga y los permanentes cedidos, en su orden de prioridad. Solo en el héroe propio. */
  sequito?: ContratoMercenario[];
  /** Las piezas prestadas que no cupieron en su mochila al volver: se recogen con `recogerDeLaConsigna` (la casilla es el índice). Solo en el héroe propio. */
  consigna?: ItemInstancia[];
  /** Las piezas de 1 entre 3 que tiene por elegir tras un contrato completado (sobreviven al contrato). */
  eleccionesPieza?: EleccionPieza[];
  /** Su Mando: la XP, el nivel (1 a 50) y las plazas del Séquito que abre. */
  mando?: { xp: number; nivel: number; plazas: number };
  /** Su lealtad con cada mercenario del Séquito (0 a 100) y el descuento que da en el contrato personal. */
  lealtades?: { mercenarioId: string; valor: number; descuentoPct: number }[];
  /** Las cesiones que le proponen (el Rey o el Embajador le ceden un permanente). */
  cesiones?: PropuestaCesion[];
  /** Mercenario: `temporal` o `permanente` mientras tiene contrato. */
  contratado?: string;
  /** Dónde reside (`Heroe.residencia_id`): la plaza (`as-N`) o el campamento de mercenarios (`camp-N`). Ausente si no reside en ninguno. */
  residenciaId?: string;
  /** Las Facciones en las que ha pedido entrar y aún no han contestado. */
  solicitudesFaccionIds?: string[];
  /** Campamentos de bandidos que ha destruido (`bandidos_destruidos_en_ms`: los instantes, en ms de época). */
  bandidosDestruidos?: number[];
  /** Alijos que ha abierto (los ids del artefacto). */
  alijosAbiertos?: string[];
  /** Desde cuándo puede volver a usar `volverABase` (instante del servidor); ausente = ya puede. Solo en el héroe propio. */
  volverABaseDesde?: number;
  /** Las caravanas de su columna que un cargo de su plaza de origen ha llamado a casa y esperan su respuesta como Líder (motor 0.99): sin respuesta, se entregan. */
  llamadasCaravana?: { caravanaId: string; llamadaPor: string; venceEn: number }[];
  /** «¿Te mudas a la plaza nueva?» de una fundación de su columna, si reside en una plaza (motor 0.99): sin respuesta, no se muda. */
  mudanzaAlFundar?: { ejercitoId: string; punto: Point; venceEn: number; yaContestado?: boolean };
  /** La foto que se llevó de su plaza al salir al mundo (`plazas_recordadas`, Niebla_De_Guerra §4.5): el almacén, las obras y la guarnición. */
  plazasRecordadas?: PlazaRecordada[];
  /** La guía de quien llega: el capítulo que le toca, el camino elegido en «Elige casa» (fijo al entrar en una Facción o fundarla) y los saltados. Solo en el héroe propio. */
  capitulo?: number;
  rama?: RamaDeLaGuia;
  ramaFija?: boolean;
  capitulosSaltados?: number[];
  /** Ha salido de una Facción: hasta entonces no entra en otra. Solo en el héroe propio. */
  faccionLibreEn?: number;
}
export type RamaDeLaGuia = 'unirse' | 'fundar';

/** Lo que el héroe recuerda del interior de una plaza al salir de ella (`InteriorRecordado`). */
interface PlazaRecordada {
  asentamientoId: string;
  vistoEn: number;
  almacen: Record<string, number>;
  /** Edificios que no estaban activos: en cola o en obra. */
  obras: number;
  /** Escuadras en su guarnición. */
  guarnicion: number;
}

/** Un héroe ajeno que se ve (Doc 5.16.7): solo su parte pública. */
/** El héroe que no es tuyo. Del de otra Facción (o sin ella) llegan 0 o ausentes su nivel, su herida, `contratado`, su ficha y la cantidad y el nivel de
 * cada escuadra (contrato 0.70.0): se saben con el informe de su columna (`HeroeInspeccionado`). */
export interface HeroePublico {
  heroeId: string;
  displayName: string;
  classDefinitionId: string;
  nivel: number;
  /** Solo mientras está herido (Doc 5.16.4). */
  heridoHasta?: number;
  /** Las que lleva en su columna; las del campamento no se ven. */
  escuadrasQueLleva: { tropaId: string; cantidad: number; nivel: number }[];
  /** `itemDefinitionId` de lo que lleva puesto en cada hueco. */
  equipamiento: Record<SlotEquipo, string | null>;
  /** Mercenario: `temporal` o `permanente` mientras tiene contrato. */
  contratado?: string;
  /** Mercenario: su ficha reducida (rango, renombre y el grado de cada medalla). */
  fichaMercenario?: FichaMercenario;
}

// ── Mercenarios por contrato (motor 7aa44b9, Mercenarios_Por_Contrato) ──

/** A qué apunta un contrato o una orden: el caso del `oneof ObjetivoMercenario` (`asentamientoId`, `caravanaId`…). */
export interface ObjetivoMercenario { campo: string; id?: string }

export interface OrdenMercenario {
  /** guardar | atacar | unirse */
  tipo: string;
  objetivo?: ObjetivoMercenario;
  dadaPorId: string;
  /** El cargo con que se dio (`rey`, `general@as-3`…); ausente en la orden inicial, que no tiene rango. */
  puesto?: string;
  dadaEn?: number;
  venceEn?: number;
  unido: boolean;
}

export interface EleccionPieza {
  mercenarioId: string;
  venceEn: number;
  /** Del hueco que va peor al que va mejor. */
  candidatas: { hueco: SlotEquipo; pieza: ItemInstancia }[];
}

export interface ContratoMercenario {
  mercenarioId: string;
  faccionId: string;
  /** La plaza que lo firmó con un cargo local; ausente si lo firmó el Rey o el Embajador. */
  asentamientoId?: string;
  /** defender | escoltar | atacar | acompanar | permanente */
  trabajo: string;
  objetivo?: ObjetivoMercenario;
  /** Ausente en el permanente. */
  plazoDias?: number;
  firmadoPorId: string;
  puestoFirma: string;
  firmadoEn?: number;
  venceEn?: number;
  campamentoBaseId: string;
  orden?: OrdenMercenario;
  /** El contrato ya acabó y espera a que acabe su batalla: plazo | despido | plaza_perdida | sin_ciudadanos | faccion_perdida. */
  finAplazado?: string;
  /** Venció su contrato personal y sigue en el Séquito hasta este instante: su comandante aún puede renovarlo. */
  retenidoHasta?: number;
  /** Renombre ganado con este contrato y aún sin apuntar. */
  renombre: number;
  /** El comandante de su Séquito (entrada 82): quien lo paga o, en un permanente, a quien está cedido. */
  comandanteId?: string;
  /** Su propuesta de cesión abierta (o aceptada, esperando a que acabe su batalla). */
  cesion?: PropuestaCesion;
  /** Un cedido cuya cesión acaba y espera a que acabe su batalla. */
  devolucionAplazada?: boolean;
  /** El plazo con que se renueva solo al vencer el contrato personal; ausente: apagada. */
  renovacionAutomaticaDias?: number;
  /** Premios de tropa sin gastar y las tropas entre las que se pueden elegir hoy (solo en el Séquito y en los contratos de plaza). */
  premios?: number;
  tropasDePremio?: string[];
  /** Juramentado: el contrato personal no vence nunca. */
  juramentado?: boolean;
  /** Solo en el Séquito: la convocatoria en la que va ahora y si se le puede añadir a la que prepara su comandante. */
  convocatoriaId?: string;
  disponibleParaEjercito?: boolean;
  /** Puntos de atributo ganados a su servicio que quien lo manda aún no ha repartido. */
  puntosPorRepartir?: number;
  /** Solo en `Heroe.sequito`: su rango, renombre y medallas, y su nivel, esté o no a la vista. */
  ficha?: FichaMercenario;
  nivel?: number;
  /** Solo en el Séquito y sin juramentar: lo que cuesta hoy en monedas renovarlo por cada plazo y juramentarlo (el plazo del juramento), con su descuento de lealtad. */
  tarifas?: { plazoDias: number; monedas: number }[];
  /** Solo en `Heroe.sequito`, y solo si alguna de sus escuadras se puede reponer ahora (juntos en tu residencia): lo que cuesta en monedas reponerlas todas. */
  precioReponerTodo?: number;
  /** Solo en `Heroe.sequito`, para su comandante: lo que lleva puesto, lo fijado, sus escuadras, su Liderazgo y dónde está. */
  equipamiento?: Record<SlotEquipo, ItemInstancia | null>;
  equipoFijado?: { hueco: SlotEquipo }[];
  loadoutFijadoId?: string;
  escuadras?: EscuadraDelSequito[];
  liderazgo?: number;
  ubicacion?: HeroeProyectado['ubicacion'];
}

/** Una escuadra de un mercenario del Séquito, la que su comandante puede meter en su loadout. */
/** `unidades`: los soldados de la escuadra completa; `precioReponer`, solo si se puede reponer ahora, lo que cuesta en monedas completarla. */
export interface EscuadraDelSequito { id: string; tropaId: string; cantidad: number; unidades: number; precioReponer?: number; nivel: number; liderazgo: number; enLoadoutActivo: boolean }

/** Una propuesta de cesión de un permanente (Mercenarios_Por_Contrato §6.7). */
export interface PropuestaCesion { mercenarioId: string; comandanteId: string; propuestaPorId: string; venceEn?: number; aceptada: boolean }

interface MedallaMercenario { id: string; grado: number; cuenta: number; siguienteUmbral?: number }

export interface FichaMercenario {
  rango: number;
  rangoId: string;
  renombre: number;
  renombreSiguienteRango?: number;
  medallas: MedallaMercenario[];
  historial?: { firmados: number; terminados: number; despidos: number; buenas: number; malas: number };
  /** Escuadras de premio de rango sin reclamar. */
  premios: number;
}

/** Un mercenario en el tablón de su campamento. `tarifas` en oro (unidades) y en monedas del héroe (tanda 69); `plazoDias` ausente = el permanente. */
export interface OfertaMercenario {
  heroeId: string;
  desde?: number;
  /** El nivel del héroe (contrato 0.71.0): el héroe público de uno sin Facción ya no lo trae. */
  nivel: number;
  ficha?: FichaMercenario;
  tropa: { tropaId: string; cantidad: number; nivel: number }[];
  heridoHasta?: number;
  tarifas: { plazoDias?: number; oro: number; monedas: number }[];
  /** El campamento donde se ofrece (tanda 69): en el tablón de la región de una plaza vienen los de varios. */
  campamentoId?: string;
  /** Lo que lleva puesto, por el id de cada pieza (contrato 0.42.0): lo mismo que es público en su héroe. */
  equipamiento?: Record<SlotEquipo, string | null>;
}

// --- Anexión con aceptación (backend 2026-10-06, Doc 2.6) ---

/** Una propuesta de anexión vigente que ofrece o recibe tu Facción: la absorbida desaparece al aceptarla su Rey. Caduca en `expiraEn`. */
export interface PropuestaAnexion {
  id: string;
  absorbenteId: string;
  absorbidaId: string;
  /** El Rey o Embajador de la absorbente que la hizo. */
  propuestaPor: string;
  creadaEn: number;
  expiraEn: number;
}

// --- Alianza y vasallaje con aceptación (backend 2026-10-09, Doc 2.3 y 2.4) ---

/** Una propuesta de alianza, vasallaje o acuerdo comercial vigente que hace o recibe tu Facción: nace si la acepta el Rey de B. En vasallaje A es la señora. Caduca en `expiraEn`. */
export interface PropuestaRelacion {
  id: string;
  tipo: 'alianza' | 'vasallaje' | 'comercio';
  faccionAId: string;
  faccionBId: string;
  /** Solo en vasallaje: lo que pagaría B a A. */
  tributo?: { recurso: string; cantidadPorMinuto: number };
  /** El Rey o Embajador de A que la hizo. */
  propuestaPor: string;
  creadaEn: number;
  expiraEn: number;
}

// --- Fusión con aceptación (backend 2026-10-06, Doc 2.6) ---

/** Una propuesta de fusión vigente que hace o recibe tu Facción: al aceptarla el Rey de B, las dos desaparecen y nace una nueva. Caduca en `expiraEn`. */
export interface PropuestaFusion {
  id: string;
  /** Quien propone (su Rey). */
  faccionAId: string;
  /** Quien contesta (su Rey). */
  faccionBId: string;
  nuevoNombre: string;
  /** Rey de la Facción nueva: el Rey de A o el de B. */
  nuevoReyId: string;
  propuestaPor: string;
  creadaEn: number;
  expiraEn: number;
}

// --- Intel de las tabernas (backend 2026-10-05, Doc 5.12.10) ---

/** Una Mirada de tu Facción: un ojo prestado sobre un punto del mapa. Abierta hasta `expiraEn`; la zona sigue vedada hasta `libreEn`. */
export interface MiradaIntel {
  id: string;
  faccionId: string;
  /** La taberna donde se compró: un asentamiento o un campamento de mercenarios. */
  origenId: string;
  centro: Point;
  radio: number;
  compradaEn: number;
  expiraEn: number;
  libreEn: number;
}

/** Un edificio tal como lo cuenta un Informe: sin colas ni trabajadores. `posicion` es local al asentamiento. */
interface EdificioInforme {
  tipo: string;
  posicion: Point;
  estado: 'en_cola' | 'en_construccion' | 'activo';
  nivelInterno?: number;
  ambito?: 'asentamiento' | 'mapa';
}

/** El Informe de una plaza ajena: la foto, con su fecha, de su layout y su defensa al comprarlo. Nunca el almacén. */
export interface InformePlaza {
  asentamientoId: string;
  faccionId: string;
  nombre?: string;
  nivel: number;
  conocidoEn: number;
  edificios: EdificioInforme[];
  /** `avance`: cuántas celdas hay en pie. */
  recintos: { nivel: number; celdas: CeldaMuro[]; avance: number }[];
  guarnicion: { tropaId: string; cantidad: number; heroeId: string }[];
  heroesIds: string[];
}

/** Lo que cuesta la intel (`INTEL` del backend), para cotizar antes de comprar. */
export interface TarifasIntel {
  mirada: { radio: number; duracionMinutos: number; oroBase: number; oroPorUnidad: number; cooldownMinutos: number };
  informe: { oroPorNivel: number; cooldownMinutos: number };
  /** Miradas abiertas a la vez por taberna: por nivel interno de la de plaza (índice 0 = nivel 1) y la fija de un campamento. */
  cupoMiradas: { porNivelDeTaberna: number[]; campamento: number };
  /** El informe de región (tanda 69, `INTEL.region`): oro fijo, enfriamiento por región y tipo, y lo que dura a la vista el de órdenes. */
  region: { oro: number; cooldownMinutos: number; caducidadMinutos: number };
  /** Los rumores (contrato 0.21.0, `INTEL.rumores`): el de las vetas de estaño, su precio y el radio que deja explorado alrededor de cada una. */
  rumores?: { vetasEstano: { oro: number; radio: number } };
}

/** Dónde se compra: la taberna de una plaza propia o la de un campamento de mercenarios. */
export type OrigenDeIntel = { tipo: 'asentamiento' | 'campamento'; id: string };

/** La planta de un campamento de mercenarios (backend D73, `EscenaCampamento`): coordenadas locales con el origen en el centro de la taberna,
 * `y` hacia abajo; una celda (col, row) ocupa de (col, row) a (col + 1, row + 1) por `unidadesPorCelda`. Solo viaja estando dentro. */
export interface EscenaCampamento {
  campamentoId: string;
  origen: number;
  layoutVersion: number;
  unidadesPorCelda: number;
  /** `posicion` es el centro de la huella, en unidades; `ancho` y `alto` van en celdas. */
  edificios: { edificioId: string; tipo: string; posicion: Point; ancho: number; alto: number }[];
  /** Calles en celdas: esquina superior izquierda y tamaño. */
  calles: { col: number; row: number; ancho: number; alto: number }[];
  /** Caminos de fuera, en celdas como las calles. */
  caminos: { col: number; row: number; ancho: number; alto: number }[];
  /** Radio del disco del trazado (`radio_ul`), en unidades locales; 0 si no viene. */
  radio: number;
  /** La empalizada decorativa; `puerta` es por donde se entra y se sale. */
  empalizada: { col: number; row: number; clase: 'muro' | 'puerta' }[];
}

/** El estilo de época de una plaza (motor 810cbf1, `EstiloEpoca`): `era` de 1 a 5 (el orden de la Era) y `grado` de 1 a 3; la Era I, (1, 3). */
export interface EstiloEpoca {
  era: number;
  grado: number;
}

/** La planta de un pueblo extractor o de una aldea (motor `urbanismo::planta_de_pueblo`; solo viaja estando dentro): coordenadas locales con el origen
 * en su ancla (la cantera, la mina o la granja), `y` hacia abajo, todo en unidades locales. */
export interface EscenaPueblo {
  puebloId: string;
  /** El extractor (cantera, mina, minaCobre, minaEstano, minaHierro) o `aldeaAgricola`. */
  tipo: string;
  /** El nivel de su plaza madre (el estilo de sus casas, hasta el 3); ausente si no viene. */
  nivelMadre?: number;
  unidadesPorCelda: number;
  /** Radio del disco de la planta; 0 si no viene. */
  radio: number;
  /** `posicion` es el centro de la huella; `ancho` y `alto`, sus lados. La primera pieza es el ancla. */
  edificios: { edificioId: string; tipo: string; posicion: Point; ancho: number; alto: number }[];
  calles: RectanguloLocal[];
  caminos: RectanguloLocal[];
  /** El cultivo de la aldea (tanda 69): `trigo`, `vid`, `oliva`, `cebada`, `sesamo` o `ganado` (la ganadera, motor 3d05872); ausente en un extractor. */
  cultivo?: string;
  /** El estilo de época de su plaza madre (motor 810cbf1, `Pueblo.estilo_epoca_madre`), con la planta. */
  estiloEpocaMadre?: EstiloEpoca;
}

/** Un evento de dominio del backend tal como lo sirve `GET .../eventos`. */
export interface EventoDominio {
  codigo: string;
  mensaje: string;
  version: number;
  asentamientoId?: string;
  /** Los héroes que nombra el hecho (los de la columna que combate, por ejemplo). */
  heroesIds?: string[];
  /** Fecha de mundo del evento (ISO). */
  momento?: string;
  payload?: unknown;
  /** Pasó mientras el héroe estaba fuera: llega al volver. */
  enTuAusencia?: true;
}


/** Un ejército EN PREPARACIÓN dentro de una plaza o de un campamento (backend 2026-10-08, Doc 5.14.5): visible para los de su Facción que están en ese lugar. */
export interface Convocatoria {
  id: string;
  lugar: { tipo: 'asentamiento' | 'campamento'; id: string };
  liderId: string;
  politicaDeUnion: 'aceptar' | 'preguntar';
  creadaEn: number;
  /** Solo los que siguen dentro, el Líder primero. */
  integrantes: { heroeId: string; unidoEn: number; escuadronIds: string[]; /** La tropa de cada escuadra, en el orden de `escuadronIds` ('' si ya no existe). */ tropaIds: string[]; tropas: { escuadronId: string; tropaId: string; nombre: string; nivel: number; moral: number; cantidad: number }[]; carga: Record<string, number> }[];
  /** El Líder las ve todas; cada solicitante, la suya. Las caducadas no se barren solas: se filtran por `expiraEn`. */
  peticiones: { heroeId: string; pedidoEn: number; expiraEn: number; escuadronIds: string[]; tropaIds: string[]; carga: Record<string, number> }[];
  soyLider: boolean;
  soyIntegrante: boolean;
}

// --- Tecnología y Aedas (backend Doc 6) ---

/** Ids de Era y de tecnología tal como viajan; sus nombres, Eras y tarifas están en el balance (`catalogoDeTecnologia` de `apiCliente.ts`). */
type EraId = string;
type TecnologiaId = string;

/** Una condición del hito de la Facción (Doc 6.3): `edificio` activo en cualquier plaza propia (`nivelInterno` es un mínimo). */
export type CondicionHito =
  | { tipo: 'edificio'; edificio: string; nivelInterno?: number }
  | { tipo: 'tecnologia'; id: TecnologiaId }
  | { tipo: 'recursoEnCapital'; recurso: string }
  | { tipo: 'capitalEnNivel'; nivel: number; conEdificio: string }
  | { tipo: 'yacimientoEnTerritorio'; recurso: string }
  // las seis de las Eras IV y V (motor c82d6ed, Tecnologia_Aedas §3.1)
  | { tipo: 'escuadrasVivas'; cantidad: number }
  | { tipo: 'heroesEnFaccion'; cantidad: number }
  | { tipo: 'plazaEnNivel'; nivel: number }
  | { tipo: 'nivelFaccion'; nivel: number }
  | { tipo: 'columnasEnMarcha'; cantidad: number }
  | { tipo: 'edificioEnPlazaDeNivel'; edificio: string; nivelInterno?: number; nivelPlaza: number };

/** Lo que sabe el jugador de la tecnología del mundo (`proyeccion.tecnologia`, Doc 6.3-6.4). */
export interface TecnologiaJugador {
  era: EraId;
  eraDesde: number;
  /** Logros cumplidos, por orden: qué ha pasado en el mundo (`contador` llegó a `umbral`) y cuándo. No dicen qué tecnología abren. */
  logros: { contador: string; umbral: number; en: number }[];
  /** Lo que lleva cada contador de logro del servidor (`extraido.estano`…), en la forma pública de `HEROE` desde el motor aa70ece6. */
  contadores?: Record<string, number>;
  /** Las ciudades activas con que se miden los logros de cada Era, en orden (0 mientras no se fijan), y cada parte de logro aún pendiente con su umbral de ahora. */
  ciudadesActivas?: number[];
  logrosPendientes?: { contador: string; umbral: number }[];
  /** `null` sin Facción. */
  propias: { aparecidas: TecnologiaId[]; adoptadas: TecnologiaId[]; reveladas?: TecnologiaId[] } | null;
  /** Lo que un Aeda le ha revelado y aún no le ha aparecido: quién la desbloqueó y el hito completo (sin progreso). */
  reveladas: { tecnologiaId: TecnologiaId; descubridorFaccionId: string; hito: CondicionHito[]; cumplidas: boolean[] }[];
  /** La Era de cada tecnología tuya (aparecida, adoptada o revelada). */
  eraDe?: Partial<Record<TecnologiaId, EraId>>;
  /** La plaza capital de tu Facción (donde el Rey adopta), o `null`. */
  capitalId?: string | null;
  /** Tecnologías cuya épica puede empezar ahora un Aeda residente tuyo. */
  epicasPosibles?: TecnologiaId[];
}

/** Un Aeda residente de una plaza propia, con su épica en curso si la hay (Doc 6.7). */
export interface AedaResidenteProyectado {
  id: string;
  nombre: string;
  asentamientoId: string;
  epica?: {
    tecnologiaId: TecnologiaId;
    nombre: string;
    /** Capítulo en curso (desde 0), cuántos hay, cómo se llama y cuántos hechos lleva de los que pide. */
    capitulo: number;
    capitulos: number;
    tituloCapitulo: string;
    hechos: number;
    hechosNecesarios: number;
    /** Instante de mundo del último hecho contado; el siguiente no cuenta hasta pasado el enfriamiento. */
    ultimoHechoEn?: number;
  };
}

/** Un Aeda itinerante a la vista; `enAsentamientoId` = la plaza en que está detenido, donde se le puede comprar. */
export interface AedaAvistado {
  id: string;
  posicion: Point;
  enAsentamientoId?: string;
  /** Aún anda el tramo visible de su plan: la vista lo recoloca en cada fotograma. */
  enMarcha?: true;
}
