// La mesa de batalla (`npm run mesa-batalla`): la vista de dentro de una batalla (`src/batalla/vista.ts`) contra el servidor de batallas de
// verdad, con un ticket de muestra (`tickets.ts`) y sin mapa, motor ni convocatoria. `?tipo=caravana` abre la muestra de ese tipo; F9 abre el
// panel del ticket (`panel.ts`), y lo que se cambia en él se guarda en el navegador y se juega desde la batalla siguiente. Cada carga de la
// página, también la recarga de Vite al guardar, abre una batalla nueva con el ticket guardado.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { BattleParticipantSnapshotSchema, BattleTicketSchema, FaseDeAsalto, type BattleTicket } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { abrirBatalla } from '../../src/batalla/vista';
import { montarPanelRendimiento } from '../../src/ui/panelRendimiento';
import { datosDeMuestra } from './datosDeMuestra';
import { montarPanel } from './panel';
import { fotoDePlaza, heroe, idConTrazado, ticketDe, YO } from './tickets';
import { claveDeConsejos } from '../../src/batalla/consejos';

datosDeMuestra();
// F10, el panel de rendimiento: como en el cliente (`src/main.ts`)
montarPanelRendimiento();

const GUARDADO = 'mesa-batalla:ticket';
const aB64 = (t: BattleTicket) => btoa(String.fromCharCode(...toBinary(BattleTicketSchema, t)));

// `?tipo=` es la muestra de ese tipo, desde cero; sin él, el ticket guardado (o la muestra del campamento). `&mina=a` o `&mina=b`: en una
// de mina, el trazado A o el B2 (`campo/mina.ts`), con una id de pueblo que lo saca (el servidor lo saca de ella también). `&plaza=1..5`: en un
// levantamiento o una retoma, el nivel de la plaza
const tipo = new URLSearchParams(location.search).get('tipo'), lado = new URLSearchParams(location.search).get('lado'), trazado = new URLSearchParams(location.search).get('mina'), plaza = Number(new URLSearchParams(location.search).get('plaza'));
const q = new URLSearchParams(location.search);
// `&consejos=1`: los consejos del campamento de bandidos de nivel 1, otra vez desde el primero
if (new URLSearchParams(location.search).get('consejos')) localStorage.removeItem(claveDeConsejos(YO));
// y se quita de la URL: la recarga de Vite sigue con lo que edites
if (tipo) {
  localStorage.removeItem(GUARDADO);
  history.replaceState(null, '', location.pathname);
}
const guardado = localStorage.getItem(GUARDADO);
const ticket = guardado ? fromBinary(BattleTicketSchema, Uint8Array.from(atob(guardado), (c) => c.charCodeAt(0))) : ticketDe(tipo ?? 'campamento');
const enPueblo = ticket.contextoEstrategico?.tipo.value as { puebloId?: string; nivelPlaza?: number } | undefined;
if ((trazado === 'a' || trazado === 'b') && enPueblo && 'puebloId' in enPueblo) enPueblo.puebloId = idConTrazado(trazado);
if (plaza >= 1 && plaza <= 5 && enPueblo && 'nivelPlaza' in enPueblo) enPueblo.nivelPlaza = plaza;
// en un asedio, `&plaza=1..5` es la plaza de muestra (`fotoDePlaza`) y `&brechas=0..3`, sus brechas; `&fase=murallas` o `&fase=interior`, la
// fase del nivel 5, y `&abierta=1`, con la puerta principal abierta
const asedio = ticket.contextoEstrategico?.tipo.case === 'asedio' ? ticket.contextoEstrategico.tipo.value : null;
if (tipo && asedio) {
  if (plaza >= 1 && plaza <= 5) ticket.mapa = { case: 'mapaAsentamiento', value: fotoDePlaza(plaza, Number(q.get('brechas') ?? 0)) };
  asedio.fase = { murallas: FaseDeAsalto.MURALLAS, interior: FaseDeAsalto.INTERIOR }[q.get('fase') ?? ''] ?? FaseDeAsalto.UNICA;
  asedio.puertaAbierta = q.get('abierta') === '1';
}
// `&lado=defensor`: con `?tipo=`, juegas en el bando que defiende (tu héroe y el rival cambian de bando)
if (tipo && lado === 'defensor' && ticket.atacante && ticket.defensor)
  [ticket.atacante.participantes, ticket.defensor.participantes] = [ticket.defensor.participantes, ticket.atacante.participantes];
// `&heroes=N` (hasta 15): con `?tipo=`, cada bando con N héroes, los que faltan de la máquina, con tres escuadras cada uno (como un 15 contra 15
// de las pruebas del asalto); mandas solo lo tuyo. `&mirar=1`: tu héroe también es de la máquina, y solo miras
const heroes = Math.min(15, Number(q.get('heroes') ?? 0));
if (tipo && ticket.atacante && ticket.defensor) {
  const tropas: [string, number][] = [['hoplitas_ciudadanos', 30], ['arqueros', 20], ['espadachines_bronce', 30]];
  for (const [k, l] of [['a', ticket.atacante], ['d', ticket.defensor]] as const)
    for (let i = l.participantes.length; i < heroes; i++) l.participantes.push(create(BattleParticipantSnapshotSchema, heroe(`${k}${i}`, `${k === 'a' ? 'Asaltante' : 'Defensor'} ${i}`, k === 'a' ? 'lanza_escudo_redondo' : 'espada_escudo_mediano', tropas)));
  if (q.get('mirar') === '1') for (const p of [...ticket.atacante.participantes, ...ticket.defensor.participantes]) p.esBot = true;
}
const guardar = (t: BattleTicket) => localStorage.setItem(GUARDADO, aB64(t));
guardar(ticket);

const panel = document.querySelector<HTMLElement>('#mesa')!;
montarPanel(panel, ticket, guardar, () => location.reload(), (t) => (location.search = `?tipo=${t}`));
// F9 abre y cierra el panel: una tecla que la batalla no usa (Víctor, 2026-12-14)
window.addEventListener('keydown', (e) => {
  if (e.key !== 'F9') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  panel.hidden = !panel.hidden;
}, true);

// `?como=aliado`: entra en la última batalla abierta como ese héroe del ticket (dos jugadores en dos pestañas), sin abrir otra
const como = new URLSearchParams(location.search).get('como'), ULTIMA = 'mesa-batalla:ultima';
let b: { puerto: number; battleId: string; token: string; tokens: Record<string, string> };
if (como) b = JSON.parse(localStorage.getItem(ULTIMA) ?? 'null');
else {
  const r = await fetch('/__mesa/abrir', { method: 'POST', body: aB64(ticket) });
  if (!r.ok) throw new Error(await r.text());
  b = await r.json();
  localStorage.setItem(ULTIMA, JSON.stringify(b));
}
const token = como ? b?.tokens[como] : b.token;
if (!token) throw new Error(`no hay batalla abierta con «${como}»: abre antes la mesa sin ?como`);
abrirBatalla(document.querySelector('#batalla')!, {
  url: `ws://${location.hostname}:${b.puerto}`, battleId: b.battleId, token, ticket,
  // «Volver al mapa»: aquí no hay mapa, otra batalla igual
  alSalir: () => location.reload(),
  gizmos: true,
});
