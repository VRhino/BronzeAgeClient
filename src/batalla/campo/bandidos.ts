// Los campamentos de bandidos con escena (Víctor, 2026-12-23): el de nivel 1, «Los merodeadores», el tutorial de combate de un héroe que va
// solo, y los nueve de los niveles 2 a 5; cada uno en su plano (`bandidos-*.json`, en m: x a la derecha e y hacia abajo, como el campo). El plano se gira
// para que su placa caiga en la del atacante; nunca se refleja. Lo mismo en el servidor (lo que no se pisa, los grupos, el suministro, la
// bandera y los carros) y en el navegador (lo que se pinta).
import type { BattleTicket } from '../../contrato/gen/bronzeage/v1/battle_pb';
import type { RelieveDeAldea } from '../../ciudad3d/estado';
import type { Rect } from '../../../servidor-batalla/protocolo';
import { azar, manchas } from '../../mundo3d/ruido';
import { aplanarEn, LLANO, mediasDe } from './aldea';
import { alturaDelCampo, PARAMETROS, zonaDelCampo, ZONA, type Campo, type P, type Spawns } from './generador';
import type { Trazado } from './pueblo';
import escena1 from './bandidos-1.json';
import emboscada from './bandidos-2-emboscada.json';
import pasoEstrecho from './bandidos-2-paso.json';
import carrosQueHuyen from './bandidos-2-carros.json';
import guarida from './bandidos-3-guarida.json';
import rescate from './bandidos-3-rescate.json';
import caudillo from './bandidos-4-caudillo.json';
import campamentoDelCaudillo from './bandidos-4-campamento.json';
import fortaleza from './bandidos-5-fortaleza.json';
import hogueras from './bandidos-5-hogueras.json';

type XY = number[];
/** Una escena de un campamento de bandidos: lo que lleva su plano. */
export interface EscenaDeBandidos {
  nombre: string;
  /** Lo que tiene que hacer el jugador, en la preparación. */
  objetivo?: string;
  centro: XY;
  lado: number;
  placa: XY;
  /** La zona de despliegue del atacante, centrada en su placa: de lado a lado, de fondo y hacia dónde mira. */
  despliegue: { ancho: number; fondo: number; mira: XY };
  caminos: { ancho: number; fuerza: number; puntos: XY[] }[];
  /** No se pisan. */
  rocas: XY[][];
  /** El río que cruza el campo de lado a lado (el eje, con la x siempre a más): no se pisa salvo en sus vados ([x del centro, ancho]). */
  rio?: { eje: XY[]; ancho: number; vados: XY[] };
  /** Elipses: centro y semiejes. */
  bosques: XY[];
  /** Tramos que no se cruzan. */
  barricadas: XY[][];
  /** Tramos que no se cruzan, con la empalizada de los campamentos de los pueblos. */
  empalizadas?: XY[][];
  /** [x, y, radio]: una valla baja en arco que no se cruza, abierta unos 12 m hacia +y. */
  corral?: number[];
  /** Tramos que no se cruzan, con un muro de piedra viejo. */
  muros?: XY[][];
  /** [qué, x, y, largo, fondo, giro]: no se pisan. */
  piezas: [string, number, number, number, number, number][];
  botin: XY[];
  /** De nadie al empezar. */
  suministros: XY[];
  /** La base del defensor: se toma en 30 s; a los 3 s de tomarla, salen todos. */
  bandera?: XY;
  /** [letra, x, y]: las banderas del defensor, que se toman en 60 s; la última es su base, cerrada mientras tenga alguna de las otras. */
  banderas?: [string, number, number][];
  /** Las hogueras: se apagan en 15 s y no se vuelven a encender; con las tres apagadas, gana el atacante. Cada una encendida llama a un grupo
   * de cada oleada, que sale de su `sale`. */
  hogueras?: { en: XY; sale: XY }[];
  /** Los refuerzos: a los 30 s de la alarma y luego cada `cada` s, hasta `max` grupos; con banderas, uno desde `sale` mientras tengan alguna
   * de las de fuera; con hogueras, uno por cada encendida. */
  oleada?: { tropa: string; hombres: number; cada: number; max: number; sale?: XY };
  /** [x0, y0, x1, y1]: si el atacante la pisa, saltan los escondidos. */
  trampa?: number[];
  /** Donde dan vueltas los pájaros: la pista de los escondidos. */
  pajaros?: XY[];
  /** Los carros del defensor, que van solos por el camino principal hasta `salida` y escapan por ella; o, con `casa`, los robados al atacante, que
   * están quietos hasta que él los toma y entonces vuelven solos por el camino principal, al revés, hasta `casa`. */
  carros?: XY[];
  salida?: XY;
  casa?: XY;
  /** El grupo que lleva al caudillo: si deja de estar activo, gana el atacante (con hogueras, no). */
  caudillo?: number;
  /** Cada grupo, quieto en su sitio hasta que ve a alguien (de frente, ±70° con `frente` m; si no, `espalda`) o pierde un hombre; con
   * `guarda`, solo sale a por quien entra a tantos m de su sitio y luego vuelve; `oculto`, escondido hasta que se alerta; `carro`, el que escolta;
   * `oye`, se alerta tantos s después de la alarma de la batalla; `patrulla`, anda ida y vuelta por esos puntos hasta alertarse; `ruta`, ya
   * alertado, corre por esos puntos hasta tener a alguien cerca; `sale`, se alerta a tantos s de empezar y va andando hasta tener a alguien a 40 m;
   * `sigue`, ya alertado, va detrás de ese grupo mientras no tenga a nadie cerca; `puesto`, guarda esa bandera (u hoguera) mientras sea suya;
   * `forma`, la formación en que empieza y se queda. */
  grupos: { tropa: string; hombres: number; en: XY; rumbo: number; frente: number; espalda: number; guarda?: number; oculto?: boolean; carro?: number; oye?: number; patrulla?: XY[]; ruta?: XY[]; sale?: number; sigue?: number; puesto?: number; forma?: string }[];
  /** Hacia dónde huyen. */
  huida: XY;
}
export const ESCENA_BANDIDOS_1 = escena1 as EscenaDeBandidos;
/** Las escenas de cada nivel; los que no tienen, con su plantilla (`batalla.ts`). */
const ESCENAS: Record<number, EscenaDeBandidos[]> = { 1: [ESCENA_BANDIDOS_1], 2: [emboscada, pasoEstrecho, carrosQueHuyen] as EscenaDeBandidos[], 3: [guarida, rescate] as unknown as EscenaDeBandidos[], 4: [caudillo, campamentoDelCaudillo] as unknown as EscenaDeBandidos[], 5: [fortaleza, hogueras] as unknown as EscenaDeBandidos[] };

/** El campamento colocado en el campo: el origen del plano en `centro`, girado `giro` (a 1 m por ul, para `pintarRelieve`). */
export interface CampamentoDeBandidos {
  escena: EscenaDeBandidos;
  centro: P;
  giro: number;
  metrosPorUl: number;
  en(q: XY): P;
  rocas: P[][];
  /** Las rocas, en m del plano, para pintarlas (clase 3). */
  relieve: RelieveDeAldea;
  despliegue: Rect;
  huida: P;
  /** La trampa, en el campo. */
  trampa?: P[];
  /** Cada carro y los puntos del camino principal que le quedan hasta la salida (o hasta casa). */
  carros: { en: P; huye: P[] }[];
  casa?: P;
  /** Los tramos del corral y los de los muros. */
  corral: { a: P; b: P }[];
  muros: { a: P; b: P }[];
}

/** La escena de un campamento: siempre la misma para la misma id (la del ticket y la del mapa son la misma, `ids::bandidos` del motor). */
export function escenaDelCampamento(id: string, nivel: number): EscenaDeBandidos | null {
  const escenas = ESCENAS[nivel];
  if (!escenas) return null;
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return escenas[(h >>> 0) % escenas.length]!;
}

/** La escena del ticket: un campamento de bandidos con el defensor vacío (los pone el servidor) y de un nivel con escenas. */
export function escenaDeBandidos(t: BattleTicket): EscenaDeBandidos | null {
  const c = t.contextoEstrategico?.tipo, d = t.defensor;
  if (c?.case !== 'campamentoBandidos' || d?.participantes.length || d?.escuadrasSinHeroe.length) return null;
  return escenaDelCampamento(c.value.campamentoId, c.value.nivel);
}

/** A qué distancia del centro del campo van las placas (m): la del centro del plano a la suya. */
export const distanciaDeBandidos = (E: EscenaDeBandidos) => Math.hypot(E.placa[0]! - E.centro[0]!, E.placa[1]! - E.centro[1]!);

export function enPoligono(poligono: P[], p: P): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i]!, b = poligono[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro;
  }
  return dentro;
}

const aSegmento = (p: P, a: P, b: P) => {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
};
const alBorde = (poligono: P[], p: P) => Math.min(...poligono.map((a, i) => aSegmento(p, a, poligono[(i + 1) % poligono.length]!)));
const xy = (q: XY): P => ({ x: q[0]!, y: q[1]! });

/** El camino por sus puntos, en curva (Catmull-Rom centrípeta, sin picos ni lazos), un punto por metro. */
function curva(ps: XY[]): P[] {
  const v = ps.map(xy), fuera: P[] = [];
  const t = (a: P, b: P) => Math.max(1e-3, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)));
  const mezcla = (a: P, b: P, ta: number, tb: number, u: number): P => ({ x: ((tb - u) * a.x + (u - ta) * b.x) / (tb - ta), y: ((tb - u) * a.y + (u - ta) * b.y) / (tb - ta) });
  for (let i = 0; i + 1 < v.length; i++) {
    const p0 = v[Math.max(0, i - 1)]!, p1 = v[i]!, p2 = v[i + 1]!, p3 = v[Math.min(v.length - 1, i + 2)]!;
    const t1 = t(p0, p1), t2 = t1 + t(p1, p2), t3 = t2 + t(p2, p3), n = Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y));
    for (let k = 0; k < n; k++) {
      const u = t1 + ((t2 - t1) * k) / n, a1 = mezcla(p0, p1, 0, t1, u), a2 = mezcla(p1, p2, t1, t2, u), a3 = mezcla(p2, p3, t2, t3, u);
      fuera.push(mezcla(mezcla(a1, a2, 0, t2, u), mezcla(a2, a3, t1, t3, u), t1, t2, u));
    }
  }
  fuera.push(v.at(-1)!);
  return fuera;
}

/** El campamento en el campo: la placa del plano en la del atacante, girado sobre ella hacia el centro del campo. */
export function colocarBandidos(spawns: Spawns, E: EscenaDeBandidos): CampamentoDeBandidos {
  const A = spawns.atacante, M = { x: (A.x + spawns.defensor.x) / 2, y: (A.y + spawns.defensor.y) / 2 };
  const giro = Math.atan2(A.y - M.y, A.x - M.x) - Math.atan2(E.placa[1]! - E.centro[1]!, E.placa[0]! - E.centro[0]!), c = Math.cos(giro), s = Math.sin(giro);
  const centro = { x: A.x - (E.placa[0]! * c - E.placa[1]! * s), y: A.y - (E.placa[0]! * s + E.placa[1]! * c) };
  const en = (q: XY): P => ({ x: centro.x + q[0]! * c - q[1]! * s, y: centro.y + q[0]! * s + q[1]! * c });
  const vector = (q: XY): P => { const d = Math.hypot(q[0]!, q[1]!) || 1; return { x: (q[0]! * c - q[1]! * s) / d, y: (q[0]! * s + q[1]! * c) / d }; };
  const rocasPlano = E.rocas.map((r) => r.map(xy)), todas = rocasPlano.flat(), mira = vector(E.despliegue.mira);
  // cada carro, desde el punto del camino principal más cercano, cada 4 m hasta la salida o hasta casa (en el sentido que sea)
  const camino = E.carros ? curva(E.caminos[0]!.puntos) : [], cerca = (q: P) => camino.reduce((m, c, i) => (Math.hypot(c.x - q.x, c.y - q.y) < Math.hypot(camino[m]!.x - q.x, camino[m]!.y - q.y) ? i : m), 0);
  const carros = (E.carros ?? []).map((q) => {
    const de = cerca(xy(q)), fin = cerca(xy((E.salida ?? E.casa)!)), tramo = de <= fin ? camino.slice(de, fin + 1) : camino.slice(fin, de + 1).reverse();
    const huye = tramo.filter((_, i, l) => i % 4 === 0 || i === l.length - 1).slice(1);
    return { en: en(q), huye: huye.map((p) => en([p.x, p.y])) };
  });
  const t = E.trampa, [cx, cy, cr] = E.corral ?? [];
  const corral = E.corral ? Array.from({ length: 14 }, (_, i) => en([cx! + cr! * Math.cos(1.95 + i * 0.42), cy! + cr! * Math.sin(1.95 + i * 0.42)])) : [];
  return {
    escena: E, centro, giro, metrosPorUl: 1, en,
    rocas: E.rocas.map((r) => r.map(en)),
    relieve: {
      altura: () => 0,
      clase: (u, v) => (rocasPlano.some((r) => enPoligono(r, { x: u, y: v })) ? 3 : 0),
      caja: [Math.min(...todas.map((p) => p.x)), Math.min(...todas.map((p) => p.y)), Math.max(...todas.map((p) => p.x)), Math.max(...todas.map((p) => p.y))],
    },
    despliegue: { ...A, eje: { x: -mira.x, y: -mira.y }, ancho: E.despliegue.ancho, fondo: E.despliegue.fondo },
    huida: vector([E.huida[0]! - E.centro[0]!, E.huida[1]! - E.centro[1]!]),
    ...(t ? { trampa: [[t[0]!, t[1]!], [t[2]!, t[1]!], [t[2]!, t[3]!], [t[0]!, t[3]!]].map(en) } : {}),
    carros,
    ...(E.casa ? { casa: en(E.casa) } : {}),
    corral: corral.slice(1).map((z, i) => ({ a: corral[i]!, b: z })),
    muros: (E.muros ?? []).flatMap((l) => l.slice(1).map((z, i) => ({ a: en(l[i]!), b: en(z) }))),
  };
}

/** Lo de cada vértice del campo en el plano: (u, v) desde su origen, o null fuera de su cuadrado (con `margen` m más). */
function enElPlano(b: CampamentoDeBandidos, margen = 0) {
  const cos = Math.cos(b.giro), sin = Math.sin(b.giro), E = b.escena, medio = E.lado / 2 + margen;
  return (x: number, y: number): P | null => {
    const dx = x - b.centro.x, dy = y - b.centro.y, u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
    return Math.abs(u - E.centro[0]!) <= medio && Math.abs(v - E.centro[1]!) <= medio ? { x: u, y: v } : null;
  };
}

/** ¿Hay agua bajo el plano (con hogueras, también a 80 m de él, de donde salen sus refuerzos), o tanta que no caben las placas? */
export function aguaBajoElPlano(c: Campo, E: EscenaDeBandidos): boolean {
  if (!c.spawns) return true;
  const plano = enElPlano(colocarBandidos(c.spawns, E), E.hogueras ? 80 : 0), n = c.nZonas;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    if ((c.zonas[k] === ZONA.honda || c.zonas[k] === ZONA.somero) && plano(-c.lado / 2 + (i + 0.5) * c.celdaZonas, -c.lado / 2 + (j + 0.5) * c.celdaZonas)) return true;
  }
  return false;
}

/** El relieve que queda bajo el plano: la cuesta del sitio, de `pendiente` m/m como mucho, y sus lomas (la media en `suave` m), de `lomas` m
 * como mucho. Con un río, su vega: casi llana, y en todo el campo (a `radio` m). */
const RELIEVE = { pendiente: 0.12, suave: 30, lomas: 8 }, VEGA = { pendiente: 0.02, lomas: 3, radio: 430 };

/** Deja bajo el plano la cuesta y las lomas de su relieve (`RELIEVE`), y con lo que queda pone los acantilados, que el campo trae sin poner. */
function suavizarBajoElPlano(c: Campo, centro: P, E: EscenaDeBandidos): void {
  const r = E.rio ? VEGA.radio : E.lado * Math.SQRT1_2, { pendiente, lomas } = E.rio ? VEGA : RELIEVE, p = c.pasoAlturas, L = c.lado / 2, media = mediasDe(c, RELIEVE.suave);
  const enElDisco = (f: (x: number, y: number, h: number) => void) => {
    for (let y = -r; y <= r; y += 4) for (let x = -r; x <= r; x += 4) if (Math.hypot(x, y) <= r) f(x, y, media(Math.round((centro.y + y + L) / p), Math.round((centro.x + x + L) / p)));
  };
  // el plano inclinado que mejor le va, y lo que se aparta de él
  let h0 = 0, gx = 0, gy = 0, cuantos = 0, xx = 0, alto = 0;
  enElDisco((x, y, h) => { h0 += h; gx += x * h; gy += y * h; xx += x * x; cuantos++; });
  [h0, gx, gy] = [h0 / cuantos, gx / xx, gy / xx];
  enElDisco((x, y, h) => { alto = Math.max(alto, Math.abs(h - h0 - gx * x - gy * y)); });
  const cuesta = Math.min(1, pendiente / (Math.hypot(gx, gy) || 1)), loma = Math.min(1, lomas / (alto || 1));
  aplanarEn(c, centro, r - LLANO.desde, (i, j) => {
    const g = gx * (-L + i * p - centro.x) + gy * (-L + j * p - centro.y);
    return h0 + g * cuesta + (media(j, i) - h0 - g) * loma;
  });
  const e = c.celdaZonas / 2, max = Math.tan((PARAMETROS.pendiente_max_transitable * Math.PI) / 180), h = (x: number, y: number) => alturaDelCampo(c, x, y);
  for (let k = 0; k < c.zonas.length; k++) {
    const x = -L + ((k % c.nZonas) + 0.5) * c.celdaZonas, y = -L + (Math.floor(k / c.nZonas) + 0.5) * c.celdaZonas;
    if (c.zonas[k] !== ZONA.somero && c.zonas[k] !== ZONA.honda && Math.hypot(h(x + e, y) - h(x - e, y), h(x, y + e) - h(x, y - e)) > max * 2 * e) c.zonas[k] = ZONA.acantilado;
  }
}

/** El cauce de un río: lo que cubre, lo que cubre el vado, el ancho de la ribera y lo que baja el agua de la tierra (m). */
const CAUCE = { hondo: 1.7, vado: 0.35, ribera: 14, baja: 0.7 };

/** Abre el río del plano, de borde a borde del campo: su lecho, su agua al nivel de la tierra que cruza, su ribera y sus zonas. */
function abrirRio(c: Campo, b: CampamentoDeBandidos, { eje, ancho, vados }: NonNullable<EscenaDeBandidos['rio']>): void {
  const n = c.nAlturas, p = c.pasoAlturas, L = c.lado / 2, medio = ancho / 2, enPlano = enElPlano(b, c.lado), suave = (t: number) => { const q = Math.min(1, Math.max(0, t)); return q * q * (3 - 2 * q); };
  // cada 2 m de x: por dónde va, cuánto se tuerce y a qué altura está el agua (la media de la tierra en 60 m de río)
  const puntos = curva(eje), x0 = puntos[0]!.x, y: number[] = [];
  for (let x = x0, i = 0; x <= puntos.at(-1)!.x; x += 2) { while (puntos[i + 1] && puntos[i + 1]!.x < x) i++; y.push(puntos[i]!.y); }
  const tierra = y.map((v, i) => { const q = b.en([x0 + 2 * i, v]); return alturaDelCampo(c, q.x, q.y); });
  const nivel = y.map((_, i) => { const q = tierra.slice(Math.max(0, i - 15), i + 16); return q.reduce((s, h) => s + h, 0) / q.length - CAUCE.baja; });
  /** De un punto del campo: a cuánto está del eje, el nivel del agua allí y a cuánto del vado más cercano (≤ 0, en él). */
  const rio = (x: number, z: number) => {
    const q = enPlano(x, z), i = q ? Math.round((q.x - x0) / 2) : -1;
    if (!q || y[i] === undefined || y[i + 1] === undefined) return null;
    return { d: Math.abs(q.y - y[i]!) / Math.hypot(1, (y[i + 1]! - y[i]!) / 2), nivel: nivel[i]!, alVado: Math.min(...vados.map(([vx, a]) => Math.abs(q.x - vx!) - a! / 2)) };
  };
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const q = rio(-L + i * p, -L + j * p);
    if (!q || q.d > medio + CAUCE.ribera) continue;
    if (q.d > medio) { c.alturas[k] = q.nivel + 0.25 + (c.alturas[k]! - q.nivel - 0.25) * suave((q.d - medio) / CAUCE.ribera); continue; }
    c.lamina[k] = q.nivel;
    c.alturas[k] = q.nivel - (CAUCE.vado + (CAUCE.hondo - CAUCE.vado) * suave(q.alVado / 3)) * (0.6 + 0.4 * Math.min(1, (medio - q.d) / 2.5));
  }
  for (let k = 0; k < c.zonas.length; k++) {
    const q = rio(-L + ((k % c.nZonas) + 0.5) * c.celdaZonas, -L + (Math.floor(k / c.nZonas) + 0.5) * c.celdaZonas);
    if (!q) continue;
    c.aAgua[k] = Math.min(c.aAgua[k]!, Math.max(0, q.d - medio));
    if (q.d <= medio) [c.zonas[k], c.superficie[k]] = [q.alVado <= 1 ? ZONA.somero : ZONA.honda, q.nivel];
  }
}

/** Las zonas sin árboles, matas ni caminos. */
const SIN_NADA = new Set<number>([ZONA.acantilado, ZONA.honda, ZONA.somero]);

/** El campo bajo el plano: su relieve, suavizado (`suavizarBajoElPlano`); el río, abierto; las rocas, alzadas; los caminos, pisados; sin los
 * árboles ni las matas del mundo en el plano, y con los de sus bosques. */
export function alzarBandidos(c: Campo, E: EscenaDeBandidos): void {
  if (!c.spawns) return;
  const b = colocarBandidos(c.spawns, E), plano = enElPlano(b), n = c.nAlturas, p = c.pasoAlturas, L = c.lado / 2;
  suavizarBajoElPlano(c, b.en(E.centro), E);
  if (E.rio) abrirRio(c, b, E.rio);
  // las rocas pueden salirse del cuadrado del plano
  const rocas = E.rocas.map((r) => r.map(xy)), cerca = enElPlano(b, 40);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const q = cerca(-L + i * p, -L + j * p), roca = q && rocas.find((r) => enPoligono(r, q));
    if (!q || !roca) continue;
    // la roca: sube desde su borde en unos 6 m, con lomos y picos
    const d = Math.min(1, alBorde(roca, q) / 6), lomo = 3.5 + 5 * manchas(q.x, q.y, 22, 3) + 2 * manchas(q.x, q.y, 7, 5);
    c.alturas[k] = c.alturas[k]! + (1 - (1 - d) ** 2) * lomo;
  }
  // los caminos: lo pisado, fuerte en medio y desvaído hacia los lados
  for (const { ancho, fuerza, puntos } of E.caminos) for (const s of curva(puntos)) {
    const w = b.en([s.x, s.y]), r = ancho / 2 + 1.5;
    for (let j = Math.max(0, Math.floor((w.y - r + L) / p)); j <= Math.min(n - 1, Math.ceil((w.y + r + L) / p)); j++) {
      for (let i = Math.max(0, Math.floor((w.x - r + L) / p)); i <= Math.min(n - 1, Math.ceil((w.x + r + L) / p)); i++) {
        const d = Math.hypot(-L + i * p - w.x, -L + j * p - w.y), t = Math.min(1, Math.max(0, (d - ancho / 2 + 1) / 2.5)), k = j * n + i;
        c.pisado[k] = Math.max(c.pisado[k]!, fuerza * (1 - t * t * (3 - 2 * t)));
      }
    }
  }
  const pisado = (x: number, y: number) => c.pisado[Math.min(n - 1, Math.max(0, Math.round((y + L) / p))) * n + Math.min(n - 1, Math.max(0, Math.round((x + L) / p)))]!;
  const libre = (x: number, y: number) => { const q = cerca(x, y); return pisado(x, y) < 0.1 && !SIN_NADA.has(zonaDelCampo(c, x, y)) && !(q && rocas.some((r) => enPoligono(r, q) || alBorde(r, q) < 1.5)); };
  const deco: number[] = [];
  for (let k = 0; k < c.decoracion.length; k += 5) if (libre(c.decoracion[k]!, c.decoracion[k + 1]!)) deco.push(...c.decoracion.subarray(k, k + 5));
  c.decoracion = Float32Array.from(deco);
  const arboles: number[] = [];
  for (let k = 0; k < c.arboles.length; k += 2) if (!plano(c.arboles[k]!, c.arboles[k + 1]!) && libre(c.arboles[k]!, c.arboles[k + 1]!)) arboles.push(c.arboles[k]!, c.arboles[k + 1]!);
  // los bosques del plano: un árbol cada unos 5 m, movido al azar
  E.bosques.forEach(([cx, cy, rx, ry], f) => {
    for (let v = -ry!; v <= ry!; v += 5) for (let u = -rx!; u <= rx!; u += 5) {
      const a = u + (azar(f, Math.round(u), Math.round(v)) - 0.5) * 3, e = v + (azar(f + 50, Math.round(u), Math.round(v)) - 0.5) * 3;
      if ((a / rx!) ** 2 + (e / ry!) ** 2 > 1) continue;
      const w = b.en([cx! + a, cy! + e]);
      if (libre(w.x, w.y)) arboles.push(w.x, w.y);
    }
  });
  c.arboles = Float32Array.from(arboles);
  // y en el minimapa: sus rocas (solo por dentro, que lo gris no se pisa), sus caminos y sus bosques
  const e = c.celdaZonas * Math.SQRT1_2;
  for (let k = 0; k < c.zonas.length; k++) {
    const x = -L + ((k % c.nZonas) + 0.5) * c.celdaZonas, y = -L + (Math.floor(k / c.nZonas) + 0.5) * c.celdaZonas, q = cerca(x, y);
    if (!q || SIN_NADA.has(c.zonas[k]!)) continue;
    if (rocas.some((r) => enPoligono(r, q) && alBorde(r, q) > e)) c.zonas[k] = ZONA.acantilado;
    else if (!plano(x, y)) continue;
    else if (pisado(x, y) > 0.3) c.zonas[k] = ZONA.camino;
    else if (E.bosques.some(([cx, cy, rx, ry]) => ((q.x - cx!) / rx!) ** 2 + ((q.y - cy!) / ry!) ** 2 <= 1)) c.zonas[k] = ZONA.bosqueCerrado;
    else if (c.zonas[k] === ZONA.bosqueClaro || c.zonas[k] === ZONA.bosqueCerrado) c.zonas[k] = ZONA.llano;
  }
}

/** Lo que no se pisa del campamento, como el trazado de un pueblo: tiendas, carro y hoguera (cajas), y el borde de las rocas y las
 * barricadas, el corral y los muros (tramos; el dentro de las rocas, `estampar`); las empalizadas, como la del campamento del defensor de un pueblo. Sin banderas ni
 * suministros de bando. */
export function trazadoDeBandidos(spawns: Spawns, E: EscenaDeBandidos): Trazado {
  const b = colocarBandidos(spawns, E), nada = { centro: spawns.atacante, eje: spawns.eje, lado: 0, tramos: [] };
  return {
    aldea: false, nivel: 1, recurso: '', cultivo: null, centro: b.en(E.centro), campos: [], extraccion: null,
    casas: E.piezas.map(([, x, y, largo, fondo, giro]) => ({ ...b.en([x, y]), ancho: largo, fondo, giro: giro + b.giro })),
    cerca: [...b.rocas.flatMap((r) => r.map((a, i) => ({ a, b: r[(i + 1) % r.length]! }))), ...E.barricadas.map(([a, z]) => ({ a: b.en(a!), b: b.en(z!) })), ...b.corral, ...b.muros],
    campamentos: { atacante: nada, defensor: { ...nada, tramos: (E.empalizadas ?? []).flatMap((l) => l.slice(1).map((z, i) => ({ a: b.en(l[i]!), b: b.en(z) }))) } },
    banderas: { atacante: spawns.atacante, defensor: spawns.defensor, centro: b.en(E.centro) },
    suministros: { atacante: spawns.atacante, defensor: spawns.defensor },
    bandidos: b,
  };
}
