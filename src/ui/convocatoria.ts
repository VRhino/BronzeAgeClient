// EJÉRCITO EN PREPARACIÓN (backend 2026-10-08, Doc 5.14.5): una convocatoria DENTRO de una plaza o de un campamento. Un héroe con Facción convoca; los de su
// Facción que están en ese mismo lugar se unen eligiendo su tropa «como siempre» al salir; espera INDEFINIDAMENTE a que el Líder pulse «Salir con el ejército»
// (`partirConvocatoria`: salen todos juntos como un único ejército, quieto en la puerta) o «Cancelar» (`cancelarConvocatoria`: nadie se mueve). Un integrante
// puede separarse mientras tanto (`separarseDeConvocatoria`). Con política «decide el Líder» el Líder contesta las peticiones
// (`responderPeticionDeConvocatoria`). Aquí no se decide ninguna regla: el backend valida todo y su motivo se enseña tal cual.
import type { ProyeccionJugador } from '../apiCliente';
import type { Caravana, Convocatoria, Escuadron } from '../tiposDominio';
import { ayuda } from './ayuda';
import { esPeticionNueva, miColumna, POLITICA } from './ejercitos';
import { chipLiderazgo } from './liderazgo';
import { textoEnTiempoReal } from './estadoCliente';
import { nombreDeHeroe } from './nombres';
import { insigniaConNivel, mercenariosParaEjercito, puedeQuitarle } from './mercenarios';
import { estaContigo, sequitoDelEjercito } from './sequitoReglas';
import { escuadrasQueLleva } from './sequitoLleva';
import type { Ejecutar } from './panelCarro';
import { cablearCargaDeSalida, htmlCargaDeSalida, leerCarga } from './cargaDeSalida';
import { tropaConColor } from './tropaConColor';
import { ICONO_CARRETA as CARRETA } from './juegoVisual';
import { proyeccionAlInstante, tropasReclutables } from '../apiCliente';
import { capacidadDeCaravana, mismoSitio, nombreDeCaravana } from './panelMercado';
import { mostrar as mostrarAviso } from './avisos';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { cifraVelocidad, htmlLineaVelocidad, iconoRitmo, piezaDeCaravana, piezaDeFundacion, piezaDeTropa, velocidadDePiezas, type PiezaDeColumna, type VelocidadEstimada } from './velocidadColumna';

type Escapar = (valor: string) => string;

/** La convocatoria en la que estás, si estás en una. */
function miConvocatoria(p: ProyeccionJugador): Convocatoria | undefined {
  return p.miConvocatoriaId ? (p.convocatorias ?? []).find((c) => c.id === p.miConvocatoriaId) : undefined;
}

/** Los cambios que llevas hechos en TU selección y aún no has guardado (ids en orden de combate), de esa convocatoria; `null` = lo guardado. Vive entre repintados. */
let borrador: { convocatoriaId: string; ids: string[] } | null = null;


/** ¿Resides en el lugar de la convocatoria? Solo entonces eliges tropa; quien visita sale con su columna aparcada y su selección no cuenta. */
function resideEnElLugar(p: ProyeccionJugador, c: Convocatoria): boolean {
  if (c.lugar.tipo === 'campamento') return p.campamentosMercenarios.find((x) => x.id === c.lugar.id)?.residentesIds.includes(p.heroeId) ?? false;
  const a = p.asentamientos.find((x) => x.id === c.lugar.id);
  return Boolean(a && (a.casasCompradas ?? []).includes(p.heroeId));
}

/** Las escuadras que ya van en TU columna retenida: al salir van contigo aunque no elijas ninguna (el motor, `validar_salida`: `retoma`), no se quitan y cuentan para el Liderazgo. */
export function escuadrasDeMiColumna(p: ProyeccionJugador): Escuadron[] {
  const columna = miColumna(p);
  return columna ? p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0) : [];
}

/** La carga que llevas sin guardar aún, de esa convocatoria; `null` = la guardada. Vive entre repintados (el almacén cambia con el sondeo). */
let borradorCarga: { convocatoriaId: string; carga: Record<string, number> } | null = null;

/** De dónde sale la carga: el almacén de la plaza o, en un campamento, tu almacén personal (como al salir solo). */
function almacenDelLugar(p: ProyeccionJugador, c: Convocatoria): { disponible: Record<string, number>; de: string } {
  if (c.lugar.tipo === 'campamento') return { disponible: p.heroe.almacenPersonal ?? {}, de: 'tu almacén personal' };
  const a = p.asentamientos.find((x) => x.id === c.lugar.id);
  return { disponible: Object.fromEntries(Object.entries(a?.almacen ?? {}).map(([r, v]) => [r, v.cantidad])), de: 'el almacén de la plaza' };
}

/** TU carga: qué metes en el carro al partir (`cambiarSeleccionDeConvocatoria.carga`), con su botón de guardar. */
function htmlMiCarga(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const mio = c.integrantes.find((x) => x.heroeId === p.heroeId);
  if (!mio || !resideEnElLugar(p, c)) return '';
  const { disponible, de } = almacenDelLugar(p, c);
  const valores = borradorCarga?.convocatoriaId === c.id ? borradorCarga.carga : mio.carga;
  const cambiado = borradorCarga?.convocatoriaId === c.id && !mismaCarga(borradorCarga.carga, mio.carga);
  return `<div data-conv-carga>${htmlCargaDeSalida(disponible, de, e, p.heroe.carro, valores, undefined, undefined, c.lugar.tipo === 'asentamiento')}</div>
    <div class="mapa-seleccion-acciones"><button class="btn-primary" type="button" data-conv="guardar-carga"${cambiado ? '' : ' disabled'}>Guardar carga</button><button class="btn-secondary" type="button" data-conv="descartar-carga"${cambiado ? '' : ' disabled'}>Descartar</button></div>`;
}

function mismaCarga(a: Record<string, number>, b: Record<string, number>): boolean {
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...claves].every((r) => Math.floor(a[r] ?? 0) === Math.floor(b[r] ?? 0));
}

/** Si la lista para añadir escuadras (el «+») está abierta. Vive entre repintados. */
let eligiendo = false;

/** De las escuadras elegidas, en orden, las que caben en el Liderazgo del héroe: la que se pasaría no se queda puesta. */
function idsDentroDelLiderazgo(p: ProyeccionJugador, ids: string[]): string[] {
  let libre = p.heroe.liderazgoBase - escuadrasDeMiColumna(p).reduce((t, s) => t + s.costeLiderazgo, 0);
  return ids.filter((id) => {
    const coste = p.heroe.escuadrones.find((s) => s.id === id)?.costeLiderazgo ?? 0;
    if (coste > libre) return false;
    libre -= coste;
    return true;
  });
}

/**
 * TU tropa, en los espacios de la ventana de salida: la que sale, en el orden en que entra en combate (‹ › la mueven), tocándola se quita y «+» para
 * añadir (`cambiarSeleccionDeConvocatoria`). Los cambios se aplican al guardar.
 */
function htmlMiTropa(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const mio = c.integrantes.find((x) => x.heroeId === p.heroeId);
  if (!mio) return '';
  if (!resideEnElLugar(p, c)) return `<p class="asent-lado-nota">No resides aquí.${ayuda('convocatoria:visita', 'Sales de visita, con tu columna aparcada en la puerta, y tu selección no cuenta.')}</p>`;
  const guardados = mio.escuadronIds;
  const ids = idsDentroDelLiderazgo(p, borrador?.convocatoriaId === c.id ? borrador.ids : guardados);
  const propias = p.heroe.escuadrones;
  const candidatas = propias.filter((s) => ids.includes(s.id) || (s.contenedor.tipo === 'campamento' && !s.enGuarnicion && s.cantidad > 0));
  const elegidas = ids.map((id) => candidatas.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => s !== undefined);
  const libres = candidatas.filter((s) => !ids.includes(s.id));
  const cambiado = ids.length !== guardados.length || ids.some((id, i) => id !== guardados[i]);
  const fijas = escuadrasDeMiColumna(p);
  const usado = [...fijas, ...elegidas].reduce((t, s) => t + s.costeLiderazgo, 0);
  const libre = p.heroe.liderazgoBase - usado;
  const caben = libres.filter((s) => s.costeLiderazgo <= libre);
  const puestas = fijas.length + elegidas.length;
  const espacios = Math.max(ESPACIOS, puestas + (caben.length > 0 ? 1 : 0));
  const fija = (s: Escuadron): string => `<div class="salida-hueco lleno" title="${e(`${s.nombre} · ${s.cantidad} hombres · nivel ${s.nivel} · ya viene contigo, en tu columna`)}">
      <span class="salida-hueco-icono">${tropaConColor(s.tropaId, { lado: 34 })}</span>
      <span class="salida-hueco-nombre">${tropaConColor(s.tropaId, { nombre: s.nombre })}</span>
      <small>ya vienen contigo · ${s.cantidad} hombres ${chipLiderazgo(s)}</small>
    </div>`;
  const hueco = (s: (typeof propias)[number], pos: number): string => `<div class="salida-hueco lleno quitable" role="button" tabindex="0" data-conv-quitar="${e(s.id)}" title="${e(`Puesto ${pos + 1} · ${s.nombre} · ${s.cantidad} hombres · nivel ${s.nivel} · moral ${Math.round(s.moral)} · toca para quitarla`)}">
      <span class="salida-hueco-icono">${tropaConColor(s.tropaId, { lado: 34 })}</span>
      <span class="salida-hueco-nombre">${pos + 1}. ${tropaConColor(s.tropaId, { nombre: s.nombre })}</span>
      <small>${s.cantidad} hombres ${chipLiderazgo(s)}</small>
      <span class="salida-hueco-mover"><button type="button" data-conv-mover="${e(s.id)}" data-dir="-1"${pos === 0 ? ' disabled' : ''} aria-label="Antes">‹</button><button type="button" data-conv-mover="${e(s.id)}" data-dir="1"${pos === elegidas.length - 1 ? ' disabled' : ''} aria-label="Después">›</button></span>
    </div>`;
  const huecos = Array.from({ length: espacios }, (_, i) => {
    if (i < fijas.length) return fija(fijas[i]!);
    const s = elegidas[i - fijas.length];
    if (s) return hueco(s, i - fijas.length);
    if (i === puestas && libres.length > 0) return `<button class="salida-hueco mas${eligiendo ? ' activo' : ''}" type="button" data-conv-mas title="Añadir una escuadra" aria-label="Añadir una escuadra">+</button>`;
    return '<div class="salida-hueco vacio"></div>';
  }).join('');
  const lista = eligiendo && libres.length > 0
    ? `<div class="salida-elegir">${libres.map((s) => {
      const cabe = s.costeLiderazgo <= libre;
      return `<button class="salida-candidata" type="button" data-conv-anadir="${e(s.id)}"${cabe ? '' : ` disabled title="No cabe: te quedan ${Math.max(0, libre)} de Liderazgo"`}>${tropaConColor(s.tropaId, { lado: 26 })}<span><strong>${tropaConColor(s.tropaId, { nombre: s.nombre })}</strong><small>${s.cantidad} hombres ${chipLiderazgo(s)}</small></span></button>`;
    }).join('')}</div>`
    : '';
  return `<div class="salida-tropa-cab">
      <strong class="heroe-sub">Tu tropa${ayuda('convocatoria:tropa', 'La primera entra primero en combate: muévela con ‹ ›. Toca una para quitarla o añade con «+»; los cambios se aplican al pulsar «Guardar cambios».')}</strong>
      <span class="salida-liderazgo${libre < 0 ? ' excedido' : ''}">Liderazgo ${usado} / ${p.heroe.liderazgoBase}</span>
      <span class="salida-loadout"><button class="btn-secondary salida-guardar" type="button" data-conv="guardar-tropa"${cambiado && puestas > 0 && libre >= 0 ? '' : ' disabled'}>Guardar cambios</button><button class="btn-secondary salida-guardar" type="button" data-conv="descartar-tropa"${cambiado ? '' : ' disabled'}>Descartar</button></span>
    </div>
    <div class="salida-huecos">${huecos}</div>
    ${lista}
    ${puestas === 0 ? '<p class="asent-lado-nota">Sin ninguna escuadra no sales. Añade al menos una.</p>' : ''}
    ${libre < 0 ? `<p class="faction-error">Te pasas de Liderazgo (${usado} / ${p.heroe.liderazgoBase}): quita escuadras${cambiado ? ' y guarda' : ''} para poder salir.</p>` : ''}`;
}

/** Las Caravanas de Fundación de tu Facción que esperan dentro del lugar de la convocatoria (motor d8ef09c): el Líder puede llevársela al partir. */
function caravanasQueEsperan(p: ProyeccionJugador, c: Convocatoria): { id: string; contenido: [string, number][] }[] {
  return (p.caravanas ?? [])
    .filter((x) => x.tipo === 'construccion' && x.estado === 'disponible' && (c.lugar.tipo === 'campamento' ? x.origenCampamentoId === c.lugar.id : x.origenAsentamientoId === c.lugar.id))
    .map((x) => ({ id: x.id, contenido: Object.entries(x.contenido ?? {}).filter(([, n]) => n >= 1).map(([r, n]): [string, number] => [r, Math.floor(n)]) }));
}

/** Qué Caravana de Fundación eligió llevarse el Líder ('' = ninguna), por convocatoria. Vive entre repintados. */
const caravanaElegida = new Map<string, string>();

/** Lo elegido para esa convocatoria; sin elegir aún, se la lleva si espera aquí (decisión del autor: antes solo si tu Facción no tenía plaza). */
function eleccionDeCaravana(p: ProyeccionJugador, c: Convocatoria): string {
  const elegida = caravanaElegida.get(c.id);
  if (elegida !== undefined) return elegida;
  return caravanasQueEsperan(p, c)[0]?.id ?? '';
}

/** La caravana que se llevará el ejército al partir, si el Líder eligió una y aún espera aquí. */
function caravanaQueSeLleva(p: ProyeccionJugador, c: Convocatoria): string | undefined {
  const id = eleccionDeCaravana(p, c);
  return id && caravanasQueEsperan(p, c).some((x) => x.id === id) ? id : undefined;
}

/** Las caravanas comerciales libres en la plaza de la convocatoria (motor `adjuntar_caravana`): sin ruta, dentro de la plaza (en su posición, como «En la plaza»
 * del Mercado) y suelta de su origen o aparcada aquí. */
function comercialesQueEsperan(p: ProyeccionJugador, c: Convocatoria): Caravana[] {
  const plaza = c.lugar.tipo === 'asentamiento' ? p.asentamientos.find((x) => x.id === c.lugar.id) : undefined;
  if (!plaza) return [];
  return (p.caravanas ?? []).filter((x) => x.tipo === 'comercial' && !x.encargo && mismoSitio(x.posicionActual, plaza.posicion)
    && ((x.estado === 'disponible' && x.origenAsentamientoId === plaza.id) || x.estado === 'aparcada'));
}

/** Qué caravana comercial eligió llevarse el Líder, por convocatoria ('' = ninguna; sin entrada, aún sin elegir). Una como mucho (Víctor 2026-12-02). Vive entre repintados. */
const comercialElegida = new Map<string, string>();

/** Las comerciales que se llevará el ejército: la elegida, si aún espera aquí. */
function comercialesQueSeLleva(p: ProyeccionJugador, c: Convocatoria): Caravana[] {
  const id = comercialElegida.get(c.id);
  return id ? comercialesQueEsperan(p, c).filter((x) => x.id === id) : [];
}

/** Lo que el Líder quiere meter del almacén en la caravana de la plaza elegida: `{ caravanaId, carga }` por convocatoria. Se carga al salir. Vive entre repintados. */
const cargaDeCaravana = new Map<string, { caravanaId: string; carga: Record<string, number> }>();

/** Las preguntas de caravana que el Líder volvió a abrir con un clic en la elegida (`<convocatoria>:fundacion` o `:comercial`). Elegida y sin reabrir, se contrae a ella. */
const reabiertas = new Set<string>();

/** Las cartas de una pregunta de caravana: todas mientras no se elige; elegida, solo esa a todo el ancho, y un clic en ella las vuelve a abrir. */
function htmlCartas(cartas: { id: string; html: string }[], elegida: string | undefined, clave: string, radiogroup: boolean): string {
  const sola = elegida !== undefined && !reabiertas.has(clave) ? cartas.find((x) => x.id === elegida) : undefined;
  // Contraída: la carta elegida lleva arriba a la derecha el icono de cambiar, y un clic en ella vuelve a abrirlas (Víctor 2026-12-02).
  if (sola) return `<div class="conv-caravanas contraida" data-conv-cambiar="${clave}" title="Cambiar">${sola.html}</div>`;
  return `<div class="conv-caravanas"${radiogroup ? ' role="radiogroup"' : ''}>${cartas.map((x) => x.html).join('')}</div>`;
}

/** Las escuadras con las que sales TÚ: las de tu columna (siempre) y las que elegiste donde resides (con tus cambios sin guardar). */
function misEscuadrasQueSalen(p: ProyeccionJugador, c: Convocatoria, x: Convocatoria['integrantes'][number]): Escuadron[] {
  const ids = resideEnElLugar(p, c) ? (borrador?.convocatoriaId === c.id ? borrador.ids : x.escuadronIds) : [];
  return [...escuadrasDeMiColumna(p), ...ids.flatMap((id) => p.heroe.escuadrones.filter((s) => s.id === id && s.cantidad > 0))];
}

/** Las escuadras con hombres de los mercenarios de tu Séquito que van «Contigo», por mercenario (salvo los que ya son integrantes con carta propia): salen con tu columna. */
function escuadrasContigo(p: ProyeccionJugador, c: Convocatoria) {
  return (p.heroe.sequito ?? []).filter((m) => estaContigo(m) && m.orden?.objetivo?.id === p.heroeId && !c.integrantes.some((i) => i.heroeId === m.mercenarioId))
    .map((m) => ({ m, escuadras: escuadrasQueLleva(m) })).filter((g) => g.escuadras.length > 0);
}

/** La tropa con la que saldría el ejército: la tuya (con tus cambios sin guardar) y la de los demás integrantes (la que eligieron). */
function piezasDeTropa(p: ProyeccionJugador, c: Convocatoria): PiezaDeColumna[] {
  return c.integrantes.flatMap((x) => {
    if (x.heroeId === p.heroeId) return [...misEscuadrasQueSalen(p, c, x), ...escuadrasContigo(p, c).flatMap((g) => g.escuadras)].map((s) => piezaDeTropa(s.tropaId));
    // Una escuadra cuya tropa se conoce con sus hombres solo frena si le quedan; de las ajenas se sabe solo la tropa.
    const conocidas = new Map(x.tropas.map((t) => [t.escuadronId, t]));
    return x.escuadronIds.flatMap((id, i) => {
      const t = conocidas.get(id);
      if (t) return t.cantidad > 0 ? [piezaDeTropa(t.tropaId)] : [];
      return x.tropaIds[i] ? [piezaDeTropa(x.tropaIds[i]!)] : [];
    });
  });
}

/** La velocidad del ejército al salir, con o sin la Caravana de Fundación y con las comerciales `comerciales`. */
function velocidadDelEjercito(p: ProyeccionJugador, c: Convocatoria, conCaravana: boolean, comerciales: Caravana[] = []): VelocidadEstimada {
  return velocidadDePiezas([...piezasDeTropa(p, c), ...(conCaravana ? [piezaDeFundacion()] : []), ...comerciales.map(piezaDeCaravana)]);
}

/** Una carreta con su carga, para las tarjetas de la caravana. */
/** Una puerta: la caravana se queda dentro. */
const PUERTA = `<svg viewBox="0 0 40 28" width="40" height="28" aria-hidden="true"><path d="M8 26V10l12-7 12 7v16Z" fill="var(--relleno, rgba(205,160,90,0.3))" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 26v-9a5 5 0 0 1 10 0v9" fill="rgba(20,16,11,0.9)" stroke="currentColor" stroke-width="1.6"/></svg>`;

/** La pregunta al Líder: si hay una Caravana de Fundación esperando aquí, ¿se la lleva el ejército? Una tarjeta por opción, con lo que cambia la marcha. */
function htmlPreguntaCaravana(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const esperan = caravanasQueEsperan(p, c);
  if (!c.soyLider || esperan.length === 0) return '';
  const elegida = eleccionDeCaravana(p, c);
  const ritmo = (v: VelocidadEstimada): string => `<span class="conv-caravana-ritmo ritmo-${v.ritmo ?? 'ligera'}">${iconoRitmo(v, 14)} ${cifraVelocidad(v.valor)} u/min</span>`;
  const sin = velocidadDelEjercito(p, c, false);
  const con = velocidadDelEjercito(p, c, true);
  const carta = (id: string, icono: string, titulo: string, cuerpo: string, v: VelocidadEstimada): { id: string; html: string } => ({ id, html:
    `<label class="conv-caravana${id === elegida ? ' elegida' : ''}"><input type="radio" name="conv-caravana" value="${e(id)}"${id === elegida ? ' checked' : ''} />
      <span class="conv-caravana-icono">${icono}</span>
      <span class="conv-caravana-cuerpo"><strong>${titulo}</strong>${cuerpo}</span>
      ${ritmo(v)}
    </label>` });
  const carga = (contenido: [string, number][]): string => contenido.length
    ? `<span class="conv-caravana-carga">${contenido.map(([r, n]) => `<span class="conv-caravana-recurso" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${n}</span>`).join('')}</span>`
    : '<small>Vacía</small>';
  return `<strong class="heroe-sub">Caravana de Fundación${ayuda('convocatoria:caravana', 'Espera aquí dentro. Si el ejército se la lleva, va enganchada detrás y, si su titular no sale con vosotros, pasas a serlo tú. El ejército marcha entonces a su paso, más lento.')}</strong>
    ${htmlCartas([carta('', PUERTA, 'Se queda aquí', '<small>El ejército sale sin ella</small>', sin), ...esperan.map((x) => carta(x.id, CARRETA, `Llevárnosla${esperan.length > 1 ? ` <small>${e(x.id)}</small>` : ''}`, carga(x.contenido), con))], caravanaElegida.get(c.id), `${c.id}:fundacion`, true)}`;
}

/** La pregunta al Líder por las caravanas comerciales libres de la plaza: «Ninguna» y una carta por caravana (se lleva una como mucho), con la marcha del ejército. */
function htmlPreguntaComerciales(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const esperan = comercialesQueEsperan(p, c);
  if (!c.soyLider || esperan.length === 0) return '';
  const elegida = comercialElegida.get(c.id);
  const fundacion = caravanaQueSeLleva(p, c) !== undefined;
  const ritmo = (v: VelocidadEstimada): string => `<span class="conv-caravana-ritmo ritmo-${v.ritmo ?? 'ligera'}">${iconoRitmo(v, 14)} ${cifraVelocidad(v.valor)} u/min</span>`;
  const ninguna = { id: '', html: `<label class="conv-caravana${elegida === '' ? ' elegida' : ''}"><input type="radio" name="conv-comercial" value=""${elegida === '' ? ' checked' : ''} />
      <span class="conv-caravana-icono">${PUERTA}</span>
      <span class="conv-caravana-cuerpo"><strong>Ninguna</strong><small>El ejército sale sin ellas</small></span>
      ${ritmo(velocidadDelEjercito(p, c, fundacion))}
    </label>` };
  const cartas = esperan.map((x) => {
    const si = x.id === elegida;
    const v = velocidadDelEjercito(p, c, fundacion, [x]);
    const contenido = Object.entries(x.contenido ?? {}).filter(([, n]) => n >= 1);
    const carga = contenido.length
      ? `<span class="conv-caravana-carga">${contenido.map(([r, n]) => `<span class="conv-caravana-recurso" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.floor(n)}</span>`).join('')}</span>`
      : '<small>Vacía</small>';
    return { id: x.id, html: `<label class="conv-caravana${si ? ' elegida' : ''}"><input type="radio" name="conv-comercial" value="${e(x.id)}"${si ? ' checked' : ''} />
      <span class="conv-caravana-icono">${CARRETA}</span>
      <span class="conv-caravana-cuerpo"><strong>${e(nombreDeCaravana(x))}</strong>${carga}</span>
      ${ritmo(v)}
    </label>` };
  });
  return `<strong class="heroe-sub">Caravanas de la plaza${ayuda('convocatoria:comerciales', 'Están libres en esta plaza. Elige la que se lleva el ejército: se engancha detrás en cuanto sale a la puerta y el ejército marcha a su paso.')}</strong>
    ${htmlCartas([ninguna, ...cartas], elegida, `${c.id}:comercial`, true)}`;
}

/** Lo que llevan las caravanas que se lleva el ejército, en fichas como las del carro (Víctor 2026-12-02). La de fundación sale tal cual; a la de la plaza
 * se le puede meter más del almacén, que se carga al salir (`cargarCaravana`, ya enganchada a la puerta). */
function htmlCargaDeCaravanas(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const fundacion = caravanaQueSeLleva(p, c);
  const comercial = comercialesQueSeLleva(p, c)[0];
  const plaza = p.asentamientos.find((x) => x.id === c.lugar.id);
  const editor = comercial && plaza ? (() => {
    const { disponible } = almacenDelLugar(p, c);
    const borrador = cargaDeCaravana.get(c.id);
    const valores = borrador?.caravanaId === comercial.id ? borrador.carga : {};
    const ya = Object.values(comercial.contenido ?? {}).reduce((t, n) => t + n, 0);
    // shortcut: sin el balance no se sabe lo que cabe y topa lo que hay; el motor recorta al cargar. Mejorarlo si la capacidad viaja en la proyección.
    const cabe = capacidadDeCaravana(comercial, plaza) ?? ya + Object.values(disponible).reduce((t, n) => t + n, 0);
    return `<div class="carga-carro-caravana" data-conv-carga-caravana="${e(comercial.id)}">${htmlCargaDeSalida(disponible, 'el almacén de la plaza', e, comercial.contenido ?? {}, valores, cabe, nombreDeCaravana(comercial))}</div>
      <p class="asent-lado-nota">Se carga al salir, en cuanto la caravana se engancha a la puerta.</p>`;
  })() : '';
  return [...(fundacion ? (p.caravanas ?? []).filter((x) => x.id === fundacion) : [])].map((x) => {
    const contenido = Object.entries(x.contenido ?? {}).filter(([, n]) => n >= 1);
    const fichas = contenido.map(([r, n]) => `<div class="reserva-ficha"><span class="reserva-icono" aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span>
      <span class="reserva-cuerpo"><b>${e(RECURSO_NOMBRE[r] ?? r)}</b><small>${Math.floor(n)}</small></span></div>`).join('');
    return `<div class="carga-carro"><div class="obra-titulo"><span class="faction-kicker">Caravana de Fundación</span><span class="obra-chip" title="Lo que lleva">${CARRETA} ${Math.floor(contenido.reduce((t, [, n]) => t + n, 0))}</span></div>
      ${fichas ? `<div class="carga-rejilla">${fichas}</div>` : '<p class="asent-lado-nota">Va vacía.</p>'}</div>`;
  }).join('') + editor;
}

/** Si TU tropa guardada en la convocatoria pasa de tu Liderazgo: así no se sale (el Líder no puede partir). */
function excedeLoGuardado(p: ProyeccionJugador, c: Convocatoria): boolean {
  const mio = c.integrantes.find((x) => x.heroeId === p.heroeId);
  if (!mio) return false;
  const usado = escuadrasDeMiColumna(p).reduce((t, s) => t + s.costeLiderazgo, 0) + mio.escuadronIds.reduce((t, id) => t + (p.heroe.escuadrones.find((s) => s.id === id)?.costeLiderazgo ?? 0), 0);
  return usado > p.heroe.liderazgoBase;
}

/** Espacios de tropa a la vista, como en la ventana de salida. */
const ESPACIOS = 5;

/** Un integrante: su nombre y, debajo, los iconos de la tropa que lleva. */
function htmlIntegrante(p: ProyeccionJugador, c: Convocatoria, x: Convocatoria['integrantes'][number], e: Escapar): string {
  const papel = [x.heroeId === c.liderId ? 'Líder' : '', x.heroeId === p.heroeId ? 'tú' : ''].filter(Boolean).join(' · ');
  const mias = x.heroeId === p.heroeId ? misEscuadrasQueSalen(p, c, x) : null;
  const tropas = mias ?? x.tropas.map((t) => ({ ...t, id: t.escuadronId }));
  const iconos = tropas.map((t) => `<span class="conv-integrante-tropa" title="${e(`${t.nombre} · nivel ${t.nivel} · moral ${Math.round(t.moral)} · ${t.cantidad} hombres`)}">${tropaConColor(t.tropaId, { lado: 26 })}</span>`).join('');
  // De las escuadras ajenas solo se conoce su tropa (`tropaIds`); el nombre sale del catálogo.
  const conocidas = new Set(x.tropas.map((t) => t.escuadronId));
  const catalogo = tropasReclutables() ?? [];
  const ajenas = mias ? '' : x.escuadronIds.flatMap((id, i) => {
    const tropaId = x.tropaIds[i];
    if (conocidas.has(id) || !tropaId) return [];
    const nombre = catalogo.find((t) => t.id === tropaId)?.nombre ?? tropaId;
    return [`<span class="conv-integrante-tropa" title="${e(nombre)}">${tropaConColor(tropaId, { lado: 26 })}</span>`];
  }).join('');
  // Un mercenario de tu Séquito (`heroe.sequito[].escuadras`) o un héroe a la vista (`heroesVisibles[].escuadrasQueLleva`) enseña su tropa aunque la convocatoria no la lleve.
  const merc = p.heroe.sequito?.find((m) => m.mercenarioId === x.heroeId);
  const delSequito = mias || iconos + ajenas ? [] : (merc ? escuadrasQueLleva(merc) : p.heroesVisibles.find((h) => h.heroeId === x.heroeId)?.escuadrasQueLleva ?? []).filter((s) => s.cantidad > 0);
  const deSequitoHtml = delSequito.map((s) => `<span class="conv-integrante-tropa" title="${e(`${tropasReclutables()?.find((t) => t.id === s.tropaId)?.nombre ?? s.tropaId} · nivel ${s.nivel} · ${s.cantidad} hombres`)}">${tropaConColor(s.tropaId, { lado: 26 })}</span>`).join('');
  // En tu carta, además, las escuadras de los mercenarios de tu Séquito que van «Contigo» (salvo los que ya son integrantes con carta propia), agrupadas con su nombre.
  const contigo = mias ? escuadrasContigo(p, c) : [];
  const contigoHtml = contigo.map(({ m, escuadras }) => `<span class="conv-integrante-merc" data-conv-contigo="${e(m.mercenarioId)}"><small>${e(nombreDeHeroe(p, m.mercenarioId))}</small>${escuadras.map((s) => `<span class="conv-integrante-tropa" title="${e(`${tropasReclutables()?.find((t) => t.id === s.tropaId)?.nombre ?? s.tropaId} · nivel ${s.nivel} · ${s.cantidad} hombres`)}">${tropaConColor(s.tropaId, { lado: 26 })}</span>`).join('')}</span>`).join('');
  const deContigo = contigo.flatMap((g) => g.escuadras);
  // Quien no elige tropa aquí sale con la de su columna, que solo se ve en la tuya: de los demás, sin datos, no se sabe.
  const cuenta = mias ? mias.length + deContigo.length : delSequito.length || x.escuadronIds.length;
  const sinDatos = (iconos + ajenas + deSequitoHtml) === '';
  return `<li class="conv-integrante"><div class="conv-integrante-cab"><strong>${e(nombreDeHeroe(p, x.heroeId))}</strong>${papel ? ` <em>${papel}</em>` : ''}${sinDatos && !mias ? '' : `<span>${cuenta} escuadra(s)${tropas.length + deContigo.length > 0 ? ` · ${tropas.reduce((s, t) => s + t.cantidad, 0) + deContigo.reduce((s, t) => s + t.cantidad, 0)} hombres` : ''}</span>`}</div>
    <div class="conv-integrante-tropas">${iconos + ajenas + deSequitoHtml + contigoHtml || (mias ? '<small>Sin tropa</small>' : '<small>Tropa sin ver</small>')}</div></li>`;
}

/** «Tu Séquito» en el ejército que preparas: los que van, con «Quitar», y los que se pueden añadir. Vacío si no hay ninguno de los dos. */
function htmlTuSequito(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const { van, disponibles } = sequitoDelEjercito(p.heroe, c.id);
  if (van.length + disponibles.length === 0) return '';
  const fila = (x: (typeof van)[number], boton: string): string => `<div class="ejercito-fila merc-ejercito-fila">${insigniaConNivel(p, x.mercenarioId)}<div><strong>${e(nombreDeHeroe(p, x.mercenarioId))}</strong></div>${boton}</div>`;
  return `<strong class="heroe-sub">Tu Séquito${ayuda('convocatoria:sequito', 'Los de tu Séquito que estén contigo en este lugar pueden ir en el ejército aunque su orden no sea «Contigo». Al quitarlos vuelven a su orden anterior.')}</strong>
    ${van.map((x) => fila(x, `<button class="btn-secondary" type="button" data-conv-seq-quitar="${e(x.mercenarioId)}">Quitar</button>`)).join('')}
    ${disponibles.map((x) => fila(x, `<button class="btn-secondary" type="button" data-conv-seq-anadir="${e(x.mercenarioId)}">Añadir</button>`)).join('')}`;
}

/** «Mercenarios de la plaza» en el ejército que preparas: los disponibles presentes con «Añadir» (se unen a esta convocatoria) y los que ya van, con «Quitar». Vacío si no hay ninguno. */
function htmlMercenariosDeLaPlaza(p: ProyeccionJugador, c: Convocatoria, e: Escapar): string {
  const { van, libres } = mercenariosParaEjercito(p, c);
  if (van.length + libres.length === 0) return '';
  const fila = (x: (typeof van)[number], boton: string): string => `<div class="ejercito-fila merc-ejercito-fila">${insigniaConNivel(p, x.mercenarioId)}<div><strong>${e(nombreDeHeroe(p, x.mercenarioId))}</strong></div>${boton}</div>`;
  return `<strong class="heroe-sub">Mercenarios de la plaza${ayuda('convocatoria:mercenarios', 'Los mercenarios disponibles de esta plaza pueden ir en el ejército: se unen a esta convocatoria y salen con ella. Al quitarlos vuelven a estar disponibles.')}</strong>
    ${van.map((x) => fila(x, puedeQuitarle(p, x) ? `<button class="btn-secondary" type="button" data-conv-merc-quitar="${e(x.mercenarioId)}">Quitar</button>` : '')).join('')}
    ${libres.map((x) => fila(x, `<button class="btn-secondary" type="button" data-conv-merc-anadir="${e(x.mercenarioId)}">Añadir</button>`)).join('')}`;
}

/**
 * Tu convocatoria repartida como la ventana de salida (vacía si no estás en ninguna): a la izquierda quiénes van (nombre e iconos de su tropa), las
 * peticiones y la Caravana; a la derecha tu carro; abajo tu tropa en espacios y los botones que le tocan a tu papel.
 */
export function htmlPreparacion(p: ProyeccionJugador, e: Escapar): { izquierda: string; derecha: string; pie: string } | null {
  const c = miConvocatoria(p);
  if (!c) return null;
  const peticiones = c.soyLider ? c.peticiones.filter((x) => x.expiraEn > p.instante) : [];
  const izquierda = `<span class="faction-kicker">Ejército en preparación</span>
    <p class="asent-lado-nota">${c.soyLider ? 'Tú lo diriges.' : `Lo dirige ${e(nombreDeHeroe(p, c.liderId))}.`} ${e(POLITICA[c.politicaDeUnion])}.${ayuda('convocatoria:espera', 'Seguís dentro: nada se mueve hasta que el Líder pulse «Salir con el ejército» o cancele. Espera sin límite de tiempo.')}</p>
    ${htmlPreguntaCaravana(p, c, e)}
    ${htmlPreguntaComerciales(p, c, e)}
    <strong class="heroe-sub">Integrantes</strong>
    <ul class="conv-integrantes">${c.integrantes.map((x) => htmlIntegrante(p, c, x, e)).join('')}</ul>
    ${htmlTuSequito(p, c, e)}
    ${htmlMercenariosDeLaPlaza(p, c, e)}
    ${peticiones.length > 0 ? `<strong class="heroe-sub">Piden unirse</strong>${peticiones.map((x) => `<div class="ejercito-fila"><div><strong>${e(nombreDeHeroe(p, x.heroeId))}</strong><span>${e(textoEnTiempoReal(x.expiraEn - p.instante))} para contestar · ${x.escuadronIds.length} escuadra(s)</span></div>
        <button class="btn-primary" type="button" data-conv-peticion="${e(x.heroeId)}" data-aceptar="si">Aceptar</button><button class="btn-secondary" type="button" data-conv-peticion="${e(x.heroeId)}" data-aceptar="no">Rechazar</button></div>`).join('')}` : ''}`;
  const derecha = `${htmlMiCarga(p, c, e) || '<p class="asent-lado-nota">No resides aquí: sales con el carro de tu columna, tal cual.</p>'}${htmlCargaDeCaravanas(p, c, e)}`;
  const pie = `${htmlLineaVelocidad(velocidadDelEjercito(p, c, caravanaQueSeLleva(p, c) !== undefined, comercialesQueSeLleva(p, c)), e)}
    ${htmlMiTropa(p, c, e)}
    <div class="salida-acciones"><p class="faction-error" data-campo="error-conv" role="alert"></p>${c.soyLider
      ? `<button class="btn-secondary" type="button" data-conv="cancelar">Cancelar la salida</button><button class="btn-primary" type="button" data-conv="partir"${excedeLoGuardado(p, c) ? ' disabled title="Te pasas de Liderazgo: quita escuadras y guarda"' : ''}>Salir con el ejército</button>`
      : '<button class="btn-primary" type="button" data-conv="separarme">Separarme (sigues dentro)</button>'}</div>`;
  return { izquierda, derecha, pie };
}

export function cablearPreparacion(raiz: ParentNode, p: ProyeccionJugador, ejecutar: Ejecutar, avisar: (mensaje: string) => void, repintar: () => void): void {
  const c = miConvocatoria(p);
  if (!c) return;
  const error = raiz.querySelector<HTMLElement>('[data-campo="error-conv"]');
  const enviar = async (boton: HTMLButtonElement, tipo: string, params: object): Promise<boolean> => {
    boton.disabled = true;
    const mensaje = await ejecutar(tipo, params);
    if (mensaje) { boton.disabled = false; if (error) error.textContent = mensaje; else avisar(mensaje); }
    return !mensaje;
  };
  const mio = c.integrantes.find((x) => x.heroeId === p.heroeId);
  const idsActuales = (): string[] => idsDentroDelLiderazgo(p, borrador?.convocatoriaId === c.id ? borrador.ids : mio?.escuadronIds ?? []);
  const cambiarBorrador = (ids: string[]): void => { borrador = { convocatoriaId: c.id, ids }; repintar(); };
  // Tocar la escuadra la quita (las flechas ‹ › de dentro solo la mueven).
  raiz.querySelectorAll<HTMLElement>('[data-conv-quitar]').forEach((b) => {
    const quitar = (): void => cambiarBorrador(idsActuales().filter((x) => x !== b.dataset.convQuitar));
    b.addEventListener('click', (ev) => { if (!(ev.target as HTMLElement).closest('[data-conv-mover]')) quitar(); });
    b.addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === b) { ev.preventDefault(); quitar(); } });
  });
  raiz.querySelector<HTMLButtonElement>('[data-conv-mas]')?.addEventListener('click', () => { eligiendo = !eligiendo; repintar(); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-anadir]').forEach((b) => b.addEventListener('click', () => { eligiendo = false; cambiarBorrador([...idsActuales(), b.dataset.convAnadir!]); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-mover]').forEach((b) => b.addEventListener('click', () => {
    const ids = [...idsActuales()];
    const i = ids.indexOf(b.dataset.convMover!);
    const j = i + Number(b.dataset.dir);
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    cambiarBorrador(ids);
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.conv === 'descartar-tropa') { borrador = null; repintar(); return; }
    if (b.dataset.conv === 'guardar-tropa') {
      b.disabled = true;
      const mensaje = await ejecutar('cambiarSeleccionDeConvocatoria', { heroeId: p.heroeId, escuadronIds: idsActuales(), carga: mio?.carga ?? {} });
      if (mensaje) { b.disabled = false; if (error) error.textContent = mensaje; else avisar(mensaje); } else borrador = null;
      return;
    }
    if (b.dataset.conv === 'descartar-carga') { borradorCarga = null; repintar(); return; }
    if (b.dataset.conv === 'guardar-carga') {
      // La tropa que se manda es la guardada: la carga se guarda aparte de los cambios de tropa sin guardar.
      b.disabled = true;
      const carga = borradorCarga?.convocatoriaId === c.id ? borradorCarga.carga : mio?.carga ?? {};
      const mensaje = await ejecutar('cambiarSeleccionDeConvocatoria', { heroeId: p.heroeId, escuadronIds: mio?.escuadronIds ?? [], carga });
      if (mensaje) { b.disabled = false; if (error) error.textContent = mensaje; else avisar(mensaje); } else borradorCarga = null;
      return;
    }
    const tipo = { partir: 'partirConvocatoria', cancelar: 'cancelarConvocatoria', separarme: 'separarseDeConvocatoria' }[b.dataset.conv!];
    // Al partir, la Caravana de Fundación elegida (si aún espera aquí) se engancha al ejército.
    const caravana = caravanaQueSeLleva(p, c);
    const conCaravana = b.dataset.conv === 'partir' && caravana ? { caravanaFundacionId: caravana } : {};
    const comerciales = b.dataset.conv === 'partir' ? comercialesQueSeLleva(p, c) : [];
    const carga = cargaDeCaravana.get(c.id);
    if (tipo && await enviar(b, tipo, { heroeId: p.heroeId, ...conCaravana }) && comerciales.length > 0) await engancharAlSalir(p.heroeId, comerciales, c.lugar.id, carga && carga.caravanaId === comerciales[0]?.id ? carga.carga : {}, ejecutar);
  }));
  const bloqueCarga = raiz.querySelector<HTMLElement>('[data-conv-carga]');
  if (bloqueCarga) {
    cablearCargaDeSalida(bloqueCarga, async (recurso, cantidad) => {
      const m = await ejecutar('dejarEnPlaza', { asentamientoId: c.lugar.id, recurso, cantidad });
      repintar();
      if (m) avisar(m);
    });
    // Cada cambio va al borrador; se repinta al soltar (change) para que se activen «Guardar carga» y «Descartar».
    const alCambiar = (): void => { borradorCarga = { convocatoriaId: c.id, carga: leerCarga(bloqueCarga) }; repintar(); };
    bloqueCarga.querySelectorAll<HTMLInputElement>('input[data-carga]').forEach((i) => i.addEventListener('change', alCambiar));
  }
  // Elegir contrae la pregunta a la carta elegida; «Cambiar» la vuelve a abrir.
  raiz.querySelectorAll<HTMLInputElement>('input[name="conv-comercial"]').forEach((i) => i.addEventListener('change', () => { comercialElegida.set(c.id, i.value); reabiertas.delete(`${c.id}:comercial`); repintar(); }));
  raiz.querySelectorAll<HTMLInputElement>('input[name="conv-caravana"]').forEach((i) => i.addEventListener('change', () => { caravanaElegida.set(c.id, i.value); reabiertas.delete(`${c.id}:fundacion`); repintar(); }));
  raiz.querySelectorAll<HTMLElement>('[data-conv-cambiar]').forEach((b) => b.addEventListener('click', () => { reabiertas.add(b.dataset.convCambiar!); repintar(); }));
  const bloqueCaravana = raiz.querySelector<HTMLElement>('[data-conv-carga-caravana]');
  if (bloqueCaravana) {
    cablearCargaDeSalida(bloqueCaravana);
    const alCambiar = (): void => { cargaDeCaravana.set(c.id, { caravanaId: bloqueCaravana.dataset.convCargaCaravana!, carga: leerCarga(bloqueCaravana) }); repintar(); };
    bloqueCaravana.querySelectorAll<HTMLInputElement>('input[data-carga]').forEach((i) => i.addEventListener('change', alCambiar));
  }
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-seq-anadir]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'anadirAlEjercito', { mercenarioId: b.dataset.convSeqAnadir })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-seq-quitar]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'quitarDelEjercito', { mercenarioId: b.dataset.convSeqQuitar })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-merc-anadir]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'ordenarMercenario', { mercenarioIds: [b.dataset.convMercAnadir], tipo: 'unirse', objetivo: { convocatoriaId: c.id } })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-merc-quitar]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'terminarOrdenMercenario', { mercenarioIds: [b.dataset.convMercQuitar] })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-conv-peticion]').forEach((b) => b.addEventListener('click', () =>
    void enviar(b, 'responderPeticionDeConvocatoria', { heroeId: p.heroeId, convocatoriaId: c.id, solicitanteId: b.dataset.convPeticion, aceptar: b.dataset.aceptar === 'si' })));
}

/**
 * Engancha las comerciales elegidas al ejército recién salido, quieto a la puerta de la plaza (`adjuntarCaravana`: el motor no las lleva en `partirConvocatoria`),
 * y les mete del almacén de la plaza `asentamientoId` lo elegido (`cargarCaravana`, un recurso por orden; el motor recorta a lo que cabe).
 * shortcut: no es atómico; si una se rechaza, el ejército ya salió y se avisa del motivo. Mejorarlo si el motor acepta las comerciales y su carga en `partirConvocatoria`.
 */
async function engancharAlSalir(heroeId: string, comerciales: Caravana[], asentamientoId: string, carga: Record<string, number>, ejecutar: Ejecutar): Promise<void> {
  const ejercito = proyeccionAlInstante()?.ejercitos.find((x) => x.participantes.some((y) => y.heroeId === heroeId));
  if (!ejercito) { mostrarAviso('El ejército salió sin las caravanas de la plaza: engánchalas a la puerta.', true); return; }
  for (const x of comerciales) {
    const mensaje = await ejecutar('adjuntarCaravana', { ejercitoId: ejercito.id, caravanaId: x.id, heroeId });
    // La ventana ya se cerró (estás fuera): el motivo va al aviso flotante.
    if (mensaje) { mostrarAviso(`${nombreDeCaravana(x)} no se enganchó: ${mensaje}`, true); continue; }
    for (const [recurso, cantidad] of Object.entries(carga)) {
      const error = await ejecutar('cargarCaravana', { ejercitoId: ejercito.id, caravanaId: x.id, asentamientoId, recurso, cantidad });
      if (error) mostrarAviso(`No se cargó ${RECURSO_NOMBRE[recurso] ?? recurso} en ${nombreDeCaravana(x)}: ${error}`, true);
    }
  }
}

/** Las convocatorias abiertas de este lugar a las que puedes unirte (todas menos la tuya), con su botón. La tropa y la carga las pone el formulario de salida. */
export function htmlConvocatoriasAbiertas(p: ProyeccionJugador, e: Escapar): string {
  const abiertas = (p.convocatorias ?? []).filter((c) => c.id !== p.miConvocatoriaId);
  if (abiertas.length === 0) return '<p class="asent-lado-nota">Nadie de tu Facción está preparando un ejército aquí. Puedes convocar uno tú.</p>';
  return abiertas.map((c) => {
    const mia = c.peticiones.find((x) => x.heroeId === p.heroeId && x.expiraEn > p.instante);
    // La convocatoria de un mercenario solo admite mercenarios con la orden de unirse a ella (motor 7aa44b9).
    const deMercenario = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.some((m) => m.heroeId === c.liderId && m.marca);
    return `<div class="ejercito-fila"><div><strong>Ejército de ${e(nombreDeHeroe(p, c.liderId))}</strong>
        <span>${c.integrantes.length} héroe(s) · ${deMercenario ? 'de mercenarios' : e(POLITICA[c.politicaDeUnion])}</span></div>
      <button class="btn-primary" type="button" data-unirse-conv="${e(c.id)}"${mia || deMercenario ? ' disabled' : ''}${deMercenario ? ' title="La lidera un mercenario: solo se unen mercenarios con la orden de unirse a ella"' : ''}>${mia ? 'Petición enviada' : deMercenario ? 'Solo mercenarios' : c.politicaDeUnion === 'preguntar' ? 'Pedir unirme' : 'Unirme'}</button></div>`;
  }).join('');
}

/** Las peticiones vivas a TU convocatoria que aún no avisaste, por sondeo (respaldo del evento `convocatoria.union_pedida`). */
export function peticionesNuevasConv(p: ProyeccionJugador): { heroeId: string; expiraEn: number }[] {
  const c = miConvocatoria(p);
  if (!c?.soyLider) return [];
  return c.peticiones.filter((x) => x.expiraEn > p.instante && esPeticionNueva(x.heroeId, x.expiraEn));
}
