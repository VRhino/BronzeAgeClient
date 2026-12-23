// La búsqueda de camino de las batallas (Víctor, 2026-12-14: «es la base para todo lo demás»): A* sobre la rejilla de lo que no se pisa (agua
// honda, acantilado, casas, cercas y empalizadas), en 8 direcciones y sin cortar esquinas. El camino
// se alisa (de un punto se salta al más lejano que se ve en línea recta) y lo usan bloques y carros: se
// busca solo al cambiar de destino (`reglas.ts`, `haciaPorCamino`). El centro del bloque esquiva; sus hombres lo siguen por su rastro y
// rodean los sólidos uno a uno (`hombres.ts`).
import { SUELO, type Rejilla } from '../src/batalla/campo/pueblo';

interface P {
  x: number;
  y: number;
}

/** Lo que hay en `p`: fuera de la rejilla, libre. */
export function sueloEn(r: Rejilla, p: P): number {
  const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
  return i < 0 || j < 0 || i >= r.n || j >= r.n ? SUELO.libre : r.celdas[j * r.n + i]!;
}

/** ¿La celda (i, j) de `r` no se pisa? Fuera de `enRecta`: con tsx (como corre el servidor) crear una función en cada llamada cuesta. */
const no = (r: Rejilla, i: number, j: number) => i >= 0 && j >= 0 && i < r.n && j < r.n && r.celdas[j * r.n + i] === SUELO.noSePisa;

/** ¿Se va de `a` a `b` en línea recta sin pisar nada que no se pisa? Recorre todas las celdas que toca el segmento (mirando cada medio metro,
 * con celdas de 1 m se colaba por la esquina de una celda, y el ancla se quedaba parada contra ella); por una esquina justa, sus dos vecinas. */
export function enRecta(r: Rejilla, a: P, b: P): boolean {
  const L = r.lado / 2, c = r.celda, dx = b.x - a.x, dy = b.y - a.y, si = Math.sign(dx), sj = Math.sign(dy);
  let i = Math.floor((a.x + L) / c), j = Math.floor((a.y + L) / c);
  // la fracción del segmento a la que cruza la siguiente raya vertical (tx) u horizontal (ty), y lo que hay de una raya a otra
  let tx = si ? ((si > 0 ? (i + 1) * c : i * c) - (a.x + L)) / dx : Infinity, ty = sj ? ((sj > 0 ? (j + 1) * c : j * c) - (a.y + L)) / dy : Infinity;
  const ex = si ? c / Math.abs(dx) : Infinity, ey = sj ? c / Math.abs(dy) : Infinity;
  for (;;) {
    if (no(r, i, j)) return false;
    if (Math.min(tx, ty) > 1) return true;
    if (Math.abs(tx - ty) < 1e-9) {
      if (no(r, i + si, j) || no(r, i, j + sj)) return false;
      [i, j, tx, ty] = [i + si, j + sj, tx + ex, ty + ey];
    } else if (tx < ty) [i, tx] = [i + si, tx + ex];
    else [j, ty] = [j + sj, ty + ey];
  }
}

/** Un montículo binario de índices por su coste. Sin `[a, b] = [b, a]`: crea un array en cada cambio, y esto va miles de veces por búsqueda. */
class Monton {
  private k: number[] = [];
  private f: number[] = [];
  get vacio() { return !this.k.length; }
  meter(k: number, f: number): void {
    let i = this.k.length;
    this.k.push(k);
    this.f.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.f[p]! <= f) break;
      this.k[i] = this.k[p]!;
      this.f[i] = this.f[p]!;
      i = p;
    }
    this.k[i] = k;
    this.f[i] = f;
  }
  sacar(): number {
    const top = this.k[0]!, k = this.k.pop()!, f = this.f.pop()!;
    if (this.k.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, d = l + 1;
        let m = -1, fm = f;
        if (l < this.k.length && this.f[l]! < fm) { m = l; fm = this.f[l]!; }
        if (d < this.k.length && this.f[d]! < fm) m = d;
        if (m < 0) break;
        this.k[i] = this.k[m]!;
        this.f[i] = this.f[m]!;
        i = m;
      }
      this.k[i] = k;
      this.f[i] = f;
    }
    return top;
  }
}

const VECINOS_I = [1, -1, 0, 0, 1, 1, -1, -1], VECINOS_J = [0, 0, 1, -1, 1, -1, 1, -1];

/** Lo lejos (en celdas) que está cada celda de la más cercana que no se pisa: dos pasadas (ida y vuelta) con coste 1 y √2. Se calcula una vez por
 * rejilla y se guarda; fuera de la rejilla no hay nada que no se pise. */
const holguras = new WeakMap<Uint8Array, Float32Array>();
function holguraDe(r: Rejilla): Float32Array {
  let h = holguras.get(r.celdas);
  if (h) return h;
  const n = r.n, D = Math.SQRT2;
  h = new Float32Array(n * n);
  for (let k = 0; k < h.length; k++) h[k] = r.celdas[k] === SUELO.noSePisa ? 0 : 1e9;
  const abajo = (j: number, i: number, di: number, dj: number, c: number) => {
    const a = i + di, b = j + dj;
    if (a >= 0 && b >= 0 && a < n && b < n) h![j * n + i] = Math.min(h![j * n + i]!, h![b * n + a]! + c);
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { abajo(j, i, -1, 0, 1); abajo(j, i, 0, -1, 1); abajo(j, i, -1, -1, D); abajo(j, i, 1, -1, D); }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { abajo(j, i, 1, 0, 1); abajo(j, i, 0, 1, 1); abajo(j, i, 1, 1, D); abajo(j, i, -1, 1, D); }
  holguras.set(r.celdas, h);
  return h;
}

/** Lo que más sube el coste de un paso por una celda sin la holgura que pide el frente (1 + esto, en la celda pegada a un obstáculo). */
// shortcut: 2 y a mano (con HOLGURA_MAXIMA = 3, solo se evitan los huecos de menos de 6 m; con 8 una escuadra de la aldea de trigo se descolgaba un hombre en un corral), ajustar jugando
const PENA_ESTRECHO = 2;
/** La holgura que se pide como mucho (m): la mitad de un hueco de 6 m. */
const HOLGURA_MAXIMA = 3;

/** Lo del A*, de una búsqueda a otra: con celdas de 1 m, crear y rellenar los arrays de un campo entero (~6 MB) costaba más que buscar. `g` y
 * `padre` de la celda `k` son de la búsqueda `vez` si `visto[k] === vez`; y está cerrada si `cerrada[k] === vez`. */
let g = new Float32Array(0), padre = new Int32Array(0), visto = new Uint32Array(0), cerrada = new Uint32Array(0), vez = 0;

/** El camino de `desde` a `hasta` dentro del cuadrado de medio lado `medio` (m) alrededor del centro del campo: los puntos por los que pasa,
 * sin `desde` y acabando en `hasta`; null si no se llega (o `hasta` no se pisa). Con `ancho` (m, el frente de una escuadra), los pasos por
 * celdas con menos holgura que su mitad cuestan más: prefiere los huecos anchos si no la alargan demasiado; sin él, el camino más corto. */
export const buscarCamino = (r: Rejilla, desde: P, hasta: P, medio: number, ancho?: number): P[] | null => buscar([r], null, desde, 1, hasta, 1, medio, ancho);

/** Como `buscarCamino`, por los dos pisos (docs/Batallas_Por_Individuos.md, «El muro»): `pisos[0]`, el suelo, y `pisos[1]`, el muro; se pasa
 * de uno a otro en las celdas de `enlace` (las subidas). `desde` y `hasta` van con su piso (bits: 1 el suelo, 2 el muro). */
export const buscarCaminoEnPisos = (pisos: [Rejilla, Rejilla], enlace: Uint8Array, desde: P, pisoDesde: number, hasta: P, pisoHasta: number, medio: number, ancho?: number): P[] | null =>
  buscar(pisos, enlace, desde, pisoDesde, hasta, pisoHasta, medio, ancho);

function buscar(capas: Rejilla[], enlace: Uint8Array | null, desde: P, pisoDesde: number, hasta: P, pisoHasta: number, medio: number, ancho?: number): P[] | null {
  const r = capas[0]!;
  // la ventana de celdas en la que se busca
  const i0 = Math.max(0, Math.floor((r.lado / 2 - medio) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((r.lado / 2 + medio) / r.celda)), w = i1 - i0 + 1, ww = w * w;
  const local = (p: P) => {
    const i = Math.min(i1, Math.max(i0, Math.floor((p.x + r.lado / 2) / r.celda))), j = Math.min(i1, Math.max(i0, Math.floor((p.y + r.lado / 2) / r.celda)));
    return (j - i0) * w + (i - i0);
  };
  // la celda `k` de la ventana (en cualquier piso) en la rejilla
  const enRejilla = (k: number) => { const l = k % ww; return (Math.floor(l / w) + i0) * r.n + (l % w) + i0; };
  const ini = local(desde), fin = local(hasta);
  const metas = capas.map((c, p) => !!((pisoHasta >> p) & 1) && c.celdas[enRejilla(fin)] !== SUELO.noSePisa);
  if (!metas.some(Boolean)) return null;
  const total = ww * capas.length;
  if (visto.length < total) [g, padre, visto, cerrada] = [new Float32Array(total), new Int32Array(total), new Uint32Array(total), new Uint32Array(total)];
  const abiertos = new Monton();
  const pide = ancho ? Math.min(ancho / 2, HOLGURA_MAXIMA) : 0, holguras = pide > 0 ? capas.map(holguraDe) : null;
  vez++;
  const fi = fin % w, fj = Math.floor(fin / w);
  // la distancia octil, en celdas: nunca más que el coste de verdad. Por un milésimo más, entre caminos iguales sigue el que va más adelantado
  // (sin eso, en campo abierto con celdas de 1 m abría casi todas las de su rectángulo); el camino sale como mucho un milésimo más largo
  const h = (i: number, j: number) => {
    const dx = Math.abs(i - fi), dy = Math.abs(j - fj);
    return (Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)) * 1.001;
  };
  const meter = (v: number, nuevo: number, de: number) => {
    if (visto[v] === vez && nuevo >= g[v]!) return;
    [g[v], visto[v], padre[v]] = [nuevo, vez, de];
    const l = v % ww;
    abiertos.meter(v, nuevo + h(l % w, Math.floor(l / w)));
  };
  capas.forEach((_, p) => (pisoDesde >> p) & 1 && meter(p * ww + ini, 0, -1));
  if (abiertos.vacio) meter(ini, 0, -1);
  let llegada = -1;
  while (!abiertos.vacio) {
    const k = abiertos.sacar();
    if (cerrada[k] === vez) continue;
    const capa = Math.floor(k / ww), l = k - capa * ww, base = capa * ww;
    if (l === fin && metas[capa]) { llegada = k; break; }
    cerrada[k] = vez;
    const ki = l % w, kj = (l - ki) / w, gk = g[k]!, suelos = capas[capa]!.celdas, holgura = holguras?.[capa];
    for (let q = 0; q < 8; q++) {
      const di = VECINOS_I[q]!, dj = VECINOS_J[q]!, ni = ki + di, nj = kj + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= w) continue;
      const v = base + nj * w + ni;
      // la celda (i, j) de la ventana es la (i + i0, j + i0) de la rejilla
      if (cerrada[v] === vez || suelos[(nj + i0) * r.n + ni + i0] === SUELO.noSePisa) continue;
      // en diagonal, sin cortar la esquina de lo que no se pisa
      if (di && dj && (suelos[(kj + i0) * r.n + ni + i0] === SUELO.noSePisa || suelos[(nj + i0) * r.n + ki + i0] === SUELO.noSePisa)) continue;
      let paso = di && dj ? Math.SQRT2 : 1;
      if (holgura) {
        const tiene = holgura[(nj + i0) * r.n + ni + i0]! * r.celda;
        if (tiene < pide) paso *= 1 + PENA_ESTRECHO * (1 - tiene / pide);
      }
      meter(v, gk + paso, k);
    }
    // en una subida, al otro piso, en la misma celda
    const c = enRejilla(l);
    if (enlace?.[c]) for (let p = 0; p < capas.length; p++) {
      const v = p * ww + l;
      if (p !== capa && cerrada[v] !== vez && capas[p]!.celdas[c] !== SUELO.noSePisa) meter(v, gk, k);
    }
  }
  if (llegada < 0) return null;
  // las celdas del camino, del final al principio, en puntos (sus centros), con `desde` y `hasta` en sus extremos
  const celdas: number[] = [];
  for (let k = llegada; k !== -1; k = padre[k]!) celdas.push(k);
  celdas.reverse();
  const capa = celdas.map((k) => Math.floor(k / ww));
  const centro = (k: number): P => { const l = k % ww; return { x: ((l % w) + i0 + 0.5) * r.celda - r.lado / 2, y: (Math.floor(l / w) + i0 + 0.5) * r.celda - r.lado / 2 }; };
  const puntos = celdas.map(centro);
  puntos[0] = { ...desde };
  puntos[puntos.length - 1] = { ...hasta };
  // alisado, en cada piso por su rejilla; donde se cambia de piso, su punto
  const alisado: P[] = [];
  for (let i = 0; i < puntos.length - 1;) {
    let j = i + 1;
    while (j + 1 < puntos.length && capa[j + 1] === capa[i] && capa[j] === capa[i] && enRecta(capas[capa[i]!]!, puntos[i]!, puntos[j + 1]!)) j++;
    const a = alisado.at(-1);
    if (!a || a.x !== puntos[j]!.x || a.y !== puntos[j]!.y) alisado.push(puntos[j]!);
    i = j;
  }
  return alisado;
}
