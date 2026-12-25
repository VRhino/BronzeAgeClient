// La mesa de batalla (`pruebas/batalla/`): cada ticket de muestra abre una batalla en el servidor de batallas de verdad y entras con tu token.
import { toBinary } from '@bufbuild/protobuf';
import { afterAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { BANDERAS_POR_TIPO } from '../servidor-batalla/banderas';
import { escenaDeBandidos } from '../src/batalla/campo/bandidos';
import { VERSION, type CampoDeBatalla } from '../servidor-batalla/protocolo';
import { abrir, arrancar } from './batalla/rele';
import { MESAS, ticketDe } from './batalla/tickets';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const servidor = await arrancar(() => {});
afterAll(() => servidor.cerrar());

/** Entra en la batalla con el token y devuelve el campo que ve. */
async function entrar(battleId: string, token: string): Promise<CampoDeBatalla> {
  const ws = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/batalla/${battleId}`);
  ws.on('open', () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } })));
  const campo = await new Promise<CampoDeBatalla>((ok, mal) => ws.on('message', (d, binario) => {
    const m = mensajeDeBatalla(d, binario);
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
  // antes de empezar, del enemigo no llega nada: solo tus bloques y los de tus aliados (y en una caravana, solo tus carros)
  expect(new Set(campo.bloques.map((x) => x.lado))).toEqual(new Set([campo.lado]));
  expect(campo.heroes!.every((h) => h.lado === campo.lado)).toBe(true);
  // las banderas solo en los tipos de su tabla y en las escenas de bandidos que las traen (o traen hogueras)
  const e = escenaDeBandidos(ticketDe(tipo));
  expect(campo.banderas.length > 0).toBe(mesa.contexto.case! in BANDERAS_POR_TIPO || !!(e?.bandera || e?.banderas || e?.hogueras));
  if (tipo === 'caravana') expect(new Set(campo.carros.map((c) => c.de))).toEqual(new Set([campo.lado]));
}, 30_000);
