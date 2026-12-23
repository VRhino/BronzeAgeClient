// Piezas del HÉROE (docs/Features_Pendientes.md §0.2): la ficha con sus atributos y los loadouts. Desde la 0.161.0 viven en la Base personal
// (`basePersonal.ts`), que las pinta en sus pestañas «Héroe» y «Loadouts». Todo lo que enseñan llega calculado en `proyeccion.heroe`
// (coste de Liderazgo de cada escuadra, lo que suma cada loadout, cupo y ocupación de la guarnición): aquí no se
// decide ninguna regla, solo se suma el loadout que se está editando para avisar antes de guardar. Quien valida
// es el backend (`heroe.invalido`).
import { chipLiderazgo } from './liderazgo';
import { borrarLoadout, guardarLoadout, repartirPuntos, type ProyeccionJugador, type RespuestaComando } from '../apiCliente';
import type { AtributoHeroe, HeroeProyectado, Loadout } from '../tiposDominio';
import { ayuda } from './ayuda';
import { estadoCliente } from './estadoCliente';
import { confirmar } from './dialogo';
import { iconoEnFila } from './iconosTropa';
import { tropaConColor } from './tropaConColor';

/** Manda el comando, comprueba `resultado.ok` y refresca; devuelve el mensaje de error o `null`. Lo pone `main.ts`. */
export type Aplicar = (peticion: Promise<RespuestaComando>) => Promise<string | null>;
type Escapar = (valor: string) => string;
const ATRIBUTOS: [AtributoHeroe, string][] = [['fuerza', 'Fuerza'], ['destreza', 'Destreza'], ['armadura', 'Armadura'], ['vitalidad', 'Vitalidad']];
const DONDE = { campamento: 'Campamento', ejercito: 'En columna', escolta: 'Escoltando', pueblo: 'Guarneciendo un pueblo', plaza: 'En la guarnición de otra plaza', avanzada: 'Guarneciendo una avanzada', cerco: 'De guardia en vuestro cerco', fuera: 'Fuera del mundo' } as const;

/** El loadout que se está editando (`loadoutId` ausente = uno nuevo), o `null`. Mientras exista, el sondeo de 3 s no
 * repinta la ventana: se llevaría por delante lo escrito. */
let borrador: { loadoutId?: string; displayName: string; squadIds: Set<string>; activo: boolean } | null = null;

/** Los puntos de atributo que vas poniendo (aún sin confirmar). Vive entre repintados; se suelta al confirmar, al deshacer o al cambiar de pestaña. */
let reparto: Partial<Record<AtributoHeroe, number>> = {};
const puestos = (): number => Object.values(reparto).reduce((t, n) => t + (n ?? 0), 0);

/** Un dibujo por atributo (trazo, 24×24), del color del texto. */
const ICONO_ATRIBUTO: Record<AtributoHeroe, string> = {
  fuerza: '<path d="M14 5l6-1-1 6-9 9-5-5z"/><path d="M5 15l4 4M3 21l3-3"/>',
  destreza: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="0.8"/>',
  armadura: '<path d="M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6z"/>',
  vitalidad: '<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/>',
};
const svgAtributo = (id: AtributoHeroe): string => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONO_ATRIBUTO[id]}</svg>`;

/** El reparto de puntos como en un juego: una tarjeta por atributo (icono, valor, barra y ± si quedan puntos) y «Confirmar» abajo. */
function htmlAtributos(h: HeroeProyectado): string {
  const puntos = h.puntosDeAtributoSinGastar;
  if (puestos() > puntos) reparto = {};
  const quedan = puntos - puestos();
  const tope = Math.max(20, Math.ceil((Math.max(...ATRIBUTOS.map(([id]) => h.atributosBase[id] + (reparto[id] ?? 0))) + 4) / 5) * 5);
  const tarjetas = ATRIBUTOS.map(([id, nombre]) => {
    const base = h.atributosBase[id];
    const extra = reparto[id] ?? 0;
    const botones = puntos > 0
      ? `<span class="atr-botones"><button type="button" class="atr-menos" data-atr-menos="${id}" aria-label="Quitar un punto de ${nombre}"${extra > 0 ? '' : ' disabled'}>−</button><button type="button" class="atr-mas" data-atr-mas="${id}" aria-label="Poner un punto en ${nombre}"${quedan > 0 ? '' : ' disabled'}>+</button></span>`
      : '';
    return `<div class="atr-tarjeta${extra > 0 ? ' con-extra' : ''}">
      <span class="atr-icono">${svgAtributo(id)}</span>
      <span class="atr-nombre">${nombre}</span>
      <span class="atr-valor">${base + extra}${extra > 0 ? `<em>+${extra}</em>` : ''}</span>
      <span class="atr-barra" role="presentation"><i style="width:${(base / tope) * 100}%"></i><i class="extra" style="width:${(extra / tope) * 100}%"></i></span>
      ${botones}
    </div>`;
  }).join('');
  const gema = puntos > 0
    ? `<span class="atr-gema" title="Puntos de atributo que puedes repartir">◆ <strong>${quedan}</strong> ${quedan === 1 ? 'punto' : 'puntos'} por repartir</span>`
    : '<span class="atr-gema vacia">Sin puntos por repartir</span>';
  const pie = puestos() > 0
    ? `<div class="atr-pie"><button type="button" class="btn-secondary" data-atr-deshacer>Deshacer</button><button type="button" class="btn-primary" data-accion="repartir">Confirmar${quedan > 0 ? ` (${quedan} sin poner)` : ''}</button></div>`
    : '';
  return `<div class="atr-panel">
    <div class="atr-cab"><strong class="heroe-sub">Atributos</strong>${gema}</div>
    <div class="atr-fila">${tarjetas}</div>
    ${pie}
  </div>`;
}

/** ¿Hay un loadout a medio editar? La Base no se repinta sola mientras tanto. */
export const editandoLoadout = (): boolean => borrador !== null;
/** Suelta el loadout a medio editar (al cambiar de pestaña o cerrar la Base). */
export function soltarBorrador(): void { borrador = null; reparto = {}; }

/** Minutos que le quedan de Herido a tu héroe (Doc 5.16.4), o `null` si está sano. */
export function minutosHerido(proyeccion: ProyeccionJugador): number | null {
  const hasta = proyeccion.heroe.heridoHasta;
  return hasta !== undefined && hasta > proyeccion.instante ? Math.ceil((hasta - proyeccion.instante) / 60_000) : null;
}

/** ¿Está el héroe dentro de su residencia? Solo ahí defiende su loadout activo (Doc 5.12.4). */
export function dentroDeSuResidencia(proyeccion: ProyeccionJugador): boolean {
  const aqui = proyeccion.asentamientos[0];
  return Boolean(aqui && (aqui.casasCompradas ?? []).includes(proyeccion.heroeId));
}

export function dondeEsta(heroe: HeroeProyectado, proyeccion: ProyeccionJugador): string {
  const u = heroe.ubicacion;
  if (u.tipo === 'columna') return 'en su columna';
  if (u.tipo === 'desconectado') return 'desconectado';
  if (u.tipo === 'mercenarios') return `en el campamento ${u.campamentoId}`;
  if (u.tipo === 'pueblo') return 'dentro de un pueblo';
  if (u.tipo === 'avanzada') return 'dentro de una avanzada';
  if (u.tipo === 'cerco') return 'en el campamento del cerco';
  if (u.tipo === 'caravana') return 'dentro de una caravana';
  const plaza = [...proyeccion.asentamientos, ...proyeccion.asentamientosAvistados].find((a) => a.id === u.asentamientoId);
  return `en ${plaza?.nombre ?? u.asentamientoId}`;
}

/** La pestaña «Héroe» de la Base: herido, los atributos con su reparto. Nivel, Liderazgo y monedas van en el lateral. */
// `_e` queda por el llamador (`basePersonal.ts`, del otro encargo): se quita cuando él lo toque.
export function htmlFichaHeroe(h: HeroeProyectado, proyeccion: ProyeccionJugador, _e: Escapar): string {
  const herido = minutosHerido(proyeccion);
  return `
    ${herido !== null ? `<p class="heroe-herido">Herido: ${herido} min. No atacas, no persigues y tus escuadras no combaten.</p>` : ''}
    ${htmlAtributos(h)}
    <p class="faction-error" data-campo="error" role="alert"></p>`;
}

function sumaDelBorrador(h: HeroeProyectado): number {
  return h.escuadrones.filter((s) => borrador?.squadIds.has(s.id)).reduce((total, s) => total + s.costeLiderazgo, 0);
}

function renderEditor(h: HeroeProyectado, e: Escapar): string {
  const b = borrador!;
  return `
    <strong class="heroe-sub">${b.loadoutId ? 'Editar loadout' : 'Nuevo loadout'}</strong>
    <input class="asent-cargo-sel" type="text" data-campo="nombre" value="${e(b.displayName)}" placeholder="Nombre" maxlength="32" autocomplete="off" />
    <div class="mapa-lista">${
      h.escuadrones
        .map((s) => `<label class="mapa-lista-item heroe-fila con-tropa">${iconoEnFila(s.tropaId)}<div><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong><span>${s.cantidad} hombres ${chipLiderazgo(s)} · ${DONDE[s.contenedor.tipo]}</span></div><input type="checkbox" data-squad="${e(s.id)}"${b.squadIds.has(s.id) ? ' checked' : ''} /></label>`)
        .join('') || '<p class="mapa-lista-vacia">No tienes escuadras: el loadout irá vacío.</p>'
    }</div>
    <label class="heroe-check"><input type="checkbox" data-campo="activo"${b.activo ? ' checked' : ''} /> Activo (defiende tu residencia)</label>
    <p class="heroe-nota" data-campo="suma"></p>
    <div class="heroe-acciones"><button type="button" class="btn-secondary" data-accion="guardar">Guardar</button><button type="button" class="btn-secondary" data-accion="cancelar">Cancelar</button></div>`;
}

/** La pestaña «Loadouts» de la Base: la lista, o el editor si hay uno abierto. */
export function htmlLoadouts(h: HeroeProyectado, e: Escapar): string {
  if (borrador) return renderEditor(h, e) + '<p class="faction-error" data-campo="error" role="alert"></p>';
  return `
    <strong class="heroe-sub">Loadouts${ayuda('jugador:heroe-loadouts', 'El loadout activo es el que defiende tu residencia mientras estás dentro.')}</strong>
    <div class="mapa-lista">${h.loadouts
      .map((l) => `<div class="mapa-lista-item heroe-fila">
        <div><strong>${e(l.displayName)}${l.activo ? ' <em class="heroe-marca">activo</em>' : ''}</strong><span>${l.squadIds.length} escuadras · ${l.liderazgoTotal} / ${h.liderazgoBase} de Liderazgo</span></div>
        <div class="heroe-acciones">
          ${l.activo ? '' : `<button type="button" class="btn-secondary" data-accion="activar" data-loadout="${e(l.id)}">Activar</button>`}
          <button type="button" class="btn-secondary" data-accion="editar" data-loadout="${e(l.id)}">Editar</button>
          <button type="button" class="btn-secondary" data-accion="borrar" data-loadout="${e(l.id)}">Borrar</button>
        </div>
      </div>`)
      .join('')}</div>
    <button type="button" class="btn-secondary" data-accion="nuevo">Nuevo loadout</button>
    <p class="faction-error" data-campo="error" role="alert"></p>`;
}

/** Cablea las pestañas «Héroe» y «Loadouts» de la Base; `repintar` la vuelve a pintar a la fuerza (con la proyección de ahora). */
export function cablearHeroe(panel: HTMLElement, h: HeroeProyectado, aplicar: Aplicar, repintar: () => void): void {
  const gameId = estadoCliente.gameIdActivo;
  const mostrarError = (mensaje: string | null): void => {
    const error = panel.querySelector<HTMLElement>('[data-campo="error"]');
    if (error) error.textContent = mensaje ?? '';
  };
  /** Manda, y si va bien suelta el borrador y repinta con la proyección nueva. */
  const accion = async (boton: HTMLButtonElement, peticion: () => Promise<RespuestaComando>): Promise<void> => {
    boton.disabled = true;
    const mensaje = await aplicar(peticion());
    if (mensaje) { boton.disabled = false; mostrarError(mensaje); return; }
    borrador = null;
    repintar();
  };
  const loadout = (id: string | undefined): Loadout | undefined => h.loadouts.find((l) => l.id === id);

  // Los puntos se van poniendo con + y − (nada se manda hasta «Confirmar»).
  panel.querySelectorAll<HTMLButtonElement>('[data-atr-mas]').forEach((b) => b.addEventListener('click', () => {
    if (puestos() >= h.puntosDeAtributoSinGastar) return;
    const id = b.dataset.atrMas as AtributoHeroe;
    reparto[id] = (reparto[id] ?? 0) + 1;
    repintar();
  }));
  panel.querySelectorAll<HTMLButtonElement>('[data-atr-menos]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.atrMenos as AtributoHeroe;
    if ((reparto[id] ?? 0) > 0) reparto[id] = (reparto[id] ?? 0) - 1;
    repintar();
  }));
  panel.querySelector('[data-atr-deshacer]')?.addEventListener('click', () => { reparto = {}; repintar(); });
  panel.querySelectorAll<HTMLButtonElement>('[data-accion]').forEach((boton) => boton.addEventListener('click', () => {
    const elegido = loadout(boton.dataset.loadout);
    switch (boton.dataset.accion) {
      case 'repartir': {
        const atributos = Object.fromEntries(Object.entries(reparto).filter(([, n]) => (n ?? 0) > 0));
        if (Object.keys(atributos).length === 0) { mostrarError('Pon al menos un punto en algún atributo.'); return; }
        void accion(boton, async () => {
          const respuesta = await repartirPuntos(gameId, { atributos });
          if (respuesta.ok) reparto = {};
          return respuesta;
        });
        return;
      }
      case 'activar':
        if (elegido) void accion(boton, () => guardarLoadout(gameId, { loadoutId: elegido.id, displayName: elegido.displayName, squadIds: elegido.squadIds, activo: true }));
        return;
      case 'borrar':
        if (elegido) void confirmar(`Se borra el loadout «${elegido.displayName}».`, { titulo: '¿Borrar el loadout?', aceptar: 'Borrar', peligro: true }).then((ok) => { if (ok) void accion(boton, () => borrarLoadout(gameId, elegido.id)); });
        return;
      case 'nuevo': borrador = { displayName: '', squadIds: new Set(), activo: false }; repintar(); return;
      case 'editar':
        if (elegido) { borrador = { loadoutId: elegido.id, displayName: elegido.displayName, squadIds: new Set(elegido.squadIds), activo: elegido.activo }; repintar(); }
        return;
      case 'cancelar': borrador = null; repintar(); return;
      case 'guardar': {
        const b = borrador;
        if (!b) return;
        void accion(boton, () => guardarLoadout(gameId, {
          ...(b.loadoutId ? { loadoutId: b.loadoutId } : {}),
          displayName: b.displayName.trim(),
          squadIds: [...b.squadIds],
          activo: b.activo,
        }));
      }
    }
  }));

  if (!borrador) return;
  // Editor abierto: lo escrito vive en `borrador`, y la suma de Liderazgo se recalcula sin repintar.
  const actualizarSuma = (): void => {
    const suma = sumaDelBorrador(h);
    const excede = suma > h.liderazgoBase;
    const texto = panel.querySelector<HTMLElement>('[data-campo="suma"]');
    if (texto) texto.innerHTML = `Liderazgo <strong>${suma} / ${h.liderazgoBase}</strong>${excede ? ' — no cabe' : ''}`;
    const guardar = panel.querySelector<HTMLButtonElement>('[data-accion="guardar"]');
    if (guardar) guardar.disabled = excede || !borrador?.displayName.trim();
    // Las escuadras sin marcar que harían pasarse del Liderazgo no se pueden marcar.
    panel.querySelectorAll<HTMLInputElement>('input[data-squad]').forEach((c) => {
      const s = h.escuadrones.find((x) => x.id === c.dataset.squad);
      const noCabe = !c.checked && !!s && suma + s.costeLiderazgo > h.liderazgoBase;
      c.disabled = noCabe;
      c.title = noCabe ? `No cabe: te quedan ${Math.max(0, h.liderazgoBase - suma)} de Liderazgo` : '';
    });
  };
  panel.querySelector<HTMLInputElement>('[data-campo="nombre"]')?.addEventListener('input', (evento) => {
    if (borrador) borrador.displayName = (evento.target as HTMLInputElement).value;
    actualizarSuma();
  });
  panel.querySelector<HTMLInputElement>('[data-campo="activo"]')?.addEventListener('change', (evento) => {
    if (borrador) borrador.activo = (evento.target as HTMLInputElement).checked;
  });
  panel.querySelectorAll<HTMLInputElement>('input[data-squad]').forEach((casilla) => casilla.addEventListener('change', () => {
    const id = casilla.dataset.squad ?? '';
    if (casilla.checked) borrador?.squadIds.add(id);
    else borrador?.squadIds.delete(id);
    actualizarSuma();
  }));
  actualizarSuma();
}
