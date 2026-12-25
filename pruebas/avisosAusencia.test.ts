// Lo que pasó mientras el jugador estaba fuera (`Foto.eventos` del ámbito del héroe) entra en Avisos callado, sin ver y con su hora, y no se repite al volver a llegar.
import { beforeEach, expect, test, vi } from 'vitest';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { EPOCA_CONTRATO } from '../src/motor/proyeccion';
import type { ProyeccionJugador } from '../src/tiposDominio';
import { contextoDe } from './plaza/contexto';
import { SocketFalso } from './socketFalso';

const guardado = new Map<string, string>([['bac_jugador_sesion_id', 's'], ['bac_jugador_usuario', 'u']]);
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v), removeItem: (k: string) => guardado.delete(k) });
vi.stubGlobal('WebSocket', SocketFalso);
const { cerrarPresencia, unirseAPartida } = await import('../src/apiCliente');
const { avisarDeEventos, historialDeAvisos, reiniciarAvisos } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');

const HORA = 3_600_000, AHORA = 100 * HORA;
const echan = (version: number, haceHoras: number) => ({ codigo: 'faccion.expulsado', version: BigInt(version), enMs: BigInt(AHORA - haceHoras * HORA), heroesIds: ['h'], payload: { heroeId: 'h', faccionId: 'f-2' } });
const versiones = (): number[] => historialDeAvisos().map((a) => a.version);
async function entrar(versionMundo: number, ...eventos: ReturnType<typeof echan>[]): Promise<void> {
  cerrarPresencia();
  reiniciarAvisos();
  const dentro = unirseAPartida('mundo');
  await new Promise((r) => setTimeout(r, 0));
  SocketFalso.ultimo.servir({ case: 'bienvenida', value: { ambitos: [] } });
  await dentro;
  await vuelveLaFoto(versionMundo, ...eventos);
}
async function vuelveLaFoto(versionMundo: number, ...eventos: ReturnType<typeof echan>[]): Promise<void> {
  SocketFalso.ultimo.servir({ case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'h' }, version: BigInt(versionMundo), eventos } });
  await avisarDeEventos('mundo', versionMundo);
}

beforeEach(() => {
  guardado.delete('bac_avisos_mundo_h');
  estadoCliente.proyeccionUltima = { ...contextoDe({}, { directorioFacciones: [{ id: 'f-2', nombre: 'Hatti' }] } as never).proyeccion, heroeId: 'h', instante: AHORA + EPOCA_CONTRATO } as ProyeccionJugador;
});

test('al volver, lo de tu ausencia está sin ver y con la hora en que pasó', async () => {
  await entrar(20, echan(11, 5), echan(12, 2));
  expect(versiones()).toEqual([12, 11]);
  expect(historialDeAvisos().map((a) => a.leido)).toEqual([false, false]);
  expect(historialDeAvisos().map((a) => Math.round((Date.now() - a.hasta) / HORA))).toEqual([2, 5]);
});
test('si la misma lista vuelve a llegar, solo entra lo posterior a lo ya avisado', async () => {
  await entrar(20, echan(31, 5));
  await vuelveLaFoto(40, echan(31, 5), echan(35, 1));
  expect(versiones()).toEqual([35, 31]);
  await entrar(50, echan(31, 5), echan(35, 1), echan(45, 0));
  expect(versiones()).toEqual([45, 35, 31]);
});
test('esperan a que lleguen los nombres de las demás Facciones', async () => {
  const conNombres = estadoCliente.proyeccionUltima!;
  estadoCliente.proyeccionUltima = { ...conNombres, faccionId: 'f-1', directorioFacciones: undefined } as ProyeccionJugador;
  await entrar(70, echan(65, 1));
  expect(versiones()).toEqual([]);
  estadoCliente.proyeccionUltima = conNombres;
  await avisarDeEventos('mundo', 70);
  expect(historialDeAvisos().map((a) => a.texto)).toEqual(['Te echan de Hatti.']);
});
test('una partida nueva empieza sin los avisos de la anterior', async () => {
  await entrar(500, echan(400, 1));
  await entrar(60, echan(55, 1));
  expect(versiones()).toEqual([55]);
});
