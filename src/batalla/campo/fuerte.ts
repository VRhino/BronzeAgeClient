// El fuerte de una avanzada (etapa 2) con su plano v2 (Víctor, 2026-12-23: «como estos son planos fijos me valen ambos»): dos zonas sobre un
// cerro, la baja con la X y la alta con la base del defensor, un cortado de roca al este, el muro de piedra transitable con sus torres, un
// torreón en cada boca y las subidas por dentro. Los datos salen de `pruebas/planos-aldea/avanzadas2.py --escena` (`fuerte-v2.json`, en metros
// del plano) y los usan la batalla (lo que no se pisa, el relieve, las banderas y las placas) y la visita (`ciudad3d/avanzada.ts`). Por ahora
// el muro es un sólido y las puertas están abiertas: ni se anda por el muro ni se cierran.
import type { BattleTicket } from '../../contrato/gen/bronzeage/v1/battle_pb';
import { CIUDAD3D } from '../../ciudad3d/config';
import type { RelieveDeAldea } from '../../ciudad3d/estado';
import { aplanarEn } from './aldea';
import type { Campo, P, Spawns } from './generador';
import type { Caja, Trazado } from './pueblo';
import datos from './fuerte-v2.json';

type XY = number[];
/** `fuerte-v2.json`: el suelo cada `paso` m desde (x0, y0) (la altura, en pasos de 0,2 m desde el '0'; la clase: 0 fuera, 1 dentro, 2 calle o
 * camino, 3 roca); las piezas [qué, x, y, largo, fondo, giro, suelo, arriba] (+v hacia fuera; en la subida, +u hacia arriba); los edificios
 * [qué, x, y, largo, fondo, giro, suelo]; lo de fuera [qué, x, y, giro, suelo]; la empalizada del campamento [x0, y0, x1, y1]; las bocas
 * [nombre, x0, y0, x1, y1]; las banderas, los suministros y la placa de cada bando. */
export interface DatosDeFuerte {
  suelo: { x0: number; y0: number; paso: number; alturas: string[]; clases: string[] };
  piezas: [string, number, number, number, number, number, number, number][];
  edificios: [string, number, number, number, number, number, number][];
  cobertura: [string, number, number, number, number][];
  empalizada: [number, number, number, number][];
  puertas: [string, number, number, number, number][];
  banderas: { x: XY; base: XY; atacante: XY };
  suministros: { atacante: XY; alta: XY; oeste: XY; este: XY };
  placas: { atacante: XY; defensor: XY };
}
export const FUERTE = datos as unknown as DatosDeFuerte;

const k = CIUDAD3D.metrosPorUl;

/** ¿Es la batalla del asalto a un fuerte? */
export function esFuerte(t: BattleTicket): boolean {
  const c = t.contextoEstrategico?.tipo;
  return c?.case === 'avanzada' && c.value.etapa === 2;
}

/** A qué distancia del centro del campo van las placas (m): la mitad de la que hay entre las del plano. */
export const DISTANCIA_FUERTE = Math.hypot(FUERTE.placas.atacante[0]! - FUERTE.placas.defensor[0]!, FUERTE.placas.atacante[1]! - FUERTE.placas.defensor[1]!) / 2;

/** El relieve del fuerte, en ul desde el origen del plano: el cerro, sus dos zonas y su clase (la de la roca, 3, no se pisa). */
export const RELIEVE_FUERTE: RelieveDeAldea = (() => {
  const { x0, y0, paso, alturas, clases } = FUERTE.suelo, nx = alturas[0]!.length, ny = alturas.length;
  const h = (i: number, j: number) => (alturas[Math.min(ny - 1, Math.max(0, j))]!.charCodeAt(Math.min(nx - 1, Math.max(0, i))) - 48) * 0.2;
  return {
    altura(u, v) {
      const x = (u * k - x0) / paso, y = (v * k - y0) / paso;
      if (x < 0 || y < 0 || x > nx - 1 || y > ny - 1) return 0;
      const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
      return ((h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b) / k;
    },
    clase(u, v) {
      const i = Math.round((u * k - x0) / paso), j = Math.round((v * k - y0) / paso);
      return i < 0 || j < 0 || i >= nx || j >= ny ? 0 : Number(clases[j]![i]);
    },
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

/** El trazado de la batalla del fuerte: lo que no se pisa (el muro, sus machones, torres y subidas, los pilares de cada torreón, que deja la
 * boca libre, los edificios y lo de fuera; la roca, por su clase), las banderas (la X, la base del defensor y la del atacante, en su
 * campamento), los suministros (el de cada bando y dos de nadie) y los campamentos: el del atacante con su empalizada; el defensor sale de su base. */
export function trazadoDeFuerte(spawns: Spawns): Trazado {
  const { centro, giro } = colocarFuerte(spawns), c = Math.cos(giro), s = Math.sin(giro);
  const en = (q: XY): P => ({ x: centro.x + q[0]! * c - q[1]! * s, y: centro.y + q[0]! * s + q[1]! * c });
  const caja = (x: number, y: number, ancho: number, fondo: number, a: number): Caja => ({ ...en([x, y]), ancho, fondo, giro: a + giro });
  const casas: Caja[] = [];
  for (const [t, x, y, l, f, a] of FUERTE.piezas) {
    if (t === 'torreon') for (const lado of [-1, 1]) casas.push(caja(x + Math.cos(a) * lado * (l / 2 - 1.5), y + Math.sin(a) * lado * (l / 2 - 1.5), 3, f, a));
    else if (t !== 'hoja') casas.push(caja(x, y, l, f, a));
  }
  for (const [, x, y, l, f, a] of FUERTE.edificios) casas.push(caja(x, y, l, f, a));
  for (const [t, x, y, a] of FUERTE.cobertura) casas.push(caja(x, y, ...COBERTURA[t]!, a));
  const [cx, cy] = FUERTE.banderas.atacante as [number, number], hacia = en([FUERTE.placas.atacante[0]! - cx, FUERTE.placas.atacante[1]! - cy]);
  const d = Math.hypot(hacia.x - centro.x, hacia.y - centro.y);
  return {
    aldea: false, nivel: 2, recurso: '', cultivo: null, centro: en([0, 0]), casas, cerca: [], campos: [], extraccion: null,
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
