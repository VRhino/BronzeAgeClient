// Las escalas del fuerte (docs/Batallas_Por_Individuos.md, «Las escalas»): una milicia coge un juego, lo apoya en un tramo vacío y sube por
// él; en uno defendido, la rechazan y se la tiran; quien trepa no pega y recibe más; con la escala a cuestas no se corre, ni se tira, ni se
// forma muro de escudos; a la segunda caída se rompe; la que huye la suelta y otra la coge; el defensor de la IA acude a ella; quien huye
// de arriba baja por la suya; y si cae con el atacante arriba, este se queda arriba. En la ciudadela, igual: con sus 4 juegos se toma un
// tramo, y en una batalla de la IA nadie se queda en otro piso que su escuadra.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { cogerEscala, escalarMuro, ponerMuro, trepa } from '../servidor-batalla/muro';
import { cabezaDe, ESCALA, pieDe, pisaEn, sitioDeEscala, type Escala } from '../servidor-batalla/escalas';
import { aCorrer, formar, ordenar, paso, pisable, pisoDe, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import type { Etapa } from '../src/batalla/campo/fuerte';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);

/** Una batalla del fuerte (o de la ciudadela, `mesa`) con las escuadras `at` y `de`, ya empezada y mandada a mano; con `ia`, la del defensor
 * la manda la IA (con `'todos'`, las dos). */
function fuerte(at: [string, number][], de: [string, number][], ia: boolean | 'todos' = false, mesa: 'fuerte' | 'ciudadela' = 'fuerte'): Batalla {
  const t = create(BattleTicketSchema, { battleId: 'escalas', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', de)] },
    contextoEstrategico: { tipo: MESAS[mesa]!.contexto } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  ponerMuro(b, c.spawns!, (mesa === 'ciudadela' ? 3 : 2) as Etapa);
  for (const x of b.bloques) x.mando = ia === 'todos' || (ia && x.lado === 'defensor') ? { ia: x.lado } : ({ humano: 'yo' } as never);
  return b;
}
const de = (b: Batalla, lado: string, n = 0) => b.bloques.filter((x) => x.lado === lado)[n]!;
function poner(x: Bloque, p: P, piso: number, rumbo: number) {
  Object.assign(x, { x: p.x, y: p.y, piso, rumbo, orden: { quieto: true }, cola: [], hombres: undefined, rastro: undefined, ruta: undefined });
}
const rincon = (b: Batalla, k = 0) => ({ x: b.jugable / 2 - 15 - k * 25, y: b.jugable / 2 - 15 });
const correr = (b: Batalla, s: number, cada?: () => boolean | void) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (cada?.()) return i * REGLAS.paso; } return s; };
/** Un sitio del muro de fuera donde vale una escala (el `n`-ésimo): dónde pinchar y la caja de la escala. */
function sitio(b: Batalla, n = 0): { p: P; c: NonNullable<ReturnType<typeof sitioDeEscala>>['c'] } {
  const q = b.pisos!, vale = q.muros.filter((m) => m.fuera).map((m) => ({ p: { x: m.x, y: m.y }, s: sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), m, []) })).filter((x) => x.s?.vale);
  return { p: vale[n]!.p, c: vale[n]!.s!.c };
}
const juego = (b: Batalla, k = 0): Escala => b.escalas![k]!;
const hacia = (c: { giro: number }, p: P, d: number): P => ({ x: p.x + Math.cos(c.giro) * d, y: p.y + Math.sin(c.giro) * d });
/** La escuadra `a`, a 20 m del pie del sitio `s`, con el juego `k` a sus pies: lo coge, lo lleva y lo apoya. Devuelve los s que tardó en apoyarlo desde que llegó. */
function apoyar(b: Batalla, a: Bloque, s: ReturnType<typeof sitio>, k = 0): number {
  const cerca = hacia(s.c, pieDe(s.c), -20);
  poner(a, cerca, 1, s.c.giro);
  Object.assign(juego(b, k), { x: cerca.x, y: cerca.y });
  expect(cogerEscala(b, 'yo', a.id, juego(b, k).id)).toBeNull();
  correr(b, 3);
  expect(juego(b, k).estado).toBe('llevada');
  expect(escalarMuro(b, 'yo', a.id, s.p)).toBeNull();
  correr(b, 60, () => juego(b, k).estado === 'apoyando');
  const t = correr(b, 20, () => juego(b, k).estado === 'puesta');
  expect(juego(b, k).estado).toBe('puesta');
  return t;
}
/** Un punto del paso del muro, `d` m por dentro de la cabeza de la escala. */
const arriba = (c: ReturnType<typeof sitio>['c'], d: number) => hacia(c, cabezaDe(c), d);
const pisos = (x: Bloque) => (x.hombres ?? []).reduce<Record<number, number>>((m, h) => ((m[pisoDe(h)] = (m[pisoDe(h)] ?? 0) + 1), m), {});

describe('las escalas', { timeout: 120_000 }, () => {
  test('una milicia toma por escalas un tramo vacío: la apoya en 5 s y sus 25 hombres están arriba en unos 25 s', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), s = sitio(b);
    poner(de(b, 'defensor'), rincon(b), 1, 0);
    expect(apoyar(b, a, s)).toBeCloseTo(ESCALA.apoyar, 0);
    expect(ordenar(b, 'yo', a.id, { mover: arriba(s.c, 3), piso: 2 })).toBeNull();
    const t = correr(b, 60, () => a.hombres!.every((h) => pisoDe(h) === 2));
    expect(pisos(a)).toEqual({ 2: 25 });
    expect(t).toBeGreaterThan(15);
    expect(t).toBeLessThan(35);
  });

  test('en un tramo defendido, el defensor rechaza a los que suben y tira la escala', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = sitio(b);
    poner(d, arriba(s.c, 2), 2, s.c.giro + Math.PI);
    correr(b, 1);
    apoyar(b, a, s);
    expect(ordenar(b, 'yo', a.id, { mover: arriba(s.c, 3), piso: 2 })).toBeNull();
    let pegan = 0;
    correr(b, 120, () => {
      const hs = a.hombres ?? [];
      pegan += (a.golpean ?? []).filter((i) => hs[i] && trepa(b, hs[i])).length;
      return juego(b).estado !== 'puesta';
    });
    expect(juego(b).estado).toBe('suelo');
    expect(juego(b).caidas).toBe(1);
    expect(a.soldados).toBeLessThan(25);
    expect(a.hombres!.filter((h) => pisoDe(h) === 2).length).toBeLessThan(5);
    expect(pegan).toBe(0);
  });

  test('quien trepa recibe un 50 % más', () => {
    // la misma pelea dos veces: una escuadra en la escala, a medio subir, y otra que le ataca desde el pie; la segunda, sin el 50 %
    const recibido = () => {
      const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = sitio(b);
      apoyar(b, a, s);
      a.columnas = 5;
      poner(a, hacia(s.c, s.c, 0.5), 3, s.c.giro + Math.PI);
      poner(d, hacia(s.c, s.c, -6), 1, s.c.giro);
      expect(ordenar(b, 'yo', d.id, { atacar: a.id })).toBeNull();
      // el primer golpe: hasta él, las dos peleas son la misma
      const herida = () => (a.heridas ?? []).reduce((t, x) => t + x, 0);
      correr(b, 20, () => herida() > 0);
      expect(a.hombres!.filter((h) => trepa(b, h)).length).toBeGreaterThan(0);
      return herida();
    };
    const con = recibido(), dano = ESCALA.dano;
    ESCALA.dano = 1;
    const sin = recibido();
    ESCALA.dano = dano;
    expect(sin).toBeGreaterThan(0);
    expect(con / sin).toBeCloseTo(dano);
  });

  test('con la escala a cuestas no se corre, no se tira ni se forma muro de escudos; la caballería no la coge', () => {
    const b = fuerte([['milicia_lanceros', 25], ['arqueros', 20], ['exploradores_caballo', 10]], [['milicia_lanceros', 25]]), [a, t, c] = [0, 1, 2].map((n) => de(b, 'atacante', n));
    a.permitidas.push('muro_escudos');
    for (const [x, k] of [[a, 0], [t, 1]] as const) {
      Object.assign(juego(b, k), { x: x.x, y: x.y });
      expect(cogerEscala(b, 'yo', x.id, juego(b, k).id)).toBeNull();
    }
    expect(cogerEscala(b, 'yo', c.id, juego(b, 2).id)).toBe('no_a_pie');
    correr(b, 1);
    expect(aCorrer(b, 'yo', a.id, true)).toBe('con_escala');
    expect(formar(b, 'yo', a.id, 'muro_escudos')).toBe('con_escala');
    expect(ordenar(b, 'yo', a.id, { mover: { x: a.x + 20, y: a.y }, correr: true })).toBeNull();
    expect('mover' in a.orden && a.orden.correr).toBe(false);
    // los arqueros, a tiro de una escuadra enemiga
    const d = de(b, 'defensor');
    poner(d, { x: t.x + 40, y: t.y }, 1, Math.PI);
    let tiros = 0;
    correr(b, 10, () => void (tiros += t.disparos?.length ?? 0));
    expect(tiros).toBe(0);
  });

  test('a la segunda caída se rompe; la escuadra que huye suelta la suya y otra la coge', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = sitio(b);
    poner(d, rincon(b), 1, 0);
    apoyar(b, a, s);
    poner(a, rincon(b, 1), 1, 0);
    poner(d, arriba(s.c, 2), 2, s.c.giro + Math.PI);
    juego(b).caidas = 1;
    correr(b, 10, () => juego(b).estado !== 'puesta');
    expect(juego(b).estado).toBe('rota');
    expect(cogerEscala(b, 'yo', a.id, juego(b).id)).toBe('sin_escala');

    const b2 = fuerte([['milicia_lanceros', 25], ['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), [x, y] = [de(b2, 'atacante'), de(b2, 'atacante', 1)];
    poner(de(b2, 'defensor'), rincon(b2), 1, 0);
    Object.assign(juego(b2), { x: x.x, y: x.y });
    expect(cogerEscala(b2, 'yo', x.id, juego(b2).id)).toBeNull();
    correr(b2, 1);
    expect(juego(b2).lleva).toBe(x.id);
    [x.heroe, x.moral] = [undefined, 0];
    correr(b2, 10, () => juego(b2).estado === 'suelo');
    expect(juego(b2).estado).toBe('suelo');
    expect(cogerEscala(b2, 'yo', y.id, juego(b2).id)).toBeNull();
    correr(b2, 60, () => juego(b2).estado === 'llevada');
    expect(juego(b2).lleva).toBe(y.id);
  });

  test('el defensor de la IA manda una escuadra a la cabeza de la escala que se apoya', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25], ['milicia_lanceros', 25], ['milicia_lanceros', 25]], true), a = de(b, 'atacante'), s = sitio(b);
    apoyar(b, a, s);
    let va = false;
    correr(b, 6, () => (va = b.bloques.some((x) => x.lado === 'defensor' && 'mover' in x.orden && x.orden.piso === 2 && Math.hypot(x.orden.mover.x - cabezaDe(s.c).x, x.orden.mover.y - cabezaDe(s.c).y) < 1)));
    expect(va).toBe(true);
  });

  test('arriba: quien huye baja por su escala; y si se la tiran con la escuadra arriba, nadie de arriba cambia de piso', () => {
    for (const huye of [true, false]) {
      const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]]), a = de(b, 'atacante'), d = de(b, 'defensor'), s = sitio(b);
      poner(d, rincon(b), 1, 0);
      apoyar(b, a, s);
      // arriba, junto a la escala o 24 m a lo largo del paso, lejos de su cabeza y de quien la tira
      const lado = { x: -Math.sin(s.c.giro), y: Math.cos(s.c.giro) }, lejos = [24, -24].map((k) => ({ x: arriba(s.c, 3).x + lado.x * k, y: arriba(s.c, 3).y + lado.y * k })).find((q) => pisable(b, q, 2))!;
      expect(ordenar(b, 'yo', a.id, { mover: huye ? arriba(s.c, 3) : lejos, piso: 2 })).toBeNull();
      correr(b, 60, () => a.hombres!.every((h) => pisoDe(h) !== 1 && !trepa(b, h)) && Math.hypot(a.x - (huye ? arriba(s.c, 3) : lejos).x, a.y - (huye ? arriba(s.c, 3) : lejos).y) < 1);
      // arriba: en el paso o en lo de arriba de la escala (los dos pisos)
      expect(pisos(a)[1] ?? 0).toBe(0);
      if (huye) {
        [a.heroe, a.moral] = [undefined, 0];
        correr(b, 40, () => a.hombres!.every((h) => pisoDe(h) === 1));
        expect(pisos(a)).toEqual({ 1: a.soldados });
      } else {
        poner(d, arriba(s.c, 2), 2, s.c.giro + Math.PI);
        let salta = 0;
        correr(b, 20, () => void (salta += a.hombres!.filter((h) => pisoDe(h) === 1).length + (pisoDe(a) === 1 ? 1 : 0)));
        expect(juego(b).estado).toBe('suelo');
        expect(salta).toBe(0);
      }
    }
  });
});

describe('la ciudadela', { timeout: 300_000 }, () => {
  test('con sus 4 juegos, una milicia toma por escalas un tramo vacío de la muralla de la ciudad', () => {
    const b = fuerte([['milicia_lanceros', 25]], [['milicia_lanceros', 25]], false, 'ciudadela'), a = de(b, 'atacante'), s = sitio(b);
    expect(b.escalas).toHaveLength(ESCALA.juegos.ciudadela);
    expect(b.escalas!.every((e) => pisable(b, e))).toBe(true); // donde se pueden coger
    poner(de(b, 'defensor'), rincon(b), 1, 0);
    apoyar(b, a, s);
    expect(ordenar(b, 'yo', a.id, { mover: arriba(s.c, 3), piso: 2 })).toBeNull();
    correr(b, 60, () => a.hombres!.every((h) => pisoDe(h) === 2));
    expect(pisos(a)).toEqual({ 2: 25 });
  });

  test('en una batalla de la IA, nadie se queda en otro piso que su escuadra fuera de una subida', () => {
    const b = fuerte([['hoplitas_ciudadanos', 30], ['espadachines_bronce', 30], ['arqueros', 20]], [['espadachines_bronce', 30], ['honderos', 20], ['lanceros_pesados', 20]], 'todos', 'ciudadela');
    const fuera = new Map<object, number>();
    let peor = 0;
    correr(b, 300, () => {
      for (const x of b.bloques) for (const h of x.hombres ?? []) {
        const solo = pisoDe(h) !== 3 && pisoDe(x) !== 3 && !(pisoDe(h) & pisoDe(x));
        fuera.set(h, solo ? (fuera.get(h) ?? 0) + REGLAS.paso : 0);
        peor = Math.max(peor, fuera.get(h)!);
      }
    });
    expect(peor).toBeLessThan(10);
  });
});
