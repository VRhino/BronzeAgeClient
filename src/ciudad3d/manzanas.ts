// Las manzanas de una ciudad: por dónde se anda, qué queda cercado y qué espacios grandes se abren para dar juego a la batalla. Sale del trazado
// (calles, huellas, muralla y agua) con las reglas de docs/Cercas_De_Ciudad.md: iguales en la visita, en la batalla y en su servidor.
import type { RectanguloLocal, TrazadoAsentamiento } from '../tiposDominio';
import { ciudadEnVista, hash3, type CiudadEnVista, type FuenteDeCiudad, type OpcionesCiudad } from './estado';

/** Las medidas de las reglas: en celdas o, si acaban en `Ul`, en ul (una celda, 3 ul: 13,65 m). */
export const MANZANAS = {
  /** Las celdas de un espacio grande, como poco. */
  espacio: 8,
  /** Las entradas de un espacio: cuántas como mucho, lo que las separa como poco y lo que miden. */
  entradas: 4, entreEntradas: 2.5, entradaUl: 2.4,
  /** Un espacio es un patio de carga con tantos talleres (y la mitad que casas) a `vecindad` celdas o menos. */
  talleres: 3, vecindad: 2,
  /** Cuánto se mete la cerca en su manzana y cuánto se le corta la esquina. */
  dentroUl: 0.15, esquinaUl: 0.7,
};

/** Los edificios que se pisan enteros (losa y postes; árboles sueltos). La plaza, toda menos su altar. */
export const SE_PISAN: ReadonlySet<string> = new Set(['plazaDeArmas', 'parque']);
/** Los que no llevan cerca de manzana: los campos y los corrales tienen la suya, y los puestos dan a la calle. */
const SIN_CERCA = new Set(['granja', 'corral', 'mercado', 'puestoMercado']);
const TALLERES = new Set(['almacen', 'carpinteria', 'armeria', 'fundicion', 'curtiduria', 'patioDeGremios', 'lenera', 'granero', 'molino', 'bodega', 'granFundicion', 'puestoMercado', 'mercado']);

export interface Celda {
  col: number;
  fila: number;
}
/** Un trozo de cerca, en ul. */
export type Linde = [u0: number, v0: number, u1: number, v1: number];
/** Lo que da juego dentro de un espacio, en ul: su centro, sus lados y su giro. */
export interface Cobertura {
  que: 'olivo' | 'tapia' | 'almiar' | 'carro' | 'lena';
  u: number;
  v: number;
  ancho: number;
  fondo: number;
  giro: number;
}
/** Un espacio grande, cercado y con entradas: patio de carga junto a los talleres; si no, huerto o era. */
export interface Espacio {
  tema: 'carga' | 'huerto' | 'era';
  celdas: Celda[];
  entradas: number;
  /** Sus cercas, con las entradas abiertas. */
  cercas: Linde[];
  cobertura: Cobertura[];
  /** El centro de su claro, de 2 × 2 celdas sin nada (ul). */
  claro: { u: number; v: number };
}
export interface Manzanas {
  /** Las celdas de las manzanas: los solares y los huecos cerrados con ellos. */
  cerradas: Celda[];
  /** Los huecos cerrados, en rectángulos (ul): se pisan tan poco como los solares. */
  huecos: RectanguloLocal[];
  /** Las cercas del borde de las manzanas, cada una con el edificio de su solar (su índice; en un hueco, ninguno). */
  lindes: { linde: Linde; edificio?: number }[];
  /** De mayor a menor. */
  espacios: Espacio[];
}

/** Lo que miran las reglas: rectángulos en ul; el muro y el agua, por celdas. */
export interface PlantaDeCiudad {
  celda: number;
  vias: RectanguloLocal[];
  edificios: (RectanguloLocal & { tipo: string })[];
  muro: (Celda & { puerta: boolean })[];
  agua: (col: number, fila: number) => boolean;
}

/** Lo que es cada celda: `suelto`, sin decidir; `espacio` y lo que le sigue, lo que se pisa. */
const C = { suelto: 0, solar: 1, hueco: 2, muro: 3, agua: 4, espacio: 5, fuera: 6, puerta: 7, anda: 8 } as const;
const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export function manzanasDe(p: PlantaDeCiudad): Manzanas {
  const T = p.celda, enCeldas = (r: RectanguloLocal) => ({ c0: Math.round(r.x / T), c1: Math.round((r.x + r.ancho) / T), f0: Math.round(r.y / T), f1: Math.round((r.y + r.alto) / T) });
  const vias = p.vias.map(enCeldas), solares = p.edificios.map(enCeldas), todo = [...vias, ...solares, ...p.muro.map((q) => ({ c0: q.col, c1: q.col + 1, f0: q.fila, f1: q.fila + 1 }))];
  // la caja de la ciudad y 8 celdas más: lo que queda entre la última casa y el agua es de dentro
  const c0 = Math.min(0, ...todo.map((r) => r.c0)) - 8, f0 = Math.min(0, ...todo.map((r) => r.f0)) - 8, nc = Math.max(0, ...todo.map((r) => r.c1)) + 8 - c0, n = nc * (Math.max(0, ...todo.map((r) => r.f1)) + 8 - f0);
  const que = new Uint8Array(n), edificio = new Int32Array(n).fill(-1), indices = Array.from({ length: n }, (_, i) => i);
  const col = (i: number) => c0 + (i % nc), fila = (i: number) => f0 + Math.floor(i / nc), en = (i: number): Celda => ({ col: col(i), fila: fila(i) });
  const llenar = (r: (typeof vias)[number], clase: number, k = -1) => { for (let f = r.f0; f < r.f1; f++) for (let c = r.c0; c < r.c1; c++) { const i = (f - f0) * nc + c - c0; que[i] = clase; edificio[i] = k; } };
  for (const i of indices) if (p.agua(col(i), fila(i))) que[i] = C.agua;
  for (const r of vias) llenar(r, C.anda);
  solares.forEach((r, k) => { const { tipo } = p.edificios[k]!; llenar(r, SE_PISAN.has(tipo) || tipo === 'plaza' ? C.anda : C.solar, k); });
  for (const q of p.muro) llenar({ c0: q.col, c1: q.col + 1, f0: q.fila, f1: q.fila + 1 }, q.puerta ? C.puerta : C.muro);

  const vecinas = LADOS.map(([a, b]) => a + b * nc), alrededor = [...vecinas, 1 + nc, 1 - nc, nc - 1, -1 - nc];
  const enElBorde = (i: number) => i % nc === 0 || i % nc === nc - 1 || i < nc || i >= n - nc;
  /** Los grupos de celdas de `cuales` que se tocan de lado, cada uno en su orden. */
  const grupos = (cuales: number[]): number[][] => {
    const quedan = new Set(cuales), hechos: number[][] = [];
    for (const i of cuales) {
      if (!quedan.delete(i)) continue;
      const g = [i];
      for (let a = 0; a < g.length; a++) for (const v of vecinas) if (quedan.delete(g[a]! + v)) g.push(g[a]! + v);
      hechos.push(g.sort((a, b) => a - b));
    }
    return hechos;
  };
  const sueltas = () => indices.filter((i) => que[i] === C.suelto);

  // 1. dentro, lo que la muralla y el agua cierran; sin muralla, los huecos que cierran las calles y los solares, si no son tan grandes como el campo
  const junto = (i: number, ...clases: number[]) => alrededor.some((v) => clases.includes(que[i + v]!));
  const cierra = (i: number) => que[i] === C.muro || que[i] === C.puerta || que[i] === C.agua;
  const abiertas = grupos(indices.filter((i) => !cierra(i))), murada = abiertas.some((g) => !g.some(enElBorde));
  for (const g of murada ? abiertas : grupos(sueltas())) if (g.some(enElBorde) || (!murada && g.length >= MANZANAS.espacio)) for (const i of g) if (que[i] === C.suelto) que[i] = C.fuera;
  // 2. junto al muro y por las dos celdas de orilla que el trazado deja libres se anda siempre
  for (const i of sueltas().filter((j) => junto(j, C.muro, C.puerta) || alrededor.some((v) => que[j + v] === C.agua || junto(j + v, C.agua)))) que[i] = C.anda;
  // 3. los espacios grandes: donde caben cuadros de 2 × 2 celdas seguidos
  const cuadro = [0, 1, nc, nc + 1], enCuadro = new Set(sueltas().filter((i) => cuadro.every((v) => que[i + v] === C.suelto)).flatMap((i) => cuadro.map((v) => i + v)));
  const grandes = grupos([...enCuadro].sort((a, b) => a - b)).filter((g) => g.length >= MANZANAS.espacio).sort((a, b) => b.length - a.length);
  for (const g of grandes) for (const i of g) que[i] = C.espacio;
  // 4. lo demás se cierra con su manzana, si toca un solar y no es el único paso entre dos sitios por donde se anda
  for (const g of grupos(indices.filter((i) => que[i] === C.suelto || que[i] === C.solar))) if (!g.some((i) => que[i] === C.solar)) for (const i of g) que[i] = C.anda;
  const jefe = new Int32Array(n);
  grupos(indices.filter((i) => que[i] === C.anda)).forEach((g) => { for (const i of g) jefe[i] = g[0]!; });
  const raiz = (i: number): number => { while (jefe[i] !== i) i = jefe[i]!; return i; };
  /** Los sitios por donde se anda, sin camino entre ellos, que toca `g`. */
  const sitios = (g: number[]) => new Set(g.flatMap((i) => vecinas.filter((v) => que[i + v] === C.anda).map((v) => raiz(i + v))));
  const unir = (g: number[], juntos: Set<number>) => { const [r = g[0]!] = juntos; for (const j of juntos) jefe[j] = r; for (const i of g) jefe[i] = r; };
  for (const g of grupos(sueltas())) {
    const juntos = sitios(g), clase = juntos.size > 1 ? C.anda : C.hueco;
    if (clase === C.anda) unir(g, juntos);
    for (const i of g) que[i] = clase;
  }

  /** La cerca del lado `k` de la celda `i`, por dentro de las suyas (`es`): recta, hasta la de la esquina de dentro o hasta la suya de fuera. */
  const lado = (i: number, k: number, es: (j: number) => boolean) => {
    const v = vecinas[k]!, w = vecinas[(k + 1) % 4]!, [vx, vy] = LADOS[k]!, [wx, wy] = LADOS[(k + 1) % 4]!, m = T / 2, d = MANZANAS.dentroUl;
    const u0 = (col(i) + 0.5) * T, v0 = (fila(i) + 0.5) * T, punto = (a: number, b: number): [number, number] => [u0 + wx * a + vx * b, v0 + wy * a + vy * b];
    const punta = (s: 1 | -1) => (es(i + w * s) ? (que[i + w * s + v]! >= C.espacio && !es(i + w * s + v) ? m : m + d) : que[i + w * s]! >= C.espacio ? m - d : m + d);
    return { punto, de: -punta(-1), a: punta(1), alto: m - d };
  };
  // 5. los espacios: de dos a cuatro entradas, una a cada sitio y las demás lo más separadas que se pueda
  const espacios: Espacio[] = [];
  for (const g of grandes) {
    const suyas = new Set(g), da = (i: number, k: number) => que[i + vecinas[k]!] === C.anda, medio = (e: { i: number; k: number }) => ({ x: col(e.i) + LADOS[e.k]![0] / 2, y: fila(e.i) + LADOS[e.k]![1] / 2 });
    const posibles = LADOS.flatMap((_, k) => {
      const w = vecinas[(k + 1) % 4]!, tramos: number[][] = [];
      for (const i of g) {
        if (!da(i, k) || (suyas.has(i - w) && da(i - w, k))) continue;
        const t = [i];
        while (suyas.has(t.at(-1)! + w) && da(t.at(-1)! + w, k)) t.push(t.at(-1)! + w);
        tramos.push(t);
      }
      return tramos.flatMap((t) => (t.length < 6 ? [t[t.length >> 1]!] : [t[1]!, t.at(-2)!]).map((i) => ({ i, k, largo: t.length })));
    }).sort((a, b) => b.largo - a.largo);
    const entradas: typeof posibles = [], juntos = sitios(g);
    const aparte = (e: (typeof posibles)[number]) => Math.min(...entradas.map((x) => Math.hypot(medio(e).x - medio(x).x, medio(e).y - medio(x).y)));
    for (const s of juntos) entradas.push(posibles.find((e) => raiz(e.i + vecinas[e.k]!) === s)!);
    while (entradas.length < MANZANAS.entradas) {
      const mejor = posibles.filter((e) => !entradas.includes(e) && aparte(e) >= MANZANAS.entreEntradas).sort((a, b) => aparte(b) + Math.min(b.largo, 4) / 2 - aparte(a) - Math.min(a.largo, 4) / 2)[0];
      if (!mejor) break;
      entradas.push(mejor);
    }
    if (entradas.length < 2) { for (const i of g) que[i] = C.hueco; continue; }
    unir(g, juntos);
    const boca = (i: number, k: number) => entradas.some((e) => e.i === i && e.k === k), h = MANZANAS.entradaUl / 2;
    const cercas = g.flatMap((i) => LADOS.flatMap((_, k): Linde[] => {
      if (!da(i, k)) return [];
      const l = lado(i, k, (j) => suyas.has(j)), tramo = (a: number, b: number): Linde => [...l.punto(a, l.alto), ...l.punto(b, l.alto)];
      return boca(i, k) ? [tramo(l.de, -h), tramo(h, l.a)] : [tramo(l.de, l.a)];
    }));
    // el claro: el cuadro con más espacio alrededor, sin pisar una entrada
    const deEntrada = new Set(entradas.map((e) => e.i)), nota = (i: number) => cuadro.reduce((s, v) => s - (deEntrada.has(i + v) ? 100 : 0) + alrededor.filter((q) => suyas.has(i + v + q)).length, 0);
    const claro = g.filter((i) => cuadro.every((v) => suyas.has(i + v))).reduce((m, i) => (nota(i) > nota(m) ? i : m)), libres = new Set([...deEntrada, ...cuadro.map((v) => claro + v)]);
    const vecinos = new Set(g.flatMap((i) => { const r = MANZANAS.vecindad, o: number[] = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) o.push(edificio[i + a + b * nc]!); return o; })), tipos = [...vecinos].filter((e) => e >= 0).map((e) => p.edificios[e]!.tipo);
    const talleres = tipos.filter((t) => TALLERES.has(t)).length, casas = tipos.filter((t) => t === 'vivienda').length;
    const tema = talleres >= Math.max(MANZANAS.talleres, casas / 2) ? 'carga' : hash3(col(claro), fila(claro), 11) < 0.5 ? 'huerto' : 'era';
    espacios.push({
      tema, celdas: g.map(en), entradas: entradas.length, cercas, claro: { u: (col(claro) + 1) * T, v: (fila(claro) + 1) * T },
      cobertura: g.filter((i) => !libres.has(i)).flatMap((i) => coberturaDe(tema, col(i), fila(i), T)),
    });
  }

  // 6. la cerca de las manzanas, por el borde de lo cerrado, con las esquinas de la calle cortadas
  const cerrada = (i: number) => que[i] === C.solar || que[i] === C.hueco, cerradas = indices.filter(cerrada), lindes: Manzanas['lindes'] = [];
  for (const i of cerradas) {
    const k0 = edificio[i]!, suyo = k0 >= 0 ? { edificio: k0 } : {};
    if (k0 >= 0 && SIN_CERCA.has(p.edificios[k0]!.tipo)) continue;
    const libre = LADOS.map((_, k) => que[i + vecinas[k]!]! >= C.espacio), corta = LADOS.map((_, k) => libre[k]! && libre[(k + 1) % 4]! && que[i + vecinas[k]!] !== C.espacio && que[i + vecinas[(k + 1) % 4]!] !== C.espacio);
    LADOS.forEach((_, k) => {
      if (!libre[k]) return;
      const l = lado(i, k, cerrada), r = MANZANAS.esquinaUl, a = l.a - (corta[k] ? r : 0);
      lindes.push({ linde: [...l.punto(l.de + (corta[(k + 3) % 4] ? r : 0), l.alto), ...l.punto(a, l.alto)], ...suyo });
      if (corta[k]) lindes.push({ linde: [...l.punto(a, l.alto), ...l.punto(l.a, l.alto - r)], ...suyo });
    });
  }
  return { cerradas: cerradas.map(en), huecos: enRectangulos(cerradas.filter((i) => que[i] === C.hueco), nc).map((r) => ({ x: col(r.i) * T, y: fila(r.i) * T, ancho: r.ancho * T, alto: r.alto * T })), lindes, espacios };
}

/** Lo que hay en la celda (col, fila) de un espacio: siempre lo mismo, crezca como crezca la ciudad. */
function coberturaDe(tema: Espacio['tema'], col: number, fila: number, T: number): Cobertura[] {
  const u = (col + 0.5) * T, v = (fila + 0.5) * T, suerte = hash3(col, fila, 1), vaiven = (k: number) => hash3(col, fila, k) - 0.5;
  const pieza = (que: Cobertura['que'], ancho: number, fondo: number, giro = 0, du = 0, dv = 0): Cobertura => ({ que, u: u + du, v: v + dv, ancho, fondo, giro });
  if (tema === 'huerto') {
    if (fila % 2 === 0) return [-1, 1].map((s) => pieza('olivo', 0.25, 0.25, 0, s * 0.75 + vaiven(3 + s) * 0.3, vaiven(6 + s) * 0.35));
    return suerte < 0.35 ? [pieza('tapia', 1.8, 0.12)] : [];
  }
  if (tema === 'era') return suerte < 0.38 ? [pieza('almiar', 0.9, 0.9)] : suerte < 0.6 ? [pieza('tapia', 1.8, 0.12, 0, 0, -0.65), pieza('tapia', 1.3, 0.12, Math.PI / 2, 0.9, 0)] : [];
  const giro = [0, Math.PI / 2, 0.5, -0.4][Math.floor(hash3(col, fila, 2) * 4)]!;
  return suerte < 0.3 ? [pieza('carro', 1.3, 0.6, giro)] : suerte < 0.62 ? [pieza('lena', 1.2, 0.6, giro)] : [];
}

/** El agua del trazado (rectángulos, en ul), por celdas. */
export function aguaPorCeldas(agua: RectanguloLocal[], T: number): PlantaDeCiudad['agua'] {
  return (col, fila) => { const u = (col + 0.5) * T, v = (fila + 0.5) * T; return agua.some((r) => u > r.x && u < r.x + r.ancho && v > r.y && v < r.y + r.alto); };
}

/** Las celdas (índices de una rejilla de `nc` columnas, en orden) en rectángulos: cada uno, lo más ancho que se pueda y luego lo más alto. */
function enRectangulos(celdas: number[], nc: number): { i: number; ancho: number; alto: number }[] {
  const quedan = new Set(celdas), o: { i: number; ancho: number; alto: number }[] = [];
  for (const i of celdas) {
    if (!quedan.has(i)) continue;
    let ancho = 1, alto = 1;
    while (quedan.has(i + ancho)) ancho++;
    const entera = (f: number) => Array.from({ length: ancho }, (_, a) => i + f * nc + a).every((j) => quedan.has(j));
    while (entera(alto)) alto++;
    for (let f = 0; f < alto; f++) for (let a = 0; a < ancho; a++) quedan.delete(i + f * nc + a);
    o.push({ i, ancho, alto });
  }
  return o;
}

/** Las de la última plaza: la visita las pide en cada refresco, y solo cambian con su trazado. */
let ultimas: { clave: string; manzanas: Manzanas } | null = null;

/** La plaza en la visita (`ciudadEnVista`), con sus manzanas. En la batalla, las del plano (`plaza.ts`), que salen de lo mismo. */
export function plazaEnVista(a: FuenteDeCiudad, t: TrazadoAsentamiento | undefined, o: OpcionesCiudad): CiudadEnVista | null {
  const c = ciudadEnVista(a, t, o);
  if (!c) return null;
  const T = c.celda, vias = [...c.calles, ...c.caminos], agua = t!.agua ?? [], muro = c.recintos.flatMap((r) => r.celdas.map((q) => ({ col: Math.floor(q.x / T), fila: Math.floor(q.y / T), puerta: q.clase === 'puerta' })));
  const rect = (r: RectanguloLocal) => `${r.x},${r.y},${r.ancho},${r.alto}`;
  const clave = [T, vias.map(rect).join(';'), c.edificios.map((e) => e.tipo + rect(e)).join(';'), muro.map((q) => `${q.col},${q.fila}${q.puerta ? 'p' : ''}`).join(';'), agua.map(rect).join(';')].join('|');
  if (ultimas?.clave !== clave) {
    ultimas = { clave, manzanas: manzanasDe({ celda: T, vias, edificios: c.edificios, muro, agua: aguaPorCeldas(agua, T) }) };
  }
  return { ...c, manzanas: ultimas.manzanas };
}
