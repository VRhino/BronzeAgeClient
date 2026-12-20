// El lado de Node de la mesa de batalla: arranca el servidor de batallas de verdad (`servidor-batalla/servidor.ts`) y hace de relé, como
// `pruebas/batallaDosJugadores.test.ts`: le pasa el ticket (el de muestra o el que editaste con F9), la asignación con tu token y los datos de juego de
// `pruebas/plaza/datos.json`. Sin motor ni lanzador. Lo carga el plugin `mesaBatalla` de `vite.config.ts`.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import WebSocket from 'ws';
import { BattleServerAssignmentSchema, BattleTicketSchema } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { datosDe } from '../../servidor-batalla/batalla';
import type { DelRele } from '../../servidor-batalla/rele';
import { arrancarServidor } from '../../servidor-batalla/servidor';
import datosJson from '../plaza/datos.json';
import { YO } from './tickets';

const SECRETO = 'mesa';
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
let abiertas = 0;

export const arrancar = (registro?: (s: string) => void) => arrancarServidor(0, SECRETO, registro ?? ((s) => console.log(`[mesa de batalla] ${s}`)), true);

/** Abre en el servidor (en `puerto`) una batalla nueva con `ticket` (protobuf en base64), con un `battleId` suyo. Devuelve con qué entrar: tu
 * `token` y, en `tokens`, el de cada héroe humano del ticket (los demás entran en otra pestaña con `?como=<heroeId>`). */
export async function abrir(puerto: number, ticketB64: string): Promise<{ puerto: number; battleId: string; token: string; tokens: Record<string, string> }> {
  const t = fromBinary(BattleTicketSchema, new Uint8Array(Buffer.from(ticketB64, 'base64')));
  const battleId = `mesa-${t.contextoEstrategico?.tipo.case ?? 'sin-tipo'}-${++abiertas}`, token = `token-${battleId}`;
  t.battleId = battleId;
  const ticket = b64(toBinary(BattleTicketSchema, t));
  const humanos = [t.atacante, t.defensor].flatMap((b) => b?.participantes ?? []).filter((p) => !p.esBot && p.heroeId !== YO).map((p) => p.heroeId);
  const tokens = Object.fromEntries([[YO, token], ...humanos.map((h) => [h, `${token}-${h}`])]);
  const asignacion = create(BattleServerAssignmentSchema, { battleId, intentoAsignacionId: battleId, tokensParticipante: Object.entries(tokens).map(([heroeId, token]) => ({ heroeId, token })) });
  const rele = new WebSocket(`ws://127.0.0.1:${puerto}/rele/${battleId}`, { headers: { 'x-secreto-rele': SECRETO } });
  await new Promise((ok, mal) => rele.on('open', ok).on('error', mal));
  // el resultado no va a ningún motor: el relé se va en cuanto el servidor tiene la batalla
  rele.send(JSON.stringify({ ticket, asignacion: b64(toBinary(BattleServerAssignmentSchema, asignacion)), datos: datosDe(datosJson as never) } satisfies DelRele), () => rele.close());
  return { puerto, battleId, token, tokens };
}
