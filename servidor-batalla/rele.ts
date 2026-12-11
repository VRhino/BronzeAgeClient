// El relé (docs/Analisis_Batallas_Bandidos.md §4.2): el proceso de batalla que arranca el lanzador del motor, uno por batalla, como
// arrancaría a Conquest (`LANZADOR_PROCESO=node`, `LANZADOR_ARGUMENTOS=--import tsx <ruta>/servidor-batalla/rele.ts`). El lanzador le
// pone detrás `--batalla <uuid> --lanzador 127.0.0.1:<p> --puerto <n>`; `--puerto` no se usa: el relé no escucha nada.
//
// 1. Lee del socket local del lanzador el ticket y la asignación (Protobuf delimitado, como `EnlaceLanzador.cs` de Conquest) y manda el inicio.
// 2. Sin ningún humano, la resuelve con números en el acto (§3.11).
// 3. Con humanos, se la pasa al servidor de batallas (`BATALLAS`/rele/<battleId>, con `SECRETO_RELE`) y le devuelve al lanzador su resultado.
// 4. Cuando el motor acusa el resultado, sale.
// 5. Si pierde el servidor de batallas a mitad, reintenta 5 veces cada 3 s; si el servidor ya no la tiene (se reinició) o fallan todos, saca
//    a cada héroe sin castigo (`salidasSinCastigo`: libres en el acto, con sus escuadras enteras) y sale sin resultado: el motor la da por
//    fallida al vencer su plazo, sin que nadie pierda nada.
//
// Los datos de juego (tropas, poder, varianza) los pide al motor (`GET /v1/datos`), en `LANZADOR_MOTOR`, que hereda del lanzador.
import { connect } from 'node:net';
import { create, fromBinary, toBinary, type MessageInitShape } from '@bufbuild/protobuf';
import { sizeDelimitedDecodeStream, sizeDelimitedEncode } from '@bufbuild/protobuf/wire';
import WebSocket from 'ws';
import {
  BattleResultSchema, BattleServerAssignmentSchema, BattleTicketSchema, IncorporacionBatallaSchema, SalidaBatallaSchema, TokensBatallaSchema,
  type BattleServerAssignment, type BattleTicket, type IncorporacionBatalla,
} from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { MensajeDeServidorDeBatallaSchema, MensajeParaProcesoDeBatallaSchema } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { datosDe, resolverConNumeros, salidasSinCastigo, VERSION_SERVIDOR, type DatosDeBatalla } from './batalla';
import { PERDIDA } from './protocolo';

/** Lo que el relé le dice al servidor de batallas y lo que este le contesta (JSON; lo de protobuf, en binario y base64). */
export type DelRele = { ticket: string; asignacion: string; datos: DatosDeBatalla; retomar?: boolean } | { incorporacion: string } | { tokens: string };
export type AlRele = { resultado: string } | { salida: string };

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const id = arg('--batalla'), lanzador = arg('--lanzador');
if (!id || !lanzador) {
  console.error('uso: rele.ts --batalla <uuid> --lanzador <host:puerto> [--puerto <n>]');
  process.exit(2);
}
const MOTOR = process.env.LANZADOR_MOTOR ?? '127.0.0.1:7878';
const BATALLAS = process.env.BATALLAS ?? 'ws://127.0.0.1:8790';
const SECRETO = process.env.SECRETO_RELE ?? '';
const log = (s: string) => console.log(`relé ${id}: ${s}`);
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');

const [host, puerto] = [lanzador.slice(0, lanzador.lastIndexOf(':')), Number(lanzador.slice(lanzador.lastIndexOf(':') + 1))];
const socket = connect(puerto, host);
const mandar = (cuerpo: MessageInitShape<typeof MensajeDeServidorDeBatallaSchema>['cuerpo']) => socket.write(sizeDelimitedEncode(MensajeDeServidorDeBatallaSchema, create(MensajeDeServidorDeBatallaSchema, { cuerpo })));

const datos = fetch(`http://${MOTOR}/v1/datos`).then((r) => {
  if (!r.ok) throw new Error(`/v1/datos: ${r.status}`);
  return r.json() as Promise<Parameters<typeof datosDe>[0]>;
}).then(datosDe);

let ticket: BattleTicket | null = null;
const incorporaciones: IncorporacionBatalla[] = [];
const servidor: { ws: WebSocket | null } = { ws: null };
/** Lo que llega para el servidor de batallas antes de que esté conectado. */
const cola: DelRele[] = [];
const REINTENTOS = 5, ENTRE_REINTENTOS_MS = 3000;
const alServidor = (m: DelRele) => (servidor.ws?.readyState === WebSocket.OPEN ? servidor.ws.send(JSON.stringify(m)) : cola.push(m));

async function empezar(t: BattleTicket, a: BattleServerAssignment): Promise<void> {
  mandar({ case: 'inicio', value: { schemaVersion: 1, battleId: t.battleId, ticketRevision: t.ticketRevision, intentoAsignacionId: a.intentoAsignacionId } });
  const d = await datos;
  if (!a.tokensParticipante.length) {
    const r = resolverConNumeros(t, a, incorporaciones, d, Date.now(), VERSION_SERVIDOR);
    log(`sin humanos: con números, gana el ${r.ganador === 1 ? 'atacante' : 'defensor'}`);
    mandar({ case: 'resultado', value: r });
    return;
  }
  let conectado = false, conResultado = false, fallos = 0;
  const perdida = (por: string) => {
    // shortcut: el campamento de bandidos (sin héroe) sigue apartado hasta que el motor la vence por su plazo; con una salida «sin resultado» en el motor, cerrarla en el acto
    const salidas = salidasSinCastigo(t, a, incorporaciones);
    for (const s of salidas) mandar({ case: 'salida', value: s });
    log(`batalla perdida (${por}): ${salidas.length} héroes fuera sin castigo; sin resultado, el motor la da por fallida`);
    socket.end();
  };
  const conectar = () => {
    const ws = new WebSocket(`${BATALLAS}/rele/${t.battleId}`, { headers: { 'x-secreto-rele': SECRETO } });
    ws.on('open', () => {
      servidor.ws = ws;
      ws.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, t)), asignacion: b64(toBinary(BattleServerAssignmentSchema, a)), datos: d, retomar: conectado } satisfies DelRele));
      for (const m of cola.splice(0)) ws.send(JSON.stringify(m));
      log(`${conectado ? 'de vuelta' : ''} en el servidor de batallas (${a.tokensParticipante.length} humanos)`);
      [conectado, fallos] = [true, 0];
    });
    ws.on('message', (texto) => {
      const m = JSON.parse(String(texto)) as AlRele;
      if ('salida' in m) {
        log('salida al lanzador');
        return mandar({ case: 'salida', value: fromBinary(SalidaBatallaSchema, new Uint8Array(Buffer.from(m.salida, 'base64'))) });
      }
      conResultado = true;
      log('resultado al lanzador');
      mandar({ case: 'resultado', value: fromBinary(BattleResultSchema, new Uint8Array(Buffer.from(m.resultado, 'base64'))) });
    });
    ws.on('error', (e) => {
      log(`servidor de batallas: ${e.message}`);
      // sin servidor de batallas desde el principio, con números: que la columna no se quede bloqueada hasta que el lanzador mate el proceso
      if (conectado) return;
      const r = resolverConNumeros(t, a, incorporaciones, d, Date.now(), VERSION_SERVIDOR);
      log(`sin servidor de batallas: con números, gana el ${r.ganador === 1 ? 'atacante' : 'defensor'}`);
      mandar({ case: 'resultado', value: r });
    });
    ws.on('close', (codigo) => {
      servidor.ws = null;
      if (!conectado || conResultado) return;
      if (codigo === PERDIDA) return perdida('el servidor de batallas ya no la tiene');
      if (++fallos > REINTENTOS) return perdida(`${REINTENTOS} reintentos sin servidor de batallas`);
      log(`servidor de batallas perdido: reintento ${fallos} de ${REINTENTOS}`);
      setTimeout(conectar, ENTRE_REINTENTOS_MS);
    });
  };
  conectar();
}

try {
  for await (const m of sizeDelimitedDecodeStream(MensajeParaProcesoDeBatallaSchema, socket)) {
    const c = m.cuerpo;
    if (c.case === 'ticket') ticket = c.value;
    else if (c.case === 'asignacion' && ticket) await empezar(ticket, c.value);
    else if (c.case === 'incorporacion') {
      incorporaciones.push(c.value);
      alServidor({ incorporacion: b64(toBinary(IncorporacionBatallaSchema, c.value)) });
    } else if (c.case === 'tokens') alServidor({ tokens: b64(toBinary(TokensBatallaSchema, c.value)) });
    else if (c.case === 'acuse') {
      log(`acuse de ${c.value.mensaje}: ${c.value.resultado}${c.value.rechazo ? ` (${c.value.rechazo.codigo}: ${c.value.rechazo.mensaje})` : ''}`);
      if (c.value.mensaje === 'resultado') break;
    }
  }
} catch (e) {
  log(e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
}
servidor.ws?.close();
socket.end();
