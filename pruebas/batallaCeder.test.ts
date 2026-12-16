// Ceder el mando de una escuadra a un aliado y recuperarlo (Víctor, 2026-12-16), contra el servidor de batallas de verdad: Ana y Carla van en
// el mismo bando y Bea en el otro. Ana cede su escuadra a Carla, que la manda (menos retirarla) hasta que Ana la recupera o Carla se desconecta.
import { create, toBinary } from '@bufbuild/protobuf';
import { afterAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { BattleServerAssignmentSchema, BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { datosDe } from '../servidor-batalla/batalla';
import { VERSION, type BloqueVisto, type CampoDeBatalla } from '../servidor-batalla/protocolo';
import { arrancarServidor } from '../servidor-batalla/servidor';
import datosJson from './plaza/datos.json';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const escuadra = (heroeId: string, n: number) => ({ squadId: `e-${heroeId}`, heroeId, tropaId: 'milicia_lanceros', efectivosAutorizados: n, nivel: 1, moral: 100n });

const servidor = await arrancarServidor(0, 'secreto', () => {});
afterAll(() => servidor.cerrar());

function jugador(token: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/batalla/ceder`);
  const yo = { ws, campo: null as CampoDeBatalla | null, campos: 0, bloques: [] as BloqueVisto[], respuestas: new Map<number, string>() };
  ws.on('open', () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } })));
  ws.on('message', (d, binario) => {
    const m = mensajeDeBatalla(d, binario);
    if ('campo' in m) [yo.campo, yo.bloques, yo.campos] = [m.campo, m.campo.bloques, yo.campos + 1];
    if ('paso' in m) yo.bloques = m.paso.bloques;
    if ('respuesta' in m) yo.respuestas.set(m.respuesta.id, 'ok' in m.respuesta ? 'ok' : m.respuesta.rechazo);
  });
  const ordenar = (id: number, bloques: string[], accion: unknown) => ws.send(JSON.stringify({ v: VERSION, orden: { id, bloques, accion } }));
  return { yo, ordenar, respuesta: (id: number) => hasta(() => yo.respuestas.get(id), `la respuesta ${id} de ${token}`) };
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

test('ceder a un aliado, que la manda sin poder retirarla y la devuelve; el dueño la recupera; si el aliado se cae, vuelve sola', async () => {
  const ticket = create(BattleTicketSchema, {
    battleId: 'ceder',
    atacante: { participantes: [
      { heroeId: 'ana', esBot: false, escuadras: [escuadra('ana', 15)] },
      { heroeId: 'carla', esBot: false, escuadras: [escuadra('carla', 15)] },
      { heroeId: 'bot', esBot: true, escuadras: [escuadra('bot', 10)] },
    ] },
    defensor: { participantes: [{ heroeId: 'bea', esBot: false, escuadras: [escuadra('bea', 20)] }] },
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
  const asignacion = create(BattleServerAssignmentSchema, { battleId: 'ceder', tokensParticipante: [{ heroeId: 'ana', token: 't-ana' }, { heroeId: 'carla', token: 't-carla' }, { heroeId: 'bea', token: 't-bea' }] });
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/ceder`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, ticket)), asignacion: b64(toBinary(BattleServerAssignmentSchema, asignacion)), datos: datosDe(datosJson as never) }));

  const ana = jugador('t-ana'), carla = jugador('t-carla'), bea = jugador('t-bea');
  await Promise.all([hasta(() => ana.yo.campo, 'Ana'), hasta(() => carla.yo.campo, 'Carla'), hasta(() => bea.yo.campo, 'Bea')]);
  expect([ana.yo.campo!.heroe, ana.yo.campo!.tuyos, carla.yo.campo!.tuyos]).toEqual(['ana', ['e-ana'], ['e-carla']]);

  // solo a un humano conectado de tu bando: ni al enemigo, ni a un bot, ni a ti misma, ni a quien no está
  for (const [id, a] of [[1, 'bea'], [2, 'bot'], [3, 'ana'], [4, 'nadie']] as const) ana.ordenar(id, ['e-ana'], { ceder: { a } });
  expect(await Promise.all([1, 2, 3, 4].map(ana.respuesta))).toEqual(['no_es_aliado', 'no_es_aliado', 'no_es_aliado', 'no_es_aliado']);
  // ni lo que no es tuyo
  carla.ordenar(1, ['e-ana'], { ceder: { a: 'ana' } });
  expect(await carla.respuesta(1)).toBe('no_es_tuyo');

  // Ana cede a Carla: a las dos les llega el campo otra vez; la manda Carla y sigue siendo de Ana
  const [na, nc] = [ana.yo.campos, carla.yo.campos];
  ana.ordenar(5, ['e-ana'], { ceder: { a: 'carla' } });
  expect(await ana.respuesta(5)).toBe('ok');
  await hasta(() => ana.yo.campos > na && carla.yo.campos > nc, 'los campos nuevos');
  expect([ana.yo.campo!.tuyos, [...carla.yo.campo!.tuyos].sort()]).toEqual([[], ['e-ana', 'e-carla']]);
  expect(carla.yo.bloques.find((b) => b.id === 'e-ana')).toMatchObject({ de: 'ana', cedida: { de: 'ana', a: 'carla' } });
  // el otro bando no sabe de cesiones
  expect(bea.yo.bloques.find((b) => b.id === 'e-ana')).toBeUndefined();

  // Ana ya no la manda; Carla sí, pero no puede retirarla ni volver a cederla
  ana.ordenar(6, ['e-ana'], { alto: true });
  carla.ordenar(2, ['e-ana'], { alto: true });
  carla.ordenar(3, ['e-ana'], { retirada: true });
  carla.ordenar(4, ['e-ana'], { ceder: { a: 'ana' } });
  expect([await ana.respuesta(6), await carla.respuesta(2), await carla.respuesta(3), await carla.respuesta(4)]).toEqual(['no_es_tuyo', 'ok', 'solo_el_dueno', 'no_es_tuyo']);

  // Carla se la devuelve
  carla.ordenar(5, ['e-ana'], { recuperar: true });
  expect(await carla.respuesta(5)).toBe('ok');
  await hasta(() => ana.yo.campo!.tuyos.includes('e-ana') && !carla.yo.campo!.tuyos.includes('e-ana'), 'devuelta');

  // se la cede otra vez y Ana la recupera
  ana.ordenar(7, ['e-ana'], { ceder: { a: 'carla' } });
  expect(await ana.respuesta(7)).toBe('ok');
  await hasta(() => carla.yo.campo!.tuyos.includes('e-ana'), 'cedida otra vez');
  ana.ordenar(10, ['e-ana'], { recuperar: true });
  expect(await ana.respuesta(10)).toBe('ok');
  await hasta(() => ana.yo.campo!.tuyos.includes('e-ana') && !carla.yo.campo!.tuyos.includes('e-ana'), 'la escuadra de vuelta');
  await hasta(() => !carla.yo.bloques.find((b) => b.id === 'e-ana')?.cedida, 'sin la marca de cedida');

  // se la cede otra vez y Carla se desconecta: vuelve sola a Ana al momento
  ana.ordenar(8, ['e-ana'], { ceder: { a: 'carla' } });
  expect(await ana.respuesta(8)).toBe('ok');
  await hasta(() => !ana.yo.campo!.tuyos.includes('e-ana'), 'cedida otra vez');
  carla.yo.ws.close();
  await hasta(() => ana.yo.campo!.tuyos.includes('e-ana'), 'de vuelta al caerse Carla', 3000);
  // y a quien ya no está no se le cede
  ana.ordenar(9, ['e-ana'], { ceder: { a: 'carla' } });
  expect(await ana.respuesta(9)).toBe('no_es_aliado');
  for (const ws of [ana.yo.ws, bea.yo.ws, rele]) ws.close();
}, 30_000);
