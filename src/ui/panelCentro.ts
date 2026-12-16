// CENTRO URBANO de la plaza con aire de juego de estrategia (petición de Víctor, 2026-11-02, después de la de Edificios): la subida de nivel (encima
// de las subpestañas; desde la 0.97.0, su propia ventana, que se abre desde el medallón del blasón), la población por clases (para la barra de
// abajo de la plaza), el interruptor de auto-construcción y los Cargos (una silla por cargo, con su emblema). Lo que se pinta sale de la proyección y de `GET /v1/datos` (`NIVEL_ASENTAMIENTO`, `ASCENSO_ASENTAMIENTO`,
// `EDIFICIO_CATALOGO`): el motor no proyecta la evaluación de la subida, así que se calcula aquí con sus mismos requisitos; el cupo de la Facción
// lo comprueba él al pedirla. La solvencia ya no bloquea (motor 906fb24, cliente 0.199.0): llega como aviso en `insolvenciaAscenso` y se enseña
// debajo de la tarjeta, sin tocar el botón. Los rechazos salen flotando (`mostrarAviso`).
import type { ProyeccionJugador } from '../apiCliente';
import { bloqueDeDatos } from '../apiCliente';
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento } from '../tiposDominio';
import { ayuda } from './ayuda';
import { mostrar as mostrarAviso } from './avisos';
import type { ContextoPlaza } from './ganchos';
import { iconoEdificio } from './iconosEdificio';
import { ahora, barraAvance, cuentaAtras, duracion, marcasNivel, medallonNivel, miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { CARGO_EMBLEMA, htmlResidentesPlaza } from './participacion';
import { reglas as reglasDeOrden } from './ordenPublico';
import { esAldea } from './pueblos';
import { barraBronce, htmlSello } from './ventanaNivel';

type Escapar = (valor: string) => string;

interface RequisitoNivel { poblacion?: number; pesants?: number; artesanos?: number; edificios?: string[]; edificiosMinimo?: number; aldeasAgricolas?: number; pueblosActivos?: number; nivelInternoMinimo?: Record<string, number>; recintoCompletoNivelMinimo?: number; edificiosConNivel?: Record<string, number> }
interface NivelAsentamiento { nivelMaximo?: number; requisitos?: Record<string, RequisitoNivel>; techoPoblacion?: Record<string, number> }
interface AscensoAsentamiento { porNivelObjetivo?: Record<string, { costo: Record<string, number>; obraMinutos: number }> }
type DefEdificio = { capacidadPesants?: number; capacidadArtesanos?: number; niveles?: Record<string, { capacidadNobles?: number }> };

const nombreEdificio = (t: string): string => EDIFICIO_NOMBRE[t] ?? t;

// ---------------------------------------------------------------- subida de nivel

/** Un requisito del nivel siguiente: cumplido, no cumplido o `null` (lo comprueba el servidor al pedirla). */
interface Requisito { ok: boolean | null; icono: string; texto: string; barra?: [number, number]; extra?: string; nota?: string }

/** Los requisitos del nivel `objetivo`, como el motor (`NIVEL_ASENTAMIENTO` y `ASCENSO_ASENTAMIENTO`). */
function requisitosDeNivel(p: ProyeccionJugador, a: Asentamiento, objetivo: number, r: RequisitoNivel, coste: Record<string, number>, esc: Escapar): Requisito[] {
  const pob = a.poblacion ?? { pesants: 0, artesanos: 0, nobleza: 0 };
  // como el motor: habitantes enteros por clase, y luego la suma
  const total = Math.floor(pob.pesants) + Math.floor(pob.artesanos) + Math.floor(pob.nobleza);
  const activoA = (tipo: string, nivel = 1): boolean => a.edificios.some((x) => x.tipo === tipo && x.estado === 'activo' && (x.nivelInterno ?? 1) >= nivel);
  const pedidos = r.edificios ?? [];
  const hechos = pedidos.filter((t) => activoA(t, r.nivelInternoMinimo?.[t] ?? 1));
  const minimo = r.edificiosMinimo ?? pedidos.length;
  const deLaPlaza = (p.pueblos ?? []).filter((x) => x.propio && x.madreId === a.id);
  const aldeas = deLaPlaza.filter(esAldea).length;
  const hay = (k: string): number => Math.floor(a.almacen?.[k]?.cantidad ?? 0);
  const faltan = Object.entries(coste).filter(([k, n]) => hay(k) < n);
  // una carta por edificio pedido: su icono, su nombre y ✓ si está en marcha o ✗ si no
  const cartas = (tipos: string[], hecho: (t: string) => boolean): string => `<span class="vn-cartas">${tipos.map((t) => `<span class="vn-carta ${hecho(t) ? 'hecho' : 'falta'}">${iconoEdificio(t, 26)}<small>${esc(nombreEdificio(t))}</small><i aria-hidden="true">${hecho(t) ? '✓' : '✗'}</i></span>`).join('')}</span>`;
  // lo que hay frente a lo que pide cada recurso, en rojo el que falta
  const fichas = Object.entries(coste).map(([k, n]) => `<span class="vn-ficha${hay(k) < n ? ' falta' : ''}" title="${esc(RECURSO_NOMBRE[k] ?? k)}">${RECURSO_ICONO[k] ?? '📦'} ${miles(Math.min(hay(k), n))}<small>/${miles(n)}</small></span>`).join('');
  return [
    // el nivel 2 pide la población entera (pesants, artesanos y nobleza); los demás, cada clase por su lado
    ...((r.poblacion ?? 0) > 0 ? [{ ok: total >= r.poblacion!, icono: '👥', texto: 'Población', barra: [total, r.poblacion!] as [number, number], nota: `${miles(Math.floor(pob.pesants))} pesants · ${miles(Math.floor(pob.artesanos))} artesanos · ${miles(Math.floor(pob.nobleza))} nobles` }] : []),
    ...((r.pesants ?? 0) > 0 ? [{ ok: Math.floor(pob.pesants) >= r.pesants!, icono: '🌾', texto: 'Pesants', barra: [Math.floor(pob.pesants), r.pesants!] as [number, number] }] : []),
    ...((r.artesanos ?? 0) > 0 ? [{ ok: Math.floor(pob.artesanos) >= r.artesanos!, icono: '⚒️', texto: 'Artesanos', barra: [Math.floor(pob.artesanos), r.artesanos!] as [number, number] }] : []),
    ...(pedidos.length ? [{
      ok: hechos.length >= minimo, icono: '🏛️',
      texto: `${minimo === pedidos.length ? 'Edificios en marcha' : `${minimo} de estos edificios`} (${hechos.length}/${minimo})`,
      extra: cartas(pedidos, (t) => hechos.includes(t)),
    }] : []),
    // Un edificio activo de ese tipo a ese nivel o más (el nivel 2 pidió una Granja a nivel 2 hasta el motor 3d05872; hoy ninguno lo usa).
    ...Object.entries(r.edificiosConNivel ?? {}).map(([tipo, nivel]) => {
      const mejor = Math.max(0, ...a.edificios.filter((x) => x.tipo === tipo && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));
      return { ok: mejor >= nivel, icono: iconoEdificio(tipo, 18), texto: `${nombreEdificio(tipo)} a nivel ${nivel}`, extra: marcasNivel(Math.min(mejor, nivel), nivel) };
    }),
    ...((r.aldeasAgricolas ?? 0) > 0 ? [{ ok: aldeas >= r.aldeasAgricolas!, icono: '🌾', texto: 'Una aldea agrícola activa (pestaña Territorio)' }] : []),
    // desde el 2026-10-31 vale cualquier pueblo activo, aldea o extractor (`pueblosActivos`)
    ...((r.pueblosActivos ?? 0) > 0 ? [{ ok: deLaPlaza.length >= r.pueblosActivos!, icono: '🏘️', texto: `${r.pueblosActivos === 1 ? 'Un pueblo activo' : `${r.pueblosActivos} pueblos activos`}, aldea o extractor (pestaña Territorio)`, barra: [deLaPlaza.length, r.pueblosActivos!] as [number, number] }] : []),
    ...(r.recintoCompletoNivelMinimo ? [{ ok: null, icono: '🧱', texto: `Un recinto de muralla completo de nivel ${r.recintoCompletoNivelMinimo} o más`, nota: 'lo comprueba el servidor' }] : []),
    ...filaDeCesta(a, objetivo, esc),
    { ok: faltan.length === 0, icono: '📦', texto: 'En el almacén', extra: `<span class="vn-fichas">${fichas || 'sin coste'}</span>` },
  ];
}

/**
 * La cesta que pide subir (`ORDEN_PUBLICO.cesta`, Orden_Publico §2.1: los bienes de cada nivel hasta el objetivo, sumados): cada bien con lo que se comió el último
 * minuto. El motor rechaza con `ascenso.sin_cesta` si alguno no está entero. Sin el bloque, o sin `a.cesta` (aún no ha llegado), no se sabe: sin fila o «lo comprueba
 * el servidor». Si la cesta resta orden (factor `cesta`), un botón lleva al Orden.
 */
function filaDeCesta(a: Asentamiento, objetivo: number, esc: Escapar): Requisito[] {
  const bienes = (reglasDeOrden()?.cesta ?? []).filter((t) => t.nivel <= objetivo).flatMap((t) => t.bienes);
  if (!bienes.length) return [];
  const nombre = (b: string): string => RECURSO_NOMBRE[b] ?? b;
  // sin datos de población no se sabe; con población y sin cesta, la gente no comió nada de ella (el motor manda el mapa vacío)
  if (!a.poblacion) return [{ ok: null, icono: '🧺', texto: 'La gente come su cesta', nota: 'lo comprueba el servidor' }];
  const cesta = a.cesta ?? {};
  const cobertura = (b: string): number => cesta[b] ?? 0;
  const sinComer = bienes.filter((b) => cobertura(b) < 1);
  const chips = bienes.map((b) => `<span class="vn-ficha${cobertura(b) < 1 ? ' falta' : ''}" title="${esc(nombre(b))}">${RECURSO_ICONO[b] ?? '📦'} ${esc(nombre(b))} <small>${Math.floor(cobertura(b) * 100)} %</small></span>`).join('');
  const resta = a.ordenPublico?.factores.find((f) => f.id === 'cesta')?.puntos ?? 0;
  const boton = resta < 0 ? `<button class="vn-ir-orden" type="button" data-ir-orden>☀ La cesta resta <b>${String(Math.round(resta * 10) / 10).replace('-', '−').replace('.', ',')}</b> de orden público · Ver el orden ➜</button>` : '';
  return [{
    ok: sinComer.length === 0, icono: '🧺', texto: 'La gente come su cesta', extra: `<span class="vn-fichas">${chips}</span>${boton}`,
    nota: sinComer.length ? `Aún no come entero: ${sinComer.map((b) => nombre(b).toLowerCase()).join(' y ')}. Prodúcelo o cómpralo; se mira lo que comió el último minuto.` : 'La plaza come entera la cesta de este nivel.',
  }];
}

function htmlRequisito(x: Requisito, esc: Escapar): string {
  const barra = x.barra
    ? `<span class="vn-req-medida">${barraBronce(x.barra[1] > 0 ? x.barra[0] / x.barra[1] : 1, x.ok === true)}<small${x.ok ? '' : ' class="falta"'}>${miles(x.barra[0])} / ${miles(x.barra[1])}</small></span>`
    : '';
  return `<li class="vn-placa vn-req">${htmlSello(x.ok)}<span class="vn-req-ic" aria-hidden="true">${x.icono}</span>
    <span class="vn-req-cuerpo"><b>${esc(x.texto)}</b>${barra}${x.extra ?? ''}${x.nota ? `<small>${esc(x.nota)}</small>` : ''}</span></li>`;
}

/** La fila de niveles de arriba: los que ya tiene la plaza llenos, el que sigue resaltado y el resto apagados (`siguiente`: el que se pide o se está subiendo). */
function htmlEscalon(nivel: number, maximo: number, siguiente: number | null): string {
  return `<div class="vn-escalon">${Array.from({ length: maximo }, (_, i) => i + 1).map((n) =>
    `${n > 1 ? `<i${n > nivel ? ' class="apag"' : ''}></i>` : ''}<span${n === siguiente ? ' class="sig"' : ''}>${medallonNivel(n, n <= nivel ? '' : 'apagado')}</span>`).join('')}</div>`;
}

/**
 * La subida de nivel (Doc 4.5): no es automática, la pide el Gobernador, se paga entera del almacén y tarda una obra. La pestaña «Subir de nivel» de la
 * ventana de la plaza: la fila de niveles, una placa con el nivel de ahora y el siguiente, un piloto por requisito (verde cumplido, rojo no) y el botón; debajo,
 * los requisitos con sus barras, el coste y el aviso de solvencia. Durante la obra, su avance.
 */
export function htmlAscensoPlaza(p: ProyeccionJugador, a: Asentamiento, soyGobernador: boolean, esc: Escapar, alCargar?: () => void): string {
  const reqs = bloqueDeDatos<NivelAsentamiento>('NIVEL_ASENTAMIENTO', alCargar);
  const asc = bloqueDeDatos<AscensoAsentamiento>('ASCENSO_ASENTAMIENTO', alCargar);
  if (!reqs || !asc) return '';
  const info = ayuda('plaza:ascenso', 'La subida de nivel no es automática: la pide el Gobernador, se paga entera del almacén y tarda una obra. Si conquistan la plaza durante la obra, se pierde. El servidor comprueba además el cupo de tu Facción. Si lo que llega a la plaza no cubre el mantenimiento del nivel nuevo, lo verás aquí como aviso, pero puedes subir igual.');
  // hasta el nivel máximo, el 5 (motor c82d6ed: ya no hay techo provisional en el 4)
  const techo = reqs.nivelMaximo ?? 5;
  if (a.ascenso) {
    const total = a.ascenso.completaEn - a.ascenso.iniciadoEn;
    const hecho = total > 0 ? Math.max(0, Math.min(1, (ahora() - a.ascenso.iniciadoEn) / total)) : 1;
    return `${htmlEscalon(a.nivel, techo, a.ascenso.nivelObjetivo)}<div class="vn-placa vn-tarjeta en-obra">
      <span class="vn-niveles">${medallonNivel(a.nivel)}<span class="vn-flecha" aria-hidden="true">➜</span>${medallonNivel(a.ascenso.nivelObjetivo, 'en-obra', `Subiendo al nivel ${a.ascenso.nivelObjetivo}`)}</span>
      <span class="vn-info"><strong>Subiendo a nivel ${a.ascenso.nivelObjetivo}${info}</strong>${barraAvance(hecho)}<small class="obra-tiempo">⏳ faltan ${cuentaAtras(a.ascenso.completaEn)}</small></span>
    </div>`;
  }
  const objetivo = a.nivel + 1;
  if (objetivo > techo) {
    return `${htmlEscalon(a.nivel, techo, null)}<div class="vn-placa vn-tarjeta tope"><span class="vn-niveles">${medallonNivel(a.nivel, 'listo')}</span>
      <span class="vn-info"><strong>Nivel más alto de hoy${info}</strong><small>La plaza no puede subir más por ahora.</small></span></div>`;
  }
  const coste = asc.porNivelObjetivo?.[String(objetivo)];
  const lista = requisitosDeNivel(p, a, objetivo, reqs.requisitos?.[String(objetivo)] ?? {}, coste?.costo ?? {}, esc);
  const cumplidos = lista.filter((x) => x.ok !== false).length;
  const faltan = lista.length - cumplidos;
  const puede = faltan === 0;
  const motivo = !soyGobernador ? 'Solo el Gobernador puede pedir la subida.' : puede ? `Subir a nivel ${objetivo}` : 'Aún no cumple todos los requisitos.';
  const pilotos = lista.map((x) => `<i class="${x.ok === null ? 'serv' : x.ok ? 'ok' : 'falta'}" title="${esc(x.texto)}"></i>`).join('');
  const pie = !soyGobernador ? 'solo el Gobernador' : puede ? '' : `falta${faltan === 1 ? '' : 'n'} ${faltan} requisito${faltan === 1 ? '' : 's'}`;
  return `${htmlEscalon(a.nivel, techo, objetivo)}<div class="vn-placa vn-tarjeta${puede ? ' lista' : ''}">
      <span class="vn-niveles">${medallonNivel(a.nivel)}<span class="vn-flecha" aria-hidden="true">➜</span>${medallonNivel(objetivo, puede ? 'listo' : 'apagado', `Nivel ${objetivo}`)}</span>
      <span class="vn-info">
        <strong>Subir a nivel ${objetivo}${info}</strong>
        <span class="vn-pilotos" title="${cumplidos} de ${lista.length} requisitos">${pilotos}<small>${cumplidos}/${lista.length}</small></span>
        <small>${coste ? `⏳ obra de ${duracion(coste.obraMinutos)} · ` : ''}la pide el Gobernador y se paga del almacén</small>
      </span>
      <button id="btn-solicitar-ascenso" class="vn-boton-oro" type="button"${puede && soyGobernador ? '' : ' disabled'} title="${esc(motivo)}" aria-label="${esc(motivo)}">⬆ Subir a nivel ${objetivo}${pie ? `<small>${pie}</small>` : ''}</button>
    </div>
    ${htmlAvisoSolvencia(a, objetivo, esc)}
    <h3 class="vn-h3">Requisitos del nivel ${objetivo}<span class="${puede ? '' : 'falta'}">${cumplidos} de ${lista.length}</span></h3>
    <ul class="vn-reqs">${lista.map((x) => htmlRequisito(x, esc)).join('')}</ul>`;
}

/** El aviso de solvencia (`insolvenciaAscenso`): cada recurso del mantenimiento del nivel `objetivo` que lo que llega por minuto no cubre. No bloquea. */
export function htmlAvisoSolvencia(a: Asentamiento, objetivo: number, esc: Escapar): string {
  const lista = a.insolvenciaAscenso ?? [];
  if (!lista.length) return '';
  const fmt = (n: number): string => (Math.abs(n) >= 10 ? miles(Math.round(n)) : n.toFixed(1).replace('.', ','));
  const filas = lista.map((x) => `<li><span aria-hidden="true">${RECURSO_ICONO[x.recurso] ?? '📦'}</span><b>${esc(RECURSO_NOMBRE[x.recurso] ?? x.recurso)}</b><small>llega ${fmt(x.llega)} y pediría ${fmt(x.pide)} por minuto</small></li>`).join('');
  return `<div class="ascenso-aviso" role="note"><span class="ascenso-aviso-icono" aria-hidden="true">⚠</span><span class="ascenso-aviso-cuerpo">
      <strong>Con lo que llega hoy, el nivel ${objetivo} no se pagaría solo</strong><small>No impide subir, pero el mantenimiento iría a la baja si no cambia.</small>
      <ul class="ascenso-insolvencia">${filas}</ul></span></div>`;
}

/** ¿Se puede pedir ya la subida? (sin obra en marcha, bajo el techo y con todo lo que se comprueba aquí cumplido): el medallón del blasón brilla. */
export function ascensoPosible(p: ProyeccionJugador, a: Asentamiento, alCargar?: () => void): boolean {
  const reqs = bloqueDeDatos<NivelAsentamiento>('NIVEL_ASENTAMIENTO', alCargar);
  const asc = bloqueDeDatos<AscensoAsentamiento>('ASCENSO_ASENTAMIENTO', alCargar);
  if (!reqs || !asc || a.ascenso) return false;
  const objetivo = a.nivel + 1;
  if (objetivo > (reqs.nivelMaximo ?? 5)) return false;
  const coste = asc.porNivelObjetivo?.[String(objetivo)]?.costo ?? {};
  return requisitosDeNivel(p, a, objetivo, reqs.requisitos?.[String(objetivo)] ?? {}, coste, (v) => v).every((x) => x.ok !== false);
}

// ---------------------------------------------------------------- Población y auto-construcción

/** Una clase de la población: cuántos hay, cuántos caben (viviendas o palacio; `null` sin el catálogo) y lo que pide el nivel siguiente. */
/** `vivienda`: vive en Viviendas (pesants y artesanos; la nobleza, en el Palacio). */
export interface ClaseDePoblacion { icono: string; nombre: string; tiene: number; sitio: number | null; meta?: number; vivienda?: true }

/** La población de la plaza para la barra de arriba: el total con el techo del nivel y las clases con su sitio. */
export interface PoblacionDePlaza { total: number; techo?: number; nivelMeta: number; clases: ClaseDePoblacion[] }

/**
 * La población de la plaza (`null` si no llega, como en una plaza ajena): pesants y artesanos caben en las Viviendas activas, la nobleza en el
 * Palacio; el techo y lo que pide el nivel siguiente salen de `NIVEL_ASENTAMIENTO` y el sitio de cada edificio de `EDIFICIO_CATALOGO`.
 */
export function poblacionDePlaza(a: Asentamiento, alCargar?: () => void): PoblacionDePlaza | null {
  if (!a.poblacion) return null;
  const reqs = bloqueDeDatos<NivelAsentamiento>('NIVEL_ASENTAMIENTO', alCargar);
  const cat = bloqueDeDatos<Record<string, DefEdificio>>('EDIFICIO_CATALOGO', alCargar);
  const pob = a.poblacion;
  const viviendas = a.edificios.filter((x) => x.tipo === 'vivienda' && x.estado === 'activo').length;
  const palacio = a.edificios.find((x) => x.tipo === 'palacio' && x.estado === 'activo');
  const meta = reqs?.requisitos?.[String(a.nivel + 1)];
  const clases: ClaseDePoblacion[] = [
    { icono: '🌾', nombre: 'Pesants', tiene: pob.pesants, sitio: cat?.vivienda?.capacidadPesants !== undefined ? viviendas * cat.vivienda.capacidadPesants : null, meta: meta?.pesants || undefined, vivienda: true },
    { icono: '⚒️', nombre: 'Artesanos', tiene: pob.artesanos, sitio: cat?.vivienda?.capacidadArtesanos !== undefined ? viviendas * cat.vivienda.capacidadArtesanos : null, meta: meta?.artesanos || undefined, vivienda: true },
  ];
  if (pob.nobleza > 0 || palacio) clases.push({ icono: '👑', nombre: 'Nobleza', tiene: pob.nobleza, sitio: cat ? (palacio ? cat.palacio?.niveles?.[String(palacio.nivelInterno ?? 1)]?.capacidadNobles ?? 0 : 0) : null });
  return { total: pob.pesants + pob.artesanos + pob.nobleza, techo: reqs?.techoPoblacion?.[String(a.nivel)], nivelMeta: a.nivel + 1, clases };
}

/** El interruptor de auto-construcción (va a la cabeza de la ventana Construcción desde que no hay Resumen; Víctor, 2026-11-02). */
export function htmlAutoConstruccion(a: Asentamiento): string {
  return `<label class="interruptor" title="Con ella encendida, la plaza pone sola en la cola lo que necesita">
      <input type="checkbox" id="chk-autoconstruccion"${a.autoConstruccionPausada ? '' : ' checked'} />
      <span class="interruptor-pista" aria-hidden="true"><i></i></span><span>🔨 Auto-construcción</span><small>${a.autoConstruccionPausada ? 'en pausa' : 'en marcha'}</small>
    </label>`;
}

// ---------------------------------------------------------------- Cargos

/** La silla tocada para nombrar (C, 0.251.1): sobrevive a los repintados del sondeo hasta que se nombra o se vuelve a tocar. */
let marcada: { plaza: string; cargo: string } | null = null;

const CARGOS: { clave: 'gobernadorId' | 'maestroObrasId' | 'tesoreroId' | 'maestroCaravanasId' | 'generalId'; cargo: string; nombre: string; loNombraElRey: boolean }[] = [
  { clave: 'gobernadorId', cargo: 'gobernador', nombre: 'Gobernador', loNombraElRey: true },
  { clave: 'maestroObrasId', cargo: 'maestroObras', nombre: 'Maestro de Obras', loNombraElRey: false },
  { clave: 'tesoreroId', cargo: 'tesorero', nombre: 'Tesorero', loNombraElRey: false },
  { clave: 'maestroCaravanasId', cargo: 'maestroCaravanas', nombre: 'Maestro de Caravanas', loNombraElRey: false },
  { clave: 'generalId', cargo: 'general', nombre: 'General', loNombraElRey: false },
];

/** Las sillas que puede nombrar el jugador: el Rey al Gobernador, el Gobernador al resto. */
function nombrablesPorMi(c: ContextoPlaza): Set<string> {
  const { proyeccion: p, asentamiento: a } = c;
  const soyRey = p.facciones.find((f) => f.id === p.faccionId)?.reyId === p.heroeId;
  const soyGobernador = a.cargos?.gobernadorId === p.heroeId;
  return new Set(CARGOS.filter((x) => (x.loNombraElRey ? soyRey : soyGobernador)).map((x) => x.cargo));
}

/**
 * Gobierno (ventana centrada, 0.251.1, Víctor 2026-12-07, opción C + B de la maqueta): a la izquierda una silla por cargo con su emblema y quien la
 * ocupa; a la derecha los residentes por participación. Quien puede nombrar toca una silla y pulsa «Nombrar aquí» en el residente (C), o arrastra
 * al residente a la silla (B). Solo se ofrece a quien el servidor acepta: ciudadano de la Facción que reside en la plaza, sin marca de mercenario.
 */
export function htmlCargosPlaza(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a, escapar: esc } = c;
  const faccion = p.facciones.find((f) => f.id === p.faccionId);
  const mias = nombrablesPorMi(c);
  const marcado = marcada?.plaza === a.id && mias.has(marcada.cargo) ? marcada.cargo : null;
  const sillas = CARGOS.map(({ clave, cargo, nombre, loNombraElRey }) => {
    const puede = mias.has(cargo);
    const actual = a.cargos?.[clave] ?? null;
    const quien = marcado === cargo ? 'Elige a quién en la lista' : puede ? 'Tócala para nombrar' : `Lo nombra el ${loNombraElRey ? 'Rey' : 'Gobernador'}`;
    const clases = `cargo-silla${actual ? '' : ' vacante'}${actual === p.heroeId ? ' yo' : ''}${puede ? ' elegible' : mias.size ? ' bloqueada' : ''}${marcado === cargo ? ' marcada' : ''}`;
    return `<div class="${clases}" data-cargo="${cargo}"${puede ? ` role="button" tabindex="0" aria-pressed="${marcado === cargo}"` : ''}>
      <span class="cargo-emblema" aria-hidden="true">${CARGO_EMBLEMA[cargo] ?? '•'}</span>
      <span class="cargo-cuerpo"><small>${esc(nombre)}</small><strong class="cargo-titular${actual ? '' : ' vacante'}">${actual ? esc(nombreDeHeroe(p, actual)) : 'Vacante'}</strong><span class="cargo-quien">${quien}</span></span>
    </div>`;
  }).join('');
  const ocupados = CARGOS.filter(({ clave }) => a.cargos?.[clave]).length;
  // Quien puede recibir un cargo aquí (lo mismo que comprueba el servidor).
  const ciudadanos = new Set(faccion?.ciudadanosIds ?? []);
  const residenteAqui = (id: string) => faccion?.miembros?.find((m) => m.heroeId === id)?.residenciaId === a.id;
  const conMarca = (id: string) => Boolean(faccion?.miembros?.some((m) => m.heroeId === id && m.marca));
  const silla = CARGOS.find((x) => x.cargo === marcado);
  const accion = mias.size ? (id: string) => {
    if (conMarca(id)) return { html: '<span class="ranking-sin" title="Un mercenario con marca no recibe cargos">sin cargos</span>', arrastrable: false };
    if (!ciudadanos.has(id) || !residenteAqui(id)) return { html: '', arrastrable: false };
    if (!silla) return { html: '', arrastrable: true };
    const titular = a.cargos?.[silla.clave];
    return {
      arrastrable: true,
      html: titular === id ? '<span class="ranking-sin">ya lo es</span>'
        : `<button class="ranking-nombrar" type="button" data-nombrar="${esc(id)}"${titular ? ` title="Sustituye a ${esc(nombreDeHeroe(p, titular))}"` : ''}>${CARGO_EMBLEMA[silla.cargo] ?? ''} Nombrar aquí</button>`,
    };
  } : undefined;
  return `<div class="gobierno-cols">
    <section>
      <div class="obra-titulo"><span class="faction-kicker">Cargos de ${esc(a.nombre ?? a.id)}</span><span class="obra-chip${ocupados < CARGOS.length ? ' activa' : ''}">${ocupados}/${CARGOS.length}</span></div>
      <div class="cargos-rejilla">${sillas}</div>
    </section>
    ${htmlResidentesPlaza(p, a, esc, accion)}
  </div>`;
}

export function cablearCargosPlaza(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c;
  const mias = nombrablesPorMi(c);
  const nombrar = async (cargo: string, heroeId: string): Promise<void> => {
    const mensaje = await c.ejecutar('asignarCargoLocal', { asentamientoId: a.id, cargo, heroeId });
    if (mensaje) { mostrarAviso(mensaje, true); return; }
    marcada = null;
    c.refrescar();
  };
  cuerpo.querySelectorAll<HTMLElement>('.cargo-silla.elegible').forEach((silla) => {
    const cargo = silla.dataset.cargo!;
    // C: tocar la silla la marca (o la desmarca) y la lista ofrece «Nombrar aquí»
    const tocar = () => { marcada = marcada?.plaza === a.id && marcada.cargo === cargo ? null : { plaza: a.id, cargo }; c.refrescar(); };
    silla.addEventListener('click', tocar);
    silla.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tocar(); } });
    // B: soltar aquí a un residente arrastrado
    silla.addEventListener('dragover', (ev) => ev.preventDefault());
    silla.addEventListener('drop', (ev) => { ev.preventDefault(); const id = ev.dataTransfer?.getData('text/plain'); if (id) void nombrar(cargo, id); });
  });
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-nombrar]').forEach((b) => b.addEventListener('click', () => {
    if (!marcada) return;
    b.disabled = true;
    void nombrar(marcada.cargo, b.dataset.nombrar!).finally(() => { b.disabled = false; });
  }));
  cuerpo.querySelectorAll<HTMLElement>('.ranking-fila[draggable="true"]').forEach((fila) => {
    fila.addEventListener('dragstart', (ev) => {
      ev.dataTransfer?.setData('text/plain', fila.dataset.heroe!);
      fila.classList.add('arrastrando');
      mias.forEach((cargo) => cuerpo.querySelector(`.cargo-silla[data-cargo="${cargo}"]`)?.classList.add('destino'));
    });
    fila.addEventListener('dragend', () => { fila.classList.remove('arrastrando'); cuerpo.querySelectorAll('.cargo-silla.destino').forEach((s) => s.classList.remove('destino')); });
  });
}
