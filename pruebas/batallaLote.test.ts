// Decisión 10 de docs/Analisis_Batallas_Bandidos.md (criterio de la fase 1): con la misma IA en los dos bandos, las reglas de la batalla
// dan como mucho 15 puntos más de victorias del atacante que la resolución con números del relé. Un lote de batallas contra bandidos,
// con varias tropas, tamaños y niveles, con las cifras reales de los datos de juego (`pruebas/plaza/datos.json`).
import { create } from '@bufbuild/protobuf';
import { describe, expect, test } from 'vitest';
import { BattleServerAssignmentSchema, BattleTicketSchema, IncorporacionBatallaSchema, LadoId, MotivoSalida } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { bajasPorEscuadra, crearBatalla, datosDe, escuadrasDeLaSalida, incorporar, resolverConNumeros, resultadoDe, salidasSinCastigo } from '../servidor-batalla/batalla';
import { dentroDe, final, frente, paso, zonaDeDespliegue } from '../servidor-batalla/reglas';
import datosJson from './plaza/datos.json';
import type { Spawns } from '../src/batalla/campo/generador';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: 0, y: -100 }, defensor: { x: 0, y: 100 }, puntos: [], eje: { x: 0, y: -1 }, giro: 0, distancia: 100, radio: 25 };
const TROPAS = ['milicia_lanceros', 'lanceros_mimbre', 'espadachines_cobre', 'honderos'];
const TAMANOS = [5, 10, 15, 20, 30, 40, 60];
const SEMILLAS = 4;

function ticket(id: string, tropa: string, n: number, nivel: number) {
  return create(BattleTicketSchema, {
    battleId: id,
    atacante: { participantes: [{ heroeId: 'bot', esBot: true, escuadras: [{ squadId: `${id}-e`, heroeId: 'bot', tropaId: tropa, efectivosAutorizados: n, nivel: 1, moral: 100n }] }] },
    defensor: {},
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
}

test('un héroe humano sin soldados entra como un bloque mínimo, sin fuerza', () => {
  const t = create(BattleTicketSchema, {
    battleId: 'solo', atacante: { participantes: [{ heroeId: 'ana', esBot: false, heroe: { displayName: 'Ana' }, escuadras: [] }] }, defensor: {},
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const h = crearBatalla(t, datos, SPAWNS, 600).bloques.find((b) => b.lado === 'atacante');
  expect(h && [h.id, h.nombre, h.soldados, h.sinFuerza, h.heroe, h.mando]).toEqual(['heroe-ana', 'Ana', 1, true, 'ana', { humano: 'ana' }]);
});

test('un mercenario de Séquito lo manda su comandante si está en la batalla; si no, la IA', () => {
  const merc = (id: string, comandanteId: string) => ({ heroeId: id, esBot: true, comandanteId, escuadras: [{ squadId: `e-${id}`, heroeId: id, tropaId: 'milicia_lanceros', efectivosAutorizados: 10, nivel: 1, moral: 100n }] });
  const t = create(BattleTicketSchema, {
    battleId: 'sequito',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [{ squadId: 'e-ana', heroeId: 'ana', tropaId: 'milicia_lanceros', efectivosAutorizados: 10, nivel: 1, moral: 100n }] }, merc('m1', 'ana'), merc('m2', 'otro')] },
    defensor: {}, contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const mandos = Object.fromEntries(crearBatalla(t, datos, SPAWNS, 600).bloques.map((b) => [b.id, b.mando]));
  expect([mandos['e-m1'], mandos['e-m2']]).toEqual([{ humano: 'ana' }, { ia: 'atacante' }]);
});

test('el que se une entra por el borde de su bando mirando al centro; en los últimos 30 s, no se despliega', () => {
  const t = create(BattleTicketSchema, {
    battleId: 'unirse', atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [{ squadId: 'e-ana', heroeId: 'ana', tropaId: 'milicia_lanceros', efectivosAutorizados: 10, nivel: 1, moral: 100n }] }] },
    defensor: {}, contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const b = crearBatalla(t, datos, SPAWNS, 600);
  const una = (id: string) => create(IncorporacionBatallaSchema, { lado: LadoId.ATACANTE, participante: { heroeId: id, esBot: false, escuadras: [{ squadId: `e-${id}`, heroeId: id, tropaId: 'milicia_lanceros', efectivosAutorizados: 12, nivel: 1, moral: 100n }] } });
  const incs = [una('bea')];
  const [nuevo] = incorporar(b, t, incs, datos);
  // el atacante huye hacia y = −1: entra a 15 m de su borde (y = −285), mirando al centro (+y)
  expect(nuevo && [nuevo.id, nuevo.mando, nuevo.heroe, Math.round(nuevo.y), Math.round(nuevo.rumbo * 100) / 100]).toEqual(['e-bea', { humano: 'bea' }, 'bea', -285, 1.57]);
  expect(incorporar(b, t, incs, datos)).toEqual([]); // no se repite
  b.t = b.duracion - 20;
  incs.push(una('cai'));
  expect(incorporar(b, t, incs, datos)).toEqual([]);
  expect(bajasPorEscuadra(t, incs, b).find((e) => e.squadId === 'e-cai')).toEqual({ squadId: 'e-cai', desplegados: 0, supervivientes: 12, muertos: 0 });
});

test('el que se une antes de empezar entra junto a los suyos, en su línea delante de la placa y dentro del despliegue', () => {
  const t = create(BattleTicketSchema, {
    battleId: 'unirse-prep', atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [{ squadId: 'e-ana', heroeId: 'ana', tropaId: 'milicia_lanceros', efectivosAutorizados: 10, nivel: 1, moral: 100n }] }] },
    defensor: {}, contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const b = crearBatalla(t, datos, SPAWNS, 600), ana = b.bloques.find((x) => x.id === 'e-ana')!;
  const inc = create(IncorporacionBatallaSchema, { lado: LadoId.ATACANTE, participante: { heroeId: 'bea', esBot: false, escuadras: [{ squadId: 'e-bea', heroeId: 'bea', tropaId: 'milicia_lanceros', efectivosAutorizados: 12, nivel: 1, moral: 100n }] } });
  const [nuevo] = incorporar(b, t, [inc], datos, SPAWNS);
  // la placa del atacante está en y = −100 y mira a +y: misma línea que ana (y = −90), a su lado sin pisarla, mirando igual
  expect(nuevo && [nuevo.id, Math.round(nuevo.y), nuevo.rumbo]).toEqual(['e-bea', Math.round(ana.y), ana.rumbo]);
  expect(Math.abs(nuevo!.x - ana.x)).toBeGreaterThanOrEqual((frente(nuevo!) + frente(ana)) / 2);
  expect(dentroDe(zonaDeDespliegue(b, 'atacante', SPAWNS.atacante), nuevo!)).toBe(true);
});

test('quien sale lleva sus escuadras con sus bajas, no las de su mercenario; el resultado final ya no le nombra', () => {
  const esc = (id: string, n: number) => ({ squadId: `e-${id}`, heroeId: id, tropaId: 'milicia_lanceros', efectivosAutorizados: n, nivel: 1, moral: 100n });
  const t = create(BattleTicketSchema, {
    battleId: 'salida',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [esc('ana', 10)] }, { heroeId: 'm', esBot: true, comandanteId: 'ana', escuadras: [esc('m', 8)] }] },
    defensor: { participantes: [{ heroeId: 'bea', esBot: false, escuadras: [esc('bea', 12)] }] },
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const b = crearBatalla(t, datos, SPAWNS, 600);
  b.bloques.find((x) => x.id === 'e-ana')!.soldados = 7;
  expect(escuadrasDeLaSalida(t, [], b, 'ana')).toEqual([{ squadId: 'e-ana', supervivientes: 7, muertos: 3 }]);
  const salidos = new Set(['ana']), bajas = bajasPorEscuadra(t, [], b, salidos);
  expect(bajas.map((e) => e.squadId)).toEqual(['e-m', 'e-bea']);
  const r = resultadoDe(t, create(BattleServerAssignmentSchema, {}), [], 'defensor', 'aniquilacion', bajas, 0, 1, 'v', [], salidos);
  expect(r.porHeroe.map((h) => h.heroeId)).toEqual(['m', 'bea']);
});

test('una batalla perdida saca a cada héroe, también al que se unió, sin derrota y con sus escuadras enteras', () => {
  const t = create(BattleTicketSchema, {
    battleId: 'perdida', ticketRevision: 2,
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [{ squadId: 'e-ana', heroeId: 'ana', tropaId: 'milicia_lanceros', efectivosAutorizados: 10, nivel: 1, moral: 100n }] }] },
    defensor: { participantes: [{ heroeId: 'bot', esBot: true, escuadras: [] }] },
  });
  const unido = create(IncorporacionBatallaSchema, { lado: LadoId.DEFENSOR, participante: { heroeId: 'bea', esBot: false, escuadras: [{ squadId: 'e-bea', heroeId: 'bea', tropaId: 'milicia_lanceros', efectivosAutorizados: 7, nivel: 1, moral: 100n }] } });
  const s = salidasSinCastigo(t, create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i9' }), [unido]);
  expect(s.map((x) => [x.heroeId, x.motivo, x.derrotado, x.ticketRevision, x.intentoAsignacionId, x.escuadras.map((e) => [e.squadId, e.supervivientes, e.muertos])])).toEqual([
    ['ana', MotivoSalida.SALIDA_DESCONEXION, false, 2, 'i9', [['e-ana', 10, 0]]],
    ['bot', MotivoSalida.SALIDA_DESCONEXION, false, 2, 'i9', []],
    ['bea', MotivoSalida.SALIDA_DESCONEXION, false, 2, 'i9', [['e-bea', 7, 0]]],
  ]);
});

describe('el lote IA contra IA frente a los números (decisión 10)', () => {
  test('las reglas dan como mucho +15 puntos de victorias del atacante frente a los números', () => {
    let jugadas = 0, conReglas = 0, conNumeros = 0;
    const filas: string[] = [], porTropa = new Map<string, [number, number, number]>();
    for (const tropa of TROPAS) for (const nivel of [1, 2, 3]) for (const n of TAMANOS) {
      let r = 0, nu = 0;
      for (let s = 0; s < SEMILLAS; s++) {
        const t = ticket(`lote-${tropa}-${nivel}-${n}-${s}`, tropa, n, nivel);
        const b = crearBatalla(t, datos, SPAWNS, 600);
        let f = final(b);
        while (!f) {
          paso(b);
          f = final(b);
        }
        if (f.ganador === 'atacante') r++;
        const numeros = resolverConNumeros(t, create(BattleServerAssignmentSchema, { intentoAsignacionId: 'lote' }), [], datos, 0, 'lote');
        if (numeros.ganador === LadoId.ATACANTE) nu++;
      }
      jugadas += SEMILLAS;
      conReglas += r;
      conNumeros += nu;
      filas.push(`${tropa.padEnd(20)} nivel ${nivel} · ${String(n).padStart(2)} hombres: reglas ${r}/${SEMILLAS}, números ${nu}/${SEMILLAS}`);
      const [pr, pn, pj] = porTropa.get(tropa) ?? [0, 0, 0];
      porTropa.set(tropa, [pr + r, pn + nu, pj + SEMILLAS]);
    }
    const puntos = (100 * (conReglas - conNumeros)) / jugadas;
    for (const [t, [r, nu, j]] of porTropa) filas.push(`${t.padEnd(20)} reglas ${r}/${j}, números ${nu}/${j} → ${((100 * (r - nu)) / j).toFixed(1)} puntos`);
    console.log(`${filas.join('\n')}\nvictorias del atacante: reglas ${conReglas}/${jugadas}, números ${conNumeros}/${jugadas} → ${puntos.toFixed(1)} puntos`);
    expect(puntos).toBeLessThanOrEqual(15);
  }, 120_000);
});

test('cada tropa inicial solo toma sus formaciones, y la que no es suya pasa a su reposo (2026-12-14)', () => {
  const esc = (tropaId: string, formacion: string) => ({ squadId: `e-${tropaId}`, heroeId: 'ana', tropaId, efectivosAutorizados: 12, nivel: 1, moral: 100n, formacion, formacionesPermitidas: ['reposo', 'linea', 'columna', 'dispersa', 'muro_escudos'] });
  const t = create(BattleTicketSchema, {
    battleId: 'formas',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [esc('granjeros', 'linea'), esc('milicia_lanceros', 'muro_escudos'), esc('honderos', 'dispersa')] }] },
    defensor: {}, contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } }, reglas: { duracionMaximaSegundos: 900 },
  });
  const de = Object.fromEntries(crearBatalla(t, datos, SPAWNS, 600).bloques.filter((b) => b.squadId).map((b) => [b.tropa.id, [b.formacion, b.permitidas]]));
  expect(de).toEqual({ granjeros: ['reposo', ['reposo']], milicia_lanceros: ['reposo', ['reposo', 'linea']], honderos: ['dispersa', ['reposo', 'linea', 'dispersa']] });
});
