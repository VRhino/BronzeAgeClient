// El fuerte v2 de una avanzada (etapa 2), de `pruebas/planos-aldea/avanzadas2.py --escena`: la batalla y la visita (docs/Mundo_3D.md).
import type { BattleTicket } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D, COLOR } from '../../ciudad3d/config';
import { mezclar } from '../../ciudad3d/piezas';
import type { RelieveDeAldea } from '../../ciudad3d/estado';
import { aplanarEn } from './aldea';
import type { Campo, P, Spawns } from './generador';
import type { Caja, Trazado } from './pueblo';
import datos from './fuerte-v2.json';

type XY = number[];
/** `fuerte-v2.json`, en metros del plano (docs/Mundo_3D.md, «El fuerte v2»). */
export interface DatosDeFuerte {
  suelo: { x0: number; y0: number; paso: number; alturas: string[]; dentro: string[]; calle: string[]; manzana: string[]; roca: string[] };
  piezas: [string, number, number, number, number, number, number, number][];
  pretiles: [number, number, number, number, number, number][];
  cercas: [number, number, number, number][];
  edificios: [string, number, number, number, number, number, number][];
  cobertura: [string, number, number, number, number][];
  empalizada: [number, number, number, number][];
  puertas: [string, number, number, number, number][];
  banderas: { x: XY; base: XY; atacante: XY };
  suministros: { atacante: XY; alta: XY; oeste: XY; este: XY };
  placas: { atacante: XY; defensor: XY };
  sitios: { atacante: XY[]; defensor: XY[] };
}
export const FUERTE = datos as unknown as DatosDeFuerte;

const k = CIUDAD3D.metrosPorUl, DENTRO = mezclar(COLOR.roca, COLOR.tierra, 0.5);

/** ¿Es la batalla del asalto a un fuerte? */
export function esFuerte(t: BattleTicket): boolean {
  const c = t.contextoEstrategico?.tipo;
  return c?.case === 'avanzada' && c.value.etapa === 2;
}

/** A qué distancia del centro del campo van las placas (m): la mitad de la que hay entre las del plano. */
export const DISTANCIA_FUERTE = Math.hypot(FUERTE.placas.atacante[0]! - FUERTE.placas.defensor[0]!, FUERTE.placas.atacante[1]! - FUERTE.placas.defensor[1]!) / 2;

const ROCA = 8, CORRAL = 0x8a7a4c;
const suave = (x: number) => Math.min(1, Math.max(0, (x - 0.3) / 0.4));

/** El relieve del fuerte, en ul desde el origen del plano. Clases: 0 fuera, 1 dentro, 2 calle o camino, 3 roca (no se pisa), 4 manzana. */
export const RELIEVE_FUERTE: RelieveDeAldea & { dentro(u: number, v: number): number } = (() => {
  const { x0, y0, paso, alturas, dentro, calle, manzana, roca } = FUERTE.suelo, nx = alturas[0]!.length, ny = alturas.length;
  const muestra = (filas: string[], escala: number) => (i: number, j: number) => (filas[Math.min(ny - 1, Math.max(0, j))]!.charCodeAt(Math.min(nx - 1, Math.max(0, i))) - 48) * escala;
  const [h, d, c, m, r] = [muestra(alturas, 0.2), muestra(dentro, 1), muestra(calle, 1 / 40), muestra(manzana, 1 / 40), muestra(roca, 1 / 40)];
  const bilineal = (f: (i: number, j: number) => number, u: number, v: number) => {
    const x = Math.min(nx - 1, Math.max(0, (u * k - x0) / paso)), y = Math.min(ny - 1, Math.max(0, (v * k - y0) / paso)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
    return (f(i, j) * (1 - a) + f(i + 1, j) * a) * (1 - b) + (f(i, j + 1) * (1 - a) + f(i + 1, j + 1) * a) * b;
  };
  const fuera = (u: number, v: number) => { const x = (u * k - x0) / paso, y = (v * k - y0) / paso; return x < 0 || y < 0 || x > nx - 1 || y > ny - 1; };
  return {
    altura(u, v) {
      if (fuera(u, v)) return 0;
      const rr = suave(bilineal(r, u, v));
      return (bilineal(h, u, v) + rr * (ROCA + 0.6 * Math.sin(u * 0.9 + v * 0.7) + 1.5 * Math.max(0, Math.sin(u * 0.3 - v * 0.2)))) / k;
    },
    clase(u, v) {
      if (fuera(u, v)) return 0;
      return bilineal(r, u, v) > 0.5 ? 3 : bilineal(c, u, v) > 0.5 ? 2 : bilineal(m, u, v) > 0.5 ? 4 : bilineal(d, u, v) > 0.5 ? 1 : 0;
    },
    tinte(u, v) {
      if (fuera(u, v)) return [COLOR.tierra, 0];
      const de = bilineal(d, u, v), cc = suave(bilineal(c, u, v)), mm = suave(bilineal(m, u, v)), rr = suave(bilineal(r, u, v));
      const color = mezclar(mezclar(mezclar(DENTRO, CORRAL, mm), COLOR.tierra, cc), COLOR.roca, rr);
      return [color, Math.max(de, cc, rr)];
    },
    dentro: (u, v) => (fuera(u, v) ? 0 : bilineal(d, u, v)),
    caja: [x0 / k, y0 / k, (x0 + paso * (nx - 1)) / k, (y0 + paso * (ny - 1)) / k],
  };
})();

/** Dónde va el fuerte en el campo: la placa de cada bando del plano, en la del ticket. El origen del plano, en `centro` (m del campo), girado `giro`. */
export function colocarFuerte(spawns: Spawns): { centro: P; giro: number } {
  const [a, d] = [FUERTE.placas.atacante, FUERTE.placas.defensor], A = spawns.atacante, D = spawns.defensor;
  const giro = Math.atan2(A.y - D.y, A.x - D.x) - Math.atan2(a[1]! - d[1]!, a[0]! - d[0]!), c = Math.cos(giro), s = Math.sin(giro);
  const mx = (a[0]! + d[0]!) / 2, my = (a[1]! + d[1]!) / 2;
  return { giro, centro: { x: (A.x + D.x) / 2 - (mx * c - my * s), y: (A.y + D.y) / 2 - (mx * s + my * c) } };
}

/** El campo, llano bajo el fuerte y, encima, su cerro. */
export function alzarFuerte(c: Campo): void {
  if (!c.spawns) return;
  const { centro, giro } = colocarFuerte(c.spawns), cos = Math.cos(giro), sin = Math.sin(giro), n = c.nAlturas;
  aplanarEn(c, centro, 250);
  for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
    const dx = (-c.lado / 2 + i * c.pasoAlturas - centro.x) / k, dy = (-c.lado / 2 + j * c.pasoAlturas - centro.y) / k;
    c.alturas[q] = c.alturas[q]! + RELIEVE_FUERTE.altura(dx * cos + dy * sin, -dx * sin + dy * cos) * k;
  }
}

/** El choque (m) de lo de fuera: piedras, restos, carros, máquinas y escalas tiradas. */
const COBERTURA: Record<string, [number, number]> = { piedra: [4.4, 3.2], resto: [10, 2], carro: [6, 3], maquina: [10, 6], escalas: [10, 2.4] };

/** El trazado de la batalla del fuerte: lo que no se pisa, las banderas, los suministros y los campamentos (docs/Mundo_3D.md, «El fuerte v2»). */
export function trazadoDeFuerte(spawns: Spawns): Trazado {
  const { centro, giro } = colocarFuerte(spawns), c = Math.cos(giro), s = Math.sin(giro);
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
  return {
    aldea: false, nivel: 2, recurso: '', cultivo: null, centro: en([0, 0]), casas, cerca: FUERTE.cercas.map(([x0, y0, x1, y1]) => ({ a: en([x0, y0]), b: en([x1, y1]) })), campos: [], extraccion: null,
    campamentos: {
      atacante: { centro: en([cx, cy]), eje: { x: -(hacia.x - centro.x) / d, y: -(hacia.y - centro.y) / d }, lado: 28, tramos: FUERTE.empalizada.map(([x0, y0, x1, y1]) => ({ a: en([x0, y0]), b: en([x1, y1]) })) },
      defensor: { centro: en(FUERTE.banderas.base), eje: { x: 1, y: 0 }, lado: 0, tramos: [] },
    },
    banderas: { centro: en(FUERTE.banderas.x), atacante: en(FUERTE.banderas.atacante), defensor: en(FUERTE.banderas.base) },
    suministros: { atacante: en(FUERTE.suministros.atacante), defensor: en(FUERTE.suministros.alta) },
    afueras: [en(FUERTE.suministros.oeste), en(FUERTE.suministros.este)],
    fuerte: { centro, giro, metrosPorUl: k, relieve: RELIEVE_FUERTE },
  };
}

/** De una subida (20 m), los metros de arriba que no se pisan desde el suelo, y los de abajo que no se pisan desde el muro: en los del medio
 * (8 m) se está en los dos pisos. */
const TOPE_SUBIDA = 6;

/** Lo de arriba del fuerte, en el campo (docs/Batallas_Por_Individuos.md, «El muro»): el paso del muro, los machones y los torreones (`fuera`,
 * si dan al campo: su +v, hacia fuera), y los torreones aparte; las torres; las subidas, de abajo arriba por su `giro`; y las puertas, su boca de `a` a `b` (`fuera`,
 * si da al campo). */
export function obraDeFuerte(spawns: Spawns): { muros: (Caja & { fuera: boolean })[]; torreones: Caja[]; torres: Caja[]; subidas: Caja[]; tope: number; puertas: { nombre: string; a: P; b: P; fuera: boolean }[] } {
  const { centro, giro } = colocarFuerte(spawns), c = Math.cos(giro), s = Math.sin(giro);
  const en = (x: number, y: number): P => ({ x: centro.x + x * c - y * s, y: centro.y + x * s + y * c });
  const dentro = (x: number, y: number) => RELIEVE_FUERTE.dentro(x / k, y / k) >= 0.5;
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
  };
}

/** Lo alto del fuerte `f` (colocado en el campo) en (x, y), en m sobre el origen de su plano: el paso de un muro, machón o torreón; en una
 * subida, el de su peldaño; null si ahí no hay nada de eso. Para pintar a los que están arriba (docs/Batallas_Por_Individuos.md, «El muro»). */
export function arribaDelFuerte(f: { centro: P; giro: number }, x: number, y: number): number | null {
  const c = Math.cos(f.giro), s = Math.sin(f.giro), dx = x - f.centro.x, dy = y - f.centro.y, u = dx * c + dy * s, v = -dx * s + dy * c;
  for (const [t, px, py, l, fo, a, suelo, arriba] of FUERTE.piezas) {
    if (t !== 'muro' && t !== 'machon' && t !== 'torreon' && t !== 'subida') continue;
    const ca = Math.cos(a), sa = Math.sin(a), lu = (u - px) * ca + (v - py) * sa, lv = -(u - px) * sa + (v - py) * ca;
    if (Math.abs(lu) <= l / 2 && Math.abs(lv) <= fo / 2) return t === 'subida' ? suelo + (arriba - suelo) * (lu / l + 0.5) : arriba;
  }
  return null;
}

/** Lo ocupado del plano para nacer, cada metro: lo construido, las cercas, la roca y las manzanas; para el defensor, también lo de fuera. */
let ocupadoYa: ReturnType<typeof hacerOcupado> | undefined;
function hacerOcupado() {
  const x0 = FUERTE.suelo.x0 - 250, y0 = FUERTE.suelo.y0 - 250, n = 950, rejilla = { atacante: new Uint8Array(n * n), defensor: new Uint8Array(n * n) };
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
    const u = (x0 + i + 0.5) / k, v = (y0 + j + 0.5) / k, c = RELIEVE_FUERTE.clase(u, v);
    if (c >= 3) for (const r of Object.values(rejilla)) r[j * n + i] = 1;
    if (RELIEVE_FUERTE.dentro(u, v) < 0.99) rejilla.defensor[j * n + i] = 1;
  }
  return { x0, y0, n, rejilla };
}

/** Dónde nace cada escuadra de un bando en el fuerte, en el orden de `medidas` (frente y fondo, m): en el primer sitio del plano donde cabe
 * entera (+1 m) sin pisar nada, ni a otra, ni a las ya desplegadas (`desplegadas`, en el campo), de cara a lo que diga el sitio. Null para la que no cabe en ninguno. */
export function sitiosDeFuerte(spawns: Spawns, lado: 'atacante' | 'defensor', medidas: { frente: number; fondo: number }[], desplegadas: { x: number; y: number; rumbo: number; frente: number; fondo: number }[] = []): ({ x: number; y: number; rumbo: number } | null)[] {
  const { centro, giro } = colocarFuerte(spawns), c = Math.cos(giro), s = Math.sin(giro), ocupado = (ocupadoYa ??= hacerOcupado()), { x0, y0, n } = ocupado, r = ocupado.rejilla[lado].slice();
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

