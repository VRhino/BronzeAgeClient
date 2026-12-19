// El HUD de la plaza en 3D tras «rehacer la interfaz de asentamiento» (Víctor, 2026-11-02). Arriba al centro (desde 0.111.0; antes abajo), una sola barra con las placas
// separadas por una raya fina y sin letreros (Víctor, 2026-12-13): Almacén (hasta 8 recursos elegidos; un clic abre su ventana), Estado (mantenimiento y nutrición,
// los medidores del Resumen) y Orden. Arriba a la izquierda, el blasón: el lápiz para cambiar el nombre, la población con su sello y su sarta de cuentas, la casa
// (resides aquí o no), la corona (capital) y el medallón del nivel, que abre la subida. Debajo del blasón, las obras en marcha. Abajo, el riel de iconos de las ventanas de la
// plaza (0.104.0). Arriba al centro, la franja de la ocupación militar. Aquí está el HTML y su cableado; quien lo pinta y ejecuta los comandos es `main.ts`.
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, ObraDeMapa } from '../tiposDominio';
import { textoEnTiempoReal } from './estadoCliente';
import { iconoEdificio } from './iconosEdificio';
import { bloqueDeDatos } from '../apiCliente';
import { ahora, barraAvance, cuentaAtras, medallonNivel, miles, tonoDe } from './juegoVisual';
import { avanceDeObra, colaDeObras } from './panelObras';
import { poblacionDePlaza } from './panelCentro';
import { movimientoDePoblacion, textoRitmo, type MovimientoPob } from './crecimientoPoblacion';
import { atributoTip, registrarTip } from './tipFicha';
import { fijarPlazaDelTip } from './tipsPlaza';
import { lineaDeNutricion } from './consumoPausado';
import { CANDADO, COLOR_ESTADO, ICONO_ESTADO, NOMBRE_ESTADO, coberturaDeMortalidad, htmlPiezaNutricion, lineasDeEstado } from './raciones';
import { aldeaDeObra, iconoDeObra } from './pueblos';
import { htmlPlacaOrden, reglas } from './ordenPublico';
import { htmlGravedad } from './incidentes';

type Escapar = (valor: string) => string;

// ---------------------------------------------------------------- la barra de Almacén, Estado y Orden (arriba al centro)

/** Una pieza de la barra: icono, cifra y barrita de llenado; al pasar, un letrero con el nombre y el detalle (una línea por elemento). */
export function pieza(icono: string, cifra: string, llenado: number, nombre: string, detalle: string[], clase: string, esc: Escapar): string {
  const pct = Math.max(0, Math.min(100, llenado));
  return `<span class="asent-recurso${clase ? ` ${clase}` : ''}" data-nombre="${esc(nombre)}" data-detalle="${detalle.map(esc).join('&#10;')}">`
    + `<span class="asent-recurso-icono" aria-hidden="true">${icono}</span>${cifra}<span class="asent-recurso-barra" style="--llenado:${pct.toFixed(1)}%"></span></span>`;
}

/** Una placa de la barra (sin letrero: `titulo` es solo su nombre para quien no la ve). `extra`: atributos más (la del Almacén se pulsa). */
export function grupo(clase: string, titulo: string, piezas: string, extra = ''): string {
  return `<section class="asent-pie-grupo asent-pie-${clase}" aria-label="${titulo}"${extra}><div class="asent-pie-piezas">${piezas}</div></section>`;
}

// ---------------------------------------------------------------- qué recursos van en la barra

/** Cuántos recursos caben en la placa del Almacén (Víctor, 2026-11-03). */
const MAX_BARRA_ALMACEN = 8;

/** La barra de Almacén, Estado y Orden va arriba al centro (Víctor, 2026-11-03), junto al blasón y a la izquierda de los botones del jugador,
 * y su alto cambia (en pantallas medianas pasa a dos o tres filas). Se mide y se deja en la raíz (los avisos flotantes cuelgan del body):
 * `--pie-fin`, dónde acaba por abajo (o la barra del jugador, si no hay), para que las ventanas, la franja de ocupación y los avisos se pongan
 * debajo; y `--botones-ancho`, lo que ocupan a la derecha los botones del jugador, hasta donde llega la barra. */
export function vigilarPieArriba(pantalla: HTMLElement | null): void {
  const pie = pantalla?.querySelector<HTMLElement>('.asent-pie');
  if (!pantalla || !pie || typeof ResizeObserver === 'undefined') return;
  const botones = pantalla.querySelector<HTMLElement>('.jugador-botones');
  const barra = pantalla.querySelector<HTMLElement>('.jugador-barra');
  const raiz = document.documentElement.style;
  const medir = (): void => {
    if (!pantalla.isConnected) return;
    const arriba = pantalla.getBoundingClientRect();
    // con `zoom` (móvil apaisado) las medidas del navegador son de pantalla y las del CSS, de dentro: se pasan a las de dentro
    const zoom = parseFloat(getComputedStyle(pantalla).zoom) || 1;
    // los letreros de las placas cuelgan 9 px por debajo de la barra, y la etiqueta de la placa de Orden (o el estandarte del levantamiento), unos 30
    const fin = pie.hidden ? (barra?.getBoundingClientRect().bottom ?? arriba.top) : Math.max(pie.getBoundingClientRect().bottom + 10, (pie.querySelector('.ord-eti, .ord-estandarte')?.getBoundingClientRect().bottom ?? 0) + 4);
    raiz.setProperty('--pie-fin', `${Math.ceil((fin - arriba.top) / zoom)}px`);
    if (botones) raiz.setProperty('--botones-ancho', `${Math.ceil((arriba.right - botones.getBoundingClientRect().left) / zoom)}px`);
  };
  const vigia = new ResizeObserver(medir);
  vigia.observe(pie);
  vigia.observe(pantalla);
  if (botones) vigia.observe(botones);
  medir();
}

// Dos modos (Víctor, 2026-11-03): mientras el jugador no elija, la barra va sola y enseña lo que la plaza tiene (más de 0), hasta 8, en el orden en
// que fue llegando: un recurso nuevo entra al final si queda sitio y uno que se acaba sale; con 8 a la vista, el noveno no entra hasta que salga
// otro. En cuanto el jugador pone o quita uno en la ventana del Almacén, manda su elección (la de ESA plaza: cada plaza guarda la suya) y su barra deja
// de cambiar sola; «Que vaya sola» devuelve esa plaza al modo automático.
const CLAVE_BARRA = 'bronzeage:barra-almacen-por-plaza';

/** Las elecciones del jugador por plaza (de este navegador; el motor no guarda nada de esto), cada una en su orden; una plaza sin entrada va sola.
 * También si el navegador no deja guardar (dura hasta recargar); `undefined`: aún no se ha mirado. */
let memoria: Record<string, string[]> | undefined;

function elecciones(): Record<string, string[]> {
  if (memoria) return memoria;
  memoria = {};
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_BARRA) ?? 'null') as unknown;
    if (guardado && typeof guardado === 'object' && !Array.isArray(guardado)) {
      for (const [id, l] of Object.entries(guardado)) {
        if (Array.isArray(l)) memoria[id] = l.filter((r): r is string => typeof r === 'string' && r in RECURSO_NOMBRE).slice(0, MAX_BARRA_ALMACEN);
      }
    }
  } catch { /* sin almacenamiento: va sola */ }
  return memoria;
}

/** La elección del jugador para esa plaza, en su orden; `null` si no ha elegido: su barra va sola. */
const eleccionGuardada = (id: string): string[] | null => elecciones()[id] ?? null;

function guardarBarra(id: string, lista: string[] | null): void {
  const todas = elecciones();
  if (lista) todas[id] = lista; else delete todas[id];
  try { localStorage.setItem(CLAVE_BARRA, JSON.stringify(todas)); } catch { /* sin almacenamiento: dura hasta recargar */ }
}

/** Lo que la barra automática enseña en cada plaza, en el orden en que llegó (en memoria: al recargar se rehace en el orden de siempre). */
const automatica = new Map<string, string[]>();

/** La barra automática de una plaza: quita lo que se acabó y añade lo nuevo que tenga (en el orden de los iconos) mientras quepa. */
function barraAutomatica(a: Asentamiento): string[] {
  const hay = (r: string): boolean => (a.almacen?.[r]?.cantidad ?? 0) >= 1;
  const antes = (automatica.get(a.id) ?? []).filter(hay);
  const orden = Object.keys(RECURSO_ICONO);
  const nuevos = Object.keys(a.almacen ?? {}).filter((r) => hay(r) && !antes.includes(r) && r in RECURSO_NOMBRE)
    .sort((x, y) => (orden.indexOf(x) + 1 || 99) - (orden.indexOf(y) + 1 || 99) || x.localeCompare(y));
  const lista = [...antes, ...nuevos].slice(0, MAX_BARRA_ALMACEN);
  automatica.set(a.id, lista);
  return lista;
}

/** Los recursos de la barra de esta plaza: los que eligió el jugador o, si no eligió, los de la barra automática. */
export function recursosDeLaBarra(a: Asentamiento): string[] {
  return eleccionGuardada(a.id) ?? barraAutomatica(a);
}

/** ¿La barra de esta plaza va sola (el jugador no ha elegido en ella)? */
export function barraAutomaticaActiva(a: Asentamiento): boolean {
  return eleccionGuardada(a.id) === null;
}

/** Pone o quita un recurso de la barra; la primera vez parte de lo que se ve ahora, y desde ahí manda el jugador. `false` si ya hay
 * `MAX_BARRA_ALMACEN` y se quería poner otro. */
export function alternarRecursoDeLaBarra(a: Asentamiento, recurso: string): boolean {
  const lista = recursosDeLaBarra(a);
  if (lista.includes(recurso)) { guardarBarra(a.id, lista.filter((r) => r !== recurso)); return true; }
  if (lista.length >= MAX_BARRA_ALMACEN) return false;
  guardarBarra(a.id, [...lista, recurso]);
  return true;
}

/** ¿Ya no cabe más gente de una clase que vive en Viviendas? Lo que enciende el «+» de la Vivienda y el «!» de Construcción. */
export function faltaVivienda(a: Asentamiento): boolean {
  const pob = poblacionDePlaza(a);
  return Boolean(pob?.clases.some((c) => c.vivienda && c.sitio !== null && c.tiene >= c.sitio * 0.95));
}

/** Almacén: los recursos de la barra (`recursosDeLaBarra`: los elegidos, también a 0, o los que tiene la plaza) contra su capacidad; casi lleno, en rojo.
 * Un clic en la placa abre la ventana del Almacén (`data-abrir-almacen`), donde se eligen y está la producción. */
function htmlAlmacenPie(a: Asentamiento, esc: Escapar): string {
  if (!a.almacen) return '';
  const almacen = a.almacen;
  const lista = recursosDeLaBarra(a);
  const piezas = lista.map((recurso) => {
    const { cantidad, capacidad } = almacen[recurso] ?? { cantidad: 0, capacidad: 0 };
    const llenado = capacidad > 0 ? (cantidad / capacidad) * 100 : 0;
    return pieza(RECURSO_ICONO[recurso] ?? '📦', miles(cantidad), llenado, RECURSO_NOMBRE[recurso] ?? recurso,
      [`${miles(cantidad)}${capacidad > 0 ? ` de ${miles(capacidad)}` : ''}`, 'Clic: el almacén entero y qué se ve aquí'], llenado >= 90 ? 'lleno' : '', esc);
  }).join('') || `<span class="asent-pie-vacio">${barraAutomaticaActiva(a) ? 'Almacén vacío' : 'Elige qué ver'}</span>`;
  // cuántos van, para repartirlos en una fila o en dos iguales (`--n`, `--n2`) cuando la barra va arriba
  const n = Math.max(1, lista.length);
  return grupo('almacen', 'Almacén', piezas, ` data-abrir-almacen role="button" tabindex="0" title="Abrir el Almacén" style="--n:${n};--n2:${Math.ceil(n / 2)}"`);
}

/** ¿Enseña la elección de la barra todos los recursos o solo los que hay? Vive entre repintados; al recargar, vuelve a «solo los que hay». */
let eleccionConTodos = false;

/** En la ventana del Almacén: los recursos de la plaza, para elegir cuáles van en la barra de arriba. De serie, solo los que tiene (más de 0, lo
 * que se ve como 1 o más) y los que ya van en la barra, para poder quitarlos; «Mostrar todos» enseña el resto (Víctor, 2026-11-10). */
export function htmlEleccionBarra(a: Asentamiento, esc: Escapar): string {
  const lista = recursosDeLaBarra(a);
  fijarPlazaDelTip(a);
  const sola = barraAutomaticaActiva(a);
  const orden = Object.keys(RECURSO_ICONO);
  const almacen = Object.entries(a.almacen ?? {});
  const conAlgo = almacen.filter(([, x]) => x.cantidad >= 1).map(([r]) => r);
  const todos = [...new Set([...almacen.filter(([, x]) => x.cantidad >= 1 || x.capacidad > 0).map(([r]) => r), ...lista])];
  const visibles = new Set([...conAlgo, ...lista]);
  const ocultos = todos.filter((r) => !visibles.has(r)).length;
  const recursos = (eleccionConTodos ? todos : todos.filter((r) => visibles.has(r)))
    .sort((x, y) => (orden.indexOf(x) + 1 || 99) - (orden.indexOf(y) + 1 || 99) || x.localeCompare(y));
  const lleno = lista.length >= MAX_BARRA_ALMACEN;
  const chip = (r: string): string => {
    const dentro = lista.includes(r);
    const cantidad = a.almacen?.[r]?.cantidad ?? 0;
    const titulo = dentro ? 'Está en la barra: clic para quitarlo' : lleno ? `La barra ya lleva ${MAX_BARRA_ALMACEN}: quita uno antes` : 'Clic para ponerlo en la barra';
    return `<button type="button" class="barra-eleccion${dentro ? ' elegido' : ''}${!dentro && lleno ? ' sin-sitio' : ''}" data-barra-recurso="${esc(r)}" aria-pressed="${dentro}"${atributoTip('recurso', r, esc)} data-tip-nota="${esc(titulo)}" aria-label="${esc(`${RECURSO_NOMBRE[r] ?? r}: ${titulo}`)}">`
      + `<span aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span><span class="barra-eleccion-nombre">${esc(RECURSO_NOMBRE[r] ?? r)}</span><small>${miles(cantidad)}</small></button>`;
  };
  const verTodos = ocultos || eleccionConTodos
    ? `<button type="button" class="btn-secondary barra-todos" data-barra-todos aria-pressed="${eleccionConTodos}">${eleccionConTodos ? 'Solo los que hay' : 'Mostrar todos'}</button>` : '';
  return `<div class="obra-titulo"><span class="faction-kicker">En la barra de arriba</span><span class="obra-chip${lleno ? ' activa' : ''}">${lista.length}/${MAX_BARRA_ALMACEN}</span>`
    + `${sola ? `<span class="obra-chip" title="Enseña lo que tiene la plaza, hasta ${MAX_BARRA_ALMACEN}, y lo nuevo entra si queda sitio. Si pones o quitas uno, manda tu elección.">Automática</span>` : `<button type="button" class="btn-secondary barra-sola" data-barra-sola title="La has elegido tú (hasta ${MAX_BARRA_ALMACEN}, solo en esta plaza, guardada en este navegador). Pulsa para que vaya sola.">Que vaya sola</button>`}${verTodos}</div>
    ${htmlInterruptorEstado()}
    <div class="barra-elecciones">${recursos.map(chip).join('') || '<span class="asent-pie-vacio">El almacén está vacío.</span>'}</div>`;
}

/** El interruptor de la placa de Estado, en la ventana del Almacén. */
function htmlInterruptorEstado(): string {
  const si = estadoVisible();
  const ayuda = `Mantenimiento y nutrición. Vale para todas tus pantallas${esMovil() ? '; en el móvil va apagado de serie' : ''}.`;
  return `<div class="barra-estado"><button type="button" class="btn-secondary barra-estado-boton${si ? ' activo' : ''}" data-barra-estado role="switch" aria-checked="${si}" title="${ayuda}">`
    + `<span aria-hidden="true">🛠️🍞</span> Estado en la barra: ${si ? 'sí' : 'no'}</button></div>`;
}

/** Cablea la elección: cada clic pone o quita y repinta (`alCambiar`); con la barra llena, `avisar`. «Que vaya sola» borra la elección. */
export function cablearEleccionBarra(raiz: HTMLElement, a: Asentamiento, alCambiar: () => void, avisar: (mensaje: string) => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-barra-recurso]').forEach((b) => b.addEventListener('click', () => {
    if (alternarRecursoDeLaBarra(a, b.dataset.barraRecurso!)) alCambiar();
    else avisar(`La barra ya lleva ${MAX_BARRA_ALMACEN} recursos: quita uno antes de poner otro.`);
  }));
  raiz.querySelector('[data-barra-estado]')?.addEventListener('click', () => { fijarEstadoVisible(!estadoVisible()); alCambiar(); });
  raiz.querySelector('[data-barra-sola]')?.addEventListener('click', () => { guardarBarra(a.id, null); alCambiar(); });
  raiz.querySelector('[data-barra-todos]')?.addEventListener('click', () => { eleccionConTodos = !eleccionConTodos; alCambiar(); });
}

// La placa de Estado se puede apagar (Víctor, 2026-11-18) desde la ventana del Almacén, y vale para todas las pantallas donde sale. De serie, encendida
// en escritorio y apagada en el móvil (donde falta sitio). Se guarda en este navegador.
const CLAVE_ESTADO = 'bronzeage:barra-estado';
let estadoMemoria: boolean | undefined;

/** ¿Es un móvil (pantalla táctil y pequeña)? */
function esMovil(): boolean {
  try { return window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) <= 520; } catch { return false; }
}

/** ¿Se enseña la placa de Estado? Lo que eligió el jugador o, si no ha elegido, sí en escritorio y no en el móvil. */
function estadoVisible(): boolean {
  if (estadoMemoria !== undefined) return estadoMemoria;
  try {
    const guardado = localStorage.getItem(CLAVE_ESTADO);
    if (guardado === 'si') return true;
    if (guardado === 'no') return false;
  } catch { /* sin almacenamiento: la de serie */ }
  return !esMovil();
}

function fijarEstadoVisible(si: boolean): void {
  try { localStorage.setItem(CLAVE_ESTADO, si ? 'si' : 'no'); } catch { /* dura hasta recargar */ }
  estadoMemoria = si;
}

/** Estado: el mantenimiento de 0 a 100, en verde, ámbar o rojo, con su palabra y qué lo mueve en el letrero, y la nutrición con el color del estado alimentario
 * (`raciones.ts`). `abrir`: un clic en la placa abre la ventana del Estado (`data-abrir-estado`, solo en la barra de la plaza), con las raciones, lo que come la
 * plaza y su consumo pausado. */
export function htmlEstadoPie(a: Asentamiento, esc: Escapar, abrir = false): string {
  if (!estadoVisible()) return '';
  const piezas = [
    htmlPiezaMantenimiento(a, esc),
    htmlPiezaNutricion(a, esc, [
      ...lineasDeEstado(a),
      ...(lineaDeNutricion(a) ? [lineaDeNutricion(a)!] : []),
      ...(abrir ? ['Clic: lo que come la plaza y las raciones'] : []),
    ]),
  ].join('');
  return piezas ? grupo('estado', 'Estado', piezas, abrir ? ' data-abrir-estado role="button" tabindex="0" title="Abrir el Estado"' : '') : '';
}

// El mantenimiento solo con su icono, uno por estado: al día (columna entera), perdiendo (agrietada, el medidor baja) y en ruina (rota).
const COLUMNA = (cuerpo: string, color: string): string => `<svg class="mant-icono" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><g fill="${color}" stroke="#1a0f06" stroke-width="1" stroke-linejoin="round">${cuerpo}</g></svg>`;
const ICONO_MANTENIMIENTO = {
  bien: COLUMNA('<path d="M5 3h14v2.5H5z"/><path d="M7 5.5h10l-1 1.5H8z"/><path d="M8.5 7h7v12h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M11 8v10M13 8v10" stroke="#5f7a2c" stroke-width=".8"/>', '#9fd06a'),
  perdiendo: COLUMNA('<path d="M5 3h14v2.5H5z"/><path d="M7 5.5h10l-1 1.5H8z"/><path d="M8.5 7h7v12h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M12.6 7.5 10.8 11l2.2 1.8-1.8 3.6" fill="none" stroke="#1a0f06" stroke-width="1.3"/>', '#e8b54a'),
  mal: COLUMNA('<path d="M8.5 11.5 15.5 10v9h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M3.5 6.5 9 3.6l1.2 2.2-5.5 2.9z"/><path d="M14 4.5h6.5V7H14z" transform="rotate(18 17 6)"/>', '#e2675a'),
} as const;

function htmlPiezaMantenimiento(a: Asentamiento, esc: Escapar): string {
  const m = a.medidorMantenimiento;
  if (typeof m !== 'number') return '';
  const menor = a.nivelActual !== undefined && a.nivelActual !== a.nivel;
  const estado = tonoDe(m) === 'mal' || menor ? 'mal' : (a.mantenimientoPorMinuto ?? 0) < 0 ? 'perdiendo' : 'bien';
  const titulo = { bien: 'Al día', perdiendo: 'Perdiendo', mal: 'En ruina' }[estado];
  const detalle = [`${titulo}: ${Math.round(m)} de 100`,
    ...(estado === 'perdiendo' ? ['Los ingresos no cubren el mantenimiento: el medidor baja.'] : []),
    'Si se hunde, la plaza rinde como una de nivel menor.',
    ...(menor ? [`Ahora rinde como una de nivel ${a.nivelActual}.`] : [])];
  return `<span class="asent-recurso mant mant-${estado}" data-nombre="Mantenimiento" data-detalle="${detalle.map(esc).join('&#10;')}">${ICONO_MANTENIMIENTO[estado]}</span>`;
}

// Los efectos sobre la plaza, cada uno un icono con su punto verde (a favor) o rojo (en contra); lo demás, en el letrero.
export interface Efecto { icono: string; bueno: boolean; nombre: string; detalle: string[] }
export function efectosDePlaza(a: Asentamiento): Efecto[] {
  const t = ahora(), fin = (ms: number | undefined) => (ms ?? 0) - t;
  const ef: Efecto[] = [];
  const pob = bloqueDeDatos<{ pesants?: { tasaCrecimientoBase?: number }; empujeFundacion?: { tasaCrecimientoPesants?: number } }>('POBLACION');
  const veces = pob?.empujeFundacion?.tasaCrecimientoPesants && pob.pesants?.tasaCrecimientoBase ? pob.empujeFundacion.tasaCrecimientoPesants / pob.pesants.tasaCrecimientoBase : null;
  if (fin(a.empujeHastaMs) > 0) ef.push({ icono: '🌱', bueno: true, nombre: 'Empuje de la fundación', detalle: [veces ? `Los pesants crecen ×${veces.toLocaleString('es-ES', { maximumFractionDigits: 1 })}.` : 'Los pesants crecen más deprisa.', 'Los impuestos van enteros, coma lo que coma la gente.', `Le quedan ${textoEnTiempoReal(fin(a.empujeHastaMs))}.`] });
  if (a.fiesta && fin(a.fiesta.hastaMs) > 0) ef.push({ icono: '🏺', bueno: true, nombre: { banquete: 'Banquete', festival: 'Festival', juegos: 'Juegos' }[a.fiesta.id] ?? 'Fiesta', detalle: ['La gente celebra: sube el orden.', `Acaba en ${textoEnTiempoReal(fin(a.fiesta.hastaMs))}.`] });
  if (fin(a.protegidaHasta) > 0) ef.push({ icono: '🛡️', bueno: true, nombre: 'Plaza protegida', detalle: ['Nadie puede atacarla.', `Le quedan ${textoEnTiempoReal(fin(a.protegidaHasta))}.`] });
  if (fin(a.tesoroSinSaqueoHastaMs) > 0) ef.push({ icono: '🔒', bueno: true, nombre: 'Tesoro a salvo', detalle: ['La saquearon hace poco: su oro no se puede saquear otra vez.', `Le quedan ${textoEnTiempoReal(fin(a.tesoroSinSaqueoHastaMs))}.`] });
  if (fin(a.ocupacionHasta) > 0) ef.push({ icono: '⚔️', bueno: false, nombre: 'Ocupada', detalle: ['Recauda menos oro y crece más despacio.', `Le quedan ${textoEnTiempoReal(fin(a.ocupacionHasta))}.`] });
  // lo que come la plaza, en contra, como los estados de la barra de arriba (Víctor, 2026-12-17: van en el blasón, no arriba)
  const c = a.comida;
  if (c && c.estado !== 'bien') ef.push({ icono: dibujoComida(ICONO_ESTADO[c.estado] ?? '', c.estado), bueno: false, nombre: NOMBRE_ESTADO[c.estado] ?? c.estado, detalle: [`La gente come el ${Math.round(c.coberturaMedia * 100)} % de lo que necesita (media de 15 min)${c.crecimiento > 0 ? '.' : ' y no crece.'}`, 'Míralo en el Estado.'] });
  if (c?.mortalidad) ef.push({ icono: dibujoComida(ICONO_ESTADO.hambruna!, 'hambruna'), bueno: false, nombre: 'Mueren de hambre', detalle: ['Con la nutrición a 0, muere gente cada minuto.', `Se para en cuanto la comida llegue al ${Math.round(coberturaDeMortalidad() * 100)} % de lo que necesita.`] });
  if (c?.enRecuperacion) ef.push({ icono: dibujoComida(CANDADO, 'moderada'), bueno: false, nombre: `Recuperándose (${Math.floor(a.nutricionPoblacion ?? 0)}/${Math.round(c.umbralRecuperacion)})`, detalle: [`Pasó hambre: no crece hasta que la nutrición llegue a ${Math.round(c.umbralRecuperacion)}.`] });
  // los de en contra primero: si no caben todos, son los que se quedan a la vista
  return [...ef.filter((e) => !e.bueno), ...ef.filter((e) => e.bueno)];
}
const dibujoComida = (dibujo: string, estado: string): string => `<svg viewBox="0 0 24 24" width="17" height="17" color="${COLOR_ESTADO[estado]}" aria-hidden="true">${dibujo}</svg>`;

/** Si los efectos no caben en la carta del blasón, deja los que caben y un «+N» que lleva en su letrero los que no se ven. */
export function recortarEfectos(el: HTMLElement): void {
  const fila = el.querySelector<HTMLElement>('.asent-blason-efectos');
  if (!fila) return;
  fila.querySelector('.efecto-mas')?.remove();
  const todos = Array.from(fila.querySelectorAll<HTMLElement>('.efecto'));
  todos.forEach((x) => { x.style.display = ''; });
  // por sus bordes y no por `scrollWidth`, que cuenta el letrero de cada icono (y con `overflow: hidden` el letrero no se vería)
  const fin = fila.getBoundingClientRect().right;
  const cabe = (): boolean => Array.from(fila.children).every((x) => (x as HTMLElement).style.display === 'none' || x.getBoundingClientRect().right <= fin + 0.5);
  if (cabe()) return;
  const mas = document.createElement('span');
  mas.className = 'asent-recurso efecto efecto-mas';
  mas.dataset.tip = 'efecto:';
  fila.append(mas);
  const ocultos: HTMLElement[] = [];
  for (let i = todos.length - 1; i >= 0 && (ocultos.length === 0 || !cabe()); i--) {
    todos[i]!.style.display = 'none';
    ocultos.unshift(todos[i]!);
    mas.innerHTML = `<span class="efecto-icono">+${ocultos.length}</span>`;
  }
  mas.dataset.nombre = ocultos.length === 1 ? 'Uno más' : `${ocultos.length} más`;
  mas.dataset.detalle = ocultos.map((x) => x.dataset.nombre).join('\n');
}

/** El letrero de un efecto (y del «+N»), flotando en <body> como los demás tooltips con ficha: el de CSS se cortaba en la columna del blasón, que hace scroll. */
const escaparTip = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
registrarTip('efecto', (_x, el) => `<div class="ta-tip-cab"><div><h3>${escaparTip(el.dataset.nombre ?? '')}</h3></div></div>${(el.dataset.detalle ?? '').split('\n').filter(Boolean).map((l) => `<p>${escaparTip(l)}</p>`).join('')}`);

/** Los iconos de los efectos, sin placa: van en la barra y, en el móvil, en el blasón. */
export function htmlEfectosIconos(a: Asentamiento, esc: Escapar): string {
  return efectosDePlaza(a).map((e) => `<span class="asent-recurso efecto" data-tip="efecto:" data-nombre="${esc(e.nombre)}" data-detalle="${e.detalle.map(esc).join('&#10;')}">`
    + `<span class="efecto-icono" aria-hidden="true">${e.icono}</span><i class="efecto-punto ${e.bueno ? 'bueno' : 'malo'}" aria-label="${e.bueno ? 'a favor' : 'en contra'}"></i></span>`).join('');
}


/** La población en la barra, solo el total con su icono; el reparto por clases, en el letrero. */
export function htmlPoblacionTotal(a: Asentamiento, esc: Escapar): string {
  const p = a.poblacion;
  if (!p) return '';
  const total = Math.floor(p.pesants) + Math.floor(p.artesanos) + Math.floor(p.nobleza);
  return grupo('poblacion', 'Población', `<span class="asent-recurso pob-total" data-nombre="Población" data-detalle="${[
    `${miles(total)} ${total === 1 ? 'alma' : 'almas'}`, `Pesants: ${miles(Math.floor(p.pesants))}`, `Artesanos: ${miles(Math.floor(p.artesanos))}`, `Nobleza: ${miles(Math.floor(p.nobleza))}`,
  ].map(esc).join('&#10;')}"><span class="asent-recurso-icono" aria-hidden="true">👥</span>${miles(total)}</span>`);
}

/** La barra: sus placas en una sola pieza, cada una solo si tiene algo (de una plaza ajena no llegan ni los medidores ni el almacén ni el orden).
 * `mas`: placas que solo salen en otra vista (en Facción › Plazas: la población delante, el almacén entero en vez de la elección, obras y
 * guarnición detrás, después del Orden; el Orden en pequeño y sin efectos, que van en el detalle). */
export function htmlPieDePlaza(a: Asentamiento, esc: Escapar, mas: { delante?: string; almacen?: string; detras?: string; orden?: string; fuera?: boolean } = {}): string {
  // los efectos sobre la plaza no van en la barra sino en la carta del blasón (Víctor, 2026-12-16: la barra iba muy llena)
  // `fuera`: la barra de una plaza vista desde fuera (Facción › Plazas): el Estado no se abre
  const placas = (mas.delante ?? '') + (mas.almacen ?? htmlAlmacenPie(a, esc)) + htmlEstadoPie(a, esc, !mas.fuera) + (mas.orden ?? htmlPlacaOrden(a)) + (mas.detras ?? '');
  return placas ? `<div class="asent-pie-barra">${placas}</div>` : '';
}

// ---------------------------------------------------------------- el blasón

/** Lo que enseña el blasón de la vista 3D. `escudo`: el SVG del escudo de la Facción dueña. `residencia`: `null` si la plaza no es de tu Facción. */
export interface BlasonHud {
  nombre: string;
  faccion: string;
  /** El Rey de la Facción dueña, en una plaza ajena (lo que decía su Resumen). */
  rey?: string;
  escudo: string;
  nivel: number;
  nivelActual?: number;
  /** Si puedes cambiarle el nombre (resides aquí) y si lo estás cambiando ahora. */
  renombrar: boolean;
  editando: boolean;
  residencia: 'dentro' | 'fuera' | null;
  /** La corona: es la capital, o eres el Rey y podrías designarla; `null`, sin corona. */
  capital: 'si' | 'puede' | null;
  /** Lo que cuelga ahora del blasón. */
  abierto: 'residencia' | 'capital' | null;
  /** El medallón abre la subida de nivel (plaza de tu Facción); `listo`, se puede pedir ya y brilla. */
  ascenso: 'listo' | 'abrir' | null;
  /** La línea de la población, bajo la Facción; `null` si no llega (plaza ajena). */
  poblacion: PoblacionBlason | null;
  /** Los iconos de los efectos (`htmlEfectosIconos`), bajo la población; si no caben, `recortarEfectos`. */
  efectos?: string;
}

/** Lo que enseña la línea de población del blasón: las almas, el sitio que hay en las casas (`null` sin el catálogo: sin sarta), lo que pasa y su letrero. */
export interface PoblacionBlason { total: number; caben: number | null; tendencia: MovimientoPob['tendencia']; sello: string }

/** La población del blasón con lo que le pasa, o `null` si no llega la población de la plaza o aún no han llegado las reglas (`alCargar` repinta cuando lleguen). */
export function poblacionDelBlason(a: Asentamiento, alCargar?: () => void): PoblacionBlason | null {
  const pob = poblacionDePlaza(a, alCargar);
  const mov = movimientoDePoblacion(a, alCargar);
  if (!pob || !mov) return null;
  const caben = pob.clases.every((c) => c.sitio !== null) ? pob.clases.reduce((t, c) => t + (c.sitio ?? 0), 0) : null;
  const sello = mov.tendencia === 'sube' ? `Crece ${textoRitmo(mov.total)} almas por minuto` : mov.tendencia === 'baja' ? `Baja ${textoRitmo(mov.total)} almas por minuto` : `No crece: ${mov.motivo}`;
  return { total: pob.total, caben, tendencia: mov.tendencia, sello };
}

const CASA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/></svg>';
const CORONA = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18 3 7l5 4 4-6 4 6 5-4-1 11Z"/><path d="M4 21h16"/></svg>';

// La figura Ψ micénica (brazos alzados, cabeza con gorro y pie de columna), fundida en bronce, y los sellos de lo que pasa con la población.
const FIGURA_PSI = '<svg class="asent-blason-figura" viewBox="0 0 20 24" width="16" height="19" aria-hidden="true"><defs><linearGradient id="pob-bronce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5dc9a"/><stop offset=".5" stop-color="#c9973a"/><stop offset="1" stop-color="#7a5418"/></linearGradient></defs>'
  + '<path d="M3.2 2.6q.6 5.6 5.4 6.8M16.8 2.6q-.6 5.6-5.4 6.8" stroke="#2a1608" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M3.2 2.6q.6 5.6 5.4 6.8M16.8 2.6q-.6 5.6-5.4 6.8" stroke="url(#pob-bronce)" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
  + '<path d="M8.6 2.2h2.8v1.4H8.6z" fill="url(#pob-bronce)" stroke="#2a1608" stroke-width=".7" stroke-linejoin="round"/><circle cx="10" cy="5.2" r="1.9" fill="url(#pob-bronce)" stroke="#2a1608" stroke-width=".7" stroke-linejoin="round"/>'
  + '<path d="M8.2 7.8h3.6l1 13.2H7.2z" fill="url(#pob-bronce)" stroke="#2a1608" stroke-width=".7" stroke-linejoin="round"/><ellipse cx="10" cy="21.6" rx="3.8" ry="1.3" fill="url(#pob-bronce)" stroke="#2a1608" stroke-width=".7" stroke-linejoin="round"/><path d="M8.4 11h3.2M8.2 13.4h3.6" stroke="#2a1608" stroke-width=".55"/></svg>';
const SELLO_POBLACION: Record<PoblacionBlason['tendencia'], string> = {
  sube: '<svg viewBox="0 0 14 12" width="12" height="11" aria-hidden="true"><path d="M7 1 L13 11 H1 Z" fill="#7fcf6a" stroke="#14300c" stroke-width="1"/></svg>',
  quieta: '<svg viewBox="0 0 16 14" width="13" height="12" aria-hidden="true"><path d="M8 1 L15 13 H1 Z" fill="#dcae3c" stroke="#3a2808" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 5v4" stroke="#2a1a08" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="11" r="1" fill="#2a1a08"/></svg>',
  baja: '<svg viewBox="0 0 14 12" width="12" height="11" aria-hidden="true"><path d="M7 11 L13 1 H1 Z" fill="#e2675a" stroke="#3a0c08" stroke-width="1"/></svg>',
};

/** La sarta de cuentas: cada una vale una décima parte de lo que cabe en las casas (diez cuentas, el tope); llenas, la gente; pasado el tope, más cuentas en rojo (hasta 5 de más). */
const CUENTAS = 10;
function htmlSarta(total: number, caben: number): string {
  const llenas = Math.min(CUENTAS + 5, Math.round(total / (caben / CUENTAS)));
  return Array.from({ length: Math.max(CUENTAS, llenas) }, (_, i) => `<i${i < llenas ? ` class="ll${i >= CUENTAS ? ' ex' : ''}"` : ''}></i>`).join('');
}

/** La línea de población del blasón: la figura, las almas, el sello de lo que pasa y la sarta. Un botón: abre la pestaña Población. */
function htmlPoblacionBlason(p: PoblacionBlason, esc: Escapar): string {
  const sarta = p.caben === null || p.caben <= 0 ? '' : `<span class="asent-blason-sarta" title="${esc(`${miles(p.total)} de ${miles(p.caben)} que caben en las casas (cada cuenta, ${miles(Math.round(p.caben / CUENTAS))})`)}">${htmlSarta(p.total, p.caben)}</span>`;
  return `<button type="button" class="asent-blason-pob" data-abrir-poblacion title="Población: abrir el detalle" aria-label="${esc(`Población: ${miles(p.total)} ${p.total === 1 ? 'alma' : 'almas'}. ${p.sello}`)}">`
    + `<span class="asent-blason-pob-fila">${FIGURA_PSI}<b>${miles(p.total)}</b><small>${p.total === 1 ? 'alma' : 'almas'}</small>`
    + `<span class="asent-blason-sello ${p.tendencia}" title="${esc(p.sello)}">${SELLO_POBLACION[p.tendencia]}</span></span>${sarta}</button>`;
}

/** «Rinde como N» (la plaza no pagó el mantenimiento y funciona como una de menos nivel): un botón que abre la explicación en la ventana de Subir de nivel. */
function htmlRindeComo(actual: number): string {
  return `<small class="asent-blason-opera"><button type="button" class="asent-blason-rinde" data-rinde-como title="Por el mantenimiento, funciona como una plaza de nivel ${actual}: pulsa para ver por qué">rinde como ${actual} <b aria-hidden="true">?</b></button></small>`;
}

/** El blasón: escudo con el medallón del nivel, el nombre (con su lápiz, o el campo para cambiarlo), la Facción, la población y, a la derecha, casa y corona. */
export function htmlBlasonHud(b: BlasonHud, esc: Escapar): string {
  const opera = b.nivelActual !== undefined && b.nivelActual !== b.nivel ? htmlRindeComo(b.nivelActual) : '';
  const nombre = b.editando && b.renombrar
    ? `<span class="asent-blason-renombrar"><input class="form-input" type="text" maxlength="32" data-campo="nombre-plaza" value="${esc(b.nombre)}" aria-label="Nombre de la ciudad" />
        <button type="button" class="asent-blason-ok" data-guardar-nombre title="Guardar el nombre (Intro)" aria-label="Guardar el nombre">✓</button><button type="button" data-cancelar-nombre title="Cancelar (Esc)" aria-label="Cancelar">✕</button></span>`
    : `<span class="asent-blason-nombre"><strong class="asent-nombre">${esc(b.nombre)}</strong>${b.renombrar ? '<button type="button" class="asent-blason-lapiz" data-editar-nombre title="Cambiar el nombre de la ciudad" aria-label="Cambiar el nombre">✎</button>' : ''}</span>`;
  const icono = (clase: string, dato: string, abierto: boolean, titulo: string, svg: string): string =>
    `<button type="button" class="asent-blason-icono ${clase}" data-${dato} aria-expanded="${abierto}" title="${titulo}" aria-label="${titulo}">${svg}</button>`;
  const iconos = [
    b.residencia === null ? '' : icono(b.residencia, 'residencia', b.abierto === 'residencia', b.residencia === 'dentro' ? 'Resides aquí: es tu base' : 'No resides aquí', CASA),
    b.capital === null ? '' : icono(b.capital === 'si' ? 'dentro' : 'fuera', 'capital', b.abierto === 'capital', b.capital === 'si' ? 'Capital de la Facción' : 'No es la capital: como Rey, puedes designarla', CORONA),
  ].join('');
  const medallon = medallonNivel(b.nivel, '', `Plaza de nivel ${b.nivel}`);
  const titulo = b.ascenso === 'listo' ? `Plaza de nivel ${b.nivel}: ya puede subir a nivel ${b.nivel + 1}` : `Plaza de nivel ${b.nivel}: subir de nivel`;
  return `<span class="asent-blason-escudo">${b.escudo}${b.ascenso ? `<button type="button" class="asent-blason-medallon${b.ascenso === 'listo' ? ' listo' : ''}" data-ascenso title="${titulo}" aria-label="${titulo}">${medallon}</button>` : `<span class="asent-blason-medallon">${medallon}</span>`}</span>
    <span class="asent-blason-texto">${nombre}<small>${esc(b.faccion)}</small>${b.poblacion ? htmlPoblacionBlason(b.poblacion, esc) : ''}${b.efectos ? `<span class="asent-blason-efectos">${b.efectos}</span>` : ''}${b.rey ? `<small>Rey: ${esc(b.rey)}</small>` : ''}${opera}</span>
    ${iconos ? `<span class="asent-blason-iconos">${iconos}</span>` : ''}`;
}

/** Qué hace cada cosa del blasón. */
export interface AccionesBlason { editar: () => void; guardar: (nombre: string) => void; cancelar: () => void; residencia: () => void; capital: () => void; ascenso: () => void; rinde: () => void; poblacion: () => void }

export function cablearBlasonHud(el: HTMLElement, x: AccionesBlason): void {
  const campo = el.querySelector<HTMLInputElement>('[data-campo="nombre-plaza"]');
  el.querySelector('[data-editar-nombre]')?.addEventListener('click', x.editar);
  el.querySelector('[data-guardar-nombre]')?.addEventListener('click', () => x.guardar(campo?.value ?? ''));
  el.querySelector('[data-cancelar-nombre]')?.addEventListener('click', x.cancelar);
  campo?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') x.guardar(campo.value);
    if (ev.key === 'Escape') { ev.stopPropagation(); x.cancelar(); }
  });
  el.querySelector('[data-residencia]')?.addEventListener('click', x.residencia);
  el.querySelector('[data-capital]')?.addEventListener('click', x.capital);
  el.querySelector('[data-ascenso]')?.addEventListener('click', x.ascenso);
  el.querySelector('[data-rinde-como]')?.addEventListener('click', x.rinde);
  el.querySelector('[data-abrir-poblacion]')?.addEventListener('click', x.poblacion);
}

// ---------------------------------------------------------------- ocupación, obras y riel

const ESCUDO = (n: number): string => `<span class="fr-escudo" aria-label="Nivel ${n}">${n}</span>`;

/** La franja de la plaza tomada: el nivel que tiene y el que baja con su reloj, los habitantes por debajo de los cuales ya no muere nadie (solo su Facción lo sabe), las llamas del colapso
 * y «Retomar», que dentro de la plaza va apagado: se lanza desde fuera con un ejército a la puerta. */
function htmlTomada(a: Asentamiento, tomada: NonNullable<Asentamiento['tomada']>): string {
  const nivel = a.nivelActual ?? tomada.nivel;
  const baja = tomada.proximoDeterioro !== undefined && nivel > 1;
  const fuerza = reglas()?.rebeldes?.poderDePlazaPorNivel;
  return `<span class="fr-tomada" data-tomada><strong class="fr-titulo">Tomada</strong>${ESCUDO(nivel)}${baja ? `<i class="fr-flecha">→</i>${ESCUDO(nivel - 1)}<span class="fr-dato" title="Cuándo pierde el siguiente nivel">⏳ ${cuentaAtras(tomada.proximoDeterioro)}</span>` : ''}`
    + `${tomada.poblacionMinima !== undefined ? `<span class="fr-dato" title="Por debajo de esta población ya no muere nadie de hambre">👥 no baja de <b>${tomada.poblacionMinima}</b></span>` : ''}`
    + `<span class="fr-sep"></span>${htmlGravedad(4)}`
    + `<button type="button" class="pueblo-boton principal" data-retomar disabled title="Se retoma desde fuera: lleva un ejército con soldados a su puerta${fuerza !== undefined ? ` (los rebeldes pesan ${fuerza * tomada.nivel})` : ''}.">⚔ Retomar</button></span>`;
}

/** La franja de arriba al centro, bajo la barra: la plaza tomada o, mientras dura, la ocupación militar (antes, en el Resumen). Vacía si no hay ninguna de las dos. */
export function htmlOcupacion(a: Asentamiento): string {
  if (a.tomada) return htmlTomada(a, a.tomada);
  return typeof a.ocupacionHasta === 'number' && a.ocupacionHasta > ahora()
    ? `<span aria-hidden="true">⚔️</span><strong>Bajo ocupación militar</strong><span>faltan ${cuentaAtras(a.ocupacionHasta)}</span>` : '';
}

/** El panel de obras bajo el blasón (0.109.0: sustituye a «Obras» de Construcción). Arriba lo que está en obra, cada una con su barra de avance y
 * lo que le falta (las 4 que antes acaban; el resto, en un «N más»); debajo, la cola en casillas numeradas por orden de arranque. Quien puede
 * tocarla (Gobernador o Maestro de Obras, `puedeTocar`) ve ◀ ✕ ▶ en cada casilla; los demás, solo la cola. Vacío sin obras. */
/** Las obras de pueblo y de aldea de la plaza que salen en «Obras» del panel izquierdo (Víctor, 2026-11-04). */
const OBRA_MAPA: Partial<Record<ObraDeMapa['tipo'], [string, string]>> = { pueblo: ['⛏️', 'Pueblo'], aldea: ['🏘️', 'Aldea'], mejoraAldea: ['⬆️', 'Mejora de aldea'] };
/** Y las de avanzada, en su propia sección debajo (Víctor, 2026-11-04 18:48). */
const OBRA_AVANZADA: Partial<Record<ObraDeMapa['tipo'], [string, string]>> = { avanzada: ['🗼', 'Atalaya'], mejoraAvanzada: ['⬆️', 'Mejora de avanzada'], reparacion: ['🔧', 'Reparación de avanzada'] };

/** El tiempo que le queda, en tiempo real al ritmo del mundo, como en la tarjeta de Territorio (0.149.1). */
function filaObraMapa(o: ObraDeMapa, esc: Escapar): string {
  const c = aldeaDeObra(o);
  const [icono, nombre] = c ? [iconoDeObra(o), c.aldea] : OBRA_MAPA[o.tipo] ?? OBRA_AVANZADA[o.tipo] ?? ['🔨', 'Obra'];
  const pedido = Object.values(o.requerido).reduce((t, n) => t + n, 0);
  const hecho = Object.entries(o.requerido).reduce((t, [r, n]) => t + Math.min(n, o.entregado[r] ?? 0), 0);
  const avance = pedido > 0 ? hecho / pedido : 1;
  const levantando = o.terminaEn !== undefined;
  return `<div class="obras-hud-fila obras-hud-mapa"><span class="obras-hud-icono" aria-hidden="true">${icono}</span>`
    + `<span class="obras-hud-texto"><span class="obras-hud-linea"><strong>${esc(nombre)}</strong><b class="obras-hud-falta">${levantando ? textoEnTiempoReal(o.terminaEn! - ahora()) : `${Math.floor(avance * 100)} %`}</b></span>`
    + `<small>${levantando ? 'Levantándose en el mapa' : 'Esperando materiales en el mapa'}</small>${barraAvance(levantando ? null : avance)}</span></div>`;
}

export function htmlObrasHud(a: Asentamiento, esc: Escapar, puedeTocar = false, obrasDeMapa: readonly ObraDeMapa[] = []): string {
  const porFin = (x: ObraDeMapa, y: ObraDeMapa): number => (x.terminaEn ?? Infinity) - (y.terminaEn ?? Infinity);
  const deMapa = obrasDeMapa.filter((o) => o.madreId === a.id && o.propia && OBRA_MAPA[o.tipo]).sort(porFin);
  const deAvanzada = obrasDeMapa.filter((o) => o.madreId === a.id && o.propia && OBRA_AVANZADA[o.tipo]).sort(porFin);
  const enMarcha = a.edificios.flatMap((e) => {
    const fin = e.mejora?.completaEn ?? (e.estado === 'en_construccion' ? e.completaEn : undefined);
    return typeof fin === 'number' ? [{ e, fin, que: e.mejora ? `Mejora a nivel ${e.mejora.nivelObjetivo}` : e.danado ? 'Reparación' : 'Obra nueva' }] : [];
  }).sort((x, y) => x.fin - y.fin);
  const esperan = colaDeObras(a);
  if (!enMarcha.length && !esperan.length && !deMapa.length && !deAvanzada.length) return '';
  const filas = enMarcha.slice(0, 4).map(({ e, fin, que }) => `<div class="obras-hud-fila"><span class="obras-hud-icono${e.mejora ? ' mejora' : ''}">${iconoEdificio(e.tipo, 22)}${e.mejora ? `<span class="obras-hud-mejora">↑${e.mejora.nivelObjetivo}</span>` : ''}</span>`
    + `<span class="obras-hud-texto"><span class="obras-hud-linea"><strong>${esc(EDIFICIO_NOMBRE[e.tipo] ?? e.tipo)}</strong><b class="obras-hud-falta">${cuentaAtras(fin)}</b>${puedeTocar ? `<button type="button" class="obras-hud-cancelar" data-obra-cancelar="${esc(e.id)}" title="${e.mejora ? 'Cancelar la mejora' : 'Cancelar la obra'} (no se devuelve nada)" aria-label="${e.mejora ? 'Cancelar la mejora' : 'Cancelar la obra'}">✕</button>` : ''}</span>`
    + `<small>${que}</small>${barraAvance(avanceDeObra(a, e))}</span></div>`).join('');
  const mas = enMarcha.length > 4 ? `<small class="obras-hud-mas">${enMarcha.length - 4} más en marcha</small>` : '';
  const casillas = esperan.map((e, i) => `<div class="obras-hud-casilla${e.mejoraEnCola !== undefined ? ' mejora' : e.danado ? ' danado' : ''}" title="${esc(`${i + 1}. ${EDIFICIO_NOMBRE[e.tipo] ?? e.tipo}${e.mejoraEnCola !== undefined ? ` → nivel ${e.mejoraEnCola}` : e.danado ? ' · reconstrucción' : ''}`)}">`
    + `<span class="obras-hud-n">${i + 1}</span>${iconoEdificio(e.tipo, 22)}${e.mejoraEnCola !== undefined ? `<span class="obras-hud-mejora">↑${e.mejoraEnCola}</span>` : ''}`
    + (puedeTocar ? `<span class="obras-hud-ctl"><button type="button" data-cola-mover="arriba" data-edificio="${esc(e.id)}" title="Antes" aria-label="Antes"${i === 0 ? ' disabled' : ''}>◀</button><button type="button" data-cola-quitar="${esc(e.id)}" title="Quitar de la cola" aria-label="Quitar">✕</button><button type="button" data-cola-mover="abajo" data-edificio="${esc(e.id)}" title="Después" aria-label="Después"${i === esperan.length - 1 ? ' disabled' : ''}>▶</button></span>` : '')
    + '</div>').join('');
  return `<div class="obras-hud">${enMarcha.length || esperan.length ? `<span class="obras-hud-cab">Obras${enMarcha.length ? ` · ${enMarcha.length} en marcha` : ''}</span>` : ''}${filas}${mas}`
    + (esperan.length ? `<span class="obras-hud-cab obras-hud-cab-cola">En cola · ${esperan.length}</span><div class="obras-hud-cola">${casillas}</div>` : '')
    + (deMapa.length ? `<span class="obras-hud-cab obras-hud-cab-cola">Pueblos y aldeas · ${deMapa.length}</span>${deMapa.map((o) => filaObraMapa(o, esc)).join('')}` : '')
    + (deAvanzada.length ? `<span class="obras-hud-cab obras-hud-cab-cola">Avanzadas · ${deAvanzada.length}</span>${deAvanzada.map((o) => filaObraMapa(o, esc)).join('')}` : '')
    + '</div>';
}

const T = 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const R = 'fill="var(--relleno, rgba(205,160,90,0.25))" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"';

/** Los iconos del riel que no son de un edificio (en el mismo estilo que los de `iconosEdificio.ts`, 32 × 32). */
export const ICONO_RIEL = {
  // una obra con su andamio y el martillo
  construccion: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${R} d="M5 27V15l8-5 8 5v12Z"/><path ${T} d="M3 27h26M10 27v-6h6v6M24 27V13M21 13h6"/><path ${R} d="M21 4l6 3-2 3-6-3Z"/><path ${T} d="M22 8l-4 8"/></svg>`,
  // una bandera clavada en un cerro, con los campos al pie
  territorio: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${R} d="M3 26l8-11 5 6 4-4 9 9Z"/><path ${T} d="M16 15V4l7 3-7 3M3 29h26M7 26l2 3M13 26l2 3M19 26l2 3"/></svg>`,
  // el sello de la Facción: un escudo con la corona
  gobierno: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${R} d="M16 4l10 4v8c0 7-5 11-10 13C11 27 6 23 6 16V8Z"/><path ${T} d="M11 19l-1-7 3 2 3-4 3 4 3-2-1 7Z"/></svg>`,
  // un estandarte con su asta: unirse a un ejército que pasa
  ejercito: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${R} d="M10 5h15l-4 5 4 5H10Z"/><path ${T} d="M10 3v26M6 29h8M10 5h15l-4 5 4 5H10"/></svg>`,
  // la lira de los Aedas: dos brazos curvos, el yugo arriba, la caja abajo y las cuerdas
  // dos espadas cruzadas
  mercenarios: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${T} d="M5 5l16 16M27 5L11 21M16 22l6-6M16 22l-6-6M21 21l5 5M11 21l-5 5"/></svg>`,
  aedas: `<svg class="icono-edificio" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><path ${R} d="M10 22c0 4 12 4 12 0v-2H10Z"/><path ${T} d="M11 20C7 15 7 9 10 5M21 20c4-5 4-11 1-15M8 7h16M13 7v14M16 7v14M19 7v14"/></svg>`,
} as const;
