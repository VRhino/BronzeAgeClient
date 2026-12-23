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
/** Las zonas de una rejilla: el número de la de cada celda que se pisa (0, la que no), las que se tocan por un lado. Como el A* no corta
 * esquinas, de una zona no se llega a otra: sin buscar, se sabe que no hay camino (en el campo grande de la ciudadela, buscar hasta agotar
 * la rejilla costaba más de un segundo). Se calcula una vez por rejilla y se guarda. */
const zonas = new WeakMap<Uint8Array, Int32Array>();
/** La primera y la última fila (y columna) de `r` en el cuadrado de medio lado `medio` m alrededor del centro. */
const ventana = (r: Rejilla, medio: number) => [Math.max(0, Math.floor((r.lado / 2 - medio) / r.celda)), Math.min(r.n - 1, Math.floor((r.lado / 2 + medio) / r.celda))] as const;
/** Solo en la ventana de las búsquedas (el cuadrado de medio lado `medio` m alrededor del centro): fuera, 0. En una rejilla de 2400 m de lado,
 * la entera costaba ~150 ms cada vez que se abría o cerraba una puerta. */
function zonasDe(r: Rejilla, medio: number): Int32Array {
  let z = zonas.get(r.celdas);
  if (z) return z;
  const n = r.n, [i0, i1] = ventana(r, medio), cola = new Int32Array((i1 - i0 + 1) ** 2);
  z = new Int32Array(n * n);
  let zona = 0, b = 0;
  const meter = (v: number) => {
    if (!z![v] && r.celdas[v] !== SUELO.noSePisa) (z![v] = zona), (cola[b++] = v);
  };
  for (let j0 = i0; j0 <= i1; j0++) for (let k0 = j0 * n + i0; k0 <= j0 * n + i1; k0++) {
    if (z[k0] || r.celdas[k0] === SUELO.noSePisa) continue;
    z[k0] = ++zona;
    [cola[0], b] = [k0, 1];
    for (let a = 0; a < b; a++) {
      const k = cola[a]!, i = k % n, j = (k - i) / n;
      if (i > i0) meter(k - 1);
      if (i < i1) meter(k + 1);
      if (j > i0) meter(k - n);
      if (j < i1) meter(k + n);
    }
  }
  zonas.set(r.celdas, z);
  return z;
}

/** Las celdas `ks` de `r` cambiaron (se pisan o dejan de pisarse) sin partir ni juntar zonas (una escala que se apoya o se quita: un fondo de saco
 * en la de su muro): las que se pisan, a la zona de una vecina; las que no, fuera. Sin recalcular las de toda la rejilla. */
export function retocarZonas(r: Rejilla, ks: number[]): void {
  const z = zonas.get(r.celdas);
  if (!z) return;
  for (const k of ks) z[k] = 0;
  let pendientes = ks.filter((k) => r.celdas[k] !== SUELO.noSePisa);
  // de la que linda con una ya con zona hacia fuera, hasta que no quede ninguna (o ninguna linde)
  for (let antes = -1; pendientes.length && pendientes.length !== antes; ) {
    antes = pendientes.length;
    pendientes = pendientes.filter((k) => !(z[k] = z[k - 1] || z[k + 1] || z[k - r.n] || z[k + r.n] || 0));
  }
}

/** Las zonas de los dos pisos juntas por sus enlaces: la raíz de cada zona (las del suelo, `1..`; las del muro, desde `base`). Se calcula una vez por
 * enlace y suelo (cambia al abrirse o cerrarse una puerta). */
const uniones = new WeakMap<Uint8Array, { de: Uint8Array[]; raiz: Int32Array; base: number }>();
function unionesDe(capas: Rejilla[], enlace: Uint8Array, medio: number) {
  const u = uniones.get(enlace);
  if (u && u.de[0] === capas[0]!.celdas && u.de[1] === capas[1]!.celdas) return u;
  const z0 = zonasDe(capas[0]!, medio), z1 = zonasDe(capas[1]!, medio), n = capas[0]!.n, [i0, i1] = ventana(capas[0]!, medio);
  const enVentana = (f: (k: number) => void) => { for (let j = i0; j <= i1; j++) for (let k = j * n + i0; k <= j * n + i1; k++) f(k); };
  const mayor = (z: Int32Array) => { let m = 0; enVentana((k) => void (m = Math.max(m, z[k]!))); return m; };
  const base = mayor(z0) + 1, raiz = new Int32Array(base + mayor(z1) + 1).map((_, i) => i);
  const de = (x: number): number => (raiz[x] === x ? x : (raiz[x] = de(raiz[x]!)));
  enVentana((k) => void (enlace[k] && z0[k] && z1[k] && (raiz[de(z0[k]!)] = de(base + z1[k]!))));
  for (let i = 0; i < raiz.length; i++) raiz[i] = de(i);
  const nuevo = { de: [capas[0]!.celdas, capas[1]!.celdas], raiz, base };
  uniones.set(enlace, nuevo);
  return nuevo;
}
/** Las zonas de los dos pisos, ya calculadas en la ventana de medio lado `medio`: que no las pague el primer camino que se busque. */
export const prepararZonas = (pisos: [Rejilla, Rejilla], enlace: Uint8Array, medio: number): void => void unionesDe(pisos, enlace, medio);

/** ¿Se llega de la celda `a` del piso `p` a la `b` del piso `q`? Si la de salida no se pisa (se sale de donde no se debería), sí: que lo diga la búsqueda. */
function seTocan(capas: Rejilla[], enlace: Uint8Array | null, p: number, a: number, q: number, b: number, medio: number): boolean {
  const za = zonasDe(capas[p]!, medio)[a]!, zb = zonasDe(capas[q]!, medio)[b]!;
  // fuera de la ventana de las zonas (si se buscó con una más pequeña), que lo diga la búsqueda
  if (!za || !zb) return true;
  if (!enlace || capas.length === 1) return p === q && za === zb;
  const u = unionesDe(capas, enlace, medio), id = (piso: number, z: number) => u.raiz[piso ? u.base + z : z];
  return id(p, za) === id(q, zb);
}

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

// shortcut: sin tope de celdas abiertas, una búsqueda de punta a punta del fuerte con puertas cerradas en medio tarda 200–270 ms (un paso de hasta
// ~0,5 s); limitarla o guardar los caminos por destino si una batalla real se nota a tirones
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
  // sin buscar: si de la zona de salida no se llega a la de ninguna meta, no hay camino (`zonasDe`)
  const sale = (p: number) => !!((pisoDesde >> p) & 1);
  if (!metas.some((m, p) => m && capas.some((_, q) => sale(q) && seTocan(capas, enlace, q, enRejilla(ini), p, enRejilla(fin), medio)))) return null;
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
