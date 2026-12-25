// La atalaya (plano v1) y la ciudadela (plano v2) en batalla (`src/batalla/campo/fuerte.ts`): sus bocas dejan pasar una unidad entera, del
// campamento se llega a cada bandera, con 15 héroes por bando ninguna escuadra nace sobre nada ni sobre otra (en la ciudadela, la del
// defensor dentro) y las banderas de la ciudadela caen por orden.
import { create } from '@bufbuild/protobuf';
import { describe, expect, test } from 'vitest';
import { trazadoDelTicket } from '../src/batalla/campo/pueblo';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { arribaDelFuerte, colocarFuerte, planoDe, relieveDePlano, type Etapa } from '../src/batalla/campo/fuerte';
import { CIUDAD3D } from '../src/ciudad3d/config';
import { SigiloSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EstiloEpocaSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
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

test.each([['fuerte', 2], ['ciudadela', 3]] as const)('las puertas del %s se pisan en todo su ancho', (mesa, etapa) => {
  const { solidos, plano, en } = montar(mesa, etapa);
  for (const [nombre, x0, y0, x1, y1] of plano.puertas) {
    const w = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / w, uy = (y1 - y0) / w, tapados: string[] = [];
    for (let l = 1; l <= w - 1; l += 0.5) for (let d = -6; d <= 6; d += 0.5) if (choca(solidos, en([x0 + ux * l - uy * d, y0 + uy * l + ux * d]), 0.3)) tapados.push(`${l}, ${d}`);
    expect(tapados, nombre).toEqual([]);
  }
}, 30_000);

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

test('el muro del fuerte, de la Era de su plaza madre y con el sigilo de quien lo defiende: los del ticket', () => {
  const t = ticketDe('fuerte'), c = t.contextoEstrategico!.tipo, { spawns } = campoDelTicket(t), epoca = () => trazadoDelTicket(t, spawns!)!.fuerte!.epoca;
  expect(epoca()).toBeUndefined();
  if (c.case === 'avanzada') c.value.estiloEpocaMadre = create(EstiloEpocaSchema, { era: 4, grado: 2 });
  expect(epoca()).toEqual({ era: 4, grado: 2 });
  t.defensor!.sigilo = create(SigiloSchema, { emblemaId: 'toro' });
  expect(trazadoDelTicket(t, spawns!)!.fuerte!.sigilo?.emblemaId).toBe('toro');
}, 30_000);

test.each([['fuerte', 2], ['ciudadela', 3]] as const)('las escaleras del muro del %s acaban en un rellano, a la altura del paso y sin murete entre los dos', (_, etapa) => {
  const { piezas, pretiles } = planoDe(etapa), alto = (x: number, y: number) => arribaDelFuerte({ centro: { x: 0, y: 0 }, giro: 0, etapa }, x, y);
  const subidas = piezas.filter(([t]) => t === 'subida');
  expect(subidas.length).toBe(etapa === 2 ? 11 : 22);
  for (const [, x, y, l, f, a, , arriba] of subidas) {
    const en = (u: number, v: number) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)] as const, aqui = `(${x}, ${y})`;
    for (const u of [l / 2 - 5.5, l / 2 - 3, l / 2 - 0.5]) expect(alto(...en(u, 0)), aqui).toBeCloseTo(arriba, 2);
    const muro = [1, -1].map((s) => alto(...en(l / 2 - 3, s * (f / 2 + 1.5)))).find((h) => h !== null);
    expect(Math.abs(muro! - arriba), aqui).toBeLessThan(0.3);
    const cruzan = pretiles.filter(([x0, y0, x1, y1]) => { const dx = (x0 + x1) / 2 - x, dy = (y0 + y1) / 2 - y, u = dx * Math.cos(a) + dy * Math.sin(a), v = dy * Math.cos(a) - dx * Math.sin(a); return u > l / 2 - 5 && u < l / 2 - 1 && Math.abs(v) < f / 2 + 1; });
    // el suyo, solo por fuera (en una esquina, ninguno: da a los dos muros)
    expect(new Set(cruzan.map(([x0, y0, x1, y1]) => Math.sign(((y0 + y1) / 2 - y) * Math.cos(a) - ((x0 + x1) / 2 - x) * Math.sin(a)))).size, aqui).toBeLessThan(2);
  }
});
