// El suelo de la plaza: un plano con una textura pintada una vez en un lienzo 2D. Lleva el color del terreno donde está la plaza (el del mapa),
// moteado; el disco urbano pisado; la tierra pisada bajo las calles y los caminos (la calzada va encima, en `calzada.ts`); la tierra apisonada
// bajo cada edificio; los campos en surcos de las granjas; el césped de los parques y las losas de las plazas.
import * as THREE from 'three';
import { CIUDAD3D, COLOR } from './config';
import { hash3, type CiudadEnVista } from './estado';
import type { Manzanas } from './manzanas';
import { mezclar } from './piezas';

// El suelo de las ciudades altas (Víctor, 2026-11-16: «el marrón de la base de los edificios afea la ciudad de niveles altos»): en los niveles 1 y 2
// la tierra parda de siempre; en el 3, más clara y menos opaca; en el 4 y el 5 cada parcela según lo que es: lo público y lo monumental,
// enlosado claro con su borde; las viviendas, un patio de tierra encalada con césped y un bancal; los talleres, tierra clara. El halo pisado
// y la tierra bajo las calles, más claros y suaves.

/** Los edificios públicos y monumentales, que en las ciudades altas van sobre enlosado. */
const PUBLICOS = new Set(['centroUrbano', 'palacio', 'salaConsejo', 'maravilla', 'mercado', 'almacen', 'granero', 'barracon', 'caballerizas', 'galeriaDeTiro', 'albergueCaravanas', 'estatua', 'torreHomenaje']);
/** Los que pintan su propio suelo (campos, césped, losas) y se quedan como están. */
const PROPIOS = new Set(['granja', 'parque', 'plaza', 'patioDeGremios']);

/** Lo que se pinta bajo una parcela: tierra (de un color y una opacidad), enlosado o patio de casa; o nada (el suyo propio). */
export type SueloDeParcela = { clase: 'tierra' | 'losas' | 'patio'; color: number; alfa: number } | { clase: 'propio' };

/** La tierra pisada de la ciudad según su nivel: parda hasta el 2, más clara en el 3, de albero en el 4 y el 5. */
export function tierraDe(nivel: number): { color: number; alfa: number } {
  if (nivel <= 2) return { color: COLOR.tierra, alfa: 1 };
  return nivel === 3 ? { color: mezclar(COLOR.tierra, COLOR.albero, 0.35), alfa: 0.8 } : { color: mezclar(COLOR.tierra, COLOR.albero, 0.7), alfa: 0.6 };
}

/** El suelo bajo la huella de un edificio de este tipo en una plaza de este nivel (los de terreno propio, solo terminados). */
export function sueloDeParcela(tipo: string, nivel: number, activo = true): SueloDeParcela {
  if (activo && PROPIOS.has(tipo)) return { clase: 'propio' };
  const t = tierraDe(nivel);
  if (nivel <= 3 || !activo) return { clase: 'tierra', color: t.color, alfa: 0.55 * t.alfa };
  if (PUBLICOS.has(tipo)) return { clase: 'losas', color: mezclar(COLOR.losa, COLOR.albero, 0.3), alfa: 1 };
  if (tipo === 'vivienda') return { clase: 'patio', color: COLOR.patioEncalado, alfa: 0.85 };
  return { clase: 'tierra', color: t.color, alfa: 0.5 };
}

const rgb = (c: number, a = 1): string => `rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${a})`;

export class Suelo {
  readonly malla: THREE.Mesh;
  private readonly material: THREE.MeshLambertMaterial;
  private textura: THREE.CanvasTexture | null = null;
  private clave = '';
  private manzanas: Manzanas | undefined;
  /** El lado medio del plano, en ul. */
  medio = 100;

  constructor(private readonly anisotropia: number) {
    this.material = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 128, 128), this.material); // en malla: sigue el terreno de alrededor (`VistaCiudad3D.alzar`)
    this.malla.rotation.x = -Math.PI / 2;
    this.malla.receiveShadow = true;
  }

  /** Repinta el suelo si cambió lo que lleva. `base`: el color del terreno donde está la plaza. */
  actualizar(c: CiudadEnVista, base: number): void {
    const clave = [c.id, c.nivel, c.radio, base, c.calles.length, c.caminos.length, ...c.edificios.map((e) => `${e.id}:${e.tipo}:${e.estado}:${e.x},${e.y},${e.ancho},${e.alto}:${e.estilo}`)].join('|');
    if (clave === this.clave && c.manzanas === this.manzanas) return;
    this.clave = clave;
    this.manzanas = c.manzanas;
    const medio = c.extension + CIUDAD3D.holgura;
    this.medio = medio;
    const px = Math.min(CIUDAD3D.sueloPx, CIUDAD3D.sueloMax / (2 * medio)), lado = Math.ceil(2 * medio * px);
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado;
    const g = lienzo.getContext('2d')!;
    // de ul a píxel
    const X = (x: number): number => (x + medio) * px;
    pintar(g, c, base, X, px, lado);
    this.textura?.dispose();
    const t = new THREE.CanvasTexture(lienzo);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.anisotropia;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    this.textura = t;
    this.material.map = t;
    this.material.needsUpdate = true;
    this.malla.scale.set(2 * medio, 2 * medio, 1);
  }

  destruir(): void {
    this.textura?.dispose();
    this.material.dispose();
    this.malla.geometry.dispose();
  }
}

function pintar(g: CanvasRenderingContext2D, c: CiudadEnVista, base: number, X: (x: number) => number, px: number, lado: number): void {
  const T = c.celda;
  g.fillStyle = rgb(base);
  g.fillRect(0, 0, lado, lado);
  // moteado: manchas suaves más claras y más oscuras
  for (let i = 0; i < 260; i++) {
    const r = lado * (0.01 + hash3(i, 1, 3) * 0.05), x = hash3(i, 2, 3) * lado, y = hash3(i, 3, 3) * lado;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, hash3(i, 4, 3) < 0.5 ? 'rgba(40, 32, 18, 0.16)' : 'rgba(255, 245, 210, 0.13)');
    gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // lo poblado, pisado: la tierra de las calles y de alrededor de cada casa se desborda un poco (más cuanto más nivel)
  const tierra = tierraDe(c.nivel), pisado = (0.22 + 0.06 * Math.min(5, c.nivel)) * tierra.alfa;
  borroso(g, (h) => {
    h.fillStyle = rgb(tierra.color, pisado);
    for (const r of c.calles) h.fillRect(X(r.x - T), X(r.y - T), (r.ancho + 2 * T) * px, (r.alto + 2 * T) * px);
  }, 6);
  // las manzanas, de otro color que la calle, con un bancal en cada hueco cerrado; y los espacios grandes, cada uno según lo que es, con la parva de la era en su claro
  g.fillStyle = rgb(COLOR.manzana, 0.75);
  for (const q of c.manzanas?.cerradas ?? []) g.fillRect(X(q.col * T), X(q.fila * T), T * px, T * px);
  for (const h of c.manzanas?.huecos ?? []) surcos(g, X(h.x + 0.4), X(h.y + 0.4), (h.ancho - 0.8) * px, (h.alto - 0.8) * px, px, h.x * 31 + h.y);
  for (const e of c.manzanas?.espacios ?? []) {
    g.fillStyle = rgb(COLOR.espacio[e.tema], 0.85);
    for (const q of e.celdas) g.fillRect(X(q.col * T), X(q.fila * T), T * px, T * px);
    if (e.tema !== 'era') continue;
    g.fillStyle = rgb(COLOR.losa, 0.9);
    g.beginPath();
    g.arc(X(e.claro.u), X(e.claro.v), 1.6 * px, 0, 2 * Math.PI);
    g.fill();
  }
  // tierra apisonada bajo cada edificio (y su terreno propio: campos, césped, losas)
  for (const e of c.edificios) {
    const x = X(e.x), y = X(e.y), w = e.ancho * px, h = e.alto * px, activo = e.estado === 'activo';
    if (e.tipo === 'granja' && activo) surcos(g, x, y, w, h, px, e.semilla);
    else if (e.tipo === 'parque' && activo) { g.fillStyle = rgb(0x7d9a4f, 0.9); g.fillRect(x + px * 0.2, y + px * 0.2, w - px * 0.4, h - px * 0.4); }
    else if ((e.tipo === 'plaza' || e.tipo === 'patioDeGremios' || e.tipo === 'mercado') && activo && e.estilo >= 3) losas(g, x, y, w, h, px, COLOR.losa);
    else {
      const s = sueloDeParcela(e.tipo, c.nivel, activo);
      if (s.clase === 'losas') enlosado(g, x + px * 0.1, y + px * 0.1, w - px * 0.2, h - px * 0.2, px, s.color);
      else if (s.clase === 'patio') patio(g, x + px * 0.1, y + px * 0.1, w - px * 0.2, h - px * 0.2, px, s.color, s.alfa, e.semilla);
      else if (s.clase === 'tierra') { g.fillStyle = rgb(s.color, s.alfa); g.fillRect(x + px * 0.1, y + px * 0.1, w - px * 0.2, h - px * 0.2); }
    }
  }
  // bajo las calles y los caminos, tierra pisada (la calzada, con su forma, sus rodadas y sus losas, va encima: `calzada.ts`)
  borroso(g, (h) => {
    h.fillStyle = rgb(tierra.color, 0.4 * tierra.alfa);
    for (const r of c.calles) h.fillRect(X(r.x), X(r.y), r.ancho * px, r.alto * px);
    h.fillStyle = rgb(tierra.color, 0.22 * tierra.alfa);
    for (const r of c.caminos) h.fillRect(X(r.x), X(r.y), r.ancho * px, r.alto * px);
  }, 3);
  // el foso de las empalizadas va en 3D; aquí, la tierra removida al pie de la muralla
  for (const r of c.recintos) for (const k of r.celdas) {
    g.fillStyle = rgb(k.enPie ? COLOR.tierra : COLOR.tierraOscura, k.enPie ? 0.5 : 0.35);
    g.fillRect(X(k.x - T / 2), X(k.y - T / 2), T * px, T * px);
  }
}

/** Pinta con los bordes suavizados: lo de `f`, sin filtro en un lienzo aparte, y un solo blur; con uno por calle, la tarjeta guardaba una
 * capa de cada uno. */
export function borroso(g: CanvasRenderingContext2D, f: (h: CanvasRenderingContext2D) => void, px = 1.5): void {
  const aparte = document.createElement('canvas');
  aparte.width = g.canvas.width;
  aparte.height = g.canvas.height;
  f(aparte.getContext('2d')!);
  g.save();
  g.filter = `blur(${px}px)`;
  g.drawImage(aparte, 0, 0);
  g.restore();
}

/** Un campo en surcos a lo largo de su lado largo, con su lindero. */
function surcos(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, semilla: number): void {
  const trigo = hash3(semilla, 1, 3) < 0.5;
  g.fillStyle = rgb(trigo ? 0xb89a4e : 0x7f8f45, 1);
  g.fillRect(x + px * 0.15, y + px * 0.15, w - px * 0.3, h - px * 0.3);
  g.strokeStyle = rgb(trigo ? 0x8f7438 : 0x5f6e33, 0.55);
  g.lineWidth = Math.max(1, px * 0.18);
  g.beginPath();
  const paso = px * 0.55;
  if (w >= h) for (let k = y + paso; k < y + h - px * 0.2; k += paso) { g.moveTo(x + px * 0.2, k); g.lineTo(x + w - px * 0.2, k); }
  else for (let k = x + paso; k < x + w - px * 0.2; k += paso) { g.moveTo(k, y + px * 0.2); g.lineTo(k, y + h - px * 0.2); }
  g.stroke();
}

/** El enlosado claro de una parcela pública de las ciudades altas: losas de juntas suaves con un bordillo más oscuro. */
function enlosado(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, color: number): void {
  losas(g, x, y, w, h, px, color, 0.2);
  g.strokeStyle = rgb(mezclar(color, COLOR.piedraOscura, 0.45), 0.8);
  g.lineWidth = Math.max(1, px * 0.22);
  g.strokeRect(x + px * 0.11, y + px * 0.11, w - px * 0.22, h - px * 0.22);
}

/** El patio de una casa de las ciudades altas: tierra encalada, unas manchas de césped y un bancal de huerto, fijos por casa. */
function patio(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, color: number, alfa: number, semilla: number): void {
  g.fillStyle = rgb(color, alfa);
  g.fillRect(x, y, w, h);
  for (let k = 0; k < 3; k++) {
    const r = px * (0.5 + hash3(semilla, 10 + k, 5) * 0.6), cx = x + r + hash3(semilla, 20 + k, 5) * (w - 2 * r), cy = y + r + hash3(semilla, 30 + k, 5) * (h - 2 * r);
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, rgb(COLOR.cesped, 0.75));
    gr.addColorStop(1, rgb(COLOR.cesped, 0));
    g.fillStyle = gr;
    g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  }
  if (hash3(semilla, 40, 5) < 0.6) {
    const bw = Math.min(w * 0.4, px * 1.6), bh = Math.min(h * 0.3, px * 1.0), bx = hash3(semilla, 41, 5) < 0.5 ? x + px * 0.3 : x + w - bw - px * 0.3, by = hash3(semilla, 42, 5) < 0.5 ? y + px * 0.3 : y + h - bh - px * 0.3;
    g.fillStyle = rgb(0x8a6c48, 0.7);
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = rgb(0x6d8a3e, 0.85);
    for (let k = 0; k < 3; k++) g.fillRect(bx + px * 0.08, by + ((bh - px * 0.1) * (k + 0.2)) / 3, bw - px * 0.16, (bh / 3) * 0.5);
  }
}

/** Losas: el color de la piedra y sus juntas. */
function losas(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, px: number, color: number, juntas = 0.35): void {
  g.fillStyle = rgb(color, 1);
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(80, 70, 55, ' + juntas + ')';
  g.lineWidth = Math.max(1, px * 0.06);
  const paso = px * 0.6;
  g.beginPath();
  for (let k = y + paso; k < y + h; k += paso) { g.moveTo(x, k); g.lineTo(x + w, k); }
  let fila = 0;
  for (let k = y; k < y + h; k += paso, fila++) for (let j = x + (fila % 2 ? paso / 2 : paso); j < x + w; j += paso * 1.4) { g.moveTo(j, k); g.lineTo(j, Math.min(y + h, k + paso)); }
  g.stroke();
}
