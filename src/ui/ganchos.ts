// GANCHOS de extensión de la interfaz: puntos donde un bloque de trabajo añade una pieza nueva SIN editar el resto de `main.ts`.
// Cada bloque tiene su «hueco» (separado por líneas en blanco) para que dos ramas que añaden a la vez no se pisen al fusionar.
// Para añadir una pieza: crea su módulo en `src/ui/`, impórtalo aquí y añade UNA entrada en TU hueco.
import type { ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, CampamentoMercenarios } from '../tiposDominio';
import type { ContextoGuia } from './guia';
import type { Estructura } from './incidentes';
import type { Ejecutar } from './panelCarro';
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

/** Las ventanas de la plaza, las del campamento de mercenarios (`fondo`, solo de él) y las de un pueblo o una avanzada (`carro`, solo de ellos); solo hay una abierta. */
export type VentanaPlaza = 'fondo' | 'tablon' | 'carro' | 'cerco' | 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'reclutamiento' | 'taberna' | 'mercado' | 'armeria' | 'ejercito' | 'aedas' | 'mercenarios' | 'base' | 'ciudad' | 'almacen' | 'comida' | 'mantenimiento' | 'orden';

/** Lo que recibe una ventana de la plaza al pintarse y cablearse. `cuerpo` es el contenedor donde se pinta; los listeners se cablean sobre él. */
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

/** Lo que recibe una ventana del campamento de mercenarios; su `asentamiento` es una plaza de mentira (`plazaDeCampamento`). */
export interface ContextoCampamento extends ContextoPlaza {
  campamento: CampamentoMercenarios;
  ejecutarConDatos: ContextoFicha['ejecutarConDatos'];
  hacer: ContextoGuia['hacer'];
}

/** Lo que recibe una ventana de un pueblo o una avanzada; su `asentamiento` es la plaza de la que son (de mentira, si no se conoce). En un pueblo `cargo` y `resideAqui` van vacíos: lo que manda
 * la plaza (el carro nuevo, las cabezas, dejar la obra) no se hace desde dentro. */
export interface ContextoFuera extends ContextoPlaza {
  lugar: Estructura;
}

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
