// La mesa de batalla (`pruebas/batalla/`): cada ticket de muestra abre una batalla en el servidor de batallas de verdad y entras con tu token.
// Las que la mesa da por jugables tienen bloques en los dos bandos; las de rebeldes, aún no (el servidor no pone los de poder fijo).
import { toBinary } from '@bufbuild/protobuf';
import { afterAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { VERSION, type CampoDeBatalla, type DelServidor } from '../servidor-batalla/protocolo';
import { abrir, arrancar } from './batalla/rele';
import { MESAS, ticketDe } from './batalla/tickets';

const servidor = await arrancar(() => {});
afterAll(() => servidor.cerrar());

/** Entra en la batalla con el token y devuelve el campo que ve. */
async function entrar(battleId: string, token: string): Promise<CampoDeBatalla> {
  const ws = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/batalla/${battleId}`);
  ws.on('open', () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } })));
  const campo = await new Promise<CampoDeBatalla>((ok, mal) => ws.on('message', (d) => {
    const m = JSON.parse(String(d)) as DelServidor;
    if ('campo' in m) ok(m.campo);
    if ('error' in m) mal(new Error(m.error));
  }));
  ws.close();
  return campo;
}

test.each(Object.entries(MESAS))('la mesa «%s» abre una batalla con su ticket y entras', async (tipo, mesa) => {
  const b = await abrir(servidor.puerto, Buffer.from(toBinary(BattleTicketSchema, ticketDe(tipo))).toString('base64'));
  const campo = await entrar(b.battleId, b.token);
  expect(campo.tipo).toBe(mesa.contexto.case);
  expect(campo.tuyos.length).toBeGreaterThan(0);
  const lados = new Set(campo.bloques.map((x) => x.lado));
  expect(lados.size === 2).toBe(mesa.jugable);
  if (tipo === 'caravana') expect(new Set(campo.carros.map((c) => c.dueno))).toEqual(new Set(['atacante', 'defensor']));
}, 30_000);
