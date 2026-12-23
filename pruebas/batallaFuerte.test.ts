// El asalto al fuerte con su plano v2 (`src/batalla/campo/fuerte.ts`): cada boca deja pasar una unidad entera (13,65 m: un círculo de 6,3 m
// libre en ella y a 12 m por cada lado, como mide el plano), el servidor llega a la X desde el campamento por la puerta y por la poterna y
// desde la base por la puerta alta y por la rampa, las banderas son las del plano (la base del defensor, bloqueada mientras tenga la X) y, con
// 15 héroes por bando, ninguna escuadra nace sobre nada ni sobre otra, y la del defensor, dentro; también los que se unen después.
import { describe, expect, test } from 'vitest';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import { colocarFuerte, FUERTE, RELIEVE_FUERTE } from '../src/batalla/campo/fuerte';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { fondo, frente } from '../servidor-batalla/reglas';
import { buscarCamino } from '../servidor-batalla/camino';
import { choca, sueloDe } from '../servidor-batalla/solidos';
import { crearBatalla, datosDe, incorporar } from '../servidor-batalla/batalla';
import { create } from '@bufbuild/protobuf';
import { IncorporacionBatallaSchema, LadoId, type IncorporacionBatalla } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { heroe, ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';
const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);

type P = { x: number; y: number };
const t = ticketDe('fuerte'), c = campoDelTicket(t), { noSePisa, solidos } = sueloDe(t, c);
const { centro, giro } = colocarFuerte(c.spawns!), en = ([x, y]: number[]): P => ({ x: centro.x + x! * Math.cos(giro) - y! * Math.sin(giro), y: centro.y + x! * Math.sin(giro) + y! * Math.cos(giro) });
const X = en(FUERTE.banderas.x), BASE = en(FUERTE.banderas.base), CAMPAMENTO = en(FUERTE.banderas.atacante);
/** El medio de la boca `nombre` y sus dos lados a `d` m, el más cercano a `desde` primero. */
const boca = (nombre: string, desde: P, d = 14) => {
  const [, x0, y0, x1, y1] = FUERTE.puertas.find(([n]) => n === nombre)!, p = en([x0, y0]), q = en([x1, y1]), w = Math.hypot(q.x - p.x, q.y - p.y);
  const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, n = { x: -(q.y - p.y) / w, y: (q.x - p.x) / w };
  const a = { x: m.x + n.x * d, y: m.y + n.y * d }, b = { x: m.x - n.x * d, y: m.y - n.y * d };
  return { m, lados: Math.hypot(a.x - desde.x, a.y - desde.y) < Math.hypot(b.x - desde.x, b.y - desde.y) ? [a, b] : [b, a] };
};
const UNIDAD = 13.65, ancho = UNIDAD, medio = c.jugable / 2;
const ruta = (...pts: P[]) => pts.slice(1).map((b, i) => { const c = buscarCamino(noSePisa, pts[i]!, b, medio, ancho); return c && [pts[i]!, ...c]; });
/** ¿Cruza el camino (alisado: de punto a punto, en recta) la boca `nombre`, de un lado a otro de ella? */
const cruza = (camino: P[], nombre: string) => {
  const [, x0, y0, x1, y1] = FUERTE.puertas.find(([n]) => n === nombre)!, p = en([x0, y0]), q = en([x1, y1]);
  const lado = (a: P, b: P, r: P) => Math.sign((b.x - a.x) * (r.y - a.y) - (b.y - a.y) * (r.x - a.x));
  return camino.slice(1).some((b, i) => { const a = camino[i]!; return lado(p, q, a) !== lado(p, q, b) && lado(a, b, p) !== lado(a, b, q); });
};

describe('el fuerte v2 en batalla', () => {
  test('cada boca, libre para una unidad entera: en ella y a 12 m por cada lado', () => {
    for (const nombre of ['puerta', 'poterna', 'puerta alta', 'rampa']) {
      const { m, lados } = boca(nombre, X, 12);
      for (const p of [m, ...lados]) expect(choca(solidos, p, 6.3), `${nombre} en (${p.x.toFixed(0)}, ${p.y.toFixed(0)})`).toBe(false);
    }
  });

  test('del campamento a la X, por la puerta y por la poterna', () => {
    const [directo] = ruta(CAMPAMENTO, X);
    expect(directo).not.toBeNull();
    expect(cruza(directo!, 'puerta')).toBe(true);
    const p = boca('poterna', CAMPAMENTO);
    const tramos = ruta(CAMPAMENTO, ...p.lados, X);
    for (const tramo of tramos) expect(tramo).not.toBeNull();
    expect(cruza(tramos[1]!, 'poterna')).toBe(true);
  });

  test('de la base a la X, por la puerta alta y por la rampa', () => {
    const [directo] = ruta(BASE, X);
    expect(directo).not.toBeNull();
    expect(cruza(directo!, 'puerta alta')).toBe(true);
    const r = boca('rampa', BASE);
    const tramos = ruta(BASE, ...r.lados, X);
    for (const tramo of tramos) expect(tramo).not.toBeNull();
    expect(cruza(tramos[1]!, 'rampa')).toBe(true);
  });

  test('las banderas y los suministros del plano; cada bando sale de lo suyo', () => {
    const b = crearBatalla(t, datos, c.spawns!, c.jugable), traz = trazadoDelTicket(t, c.spawns!)!;
    const x = b.banderas!.find((f) => !f.base)!, base = b.banderas!.find((f) => f.base && f.de === 'defensor')!;
    expect(Math.hypot(x.x - X.x, x.y - X.y)).toBeLessThan(1);
    expect([x.dueno, base.bloqueada]).toEqual(['defensor', true]);
    expect(Math.hypot(base.x - BASE.x, base.y - BASE.y)).toBeLessThan(1);
    expect(b.banderas!.some((f) => f.base && f.de === 'atacante')).toBe(true);
    expect(b.suministros!.filter((s) => s.dueno === null)).toHaveLength(2);
    expect(traz.afueras).toHaveLength(2);
    for (const q of b.bloques) expect(Math.hypot(q.x - (q.lado === 'defensor' ? BASE : CAMPAMENTO).x, q.y - (q.lado === 'defensor' ? BASE : CAMPAMENTO).y)).toBeLessThan(80);
  });
});

const TROPAS: [string, number][] = [['hoplitas_ciudadanos', 30], ['arqueros', 20], ['espadachines_bronce', 30]];
const atacante = (i: number) => heroe(`a${i}`, 'A', 'lanza_escudo_redondo', TROPAS) as never, defensor = (i: number) => heroe(`d${i}`, 'D', 'espada_escudo_mediano', TROPAS) as never;
/** Ninguna escuadra de `b` pisa nada ni a otra, y la del defensor está dentro. */
function sinPisar(b: ReturnType<typeof crearBatalla>) {
  const k = CIUDAD3D.metrosPorUl, cg = Math.cos(giro), sg = Math.sin(giro);
  const huellas = b.bloques.map((x) => {
    const f = { x: Math.cos(x.rumbo), y: Math.sin(x.rumbo) }, l = { x: -f.y, y: f.x }, pts: P[] = [];
    for (let a = -frente(x) / 2; a <= frente(x) / 2; a += 1) for (let d = -fondo(x) / 2; d <= fondo(x) / 2; d += 1) pts.push({ x: x.x + l.x * a + f.x * d, y: x.y + l.y * a + f.y * d });
    return pts;
  });
  b.bloques.forEach((x, i) => {
    for (const p of huellas[i]!) {
      expect(choca(solidos, p, 0.3), `${x.id} pisa algo`).toBe(false);
      const dx = p.x - centro.x, dy = p.y - centro.y, u = (dx * cg + dy * sg) / k, v = (-dx * sg + dy * cg) / k;
      expect(RELIEVE_FUERTE.clase(u, v), `${x.id} pisa roca o una manzana`).toBeLessThan(3);
      if (x.lado === 'defensor') expect(RELIEVE_FUERTE.dentro(u, v), `${x.id} nace fuera`).toBeGreaterThan(0.5);
    }
    // ni encima de otra: su centro, fuera de las huellas de las demás
    for (let j = 0; j < i; j++) expect(huellas[j]!.some((p) => Math.hypot(p.x - x.x, p.y - x.y) < 1), `${x.id} sobre ${b.bloques[j]!.id}`).toBe(false);
  });
}

test('15 contra 15: cada escuadra nace donde cabe, sin pisar nada ni a otra; la del defensor, dentro', () => {
  const t15 = ticketDe('fuerte');
  for (let i = 1; i < 15; i++) { t15.atacante!.participantes.push(atacante(i)); t15.defensor!.participantes.push(defensor(i)); }
  const b = crearBatalla(t15, datos, c.spawns!, c.jugable);
  expect(b.bloques.length).toBeGreaterThanOrEqual(90);
  sinPisar(b);
});

test('los que se unen: en la preparación, junto a los suyos sin pisar nada; empezada, el defensor, junto a su base', () => {
  const t8 = ticketDe('fuerte');
  for (let i = 1; i < 8; i++) { t8.atacante!.participantes.push(atacante(i)); t8.defensor!.participantes.push(defensor(i)); }
  const b = crearBatalla(t8, datos, c.spawns!, c.jugable), incs: IncorporacionBatalla[] = [];
  const unir = (lado: LadoId, p: never, placas?: typeof c.spawns) => { incs.push(create(IncorporacionBatallaSchema, { lado, participante: p })); return incorporar(b, t8, incs, datos, placas, c.spawns); };
  for (let i = 8; i < 15; i++) { unir(LadoId.ATACANTE, atacante(i), c.spawns); unir(LadoId.DEFENSOR, defensor(i), c.spawns); }
  b.t = 60;
  const tarde = [20, 21].flatMap((i) => unir(LadoId.DEFENSOR, defensor(i)));
  expect(b.bloques.length).toBeGreaterThanOrEqual(96);
  sinPisar(b);
  for (const x of tarde) expect(Math.hypot(x.x - BASE.x, x.y - BASE.y), `${x.id} lejos de su base`).toBeLessThan(120);
});
