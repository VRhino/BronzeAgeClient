// El mundo tal como lo entiende el cliente: lo monta `mundo/artefacto.ts` con lo que sirve el motor.

export interface Point {
  x: number;
  y: number;
}

export interface RioZona {
  id: string;
  puntos: Point[];
  terminaEnLago: boolean;
  navegable: boolean;
  /** Los vados del río (artefacto de mundo): por donde se cruza a pie. */
  vados?: Point[];
  /** Por punto, del artefacto (vacíos en artefactos antiguos): área drenada en hectáreas y ancho del cauce en u. */
  caudal?: number[];
  anchos?: number[];
  /** Orden de Strahler del tramo (0 si el artefacto no lo trae). */
  orden?: number;
}

/** Ancho del río (u) en su punto `i`: el del artefacto o, si no lo trae, el fijo de siempre. */
export const anchoDelRio = (r: Pick<RioZona, 'anchos' | 'navegable'>, i: number): number =>
  r.anchos?.length ? r.anchos[Math.min(i, r.anchos.length - 1)]! : r.navegable ? 3 : 1.5;

/** Ancho del río (u) junto a (x, y): el de su tramo más cercano, interpolado entre sus dos puntos. */
export function anchoJunto(r: Pick<RioZona, 'puntos' | 'anchos' | 'navegable'>, x: number, y: number): number {
  if (!r.anchos?.length) return anchoDelRio(r, 0);
  let mejor = Infinity, ancho = anchoDelRio(r, 0);
  for (let k = 0; k + 1 < r.puntos.length; k++) {
    const a = r.puntos[k]!, b = r.puntos[k + 1]!, dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)), d = (a.x + dx * t - x) ** 2 + (a.y + dy * t - y) ** 2;
    if (d < mejor) { mejor = d; ancho = anchoDelRio(r, k) + (anchoDelRio(r, k + 1) - anchoDelRio(r, k)) * t; }
  }
  return ancho;
}

export interface ZonaBosque {
  id: string;
  centro: Point;
  radio: number;
  densidad: number;
}

interface NodoRecurso {
  id: string;
  tipo: string;
  rareza: string;
  posicion: Point;
  cantidadInicial: number;
}

interface WorldConfig {
  ancho: number;
  alto: number;
  seed: number;
  region?: string;
}

export interface MapaGenerado {
  version: number;
  config: WorldConfig;
  bosques: ZonaBosque[];
  nodos: NodoRecurso[];
  /** Las parcelas de bosque del artefacto: el cupo de Leñeras (una por parcela; ocupada cuando un edificio la tiene en `fuenteId`). */
  parcelas?: { id: string; bosqueId: string; centro: Point; densidad: number }[];
  rios: RioZona[];
  /** Los campamentos de mercenarios del artefacto, en su orden (su índice N es el `camp-N` del motor) y en el centro de su planta. */
  campamentos?: { id: string; posicion: Point; origen: number }[];
  /** Los campamentos de bandidos con que nace el mundo (`bandidos_iniciales`): dónde están y su nivel. */
  bandidos?: { id: string; posicion: Point; nivel: number; vetaId?: string }[];
  /** Las capas raster del artefacto de mundo (contrato 06), en unidades estratégicas: con ellas no se recalcula nada. */
  rasters?: RastersDeMundo;
  /** Las regiones del relieve con su nombre (tanda 69): las de la capa `rasters.region`. */
  regiones?: { id: number; nombre: string }[];
}

/** Un raster del artefacto de mundo: `columnas × filas` celdas de `celda` unidades, por filas de norte a sur. */
export interface RasterU8 {
  columnas: number;
  filas: number;
  celda: number;
  datos: Uint8Array;
}

export interface RasterU16 {
  columnas: number;
  filas: number;
  celda: number;
  datos: Uint16Array;
}

export interface RastersDeMundo {
  /** `ClaseTerreno` de world.proto: 1 agua, 2 costa, 3 llano, 4 colina, 5 montaña, 6 cima. */
  terreno?: RasterU8;
  /** 0..65535 sobre el rango del generador. */
  altura?: RasterU16;
  densidadBosque?: RasterU8;
  /** 0..255 (255 = fertilidad 1): la que mira la aldea agrícola de trigo. */
  fertilidad?: RasterU8;
  /** Las de la vid y la oliva (tanda 69), igual que `fertilidad`: las que miran las aldeas de esos cultivos. */
  fertilidadVid?: RasterU8;
  fertilidadOliva?: RasterU8;
  /** Las de la cebada y el sésamo (motor b55e90f): la del trigo en la tierra húmeda (alta la cebada, baja el sésamo). */
  fertilidadCebada?: RasterU8;
  fertilidadSesamo?: RasterU8;
  /** El id de la región del relieve del generador en cada celda (`MapaGenerado.regiones`); 0 = ninguna. */
  region?: RasterU8;
}
