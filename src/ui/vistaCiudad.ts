// VISTA DE LA CIUDAD (plaza): clic en un edificio del lienzo → ficha con su info y acciones; resaltado cruzado con la lista de edificios;
// producción en el tooltip; subpestañas «Recetas» (alternarReceta) e «Información» (glosario) de Centro urbano. En los talleres con varias recetas, la
// receta que trabaja, las demás en cartas y el cambio de receta (`elegirReceta`) para el Gobernador y el Maestro de Obras.
// Qué se puede hacer con UN edificio, según el backend (Doc 4 y comandos): mejorarlo (activo, Gobernador/Maestro de Obras) y quitarlo de la cola
// (en cola). NO hay pausa ni prioridad por edificio (la pausa existe por RECETA y la prioridad la fija el motor): no se inventan.
import type { NivelDeEdificio, ProyeccionJugador, RecetaDeEdificio } from '../apiCliente';
import { bloqueDeDatos, catalogoDeTecnologia, nivelesDeEdificio } from '../apiCliente';
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE, RECURSOS_RAROS } from '../paletas';
import { ayuda } from './ayuda';
import { edificioBajoCursor, type SeleccionEdificio } from '../render';
import type { Asentamiento, Edificio } from '../tiposDominio';
import { textoEnTiempoReal } from './estadoCliente';
import type { ContextoPlaza, SubpestanaPlaza } from './ganchos';
import type { Ejecutar } from './panelCarro';
import { renderPestanaInformacion } from './pestanaInformacion';
import { pintar } from './repintado';
import { cablearPlegables } from './plegable';
import { mostrar as mostrarAviso } from './avisos';
import { iconoEdificio } from './iconosEdificio';
import { ahora, barraAvance, barraDeRitmo, chipRinde, chipsDeCoste, cuentaAtras, duracion, medidor, miles } from './juegoVisual';
import { avanceDeObra, seOfreceMejorar } from './panelObras';
import { atributoTip } from './tipFicha';
import { fijarPlazaDelTip, flujosDe, textoDeExistencias, type Existencia } from './tipsPlaza';
import { confirmar } from './dialogo';
import { nombreDeTecnologia } from './aedas';
import { esDeUnaReceta, recetaActiva, recetasDistintas, recetasElegibles } from './recetasUnicas';

type Escapar = (valor: string) => string;
type Cargo = 'gobernador' | 'maestroObras' | null;

let seleccion: SeleccionEdificio | null = null;
/** Lo que hay que rehacer al cambiar la selección (lienzo, lista y ficha): lo pone `cablearVistaCiudad`. */
let alCambiar: () => void = () => undefined;

export const edificioSeleccionado = (): SeleccionEdificio | null => seleccion;

const internosDe = (a: Asentamiento): Edificio[] => (a.edificios ?? []).filter((e) => (e.ambito ?? 'asentamiento') !== 'mapa');
const nombreDe = (tipo: string): string => EDIFICIO_NOMBRE[tipo] ?? tipo;
/** Cifras de recurso: enteras sin decimales; con fracción, un decimal solo por debajo de 10 (en valor absoluto). */
const fmt = (n: number): string => (Number.isInteger(n) || Math.abs(n) >= 10 ? Math.round(n).toString() : n.toFixed(1));

function cargoDe(a: Asentamiento, heroeId: string): Cargo {
  if (a.cargos?.gobernadorId === heroeId) return 'gobernador';
  if (a.cargos?.maestroObrasId === heroeId) return 'maestroObras';
  return null;
}

function adoptadasDe(p: ProyeccionJugador): string[] | null {
  const t = p.tecnologia as { propias?: { adoptadas?: string[] } | null } | undefined;
  return t?.propias?.adoptadas ?? (t ? [] : null);
}

const costeTexto = (coste: Record<string, number>, e: Escapar): string =>
  Object.entries(coste).map(([r, n]) => `${RECURSO_ICONO[r] ?? '📦'} ${n} ${e(RECURSO_NOMBRE[r] ?? r)}`).join(' · ');

/** La producción por minuto de UN edificio de ese tipo (la proyección la da por tipo: total y nº de activos; se reparte a partes iguales). Una bodega
 * o una prensa da solo lo de su receta, repartido entre las que trabajan esa misma, y nada si está parada (motor b55e90f). */
function produccionDe(p: ProyeccionJugador, edificio: Edificio): { recurso: string; porMinuto: number; activos: number }[] {
  if (edificio.estado !== 'activo' || edificio.recetaParada) return [];
  const produce = recetaActiva(edificio);
  const a = p.asentamientos[0];
  const conLaMisma = produce && a ? internosDe(a).filter((x) => x.tipo === edificio.tipo && x.estado === 'activo' && !x.recetaParada && recetaActiva(x) === produce).length : 0;
  return (p.produccionDeAsentamiento ?? [])
    .filter((it) => it.tipo === edificio.tipo && it.cantidadPorMinuto > 0 && (!produce || it.recurso === produce))
    .map((it) => {
      const activos = conLaMisma || it.activos;
      return { recurso: it.recurso, porMinuto: it.cantidadPorMinuto / Math.max(1, activos), activos };
    });
}

/** Cuántas veces más rinde un taller con su buey (`factorBuey` del catálogo: solo el molino lo tiene, tanda 69); 1 sin buey. */
function factorDeBuey(e: Edificio, alCargar?: () => void): number {
  if (!e.buey) return 1;
  return bloqueDeDatos<Record<string, { factorBuey?: number }>>('EDIFICIO_CATALOGO', alCargar)?.[e.tipo]?.factorBuey ?? 1;
}
const vecesMas = (factor: number): string => (factor === 2 ? 'el doble' : `${fmt(factor)} veces más`);

/** El buey del molino (tanda 69, Economia_Construccion §5.3): con él muele `factorBuey` veces más gastando el mismo trigo por saco. Se compra
 * del almacén de la plaza con cargo, también con la obra en marcha (`asignarBuey`), y se pierde con el molino. Sin cargo solo se dice si lo tiene. */
export function htmlBuey(a: Asentamiento, edificio: Edificio, cargo: Cargo, e: Escapar): string {
  const factor = bloqueDeDatos<Record<string, { factorBuey?: number }>>('EDIFICIO_CATALOGO')?.[edificio.tipo]?.factorBuey;
  if (!factor) return '';
  if (edificio.buey) return `<p class="asent-lado-nota ficha-buey">🐂 Con su buey muele ${vecesMas(factor)}.</p>`;
  const coste = bloqueDeDatos<Record<string, { costo?: Record<string, number> }>>('ANIMAL_CATALOGO')?.buey?.costo;
  if (!cargo || !coste) return '';
  const caro = Object.entries(coste).some(([r, n]) => (a.almacen?.[r]?.cantidad ?? 0) < n);
  return `<div class="ficha-mejora ficha-buey${caro ? ' caro' : ''}">
      <span class="faction-kicker">Buey del molino</span>
      <p class="asent-lado-nota">Con un buey muele ${vecesMas(factor)} gastando el mismo trigo por saco. Se queda en el molino y se pierde con él.</p>
      <div class="ficha-mejora-coste">${chipsDeCoste(a, coste, e)}</div>
      <button class="btn-primary" type="button" data-ficha-buey="${e(edificio.id)}"${caro ? ` title="${e('No hay bastante en el almacén todavía')}"` : ''}>🐂 Comprar el buey</button>
    </div>`;
}

/** Una cantidad de receta con hasta dos decimales y coma (`2,5`, `0,33`): las cifras por unidad son fraccionarias. */
const cantidadDeReceta = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');

/** Lo que gasta o hace una receta, en un chip con icono: en rojo si el almacén no llega a la cantidad por unidad, en morado si es materia rara. */
const chipDeReceta = (a: Asentamiento, r: string, n: number, e: Escapar): string => {
  const raro = RECURSOS_RAROS.has(r);
  return `<span class="vn-ficha taller-insumo${raro ? ' raro' : ''}${(a.almacen?.[r]?.cantidad ?? 0) < n ? ' falta' : ''}" title="${e(`${RECURSO_NOMBRE[r] ?? r}${raro ? ' · materia rara' : ''}`)}">${RECURSO_ICONO[r] ?? '📦'} ${cantidadDeReceta(n)} <small>${e((RECURSO_NOMBRE[r] ?? r).toLowerCase())}</small></span>`;
};

/** La cabecera de una receta: su producto, su nombre y lo que hace por minuto. */
const cabeceraDeReceta = (r: RecetaDeEdificio, e: Escapar, grande = false): string => `<span class="taller-receta-cab"><span class="taller-receta-ico${grande ? ' grande' : ''}">${RECURSO_ICONO[r.produce] ?? '📦'}</span><b>${e(RECURSO_NOMBRE[r.produce] ?? r.produce)}</b><small>${cantidadDeReceta(r.produccionBase)}/min</small></span>`;
const insumosDeReceta = (a: Asentamiento, r: RecetaDeEdificio, e: Escapar): string => Object.entries(r.consumePorUnidad).map(([i, n]) => chipDeReceta(a, i, n, e)).join('');

/** La ficha de un taller con varias recetas (bodega, prensa, armería, fundición, curtiduría, gran fundición): lo que hace ahora, con lo que
 * produce y lo que gasta por unidad, y las demás en cartas (lo que produce y lo que consume). Con cargo, la carta cambia de receta (`elegirReceta`,
 * con el recurso que produce); las que no caben por el tope de la plaza o piden un edificio salen apagadas. Las que la tecnología aún no abre
 * (`adoptadas`; `null` si no se sabe) no salen: una línea dice cuántas quedan ocultas. Con `soloActiva` (la ficha pequeña), solo la que hace ahora y, con cargo,
 * el botón «Cambiar» que abre el detalle. Vacío en los demás edificios. */
export function htmlRecetaUnica(a: Asentamiento, edificio: Edificio, cargo: Cargo, e: Escapar, adoptadas: string[] | null = null, soloActiva = false): string {
  if (!esDeUnaReceta(edificio.tipo)) return '';
  const activa = recetaActiva(edificio);
  const recetas = nivelesDeEdificio(edificio.tipo)?.[String(edificio.nivelInterno ?? 1)]?.recetas ?? [];
  const deActiva = recetas.find((r) => r.produce === activa);
  if (!activa || !deActiva) return '';
  const abierta = (r: RecetaDeEdificio): boolean => !r.requiereTecnologia || !adoptadas || adoptadas.includes(r.requiereTecnologia);
  const otras = recetas.filter((r) => r.produce !== activa && abierta(r));
  const ocultas = recetas.filter((r) => !abierta(r));
  const tipo = nombreDe(edificio.tipo).toLowerCase();
  const plural = edificio.tipo === 'bodega' ? 'bodegas' : 'prensas';
  const caben = recetasDistintas(edificio.tipo, a.nivelActual ?? a.nivel);
  const regla = edificio.tipo === 'bodega'
    ? 'Cada bodega hace vino o cerveza, no las dos. Caben tres en una plaza y, en los niveles 3 y 4, todas hacen la misma bebida; en el 5 puede haber de las dos.'
    : edificio.tipo === 'prensa'
      ? 'Cada prensa hace aceite de aceituna o de sésamo, no los dos. Caben tres en una plaza y todas sacan el aceite de la misma fuente.'
      : 'Un taller trabaja una sola receta. Elige qué hace; cambia al momento y sin coste.';
  const falta = Object.entries(deActiva.consumePorUnidad).filter(([r, n]) => (a.almacen?.[r]?.cantidad ?? 0) < n).map(([r]) => (RECURSO_NOMBRE[r] ?? r).toLowerCase());
  const estado = edificio.estado !== 'activo' ? ''
    : edificio.recetaParada ? `<span class="taller-receta-pie falta">⏸ Parada: la plaza ha bajado de nivel y ya no le caben tantas recetas distintas en sus ${plural}. Vuelve a producir con el nivel o eligiéndole otra receta.</span>`
      : falta.length ? `<span class="taller-receta-pie falta">⏸ Parada: falta ${e(falta.join(' y '))} en el almacén</span>`
        : '<span class="taller-receta-pie ok">● Trabajando</span>';
  const elegibles = new Set(cargo ? recetasElegibles(a, edificio) : []);
  const pideEdificio = (r: RecetaDeEdificio): string => r.requiereEdificio && !(a.edificios ?? []).some((x) => x.tipo === r.requiereEdificio!.tipo && x.estado === 'activo' && (x.nivelInterno ?? 1) >= r.requiereEdificio!.nivel)
    ? `Pide ${nombreDe(r.requiereEdificio.tipo)} N${r.requiereEdificio.nivel}` : '';
  const cabecera = (r: RecetaDeEdificio, grande = false): string => cabeceraDeReceta(r, e, grande);
  const insumos = (r: RecetaDeEdificio): string => insumosDeReceta(a, r, e);
  const carta = (r: RecetaDeEdificio): string => {
    const bloqueo = pideEdificio(r);
    const sePuede = elegibles.has(r.produce) && !bloqueo;
    return `<button type="button" class="taller-receta${bloqueo ? ' bloqueada' : ''}"${sePuede ? ` data-ficha-receta="${e(r.produce)}"` : ' disabled'}>
      ${cabecera(r)}<span class="taller-receta-insumos">${insumos(r)}</span>
      ${bloqueo ? `<span class="taller-receta-pie bloq">🔒 ${e(bloqueo)}</span>` : sePuede ? '<span class="taller-receta-pie">Hacer esto ➜</span>' : ''}
    </button>`;
  };
  // Con cargo y alguna receta que ahora no cabe, se dice por qué (no se ofrece lo que el motor rechazaría). Con una sola receta distinta y nada
  // parado, todas trabajan la misma: solo cambia la que está sola en la plaza.
  const aviso = cargo && otras.length && !edificio.recetaParada && caben === 1
    ? `<p class="asent-lado-nota">Todas las ${plural} de la plaza ${edificio.tipo === 'bodega' ? 'hacen la misma bebida' : 'sacan el aceite de la misma fuente'}: una ${tipo} solo cambia de receta si es la única${edificio.tipo === 'bodega' ? ', o con la plaza en el nivel 5' : ''}.</p>`
    : !cargo ? '<p class="asent-lado-nota">Lo que hace cada taller lo eligen el Gobernador y el Maestro de Obras.</p>' : '';
  const tecnologias = [...new Set(ocultas.map((r) => nombreDeTecnologia(catalogoDeTecnologia(), r.requiereTecnologia!)))].join(', ');
  if (soloActiva) {
    return `<div class="ficha-receta"><span class="faction-kicker">Hace ahora</span>
      <div class="taller-receta activa">${cabecera(deActiva, true)}<span class="taller-receta-insumos">${insumos(deActiva)}<small class="taller-por">por unidad</small></span>${estado}</div>
      ${cargo && recetas.length > 1 ? '<button class="btn-secondary ficha-cambiar" type="button" data-ficha-detalle>⇄ Cambiar receta</button>' : ''}
    </div>`;
  }
  return `<div class="ficha-mejora ficha-receta">
      <span class="faction-kicker">Hace ahora${ayuda(`plaza:receta-${edificio.tipo}`, regla)}</span>
      <div class="taller-receta activa">${cabecera(deActiva, true)}<span class="taller-receta-insumos">${insumos(deActiva)}<small class="taller-por">por unidad</small></span>${estado}</div>
      ${otras.length ? `<span class="faction-kicker">${cargo ? 'Cambiar a' : 'También sabe hacer'}</span><div class="taller-recetas">${otras.map(carta).join('')}</div>` : ''}
      ${aviso}
      ${ocultas.length ? `<p class="asent-lado-nota">Con ${e(tecnologias)}: ${ocultas.length} receta${ocultas.length > 1 ? 's' : ''} más.</p>` : ''}
    </div>`;
}

const tieneRecetas = (e: Edificio): boolean => (nivelesDeEdificio(e.tipo)?.[String(e.nivelInterno ?? 1)]?.recetas.length ?? 0) > 0;

/** Lo que enseña el tooltip del lienzo: nombre, nivel, estado, notas y producción. */
export function htmlTooltipEdificio(p: ProyeccionJugador, edificio: Edificio, e: Escapar): string {
  const estado = edificio.estado === 'activo' ? 'Activo' : edificio.estado === 'en_construccion' ? 'En construcción' : 'En cola';
  const notas = [edificio.danado ? 'dañado (reconstrucción)' : null, edificio.pausadoPorAlmacenLleno ? 'parado — almacén lleno' : null, edificio.recetaParada ? 'receta parada por el nivel de la plaza' : null].filter(Boolean).join(' · ');
  const activo = recetaActiva(edificio);
  const receta = activo ? `<span>${RECURSO_ICONO[activo] ?? '📦'} Hace ${e((RECURSO_NOMBRE[activo] ?? activo).toLowerCase())}</span>` : '';
  const prod = produccionDe(p, edificio)
    .map((x) => `<span>${RECURSO_ICONO[x.recurso] ?? '📦'} ${e(RECURSO_NOMBRE[x.recurso] ?? x.recurso)} · ${x.activos > 1 ? '≈ ' : ''}${fmt(x.porMinuto)}/min</span>`)
    .join('');
  // Necesita Backend: consumo por edificio (la proyección solo trae la producción).
  const consumo = edificio.estado === 'activo' && tieneRecetas(edificio) ? '<span>Consumo por edificio: no lo publica el servidor</span>' : '';
  return `<strong>${e(nombreDe(edificio.tipo))}</strong><span>Nivel ${edificio.nivelInterno ?? 1} · ${estado}</span>${receta}${notas ? `<span>${e(notas)}</span>` : ''}${prod}${consumo}`;
}

/** Lo que pide el nivel siguiente de un edificio y si ya se cumple: nivel de plaza, edificio y su nivel, y tecnología (sin saber las adoptadas, se da por cumplida). */
function requisitosDeMejora(p: ProyeccionJugador, a: Asentamiento, siguiente: NivelDeEdificio): { ok: boolean; texto: string }[] {
  const adoptadas = adoptadasDe(p);
  const pide = siguiente.requiereEdificio;
  const nivelPide = siguiente.requiereEdificioNivel ?? 1;
  return [
    ...(siguiente.requisitoNivelAsentamiento ? [{ ok: (a.nivelActual ?? a.nivel) >= siguiente.requisitoNivelAsentamiento, texto: `Plaza de nivel ${siguiente.requisitoNivelAsentamiento}` }] : []),
    ...(pide ? [{ ok: (a.edificios ?? []).some((x) => x.tipo === pide && x.estado === 'activo' && (x.nivelInterno ?? 1) >= nivelPide), texto: `${nombreDe(pide)} de nivel ${nivelPide}` }] : []),
    ...(siguiente.requiereTecnologia ? [{ ok: !adoptadas || adoptadas.includes(siguiente.requiereTecnologia), texto: `Tecnología: ${nombreDeTecnologia(catalogoDeTecnologia(), siguiente.requiereTecnologia)}` }] : []),
  ];
}

const estadoDe = (edificio: Edificio): string => (edificio.estado === 'activo' ? 'Activo' : edificio.estado === 'en_construccion' ? 'En construcción' : 'En cola');

/** La producción por minuto de ese edificio, en una lista. */
function htmlProduccionDe(p: ProyeccionJugador, edificio: Edificio, e: Escapar): string {
  const prod = produccionDe(p, edificio)
    .map((x) => `<li>${RECURSO_ICONO[x.recurso] ?? '📦'} ${e(RECURSO_NOMBRE[x.recurso] ?? x.recurso)} · ${x.activos > 1 ? '≈ ' : ''}${fmt(x.porMinuto)}/min</li>`)
    .join('');
  return prod ? `<span class="faction-kicker">Producción</span><ul class="asent-ficha-lista">${prod}</ul>` : '';
}

/** La obra en marcha (construcción o mejora): su barra de avance y lo que le queda (Víctor, 2026-11-03). */
function htmlObraDe(a: Asentamiento, edificio: Edificio): string {
  const fin = edificio.mejora?.completaEn ?? (edificio.estado === 'en_construccion' ? edificio.completaEn : undefined);
  return typeof fin === 'number'
    ? `<div class="ficha-obra"><span class="ficha-obra-linea"><strong>${edificio.mejora ? `Mejorándose a N${edificio.mejora.nivelObjetivo}` : 'En construcción'}</strong><b>quedan ${cuentaAtras(fin)}</b></span>${barraAvance(avanceDeObra(a, edificio))}</div>`
    : '';
}

const notasDe = (edificio: Edificio): string[] => [edificio.danado ? 'dañado (reconstrucción)' : null, edificio.pausadoPorAlmacenLleno ? 'parado — almacén lleno' : null].filter((x): x is string => Boolean(x));

/** Lo que se puede ordenar sobre el edificio desde su ficha: mejorarlo (requisitos, coste y botón), quitarlo de la cola, cancelar su obra y el buey del molino. */
function htmlOrdenesDeEdificio(p: ProyeccionJugador, a: Asentamiento, edificio: Edificio, e: Escapar): string {
  const nivel = edificio.nivelInterno ?? 1;
  const cargo = cargoDe(a, p.heroeId);
  const niveles = nivelesDeEdificio(edificio.tipo);
  // Mejorar va en la ficha del edificio (Víctor, 2026-12-19; antes en la lista de Construcción): la misma orden, `mejorarEdificioAhora`, con su coste del catálogo en fichas (en
  // rojo lo que falta). El botón, solo con cargo y si el cliente no sabe ya que no se puede; si no se puede (nivel de plaza, edificio o tecnología que
  // pide), se enseña apagado con lo que falta. Lo demás lo valida el servidor y su rechazo sale flotando.
  let acciones = '';
  const siguiente = niveles?.[String(nivel + 1)];
  const ofrece = edificio.tipo !== 'centroUrbano' && seOfreceMejorar(a, edificio);
  const requisitos = ofrece && siguiente ? requisitosDeMejora(p, a, siguiente) : [];
  if (siguiente && requisitos.some((r) => !r.ok)) {
    // Lo ve también quien no tiene cargo: qué le falta a este edificio para subir, sin botón.
    acciones = `<div class="ficha-mejora apagada">
        <span class="faction-kicker">Mejorar a N${nivel + 1}</span>
        <ul class="ficha-requisitos">${requisitos.map((r) => `<li class="${r.ok ? 'ok' : 'falta'}">${r.ok ? '✓' : '✗'} ${e(r.texto)}</li>`).join('')}</ul>
      </div>`;
  } else if (cargo && ofrece) {
    if (siguiente) {
      const coste = siguiente.costoMejora ?? {};
      const caro = Object.entries(coste).some(([r, n]) => (a.almacen?.[r]?.cantidad ?? 0) < n);
      acciones = `<div class="ficha-mejora${caro ? ' caro' : ''}">
          <span class="faction-kicker">Mejorar a N${nivel + 1}</span>
          <div class="ficha-mejora-coste">${Object.keys(coste).length ? chipsDeCoste(a, coste, e) : '<small>sin coste</small>'}${siguiente.obraMinutos ? `<small class="ficha-mejora-tiempo">⏳ ${duracion(siguiente.obraMinutos)}</small>` : ''}</div>
          <button class="btn-primary" type="button" data-ficha-mejorar="${e(edificio.id)}"${caro ? ` title="${e('No hay bastante en el almacén todavía')}"` : ''}>⬆ Mejorar</button>
        </div>`;
    }
  } else if (cargo && (edificio.estado === 'en_cola' || edificio.mejoraEnCola !== undefined)) {
    acciones = `<button class="btn-secondary" type="button" data-ficha-quitar="${e(edificio.id)}">Quitar de la cola</button>`;
  }
  // Cancelar la obra o la mejora en curso (motor 87f74932, `cancelarConstruccion`): solo con cargo y solo en marcha; no devuelve nada, se confirma.
  if (cargo && (edificio.estado === 'en_construccion' || edificio.mejora)) {
    acciones += `<button class="btn-secondary ficha-cancelar-obra" type="button" data-ficha-cancelar-obra="${e(edificio.id)}" title="No se devuelve nada de lo pagado">✕ ${edificio.mejora ? 'Cancelar la mejora' : 'Cancelar la obra'}</button>`;
  }
  return `${acciones}${htmlBuey(a, edificio, cargo, e)}`;
}

export function htmlDetalleEdificio(p: ProyeccionJugador, a: Asentamiento, edificio: Edificio, e: Escapar): string {
  const nivel = edificio.nivelInterno ?? 1;
  const cargo = cargoDe(a, p.heroeId);
  const niveles = nivelesDeEdificio(edificio.tipo);
  // la bodega y la prensa enseñan su receta en su bloque (`htmlRecetaUnica`), no la lista entera
  const recetas = (esDeUnaReceta(edificio.tipo) ? [] : niveles?.[String(nivel)]?.recetas ?? [])
    .map((r) => `<li>${e(RECURSO_NOMBRE[r.produce] ?? r.produce)}: ${costeTexto(r.consumePorUnidad, e) || 'sin insumos'} por unidad</li>`)
    .join('');

  // lo que el Albergue de caravanas suma a la flota del Mercado a su nivel (motor b5e27ace); sin Mercado activo no suma nada
  const cupo = edificio.tipo === 'albergueCaravanas' ? niveles?.[String(nivel)] : undefined;
  const conMercado = (a.edificios ?? []).some((x) => x.tipo === 'mercado' && x.estado === 'activo');
  const flota = cupo && (cupo.cupoCaravanas || cupo.cupoCarros)
    ? `<p class="asent-lado-nota">${conMercado ? 'Suma' : 'Sin un Mercado activo no suma nada; con él, suma'} a la flota ${cupo.cupoCaravanas ?? 0} caravanas y ${cupo.cupoCarros ?? 0} carros.</p>`
    : '';

  const notas = notasDe(edificio);
  const prod = htmlProduccionDe(p, edificio, e);
  const recetaCompleta = htmlRecetaUnica(a, edificio, cargo, e, adoptadasDe(p));
  const info = `${notas.length ? `<p class="asent-lado-nota">${e(notas.join(' · '))}</p>` : ''}${flota}${htmlObraDe(a, edificio)}${prod}${recetas ? `<span class="faction-kicker">Recetas de este nivel ${ayuda('plaza:ficha-recetas', 'Consumo por edificio: no lo publica el servidor.')}</span><ul class="asent-ficha-lista">${recetas}</ul>` : ''}`;
  if (!info && !recetaCompleta) return '';
  return `<div class="edif-detalle${recetaCompleta && info ? ' con-recetas' : ''}">
    ${info ? `<section class="edif-info"><h3 class="vn-h4">El edificio</h3>${info}</section>` : ''}
    ${recetaCompleta ? `<section class="edif-recetas"><h3 class="vn-h4">Recetas</h3>${recetaCompleta}</section>` : ''}
  </div>`;
}

/** La cabecera de la ventana del detalle: el icono del edificio, su nombre y «Nivel N · estado». */
export function htmlCabeceraEdificio(edificio: Edificio, e: Escapar): string {
  return `<span class="vn-escudo">${iconoEdificio(edificio.tipo, 40)}</span><span class="vn-cab-texto"><h2>${e(nombreDe(edificio.tipo))}</h2><small>Nivel ${edificio.nivelInterno ?? 1} · ${e(estadoDe(edificio))}</small></span>`;
}

/** La ficha pequeña del panel derecho: lo esencial (nivel, estado, obra, lo que hace ahora y las órdenes, con «Mejorar») y «Detalle», que abre la ventana con las recetas y la información; sin nada que enseñar ahí, no hay «Detalle». */
export function htmlFicha(p: ProyeccionJugador, a: Asentamiento, edificio: Edificio, e: Escapar): string {
  const notas = notasDe(edificio);
  const receta = htmlRecetaUnica(a, edificio, cargoDe(a, p.heroeId), e, adoptadasDe(p), true);
  return `<div class="asent-lado-cabecera"><span class="faction-kicker">${e(nombreDe(edificio.tipo))}</span><button type="button" class="asent-ficha-cerrar" data-ficha-cerrar title="Cerrar">✕</button></div>
    <div class="asent-ficha-grid"><div><span>Nivel</span><strong>${edificio.nivelInterno ?? 1}</strong></div><div><span>Estado</span><strong>${e(estadoDe(edificio))}</strong></div></div>
    ${notas.length ? `<p class="asent-lado-nota">${e(notas.join(' · '))}</p>` : ''}
    ${htmlObraDe(a, edificio)}
    ${receta || htmlProduccionDe(p, edificio, e)}
    ${htmlOrdenesDeEdificio(p, a, edificio, e)}
    ${htmlDetalleEdificio(p, a, edificio, e) ? '<button class="btn-secondary ficha-detalle" type="button" data-ficha-detalle>Detalle</button>' : ''}`;
}

let estadoSolicitado: (() => ProyeccionJugador | undefined) | null = null;

/** Elige un edificio por la lista: el primero del tipo o, si ya había uno de ese tipo elegido, el siguiente (así se recorren los de un tipo). */
function elegirTipo(tipo: string): void {
  const a = estadoSolicitado?.()?.asentamientos[0];
  if (!a) return;
  const lista = internosDe(a).filter((x) => x.tipo === tipo);
  if (lista.length === 0) return;
  const i = seleccion?.tipo === tipo ? lista.findIndex((x) => x.id === seleccion!.id) : -1;
  seleccion = { id: lista[(i + 1) % lista.length]!.id, tipo };
  alCambiar();
  alElegirDeLista(seleccion.id);
}

/** Lo que hace la plaza cuando se elige un edificio desde la lista (la vista 3D lo enfoca). */
let alElegirDeLista: (id: string) => void = () => undefined;
/** Lo que hace «Detalle» (o «Cambiar receta») de la ficha: abrir la ventana del edificio elegido; lo pone `cablearVistaCiudad`. */
let alAbrirDetalle: () => void = () => undefined;
/** Lo que manda las órdenes de la ficha (mejorar, buey, quitar de la cola, cancelar); lo pone `cablearVistaCiudad`. */
let alEjecutar: Ejecutar = () => Promise.resolve(null);

/** Elige un edificio por su id (el clic en la vista 3D de la plaza), o ninguno con `null`. */
export function elegirEdificio(id: string | null): void {
  const a = estadoSolicitado?.()?.asentamientos[0];
  const e = id && a ? (a.edificios ?? []).find((x) => x.id === id) : undefined;
  seleccion = e ? { id: e.id, tipo: e.tipo } : null;
  alCambiar();
}
let fichaEl: HTMLElement | null = null;
let escaparFicha: Escapar = (s) => s;

/** El edificio elegido en esta plaza, si sigue en pie. */
export const edificioElegidoEn = (a: Asentamiento): Edificio | undefined => (seleccion ? (a.edificios ?? []).find((x) => x.id === seleccion!.id) : undefined);

/** Pinta (o esconde) la ficha según la selección y la proyección vigente. */
export function repintarFicha(): void {
  if (!fichaEl?.isConnected) return;
  const p = estadoSolicitado?.();
  const a = p?.asentamientos[0];
  const edificio = a && edificioElegidoEn(a);
  if (!p || !a || !edificio) { seleccion = null; fichaEl.hidden = true; return; }
  fichaEl.hidden = false;
  pintar(fichaEl, htmlFicha(p, a, edificio, escaparFicha), () => {
    fichaEl!.querySelector('[data-ficha-cerrar]')?.addEventListener('click', () => { seleccion = null; alCambiar(); });
    fichaEl!.querySelectorAll('[data-ficha-detalle]').forEach((b) => b.addEventListener('click', () => alAbrirDetalle()));
    cablearOrdenesDeEdificio(alEjecutar, fichaEl!, p, a, edificio);
  }, 'ficha-edificio');
}

/** Lanza una orden del edificio. El rechazo sale flotando arriba al centro (`.aviso-global`), no al pie de la ficha, donde se perdía.
 * El botón se queda «en marcha» hasta la respuesta, para que el clic se note al momento. */
async function lanzar(ejecutar: Ejecutar, tipo: string, params: object, boton: HTMLElement): Promise<void> {
  boton.classList.add('pendiente');
  boton.setAttribute('aria-busy', 'true');
  try {
    const mensaje = await ejecutar(tipo, params);
    if (mensaje) mostrarAviso(mensaje, true);
  } finally {
    boton.classList.remove('pendiente');
    boton.removeAttribute('aria-busy');
  }
}

/** Cablea las órdenes de la ficha del edificio (mejorar, comprar el buey, quitar de la cola y cancelar la obra). */
function cablearOrdenesDeEdificio(ejecutar: Ejecutar, cuerpo: HTMLElement, p: ProyeccionJugador, a: Asentamiento, edificio: Edificio): void {
  const base = { asentamientoId: a.id, cargo: cargoDe(a, p.heroeId), edificioId: edificio.id };
  cuerpo.querySelector<HTMLElement>('[data-ficha-mejorar]')?.addEventListener('click', (ev) => void lanzar(ejecutar, 'mejorarEdificioAhora', base, ev.currentTarget as HTMLElement));
  cuerpo.querySelector<HTMLElement>('[data-ficha-buey]')?.addEventListener('click', (ev) => void lanzar(ejecutar, 'asignarBuey', base, ev.currentTarget as HTMLElement));
  cuerpo.querySelector<HTMLElement>('[data-ficha-quitar]')?.addEventListener('click', (ev) => void lanzar(ejecutar, 'quitarDeCola', base, ev.currentTarget as HTMLElement));
  cuerpo.querySelector<HTMLElement>('[data-ficha-cancelar-obra]')?.addEventListener('click', (ev) => {
    const boton = ev.currentTarget as HTMLElement;
    void confirmarCancelarObra(edificio).then((ok) => { if (ok) void lanzar(ejecutar, 'cancelarConstruccion', base, boton); });
  });
}

/** Cablea el cambio de receta de la ventana del detalle del edificio. */
export function cablearDetalleEdificio(c: ContextoPlaza, edificio: Edificio): void {
  const { proyeccion: p, asentamiento: a, cuerpo } = c;
  const base = { asentamientoId: a.id, cargo: cargoDe(a, p.heroeId), edificioId: edificio.id };
  // `insumo` lleva el recurso que PRODUCE la receta elegida (no el que consume)
  cuerpo.querySelectorAll<HTMLElement>('[data-ficha-receta]').forEach((b) => b.addEventListener('click', (ev) => void lanzar(c.ejecutar, 'elegirReceta', { ...base, insumo: b.dataset.fichaReceta }, ev.currentTarget as HTMLElement)));
}

/** La confirmación de cancelar una obra o una mejora en curso: no se devuelve nada (también la usa «Obras» del panel izquierdo). */
export function confirmarCancelarObra(edificio: Edificio): Promise<boolean> {
  const nombre = nombreDe(edificio.tipo);
  return edificio.mejora
    ? confirmar(`${nombre} se queda en su nivel y no se devuelve nada de lo pagado. La siguiente obra de la cola empieza ya.`, { titulo: '¿Cancelar la mejora?', aceptar: 'Cancelar la mejora', cancelar: 'Seguir', peligro: true })
    : confirmar(`${nombre} desaparece con su sitio y no se devuelve nada de lo pagado. La siguiente obra de la cola empieza ya.`, { titulo: '¿Cancelar la obra?', aceptar: 'Cancelar la obra', cancelar: 'Seguir', peligro: true });
}

/** Cablea, una vez al montar la plaza, el clic sobre el lienzo, la ficha flotante y el clic en las filas de la lista de edificios. */
export function cablearVistaCiudad(
  contenedor: HTMLElement,
  o: { proyeccion: () => ProyeccionJugador | undefined; escapar: Escapar; redibujar: () => void; repintarLista: () => void; enfocar?: (id: string) => void; abrirDetalle: () => void; ejecutar: Ejecutar }
): void {
  const canvas = contenedor.querySelector<HTMLCanvasElement>('#mapa');
  const mapa = contenedor.querySelector<HTMLElement>('.asent-mapa');
  if (!canvas || !mapa) return;
  seleccion = null;
  estadoSolicitado = o.proyeccion;
  escaparFicha = o.escapar;
  fichaEl = document.createElement('aside');
  fichaEl.className = 'asent-ficha';
  fichaEl.hidden = true;
  // en la plaza, al borde derecho (`.asent-der`, desde la 0.97.0); en las demás pantallas, en la columna izquierda
  (contenedor.querySelector('.asent-der') ?? contenedor.querySelector('.asent-izq') ?? mapa).appendChild(fichaEl);
  alCambiar = () => { o.redibujar(); o.repintarLista(); repintarFicha(); };
  alElegirDeLista = o.enfocar ?? (() => undefined);
  alAbrirDetalle = o.abrirDetalle;
  alEjecutar = o.ejecutar;

  canvas.addEventListener('click', (evento) => {
    // de minimapa (bajo la vista 3D), el clic lleva la cámara y no elige
    if (canvas.closest('.asent-minimapa')) return;
    const p = o.proyeccion();
    const a = p?.asentamientos[0];
    if (!p || !a) return;
    const e = edificioBajoCursor(canvas, evento, a, p.trazadoPorAsentamiento?.[a.id]);
    seleccion = e ? { id: e.id, tipo: e.tipo } : null;
    alCambiar();
  });
  canvas.style.cursor = 'pointer';
  contenedor.querySelector('.asent-edificios')?.addEventListener('click', (ev) => {
    const objetivo = ev.target as HTMLElement;
    if (objetivo.closest('button')) return;
    const fila = objetivo.closest<HTMLElement>('[data-fila-tipo]');
    if (fila?.dataset.filaTipo) elegirTipo(fila.dataset.filaTipo);
  });
}

// ---------------------------------------------------------------- Subpestaña «Recetas» (alternarReceta)

interface RecetaAgregada {
  produce: string;
  talleres: Map<string, number>;
  porMinuto: number;
  insumos: Record<string, number>;
  tecnologia?: string;
  edificioReq?: { tipo: string; nivel: number };
}

/** Las recetas que fabrican los talleres activos de la plaza, una por recurso producido (la pausa es por recurso y vale para todos los talleres).
 * La bodega y la prensa cuentan solo su receta activa, y nada si está parada (motor b55e90f). */
function recetasDe(a: Asentamiento, alCargar: () => void): RecetaAgregada[] {
  const porRecurso = new Map<string, RecetaAgregada>();
  for (const ed of internosDe(a)) {
    if (ed.estado !== 'activo' || ed.recetaParada) continue;
    const activo = recetaActiva(ed, alCargar);
    for (const r of nivelesDeEdificio(ed.tipo, alCargar)?.[String(ed.nivelInterno ?? 1)]?.recetas ?? []) {
      if (activo && r.produce !== activo) continue;
      const ag = porRecurso.get(r.produce) ?? { produce: r.produce, talleres: new Map(), porMinuto: 0, insumos: r.consumePorUnidad, tecnologia: r.requiereTecnologia, edificioReq: r.requiereEdificio };
      ag.talleres.set(ed.tipo, (ag.talleres.get(ed.tipo) ?? 0) + 1);
      ag.porMinuto += r.produccionBase * factorDeBuey(ed, alCargar);
      porRecurso.set(r.produce, ag);
    }
  }
  // Una receta parada cuyo taller ya no está sigue en la lista de pausadas: se deja a la vista para poder reanudarla.
  for (const r of a.recetasPausadas ?? []) if (!porRecurso.has(r)) porRecurso.set(r, { produce: r, talleres: new Map(), porMinuto: 0, insumos: {} });
  return [...porRecurso.values()].sort((x, y) => (RECURSO_NOMBRE[x.produce] ?? x.produce).localeCompare(RECURSO_NOMBRE[y.produce] ?? y.produce));
}

/** Las recetas de los talleres, una fila por producto: la cadena insumos ➜ producto, los talleres que la hacen y el interruptor ▶ / ⏸. */
export function htmlRecetas(c: ContextoPlaza): string {
  const e = c.escapar;
  const pausadas = new Set(c.asentamiento.recetasPausadas ?? []);
  const adoptadas = adoptadasDe(c.proyeccion);
  // Con un taller de una receta, las filas van agrupadas por taller (una cabecera por tipo, con cuántos hay)
  const tallerDe = (r: RecetaAgregada): string => [...r.talleres.keys()][0] ?? '';
  const cuantos = (t: string): number => internosDe(c.asentamiento).filter((x) => x.tipo === t && x.estado === 'activo').length;
  let previo = '';
  const filas = recetasDe(c.asentamiento, c.refrescar).sort((x, y) => nombreDe(tallerDe(x)).localeCompare(nombreDe(tallerDe(y)), 'es')).map((r) => {
    const t = tallerDe(r);
    const cab = t !== previo ? `<div class="taller-grupo-cab">${iconoEdificio(t, 16)}<span>${e(nombreDe(t))}</span><small>${cuantos(t)}</small></div>` : '';
    previo = t;
    const parada = pausadas.has(r.produce);
    const falta = adoptadas && r.tecnologia && !adoptadas.includes(r.tecnologia) ? r.tecnologia : '';
    // la receta que pide otro edificio activo de cierto nivel (`requiereEdificio`, motor ebfc4354): hoy, el Arma de Hierro de Calidad, una Fundición de nivel 3
    const req = r.edificioReq;
    const sinEdificio = req && !(c.asentamiento.edificios ?? []).some((x) => x.tipo === req.tipo && x.estado === 'activo' && (x.nivelInterno ?? 1) >= req.nivel) ? `${nombreDe(req.tipo)} de nivel ${req.nivel}` : '';
    const nombre = RECURSO_NOMBRE[r.produce] ?? r.produce;
    const insumos = Object.entries(r.insumos).map(([x, n]) => `<span class="prod-insumo" title="${e(`${fmt(n)} ${RECURSO_NOMBRE[x] ?? x} por unidad`)}">${RECURSO_ICONO[x] ?? '📦'}<small>${fmt(n)}</small></span>`).join('');
    const talleres = [...r.talleres].map(([t, n]) => `<span class="prod-taller" title="${e(nombreDe(t))}">${iconoEdificio(t, 16)}${n > 1 ? `<small>×${n}</small>` : ''}</span>`).join('');
    // el molino y el horno los trabajan pesants; los demás talleres, artesanos
    const dePesants = [...r.talleres.keys()].every((t) => t === 'molino' || t === 'horno');
    const rinde = chipRinde(dePesants ? c.asentamiento.manoDeObra?.ratioPesants : c.asentamiento.manoDeObra?.ratioArtesanos, dePesants ? 'pesants' : 'artesanos');
    const estado = falta || sinEdificio ? 'bloqueada' : parada ? 'parada' : 'marcha';
    const titulo = `${nombre}: ${falta ? `bloqueada, requiere la tecnología «${falta}»` : sinEdificio ? `bloqueada, le falta una ${sinEdificio} en la plaza` : parada ? 'parada' : 'en marcha'}${r.porMinuto ? ` · hasta ${fmt(r.porMinuto)}/min con la mano de obra completa` : ''}${Object.keys(r.insumos).length ? ` · por unidad: ${Object.entries(r.insumos).map(([x, n]) => `${fmt(n)} ${RECURSO_NOMBRE[x] ?? x}`).join(', ')}` : ''}`;
    const interruptor = c.cargo
      ? `<button class="prod-interruptor${parada ? '' : ' encendido'}" type="button" data-receta="${e(r.produce)}" data-pausar="${parada ? '0' : '1'}" title="${parada ? 'Reanudar' : 'Parar'} en todos los talleres" aria-label="${parada ? 'Reanudar' : 'Parar'} ${e(nombre)}">${parada ? '▶' : '<span class="prod-pausa">❚❚</span>'}</button>`
      : `<span class="prod-estado" aria-hidden="true">${falta || sinEdificio ? '🔒' : parada ? '⏸' : '▶'}</span>`;
    return `${cab}<div class="prod-receta ${estado}" title="${e(titulo)}">
      <span class="prod-cadena">${insumos || '<span class="prod-insumo vacio">·</span>'}<span class="prod-flecha">➜</span><span class="prod-producto">${RECURSO_ICONO[r.produce] ?? '📦'}</span></span>
      <span class="prod-receta-cuerpo"><strong>${e(nombre)}</strong><span class="prod-receta-pie">${talleres}${r.porMinuto ? `<small>${fmt(r.porMinuto)}/min</small>` : ''}${r.talleres.size ? rinde : ''}${falta ? '<small class="falta">🔒 tecnología</small>' : sinEdificio ? `<small class="falta">🔒 ${e(sinEdificio)}</small>` : ''}</span></span>
      ${interruptor}
    </div>`;
  }).join('');
  return `<div class="obra-titulo"><span class="faction-kicker">Talleres</span>${ayuda('plaza:recetas', 'Cada fila: lo que gasta por unidad ➜ lo que fabrica, con los talleres que la hacen y su ritmo con la mano de obra completa. ⏸ la para en todos los talleres de la plaza; ▶ la reanuda. Con candado: falta la tecnología, o el edificio que pide esa receta. Solo el Gobernador o el Maestro de Obras las paran o reanudan.')}</div>
    <div class="prod-recetas">${filas || '<p class="mapa-lista-vacia">Ningún taller activo con recetas.</p>'}</div>`;
}

function cablearRecetas(c: ContextoPlaza): void {
  c.cuerpo.querySelectorAll<HTMLButtonElement>('[data-receta]').forEach((b) => b.addEventListener('click', async () => {
    const mensaje = await c.ejecutar('alternarReceta', { asentamientoId: c.asentamiento.id, recurso: b.dataset.receta, pausada: b.dataset.pausar === '1' });
    if (mensaje) mostrarAviso(mensaje, true);
  }));
}

/** Lo que fija el catálogo para un extractor o granja: la producción base (`produccionBase<Recurso>`, en la raíz o en el nivel) y los trabajadores. */
interface FichaCatalogo { trabajadoresRequeridos?: number; niveles?: Record<string, Record<string, unknown>>; [clave: string]: unknown }

/** Qué produce un tipo de edificio sin receta y cuánto de base: `produccionBaseTrigo` → trigo. */
function produccionBase(tipo: string, nivel: number, alCargar: () => void): { recurso: string; base: number; trabajadores: number } | null {
  const cat = bloqueDeDatos<Record<string, FichaCatalogo>>('EDIFICIO_CATALOGO', alCargar)?.[tipo];
  if (!cat) return null;
  const delNivel = cat.niveles?.[String(nivel)] ?? {};
  for (const fuente of [delNivel, cat as Record<string, unknown>]) {
    const clave = Object.keys(fuente).find((k) => k.startsWith('produccionBase') && typeof fuente[k] === 'number');
    if (!clave) continue;
    const r = clave.slice('produccionBase'.length);
    const recurso = r.charAt(0).toLowerCase() + r.slice(1);
    const trabajadores = Number(delNivel.trabajadoresRequeridos ?? cat.trabajadoresRequeridos ?? 0);
    return { recurso, base: Number(fuente[clave]), trabajadores };
  }
  return null;
}

/** Los extractores y granjas activos, por tipo: el total de su base del catálogo y su mano de obra (lo que reduce su rendimiento). */
function extractoresDe(a: Asentamiento, alCargar: () => void): Map<string, { recurso: string; base: number; trabajadores: number; edificios: Edificio[] }> {
  const porTipo = new Map<string, { recurso: string; base: number; trabajadores: number; edificios: Edificio[] }>();
  for (const ed of a.edificios ?? []) {
    if (ed.estado !== 'activo') continue;
    const p = produccionBase(ed.tipo, ed.nivelInterno ?? 1, alCargar);
    if (!p) continue;
    const g = porTipo.get(ed.tipo) ?? { recurso: p.recurso, base: 0, trabajadores: 0, edificios: [] };
    g.base += p.base;
    g.trabajadores += p.trabajadores;
    g.edificios.push(ed);
    porTipo.set(ed.tipo, g);
  }
  return porTipo;
}

/** Los recursos que se mueven o que hay, en el orden de la paleta (los básicos primero). */
export function recursosDelAlmacen(a: Asentamiento): [string, Existencia][] {
  const orden = Object.keys(RECURSO_ICONO);
  const pos = (r: string): number => { const i = orden.indexOf(r); return i < 0 ? orden.length : i; };
  return Object.entries(a.almacen ?? {})
    .filter(([, x]) => x.cantidad >= 1 || (x.porMinuto ?? 0) !== 0 || (x.produccion ?? x.producido ?? 0) !== 0 || (x.consumido ?? 0) !== 0)
    .sort(([r1], [r2]) => pos(r1) - pos(r2) || r1.localeCompare(r2));
}

/** Una ficha del almacén: icono, neto por minuto con flecha y color, lo que hay frente a lo que cabe, lo que entra frente a lo que sale y cuándo
 * se llena o se acaba. */
export function fichaRecurso(r: string, x: Existencia, e: Escapar, tesoro?: { protegido: number; sinSaqueoHasta?: number }): string {
  const { produce: p, consume: c, neto: n, lleno } = flujosDe(x);
  const fraccion = x.capacidad > 0 ? Math.min(1, x.cantidad / x.capacidad) : 0;
  const minutos = n > 0 && x.capacidad > 0 && !lleno ? (x.capacidad - x.cantidad) / n : n < 0 && x.cantidad > 0 ? x.cantidad / -n : null;
  // las cifras van en el tooltip con ficha (0.192.0: para qué sirve, de dónde sale y qué lo multiplica); con el teclado también se abre
  const titulo = textoDeExistencias(r, x);
  const flujo = p + c > 0 ? `<span class="prod-flujo" aria-hidden="true"><i class="entra" style="width:${((p / (p + c)) * 100).toFixed(1)}%"></i><i class="sale"></i></span>` : '<span class="prod-flujo quieto" aria-hidden="true"></span>';
  const aviso = lleno ? '<span class="prod-ficha-aviso lleno">LLENO</span>' : minutos !== null && n < 0 && minutos < 60 ? `<span class="prod-ficha-aviso baja">⏳${e(textoEnTiempoReal(minutos * 60_000).replace(/ (min|h|s|d)$/, (_, u: string) => (u === 'min' ? 'm' : u)))}</span>` : '';
  // El oro de una plaza con Tesoro enseña lo que está a salvo del saqueo (y, tras un saqueo, cuánto falta para que se pueda volver a saquear)
  const conTesoro = r === 'oro' && tesoro && tesoro.protegido > 0;
  const aSalvo = conTesoro ? Math.min(x.cantidad, tesoro.protegido) : 0;
  const tesoroHtml = conTesoro ? `<span class="prod-ficha-tesoro"><span title="El Tesoro protege ${miles(tesoro.protegido)} de oro: eso no se puede saquear">🔒 ${miles(aSalvo)} a salvo</span>${tesoro.sinSaqueoHasta && tesoro.sinSaqueoHasta > ahora() ? `<span class="tregua" title="Tras el último saqueo, el Tesoro no se puede volver a saquear hasta entonces">🛡 sin saqueo ${e(textoEnTiempoReal(tesoro.sinSaqueoHasta - ahora()))}</span>` : ''}</span>` : '';
  const protegidoBarra = conTesoro && x.capacidad > 0 ? `<b class="prod-stock-salvo" style="width:${((Math.min(tesoro.protegido, x.capacidad) / x.capacidad) * 100).toFixed(1)}%"></b>` : '';
  return `<div class="prod-ficha${conTesoro ? ' con-tesoro' : ''}${RECURSOS_RAROS.has(r) ? ' raro' : ''}${lleno ? ' lleno' : ''}${n < 0 ? ' baja' : n > 0 ? ' sube' : ''}"${atributoTip('recurso', r, e)} tabindex="0" role="group" aria-label="${e(titulo)}">
    <span class="prod-ficha-icono">${RECURSO_ICONO[r] ?? '📦'}</span>
    <span class="prod-ficha-neto ${signo(n)}">${n > 0 ? '▲' : n < 0 ? '▼' : '■'}&nbsp;${n > 0 ? '+' : ''}${fmt(n)}</span>
    <span class="prod-ficha-cifra">${Math.floor(x.cantidad)}${aviso || `<small>/${Math.floor(x.capacidad)}</small>`}</span>
    <span class="prod-stock" aria-hidden="true"><i style="width:${(fraccion * 100).toFixed(1)}%"></i>${protegidoBarra}</span>
    ${flujo}${tesoroHtml}
  </div>`;
}

/** Un medidor de mano de obra: los que hay frente a los que piden sus edificios y a cuánto rinden por ello (`manoDeObra` del motor). */
function medidorDeObra(icono: string, etiqueta: string, hay: number, piden: number, ratio: number, titulo: string, e: Escapar): string {
  const pct = Math.floor(ratio * 100);
  const estado = `hay ${miles(hay)} de ${miles(piden)} que piden · rinden al ${pct} %`;
  return medidor(icono, etiqueta, pct, { bien: estado, medio: estado, mal: estado }, titulo, e);
}

/** La producción de la plaza: la mano de obra en dos medidores (pesants y artesanos), el almacén en fichas y los extractores como cadena
 * edificio ➜ recurso. El motor no publica lo que rinde cada edificio: en el extractor va la base del catálogo y el neto real va en la ficha de su recurso. */
export function htmlExtraccion(c: ContextoPlaza): string {
  const e = c.escapar;
  const a = c.asentamiento;
  const porTipo = extractoresDe(a, c.refrescar);
  const m = a.manoDeObra;
  // cada medidor, solo si sus edificios piden alguno: sin talleres no hay artesanos que mirar
  const obra = m && (m.requeridosPesants > 0 || m.requeridosArtesanos > 0) ? `<div class="prod-mano-obra">
      ${m.requeridosPesants > 0 ? `<div>${medidorDeObra('👷', 'Pesants', a.poblacion?.pesants ?? 0, m.requeridosPesants, m.ratioPesants, 'Los pesants trabajan extractores, granjas, leñeras, molino, horno y tus pueblos; con menos de los que piden, todos rinden a ese tanto por ciento.', e)}
        ${m.requeridosPueblos > 0 ? `<small class="prod-mano-obra-pueblos">de ellos ${miles(m.requeridosPueblos)} para tus pueblos</small>` : ''}</div>` : ''}
      ${m.requeridosArtesanos > 0 ? medidorDeObra('🔨', 'Artesanos', a.poblacion?.artesanos ?? 0, m.requeridosArtesanos, m.ratioArtesanos, 'Los artesanos trabajan los talleres; con menos de los que piden, todos rinden a ese tanto por ciento.', e) : ''}
    </div>` : '';
  const recursos = recursosDelAlmacen(a);
  fijarPlazaDelTip(a);
  const tesoro = a.oroProtegido ? { protegido: a.oroProtegido, sinSaqueoHasta: a.tesoroSinSaqueoHastaMs } : undefined;
  const fichas = recursos.length ? `<div class="prod-fichas">${recursos.map(([r, x]) => fichaRecurso(r, x, e, tesoro)).join('')}</div>` : '<p class="mapa-lista-vacia">El almacén está vacío.</p>';
  const extractores = [...porTipo.entries()].sort(([x], [y]) => nombreDe(x).localeCompare(nombreDe(y))).map(([tipo, g]) => {
    const parados = g.edificios.filter((x) => x.pausadoPorAlmacenLleno).length;
    const danados = g.edificios.filter((x) => x.danado).length;
    const multiplica = tipo === 'granja' ? ' Ya cuenta la fertilidad de la zona.' : tipo === 'lenera' ? ' Ya cuenta la densidad del bosque de cada parcela.' : '';
    // lo que daría con todos los pesants: el del motor, con la densidad de cada parcela y la fertilidad de la zona (0.251.2); sin él, la base del catálogo
    const conTodos = a.extraccionConTodos?.[g.recurso] ?? g.base;
    const titulo = `${nombreDe(tipo)}${g.edificios.length > 1 ? ` ×${g.edificios.length}` : ''} ➜ ${RECURSO_NOMBRE[g.recurso] ?? g.recurso}: hasta ${fmt(conTodos)}/min con la mano de obra completa (${g.trabajadores} trabajadores).${multiplica}${parados ? ` ${parados} parado(s): almacén lleno.` : ''}${danados ? ` ${danados} dañado(s).` : ''}`;
    return `<div class="prod-extractor${parados ? ' parado' : ''}" title="${e(titulo)}">
      <span class="prod-cadena"><span class="prod-taller">${iconoEdificio(tipo, 24)}${g.edificios.length > 1 ? `<small>×${g.edificios.length}</small>` : ''}</span><span class="prod-flecha">➜</span><span class="prod-producto">${RECURSO_ICONO[g.recurso] ?? '📦'}</span></span>
      ${barraDeRitmo(conTodos, m?.ratioPesants)}
      ${parados ? `<span class="obra-insignia parado">⏸${parados > 1 ? parados : ''}</span>` : ''}${danados ? `<span class="obra-insignia danado">⚠${danados > 1 ? danados : ''}</span>` : ''}
    </div>`;
  }).join('');
  return `<div class="obra-titulo"><span class="faction-kicker">Almacén</span><small>por minuto</small>${ayuda('plaza:produccion', 'Cada ficha: el neto del último minuto (▲ sube, ▼ baja), lo que hay frente a lo que cabe y, en la tira de abajo, lo que entra (verde) frente a lo que sale (rojo). Entra lo de edificios, pueblos y recaudación; sale la comida de la población y la guarnición, los insumos de los talleres y el mantenimiento. Órdenes, comercio, botín y caravanas no cuentan. LLENO: lo que se produce de más se pierde, y la flecha da el balance de lo que rinden los edificios menos lo que se consume. Pasa el ratón para las cifras.')}</div>
    ${fichas}
    <div class="obra-titulo"><span class="faction-kicker">Extracción</span></div>
    ${obra}
    <div class="prod-extractores">${extractores || '<p class="mapa-lista-vacia">Sin extractores ni granjas activos.</p>'}</div>`;
}

/** Clase de color de una cifra: verde si suma, rojo si resta, gris si es cero. */
const signo = (n: number): string => (n > 0 ? 'cifra-pos' : n < 0 ? 'cifra-neg' : 'cifra-cero');

export function cablearProduccionYRecetas(c: ContextoPlaza): void {
  cablearRecetas(c);
  cablearPlegables(c.cuerpo);
}

export const SUBPESTANA_INFORMACION: SubpestanaPlaza = { id: 'informacion', etiqueta: 'Información', html: () => renderPestanaInformacion() };
