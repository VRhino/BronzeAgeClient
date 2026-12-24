import type { MapaGenerado } from './terreno';
import { radioZonaInicial } from './apiCliente';
import type { Asentamiento, Edificio, Point, RectanguloLocal, TrazadoAsentamiento, TrazadoMuralla } from './tiposDominio';
import { EDIFICIO_COLOR, RECURSO_NOMBRE } from './paletas';
import { pintarSitiosDeAldea, type SitiosDeAldea } from './mundo/fertilidad';
import { colorDelSueloEn } from './mundo/pintarArtefacto';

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

/** Añade un contorno cerrado al camino actual, en píxeles del lienzo. */
export function trazarContorno(ctx: CanvasRenderingContext2D, contorno: readonly Point[], escalaCanvas: number): void {
  contorno.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * escalaCanvas, p.y * escalaCanvas) : ctx.lineTo(p.x * escalaCanvas, p.y * escalaCanvas)));
  ctx.closePath();
}

function hexToRgb(hex: string): readonly [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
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
