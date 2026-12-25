// El mapa solo cuando se mira (2026-12-07, recorte de tráfico): la sesión pausa la VISTA con el mapa cerrado, numera cada rectángulo que pide y
// suelta la pantalla de carga cuando llega la Delta que contesta al suyo; al reconectar con el mapa cerrado, lo reabre y lo vuelve a pausar.
import { describe, expect, test } from 'vitest';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeClienteSchema, MensajeDeServidorSchema, type CambiarVista, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { Sesion } from '../src/contrato/sesion';
import { ampliar, cubre } from '../src/mundo/zonaMirada';

/** Un WebSocket de mentira: guarda lo que manda el cliente y deja al test contestar como el servidor. */
class SocketFalso {
  static ultimo: SocketFalso;
  binaryType = '';
  readyState = 1;
  onopen?: () => void;
  onmessage?: (ev: { data: ArrayBuffer }) => void;
  onclose?: () => void;
  onerror?: () => void;
  enviados: MensajeDeServidor['cuerpo'][] = [];
  vistas: CambiarVista[] = [];
  private secuencia = 0n;
  constructor() { SocketFalso.ultimo = this; queueMicrotask(() => this.onopen?.()); }
  send(b: Uint8Array): void {
    const m = fromBinary(MensajeDeClienteSchema, b);
    if (m.cuerpo.case === 'vista') this.vistas.push(m.cuerpo.value);
  }
  close(): void {}
  servir(cuerpo: MensajeDeServidor['cuerpo']): void {
    const m = create(MensajeDeServidorSchema, { secuencia: ++this.secuencia, cuerpo });
    const b = toBinary(MensajeDeServidorSchema, m);
    this.onmessage?.({ data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer });
  }
}

const vista = { tipo: AmbitoTipo.AMBITO_VISTA, id: 'f-1' };
const rect = { min: { x: 0n, y: 0n }, max: { x: 10_000n, y: 10_000n } };
const llego = async (p: Promise<void>): Promise<boolean> => Promise.race([p.then(() => true), new Promise<boolean>((r) => setTimeout(() => r(false), 10))]);

async function abierta(): Promise<{ s: Sesion; ws: SocketFalso }> {
  const s = new Sesion({ url: 'ws://falso', token: 't', versionCliente: 'pruebas', WebSocket: SocketFalso as unknown as typeof WebSocket, reconectar: false });
  const b = s.abrir();
  await new Promise((r) => setTimeout(r, 0));
  SocketFalso.ultimo.servir({ case: 'bienvenida', value: { ambitos: [] } });
  await b;
  return { s, ws: SocketFalso.ultimo };
}

describe('el mapa en pausa', () => {
  test('pausa sin rectángulo, y al volver espera la Delta con su petición', async () => {
    const { s, ws } = await abierta();
    const primera = s.cambiarVista(rect);
    expect(ws.vistas.at(-1)).toMatchObject({ pausa: false, peticion: 1 });
    ws.servir({ case: 'foto', value: { ambito: vista, version: 5n } });
    expect(await llego(primera)).toBe(true);

    s.pausarVista();
    expect(ws.vistas.at(-1)).toMatchObject({ pausa: true });
    expect(ws.vistas.at(-1)?.rectangulo).toBeUndefined();

    const vuelta = s.cambiarVista(rect);
    expect(ws.vistas.at(-1)).toMatchObject({ pausa: false, peticion: 2 });
    // una Delta del muestreo (sin petición) o que contesta a otra anterior no la suelta
    ws.servir({ case: 'delta', value: { ambito: vista, desde: 5n, hasta: 6n } });
    ws.servir({ case: 'delta', value: { ambito: vista, desde: 6n, hasta: 7n, peticionVista: 1 } });
    expect(await llego(vuelta)).toBe(false);
    ws.servir({ case: 'delta', value: { ambito: vista, desde: 7n, hasta: 8n, peticionVista: 2 } });
    expect(await llego(vuelta)).toBe(true);
  });

  test('cerrar el mapa suelta a quien esperaba, y reconectar en pausa reabre y vuelve a pausar', async () => {
    const { s, ws } = await abierta();
    const espera = s.cambiarVista(rect);
    s.pausarVista();
    expect(await llego(espera)).toBe(true);
    ws.servir({ case: 'bienvenida', value: { ambitos: [] } });
    expect(ws.vistas.slice(-2)).toMatchObject([{ pausa: false, rectangulo: { max: { x: 10_000n } } }, { pausa: true }]);
  });
});

describe('lo que se pide del mapa', () => {
  test('con margen, y otra vez solo cuando lo que se ve se sale', () => {
    const pedida = ampliar({ minX: 100, minY: 100, maxX: 200, maxY: 140 });
    expect(pedida).toEqual({ minX: 75, minY: 90, maxX: 225, maxY: 150 });
    expect(cubre(pedida, { minX: 120, minY: 95, maxX: 220, maxY: 145 })).toBe(true);
    expect(cubre(pedida, { minX: 130, minY: 100, maxX: 230, maxY: 140 })).toBe(false);
  });
});

test('la frontera que saldría: solo se entrega la respuesta a la última pregunta', async () => {
  const { s, ws } = await abierta(), punto = { x: 1000n, y: 2000n };
  const vieja = s.pedirFrontera('as-1', punto, 1), nueva = s.pedirFrontera('as-1', punto, 2);
  const contesta = (etapa: number): void => ws.servir({ case: 'fronteraPrevista', value: { asentamientoId: 'as-1', punto, etapa, zona: [{ puntos: [punto] }] } } as never);
  contesta(1);
  expect(await llego(vieja.then(() => undefined))).toBe(false);
  contesta(2);
  expect((await nueva).zona).toHaveLength(1);
});
