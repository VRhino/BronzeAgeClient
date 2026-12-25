// Cuánto tardaría tu columna en llegar a un punto del mapa, para las fichas de selección (Víctor, 2026-10-31: junto a la distancia, el tiempo).
// Es una estimación del cliente, como la haría el motor (Movimiento_Ejercitos §4): el camino más barato por el grafo de navegación del artefacto
// (`GrafoNavegacion`, la misma autoridad de rutas que usa el motor), cada arista a su coste de terreno, a la velocidad de la columna (el mínimo
// de su tropa y sus caravanas; el héroe solo, `MOVIMIENTO.velocidadJugador`; ×1,5 con marcha forzada). Lo que ya es camino cuesta `factorCamino`.
// Sin grafo, en línea recta y en llano.
import { bloqueDeDatos, grafoDeNavegacion, type ProyeccionJugador } from '../apiCliente';
import { navegacionDesdeGrafo, type Navegacion } from '../mundo3d/rejilla';
import type { CaminoProyectado, Ejercito } from '../tiposDominio';
import { textoEnTiempoReal } from '../ui/estadoCliente';
import { piezaDeCaravana, piezaDeFundacion, piezaDeTropa, velocidadDePiezas, type PiezaDeColumna, type VelocidadEstimada } from '../ui/velocidadColumna';

type Punto = { x: number; y: number };

/** El grafo con su lista de vecinos (CSR), construido una vez por grafo; `hecha`, las aristas que ya son camino, y los caminos ya buscados con ellas. */
interface Red { nav: Navegacion; inicio: Int32Array; vecino: Int32Array; peso: Float32Array; hecha: Uint8Array; hechas: string; factor: number; sabidos: Map<string, Camino> }
let red: { grafo: unknown; red: Red } | null = null;

function redActual(): Red | null {
  const grafo = grafoDeNavegacion();
  if (!grafo) return null;
  if (red?.grafo === grafo) return red.red;
  const nav = navegacionDesdeGrafo(grafo);
  const n = nav.x.length, m = nav.a.length, grado = new Int32Array(n + 1), espaciado = grafo.espaciadoMin / 1_000_000;
  for (let k = 0; k < m; k++) if (nav.a[k]! >= 0 && nav.b[k]! >= 0) { grado[nav.a[k]! + 1]!++; grado[nav.b[k]! + 1]!++; }
  for (let i = 0; i < n; i++) grado[i + 1]! += grado[i]!;
  const inicio = grado.slice(), lleno = grado.slice(0, n), vecino = new Int32Array(inicio[n]!), peso = new Float32Array(inicio[n]!);
  for (let k = 0; k < m; k++) {
    const a = nav.a[k]!, b = nav.b[k]!;
    if (a < 0 || b < 0) continue;
    // lo que cuesta recorrerla, en «unidades de llano»: su coste ya cuenta lo larga que es, en espaciados
    const w = espaciado * nav.coste[k]!;
    vecino[lleno[a]!] = b; peso[lleno[a]!++] = w;
    vecino[lleno[b]!] = a; peso[lleno[b]!++] = w;
  }
  red = { grafo, red: { nav, inicio, vecino, peso, hecha: new Uint8Array(peso.length), hechas: '', factor: 1, sabidos: new Map() } };
  return red.red;
}

/** Marca las aristas que ya son camino. La red solo gana aristas: con las mismas, lo buscado vale. */
function ponCaminos(r: Red, caminos: CaminoProyectado[]): void {
  const factor = bloqueDeDatos<{ factorCamino: number }>('COSTE_MOVIMIENTO')?.factorCamino ?? 1, hechas = `${caminos.reduce((t, c) => t + c.puntos.length, 0)}x${factor}`;
  if (hechas === r.hechas) return;
  Object.assign(r, { hechas, factor });
  r.sabidos.clear();
  r.hecha.fill(0);
  const marca = (a: number, b: number): void => { for (let e = r.inicio[a]!; e < r.inicio[a + 1]!; e++) if (r.vecino[e] === b) r.hecha[e] = 1; };
  for (const { puntos } of caminos) puntos.map((q) => nodoCercano(r, q)).forEach((b, i, l) => { if (i) { marca(l[i - 1]!, b); marca(b, l[i - 1]!); } });
}

/** El nodo más cercano a `p`, buscando por las casillas del índice de la rejilla. */
function nodoCercano(r: Red, p: Punto): number {
  let mejor = -1, d2 = Infinity;
  for (let radio = 1; radio <= 4 && mejor < 0; radio++) {
    const cx = Math.floor(p.x / 8), cy = Math.floor(p.y / 8);
    for (let x = cx - radio; x <= cx + radio; x++) for (let y = cy - radio; y <= cy + radio; y++) {
      for (const k of r.nav.porCasilla.get(x * 100_000 + y) ?? []) {
        const i = r.nav.a[k]!, dx = r.nav.x[i]! - p.x, dy = r.nav.y[i]! - p.y;
        if (dx * dx + dy * dy < d2) { d2 = dx * dx + dy * dy; mejor = i; }
      }
    }
  }
  return mejor;
}

/** A* de `desde` a `hasta`: el coste en unidades de llano, el que tendría si todo él fuera camino y los nodos por los que pasa, o `null` si no lo hay por tierra (o se pasa del tope de nodos). */
function caminoMasBarato(r: Red, desde: number, hasta: number): { coste: number; hecho: number; nodos: number[] } | null {
  const { nav, inicio, vecino, peso, hecha, factor } = r;
  const n = nav.x.length, g = new Float32Array(n).fill(Infinity), cerrado = new Uint8Array(n), previo = new Int32Array(n).fill(-1), por = new Int32Array(n);
  const hx = nav.x[hasta]!, hy = nav.y[hasta]!;
  const h = (i: number) => factor * Math.hypot(nav.x[i]! - hx, nav.y[i]! - hy);
  // montículo binario de [f, nodo]
  const heapF: number[] = [], heapN: number[] = [];
  const meter = (f: number, i: number) => {
    let k = heapF.length; heapF.push(f); heapN.push(i);
    while (k > 0) { const pa = (k - 1) >> 1; if (heapF[pa]! <= f) break; heapF[k] = heapF[pa]!; heapN[k] = heapN[pa]!; k = pa; }
    heapF[k] = f; heapN[k] = i;
  };
  const sacar = (): number => {
    const top = heapN[0]!, f = heapF.pop()!, i = heapN.pop()!;
    if (heapF.length) {
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, d = l + 1;
        let c = k, cf = f;
        if (l < heapF.length && heapF[l]! < cf) { c = l; cf = heapF[l]!; }
        if (d < heapF.length && heapF[d]! < cf) { c = d; cf = heapF[d]!; }
        if (c === k) break;
        heapF[k] = heapF[c]!; heapN[k] = heapN[c]!; k = c;
      }
      heapF[k] = f; heapN[k] = i;
    }
    return top;
  };
  g[desde] = 0; meter(h(desde), desde);
  let vistos = 0;
  while (heapF.length) {
    const i = sacar();
    if (cerrado[i]) continue;
    if (i === hasta) {
      const nodos: number[] = [];
      let hecho = 0;
      for (let k = i; k >= 0; k = previo[k]!) { nodos.push(k); if (k !== desde) hecho += peso[por[k]!]! * factor; }
      return { coste: g[i]!, hecho, nodos: nodos.reverse() };
    }
    cerrado[i] = 1;
    if (++vistos > 300_000) return null;
    for (let e = inicio[i]!; e < inicio[i + 1]!; e++) {
      const j = vecino[e]!, nuevo = g[i]! + peso[e]! * (hecha[e] ? factor : 1);
      if (nuevo < g[j]!) { g[j] = nuevo; previo[j] = i; por[j] = e; meter(nuevo + h(j), j); }
    }
  }
  return null;
}

type Camino = { coste: number; hecho: number; puntos: Punto[] } | null;
/** El camino por tierra entre dos puntos, con su coste en unidades de llano y el que tendrá cuando todo él sea camino; sin grafo, en línea recta. `null` si no lo hay. */
function caminoEntre(desde: Punto, hasta: Punto, caminos: CaminoProyectado[]): Camino {
  const r = redActual(), a = r ? nodoCercano(r, desde) : -1, b = r ? nodoCercano(r, hasta) : -1;
  if (!r || a < 0 || b < 0) { const recta = Math.hypot(hasta.x - desde.x, hasta.y - desde.y); return { coste: recta, hecho: recta, puntos: [desde, hasta] }; }
  ponCaminos(r, caminos);
  const c = caminoMasBarato(r, a, b), aLaRed = (i: number, p: Punto): number => Math.hypot(r.nav.x[i]! - p.x, r.nav.y[i]! - p.y), cabos = aLaRed(a, desde) + aLaRed(b, hasta);
  return c && { coste: c.coste + cabos, hecho: c.hecho + cabos, puntos: [desde, ...c.nodos.map((i) => ({ x: r.nav.x[i]!, y: r.nav.y[i]! })), hasta] };
}

/** El camino entre dos sitios fijos, que se busca una vez y vale para los dos sentidos. Con `buscar` a `false`, `undefined` si aún no se ha buscado. */
export function caminoSabido(desde: Punto, hasta: Punto, caminos: CaminoProyectado[], buscar: false): Camino | undefined;
export function caminoSabido(desde: Punto, hasta: Punto, caminos: CaminoProyectado[]): Camino;
export function caminoSabido(desde: Punto, hasta: Punto, caminos: CaminoProyectado[], buscar = true): Camino | undefined {
  const r = redActual(), alReves = hasta.x < desde.x || (hasta.x === desde.x && hasta.y < desde.y), [a, b] = alReves ? [hasta, desde] : [desde, hasta], clave = `${a.x},${a.y},${b.x},${b.y}`;
  if (!r) return caminoEntre(desde, hasta, caminos);
  ponCaminos(r, caminos);
  if (!r.sabidos.has(clave)) { if (!buscar) return undefined; r.sabidos.set(clave, caminoEntre(a, b, caminos)); }
  const c = r.sabidos.get(clave)!;
  return c && alReves ? { ...c, puntos: [...c.puntos].reverse() } : c;
}

/** Lo que va en la columna `c` y puede frenarla: las escuadras con soldados (tuyas y de los demás participantes), sus caravanas enganchadas y la de Fundación. */
function piezasDeColumna(p: ProyeccionJugador, c: Ejercito): PiezaDeColumna[] {
  const mias = new Set(c.escuadronIds);
  const piezas: PiezaDeColumna[] = [
    ...p.heroe.escuadrones.filter((s) => mias.has(s.id) && s.cantidad > 0).map((s) => piezaDeTropa(s.tropaId)),
    ...c.participantes.filter((x) => x.heroeId !== p.heroeId).flatMap((x) => p.heroesVisibles.find((h) => h.heroeId === x.heroeId)?.escuadrasQueLleva ?? []).filter((s) => s.cantidad > 0).map((s) => piezaDeTropa(s.tropaId)),
  ];
  for (const id of c.caravanasAdjuntasIds ?? []) {
    const car = (p.caravanas ?? []).find((x) => x.id === id);
    if (car) piezas.push(piezaDeCaravana(car));
  }
  if (c.caravanaFundacionId) piezas.push(piezaDeFundacion());
  return piezas;
}

/** La velocidad de la columna con quién marca el paso y su ritmo frente a la infantería ligera. */
export function velocidadEstimadaDeColumna(p: ProyeccionJugador, c: Ejercito): VelocidadEstimada {
  return velocidadDePiezas(piezasDeColumna(p, c), c.marchaForzada === true);
}

/** La velocidad de la columna (u/min antes del terreno), como `velocidad_de_ejercito` del motor. */
function velocidadDeColumna(p: ProyeccionJugador, c: Ejercito): number {
  return velocidadEstimadaDeColumna(p, c).valor;
}

/** Minutos de mundo que tardarías en ir de un sitio a otro con la tropa que tienes; `null` si no hay camino por tierra. */
export function minutosEntre(p: ProyeccionJugador, desde: Punto, hasta: Punto): number | null {
  const c = caminoSabido(desde, hasta, p.caminos);
  return c ? c.coste / velocidadDePiezas(p.heroe.escuadrones.filter((s) => s.cantidad > 0).map((s) => piezaDeTropa(s.tropaId))).valor : null;
}

/** Lo ya calculado: el A* es caro y la ficha se repinta en cada refresco. Se rehace si la columna se movió un poco o cambió el destino. */
let ultimo: { desde: Punto; hasta: Punto; coste: number | null } | null = null;

/** Minutos de mundo que tardaría la columna `c` en ir de donde está a `destino`; `null` si no hay camino por tierra. */
export function minutosHasta(p: ProyeccionJugador, c: Ejercito, destino: Punto): number | null {
  const desde = c.posicionActual;
  let coste: number | null;
  if (ultimo && Math.hypot(ultimo.desde.x - desde.x, ultimo.desde.y - desde.y) < 2 && ultimo.hasta.x === destino.x && ultimo.hasta.y === destino.y) coste = ultimo.coste;
  else {
    coste = caminoEntre(desde, destino, p.caminos)?.coste ?? null;
    ultimo = { desde: { ...desde }, hasta: { ...destino }, coste };
  }
  return coste === null ? null : coste / velocidadDeColumna(p, c);
}

/** «A 12 min de marcha» (en tiempo de jugador) hasta `destino` con tu columna en el mapa, «Sin camino por tierra», o `null` si no estás en el mapa. */
export function textoTiempoHasta(p: ProyeccionJugador, destino: Punto): string | null {
  const c = p.ejercitos.find((e) => !e.dentroDe && e.participantes.some((x) => x.heroeId === p.heroeId));
  if (!c) return null;
  const min = minutosHasta(p, c, destino);
  return min === null ? 'Sin camino por tierra' : `A ${textoEnTiempoReal(min * 60_000)} de marcha`;
}
