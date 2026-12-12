// Subpestaña «TRUEQUES» de Mercado (backend Doc 3.2): contratos marco entre DOS plazas, cada lado con una o varias líneas (recurso + cantidad).
// `proponerTrueque { asentamientoAId, lineasA, asentamientoBId, lineasB }` (A = esta plaza; solo sus residentes), y el lado receptor (B) contesta con
// `aceptarTrueque`/`rechazarTrueque { acuerdoId }` (solo sus residentes); el héroe que la propuso la retira con `retirarTrueque` mientras siga sin contestar. Una propuesta no obliga a nadie hasta el sí; el plazo para cumplir se cuenta desde el sí.
// Plazos, reparto en caravanas y penalizaciones los decide el servidor: su rechazo sale flotando, tal cual.
// Aspecto «contrato sellado», como las órdenes (Víctor, 2026-12-12, de cinco bocetos el 1): a la izquierda fichas y el pacto elegido en pergamino; a la derecha el
// borrador en pergamino y debajo la tira de recursos con «▲ Das / ▼ Pides».
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { AcuerdoTrueque, LineaTrueque } from '../tiposDominio';
import type { ContextoPlaza, SubpestanaPlaza } from './ganchos';
import { ayuda } from './ayuda';
import { datosCiudad, etiquetaCiudad } from './etiquetaCiudad';
import { mostrar as mostrarAviso } from './avisos';
import { barraAvance } from './juegoVisual';

const RECURSOS = Object.keys(RECURSO_NOMBRE);
const FILAS_POR_LADO = 3;
const ESTADO: Record<AcuerdoTrueque['estado'], string> = {
  propuesto: 'sin contestar',
  activo: 'en vigor',
  rechazado: 'rechazado',
  cumplido: 'cumplido',
  expirado: 'expirado',
  retirado: 'retirado',
};
const ESTADO_ICONO: Record<AcuerdoTrueque['estado'], string> = { propuesto: '📜', activo: '🤝', rechazado: '✕', cumplido: '✔', expirado: '⌛', retirado: '↩' };

/** El pacto que se ve en pergamino (la ficha elegida) y el borrador de la propuesta: viven mientras la pestaña se repinta. */
const vista = { ver: null as null | string };
const borrador = { destino: '', lado: 'A' as 'A' | 'B', elegido: null as null | string, A: new Map<string, number>(), B: new Map<string, number>() };

function falta(hasta: number, instante: number): string {
  const ms = hasta - instante;
  if (ms <= 0) return 'ya';
  const min = ms / 60_000;
  return min >= 60 ? `${Math.round(min / 60)} h` : min >= 1 ? `${Math.round(min)} min` : `${Math.round(ms / 1000)} s`;
}

const icono = (r: string): string => RECURSO_ICONO[r] ?? '📦';
const nombreRec = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const total = (ls: LineaTrueque[]): number => ls.reduce((s, l) => s + l.cantidadTotal, 0);
const entregado = (ls: LineaTrueque[]): number => ls.reduce((s, l) => s + Math.min(l.cantidadEntregada, l.cantidadTotal), 0);

/** Un medallón del pergamino: el recurso, la cantidad y, en vigor o cumplido, su barra de lo entregado. */
function medallon(l: LineaTrueque, progreso: boolean): string {
  const hecho = l.cantidadTotal > 0 ? Math.min(1, l.cantidadEntregada / l.cantidadTotal) : 0;
  return `<span class="trato-med${progreso && hecho >= 1 ? ' entregada' : ''}"><i aria-hidden="true">${icono(l.recurso)}</i><b>${Math.floor(l.cantidadTotal)}</b><small>${nombreRec(l.recurso)}</small>${progreso ? `${barraAvance(hecho)}<small class="trato-med-cuenta">${Math.floor(l.cantidadEntregada)}/${Math.floor(l.cantidadTotal)}</small>` : ''}</span>`;
}

/** La ficha de la lista: los dos primeros recursos cruzados, las plazas, la barra de lo entregado y el estado con su plazo. */
function ficha(a: AcuerdoTrueque, c: ContextoPlaza): string {
  const p = c.proyeccion;
  const recibido = a.asentamientoBId === c.asentamiento.id;
  const pendiente = a.estado === 'propuesto';
  const todas = [...a.lineasA, ...a.lineasB];
  const hecho = total(todas) > 0 ? entregado(todas) / total(todas) : 0;
  const plazo = pendiente ? `contestar en ${falta(a.expiraEn, p.instante)}` : a.estado === 'activo' ? `cumplir en ${falta(a.expiraEn, p.instante)}` : '';
  const estado = pendiente && recibido ? 'te toca contestar' : ESTADO[a.estado];
  const clase = pendiente ? (recibido ? 'te-toca' : 'propuesto') : a.estado;
  return `<button type="button" class="trato-ficha ${clase}${vista.ver === a.id ? ' elegida' : ''}" data-trueque-ver="${c.escapar(a.id)}" aria-pressed="${vista.ver === a.id}">
      <span class="trato-par" aria-hidden="true"><span>${icono(a.lineasA[0]?.recurso ?? '')}</span><span>${icono(a.lineasB[0]?.recurso ?? '')}</span></span>
      <span class="trato-ficha-cuerpo"><b>${c.escapar(datosCiudad(p, a.asentamientoAId).nombre)} ⇄ ${c.escapar(datosCiudad(p, a.asentamientoBId).nombre)}</b>${barraAvance(hecho)}
        <small>${ESTADO_ICONO[a.estado]} ${estado}${plazo ? ` · ⏳ ${plazo}` : ''}</small></span>
    </button>`;
}

/** El pacto elegido, en pergamino: lo que entrega cada plaza en medallones, el plazo y, si toca, aceptar, rechazar o retirar. */
function pergamino(a: AcuerdoTrueque, c: ContextoPlaza): string {
  const e = c.escapar;
  const p = c.proyeccion;
  const recibido = a.asentamientoBId === c.asentamiento.id;
  const pendiente = a.estado === 'propuesto';
  const progreso = a.estado === 'activo' || a.estado === 'cumplido';
  const lado = (plaza: string, ls: LineaTrueque[]): string => {
    const aqui = plaza === c.asentamiento.id;
    return `<div class="trato-lado"><h5>${e(datosCiudad(p, plaza).nombre)} entrega<small>${aqui ? 'esta plaza' : 'la otra plaza'}</small></h5><div class="trato-meds">${ls.map((l) => medallon(l, progreso)).join('')}</div></div>`;
  };
  const apagado = c.resideAqui ? '' : ' disabled title="Solo contestan los residentes de esta plaza"';
  const reloj = pendiente ? `⏳ <b>Contestar en ${falta(a.expiraEn, p.instante)}</b>${recibido ? ' · te toca a ti' : ' · espera la respuesta de la otra plaza'}`
    : a.estado === 'activo' ? `⏳ <b>Quedan ${falta(a.expiraEn, p.instante)}</b> para cumplir` : `${ESTADO_ICONO[a.estado]} <b>${ESTADO[a.estado]}</b>`;
  const acciones = pendiente && recibido
    ? `<span class="trato-acciones"><button class="trato-si" type="button" data-trueque-aceptar="${e(a.id)}"${apagado}>✓ Aceptar</button><button class="trato-no" type="button" data-trueque-rechazar="${e(a.id)}"${apagado}>✕ Rechazar</button></span>`
    // solo quien la propuso la retira (Víctor, 2026-12-12): a los demás no se les enseña
    : pendiente && a.propuestoPor === p.heroeId
      ? `<button class="trato-romper" type="button" data-trueque-retirar="${e(a.id)}" title="Retirar la propuesta mientras no la acepten">↩ Retirar la propuesta</button>`
      : '';
  return `<div class="orden-detalle trato" data-trueque-panel="${e(a.id)}"${vista.ver === a.id ? '' : ' hidden'}>
      <h4 class="contrato-titulo">${ESTADO_ICONO[a.estado]} Pacto de trueque</h4>
      <div class="trato-lados">${lado(a.asentamientoAId, a.lineasA)}<span class="trato-sello" aria-label="a cambio de">⇄</span>${lado(a.asentamientoBId, a.lineasB)}</div>
      <div class="trato-pie"><span>${reloj}</span>${acciones}</div>
    </div>`;
}

/** El borrador de la propuesta: el pergamino con lo elegido en cada lado y la boleta oscura con la tira de recursos del lado activo. */
function htmlBorrador(c: ContextoPlaza): string {
  const e = c.escapar;
  const a = c.asentamiento;
  const hay = (r: string): number => Math.floor(a.almacen?.[r]?.cantidad ?? 0);
  const medBorrador = (lado: 'A' | 'B', r: string, n: number): string => `<span class="trato-med borrador${borrador.lado === lado && borrador.elegido === r ? ' elegida' : ''}">
      <button type="button" class="trato-med-boton" data-trueque-elegir="${lado}:${r}" title="Cambiar la cantidad"><i aria-hidden="true">${icono(r)}</i><b>${n || '—'}</b><small>${nombreRec(r)}</small></button>
      <button type="button" class="trato-med-quitar" data-trueque-quitar="${lado}:${r}" aria-label="Quitar ${nombreRec(r)}" title="Quitar">✕</button></span>`;
  const hueco = (lado: 'A' | 'B'): string => (borrador[lado].size < FILAS_POR_LADO ? `<button type="button" class="trato-med vacia" data-trueque-lado="${lado}" title="Añadir a este lado"><i aria-hidden="true">＋</i><small>añadir</small></button>` : '');
  const lado = (l: 'A' | 'B', titulo: string): string => `<div class="trato-lado${borrador.lado === l ? ' activo' : ''}"><h5>${titulo}</h5><div class="trato-meds">${[...borrador[l]].map(([r, n]) => medBorrador(l, r, n)).join('')}${hueco(l)}</div></div>`;
  const recursos = borrador.lado === 'A' ? RECURSOS.filter((r) => hay(r) >= 1) : RECURSOS;
  const lleno = borrador[borrador.lado].size >= FILAS_POR_LADO;
  const tira = recursos.length === 0 ? '<p class="trueque-vacio">No hay nada en el almacén que dar.</p>'
    : `<div class="orden-inventario">${recursos.map((r) => {
      const puesto = borrador[borrador.lado].has(r);
      return `<button class="orden-recurso${puesto ? ' elegido' : ''}" type="button" data-trueque-recurso="${r}" aria-pressed="${puesto}" title="${e(nombreRec(r))}${borrador.lado === 'A' ? `: hay ${hay(r)}` : ''}"${!puesto && lleno ? ' disabled' : ''}><span aria-hidden="true">${icono(r)}</span>${borrador.lado === 'A' ? `<small>${hay(r)}</small>` : ''}</button>`;
    }).join('')}</div>`;
  const el = borrador.elegido && borrador[borrador.lado].has(borrador.elegido) ? borrador.elegido : null;
  const cantidad = el ? `<div class="trato-cantidad"><span>${icono(el)} ${nombreRec(el)}${borrador.lado === 'A' ? `<small>hay ${hay(el)}</small>` : ''}</span><input class="form-input" type="number" min="1" step="1" placeholder="0" aria-label="Cantidad de ${nombreRec(el)}" value="${borrador[borrador.lado].get(el) || ''}" data-trueque-cantidad /></div>`
    : `<p class="trueque-vacio">Toca un recurso para ponerlo en «${borrador.lado === 'A' ? 'Das' : 'Pides'}» (hasta ${FILAS_POR_LADO} por lado).</p>`;
  return `<div class="orden-detalle trato borrador"><h4 class="contrato-titulo">📜 Borrador de pacto</h4>
      <div class="trato-lados">${lado('A', `${e(a.nombre ?? a.id)} entrega`)}<span class="trato-sello apagado" aria-hidden="true">⇄</span>${lado('B', `<span data-trueque-otra>${e(datosCiudad(c.proyeccion, borrador.destino).nombre)}</span> entrega`)}</div>
      <div class="trato-pie"><span>Toca un medallón para cambiar su cantidad.</span><button class="trato-si" type="button" data-trueque-proponer>🤝 Sellar y enviar</button></div>
    </div>
    <div class="orden-boleta ${borrador.lado === 'A' ? 'venta' : 'compra'}">
      <div class="orden-tipos" role="radiogroup"><button class="orden-tipo venta${borrador.lado === 'A' ? ' elegido' : ''}" type="button" data-trueque-lado="A" aria-pressed="${borrador.lado === 'A'}">▲ Das</button><button class="orden-tipo compra${borrador.lado === 'B' ? ' elegido' : ''}" type="button" data-trueque-lado="B" aria-pressed="${borrador.lado === 'B'}">▼ Pides</button></div>
      ${tira}${cantidad}
    </div>`;
}

function html(c: ContextoPlaza): string {
  const p = c.proyeccion;
  const a = c.asentamiento;
  const e = c.escapar;
  const mios = p.acuerdos.filter((x) => x.asentamientoAId === a.id || x.asentamientoBId === a.id);
  const vivos = mios.filter((x) => x.estado === 'propuesto' || x.estado === 'activo');
  const cerrados = mios.filter((x) => x.estado !== 'propuesto' && x.estado !== 'activo');
  const porContestar = vivos.filter((x) => x.estado === 'propuesto' && x.asentamientoBId === a.id);
  // De entrada se abre el primero que espera tu respuesta, si no el primero en curso.
  if (vista.ver === null || !mios.some((x) => x.id === vista.ver)) vista.ver = (porContestar[0] ?? vivos[0])?.id ?? null;
  // Las plazas con las que pactar, de la más cercana a la más lejana (con muchas, la lista tiene tope de alto y se desplaza).
  const lugar = new Map<string, { x: number; y: number }>();
  for (const x of [...p.asentamientos, ...p.asentamientosAvistados]) if (!lugar.has(x.id)) lugar.set(x.id, x.posicion);
  for (const x of p.asentamientosConocidos) if (!lugar.has(x.asentamientoId)) lugar.set(x.asentamientoId, x.posicion);
  lugar.delete(a.id);
  const lejos = (q: { x: number; y: number }): number => Math.hypot(q.x - a.posicion.x, q.y - a.posicion.y);
  const destinos = [...lugar.keys()].sort((x, y) => lejos(lugar.get(x)!) - lejos(lugar.get(y)!));
  if (!destinos.includes(borrador.destino)) borrador.destino = destinos[0] ?? '';
  const nueva = c.resideAqui && destinos.length > 0 ? '<button type="button" class="trato-ficha nueva" data-trueque-nuevo><span class="trato-par" aria-hidden="true">＋</span><span class="trato-ficha-cuerpo"><b>Nuevo trueque</b><small>proponer a otra plaza</small></span></button>' : '';
  const proponer = !c.resideAqui ? '<p class="asent-lado-nota">Solo quien reside en esta plaza propone trueques en su nombre.</p>'
    : destinos.length === 0 ? '<p class="asent-lado-nota">No conoces otra plaza con la que pactar.</p>'
      : `<div class="trueque-destinos" role="radiogroup" aria-label="Con qué plaza" data-trueque-destino>${destinos.map((id) => `<label class="trueque-destino"><input type="radio" name="trueque-destino" value="${e(id)}"${id === borrador.destino ? ' checked' : ''} />${etiquetaCiudad(p, id, e)}</label>`).join('')}</div>
      <div data-trueque-borrador>${htmlBorrador(c)}</div>`;
  return `<div class="cols-completa"><div class="col-completa"><div class="obra-titulo"><span class="faction-kicker">Trueques en curso</span><span class="obra-chip">${vivos.length}</span>${porContestar.length ? `<span class="obra-chip activa" title="Propuestas que esperan tu respuesta">📜 ${porContestar.length} por contestar</span>` : ''}${ayuda('mercado:trueques', 'Un trueque es un pacto entre dos plazas: cada una se compromete a entregar sus líneas, que van en caravanas. No obliga a nadie hasta que la otra plaza dice que sí; una propuesta sin contestar caduca sin castigo y quien la hizo puede retirarla. Aceptado, el plazo corre desde el sí, y vencer sin cumplir resta reputación a cada lado en proporción a lo que dejó sin entregar (Doc 2.7).')}</div>
    <div class="trato-fichas">${nueva}${vivos.map((x) => ficha(x, c)).join('')}</div>
    ${vivos.length === 0 ? '<p class="mapa-lista-vacia">No hay trueques propuestos ni en vigor.</p>' : ''}
    ${cerrados.length === 0 ? '' : `<div class="obra-titulo"><span class="faction-kicker">Cerrados</span><span class="obra-chip">${cerrados.length}</span></div><div class="trato-fichas cerrados">${cerrados.map((x) => ficha(x, c)).join('')}</div>`}
    ${mios.map((x) => pergamino(x, c)).join('')}
</div><div class="col-completa" data-trueque-proponer-col>
    <div class="obra-titulo"><span class="faction-kicker">Proponer un trueque</span>${ayuda('mercado:trueques-proponer', `Elige la plaza; con «▲ Das» o «▼ Pides» eliges el lado y tocas un recurso para ponerlo (hasta ${FILAS_POR_LADO} por lado, sin repetir). Toca un medallón para cambiar su cantidad y ✕ para quitarlo.`)}</div>
    ${proponer}</div></div>`;
}

function cablear(c: ContextoPlaza): void {
  const raiz = c.cuerpo;
  const lanzar = async (boton: HTMLButtonElement, tipo: string, params: object): Promise<string | null> => {
    boton.disabled = true;
    const mensaje = await c.ejecutar(tipo, params);
    boton.disabled = false;
    if (mensaje) mostrarAviso(mensaje, true);
    return mensaje;
  };
  raiz.querySelectorAll<HTMLButtonElement>('[data-trueque-ver]').forEach((b) => b.addEventListener('click', () => {
    vista.ver = b.dataset.truequeVer!;
    raiz.querySelectorAll<HTMLElement>('[data-trueque-panel]').forEach((x) => { x.hidden = x.dataset.truequePanel !== vista.ver; });
    raiz.querySelectorAll<HTMLButtonElement>('[data-trueque-ver]').forEach((x) => { const si = x.dataset.truequeVer === vista.ver; x.classList.toggle('elegida', si); x.setAttribute('aria-pressed', String(si)); });
  }));
  raiz.querySelector<HTMLButtonElement>('[data-trueque-nuevo]')?.addEventListener('click', () => raiz.querySelector<HTMLElement>('[data-trueque-proponer-col]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-trueque-aceptar]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'aceptarTrueque', { acuerdoId: b.dataset.truequeAceptar! })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-trueque-retirar]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'retirarTrueque', { acuerdoId: b.dataset.truequeRetirar! })));
  raiz.querySelectorAll<HTMLButtonElement>('[data-trueque-rechazar]').forEach((b) => b.addEventListener('click', () => void lanzar(b, 'rechazarTrueque', { acuerdoId: b.dataset.truequeRechazar! })));
  raiz.querySelectorAll<HTMLInputElement>('input[name="trueque-destino"]').forEach((r) => r.addEventListener('change', () => {
    borrador.destino = r.value;
    const otra = raiz.querySelector('[data-trueque-otra]');
    if (otra) otra.textContent = datosCiudad(c.proyeccion, r.value).nombre;
  }));
  const caja = raiz.querySelector<HTMLElement>('[data-trueque-borrador]');
  if (caja) cablearBorrador(caja, c, lanzar);
}

/** El borrador se repinta solo (su estado vive en `borrador`); al sellar bien, se vacía. */
function cablearBorrador(caja: HTMLElement, c: ContextoPlaza, lanzar: (b: HTMLButtonElement, tipo: string, params: object) => Promise<string | null>): void {
  const pintar = (enfocar = false): void => {
    caja.innerHTML = htmlBorrador(c);
    cablearBorrador(caja, c, lanzar);
    if (enfocar) caja.querySelector<HTMLInputElement>('[data-trueque-cantidad]')?.focus();
  };
  caja.querySelectorAll<HTMLButtonElement>('[data-trueque-lado]').forEach((b) => b.addEventListener('click', () => { borrador.lado = b.dataset.truequeLado as 'A' | 'B'; borrador.elegido = null; pintar(); }));
  caja.querySelectorAll<HTMLButtonElement>('[data-trueque-recurso]').forEach((b) => b.addEventListener('click', () => {
    const r = b.dataset.truequeRecurso!;
    const lado = borrador[borrador.lado];
    if (lado.has(r) && borrador.elegido === r) { lado.delete(r); borrador.elegido = null; pintar(); return; }
    if (!lado.has(r)) lado.set(r, 0);
    borrador.elegido = r;
    pintar(true);
  }));
  caja.querySelectorAll<HTMLButtonElement>('[data-trueque-elegir]').forEach((b) => b.addEventListener('click', () => {
    const [l, r] = b.dataset.truequeElegir!.split(':') as ['A' | 'B', string];
    borrador.lado = l;
    borrador.elegido = r;
    pintar(true);
  }));
  caja.querySelectorAll<HTMLButtonElement>('[data-trueque-quitar]').forEach((b) => b.addEventListener('click', () => {
    const [l, r] = b.dataset.truequeQuitar!.split(':') as ['A' | 'B', string];
    borrador[l].delete(r);
    if (borrador.elegido === r && borrador.lado === l) borrador.elegido = null;
    pintar();
  }));
  // La cantidad se apunta al escribir y el medallón se pone al día sin repintar (para no perder el foco).
  caja.querySelector<HTMLInputElement>('[data-trueque-cantidad]')?.addEventListener('input', (ev) => {
    const r = borrador.elegido;
    if (!r) return;
    const n = Math.floor(Number((ev.target as HTMLInputElement).value)) || 0;
    borrador[borrador.lado].set(r, n);
    const cifra = caja.querySelector(`[data-trueque-elegir="${borrador.lado}:${r}"] b`);
    if (cifra) cifra.textContent = n ? String(n) : '—';
  });
  const proponer = caja.querySelector<HTMLButtonElement>('[data-trueque-proponer]');
  proponer?.addEventListener('click', async () => {
    const lineas = (l: 'A' | 'B') => [...borrador[l]].map(([recurso, cantidad]) => ({ recurso, cantidad }));
    const lineasA = lineas('A');
    const lineasB = lineas('B');
    if (lineasA.length === 0 || lineasB.length === 0) { mostrarAviso('Cada lado tiene que ofrecer al menos un recurso.', true); return; }
    if ([...lineasA, ...lineasB].some((l) => !(l.cantidad >= 1))) { mostrarAviso('Cada recurso necesita una cantidad de 1 o más.', true); return; }
    if (await lanzar(proponer, 'proponerTrueque', { asentamientoAId: c.asentamiento.id, lineasA, asentamientoBId: borrador.destino, lineasB })) return;
    borrador.A.clear();
    borrador.B.clear();
    borrador.elegido = null;
    borrador.lado = 'A';
    pintar();
  });
}

export const SUBPESTANA_TRUEQUES: SubpestanaPlaza = { id: 'trueques', etiqueta: 'Trueques', html, cablear };
