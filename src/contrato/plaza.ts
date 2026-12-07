// El cambio parcial de un `Asentamiento` (contrato 05 §5, decisión 2 de 4H) y, desde el contrato 0.49.0, de un `CampamentoMercenarios`: las dos
// entidades grandes viajan con máscara de campos, solo lo que cambió (el campamento en su CAMPAMENTO y, sin su planta, en la VISTA). Puerto de
// `crates/contrato/src/plaza.rs` y `campamento.rs`: copia de `datos` los campos de la máscara (un campo con su valor por defecto se pone a él, un
// `optional` ausente se borra). En vez de la lista a mano del motor, los nombres de la máscara (snake_case del .proto) se resuelven con el
// descriptor generado, así que un campo nuevo del contrato entra solo al regenerar.
import type { DescMessage } from '@bufbuild/protobuf';
import { AsentamientoSchema, CampamentoMercenariosSchema, type Asentamiento, type CampamentoMercenarios } from './gen/bronzeage/v1/entities_pb';

function aplicador<T>(schema: DescMessage): (destino: T, datos: T, campos: readonly string[]) => void {
  const local: ReadonlyMap<string, string> = new Map(schema.fields.map((f) => [f.name, f.localName]));
  return (destino, datos, campos) => {
    const d = destino as unknown as Record<string, unknown>;
    const o = datos as unknown as Record<string, unknown>;
    for (const c of campos) {
      if (c === 'id') continue;
      const l = local.get(c);
      if (l) d[l] = o[l];
    }
  };
}

export const aplicarPlaza = aplicador<Asentamiento>(AsentamientoSchema);
export const aplicarCampamento = aplicador<CampamentoMercenarios>(CampamentoMercenariosSchema);
