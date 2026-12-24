import { contornosBosques, evaluarBioma, type MapaGenerado } from './terreno';
import { anchoDelRio, anchoJunto } from './terreno/tipos';
import { radioZonaInicial, type ProyeccionJugador } from './apiCliente';
import type { Asentamiento, Edificio, NieblaProyectada, Point, RectanguloLocal, TrazadoAsentamiento, TrazadoMuralla } from './tiposDominio';
import {
  BIOMA_COLOR_SIMPLE,
  EDIFICIO_COLOR,
  NIEBLA,
  RECURSO_COLOR,
  RECURSO_NOMBRE,
} from './paletas';
import { pintarSitiosDeAldea, type SitiosDeAldea } from './mundo/fertilidad';
import { colorDelSueloEn, esDeCerca, hayArtefacto, pintarArbolesDelArtefacto, pintarSueloDelArtefacto, vistaDelLienzo } from './mundo/pintarArtefacto';

/** A partir de cuántas unidades de ancho a la vista el modo mapa pasa a la vista general (menos detalle). Se ajusta a ojo. */
const ANCHO_VISTA_GENERAL = 600;
/** Píxeles por unidad de la capa de la vista general (con tope de lado para no pasar de una textura razonable). */
const PX_CAPA_GENERAL = 1;

const capasGenerales = new WeakMap<MapaGenerado, HTMLCanvasElement>();

/** Ríos, vados y nodos del mapa entero en un lienzo, para la vista general: se hace una vez por mapa y luego solo se escala. */
function capaGeneral(mapa: MapaGenerado): HTMLCanvasElement {
  const hecha = capasGenerales.get(mapa);
  if (hecha) return hecha;
  const k = Math.min(PX_CAPA_GENERAL, 4096 / Math.max(mapa.config.ancho, mapa.config.alto));
  const capa = document.createElement('canvas');
  capa.width = Math.ceil(mapa.config.ancho * k);
  capa.height = Math.ceil(mapa.config.alto * k);
  const c = capa.getContext('2d')!;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const rio of mapa.rios) {
    if (rio.puntos.length < 2) continue;
    c.strokeStyle = 'rgba(38, 90, 145, 0.9)';
    c.lineWidth = rio.orden ? 0.8 + 0.6 * rio.orden : rio.navegable ? 3 : 1.6;
    c.beginPath();
    rio.puntos.forEach((p, i) => (i === 0 ? c.moveTo(p.x * k, p.y * k) : c.lineTo(p.x * k, p.y * k)));
    c.stroke();
    c.fillStyle = '#d9c79a';
    for (const v of rio.vados ?? []) c.fillRect(v.x * k - 1.5, v.y * k - 1.5, 3, 3);
  }
  for (const nodo of mapa.nodos) {
    c.fillStyle = nodo.tipo === 'piedra' ? '#b9b4aa' : RECURSO_COLOR[nodo.tipo] || '#fff';
    c.beginPath();
    c.arc(nodo.posicion.x * k, nodo.posicion.y * k, 2, 0, Math.PI * 2);
    c.fill();
  }
  capasGenerales.set(mapa, capa);
  return capa;
}

// --- GENERADOR DETERMINISTA (Para los árboles) ---
function hashSemilla(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(semilla: number): () => number {
  let a = semilla;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dibujarGlifoArbol(ctx: CanvasRenderingContext2D, x: number, y: number, tamano: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - tamano);
  ctx.lineTo(x + tamano * 0.65, y + tamano * 0.55);
  ctx.lineTo(x - tamano * 0.65, y + tamano * 0.55);
  ctx.closePath();
  ctx.fill();
}

/** Añade un contorno cerrado al camino actual, en píxeles del lienzo. */
export function trazarContorno(ctx: CanvasRenderingContext2D, contorno: readonly Point[], escalaCanvas: number): void {
  contorno.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * escalaCanvas, p.y * escalaCanvas) : ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas)));
  ctx.closePath();
}

// --- NIEBLA DE GUERRA ---

/** Un bit por celda, empaquetados en hexadecimal — ver `NieblaProyectada`. Se decodifica el hex UNA vez por
 * máscara y no una por celda, que serían 6.400 `parseInt` por capa y por frame. */
function bytesDeMascara(hex: string, celdas: number): Uint8Array {
  const bytes = new Uint8Array(Math.ceil(celdas / 8));
  const pares = Math.min(bytes.length, Math.floor(hex.length / 2));
  for (let i = 0; i < pares; i++) bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16) || 0;
  return bytes;
}



/**
 * La niebla de guerra, en una sola capa por encima de la geografía (niebla de guerra, Paso 5).
 *
 * **Enmascarar es cosa de ESTE cliente, no del servidor** (decisión del usuario, 2026-09-04). La geografía no
 * es información táctica —es la misma para todos, y el mapa se descarga entero una vez y se cachea por su
 * `mapaId`—, así que el servidor solo dice QUÉ has explorado. Lo que no puede salir de él son las ENTIDADES,
 * y eso ya viene filtrado por `proyectarParaJugador`. El cliente de ADMINISTRACIÓN no aplica esta máscara:
 * es herramienta de operación, no un jugador.
 *
 * El truco de dibujo: la máscara se compone a la resolución de la REJILLA (80x80 sobre el mundo de 2000) y se
 * estira al tamaño del canvas con interpolación. Eso da bordes de niebla suaves gratis — si se pintase celda
 * a celda sobre el canvas grande, el mundo se vería a cuadros y la frontera delataría la rejilla en vez de
 * parecer niebla.
 */
function pintarNiebla(
  ctx: CanvasRenderingContext2D,
  niebla: NieblaProyectada,
  escalaCanvas: number
): void {
  const { columnas, filas, tamanoCelda } = niebla;
  if (columnas <= 0 || filas <= 0) return;
  const capa = capaDeNiebla(niebla);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(capa, 0, 0, columnas * tamanoCelda * escalaCanvas, filas * tamanoCelda * escalaCanvas);
  ctx.restore();
}

/** La última máscara compuesta: el mapa se repinta a cada movimiento de cámara y la niebla solo cambia con la proyección. */
let ultimaNiebla: { celdas: string; visibles: string; columnas: number; capa: HTMLCanvasElement } | null = null;

function capaDeNiebla(niebla: NieblaProyectada): HTMLCanvasElement {
  const { columnas, filas } = niebla;
  if (ultimaNiebla && ultimaNiebla.celdas === niebla.celdas && ultimaNiebla.visibles === niebla.visibles && ultimaNiebla.columnas === columnas) return ultimaNiebla.capa;

  const total = columnas * filas;
  const explorado = bytesDeMascara(niebla.celdas, total);
  const visible = bytesDeMascara(niebla.visibles, total);
  const [r, g, b] = NIEBLA.color;

  const capa = document.createElement('canvas');
  capa.width = columnas;
  capa.height = filas;
  const cctx = capa.getContext('2d')!;
  const img = cctx.createImageData(columnas, filas);

  for (let i = 0; i < total; i++) {
    const posicion = i >> 3;
    const mascara = 1 << (i & 7);
    const alfa = (visible[posicion]! & mascara) !== 0
      ? NIEBLA.alfaVisible
      : (explorado[posicion]! & mascara) !== 0
        ? NIEBLA.alfaRecordado
        : NIEBLA.alfaSinVer;

    const p = i * 4;
    img.data[p] = r;
    img.data[p + 1] = g;
    img.data[p + 2] = b;
    img.data[p + 3] = alfa;
  }
  cctx.putImageData(img, 0, 0);
  ultimaNiebla = { celdas: niebla.celdas, visibles: niebla.visibles, columnas, capa };
  return capa;
}

// --- RENDER BASE DEL TERRENO (Cacheable) ---
const RES_BIOMA = 128;

function hexToRgb(hex: string): readonly [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

const BIOMA_RGB_SIMPLE: Record<string, readonly [number, number, number]> = Object.fromEntries(
  Object.entries(BIOMA_COLOR_SIMPLE).map(([k, v]) => [k, hexToRgb(v)])
);

function pintarBiomas(mapa: MapaGenerado): HTMLCanvasElement {
  const elevacion = mapa.elevacion!;
  const fertilidad = mapa.fertilidad!;
  const capa = document.createElement('canvas');
  capa.width = RES_BIOMA;
  capa.height = RES_BIOMA;
  const cctx = capa.getContext('2d')!;
  const img = cctx.createImageData(RES_BIOMA, RES_BIOMA);
  const paso = mapa.config.ancho / RES_BIOMA;

  for (let fila = 0; fila < RES_BIOMA; fila++) {
    for (let col = 0; col < RES_BIOMA; col++) {
      const punto = { x: (col + 0.5) * paso, y: (fila + 0.5) * paso };
      const bioma = evaluarBioma(elevacion, fertilidad, mapa.rios, punto);
      const [r, g, b] = BIOMA_RGB_SIMPLE[bioma] || [0, 0, 0];
      const i = (fila * RES_BIOMA + col) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  cctx.putImageData(img, 0, 0);
  return capa;
}

// --- RENDER PRINCIPAL DEL MAPA DEL MUNDO ---

/** El rumbo (unitario) del cauce junto a cada vado, para cruzarlo de orilla a orilla; se calcula una vez por río. */
const rumbosDeVados = new WeakMap<object, Point[]>();
function rumboDelVado(rio: { puntos: Point[]; vados?: Point[] }, i: number): Point {
  let r = rumbosDeVados.get(rio);
  if (!r) {
    r = (rio.vados ?? []).map((v) => {
      let mejor = { d: Infinity, x: 1, y: 0 };
      for (let k = 1; k < rio.puntos.length; k++) {
        const a = rio.puntos[k - 1]!, b = rio.puntos[k]!;
        const d = Math.hypot((a.x + b.x) / 2 - v.x, (a.y + b.y) / 2 - v.y);
        const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        if (d < mejor.d) mejor = { d, x: (b.x - a.x) / l, y: (b.y - a.y) / l };
      }
      return { x: mejor.x, y: mejor.y };
    });
    rumbosDeVados.set(rio, r);
  }
  return r[i] ?? { x: 1, y: 0 };
}

/** La caja de cada río, calculada una vez: para no recorrer sus vértices cuando no cae en la vista. */
const cajasDeRio = new WeakMap<object, { x0: number; y0: number; x1: number; y1: number }>();
function rioALaVista(rio: { puntos: Point[] }, v: { x0: number; y0: number; x1: number; y1: number }): boolean {
  let c = cajasDeRio.get(rio);
  if (!c) {
    c = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const p of rio.puntos) { c.x0 = Math.min(c.x0, p.x); c.y0 = Math.min(c.y0, p.y); c.x1 = Math.max(c.x1, p.x); c.y1 = Math.max(c.y1, p.y); }
    cajasDeRio.set(rio, c);
  }
  const m = 4; // la anchura del cauce y su orilla
  return c.x1 + m >= v.x0 && c.x0 - m <= v.x1 && c.y1 + m >= v.y0 && c.y0 - m <= v.y1;
}

export function pintarTerreno(
  ctx: CanvasRenderingContext2D, 
  mapa: MapaGenerado, 
  proyeccion: ProyeccionJugador,
  escalaCanvas: number,
  permitirGeneral = true
): void {
  // La cámara del mapa (`ui/pantallaMapa.ts`) ya dejó en `ctx` su transformación: aquí se pinta en unidades × `escalaCanvas` y la vista
  // dice qué parte del mundo cae en el lienzo y a qué escala (de lejos o de cerca). Lo que cae fuera no se recorre. Lo que el jugador no
  // ve lo tapa la niebla. Lo usan el mapa de rutas, la taberna y Tierras; el mapa grande, `mapa/pintar.ts`.
  const vista = vistaDelLienzo(ctx, escalaCanvas);
  /** ¿Cae `p` en lo que se pinta, con `margen` unidades de holgura? Lo de fuera ni se recorre: con el mundo entero son miles de vértices. */
  const aLaVista = (p: Point, margen = 0): boolean =>
    p.x >= vista.x0 - margen && p.x <= vista.x1 + margen && p.y >= vista.y0 - margen && p.y <= vista.y1 + margen;
  const artefacto = hayArtefacto(mapa);
  const cerca = artefacto && esDeCerca(mapa, escalaCanvas);
  // Vista general (el modo mapa con mucho mundo a la vista): ríos, vados y nodos van en una capa hecha una vez (`capaGeneral`), no uno a uno.
  const general = permitirGeneral && vista.x1 - vista.x0 > ANCHO_VISTA_GENERAL;

  // 1. DIBUJAR TERRENO BASE
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = `rgb(${NIEBLA.color.join(',')})`;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  if (artefacto) {
    pintarSueloDelArtefacto(ctx, mapa, vista);
  } else {
    // Mapa del backend TypeScript (sin rasters): biomas recalculados con el ruido del generador, sin relieve.
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pintarBiomas(mapa), 0, 0, mapa.config.ancho * escalaCanvas, mapa.config.alto * escalaCanvas);
  }

  // 2. DIBUJAR BOSQUES
  if (artefacto) {
    // Del raster de densidad: de lejos ya van en la imagen del suelo; de cerca, árbol a árbol a escala real.
    if (cerca) pintarArbolesDelArtefacto(ctx, mapa, vista);
  } else {
    // Bosques como silueta fusionada (no círculos sueltos), debajo de los ríos — mismo criterio de capas que
    // el cliente de administración. `nonzero` (el relleno por defecto de canvas) recorta solos los claros que
    // queden encerrados por una corona de bosques, porque `contornosBosques` los devuelve como lazo opuesto.
    ctx.fillStyle = 'rgba(27, 94, 32, 0.55)';
    const lazosBosque = contornosBosques(mapa.bosques, mapa.config.ancho);
    if (lazosBosque.length > 0) {
      ctx.beginPath();
      for (const lazo of lazosBosque) {
        if (lazo.length < 3) continue;
        ctx.moveTo(lazo[0]!.x * escalaCanvas, lazo[0]!.y * escalaCanvas);
        for (const p of lazo.slice(1)) ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas);
        ctx.closePath();
      }
      ctx.fill('nonzero');
    }

    // Árboles con semilla determinista para conservar el detalle visual y la densidad de cada bosque.
    ctx.fillStyle = 'rgba(22, 62, 24, 0.9)';
    for (const bosque of mapa.bosques) {
      const cx = bosque.centro.x * escalaCanvas;
      const cy = bosque.centro.y * escalaCanvas;
      const radioPx = bosque.radio * escalaCanvas;
      const rand = mulberry32(hashSemilla(bosque.id));
      const numArboles = Math.round(Math.min(60, Math.max(4, (radioPx * radioPx * bosque.densidad) / 22)));
      for (let i = 0; i < numArboles; i++) {
        const angulo = rand() * Math.PI * 2;
        const r = radioPx * Math.sqrt(rand());
        dibujarGlifoArbol(ctx, cx + Math.cos(angulo) * r, cy + Math.sin(angulo) * r, 2.2);
      }
    }
  }

  // 3. DIBUJAR RÍOS. De cerca, a su anchura real (cauce de 1,5 u, 3 si es navegable) y con orilla; de lejos, un trazo fijo en px.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (general) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(capaGeneral(mapa), 0, 0, mapa.config.ancho * escalaCanvas, mapa.config.alto * escalaCanvas);
    ctx.restore();
  }
  for (const rio of general ? [] : mapa.rios) {
    if (rio.puntos.length < 2 || !rioALaVista(rio, vista)) continue;
    // el ancho de cada tramo, el de sus dos puntos (crece aguas abajo con el caudal)
    const anchoPxEn = (k: number) => Math.max(rio.navegable ? 5 : 2.5, ((anchoDelRio(rio, k) + anchoDelRio(rio, k + 1)) / 2) * escalaCanvas);
    const trazo = (extra: number) => {
      for (let k = 0; k + 1 < rio.puntos.length; k++) {
        const a = rio.puntos[k]!, b = rio.puntos[k + 1]!;
        ctx.lineWidth = anchoPxEn(k) + extra;
        ctx.beginPath();
        ctx.moveTo(a.x * escalaCanvas, a.y * escalaCanvas);
        ctx.lineTo(b.x * escalaCanvas, b.y * escalaCanvas);
        ctx.stroke();
      }
    };
    if (cerca) {
      ctx.strokeStyle = 'rgba(92, 84, 52, 0.55)';
      trazo(Math.max(2, 0.6 * escalaCanvas));
    }
    ctx.strokeStyle = 'rgba(38, 90, 145, 0.9)';
    trazo(0);
    // Los vados: por donde se cruza a pie. Una franja de piedras clara atravesando el cauce.
    for (const [i, v] of (rio.vados ?? []).entries()) {
      if (!aLaVista(v, 4)) continue;
      const d = rumboDelVado(rio, i);
      const largo = Math.max(rio.navegable ? 5 : 2.5, anchoJunto(rio, v.x, v.y) * escalaCanvas) * 1.4 + 4;
      const vx = v.x * escalaCanvas;
      const vy = v.y * escalaCanvas;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(30, 24, 14, 0.85)';
      ctx.lineWidth = Math.max(4, 0.9 * escalaCanvas) + 2;
      ctx.beginPath();
      ctx.moveTo(vx - d.y * largo, vy + d.x * largo);
      ctx.lineTo(vx + d.y * largo, vy - d.x * largo);
      ctx.stroke();
      ctx.strokeStyle = '#d9c79a';
      ctx.lineWidth = Math.max(4, 0.9 * escalaCanvas);
      ctx.stroke();
      ctx.lineCap = 'round';
    }
  }

  // 5. RED DE CAMINOS (Doc 1.6). Va BAJO la niebla: el servidor manda los tramos con algun extremo explorado, ya
  // fusionados, y una calzada explorada hace rato se ve como todo lo demas de esa zona, a media luz. El grosor
  // dice cuanto se usa: sendero, camino, calzada.
  for (const [color, borde] of [['rgba(74, 52, 28, 0.55)', 1.6], ['#c8a873', 0]] as const) {
    ctx.strokeStyle = color;
    for (const camino of proyeccion.caminos || []) {
      if (camino.puntos.length < 2) continue;
      // Sin `escalon` (un servidor anterior a la red de caminos), grosor de camino.
      ctx.lineWidth = ([1.2, 2.5, 4][camino.escalon ?? 1] ?? 2.5) + borde;
      ctx.beginPath();
      camino.puntos.forEach((p, i, todos) => {
        const x = p.x * escalaCanvas, y = p.y * escalaCanvas, sigue = todos[i + 1];
        if (i === 0) ctx.moveTo(x, y);
        else if (sigue) ctx.quadraticCurveTo(x, y, (x + sigue.x * escalaCanvas) / 2, (y + sigue.y * escalaCanvas) / 2);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }

  // `?sinNiebla` en `npm run dev` la quita, para mirar el terreno entero mientras se desarrolla.
  const sinNiebla = import.meta.env.DEV && new URLSearchParams(location.search).has('sinNiebla');
  const ponerNiebla = (): void => { if (proyeccion.exploracion && !sinNiebla) pintarNiebla(ctx, proyeccion.exploracion, escalaCanvas); };
  ponerNiebla();
}

export function pintarPrevisualizacionFundacion(
  ctx: CanvasRenderingContext2D,
  mapa: MapaGenerado,
  posicion: Point,
  escalaCanvas: number,
  sitiosAldea?: SitiosDeAldea | null,
  parcelas: { centro: Point; estado: 'libre' | 'ocupada' | 'ajena' }[] = [],
  sitio?: { valido: boolean; prohibidos: { centro: Point; radio: number }[] }
): void {
  const x = posicion.x * escalaCanvas;
  const y = posicion.y * escalaCanvas;
  const radioZona = radioZonaInicial();
  const radio = radioZona * escalaCanvas;

  ctx.save();
  // donde no se funda (Víctor, 2026-11-22): los círculos de los campamentos y de las plazas cercanas, en rojo
  for (const q of sitio?.prohibidos ?? []) {
    ctx.beginPath();
    ctx.arc(q.centro.x * escalaCanvas, q.centro.y * escalaCanvas, q.radio * escalaCanvas, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200, 70, 50, 0.12)';
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(224, 87, 60, 0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const color = !sitio ? '#f1d38b' : sitio.valido ? '#5fd46f' : '#e0573c';
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, Math.PI * 2);
  ctx.fillStyle = !sitio ? 'rgba(200, 170, 110, 0.18)' : sitio.valido ? 'rgba(95, 212, 111, 0.16)' : 'rgba(224, 87, 60, 0.18)';
  ctx.fill();
  ctx.setLineDash([8, 5]);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  if (sitiosAldea) pintarSitiosDeAldea(ctx, sitiosAldea, escalaCanvas);
  // Las parcelas de bosque del círculo: en verde las libres (una Leñera cada una), en rojo apagado las ocupadas o de otra plaza.
  for (const q of parcelas) {
    ctx.beginPath();
    ctx.arc(q.centro.x * escalaCanvas, q.centro.y * escalaCanvas, Math.max(4, 2 * escalaCanvas), 0, Math.PI * 2);
    ctx.fillStyle = q.estado === 'libre' ? 'rgba(120, 220, 110, 0.55)' : 'rgba(200, 90, 70, 0.4)';
    ctx.fill();
    ctx.strokeStyle = q.estado === 'libre' ? '#2f6b26' : '#6b2a1e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#1b1a17';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const radioCuadrado = radioZona * radioZona;
  for (const nodo of mapa.nodos) {
    const dx = nodo.posicion.x - posicion.x;
    const dy = nodo.posicion.y - posicion.y;
    if (dx * dx + dy * dy > radioCuadrado) continue;

    const nodoX = nodo.posicion.x * escalaCanvas;
    const nodoY = nodo.posicion.y * escalaCanvas;
    ctx.beginPath();
    ctx.arc(nodoX, nodoY, 8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 235, 150, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#5a3d16';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1b1a17';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(RECURSO_NOMBRE[nodo.tipo] ?? nodo.tipo, nodoX + 11, nodoY);
  }
  ctx.restore();
}

// --- RENDER DE LA VISTA DE ASENTAMIENTO (CIUDAD) ---

const BIOMA_TIERRA_PLANA = '#93c26b';

/** Radio MÍNIMO de la vista de asentamiento, en unidades locales: una plaza pequeña no se ve diminuta en un lienzo de 220. */
const RADIO_MINIMO_ASENTAMIENTO = 60;

/** Radio de la vista: el extremo real de los edificios y las murallas (con margen), en pasos de 20 para que no salte con cada
 * edificio, y nunca menos que `RADIO_MINIMO_ASENTAMIENTO`. No se topa en el canon (`REJILLA_ASENTAMIENTO.radioMapa` = 220): si la
 * plaza llega más lejos, la vista crece — recortar un edificio es peor que verlo pequeño. */
function radioDeVista(trazado: TrazadoAsentamiento | undefined): number {
  let extremo = 0;
  const abarcar = (r: RectanguloLocal): void => {
    extremo = Math.max(extremo, Math.abs(r.x), Math.abs(r.y), Math.abs(r.x + r.ancho), Math.abs(r.y + r.alto));
  };
  Object.values(trazado?.huellas ?? {}).forEach(abarcar);
  for (const m of trazado?.murallas ?? []) [m.muro, m.puertas, m.torres, m.planificado].forEach((rs) => (rs ?? []).forEach(abarcar));
  return Math.max(RADIO_MINIMO_ASENTAMIENTO, Math.ceil((extremo * 1.08 + 6) / 20) * 20);
}

/** Escala px/unidad-local y centro del canvas, para convertir entre coords locales del trazado y píxeles.
 * Lo comparten el dibujo (`pintarAsentamiento`) y el hit-test del tooltip (`edificioBajoCursor`): el borde del lienzo cae en `±radio` locales. */
export function proyeccionAsentamiento(width: number, trazado: TrazadoAsentamiento | undefined): { escala: number; centro: number } {
  return { escala: (width * 0.92) / (radioDeVista(trazado) * 2), centro: width / 2 };
}

/**
 * El edificio INTERNO cuya huella está bajo el cursor, o `null`. Recorre los edificios al revés (el último
 * dibujado gana) y salta los de ámbito `mapa` (minas y cantera viven en el mapa general). Mismo modelo de
 * coordenadas que `pintarAsentamiento` — de ahí `proyeccionAsentamiento`.
 */
export function edificioBajoCursor(
  canvas: HTMLCanvasElement,
  evento: { clientX: number; clientY: number },
  asentamiento: Asentamiento,
  trazado: TrazadoAsentamiento | undefined
): Edificio | null {
  if (!trazado) return null;
  const rect = canvas.getBoundingClientRect();
  const pixelX = (evento.clientX - rect.left) * (canvas.width / rect.width);
  const pixelY = (evento.clientY - rect.top) * (canvas.height / rect.height);
  const { escala, centro } = proyeccionAsentamiento(canvas.width, trazado);
  const localX = (pixelX - centro) / escala;
  const localY = (pixelY - canvas.height / 2) / escala;
  for (const edificio of [...(asentamiento.edificios ?? [])].reverse()) {
    if ((edificio.ambito ?? 'asentamiento') === 'mapa') continue;
    const huella = trazado.huellas[edificio.id];
    if (huella && localX >= huella.x && localX <= huella.x + huella.ancho && localY >= huella.y && localY <= huella.y + huella.alto) {
      return edificio;
    }
  }
  return null;
}

/** Pinta tiradas de celda como ÁREAS rellenas — la calle/camino ocupa suelo, no es una línea (Etapa 6). */
function dibujarAreas(
  ctx: CanvasRenderingContext2D,
  tiradas: RectanguloLocal[],
  aPantalla: (p: Point) => Point,
  escala: number,
  color: string
): void {
  if (!tiradas || tiradas.length === 0) return;
  ctx.fillStyle = color;
  for (const t of tiradas) {
    const esquina = aPantalla({ x: t.x, y: t.y });
    ctx.fillRect(esquina.x, esquina.y, t.ancho * escala, t.alto * escala);
  }
}

/**
 * Pinta los recintos de muralla — mismo criterio visual que el laboratorio del motor
 * (`lab/src/render.ts`): sólido y contorno continuo lo YA LEVANTADO, translúcido y punteado en rojo lo
 * PLANIFICADO (ya ocupa suelo, todavía no está en pie — Paso 2b del doc de murallas: dibujarlo como césped
 * vacío es el peor bug posible, el que parece del motor y es una omisión del dibujo). Puertas en ocre (el
 * dato irreversible del trazo), torres más oscuras (lectura visual del nivel).
 */
function dibujarMurallas(
  ctx: CanvasRenderingContext2D,
  murallas: TrazadoMuralla[],
  aPantalla: (p: Point) => Point,
  escala: number
): void {
  const pintar = (rects: RectanguloLocal[], relleno: string, borde: string): void => {
    if (!rects || rects.length === 0) return;
    ctx.fillStyle = relleno;
    ctx.strokeStyle = borde;
    ctx.lineWidth = 1;
    for (const r of rects) {
      const esquina = aPantalla({ x: r.x, y: r.y });
      const w = r.ancho * escala;
      const h = r.alto * escala;
      ctx.fillRect(esquina.x, esquina.y, w, h);
      ctx.strokeRect(esquina.x, esquina.y, w, h);
    }
  };
  for (const muralla of murallas || []) {
    ctx.setLineDash([3, 2]);
    pintar(muralla.planificado, 'rgba(90, 90, 90, 0.30)', 'rgba(200, 40, 40, 0.95)');
    ctx.setLineDash([]);
    pintar(muralla.muro, 'rgba(90, 90, 90, 0.95)', 'rgba(20, 20, 20, 1)');
    pintar(muralla.torres, 'rgba(45, 45, 45, 1)', 'rgba(10, 10, 10, 1)');
    pintar(muralla.puertas, 'rgba(214, 158, 46, 1)', 'rgba(120, 84, 10, 1)');
  }
}

function dibujarEdificioLocal(
  ctx: CanvasRenderingContext2D,
  edificio: Edificio,
  huella: { x: number; y: number; ancho: number; alto: number }
): void {
  const color = EDIFICIO_COLOR[edificio.tipo] || '#999';
  const esCentro = edificio.tipo === 'centroUrbano';
  const margen = Math.min(1.5, huella.ancho * 0.12, huella.alto * 0.12);
  const x = huella.x + margen;
  const y = huella.y + margen;
  const ancho = Math.max(2, huella.ancho - margen * 2);
  const alto = Math.max(2, huella.alto - margen * 2);

  ctx.lineWidth = esCentro ? 2 : 1.4;
  ctx.strokeStyle = esCentro ? '#1b1a17' : color;
  if (edificio.estado === 'activo') {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, ancho, alto);
    if (esCentro) ctx.strokeRect(x, y, ancho, alto);
  } else if (edificio.estado === 'en_construccion') {
    ctx.fillStyle = color + '88';
    ctx.fillRect(x, y, ancho, alto);
    ctx.strokeRect(x, y, ancho, alto);
  } else {
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(x, y, ancho, alto);
    ctx.setLineDash([]);
  }
}

let fondoCacheado: { clave: string; lienzo: HTMLCanvasElement } | null = null;

/** El suelo de la vista de asentamiento: el color del terreno donde está la plaza en el mapa (llano si no hay artefacto), moteado, con
 * bosquecillos en los bordes. Sin rejilla. Azar fijo por plaza, así no cambia entre repintados; se guarda mientras no cambie el lienzo. */
function fondoDeAsentamiento(width: number, height: number, suelo: readonly [number, number, number] | null, semilla: string): HTMLCanvasElement {
  const base = suelo ?? hexToRgb(BIOMA_TIERRA_PLANA);
  const clave = `${width}x${height}|${base.join(',')}|${semilla}`;
  if (fondoCacheado?.clave === clave) return fondoCacheado.lienzo;
  const lienzo = document.createElement('canvas');
  lienzo.width = width;
  lienzo.height = height;
  const c = lienzo.getContext('2d')!;
  const rgb = (k: number, a = 1) => `rgba(${Math.round(Math.min(255, base[0] * k))}, ${Math.round(Math.min(255, base[1] * k))}, ${Math.round(Math.min(255, base[2] * k))}, ${a})`;
  c.fillStyle = rgb(1);
  c.fillRect(0, 0, width, height);
  const rand = mulberry32(hashSemilla(`suelo:${semilla}`));
  // Moteado: manchas suaves más claras y más oscuras, para que no sea un color plano.
  const lado = Math.max(width, height);
  for (let i = 0; i < 160; i++) {
    const r = lado * (0.02 + rand() * 0.06);
    const x = rand() * width;
    const y = rand() * height;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.5 ? rgb(0.88, 0.35) : rgb(1.08, 0.35));
    g.addColorStop(1, rgb(1, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Bosquecillos: grupos de árboles en la franja del borde, fuera de donde caen los edificios (más allá del 40 % desde el centro).
  const arbol = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x + r * 0.35, y + r * 0.35, r, 0, Math.PI * 2);
    c.fillStyle = 'rgba(10, 30, 12, 0.35)';
    c.fill();
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = `rgb(${30 + rand() * 25}, ${80 + rand() * 35}, ${40 + rand() * 20})`;
    c.fill();
    c.beginPath();
    c.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
    c.fillStyle = 'rgba(160, 210, 120, 0.25)';
    c.fill();
  };
  const fueraDelCentro = (x: number, y: number) => Math.max(Math.abs(x - width / 2) / width, Math.abs(y - height / 2) / height) > 0.4;
  for (let g = 0; g < 18; g++) {
    // Un punto del perímetro, metido hacia dentro como mucho un 6 %.
    const t = rand() * 4;
    const hondo = rand() * 0.06;
    const lado4 = Math.floor(t);
    const f = t - lado4;
    const gx = (lado4 === 0 ? f : lado4 === 1 ? 1 - hondo : lado4 === 2 ? 1 - f : hondo) * width;
    const gy = (lado4 === 0 ? hondo : lado4 === 1 ? f : lado4 === 2 ? 1 - hondo : 1 - f) * height;
    const radioGrupo = lado * (0.04 + rand() * 0.05);
    const arboles = 6 + Math.floor(rand() * 12);
    const tronco: [number, number, number][] = [];
    for (let i = 0; i < arboles; i++) {
      const a = rand() * Math.PI * 2;
      const d = radioGrupo * Math.sqrt(rand());
      const x = gx + Math.cos(a) * d;
      const y = gy + Math.sin(a) * d;
      if (fueraDelCentro(x, y)) tronco.push([x, y, lado * (0.011 + rand() * 0.008)]);
    }
    // De arriba abajo, para que las copas de delante tapen a las de detrás.
    tronco.sort((a, b) => a[1] - b[1]).forEach(([x, y, r]) => arbol(x, y, r));
  }
  fondoCacheado = { clave, lienzo };
  return lienzo;
}

/** Qué edificio se resalta: el elegido (`id`) con trazo fuerte y los demás de su tipo con trazo fino. */
export interface SeleccionEdificio { id: string; tipo: string }

export function pintarAsentamiento(
  ctx: CanvasRenderingContext2D,
  asentamiento: Asentamiento,
  trazado: TrazadoAsentamiento | undefined,
  seleccion?: SeleccionEdificio | null,
  mapa?: MapaGenerado | null,
  /** De minimapa (bajo la vista 3D, `src/ciudad3d/`): sin los textos del pie. */
  minimapa = false
): void {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;

  ctx.clearRect(0, 0, width, height);

  const { escala, centro: cx } = proyeccionAsentamiento(width, trazado);
  const cy = height / 2;
  const aPantalla = (p: Point): Point => ({ x: cx + p.x * escala, y: cy + p.y * escala });

  ctx.drawImage(fondoDeAsentamiento(width, height, mapa ? colorDelSueloEn(mapa, asentamiento.posicion) : null, asentamiento.id), 0, 0);

  if (!trazado) {
    ctx.fillStyle = '#1b1a17';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Asentamiento (${asentamiento.id}) · Criterio T2a`, 12, height - 24);
    return;
  }

  // Trazados
  dibujarAreas(ctx, trazado.caminos, aPantalla, escala, 'rgba(140, 118, 88, 0.55)');
  dibujarAreas(ctx, trazado.calles, aPantalla, escala, 'rgba(120, 92, 58, 0.75)');

  // Edificios internos
  const internos = (asentamiento.edificios || []).filter((e) => (e.ambito ?? 'asentamiento') !== 'mapa');
  const enPantalla = (id: string) => {
    const huella = trazado.huellas[id];
    if (!huella) return null;
    const origen = aPantalla({ x: huella.x, y: huella.y });
    return { x: origen.x, y: origen.y, ancho: huella.ancho * escala, alto: huella.alto * escala };
  };

  for (const edificio of [...internos.filter((e) => e.tipo === 'vivienda'), ...internos.filter((e) => e.tipo !== 'vivienda')]) {
    const huella = enPantalla(edificio.id);
    if (huella) dibujarEdificioLocal(ctx, edificio, huella);
  }

  if (seleccion) {
    for (const edificio of internos.filter((e) => e.tipo === seleccion.tipo)) {
      const huella = enPantalla(edificio.id);
      if (!huella) continue;
      const elegido = edificio.id === seleccion.id;
      ctx.strokeStyle = elegido ? '#ffd24a' : 'rgba(255, 210, 74, 0.7)';
      ctx.lineWidth = elegido ? 3 : 1.5;
      ctx.strokeRect(huella.x - 2, huella.y - 2, huella.ancho + 4, huella.alto + 4);
    }
  }

  // Muralla ENCIMA de todo: es lo que hay que juzgar de un vistazo (Consideraciones/Murallas_Definicion.md).
  dibujarMurallas(ctx, trazado.murallas, aPantalla, escala);

  // Texto
  if (minimapa) return;
  ctx.fillStyle = '#1b1a17';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`Asentamiento · Nivel ${asentamiento.nivel}`, 12, height - 24);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#4a4436';
  ctx.fillText('Vista de asentamiento (ciudad) · minas y cantera pertenecen a la región (mapa general)', 12, height - 8);
}
