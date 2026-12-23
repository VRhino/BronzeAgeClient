// Participación (mecánica 54): los puntos que gana cada héroe en una plaza al defenderla (asedio, sus pueblos, sus caravanas) y al ganar
// batallas residiendo en ella. Viaja en `Asentamiento.participacion` (desde dentro) y, sumada por miembro, en `Faccion.miembros` (la propia).
// Aquí, la lista de miembros de la Facción con su residencia; los vecinos de la plaza, en `panelGobierno.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import type { Faccion } from '../tiposDominio';
import { ayuda } from './ayuda';
import { nombreDeHeroe } from './nombres';
import { chapaDeMarca } from './mercenarios';

type Escapar = (s: string) => string;

const CARGO_NOMBRE: Record<string, string> = {
  rey: 'Rey', embajador: 'Embajador', gobernador: 'Gobernador', maestroObras: 'Maestro de Obras', maestroCaravanas: 'Maestro de Caravanas', tesorero: 'Tesorero', general: 'General',
};
const nombreCargo = (c: string): string => CARGO_NOMBRE[c] ?? c;

/** Miembros de tu Facción con sus cargos, dónde residen y su participación sumada. */
export function htmlMiembrosFaccion(p: ProyeccionJugador, f: Faccion, e: Escapar): string {
  if (!f.miembros?.length) return '';
  const residencia = (id?: string): string => {
    if (!id) return 'sin residencia';
    if (id.startsWith('camp-')) return 'campamento de mercenarios';
    const a = [...p.asentamientos, ...(p.asentamientosAvistados ?? [])].find((x) => x.id === id) as { nombre?: string } | undefined;
    return a?.nombre || id;
  };
  const cargo = (c: string): string => {
    const [k, donde] = c.split('@');
    return donde ? `${nombreCargo(k!)} de ${residencia(donde)}` : nombreCargo(k!);
  };
  const miembros = [...f.miembros].sort((x, y) => y.participacion - x.participacion);
  return `<section class="participacion">
    <h3>Miembros${ayuda('faccion:miembros', 'Cada ciudadano con sus cargos, dónde reside y la suma de su participación en las plazas que son hoy de la Facción.')}</h3>
    <ul class="participacion-lista">${miembros.map((m) => `<li class="${m.heroeId === p.heroeId ? 'participacion-yo' : ''}"><span>${e(nombreDeHeroe(p, m.heroeId))} ${chapaDeMarca(m.marca)}${m.cargos.length ? ` <small>· ${e(m.cargos.map(cargo).join(', '))}</small>` : ''}<small class="participacion-donde">${e(residencia(m.residenciaId))}</small></span><strong>${m.participacion}</strong></li>`).join('')}</ul>
  </section>`;
}
