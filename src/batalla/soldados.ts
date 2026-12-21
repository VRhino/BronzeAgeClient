// Los soldados de un bloque en la vista de la batalla, cada uno por su cuenta (docs/Analisis_Batallas_Bandidos.md §4.4), con el patrón de
// Conquest (`Conquest_prototype/Docs/Design/Movimiento_Formaciones.md` §2 y §11): cada soldado tiene un sitio en la formación, relativo al
// bloque y con un pequeño desvío fijo, y lo persigue andando; arrancan en onda desde la primera fila. El soldado `i` es el hombre `i`
// del servidor: persigue su sitio más el desvío que el servidor le manda (`BloqueVisto.desvios`). Solo es lo que se ve: el que lucha es el bloque del servidor.
// Puro (sin three): `vista.ts` lo pinta.
import type { BloqueVisto } from '../../servidor-batalla/protocolo';
import { formaDe, type FormaDeTropa } from './formasDeTropa';

/** Un sitio de la formación, en metros desde el centro del bloque: hacia delante y a su izquierda; y su fila (0, la primera). Todos miran
 * hacia donde mira el bloque, también en dispersa (Víctor, 2026-12-14). */
export interface Sitio {
  delante: number;
  lado: number;
  fila: number;
}

/** Un soldado: dónde está, hacia dónde mira, su sitio y lo que le queda para arrancar; `alto` y `balanceo` son el vaivén al andar. */
export interface Soldado {
  x: number;
  y: number;
  rumbo: number;
  sitio: number;
  espera: number;
  fase: number;
  velocidad: number;
  alto: number;
  balanceo: number;
}

const LLEGADA = 0.1; // m: holgura de llegada al sitio (h de Conquest L-3)
const RECUPERA_S = 0.8; // s en cerrar la distancia al sitio (T_rec)
const ADELANTO_S = 0.4; // s: apunta adonde estará su sitio (t_lead)
const ANDAR = 1.4; // m/s: el paso de un soldado con el bloque quieto (rehacer la formación)
const TOPE = 1.25; // sobre la velocidad del bloque, para alcanzar su sitio (k_rec)
const ONDA_FILA_S = 0.08, ONDA_AZAR_S = 0.1; // el arranque por filas (L-4)
const GIRO = 6; // rad/s
export const ZANCADA = 1.4; // m por ciclo de vaivén
const DESPEDIDO = 7; // m/s: el arrollado por una carga (`BloqueVisto.derribados`) sale despedido, no anda
const TAMBALEO = 0.45; // rad: y va ladeado, trastabillando

/** Un número de 0 a 1 fijo para cada (semilla, i, k). */
function azar(semilla: string, i: number, k: number): number {
  let h = 2166136261 ^ (i * 374761393) ^ (k * 668265263);
  for (let c = 0; c < semilla.length; c++) h = Math.imul(h ^ semilla.charCodeAt(c), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** El desvío de cada formación, en fracción del ancho de un hombre (los de Conquest: el reposo, 0,15 m en 1,2 m; el muro,
 * ninguno). */
const DESVIO: Record<string, { radio: number }> = {
  reposo: { radio: 0.12 },
  linea: { radio: 0.05 },
  cuna: { radio: 0.07 },
  muro_escudos: { radio: 0 },
  dispersa: { radio: 0.35 },
};
/** El desorden del reposo por el tier de la tropa (Víctor, 2026-12-21): su entrenamiento; las levas (tier 1), en turba, y cada tier más
 * ordenado, hasta el 5, alineado (con la separación del reposo, algo más que la línea). */
export const REPOSO_POR_TIER = [0.45, 0.45, 0.3, 0.2, 0.1, 0];

/** Los `n` sitios del bloque, desde la primera fila: en filas de `columnas` (la última, centrada) en el rectángulo `frente` × `fondo` del
 * servidor; la cuña, en punta (cada fila, una más que la de delante, hasta `columnas`: 1, 2, 3…; Víctor, 2026-12-20). Con su desvío, fijo por `semilla` y sitio. Con la
 * `forma` propia de la tropa (formasDeTropa.ts), sus columnas, su separación y su desorden, y, al tresbolillo, cada fila impar medio paso
 * corrida. */
export function sitios(formacion: string, n: number, columnas: number, frente: number, fondo: number, semilla: string, forma: FormaDeTropa | null = null, tier?: number): Sitio[] {
  if (forma) {
    // las suyas, o menos si un trazo la estrecha: si no, se pinta en corro donde el servidor tiene una fila larga
    columnas = Math.max(1, Math.min(columnas, Math.ceil(forma.columnas(n))));
    frente = columnas * forma.lateral;
    fondo = Math.ceil(n / columnas) * forma.filas;
  }
  const c = Math.max(1, columnas), ancho = frente / c;
  const d = formacion === 'reposo' && tier !== undefined ? { radio: REPOSO_POR_TIER[Math.max(1, Math.min(5, tier))]! } : (forma ?? DESVIO[formacion] ?? DESVIO.linea!);
  const anchos: number[] = [];
  for (let quedan = n, f = 0; quedan > 0; f++) {
    const a = Math.min(quedan, formacion === 'cuna' ? Math.min(c, 1 + f) : c);
    anchos.push(a);
    quedan -= a;
  }
  // la cuña tiene más filas que el rectángulo del servidor: se aparta como la línea (1,2 m por 1 de ancho), y nunca menos que las filas del
  // servidor (los carros, 3,6 m), y se centra en el bloque
  const pasoFila = formacion === 'cuna' ? Math.max(ancho * 1.2, fondo / Math.ceil(n / c)) : fondo / anchos.length, primera = ((anchos.length - 1) * pasoFila) / 2;
  const r: Sitio[] = [];
  anchos.forEach((a, fila) => {
    for (let k = 0; k < a; k++) {
      const i = r.length, angulo = azar(semilla, i, 1) * 2 * Math.PI, radio = d.radio * ancho * Math.sqrt(azar(semilla, i, 2));
      r.push({
        delante: primera - fila * pasoFila + Math.cos(angulo) * radio,
        lado: (k - (a - 1) / 2 + (forma?.tresbolillo && fila % 2 ? 0.5 : 0)) * ancho + Math.sin(angulo) * radio,
        fila,
      });
    }
  });
  return r;
}

/** Dónde cae el sitio `s` con el bloque en (x, y) mirando a `rumbo`. */
export function enElCampo(b: { x: number; y: number; rumbo: number }, s: Sitio): { x: number; y: number } {
  const ax = Math.cos(b.rumbo), ay = Math.sin(b.rumbo);
  return { x: b.x + ax * s.delante - ay * s.lado, y: b.y + ay * s.delante + ax * s.lado };
}

/** Dónde quedarían los hombres de `b` con el bloque en `en` y, si se da, con `columnas` hombres de frente (los de un trazo): los mismos sitios
 * que persiguen sus soldados (`Tropa`), con la misma separación entre hombres y filas. Lo que pintan el trazo y Espacio en el suelo. */
export function hombresEn(b: BloqueVisto, en: { x: number; y: number; rumbo: number }, columnas = b.columnas): { x: number; y: number }[] {
  const lateral = b.frente / b.columnas, filas = b.fondo / Math.max(1, Math.ceil(b.soldados / b.columnas));
  const frente = columnas * lateral, fondo = Math.max(1, Math.ceil(b.soldados / columnas)) * filas;
  return sitios(b.formacion, b.soldados, columnas, frente, fondo, b.id, formaDe(b.tropaId, b.formacion)).map((s) => enElCampo(en, s));
}

/** Lo que hace falta de un bloque para saber sus sitios (y los desvíos de sus hombres). */
type DeSitios = Pick<BloqueVisto, 'id' | 'tropaId' | 'tier' | 'formacion' | 'soldados' | 'columnas' | 'frente' | 'fondo'>;

/** Los sitios de `b`: los mismos en el servidor y en el cliente (misma función, misma semilla `b.id`). */
export const sitiosDe = (b: DeSitios): Sitio[] => sitios(b.formacion, b.soldados, b.columnas, b.frente, b.fondo, b.id, formaDe(b.tropaId, b.formacion), b.tier);

const DESVIO_MIN = 0.25; // m: a menos de esto de su sitio, el hombre no se manda

/** `BloqueVisto.desvios` de los `hombres` de `b` (el hombre `i`, al sitio `i`): tríos `[i, dx, dy]` de los que están a más de 0,25 m de su
 * sitio, en decímetros enteros respecto a él, en los ejes del campo. Vacío si ninguno. */
export function empacarDesvios(b: DeSitios & { x: number; y: number; rumbo: number }, hombres: { x: number; y: number }[]): number[] {
  const r: number[] = [], ss = sitiosDe(b);
  hombres.forEach((h, i) => {
    const p = enElCampo(b, ss[i]!), dx = h.x - p.x, dy = h.y - p.y;
    if (Math.hypot(dx, dy) > DESVIO_MIN) r.push(i, Math.round(dx * 10), Math.round(dy * 10));
  });
  return r;
}

/** Dónde dice el servidor que está cada hombre de `b`: su sitio más su desvío si lo tiene. */
export function posicionesDe(b: DeSitios & { x: number; y: number; rumbo: number; desvios?: number[] }, ss: Sitio[] = sitiosDe(b)): { x: number; y: number }[] {
  const r = ss.map((s) => enElCampo(b, s)), d = b.desvios ?? [];
  for (let k = 0; k + 2 < d.length; k += 3) {
    const h = r[d[k]!];
    if (h) [h.x, h.y] = [h.x + d[k + 1]! / 10, h.y + d[k + 2]! / 10];
  }
  return r;
}

/** Los soldados de un bloque, de un cuadro al siguiente. */
export class Tropa {
  soldados: Soldado[] = [];
  private sitios: Sitio[] = [];
  private clave = '';
  private previo: { x: number; y: number } | null = null;
  private v = { x: 0, y: 0 };
  /** El bloque está parado (sus hombres, en su sitio o llegando). */
  quieto = true;

  /** El último cambio de puestos del servidor (`BloqueVisto.reasigna`) que se ha aplicado. */
  private reasignado: number | null = null;

  /** Pone los soldados al día con el bloque `b`, `dt` segundos después del cuadro anterior. */
  actualizar(b: BloqueVisto, dt: number): void {
    // los cambios de puesto al girar que no ha visto, en orden: cada soldado sigue siendo el mismo, en su sitio nuevo (el de recién llegada no los aplica)
    for (const r of b.reasigna ?? []) {
      if (this.reasignado !== null && r.n > this.reasignado && r.de.length === this.soldados.length) {
        const nuevo = new Map(r.de.map((viejo, i) => [viejo, i]));
        for (const s of this.soldados) s.sitio = nuevo.get(s.sitio) ?? s.sitio;
        this.soldados.sort((x, y) => x.sitio - y.sitio);
      }
      if (this.reasignado === null || r.n > this.reasignado) this.reasignado = r.n;
    }
    if (this.reasignado === null) this.reasignado = 0;
    const clave = `${b.tropaId}|${b.formacion}|${b.soldados}|${b.columnas}|${b.frente.toFixed(2)}|${b.fondo.toFixed(2)}`;
    if (clave !== this.clave) this.rehacer(b, clave);
    // la velocidad del bloque, suavizada (llega interpolado, a tramos de 250 ms)
    if (this.previo && dt > 0) {
      const k = Math.min(1, dt * 8);
      this.v.x += ((b.x - this.previo.x) / dt - this.v.x) * k;
      this.v.y += ((b.y - this.previo.y) / dt - this.v.y) * k;
    }
    this.previo = { x: b.x, y: b.y };
    const vb = Math.hypot(this.v.x, this.v.y), tope = TOPE * Math.max(vb, ANDAR);
    if (this.quieto && vb > 0.05) for (const s of this.soldados) s.espera = this.sitios[s.sitio]!.fila * ONDA_FILA_S + azar(b.id, s.sitio, 4) * ONDA_AZAR_S;
    this.quieto = vb < 0.05;
    const destinos = posicionesDe(b, this.sitios), caidos = new Set(b.derribados ?? []);
    for (const s of this.soldados) {
      const cae = caidos.has(s.sitio);
      const p = destinos[s.sitio]!;
      const ex = p.x + this.v.x * ADELANTO_S - s.x, ey = p.y + this.v.y * ADELANTO_S - s.y, e = Math.hypot(ex, ey);
      const lejos = Math.hypot(p.x - s.x, p.y - s.y);
      let v = 0;
      if (s.espera > 0) s.espera -= dt;
      else if (lejos > LLEGADA / 2) v = Math.min(cae ? DESPEDIDO : tope, cae ? Infinity : vb + Math.max(0, (lejos - LLEGADA) / RECUPERA_S), (lejos / Math.max(dt, 1e-3)));
      const paso = Math.min(e, v * dt);
      if (paso > 0 && e > 0) [s.x, s.y] = [s.x + (ex / e) * paso, s.y + (ey / e) * paso];
      s.velocidad = dt > 0 ? paso / dt : 0;
      // mira adonde anda y, quieto, al frente del bloque con su desvío
      const quiere = cae ? s.rumbo : s.velocidad > 0.3 && e > 0 ? Math.atan2(ey, ex) : b.rumbo;
      const delta = Math.atan2(Math.sin(quiere - s.rumbo), Math.cos(quiere - s.rumbo));
      s.rumbo += Math.max(-GIRO * dt, Math.min(GIRO * dt, delta));
      // el vaivén: sube y baja dos veces por zancada y se mece; quieto, se apaga
      s.fase += (paso / ZANCADA) * 2 * Math.PI;
      const fuerza = Math.min(1, s.velocidad / 1);
      s.alto = Math.abs(Math.sin(s.fase)) * 0.08 * fuerza;
      s.balanceo = Math.sin(s.fase) * 0.06 * fuerza;
      if (cae) [s.alto, s.balanceo] = [0, s.sitio % 2 ? TAMBALEO : -TAMBALEO];
    }
  }

  /** La fila del sitio de `s` (0, la primera). */
  filaDe(s: Soldado): number {
    return this.sitios[s.sitio]?.fila ?? 0;
  }

  /** Los sitios nuevos. El soldado `i` es el hombre `i` del servidor (el sitio `i`). Al caer el hombre `k`, el servidor pone en su sitio al último
   * (`quitarHombres` de `reglas.ts`): aquí se quitan los últimos soldados y el que el servidor tiene donde estaba uno de ellos toma su sitio. */
  private rehacer(b: BloqueVisto, clave: string): void {
    this.clave = clave;
    this.sitios = sitiosDe(b);
    const quitados = this.soldados.splice(b.soldados), donde = quitados.length ? posicionesDe(b, this.sitios) : [];
    for (const s of quitados.length ? this.soldados : []) {
      const p = donde[s.sitio]!, d = (q: { x: number; y: number }) => Math.hypot(q.x - p.x, q.y - p.y);
      const q = quitados.reduce((m, x) => (d(x) < d(m) ? x : m));
      // el servidor tiene al hombre `s.sitio` donde estaba un quitado: ese es el que sigue vivo
      if (d(q) < d(s)) [s.x, s.y, s.rumbo, s.fase] = [q.x, q.y, q.rumbo, q.fase];
    }
    for (let i = this.soldados.length; i < b.soldados; i++) {
      const p = enElCampo(b, this.sitios[i]!);
      this.soldados.push({ x: p.x, y: p.y, rumbo: b.rumbo, sitio: i, espera: 0, fase: azar(b.id, i, 5) * Math.PI, velocidad: 0, alto: 0, balanceo: 0 });
    }
  }
}
