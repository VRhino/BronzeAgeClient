// El suelo del mapa, dibujado como un mapa antiguo con el terreno del mundo: su color, la costa, los ríos, los árboles y los montes. Se pinta por losetas, que se guardan.
import { bilineal, celdaDe, hash2, ruidoValor, vistaDelLienzo } from '../mundo/pintarArtefacto';
import type { MapaGenerado } from '../terreno';

type Rgb = readonly [number, number, number];
type Lienzo = HTMLCanvasElement;

/** Unidades del mundo por celda de las rejillas del suelo. */
const PASO = 2;
const LADO = 512;
const NIVEL_MIN = 0.5;
const NIVEL_MAX = 16;
const MAX_LOSETAS = 72;
/** Unidades de agua que se pintan con las rayas de la orilla. */
const ORILLA = 13;

const TIERRA = { seco: [203, 183, 124], verde: [146, 163, 92], bosque: [104, 130, 74], roca: [150, 132, 112], pelada: [108, 94, 84], alta: [166, 150, 132], arena: [228, 207, 150], sombra: [92, 70, 58], sol: [255, 244, 206] } as const satisfies Record<string, Rgb>;
const MAR = { bajio: [108, 162, 170], medio: [47, 96, 126], hondo: [30, 66, 98], espuma: [206, 226, 214] } as const satisfies Record<string, Rgb>;
const TINTA: Rgb = [58, 38, 20];

const recorta = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const lienzoDe = (ancho: number, alto: number): Lienzo => { const c = document.createElement('canvas'); c.width = ancho; c.height = alto; return c; };

/** Media de los vecinos con peso de campana, primero por filas y luego por columnas. */
function suaviza(d: Float32Array, w: number, h: number, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 2.5), pesos = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), suma = pesos.reduce((a, b) => a + b, 0);
  const pasa = (de: Float32Array, n: number, m: number, salto: number, linea: number): Float32Array => {
    const a = new Float32Array(de.length);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      let t = 0;
      for (let q = -r; q <= r; q++) t += pesos[q + r]! * de[j * linea + Math.min(n - 1, Math.max(0, i + q)) * salto]!;
      a[j * linea + i * salto] = t / suma;
    }
    return a;
  };
  return pasa(pasa(d, w, h, 1, w), h, w, w, 1);
}

/** Distancia (en celdas) de cada celda a la más cercana que cumple `si` (Felzenszwalb y Huttenlocher). */
export function distancias(si: Uint8Array, w: number, h: number): Float32Array {
  const d = Float32Array.from(si, (v) => (v ? 0 : 1e9)), n = Math.max(w, h), f = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1);
  const linea = (desde: number, salto: number, largo: number): void => {
    for (let q = 0; q < largo; q++) f[q] = d[desde + q * salto]!;
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < largo; q++) {
      const corte = (p: number): number => (f[q]! + q * q - f[p]! - p * p) / (2 * q - 2 * p);
      let s = corte(v[k]!);
      while (s <= z[k]!) s = corte(v[--k]!);
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < largo; q++) { while (z[k + 1]! < q) k++; d[desde + q * salto] = (q - v[k]!) ** 2 + f[v[k]!]!; }
  };
  for (let x = 0; x < w; x++) linea(x, w, h);
  for (let y = 0; y < h; y++) linea(y * w, 1, w);
  return d.map(Math.sqrt);
}

/** Cambia de bando las manchas de `valor` más pequeñas que `minimo` celdas: charcos e islotes que solo ensucian. */
export function quitarMotas(m: Uint8Array, w: number, h: number, valor: 0 | 1, minimo: number): void {
  const vista = new Uint8Array(m.length), cola = new Int32Array(m.length);
  let fin = 0;
  const mete = (j: number): void => { if (!vista[j] && m[j] === valor) { vista[j] = 1; cola[fin++] = j; } };
  for (let i0 = 0; i0 < m.length; i0++) {
    if (vista[i0] || m[i0] !== valor) continue;
    fin = 0;
    mete(i0);
    for (let k = 0; k < fin; k++) {
      const i = cola[k]!, x = i % w;
      if (x > 0) mete(i - 1);
      if (x < w - 1) mete(i + 1);
      if (i >= w) mete(i - w);
      if (i < w * (h - 1)) mete(i + w);
    }
    if (fin < minimo) for (let k = 0; k < fin; k++) m[cola[k]!] = 1 - valor;
  }
}

interface Rejilla { columnas: number; filas: number; celda: number; datos: Float32Array }
interface Rio { puntos: { x: number; y: number }[]; ancho: number; x0: number; y0: number; x1: number; y1: number }
interface Base {
  mapa: MapaGenerado;
  tierra: Lienzo;
  mar: Lienzo;
  /** Tierra y mar juntos, para lo que aún no tiene loseta. */
  fondo: Lienzo;
  /** Unidades hasta la orilla: en tierra, positivas; en el agua, negativas. */
  orilla: Rejilla;
  ondas: Rejilla;
  /** Lo áspero que es el terreno: 1, llano; 4, cumbre. */
  aspero: Rejilla;
  altura: Rejilla;
  rios: Rio[];
  /** 1 a menos de 2 u de un río; 2, a menos de 5. */
  cercaDeRio: Uint8Array;
  nieve: number;
  losetas: Map<string, Lienzo>;
}

const bases = new WeakMap<MapaGenerado, Base>();

function rioDe(r: MapaGenerado['rios'][number], orilla: Rejilla): Rio | null {
  if (r.puntos.length < 2) return null;
  const largo = [0];
  for (let i = 1; i < r.puntos.length; i++) largo.push(largo[i - 1]! + Math.hypot(r.puntos[i]!.x - r.puntos[i - 1]!.x, r.puntos[i]!.y - r.puntos[i - 1]!.y));
  const n = Math.max(6, Math.floor(largo.at(-1)! / 3));
  let l = Array.from({ length: n }, (_, i) => {
    const d = (largo.at(-1)! * i) / (n - 1);
    let k = 1;
    while (k < largo.length - 1 && largo[k]! < d) k++;
    const t = (d - largo[k - 1]!) / (largo[k]! - largo[k - 1]! || 1), a = r.puntos[k - 1]!, b = r.puntos[k]!;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  });
  for (let v = 0; v < 8; v++) l = l.map((q, i) => (i && i < n - 1 ? { x: (l[i - 1]!.x + 2 * q.x + l[i + 1]!.x) / 4, y: (l[i - 1]!.y + 2 * q.y + l[i + 1]!.y) / 4 } : q));
  const mar = l.findIndex((q, i) => i > 1 && bilineal(orilla, q.x, q.y) < -1.2);
  const puntos = mar < 0 ? l : l.slice(0, mar);
  if (puntos.length < 2) return null;
  const xs = puntos.map((q) => q.x), ys = puntos.map((q) => q.y);
  return { puntos, ancho: r.navegable ? 2.4 : 1.9, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function baseDe(mapa: MapaGenerado): Base {
  const hecha = bases.get(mapa);
  if (hecha) return hecha;
  const { terreno, altura, densidadBosque, fertilidad } = mapa.rasters!, t = terreno!, C = t.columnas, F = t.filas;
  const agua = { ...t, datos: suaviza(Float32Array.from(t.datos, (v) => (v === 1 ? 1 : 0)), C, F, 0.75) };
  const alto = { ...t, datos: suaviza(Float32Array.from(altura!.datos, (v) => v / 65535), C, F, 0.8) };
  const fertil = fertilidad && { ...t, datos: suaviza(Float32Array.from(fertilidad.datos, (v) => v / 255), C, F, 1.2) };
  const w = Math.ceil((C * t.celda) / PASO), h = Math.ceil((F * t.celda) / PASO), N = w * h, en = (i: number): number => (i + 0.5) * PASO;
  const rejilla = (datos: Float32Array): Rejilla => ({ columnas: w, filas: h, celda: PASO, datos });

  const ondas = new Float32Array(N), alturas = new Float32Array(N), mojada = new Uint8Array(N);
  for (let j = 0, i = 0; j < h; j++) for (let c = 0; c < w; c++, i++) {
    const x = en(c), y = en(j);
    ondas[i] = ruidoValor(x / 11, y / 11, 4);
    alturas[i] = bilineal(alto, x, y);
    mojada[i] = bilineal(agua, x, y) + ruidoValor(x / 3.3, y / 3.3, 5) * 0.045 + ondas[i]! * 0.035 > 0.5 ? 1 : 0;
  }
  quitarMotas(mojada, w, h, 1, 78);
  quitarMotas(mojada, w, h, 0, 14);
  const alAgua = distancias(mojada, w, h), aTierra = distancias(mojada.map((v) => 1 - v), w, h);
  const orilla = rejilla(suaviza(Float32Array.from(mojada, (m, i) => (m ? 0.5 - aTierra[i]! : alAgua[i]! - 0.5) * PASO), w, h, 1));
  const cota = suaviza(alturas, w, h, 1.2), luz = new Float32Array(N), cuesta = new Float32Array(N);
  for (let j = 0, i = 0; j < h; j++) for (let c = 0; c < w; c++, i++) {
    const gx = (cota[i + (c < w - 1 ? 1 : 0)]! - cota[i - (c > 0 ? 1 : 0)]!) / (2 * PASO), gy = (cota[i + (j < h - 1 ? w : 0)]! - cota[i - (j > 0 ? w : 0)]!) / (2 * PASO);
    luz[i] = Math.tanh((gx * 0.75 + gy * 0.65) * 715);
    // lo que cuesta andar, por la cuesta y la altura; las cumbres, lo que más
    cuesta[i] = 0.8 + 254 * Math.hypot(gx, gy) + 0.68 * cota[i]! + (celdaDe(t, en(c), en(j)) === 6 ? 1.2 : 0);
  }
  const aspero = rejilla(suaviza(cuesta, w, h, 1.6));
  const muestra: number[] = [];
  for (let i = 0; i < N; i += 37) if (!mojada[i]) muestra.push(cota[i]!);
  const secas = Float32Array.from(muestra).sort(), corte = (q: number): number => secas[Math.floor(secas.length * q)] ?? 1;
  const cumbre = corte(0.985);

  const tierra = lienzoDe(w, h), mar = lienzoDe(w, h), fondo = lienzoDe(w, h), I = [tierra, mar, fondo].map((c) => c.getContext('2d')!.createImageData(w, h));
  const color = new Float32Array(3), suelo = new Float32Array(3), a = (z: Rgb, k: number): void => { if (k > 0) for (let n = 0; n < 3; n++) color[n]! += (z[n]! - color[n]!) * Math.min(1, k); };
  for (let j = 0, i = 0; j < h; j++) for (let c = 0; c < w; c++, i++) {
    const x = en(c), y = en(j), o = orilla.datos[i]!, n2 = ondas[i]!, n1 = ruidoValor(x / 38, y / 38, 6), k = cuesta[i]!, L = luz[i]!, grano = (hash2(c, j, 8) - 0.5) * 5 + n2 * 2.4;
    color.set(TIERRA.seco);
    a(TIERRA.verde, ((fertil ? bilineal(fertil, x, y) : 0.4) - 0.12) * 1.5 + n1 * 0.16 + n2 * 0.06);
    if (densidadBosque) a(TIERRA.bosque, (bilineal(densidadBosque, x, y) / 255) * 0.55);
    a(TIERRA.roca, (k - 1.55) * 1.7 + n2 * 0.1);
    a(TIERRA.pelada, (k - 2.6) * 1.3);
    a(TIERRA.alta, (cota[i]! - cumbre) * 9);
    a(TIERRA.arena, 1.15 - o / (4.2 + n2 * 1.2));
    a(TIERRA.sombra, -L * 0.42);
    a(TIERRA.sol, L * 0.3);
    for (let n = 0; n < 3; n++) suelo[n] = color[n]! + grano;
    color.set(MAR.bajio);
    a(MAR.medio, -o / 26);
    a(MAR.hondo, (-o - 20) / 70);
    const seco = recorta(o / PASO + 0.5);
    for (let n = 0; n < 4; n++) {
      const s = n < 3 ? suelo[n]! : 255, m = n < 3 ? color[n]! + n2 * 2.6 : 255;
      I[0]!.data[i * 4 + n] = s; I[1]!.data[i * 4 + n] = m; I[2]!.data[i * 4 + n] = m + (s - m) * seco;
    }
  }
  [tierra, mar, fondo].forEach((c, n) => c.getContext('2d')!.putImageData(I[n]!, 0, 0));

  const rios = mapa.rios.map((r) => rioDe(r, orilla)).filter((r) => r !== null), cercaDeRio = new Uint8Array(N);
  for (const r of rios) for (const q of r.puntos) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const c = Math.floor(q.x / PASO) + dx, f = Math.floor(q.y / PASO) + dy, i = f * w + c;
    if (c >= 0 && f >= 0 && c < w && f < h) cercaDeRio[i] = Math.abs(dx) < 2 && Math.abs(dy) < 2 ? 1 : cercaDeRio[i] || 2;
  }
  const base: Base = { mapa, tierra, mar, fondo, orilla, ondas: rejilla(ondas), aspero, altura: rejilla(cota), rios, cercaDeRio, nieve: corte(0.955), losetas: new Map() };
  bases.set(mapa, base);
  return base;
}

// ---------------------------------------------------------------- los dibujos que se repiten

const css = (c: Rgb, claro = 1, alfa = 1): string => `rgba(${c.map((v) => Math.min(255, Math.round(v * claro))).join(',')},${alfa})`;
const COPAS: readonly Rgb[] = [[92, 120, 62], [80, 110, 58], [106, 130, 66], [72, 100, 56]], PINOS: readonly Rgb[] = [[66, 98, 62], [58, 88, 58]];

interface Sello { lienzo: Lienzo; pieX: number; pieY: number }
/** Un árbol de radio `r` píxeles, con el pie en su base. */
function arbol(r: number, tono: Rgb, pino: boolean): Sello {
  const w = Math.ceil(r * 2.8) + 4, h = Math.ceil(r * 2.9) + 4, c = lienzoDe(w, h), g = c.getContext('2d')!, x = w / 2, y = h - r * 0.35 - 1, linea = Math.max(0.6, r * 0.2);
  g.lineJoin = 'round';
  g.fillStyle = 'rgba(30,30,14,.27)';
  g.beginPath(); g.ellipse(x + r * 0.1, y - r * 0.05, r * 1.05, r * 0.32, 0, 0, 7); g.fill();
  g.strokeStyle = 'rgb(38,34,18)'; g.lineWidth = linea;
  const forma = (l: [number, number][]): void => { g.beginPath(); l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); g.closePath(); };
  if (pino) {
    forma([[0, -2.4], [0.85, -0.2], [-0.85, -0.2]]); g.fillStyle = css(tono); g.fill();
    forma([[0, -2.4], [-0.85, -0.2], [-0.05, -0.2]]); g.fillStyle = css(tono, 1.22); g.fill();
    forma([[0, -2.4], [0.85, -0.2], [-0.85, -0.2]]); g.stroke();
  } else {
    g.beginPath(); g.ellipse(x, y - r * 1.05, r, r * 0.95, 0, 0, 7); g.fillStyle = css(tono); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x - r * 0.27, y - r * 1.4, r * 0.42, r * 0.37, 0, 0, 7); g.fillStyle = css(tono, 1.25); g.fill();
  }
  return { lienzo: c, pieX: w / 2, pieY: h };
}

/** Un monte de radio `r` píxeles, como los de los mapas viejos: una cara al sol, la otra en sombra y nieve en los altos. */
function monte(r: number, semilla: number, nevado: boolean): Sello {
  const w = Math.ceil(r * 2.7) + 4, h = Math.ceil(r * 1.75) + 4, c = lienzoDe(w, h), g = c.getContext('2d')!, x = w / 2, y = h - r * 0.08 - 1, linea = Math.max(0.6, r * 0.05);
  let n = 0;
  const azar = (a: number, b: number): number => a + (b - a) * hash2(semilla, n++, 21), cima: [number, number] = [x + azar(-0.12, 0.12) * r, y - azar(1.3, 1.55) * r];
  const cresta = (hasta: number, pasos: number, t: number): [number, number][] => Array.from({ length: pasos + 1 }, (_, i) => { const q = i > 0 && i < pasos ? t * r : 0; return [cima[0] + ((hasta - cima[0]) * i) / pasos + azar(-q, q), cima[1] + ((y - cima[1]) * i) / pasos + azar(-q, q)]; });
  const izquierda = cresta(x - r * 1.12, 5, 0.07), derecha = cresta(x + r * 1.12, 5, 0.07), medio = cresta(x + r * azar(-0.05, 0.2), 4, 0.1);
  const cara = (l: [number, number][], color: string): void => { g.beginPath(); l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.fillStyle = color; g.fill(); };
  const raya = (l: [number, number][], color: string, ancho: number): void => { g.beginPath(); l.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.strokeStyle = color; g.lineWidth = ancho; g.stroke(); };
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = 'rgba(40,30,18,.24)'; g.beginPath(); g.ellipse(x + r * 0.08, y - r * 0.02, r * 1.22, r * 0.12, 0, 0, 7); g.fill();
  cara([...izquierda, ...[...medio].reverse()], 'rgb(196,176,142)');
  cara([...derecha, ...[...medio].reverse()], 'rgb(126,106,86)');
  for (let k = 0; k < 3; k++) for (const [lado, abre, color] of [[-1, 0.62, 'rgb(150,128,98)'], [1, 0.7, 'rgb(96,78,62)']] as const) {
    const u = azar(0.35, 0.8), a = cima[0] + (x + lado * r * 1.12 - cima[0]) * u * abre, b = cima[1] + (y - cima[1]) * u;
    raya([[a, b], [a + lado * r * 0.1, b + r * 0.19]], color, linea);
  }
  if (nevado) {
    const baja = (l: [number, number][], f: number): [number, number] => [cima[0] + (l.at(-1)![0] - cima[0]) * f, cima[1] + (y - cima[1]) * f], A = baja(izquierda, 0.36), B = baja(medio, 0.29), D = baja(derecha, 0.36);
    cara([cima, A, [(A[0] + B[0]) / 2, A[1] - r * 0.1], B], 'rgb(248,244,234)');
    cara([cima, B, [(D[0] + B[0]) / 2, D[1] - r * 0.1], D], 'rgb(200,198,200)');
  }
  raya([...[...izquierda].reverse(), ...derecha.slice(1)], 'rgb(52,38,24)', linea * 1.5);
  raya(medio.slice(0, 4), 'rgb(70,54,38)', linea);
  return { lienzo: c, pieX: w / 2, pieY: h };
}

const sellos = new Map<string, Sello>();
const sello = (clave: string, hacer: () => Sello): Sello => { let s = sellos.get(clave); if (!s) sellos.set(clave, (s = hacer())); return s; };

// ---------------------------------------------------------------- una loseta

/** El mar, con las rayas de la orilla, y la línea de la costa. */
function costa(g: CanvasRenderingContext2D, b: Base, nivel: number, x0: number, y0: number): void {
  const u = LADO / nivel, O = b.orilla;
  let min = Infinity, max = -Infinity;
  for (let y = y0; y <= y0 + u + PASO; y += PASO) for (let x = x0; x <= x0 + u + PASO; x += PASO) { const v = bilineal(O, x, y); if (v < min) min = v; if (v > max) max = v; }
  if (min > 1.5) return;
  if (max < -ORILLA) { g.drawImage(b.mar, 0, 0, b.mar.width * PASO, b.mar.height * PASO); return; }
  const n = nivel > 4 ? LADO / 2 : LADO, px = u / n, agua = lienzoDe(n, n), ga = agua.getContext('2d')!, rayas = lienzoDe(n, n), gr = rayas.getContext('2d')!, A = ga.createImageData(n, n), R = gr.createImageData(n, n);
  const espuma = [[2.6, 0.38, 0.55], [6.2, 0.3, 0.32], [10.8, 0.25, 0.17]] as const, borde = Math.max(0.42, 0.9 / nivel);
  for (let j = 0, i = 0; j < n; j++) for (let c = 0; c < n; c++, i += 4) {
    const x = x0 + (c + 0.5) * px, y = y0 + (j + 0.5) * px, o = bilineal(O, x, y);
    if (o < 1) A.data[i + 3] = 255 * recorta(0.5 - o / px);
    const tinta = 0.85 * recorta(1 - Math.abs(Math.abs(o) - 0.15) / borde);
    let alfa = tinta, color: Rgb = TINTA;
    if (!tinta && o < 0 && o > -ORILLA) for (const [d, ancho, f] of espuma) {
      const k = f * recorta(1 - Math.abs(-o + bilineal(b.ondas, x, y) * 0.3 - d) / Math.max(ancho, 0.7 / nivel));
      if (k > alfa) { alfa = k; color = MAR.espuma; }
    }
    if (alfa) { R.data[i] = color[0]; R.data[i + 1] = color[1]; R.data[i + 2] = color[2]; R.data[i + 3] = alfa * 255; }
  }
  ga.putImageData(A, 0, 0);
  gr.putImageData(R, 0, 0);
  ga.globalCompositeOperation = 'source-in';
  ga.imageSmoothingQuality = 'high';
  ga.setTransform(n / u, 0, 0, n / u, (-x0 * n) / u, (-y0 * n) / u);
  ga.drawImage(b.mar, 0, 0, b.mar.width * PASO, b.mar.height * PASO);
  g.drawImage(agua, x0, y0, u, u);
  g.drawImage(rayas, x0, y0, u, u);
}

const CAUCE = [['rgb(58,38,20)', 0.75, 3.4], ['rgb(84,146,164)', 0, 2.2], ['rgb(146,194,196)', -1.25, 0]] as const;
/** Los tramos en que se parte un río para ensancharlo aguas abajo. */
const TRAMOS_DE_RIO = 6;

function rios(g: CanvasRenderingContext2D, b: Base, nivel: number, x0: number, y0: number): void {
  const u = LADO / nivel, dentro = b.rios.filter((r) => r.x1 > x0 - 4 && r.x0 < x0 + u + 4 && r.y1 > y0 - 4 && r.y0 < y0 + u + 4);
  g.lineJoin = g.lineCap = 'round';
  for (const [color, mas, minimo] of CAUCE) for (const r of dentro) {
    const n = r.puntos.length, creciendo = Math.max(1, Math.floor(n * 0.35));
    g.strokeStyle = color;
    for (let k = 0; k <= TRAMOS_DE_RIO; k++) {
      const desde = Math.floor((creciendo * k) / TRAMOS_DE_RIO), hasta = k === TRAMOS_DE_RIO ? n - 1 : Math.floor((creciendo * (k + 1)) / TRAMOS_DE_RIO), ancho = Math.max(r.ancho * (0.55 + (0.45 * k) / TRAMOS_DE_RIO) + mas, minimo / nivel);
      if (ancho * nivel < 0.8 || hasta <= desde) continue;
      g.beginPath();
      for (let i = desde; i <= hasta; i++) g[i > desde ? 'lineTo' : 'moveTo'](r.puntos[i]!.x, r.puntos[i]!.y);
      g.lineWidth = ancho;
      g.stroke();
    }
  }
}

/** Los árboles y los montes, de atrás adelante. De lejos hay menos y son mayores, para que se lean. */
function relieve(g: CanvasRenderingContext2D, b: Base, nivel: number, x0: number, y0: number): void {
  const u = LADO / nivel, { mapa, orilla, aspero, altura, cercaDeRio } = b, bosque = mapa.rasters!.densidadBosque, cosas: { x: number; y: number; s: Sello }[] = [];
  const cauce = (x: number, y: number): number => cercaDeRio[Math.floor(y / PASO) * orilla.columnas + Math.floor(x / PASO)] ?? 0;
  const siembra = (pasoX: number, pasoY: number, margen: number, semilla: number, suelta: number, poner: (x: number, y: number, a: number, c: number) => void): void => {
    for (let j = Math.floor((y0 - 2) / pasoY) - 1; j * pasoY < y0 + u + margen * 1.7; j++) for (let i = Math.floor((x0 - margen) / pasoX) - 1; i * pasoX < x0 + u + margen; i++) {
      const x = (i + 0.5 + (j & 1) * 0.5 + (hash2(i, j, semilla) - 0.5) * suelta) * pasoX, y = (j + 0.5 + (hash2(i, j, semilla + 1) - 0.5) * suelta) * pasoY;
      if (x > 0 && y > 0 && x < mapa.config.ancho && y < mapa.config.alto) poner(x, y, hash2(i, j, semilla + 2), hash2(i, j, semilla + 3));
    }
  };
  const fa = Math.max(1, 2 / nivel), fm = Math.max(1, 1.4 / nivel);
  if (bosque) siembra(2.35 * fa, 2.35 * fa, 2 * fa, 31, 0.84, (x, y, a, c) => {
    if (bilineal(bosque, x, y) / 255 <= 0.36 + a * 0.2 && c > 0.012) return;
    if (bilineal(orilla, x, y) < 2.4 || cauce(x, y) === 1) return;
    const k = bilineal(aspero, x, y);
    if (k > 3.2) return;
    const pino = k > 1.7 || bilineal(altura, x, y) > 0.52, tonos = pino ? PINOS : COPAS, tono = Math.floor(a * 97) % tonos.length, r = [1.05, 1.25, 1.45][Math.floor(a * 1009) % 3]! * (pino ? 0.85 : 1) * fa * nivel;
    cosas.push({ x, y, s: sello(`a${pino}${tono}|${r.toFixed(1)}`, () => arbol(r, tonos[tono]!, pino)) });
  });
  siembra(8.5 * fm, 7 * fm, 13 * fm, 51, 0.6, (x, y, a, c) => {
    const v = bilineal(aspero, x, y) + (a - 0.5) * 0.5;
    if (v < 2.05 || bilineal(orilla, x, y) < 5 || cauce(x, y)) return;
    const n = v < 2.5 ? 0 : v < 3.1 ? 1 : v < 3.7 ? 2 : 3, r = [4.5, 6, 7.75, 9.5][n]! * fm * nivel, forma = Math.floor(c * 5), nevado = n > 0 && bilineal(altura, x, y) > b.nieve;
    cosas.push({ x, y, s: sello(`m${forma}${nevado}|${r.toFixed(1)}`, () => monte(r, forma * 7 + n, nevado)) });
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const { x, y, s } of cosas.sort((p, q) => p.y - q.y)) g.drawImage(s.lienzo, Math.round((x - x0) * nivel - s.pieX), Math.round((y - y0) * nivel - s.pieY));
}

function loseta(b: Base, nivel: number, i: number, j: number): Lienzo {
  const c = lienzoDe(LADO, LADO), g = c.getContext('2d')!, x0 = (i * LADO) / nivel, y0 = (j * LADO) / nivel;
  g.imageSmoothingQuality = 'high';
  g.setTransform(nivel, 0, 0, nivel, -x0 * nivel, -y0 * nivel);
  g.drawImage(b.tierra, 0, 0, b.tierra.width * PASO, b.tierra.height * PASO);
  costa(g, b, nivel, x0, y0);
  rios(g, b, nivel, x0, y0);
  relieve(g, b, nivel, x0, y0);
  return c;
}

/** Pinta el suelo a la vista, con la cámara ya puesta en `ctx` (unidades × `escala`). Gasta como mucho `ms` en losetas nuevas y dice si quedan por hacer. */
export function pintarSuelo(ctx: CanvasRenderingContext2D, mapa: MapaGenerado, escala: number, ms = 14): boolean {
  const b = baseDe(mapa), v = vistaDelLienzo(ctx, escala), m = ctx.getTransform(), k = v.escala * v.dpr, nivel = Math.min(NIVEL_MAX, Math.max(NIVEL_MIN, 2 ** Math.ceil(Math.log2(k) - 0.35))), lado = LADO / nivel, { ancho, alto } = mapa.config;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(b.fondo, m.e, m.f, b.fondo.width * PASO * k, b.fondo.height * PASO * k);
  const t0 = performance.now(), cx = (v.x0 + v.x1) / 2 / lado, cy = (v.y0 + v.y1) / 2 / lado, a: [number, number][] = [];
  for (let j = Math.max(0, Math.floor(v.y0 / lado)); j * lado < Math.min(v.y1, alto); j++) for (let i = Math.max(0, Math.floor(v.x0 / lado)); i * lado < Math.min(v.x1, ancho); i++) a.push([i, j]);
  a.sort((p, q) => Math.hypot(p[0] + 0.5 - cx, p[1] + 0.5 - cy) - Math.hypot(q[0] + 0.5 - cx, q[1] + 0.5 - cy));
  let faltan = false;
  for (const [i, j] of a) {
    const clave = `${nivel}/${i}/${j}`;
    let l = b.losetas.get(clave);
    if (!l && performance.now() - t0 > ms) { faltan = true; continue; }
    l ??= loseta(b, nivel, i, j);
    b.losetas.delete(clave);
    b.losetas.set(clave, l);
    const x = Math.round(m.e + i * lado * k), y = Math.round(m.f + j * lado * k);
    ctx.drawImage(l, x, y, Math.round(m.e + (i + 1) * lado * k) - x, Math.round(m.f + (j + 1) * lado * k) - y);
  }
  for (const clave of b.losetas.keys()) { if (b.losetas.size <= Math.max(MAX_LOSETAS, a.length)) break; b.losetas.delete(clave); }
  ctx.restore();
  return faltan;
}
