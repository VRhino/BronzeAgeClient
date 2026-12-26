// La mesa de batalla (`npm run mesa-batalla`): la vista de dentro de una batalla (`src/batalla/vista.ts`) contra el servidor de batallas de
// verdad, con un ticket de muestra (`tickets.ts`) y sin mapa, motor ni convocatoria. `?tipo=caravana` abre la muestra de ese tipo; F9 abre el
// panel del ticket (`panel.ts`), y lo que se cambia en él se guarda en el navegador y se juega desde la batalla siguiente. Cada carga de la
// página, también la recarga de Vite al guardar, abre una batalla nueva con el ticket guardado.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { BattleParticipantSnapshotSchema, BattleTicketSchema, FaseDeAsalto, type BattleTicket } from '../../src/contrato/gen/bronzeage/v1/battle_pb';
import { abrirBatalla } from '../../src/batalla/vista';
import { cargarDibujos } from '../../src/dibujos/dibujos';
import { montarPanelRendimiento } from '../../src/ui/panelRendimiento';
import { datosDeMuestra } from './datosDeMuestra';
import { montarPanel } from './panel';
import { fotoDeAsentamiento, fotoDePlaza, heroe, idConTrazado, recorteDelLugar, ticketDe, YO } from './tickets';
import { AsentamientoSchema, EstiloEpocaSchema } from '../../src/contrato/gen/bronzeage/v1/entities_pb';
import { PuntoSchema, SigiloSchema } from '../../src/contrato/gen/bronzeage/v1/common_pb';
import { ArtefactoDeMundoSchema, PaqueteRelieveSchema } from '../../src/contrato/gen/bronzeage/v1/world_pb';
import { mapaDesdeArtefacto } from '../../src/mundo/artefacto';
import { Relieve } from '../../src/mundo/relieve';
import { mundoDesde } from '../../src/batalla/campo/mundo';
import { crearTicket, PARAMETROS } from '../../src/batalla/campo/generador';
import { claveDeConsejos } from '../../src/batalla/consejos';
import { COMO_HOY } from '../../src/ciudad3d/asiento';
import { CIUDADES_NUEVAS, ficheroDe } from './ciudadesNuevas';

datosDeMuestra();
// F10, el panel de rendimiento: como en el cliente (`src/main.ts`)
montarPanelRendimiento();

const GUARDADO = 'mesa-batalla:ticket';
const aB64 = (t: BattleTicket) => btoa(String.fromCharCode(...toBinary(BattleTicketSchema, t)));

// `?tipo=` es la muestra de ese tipo, desde cero; sin él, el ticket guardado (o la de los bandidos de nivel 1). `&mina=a` o `&mina=b`: en una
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
const ticket = guardado ? fromBinary(BattleTicketSchema, Uint8Array.from(atob(guardado), (c) => c.charCodeAt(0))) : ticketDe(tipo ?? 'bandidos-1');
const enPueblo = ticket.contextoEstrategico?.tipo.value as { puebloId?: string; nivelPlaza?: number } | undefined;
if ((trazado === 'a' || trazado === 'b') && enPueblo && 'puebloId' in enPueblo) enPueblo.puebloId = idConTrazado(trazado);
if (plaza >= 1 && plaza <= 5 && enPueblo && 'nivelPlaza' in enPueblo) enPueblo.nivelPlaza = plaza;
// en un asedio, una retoma o un levantamiento, `&plaza=1..5` es la plaza: la 1, la 3 y la 5, las de verdad del banco de la plaza 3D (`aldea.bin`,
// `pueblo.bin` y `ciudad.bin`, con sus calles, su nivel y su época) en su sitio del mundo del motor (`/__banco/mundo`), sobre su terreno; la 2 y
// la 4, o con `&muestra=1`, la de muestra (`fotoDePlaza`), en el llano, con `&brechas=0..3` brechas. `&mundo=x,y` (u): el sitio (por omisión, el de
// Lámpsaco). En el asedio, `&fase=murallas` o `&fase=interior`, la fase del nivel 5, `&abierta=1`, con la puerta principal abierta, y
// `&armas=6,2,3`, los juegos de escalas, los arietes y las torres que se armaron en el cerco
const asedio = ticket.contextoEstrategico?.tipo.case === 'asedio' ? ticket.contextoEstrategico.tipo.value : null;
const enPlaza = ['asedio', 'retoma', 'levantamiento'].includes(ticket.contextoEstrategico?.tipo.case ?? '');
// `&era=1..5`: la Era de la plaza (en una avanzada, la de su plaza madre)
const avanzada = ticket.contextoEstrategico?.tipo.case === 'avanzada' ? ticket.contextoEstrategico.tipo.value : null;
if (tipo && avanzada && q.has('era')) avanzada.estiloEpocaMadre = create(EstiloEpocaSchema, { era: Number(q.get('era')), grado: 3 });
const REAL: Record<number, string> = { 1: 'aldea', 3: 'pueblo', 5: 'ciudad' };
// `&ciudad=rio-5` (`ciudadesNuevas.ts`): una ciudad de la evaluación del trazado en su sitio, con `&campo=1000|1200|1300` m de lado jugable
const nueva = CIUDADES_NUEVAS[q.get('ciudad') ?? ''];
if (tipo && enPlaza && nueva) {
  if (enPueblo && 'nivelPlaza' in enPueblo) enPueblo.nivelPlaza = 5;
  ticket.mapa = { case: 'mapaAsentamiento', value: await plazaEnElMundo(ficheroDe(q.get('ciudad')!), nueva.mundo, Number(q.get('campo') ?? nueva.lado)) };
} else if (tipo && enPlaza && plaza >= 1 && plaza <= 5) {
  const real = q.get('muestra') === '1' ? undefined : REAL[plaza];
  ticket.mapa = { case: 'mapaAsentamiento', value: real ? await plazaEnElMundo(real, (q.get('mundo') ?? '657.188,1920.751').split(',').map(Number) as [number, number]) : fotoDePlaza(plaza, Number(q.get('brechas') ?? 0)) };
}
// `&suelo=hoy`: la ciudad, con el terreno aplanado como en main, para compararlo con el que sigue el relieve
if (ticket.mapa.case === 'mapaAsentamiento' && tipo && q.get('suelo') === 'hoy') ticket.mapa.value.settlementId += COMO_HOY;
if (ticket.mapa.case === 'mapaAsentamiento' && tipo && q.has('era')) ticket.mapa.value.estiloEpoca = create(EstiloEpocaSchema, { era: Number(q.get('era')), grado: 3 });
if (tipo && asedio) {
  asedio.fase = { murallas: FaseDeAsalto.MURALLAS, interior: FaseDeAsalto.INTERIOR }[q.get('fase') ?? ''] ?? FaseDeAsalto.UNICA;
  asedio.puertaAbierta = q.get('abierta') === '1';
  const [escalas, arietes, torres] = (q.get('armas') ?? '').split(',').map(Number);
  if (asedio.armas && q.has('armas')) Object.assign(asedio.armas, { escalas: escalas || 0, arietes: arietes || 0, torres: torres || 0 });
}
/** La plaza `nombre` del banco de la plaza 3D (`pruebas/ciudad3d/ciudades/`) puesta en (x, y) u del mundo del motor, con el recorte de su sitio. */
async function plazaEnElMundo(nombre: string, [x, y]: [number, number], lado = PARAMETROS.lado_grande) {
  const [a, m, r] = await Promise.all([new URL(`../ciudad3d/ciudades/${nombre}.bin`, import.meta.url).href, '/__banco/mundo', '/__banco/relieve'].map(async (u) => new Uint8Array(await (await fetch(u)).arrayBuffer())));
  const mundo = mundoDesde(mapaDesdeArtefacto(fromBinary(ArtefactoDeMundoSchema, m!)), new Relieve(fromBinary(PaqueteRelieveSchema, r!)));
  const lugar = crearTicket(mundo, { x, y }, { atacante: null, defensor: null }, 'mesa', { ...PARAMETROS, lado_grande: lado }, { tipo: 'campo_abierto', solitarios: false });
  return Object.assign(fotoDeAsentamiento(fromBinary(AsentamientoSchema, a!)), { centro: create(PuntoSchema, { x: BigInt(Math.round(x * 1000)), y: BigInt(Math.round(y * 1000)) }), recorte: recorteDelLugar(lugar) });
}
// `&lado=defensor`: con `?tipo=`, juegas en el bando que defiende (tu héroe y el rival cambian de bando)
if (tipo && lado === 'defensor' && ticket.atacante && ticket.defensor)
  [ticket.atacante.participantes, ticket.defensor.participantes] = [ticket.defensor.participantes, ticket.atacante.participantes];
// el sigilo de cada bando, para los pendones de las puertas
if (tipo) for (const [l, color] of [[ticket.atacante, 'azul'], [ticket.defensor, 'rojo']] as const)
  if (l) l.sigilo ??= create(SigiloSchema, { formaId: 'aspis', campoId: 'partido', emblemaId: 'toro', colorPrimarioId: color, colorSecundarioId: 'blanco', colorEmblemaId: 'ocre', orlaId: 'greca', colorOrlaId: 'ocre' });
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

void cargarDibujos();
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
