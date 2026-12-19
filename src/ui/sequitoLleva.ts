// Lo que lleva un mercenario del Séquito al salir con su comandante. Aparte de `sequitoReglas.ts`, que no carga el cliente de red: aquí hace falta el catálogo de tropas.
import { tropasReclutables } from '../apiCliente';
import type { ContratoMercenario, EscuadraDelSequito } from '../tiposDominio';

/** Las escuadras con las que sale un mercenario del Séquito con su comandante (`conducta::que_lleva` del motor): las de su loadout fijado o, sin él, las que quepan en su Liderazgo,
 * de más escalón a menos, a igual escalón las de más soldados y luego las de id menor, sin que una que no cabe corte a las de detrás. */
export function escuadrasQueLleva(c: ContratoMercenario): EscuadraDelSequito[] {
  const hay = (c.escuadras ?? []).filter((s) => s.cantidad > 0);
  // shortcut: el cliente no sabe qué escuadras están fuera del campamento (guarnición, reserva) ni qué loadout es el fijado (lee el activo, que fijar activa);
  // si el motor publicara por escuadra si sale con el comandante, esto se borra.
  const fijadas = c.loadoutFijadoId ? hay.filter((s) => s.enLoadoutActivo) : [];
  if (fijadas.length) return fijadas;
  const tropas = tropasReclutables();
  if (!tropas) return hay; // sin catálogo no se sabe el escalón: mejor todas que un orden que cambia al llegar
  const escalon = (s: EscuadraDelSequito): number => tropas.find((t) => t.id === s.tropaId)?.escalon ?? 0;
  let libre = c.liderazgo ?? Infinity;
  return [...hay].sort((a, b) => escalon(b) - escalon(a) || b.cantidad - a.cantidad || a.id.localeCompare(b.id, undefined, { numeric: true }))
    .filter((s) => { if (s.liderazgo > libre) return false; libre -= s.liderazgo; return true; });
}
