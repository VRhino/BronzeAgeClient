import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { MensajeDeClienteSchema, MensajeDeServidorSchema, type CambiarVista, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';

/** Un WebSocket de mentira: guarda lo que manda el cliente y deja al test contestar como el servidor. */
export class SocketFalso {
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
