// Dónde cabe una aldea agrícola (mecánica 50): el motor la acepta en tierra firme, dentro de la zona de la plaza y en la franja que le toca, a la separación (15 a una plaza, 7,5 a otro pueblo) de toda
// plaza y todo pueblo y con fertilidad de `fertilidadMinima` o más en ese punto (`pueblos.rs`, `sitio_de_aldea_sin_ruta`). Aquí se buscan esos
// puntos con la capa de fertilidad de su cultivo (`fertilidad` el trigo, `fertilidadVid` y `fertilidadOliva` la vid y el olivo: tanda 69;
// `fertilidadCebada` y `fertilidadSesamo` la cebada y el sésamo: motor b55e90f) del artefacto,
// para enseñarlos al elegir el sitio y al fundar. El camino hasta la plaza no se puede saber
// aquí (es el A* del motor): un punto válido puede salir rechazado por eso.
import type { MapaGenerado, Point, RasterU8 } from '../terreno';
import { distanciaASegmento } from '../terreno/rios';
import { dentroDe, type Contornos } from './fronteras';

/** El cultivo de una aldea (tanda 69, Economia_Construccion §14.0; la cebada y el sésamo desde el motor b55e90f; el ganado, la aldea ganadera,
 * desde el motor 3d05872): cada uno mira su capa de fertilidad, y el ganado la del trigo (pasta donde se daría el trigo). */
export type Cultivo = 'trigo' | 'vid' | 'oliva' | 'cebada' | 'sesamo' | 'ganado';

/** Todos, en el orden en que se ofrecen (el del motor: la ganadera, la última). */
const CULTIVOS_DE_ALDEA: readonly Cultivo[] = ['trigo', 'vid', 'oliva', 'cebada', 'sesamo', 'ganado'];

/** El cultivo cuya capa de fertilidad mira `c`: el suyo, salvo la ganadera, que mira la del trigo (`Geografia::fertilidad_en` con `Ganado`). */
export const capaDeCultivo = (c: Cultivo): Cultivo => (c === 'ganado' ? 'trigo' : c);

/** ¿Es el id de un cultivo de aldea? */
export const esCultivo = (x: unknown): x is Cultivo => typeof x === 'string' && (CULTIVOS_DE_ALDEA as readonly string[]).includes(x);

/** La capa de fertilidad de un cultivo, como la lee el motor (`Geografia::fertilidad_en(punto, cultivo)`); `undefined` si el artefacto no la trae. */
export function capaDe(mapa: MapaGenerado, cultivo: Cultivo): RasterU8 | undefined {
  const r = mapa.rasters;
  switch (cultivo) {
    case 'vid': return r?.fertilidadVid;
    case 'oliva': return r?.fertilidadOliva;
    case 'cebada': return r?.fertilidadCebada;
    case 'sesamo': return r?.fertilidadSesamo;
    // el trigo y la ganadera
    default: return r?.fertilidad;
  }
}

/** Paso de la rejilla de búsqueda, en unidades (el raster tiene celdas de varias unidades: más fino no aporta). */
const PASO = 0.5;

export interface SitiosDeAldea {
  /** Puntos donde la aldea cabría hoy (salvo el camino). */
  validos: (Point & { f: number })[];
  /** Fértiles, pero demasiado cerca de una plaza, un pueblo o un río. */
  cerca: Point[];
  /** La mejor y la peor fertilidad (0..1) entre los válidos; 0 si no hay. */
  mejor: number;
  peor: number;
  paso: number;
  /** Los aros de separación que tocan la zona. */
  aros: Aro[];
}
/** Un círculo donde no cabe la aldea: el de una plaza (también la propia), el de un pueblo, aldea u obra de pueblo, o el de unas ruinas. */
export interface Aro { tipo: 'plaza' | 'pueblo' | 'ruinas'; centro: Point; radio: number }

/** La fertilidad (0..1) para `cultivo` (de serie, el trigo) de la celda donde cae `p`, como la lee el motor; `null` sin la capa o fuera del mapa. */
export function fertilidadEn(mapa: MapaGenerado, p: Point, cultivo: Cultivo = 'trigo'): number | null {
  const r = capaDe(mapa, cultivo);
  if (!r || p.x < 0 || p.y < 0) return null;
  const c = Math.floor(p.x / r.celda);
  const f = Math.floor(p.y / r.celda);
  if (c >= r.columnas || f >= r.filas) return null;
  return r.datos[f * r.columnas + c]! / 255;
}

/** ¿Tierra firme? Agua (1) y cima (6) no; sin clase (0), tampoco. */
export function firme(mapa: MapaGenerado, p: Point): boolean {
  const t = mapa.rasters?.terreno;
  if (!t || p.x < 0 || p.y < 0) return false;
  const c = Math.floor(p.x / t.celda);
  const f = Math.floor(p.y / t.celda);
  if (c >= t.columnas || f >= t.filas) return false;
  const clase = t.datos[f * t.columnas + c]!;
  return clase > 1 && clase < 6;
}

/** La orilla que se guarda (`ORILLA_RIO` del motor): la media anchura del cauce, normal y navegable, y el radio de lo que se levanta cuando sea mayor. */
export interface Orilla { media: number; mediaNavegable: number; radio: number }
/** Los tramos de río que pasan la criba, con lo cerca que se puede llegar de cada uno. */
const tramosDeRio = (mapa: MapaGenerado, orilla: Orilla, pasa: (a: Point, b: Point, limite: number) => boolean): { a: Point; b: Point; limite: number }[] => (mapa.rios ?? []).flatMap((rio) => {
  const limite = (rio.navegable ? orilla.mediaNavegable : orilla.media) + orilla.radio;
  return rio.puntos.slice(1).map((b, k) => ({ a: rio.puntos[k]!, b, limite })).filter(({ a, b }) => pasa(a, b, limite));
});
/** ¿Pisa la orilla algo de ese radio levantado en `p`? */
export const pegadoAlRio = (mapa: MapaGenerado, p: Point, orilla: Orilla): boolean => tramosDeRio(mapa, orilla, (a, b, limite) => distanciaASegmento(p, a, b) < limite).length > 0;

/** Por qué una aldea no cabe en un punto: fuera de la zona, en agua o cumbre, en tierra de otro nivel (0: la que no dio ninguno), en tierra
 * pobre, dentro de un aro (el `centro` que estorba, a `d` u de `radio`) o pegada a un río. */
export type MotivoDeSitio =
  | { tipo: 'fuera' } | { tipo: 'agua' } | { tipo: 'franja'; nivel: number } | { tipo: 'pobre'; minima: number }
  | (Aro & { d: number }) | { tipo: 'rio' };

/** Dónde va: la zona y, si se sabe, la franja: la tierra que ganó la plaza con ese `nivel` (`bases`, hasta dónde llega con cada uno). */
export interface ZonaDeAldea { zona: Contornos; franja?: { nivel: number; bases: readonly Contornos[] }; rio?: Orilla }

/** Lo que mira cada punto, preparado una vez por zona: la caja, los aros que la tocan y los tramos de río cercanos. `null` sin la capa del cultivo. */
function prepararSitios(mapa: MapaGenerado, zona: ZonaDeAldea, ocupados: readonly Aro[], fertilidadMinima: number, cultivo: Cultivo) {
  if (!capaDe(mapa, cultivo)) return null;
  const caja = zona.zona.flat().reduce((c, q) => ({ x0: Math.min(c.x0, q.x), y0: Math.min(c.y0, q.y), x1: Math.max(c.x1, q.x), y1: Math.max(c.y1, q.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const enZona = dentroDe(zona.zona), bases = (zona.franja?.bases ?? []).map(dentroDe);
  const aros = ocupados
    .filter(({ centro: c, radio }) => c.x + radio >= caja.x0 && c.x - radio <= caja.x1 && c.y + radio >= caja.y0 && c.y - radio <= caja.y1);
  // los tramos de río que pueden tocar la caja, con su distancia mínima (media anchura del cauce más lo que mide la aldea mayor)
  const tramos = zona.rio ? tramosDeRio(mapa, zona.rio, (a, b, limite) => Math.max(a.x, b.x) + limite >= caja.x0 && Math.min(a.x, b.x) - limite <= caja.x1 && Math.max(a.y, b.y) + limite >= caja.y0 && Math.min(a.y, b.y) - limite <= caja.y1) : [];
  /** La fertilidad del punto y por qué no cabe (`null`: cabe, salvo el camino). */
  const mirar = (p: Point): { f: number; motivo: MotivoDeSitio | null } => {
    const f = fertilidadEn(mapa, p, cultivo) ?? 0;
    if (!enZona(p)) return { f, motivo: { tipo: 'fuera' } };
    if (!firme(mapa, p)) return { f, motivo: { tipo: 'agua' } };
    if (zona.franja) { const nivel = bases.findIndex((en) => en(p)) + 1; if (nivel !== zona.franja.nivel) return { f, motivo: { tipo: 'franja', nivel } }; }
    if (f < fertilidadMinima) return { f, motivo: { tipo: 'pobre', minima: fertilidadMinima } };
    const aro = aros.find(({ centro: o, radio }) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < radio ** 2);
    if (aro) return { f, motivo: { ...aro, d: Math.hypot(aro.centro.x - p.x, aro.centro.y - p.y) } };
    if (tramos.some((t) => distanciaASegmento(p, t.a, t.b) < t.limite)) return { f, motivo: { tipo: 'rio' } };
    return { f, motivo: null };
  };
  return { caja, aros, mirar };
}

/** Los sitios de aldea de una zona. Los `ocupados` que no se ven no cuentan, y el motor sí los mira; `cultivo` elige la capa de fertilidad (de serie, la del trigo). */
export function sitiosDeAldea(mapa: MapaGenerado, zona: ZonaDeAldea, ocupados: readonly Aro[], fertilidadMinima: number, cultivo: Cultivo = 'trigo'): SitiosDeAldea | null {
  const s = prepararSitios(mapa, zona, ocupados, fertilidadMinima, cultivo);
  if (!s) return null;
  const { caja, aros, mirar } = s;
  const r: SitiosDeAldea = { validos: [], cerca: [], mejor: 0, peor: 0, paso: PASO, aros };
  for (let y = Math.ceil(caja.y0 / PASO) * PASO; y <= caja.y1; y += PASO) {
    for (let x = Math.ceil(caja.x0 / PASO) * PASO; x <= caja.x1; x += PASO) {
      const p = { x, y }, { f, motivo } = mirar(p);
      if (!motivo) { r.peor = r.validos.length ? Math.min(r.peor, f) : f; r.validos.push({ ...p, f }); r.mejor = Math.max(r.mejor, f); }
      else if ('centro' in motivo || motivo.tipo === 'rio') r.cerca.push(p);
    }
  }
  return r;
}

/** Un punto suelto, con las mismas reglas que `sitiosDeAldea`: su fertilidad y por qué no cabe la aldea (`null`: cabe, salvo el camino, que
 * solo mira el motor). `null` sin la capa del cultivo. */
export function sitioDeAldea(mapa: MapaGenerado, zona: ZonaDeAldea, ocupados: readonly Aro[], fertilidadMinima: number, cultivo: Cultivo, punto: Point): { f: number; motivo: MotivoDeSitio | null } | null {
  return prepararSitios(mapa, zona, ocupados, fertilidadMinima, cultivo)?.mirar(punto) ?? null;
}
