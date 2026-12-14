import { inflateRawSync } from 'node:zlib';
import type { DelServidor } from '../servidor-batalla/protocolo';

/** Un mensaje del servidor de batallas: el largo llega comprimido (deflate-raw) y en binario; el corto, en texto. Vale para `ws` (`data`, `binario`)
 * y para el WebSocket de Node con `binaryType = 'arraybuffer'`. */
export function mensajeDeBatalla(d: unknown, binario = typeof d !== 'string'): DelServidor {
  if (!binario) return JSON.parse(String(d)) as DelServidor;
  const b = Buffer.isBuffer(d) ? d : Buffer.from(d as ArrayBuffer);
  return JSON.parse(inflateRawSync(b).toString()) as DelServidor;
}
