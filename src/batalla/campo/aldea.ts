// La aldea de una batalla de pueblo hecha con su planta del juego (Víctor, 2026-12-14: «hay que usar de base el mapa que ya tienen los pueblos»,
// caso a caso, empezando por la aldea de trigo de nivel 1): la planta de `urbanismo::planta_de_pueblo` del motor, la misma que se ve al entrar
// en la aldea (`src/ciudad3d/pueblo.ts`), a la escala de la batalla. Lo que no se pisa sale de sus piezas: casas y almacén, macizos; la cerca de
// cada granja corta el paso, salvo la de la granja del centro (la de la bandera neutral), que solo tiene las esquinas y deja en cada frente una
// abertura del ancho de una calle; el corral, macizo. Las calles, libres. Fuera, delante de la placa de cada bando, su campamento con la
// empalizada de la vista de la aldea (`murallas.ts`, nivel 1), cerrada salvo su puerta, que da a la aldea. El campo, llano bajo la aldea
// (`aplanar`), para pintar su suelo y sus calles como en la vista de la aldea.
// Coordenadas: la planta en unidades locales (ul), x a la derecha e y hacia abajo; en la batalla, `x` a lo largo del eje de las placas (hacia el
// atacante) e `y` de través, a `METROS_POR_UL` m por ul.
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable, type PuebloEnBatalla } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D, COLOR } from '../../ciudad3d/config';
import type { CeldaDeMuro, CiudadEnVista, OpcionesCiudad, RecintoEnVista } from '../../ciudad3d/estado';
import { Piezas, type Pieza } from '../../ciudad3d/piezas';
import { montarEdificio, trozosDeCerca } from '../../ciudad3d/modelos';
import { hash3, hashTexto } from '../../ciudad3d/estado';
import { puebloEnVista } from '../../ciudad3d/pueblo';
import type { EscenaPueblo } from '../../tiposDominio';
import aldeaTrigo1 from '../../ciudad3d/plantasDePueblo/aldea-1.json';
import aldeaTrigo2 from '../../ciudad3d/plantasDePueblo/aldea-2.json';
import aldeaTrigo3 from '../../ciudad3d/plantasDePueblo/aldea-3.json';
import aldea2Parcelas from './aldea-2-parcelas.json';
import aldea3Parcelas from './aldea-3-parcelas.json';
import ganadera1 from '../../ciudad3d/plantasDePueblo/ganadera-1.json';
import ganadera2 from '../../ciudad3d/plantasDePueblo/ganadera-2.json';
import ganadera3 from '../../ciudad3d/plantasDePueblo/ganadera-3.json';
import ganadera1Parcelas from './ganadera-1-parcelas.json';
import ganadera2Parcelas from './ganadera-2-parcelas.json';
import ganadera3Parcelas from './ganadera-3-parcelas.json';
import type { Caja, Campamento, Tramo, Trazado } from './pueblo';
import { alturaDelCampo, type Campo, type P, type Spawns } from './generador';
import { colocarMina, distanciaDeMina, mapaDeMina, MINAS, relieveDe, trazadoDeMina } from './mina';
import type { RelieveDeAldea } from '../../ciudad3d/estado';

type Lado = 'atacante' | 'defensor';

interface PlantaJson {
  id: string;
  tipoExtractor: string;
  planta: { id: string; tipo: string; posicion: { x: number; y: number }; ancho: number; alto: number }[];
  trazado: { unidadesPorCelda: number; radioUl: number; calles: EscenaPueblo['calles']; caminos: EscenaPueblo['caminos'] };
  /** Las parcelas de su plano (`pruebas/planos-aldea`): lo que hay en cada una (casa, choza, cobertizo, almiar, leña: en ul, centro, largo,
   * fondo y giro) y las cercas de huerto que dan al campo; y las celdas de las casas, que los caminos no cruzan. */
  parcelas?: { cuerpos: (string | number)[][]; cercas: number[][]; sinBarricadas?: boolean };
  solares?: [number, number][];
}

// Las plantas de batalla de la aldea de cultivo de nivel 2 y 3: a la X solo se llega por las esquinas del anillo, nunca de frente; las casas,
// de `aldea-N-parcelas.json`. Una letra por celda de 3 ul; la columna 0 es la celda -8 y la fila 0 la -7. X: la granja del centro (2×2),
// H: casa, A: almacén (1×2), C: corral (4×3), 1-5: campos (2×2), =, - y |: calle, ~: camino.
const MAPAS: Record<number, string[]> = {
  2: [
    '................',
    '.......11.......',
    '.......11.......',
    '......|...=.....',
    '....HH|HH==.....',
    '......====|.CCCC',
    '.22..A=XX=HHCCCC',
    '.22.-A=XX=HHCCCC',
    '....--====-.....',
    '.....=HHH|H.....',
    '.....=...|......',
    '.....~.33.......',
    '.......33.......',
    '................',
  ],
  3: [
    '................',
    '..44...11.......',
    '..44...11...~...',
    '..===H|.HH=.~...',
    '..=HHH|HH==H....',
    '..=.H.====|.CCCC',
    '22=.HA=XX=HHCCCC',
    '22=--A=XX=HHCCCC',
    '..=.--====-.....',
    '..==HH=HHH|H....',
    '..==...HH.|HH...',
    '..55....H.-H....',
    '..55...33.......',
    '.......33.......',
    '................',
  ],
};
// Las de la aldea ganadera de nivel 1 a 3 (Víctor, 2026-12-21, el plano v1): las calles salen de las esquinas del anillo de la X en molinete;
// en vez de campos de cultivo, corrales (C) y pastos (1-3)
const MAPAS_GANADERA: Record<number, string[]> = {
  1: [
    '................',
    '.........~......',
    '...11....=CCCC..',
    '...11...H=CCCC..',
    '.....H..H=CCCC..',
    '......====......',
    '......=XX=A.....',
    '.....H=XX=A.....',
    '......====......',
    '..CCCC=H........',
    '..CCCC=H...22...',
    '..CCCC=....22...',
    '......~.........',
    '................',
    '................',
  ],
  2: [
    '................',
    '.........~......',
    '...11....=CCCC..',
    '...11...H=CCCC..',
    '....HH..H=CCCC..',
    '...=======..CCCC',
    '......=XX=A.CCCC',
    '.....H=XX=A.CCCC',
    '......=======...',
    '..CCCC=H..HH.22.',
    '..CCCC=H.....22.',
    '..CCCC=.........',
    '......~.........',
    '................',
    '................',
  ],
  3: [
    '......11........',
    '..CCCC11.~.CCCC.',
    '..CCCC...=.CCCC.',
    '..CCCC..H=.CCCC.',
    '....HH..H=H.....',
    '...=======..CCCC',
    '33.HH.=XX=A.CCCC',
    '33...H=XX=A.CCCC',
    '......=======...',
    '..CCCC=H..HH.22.',
    '..CCCC=H.....22.',
    '..CCCC=H........',
    '......~.........',
    '................',
    '................',
  ],
};
/** La planta de un mapa de celdas: la celda (0, 0) en la columna `origen[0]` y la fila `origen[1]`; la X, la granja del centro o, en la de mina,
 * `centro`. Las letras del relieve de la de mina (`mina.ts`) no son piezas. */
function plantaDeMapa(base: PlantaJson, filas: string[], parcelas: NonNullable<PlantaJson['parcelas']>, origen = [8, 7], centro = 'granja'): PlantaJson {
  const solares: [number, number][] = [];
  const T = base.trazado.unidadesPorCelda, visto = new Set<string>(), planta: PlantaJson['planta'] = [], calles: PlantaJson['trazado']['calles'] = [];
  const caminos: PlantaJson['trazado']['caminos'] = [], letra = (i: number, k: number) => filas[k]?.[i] ?? '.';
  const tipos: Record<string, string> = { X: centro, H: 'vivienda', A: 'almacen', C: 'corral' };
  filas.forEach((fila, k) => [...fila].forEach((ch, i) => {
    const c = i - origen[0]!, f = k - origen[1]!, r = { x: c * T, y: f * T, ancho: T, alto: T };
    if (ch === '=' || ch === '-' || ch === '|') calles.push(r);
    else if (ch === '~') caminos.push(r);
    else if (ch === 'H') solares.push([c, f]); // la casa la ponen las parcelas
    else if (!'.#eroMhT'.includes(ch) && !visto.has(`${i},${k}`)) {
      // la pieza: las celdas con la misma letra hacia la derecha y hacia abajo (las casas, de una en una)
      let w = 1, h = 1;
      { while (letra(i + w, k) === ch) w++; while (letra(i, k + h) === ch) h++; }
      for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) visto.add(`${i + a},${k + b}`);
      planta.push({ id: '', tipo: tipos[ch] ?? 'granja', posicion: { x: (c + w / 2) * T * 1000, y: (f + h / 2) * T * 1000 }, ancho: w * T, alto: h * T, ...(ch === 'A' ? { rotado: true } : {}) });
    }
  }));
  // la granja del centro, la primera (la que no crece y lleva la X)
  planta.sort((a, b) => Number(b.posicion.x === 0 && b.posicion.y === 0) - Number(a.posicion.x === 0 && a.posicion.y === 0));
  planta.forEach((p, n) => (p.id = `${base.id}-${n}`));
  const radioUl = Math.max(...planta.map((p) => Math.hypot(Math.abs(p.posicion.x / 1000) + p.ancho / 2, Math.abs(p.posicion.y / 1000) + p.alto / 2)));
  return { ...base, planta, parcelas, solares, trazado: { ...base.trazado, calles, caminos, radioUl } };
}

/** El ancho de una calle de la planta (una celda, 3 ul): el frente de una escuadra de milicia de lanceros en línea (`CIUDAD3D.metrosPorUl`), la
 * misma escala que la vista del pueblo; todo el trazado crece con ella, también en alto (Víctor, 2026-12-15). 13,65 m, 4,55 m por ul. */
export const ANCHO_DE_CALLE = 3 * CIUDAD3D.metrosPorUl;

/** Lo que trae el trazado de la planta, para dibujarla con los modelos de la vista de la aldea: la planta (en ul), sus campamentos (recintos de
 * empalizada, en ul) y cómo se pone en el campo (centro, giro y metros por ul). */
export interface PlantaEnBatalla {
  escena: EscenaPueblo;
  recintos: RecintoEnVista[];
  /** La pieza de la granja del centro: la de la bandera neutral, con su cerca abierta. */
  centroId: string;
  centro: P;
  giro: number;
  metrosPorUl: number;
  /** Los árboles de los bosquecillos [u, v, k], en ul de la planta. */
  arboles: [number, number, number][];
  /** Las cercas de madera de los complejos y los huertos [u0, v0, u1, v1]. */
  vallas: [number, number, number, number][];
  /** El atrezo de la aldea: [qué (carro, lena, almiar), u, v, giro]. */
  atrezo: [string, number, number, number][];
  /** Lo de las parcelas: [qué (casa, choza, cobertizo, almiar, lena), u, v, largo, fondo, giro]; en la de mina, también lo de la mina. */
  cuerpos: [string, number, number, number, number, number][];
  /** En la de mina, su relieve y el tipo de su mina. */
  relieve?: RelieveDeAldea;
  mina?: string;
}

/** La planta de plantilla de un pueblo del ticket, o null si aún no hay (cada caso se hace aparte). */
// shortcut: plantas de plantilla copiadas del motor (las del banco ciudad3d): todas las aldeas de cultivo de un nivel salen iguales en batalla; la de cada pueblo (con su semilla) pide que el motor la mande en el ticket
function plantaDe(p: PuebloEnBatalla, id: string): PlantaJson | null {
  const mina = mapaDeMina(p, id);
  if (mina) {
    // la de mina, con la X en un pozo
    const base: PlantaJson = { id: `mina-${p.nivel}`, tipoExtractor: MINAS[p.recurso]!, planta: [], trazado: { unidadesPorCelda: 3, radioUl: 0, calles: [], caminos: [] } };
    return plantaDeMapa(base, mina.filas, { cuerpos: mina.cuerpos, cercas: mina.cercas, sinBarricadas: true }, mina.origen, 'pozo');
  }
  if (p.tipo !== TipoEstructuraOcupable.ESTRUCTURA_ALDEA || !CULTIVOS.includes(cultivoDe(p))) return null;
  const ganado = cultivoDe(p) === 'ganado', mapas = ganado ? MAPAS_GANADERA : MAPAS;
  const j: PlantaJson | undefined = (ganado ? [ganadera1, ganadera2, ganadera3] : [aldeaTrigo1, aldeaTrigo2, aldeaTrigo3])[p.nivel - 1];
  if (!j) return null;
  const parcelas = (ganado ? [, ganadera1Parcelas, ganadera2Parcelas, ganadera3Parcelas] : [, , aldea2Parcelas, aldea3Parcelas])[p.nivel];
  return agrandarCampos(mapas[p.nivel] && parcelas ? plantaDeMapa(j, mapas[p.nivel]!, parcelas) : j);
}
const CULTIVOS = ['trigo', 'cebada', 'vid', 'oliva', 'sesamo', 'ganado'];
const cultivoDe = (p: PuebloEnBatalla) => p.cultivo || p.recurso || 'trigo';

/** Los campos de cultivo, más grandes que en la vista del pueblo (Víctor, 2026-12-21: «más terreno de cultivo»). */
function agrandarCampos(j: PlantaJson): PlantaJson {
  const f = 2;
  // solo los campos (no el del centro) crecen, hacia fuera: × f de área. Los de un eje se alargan hacia fuera; los de una diagonal, × √f
  // por lado, hacia su esquina. Calles, casas y el centro, como estaban
  let radio = j.trazado.radioUl;
  const planta = j.planta.map((p, i) => {
    if (p.tipo !== 'granja' || i === 0) return p;
    const x = p.posicion.x / 1000, y = p.posicion.y / 1000, sx = Math.sign(x), sy = Math.sign(y), diagonal = sx !== 0 && sy !== 0;
    const ancho = sx === 0 ? p.ancho : p.ancho * (diagonal ? Math.sqrt(f) : f), alto = sy === 0 ? p.alto : p.alto * (diagonal ? Math.sqrt(f) : f);
    const cx = x + (sx * (ancho - p.ancho)) / 2, cy = y + (sy * (alto - p.alto)) / 2;
    radio = Math.max(radio, Math.hypot(Math.abs(cx) + ancho / 2, Math.abs(cy) + alto / 2));
    return { ...p, ancho, alto, posicion: { x: cx * 1000, y: cy * 1000 } };
  });
  return { ...j, planta, trazado: { ...j.trazado, radioUl: radio } };
}

/** Cuánto queda entre el borde de la aldea (su radio) y la placa de cada bando (Víctor, 2026-12-15: «los arranques más lejos del pueblo»). */
export const HOLGURA = 75;

/** A qué distancia del centro van las placas en una aldea con su planta (m): su radio más la holgura; null si aún no tiene planta. */
export function distanciaDeArranque(p: PuebloEnBatalla, id = ''): number | null {
  const mina = mapaDeMina(p, id);
  if (mina) return distanciaDeMina(mina);
  const j = plantaDe(p, id);
  return j && Math.round(j.trazado.radioUl * (ANCHO_DE_CALLE / j.trazado.unidadesPorCelda) + HOLGURA);
}

/** Hasta dónde es llano el campo bajo la aldea (m más allá del radio de su planta) y dónde vuelve del todo al relieve: el suelo de la vista
 * de la aldea se pinta plano y se difumina hasta `desde`. La vuelta es larga (pasa las placas): corta, la cuesta se ve como un anillo oscuro. */
export const LLANO = { desde: 35, hasta: 150 };

/** Aplana el campo bajo la aldea del ticket (a la altura de su centro) y lo devuelve a su relieve, suave, hasta `LLANO.hasta`. */
export function aplanar(c: Campo, p: PuebloEnBatalla, id = ''): void {
  const j = plantaDe(p, id), mina = mapaDeMina(p, id);
  if (!j || !c.spawns) return;
  if (mina) {
    // la de mina: llano bajo la aldea y, encima, su relieve (la roca, la explanada y las rampas)
    const { centro, u } = colocarMina(mina, c.spawns), k = ANCHO_DE_CALLE / j.trazado.unidadesPorCelda, r = relieveDe(mina), n = c.nAlturas;
    aplanarEn(c, centro, j.trazado.radioUl * k);
    for (let jj = 0, q = 0; jj < n; jj++) for (let i = 0; i < n; i++, q++) {
      const dx = (-c.lado / 2 + i * c.pasoAlturas - centro.x) / k, dy = (-c.lado / 2 + jj * c.pasoAlturas - centro.y) / k;
      c.alturas[q] = c.alturas[q]! + r.altura(dx * u.x + dy * u.y, -dx * u.y + dy * u.x) * k;
    }
    return;
  }
  aplanarEn(c, { x: (c.spawns.atacante.x + c.spawns.defensor.x) / 2, y: (c.spawns.atacante.y + c.spawns.defensor.y) / 2 }, j.trazado.radioUl * (ANCHO_DE_CALLE / j.trazado.unidadesPorCelda));
}

/** La media de las alturas del campo a menos de `r` m a cada lado (un cuadrado), por sus muestras: con una tabla de sumas, de las de ahora. */
export function mediasDe(c: Campo, r: number): (j: number, q: number) => number {
  const n = c.nAlturas, m = Math.max(1, Math.round(r / c.pasoAlturas)), I = new Float64Array((n + 1) * (n + 1)), i = (x: number) => Math.min(n - 1, Math.max(0, x));
  for (let j = 0; j < n; j++) for (let q = 0; q < n; q++) I[(j + 1) * (n + 1) + q + 1] = c.alturas[j * n + q]! + I[j * (n + 1) + q + 1]! + I[(j + 1) * (n + 1) + q]! - I[j * (n + 1) + q]!;
  return (j, q) => {
    const j0 = i(j - m), j1 = i(j + m) + 1, q0 = i(q - m), q1 = i(q + m) + 1;
    return (I[j1 * (n + 1) + q1]! - I[j0 * (n + 1) + q1]! - I[j1 * (n + 1) + q0]! + I[j0 * (n + 1) + q0]!) / ((j1 - j0) * (q1 - q0));
  };
}

/** Aplana el campo en `r` m (más `LLANO.desde`) alrededor de `centro` (m del campo), a la altura de su centro, y lo devuelve a su relieve,
 * suave, hasta `LLANO.hasta`: bajo la aldea de una batalla y bajo el asentamiento de su vista 3D (`ciudad3d/vista.ts`). Con `base`, a la
 * altura que dé para cada muestra (columna, fila). */
export function aplanarEn(c: Campo, centro: P, r: number, base?: (i: number, j: number) => number): void {
  const a = r + LLANO.desde, b = r + LLANO.hasta, cx = centro.x, cy = centro.y, n = c.nAlturas;
  const en = (x: number, y: number) => c.alturas[Math.round((y + c.lado / 2) / c.pasoAlturas) * n + Math.round((x + c.lado / 2) / c.pasoAlturas)]!;
  const h0 = en(cx, cy);
  for (let jj = 0, k = 0; jj < n; jj++) for (let i = 0; i < n; i++, k++) {
    const d = Math.hypot(-c.lado / 2 + i * c.pasoAlturas - cx, -c.lado / 2 + jj * c.pasoAlturas - cy);
    const t = Math.min(1, Math.max(0, (d - a) / (b - a))), h = base && t < 1 ? base(i, jj) : h0;
    c.alturas[k] = h + (c.alturas[k]! - h) * t * t * (3 - 2 * t);
  }
}

/** La muralla para `aplanarHuellas`: sus celdas (las mismas cajas que entre las huellas, en m del campo), si son llanas (puerta o torre) y las
 * vecinas de cada una en su anillo (`vecinasDeMuro`). */
export interface MuroParaAplanar {
  cajas: { x0: number; y0: number; x1: number; y1: number }[];
  plana: boolean[];
  vecinas: number[][];
}

/** Las terrazas de la muralla `muro` entre las `cotas` de las `huellas` (`cota` más escalones de `Q` m): entre dos celdas vecinas, un escalón
 * como mucho (por el adarve se sube en rampa de una a otra), y ninguno junto a una llana (puerta o torre). Lo justo, rebajando y rellenando a
 * partes iguales: la media de lo más alta que puede quedar cada celda sin rellenar ninguna (la envolvente de abajo de las cotas, a un escalón
 * por vecina) y lo más baja sin rebajar ninguna (la de arriba), por escalones enteros. Las casas no se tocan. */
function limitarMuro(cotas: number[], huellas: readonly { x0: number; y0: number }[], muro: MuroParaAplanar, cota: number, Q: number): void {
  const llave = (h: { x0: number; y0: number }) => `${Math.round(h.x0 * 100)},${Math.round(h.y0 * 100)}`, deHuella = new Map(huellas.map((h, w) => [llave(h), w]));
  const w = muro.cajas.map((c) => deHuella.get(llave(c)));
  const n = w.map((x) => (x === undefined ? NaN : Math.round((cotas[x]! - cota) / Q))), techo = [...n], suelo = [...n];
  // Bellman-Ford: como mucho una vuelta por celda
  for (let vuelta = 0, cambio = true; cambio && vuelta <= n.length; vuelta++) {
    cambio = false;
    muro.vecinas.forEach((vs, a) => {
      for (const b of vs) {
        if (Number.isNaN(n[a]!) || Number.isNaN(n[b]!)) continue;
        const e = muro.plana[a] || muro.plana[b] ? 0 : 1;
        if (techo[b]! + e < techo[a]!) { techo[a] = techo[b]! + e; cambio = true; }
        if (suelo[b]! - e > suelo[a]!) { suelo[a] = suelo[b]! - e; cambio = true; }
      }
    });
  }
  w.forEach((x, a) => { if (x !== undefined) cotas[x] = cota + Math.floor((techo[a]! + suelo[a]!) / 2) * Q; });
}

/** La pendiente más fuerte del talud de `aplanarHuellas` (m/m): unos 31°. */
const TALUD_MAXIMO = 0.6;

/** Aplana el campo solo donde hay algo construido: bajo las `huellas` (cajas en m del campo) y hasta `margen` m de ellas (con las esquinas
 * redondeadas), a una cota, la media del relieve de debajo (en ladera reparte desmonte y terraplén), y lo devuelve a su relieve, suave, en un
 * talud de `talud` m o, si el desnivel es grande, de lo que haga falta para no pasar de `TALUD_MAXIMO`; el agua no se toca. Entre dos huellas
 * lejanas vuelve el relieve. Para la vista 3D de un asentamiento (`ciudad3d/vista.ts`); devuelve la cota.
 *
 * Con `relieve`, la ciudad sobre el relieve (prueba de Víctor, 2026-12-19): bajo lo construido, el relieve suavizado (la media en `suave` m,
 * sin los baches del detalle) y, si sube o baja más de `pendiente` m/m desde `centro`, recortado a esa pendiente; cada huella, en una
 * terracita a la altura de ese relieve en su centro, que baja a él en otros `margen` m. Devuelve la altura del relieve suavizado en `centro`.
 * Las celdas de la muralla (`muro`, huellas de la lista), sin saltos de más entre vecinas (`limitarMuro`). */
export function aplanarHuellas(c: Campo, huellas: readonly { x0: number; y0: number; x1: number; y1: number }[], margen: number, talud: number, relieve?: { centro: P; suave: number; pendiente: number }, hechos?: Float32Array, muro?: MuroParaAplanar): number {
  const n = c.nAlturas, p = c.pasoAlturas, L = c.lado / 2, d = new Float32Array(n * n).fill(Infinity), seco = (k: number) => Number.isNaN(c.lamina[k]!);
  const i = (x: number) => Math.min(n - 1, Math.max(0, x));
  // lo que se toca, en un recuadro: el de las huellas más `alrededor` m (cada vuelta de abajo, solo en él; fuera, el campo se queda como está)
  let j0 = 0, j1 = n - 1, q0 = 0, q1 = n - 1;
  const recuadro = (alrededor: number) => {
    const r = Math.ceil(alrededor / p) + 2;
    j0 = i(Math.floor((Math.min(...huellas.map((h) => h.y0)) + L) / p) - r); j1 = i(Math.ceil((Math.max(...huellas.map((h) => h.y1)) + L) / p) + r);
    q0 = i(Math.floor((Math.min(...huellas.map((h) => h.x0)) + L) / p) - r); q1 = i(Math.ceil((Math.max(...huellas.map((h) => h.x1)) + L) / p) + r);
  };
  const enRecuadro = (f: (k: number, j: number, q: number) => void) => { for (let j = j0; j <= j1; j++) for (let q = q0; q <= q1; q++) f(j * n + q, j, q); };
  // de lo que hay cerca de las huellas (el recuadro de su margen y su talud), el desnivel más grande: con él, el talud más largo que puede salir
  // (`largo`, abajo) y el recuadro que lo abarca, con su margen y lo que se suaviza
  const ampliar = () => {
    let mucho = 0;
    enRecuadro((k) => { if (seco(k)) mucho = Math.max(mucho, Math.abs(c.alturas[k]! - base(k))); });
    recuadro(3.5 * margen + Math.max(talud, (1.5 * mucho) / TALUD_MAXIMO));
  };
  // el relieve de debajo: sin `relieve`, una cota para todo (la media bajo las huellas); con él, el suavizado y recortado (`base`)
  let base: (k: number) => number, cota: number;
  if (relieve) {
    const media = mediasDe(c, relieve.suave);
    const jc = i(Math.round((relieve.centro.y + L) / p)), qc = i(Math.round((relieve.centro.x + L) / p)), c0 = media(jc, qc);
    const S = new Float32Array(n * n);
    // el recuadro: lo que alcanza el talud más largo que puede salir (`largo`, abajo), con el desnivel más grande cerca de las huellas
    const llenar = () => enRecuadro((k, j, q) => {
      const tope = relieve.pendiente * p * Math.hypot(j - jc, q - qc);
      S[k] = c0 + Math.min(tope, Math.max(-tope, media(j, q) - c0));
    });
    recuadro(margen + talud);
    llenar();
    base = (k) => S[k]!;
    ampliar();
    llenar();
    cota = c0;
  } else {
    let suma = 0, cuantos = 0;
    for (const h of huellas) {
      for (let j = i(Math.ceil((h.y0 + L) / p)); j <= i(Math.floor((h.y1 + L) / p)); j++) {
        for (let q = i(Math.ceil((h.x0 + L) / p)); q <= i(Math.floor((h.x1 + L) / p)); q++) {
          const k = j * n + q;
          if (seco(k)) { suma += c.alturas[k]!; cuantos++; }
        }
      }
    }
    if (!cuantos) return alturaDelCampo(c, (huellas[0]!.x0 + huellas[0]!.x1) / 2, (huellas[0]!.y0 + huellas[0]!.y1) / 2); // todo en el agua: no se aplana
    cota = suma / cuantos;
    base = () => cota;
    recuadro(margen + talud);
    ampliar();
  }
  // bajo cada huella, su cota (`terraza`): la de todo o la del relieve en su centro
  const terraza = new Float32Array(n * n), Q = margen / 4;
  // con `relieve`, a escalones de un cuarto de margen: las casas vecinas de cota parecida comparten terraza
  const cotas = huellas.map((h) => {
    const b = base(i(Math.round(((h.y0 + h.y1) / 2 + L) / p)) * n + i(Math.round(((h.x0 + h.x1) / 2 + L) / p)));
    return relieve ? cota + Math.round((b - cota) / Q) * Q : b;
  });
  if (relieve && muro) limitarMuro(cotas, huellas, muro, cota, Q);
  for (const [w, h] of huellas.entries()) {
    const t = cotas[w]!;
    for (let j = i(Math.ceil((h.y0 + L) / p)); j <= i(Math.floor((h.y1 + L) / p)); j++) {
      for (let q = i(Math.ceil((h.x0 + L) / p)); q <= i(Math.floor((h.x1 + L) / p)); q++) {
        const k = j * n + q;
        if (d[k] === 0) continue;
        d[k] = 0;
        terraza[k] = t;
      }
    }
  }
  // la distancia (m) a lo construido y la terraza de lo más cercano: dos pasadas de chaflán 5×5 (con los saltos de caballo, para que los
  // taludes largos no salgan en estrella), de ida con los vecinos de atrás y de vuelta con los de delante
  const atras = ([[-1, 0], [0, -1], [-1, -1], [1, -1], [-2, -1], [-1, -2], [1, -2], [2, -1]] as const).map(([dq, dj]) => [dq, dj, p * Math.hypot(dq, dj)] as const);
  for (const sentido of [1, -1]) {
    for (let jj = j0; jj <= j1; jj++) for (let qq = q0; qq <= q1; qq++) {
      const j = sentido > 0 ? jj : j0 + j1 - jj, q = sentido > 0 ? qq : q0 + q1 - qq, k = j * n + q;
      for (let a = 0; a < atras.length; a++) {
        const [dq, dj, paso] = atras[a]!, vq = q + dq * sentido, vj = j + dj * sentido, v = vj * n + vq;
        if (vq >= 0 && vq < n && vj >= 0 && vj < n && d[v]! + paso < d[k]!) { d[k] = d[v]! + paso; terraza[k] = terraza[v]!; }
      }
    }
  }
  // el largo del talud, uno para todo el grupo: el de `talud` o, si el desnivel en él es grande, el que no pasa de `TALUD_MAXIMO` de
  // pendiente media (la rampa, smoothstep, llega a 1,5 veces la media); sin llegar a los rellanos de antes (`hechos`, su distancia en m), que
  // no se tocan. Antes salía celda a celda del desnivel de cada una, que en ladera crece con la distancia: por encima de 0,4 m/m la rampa no
  // llegaba nunca al relieve y aplanaba el campo entero hacia la cota del grupo, también bajo el núcleo (Víctor, 2026-12-19, la granja de Lámpsaco)
  let desnivel = 0, hueco = Infinity;
  enRecuadro((k) => {
    if (seco(k) && d[k]! > margen && d[k]! <= margen + talud) desnivel = Math.max(desnivel, Math.abs(c.alturas[k]! - base(k)));
    if (hechos && hechos[k]! <= margen) hueco = Math.min(hueco, d[k]! - 2 * margen);
  });
  const suave = (t: number) => t * t * (3 - 2 * t), largo = Math.max(margen, Math.min(Math.max(talud, (1.5 * desnivel) / TALUD_MAXIMO), hueco));
  enRecuadro((k) => {
    if (!seco(k) || d[k]! === Infinity) return;
    const b = base(k), fuera = Math.max(0, d[k]! - margen), t = fuera / largo;
    if (t >= 1) return;
    const suelo = b + (c.alturas[k]! - b) * suave(t);
    // de la terraza al relieve de alrededor: sin `relieve`, en el borde del margen (son la misma cota); con él, en otro margen
    const e = relieve ? suave(Math.min(1, fuera / margen)) : fuera > 0 ? 1 : 0;
    c.alturas[k] = terraza[k]! + (suelo - terraza[k]!) * e;
  });
  // con `relieve`, entre terraza y terraza (calles, huecos) se suaviza en un margen, dos pasadas: sin escalones entre una casa y la de al lado
  if (relieve) {
    for (let pasada = 0; pasada < 2; pasada++) {
      const media = mediasDe(c, margen / 2), nuevas = Float32Array.from(c.alturas);
      enRecuadro((k, j, q) => { if (seco(k) && d[k]! > 0 && d[k]! <= 2 * margen) nuevas[k] = media(j, q); });
      c.alturas.set(nuevas);
    }
  }
  if (hechos) enRecuadro((k) => void (hechos[k] = Math.min(hechos[k]!, d[k]!)));
  return cota;
}

/** Lo de un árbol (`modelos.ts`, `arbol`): su tronco y su copa. El tronco es el cilindro sin tumbar. */
export const esDeArbol = (p: Pieza) => p.forma === 'copa' || (p.forma === 'cono' && p.color === COLOR.cipres) || (p.forma === 'cilindro' && p.color === COLOR.tronco && !p.inclina);

/** La ciudad de la vista 3D de una aldea con su planta nueva, la misma en la batalla y en la visita: los campos con la cerca a trozos (con
 * `abierta`, el del centro, de trigo y abierto: la batalla), todas las calles del ancho de calle (las casas de las parcelas no son edificios
 * y las poco usadas saldrían de callejón) y lo suelto en `adornos`. */
export function ciudadDeAldea(a: PlantaEnBatalla, o: OpcionesCiudad, abierta = false): CiudadEnVista {
  const c = puebloEnVista(a.escena, o)!;
  for (const e of c.edificios) {
    if (e.id !== a.centroId) e.aTrozos = e.tipo === 'granja' || undefined;
    else if (abierta) { e.abierta = a.escena.unidadesPorCelda; e.cultivo = undefined; }
  }
  for (const x of c.red) if (x.clase === 'callejon') x.clase = 'principal';
  c.adornos = { vallas: a.vallas, atrezo: a.atrezo, cuerpos: a.cuerpos, ...(a.mina ? { mina: a.mina } : {}) };
  if (a.relieve) c.relieve = a.relieve;
  return c;
}

/** Las plantas de visita ya hechas, por cultivo y nivel: todas las aldeas de un cultivo y un nivel salen iguales. */
const visitas = new Map<string, PlantaEnBatalla | null>();

/** La aldea de cultivo, ganadera o de mina de nivel 1 a 3 en la vista 3D de su visita: la misma que en la batalla (Víctor, 2026-12-21), sin girar y sin lo de la
 * batalla (campamentos, banderas, bosquecillos, carros y leña de las bocas), en lugar de la planta del motor; el estilo, el de la escena. Null
 * si no es una de ellas. */
export function aldeaDeVisita(e: EscenaPueblo, nivel: number, o: OpcionesCiudad): { escena: EscenaPueblo; ciudad: CiudadEnVista } | null {
  const cultivo = e.cultivo || 'trigo', recurso = Object.keys(MINAS).find((r) => MINAS[r] === e.tipo);
  if (e.tipo !== 'aldeaAgricola' && !recurso) return null;
  const pueblo = recurso
    ? create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel, recurso })
    : create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel, cultivo, recurso: cultivo });
  // la de mina, con su trazado (A o B2), el mismo que en su batalla
  const clave = `${recurso ? `${recurso}-${trazadoDeMina(e.puebloId)}` : cultivo}:${nivel}`;
  if (!visitas.has(clave)) {
    // unas placas cualesquiera: la planta, en ul, no depende de ellas más que en el lado de los complejos
    visitas.set(clave, trazadoDeAldea(pueblo, { atacante: { x: 200, y: 0 }, defensor: { x: -200, y: 0 }, eje: { x: 1, y: 0 } } as Spawns, e.puebloId)?.planta ?? null);
  }
  const a = visitas.get(clave);
  if (!a) return null;
  const escena: EscenaPueblo = { ...a.escena, puebloId: e.puebloId, nivelMadre: e.nivelMadre, estiloEpocaMadre: e.estiloEpocaMadre };
  return { escena, ciudad: ciudadDeAldea({ ...a, escena, atrezo: a.atrezo.filter(([q]) => q === 'almiar') }, o) };
}

/** El trazado de la batalla con la planta del juego, o null si el pueblo aún no tiene la suya. */
export function trazadoDeAldea(pueblo: PuebloEnBatalla, spawns: Spawns, id = ''): Trazado | null {
  const j = plantaDe(pueblo, id);
  if (!j) return null;
  const T = j.trazado.unidadesPorCelda, k = ANCHO_DE_CALLE / T, mina = mapaDeMina(pueblo, id), relieve = mina && relieveDe(mina);
  const azar = (n: number) => hash3(Math.floor(hashTexto(j.id) * 1e9), n, 11);
  // la aldea, girada 40° respecto a la línea de los campamentos: se llega en diagonal, no por una calle recta hasta la bandera. La de mina,
  // con las banderas de su mapa en las placas: la X, a un lado de la línea de los campamentos, que llegan en L
  const tuerce = ((azar(1) < 0.5 ? 1 : -1) * 40 * Math.PI) / 180;
  const { centro, u } = mina ? colocarMina(mina, spawns) : {
    centro: { x: (spawns.atacante.x + spawns.defensor.x) / 2, y: (spawns.atacante.y + spawns.defensor.y) / 2 },
    u: { x: spawns.eje.x * Math.cos(tuerce) - spawns.eje.y * Math.sin(tuerce), y: spawns.eje.x * Math.sin(tuerce) + spawns.eje.y * Math.cos(tuerce) },
  };
  const giro = Math.atan2(u.y, u.x);
  /** De la planta (ul) al campo (m). */
  const en = (x: number, y: number): P => ({ x: centro.x + (x * u.x - y * u.y) * k, y: centro.y + (x * u.y + y * u.x) * k });
  const tramo = (a: [number, number], b: [number, number]): Tramo => ({ a: en(...a), b: en(...b) });
  /** Del campo (m) a la planta (ul). */
  const aPlano = (q: P): [number, number] => { const dx = (q.x - centro.x) / k, dy = (q.y - centro.y) / k; return [dx * u.x + dy * u.y, -dx * u.y + dy * u.x]; };

  const casas: Caja[] = [], cerca: Tramo[] = [], centroId = j.planta[0]!.id;
  // los campamentos: un recinto de 5 × 5 celdas de empalizada delante de cada placa, por fuera, con la puerta (una celda) hacia la aldea
  const recintos: RecintoEnVista[] = [];
  // hacia fuera de cada placa: de la otra a ella, detrás de la fila con que empieza su bando. En la aldea de cultivo, lo mismo que desde la X
  // (que está entre las dos); en la de mina, la X queda a un lado y así el campamento no se mete en esa fila
  const fuera = (l: Lado) => {
    const [px, py] = aPlano(spawns[l]), [ox, oy] = aPlano(spawns[l === 'atacante' ? 'defensor' : 'atacante']), d = Math.hypot(px - ox, py - oy);
    const dx = (px - ox) / d, dy = (py - oy) / d, enX = Math.abs(dx) >= Math.abs(dy);
    return { px, py, dx, dy, enX, s: Math.sign(enX ? dx : dy) || 1 };
  };
  const campamento = (l: Lado): Campamento => {
    // en la línea de su placa, un poco más allá; la puerta, en el lado que mira a la aldea
    const { px, py, dx, dy, enX, s } = fuera(l), rejilla = (v: number) => (Math.round(v / T - 0.5) + 0.5) * T;
    const cx = rejilla(px + dx * (1 + 2.5 * T)), cy = rejilla(py + dy * (1 + 2.5 * T));
    const celdas: CeldaDeMuro[] = [];
    for (let i = -2; i <= 2; i++) for (let jj = -2; jj <= 2; jj++) {
      if (Math.max(Math.abs(i), Math.abs(jj)) !== 2) continue;
      const puerta = enX ? i === -2 * s && jj === 0 : jj === -2 * s && i === 0;
      celdas.push({ x: cx + i * T, y: cy + jj * T, clase: puerta ? 'puerta' : 'muro', enPie: true, nivel: 1 });
    }
    recintos.push({ id: `campamento-${l}`, nivel: 1, celdas, cerrado: true, lado: T });
    // lo que no se pisa: de celda a celda vecina del anillo; junto a la puerta, hasta su borde
    const tramos: Tramo[] = [], puerta = celdas.find((c) => c.clase === 'puerta')!;
    for (const a of celdas) for (const b of celdas) {
      if (a === b || a.clase === 'puerta' || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== T || (b.clase !== 'puerta' && (a.x > b.x || a.y > b.y))) continue;
      tramos.push(b === puerta ? tramo([a.x, a.y], [(a.x + b.x) / 2, (a.y + b.y) / 2]) : tramo([a.x, a.y], [b.x, b.y]));
    }
    return { centro: en(cx, cy), eje: { x: u.x, y: u.y }, lado: 5 * T * k, tramos };
  };
  const campamentos = { atacante: campamento('atacante'), defensor: campamento('defensor') };

  // a cada lado de la aldea, fuera de la línea de los campamentos, un suministro de nadie
  // en un complejo de la propia aldea (en U: dos almacenes y un granero, con cercas que estrechan la entrada; o un corral con su cobertizo y
  // media cerca); bosquecillos en los flancos; y caminos de carro de la calzada de la aldea, por la rejilla, sin pisar campos ni edificios
  const planta = [...j.planta], caminos = [...j.trazado.caminos], arboles: [number, number, number][] = [], vallas: [number, number, number, number][] = [], afueras: P[] = [];
  const frentes: Partial<Record<Lado, P>> = {}, atrezo: [string, number, number, number][] = [], cuerpos: [string, number, number, number, number, number][] = [];
  {
    const [ax, ay] = aPlano(campamentos.atacante.centro), na = Math.hypot(ax, ay), nx = -ay / na, ny = ax / na;
    const choca = (x0: number, y0: number, x1: number, y1: number) =>
      planta.some((p) => Math.abs(p.posicion.x / 1000 - (x0 + x1) / 2) * 2 < p.ancho + (x1 - x0) && Math.abs(p.posicion.y / 1000 - (y0 + y1) / 2) * 2 < p.alto + (y1 - y0)) ||
      j.trazado.calles.some((r) => r.x < x1 && r.x + r.ancho > x0 && r.y < y1 && r.y + r.alto > y0);
    const alRejilla = (v: number) => (Math.round(v / T - 0.5) + 0.5) * T;
    /** Un complejo en (cx, cy) que mira a la aldea por `f` (eje dominante): sus piezas en (adelante, al lado, largo hacia delante, largo al lado). */
    const complejo = (lado: number, piezas: [string, number, number, number, number][], cercas: [number, number, number, number][], n: number) => {
      for (let r = 24; r < 44; r += 1.5) {
        const cx = alRejilla(nx * lado * r), cy = alRejilla(ny * lado * r);
        const enX = Math.abs(cx) >= Math.abs(cy), f: [number, number] = enX ? [-Math.sign(cx), 0] : [0, -Math.sign(cy)], g: [number, number] = [-f[1], f[0]];
        const sitio = (a: number, b: number): [number, number] => [cx + f[0] * a + g[0] * b, cy + f[1] * a + g[1] * b];
        const rects = piezas.map(([tipo, a, b, la, lb]) => { const [x, y] = sitio(a, b); return { tipo, x, y, ancho: enX ? la : lb, alto: enX ? lb : la }; });
        if (rects.some((q) => choca(q.x - q.ancho / 2, q.y - q.alto / 2, q.x + q.ancho / 2, q.y + q.alto / 2))) continue;
        rects.forEach((q, i) => planta.push({ ...j.planta[0]!, id: `complejo-${n}-${i}`, tipo: q.tipo, posicion: { x: q.x * 1000, y: q.y * 1000 }, ancho: q.ancho, alto: q.alto }));
        for (const [a0, b0, a1, b1] of cercas) { const p0 = sitio(a0, b0), p1 = sitio(a1, b1); vallas.push([...p0, ...p1]); cerca.push(tramo(p0, p1)); }
        afueras.push(en(cx, cy));
        return { c: [cx, cy] as [number, number], entrada: sitio(6, 0) };
      }
      return null;
    };
    const flanco = azar(2) < 0.5 ? 1 : -1, letra = (c: number, f: number) => (mina ? mina.filas[f + mina.origen[1]!]?.[c + mina.origen[0]!] ?? '.' : '.');
    // la de mina, sin complejos: sus suministros neutrales, los de su mapa
    const complejos = mina ? [] : [
      // en U: el granero detrás, un almacén a cada lado, y por delante dos cercas que dejan una entrada de una calle
      complejo(flanco, [['granero', -4.5, 0, 3, 6], ['almacen', 0, -4.5, 6, 3], ['almacen', 0, 4.5, 6, 3]], [[3.8, -6, 3.8, -1.5], [3.8, 1.5, 3.8, 6]], 0),
      // un corral grande con su cobertizo detrás, y media cerca por un lado
      complejo(-flanco, [['corral', -1.5, -4.5, 9, 9], ['lenera', -4.5, 4.5, 3, 6]], [[3.8, 1.5, 3.8, 6], [3.8, 6, -1.5, 6]], 1),
    ].filter((q) => q !== null);
    // bosquecillos: dos por bando, en los flancos entre su campamento y la aldea; los troncos no se cruzan. En la de mina, los de su mapa: dos
    // árboles por celda
    if (mina) mina.filas.forEach((fila, kk) => [...fila].forEach((ch, i) => {
      const c = i - mina.origen[0]!, f = kk - mina.origen[1]!;
      if (ch === 'T') for (const n of [0, 1]) {
        const x = (c + azar(2000 + i * 53 + kk * 7 + n)) * T, y = (f + azar(3000 + i * 53 + kk * 7 + n)) * T;
        arboles.push([x, y, azar(4000 + i * 53 + kk * 7 + n)]);
        casas.push({ ...en(x, y), ancho: 1.5, fondo: 1.5, giro: 0 });
      }
    }));
    else (['atacante', 'defensor'] as const).forEach((l, i) => {
      const [cx, cy] = aPlano(campamentos[l].centro), D = Math.hypot(cx, cy), dx = cx / D, dy = cy / D;
      for (const f of [1, -1]) {
        const o = 11 + 5 * azar(20 + i * 2 + (f > 0 ? 1 : 0)), gx = dx * D * 0.55 + nx * f * o, gy = dy * D * 0.55 + ny * f * o, n = 6 + Math.floor(azar(30 + i * 2 + (f > 0 ? 1 : 0)) * 7);
        for (let t = 0, q = 0; t < n && q < 60; q++) {
          const a = azar(100 + i * 997 + f * 331 + q) * 2 * Math.PI, r = 3.5 * Math.sqrt(azar(500 + i * 997 + f * 331 + q)), x = gx + r * Math.cos(a), y = gy + r * Math.sin(a);
          if (choca(x - 1, y - 1, x + 1, y + 1) || arboles.some(([ox, oy]) => Math.hypot(ox - x, oy - y) < 1.3)) continue;
          arboles.push([x, y, azar(900 + t + i * 50 + f * 13)]);
          casas.push({ ...en(x, y), ancho: 1.5, fondo: 1.5, giro: 0 });
          t++;
        }
      }
    });
    // los caminos, por la rejilla de celdas de la calzada: lo más corto con pocas vueltas (cada vuelta cuesta 4 celdas)
    const cl = (x: number, y: number) => `${Math.floor(x / T)},${Math.floor(y / T)}`;
    const ocupado = new Set<string>(), calle = new Set<string>();
    const marcar = (set: Set<string>, x0: number, y0: number, x1: number, y1: number) => { for (let x = Math.floor(x0 / T); x * T < x1 - 1e-6; x++) for (let y = Math.floor(y0 / T); y * T < y1 - 1e-6; y++) set.add(`${x},${y}`); };
    for (const p of planta) marcar(ocupado, p.posicion.x / 1000 - p.ancho / 2, p.posicion.y / 1000 - p.alto / 2, p.posicion.x / 1000 + p.ancho / 2, p.posicion.y / 1000 + p.alto / 2);
    for (const [c, f] of j.solares ?? []) ocupado.add(`${c},${f}`);
    for (const [, x, y] of j.parcelas?.cuerpos ?? []) ocupado.add(cl(x as number, y as number));
    for (const r of [...j.trazado.calles, ...j.trazado.caminos]) marcar(calle, r.x, r.y, r.x + r.ancho, r.y + r.alto);
    for (const r of recintos) for (const c of r.celdas) ocupado.add(cl(c.x, c.y));
    for (const [x, y] of arboles) ocupado.add(cl(x, y));
    for (const [x0, y0, x1, y1] of vallas) ocupado.add(cl((x0 + x1) / 2, (y0 + y1) / 2));
    for (const q of complejos) ocupado.add(cl(...q.c)); // el suministro, despejado: el camino llega a la entrada
    if (mina) {
      // la de mina: los caminos no suben a la roca ni a la explanada; los muros de roca no se cruzan; y lo de la mina, cada cosa con el choque
      // de lo que se ve (en ul, a lo largo de su giro): las bocaminas (la entrada, hacia la explanada) con un carro al lado, los montones de
      // escoria y mineral, y el horno con su leña
      const cantera = j.tipoExtractor === 'cantera';
      for (const [x0, y0, x1, y1] of relieve!.muros) cerca.push(tramo([x0, y0], [x1, y1]));
      for (const [x, y] of mina.suministros) afueras.push(en(x!, y!));
      const choque = (x: number, y: number, l: number, s: number, g: number) => casas.push({ ...en(x, y), ancho: l * k, fondo: s * k, giro: giro + g });
      mina.filas.forEach((fila, kk) => [...fila].forEach((ch, i) => {
        const c = i - mina.origen[0]!, f = kk - mina.origen[1]!, x = (c + 0.5) * T, y = (f + 0.5) * T, h = (n: number) => azar(5000 + i * 53 + kk * 7 + n);
        if ('#Meorh'.includes(ch)) ocupado.add(`${c},${f}`);
        if (ch === 'M') {
          const d = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).find(([a, b]) => 'eo'.includes(letra(c + a, f + b)));
          if (!d) return;
          const g = Math.atan2(d[1], d[0]), bx = x + d[0] * 2.05, by = y + d[1] * 2.05;
          // en la cantera, el frente de corte: tres bancos de piedra recién sacada contra la pared, de 1,4 ul de fondo
          if (cantera) {
            cuerpos.push(['frente', x + d[0] * 1.6, y + d[1] * 1.6, 3, 3, g]); // ya en la explanada, a su altura
            choque(x + d[0] * 2.2, y + d[1] * 2.2, 1.4, 2.8, g);
          } else {
            cuerpos.push(['bocamina', bx, by, 3, 3, g]);
            choque(bx - d[0] * 0.1, by - d[1] * 0.1, 2.3, 2.5, g);
          }
          // y su carro, a un lado, arrimado a la roca, si ahí hay explanada
          for (const s of [1, -1]) {
            const cx = bx - d[1] * s * 2.1 - d[0] * 0.5, cy = by + d[0] * s * 2.1 - d[1] * 0.5;
            if (!'eo'.includes(letra(Math.floor(cx / T), Math.floor(cy / T)))) continue;
            cuerpos.push(['carro', cx, cy, 1, 0.5, g + Math.PI / 2]);
            choque(cx, cy, 1, 0.5, g + Math.PI / 2);
            break;
          }
        } else if (ch === 'o') {
          const g = h(1) * 2 * Math.PI, cg = Math.cos(g), sg = Math.sin(g);
          if (cantera) {
            // los sillares apilados y la rastra con su bloque
            cuerpos.push(['sillares', x, y, 3, 3, g]);
            for (const [a, b, l, s] of [[-0.45, -0.3, 1.5, 0.75], [0.75, 0.5, 0.8, 0.5]] as const) choque(x + a * cg - b * sg, y + a * sg + b * cg, l, s, g);
          } else {
            cuerpos.push(['montones', x, y, 3, 3, g]);
            for (const [a, b, dm] of [[-0.6, -0.4, 1.3], [0.1, -0.9, 0.7], [0.75, 0.45, 0.9]] as const) choque(x + a * cg - b * sg, y + a * sg + b * cg, dm * 0.8, dm * 0.8, g);
          }
        } else if (ch === 'h') {
          cuerpos.push(['horno', x, y, 2, 2, 0]);
          choque(x, y, 1.2, 1.2, 0);
          choque(x, y + 0.95, 0.9, 0.5, 0);
        }
      }));
    }
    /** El camino de `desde` a la meta más a mano; devuelve la celda de la meta y la del camino que llega a ella. */
    const camino = (desde: [number, number], metas: Set<string>): [string, string] | null => {
      const [c0, f0] = cl(...desde).split(',').map(Number) as [number, number], DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
      const coste = new Map<string, number>(), antes = new Map<string, string>(), cubos: string[][] = [];
      const meter = (e: string, v: number) => { if ((coste.get(e) ?? Infinity) <= v) return false; coste.set(e, v); (cubos[v] ??= []).push(e); return true; };
      for (let d = 0; d < 4; d++) meter(`${c0},${f0},${d}`, 0);
      for (let v = 0; v < cubos.length; v++) for (const e of cubos[v] ?? []) {
        if (coste.get(e) !== v) continue;
        const [c, f, d] = e.split(',').map(Number) as [number, number, number];
        if (metas.has(`${c},${f}`) && v > 0) {
          for (let x: string | undefined = e; x; x = antes.get(x)) { const [xc, xf] = x.split(','); if (!metas.has(`${xc},${xf}`)) { caminos.push({ x: Number(xc) * T, y: Number(xf) * T, ancho: T, alto: T }); calle.add(`${xc},${xf}`); } }
          const previa = antes.get(e)?.split(',');
          return [`${c},${f}`, previa ? `${previa[0]},${previa[1]}` : `${c},${f}`];
        }
        for (let nd = 0; nd < 4; nd++) {
          const nc = c + DIR[nd]![0], nf = f + DIR[nd]![1], k2 = `${nc},${nf}`;
          if (Math.abs(nc) > 30 || Math.abs(nf) > 30 || (ocupado.has(k2) && !metas.has(k2))) continue;
          const ne = `${nc},${nf},${nd}`;
          // pegado a otro camino o calle (sin ser la meta) cuesta más: si no, van dos en paralelo y la calzada los junta en una explanada
          const pegado = !metas.has(k2) && DIR.some(([dc, df]) => calle.has(`${nc + dc},${nf + df}`));
          if (meter(ne, v + 1 + (nd === d ? 0 : 4) + (pegado ? 3 : 0))) antes.set(ne, e);
        }
      }
      return null;
    };
    // de la puerta de cada campamento a la calle más a mano; después, de cada complejo a la aldea y a esos caminos
    const bocas: { l: Lado | null; boca: string; fuera: string }[] = [];
    for (const l of ['atacante', 'defensor'] as const) {
      const [cx, cy] = aPlano(campamentos[l].centro), { enX, s } = fuera(l);
      const r = camino(enX ? [cx - s * 3 * T, cy] : [cx, cy - s * 3 * T], new Set(calle));
      if (r) bocas.push({ l, boca: r[0], fuera: r[1] });
    }
    const deLaAldea = new Set([...j.trazado.calles].flatMap((r) => { const q = new Set<string>(); marcar(q, r.x, r.y, r.x + r.ancho, r.y + r.alto); return [...q]; }));
    // la bandera de cada campamento, delante de su puerta y a un lado del camino que sale de ella: a 2 celdas del muro y 2 de través. En la
    // de mina, con su círculo entero fuera de la roca y de la explanada (si no cabe a ningún lado, sobre el camino)
    const R = spawns.radio / k + 1;
    const libre = ([x, y]: [number, number]) => !relieve || [0.5, 1].every((f) => Array.from({ length: 12 }, (_, a) => (a * Math.PI) / 6).every((a) => relieve.clase(x + Math.cos(a) * R * f, y + Math.sin(a) * R * f) === 0));
    for (const l of ['atacante', 'defensor'] as const) {
      const [cx, cy] = aPlano(campamentos[l].centro), { enX, s } = fuera(l);
      const sitios = [1, -1, 0].map((t): [number, number] => (enX ? [cx - s * 4.5 * T, cy + t * 2 * T] : [cx + t * 2 * T, cy - s * 4.5 * T]));
      frentes[l] = en(...(sitios.find((q) => !calle.has(cl(...q)) && libre(q)) ?? sitios.find(libre) ?? sitios[0]!));
    }
    for (const q of complejos) {
      // el ramal se junta con el camino de un campamento ya en el campo, fuera de la aldea: si no, hace un bucle pegado a ella
      const deFuera = new Set([...calle].filter((x) => { const [c, f] = x.split(',').map(Number) as [number, number]; return !deLaAldea.has(x) && Math.hypot((c + 0.5) * T, (f + 0.5) * T) > j.trazado.radioUl; }));
      const r = camino(q.entrada, deLaAldea);
      if (r) bocas.push({ l: null, boca: r[0], fuera: r[1] });
      camino(q.entrada, deFuera);
    }

    // la aldea en sí: parcelas o manzanas, y entradas con cosas de aldea (cercas de huerto, leña, carros, almiares)
    const n = (key: string) => key.split(',').map(Number) as [number, number], DIR4 = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
    const poner = (que: string, x: number, y: number, giroA: number, largo: number, ancho: number, desplaza = 0) => {
      atrezo.push([que, x, y, giroA]);
      casas.push({ ...en(x + Math.cos(giroA) * desplaza, y + Math.sin(giroA) * desplaza), ancho: largo * k, fondo: ancho * k, giro: giro + giroA });
    };
    // 1. con parcelas (niveles 2 y 3): lo de cada parcela, con su choque; las cercas de huerto que dan al campo, a trozos. Sin ellas (nivel 1),
    // manzanas: cada solar de casa se cierra con cerca de huerto por los lados que dan al campo abierto, a un campo o al corral (no a las
    // calles ni a los caminos); detrás de algunas cercas, un almiar (cobertura)
    const casa = new Set<string>(), nucleo = new Set<string>();
    for (const [que, x, y, l, s, g] of (j.parcelas?.cuerpos ?? []) as [string, number, number, number, number, number][]) {
      cuerpos.push([que, x, y, l, s, g]);
      casas.push({ ...en(x, y), ancho: l * k, fondo: s * k, giro: giro + g });
    }
    for (const [x0, y0, x1, y1] of (j.parcelas?.cercas ?? []) as [number, number, number, number][]) { vallas.push([x0, y0, x1, y1]); cerca.push(tramo([x0, y0], [x1, y1])); }
    if (!j.parcelas) for (const p of j.planta) {
      const x0 = p.posicion.x / 1000 - p.ancho / 2, y0 = p.posicion.y / 1000 - p.alto / 2;
      if (p.tipo === 'vivienda' || p.tipo === 'almacen') marcar(casa, x0, y0, x0 + p.ancho, y0 + p.alto);
      else if (p.id === centroId) marcar(nucleo, x0, y0, x0 + p.ancho, y0 + p.alto);
    }
    if (!j.parcelas) for (const q of casa) {
      const [c, f] = n(q);
      DIR4.forEach(([dc, df], lado) => {
        const v = `${c + dc},${f + df}`;
        if (casa.has(v) || calle.has(v) || nucleo.has(v)) return;
        const x0 = dc === 1 ? (c + 1) * T : c * T, y0 = df === 1 ? (f + 1) * T : f * T, x1 = dc === 0 ? x0 + T : x0, y1 = df === 0 ? y0 + T : y0;
        vallas.push([x0, y0, x1, y1]);
        cerca.push(tramo([x0, y0], [x1, y1]));
        if (!ocupado.has(v) && azar(700 + c * 31 + f * 7 + lado) < 0.3) poner('almiar', (x0 + x1) / 2 + dc * 1.2, (y0 + y1) / 2 + df * 1.2, 0, 0.9, 0.9);
      });
    }
    // 2. entradas: a los lados de la boca de calle por la que llega el camino directo de cada campamento, un carro y un montón de leña, de
    // estorbo y cobertura; la calle no baja del frente de una escuadra (Víctor, 2026-12-21). En el nivel 2, nada
    for (const b of bocas) {
      if (b.l === null || !bocas.some((o) => o.l === null && o.boca !== b.boca) || j.parcelas?.sinBarricadas) continue;
      const [c, f] = n(b.boca), [oc, of] = n(b.fuera), dx = oc - c, dy = of - f, ax = -dy, ay = dx, x = (c + 0.5) * T, y = (f + 0.5) * T, ga = Math.atan2(ay, ax);
      poner('carro', x - ax * 2.2, y - ay * 2.2, ga, 1.3, 0.6, 0.28);
      poner('lena', x + ax * 2.1, y + ay * 2.1, ga, 1.2, 0.6);
    }
  }

  for (const p of planta) {
    const x = p.posicion.x / 1000, y = p.posicion.y / 1000;
    if (p.tipo === 'granja') {
      // la cerca de la maqueta (`modelos.ts`, `granja`): el campo menos 0,3 ul; en la del centro, solo las esquinas
      const a = x - (p.ancho - 0.3) / 2, b = x + (p.ancho - 0.3) / 2, c = y - (p.alto - 0.3) / 2, d = y + (p.alto - 0.3) / 2, h = T / 2;
      if (p.id === centroId) {
        for (const [sx, sy] of [[a, c], [b, c], [a, d], [b, d]] as const) cerca.push(tramo([sx, sy], [sx === a ? x - h : x + h, sy]), tramo([sx, sy], [sx, sy === c ? y - h : y + h]));
      }
    } else if (p.tipo === 'corral') {
      // el cercado redondo de la maqueta (`corral`), cerrado en 24 tramos (no se aparta de su círculo más de 0,2 m): su portillo de 0,4 ul
      // (1,8 m) es más estrecho que los 3 m que abre la rejilla de 1 m, así que no se entra. Antes era su caja, y sus esquinas, fuera del
      // círculo, paraban a los hombres en la hierba de al lado
      const r = (Math.min(p.ancho, p.alto) - 0.3) / 2, punta = (i: number): [number, number] => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)];
      for (let i = 0; i < 24; i++) cerca.push(tramo(punta(i), punta(i + 1)));
    }
  }

  const escena: EscenaPueblo = {
    puebloId: j.id, tipo: j.tipoExtractor, nivelMadre: pueblo.nivel, unidadesPorCelda: T, radio: j.trazado.radioUl,
    edificios: planta.map((p) => ({ edificioId: p.id, tipo: p.tipo, posicion: { x: p.posicion.x / 1000, y: p.posicion.y / 1000 }, ancho: p.ancho, alto: p.alto })),
    calles: j.trazado.calles, caminos, cultivo: cultivoDe(pueblo),
  };
  // casas, almacén y la choza de la granja del centro: lo que se levanta de su maqueta (`modelos.ts`), no su solar entero (Víctor, 2026-12-21: el suelo de alrededor chocaba). Las
  // piezas de suelo de 0,6 ul de alto o más y de 1 ul² de planta o más (ni leña, ni almiar, ni vallas, ni tejados): las cajas, como cajas; las
  // redondas (la choza), un polígono de 16 tramos
  for (const e of puebloEnVista(escena, { instante: 0 })!.edificios) {
    // la cerca de los campos, a trozos, con los tramos de su dibujo
    if (e.tipo === 'granja' && e.id !== centroId) {
      const cx = e.x + e.ancho / 2, cy = e.y + e.alto / 2;
      for (const [u0, v0, u1, v1] of trozosDeCerca(e.ancho - 0.3, e.alto - 0.3, (k) => hash3(e.semilla, k, 3))) cerca.push(tramo([cx + u0, cy + v0], [cx + u1, cy + v1]));
    }
    if (!['vivienda', 'almacen', 'granero', 'lenera'].includes(e.tipo) && e.id !== centroId) continue;
    // la del centro, de trigo y abierta, como la pinta la batalla (`vistaCampo.ts`)
    if (e.id === centroId) { e.abierta = T; e.cultivo = undefined; }
    const m = new Piezas();
    montarEdificio(m, e);
    for (const q of m.lista) {
      if (q.y > 0.05 || q.alto < 0.6 || q.ancho * q.fondo < 1) continue;
      if (q.forma === 'cilindro') {
        const r = q.ancho / 2, punta = (i: number): [number, number] => [q.x + r * Math.cos((i * Math.PI) / 8), q.z + r * Math.sin((i * Math.PI) / 8)];
        for (let i = 0; i < 16; i++) cerca.push(tramo(punta(i), punta(i + 1)));
      } else casas.push({ ...en(q.x, q.z), ancho: q.ancho * k, fondo: q.fondo * k, giro: giro + q.giro });
    }
  }

  return {
    aldea: true, nivel: pueblo.nivel, recurso: pueblo.recurso, cultivo: cultivoDe(pueblo), centro, casas, cerca, campos: [], extraccion: null, campamentos,
    banderas: { atacante: { ...(frentes.atacante ?? spawns.atacante) }, defensor: { ...(frentes.defensor ?? spawns.defensor) }, centro },
    suministros: { atacante: campamentos.atacante.centro, defensor: campamentos.defensor.centro },
    ...(afueras.length ? { afueras } : {}),
    planta: { escena, recintos, centroId, centro, giro, metrosPorUl: k, arboles, vallas, atrezo, cuerpos, ...(relieve ? { relieve, mina: j.tipoExtractor } : {}) },
  };
}
