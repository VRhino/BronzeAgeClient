// Dónde cabe una aldea agrícola (mecánica 50): el motor la acepta en tierra firme, dentro de la zona de la plaza, a la separación (15 a una plaza, 7,5 a otro pueblo) de toda
// plaza y todo pueblo y con fertilidad de `fertilidadMinima` o más en ese punto (`pueblos.rs`, `sitio_de_aldea_sin_ruta`). Aquí se buscan esos
// puntos con la capa de fertilidad de su cultivo (`fertilidad` el trigo, `fertilidadVid` y `fertilidadOliva` la vid y el olivo: tanda 69;
// `fertilidadCebada` y `fertilidadSesamo` la cebada y el sésamo: motor b55e90f) del artefacto,
// para enseñarlos al elegir el sitio y al fundar. El camino hasta la plaza no se puede saber
// aquí (es el A* del motor): un punto válido puede salir rechazado por eso.
import type { MapaGenerado, Point, RasterU8 } from '../terreno';
import { distanciaASegmento } from '../terreno/rios';

/** El cultivo de una aldea (tanda 69, Economia_Construccion §14.0; la cebada y el sésamo desde el motor b55e90f; el ganado, la aldea ganadera,
 * desde el motor 3d05872): cada uno mira su capa de fertilidad, y el ganado la del trigo (pasta donde se daría el trigo). */
export type Cultivo = 'trigo' | 'vid' | 'oliva' | 'cebada' | 'sesamo' | 'ganado';

/** Todos, en el orden en que se ofrecen (el del motor: la ganadera, la última). */
export const CULTIVOS_DE_ALDEA: readonly Cultivo[] = ['trigo', 'vid', 'oliva', 'cebada', 'sesamo', 'ganado'];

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
  /** La mejor fertilidad (0..1) entre los válidos; 0 si no hay. */
  mejor: number;
  paso: number;
  /** Los aros de separación que tocan la zona: cada plaza (también la propia) y cada pueblo, aldea u obra de pueblo, con su radio. */
  aros: { centro: Point; radio: number }[];
}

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
function firme(mapa: MapaGenerado, p: Point): boolean {
  const t = mapa.rasters?.terreno;
  if (!t || p.x < 0 || p.y < 0) return false;
  const c = Math.floor(p.x / t.celda);
  const f = Math.floor(p.y / t.celda);
  if (c >= t.columnas || f >= t.filas) return false;
  const clase = t.datos[f * t.columnas + c]!;
  return clase > 1 && clase < 6;
}

function dentroDelPoligono(p: Point, poligono: readonly Point[]): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i]!, b = poligono[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

/** La orilla que guarda la aldea (`ORILLA_RIO` del motor): la media anchura del cauce, normal y navegable, y el radio de la aldea mayor. */
export interface OrillaDeAldea { media: number; mediaNavegable: number; radio: number }

/** Por qué una aldea no cabe en un punto: fuera de la zona, en agua o cumbre, fuera de su anillo (`desde`, `hasta` y lo que dista `d` de la
 * plaza), en tierra pobre, o pegada a una plaza, a un pueblo (el `centro` que estorba, a `d` u de `radio`) o a un río. */
export type MotivoDeSitio =
  | { tipo: 'fuera' } | { tipo: 'agua' } | { tipo: 'anillo'; desde: number; hasta: number; d: number } | { tipo: 'pobre'; minima: number }
  | { tipo: 'plaza' | 'pueblo'; centro: Point; radio: number; d: number } | { tipo: 'rio' };

type ZonaDeAldea = { centro: Point; radio: number; poligono?: readonly Point[]; anillo?: { desde: number; hasta: number }; rio?: OrillaDeAldea };
type Ocupados = readonly Point[] | { plazas: readonly Point[]; pueblos: readonly Point[] };

/** Lo que mira cada punto, preparado una vez por zona: la caja, los aros que la tocan y los tramos de río cercanos. `null` sin la capa del cultivo. */
function prepararSitios(mapa: MapaGenerado, zona: ZonaDeAldea, ocupados: Ocupados, fertilidadMinima: number, separacion: number | { plaza: number; pueblo: number }, cultivo: Cultivo) {
  if (!capaDe(mapa, cultivo)) return null;
  const pol = zona.poligono && zona.poligono.length > 2 ? zona.poligono : null;
  const caja = pol
    ? pol.reduce((c, q) => ({ x0: Math.min(c.x0, q.x), y0: Math.min(c.y0, q.y), x1: Math.max(c.x1, q.x), y1: Math.max(c.y1, q.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
    : { x0: zona.centro.x - zona.radio, y0: zona.centro.y - zona.radio, x1: zona.centro.x + zona.radio, y1: zona.centro.y + zona.radio };
  const dentro = (p: Point) => (pol ? dentroDelPoligono(p, pol) : Math.hypot(p.x - zona.centro.x, p.y - zona.centro.y) <= zona.radio);
  // Desde el 23-11 la aldea guarda una distancia a las plazas y otra (menor) a otro pueblo o aldea; una lista y un número valen para ambas.
  const plazas = Array.isArray(ocupados) ? (ocupados as readonly Point[]) : (ocupados as { plazas: readonly Point[] }).plazas;
  const pueblos = Array.isArray(ocupados) ? [] : (ocupados as { pueblos: readonly Point[] }).pueblos;
  const rPlaza = typeof separacion === 'number' ? separacion : separacion.plaza, rPueblo = typeof separacion === 'number' ? separacion : separacion.pueblo;
  const aros = [...plazas.map((centro) => ({ centro, radio: rPlaza })), ...pueblos.map((centro) => ({ centro, radio: rPueblo }))]
    .filter(({ centro: c, radio }) => c.x + radio >= caja.x0 && c.x - radio <= caja.x1 && c.y + radio >= caja.y0 && c.y - radio <= caja.y1);
  // los tramos de río que pueden tocar la caja, con su distancia mínima (media anchura del cauce más lo que mide la aldea mayor)
  const tramos = zona.rio ? (mapa.rios ?? []).flatMap((rio) => {
    const limite = (rio.navegable ? zona.rio!.mediaNavegable : zona.rio!.media) + zona.rio!.radio;
    return rio.puntos.slice(1).map((b, k) => ({ a: rio.puntos[k]!, b, limite }))
      .filter(({ a, b }) => Math.max(a.x, b.x) + limite >= caja.x0 && Math.min(a.x, b.x) - limite <= caja.x1 && Math.max(a.y, b.y) + limite >= caja.y0 && Math.min(a.y, b.y) - limite <= caja.y1);
  }) : [];
  /** La fertilidad del punto y por qué no cabe (`null`: cabe, salvo el camino). */
  const mirar = (p: Point): { f: number; motivo: MotivoDeSitio | null } => {
    const f = fertilidadEn(mapa, p, cultivo) ?? 0;
    if (!dentro(p)) return { f, motivo: { tipo: 'fuera' } };
    if (!firme(mapa, p)) return { f, motivo: { tipo: 'agua' } };
    // la siguiente aldea va en su anillo, (desde, hasta] u de la plaza
    if (zona.anillo) { const d = Math.hypot(p.x - zona.centro.x, p.y - zona.centro.y); if (d <= zona.anillo.desde || d > zona.anillo.hasta) return { f, motivo: { tipo: 'anillo', ...zona.anillo, d } }; }
    if (f < fertilidadMinima) return { f, motivo: { tipo: 'pobre', minima: fertilidadMinima } };
    const plaza = plazas.find((o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < rPlaza ** 2);
    if (plaza) return { f, motivo: { tipo: 'plaza', centro: plaza, radio: rPlaza, d: Math.hypot(plaza.x - p.x, plaza.y - p.y) } };
    const pueblo = pueblos.find((o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < rPueblo ** 2);
    if (pueblo) return { f, motivo: { tipo: 'pueblo', centro: pueblo, radio: rPueblo, d: Math.hypot(pueblo.x - p.x, pueblo.y - p.y) } };
    if (tramos.some((t) => distanciaASegmento(p, t.a, t.b) < t.limite)) return { f, motivo: { tipo: 'rio' } };
    return { f, motivo: null };
  };
  return { caja, aros, mirar };
}

/**
 * Los sitios de aldea de una zona: un polígono (la zona real de la plaza) o un círculo (`radio` alrededor de `centro`, la zona al fundar).
 * `ocupados` son las plazas y los pueblos (y obras de pueblo) que se conocen; los que no se ven no cuentan, y el motor sí los mira. `cultivo`
 * elige la capa de fertilidad (de serie, la del trigo).
 */
export function sitiosDeAldea(
  mapa: MapaGenerado,
  zona: ZonaDeAldea,
  ocupados: Ocupados,
  fertilidadMinima: number,
  separacion: number | { plaza: number; pueblo: number },
  cultivo: Cultivo = 'trigo',
): SitiosDeAldea | null {
  const s = prepararSitios(mapa, zona, ocupados, fertilidadMinima, separacion, cultivo);
  if (!s) return null;
  const { caja, aros, mirar } = s;
  const r: SitiosDeAldea = { validos: [], cerca: [], mejor: 0, paso: PASO, aros };
  for (let y = Math.ceil(caja.y0 / PASO) * PASO; y <= caja.y1; y += PASO) {
    for (let x = Math.ceil(caja.x0 / PASO) * PASO; x <= caja.x1; x += PASO) {
      const p = { x, y }, { f, motivo } = mirar(p);
      if (!motivo) { r.validos.push({ ...p, f }); r.mejor = Math.max(r.mejor, f); }
      else if (motivo.tipo === 'plaza' || motivo.tipo === 'pueblo' || motivo.tipo === 'rio') r.cerca.push(p);
    }
  }
  return r;
}

/** Un punto suelto, con las mismas reglas que `sitiosDeAldea`: su fertilidad y por qué no cabe la aldea (`null`: cabe, salvo el camino, que
 * solo mira el motor). `null` sin la capa del cultivo. */
export function sitioDeAldea(
  mapa: MapaGenerado,
  zona: ZonaDeAldea,
  ocupados: Ocupados,
  fertilidadMinima: number,
  separacion: number | { plaza: number; pueblo: number },
  cultivo: Cultivo,
  punto: Point,
): { f: number; motivo: MotivoDeSitio | null } | null {
  return prepararSitios(mapa, zona, ocupados, fertilidadMinima, separacion, cultivo)?.mirar(punto) ?? null;
}

/** Pinta los aros de separación de la aldea (en `escala` px por unidad), en rojo como los de fundar: dentro de uno no cabe la aldea. */
export function pintarArosDeAldea(ctx: CanvasRenderingContext2D, s: SitiosDeAldea, escala: number): void {
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = 2;
  for (const q of s.aros) {
    ctx.beginPath();
    ctx.arc(q.centro.x * escala, q.centro.y * escala, q.radio * escala, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200, 70, 50, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 87, 60, 0.9)';
    ctx.stroke();
  }
  ctx.restore();
}

/** Pinta los sitios sobre el mapa (en `escala` px por unidad): los válidos en verde (o, con `colorDe`, del color de su fertilidad), los fértiles
 * pero cerca de algo en gris. Cada mancha lleva un
 * borde oscuro (0.194.0: sobre el pasto verde del modo mapa el verde solo apenas se veía): primero los cuadritos un poco más grandes en oscuro y
 * encima los de color, así el borde queda solo alrededor de la mancha. */
export function pintarSitiosDeAldea(ctx: CanvasRenderingContext2D, s: SitiosDeAldea, escala: number, colorDe?: (f: number) => string): void {
  const lado = Math.max(1.5, s.paso * escala);
  const borde = Math.max(1, Math.min(2.5, lado * 0.25));
  const capa = <T extends Point>(puntos: T[], color: string | ((p: T) => string), oscuro: string): void => {
    ctx.fillStyle = oscuro;
    for (const p of puntos) ctx.fillRect(p.x * escala - lado / 2 - borde, p.y * escala - lado / 2 - borde, lado + 2 * borde, lado + 2 * borde);
    for (const p of puntos) {
      ctx.fillStyle = typeof color === 'string' ? color : color(p);
      ctx.fillRect(p.x * escala - lado / 2, p.y * escala - lado / 2, lado, lado);
    }
  };
  ctx.save();
  capa(s.cerca, 'rgba(176, 172, 160, 0.7)', 'rgba(40, 36, 30, 0.75)');
  capa(s.validos, colorDe ? (p) => colorDe(p.f) : 'rgba(96, 226, 92, 0.78)', 'rgba(10, 46, 16, 0.9)');
  ctx.restore();
}
