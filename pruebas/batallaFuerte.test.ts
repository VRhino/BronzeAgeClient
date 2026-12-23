// El asalto al fuerte con su plano v2 (`src/batalla/campo/fuerte.ts`): cada boca deja pasar una unidad entera (13,65 m: un círculo de 6,3 m
// libre en ella y a 12 m por cada lado, como mide el plano), el servidor llega a la X desde el campamento por la puerta y por la poterna y
// desde la base por la puerta alta y por la rampa, y las banderas son las del plano: la base del defensor, bloqueada mientras tenga la X.
import { describe, expect, test } from 'vitest';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import { colocarFuerte, FUERTE } from '../src/batalla/campo/fuerte';
import { buscarCamino } from '../servidor-batalla/camino';
import { choca, sueloDe } from '../servidor-batalla/solidos';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { ticketDe } from './batalla/tickets';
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
