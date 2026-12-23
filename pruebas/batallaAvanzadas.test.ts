// La atalaya (plano v1) y la ciudadela (plano v2) en batalla (`src/batalla/campo/fuerte.ts`): sus bocas dejan pasar una unidad entera, del
// campamento se llega a cada bandera, con 15 héroes por bando ninguna escuadra nace sobre nada ni sobre otra (en la ciudadela, la del
// defensor dentro) y las banderas de la ciudadela caen por orden.
import { describe, expect, test } from 'vitest';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { colocarFuerte, planoDe, relieveDePlano, type Etapa } from '../src/batalla/campo/fuerte';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { bloqueada, fondo, frente } from '../servidor-batalla/reglas';
import { buscarCamino } from '../servidor-batalla/camino';
import { choca, sueloDe } from '../servidor-batalla/solidos';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { heroe, ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';
const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);

type P = { x: number; y: number };
function montar(mesa: string, etapa: Etapa) {
  const t = ticketDe(mesa), c = campoDelTicket(t), suelo = sueloDe(t, c), plano = planoDe(etapa), { centro, giro } = colocarFuerte(c.spawns!, etapa);
  const en = ([x, y]: number[]): P => ({ x: centro.x + x! * Math.cos(giro) - y! * Math.sin(giro), y: centro.y + x! * Math.sin(giro) + y! * Math.cos(giro) });
  return { t, c, ...suelo, plano, centro, giro, en };
}

describe.each([['atalaya', 1], ['ciudadela', 3]] as const)('la %s en batalla', (mesa, etapa) => {
  const { t, c, noSePisa, solidos, plano, centro, giro, en } = montar(mesa, etapa);

  test('cada boca, libre para una unidad entera, y del campamento se llega a cada bandera', () => {
    for (const [nombre, x0, y0, x1, y1] of plano.puertas) expect(choca(solidos, en([(x0 + x1) / 2, (y0 + y1) / 2]), 6.3), nombre).toBe(false);
    const { x, base, atacante, a, b } = plano.banderas;
    for (const q of [x, base, a, b]) if (q) expect(buscarCamino(noSePisa, en(atacante), en(q), c.jugable / 2, 13.65), `(${q[0]}, ${q[1]})`).not.toBeNull();
  });

  test('15 contra 15: cada escuadra nace donde cabe, sin pisar nada ni a otra', () => {
    const tropas: [string, number][] = [['hoplitas_ciudadanos', 30], ['arqueros', 20], ['espadachines_bronce', 30]];
    for (let i = 1; i < 15; i++) {
      t.atacante!.participantes.push(heroe(`a${i}`, 'A', 'lanza_escudo_redondo', tropas) as never);
      t.defensor!.participantes.push(heroe(`d${i}`, 'D', 'espada_escudo_mediano', tropas) as never);
    }
    const bt = crearBatalla(t, datos, c.spawns!, c.jugable), k = CIUDAD3D.metrosPorUl, cg = Math.cos(giro), sg = Math.sin(giro), relieve = relieveDePlano(etapa);
    expect(bt.bloques.length).toBeGreaterThanOrEqual(90);
    const huellas = bt.bloques.map((x) => {
      const f = { x: Math.cos(x.rumbo), y: Math.sin(x.rumbo) }, l = { x: -f.y, y: f.x }, pts: P[] = [];
      for (let a = -frente(x) / 2; a <= frente(x) / 2; a += 1) for (let d = -fondo(x) / 2; d <= fondo(x) / 2; d += 1) pts.push({ x: x.x + l.x * a + f.x * d, y: x.y + l.y * a + f.y * d });
      return pts;
    });
    bt.bloques.forEach((x, i) => {
      expect(Math.max(Math.abs(x.x), Math.abs(x.y)), `${x.id} fuera del campo`).toBeLessThan(c.jugable / 2);
      for (const p of huellas[i]!) {
        expect(choca(solidos, p, 0.3), `${x.id} pisa algo`).toBe(false);
        const dx = p.x - centro.x, dy = p.y - centro.y, u = (dx * cg + dy * sg) / k, v = (-dx * sg + dy * cg) / k;
        expect(relieve.clase(u, v), `${x.id} pisa roca, agua o una manzana`).toBeLessThan(3);
        if (etapa === 3 && x.lado === 'defensor') expect(relieve.dentro(u, v), `${x.id} nace fuera`).toBeGreaterThan(0.5);
      }
      for (let j = 0; j < i; j++) expect(huellas[j]!.some((p) => Math.hypot(p.x - x.x, p.y - x.y) < 1), `${x.id} sobre ${bt.bloques[j]!.id}`).toBe(false);
    });
  });
});

test('la atalaya: la X de nadie y la base de cada bando, como en el saqueo de una aldea', () => {
  const { t, c } = montar('atalaya', 1), b = crearBatalla(t, datos, c.spawns!, c.jugable);
  expect(b.banderas!.map((f) => [f.id, f.dueno, f.base, f.bloqueada])).toEqual([['centro', null, false, false], ['atacante-base', 'atacante', true, true], ['defensor-base', 'defensor', true, true]]);
}, 30_000);

test('la ciudadela: la X no se toma hasta que caiga A o B, ni la base hasta que caiga la X; lo caído se puede recuperar', () => {
  const { t, c } = montar('ciudadela', 3), banderas = crearBatalla(t, datos, c.spawns!, c.jugable).banderas!;
  const f = (id: string) => banderas.find((x) => x.id === id)!, x = f('defensor-C'), base = f('defensor-D');
  const cerradas = () => [bloqueada(banderas, x), bloqueada(banderas, base)];
  expect(banderas.map((q) => [q.id, q.bloqueada])).toEqual([['atacante-A', false], ['defensor-A', false], ['defensor-B', false], ['defensor-C', true], ['defensor-D', true]]);
  f('defensor-B').dueno = 'atacante';
  expect(cerradas()).toEqual([false, true]);
  x.dueno = 'atacante';
  expect(cerradas()).toEqual([false, false]);
  f('defensor-B').dueno = 'defensor';
  expect(cerradas()).toEqual([false, false]); // la X ya es del atacante: el defensor puede recuperarla
}, 30_000);
