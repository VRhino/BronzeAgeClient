// Líneas pegadas al relieve: la ruta de la columna y el aro del destino (líneas finas) y las cintas con anchura de verdad de ríos, vados,
// caminos, fronteras y zonas.
import * as THREE from 'three';

type Punto = { x: number; y: number };

/** Los puntos de una polilínea muestreados cada `paso` u y subidos `dy` sobre el suelo (`alturaU`, en unidades de escena). */
export function pegarAlSuelo(puntos: readonly Punto[], alturaU: (x: number, y: number) => number, paso = 0.5, dy = 0.12): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (let k = 0; k < puntos.length; k++) {
    const b = puntos[k]!;
    if (k === 0) { out.push(new THREE.Vector3(b.x, alturaU(b.x, b.y) + dy, b.y)); continue; }
    const a = puntos[k - 1]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / paso));
    for (let s = 1; s <= n; s++) {
      const x = a.x + ((b.x - a.x) * s) / n, y = a.y + ((b.y - a.y) * s) / n;
      out.push(new THREE.Vector3(x, alturaU(x, y) + dy, y));
    }
  }
  return out;
}

/** Una línea pegada al suelo. */
export function linea(puntos: readonly Punto[], alturaU: (x: number, y: number) => number, material: THREE.LineBasicMaterial, dy = 0.12): THREE.Line {
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pegarAlSuelo(puntos, alturaU, 0.5, dy)), material);
}

/** Un aro de radio `r` pegado al suelo. */
export function aro(centro: Punto, r: number, alturaU: (x: number, y: number) => number, material: THREE.LineBasicMaterial, dy = 0.14): THREE.Line {
  const n = Math.max(24, Math.ceil(r * 12)), pts: Punto[] = [];
  for (let k = 0; k <= n; k++) pts.push({ x: centro.x + r * Math.cos((k / n) * Math.PI * 2), y: centro.y + r * Math.sin((k / n) * Math.PI * 2) });
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pegarAlSuelo(pts, alturaU, Math.max(0.1, r / 20), dy)), material);
}

/**
 * La ruta de una columna o una caravana pegada al suelo, que se va acortando por delante según anda. El trazado se muestrea una vez (cada 0,5 u,
 * con su altura) y, mientras lo que queda por andar sea el final de lo muestreado, solo cambia desde qué muestra se dibuja (`drawRange`) y el
 * tramo corto de la cabeza al siguiente vértice. Antes se volvían a muestrear todas las rutas cada vez que cualquier cabeza avanzaba 0,1 u: con
 * muchas caravanas en marcha (los carros de acarreo) era casi en cada fotograma.
 */
export class RutaEnSuelo {
  readonly grupo = new THREE.Group();
  private vertices: Punto[] = [];
  /** Dónde empieza cada vértice en las muestras de `linea`. */
  private inicioDe: number[] = [];
  private readonly linea: THREE.Line;
  private readonly cabeza: THREE.Line;
  private claveCabeza = '';
  private suelo = -1;

  constructor(private readonly material: THREE.LineBasicMaterial, private readonly alturaU: (x: number, y: number) => number, private readonly dy = 0.12) {
    this.linea = new THREE.Line(new THREE.BufferGeometry(), material);
    this.cabeza = new THREE.Line(new THREE.BufferGeometry(), material);
    this.linea.frustumCulled = false; // el `drawRange` cambia y la esfera de la geometría entera no
    this.grupo.add(this.linea, this.cabeza);
  }

  /** `ruta`: la cabeza y lo que le queda por andar (como la da la proyección). `suelo` cambia cuando cambia el suelo pintado: se rehace. */
  fijar(ruta: readonly Punto[], suelo = 0): void {
    const resto = ruta.slice(1), cabeza = ruta[0];
    if (!cabeza || !resto.length) { this.grupo.visible = false; return; }
    this.grupo.visible = true;
    let desde = this.vertices.length - resto.length;
    if (suelo !== this.suelo) { this.suelo = suelo; this.claveCabeza = ''; desde = -1; }
    if (desde < 0 || !mismosPuntos(this.vertices, resto, desde)) {
      this.construir(resto);
      desde = 0;
    }
    const inicio = this.inicioDe[desde] ?? 0, total = this.linea.geometry.getAttribute('position')?.count ?? 0;
    this.linea.geometry.setDrawRange(inicio, Math.max(0, total - inicio));
    // de la cabeza al siguiente vértice: corto (≤ 4 u en la red del servidor), se rehace cuando la cabeza avanza 0,05 u
    const sig = resto[0]!, clave = `${cabeza.x.toFixed(2)},${cabeza.y.toFixed(2)}>${sig.x},${sig.y}`;
    if (clave !== this.claveCabeza) {
      this.claveCabeza = clave;
      const pts = pegarAlSuelo([cabeza, sig], this.alturaU, 0.5, this.dy);
      this.cabeza.geometry.dispose();
      this.cabeza.geometry = new THREE.BufferGeometry().setFromPoints(pts);
      if (this.material instanceof THREE.LineDashedMaterial) this.cabeza.computeLineDistances();
    }
  }

  private construir(vertices: readonly Punto[]): void {
    this.vertices = vertices.map((p) => ({ x: p.x, y: p.y }));
    this.inicioDe = [];
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k < vertices.length; k++) {
      pts.push(...(k ? pegarAlSuelo([vertices[k - 1]!, vertices[k]!], this.alturaU, 0.5, this.dy).slice(1) : pegarAlSuelo([vertices[0]!], this.alturaU, 0.5, this.dy)));
      this.inicioDe.push(pts.length - 1);
    }
    this.linea.geometry.dispose();
    this.linea.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    if (this.material instanceof THREE.LineDashedMaterial) this.linea.computeLineDistances();
  }

  destruir(): void {
    this.linea.geometry.dispose();
    this.cabeza.geometry.dispose();
    this.grupo.removeFromParent();
  }
}

/** ¿Es `b` igual a `a` desde `desde`? */
function mismosPuntos(a: readonly Punto[], b: readonly Punto[], desde: number): boolean {
  if (a.length - desde !== b.length) return false;
  for (let k = 0; k < b.length; k++) if (a[desde + k]!.x !== b[k]!.x || a[desde + k]!.y !== b[k]!.y) return false;
  return true;
}

/** Lo que queda por andar de una ruta: desde el tramo más cercano a `donde` hasta el final. */
export function rutaPendiente(ruta: readonly Punto[], donde: Punto): Punto[] {
  if (ruta.length < 2) return [];
  let mejor = 0, dist = Infinity;
  for (let k = 1; k < ruta.length; k++) {
    const a = ruta[k - 1]!, b = ruta[k]!, dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((donde.x - a.x) * dx + (donde.y - a.y) * dy) / l)) : 0;
    const d = Math.hypot(donde.x - a.x - t * dx, donde.y - a.y - t * dy);
    if (d < dist) { dist = d; mejor = k; }
  }
  return [donde, ...ruta.slice(mejor)];
}

export interface OpcionesCinta {
  /** Lo que sube sobre el suelo, en u. */
  dy?: number;
  /** `'bajo'`: la cinta va plana a la altura del punto más bajo del corte (el agua en su cauce). `'encima'` (por defecto): cada borde sobre su
   * suelo, y toda ella por encima del centro (un camino o una raya que no se hunde en la ladera ni en un lomo). */
  asiento?: 'bajo' | 'encima';
  /** [lleno, hueco] en u, para una raya discontinua. */
  trazo?: readonly [number, number];
  /** Cada cuánto se muestrea, en u. */
  paso?: number;
  /** Corre la cinta de lado, en u: positivo hacia la izquierda del sentido de los puntos (el interior de un contorno antihorario). */
  desplazar?: number | ((x: number, y: number) => number);
  /** Con coordenadas de textura: `u` de 0 (izquierda) a 1 (derecha) de lado a lado y `v` = lo recorrido / `periodo` (lo que ocupa una vez la
   * textura a lo largo, en u), contando desde `desde` u (lo andado antes del primer punto: así un tramo recortado no corre la textura). */
  textura?: { periodo: number; desde?: number };
  /** Con `asiento: 'bajo'`, la altura ya calculada de la cinta en una muestra (x, y), si la hay (el nivel del agua de un río, que se
   * calcula una vez a lo largo de todo él); sin ella, la del punto más bajo del corte. */
  nivel?: (x: number, y: number) => number | undefined;
  /** Funde los extremos de la cinta (0.251.1, donde un camino de tierra sigue a un sendero): en los primeros `inicio` u y los últimos `fin`
   * u del trazo entero (`total` u; el tramo empieza a `desde` u) la cinta se estrecha hasta `anchoMin` y se vuelve transparente. Con esta
   * opción la cinta lleva color por vértice (blanco, con el alfa del fundido). `salir`: al revés, opaca en el extremo y transparente hacia
   * dentro, sin estrecharse (el sendero que sigue un poco sobre el camino que nace de él: los dos se cruzan y nunca queda hueco). */
  fundir?: { desde: number; total: number; inicio: number; fin: number; anchoMin: number; salir?: boolean };
}

/** Hasta dónde llega una cinta por dentro de una curva, en radios de la curva (1 sería su centro). */
const DOBLEZ = 0.9;

/** Una cinta de `ancho` u a lo largo de `puntos`, pegada al relieve: una muestra cada `paso` u con un vértice a cada lado. Las caras miran
 * arriba. `null` si no hay tramo. El ancho (y `desplazar`) pueden ir por punto, para un río que crece aguas abajo. */
export function cinta(puntos: readonly Punto[], alturaU: (x: number, y: number) => number, ancho: number | ((x: number, y: number) => number), o: OpcionesCinta = {}): THREE.BufferGeometry | null {
  const paso = o.paso ?? 0.5, dy = o.dy ?? 0.05;
  const anchoEn = typeof ancho === 'number' ? () => ancho : ancho;
  const desplazarEn = typeof o.desplazar === 'function' ? o.desplazar : (() => { const d = (o.desplazar as number | undefined) ?? 0; return () => d; })();
  // las muestras, con lo recorrido hasta cada una (para la raya discontinua)
  const xs: number[] = [], ys: number[] = [], s: number[] = [];
  let recorrido = 0;
  for (let k = 0; k < puntos.length; k++) {
    const b = puntos[k]!;
    if (k === 0) { xs.push(b.x); ys.push(b.y); s.push(0); continue; }
    const a = puntos[k - 1]!, l = Math.hypot(b.x - a.x, b.y - a.y);
    if (!l) continue;
    const n = Math.max(1, Math.ceil(l / paso));
    for (let i = 1; i <= n; i++) { xs.push(a.x + ((b.x - a.x) * i) / n); ys.push(a.y + ((b.y - a.y) * i) / n); s.push(recorrido + (l * i) / n); }
    recorrido += l;
  }
  const m = xs.length;
  if (m < 2) return null;
  const pos = new Float32Array(m * 6), nor = new Float32Array(m * 6), uv = o.textura ? new Float32Array(m * 4) : null;
  const col = o.fundir ? new Float32Array(m * 8) : null;
  for (let k = 0; k < m; k++) {
    if (uv) { const v = ((o.textura!.desde ?? 0) + s[k]!) / o.textura!.periodo; uv.set([0, v, 1, v], 4 * k); }
    const a = Math.max(0, k - 1), b = Math.min(m - 1, k + 1);
    const tx = xs[b]! - xs[a]!, ty = ys[b]! - ys[a]!, l = Math.hypot(tx, ty) || 1;
    let medio = anchoEn(xs[k]!, ys[k]!) / 2;
    if (o.fundir) {
      const f = o.fundir, andado = f.desde + s[k]!;
      const t = Math.min(1, f.inicio > 0 ? andado / f.inicio : 1, f.fin > 0 ? (f.total - andado) / f.fin : 1);
      const suave = Math.max(0, t) ** 2 * (3 - 2 * Math.max(0, t));
      const alfa = f.salir ? 1 - suave : suave;
      if (!f.salir) medio = f.anchoMin / 2 + (medio - f.anchoMin / 2) * suave;
      col!.set([1, 1, 1, alfa, 1, 1, 1, alfa], 8 * k);
    }
    const desplazar = desplazarEn(xs[k]!, ys[k]!);
    const ux = -ty / l, uy = tx / l, x = xs[k]! + ux * desplazar, y = ys[k]! + uy * desplazar;
    // lo que se aparta del eje cada lado (+ a la izquierda); por dentro de una curva, nunca más allá de su centro (`DOBLEZ` de su radio):
    // si no, la cinta se dobla sobre sí misma y barre un triángulo fuera del río (autor, 2026-11-25: «desastre de meandros»)
    let ladoI = desplazar + medio, ladoD = desplazar - medio;
    if (k > 0 && k < m - 1) {
      const pa = { x: xs[k - 1]!, y: ys[k - 1]! }, pd = { x: xs[k + 1]!, y: ys[k + 1]! };
      const ax = xs[k]! - pa.x, ay = ys[k]! - pa.y, bx = pd.x - xs[k]!, by = pd.y - ys[k]!, giro = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
      const radio = (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2 / Math.max(1e-9, Math.abs(giro));
      if (giro > 0) { ladoI = Math.min(ladoI, radio * DOBLEZ); ladoD = Math.min(ladoD, radio * DOBLEZ); }
      else if (giro < 0) { ladoI = Math.max(ladoI, -radio * DOBLEZ); ladoD = Math.max(ladoD, -radio * DOBLEZ); }
    }
    const xi = xs[k]! + ux * ladoI, yi = ys[k]! + uy * ladoI, xd = xs[k]! + ux * ladoD, yd = ys[k]! + uy * ladoD;
    const hc = alturaU(x, y), hi = alturaU(xi, yi), hd = alturaU(xd, yd);
    let izq: number, der: number;
    if (o.asiento === 'bajo') izq = der = o.nivel?.(xs[k]!, ys[k]!) ?? Math.min(hc, hi, hd);
    else { const subir = Math.max(0, hc - (hi + hd) / 2); izq = hi + subir; der = hd + subir; }
    pos.set([xi, izq + dy, yi, xd, der + dy, yd], 6 * k);
    nor.set([0, 1, 0, 0, 1, 0], 6 * k);
  }
  const indices: number[] = [];
  for (let k = 1; k < m; k++) {
    if (o.trazo) {
      const ciclo = o.trazo[0] + o.trazo[1];
      if (((s[k - 1]! + s[k]!) / 2) % ciclo > o.trazo[0]) continue;
    }
    const a = 2 * (k - 1);
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); // vistas desde arriba, en el sentido contrario a las agujas: de frente
  }
  if (!indices.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** El signo del área de un contorno en (x, y): 1 si va en sentido antihorario (su interior queda a la izquierda), -1 si no. */
export function sentidoDe(puntos: readonly Punto[]): 1 | -1 {
  let a = 0;
  for (let k = 0; k < puntos.length; k++) {
    const p = puntos[k]!, q = puntos[(k + 1) % puntos.length]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a >= 0 ? 1 : -1;
}

/** Los puntos de un círculo (cerrado: el último repite el primero). */
export function circulo(centro: Punto, r: number, lados = Math.max(24, Math.ceil(r * 6))): Punto[] {
  const out: Punto[] = [];
  for (let k = 0; k <= lados; k++) out.push({ x: centro.x + r * Math.cos((k / lados) * Math.PI * 2), y: centro.y + r * Math.sin((k / lados) * Math.PI * 2) });
  return out;
}

/** Los tramos de una polilínea que caen en la caja [x0, x1] × [y0, y1]: los segmentos con algún extremo dentro, seguidos, así cada tramo
 * llega hasta el vértice de fuera. */
export function tramosEnCaja(puntos: readonly Punto[], x0: number, y0: number, x1: number, y1: number): Punto[][] {
  const dentro = (p: Punto) => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
  const out: Punto[][] = [];
  let actual: Punto[] = [];
  for (let k = 1; k < puntos.length; k++) {
    const a = puntos[k - 1]!, b = puntos[k]!;
    if (dentro(a) || dentro(b)) {
      if (!actual.length) actual.push(a);
      actual.push(b);
    } else if (actual.length) {
      out.push(actual);
      actual = [];
    }
  }
  if (actual.length) out.push(actual);
  return out;
}

/** Lo largo de una polilínea hasta cada vértice. */
export function recorridos(puntos: readonly Punto[]): number[] {
  const out = [0];
  for (let k = 1; k < puntos.length; k++) out.push(out[k - 1]! + Math.hypot(puntos[k]!.x - puntos[k - 1]!.x, puntos[k]!.y - puntos[k - 1]!.y));
  return out;
}

/** Ramer-Douglas-Peucker: quita los vértices que se apartan menos de `tolerancia` u de la recta entre los que se quedan. Los extremos, siempre. */
export function simplificar(puntos: readonly Punto[], tolerancia: number): Punto[] {
  if (puntos.length < 3) return [...puntos];
  const queda = new Uint8Array(puntos.length);
  queda[0] = queda[puntos.length - 1] = 1;
  const pila: [number, number][] = [[0, puntos.length - 1]];
  while (pila.length) {
    const [i, j] = pila.pop()!;
    const a = puntos[i]!, b = puntos[j]!, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
    let peor = -1, max = tolerancia;
    for (let k = i + 1; k < j; k++) {
      const q = puntos[k]!, d = l ? Math.abs((q.x - a.x) * dy - (q.y - a.y) * dx) / l : Math.hypot(q.x - a.x, q.y - a.y);
      if (d > max) { max = d; peor = k; }
    }
    if (peor >= 0) { queda[peor] = 1; pila.push([i, peor], [peor, j]); }
  }
  return puntos.filter((_, k) => queda[k]);
}

/** Chaikin: en cada vuelta, cada esquina se corta por un cuarto de sus dos tramos (como mucho `corteMax` u). Los extremos no se mueven. */
export function chaikin(puntos: readonly Punto[], vueltas: number, corteMax: number): Punto[] {
  let ps = [...puntos];
  for (let v = 0; v < vueltas && ps.length >= 3; v++) {
    const out: Punto[] = [ps[0]!];
    for (let k = 0; k < ps.length - 1; k++) {
      const a = ps[k]!, b = ps[k + 1]!, l = Math.hypot(b.x - a.x, b.y - a.y), t = l ? Math.min(0.25, corteMax / l) : 0;
      if (k > 0) out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      if (k < ps.length - 2) out.push({ x: b.x - (b.x - a.x) * t, y: b.y - (b.y - a.y) * t });
    }
    out.push(ps[ps.length - 1]!);
    ps = out;
  }
  return ps;
}

/** El trazado de un camino tal como se pinta. El servidor lo manda nodo a nodo de su red (cada 4 u, en ocho direcciones): una escalera. Se pasa
 * por el punto medio de cada tramo (que sigue sobre la red), se quitan los vértices que no doblan y se redondean las curvas; los extremos, que
 * es donde se juntan los caminos, no se mueven, ni los vértices de `fijos` (índices, en orden: las plazas y pueblos que el camino cruza), donde
 * se parte y cada trozo se suaviza aparte. */
export function suavizarCamino(puntos: readonly Punto[], fijos: readonly number[] = []): Punto[] {
  if (fijos.length) {
    const out: Punto[] = [];
    let desde = 0;
    for (const k of [...fijos, puntos.length - 1]) {
      if (k <= desde || k > puntos.length - 1) continue;
      const trozo = suavizarCamino(puntos.slice(desde, k + 1));
      out.push(...(out.length ? trozo.slice(1) : trozo));
      desde = k;
    }
    return out;
  }
  if (puntos.length < 3) return [...puntos];
  const medios: Punto[] = [puntos[0]!];
  for (let k = 1; k < puntos.length; k++) medios.push({ x: (puntos[k - 1]!.x + puntos[k]!.x) / 2, y: (puntos[k - 1]!.y + puntos[k]!.y) / 2 });
  medios.push(puntos[puntos.length - 1]!);
  return chaikin(simplificar(medios, 0.3), 3, 1.5);
}
