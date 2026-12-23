import { contornosBosques, evaluarBioma, type MapaGenerado } from './terreno';
import { anchoDelRio, anchoJunto } from './terreno/tipos';
import { caravanaEnElMapa } from './mundo/caravanas';
import { radioDeProteccionMercenarios, radioZonaInicial, type ProyeccionJugador } from './apiCliente';
import type { Asentamiento, Sigilo, Edificio, MiradaIntel, NieblaProyectada, Point, RectanguloLocal, TrazadoAsentamiento, TrazadoMuralla } from './tiposDominio';
import {
  BIOMA_COLOR_SIMPLE,
  EDIFICIO_COLOR,
  NIEBLA,
  RECURSO_COLOR,
  RECURSO_NOMBRE,
  faccionColor,
} from './paletas';
import { dibujarIconoMapa } from './mundo/iconosMapa';
import { imagenDeSigilo } from './sigilo/lienzo';
import { capaDe, pintarSitiosDeAldea, type Cultivo, type SitiosDeAldea } from './mundo/fertilidad';
import { colorDelSueloEn, esDeCerca, hayArtefacto, pintarArbolesDelArtefacto, pintarSueloDelArtefacto, vistaDelLienzo } from './mundo/pintarArtefacto';
import { dibujarPueblosYObras } from './ui/pueblos';
import { dibujarAedasEnMapa } from './ui/aedas';
import { bandidosEnElMapa } from './mundo/bandidos';
import { partirFronteras, type ZonaDeFaccion } from './mundo/fronteras';
import { zonasDeLoRecordado } from './mundo/zonasRecordadas';
import { exploradoDe, pixelesDeFertilidad, RADIO_PARCELA, type Explorado } from './mundo/capasDelMapa';

/** px de pantalla por unidad con la que los glifos de las columnas salen a su tamaño de diseño (≈ la escala de visión en un portátil).
 * El héroe no tiene tamaño en el mundo, así que su glifo y su ruta se escalan con el zoom (`factorDeGlifo`) entre un mínimo y un máximo:
 * a px fijos, de cerca la columna quedaba enorme al lado de su ruta y de lejos tapaba media comarca. */
const ESCALA_GLIFO = 26;

/** Cuánto se escalan los glifos de columna, mira, destino y ruta a esta escala (0,5 de lejos, 1,4 como mucho de cerca). */
function factorDeGlifo(escala: number): number {
  return Math.max(0.5, Math.min(1.4, escala / ESCALA_GLIFO));
}

/** Recursos sin extensión en el mundo (una veta, un rebaño): de cerca se marcan con rombo y nombre, no con su círculo. */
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

const NODOS_PUNTUALES = new Set(['cobre', 'estano', 'hierro', 'oro']);
/** El icono de cada nodo de recurso de cerca (`mundo/iconosMapa.ts`): los metales como mena en su color y la piedra. */
const ICONO_DE_NODO: Record<string, string> = { cobre: 'mena', estano: 'mena', hierro: 'mena', oro: 'mena', piedra: 'piedra' };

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

/**
 * Un ejercito en el mapa: un RACIMO de rombos, uno por jugador que va en la columna (Doc 5.12.2), cada uno
 * desplazado medio ancho respecto al anterior — o sea, solapados al 50%. Asi el tamano del racimo dice de un
 * vistazo cuanta gente marcha ahi, que es justo lo que hace falta para decidir si plantarle cara.
 *
 * El racimo se recentra sobre `x` para que la POSICION del ejercito caiga en el medio y no en el primer
 * rombo, y se pinta de atras hacia delante para que el primero quede encima y se lea como una columna.
 *
 * Rombo y no triangulo (caravana) ni circulo (asentamiento) ni diamante rojo (campamento): las cuatro cosas
 * que se mueven o amenazan en este mapa tienen forma propia, para no depender del color. Mismo glifo, mismas
 * medidas y mismo orden de pintado que el cliente de administracion (`cliente/src/ui/canvas.ts`) — es
 * deliberadamente el MISMO dibujo, no una variante.
 */
/** Una columna en el mapa: el casco del héroe en el color de su Facción y, si marcha más de uno, cuántos son. */
function dibujarRacimoDeRombos(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  participantes: number,
  color: string,
  k = 1
): void {
  const lado = 20 * k;
  if (!dibujarIconoMapa(ctx, 'heroe', cx, cy, lado, color)) return;
  if (participantes > 1) {
    ctx.save();
    ctx.font = `bold ${Math.round(Math.max(9, 11 * k))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const x = cx + lado * 0.5;
    const y = cy - lado * 0.45;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10, 14, 23, 0.85)';
    ctx.strokeText(String(participantes), x, y);
    ctx.fillStyle = '#f4ead2';
    ctx.fillText(String(participantes), x, y);
    ctx.restore();
  }
}

const COLOR_CARAVANA_FUNDACION = '#e8c27a';

/** Lo que un ejército lleva enganchado, pegado DETRÁS de él (al lado contrario de hacia donde marcha; parado, abajo a la izquierda) y
 * movido con él: el carromato si es la Caravana de Fundación, un triángulo pequeño si son caravanas comerciales. */
function dibujarCaravanaDetras(ctx: CanvasRenderingContext2D, ejercito: { posicionActual: { x: number; y: number }; ruta?: { x: number; y: number }[] }, x: number, y: number, escalaCanvas: number, fundacion: boolean, k: number): void {
  const siguiente = ejercito.ruta?.find((p) => Math.hypot(p.x - ejercito.posicionActual.x, p.y - ejercito.posicionActual.y) > 0.01);
  let dx = -0.7, dy = 0.7;
  if (siguiente) {
    const vx = siguiente.x * escalaCanvas - x, vy = siguiente.y * escalaCanvas - y, n = Math.hypot(vx, vy) || 1;
    dx = -vx / n; dy = -vy / n;
  }
  const d = 17 * k, cx = x + dx * d, cy = y + dy * d;
  ctx.save();
  ctx.strokeStyle = 'rgba(241, 230, 200, 0.7)';
  ctx.lineWidth = Math.max(1, 1.2 * k);
  ctx.beginPath();
  ctx.moveTo(x + dx * 7 * k, y + dy * 7 * k);
  ctx.lineTo(cx - dx * 6 * k, cy - dy * 6 * k);
  ctx.stroke();
  ctx.restore();
  if (fundacion && dibujarIconoMapa(ctx, 'caravanaFundacion', cx, cy, 18 * k, COLOR_CARAVANA_FUNDACION)) return;
  const r = 3.5 * k;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy + r);
  ctx.lineTo(cx - r, cy + r);
  ctx.closePath();
  ctx.fillStyle = '#f1e6c8';
  ctx.fill();
  ctx.strokeStyle = '#1b1a17';
  ctx.lineWidth = 1;
  ctx.stroke();
}

const MARCADOR_COLOR = '#f1d38b'; // el mismo ocre que la previsualización de fundación

/** El "aquí estás tú": una mira sobre la columna del propio jugador, para no perderse en el mapa. Se pinta
 * ENCIMA de su racimo de rombos, que sigue diciendo cuánta gente marcha con él. */
function dibujarMarcadorJugador(ctx: CanvasRenderingContext2D, x: number, y: number, k = 1): void {
  // Por fuera del casco de la columna (20 k de lado): el anillo lo rodea sin taparlo.
  ctx.save();
  ctx.strokeStyle = MARCADOR_COLOR;
  ctx.lineWidth = Math.max(1.2, 2 * k);
  ctx.beginPath();
  ctx.arc(x, y, 15 * k, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 1.6 * k);
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 13 * k, y + dy * 13 * k);
    ctx.lineTo(x + dx * 19 * k, y + dy * 19 * k);
    ctx.stroke();
  }
  ctx.restore();
}

/** El destino fijado: un aspa dentro de un anillo punteado en el punto al que marcha la columna. La estela
 * hasta aquí ya la pinta el paso 15 (`ejercito.ruta`). */
function dibujarMarcadorDestino(ctx: CanvasRenderingContext2D, x: number, y: number, k = 1): void {
  ctx.save();
  ctx.strokeStyle = MARCADOR_COLOR;
  ctx.lineWidth = Math.max(1.2, 1.8 * k);
  ctx.setLineDash([4 * k, 3 * k]);
  ctx.beginPath();
  ctx.arc(x, y, 8 * k, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const a = 3.5 * k;
  ctx.beginPath();
  ctx.moveTo(x - a, y - a);
  ctx.lineTo(x + a, y + a);
  ctx.moveTo(x + a, y - a);
  ctx.lineTo(x - a, y + a);
  ctx.stroke();
  ctx.restore();
}

/**
 * Un asentamiento en el mapa general. Relleno = lo estás viendo (tuyo o avistado); hueco = lo RECUERDAS, y
 * puede haber cambiado desde entonces.
 *
 * El hueco no es decorativo: dice literalmente "aquí hay una ciudad, no sé cómo está ahora". Junto con el
 * filtro oscuro que la niebla le echa encima —lo recordado se pinta DEBAJO de la máscara, a propósito— es
 * todo lo que hace falta para que no se confunda con lo que está a la vista.
 */
function sigiloDe(proyeccion: ProyeccionJugador, faccionId: string): Sigilo | undefined {
  return proyeccion.facciones.find((f) => f.id === faccionId)?.sigilo;
}

/** Ancho en píxeles de lienzo del sigilo de un asentamiento (el alto es 1,2 veces: el escudo es más alto que ancho). Crece y mengua con el zoom como el punto de antes. */
const ANCHO_SIGILO = 26;

function dibujarAsentamiento(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  relleno: boolean,
  sigilo?: Sigilo
): void {
  // El sigilo COMPLETO de la Facción (escudo, campo, orla y emblema), como lo dibuja el cliente de administración. Mientras la imagen carga
  // (o si la Facción no tiene sigilo) queda el punto de siempre con el color de la Facción. Un asentamiento recordado (`!relleno`) va tenue.
  const imagen = sigilo ? imagenDeSigilo(sigilo, ANCHO_SIGILO * 3) : undefined;
  if (imagen) {
    const alto = ANCHO_SIGILO * 1.2;
    ctx.save();
    if (!relleno) ctx.globalAlpha = 0.55;
    ctx.drawImage(imagen, x - ANCHO_SIGILO / 2, y - alto / 2, ANCHO_SIGILO, alto);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  if (relleno) {
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#1b1a17';
    ctx.lineWidth = 1.5;
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
  }
  ctx.stroke();
}

/** La marca de una plaza con orden público roto (fase 4), junto a su sigilo: una bandera negra si está tomada por los rebeldes y una llama si tiene un levantamiento convocado. */
function dibujarMarcaDePlaza(ctx: CanvasRenderingContext2D, x: number, y: number, plaza: { tomada?: unknown; levantamiento?: unknown }): void {
  if (!plaza.tomada && !plaza.levantamiento) return;
  const bx = x + ANCHO_SIGILO / 2 + 1, by = y - ANCHO_SIGILO * 0.6;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#d8d2c4';
  ctx.fillStyle = plaza.tomada ? '#15110e' : '#e8761f';
  ctx.beginPath();
  if (plaza.tomada) { ctx.moveTo(bx, by + 14); ctx.lineTo(bx, by); ctx.lineTo(bx + 11, by + 4); ctx.lineTo(bx, by + 8); } else { ctx.moveTo(bx + 6, by); ctx.bezierCurveTo(bx + 12, by + 7, bx + 13, by + 10, bx + 6, by + 14); ctx.bezierCurveTo(bx - 1, by + 10, bx + 1, by + 7, bx + 6, by); }
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

/** Añade un contorno cerrado al camino actual, en píxeles del lienzo. */
export function trazarContorno(ctx: CanvasRenderingContext2D, contorno: readonly Point[], escalaCanvas: number): void {
  contorno.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * escalaCanvas, p.y * escalaCanvas) : ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas)));
  ctx.closePath();
}

/** La línea entre dos provincias de la misma Facción: fina, continua y medio transparente. */
function lineaDeProvincia(ctx: CanvasRenderingContext2D, puntos: readonly Point[], color: string, escalaCanvas: number): void {
  ctx.beginPath();
  puntos.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x * escalaCanvas, p.y * escalaCanvas) : ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas)));
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** La raya de un contorno ya trazado (`beginPath`…`closePath`): segmentada, de 4 px y solo por DENTRO (se recorta al contorno y se pinta
 * el doble de ancha). Donde chocan dos zonas, cada raya queda de su lado y se ven las dos. */
function trazoHaciaDentro(ctx: CanvasRenderingContext2D, color: string, segmentos: number[]): void {
  ctx.save();
  ctx.clip('evenodd');
  ctx.setLineDash(segmentos);
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();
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

/** Las capas que el jugador pone y quita en el modo mapa (`mundo/capasDelMapa.ts`). Las temáticas van encima de la niebla y solo sobre lo
 * explorado alguna vez. */
export interface CapasTematicas {
  /** Sin los nombres de los nodos (de cerca). */
  sinNombres?: boolean;
  /** Solo terreno, ríos, caminos y niebla: lo demás lo pone encima quien lo pide. */
  soloSuelo?: boolean;
  /** La fertilidad del suelo para un cultivo (de serie, el trigo), con el corte de la aldea agrícola. */
  fertilidad?: { minimaAldea: number; cultivo?: Cultivo };
  /** Las parcelas de bosque, con lo que se sabe de cada una. */
  parcelas?: { estadoDe: (parcela: { id: string; centro: Point }) => 'libre' | 'ocupada' | 'ajena' };
}

/** La última capa de fertilidad compuesta: cambia con lo explorado, no con la cámara. */
let ultimaFertilidad: { mapa: MapaGenerado; celdas: string; minima: number; raster: object; capa: HTMLCanvasElement } | null = null;

function pintarFertilidad(ctx: CanvasRenderingContext2D, mapa: MapaGenerado, niebla: NieblaProyectada | undefined, explorado: Explorado, minima: number, escalaCanvas: number, cultivo: Cultivo = 'trigo'): void {
  // la capa del cultivo elegido; un artefacto sin ella (de antes de la tanda 69 o del motor b55e90f) cae en la del trigo
  const f = capaDe(mapa, cultivo) ?? mapa.rasters?.fertilidad;
  if (!f) return;
  const celdas = niebla?.celdas ?? '*';
  let u = ultimaFertilidad;
  if (!u || u.mapa !== mapa || u.celdas !== celdas || u.minima !== minima || u.raster !== f) {
    const capa = document.createElement('canvas');
    capa.width = f.columnas;
    capa.height = f.filas;
    const cctx = capa.getContext('2d')!;
    const img = cctx.createImageData(f.columnas, f.filas);
    img.data.set(pixelesDeFertilidad(f, mapa.rasters?.terreno, explorado, minima));
    cctx.putImageData(img, 0, 0);
    u = ultimaFertilidad = { mapa, celdas, minima, raster: f, capa };
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(u.capa, 0, 0, f.columnas * f.celda * escalaCanvas, f.filas * f.celda * escalaCanvas);
  ctx.restore();
}

const COLOR_PARCELA = { libre: [96, 200, 84], ocupada: [222, 170, 82], ajena: [196, 92, 74] } as const;

/** Las parcelas de bosque exploradas a la vista: su círculo de 4 u, más lleno cuanto más denso (la madera que daría su Leñera); verdes las
 * libres, ámbar las que ya tienen tu Leñera, rojas las de la zona de otra plaza. Una pasada por estado y grado de densidad. */
function pintarParcelas(
  ctx: CanvasRenderingContext2D,
  mapa: MapaGenerado,
  explorado: Explorado,
  estadoDe: NonNullable<CapasTematicas['parcelas']>['estadoDe'],
  aLaVista: (p: Point, margen?: number) => boolean,
  escalaCanvas: number,
): void {
  const r = Math.max(1.6, RADIO_PARCELA * escalaCanvas);
  const grupos = new Map<string, Point[]>();
  for (const q of mapa.parcelas ?? []) {
    if (!aLaVista(q.centro, RADIO_PARCELA) || !explorado(q.centro.x, q.centro.y)) continue;
    const clave = `${estadoDe(q)}|${Math.min(3, Math.floor(q.densidad * 4))}`;
    let g = grupos.get(clave);
    if (!g) grupos.set(clave, (g = []));
    g.push(q.centro);
  }
  ctx.save();
  for (const [clave, puntos] of grupos) {
    const [estado, grado] = clave.split('|') as [keyof typeof COLOR_PARCELA, string];
    const [cr, cg, cb] = COLOR_PARCELA[estado];
    ctx.beginPath();
    for (const p of puntos) {
      ctx.moveTo(p.x * escalaCanvas + r, p.y * escalaCanvas);
      ctx.arc(p.x * escalaCanvas, p.y * escalaCanvas, r, 0, Math.PI * 2);
    }
    ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${0.1 + 0.1 * Number(grado)})`;
    ctx.fill();
    if (r >= 3) {
      ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.8)`;
      ctx.lineWidth = r >= 10 ? 1.5 : 1;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function pintarTerreno(
  ctx: CanvasRenderingContext2D, 
  mapa: MapaGenerado, 
  proyeccion: ProyeccionJugador,
  escalaCanvas: number,
  permitirGeneral = true,
  capas: CapasTematicas = {}
): void {
  // La cámara del mapa (`ui/pantallaMapa.ts`) ya dejó en `ctx` su transformación: aquí se pinta en unidades × `escalaCanvas` y la vista
  // dice qué parte del mundo cae en el lienzo y a qué escala (de lejos o de cerca). Lo que cae fuera no se recorre. Lo que el jugador no
  // ve lo tapa la niebla, como en cualquier otra vista. Lo usa el modo mapa; el modo mundo es 3D (`src/mundo3d/`), con las mismas capas a
  // cada lado de la niebla.
  const vista = vistaDelLienzo(ctx, escalaCanvas);
  /** ¿Cae `p` en lo que se pinta, con `margen` unidades de holgura? Lo de fuera ni se recorre: con el mundo entero son miles de vértices. */
  const aLaVista = (p: Point, margen = 0): boolean =>
    p.x >= vista.x0 - margen && p.x <= vista.x1 + margen && p.y >= vista.y0 - margen && p.y <= vista.y1 + margen;
  const artefacto = hayArtefacto(mapa);
  const cerca = artefacto && esDeCerca(mapa, escalaCanvas);
  const k = factorDeGlifo(escalaCanvas);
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

  // 4. DIBUJAR NODOS DE RECURSOS. De lejos, su icono pequeño (como el admin); de cerca, a escala: las parcelas como su círculo de 4 u, la piedra como roca y
  // los metales como rombo con su nombre (estos no tienen extensión en el mundo, se marcan en px fijos).
  for (const nodo of general || capas.soloSuelo ? [] : mapa.nodos) {
    if (!aLaVista(nodo.posicion, 6)) continue;
    const x = nodo.posicion.x * escalaCanvas;
    const y = nodo.posicion.y * escalaCanvas;
    const color = nodo.tipo === 'piedra' ? '#b9b4aa' : RECURSO_COLOR[nodo.tipo] || '#fff';
    ctx.beginPath();
    if (!cerca && dibujarIconoMapa(ctx, ICONO_DE_NODO[nodo.tipo] ?? '', x, y, 12, color)) {
      // De lejos, como el admin: el icono pequeño, sin nombre.
    } else if (!cerca) {
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else if (dibujarIconoMapa(ctx, ICONO_DE_NODO[nodo.tipo] ?? '', x, y, Math.max(14, 16 * k), color)) {
      if (capas.sinNombres) continue;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 14, 23, 0.8)';
      const etiqueta = RECURSO_NOMBRE[nodo.tipo] ?? nodo.tipo;
      const dy = Math.max(14, 16 * k) / 2 + 2;
      ctx.strokeText(etiqueta, x, y + dy);
      ctx.fillStyle = '#f4ead2';
      ctx.fillText(etiqueta, x, y + dy);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    } else if (nodo.tipo === 'piedra') {
      const r = Math.max(4, 1.2 * escalaCanvas);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const f = 0.75 + 0.25 * Math.sin(k * 2.3 + nodo.posicion.x);
        if (k === 0) ctx.moveTo(x + Math.cos(a) * r * f, y + Math.sin(a) * r * f);
        else ctx.lineTo(x + Math.cos(a) * r * f, y + Math.sin(a) * r * f);
      }
      ctx.closePath();
      ctx.fillStyle = '#8d8d8d';
      ctx.fill();
      ctx.strokeStyle = '#3b3b3b';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (NODOS_PUNTUALES.has(nodo.tipo)) {
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 6, y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#1b1a17';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (capas.sinNombres) continue;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 14, 23, 0.8)';
      ctx.strokeText(nodo.tipo, x, y + 8);
      ctx.fillStyle = '#f4ead2';
      ctx.fillText(nodo.tipo, x, y + 8);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    } else {
      ctx.arc(x, y, Math.max(3, 4 * escalaCanvas), 0, Math.PI * 2);
      ctx.fillStyle = color + '44';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // ---------------------------------------------------------------------------------------------------
  // A PARTIR DE AQUI, EL ORDEN DE CAPAS ES LA NIEBLA DE GUERRA, no una preferencia estetica.
  //
  // Lo que se pinta ANTES de la mascara queda tapado donde nunca se estuvo y oscurecido donde solo se
  // recuerda; lo que se pinta DESPUES se ve tal cual. Asi que el criterio es:
  //
  //   - Antes  -> geografia y lo que solo se RECUERDA. Un camino que recorriste hace rato se ve como se ve
  //               todo lo demas de esa zona: a media luz.
  //   - Despues -> lo tuyo y lo que estas VIENDO ahora mismo. El servidor ya se ha encargado de que aqui no
  //               llegue nada que no puedas ver, asi que taparlo seria taparte tu propia informacion.
  //
  // Y de que lado cae cada cosa lo decide la regla con que el SERVIDOR la filtra, no su aspecto: los caminos
  // viajan por lo explorado (van antes), los campamentos de bandidos por lo que se ve ahora (van despues).
  //
  // Mover una capa de un lado al otro cambia lo que el jugador sabe. No es refactor.
  // ---------------------------------------------------------------------------------------------------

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
  if (capas.soloSuelo) { ponerNiebla(); return; }

  // 6. FRONTERAS AJENAS. Van BAJO la mascara a proposito, y ahi esta la gracia: del contorno solo se llega a
  // ver el tramo que cae en tierra explorada. Pasar cerca de una frontera te enseña ESE tramo, no el mapa
  // politico entero — que es justo como funcionaria de verdad.
  //
  // Silueta real (recortada contra sus vecinos) la de una plaza que ves; la de una que solo recuerdas, de la que el
  // servidor guarda el radio, su disco recortado como lo recorta el motor contra los de otras Facciones que conoces
  // (`mundo/zonasRecordadas.ts`): donde chocan dos zonas se ve la frontera, no dos circulos solapados.
  // Las zonas de una misma Facción van FUSIONADAS (`mundo/fronteras.ts`): un relleno por Facción, la frontera solo por fuera y una línea
  // tenue entre sus provincias. La frontera exterior de lo tuyo la traza la zona fusionada (paso 9); tus líneas entre provincias, encima de
  // ella, después.
  const conZonaPropia = (proyeccion.zonasFusionadas || []).some((z) => z.faccionId === proyeccion.faccionId && z.contornos.length > 0);
  // con las plazas propias (la de dentro no va entre las avistadas): una zona recordada vecina no se mete en la tuya
  const recordadas = zonasDeLoRecordado(proyeccion.asentamientosAvistados, proyeccion.asentamientosConocidos, [...(proyeccion.asentamientos ?? []), ...(proyeccion.plazasPropias ?? [])]);
  const zonas: (ZonaDeFaccion & { recordada: boolean; color: string })[] = [
    ...(proyeccion.asentamientosAvistados || []).filter((a) => a.zona?.length).map((a) => ({ faccionId: a.faccionId || `sin-${a.id}`, contornos: a.zona, recordada: false, color: faccionColor(a.faccionId, proyeccion.facciones) })),
    ...(proyeccion.asentamientosConocidos || []).flatMap((c) => {
      const zona = recordadas.get(c.asentamientoId);
      return zona ? [{ faccionId: c.faccionId || `sin-${c.asentamientoId}`, contornos: [zona], recordada: false, color: faccionColor(c.faccionId, proyeccion.facciones) }] : [];
    }),
  ];
  const deEstaFaccion = new Map<string, typeof zonas>();
  for (const z of zonas) deEstaFaccion.set(z.faccionId, [...(deEstaFaccion.get(z.faccionId) ?? []), z]);
  for (const [faccionId, lista] of deEstaFaccion) {
    if (conZonaPropia && faccionId === proyeccion.faccionId) continue;
    ctx.beginPath();
    for (const z of lista) for (const c of z.contornos) trazarContorno(ctx, c, escalaCanvas);
    ctx.fillStyle = lista[0]!.color + '22';
    ctx.fill('nonzero');
  }
  const provinciasPropias: { puntos: Point[]; color: string }[] = [];
  for (const t of partirFronteras(zonas)) {
    const z = zonas[t.zona]!, mia = z.faccionId === proyeccion.faccionId;
    if (t.tipo === 'interior') {
      if (mia) provinciasPropias.push({ puntos: t.puntos, color: z.color });
      else lineaDeProvincia(ctx, t.puntos, z.color, escalaCanvas);
    } else if (!(mia && conZonaPropia)) {
      // la frontera, solo por dentro de su zona: se recorta a su contorno y se pinta el doble de ancha
      ctx.save();
      ctx.beginPath();
      for (const c of z.contornos) trazarContorno(ctx, c, escalaCanvas);
      ctx.clip();
      ctx.beginPath();
      t.puntos.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x * escalaCanvas, p.y * escalaCanvas) : ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas)));
      ctx.setLineDash(z.recordada ? [3, 5] : [10, 6]);
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 7. ASENTAMIENTOS RECORDADOS: los que se vieron alguna vez y ahora no se ven. Huecos, y debajo de la
  // mascara para que les caiga el filtro oscuro — que es exactamente lo que son, informacion de anoche.
  for (const conocido of proyeccion.asentamientosConocidos || []) {
    dibujarAsentamiento(
      ctx,
      conocido.posicion.x * escalaCanvas,
      conocido.posicion.y * escalaCanvas,
      faccionColor(conocido.faccionId, proyeccion.facciones),
      false,
      sigiloDe(proyeccion, conocido.faccionId)
    );
  }

  // 8. >>> LA NIEBLA <<<
  ponerNiebla();

  // 8b. LAS CAPAS QUE SE PONEN Y QUITAN (modo mapa): fertilidad y parcelas de bosque. Encima de la niebla para que se lean igual en lo que se
  // ve que en lo que se recuerda, pero solo sobre lo explorado alguna vez: son geografía, y de lo no explorado no se sabe ni eso.
  if (capas.fertilidad || capas.parcelas) {
    const explorado = sinNiebla ? () => true : exploradoDe(proyeccion.exploracion);
    if (capas.fertilidad) pintarFertilidad(ctx, mapa, proyeccion.exploracion, explorado, capas.fertilidad.minimaAldea, escalaCanvas, capas.fertilidad.cultivo);
    if (capas.parcelas) pintarParcelas(ctx, mapa, explorado, capas.parcelas.estadoDe, aLaVista, escalaCanvas);
  }

  // 9. ZONAS DE INFLUENCIA FUSIONADAS (solo la propia)
  for (const zona of proyeccion.zonasFusionadas || []) {
    if (zona.contornos.length === 0) continue;
    const color = faccionColor(zona.faccionId, proyeccion.facciones);
    ctx.beginPath();
    for (const contorno of zona.contornos) {
      contorno.forEach((p, i) => {
        const x = p.x * escalaCanvas;
        const y = p.y * escalaCanvas;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
    ctx.fillStyle = color + '33'; // 20% alpha hex
    ctx.fill('evenodd');
    trazoHaciaDentro(ctx, color, [10, 6]);
  }
  for (const l of provinciasPropias) lineaDeProvincia(ctx, l.puntos, l.color, escalaCanvas);

  // 10. EDIFICIOS DEL MAPA (Minas, Canteras...) — solo de asentamientos propios
  const tamanoEdificio = 6;
  for (const asentamiento of proyeccion.asentamientos || []) {
    for (const edificio of asentamiento.edificios || []) {
      if ((edificio.ambito ?? 'asentamiento') !== 'mapa') continue;
      const x = edificio.posicion.x * escalaCanvas;
      const y = edificio.posicion.y * escalaCanvas;
      const color = EDIFICIO_COLOR[edificio.tipo] || '#fff';

      ctx.lineWidth = 1;
      ctx.strokeStyle = color;

      if (edificio.estado === 'activo') {
        ctx.fillStyle = color;
        ctx.fillRect(x - tamanoEdificio / 2, y - tamanoEdificio / 2, tamanoEdificio, tamanoEdificio);
      } else if (edificio.estado === 'en_construccion') {
        ctx.fillStyle = color + '88';
        ctx.fillRect(x - tamanoEdificio / 2, y - tamanoEdificio / 2, tamanoEdificio, tamanoEdificio);
        ctx.strokeRect(x - tamanoEdificio / 2, y - tamanoEdificio / 2, tamanoEdificio, tamanoEdificio);
      } else {
        ctx.strokeRect(x - tamanoEdificio / 2, y - tamanoEdificio / 2, tamanoEdificio, tamanoEdificio);
      }
    }
  }

  // 11. ASENTAMIENTOS PROPIOS
  for (const asentamiento of proyeccion.asentamientos || []) {
    dibujarAsentamiento(
      ctx,
      asentamiento.posicion.x * escalaCanvas,
      asentamiento.posicion.y * escalaCanvas,
      faccionColor(asentamiento.faccionId, proyeccion.facciones),
      true,
      sigiloDe(proyeccion, asentamiento.faccionId)
    );
    dibujarMarcaDePlaza(ctx, asentamiento.posicion.x * escalaCanvas, asentamiento.posicion.y * escalaCanvas, asentamiento);
  }

  // 12. ASENTAMIENTOS AVISTADOS: los ajenos que se ven AHORA. Mismo glifo relleno que los propios —es la
  // misma clase de cosa y el color de su Faccion ya dice que no es tuya—, a diferencia de los recordados,
  // que van huecos. Lo que llega de ellos es su ficha y nada mas: la redaccion la hizo el servidor.
  for (const avistado of proyeccion.asentamientosAvistados || []) {
    dibujarAsentamiento(
      ctx,
      avistado.posicion.x * escalaCanvas,
      avistado.posicion.y * escalaCanvas,
      faccionColor(avistado.faccionId, proyeccion.facciones),
      true,
      sigiloDe(proyeccion, avistado.faccionId)
    );
    dibujarMarcaDePlaza(ctx, avistado.posicion.x * escalaCanvas, avistado.posicion.y * escalaCanvas, avistado);
  }

  // 13. RUTAS EN TRÁNSITO (Rastros tenues, discontinuos). El grosor y el trazo van con el zoom, como el glifo de la columna.
  const anchoRuta = Math.max(1.2, 2.2 * k);
  const trazoRuta = [7 * k, 5 * k];
  ctx.strokeStyle = 'rgba(241, 230, 200, 0.35)';
  ctx.lineWidth = anchoRuta;
  ctx.setLineDash(trazoRuta);
  for (const caravana of proyeccion.caravanas || []) {
    if (!caravana.ruta || caravana.ruta.length < 2 || !caravanaEnElMapa(caravana)) continue;
    ctx.beginPath();
    caravana.ruta.forEach((p, i) => {
      const x = p.x * escalaCanvas;
      const y = p.y * escalaCanvas;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // 13b. PUEBLOS Y OBRAS DE MAPA (extractores, aldeas agrícolas y sus obras): `ui/pueblos.ts`.
  dibujarPueblosYObras(ctx, proyeccion, escalaCanvas, k);
  // 13c. AEDAS ITINERANTES (una lira): `ui/aedas.ts`.
  dibujarAedasEnMapa(ctx, proyeccion, escalaCanvas, k);

  // 14. CARAVANAS (Triángulos identificables por color de origen). Las enganchadas a un ejército van pegadas detrás de él (16); la de
  // fundación suelta, con su carromato. Las que esperan dentro de su plaza, su pueblo o una parada no están en el mapa (`caravanaEnElMapa`).
  const adjuntas = new Set((proyeccion.ejercitos || []).flatMap((e) => [...(e.caravanasAdjuntasIds ?? []), ...(e.caravanaFundacionId ? [e.caravanaFundacionId] : [])]));
  for (const caravana of proyeccion.caravanas || []) {
    if (adjuntas.has(caravana.id) || !caravanaEnElMapa(caravana)) continue;
    const x = caravana.posicionActual.x * escalaCanvas;
    const y = caravana.posicionActual.y * escalaCanvas;

    const origenCaravana = proyeccion.asentamientos.find((a) => a.id === caravana.origenAsentamientoId);
    const color = faccionColor(origenCaravana ? origenCaravana.faccionId : (proyeccion.faccionId ?? ''), proyeccion.facciones);
    if (caravana.tipo === 'construccion' && dibujarIconoMapa(ctx, 'caravanaFundacion', x, y, 16 * k, COLOR_CARAVANA_FUNDACION)) continue;

    const r = 4.5 * k;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.lineTo(x - r, y + r);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#1b1a17';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 15. TU COLUMNA: rastro de su ruta, discontinuo como el de las caravanas pero más visible (es por donde vas a ir); las de los demás miembros de la Facción no llevan rastro
  ctx.strokeStyle = 'rgba(241, 230, 200, 0.6)';
  ctx.lineWidth = anchoRuta;
  ctx.setLineDash(trazoRuta);
  // Una columna que entró en un lugar no está en el mapa (`dentroDe`): ni su ruta ni su rombo.
  const enElMapa = (proyeccion.ejercitos || []).filter((e) => !e.dentroDe && !e.enBatalla);
  for (const ejercito of enElMapa) {
    // Estacionado acampo: no tiene trayecto pendiente que ensenar. Marchando y regresando si.
    if (ejercito.estado === 'estacionado' || !ejercito.ruta || ejercito.ruta.length < 2) continue;
    if (!ejercito.participantes.some((p) => p.heroeId === proyeccion.heroeId)) continue;
    ctx.beginPath();
    ejercito.ruta.forEach((p, i) => {
      const x = p.x * escalaCanvas;
      const y = p.y * escalaCanvas;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  ctx.setLineDash([]);

  // 16. EJERCITOS (racimos de rombos, uno por jugador de la columna) + de quien es la tierra que pisan
  for (const ejercito of enElMapa) {
    // El color sale del asentamiento de ORIGEN, como en las caravanas, con `faccionId` de reserva por si ese
    // asentamiento ya no existe (a un ejercito se le puede caer la ciudad de la que salio).
    const origen = proyeccion.asentamientos.find((a) => a.id === ejercito.origenAsentamientoId);
    const color = faccionColor(origen ? origen.faccionId : (ejercito.faccionId ?? proyeccion.faccionId ?? ''), proyeccion.facciones);
    const x = ejercito.posicionActual.x * escalaCanvas;
    const y = ejercito.posicionActual.y * escalaCanvas;
    const lleva = new Set(ejercito.caravanasAdjuntasIds ?? []);
    // La de fundación viene aparte, en `caravanaFundacionId`; de reserva, la `adjunta` cuyo titular va en la columna.
    const fundacion = !!ejercito.caravanaFundacionId || (proyeccion.caravanas || []).some((c) => c.tipo === 'construccion' && (lleva.has(c.id) || (c.estado === 'adjunta' && !!c.titularId && ejercito.participantes.some((x) => x.heroeId === c.titularId))));
    if (fundacion || lleva.size > 0) dibujarCaravanaDetras(ctx, ejercito, x, y, escalaCanvas, fundacion, k);
    dibujarRacimoDeRombos(ctx, x, y, ejercito.participantes.length, color, k);

    // "Estas en tierra de Troya". Solo cuando la tierra es AJENA: marcharse por la propia o por campo
    // abierto no es noticia, y una etiqueta bajo cada columna en todo momento seria ruido. Lo dice el
    // servidor (`territorioPorEjercito`), que es quien puede saberlo aunque la ciudad que manda ahi no se
    // vea — una capital vigila 240 y una columna ve 150.
    const duena = proyeccion.territorioPorEjercito?.[ejercito.id];
    if (duena !== undefined && duena !== proyeccion.faccionId) {
      const suya = proyeccion.facciones.find((f) => f.id === duena);
      const etiqueta = `⚑ ${suya ? suya.nombre : duena}`;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      // Contorno oscuro debajo del texto: el mapa va de verde claro a niebla casi negra, y sin el la
      // etiqueta se pierde en la mitad de los fondos.
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 14, 23, 0.85)';
      ctx.strokeText(etiqueta, x, y + 9 * k);
      ctx.fillStyle = faccionColor(duena, proyeccion.facciones);
      ctx.fillText(etiqueta, x, y + 9 * k);
      ctx.lineWidth = 1;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
  }

  // 17. EJERCITOS AVISTADOS: los ajenos que se ven ahora mismo (Doc 5.12.7). Mismo glifo que los propios —
  // es la misma clase de cosa— y el color de su Faccion ya dice que no es tuyo. Sin rastro de ruta, y no por
  // simplificar: su ruta NO viaja en la proyeccion, porque seria leerle el plan de campana. Que no dejen
  // estela es exactamente lo que se sabe de ellos.
  //
  // Y sin memoria, a diferencia de los asentamientos: de un ejercito no se guarda "ultimo conocido". Tiene
  // sentido — una ciudad sigue donde estaba, una columna en marcha no.
  for (const avistado of proyeccion.ejercitosAvistados || []) {
    if (avistado.caravanaFundacionId || avistado.caravanasAdjuntasIds.length > 0) dibujarCaravanaDetras(ctx, avistado, avistado.posicionActual.x * escalaCanvas, avistado.posicionActual.y * escalaCanvas, escalaCanvas, !!avistado.caravanaFundacionId, k);
    dibujarRacimoDeRombos(
      ctx,
      avistado.posicionActual.x * escalaCanvas,
      avistado.posicionActual.y * escalaCanvas,
      avistado.participantes,
      faccionColor(avistado.faccionId, proyeccion.facciones),
      k
    );
  }

  // 17b. FORMACIONES EN CAMPO (anillo discontinuo): columnas quietas que esperan a ser tres para ser un ejército (backend Doc 5.14.4). Las
  // propias y las avistadas; es lo que le dice a otro jugador de su Facción que hay algo a lo que unirse.
  const formaciones = [...enElMapa.filter((e) => e.formacion), ...(proyeccion.ejercitosAvistados || []).filter((e) => e.enFormacion)];
  for (const f of formaciones) {
    ctx.beginPath();
    ctx.arc(f.posicionActual.x * escalaCanvas, f.posicionActual.y * escalaCanvas, 11 * k, 0, Math.PI * 2);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = faccionColor(f.faccionId, proyeccion.facciones);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 17c. BATALLAS DE UNITY (espadas cruzadas): el punto donde se libra, o la plaza asediada. En lugar de las columnas que combaten
  // (el backend no las manda mientras dura). En verde la tuya, donde combates.
  for (const batalla of proyeccion.batallas || []) {
    const x = batalla.punto.x * escalaCanvas;
    const y = batalla.punto.y * escalaCanvas;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = batalla.ladoPropio ? '#2f6b3a' : '#8a3b12';
    ctx.fill();
    ctx.strokeStyle = '#f4ead2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 5);
    ctx.lineTo(x + 5, y + 5);
    ctx.moveTo(x + 5, y - 5);
    ctx.lineTo(x - 5, y + 5);
    ctx.stroke();
  }

  // 18. CAMPAMENTOS DE BANDIDOS (diamantes rojos). Van SOBRE la niebla: el servidor solo manda los que la
  // Faccion esta viendo AHORA —no tienen memoria, como los ejercitos avistados y a diferencia de los
  // asentamientos—, asi que taparlos seria taparle al jugador informacion que acaba de ganarse.
  for (const campamento of bandidosEnElMapa(proyeccion)) {
    const x = campamento.posicion.x * escalaCanvas;
    const y = campamento.posicion.y * escalaCanvas;
    // oscuro con halo rojo: el rojo puede ser el color de una Facción; los de descontento, negros con halo claro (bandera negra)
    if (campamento.origen === 'descontento') dibujarIconoMapa(ctx, 'bandidos', x, y, 22 * k, '#15110e', '#d8d2c4');
    else dibujarIconoMapa(ctx, 'bandidos', x, y, 22 * k, '#2a2320', '#c0392b');
  }

  // 18b. CAMPAMENTOS DE MERCENARIOS (tienda parda) y ALIJOS (punto dorado), backend 2026-10-04 (Doc 1.9b). Los
  // campamentos se conocen como un camino —no se mueven ni desaparecen— y los alijos solo viajan si están a la vista.
  for (const campamento of proyeccion.campamentosMercenarios || []) {
    const x = campamento.posicion.x * escalaCanvas;
    const y = campamento.posicion.y * escalaCanvas;
    // Como en el cliente admin: cuadrado azul con el anillo de protección (nadie inicia un combate dentro, D78).
    ctx.beginPath();
    ctx.arc(x, y, radioDeProteccionMercenarios() * escalaCanvas, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(46, 94, 140, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    dibujarIconoMapa(ctx, 'mercenarios', x, y, 24 * k, '#6fa3d6');
  }
  // 18c. LOS CAMPAMENTOS DE CERCO, con el color de su Facción y apartados de la ciudad lo justo para que se vean los dos iconos.
  for (const cerco of proyeccion.cercos ?? []) {
    const ciudad = [...proyeccion.asentamientosAvistados.map((a) => ({ id: a.id, posicion: a.posicion })), ...proyeccion.asentamientosConocidos.map((a) => ({ id: a.asentamientoId, posicion: a.posicion }))].find((a) => a.id === cerco.asentamientoId)?.posicion ?? cerco.posicion;
    const dx = (cerco.posicion.x - ciudad.x) * escalaCanvas, dy = (cerco.posicion.y - ciudad.y) * escalaCanvas, d = Math.hypot(dx, dy) || 1, aparta = Math.max(1, (26 * k) / d);
    dibujarIconoMapa(ctx, 'mercenarios', ciudad.x * escalaCanvas + dx * aparta, ciudad.y * escalaCanvas + dy * aparta, 20 * k, faccionColor(cerco.atacanteId, proyeccion.facciones));
  }
  for (const alijo of proyeccion.alijos || []) {
    dibujarIconoMapa(ctx, 'alijo', alijo.posicion.x * escalaCanvas, alijo.posicion.y * escalaCanvas, 16 * k, '#e0b422');
  }

  // 19. TÚ Y TU DESTINO. Encima de todo: la mira sobre la columna del propio jugador (para ubicarse de un
  // vistazo) y, si va en marcha, un aspa en el punto al que se dirige — el último vértice de su ruta.
  const miColumna = enElMapa.find((ejercito) => ejercito.participantes.some((p) => p.heroeId === proyeccion.heroeId));
  if (miColumna) {
    dibujarMarcadorJugador(ctx, miColumna.posicionActual.x * escalaCanvas, miColumna.posicionActual.y * escalaCanvas, k);
    if (miColumna.estado !== 'estacionado' && miColumna.ruta && miColumna.ruta.length >= 2) {
      const destino = miColumna.ruta[miColumna.ruta.length - 1]!;
      dibujarMarcadorDestino(ctx, destino.x * escalaCanvas, destino.y * escalaCanvas, k);
    }
  }
}

/**
 * Las Miradas de las tabernas sobre el mapa (Doc 5.12.10): un círculo con su cuenta atrás mientras están abiertas y, tras caducar, un
 * anillo discontinuo tenue mientras la zona sigue vedada. `centroElegido` es el punto que el jugador está eligiendo para la próxima.
 */
export function pintarMiradas(
  ctx: CanvasRenderingContext2D,
  miradas: readonly MiradaIntel[],
  instante: number,
  escalaCanvas: number,
  elegida?: { centro: Point; radio: number } | null
): void {
  ctx.save();
  for (const m of miradas) {
    const x = m.centro.x * escalaCanvas;
    const y = m.centro.y * escalaCanvas;
    const radio = m.radio * escalaCanvas;
    const abierta = m.expiraEn > instante;
    ctx.beginPath();
    ctx.arc(x, y, radio, 0, Math.PI * 2);
    if (abierta) {
      ctx.fillStyle = 'rgba(120, 190, 230, 0.10)';
      ctx.fill();
      ctx.strokeStyle = '#7cc4ea';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(180, 180, 180, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = abierta ? '#cfeaf8' : 'rgba(200, 200, 200, 0.7)';
    const minutos = Math.max(0, Math.ceil(((abierta ? m.expiraEn : m.libreEn) - instante) / 60_000));
    ctx.fillText(`${abierta ? '👁' : '⏳'} ${minutos} min`, x, y);
  }
  if (elegida) {
    ctx.beginPath();
    ctx.arc(elegida.centro.x * escalaCanvas, elegida.centro.y * escalaCanvas, elegida.radio * escalaCanvas, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(241, 211, 139, 0.14)';
    ctx.fill();
    ctx.setLineDash([8, 5]);
    ctx.strokeStyle = '#f1d38b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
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
