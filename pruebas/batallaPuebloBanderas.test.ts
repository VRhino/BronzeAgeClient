// Las banderas de las batallas de pueblo y sus rebeldes (Víctor, 2026-12-14; `servidor-batalla/batalla.ts` y `reglas.ts`): la del centro empieza
// de nadie; la base de un bando solo la toma el otro con el centro, y si lo pierde, lo tomado vuelve a 0; en la ocupación y la recuperación,
// el atacante gana con las dos; aniquilado, pierde; con el tiempo, gana el defensor. Los rebeldes, de más tier cuanto más grave.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleServerAssignmentSchema, RazonVictoria } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { crearBatalla, datosDe, escuadrasRebeldes, resolverConNumeros, resultadoDe } from '../servidor-batalla/batalla';
import { final, fondo, frente, paso, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import type { Spawns } from '../src/batalla/campo/generador';
import { ticketDe } from './batalla/tickets';
import datosJson from './plaza/datos.json';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: -100, y: 0 }, defensor: { x: 100, y: 0 }, puntos: [], eje: { x: -1, y: 0 }, giro: 0, distancia: 100, radio: 25 };
const PUEBLOS = ['saqueo-pueblo', 'intento-ocupacion', 'contra-rebeldes'];
// el pueblo de las muestras de la mesa es una mina, que va con su mapa (`campo/mina.ts`); aquí, el trazado de siempre: un aserradero
const batalla = (tipo: string) => {
  const t = ticketDe(tipo), v = t.contextoEstrategico!.tipo.value as { pueblo?: { recurso: string } };
  if (v.pueblo?.recurso === 'cobre') v.pueblo.recurso = 'madera';
  return crearBatalla(t, datos, SPAWNS, 600);
};
const bandera = (b: Batalla, id: string) => b.banderas!.find((f) => f.id === id)!;
/** Todos quietos y lejos, salvo `b`, que se pone en (x, y). */
function soloEn(bt: Batalla, b: Bloque, x: number, y: number): void {
  for (const o of bt.bloques) [o.x, o.y, o.orden] = [o.lado === 'atacante' ? -280 : 280, o.y, { quieto: true }];
  [b.x, b.y] = [x, y];
  for (const o of bt.bloques) o.mando = { humano: 'nadie' };
}
const pasos = (b: Batalla, s: number) => { for (let k = 0; k < s / 0.25; k++) paso(b); };

describe('las banderas de un pueblo', () => {
  test('el saqueo: centro de nadie y una base por bando; la ocupación y la recuperación, centro y la base del defensor', () => {
    expect(batalla('saqueo-pueblo').banderas!.map((f) => [f.id, f.dueno, f.base, f.bloqueada])).toEqual([['centro', null, false, false], ['atacante-base', 'atacante', true, true], ['defensor-base', 'defensor', true, true]]);
    for (const t of ['intento-ocupacion', 'contra-rebeldes']) expect(batalla(t).banderas!.map((f) => [f.id, f.dueno, f.base])).toEqual([['centro', null, false], ['defensor-base', 'defensor', true]]);
    // el centro, en el centro del pueblo; las bases, en la placa de cada bando; un suministro en cada campamento
    const b = batalla('saqueo-pueblo');
    expect([bandera(b, 'centro').x, bandera(b, 'atacante-base').x, bandera(b, 'defensor-base').x]).toEqual([0, -100, 100]);
    expect(b.suministros!.map((s) => [s.id, s.de, Math.round(s.x)])).toEqual([['atacante-A', 'atacante', -122], ['defensor-A', 'defensor', 122]]);
  });

  test('sin el centro, la base enemiga no se toma; con él, sí; y si lo pierde, lo tomado vuelve a 0', () => {
    const b = batalla('saqueo-pueblo'), a = b.bloques.find((x) => x.lado === 'atacante')!, d = b.bloques.find((x) => x.lado === 'defensor')!;
    soloEn(b, a, 100, 0);
    pasos(b, 10);
    expect([bandera(b, 'defensor-base').progreso, bandera(b, 'defensor-base').bloqueada]).toEqual([0, true]);
    // toma el centro (60 s) y vuelve a la base
    [a.x, a.y] = [0, 0];
    pasos(b, 61);
    expect(bandera(b, 'centro').dueno).toBe('atacante');
    [a.x, a.y] = [100, 0];
    pasos(b, 20);
    expect(bandera(b, 'defensor-base').progreso).toBeGreaterThan(30);
    // se aparta (lo tomado se queda) y el defensor le quita el centro: la base vuelve a estar bloqueada y lo tomado, a 0
    [a.x, a.y] = [-280, 0];
    [d.x, d.y] = [0, 0];
    pasos(b, 30);
    expect(bandera(b, 'defensor-base').progreso).toBeGreaterThan(30);
    pasos(b, 31);
    expect([bandera(b, 'centro').dueno, bandera(b, 'defensor-base').bloqueada, bandera(b, 'defensor-base').progreso]).toEqual(['defensor', true, 0]);
    expect(final(b)).toBeNull();
  });

  test.each(PUEBLOS)('%s: el atacante con el centro y la base enemiga gana; aniquilado, pierde; con el tiempo, gana el defensor', (tipo) => {
    const b = batalla(tipo);
    bandera(b, 'centro').dueno = 'atacante';
    bandera(b, 'defensor-base').dueno = 'atacante';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'bandera_base' });
    const c = batalla(tipo);
    for (const x of c.bloques) if (x.lado === 'atacante') x.soldados = 0;
    paso(c);
    expect(final(c)).toEqual({ ganador: 'defensor', razon: 'aniquilacion' });
    const t = batalla(tipo);
    t.t = t.duracion;
    expect(final(t)).toEqual({ ganador: 'defensor', razon: 'tiempo_agotado' });
  });

  test('el resultado para el motor: tomar las banderas son objetivos capturados, sin rebeldes en las escuadras', () => {
    const t = ticketDe('intento-ocupacion'), b = crearBatalla(t, datos, SPAWNS, 600), a = create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' });
    const r = resultadoDe(t, a, [], 'atacante', 'bandera_base', [], 0, 1, 'v', []);
    expect([r.razon, r.ganador, r.porEscuadra.length]).toEqual([RazonVictoria.OBJETIVOS_CAPTURADOS, 1, 0]);
    expect(b.bloques.filter((x) => x.nombre === 'Rebeldes').every((x) => x.squadId === null)).toBe(true);
  });
});

describe('los rebeldes', () => {
  test('atacan en la ocupación y defienden en la recuperación, con la IA', () => {
    for (const [tipo, lado] of [['intento-ocupacion', 'atacante'], ['contra-rebeldes', 'defensor']] as const) {
      const rebeldes = batalla(tipo).bloques.filter((x) => x.nombre === 'Rebeldes');
      expect(rebeldes.length).toBeGreaterThan(0);
      expect(rebeldes.every((x) => x.lado === lado && 'ia' in x.mando)).toBe(true);
    }
  });

  test('cuanto más grave, de más tier; y suman el poder fijo del motor', () => {
    const poder = (g: number) => escuadrasRebeldes(datos, { gravedad: g, atalaya: false }).reduce((s, e) => s + e.hombres * e.tropa.poderBase, 0);
    const tiers = [1, 2, 3, 4].map((g) => Math.max(...escuadrasRebeldes(datos, { gravedad: g, atalaya: false }).map((e) => e.tropa.tier)));
    expect(tiers).toEqual([2, 3, 4, 5]);
    [200, 250, 300, 400].forEach((p, i) => expect(Math.abs(poder(i + 1) - p) / p).toBeLessThan(0.1));
    expect(escuadrasRebeldes(datos, { gravedad: 1, atalaya: false }).every((e) => e.hombres <= 30)).toBe(true);
  });

  test('en una plaza: una turba de tier 1 y 2 que ataca en el levantamiento y defiende en la retoma, con la IA y 400 de poder por nivel, en filas que no se pisan; y la batalla no acaba al empezar', () => {
    for (const [tipo, lado] of [['levantamiento', 'atacante'], ['retoma', 'defensor']] as const) {
      for (const nivel of [1, 5]) {
        const t = ticketDe(tipo);
        (t.contextoEstrategico!.tipo.value as { nivelPlaza: number }).nivelPlaza = nivel;
        const b = crearBatalla(t, datos, SPAWNS, 600), rebeldes = b.bloques.filter((x) => x.nombre === 'Rebeldes');
        expect(rebeldes.every((x) => x.lado === lado && 'ia' in x.mando && x.tropa.tier <= 2)).toBe(true);
        expect(Math.abs(rebeldes.reduce((s, x) => s + x.soldados * x.tropa.poderBase, 0) - 400 * nivel) / (400 * nivel)).toBeLessThan(0.1);
        // los rumbos van por el eje x: frente en y, fondo en x
        const caja = (x: Bloque) => ({ x0: x.x - fondo(x) / 2, x1: x.x + fondo(x) / 2, y0: x.y - frente(x) / 2, y1: x.y + frente(x) / 2 });
        for (const [i, a] of rebeldes.entries()) {
          const p = caja(a);
          expect(Math.max(-p.x0, p.x1, -p.y0, p.y1)).toBeLessThan(b.jugable / 2);
          for (const o of rebeldes.slice(i + 1)) {
            const q = caja(o);
            expect(p.x0 < q.x1 && q.x0 < p.x1 && p.y0 < q.y1 && q.y0 < p.y1, `${a.id} pisa ${o.id}`).toBe(false);
          }
        }
        paso(b);
        expect(final(b)).toBeNull();
      }
    }
  });

  test('sin humanos, con números: cuentan con su poder fijo', () => {
    const t = ticketDe('contra-rebeldes'), a = create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' });
    expect(resolverConNumeros(t, a, [], datos, 1000, 'v').ganador).toBeGreaterThan(0);
    // en la retoma, los rebeldes de la plaza (800) pueden más que un héroe solo
    expect(resolverConNumeros(ticketDe('retoma'), a, [], datos, 1000, 'v').ganador).toBe(2);
  });
});

describe('los bandidos de un saqueo de caravana', () => {
  test('cada nivel, con sus tropas y en escuadras completas (los campamentos, con sus escenas: batallaBandidos.test.ts)', () => {
    const plantilla = (nivel: number) => {
      const t = ticketDe('saqueo-caravana');
      (t.contextoEstrategico!.tipo.value as { nivel: number }).nivel = nivel;
      return crearBatalla(t, datos, SPAWNS, 600).bloques.filter((x) => x.nombre === 'Bandidos').map((x) => [x.tropa.id, x.soldados]);
    };
    const milicia = ['milicia_lanceros', 25], mimbre = ['lanceros_mimbre', 25], bronce = ['espadachines_bronce', 18], honderos = ['honderos', 20];
    expect([1, 2, 3].map(plantilla)).toEqual([[milicia], [milicia, milicia], [milicia, milicia, milicia]]);
    expect(plantilla(4)).toEqual([mimbre, mimbre, bronce, bronce, honderos]);
    expect(plantilla(5)).toEqual([mimbre, mimbre, bronce, bronce, bronce, honderos]);
  });
});
