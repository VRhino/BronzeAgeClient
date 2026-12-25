// El plano de una avanzada: la atalaya (etapa 1, de `pruebas/planos-aldea/avanzadas.py --escena`), el fuerte v2 (2) y la ciudadela (3, los dos
// de `avanzadas2.py --escena`); la batalla y la visita (docs/Mundo_3D.md).
import type { BattleTicket } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D, COLOR, TOPE_SUBIDA } from '../../ciudad3d/config';
import { mezclar } from '../../ciudad3d/piezas';
import type { EpocaDePlaza, RelieveDeAldea } from '../../ciudad3d/estado';
import type { Sigilo } from '../../tiposDominio';
import { aplanarEn } from './aldea';
import type { Campo, P, Spawns } from './generador';
import type { Caja, Trazado } from './pueblo';
import type { SitioDeTorre } from '../../../servidor-batalla/torres';
import atalaya from './atalaya-v1.json';
import fuerte from './fuerte-v2.json';
import ciudadela from './ciudadela-v2.json';

type XY = number[];
/** El JSON de un plano, en metros del plano (docs/Mundo_3D.md, «El fuerte v2»). */
export interface DatosDeFuerte {
  suelo: { x0: number; y0: number; paso: number; alturas: string[]; dentro: string[]; calle: string[]; manzana: string[]; roca: string[]; agua?: string[] };
  piezas: [string, number, number, number, number, number, number, number][];
  pretiles: [number, number, number, number, number, number][];
  cercas: [number, number, number, number][];
  edificios: [string, number, number, number, number, number, number][];
  cobertura: [string, number, number, number, number][];
  empalizada: [number, number, number, number][];
  puertas: [string, number, number, number, number][];
  banderas: { x: XY; base: XY; atacante: XY; a?: XY; b?: XY };
  suministros: { atacante: XY; alta: XY; oeste: XY; este: XY };
  placas: { atacante: XY; defensor: XY };
  sitios: { atacante: XY[]; defensor: XY[] };
  /** Los sitios para arrimar una torre de asedio: su punto en el muro y la normal hacia fuera. */
  asedio?: [number, number, number, number][];
}
export type Etapa = 1 | 2 | 3;
/** Por etapa: su plano y lo que hay que allanar del campo bajo él (m desde su origen). */
const PLANOS = { 1: [atalaya, 300], 2: [fuerte, 250], 3: [ciudadela, 480] } as unknown as Record<Etapa, [DatosDeFuerte, number]>;
export const planoDe = (etapa: Etapa): DatosDeFuerte => PLANOS[etapa][0];
export const FUERTE = planoDe(2);

const k = CIUDAD3D.metrosPorUl, DENTRO = mezclar(COLOR.roca, COLOR.tierra, 0.5);

/** La etapa de la avanzada que se asalta, si la batalla es de una con plano. */
export function etapaDePlano(t: BattleTicket): Etapa | undefined {
  const c = t.contextoEstrategico?.tipo;
  return c?.case === 'avanzada' && c.value.etapa >= 1 && c.value.etapa <= 3 ? (c.value.etapa as Etapa) : undefined;
}
/** ¿Es la batalla del asalto a un fuerte? */
export const esFuerte = (t: BattleTicket): boolean => etapaDePlano(t) === 2;

/** A qué distancia del centro del campo van las placas (m): la mitad de la que hay entre las del plano. */
export function distanciaDePlano(etapa: Etapa): number {
  const { atacante: a, defensor: d } = PLANOS[etapa][0].placas;
  return Math.hypot(a[0]! - d[0]!, a[1]! - d[1]!) / 2;
}

const ROCA = 8, CORRAL = 0x8a7a4c;
/** Cuánto sigue el río más allá del plano (m), por cada cabo: hasta el borde del campo jugable de la ciudadela, y en la visita hasta perderse. */
const LARGO_RIO = 600;
const suave = (x: number) => Math.min(1, Math.max(0, (x - 0.3) / 0.4));

export type RelieveDeFuerte = RelieveDeAldea & { dentro(u: number, v: number): number };
/** El relieve de un plano, en ul desde su origen. Clases: 0 fuera, 1 dentro, 2 calle o camino, 3 roca o agua (no se pisan), 4 manzana. */
function hacerRelieve(plano: DatosDeFuerte): RelieveDeFuerte {
  const { x0, y0, paso, alturas, dentro, calle, manzana, roca, agua } = plano.suelo, nx = alturas[0]!.length, ny = alturas.length;
  const muestra = (filas: string[], escala: number) => (i: number, j: number) => (filas[Math.min(ny - 1, Math.max(0, j))]!.charCodeAt(Math.min(nx - 1, Math.max(0, i))) - 48) * escala;
  const [h, d, c, m, r] = [muestra(alturas, 0.2), muestra(dentro, 1), muestra(calle, 1 / 40), muestra(manzana, 1 / 40), muestra(roca, 1 / 40)];
  const w = agua ? muestra(agua, 1 / 40) : () => 0;
  const bilineal = (f: (i: number, j: number) => number, u: number, v: number) => {
    const x = Math.min(nx - 1, Math.max(0, (u * k - x0) / paso)), y = Math.min(ny - 1, Math.max(0, (v * k - y0) / paso)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b;
  };
  const fuera = (u: number, v: number) => { const x = (u * k - x0) / paso, y = (v * k - y0) / paso; return x < 0 || y < 0 || x > nx - 1 || y > ny - 1; };
  // el río sigue por sus dos cabos, `LARGO_RIO` m más allá del plano, con el ancho y el rumbo de sus últimas 20 filas
  const fila = (j: number) => { const i = [...agua![j]!].flatMap((q, i) => (q.charCodeAt(0) - 48 > 20 ? [i] : [])); return i.length ? { c: (i[0]! + i.at(-1)!) / 2, medio: (i.at(-1)! - i[0]! + 1) / 2 } : null; };
  const filas = agua ? agua.map((_, j) => j).filter((j) => fila(j)) : [];
  const cabo = (j: number, dentro: number) => { const a = fila(j)!, b = fila(j + dentro)!; return { j, c: a.c, medio: a.medio, rumbo: (a.c - b.c) / -dentro }; };
  const cabos = filas.length ? [cabo(filas[0]!, 20), cabo(filas.at(-1)!, -20)] as const : null, largo = LARGO_RIO / paso;
  const rio = (u: number, v: number) => {
    const x = (u * k - x0) / paso, y = (v * k - y0) / paso, e = cabos && (y < cabos[0].j ? cabos[0] : y > cabos[1].j ? cabos[1] : null);
    if (!e) return fuera(u, v) ? 0 : bilineal(w, u, v);
    return Math.abs(y - e.j) > largo ? 0 : Math.min(1, Math.max(0, 0.5 + (e.medio - Math.abs(x - e.c - e.rumbo * (y - e.j))) / 2));
  };
  return {
    altura(u, v) {
      if (fuera(u, v)) return (0.2 * suave(rio(u, v))) / k;
      const rr = suave(bilineal(r, u, v));
      return (bilineal(h, u, v) + 0.2 * suave(rio(u, v)) + rr * (ROCA + 0.6 * Math.sin(u * 0.9 + v * 0.7) + 1.5 * Math.max(0, Math.sin(u * 0.3 - v * 0.2)))) / k;
    },
    clase(u, v) {
      if (fuera(u, v)) return rio(u, v) > 0.5 ? 3 : 0;
      return bilineal(r, u, v) > 0.5 || rio(u, v) > 0.5 ? 3 : bilineal(c, u, v) > 0.5 ? 2 : bilineal(m, u, v) > 0.5 ? 4 : bilineal(d, u, v) > 0.5 ? 1 : 0;
    },
    tinte(u, v) {
      if (fuera(u, v)) return [COLOR.agua, suave(rio(u, v))];
      const de = bilineal(d, u, v), cc = suave(bilineal(c, u, v)), mm = suave(bilineal(m, u, v)), rr = suave(bilineal(r, u, v));
      const ww = suave(rio(u, v));
      const color = mezclar(mezclar(mezclar(mezclar(DENTRO, CORRAL, mm), COLOR.tierra, cc), COLOR.roca, rr), COLOR.agua, ww);
      return [color, Math.max(de, cc, rr, ww)];
    },
    dentro: (u, v) => (fuera(u, v) ? 0 : bilineal(d, u, v)),
    caja: [x0 / k, (y0 - (cabos ? LARGO_RIO : 0)) / k, (x0 + paso * (nx - 1)) / k, (y0 + paso * (ny - 1) + (cabos ? LARGO_RIO : 0)) / k],
  };
}
const RELIEVES: Partial<Record<Etapa, RelieveDeFuerte>> = {};
export const relieveDePlano = (etapa: Etapa): RelieveDeFuerte => (RELIEVES[etapa] ??= { ...hacerRelieve(PLANOS[etapa][0]), ladera: COLOR.cesped });
export const RELIEVE_FUERTE = relieveDePlano(2);

/** Dónde va el plano en el campo: la placa de cada bando del plano, en la del ticket. El origen del plano, en `centro` (m del campo), girado `giro`. */
export function colocarFuerte(spawns: Spawns, etapa: Etapa = 2): { centro: P; giro: number } {
  const { atacante: a, defensor: d } = PLANOS[etapa][0].placas, A = spawns.atacante, D = spawns.defensor;
  const giro = Math.atan2(A.y - D.y, A.x - D.x) - Math.atan2(a[1]! - d[1]!, a[0]! - d[0]!), c = Math.cos(giro), s = Math.sin(giro);
  const mx = (a[0]! + d[0]!) / 2, my = (a[1]! + d[1]!) / 2;
  return { giro, centro: { x: (A.x + D.x) / 2 - (mx * c - my * s), y: (A.y + D.y) / 2 - (mx * s + my * c) } };
}

/** El campo, llano bajo el plano y, encima, su cerro. */
export function alzarFuerte(c: Campo, etapa: Etapa = 2): void {
  if (!c.spawns) return;
  const relieve = relieveDePlano(etapa), { centro, giro } = colocarFuerte(c.spawns, etapa), cos = Math.cos(giro), sin = Math.sin(giro), n = c.nAlturas;
  aplanarEn(c, centro, PLANOS[etapa][1]);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
    const dx = (-c.lado / 2 + i * c.pasoAlturas - centro.x) / k, dy = (-c.lado / 2 + j * c.pasoAlturas - centro.y) / k;
    c.alturas[q] = c.alturas[q]! + relieve.altura(dx * cos + dy * sin, -dx * sin + dy * cos) * k;
  }
}

/** El choque (m) de lo de fuera: piedras, restos, carros, máquinas y escalas tiradas. */
const COBERTURA: Record<string, [number, number]> = { piedra: [4.4, 3.2], resto: [10, 2], carro: [6, 3], maquina: [10, 6], escalas: [10, 2.4], arbol: [2, 2] };

/** El trazado de la batalla de un plano: lo que no se pisa, las banderas, los suministros y los campamentos (docs/Mundo_3D.md, «El fuerte v2»). */
export function trazadoDeFuerte(spawns: Spawns, etapa: Etapa = 2, epoca?: EpocaDePlaza, sigilo?: Sigilo): Trazado {
  const FUERTE = PLANOS[etapa][0], { centro, giro } = colocarFuerte(spawns, etapa), c = Math.cos(giro), s = Math.sin(giro);
  const en = (q: XY): P => ({ x: centro.x + q[0]! * c - q[1]! * s, y: centro.y + q[0]! * s + q[1]! * c });
  const caja = (x: number, y: number, ancho: number, fondo: number, a: number): Caja => ({ ...en([x, y]), ancho, fondo, giro: a + giro });
  const casas: Caja[] = [];
  for (const [t, x, y, l, f, a] of FUERTE.piezas) {
    if (t === 'torreon') for (const lado of [-1, 1]) casas.push(caja(x + Math.cos(a) * lado * (l / 2 - 1.5), y + Math.sin(a) * lado * (l / 2 - 1.5), 3, f, a));
    // de la subida, solo lo de arriba: lo de abajo se pisa desde el suelo (`obraDeFuerte`)
    else if (t === 'subida') casas.push(caja(x + Math.cos(a) * (l / 2 - TOPE_SUBIDA / 2), y + Math.sin(a) * (l / 2 - TOPE_SUBIDA / 2), TOPE_SUBIDA, f, a));
    else if (t !== 'hoja') casas.push(caja(x, y, l, f, a));
  }
  for (const [, x, y, l, f, a] of FUERTE.edificios) casas.push(caja(x, y, l, f, a));
  for (const [t, x, y, a] of FUERTE.cobertura) casas.push(caja(x, y, ...COBERTURA[t]!, a));
  const [cx, cy] = FUERTE.banderas.atacante as [number, number], hacia = en([FUERTE.placas.atacante[0]! - cx, FUERTE.placas.atacante[1]! - cy]);
  const d = Math.hypot(hacia.x - centro.x, hacia.y - centro.y);
  // en la atalaya, también el campamento del defensor: cada tramo de empalizada, del que le queda más cerca
  const a = [cx, cy], base = FUERTE.banderas.base, lejos = (q: XY, [x0, y0, x1, y1]: number[]) => Math.hypot((x0! + x1!) / 2 - q[0]!, (y0! + y1!) / 2 - q[1]!);
  const tramos = (suyo: boolean) => FUERTE.empalizada.filter((q) => (lejos(a, q) <= lejos(base, q)) === suyo).map(([x0, y0, x1, y1]) => ({ a: en([x0, y0]), b: en([x1, y1]) }));
  const suyos = tramos(false);
  return {
    aldea: false, nivel: 2, recurso: '', cultivo: null, centro: en([0, 0]), casas, cerca: FUERTE.cercas.map(([x0, y0, x1, y1]) => ({ a: en([x0, y0]), b: en([x1, y1]) })), campos: [], extraccion: null,
    campamentos: {
      atacante: { centro: en([cx, cy]), eje: { x: -(hacia.x - centro.x) / d, y: -(hacia.y - centro.y) / d }, lado: 28, tramos: tramos(true) },
      defensor: { centro: en(base), eje: { x: 1, y: 0 }, lado: suyos.length ? 28 : 0, tramos: suyos },
    },
    banderas: { centro: en(FUERTE.banderas.x), atacante: en(FUERTE.banderas.atacante), defensor: en(FUERTE.banderas.base), otras: [FUERTE.banderas.a, FUERTE.banderas.b].flatMap((q) => (q ? [en(q)] : [])) },
    suministros: { atacante: en(FUERTE.suministros.atacante), defensor: en(FUERTE.suministros.alta) },
    afueras: [en(FUERTE.suministros.oeste), en(FUERTE.suministros.este)],
    fuerte: { etapa, centro, giro, metrosPorUl: k, relieve: relieveDePlano(etapa), epoca, sigilo },
  };
}

/** Lo de arriba del fuerte, en el campo (docs/Batallas_Por_Individuos.md, «El muro»): el paso del muro, los machones y los torreones (`fuera`,
 * si dan al campo: su +v, hacia fuera), y los torreones aparte; las torres; las subidas, de abajo arriba por su `giro`; y las puertas, su boca de `a` a `b` (`fuera`,
 * si da al campo). */
export function obraDeFuerte(spawns: Spawns, etapa: Etapa = 2): { muros: (Caja & { fuera: boolean })[]; torreones: Caja[]; torres: Caja[]; subidas: Caja[]; tope: number; puertas: { nombre: string; a: P; b: P; fuera: boolean }[]; asedio: SitioDeTorre[] } {
  const FUERTE = PLANOS[etapa][0], relieve = relieveDePlano(etapa), { centro, giro } = colocarFuerte(spawns, etapa), c = Math.cos(giro), s = Math.sin(giro);
  const en = (x: number, y: number): P => ({ x: centro.x + x * c - y * s, y: centro.y + x * s + y * c });
  const dentro = (x: number, y: number) => relieve.dentro(x / k, y / k) >= 0.5;
  const caja = (x: number, y: number, ancho: number, fondo: number, a: number): Caja => ({ ...en(x, y), ancho, fondo, giro: a + giro });
  const pieza = (t: string) => FUERTE.piezas.filter((p) => p[0] === t);
  return {
    torreones: pieza('torreon').map(([, x, y, l, f, a]) => caja(x, y, l, f, a)),
    muros: [...pieza('muro'), ...pieza('machon'), ...pieza('torreon')].map(([, x, y, l, f, a]) => ({ ...caja(x, y, l, f, a), fuera: !dentro(x - Math.sin(a) * (f / 2 + 6), y + Math.cos(a) * (f / 2 + 6)) })),
    torres: pieza('torre').map(([, x, y, l, f, a]) => caja(x, y, l, f, a)),
    subidas: pieza('subida').map(([, x, y, l, f, a]) => caja(x, y, l, f, a)),
    tope: TOPE_SUBIDA,
    puertas: FUERTE.puertas.map(([nombre, x0, y0, x1, y1]) => {
      const w = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / w, ny = (x1 - x0) / w, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      return { nombre, a: en(x0, y0), b: en(x1, y1), fuera: dentro(mx + nx * 15, my + ny * 15) !== dentro(mx - nx * 15, my - ny * 15) };
    }),
    // la cara de fuera, a medio fondo del trozo de muro más cercano
    asedio: (FUERTE.asedio ?? []).map(([x, y, nx, ny]) => {
      const m = pieza('muro').reduce((a, b) => (Math.hypot(b[1] - x, b[2] - y) < Math.hypot(a[1] - x, a[2] - y) ? b : a));
      return { ...en(x, y), nx: nx * c - ny * s, ny: nx * s + ny * c, cara: m[4] / 2 };
    }),
  };
}

/** Lo alto del fuerte `f` (colocado en el campo) en (x, y), en m sobre el origen de su plano: el paso de un muro, machón o torreón; en una
 * subida, el de su peldaño o el de su rellano; donde se pisan dos, el más alto, que es el que se ve (el machón, solo donde no llega otro); null si ahí no hay nada de eso. Para pintar a los que están arriba (docs/Batallas_Por_Individuos.md, «El muro»). */
export function arribaDelFuerte(f: { centro: P; giro: number; etapa?: Etapa }, x: number, y: number): number | null {
  const c = Math.cos(f.giro), s = Math.sin(f.giro), dx = x - f.centro.x, dy = y - f.centro.y, u = dx * c + dy * s, v = -dx * s + dy * c;
  let alto: number | null = null, esquina: number | null = null;
  for (const [t, px, py, l, fo, a, suelo, arriba] of PLANOS[f.etapa ?? 2][0].piezas) {
    if (t !== 'muro' && t !== 'machon' && t !== 'torreon' && t !== 'subida') continue;
    const ca = Math.cos(a), sa = Math.sin(a), lu = (u - px) * ca + (v - py) * sa, lv = -(u - px) * sa + (v - py) * ca;
    if (Math.abs(lu) > l / 2 || Math.abs(lv) > fo / 2) continue;
    if (t === 'machon') esquina = arriba;
    else alto = Math.max(alto ?? -Infinity, t === 'subida' ? suelo + (arriba - suelo) * Math.min(1, (lu + l / 2) / (l - TOPE_SUBIDA)) : arriba);
  }
  return alto ?? esquina;
}

/** Lo ocupado de un plano para nacer, cada metro: lo construido, las cercas, la roca y las manzanas; para el defensor que nace dentro (el
 * de la atalaya no: su campamento está fuera), también lo de fuera. */
const OCUPADOS: Partial<Record<Etapa, ReturnType<typeof hacerOcupado>>> = {};
function hacerOcupado(etapa: Etapa) {
  const FUERTE = PLANOS[etapa][0], relieve = relieveDePlano(etapa), { x0: sx, y0: sy, paso, alturas } = FUERTE.suelo;
  const dentro = relieve.dentro(FUERTE.banderas.base[0]! / k, FUERTE.banderas.base[1]! / k) > 0.5;
  const x0 = sx - 250, y0 = sy - 250, n = Math.max(alturas.length, alturas[0]!.length) * paso + 500, rejilla = { atacante: new Uint8Array(n * n), defensor: new Uint8Array(n * n) };
  const marcar = (r: Uint8Array, x: number, y: number) => { const i = Math.floor(x - x0), j = Math.floor(y - y0); if (i >= 0 && j >= 0 && i < n && j < n) r[j * n + i] = 1; };
  const cajas: [number, number, number, number, number][] = [
    ...FUERTE.piezas.map(([, x, y, l, f, a]) => [x, y, l + 1, f + 1, a] as [number, number, number, number, number]),
    ...FUERTE.edificios.map(([, x, y, l, f, a]) => [x, y, l + 1, f + 1, a] as [number, number, number, number, number]),
    ...FUERTE.cobertura.map(([t, x, y, a]) => [x, y, COBERTURA[t]![0] + 1, COBERTURA[t]![1] + 1, a] as [number, number, number, number, number]),
  ];
  for (const [x, y, l, f, a] of cajas) {
    const c = Math.cos(a), s = Math.sin(a), R = Math.hypot(l, f) / 2;
    for (let yy = Math.floor(y - R); yy <= y + R; yy++) for (let xx = Math.floor(x - R); xx <= x + R; xx++) {
      const dx = xx + 0.5 - x, dy = yy + 0.5 - y;
      if (Math.abs(dx * c + dy * s) <= l / 2 && Math.abs(-dx * s + dy * c) <= f / 2) for (const r of Object.values(rejilla)) marcar(r, xx + 0.5, yy + 0.5);
    }
  }
  for (const [ax, ay, bx, by] of [...FUERTE.cercas, ...FUERTE.empalizada]) {
    const L = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
    for (let i = 0; i <= L; i++) for (const r of Object.values(rejilla)) marcar(r, ax + ((bx - ax) * i) / L, ay + ((by - ay) * i) / L);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (x0 + i + 0.5) / k, v = (y0 + j + 0.5) / k, c = relieve.clase(u, v);
    if (c >= 3) for (const r of Object.values(rejilla)) r[j * n + i] = 1;
    if (dentro && relieve.dentro(u, v) < 0.99) rejilla.defensor[j * n + i] = 1;
  }
  return { x0, y0, n, rejilla };
}

/** Dónde nace cada escuadra de un bando en un plano, en el orden de `medidas` (frente y fondo, m): en el primer sitio del plano donde cabe
 * entera (+1 m) sin pisar nada, ni a otra, ni a las ya desplegadas (`desplegadas`, en el campo), de cara a lo que diga el sitio. Null para la que no cabe en ninguno. */
export function sitiosDeFuerte(spawns: Spawns, lado: 'atacante' | 'defensor', medidas: { frente: number; fondo: number }[], desplegadas: { x: number; y: number; rumbo: number; frente: number; fondo: number }[] = [], etapa: Etapa = 2): ({ x: number; y: number; rumbo: number } | null)[] {
  const FUERTE = PLANOS[etapa][0], { centro, giro } = colocarFuerte(spawns, etapa), c = Math.cos(giro), s = Math.sin(giro), ocupado = (OCUPADOS[etapa] ??= hacerOcupado(etapa)), { x0, y0, n } = ocupado, r = ocupado.rejilla[lado].slice();
  const dentroDe = (x: number, y: number) => { const i = Math.floor(x - x0), j = Math.floor(y - y0); return i >= 0 && j >= 0 && i < n && j < n ? j * n + i : -1; };
  /** Las celdas de la huella (+1 m) en (x, y) del plano, mirando a (fx, fy); null si pisa algo. */
  const huella = (x: number, y: number, fx: number, fy: number, frente: number, fondo: number, aunque = false) => {
    const celdas: number[] = [];
    for (let a = -frente / 2 - 1; a <= frente / 2 + 1; a += 0.5) for (let b = -fondo / 2 - 1; b <= fondo / 2 + 1; b += 0.5) {
      const q = dentroDe(x - fy * a + fx * b, y + fx * a + fy * b);
      if (q >= 0 && r[q] && !aunque) return null;
      if (q >= 0) celdas.push(q);
    }
    return celdas;
  };
  for (const d of desplegadas) {
    const dx = d.x - centro.x, dy = d.y - centro.y;
    for (const q of huella(dx * c + dy * s, -dx * s + dy * c, Math.cos(d.rumbo - giro), Math.sin(d.rumbo - giro), d.frente, d.fondo, true)!) r[q] = 1;
  }
  return medidas.map(({ frente, fondo }) => {
    for (const [x, y, hx, hy] of FUERTE.sitios[lado]) {
      // de frente (`frente` de través de su mirada) y, por si no, de lado
      for (const [fx, fy] of [[hx!, hy!], [-hy!, hx!]]) {
        const celdas = huella(x!, y!, fx!, fy!, frente, fondo);
        if (!celdas) continue;
        for (const q of celdas) r[q] = 1;
        return { x: centro.x + x! * c - y! * s, y: centro.y + x! * s + y! * c, rumbo: Math.atan2(fx! * s + fy! * c, fx! * c - fy! * s) };
      }
    }
    return null;
  });
}

