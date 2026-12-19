// VENTANA «SALIR AL MUNDO»: una sola para todos los sitios de los que se sale (decisión de Víctor, 2026-10-29). Va centrada como el diario de misiones,
// con lo que se elige repartido: a la izquierda cómo sales (columna personal o ejército), a la derecha la carga del carro y, abajo, la tropa en espacios
// con un «+» para añadir escuadras.
//   residencia   tu plaza: `salirAlMundo`, tropa de tu campamento (sin la de guarnición) y carga del almacén de la plaza
//   campamento   el de mercenarios: `salirDelCampamento`; si resides, tropa y carga de tu almacén personal; si no, sales con tu columna
//   plazaAjena   `salirDeAsentamiento`: retomas la columna aparcada; si la plaza es de tu Facción, a la izquierda puedes convocar un ejército o unirte
//                a uno que se prepara (con tu columna tal cual) y, a la derecha, el carro de tu columna y el almacén
//                de la plaza, con la misma ventana del Almacén (`htmlAlmacenes`: flechas al momento, `cargarDePlaza` / `dejarEnPlaza`; Víctor, 2026-11-07,
//                y unificada el 2026-12-19)
//   pueblo       `salirDePueblo`: vuelves a la puerta con la columna con la que entraste
//   avanzada     `salirDeAvanzada`: igual, a la puerta de la atalaya, el fuerte o la ciudadela
// Donde se elige tropa, sale cargado el loadout activo (o todo, si ese loadout no tiene escuadras); se puede cambiar de loadout, quitar y añadir escuadras y,
// con «Guardar loadout», dejar el cambio en el loadout elegido. Sin guardarlo vale solo para esta salida. De visita no hay nada que elegir: los espacios
// enseñan lo que lleva la columna. Con un ejército en preparación se reparte igual: integrantes a la izquierda, tu carro a la derecha y tu tropa abajo.
import type { ProyeccionJugador } from '../apiCliente';
import { capacidadDeCarga } from '../apiCliente';
import type { Asentamiento, AvanzadaDeMapa, CampamentoMercenarios, Escuadron, PuebloDeMapa } from '../tiposDominio';
import { nombreDeEtapa } from './avanzadas';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { ayuda } from './ayuda';
import { chipLiderazgo } from './liderazgo';
import { tropaConColor } from './tropaConColor';
import { miColumna } from './ejercitos';
import { pintar } from './repintado';
import { mostrar as mostrarAviso } from './avisos';
import { cablearCargaDeSalida, htmlCargaDeSalida, leerCarga } from './cargaDeSalida';
import { htmlEleccion } from './eleccion';
import { cablearPreparacion, escuadrasDeMiColumna, htmlPreparacion } from './convocatoria';
import { actualizarConvocatorias, cablearSalidaComoEjercito, htmlSalidaComoEjercito } from './salidaComoEjercito';
import type { Ejecutar } from './panelCarro';
import { cablearAlmacenes, htmlAlmacenes, sitiosDentroDePlaza } from './almacenPuerta';
import { cablearCaravanasAdjuntas, htmlCaravanasEnPlaza } from './caravanasAdjuntas';
import { htmlLineaVelocidad, piezaDeFundacion, piezaDeTropa, velocidadDePiezas, type VelocidadEstimada } from './velocidadColumna';
import { velocidadEstimadaDeColumna } from '../mundo/tiempoDeMarcha';
import { ICONO_CARRETA } from './juegoVisual';
import { estadoCliente } from './estadoCliente';
import { nombreDeCampamento } from '../mundo/analisisCampamento';
import { cablearCaravanasDeSalida, engancharAlSalir, htmlCaravanasDeSalida, reiniciarCaravanasDeSalida } from './caravanasDeSalida';

type Escapar = (valor: string) => string;

export type LugarDeSalida =
  | { tipo: 'residencia'; asentamiento: Asentamiento }
  | { tipo: 'plazaAjena'; asentamiento: Asentamiento }
  | { tipo: 'campamento'; campamento: CampamentoMercenarios }
  | { tipo: 'pueblo'; pueblo: PuebloDeMapa }
  | { tipo: 'avanzada'; avanzada: AvanzadaDeMapa };

/** Espacios de tropa a la vista; crecen si el Liderazgo da para más. */
const ESPACIOS = 5;

/** Lo elegido, fuera del HTML para que el sondeo no se lo lleve. `clave` es el sitio: al cambiar de sitio se empieza de nuevo. */
let eleccion: { clave: string; ids: string[]; loadoutId: string | null; eligiendo: boolean } | null = null;

const claveDe = (l: LugarDeSalida): string =>
  `${l.tipo}:${l.tipo === 'campamento' ? l.campamento.id : l.tipo === 'pueblo' ? l.pueblo.id : l.tipo === 'avanzada' ? l.avanzada.id : l.asentamiento.id}`;
const nombreDe = (l: LugarDeSalida, p: ProyeccionJugador): string =>
  l.tipo === 'campamento' ? `campamento ${nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, l.campamento.id)}` : l.tipo === 'pueblo' ? 'el pueblo' : l.tipo === 'avanzada' ? `la ${nombreDeEtapa(l.avanzada.etapa).toLowerCase()}` : l.asentamiento.nombre ?? l.asentamiento.id;
const resideEnCampamento = (p: ProyeccionJugador, l: LugarDeSalida): boolean => l.tipo === 'campamento' && l.campamento.residentesIds.includes(p.heroeId);
/** Donde se elige la tropa (tu residencia o tu campamento); en el resto se sale con la columna tal cual. */
const seElige = (p: ProyeccionJugador, l: LugarDeSalida): boolean => l.tipo === 'residencia' || resideEnCampamento(p, l);
/** Se convoca un ejército, o se une uno a otro, desde tu residencia, un campamento o, de visita, una plaza de tu Facción (playtest del 2026-12-07; el arreglo
 * 0.199.1 no llegó a main). El de visita convoca o se une con su columna tal cual (`validar_salida` del motor); su Séquito dentro entra solo en la convocatoria. */
export const admiteEjercito = (p: ProyeccionJugador, l: LugarDeSalida): boolean =>
  l.tipo === 'residencia' || l.tipo === 'campamento' || (l.tipo === 'plazaAjena' && Boolean(p.faccionId) && l.asentamiento.faccionId === p.faccionId);

/** Las escuadras que puedes sacar (donde se elige) o las que lleva tu columna (de visita). */
function tropaDe(p: ProyeccionJugador, l: LugarDeSalida): Escuadron[] {
  const h = p.heroe;
  if (l.tipo === 'residencia') return h.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0);
  if (resideEnCampamento(p, l)) return h.escuadrones.filter((s) => s.contenedor.tipo === 'campamento' && s.cantidad > 0);
  const columna = miColumna(p);
  return h.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && (!columna || s.contenedor.ejercitoId === columna.id));
}

/** Donde se elige, las escuadras que ya van en tu columna retenida: salen contigo aunque no elijas ninguna, no se quitan y cuentan para el Liderazgo (motor, `validar_salida`). */
const yaVan = (p: ProyeccionJugador, l?: LugarDeSalida): Escuadron[] => (!l || seElige(p, l) ? escuadrasDeMiColumna(p) : []);

/** Las escuadras de un loadout que están aquí; si el loadout no tiene ninguna, todas. */
function idsDelLoadout(p: ProyeccionJugador, loadoutId: string | null, disponibles: Escuadron[]): string[] {
  const l = p.heroe.loadouts.find((x) => x.id === loadoutId);
  if (!l || l.squadIds.length === 0) return queCaben(p, disponibles).map((s) => s.id);
  return queCaben(p, disponibles.filter((s) => l.squadIds.includes(s.id))).map((s) => s.id);
}

/** De una lista, en orden, las que caben en el Liderazgo del héroe (menos lo que ya viene en tu columna): la que se pasaría no entra (y las siguientes que sí quepan, sí). */
function queCaben(p: ProyeccionJugador, lista: Escuadron[]): Escuadron[] {
  let libre = p.heroe.liderazgoBase - liderazgoDe(yaVan(p));
  return lista.filter((s) => { if (s.costeLiderazgo > libre) return false; libre -= s.costeLiderazgo; return true; });
}

function prepararEleccion(p: ProyeccionJugador, l: LugarDeSalida): NonNullable<typeof eleccion> {
  const clave = claveDe(l);
  const disponibles = tropaDe(p, l);
  if (eleccion?.clave !== clave) {
    const activo = p.heroe.loadouts.find((x) => x.activo)?.id ?? p.heroe.loadouts[0]?.id ?? null;
    eleccion = { clave, ids: idsDelLoadout(p, activo, disponibles), loadoutId: activo, eligiendo: false };
  }
  // Lo que ya no está (se fue a la guarnición, se perdió) sale de la elección.
  eleccion.ids = eleccion.ids.filter((id) => disponibles.some((s) => s.id === id));
  // Y lo que ya no cabe en el Liderazgo (si bajó, o venía pasado) tampoco se queda puesto.
  const dentro = queCaben(p, eleccion.ids.flatMap((id) => disponibles.filter((s) => s.id === id))).map((s) => s.id);
  if (dentro.length !== eleccion.ids.length) eleccion.ids = dentro;
  return eleccion;
}

/** Se llama al abrir la ventana: vuelve a cargar el loadout activo. */
export function reiniciarVentanaSalida(): void {
  eleccion = null;
  reiniciarCaravanasDeSalida();
}

const liderazgoDe = (lista: Escuadron[]): number => lista.reduce((t, s) => t + s.costeLiderazgo, 0);

/** El Liderazgo de la tropa elegida, si pasa del tope del héroe (si no, `null`). Pasado el tope no se sale, ni se convoca, ni se une, ni se guarda el loadout. */
function excesoDeLiderazgo(p: ProyeccionJugador, l: LugarDeSalida): number | null {
  if (!seElige(p, l)) return null;
  const disponibles = tropaDe(p, l);
  const usado = liderazgoDe(yaVan(p, l)) + liderazgoDe(prepararEleccion(p, l).ids.flatMap((id) => disponibles.filter((s) => s.id === id)));
  return usado > p.heroe.liderazgoBase ? usado : null;
}
const avisoExceso = (usado: number, tope: number): string => `Te pasas de Liderazgo (${usado} / ${tope}): quita escuadras para poder salir.`;

function htmlHueco(s: Escuadron, quitar: boolean, e: Escapar, yaViene = false): string {
  // Con `quitar`, tocar la escuadra elegida la quita de la salida (antes era una ✕ pequeña en la esquina).
  const gesto = quitar ? ` quitable" role="button" tabindex="0" data-salida-quitar="${e(s.id)}` : '';
  return `<div class="salida-hueco lleno${gesto}" title="${e(`${s.nombre} · ${s.cantidad} hombres · nivel ${s.nivel}${quitar ? ' · toca para quitarla de esta salida' : ''}${yaViene ? ' · ya viene contigo, en tu columna' : ''}`)}">
    <span class="salida-hueco-icono">${tropaConColor(s.tropaId, { lado: 34 })}</span>
    <span class="salida-hueco-nombre">${tropaConColor(s.tropaId, { nombre: s.nombre })}</span>
    <small>${s.cantidad} hombres ${chipLiderazgo(s)}</small>
  </div>`;
}

/** Los loadouts como cartas (`htmlEleccion`): su input oculto `data-salida-loadout` lleva el elegido. */
export const htmlLoadouts = (loadouts: { id: string; displayName: string; activo?: boolean }[], elegido: string | null, e: Escapar): string =>
  `<div class="salida-loadout"><span>Loadout</span>${htmlEleccion('data-salida-loadout', loadouts.map((x) => ({ valor: x.id, etiqueta: x.displayName, detalle: x.activo ? 'activo' : undefined })), elegido ?? undefined, e, 'cartas', 'Loadout')}</div>`;

/** Los espacios de tropa, el «+» y la lista para elegir qué añadir. */
function htmlTropa(p: ProyeccionJugador, l: LugarDeSalida, e: Escapar): string {
  const h = p.heroe;
  const disponibles = tropaDe(p, l);
  const editable = seElige(p, l);
  const sel = editable ? prepararEleccion(p, l) : null;
  const elegidas = sel ? sel.ids.map((id) => disponibles.find((s) => s.id === id)!).filter(Boolean) : disponibles;
  const fijas = yaVan(p, l);
  const usado = liderazgoDe(fijas) + liderazgoDe(elegidas);
  const libre = h.liderazgoBase - usado;
  const candidatas = editable ? disponibles.filter((s) => !sel!.ids.includes(s.id)) : [];
  const caben = candidatas.filter((s) => s.costeLiderazgo <= libre);
  const puestas = fijas.length + elegidas.length;
  const espacios = Math.max(ESPACIOS, puestas + (caben.length > 0 ? 1 : 0));
  const huecos = Array.from({ length: espacios }, (_, i) => {
    if (i < fijas.length) return htmlHueco(fijas[i]!, false, e, true);
    const s = elegidas[i - fijas.length];
    if (s) return htmlHueco(s, editable, e);
    if (editable && i === puestas && candidatas.length > 0) {
      return `<button class="salida-hueco mas${sel!.eligiendo ? ' activo' : ''}" type="button" data-salida-mas title="Añadir una escuadra" aria-label="Añadir una escuadra">+</button>`;
    }
    return '<div class="salida-hueco vacio"></div>';
  }).join('');
  const lista = editable && sel!.eligiendo && candidatas.length > 0
    ? `<div class="salida-elegir">${candidatas.map((s) => {
      const cabe = s.costeLiderazgo <= libre;
      return `<button class="salida-candidata" type="button" data-salida-anadir="${e(s.id)}"${cabe ? '' : ` disabled title="No cabe: te quedan ${Math.max(0, libre)} de Liderazgo"`}>${tropaConColor(s.tropaId, { lado: 26 })}<span><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong><small>${s.cantidad} hombres ${chipLiderazgo(s)}</small></span></button>`;
    }).join('')}</div>`
    : '';
  const loadouts = editable && h.loadouts.length > 0
    ? `${htmlLoadouts(h.loadouts, sel!.loadoutId, e)}
      <button class="btn-secondary salida-guardar" type="button" data-salida-guardar${libre < 0 ? ' disabled title="Te pasas de Liderazgo"' : cambiado(p, l) ? '' : ' disabled title="La tropa elegida ya es la del loadout"'}>Guardar loadout</button>`
    : '';
  const nota = editable
    ? (fijas.length > 0 ? '<p class="asent-lado-nota">Las escuadras de tu columna ya vienen contigo y no se quitan.</p>' : '')
      + (disponibles.length === 0 && fijas.length === 0 ? `<p class="asent-lado-nota">${l.tipo === 'residencia' ? 'No tienes tropa libre en la plaza (la de guarnición no sale). Puedes salir solo.' : 'No tienes tropa en el campamento. Puedes salir solo.'}</p>` : '')
    : `<p class="asent-lado-nota">${elegidas.length ? 'Sales con la columna con la que entraste, tal cual.' : 'Tu columna no lleva escuadras.'}</p>`;
  return `${htmlLineaVelocidad(velocidadDeSalida(p, l), e)}
    <div class="salida-tropa-cab">
      <strong class="heroe-sub">Tropa${ayuda('salida:tropa', editable ? 'Sale cargado tu loadout activo. Toca una escuadra para quitarla o añade con «+»: vale solo para esta salida, salvo que pulses «Guardar loadout», que lo guarda en el loadout elegido.' : 'De visita sales con la columna con la que entraste: no se cambia nada.')}</strong>
      <span class="salida-liderazgo${libre < 0 ? ' excedido' : ''}">Liderazgo ${usado} / ${h.liderazgoBase}</span>
      ${loadouts}
    </div>
    <div class="salida-huecos">${huecos}</div>
    ${lista}${nota}${editable && libre < 0 ? `<p class="faction-error">${e(avisoExceso(usado, h.liderazgoBase))}</p>` : ''}`;
}

/** A qué velocidad saldría la columna: con la tropa elegida (donde se elige) o la de tu columna tal cual (de visita, con sus caravanas). */
function velocidadDeSalida(p: ProyeccionJugador, l: LugarDeSalida): VelocidadEstimada {
  if (!seElige(p, l)) {
    const columna = miColumna(p);
    if (columna) return velocidadEstimadaDeColumna(p, columna);
  }
  const disponibles = tropaDe(p, l);
  const ids = seElige(p, l) ? prepararEleccion(p, l).ids : disponibles.map((s) => s.id);
  const tropa = [...yaVan(p, l), ...ids.flatMap((id) => disponibles.filter((s) => s.id === id && s.cantidad > 0))].map((s) => piezaDeTropa(s.tropaId));
  return velocidadDePiezas(teLaLlevas(p, l) ? [...tropa, piezaDeFundacion()] : tropa);
}

/** Si la tropa elegida no es la del loadout elegido (las escuadras de ese loadout que están aquí). */
function cambiado(p: ProyeccionJugador, l: LugarDeSalida): boolean {
  if (!eleccion) return false;
  const loadout = p.heroe.loadouts.find((x) => x.id === eleccion!.loadoutId);
  if (!loadout) return false;
  const aqui = new Set(tropaDe(p, l).map((s) => s.id));
  const delLoadout = loadout.squadIds.filter((id) => aqui.has(id)).sort();
  const ahora = [...eleccion.ids].sort();
  return delLoadout.length !== ahora.length || delLoadout.some((id, i) => id !== ahora[i]);
}

/** En una plaza de tu Facción en la que no resides, con tu columna: se cambia al momento entre su carro y el almacén de la plaza (la ventana del Almacén, `htmlAlmacenes`).
 * Como el motor (`a_mano.rs`): sacar, ciudadano de la Facción dueña salvo que su Gobernador lo cierre; dejar, también; sin hacer falta ser el Líder. */
const intercambia = (p: ProyeccionJugador, l: LugarDeSalida): l is Extract<LugarDeSalida, { tipo: 'plazaAjena' }> =>
  !tomada(l) && l.tipo === 'plazaAjena' && Boolean(p.faccionId) && l.asentamiento.faccionId === p.faccionId && miColumna(p) !== undefined;
/** Una plaza tomada por los rebeldes: se puede salir de ella, pero sin carga de su almacén ni caravanas (`orden.plaza_tomada`). */
const tomada = (l: LugarDeSalida): boolean => (l.tipo === 'residencia' || l.tipo === 'plazaAjena') && l.asentamiento.tomada !== undefined;
/** ¿Se elige carga en esta salida? Tu residencia o tu campamento. */
const seCarga = (p: ProyeccionJugador, l: LugarDeSalida): boolean => seElige(p, l) && !tomada(l);

/** El carro: lo que cargas (donde se elige) o lo que lleva la columna (de visita). */
function htmlCarga(p: ProyeccionJugador, l: LugarDeSalida, valores: Record<string, number>, e: Escapar): string {
  // las caravanas enganchadas a tu columna se cargan del almacén de esta plaza, como en la ventana Almacén
  const caravanas = (l.tipo === 'residencia' || l.tipo === 'plazaAjena') && !tomada(l) ? htmlCaravanasEnPlaza(p, l.asentamiento.id, e) : '';
  if (intercambia(p, l)) return htmlAlmacenes(p, sitiosDentroDePlaza(p, l.asentamiento), e); // ya lleva las caravanas enganchadas
  if (l.tipo === 'residencia' && tomada(l)) return '<p class="asent-lado-nota">La plaza está tomada por los rebeldes: no puedes cargar nada de su almacén.</p>';
  if (l.tipo === 'residencia') {
    const almacen = Object.fromEntries(Object.entries(l.asentamiento.almacen ?? {}).map(([r, v]) => [r, v.cantidad]));
    return htmlCargaDeSalida(almacen, 'el almacén de la plaza', e, p.heroe.carro, valores, undefined, undefined, true) + caravanas;
  }
  if (resideEnCampamento(p, l)) return htmlCargaDeSalida(p.heroe.almacenPersonal ?? {}, 'tu almacén personal', e, p.heroe.carro, valores, undefined, undefined, false, true);
  const columna = miColumna(p);
  const carga = Object.entries(columna?.suministro ?? {}).filter(([, n]) => n >= 1);
  const total = Math.floor(carga.reduce((t, [, n]) => t + n, 0));
  return `<strong class="heroe-sub">Carro de tu columna${columna ? ` <span>${total} / ${Math.floor(capacidadDeCarga(columna, p.caravanas))}</span>` : ''}</strong>
    ${carga.length ? carga.map(([r, n]) => `<div class="carro-fila"><span>${RECURSO_ICONO[r] ?? '📦'} ${e(RECURSO_NOMBRE[r] ?? r)}</span><strong>${Math.floor(n)}</strong></div>`).join('') : '<p class="asent-lado-nota">Vacío.</p>'}`;
}

/** La Caravana de Fundación de tu Facción que espera en este campamento: al salir te la puedes llevar (`salirDelCampamento.caravanaFundacionId`). */
function caravanaQueEspera(p: ProyeccionJugador, l: LugarDeSalida) {
  if (l.tipo !== 'campamento' || !p.faccionId) return undefined;
  return p.caravanas.find((x) => x.tipo === 'construccion' && x.estado === 'disponible' && x.origenCampamentoId === l.campamento.id && x.faccionId === p.faccionId);
}

/** ¿Te la llevas? Sin tocarlo, sí: sale como ejército, el único que la lleva (decisión del autor; antes solo si tu Facción iba a por su primera plaza). */
let llevarCaravana: { clave: string; si: boolean } | null = null;
function teLaLlevas(p: ProyeccionJugador, l: LugarDeSalida): boolean {
  if (!caravanaQueEspera(p, l)) return false;
  if (llevarCaravana?.clave !== claveDe(l)) llevarCaravana = { clave: claveDe(l), si: true };
  return llevarCaravana.si;
}

function htmlCaravanaQueEspera(p: ProyeccionJugador, l: LugarDeSalida, e: Escapar): string {
  const k = caravanaQueEspera(p, l);
  if (!k) return '';
  const si = teLaLlevas(p, l);
  const carga = Object.entries(k.contenido ?? {}).filter(([, n]) => n >= 1)
    .map(([r, n]) => `<span title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.floor(n)}</span>`).join('');
  return `<label class="salida-caravana${si ? ' elegida' : ''}">
      <input type="checkbox" data-salida-caravana${si ? ' checked' : ''} />
      <span class="salida-caravana-icono" aria-hidden="true">${ICONO_CARRETA}</span>
      <span class="salida-caravana-cuerpo"><strong>Llevarme la Caravana de Fundación</strong>
        <small>${si ? 'Sales como ejército, el único que puede llevarla, abierto a los de tu Facción. Marcháis a su paso, más despacio. Desmárcala para salir de otra forma.' : 'Se queda aquí dentro esperando.'}</small>
        ${carga ? `<span class="salida-caravana-carga">${carga}</span>` : ''}</span>
    </label>`;
}

function htmlModo(p: ProyeccionJugador, l: LugarDeSalida, e: Escapar): string {
  const viveres = Math.floor(p.heroe.viveres ?? 0);
  const donde = l.tipo === 'pueblo'
    ? 'Vuelves a la puerta del pueblo con todo lo que trajiste; tu guarnición se queda.'
    : l.tipo === 'avanzada' ? `Vuelves a la puerta de la ${nombreDeEtapa(l.avanzada.etapa).toLowerCase()} con todo lo que trajiste; tu guarnición se queda.`
    : l.tipo === 'plazaAjena' ? (intercambia(p, l) ? 'No resides aquí: retomas tu columna, aparcada a la puerta, con su tropa y su carro. Es una plaza de tu Facción: antes de salir, pasa lo que quieras entre su almacén y tu carro.' : 'No resides aquí: retomas tu columna, aparcada a la puerta, con su tropa y su carro.')
    : l.tipo === 'campamento' && !resideEnCampamento(p, l) ? 'No resides aquí: sales con la columna con la que entraste.'
    : 'Sales al mapa por la puerta. Tus víveres van siempre contigo.';
  return `${htmlCaravanaQueEspera(p, l, e)}<p class="diario-texto">${e(donde)}</p>
    ${htmlCaravanasDeSalida(p, l, e)}
    <p class="asent-lado-nota">Víveres: ${viveres} de trigo.</p>
    ${admiteEjercito(p, l) && !teLaLlevas(p, l) ? htmlSalidaComoEjercito(p, e) : ''}`;
}

/** El botón principal, con la caravana si te la llevas. */
const textoDelBoton = (p: ProyeccionJugador, l: LugarDeSalida): string => (teLaLlevas(p, l) ? 'Salir con la caravana' : textoSalir(l));

/** El botón principal según el sitio. */
const textoSalir = (l: LugarDeSalida): string => (l.tipo === 'pueblo' || l.tipo === 'avanzada' ? 'Salir al mapa' : l.tipo === 'plazaAjena' ? 'Salir y retomar mi columna' : 'Salir');

/**
 * Pinta la ventana en `raiz` (el contenedor `.salida-ventana`). `cerrar` la quita; `repintar` la vuelve a pintar con la proyección de ese momento.
 */
export function pintarVentanaSalida(raiz: HTMLElement, p: ProyeccionJugador, l: LugarDeSalida, ejecutar: Ejecutar, cerrar: () => void, repintar: () => void, e: Escapar): void {
  const avisar = (mensaje: string): void => { const error = raiz.querySelector<HTMLElement>('[data-salida-error]'); if (error) error.textContent = mensaje; };
  const cabecera = `<header class="diario-cab"><span class="diario-cab-titulo">Salir de ${e(nombreDe(l, p))}</span><button class="diario-cerrar" type="button" data-salida-cerrar aria-label="Cerrar">✕</button></header>`;
  const preparacion = admiteEjercito(p, l) ? htmlPreparacion(p, e) : null;
  // Con el ejército en preparación la ventana crece para tener más a la vista (Víctor 2026-12-02).
  raiz.classList.toggle('salida-preparando', preparacion !== null);
  if (preparacion) {
    // Ejército en preparación: el mismo reparto, con los integrantes a la izquierda, tu carro a la derecha y tu tropa abajo.
    pintar(raiz, `<div class="diario salida">${cabecera}
      <div class="salida-cuerpo"><section class="salida-col">${preparacion.izquierda}</section><section class="salida-col">${preparacion.derecha}</section></div>
      <footer class="salida-pie">${preparacion.pie}</footer></div>`, () => {
      raiz.querySelector('[data-salida-cerrar]')?.addEventListener('click', cerrar);
      cablearPreparacion(raiz, p, ejecutar, avisar, repintar);
    }, `salida-prep:${claveDe(l)}`);
    return;
  }
  const valores = raiz.querySelector('input[data-carga]') ? leerCarga(raiz) : {};
  const html = `<div class="diario salida">${cabecera}
    <div class="salida-cuerpo">
      <section class="salida-col">${htmlModo(p, l, e)}</section>
      <section class="salida-col">${htmlCarga(p, l, valores, e)}</section>
    </div>
    <footer class="salida-pie">
      ${htmlTropa(p, l, e)}
      <div class="salida-acciones"><p class="faction-error" data-salida-error role="alert"></p><button class="btn-primary" type="button" data-salida-ir${excesoDeLiderazgo(p, l) !== null ? ' disabled' : ''}>${textoDelBoton(p, l)}</button></div>
    </footer>
  </div>`;
  const elegidas = (): string[] => (seElige(p, l) ? prepararEleccion(p, l).ids : []);
  const conCaravana = (): object => { const k = caravanaQueEspera(p, l); return k && teLaLlevas(p, l) ? { politicaDeUnion: 'aceptar', caravanaFundacionId: k.id } : {}; };
  const leerSeleccion = () => ({ escuadronIds: elegidas(), carga: seCarga(p, l) ? leerCarga(raiz) : {} });
  const bloqueo = (): string | null => { const usado = excesoDeLiderazgo(p, l); return usado === null ? null : avisoExceso(usado, p.heroe.liderazgoBase); };
  pintar(raiz, html, () => {
    raiz.querySelector('[data-salida-cerrar]')?.addEventListener('click', cerrar);
    // En tu residencia lo que ya lleva el carro vuelve al almacén de la plaza al momento (`dejarEnPlaza`: dentro de la plaza, sin ser el Líder de nada).
    if (seCarga(p, l)) cablearCargaDeSalida(raiz, l.tipo === 'residencia' ? async (recurso, cantidad) => { const m = await ejecutar('dejarEnPlaza', { asentamientoId: l.asentamiento.id, recurso, cantidad }); repintar(); if (m) avisar(m); } : undefined,
      // En tu campamento solo hay `vaciarCarro`: todo el carro al almacén personal, hasta donde quepa.
      async () => { const m = await ejecutar('vaciarCarro', { heroeId: p.heroeId }); repintar(); if (m) avisar(m); });
    cablearCaravanasDeSalida(raiz, p, l, ejecutar, avisar, repintar);
    const yRepintar: Ejecutar = async (tipo, params) => { const m = await ejecutar(tipo, params); if (!m) repintar(); return m; };
    if (intercambia(p, l)) cablearAlmacenes(raiz, p, sitiosDentroDePlaza(p, l.asentamiento), yRepintar, e);
    else cablearCaravanasAdjuntas(raiz, p, yRepintar);
    const sel = seElige(p, l) ? prepararEleccion(p, l) : null;
    raiz.querySelector('[data-salida-mas]')?.addEventListener('click', () => { if (sel) { sel.eligiendo = !sel.eligiendo; repintar(); } });
    raiz.querySelectorAll<HTMLButtonElement>('[data-salida-anadir]').forEach((b) => b.addEventListener('click', () => {
      if (!sel) return;
      sel.ids = [...sel.ids, b.dataset.salidaAnadir!];
      sel.eligiendo = tropaDe(p, l).some((s) => !sel.ids.includes(s.id));
      repintar();
    }));
    raiz.querySelectorAll<HTMLElement>('[data-salida-quitar]').forEach((b) => {
      const quitar = (): void => {
        if (!sel) return;
        sel.ids = sel.ids.filter((id) => id !== b.dataset.salidaQuitar);
        repintar();
      };
      b.addEventListener('click', quitar);
      b.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); quitar(); } });
    });
    raiz.querySelector<HTMLInputElement>('[data-salida-loadout]')?.addEventListener('change', (ev) => {
      if (!sel) return;
      sel.loadoutId = (ev.target as HTMLInputElement).value;
      sel.ids = idsDelLoadout(p, sel.loadoutId, tropaDe(p, l));
      sel.eligiendo = false;
      repintar();
    });
    raiz.querySelector<HTMLButtonElement>('[data-salida-guardar]')?.addEventListener('click', async (ev) => {
      const boton = ev.currentTarget as HTMLButtonElement;
      const loadout = p.heroe.loadouts.find((x) => x.id === sel?.loadoutId);
      if (!sel || !loadout) return;
      const motivo = bloqueo();
      if (motivo) { avisar(motivo); return; }
      // Un loadout guardado desde aquí lleva solo las escuadras de aquí: las de fuera (guarnición, escolta) sumarían al Liderazgo y el motor lo rechazaría.
      boton.disabled = true;
      const mensaje = await ejecutar('guardarLoadout', { loadoutId: loadout.id, displayName: loadout.displayName, squadIds: sel.ids });
      if (mensaje) { boton.disabled = false; avisar(mensaje); }
      else mostrarAviso(`Loadout «${loadout.displayName}» guardado.`);
    });
    const ir = raiz.querySelector<HTMLButtonElement>('[data-salida-ir]');
    ir?.addEventListener('click', async () => {
      if (!ir) return;
      const motivo = bloqueo();
      if (motivo) { avisar(motivo); return; }
      const { escuadronIds, carga } = leerSeleccion();
      const [tipo, params]: [string, object] =
        l.tipo === 'residencia' ? ['salirAlMundo', { asentamientoId: l.asentamiento.id, heroeId: p.heroeId, escuadronIds, carga }]
        : l.tipo === 'campamento' ? ['salirDelCampamento', { campamentoId: l.campamento.id, heroeId: p.heroeId, escuadronIds, carga, ...conCaravana() }]
        : l.tipo === 'plazaAjena' ? ['salirDeAsentamiento', { asentamientoId: l.asentamiento.id, heroeId: p.heroeId }]
        : l.tipo === 'avanzada' ? ['salirDeAvanzada', { heroeId: p.heroeId, avanzadaId: l.avanzada.id }]
        : ['salirDePueblo', { heroeId: p.heroeId, puebloId: l.pueblo.id }];
      ir.disabled = true;
      const mensaje = await ejecutar(tipo, params);
      if (mensaje) { ir.disabled = false; avisar(mensaje); return; }
      // de visita, las aparcadas que marcaste se enganchan ya con la columna a la puerta
      const rechazos = l.tipo === 'plazaAjena' ? await engancharAlSalir(p, l, ejecutar) : [];
      eleccion = null;
      cerrar(); // el router lleva al mapa
      rechazos.forEach((m) => mostrarAviso(m, true));
    });
    // llevarse la caravana sale ya como ejército, abierto: un solo clic (motor: `salir_del_campamento` con `politica_de_union` y `caravana_fundacion_id`)
    raiz.querySelector<HTMLInputElement>('[data-salida-caravana]')?.addEventListener('change', (ev) => {
      llevarCaravana = { clave: claveDe(l), si: (ev.target as HTMLInputElement).checked };
      repintar();
    });
    // con la caravana, la carta sustituye a «Cómo sales»: se sale ya como ejército (desmárcala para elegir otra cosa)
    if (admiteEjercito(p, l) && !teLaLlevas(p, l)) cablearSalidaComoEjercito(raiz, p, ir, textoDelBoton(p, l), leerSeleccion, ejecutar, avisar, bloqueo);
  }, `salida:${claveDe(l)}`);
  if (admiteEjercito(p, l)) actualizarConvocatorias(raiz, p, leerSeleccion, ejecutar, avisar, e, bloqueo);
}
