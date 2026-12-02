// La niebla parcial (contrato 05 §5, 4H T6): a quien ya tiene la `NieblaProyectada` le llegan solo los tramos de bytes que cambiaron de cada
// máscara. Puerto de `aplicar_niebla` de `crates/contrato/src/niebla.rs`: la entera sustituye a la que hay; la parcial sobrescribe los bytes
// de sus tramos.
import type { NieblaProyectada } from './gen/bronzeage/v1/entities_pb';

export function aplicarNiebla(destino: NieblaProyectada | undefined, llega: NieblaProyectada): NieblaProyectada {
  if (!llega.parcial) return llega;
  if (!destino) throw new Error('una niebla parcial llega sobre la que el cliente ya tiene');
  for (const [mascara, tramos] of [[destino.celdas, llega.tramosCeldas], [destino.visibles, llega.tramosVisibles]] as const) {
    for (const t of tramos) mascara.set(t.datos, t.desde);
  }
  return destino;
}
