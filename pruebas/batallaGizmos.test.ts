// Los gizmos de la batalla (F11): solo los recibe la conexión que los pide (`{ gizmos: true }`), y dejan de llegarle al apagarlos. Contra el
// servidor de batallas de verdad: la prueba hace de relé; Ana pide los gizmos y Bea, en el otro bando, no. Solo los atiende el servidor de la
// mesa (`conGizmos`); el de la partida, nunca (Víctor, 2026-12-16).
import { create, toBinary } from '@bufbuild/protobuf';
import { afterAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { BattleServerAssignmentSchema, BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { datosDe } from '../servidor-batalla/batalla';
import { VERSION, type BloqueVisto } from '../servidor-batalla/protocolo';
import { arrancarServidor } from '../servidor-batalla/servidor';
import datosJson from './plaza/datos.json';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const escuadra = (heroeId: string, n: number) => ({ squadId: `e-${heroeId}`, heroeId, tropaId: 'milicia_lanceros', efectivosAutorizados: n, nivel: 1, moral: 100n });

const servidor = await arrancarServidor(0, 'secreto', () => {}, true);
const partida = await arrancarServidor(0, 'secreto', () => {});
afterAll(() => Promise.all([servidor.cerrar(), partida.cerrar()]));

function jugador(token: string, puerto = servidor.puerto) {
  const ws = new WebSocket(`ws://127.0.0.1:${puerto}/batalla/gizmos`);
  const yo = { fase: '', pasos: [] as BloqueVisto[][], conGizmos: 0 };
  ws.on('open', () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } })));
  ws.on('message', (d, binario) => {
    const m = mensajeDeBatalla(d, binario);
    const bloques = 'campo' in m ? m.campo.bloques : 'paso' in m ? m.paso.bloques : null;
    if (!bloques) return;
    yo.fase = 'campo' in m ? m.campo.fase : 'paso' in m ? m.paso.fase : yo.fase;
    yo.pasos.push(bloques);
    if (bloques.some((b) => b.gizmos)) yo.conGizmos++;
  });
  const mandar = (m: object) => ws.send(JSON.stringify({ v: VERSION, ...m }));
  return { yo, mandar };
}

async function hasta<T>(f: () => T | undefined | null | false, que: string, ms = 10_000): Promise<T> {
  const fin = Date.now() + ms;
  for (;;) {
    const v = f();
    if (v) return v;
    if (Date.now() > fin) throw new Error(`no llegó a tiempo: ${que}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

/** Abre la batalla `gizmos` (Ana contra Bea) en el servidor de `puerto`. */
async function abrir(puerto: number) {
  const ticket = create(BattleTicketSchema, {
    battleId: 'gizmos',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [escuadra('ana', 12)] }] },
    defensor: { participantes: [{ heroeId: 'bea', esBot: false, escuadras: [escuadra('bea', 12)] }] },
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
  const asignacion = create(BattleServerAssignmentSchema, { battleId: 'gizmos', tokensParticipante: [{ heroeId: 'ana', token: 't-ana' }, { heroeId: 'bea', token: 't-bea' }] });
  const rele = new WebSocket(`ws://127.0.0.1:${puerto}/rele/gizmos`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, ticket)), asignacion: b64(toBinary(BattleServerAssignmentSchema, asignacion)), datos: datosDe(datosJson as never) }));
}

test('los gizmos solo van a quien los pide, con sus hombres, su rastro y su freno; y se apagan', async () => {
  await abrir(servidor.puerto);
  const ana = jugador('t-ana'), bea = jugador('t-bea');
  await hasta(() => ana.yo.pasos.length && bea.yo.pasos.length, 'el campo de las dos');
  ana.mandar({ gizmos: true });
  ana.mandar({ orden: { id: 1, bloques: [], accion: { listo: true } } });
  bea.mandar({ orden: { id: 1, bloques: [], accion: { listo: true } } });
  // en combate, Ana ve los gizmos de los dos bandos; los hombres ya se movieron un paso: cada uno con su meta
  const conMetas = (b: BloqueVisto) => b.gizmos && b.gizmos.metas.length === b.soldados;
  const visto = await hasta(() => ana.yo.fase === 'en_curso' && ana.yo.pasos.at(-1)!.length === 2 && ana.yo.pasos.at(-1)!.every(conMetas) && ana.yo.pasos.at(-1)!, 'los gizmos de Ana');
  for (const b of visto) {
    expect(b.gizmos).toMatchObject({ ruta: expect.any(Array), rastro: expect.any(Array), rezago: expect.any(Number) });
    expect(b.gizmos!.freno).toBeGreaterThanOrEqual(0.25);
    expect(b.gizmos!.freno).toBeLessThanOrEqual(1);
    expect(b.gizmos!.metas[0]).toEqual({ x: expect.any(Number), y: expect.any(Number), rastro: expect.any(Boolean) });
  }
  // Bea, que no los pidió, nunca recibe ninguno
  expect(bea.yo.pasos.length).toBeGreaterThan(1);
  expect(bea.yo.conGizmos).toBe(0);
  // al apagarlos, dejan de llegar
  ana.mandar({ gizmos: false });
  const n = ana.yo.pasos.length;
  await hasta(() => ana.yo.pasos.length >= n + 3, 'pasos tras apagar');
  expect(ana.yo.pasos.at(-1)!.some((b) => b.gizmos)).toBe(false);
  expect(bea.yo.conGizmos).toBe(0);
}, 20_000);

test('el servidor de la partida no manda gizmos aunque se pidan', async () => {
  await abrir(partida.puerto);
  const ana = jugador('t-ana', partida.puerto), bea = jugador('t-bea', partida.puerto);
  await hasta(() => ana.yo.pasos.length && bea.yo.pasos.length, 'el campo de las dos');
  ana.mandar({ gizmos: true });
  ana.mandar({ orden: { id: 1, bloques: [], accion: { listo: true } } });
  bea.mandar({ orden: { id: 1, bloques: [], accion: { listo: true } } });
  await hasta(() => ana.yo.fase === 'en_curso' && ana.yo.pasos.length > 5, 'pasos en combate');
  expect(ana.yo.conGizmos).toBe(0);
}, 20_000);
