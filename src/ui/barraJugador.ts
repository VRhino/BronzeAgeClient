// Barra superior del JUGADOR: los menús que son suyos —héroe, escuadras, Facción— y no de un sitio concreto, accesibles desde cualquier
// vista (mapa, campamento, asentamiento). Lo propio de cada sitio (mercado, edificios, salir…) vive en la pantalla de ese sitio.
// Aquí solo está el HTML y la lista de paneles; quien pinta cada panel y cablea los botones es `main.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { svgSigilo } from '../sigilo/sigilo';

// Tecnología ya no tiene botón: es una pestaña de la Facción (Víctor, 2026-11-03: «las tecnologías afectan al jugador a través de la Facción»).
// Héroe, Escuadras y Carro son desde la 0.161.0 una sola ventana, la Base personal (`basePersonal.ts`; también con la tecla B).
// La Crónica no tiene botón en la barra desde la 0.266.2: se abre desde el menú del avatar, junto a «Cerrar sesión» (Víctor, 2026-12-14).
export type PanelJugador = 'base' | 'faccion' | 'misiones' | 'compania' | 'avisos';

const BOTONES: [PanelJugador, string][] = [
  ['base', 'Base'],
  ['faccion', 'Facción'],
  ['misiones', 'Misiones'],
  ['compania', 'Compañía'],
  ['avisos', 'Avisos'],
];

/** Los botones son estandartes: el dibujo de cada uno; el de la Facción, con vuestro escudo. */
const estandarte = (id: PanelJugador | 'mapa', p: ProyeccionJugador): string =>
  id === 'faccion' ? svgSigilo(p.facciones.find((f) => f.id === p.faccionId)?.sigilo, 32) : dibujo(id === 'base' ? 'casco' : id);

/**
 * La barra, con el botón «Mapa» (el modo mapa: zoom libre, solo para mirar) en todas las pantallas, también en el mundo. El avatar y su
 * menú de sesión los pone `main.ts` (`menuEsquinaHtml`) fuera de la barra, anclados a su esquina.
 */
export function htmlBarraJugador(p: ProyeccionJugador): string {
  return `<header class="jugador-barra">
    <div class="jugador-estados" aria-label="Estados activos"></div>
    <nav class="jugador-botones" aria-label="Menús del jugador">
      ${BOTONES.map(([id, nombre]) => `<button type="button" data-panel-jugador="${id}" title="${id === 'base' ? 'Base personal (B)' : nombre}" aria-label="${nombre}">${estandarte(id, p)}<span class="jugador-nombre">${nombre}</span>${id === 'avisos' ? '<b class="jugador-badge" hidden></b>' : id === 'compania' ? '<b class="jugador-badge compania-badge" hidden title="Invitaciones y peticiones pendientes"></b>' : id === 'misiones' ? '<b class="jugador-badge misiones-badge" hidden title="Misiones cumplidas por reclamar"></b>' : ''}</button>`).join('')}
      <button type="button" data-ver-mapa title="Mapa: la visión que tienes, con zoom libre (solo para mirar)" aria-label="Mapa">${estandarte('mapa', p)}<span class="jugador-nombre">Mapa</span></button>
    </nav>
  </header>`;
}
