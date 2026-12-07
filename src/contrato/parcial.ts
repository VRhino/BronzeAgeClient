// El cambio parcial de una entidad (contrato 05 §5): copia de `datos` los campos de la máscara (un campo con su valor por defecto se pone a él, un
// `optional` ausente se borra). Puerto de `crates/contrato/src/parcial.rs`. Desde la tanda 5 de tráfico (motor 0.86.0) cualquier clase puede llegar
// parcial (la VISTA manda de lo que ya se tiene solo lo que cambió), así que los nombres de la máscara (snake_case del .proto) se resuelven con el
// descriptor de cada clase del `oneof` de `Entidad`: un campo o una clase nuevos del contrato entran solos al regenerar.
import type { DescMessage } from '@bufbuild/protobuf';
import { EntidadSchema } from './gen/bronzeage/v1/session_pb';

const nombres: ReadonlyMap<string, ReadonlyMap<string, string>> = new Map(
  EntidadSchema.oneofs[0]!.fields.filter((f): f is typeof f & { message: DescMessage } => f.message !== undefined)
    .map((f) => [f.localName, new Map(f.message.fields.map((x) => [x.name, x.localName]))]),
);

/** Aplica sobre `destino` el parcial `datos` de la misma clase (`caso`, el del `oneof`); `false` si no conoce la clase. */
export function aplicarParcial(caso: string, destino: object, datos: object, campos: readonly string[]): boolean {
  const local = nombres.get(caso);
  if (!local) return false;
  const d = destino as Record<string, unknown>;
  const o = datos as Record<string, unknown>;
  for (const c of campos) {
    if (c === 'id') continue;
    const l = local.get(c);
    if (l) d[l] = o[l];
  }
  return true;
}
