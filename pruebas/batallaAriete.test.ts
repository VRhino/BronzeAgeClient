// El ariete (docs/Batallas_Por_Individuos.md, «El ariete»): uno en cada batalla con puertas de fuera (el fuerte, la ciudadela, la plaza con
// recinto), ninguno en la atalaya ni en el interior; sale a unos 100 m de la puerta principal, de cara a ella; se empuja como una torre (a
// 1 m/s con 20 hombres) y con 20 rompe una puerta en un minuto; su tejado se come los tiros de arriba y de frente; su vida, la mitad de la de
// una torre, y roto se queda donde cayó; el atacante de la IA lo lleva a la puerta y el defensor de la IA sale a por él por otra.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema, FaseDeAsalto } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { fotoDePlaza, heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { plazaEnCampo } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { danarTorre, dePuerta, embestir, empujarTorre, ponerMuro, ponerMuroDePlaza, PUERTA, type Puerta } from '../servidor-batalla/muro';
import { ARIETE, TORRE, type Torre } from '../servidor-batalla/torres';
import { paso, REGLAS, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import type { Etapa } from '../src/batalla/campo/fuerte';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const correr = (b: Batalla, s: number, cada?: () => boolean | void) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (cada?.()) return; } };

/** Una batalla del fuerte (de la ciudadela o de la atalaya) ya empezada, mandada a mano; con `ia`, la mandan las dos IA. */
function fuerte(at: [string, number][], de: [string, number][], mesa: 'fuerte' | 'ciudadela' | 'atalaya' = 'fuerte', ia = false): Batalla {
  const t = create(BattleTicketSchema, { battleId: 'ariete', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', de)] },
    contextoEstrategico: { tipo: MESAS[mesa]!.contexto } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  if (mesa !== 'atalaya') ponerMuro(b, c.spawns!, (mesa === 'ciudadela' ? 3 : 2) as Etapa);
  for (const x of b.bloques) x.mando = ia ? { ia: x.lado } : ({ humano: 'yo' } as never);
  return b;
}
/** La plaza de muestra `nivel` (1, sin muro; 2, con empalizada; 3, con muro de piedra) en su fase `fase`. */
function plaza(nivel: number, fase = FaseDeAsalto.UNICA, porPuerta = true, antes?: (b: Batalla, f: NonNullable<ReturnType<typeof plazaEnCampo>>) => void, at?: [string, number][]): Batalla {
  const ctx = MESAS.asedio!.contexto as { case: 'asedio'; value: object }, tropas: [string, number][] = [['milicia_lanceros', 30]];
  const t = create(BattleTicketSchema, { battleId: `ariete-${nivel}-${fase}`, ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', at ?? tropas)] }, defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', tropas)] },
    contextoEstrategico: { tipo: { ...ctx, value: { ...ctx.value, fase } } as never }, mapa: { case: 'mapaAsentamiento', value: fotoDePlaza(nivel, 0) } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  const f = plazaEnCampo(t, c.spawns!)!;
  antes?.(b, f);
  if (f.nivel) ponerMuroDePlaza(b, { ...f, porPuerta }); // como el servidor: sin muro, nada
  return b;
}
const de = (b: Batalla, lado: string, n = 0) => b.bloques.filter((x) => x.lado === lado)[n]!;
const arieteDe = (b: Batalla) => b.torres?.find((t) => t.ariete);
const puertaDe = (b: Batalla, t: Torre) => b.puertas!.filter((p) => p.fuera).reduce((a, p) => (lejos(p.hoja, t) < lejos(a.hoja, t) ? p : a));
function poner(x: Bloque, p: P, piso: number, rumbo: number) {
  Object.assign(x, { x: p.x, y: p.y, piso, rumbo, orden: { quieto: true }, cola: [], hombres: undefined, rastro: undefined, ruta: undefined });
}
/** Los demás de cada bando, lejos, en un rincón del campo. */
const apartar = (b: Batalla, menos: Bloque[]) => b.bloques.forEach((x, k) => menos.includes(x) || poner(x, { x: b.jugable / 2 - 15 - k * 25, y: b.jugable / 2 - 15 }, 1, 0));
/** El ariete a `d` m de la puerta `p`, de cara a ella, con la escuadra `a` detrás: la coge y lo lleva a la puerta. */
function aLaPuerta(b: Batalla, a: Bloque, p: Puerta, d: number): Torre {
  const t = arieteDe(b)!, q = dePuerta(p, d), g = Math.atan2(p.hoja.y - q.y, p.hoja.x - q.x);
  Object.assign(t, { ...q, rumbo: g });
  poner(a, { x: t.x - Math.cos(g) * 10, y: t.y - Math.sin(g) * 10 }, 1, g);
  expect(empujarTorre(b, 'yo', a.id, t.id)).toBeNull();
  correr(b, 5, () => t.estado === 'empujada');
  expect(t.estado).toBe('empujada');
  expect(embestir(b, 'yo', a.id, p.id)).toBeNull();
  return t;
}

describe('el ariete', { timeout: 300_000 }, () => {
  test('uno en el fuerte, la ciudadela y la plaza con recinto, ninguno en la atalaya, sin muro ni en el interior; a unos 100 m de la puerta principal, de cara a ella', () => {
    for (const mesa of ['fuerte', 'ciudadela'] as const) {
      const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20]], mesa), t = arieteDe(b)!, p = puertaDe(b, t);
      expect(b.torres!.filter((x) => x.ariete)).toHaveLength(1);
      expect(lejos(t, p.hoja)).toBeGreaterThan(ARIETE.salida - 30);
      expect(lejos(t, p.hoja)).toBeLessThan(ARIETE.salida + 5);
      expect(Math.cos(t.rumbo - Math.atan2(p.hoja.y - t.y, p.hoja.x - t.x))).toBeGreaterThan(0.99);
      expect(t.vida).toBe(TORRE.vida / 2);
    }
    expect(arieteDe(fuerte([['milicia_lanceros', 20]], [['arqueros', 20]], 'atalaya'))).toBeUndefined();
    for (const nivel of [2, 3]) expect(arieteDe(plaza(nivel))).toBeDefined();
    expect(arieteDe(plaza(1))).toBeUndefined();
    expect(arieteDe(plaza(5, FaseDeAsalto.INTERIOR))).toBeUndefined();
  });

  test('sin puerta de fuera a la que se llegue a pie, ninguno, y a cambio un juego de escalas más', () => {
    const con = plaza(3), sin = plaza(3, FaseDeAsalto.UNICA, false);
    expect(arieteDe(con)).toBeDefined();
    expect(arieteDe(sin)).toBeUndefined();
    expect(sin.escalas!.length).toBe(con.escalas!.length + 1);
  });

  test('con 20 hombres va a medio metro por segundo y rompe la puerta en un minuto; con 10, en dos', () => {
    for (const [n, s] of [[20, 60], [10, 120]] as const) {
      const b = fuerte([['milicia_lanceros', n]], [['arqueros', 20]]), a = de(b, 'atacante'), p = puertaDe(b, arieteDe(b)!);
      apartar(b, [a]);
      const t = aLaPuerta(b, a, p, 40), x0 = { x: t.x, y: t.y };
      correr(b, 10);
      if (n === 20) expect(lejos(t, x0) / 10).toBeCloseTo(0.5, 1);
      let desde = 0;
      correr(b, 300, () => void (t.golpea && !desde && (desde = b.t)) || p.rota);
      expect(p.rota && p.abierta).toBe(true);
      expect(b.t - desde).toBeGreaterThan(s - 5);
      expect(b.t - desde).toBeLessThan(s + 5);
      expect(t.golpea).toBeUndefined();
    }
  });

  /** El ariete a 30 m de la puerta principal, empujado por 20, con `escuadras` de 20 arqueros en lo alto del muro junto a ella, que le tiran
   * desde que lo empujan. */
  function bajoElMuro(escuadras: number) {
    const b = fuerte([['milicia_lanceros', 20]], Array.from({ length: escuadras }, () => ['arqueros', 20] as [string, number])), a = de(b, 'atacante'), p = puertaDe(b, arieteDe(b)!);
    const xs = b.bloques.filter((x) => x.lado === 'defensor');
    apartar(b, [a, ...xs]);
    const t = aLaPuerta(b, a, p, 30), fuera = Math.atan2(dePuerta(p, 1).y - p.hoja.y, dePuerta(p, 1).x - p.hoja.x);
    xs.forEach((x, k) => poner(x, { x: dePuerta(p, -3).x + Math.cos(fuera + Math.PI / 2) * (k * 10 - 5), y: dePuerta(p, -3).y + Math.sin(fuera + Math.PI / 2) * (k * 10 - 5) }, 2, fuera));
    return { b, a, p, t, xs };
  }

  test('su tejado: los arqueros de lo alto del muro le dan a él (al 20 %) y no a los que lo empujan; con una escuadra tirándole, rompe la puerta', () => {
    const { b, a, p, t, xs } = bajoElMuro(1);
    correr(b, 300, () => p.rota || t.estado === 'rota');
    expect(xs[0]!.piso).toBe(2);
    expect(p.rota).toBe(true);
    expect(t.estado).toBe('empujada');
    expect(t.vida).toBeLessThan(ARIETE.vida);
    expect(a.soldados).toBe(20);
  });

  test('con dos escuadras de arqueros tirándole, cae antes de romper la puerta', () => {
    const { b, p, t } = bajoElMuro(2);
    correr(b, 300, () => p.rota || t.estado === 'rota');
    expect(t.estado).toBe('rota');
    expect(p.rota).toBe(false);
  });

  test('roto se queda donde cayó, y la puerta deja de perder vida', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['arqueros', 20]]), a = de(b, 'atacante'), p = puertaDe(b, arieteDe(b)!);
    apartar(b, [a]);
    const t = aLaPuerta(b, a, p, 30);
    correr(b, 120, () => !!t.golpea);
    expect(danarTorre(b, t, ARIETE.vida)).toBe(true);
    const aqui = { x: t.x, y: t.y }, vida = p.vida;
    correr(b, 10);
    expect([t.estado, t.golpea, t.x, t.y]).toEqual(['rota', undefined, aqui.x, aqui.y]);
    expect(p.vida).toBe(vida);
    expect(vida).toBeLessThan(PUERTA.vida);
  });

  test('el atacante de la IA lo lleva a la puerta principal y la rompe; el defensor de la IA sale a por él por otra puerta', () => {
    const b = fuerte([['milicia_lanceros', 20], ['milicia_lanceros', 20]], [['milicia_lanceros', 20]], 'ciudadela', true), t = arieteDe(b)!, p = puertaDe(b, t);
    expect(b.puertas!.filter((q) => q.fuera).length).toBeGreaterThan(1);
    let salio = false;
    correr(b, 600, () => {
      // abre otra puerta de fuera y manda a su escuadra de a pie a por él
      const d = de(b, 'defensor');
      salio ||= !!t.golpea && b.puertas!.some((q) => q.fuera && q !== p && q.abierta) && 'mover' in d.orden && lejos(d.orden.mover, t) < 15;
      return p.rota || t.estado === 'rota';
    });
    expect(p.rota).toBe(true);
    expect(salio).toBe(true);
  });

  test('en la ciudadela, también se lleva a una puerta de dentro y la golpea', () => {
    const b = fuerte([['milicia_lanceros', 20]], [['milicia_lanceros', 20]], 'ciudadela'), a = de(b, 'atacante'), p = b.puertas!.find((q) => !q.fuera)!;
    apartar(b, [a]);
    const t = aLaPuerta(b, a, p, 15), vida = p.vida;
    correr(b, 60, () => p.vida < vida);
    expect(t.golpea).toBe(p.id);
    expect(p.vida).toBeLessThan(vida);
  });

  test('sin puerta a la que se llegue a pie (agua delante de todas), abierta una desde dentro, los de fuera siguen por el muro: nadie va a la boca de una puerta', () => {
    // el agua: 12 a 60 m por fuera de cada puerta, de 60 m de ancho
    const agua = (b: Batalla, f: NonNullable<ReturnType<typeof plazaEnCampo>>) => {
      const r = b.noSePisa!;
      for (const p of f.puertas) for (let d = 12; d <= 60; d += 0.5) for (let a = -30; a <= 30; a += 0.5) {
        const x = p.centro.x + p.n.x * d - p.n.y * a, y = p.centro.y + p.n.y * d + p.n.x * a;
        r.celdas[Math.floor(y + r.lado / 2) * r.n + Math.floor(x + r.lado / 2)] = 1;
      }
    };
    const b = plaza(3, FaseDeAsalto.UNICA, false, agua, Array.from({ length: 5 }, () => ['milicia_lanceros', 30] as [string, number])), r = b.noSePisa!, seca = (q: P) => r.celdas[Math.floor(q.y + r.lado / 2) * r.n + Math.floor(q.x + r.lado / 2)] === 0;
    b.bloques.forEach((x) => (x.mando = x.lado === 'atacante' ? { ia: x.lado } : ({ humano: 'yo' } as never)));
    let abierta = false, aLaBoca = 0;
    correr(b, 900, () => {
      abierta ||= b.puertas!.some((q) => q.fuera && q.abierta && q.dueno === 'atacante');
      for (const x of b.bloques) if (x.lado === 'atacante' && 'mover' in x.orden && (x.orden.piso ?? 1) === 1 && !seca(x.orden.mover)) aLaBoca++;
    });
    expect(abierta).toBe(true);
    expect(aLaBoca).toBe(0);
  });
});
