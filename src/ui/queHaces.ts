// Qué hace tu columna ahora, en una línea del blasón del mundo («Va hacia Ugarit», «A la puerta de un campamento de bandidos», «Acampada»).
import type { ProyeccionJugador } from '../apiCliente';
import type { Ejercito } from '../tiposDominio';
import { columnaALaPuerta } from './ejercitos';
import { rotuloDe } from './eleccionClic';
import { nombreDePueblo } from './pueblos';
import { nombreSeguido } from './seguir';
import { esperandoAFundar } from './ventanaFundar';

/** Lo que no tiene nombre propio. */
const UN: Record<string, string> = {
  batalla: 'una batalla', formacion: 'una formación', ejercito: 'una columna de tu Facción', ejercitoAjeno: 'una columna ajena', caravanaAjena: 'una caravana ajena', caravana: 'tu caravana',
  avanzadaMapa: 'una avanzada', obraMapa: 'una obra', alijo: 'un alijo', mercenarios: 'un campamento de mercenarios', campamento: 'un campamento de bandidos', cerco: 'un campamento de cerco',
};

export const comoSeLlama = (p: ProyeccionJugador, sel: { tipo: string; id: string }): string => UN[sel.tipo] ?? rotuloDe(p, sel).titulo;

function puertaDe(p: ProyeccionJugador): string | null {
  const plaza = [...p.asentamientos, ...p.asentamientosAvistados].find((a) => columnaALaPuerta(p, a.posicion));
  if (plaza) return plaza.nombre ?? 'una plaza';
  const pueblo = (p.pueblos ?? []).find((x) => columnaALaPuerta(p, x.posicion));
  if (pueblo) return nombreDePueblo(pueblo);
  if ((p.avanzadas ?? []).some((x) => columnaALaPuerta(p, x.posicion))) return UN.avanzadaMapa!;
  if ((p.cercos ?? []).some((x) => columnaALaPuerta(p, x.posicion))) return UN.cerco!;
  return p.campamentosMercenarios.some((x) => columnaALaPuerta(p, x.posicion)) ? UN.mercenarios! : null;
}

/** `destino`: el nombre de lo último que se tocó para ir hacia ello; no se sabe al recargar. */
export function queHaces(p: ProyeccionJugador, c: Ejercito | undefined, destino: string | null): string {
  if (!c) return 'Tu columna no está en el mapa';
  if (esperandoAFundar(p, c)) return 'Fundando una plaza';
  if (c.formacion) return 'Espera a ser un ejército';
  const sigue = nombreSeguido();
  if (sigue) return `Sigue a ${sigue}`;
  if (c.persiguiendo) return `Persigue ${c.persiguiendo.tipo === 'caravana' ? 'una caravana' : 'a una columna'}`;
  if (c.estado !== 'estacionado') return c.estado === 'marchando' && destino ? `Va hacia ${destino}` : 'En marcha';
  const puerta = puertaDe(p);
  return puerta ? `A la puerta de ${puerta}` : c.caravanaFundacionId ? 'Lleva la Caravana de Fundación' : 'Acampada';
}
