// El HUD de la plaza en 3D (rehecho el 2026-12-23 con la maqueta aprobada por Víctor; estilos en `estilos/plaza.css`, dibujos en `dibujos/dibujos.ts`). Arriba a la
// izquierda, el blasón de barro: escudo, nivel (abre la subida), nombre, población, base y capital, y lo que le pasa a la plaza. Debajo, las obras. Arriba al centro, la
// barra: Almacén (hasta 8 recursos), mantenimiento, comida y Orden; cada cosa abre su ventana, y debajo salen las cintas de peligro. Aquí está el HTML y su cableado;
// quien lo pinta y ejecuta los comandos es `main.ts`. `htmlPieDePlaza` es la barra de antes, que sigue en Facción › Plazas.
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { dibujo } from '../dibujos/dibujos';
import type { Asentamiento, Edificio, ObraDeMapa } from '../tiposDominio';
import { textoEnTiempoReal } from './estadoCliente';
import { bloqueDeDatos } from '../apiCliente';
import { ahora, barraAvance, cuentaAtras, miles, tonoDe } from './juegoVisual';
import { avanceDeObra, colaDeObras } from './panelObras';
import { poblacionDePlaza } from './panelCentro';
import { movimientoDePoblacion, textoRitmo, type MovimientoPob } from './crecimientoPoblacion';
import { atributoTip, registrarTip } from './tipFicha';
import { fijarPlazaDelTip } from './tipsPlaza';
import { lineaDeNutricion } from './consumoPausado';
import { NOMBRE_ESTADO, coberturaDeMortalidad, htmlCuenco, htmlPiezaNutricion, lineasDeEstado } from './raciones';
import { aldeaDeObra } from './pueblos';
import { gravedadDeOrden, htmlPlacaOrden, reglas } from './ordenPublico';
import { htmlGravedad } from './incidentes';
import { romano } from './ventanaHeroeAjeno';

type Escapar = (valor: string) => string;

/** El letrero que sale al pasar por encima (`tipFicha.ts`): su nombre y una línea por detalle. */
const letrero = (nombre: string, detalle: string[], esc: Escapar): string => ` data-tip="letrero:" data-nombre="${esc(nombre)}" data-detalle="${detalle.map(esc).join('&#10;')}"`;
const escaparTip = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
registrarTip('letrero', (_x, el) => `<div class="letrero"><b>${escaparTip(el.dataset.nombre ?? '')}</b>${(el.dataset.detalle ?? '').split('\n').filter(Boolean).map((l) => `<p>${escaparTip(l)}</p>`).join('')}</div>`);

// ---------------------------------------------------------------- la barra de antes (Facción › Plazas)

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
  const pie = pantalla?.querySelector<HTMLElement>('.asent-pie, .pz-barra');
  if (!pantalla || !pie || typeof ResizeObserver === 'undefined') return;
  const botones = pantalla.querySelector<HTMLElement>('.jugador-botones');
  const barra = pantalla.querySelector<HTMLElement>('.jugador-barra');
  const raiz = document.documentElement.style;
  const medir = (): void => {
    if (!pantalla.isConnected) return;
    const arriba = pantalla.getBoundingClientRect();
    // con `zoom` (móvil apaisado) las medidas del navegador son de pantalla y las del CSS, de dentro: se pasan a las de dentro
    const zoom = parseFloat(getComputedStyle(pantalla).zoom) || 1;
    const caja = pie.getBoundingClientRect();
    // los letreros de las placas cuelgan 9 px por debajo de la barra, y la etiqueta de la placa de Orden, unos 30; en un móvil de pie, la barra de la plaza va abajo
    const fin = pie.hidden || caja.top > arriba.top + arriba.height / 2 ? (barra?.getBoundingClientRect().bottom ?? arriba.top) : Math.max(caja.bottom + 10, (pie.querySelector('.ord-eti')?.getBoundingClientRect().bottom ?? 0) + 4);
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

/** Una cantidad corta: 5.120 es «5,1 k». La cifra entera va en el letrero. */
const corto = (n: number): string => (n >= 1000 ? `${(Math.floor(n / 100) / 10).toLocaleString('es-ES')} k` : miles(n));

/** Almacén: cada recurso de la barra (`recursosDeLaBarra`) en su hueco, que se llena hasta lo que cabe; casi lleno, en rojo. Un clic abre la ventana del Almacén. */
function htmlAlmacen(a: Asentamiento, esc: Escapar): string {
  if (!a.almacen) return '';
  const almacen = a.almacen;
  const huecos = recursosDeLaBarra(a).map((recurso) => {
    const { cantidad, capacidad } = almacen[recurso] ?? { cantidad: 0, capacidad: 0 };
    const llenado = capacidad > 0 ? Math.min(100, (cantidad / capacidad) * 100) : 0;
    const detalle = [`${miles(cantidad)}${capacidad > 0 ? ` de ${miles(capacidad)}` : ''}${llenado >= 90 ? ': casi lleno' : ''}`, 'Toca para ver el almacén y elegir qué sale aquí.'];
    return `<span class="pz-bien${llenado >= 90 ? ' lleno' : ''}" style="--l:${llenado.toFixed(1)}%"${letrero(RECURSO_NOMBRE[recurso] ?? recurso, detalle, esc)}><span class="pz-hueco">${dibujo(`r-${recurso}`)}</span>${corto(cantidad)}</span>`;
  }).join('') || `<span class="pz-vacio">${barraAutomaticaActiva(a) ? 'Almacén vacío' : 'Elige qué ver'}</span>`;
  return `<button type="button" class="pz-almacen" data-abrir-almacen aria-label="Abrir el Almacén">${huecos}</button>`;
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
  const ayuda = 'Mantenimiento y nutrición. Vale para todas tus pantallas.';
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

// La placa de Estado se puede apagar (Víctor, 2026-11-18) desde la ventana del Almacén, y vale para todas las pantallas donde sale. De serie, encendida.
// Se guarda en este navegador.
const CLAVE_ESTADO = 'bronzeage:barra-estado';
let estadoMemoria: boolean | undefined;

/** ¿Se enseña la placa de Estado? Sí, salvo que el jugador la quite. */
function estadoVisible(): boolean {
  if (estadoMemoria !== undefined) return estadoMemoria;
  try {
    return localStorage.getItem(CLAVE_ESTADO) !== 'no';
  } catch { return true; }
}

function fijarEstadoVisible(si: boolean): void {
  try { localStorage.setItem(CLAVE_ESTADO, si ? 'si' : 'no'); } catch { /* dura hasta recargar */ }
  estadoMemoria = si;
}

/** El mantenimiento de 0 a 100 y la nutrición con el color del estado alimentario, con su palabra y qué los mueve en el letrero. */
function htmlEstadoPie(a: Asentamiento, esc: Escapar): string {
  if (!estadoVisible()) return '';
  const piezas = htmlPiezaMantenimiento(a, esc) + htmlPiezaNutricion(a, esc, lineasDeNutricion(a));
  return piezas ? grupo('estado', 'Estado', piezas) : '';
}

const lineasDeNutricion = (a: Asentamiento): string[] => [...lineasDeEstado(a), ...(lineaDeNutricion(a) ? [lineaDeNutricion(a)!] : [])];

/** En la barra de la plaza: la columna del mantenimiento y el cuenco de la comida, cada uno con su ventana. */
function htmlEstado(a: Asentamiento, esc: Escapar): string {
  if (!estadoVisible()) return '';
  const m = mantenimientoDe(a), c = a.comida;
  const boton = (sub: string, nombre: string, detalle: string[], dentro: string): string =>
    `<button type="button" class="pz-estado" data-abrir-estado="${sub}"${letrero(nombre, detalle, esc)} aria-label="${esc(nombre)}">${dentro}</button>`;
  return (m ? boton('mantenimiento', 'Mantenimiento', m.detalle, `${dibujo(m.estado === 'mal' ? 'pilarRoto' : 'pilar')}${m.estado === 'perdiendo' ? '<i class="pz-baja" aria-hidden="true">▼</i>' : ''}`) : '')
    + (c && typeof a.nutricionPoblacion === 'number' ? boton('consumo', 'Comida', lineasDeNutricion(a), htmlCuenco(c)) : '');
}

// El mantenimiento solo con su icono, uno por estado: al día (columna entera), perdiendo (agrietada, el medidor baja) y en ruina (rota).
const COLUMNA = (cuerpo: string, color: string): string => `<svg class="mant-icono" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><g fill="${color}" stroke="#1a0f06" stroke-width="1" stroke-linejoin="round">${cuerpo}</g></svg>`;
const ICONO_MANTENIMIENTO = {
  bien: COLUMNA('<path d="M5 3h14v2.5H5z"/><path d="M7 5.5h10l-1 1.5H8z"/><path d="M8.5 7h7v12h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M11 8v10M13 8v10" stroke="#5f7a2c" stroke-width=".8"/>', '#9fd06a'),
  perdiendo: COLUMNA('<path d="M5 3h14v2.5H5z"/><path d="M7 5.5h10l-1 1.5H8z"/><path d="M8.5 7h7v12h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M12.6 7.5 10.8 11l2.2 1.8-1.8 3.6" fill="none" stroke="#1a0f06" stroke-width="1.3"/>', '#e8b54a'),
  mal: COLUMNA('<path d="M8.5 11.5 15.5 10v9h-7z"/><path d="M6 19h12v2.5H6z"/><path d="M3.5 6.5 9 3.6l1.2 2.2-5.5 2.9z"/><path d="M14 4.5h6.5V7H14z" transform="rotate(18 17 6)"/>', '#e2675a'),
} as const;

function mantenimientoDe(a: Asentamiento): { estado: keyof typeof ICONO_MANTENIMIENTO; detalle: string[] } | null {
  const m = a.medidorMantenimiento;
  if (typeof m !== 'number') return null;
  const menor = a.nivelActual !== undefined && a.nivelActual !== a.nivel;
  const estado = tonoDe(m) === 'mal' || menor ? 'mal' : (a.mantenimientoPorMinuto ?? 0) < 0 ? 'perdiendo' : 'bien';
  const titulo = { bien: 'Al día', perdiendo: 'Perdiendo', mal: 'En ruina' }[estado];
  return { estado, detalle: [`${titulo}: ${Math.round(m)} de 100`,
    ...(estado === 'perdiendo' ? ['Los ingresos no cubren el mantenimiento: el medidor baja.'] : []),
    'Si se hunde, la plaza rinde como una de nivel menor.',
    ...(menor ? [`Ahora rinde como una de nivel ${a.nivelActual}.`] : [])] };
}

function htmlPiezaMantenimiento(a: Asentamiento, esc: Escapar): string {
  const m = mantenimientoDe(a);
  return m ? `<span class="asent-recurso mant mant-${m.estado}" data-nombre="Mantenimiento" data-detalle="${m.detalle.map(esc).join('&#10;')}">${ICONO_MANTENIMIENTO[m.estado]}</span>` : '';
}

// Los efectos sobre la plaza, cada uno un sello con el borde verde (a favor) o rojo (en contra); lo demás, en el letrero.
export interface Efecto { icono: string; bueno: boolean; nombre: string; detalle: string[] }
export function efectosDePlaza(a: Asentamiento): Efecto[] {
  const t = ahora(), fin = (ms: number | undefined) => (ms ?? 0) - t;
  const ef: Efecto[] = [];
  const pob = bloqueDeDatos<{ pesants?: { tasaCrecimientoBase?: number }; empujeFundacion?: { tasaCrecimientoPesants?: number } }>('POBLACION');
  const veces = pob?.empujeFundacion?.tasaCrecimientoPesants && pob.pesants?.tasaCrecimientoBase ? pob.empujeFundacion.tasaCrecimientoPesants / pob.pesants.tasaCrecimientoBase : null;
  if (fin(a.empujeHastaMs) > 0) ef.push({ icono: dibujo('brote'), bueno: true, nombre: 'Empuje de la fundación', detalle: [veces ? `Los pesants crecen ×${veces.toLocaleString('es-ES', { maximumFractionDigits: 1 })}.` : 'Los pesants crecen más deprisa.', 'Los impuestos van enteros, coma lo que coma la gente.', `Le quedan ${textoEnTiempoReal(fin(a.empujeHastaMs))}.`] });
  if (a.fiesta && fin(a.fiesta.hastaMs) > 0) ef.push({ icono: dibujo('taberna'), bueno: true, nombre: { banquete: 'Banquete', festival: 'Festival', juegos: 'Juegos' }[a.fiesta.id] ?? 'Fiesta', detalle: ['La gente celebra: sube el orden.', `Acaba en ${textoEnTiempoReal(fin(a.fiesta.hastaMs))}.`] });
  if (fin(a.protegidaHasta) > 0) ef.push({ icono: dibujo('defensa'), bueno: true, nombre: 'Plaza protegida', detalle: ['Nadie puede atacarla.', `Le quedan ${textoEnTiempoReal(fin(a.protegidaHasta))}.`] });
  if (fin(a.tesoroSinSaqueoHastaMs) > 0) ef.push({ icono: dibujo('candado'), bueno: true, nombre: 'Tesoro a salvo', detalle: ['La saquearon hace poco: su oro no se puede saquear otra vez.', `Le quedan ${textoEnTiempoReal(fin(a.tesoroSinSaqueoHastaMs))}.`] });
  if (fin(a.ocupacionHasta) > 0) ef.push({ icono: dibujo('batalla'), bueno: false, nombre: 'Ocupada', detalle: ['Recauda menos oro y crece más despacio.', `Le quedan ${textoEnTiempoReal(fin(a.ocupacionHasta))}.`] });
  // lo que come la plaza, en contra, como los estados de la barra de arriba (Víctor, 2026-12-17: van en el blasón, no arriba)
  const c = a.comida;
  if (c && c.estado !== 'bien') ef.push({ icono: dibujo('hambre'), bueno: false, nombre: NOMBRE_ESTADO[c.estado] ?? c.estado, detalle: [`La gente come el ${Math.round(c.coberturaMedia * 100)} % de lo que necesita (media de 15 min)${c.crecimiento > 0 ? '.' : ' y no crece.'}`, 'Míralo en el Estado.'] });
  if (c?.mortalidad) ef.push({ icono: dibujo('hambre'), bueno: false, nombre: 'Mueren de hambre', detalle: ['Con la nutrición a 0, muere gente cada minuto.', `Se para en cuanto la comida llegue al ${Math.round(coberturaDeMortalidad() * 100)} % de lo que necesita.`] });
  if (c?.enRecuperacion) ef.push({ icono: dibujo('r-pan'), bueno: false, nombre: `Recuperándose (${Math.floor(a.nutricionPoblacion ?? 0)}/${Math.round(c.umbralRecuperacion)})`, detalle: [`Pasó hambre: no crece hasta que la nutrición llegue a ${Math.round(c.umbralRecuperacion)}.`] });
  // los de en contra primero: si no caben todos, son los que se quedan a la vista
  return [...ef.filter((e) => !e.bueno), ...ef.filter((e) => e.bueno)];
}

/** Si los efectos no caben en la carta del blasón, deja los que caben y un «+N» que lleva en su letrero los que no se ven. */
export function recortarEfectos(el: HTMLElement): void {
  const fila = el.querySelector<HTMLElement>('.pz-efectos');
  if (!fila) return;
  fila.querySelector('.pz-mas')?.remove();
  const todos = Array.from(fila.querySelectorAll<HTMLElement>('.pz-efecto'));
  todos.forEach((x) => { x.style.display = ''; });
  const fin = fila.getBoundingClientRect().right;
  const cabe = (): boolean => Array.from(fila.children).every((x) => (x as HTMLElement).style.display === 'none' || x.getBoundingClientRect().right <= fin + 0.5);
  if (cabe()) return;
  const mas = document.createElement('span');
  mas.className = 'pz-efecto pz-mas';
  mas.dataset.tip = 'letrero:';
  fila.append(mas);
  const ocultos: HTMLElement[] = [];
  for (let i = todos.length - 1; i >= 0 && (ocultos.length === 0 || !cabe()); i--) {
    todos[i]!.style.display = 'none';
    ocultos.unshift(todos[i]!);
    mas.textContent = `+${ocultos.length}`;
  }
  mas.dataset.nombre = ocultos.length === 1 ? 'Uno más' : `${ocultos.length} más`;
  mas.dataset.detalle = ocultos.map((x) => x.dataset.nombre).join('\n');
}

/** Los sellos de los efectos, en el blasón. */
export function htmlEfectosIconos(a: Asentamiento, esc: Escapar): string {
  return efectosDePlaza(a).map((e) => `<span class="pz-efecto${e.bueno ? '' : ' malo'}"${letrero(e.nombre, e.detalle, esc)} aria-label="${esc(e.nombre)}">${e.icono}</span>`).join('');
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

/** La barra de una plaza en Facción › Plazas: la población delante, el almacén entero, su Estado, el Orden en pequeño y, detrás, obras y guarnición. */
export function htmlPieDePlaza(a: Asentamiento, esc: Escapar, mas: { delante: string; almacen: string; detras: string; orden: string }): string {
  const placas = mas.delante + mas.almacen + htmlEstadoPie(a, esc) + mas.orden + mas.detras;
  return placas ? `<div class="asent-pie-barra">${placas}</div>` : '';
}

/** La barra de arriba de la plaza, cada cosa solo si llega (de una plaza ajena no llegan ni el almacén ni los medidores ni el orden). */
export function htmlBarraPlaza(a: Asentamiento, esc: Escapar): string {
  const estado = htmlEstado(a, esc), orden = htmlPlacaOrden(a);
  return htmlAlmacen(a, esc) + (estado || orden ? `<div class="pz-medidores">${estado}${orden}</div>` : '');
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
export interface PoblacionBlason { total: number; caben: number | null; tendencia: MovimientoPob['tendencia']; ritmo: string; sello: string }

/** La población del blasón con lo que le pasa, o `null` si no llega la población de la plaza o aún no han llegado las reglas (`alCargar` repinta cuando lleguen). */
export function poblacionDelBlason(a: Asentamiento, alCargar?: () => void): PoblacionBlason | null {
  const pob = poblacionDePlaza(a, alCargar);
  const mov = movimientoDePoblacion(a, alCargar);
  if (!pob || !mov) return null;
  const caben = pob.clases.every((c) => c.sitio !== null) ? pob.clases.reduce((t, c) => t + (c.sitio ?? 0), 0) : null;
  const sello = mov.tendencia === 'sube' ? `Crece ${textoRitmo(mov.total)} almas por minuto` : mov.tendencia === 'baja' ? `Baja ${textoRitmo(mov.total)} almas por minuto` : `No crece: ${mov.motivo}`;
  const cuanto = `${textoRitmo(mov.total).slice(1)} por min`;
  const ritmo = mov.tendencia === 'sube' ? `▲ ${cuanto}` : mov.tendencia === 'baja' ? `▼ ${cuanto}` : 'No crece';
  return { total: pob.total, caben, tendencia: mov.tendencia, ritmo, sello };
}

/** La sarta de cuentas: cada una vale una décima parte de lo que cabe en las casas (diez cuentas, el tope); llenas, la gente; pasado el tope, más cuentas en rojo (hasta 5 de más). */
const CUENTAS = 10;
function htmlSarta(total: number, caben: number): string {
  const llenas = Math.min(CUENTAS + 5, Math.round(total / (caben / CUENTAS)));
  return Array.from({ length: Math.max(CUENTAS, llenas) }, (_, i) => `<i${i < llenas ? ` class="ll${i >= CUENTAS ? ' ex' : ''}"` : ''}></i>`).join('');
}

/** La población del blasón: las almas, si crecen y la sarta. Abre la pestaña Población. */
function htmlGente(p: PoblacionBlason, esc: Escapar): string {
  const almas = p.total === 1 ? 'alma' : 'almas';
  const casas = p.caben !== null && p.caben > 0 ? { sarta: htmlSarta(p.total, p.caben), detalle: [`${miles(p.total)} de ${miles(p.caben)} que caben en las casas: cada cuenta son ${miles(Math.round(p.caben / CUENTAS))}.`] } : { sarta: '', detalle: [] };
  return `<button type="button" class="pz-gente" data-abrir-poblacion${letrero('La gente', [`${p.sello}.`, ...casas.detalle, 'Toca para ver el detalle.'], esc)} aria-label="${esc(`Población: ${miles(p.total)} ${almas}. ${p.sello}`)}">`
    + `<b>${miles(p.total)}</b> ${almas} <span class="pz-ritmo ${p.tendencia}">${p.ritmo}</span><span class="pz-cuentas">${casas.sarta}</span></button>`;
}

/** El blasón: el escudo con el nivel, el nombre (con su lápiz, o el campo para cambiarlo), la Facción, la población, su base y la capital, y los efectos. */
export function htmlBlasonHud(b: BlasonHud, esc: Escapar): string {
  const nombre = b.editando && b.renombrar
    ? `<span class="pz-renombrar"><input type="text" maxlength="32" data-campo="nombre-plaza" value="${esc(b.nombre)}" aria-label="Nombre de la ciudad" />
        <button type="button" data-guardar-nombre title="Guardar el nombre (Intro)" aria-label="Guardar el nombre">✓</button><button type="button" data-cancelar-nombre title="Cancelar (Esc)" aria-label="Cancelar">✕</button></span>`
    : `<h1>${esc(b.nombre)}${b.renombrar ? '<button type="button" class="pz-lapiz" data-editar-nombre title="Cambiar el nombre de la ciudad" aria-label="Cambiar el nombre">✎</button>' : ''}</h1>`;
  const marca = (dato: string, id: string, si: boolean, titulo: string): string =>
    `<button type="button" class="pz-marca${si ? '' : ' apagada'}" data-${dato} aria-expanded="${b.abierto === dato}" title="${titulo}" aria-label="${titulo}">${dibujo(id)}</button>`;
  const marcas = (b.residencia === null ? '' : marca('residencia', 'hogar', b.residencia === 'dentro', b.residencia === 'dentro' ? 'Resides aquí: es tu base' : 'No resides aquí'))
    + (b.capital === null ? '' : marca('capital', 'corona', b.capital === 'si', b.capital === 'si' ? 'Capital de la Facción' : 'No es la capital: como Rey, puedes designarla'));
  const nivel = romano(b.nivel);
  const subida = b.ascenso === 'listo' ? `Ya puede subir a nivel ${romano(b.nivel + 1)}: toca para verlo.` : 'Toca para ver qué pide subir de nivel.';
  const medallon = b.ascenso
    ? `<button type="button" class="pz-nivel${b.ascenso === 'listo' ? ' listo' : ''}" data-ascenso${letrero(`Nivel ${nivel}`, [subida], esc)} aria-label="Nivel ${b.nivel}. ${subida}">${nivel}</button>`
    : `<span class="pz-nivel" title="Plaza de nivel ${b.nivel}">${nivel}</span>`;
  const rinde = b.nivelActual !== undefined && b.nivelActual !== b.nivel
    ? `<button type="button" class="pz-rinde" data-rinde-como title="Por el mantenimiento, funciona como una plaza de nivel ${b.nivelActual}: toca para ver por qué">Rinde como nivel ${romano(b.nivelActual)}<b aria-hidden="true">?</b></button>` : '';
  return `<span class="pz-escudo">${b.escudo}</span>${medallon}
    ${nombre}<small>${esc(b.faccion)}</small>${b.rey ? `<small>Rey: ${esc(b.rey)}</small>` : ''}${b.poblacion ? htmlGente(b.poblacion, esc) : ''}${rinde}
    ${marcas ? `<span class="pz-marcas">${marcas}</span>` : ''}${b.efectos ? `<div class="pz-efectos">${b.efectos}</div>` : ''}`;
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

// ---------------------------------------------------------------- las cintas de peligro y las obras

/** La cinta de la plaza tomada: cómo se retoma, cuándo baja de nivel y los habitantes por debajo de los cuales ya no muere nadie (esto, solo a su Facción). */
function htmlTomada(a: Asentamiento, tomada: NonNullable<Asentamiento['tomada']>): string {
  const nivel = a.nivelActual ?? tomada.nivel;
  const baja = tomada.proximoDeterioro !== undefined && nivel > 1;
  const fuerza = reglas()?.rebeldes?.poderDePlazaPorNivel;
  return `<span class="fr-levanta" data-tomada>${dibujo('levanta')}<span><strong>Tomada por los rebeldes</strong>Se retoma desde fuera${fuerza !== undefined ? ` (los rebeldes pesan ${fuerza * tomada.nivel})` : ''}</span>`
    + `<span>${baja ? `<strong title="Cuándo pierde el siguiente nivel">${romano(nivel)} → ${romano(nivel - 1)} en ${cuentaAtras(tomada.proximoDeterioro)}</strong>` : ''}`
    + `${tomada.poblacionMinima !== undefined ? `<span title="Por debajo de esta población ya no muere nadie de hambre">No baja de ${tomada.poblacionMinima} almas</span>` : ''}</span></span>`;
}

/** La cinta del levantamiento convocado: cuánto falta (solo lo sabe su Facción), lo graves que son los rebeldes y el paso a la pestaña del Orden. */
function htmlLevantamiento(a: Asentamiento, l: NonNullable<Asentamiento['levantamiento']>): string {
  const r = reglas();
  return `<span class="fr-levanta">${dibujo('levanta')}<span><strong>Levantamiento${l.batallaEn !== undefined ? ` en ${cuentaAtras(l.batallaEn)}` : ''}</strong>Los rebeldes asaltarán la plaza</span>`
    + `${r && a.ordenPublico ? htmlGravedad(gravedadDeOrden(a.ordenPublico.efectivo, r)) : ''}<button type="button" class="pueblo-boton principal" data-ver-orden>Ver el Orden</button></span>`;
}

/** Las cintas de arriba al centro, bajo la barra: la plaza tomada, el levantamiento convocado y la ocupación militar. Vacía si no pasa nada. */
export function htmlOcupacion(a: Asentamiento): string {
  if (a.tomada) return htmlTomada(a, a.tomada);
  return (a.levantamiento ? htmlLevantamiento(a, a.levantamiento) : '')
    + (typeof a.ocupacionHasta === 'number' && a.ocupacionHasta > ahora()
      ? `<span>${dibujo('batalla')}<strong>Bajo ocupación militar</strong>faltan ${cuentaAtras(a.ocupacionHasta)}</span>` : '');
}

/** Las obras de fuera de la muralla: su dibujo y su nombre. */
const OBRA_MAPA: Partial<Record<ObraDeMapa['tipo'], [string, string]>> = {
  pueblo: ['o-pueblo', 'Pueblo'], aldea: ['o-aldea', 'Aldea'], mejoraAldea: ['o-aldea', 'Mejora de aldea'],
  avanzada: ['o-avanzada', 'Atalaya'], mejoraAvanzada: ['o-mejoraAvanzada', 'Mejora de avanzada'], reparacion: ['o-avanzada', 'Reparación de avanzada'],
};

/** Una obra: su dibujo, su nombre, lo que falta y el avance en una hilera de adobes. */
const tablilla = (id: string, nombre: string, falta: string, avance: number | null, esc: Escapar, mas = ''): string =>
  `<div class="pz-obra">${dibujo(id)}<span><b>${esc(nombre)}</b>${barraAvance(avance)}</span><b class="pz-falta">${falta}</b>${mas}</div>`;

/** El tiempo que le queda, en tiempo real al ritmo del mundo, como en la tarjeta de Territorio (0.149.1); sin los materiales, cuánto le han llevado. */
function tablillaDeMapa(o: ObraDeMapa, esc: Escapar): string {
  const c = aldeaDeObra(o);
  const [id, nombre] = c ? [o.cultivo === 'ganado' ? 'o-aldeaGanado' : 'o-aldea', c.aldea] : OBRA_MAPA[o.tipo] ?? ['o-obra', 'Obra'];
  if (o.terminaEn !== undefined) return tablilla(id, nombre, textoEnTiempoReal(o.terminaEn - ahora()), null, esc);
  const pedido = Object.values(o.requerido).reduce((t, n) => t + n, 0);
  const hecho = Object.entries(o.requerido).reduce((t, [r, n]) => t + Math.min(n, o.entregado[r] ?? 0), 0);
  const avance = pedido > 0 ? hecho / pedido : 1;
  return tablilla(id, nombre, `${Math.floor(avance * 100)} %`, avance, esc, '<small>Esperando materiales en el mapa</small>');
}

/** Las obras, bajo el blasón: las que están en marcha (las 4 que antes acaban; el resto, en un «N más»), la cola en casillas numeradas y las de fuera de la muralla.
 * Quien puede tocarla (Gobernador o Maestro de Obras, `puedeTocar`) ve ✕ en cada obra y ◀ ✕ ▶ en cada casilla. Vacío sin obras. */
export function htmlObrasHud(a: Asentamiento, esc: Escapar, puedeTocar = false, obrasDeMapa: readonly ObraDeMapa[] = []): string {
  const deMapa = obrasDeMapa.filter((o) => o.madreId === a.id && o.propia && OBRA_MAPA[o.tipo]).sort((x, y) => (x.terminaEn ?? Infinity) - (y.terminaEn ?? Infinity));
  const enMarcha = a.edificios.flatMap((e) => {
    const fin = e.mejora?.completaEn ?? (e.estado === 'en_construccion' ? e.completaEn : undefined);
    return typeof fin === 'number' ? [{ e, fin }] : [];
  }).sort((x, y) => x.fin - y.fin);
  const cancelar = (e: Edificio): string => {
    const que = e.mejora ? 'Cancelar la mejora' : 'Cancelar la obra';
    return puedeTocar ? `<button type="button" class="pz-obra-x" data-obra-cancelar="${esc(e.id)}" title="${que} (no se devuelve nada)" aria-label="${que}">✕</button>` : '';
  };
  const filas = enMarcha.slice(0, 4).map(({ e, fin }) => tablilla(`e-${e.tipo}`, `${EDIFICIO_NOMBRE[e.tipo] ?? e.tipo}${e.mejora ? `, a nivel ${romano(e.mejora.nivelObjetivo)}` : e.danado ? ', reparación' : ''}`, cuentaAtras(fin), avanceDeObra(a, e), esc, cancelar(e))).join('');
  const mas = enMarcha.length > 4 ? `<small class="pz-obras-mas">${enMarcha.length - 4} más en marcha</small>` : '';
  const esperan = colaDeObras(a);
  const casillas = esperan.map((e, i) => `<div class="pz-casilla" title="${esc(`${i + 1}. ${EDIFICIO_NOMBRE[e.tipo] ?? e.tipo}${e.mejoraEnCola !== undefined ? ` → nivel ${e.mejoraEnCola}` : e.danado ? ' · reconstrucción' : ''}`)}">`
    + `<i>${i + 1}</i>${dibujo(`e-${e.tipo}`)}${e.mejoraEnCola !== undefined ? `<b>↑${romano(e.mejoraEnCola)}</b>` : ''}`
    + (puedeTocar ? `<span class="pz-casilla-ctl"><button type="button" data-cola-mover="arriba" data-edificio="${esc(e.id)}" title="Antes" aria-label="Antes"${i === 0 ? ' disabled' : ''}>◀</button><button type="button" data-cola-quitar="${esc(e.id)}" title="Quitar de la cola" aria-label="Quitar">✕</button><button type="button" data-cola-mover="abajo" data-edificio="${esc(e.id)}" title="Después" aria-label="Después"${i === esperan.length - 1 ? ' disabled' : ''}>▶</button></span>` : '')
    + '</div>').join('');
  return filas + mas + (casillas ? `<div class="pz-cola"><b>En cola</b>${casillas}</div>` : '') + deMapa.map((o) => tablillaDeMapa(o, esc)).join('');
}
