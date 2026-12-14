// El tiro a distancia visto desde el navegador (Víctor, 2026-12-14, empezando por los honderos): a quién dispara cada bloque de tiro y
// cuántas piedras le quedan. El servidor ya dispara (servidor-batalla/reglas.ts, blancoDeTiro y danoDeTiro) pero no manda ni el blanco ni
// la munición: aquí se adivinan con su misma regla.
// shortcut: blanco y munición adivinados en el navegador; con los tuyos sale exacto (sabemos sus órdenes), con los del enemigo es
// aproximado y la munición se cuenta por el tiempo disparando. Cuando el servidor mande `blanco` y `tiros` en cada bloque, leerlos de ahí.
import type { BloqueVisto } from '../../servidor-batalla/protocolo';
import { REGLAS } from '../../servidor-batalla/reglas';
import { tropasReclutables } from '../apiCliente';

/** Lo que hace falta del tiro de una tropa (de su ficha de combate). */
export interface DeTiro {
  alcance: number;
  cadencia: number;
  /** De 1 a 100. */
  precision: number;
  /** Disparos de cada hombre. */
  municion: number;
}

/** El tiro de la tropa `tropaId`; `null` si no es de tiro (las de tiro son las que traen munición, como en el servidor). */
export function deTiro(tropaId: string): DeTiro | null {
  const c = tropasReclutables()?.find((t) => t.id === tropaId)?.combate;
  return c && (c.municion ?? 0) > 0 ? { alcance: c.alcance, cadencia: c.cadencia, precision: c.precision ?? 0, municion: c.municion! } : null;
}

type P = { x: number; y: number };
type Rectangulo = Pick<BloqueVisto, 'x' | 'y' | 'rumbo' | 'frente' | 'fondo'>;

function esquinas(b: Rectangulo): P[] {
  const f = { x: Math.cos(b.rumbo), y: Math.sin(b.rumbo) }, l = { x: -f.y, y: f.x }, a = b.frente / 2, d = b.fondo / 2;
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([sf, sl]) => ({ x: b.x + f.x * d * sf! + l.x * a * sl!, y: b.y + f.y * d * sf! + l.y * a * sl! }));
}

function aPuntoSegmento(p: P, a: P, b: P): number {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

/** La distancia entre los bordes de dos bloques (0 si se solapan): la `distancia` del servidor (reglas.ts), con el frente y el fondo que
 * manda en cada bloque. */
export function distanciaEntre(a: Rectangulo, b: Rectangulo): number {
  const ea = esquinas(a), eb = esquinas(b);
  const separa = (e: P[], otro: P[]) =>
    [0, 1].some((k) => {
      const ex = e[k + 1]!.x - e[k]!.x, ey = e[k + 1]!.y - e[k]!.y, pr = (q: P) => q.x * ex + q.y * ey;
      const [a0, a1] = [Math.min(...e.map(pr)), Math.max(...e.map(pr))], [b0, b1] = [Math.min(...otro.map(pr)), Math.max(...otro.map(pr))];
      return a1 < b0 || b1 < a0;
    });
  if (!separa(ea, eb) && !separa(eb, ea)) return 0;
  let d = Infinity;
  for (const [ps, qs] of [[ea, eb], [eb, ea]] as const) for (const p of ps) for (let k = 0; k < 4; k++) d = Math.min(d, aPuntoSegmento(p, qs[k]!, qs[(k + 1) % 4]!));
  return d;
}

/** La apertura del abanico de tiro a cada lado (Víctor, 2026-12-14, con la de otros juegos de estrategia): solo se dispara hacia delante. */
export const APERTURA = (35 * Math.PI) / 180;

/** Si `e` cae en el abanico de tiro de `a`: por delante de su frente, entre las dos rayas que salen de sus esquinas abiertas `APERTURA`
 * (su centro, que un bloque medio dentro cuenta). El alcance se mira aparte, de borde a borde. */
export function enAbanico(a: Rectangulo, e: Pick<BloqueVisto, 'x' | 'y'>): boolean {
  const f = { x: Math.cos(a.rumbo), y: Math.sin(a.rumbo) }, vx = e.x - (a.x + (f.x * a.fondo) / 2), vy = e.y - (a.y + (f.y * a.fondo) / 2);
  const delante = vx * f.x + vy * f.y, lado = -vx * f.y + vy * f.x;
  return delante >= 0 && Math.abs(lado) <= a.frente / 2 + delante * Math.tan(APERTURA);
}

/** El borde del abanico de tiro de `b` hasta `alcance` m de su frente, en el campo (x, y), cerrado y en tramos de unos `paso` m: de la
 * esquina izquierda del frente, su raya, el arco hasta el frente, el arco del otro lado, la raya de vuelta y el frente. */
export function abanico(b: Rectangulo, alcance: number, paso = 2): P[] {
  const f = { x: Math.cos(b.rumbo), y: Math.sin(b.rumbo) }, l = { x: -f.y, y: f.x }, cx = b.x + (f.x * b.fondo) / 2, cy = b.y + (f.y * b.fondo) / 2;
  const esquina = (s: number): P => ({ x: cx + (l.x * b.frente * s) / 2, y: cy + (l.y * b.frente * s) / 2 });
  const arco = (s: number, de: number, a: number): P[] => {
    const n = Math.max(2, Math.ceil((alcance * Math.abs(a - de)) / paso)), c = esquina(s);
    return Array.from({ length: n + 1 }, (_, i) => {
      const g = de + ((a - de) * i) / n;
      return { x: c.x + (f.x * Math.cos(g) + l.x * Math.sin(g)) * alcance, y: c.y + (f.y * Math.cos(g) + l.y * Math.sin(g)) * alcance };
    });
  };
  const recta = (p: P, q: P): P[] => {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / paso));
    return Array.from({ length: n }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / n, y: p.y + ((q.y - p.y) * i) / n }));
  };
  const izq = arco(1, APERTURA, 0), der = arco(-1, 0, -APERTURA);
  return [...recta(esquina(1), izq[0]!), ...izq, ...der, ...recta(der[der.length - 1]!, esquina(-1)), ...recta(esquina(-1), esquina(1))];
}

const activo = (b: BloqueVisto) => b.estado === 'firme' || b.estado === 'vacilante';
const enCampo = (b: BloqueVisto) => b.estado !== 'fuera' && b.estado !== 'muerto';

/** A quién dispara `a` (la regla de blancoDeTiro del servidor, más el abanico): solo si está combatiendo, le quedan piedras y no tiene a
 * nadie encima; al que le mandaron atacar (`mandado`) si está a tiro; si no, al enemigo más cercano a tiro. A tiro: en su abanico y a su
 * alcance.
 * shortcut: el servidor aún dispara a su alcance en todas direcciones (sin abanico); hasta que lo haga, uno de lado recibe daño sin
 * piedras a la vista. */
export function blancoDe(a: BloqueVisto, bloques: readonly BloqueVisto[], tiro: DeTiro, piedras: number, mandado?: string): BloqueVisto | null {
  if (!activo(a) || a.hace !== 'combate' || piedras <= 0) return null;
  const enemigos = bloques.filter((e) => e.lado !== a.lado && enCampo(e));
  if (enemigos.some((e) => distanciaEntre(a, e) <= REGLAS.contacto)) return null;
  const orden = mandado ? enemigos.find((e) => e.id === mandado) : undefined;
  if (orden && activo(orden) && enAbanico(a, orden) && distanciaEntre(a, orden) <= tiro.alcance) return orden;
  let mejor: BloqueVisto | null = null, dm = tiro.alcance;
  for (const e of enemigos) {
    if (!enAbanico(a, e)) continue;
    const d = distanciaEntre(a, e);
    if (d <= dm) [mejor, dm] = [e, d];
  }
  return mejor;
}

/** La parte de los tiros que acierta a distancia `d` (la del servidor: entera hasta la mitad del alcance, la mitad en el máximo), por su
 * precisión. */
export function acierto(tiro: DeTiro, d: number): number {
  const porDistancia = d <= tiro.alcance / 2 ? 1 : 1 - 0.5 * ((d - tiro.alcance / 2) / (tiro.alcance / 2));
  return (tiro.precision / 100) * porDistancia;
}

/** Las piedras que le quedan a cada hombre de cada bloque de tiro: empiezan en su munición y bajan una cada `cadencia` s disparando. */
export class Municion {
  private quedan = new Map<string, number>();

  /** Las de `b` (todas si aún no disparó). */
  de(b: BloqueVisto, tiro: DeTiro): number {
    return this.quedan.get(b.id) ?? tiro.municion;
  }

  /** `dt` segundos disparando. */
  gastar(b: BloqueVisto, tiro: DeTiro, dt: number): void {
    this.quedan.set(b.id, Math.max(0, this.de(b, tiro) - dt / tiro.cadencia));
  }
}
