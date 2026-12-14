// La mesa de batalla (`npm run mesa-batalla`): la vista de dentro de una batalla (`src/batalla/vista.ts`) contra el servidor de batallas de
// verdad, con un ticket de muestra (`tickets.ts`) y sin mapa, motor ni convocatoria. `?tipo=caravana` (o el selector) elige el ticket; cada
// carga de la página, también la recarga de Vite al guardar, abre una batalla nueva.
import { fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { abrirBatalla } from '../../src/batalla/vista';
import { MESAS } from './tickets';

const tipo = new URLSearchParams(location.search).get('tipo') ?? 'campamento';
const selector = document.querySelector<HTMLSelectElement>('#mesa select')!;
selector.innerHTML = Object.entries(MESAS).map(([id, m]) => `<option value="${id}"${id === tipo ? ' selected' : ''}>${m.nombre}</option>`).join('');
selector.addEventListener('change', () => (location.search = `?tipo=${selector.value}`));
document.querySelector('#mesa button')!.addEventListener('click', () => location.reload());

const r = await fetch(`/__mesa/abrir?tipo=${encodeURIComponent(tipo)}`);
if (!r.ok) throw new Error(await r.text());
const b = (await r.json()) as { puerto: number; battleId: string; token: string; ticket: string };
abrirBatalla(document.querySelector('#batalla')!, {
  url: `ws://${location.hostname}:${b.puerto}`, battleId: b.battleId, token: b.token,
  ticket: fromBinary(BattleTicketSchema, Uint8Array.from(atob(b.ticket), (c) => c.charCodeAt(0))),
  // «Al mapa» o «Volver al mapa»: aquí no hay mapa, otra batalla igual
  alSalir: () => location.reload(),
});
