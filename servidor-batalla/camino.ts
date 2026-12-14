// La búsqueda de camino de las batallas (Víctor, 2026-12-14: «es la base para todo lo demás»): A* sobre la rejilla de lo que no se pisa (agua
// honda, acantilado, casas) y de lo que frena (cercas y empalizadas), en 8 direcciones y sin cortar esquinas de lo que no se pisa. El camino
// se alisa (de un punto se salta al más lejano que se ve en línea recta sin pisar nada que no pise el camino) y lo usan bloques y carros: se
// busca solo al cambiar de destino (`reglas.ts`, `haciaPorCamino`). Solo el centro del bloque esquiva: el bloque, con su ancho, puede pisar
// una esquina de una casa.
import { SUELO, type Rejilla } from '../src/batalla/campo/pueblo';

interface P {
  x: number;
  y: number;
}

/** Lo que anda un bloque dentro de una cerca o una empalizada, por su velocidad (Víctor, 2026-12-14: «frena»), por ajustar jugando. */
export const FRENA = 0.35;

/** Lo que hay en `p`: fuera de la rejilla, libre. */
export function sueloEn(r: Rejilla, p: P): number {
  const i = Math.floor((p.x + r.lado / 2) / r.celda), j = Math.floor((p.y + r.lado / 2) / r.celda);
  return i < 0 || j < 0 || i >= r.n || j >= r.n ? SUELO.libre : r.celdas[j * r.n + i]!;
}

/** Las celdas que frenan en la recta de `a` a `b` (mirando cada medio metro), o Infinity si pisa alguna que no se pisa. */
export function enRecta(r: Rejilla, a: P, b: P): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d * 2);
  let frena = 0, ultima = -1;
  for (let k = 0; k <= n; k++) {
    const x = a.x + ((b.x - a.x) * k) / (n || 1), y = a.y + ((b.y - a.y) * k) / (n || 1);
    const i = Math.floor((x + r.lado / 2) / r.celda), j = Math.floor((y + r.lado / 2) / r.celda);
    if (i < 0 || j < 0 || i >= r.n || j >= r.n) continue;
    const c = j * r.n + i;
    if (c === ultima) continue;
    ultima = c;
    if (r.celdas[c] === SUELO.noSePisa) return Infinity;
    if (r.celdas[c] === SUELO.frena) frena++;
  }
  return frena;
}

/** Un montículo binario de índices por su coste. */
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
      [this.k[i], this.f[i], this.k[p], this.f[p]] = [this.k[p]!, this.f[p]!, k, f];
      i = p;
    }
  }
  sacar(): number {
    const top = this.k[0]!, k = this.k.pop()!, f = this.f.pop()!;
    if (this.k.length) {
      let i = 0;
      this.k[0] = k;
      this.f[0] = f;
      for (;;) {
        const l = 2 * i + 1, d = l + 1;
        let m = i;
        if (l < this.k.length && this.f[l]! < this.f[m]!) m = l;
        if (d < this.k.length && this.f[d]! < this.f[m]!) m = d;
        if (m === i) break;
        [this.k[i], this.f[i], this.k[m], this.f[m]] = [this.k[m]!, this.f[m]!, this.k[i]!, this.f[i]!];
        i = m;
      }
    }
    return top;
  }
}

const VECINOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** El camino de `desde` a `hasta` dentro del cuadrado de medio lado `medio` (m) alrededor del centro del campo: los puntos por los que pasa,
 * sin `desde` y acabando en `hasta`; null si no se llega (o `hasta` no se pisa). Lo que frena cuesta 1/`FRENA` veces más. */
export function buscarCamino(r: Rejilla, desde: P, hasta: P, medio: number): P[] | null {
  // la ventana de celdas en la que se busca
  const i0 = Math.max(0, Math.floor((r.lado / 2 - medio) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((r.lado / 2 + medio) / r.celda)), w = i1 - i0 + 1;
  const local = (p: P) => {
    const i = Math.min(i1, Math.max(i0, Math.floor((p.x + r.lado / 2) / r.celda))), j = Math.min(i1, Math.max(i0, Math.floor((p.y + r.lado / 2) / r.celda)));
    return (j - i0) * w + (i - i0);
  };
  const suelo = (k: number) => r.celdas[(Math.floor(k / w) + i0) * r.n + (k % w) + i0]!;
  const ini = local(desde), fin = local(hasta);
  if (suelo(fin) === SUELO.noSePisa) return null;
  const g = new Float32Array(w * w).fill(Infinity), padre = new Int32Array(w * w).fill(-1), cerrada = new Uint8Array(w * w), abiertos = new Monton();
  const fi = fin % w, fj = Math.floor(fin / w);
  // la distancia octil, en celdas: nunca más que el coste de verdad
  const h = (k: number) => {
    const dx = Math.abs((k % w) - fi), dy = Math.abs(Math.floor(k / w) - fj);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  g[ini] = 0;
  abiertos.meter(ini, h(ini));
  while (!abiertos.vacio) {
    const k = abiertos.sacar();
    if (cerrada[k]) continue;
    if (k === fin) break;
    cerrada[k] = 1;
    const ki = k % w, kj = Math.floor(k / w);
    for (const [di, dj] of VECINOS) {
      const ni = ki + di, nj = kj + dj;
      if (ni < 0 || nj < 0 || ni >= w || nj >= w) continue;
      const v = nj * w + ni, s = suelo(v);
      if (cerrada[v] || s === SUELO.noSePisa) continue;
      // en diagonal, sin cortar la esquina de lo que no se pisa
      if (di && dj && (suelo(kj * w + ni) === SUELO.noSePisa || suelo(nj * w + ki) === SUELO.noSePisa)) continue;
      const nuevo = g[k]! + (di && dj ? Math.SQRT2 : 1) * (s === SUELO.frena ? 1 / FRENA : 1);
      if (nuevo >= g[v]!) continue;
      g[v] = nuevo;
      padre[v] = k;
      abiertos.meter(v, nuevo + h(v));
    }
  }
  if (padre[fin] === -1 && fin !== ini) return null;
  // las celdas del camino, del final al principio, en puntos (sus centros), con `desde` y `hasta` en sus extremos
  const celdas: number[] = [];
  for (let k = fin; k !== -1; k = padre[k]!) celdas.push(k);
  celdas.reverse();
  const centro = (k: number): P => ({ x: ((k % w) + i0 + 0.5) * r.celda - r.lado / 2, y: (Math.floor(k / w) + i0 + 0.5) * r.celda - r.lado / 2 });
  const puntos = celdas.map(centro);
  puntos[0] = { ...desde };
  puntos[puntos.length - 1] = { ...hasta };
  // lo que frena del camino hasta cada punto, para alisar sin atajar por una cerca que el camino rodea
  const frena: number[] = [];
  celdas.forEach((k, i) => frena.push((frena[i - 1] ?? 0) + (suelo(k) === SUELO.frena ? 1 : 0)));
  const alisado: P[] = [];
  for (let i = 0; i < puntos.length - 1;) {
    let j = i + 1;
    while (j + 1 < puntos.length && enRecta(r, puntos[i]!, puntos[j + 1]!) <= frena[j + 1]! - frena[i]! + (suelo(celdas[i]!) === SUELO.frena ? 1 : 0)) j++;
    alisado.push(puntos[j]!);
    i = j;
  }
  return alisado;
}
