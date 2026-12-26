// El terreno de una ciudad que sigue su relieve (prueba, sin fusionar): cada calle con su altura, cada casa a la de la calle de su fachada y, entre
// ellas, el suelo más tendido. Lo usan la visita (`aplanado.worker.ts`) y la batalla (`batalla/campo/ticket.ts`), en vez de `aplanarGrupos`.

import type { Campo, P } from '../batalla/campo/generador';
import type { CeldaDeMuro, CiudadEnVista, EdificioEnVista } from './estado';

/** Con el id de la ciudad acabado así, el terreno se aplana como antes, para comparar los dos en las mesas (`&suelo=hoy`). */
// shortcut: solo para la prueba, quitarlo con `aplanarGrupos` cuando se decida cuál se queda
export const COMO_HOY = '@suelo-de-hoy';
/** ¿Sigue la ciudad `c` su relieve? */
export const seAsienta = (c: CiudadEnVista): boolean => !c.fuerte && !c.id.endsWith(COMO_HOY);

type Caja = { x: number; y: number; ancho: number; alto: number };

/** Lo que se asienta, en ul desde el centro de la ciudad. */
export interface Planta {
  celda: number;
  edificios: (Caja & Pick<EdificioEnVista, 'tipo' | 'frente' | 'giro'>)[];
  calles: Caja[];
  caminos: Caja[];
  muro: Pick<CeldaDeMuro, 'x' | 'y' | 'clase'>[];
}

/** El campo sin asentar: las alturas naturales, su detalle fractal (que dentro de la ciudad no va) y su agua. */
export type Natural = Pick<Campo, 'alturas' | 'detalle' | 'lamina' | 'aAgua' | 'nAlturas' | 'pasoAlturas' | 'nZonas' | 'celdaZonas' | 'lado'>;

/** Pendientes más fuertes (m/m) entre dos celdas vecinas: calle mayor (y de un puesto a otro), calle de casas (en escalones) y
 * muralla (un escalón de su adarve por celda, `ESCALON` de `batalla/campo/plaza.ts`: las escalas y las torres cuentan con él). */
const MAYOR = 0.25, CALLE = 0.6, MURO = 0.25;
/** Lo que tarda el terreno en volver al suyo fuera de lo construido (m) y, en celdas, desde dónde y en cuánto vuelve su detalle. */
const VUELTA = 40, DETALLE_DESDE = 2, DETALLE_EN = 9;
/** El suelo abierto: se anda por él, llano, a la altura que piden las calles de alrededor. */
const ABIERTOS = new Set(['plaza', 'pozo', 'parque', 'plazaDeArmas', 'patioDeGremios', 'puestoMercado']);
/** De aquí en celdas, un edificio (granja, corral) es de las afueras: a la altura media de su suelo. */
const GRANDE = 17;

const NADA = 0, VIA = 1, CAMINO = 2, SUELTO = 3, HUECO = 4, MURALLA = 5, TORRE = 6, PUERTA = 7;
const CLASE = { muro: MURALLA, torre: TORRE, puerta: PUERTA } as const;
/** La ventana del trazado, en celdas a cada lado del centro. */
const O = 97, V = 2 * O + 1, VECINAS = [1, -1, V, -V] as const;

export function plantaDe(c: CiudadEnVista): Planta {
  const caja = ({ x, y, ancho, alto }: Caja): Caja => ({ x, y, ancho, alto });
  return {
    celda: c.celda, calles: c.calles.map(caja), caminos: c.caminos.map(caja),
    edificios: c.edificios.map((e) => ({ ...caja(e), tipo: e.tipo, frente: e.frente, giro: e.giro })),
    muro: c.recintos.flatMap((r) => r.celdas.map((q) => ({ x: q.x, y: q.y, clase: q.clase }))),
  };
}

/** Las alturas del campo `n` con la planta `c` asentada en `sitio` (m del campo), a `k` m por ul. El agua no se toca. */
export function asentarCiudad(n: Natural, c: Planta, sitio: P, k: number): Float32Array {
  const NA = n.nAlturas, P = n.pasoAlturas, L = n.lado / 2, C = c.celda * k, T = c.celda;
  const ix = (q: number, r: number) => (r + O) * V + q + O, col = (i: number) => (i % V) - O, fila = (i: number) => Math.floor(i / V) - O;
  const dentro = (q: number, r: number) => Math.abs(q) < O && Math.abs(r) < O;
  const celdas = (e: Caja, f: (i: number, q: number, r: number) => void) => {
    const q0 = Math.round(e.x / T), r0 = Math.round(e.y / T), q1 = q0 + Math.round(e.ancho / T), r1 = r0 + Math.round(e.alto / T);
    for (let r = r0; r < r1; r++) for (let q = q0; q < q1; q++) if (dentro(q, r)) f(ix(q, r), q, r);
  };
  const nudo = (x: number) => Math.min(NA - 1, Math.max(0, Math.round((x + L) / P)));

  const tipo = new Uint8Array(V * V), pieza = new Int32Array(V * V).fill(-1);
  for (const e of c.calles) celdas(e, (i) => { tipo[i] = VIA; });
  for (const e of c.caminos) celdas(e, (i) => { tipo[i] = CAMINO; });
  c.edificios.forEach((e, p) => celdas(e, (i) => { pieza[i] = p; tipo[i] = ABIERTOS.has(e.tipo) ? SUELTO : NADA; }));
  for (const m of c.muro) tipo[ix(Math.floor(m.x / T), Math.floor(m.y / T))] = CLASE[m.clase];

  huecos(tipo, pieza);

  // el terreno sin su detalle dentro de la ciudad, que vuelve poco a poco fuera de ella (y junto al agua, para no mover la orilla)
  const lejos = lejosDeLoConstruido(tipo, pieza, c.edificios.map(({ ancho, alto }) => (ancho * alto) / (T * T) >= GRANDE));
  const H = Float32Array.from(n.alturas);
  for (let j = 0, q = 0; j < NA; j++) for (let i = 0; i < NA; i++, q++) {
    const u = Math.min(V - 1.001, Math.max(0, (i * P - L - sitio.x) / C + O - 0.5)), v = Math.min(V - 1.001, Math.max(0, (j * P - L - sitio.y) / C + O - 0.5)), a = Math.floor(u), b = Math.floor(v), o = b * V + a, s = u - a, t = v - b;
    const d = (lejos[o]! * (1 - s) + lejos[o + 1]! * s) * (1 - t) + (lejos[o + V]! * (1 - s) + lejos[o + V + 1]! * s) * t, w = Math.min(1, Math.max(0, (d - DETALLE_DESDE) / DETALLE_EN));
    if (w >= 1) continue;
    const z = Math.min(n.nZonas - 1, Math.floor((j * P) / n.celdaZonas)) * n.nZonas + Math.min(n.nZonas - 1, Math.floor((i * P) / n.celdaZonas));
    H[q] = H[q]! - n.detalle[q]! * (1 - w * w * (3 - 2 * w)) * Math.min(1, n.aAgua[z]! / 24);
  }

  // la altura natural de cada celda; sobre el agua no hay calle que asentar (la lleva el puente)
  const nat = new Float32Array(V * V);
  for (let r = -O; r <= O; r++) for (let q = -O; q <= O; q++) {
    let suma = 0, agua = 0;
    for (const a of [0.15, 0.38, 0.62, 0.85]) for (const b of [0.15, 0.38, 0.62, 0.85]) { const m = nudo(sitio.y + (r + b) * C) * NA + nudo(sitio.x + (q + a) * C); suma += H[m]!; if (!Number.isNaN(n.lamina[m]!)) agua++; }
    nat[ix(q, r)] = suma / 16;
    if (agua > 4) tipo[ix(q, r)] = NADA;
  }
  const nodos: number[] = [];
  for (let i = 0; i < V * V; i++) if (tipo[i]) nodos.push(i);

  /** La pendiente más fuerte entre dos celdas vecinas; -1 si no se une una con otra. */
  const tope = (a: number, b: number): number => {
    const s = tipo[a]!, t = tipo[b]!;
    if (!s || !t) return -1;
    if (s >= MURALLA && t >= MURALLA) return s === MURALLA && t === MURALLA ? MURO : 0;
    if (s >= MURALLA || t >= MURALLA) return s === PUERTA || t === PUERTA ? MAYOR / 2 : -1; // una calle solo se une al muro en su puerta
    if (s === SUELTO && t === SUELTO) return pieza[a] === pieza[b] ? 0 : MAYOR;
    if (s === SUELTO || t === SUELTO) return CALLE / 2; // lo sube en su media celda (como a la puerta): la otra media ya es el llano
    return s === CAMINO && t === CAMINO ? MAYOR : CALLE;
  };
  // con qué celdas se une cada una y a qué pendiente como mucho; el muro, también en diagonal donde no lo une una de lado (`vecinasDeMuro`)
  const uniones = new Map(nodos.map((i) => {
    const u = VECINAS.filter((d) => tope(i, i + d) >= 0).map((d) => i + d);
    if (tipo[i]! >= MURALLA) for (const dx of [1, -1]) for (const dy of [V, -V]) if (tipo[i + dx + dy]! >= MURALLA && tipo[i + dx]! < MURALLA && tipo[i + dy]! < MURALLA) u.push(i + dx + dy);
    return [i, u.map((j) => [j, tope(i, j)] as const)];
  }));
  const z = rasantes(nat, uniones, (i) => tipo[i]! < MURALLA, C);

  // cada casa, a la altura de la calle de su fachada; sin ella, a la de la que más toca; y la de las afueras, a la media de su suelo
  const cota = c.edificios.map((e) => {
    const lados: number[][] = [[], [], [], []], deSuSuelo: number[] = [];
    const q0 = Math.round(e.x / T), r0 = Math.round(e.y / T), w = Math.round(e.ancho / T), h = Math.round(e.alto / T);
    const mira = (l: number, q: number, r: number) => { if (dentro(q, r)) { const i = ix(q, r); if (tipo[i] && tipo[i]! < MURALLA) lados[l]!.push(z[i]!); } };
    for (let q = q0; q < q0 + w; q++) { mira(0, q, r0 - 1); mira(2, q, r0 + h); }
    for (let r = r0; r < r0 + h; r++) { mira(1, q0 + w, r); mira(3, q0 - 1, r); }
    celdas(e, (i) => deSuSuelo.push(nat[i]!));
    const dePie = e.ancho < e.alto || !!e.giro, fachada = e.frente ? (dePie ? (e.frente > 0 ? 3 : 1) : e.frente > 0 ? 2 : 0) : -1;
    const calle = lados[fachada]?.length ? lados[fachada]! : lados.reduce((a, b) => (b.length > a.length ? b : a));
    return media(calle.length && w * h < GRANDE ? calle : deSuSuelo);
  });

  // lo que sube o baja cada nudo del terreno: puesto en calles, casas y muro; en lo demás, la superficie más tensa entre ellos
  const F = new Float32Array(NA * NA), fijo = new Uint8Array(NA * NA);
  const poner = (x0: number, y0: number, x1: number, y1: number, altura: (x: number, y: number) => number) => {
    for (let j = Math.max(0, Math.ceil((y0 + sitio.y + L) / P)); j <= Math.min(NA - 1, Math.floor((y1 + sitio.y + L) / P)); j++) for (let i = Math.max(0, Math.ceil((x0 + sitio.x + L) / P)); i <= Math.min(NA - 1, Math.floor((x1 + sitio.x + L) / P)); i++) {
      const q = j * NA + i, h = altura(i * P - L - sitio.x, j * P - L - sitio.y);
      if (!Number.isNaN(n.lamina[q]!)) continue;
      F[q] = h - H[q]!;
      fijo[q] = 1;
    }
  };
  const llana = (i: number) => tipo[i] === SUELTO || tipo[i]! >= MURALLA;
  for (const i of nodos) {
    const x = (col(i) + 0.5) * C, y = (fila(i) + 0.5) * C, zi = z[i]!;
    if (llana(i)) { poner(x - C / 2, y - C / 2, x + C / 2, y + C / 2, () => zi); continue; }
    // del centro de la celda al medio de sus lados y a sus esquinas, a medias con las celdas con las que se une (con una llana, hasta su altura)
    const unidas = (celdas: number[]) => { const u = celdas.filter((j) => tope(i, j) >= 0), l = u.find(llana); return l === undefined ? media([zi, ...u.map((j) => z[j]!)]) : z[l]!; };
    const lado = (d: number) => (tope(i, i + d) >= 0 ? unidas([i + d]) : zi);
    const esquina = (dx: number, dy: number) => { const u = tope(i, i + dx) >= 0, v = tope(i, i + dy) >= 0, w = i + dx + dy; return u && v && tope(i + dx, w) >= 0 && tope(i + dy, w) >= 0 ? unidas([i + dx, i + dy, w]) : u && v ? unidas([i + dx, i + dy]) : u ? lado(dx) : v ? lado(dy) : zi; };
    const [e, o, s, n1] = VECINAS.map(lado), [se, so, ne, no] = [esquina(1, V), esquina(-1, V), esquina(1, -V), esquina(-1, -V)];
    poner(x - C / 2, y - C / 2, x + C / 2, y + C / 2, (a, b) => {
      const u = Math.abs(a - x) / (C / 2), v = Math.abs(b - y) / (C / 2), alLado = a > x ? e! : o!, enFrente = b > y ? s! : n1!, enEsquina = a > x ? (b > y ? se : ne) : b > y ? so : no;
      return (zi * (1 - u) + alLado * u) * (1 - v) + (enFrente * (1 - u) + enEsquina * u) * v;
    });
  }
  c.edificios.forEach((e, p) => { if (!ABIERTOS.has(e.tipo)) poner(e.x * k + 0.4, e.y * k + 0.4, (e.x + e.ancho) * k - 0.4, (e.y + e.alto) * k - 0.4, () => cota[p]!); });
  tensar(F, fijo, n.lamina, NA, Math.round(VUELTA / P));
  for (let q = 0; q < NA * NA; q++) H[q]! += F[q]!;
  return H;
}

const media = (v: readonly number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** Marca lo que queda sin construir dentro de la ciudad: lo que cierra su muralla o, sin ella, lo que toca una casa. */
function huecos(tipo: Uint8Array, pieza: Int32Array): void {
  const vacia = (i: number) => tipo[i] === NADA && pieza[i]! < 0, fuera = new Uint8Array(V * V), cola = [0];
  if (tipo.some((t) => t >= MURALLA)) {
    fuera[0] = 1;
    for (let a = 0; a < cola.length; a++) for (const v of VECINAS) { const j = cola[a]! + v; if (j >= 0 && j < V * V && !fuera[j] && tipo[j]! < MURALLA) { fuera[j] = 1; cola.push(j); } }
  } else for (let i = V; i < V * (V - 1); i++) if (!VECINAS.some((v) => pieza[i + v]! >= 0)) fuera[i] = 1;
  for (let i = V; i < V * (V - 1); i++) if (vacia(i) && !fuera[i]) tipo[i] = HUECO;
}

/** Cuántas celdas hay de cada una a lo construido más cercano (edificios, sin los `grandes` de las afueras, y muralla). */
function lejosDeLoConstruido(tipo: Uint8Array, pieza: Int32Array, grandes: readonly boolean[]): Float32Array {
  const d = new Float32Array(V * V).fill(1e6), cola: number[] = [];
  for (let i = 0; i < V * V; i++) if (tipo[i]! >= MURALLA || (pieza[i]! >= 0 && !grandes[pieza[i]!])) { d[i] = 0; cola.push(i); }
  for (let a = 0; a < cola.length; a++) for (const v of VECINAS) {
    const i = cola[a]!, j = i + v;
    if (j >= 0 && j < V * V && Math.abs((j % V) - (i % V)) <= 1 && d[j]! > d[i]! + 1) { d[j] = d[i]! + 1; cola.push(j); }
  }
  return d;
}

/** La altura de cada celda con lo justo para no pasar de la pendiente de sus `uniones`, rebajando y rellenando a partes iguales; y las que `suaves`
 * dice, sin quiebros. */
function rasantes(nat: Float32Array, uniones: ReadonlyMap<number, readonly (readonly [number, number])[]>, suaves: (i: number) => boolean, C: number): Float32Array {
  const envolvente = (s: 1 | -1): Float32Array => {
    const u = nat.slice(), en = new Uint8Array(V * V);
    for (let cola = [...uniones.keys()]; cola.length; ) {
      const siguiente: number[] = [];
      for (const i of cola) {
        en[i] = 0;
        for (const [j, l] of uniones.get(i)!) {
          if (s * (u[i]! + s * l * C - u[j]!) > -1e-3) continue;
          u[j] = u[i]! + s * l * C;
          if (!en[j]) { en[j] = 1; siguiente.push(j); }
        }
      }
      cola = siguiente;
    }
    return u;
  };
  const alta = envolvente(-1), baja = envolvente(1), quiebran = [...uniones].filter(([i, u]) => suaves(i) && u.length && u.every(([, l]) => l > 0));
  let z = nat.slice();
  for (const i of uniones.keys()) z[i] = (alta[i]! + baja[i]!) / 2;
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const s = z.slice();
    for (const [i, u] of quiebran) s[i] = (z[i]! + media(u.map(([j]) => z[j]!))) / 2;
    z = s;
  }
  return z;
}

/** Lleva `F` de los nudos fijos a los demás, hasta `T` nudos de ellos, como una tela tensa que acaba en 0; el agua, siempre en 0. */
function tensar(F: Float32Array, fijo: Uint8Array, lamina: Float32Array, NA: number, T: number): void {
  const visto = Uint8Array.from(fijo), libres: number[] = [];
  let cola: number[] = [];
  for (let q = 0; q < NA * NA; q++) if (fijo[q]) cola.push(q);
  for (let d = 1; d <= T; d++) {
    const siguiente: number[] = [];
    for (const q of cola) {
      const i = q % NA;
      for (const m of [i ? q - 1 : -1, i < NA - 1 ? q + 1 : -1, q - NA, q + NA]) {
        if (m < 0 || m >= NA * NA || visto[m] || !Number.isNaN(lamina[m]!)) continue;
        visto[m] = 1;
        F[m] = F[q]! * (1 - 1 / (T - d + 2));
        siguiente.push(m);
        if (m % NA && m % NA < NA - 1 && m >= NA && m < NA * (NA - 1)) libres.push(m);
      }
    }
    cola = siguiente;
  }
  for (let vuelta = 0; vuelta < 60; vuelta++) for (let a = 0; a < libres.length; a++) {
    const q = libres[vuelta & 1 ? libres.length - 1 - a : a]!;
    F[q]! += 1.6 * ((F[q - 1]! + F[q + 1]! + F[q - NA]! + F[q + NA]!) / 4 - F[q]!);
  }
}
