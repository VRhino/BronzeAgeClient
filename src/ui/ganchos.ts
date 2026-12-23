// GANCHOS de extensión de la interfaz: puntos donde un bloque de trabajo añade una pieza nueva SIN editar el resto de `main.ts`.
// Cada bloque tiene su «hueco» (separado por líneas en blanco) para que dos ramas que añaden a la vez no se pisen al fusionar.
// Para añadir una pieza: crea su módulo en `src/ui/`, impórtalo aquí y añade UNA entrada en TU hueco.
import { SUBPESTANA_TABLON } from './tablon';
import type { ProyeccionJugador } from '../apiCliente';
import type { Asentamiento } from '../tiposDominio';
import type { Ejecutar } from './panelCarro';
import { SUBPESTANA_INFORMACION } from './vistaCiudad';
import { SUBPESTANA_TRUEQUES } from './panelTrueques';
import { SUBPESTANA_REGION } from './tabernaRegion';
import { SUBPESTANA_MISIONES } from './misiones';
import { FICHA_AVANZADA, FICHA_OBRA, FICHA_PUEBLO, pueblosYObrasBajoElClic } from './pueblos';
import { ajenosBajoElClic } from './interaccionAjena';
import { FICHA_COLUMNA_AJENA, FICHA_EJERCITO } from './fichaColumna';
import { FICHA_CARAVANA_AJENA, FICHA_CARAVANA_PROPIA, caravanasPropiasBajoElClic } from './fichaCaravana';
import { FICHA_CERCO, cercosBajoElClic } from './cercoMundo';
import { FICHA_BATALLA, FICHA_FORMACION } from './panelBatalla';
import { FICHA_AEDA, aedasBajoElClic } from './aedas';
import type { VentanaPuerta } from './accionesPuerta';

type Escapar = (valor: string) => string;

// ---------------------------------------------------------------- Plaza (columna derecha, por edificio)

/** Las ventanas de la plaza; solo hay una abierta. */
export type VentanaPlaza = 'cerco' | 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'reclutamiento' | 'taberna' | 'mercado' | 'armeria' | 'ejercito' | 'aedas' | 'mercenarios' | 'base' | 'ciudad' | 'informacion' | 'almacen' | 'comida' | 'mantenimiento' | 'orden';

/** Lo que recibe una subpestaña de la plaza al pintarse y cablearse. `cuerpo` es el contenedor donde se pinta; los listeners se cablean sobre él. */
export interface ContextoPlaza {
  proyeccion: ProyeccionJugador;
  asentamiento: Asentamiento;
  cuerpo: HTMLElement;
  /** Manda un comando y refresca; devuelve `null` si salió bien o el mensaje de error (mismo contrato que `Ejecutar`). */
  ejecutar: Ejecutar;
  /** Repinta la columna (p. ej. al cambiar un borrador). */
  refrescar: () => void;
  /** Tu cargo de construcción en esta plaza, si lo tienes. */
  cargo: 'gobernador' | 'maestroObras' | null;
  /** ¿Resides en esta plaza? (lo que exige el backend a casi todo lo que se hace dentro). */
  resideAqui: boolean;
  escapar: Escapar;
  /** Abre otra ventana de la plaza (por una de sus partes), o ninguna. */
  ir: (ventana: VentanaPlaza | null, parte?: string) => void;
  /** Elige un edificio: la cámara va a él y sale su carta. */
  verEdificio: (id: string) => void;
  /** Abre el mapa centrado en ese punto. */
  verEnMapa: (punto: { x: number; y: number }) => void;
  /** Abre la ventana de salir al mundo. */
  salir: () => void;
  /** Abre Tu base por esa escuadra. */
  verTropa: (escuadraId: string) => void;
}

/** Una subpestaña de «Centro urbano» o de «Mercado». El HTML se repinta con el sondeo solo si cambió (`ui/repintado.ts`): que sea determinista. */
export interface SubpestanaPlaza {
  id: string;
  etiqueta: string;
  html: (c: ContextoPlaza) => string;
  cablear?: (c: ContextoPlaza) => void;
  /** Si se enseña la pestaña en esta plaza (ausente = siempre). */
  visible?: (c: ContextoPlaza) => boolean;
}

/** Ventanas que aún se pintan como las viejas subpestañas de Centro urbano. */
export const SUBPESTANAS_CENTRO_EXTRA: SubpestanaPlaza[] = [
  // --- hueco misiones (plaza › Centro urbano: las misiones de la plaza)
  SUBPESTANA_MISIONES,
  SUBPESTANA_TABLON,

  // --- el glosario, siempre la última
  SUBPESTANA_INFORMACION,
];

/** Subpestañas EXTRA de Mercado, después de Órdenes · Caravanas. */
export const SUBPESTANAS_MERCADO_EXTRA: SubpestanaPlaza[] = [
  // --- hueco bloque D1 (trueques)
  SUBPESTANA_TRUEQUES,

  // --- la taberna regional (tanda 69): las órdenes de la región, mientras hay un informe de órdenes vigente
  SUBPESTANA_REGION,

];

// ---------------------------------------------------------------- Mapa (panel de Selección)

/** Lo que recibe una ficha extra del mapa. */
export interface ContextoFicha {
  ejecutar: Ejecutar;
  /** Un aviso breve sobre el mapa. */
  aviso: (texto: string) => void;
  /** Como `ejecutar`, devolviendo también los `datos` del comando (p. ej. lo que se ve al inspeccionar). */
  ejecutarConDatos: (tipo: string, params: object) => Promise<{ error: string | null; datos?: unknown }>;
  /** Deja en la ficha por qué se rechazó una orden (`null`: lo quita). */
  fallo: (texto: string | null) => void;
  /** Repinta la ficha abierta (tras guardar algo que ella pinta). */
  repintar: () => void;
  /** Cierra la selección y repinta. */
  cerrar: () => void;
  escapar: Escapar;
  /** A qué distancia está tu columna de `punto` y, si no puedes atacarlo, por qué (vacío = puedes); `conSoldados`: pide tropa (asedios). */
  alcance: (punto: { x: number; y: number }, conSoldados?: boolean) => { distancia: number | null; impide: string };
  /** Abre en el mapa la ficha de esa batalla (el botón «Unirte a la batalla»). */
  verBatalla: (batallaId: string) => void;
}

/** Una ficha de selección del mapa para un tipo de cosa (columna ajena, caravana ajena…); las de plazas, bandidos, mercenarios y alijos están en `main.ts`. `buscar` la resuelve de la proyección (`undefined` = ya no existe: se cierra). */
export interface FichaMapaExtra {
  tipo: string;
  buscar: (p: ProyeccionJugador, id: string) => unknown;
  html: (p: ProyeccionJugador, objeto: never, c: ContextoFicha) => string;
  cablear?: (cont: HTMLElement, p: ProyeccionJugador, objeto: never, c: ContextoFicha) => void;
  /** Las ventanas que abren sus botones de la puerta (`ui/accionesPuerta.ts`), por id. */
  ventanas?: (p: ProyeccionJugador, objeto: never, c: ContextoFicha) => Record<string, () => VentanaPuerta>;
}

export const FICHAS_MAPA_EXTRA: FichaMapaExtra[] = [
  // --- hueco bloque C1 (columnas y caravanas ajenas, héroes ajenos)
  FICHA_BATALLA,
  FICHA_EJERCITO,
  FICHA_FORMACION,
  FICHA_COLUMNA_AJENA,
  FICHA_CARAVANA_AJENA,
  FICHA_CARAVANA_PROPIA,

  // --- hueco cercos (sus campamentos)
  FICHA_CERCO,

  // --- hueco pueblos (pueblos y obras de mapa)
  FICHA_PUEBLO,
  FICHA_AVANZADA,
  FICHA_OBRA,

  // --- hueco Aedas (los itinerantes que se ven)
  FICHA_AEDA,
];

/** Qué hay bajo un clic del mapa: lo que devuelven estos selectores entra con lo de `main.ts` (`objetosBajoElClic`), que lo ordena; con dos
 * o más, el jugador elige en una lista. `ir` = adónde marchar (opcional). */
export interface ObjetoBajoElClic {
  tipo: string;
  id: string;
  ir?: { tipo: 'punto'; punto: { x: number; y: number } } | { tipo: 'asentamiento'; id: string };
}
export const SELECTORES_MAPA_EXTRA: ((p: ProyeccionJugador, punto: { x: number; y: number }) => ObjetoBajoElClic[])[] = [
  // --- hueco bloque C1
  ajenosBajoElClic,
  caravanasPropiasBajoElClic,
  cercosBajoElClic,

  // --- hueco pueblos
  pueblosYObrasBajoElClic,

  // --- hueco Aedas
  aedasBajoElClic,
];
