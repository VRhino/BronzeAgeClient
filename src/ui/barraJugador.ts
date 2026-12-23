// Barra superior del JUGADOR: los menús que son suyos —héroe, escuadras, Facción— y no de un sitio concreto, accesibles desde cualquier
// vista (mapa, campamento, asentamiento). Lo propio de cada sitio (mercado, edificios, salir…) vive en la pantalla de ese sitio.
// Aquí solo está el HTML y la lista de paneles; quien pinta cada panel y cablea los botones es `main.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { svgSigilo } from '../sigilo/sigilo';
import { nombreDePueblo } from './pueblos';
import { avanzadaActual, madreDe, nombreDeEtapa } from './avanzadas';
import { BOTON_MENU_JUGADOR } from './menuJugadorMovil';

// Tecnología ya no tiene botón: es una pestaña de la Facción (Víctor, 2026-11-03: «las tecnologías afectan al jugador a través de la Facción»).
// Héroe, Escuadras y Carro son desde la 0.161.0 una sola ventana, la Base personal (`basePersonal.ts`; también con la tecla B).
// La Crónica no tiene botón en la barra desde la 0.266.2: se abre desde el menú del avatar, junto a «Cerrar sesión» (Víctor, 2026-12-14).
export type PanelJugador = 'base' | 'faccion' | 'misiones' | 'compania' | 'avisos' | 'cronica';

const BOTONES: [PanelJugador, string][] = [
  ['base', 'Base'],
  ['faccion', 'Facción'],
  ['misiones', 'Misiones'],
  ['compania', 'Compañía'],
  ['avisos', 'Avisos'],
];

/** El icono de cada botón (trazo en `currentColor`, 24×24). En el mundo la barra solo enseña el icono; el nombre queda en el `title`. */
const ICONO: Record<PanelJugador | 'mapa' | 'asentamiento', string> = {
  // yelmo corintio: la Base personal
  base: '<path d="M5 20v-8a7 7 0 0 1 14 0v8"/><path d="M5 20h4v-6h6v6h4"/><path d="M12 5V2M9 3h6"/>',
  // estandarte
  faccion: '<path d="M6 21V3"/><path d="M6 4h12l-3 4 3 4H6"/>',
  // diana
  misiones: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8"/>',
  // dos escudos: el grupo, los amigos y los bloqueados
  compania: '<path d="M3 5h7v6a3.5 4 0 0 1-7 0z"/><path d="M14 9h7v6a3.5 4 0 0 1-7 0z"/>',
  // campana
  avisos: '<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>',
  // rollo de papiro: la crónica del mundo que cantan los Aedas
  cronica: '<path d="M7 4h11a2 2 0 0 1 0 4H7"/><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h11a2 2 0 0 0 0-4H7"/><path d="M7 4a2 2 0 0 1 0 4M9 11h7M9 13.5h5"/>',
  // mapa plegado
  mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  // muralla con su torre y su puerta (la ventana de la plaza)
  asentamiento: '<path d="M3 21V11h3V8h3v3h2V5h2V3h2v2h2v6h2V8h3v13z"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/>',
};
const icono = (id: PanelJugador | 'mapa' | 'asentamiento'): string =>
  `<svg class="jugador-icono" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONO[id]}</svg>`;

/** En la plaza los botones son estandartes: el dibujo de cada uno; el de la Facción, con vuestro escudo. */
const estandarte = (id: PanelJugador | 'mapa', p: ProyeccionJugador): string =>
  id === 'faccion' ? svgSigilo(p.facciones.find((f) => f.id === p.faccionId)?.sigilo, 32) : dibujo(id === 'base' ? 'casco' : id);

/** Dónde está el héroe, en una frase corta para la barra. */
function dondeEstas(p: ProyeccionJugador): string {
  const u = p.heroe.ubicacion;
  if (u.tipo === 'mercenarios') return `Campamento ${u.campamentoId}`;
  if (u.tipo === 'asentamiento') return `Dentro de ${p.asentamientos[0]?.nombre ?? u.asentamientoId}`;
  if (u.tipo === 'columna') return 'En el mapa, con tu columna';
  if (u.tipo === 'pueblo') { const x = (p.pueblos ?? []).find((q) => q.id === u.puebloId); return `Dentro de ${x ? nombreDePueblo(x) : 'un pueblo'}`; }
  if (u.tipo === 'avanzada') { const x = avanzadaActual(p); return x ? `Dentro de la ${nombreDeEtapa(x.etapa).toLowerCase()} de ${madreDe(p, x).nombre}` : 'Dentro de una avanzada'; }
  if (u.tipo === 'cerco') return 'En el campamento del cerco';
  if (u.tipo === 'caravana') return 'Dentro de una caravana';
  return 'Desconectado';
}

/**
 * La barra, con el botón «Mapa» (el modo mapa: zoom libre, solo para mirar) en todas las pantallas, también en el mundo. El avatar y su
 * menú de sesión los pone `main.ts` (`menuEsquinaHtml`) fuera de la barra, anclados a su esquina. `enPlaza`: con estandartes, que caben también en el móvil.
 */
export function htmlBarraJugador(p: ProyeccionJugador, e: (valor: string) => string, enPlaza = false): string {
  const imagen = (id: PanelJugador | 'mapa'): string => (enPlaza ? estandarte(id, p) : icono(id));
  return `<header class="jugador-barra">
    <span class="jugador-quien"><strong>${e(p.heroe.displayName)}</strong><small>${e(dondeEstas(p))}</small></span>
    <div class="jugador-estados" aria-label="Estados activos"></div>
    <div class="jugador-alerta" role="status" hidden></div>
    <nav class="jugador-botones" aria-label="Menús del jugador">
      ${BOTONES.map(([id, nombre]) => `<button type="button" data-panel-jugador="${id}" title="${id === 'base' ? 'Base personal (B)' : nombre}" aria-label="${nombre}">${imagen(id)}<span class="jugador-nombre">${nombre}</span>${id === 'avisos' ? '<b class="jugador-badge" hidden></b>' : id === 'compania' ? '<b class="jugador-badge compania-badge" hidden title="Invitaciones y peticiones pendientes"></b>' : id === 'misiones' ? '<b class="jugador-badge misiones-badge" hidden title="Misiones cumplidas por reclamar"></b>' : ''}</button>`).join('')}
      <button type="button" data-ver-mapa title="Mapa: la visión que tienes, con zoom libre (solo para mirar)" aria-label="Mapa">${imagen('mapa')}<span class="jugador-nombre">Mapa</span></button>
      ${enPlaza ? '' : BOTON_MENU_JUGADOR}
    </nav>
  </header>`;
}
