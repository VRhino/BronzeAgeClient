// La aldea de mina de una batalla de pueblo (Víctor, 2026-12-21: el trazado A del plano de minerales, `pruebas/planos-aldea/minas.py`): la
// aldea al pie de una cresta de roca que se mete entre los dos campamentos, que llegan en L; la mina, en una explanada alta al pie de la roca,
// con una rampa del ancho de una calle desde cada lado. Aquí, lo que no es de la aldea de siempre (`aldea.ts`): el mapa de cada nivel, el
// relieve (la altura de cada sitio y los muros de roca, que no se cruzan) y dónde va en el campo, que lo dan las placas de los dos bandos.
import type { PuebloEnBatalla } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { TipoEstructuraOcupable } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D } from '../../ciudad3d/config';
import type { RelieveDeAldea } from '../../ciudad3d/estado';
import type { P, Spawns } from './generador';
import minaA1 from './mina-a-1.json';
import minaA2 from './mina-a-2.json';
import minaA3 from './mina-a-3.json';
import minaB1 from './mina-b-1.json';
import minaB2 from './mina-b-2.json';
import minaB3 from './mina-b-3.json';
import canteraA1 from './cantera-a-1.json';
import canteraA2 from './cantera-a-2.json';
import canteraA3 from './cantera-a-3.json';
import canteraB1 from './cantera-b-1.json';
import canteraB2 from './cantera-b-2.json';
import canteraB3 from './cantera-b-3.json';
import { RECURSO_DE_EXTRACTOR } from '../../motor/proyeccion';
import { hashTexto } from '../../ciudad3d/estado';

/** El mapa de una aldea de mina, de `minas.py --escena`: una letra por celda de 3 ul (la columna 0 es la celda −origen[0] y la fila 0 la
 * −origen[1]; la X, en las celdas −1 y 0). Las de la aldea, como en `aldea.ts`; las del relieve: #, roca; M, roca con una bocamina; e,
 * explanada; o, explanada con montones de escoria y mineral; r, rampa (su altura, en `rampas`); h, horno; T, árboles. */
export interface MapaDeMina {
  origen: number[];
  filas: string[];
  rampas: number[][];
  /** La celda de la bandera de cada campamento: ahí van las placas. */
  banderas: { atacante: number[]; defensor: number[] };
  /** Los suministros neutrales, en ul. */
  suministros: number[][];
  cuerpos: (string | number)[][];
  cercas: number[][];
}

/** Las minas de cada recurso (`RECURSO_DE_EXTRACTOR` del motor, al revés): el tipo de su boca en la vista de la aldea. La cantera, con los mismos
 * trazados: frentes de corte a bancos en lugar de bocaminas, y sillares en lugar de escoria (Víctor, 2026-12-21). */
export const MINAS: Record<string, string> = Object.fromEntries(Object.entries(RECURSO_DE_EXTRACTOR).map(([tipo, recurso]) => [recurso, tipo]));

const esMina = (p: PuebloEnBatalla) => p.tipo === TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR && !!MINAS[p.recurso];

/** El trazado de la mina del pueblo `id` (Víctor, 2026-12-21: la A o la B2, al azar de cada mina): de su id, así el servidor, el campo y la
 * visita sacan el mismo. */
export const trazadoDeMina = (id: string): 'a' | 'b' => (hashTexto(id, 31) < 0.5 ? 'a' : 'b');

/** El mapa de la aldea de mina del pueblo `id`, o null si no lo es. */
export function mapaDeMina(p: PuebloEnBatalla, id: string): MapaDeMina | null {
  if (!esMina(p)) return null;
  const b = trazadoDeMina(id) === 'b', cantera = p.recurso === 'piedra';
  const mapas = cantera ? (b ? [canteraB1, canteraB2, canteraB3] : [canteraA1, canteraA2, canteraA3]) : b ? [minaB1, minaB2, minaB3] : [minaA1, minaA2, minaA3];
  return (mapas as MapaDeMina[])[p.nivel - 1] ?? null;
}

const T = 3;
/** La altura (ul) de la roca y de la explanada. */
const ROCA = 6, EXPLANADA = 2;
/** El desnivel (ul) entre dos celdas vecinas a partir del cual no se pasa: entre ellas, un muro de roca. */
const SALTO = 1.05;

/** El relieve de la aldea de mina: su altura en cada sitio (ul, con la roca y la explanada, y las rampas de corrido), su clase y los muros. */
export function relieveDe(m: MapaDeMina): RelieveDeAldea & { muros: [number, number, number, number][] } {
  const [oc, of] = m.origen as [number, number], nc = m.filas[0]!.length, nf = m.filas.length;
  const letra = (c: number, f: number) => m.filas[f + of]?.[c + oc] ?? '.';
  const rampa = new Map(m.rampas.map(([c, f, h]) => [`${c},${f}`, h!]));
  const clase = (c: number, f: number) => { const l = letra(c, f); return l === '#' || l === 'M' ? 3 : l === 'e' || l === 'o' ? 1 : l === 'r' ? 2 : 0; };
  const alto = (c: number, f: number) => { const k = clase(c, f); return k === 3 ? ROCA : k === 1 ? EXPLANADA : k === 2 ? rampa.get(`${c},${f}`) ?? 0 : 0; };
  const celda = (u: number, v: number): [number, number] => [Math.floor(u / T), Math.floor(v / T)];
  const altura = (u: number, v: number) => {
    const [c, f] = celda(u, v), k = clase(c, f);
    if (k === 2) {
      // la rampa, de corrido y sin escalón: entre los bordes que dan a las vecinas por las que se pasa (sin muro), cada uno a la altura de su
      // vecina (o la media, si es rampa), pesados por lo cerca que esté; recta, sube a lo largo; en el codo, dobla
      const x = u / T - c, y = v / T - f, h0 = alto(c, f);
      let suma = 0, peso = 0;
      for (const [a, b, d] of [[-1, 0, x], [1, 0, 1 - x], [0, -1, y], [0, 1, 1 - y]] as const) {
        const k2 = clase(c + a, f + b), h = alto(c + a, f + b);
        if (Math.abs(h - h0) > SALTO) continue;
        const w = 1 / Math.max(d, 1e-3);
        suma += w * (k2 === 2 ? (h + h0) / 2 : h); peso += w;
      }
      return peso ? suma / peso : h0;
    }
    // la roca, con algo de lomo y de picos
    if (k === 3) return ROCA + 0.25 * Math.sin(u * 0.31 + v * 0.23) + 0.6 * Math.max(0, Math.sin(u * 0.07 - v * 0.05));
    return alto(c, f);
  };
  // los muros: los lados de celda con más desnivel que `SALTO` (fuera del mapa, el llano), seguidos en un tramo
  const muros: [number, number, number, number][] = [];
  const salto = (c: number, f: number, c2: number, f2: number) => Math.abs(alto(c, f) - alto(c2, f2)) > SALTO;
  for (let c = -oc - 1; c < nc - oc; c++) {
    for (let f = -of - 1, desde: number | null = null; f <= nf - of; f++) {
      const hay = f < nf - of && salto(c, f, c + 1, f);
      if (hay && desde === null) desde = f;
      if (!hay && desde !== null) { muros.push([(c + 1) * T, desde * T, (c + 1) * T, f * T]); desde = null; }
    }
  }
  for (let f = -of - 1; f < nf - of; f++) {
    for (let c = -oc - 1, desde: number | null = null; c <= nc - oc; c++) {
      const hay = c < nc - oc && salto(c, f, c, f + 1);
      if (hay && desde === null) desde = c;
      if (!hay && desde !== null) { muros.push([desde * T, (f + 1) * T, c * T, (f + 1) * T]); desde = null; }
    }
  }
  const relieve = m.filas.flatMap((fila, k) => [...fila].map((_, i) => [i - oc, k - of] as const)).filter(([c, f]) => clase(c, f) > 0);
  const caja: [number, number, number, number] = [
    Math.min(...relieve.map(([c]) => c)) * T, Math.min(...relieve.map(([, f]) => f)) * T, (Math.max(...relieve.map(([c]) => c)) + 1) * T, (Math.max(...relieve.map(([, f]) => f)) + 1) * T,
  ];
  return { altura, clase: (u, v) => clase(...celda(u, v)), caja, muros };
}

/** Dónde va la aldea de mina en el campo: la bandera de cada campamento del mapa, en la placa de su bando. El centro (m del campo) es el de la
 * X y `u` (unitario), hacia donde va el eje x del mapa; a `CIUDAD3D.metrosPorUl` m por ul. */
export function colocarMina(m: MapaDeMina, spawns: Spawns): { centro: P; u: P } {
  const k = CIUDAD3D.metrosPorUl, en = (q: number[]): P => ({ x: (q[0]! + 0.5) * T, y: (q[1]! + 0.5) * T });
  const a = en(m.banderas.atacante), d = en(m.banderas.defensor), A = spawns.atacante, D = spawns.defensor;
  const giro = Math.atan2(A.y - D.y, A.x - D.x) - Math.atan2(a.y - d.y, a.x - d.x), u = { x: Math.cos(giro), y: Math.sin(giro) };
  const mx = (a.x + d.x) / 2, my = (a.y + d.y) / 2;
  return { u, centro: { x: (A.x + D.x) / 2 - (mx * u.x - my * u.y) * k, y: (A.y + D.y) / 2 - (mx * u.y + my * u.x) * k } };
}

/** A qué distancia del centro del campo van las placas en una aldea de mina (m): la mitad de la que hay entre las banderas de su mapa. */
export function distanciaDeMina(m: MapaDeMina): number {
  const [a, d] = [m.banderas.atacante, m.banderas.defensor];
  return (Math.hypot(a[0]! - d[0]!, a[1]! - d[1]!) * T * CIUDAD3D.metrosPorUl) / 2;
}
