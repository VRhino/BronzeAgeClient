// Los paneles del mapa grande: a la izquierda y abajo, lo que se enseña; a la derecha, los estandartes y la tablilla con lo que pasa o lo que tocas. El suelo y las marcas, en `mapa/pintar.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import { capasPuestas, cambiarCapa, cultivoPuesto, gruposDeCapas, ponerVista, VISTAS, vistaPuesta } from '../mapa/capas';
import { colorEnElMapa, COLOR_DE_RELACION, plazasDelMapa, type Seleccion } from '../mapa/cosas';
import { COLOR_DE_PARCELA } from '../mapa/cultivos';
import { pintarMapa, tocadas, type OpcionesDelMapa } from '../mapa/pintar';
import { estaParada, rutaCerca, type Ruta } from '../mapa/rutas';
import { sitioDeCerco } from '../mundo/cercos';
import type { Cultivo } from '../mundo/fertilidad';
import { relacionCon, type Relacion } from '../mundo/relacion';
import { APAGADO, faccionColor } from '../paletas';
import type { MapaGenerado } from '../terreno';
import type { Caravana, Ejercito } from '../tiposDominio';
import { degradadoFertilidad, NOMBRE_DE_CULTIVO } from './capasMapa';
import { resideEnPlaza, tieneCargo } from './cargosPlaza';
import { cuandoCorto, diaDe, quedan, reconquistaHasta } from './cercoReglas';
import { cuentaDe, htmlCifras, htmlCuenta, htmlSumas, MIDE, type OrdenDeRutas } from './cuentaDeRutas';
import { confirmar } from './dialogo';
import { rotuloDe } from './eleccionClic';
import { miColumna, tropaDe } from './ejercitos';
import { apuroDe, misCiudades } from './faccionCiudades';
import { nombreDeFaccion } from './faccionLogica';
import { cablearOrden, dibujoDeBandidos, nombreDeBandidos } from './fichaMundo';
import { circuitoDe, nombreDeCaravana, perdidasVisibles } from './flotaLogica';
import type { ContextoFicha } from './ganchos';
import { cuentaAtras, miles } from './juegoVisual';
import { ciudad, lugarDe, nombreDePlaza } from './mercadoComun';
import { htmlParadas, situacionEnRuta } from './mercadoRutas';
import { nombreDeHeroe } from './nombres';
import { htmlTiraPequena, nombreDeTramo } from './ordenPublico';
import { nombreDeBatalla } from './panelBatalla';
import { banda, cinta, cuantos, dato, datos, escapar, lacre, letreroPintado } from './piezas';
import { dibujoDePueblo, nombreDeAvanzada, nombreDePueblo, palabraDeSaqueo, reglasDeAldea, saqueadoAun } from './pueblos';
import { htmlCuenco } from './raciones';
import { pintar } from './repintado';
import { motivoSinEncargo } from './rutasLogica';
import { textoEnTiempoReal } from './estadoCliente';
import { blancoDelEncargo, encargosDelMapa, laTuya, plazoDe, tablones, titulo } from './tablonLogica';
import { alTocar } from './ventanaPlaza';

export interface MandosDelMapa {
  /** Elige una cosa (o ninguna); con `llevar`, la vista va a ella. */
  elegir(sel: Seleccion | null, llevar?: boolean): void;
  /** Cambió lo que se enseña: hay que volver a pintar los paneles y el mapa. */
  alCambiar(): void;
  zoom(direccion: 1 | -1): void;
  cerrar(): void;
  /** Lleva la vista a un punto. */
  ver(punto: { x: number; y: number }): void;
}

type Estandarte = 'noticias' | 'rutas' | 'plazas' | 'ejercitos' | 'encargos';
const TITULO: Record<Estandarte, string> = { noticias: 'Noticias', rutas: 'Rutas de la Facción', plazas: 'Plazas', ejercitos: 'Ejércitos', encargos: 'Encargos' };
const RELACION: Record<Relacion, string> = { tuya: 'Tuya', aliada: 'Aliada', vasallaje: 'Vasallaje', guerra: 'En guerra', neutral: 'Sin guerra', sinFaccion: 'Sin Facción' };
const ENEMIGO = '#e0402f';

/** El grupo de capas abierto (-1, ninguno), si la tablilla está a la vista, qué estandarte enseña y por qué cifra van las rutas. */
const vista = { grupo: -1, abierta: false, estandarte: 'noticias' as Estandarte, orden: 'entregado' as OrdenDeRutas };

/** ¿Cabe todo a la vez? Si no, lo que se abre es una hoja y va de una en una. */
export const ancha = (): boolean => matchMedia('(min-width: 1021px) and (min-height: 521px)').matches;

export const htmlMapaGrande = (deVuelta: string): string => `
  <div class="mg-sellos" role="group" aria-label="Capas del mapa"></div>
  <button type="button" class="mg-sello mg-ver-capas en" data-mg-ver-capas style="--p:360deg"><span class="mg-aro">${dibujoEn('relieve', 34)}</span><small>Capas</small></button>
  <div class="mg-bandeja" hidden></div>
  <div class="mg-leyenda" hidden></div>
  <div class="mg-vistas" role="group" aria-label="Vistas del mapa"></div>
  <button type="button" class="mg-vuelve" data-mg-cerrar>${dibujoA('tu', 34)}<span>${escapar(deVuelta)}</span></button>
  <div class="mg-zoom" role="group" aria-label="Zoom del mapa"><button type="button" data-mg-zoom="1" aria-label="Acercar">+</button><button type="button" data-mg-zoom="-1" aria-label="Alejar">−</button></div>
  <nav class="mg-estandartes" aria-label="Lo que pasa"></nav>
  <section class="losa mg-tablilla" hidden><header><button type="button" class="losa-x mg-atras" data-mg-atras aria-label="Volver a la lista">‹</button><h2></h2><button type="button" class="losa-x" data-mg-plegar aria-label="Cerrar">✕</button></header>${banda}<div class="losa-cuerpo mg-lista"></div><aside class="mu-carta" hidden></aside></section>
  <div class="tip-ficha mg-letrero" hidden></div>`;

/** Lo que tapan los paneles, para centrar en lo que queda libre. */
export function margenesDelMapa(raiz: HTMLElement): { izq: number; der: number; arriba: number; abajo: number } {
  const t = raiz.querySelector<HTMLElement>('.mg-tablilla'), abierta = t && !t.hidden, W = raiz.clientWidth, H = raiz.clientHeight;
  const tira = raiz.querySelector<HTMLElement>('.mapa-eleccion'), carta = raiz.querySelector<HTMLElement>('.eleccion-carta');
  if (tira && carta) {
    const debajo = W <= 760 && H > 520, tapada = tira.offsetTop + tira.offsetHeight + 12 || 16;
    return { izq: 16, der: debajo ? 16 : H > 520 ? 376 : 326, arriba: tapada, abajo: debajo && !carta.hidden ? carta.offsetHeight + 20 : 16 };
  }
  if (abierta && t.offsetWidth > W * 0.8) return { izq: 20, der: 20, arriba: 20, abajo: H - t.offsetTop + 10 };
  return { izq: ancha() ? 100 : 80, der: abierta ? W - t.offsetLeft + 20 : 90, arriba: 60, abajo: 100 };
}

/** El mapa recién abierto: en una pantalla grande, con las noticias al lado. */
export function abrirPaneles(): void { vista.grupo = -1; vista.abierta = ancha(); vista.estandarte = 'noticias'; }
/** Para Esc: cierra la hoja de capas o suelta lo elegido; `false` si no había nada que cerrar. */
export function cerrarPanelDelMapa(sel: Seleccion | null, m: MandosDelMapa): boolean {
  if (sel) m.elegir(null);
  else if (vista.grupo >= 0) { vista.grupo = -1; m.elegir(null); }
  else return false;
  return true;
}

/** Tocar el suelo suelta lo elegido y, donde las capas tapan el mapa, las cierra. */
export function tocarElSuelo(sel: Seleccion | null, m: MandosDelMapa): void { if (sel || !ancha()) cerrarPanelDelMapa(sel, m); }

// ---------------------------------------------------------------- lo pintado, para saber qué se toca

let pintado: { rutas: readonly Ruta[]; escala: number } & ReturnType<typeof pintarMapa> | null = null;
/** Pinta el mapa con la cámara puesta en `ctx`. Dice si aún falta suelo por dibujar. */
export function dibujarMapa(ctx: CanvasRenderingContext2D, mapa: MapaGenerado, p: ProyeccionJugador, escala: number, o: OpcionesDelMapa): boolean {
  pintado = { ...pintarMapa(ctx, mapa, p, escala, o), escala, rutas: o.capas.has('circuitos') ? o.rutas : [] };
  return pintado.falta;
}
/** Lo que hay bajo un punto del mundo, lo de encima primero; si no hay nada, la ruta que pase por ahí. */
export function bajoElPunto(q: { x: number; y: number }): Seleccion[] {
  if (!pintado) return [];
  const l = tocadas(pintado.tocables, ...pintado.aPantalla(q)), ruta = l.length ? null : rutaCerca(pintado.rutas, q, 11 / pintado.escala);
  return ruta ? [{ tipo: 'caravana', id: ruta }] : l;
}
/** Con el ratón encima de algo, su nombre. */
export function cablearLetrero(raiz: HTMLElement, lienzo: HTMLElement, laProyeccion: () => ProyeccionJugador | null, aMundo: (ev: PointerEvent) => { x: number; y: number }): void {
  const el = raiz.querySelector<HTMLElement>('.mg-letrero')!;
  lienzo.addEventListener('pointerleave', () => { el.hidden = true; });
  lienzo.addEventListener('pointermove', (ev) => {
    const p = laProyeccion(), sel = ev.pointerType === 'mouse' && !ev.buttons ? bajoElPunto(aMundo(ev))[0] : undefined;
    el.hidden = !sel || !p;
    lienzo.classList.toggle('sobre', !el.hidden);
    if (!sel || !p) return;
    const ruta = pintado?.rutas.find((r) => r.caravana.id === sel.id)?.caravana, r = rotuloDe(p, sel);
    el.innerHTML = ruta ? letreroPintado(nombreDeCaravana(ruta), [situacionEnRuta(p, ruta)]) : letreroPintado(r.titulo, [escapar(r.detalle)]);
    el.style.left = `${Math.min(raiz.clientWidth - el.offsetWidth - 10, ev.clientX + 16)}px`;
    el.style.top = `${Math.min(raiz.clientHeight - el.offsetHeight - 10, ev.clientY + 16)}px`;
  });
}

// ---------------------------------------------------------------- lo que se enseña

function pintarCapas(raiz: HTMLElement, p: ProyeccionJugador, cultivos: readonly Cultivo[]): void {
  const cargo = tieneCargo(p), grupos = gruposDeCapas(cultivos, cargo), puestas = capasPuestas(cargo), mio = faccionColor(p.faccionId ?? '', p.facciones);
  const sellos = grupos.map((g, i) => { const n = g.capas.filter((c) => puestas.has(c.id)).length; return `<button type="button" class="mg-sello${n ? ' en' : ''}" data-mg-grupo="${i}" aria-expanded="${vista.grupo === i}" style="--p:${Math.round((n / g.capas.length) * 360)}deg"><span class="mg-aro">${dibujoEn(g.dibujo, 40, mio)}</span><small>${g.nombre}</small></button>`; }).join('');
  pintar(raiz.querySelector<HTMLElement>('.mg-sellos')!, sellos);
  raiz.classList.toggle('con-capas', vista.grupo >= 0);
  const bandeja = raiz.querySelector<HTMLElement>('.mg-bandeja')!, g = grupos[vista.grupo];
  bandeja.hidden = !g;
  if (g) {
    const pactos = [...new Set(plazasDelMapa(p, puestas).map((a) => a.faccionId))].filter((f) => f && !f.startsWith('sin-')).map((f) => [f, relacionCon(p, f)] as const).sort((a, b) => ORDEN.indexOf(a[1]) - ORDEN.indexOf(b[1]));
    pintar(bandeja, `<nav class="mg-grupos" aria-label="Grupos de capas">${sellos}</nav><header><h2>${g.nombre}</h2><button type="button" class="losa-x" data-mg-cerrar-capas aria-label="Cerrar">✕</button></header>
      <div class="mg-piezas${g.capas.length > 6 ? ' mucha' : ''}">${g.capas.map((c) => `<button type="button" class="mg-pieza" data-mg-capa="${c.id}" aria-pressed="${puestas.has(c.id)}">${dibujoEn(c.dibujo, 58, c.enemiga ? ENEMIGO : mio)}<span>${c.nombre}</span></button>`).join('')}</div>
      ${g.nombre === 'Política' && pactos.length ? `<div class="mg-pactos">${pactos.map(([f, r]) => `<div>${dibujoEn('territorio', 34, puestas.has('relaciones') ? COLOR_DE_RELACION[r] : faccionColor(f, p.facciones))}<span><b>${escapar(nombreDeFaccion(p, f))}</b>${RELACION[r]}</span></div>`).join('')}</div>` : ''}
      ${g.nombre === 'Plazas' && cargo ? '<p>La raya bajo el nombre de cada plaza es su Orden: verde va bien, rojo se levanta.</p>' : ''}`);
  }
  const cultivo = cultivoPuesto(cultivos), color = (fondo: string, texto: string): string => `<span><i style="background:${fondo}"></i>${texto}</span>`, leyenda = raiz.querySelector<HTMLElement>('.mg-leyenda')!;
  const html = (cultivo ? `<b>${NOMBRE_DE_CULTIVO[cultivo].nombre}</b><span><i class="larga" style="background:${degradadoFertilidad(reglasDeAldea().fertilidadMinima)}"><u style="left:${(reglasDeAldea().fertilidadMinima * 100).toFixed(1)}%"></u></i>De yerma a fértil; desde la raya cabe una aldea</span>` : '')
    + (puestas.has('parcelas') ? `<b>Bosque</b>${color(COLOR_DE_PARCELA.libre[0], 'Libre')}${color(COLOR_DE_PARCELA.ocupada[0], 'Con Leñera')}${color(COLOR_DE_PARCELA.ajena[0], 'De otra Facción')}` : '');
  leyenda.hidden = !html;
  pintar(leyenda, html);
  const ahora = vistaPuesta();
  pintar(raiz.querySelector<HTMLElement>('.mg-vistas')!, Object.entries(VISTAS).map(([n, v]) => `<button type="button" data-mg-vista="${n}" aria-pressed="${n === ahora}">${dibujoEn(v.dibujo, 38, mio)}<span>${n}</span></button>`).join(''));
}

// ---------------------------------------------------------------- las listas de la tablilla

const ORDEN: Relacion[] = ['tuya', 'aliada', 'vasallaje', 'guerra', 'neutral', 'sinFaccion'];
const toca = (tipo: string, id: string): string => `data-mg-toca="${escapar(tipo)}:${escapar(id)}"`;
/** Una fila que se toca. */
const fila = (tipo: string, id: string, dibujo: string, titulo: string, texto: string, sello = '', grave = false): string =>
  `<button type="button" class="nota${grave ? ' grave' : ''}" ${toca(tipo, id)}><span class="nota-dib">${dibujo}</span><span class="nota-tx"><b>${escapar(titulo)}</b><span>${texto}</span></span>${sello}</button>`;
const nadie = (texto: string): string => `<p class="mg-nada">${texto}</p>`;

function noticias(p: ProyeccionJugador): string[] {
  const l: string[] = [], cargo = tieneCargo(p), color = colorEnElMapa(p, false), quien = (f: string | null | undefined): string => (f ? nombreDeFaccion(p, f) : 'Alguien'), vistas = plazasDelMapa(p, new Set());
  for (const b of p.batallas ?? []) { const donde = vistas.find((a) => a.sel.id === b.contexto['asentamientoId'])?.nombre; l.push(fila('batalla', b.battleId, dibujoEn('batalla', 52), nombreDeBatalla(b).replace(/^Evento: .*/, 'Batalla contra bandidos') + (donde && b.contexto.tipo !== 'retoma' ? ` en ${donde}` : ''), b.ladoPropio ? 'Luchas en ella.' : b.estado === 'convocando' ? 'Aún se puede entrar.' : 'Ya están luchando.', b.estado === 'convocando' && b.convocatoriaHasta !== undefined ? lacre(cuentaAtras(b.convocatoriaHasta) || 'Ya', 'r') : '', true)); }
  for (const c of p.cercos ?? []) l.push(fila('cerco', c.id, dibujoEn('cerco', 54, color(c.atacanteId)), `${quien(c.atacanteId)} cerca ${vistas.find((a) => a.sel.id === c.asentamientoId)?.nombre ?? 'una plaza'}`, c.cita ? 'Ya han dicho cuándo asaltan.' : 'Aún no han dicho cuándo asaltan.', c.cita ? lacre(cuandoCorto(c.cita.en), 'r') : '', c.defensoraId === p.faccionId));
  for (const a of vistas) {
    if (a.pasa.tomada) l.push(fila('asentamiento', a.sel.id, dibujoEn('tomada', 52), `${a.nombre}, en manos rebeldes`, 'Hay que retomarla luchando.', '', a.faccionId === p.faccionId));
    else if (a.pasa.levantamiento) l.push(fila('asentamiento', a.sel.id, dibujoEn('levanta', 52), `${a.nombre} se levanta`, 'Los rebeldes salen a la calle si no la calman antes.', lacre(cuentaAtras(a.pasa.levantamiento.batallaEn) || 'Ya', 'r'), a.faccionId === p.faccionId));
    const re = reconquistaHasta(p, a.pasa);
    if (a.pasa.abandonada) { const cae = cuentaAtras(a.pasa.abandonada.pierdeNivelEn); l.push(fila('asentamiento', a.sel.id, dibujoEn(a.dibujo, 52, APAGADO), `${a.nombre}, abandonada`, a.nivel > 1 ? 'Pierde un nivel cada día.' : 'Al caer, su tierra queda libre.', cae ? lacre(cae, 'a') : '')); }
    if (re !== undefined) l.push(fila('asentamiento', a.sel.id, dibujoEn(a.dibujo, 52, a.color), `${a.nombre} era vuestra`, `Podéis reconquistarla hasta ${diaDe(re)}.`, lacre(quedan(re), 'v')));
  }
  for (const e of p.ejercitosAvistados ?? []) if (e.teSigue || relacionCon(p, e.faccionId) === 'guerra') l.push(fila(e.enFormacion ? 'formacion' : 'ejercitoAjeno', e.id, dibujoEn('ejercitoEn', 54, color(e.faccionId)), e.teSigue ? `${quien(e.faccionId)} te persigue` : `Tropas de ${quien(e.faccionId)}`, `${cuantos(e.participantes, 'héroe')} ${e.enMarcha ? 'en marcha' : 'a la vista'}.`, '', Boolean(e.teSigue)));
  const nuestra = (madreId: string): boolean => (p.plazasPropias ?? []).some((a) => a.id === madreId), ocupada = 'Ocupada: no trabaja hasta que la liberéis.', resiste = 'Hay resistencia: rinde menos.';
  for (const x of p.pueblos ?? []) if (x.incidente && nuestra(x.madreId)) l.push(fila('puebloMapa', x.id, dibujoEn(dibujoDePueblo(x), 50, APAGADO), nombreDePueblo(x), x.incidente.tipo === 'ocupacion' ? ocupada : resiste, '', x.incidente.tipo === 'ocupacion'));
  for (const x of p.pueblos ?? []) { const hasta = saqueadoAun(p, x); if (hasta !== undefined && !x.incidente && nuestra(x.madreId)) l.push(fila('puebloMapa', x.id, dibujoEn(dibujoDePueblo(x), 50, APAGADO), nombreDePueblo(x), `${palabraDeSaqueo(x)}: ni vigila ni sujeta la frontera.`, lacre(cuentaAtras(hasta), 'a'))); }
  for (const x of p.avanzadas ?? []) if (x.incidente?.tipo === 'ocupacion' && nuestra(x.madreId)) l.push(fila('avanzadaMapa', x.id, dibujoEn('o-avanzada', 50, APAGADO), nombreDeAvanzada(x.etapa), 'Ocupada: no vigila hasta que la liberéis.', '', true));
  if (!cargo) return l;
  for (const a of p.plazasPropias ?? []) {
    if (a.comida && a.comida.estado !== 'bien') l.push(fila('asentamiento', a.id, dibujoEn('hambre', 50), `${a.nombre ?? 'Una plaza'} pasa hambre`, `Tiene comida para ${Math.round(a.comida.coberturaMedia * 100)} de cada 100 vecinos.`));
    for (const x of perdidasVisibles(a, p)) l.push(fila('asentamiento', a.id, dibujoEn('caravana', 52, APAGADO), `Perdida: ${nombreDeCaravana({ id: x.caravanaId, nombre: x.nombre })}`, `Era de ${escapar(a.nombre ?? 'una plaza')}, hace ${textoEnTiempoReal(p.instante - x.perdidaEn)}.`));
  }
  for (const c of p.caravanas) if (c.encargo && estaParada(c)) l.push(fila('caravana', c.id, dibujoEn('caravana', 52, color(p.faccionId)), `${nombreDeCaravana(c)} no sale`, `${situacionEnRuta(p, c)}.`, lacre('Parada', 'a')));
  return l;
}

/** Las plazas de una ruta en fila, y el carro por el tramo en el que va. */
function circuito(p: ProyeccionJugador, c: Caravana): string {
  const { plazas, actual } = circuitoDe(c)!, n = plazas.length, en = (i: number): number => 13 + (i * 74) / (n - 1), va = c.estado === 'en_transito' || c.estado === 'retornando', desde = en((actual + n - 1) % n);
  return `<span class="mg-circuito"><svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="M13 5H87"/>${n > 2 ? '<path d="M87 5C87 24 13 24 13 5"/>' : ''}</svg>${plazas.map((id, i) => `<span style="left:${en(i)}%">${ciudad(p, id, n > 4 ? 28 : 38)}<small>${nombreDePlaza(p, id)}</small></span>`).join('')}<i class="${va && desde > en(actual) ? 'vuelve' : ''}" style="left:${va ? (desde + en(actual)) / 2 : en(actual) + 11}%">${dibujoA(c.escoltaIds?.length || c.escoltaMercenarios?.length ? 'caravanaEscolta' : 'caravana', 24, faccionColor(p.faccionId ?? '', p.facciones))}</i></span>`;
}
function listaDeRutas(p: ProyeccionJugador, rutas: readonly Ruta[]): string {
  const sello = (r: Ruta, robos: number): string => (estaParada(r.caravana) ? lacre('Parada', 'a') : robos ? lacre(cuantos(robos, 'robo'), 'r') : r.amenazan.length ? lacre('Peligro', 'r') : lacre('Bien', 'v'));
  const l = rutas.map((r) => ({ r, c: cuentaDe(r.caravana, p.instante) })).sort((a, b) => MIDE[vista.orden](b.c) - MIDE[vista.orden](a.c));
  return l.length ? htmlSumas(p, l.map((x) => x.c), vista.orden) + l.map(({ r, c }) => `<button type="button" class="mg-contrato" ${toca('caravana', r.caravana.id)}><b>${escapar(nombreDeCaravana(r.caravana))}</b>${sello(r, c.robos.length)}${circuito(p, r.caravana)}<small>${situacionEnRuta(p, r.caravana)}</small>${htmlCifras(c)}</button>`).join('')
    : nadie('Ninguna caravana tiene ruta. Se trazan en el Mercado de cada plaza.');
}

function listaDePlazas(p: ProyeccionJugador): string {
  const cargo = tieneCargo(p), suyas = misCiudades(p), otras = plazasDelMapa(p, new Set()).filter((a) => a.faccionId !== p.faccionId).sort((a, b) => ORDEN.indexOf(relacionCon(p, a.faccionId)) - ORDEN.indexOf(relacionCon(p, b.faccionId)) || b.nivel - a.nivel || a.nombre.localeCompare(b.nombre));
  return `${suyas.map((a, i) => { const apuro = apuroDe(p, a), g = a.cargos?.gobernadorId; return `<button type="button" class="nota mg-plaza${apuro ? ' grave' : ''}" ${toca('asentamiento', a.id)}><span class="nota-dib">${ciudad(p, a.id, 58)}</span><span class="nota-tx"><b>${escapar(a.nombre ?? a.id)}</b>${apuro ? `<strong>${escapar(apuro)}</strong>` : ''}${cargo && !a.tomada ? `${htmlTiraPequena(a, `mg${i}`)}${a.comida ? htmlCuenco(a.comida, `mg${i}`) : ''}` : `<span>${g ? `Gobierna ${escapar(nombreDeHeroe(p, g))}` : 'Sin Gobernador'}</span>`}</span></button>`; }).join('')}
    ${otras.length ? `${suyas.length ? cinta('Más allá de vuestras fronteras') : ''}<div class="mg-ajenas">${otras.map((a) => `<button type="button" ${toca('asentamiento', a.sel.id)}>${ciudad(p, a.sel.id, 50)}<b>${escapar(a.nombre)}</b><small>${RELACION[relacionCon(p, a.faccionId)]}</small></button>`).join('')}</div>` : ''}`
    + (suyas.length || otras.length ? '' : nadie('Aún no conoces ninguna plaza.'));
}

const guerreros = (n: number, color: string, enemigo = false): string => `<span class="mg-hueste">${dibujoA(enemigo ? 'columnaEn' : 'columna', 44, color).repeat(Math.min(6, n))}</span>`;
function listaDeEjercitos(p: ProyeccionJugador): string {
  const color = colorEnElMapa(p, false), mia = miColumna(p);
  const hombres = (e: Ejercito): number | null => { const t = e.participantes.map((x) => tropaDe(p, e, x.heroeId)); return t.includes(null) ? null : t.flat().reduce((s, x) => s + x!.cantidad, 0); };
  const una = (tipo: string, id: string, titulo: string, tropa: string, soldados: number | null, dice: string): string => `<button type="button" class="mg-ejercito" ${toca(tipo, id)}><b>${escapar(titulo)}</b><span>${tropa}<i><b>${soldados === null ? '?' : miles(soldados)}</b>soldados</i></span><small>${dice}</small></button>`;
  const anda = (si: boolean): string => (si ? 'En marcha' : 'Quieto en el campo');
  const nuestros = p.ejercitos.filter((e) => !e.dentroDe).sort((a, b) => Number(b === mia) - Number(a === mia) || b.participantes.length - a.participantes.length)
    .map((e) => una(e === mia ? 'tu' : e.formacion ? 'formacion' : 'ejercito', e.id, e === mia ? 'Tu columna' : `${e.tipo === 'ejercito' ? 'Ejército' : e.formacion ? 'Formación' : 'Columna'} de ${nombreDeHeroe(p, e.liderId ?? e.participantes[0]?.heroeId ?? '')}`, e === mia && e.participantes.length < 2 ? dibujoA('tu', 48, color(e.faccionId)) : guerreros(e.participantes.length, color(e.faccionId)), hombres(e), e.enBatalla ? 'Luchando' : anda(e.estado !== 'estacionado')));
  const avistados = (cuales: Relacion[]): string[] => (p.ejercitosAvistados ?? []).filter((e) => cuales.includes(relacionCon(p, e.faccionId)))
    .map((e) => una(e.enFormacion ? 'formacion' : 'ejercitoAjeno', e.id, e.faccionId ? nombreDeFaccion(p, e.faccionId) : 'Sin Facción', guerreros(e.participantes, color(e.faccionId), cuales[0] === 'guerra'), null, anda(Boolean(e.enMarcha))));
  const grupo = (titulo: string, l: string[]): string => (l.length ? cinta(titulo) + l.join('') : '');
  return `${grupo('Los vuestros', nuestros)}${grupo('En guerra con vosotros', avistados(['guerra']))}${grupo('Aliados', avistados(['aliada', 'vasallaje']))}${grupo('Otros a la vista', avistados(['neutral', 'sinFaccion', 'tuya']))}` || nadie('No hay nadie en el campo, que tú sepas.');
}

function listaDeEncargos(p: ProyeccionJugador): string {
  return encargosDelMapa(p).flatMap(({ d, e }) => {
    const b = blancoDelEncargo(p, d, e.objetivo), plazo = plazoDe(p, e.hasta);
    return b.donde ? [fila(b.sel.tipo, b.sel.id, dibujoEn(b.dibujo, 52, b.color), titulo(e.objetivo, b), `${d.tipo === 'faccion' ? 'De la Facción' : d.tipo === 'cerco' ? 'De vuestro cerco' : `De ${nombreDePlaza(p, d.id)}`}, ${plazo.ya ? `quedan ${plazo.texto}` : `hasta ${plazo.texto}`}.`, laTuya(p, e) ? lacre('Tuyo', 'a') : '')] : [];
  }).join('') || nadie('Nadie pide nada ahora mismo.');
}

/** Repinta los paneles con lo de ahora. `titulo`, el de la carta de lo elegido. */
export function pintarPaneles(raiz: HTMLElement, p: ProyeccionJugador, titulo: string | null, cultivos: readonly Cultivo[], rutas: readonly Ruta[]): void {
  if (titulo !== null) { vista.abierta = true; if (!ancha()) vista.grupo = -1; }
  if (vista.estandarte === 'rutas' && !tieneCargo(p)) vista.estandarte = 'noticias';
  pintarCapas(raiz, p, cultivos);
  const mio = faccionColor(p.faccionId ?? '', p.facciones), l = noticias(p), tablilla = raiz.querySelector<HTMLElement>('.mg-tablilla')!, lista = raiz.querySelector<HTMLElement>('.mg-lista')!;
  raiz.classList.toggle('con-tablilla', vista.abierta);
  tablilla.hidden = !vista.abierta;
  const pendon = (id: Estandarte, nombre: string, d: string, cuenta = 0): string => `<button type="button" data-mg-estandarte="${id}" aria-pressed="${vista.abierta && vista.estandarte === id}">${dibujoEn(d, 38, mio)}<small>${nombre}</small>${cuenta ? `<b class="pz-cuenta">${cuenta}</b>` : ''}</button>`;
  pintar(raiz.querySelector<HTMLElement>('.mg-estandartes')!, `${pendon('noticias', 'Noticias', 'levanta', l.length)}${tieneCargo(p) ? pendon('rutas', 'Rutas', 'caravanaEscolta') : ''}${pendon('plazas', 'Plazas', 'ciudad3')}${pendon('ejercitos', 'Ejércitos', 'ejercito')}${tablones(p).length ? pendon('encargos', 'Encargos', 'encargo') : ''}`);
  if (!vista.abierta) return;
  tablilla.querySelector('h2')!.textContent = titulo ?? TITULO[vista.estandarte];
  tablilla.querySelector<HTMLElement>('.mg-atras')!.hidden = titulo === null;
  lista.hidden = titulo !== null;
  if (titulo !== null) return;
  pintar(lista, vista.estandarte === 'noticias' ? l.join('') || nadie('Todo está en calma, que tú sepas.') : vista.estandarte === 'rutas' ? listaDeRutas(p, rutas) : vista.estandarte === 'plazas' ? listaDePlazas(p) : vista.estandarte === 'encargos' ? listaDeEncargos(p) : listaDeEjercitos(p), undefined, vista.estandarte);
}

export function cablearMapaGrande(raiz: HTMLElement, m: MandosDelMapa): void {
  const cambia = (hacer: () => void): void => { hacer(); m.alCambiar(); };
  const grupo = (i: number): void => cambia(() => { vista.grupo = vista.grupo === i ? -1 : i; if (vista.grupo >= 0 && !ancha()) vista.abierta = false; });
  raiz.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest<HTMLElement>('button');
    if (!b || !raiz.contains(b)) return;
    const d = b.dataset;
    if (d.mgGrupo !== undefined) grupo(Number(d.mgGrupo));
    else if (d.mgVerCapas !== undefined) grupo(vista.grupo >= 0 ? vista.grupo : 0);
    else if (d.mgCerrarCapas !== undefined) grupo(vista.grupo);
    else if (d.mgCapa) cambia(() => cambiarCapa(d.mgCapa!));
    else if (d.mgVista) cambia(() => ponerVista(d.mgVista!));
    else if (d.mgZoom) m.zoom(Number(d.mgZoom) > 0 ? 1 : -1);
    else if (d.mgCerrar !== undefined) m.cerrar();
    else if (d.mgEstandarte) { const id = d.mgEstandarte as Estandarte; vista.abierta = !vista.abierta || vista.estandarte !== id; vista.estandarte = id; if (vista.abierta && !ancha()) vista.grupo = -1; m.elegir(null); }
    else if (d.mgAtras !== undefined) m.elegir(null);
    else if (d.mgPlegar !== undefined) { vista.abierta = false; m.elegir(null); }
    else if (d.mgOrden) cambia(() => { vista.orden = d.mgOrden as OrdenDeRutas; });
    else if (d.mgVer) { const [x, y] = d.mgVer.split(',').map(Number); m.ver({ x: x!, y: y! }); }
    else if (d.mgToca) { const i = d.mgToca.indexOf(':'); m.elegir({ tipo: d.mgToca.slice(0, i), id: d.mgToca.slice(i + 1) }, true); }
  });
}

// ---------------------------------------------------------------- lo que la carta añade en el mapa a quien tiene cargo

const caravanaEn = (p: ProyeccionJugador, r: Ruta): string => fila('caravana', r.caravana.id, dibujoEn(r.caravana.escoltaIds?.length ? 'caravanaEscolta' : 'caravana', 48, faccionColor(p.faccionId ?? '', p.facciones)), nombreDeCaravana(r.caravana), `${situacionEnRuta(p, r.caravana)}.`);

export function htmlDeCargo(p: ProyeccionJugador, sel: Seleccion, rutas: readonly Ruta[]): string {
  if (!tieneCargo(p)) return '';
  const meter = (html: string): string => (html ? `<section class="mg-mas vp">${html}</section>` : '');
  if (sel.tipo === 'asentamiento') {
    const a = p.plazasPropias?.find((x) => x.id === sel.id), pasan = rutas.filter((r) => r.plazas.includes(sel.id)), g = a?.cargos?.gobernadorId;
    const vecinos = Object.values(a?.poblacion ?? {}).reduce((t, n) => t + Math.floor(n), 0), guarnicion = (a?.guarnicion ?? []).reduce((t, x) => t + x.cantidad, 0);
    return meter(`${a ? `${a.ordenPublico && !a.tomada ? `${cinta(`Orden: ${nombreDeTramo(a.ordenPublico.estado)}`)}${htmlTiraPequena(a, 'mgf')}` : ''}${a.comida ? `<div class="mg-comida">${htmlCuenco(a.comida, 'mgf')}<span>Comida para ${Math.round(a.comida.coberturaMedia * 100)} de cada 100 vecinos.</span></div>` : ''}${cinta(g ? `Gobierna ${nombreDeHeroe(p, g)}` : 'Sin Gobernador')}${datos(dato(miles(vecinos), 'vecinos'), dato(miles(guarnicion), 'en la guarnición'))}` : ''}
      ${pasan.length ? `${cinta('Caravanas que pasan')}${pasan.map((r) => caravanaEn(p, r)).join('')}` : ''}`.trim());
  }
  if (sel.tipo === 'campamento') {
    const suyas = rutas.filter((r) => r.amenazan.includes(sel.id));
    return meter(suyas.length ? `${cinta(suyas.length === 1 ? 'Amenazan esta ruta' : 'Amenazan estas rutas')}${suyas.map((r) => caravanaEn(p, r)).join('')}` : '');
  }
  const r = sel.tipo === 'caravana' ? rutas.find((x) => x.caravana.id === sel.id) : undefined;
  if (!r) return '';
  const c = r.caravana, k = c.encargo!, casa = p.plazasPropias?.find((a) => a.id === c.origenAsentamientoId), motivo = casa ? motivoSinEncargo(p, casa, resideEnPlaza(p, casa)) : '', acechan = (p.campamentosBandidos ?? []).filter((b) => r.amenazan.includes(b.id));
  return meter(`${cinta(k.modo === 'ruta' ? 'Sus paradas' : 'Su envío')}${htmlParadas(p, c)}<p>${situacionEnRuta(p, c)}.</p>${htmlCuenta(cuentaDe(c, p.instante), p.instante)}
    ${acechan.length ? `${cinta('Bandidos en su camino')}${acechan.map((b) => fila('campamento', b.id, dibujoEn(`bandidos${dibujoDeBandidos(b.nivel)}`, 46), nombreDeBandidos(b.nivel), `Poder ${miles(b.poder)}.`)).join('')}` : ''}
    ${motivo === null && !k.cancelado ? `<div class="vp-linea2">${k.modo === 'ruta' && !k.detener ? '<button type="button" class="vp-liso" data-mg-ultima>Última vuelta</button>' : ''}<button type="button" class="vp-liso mal" data-mg-ya>Volver ya</button></div>` : motivo ? `<p class="mg-porque">${escapar(motivo)}</p>` : ''}`);
}
/** Mete lo del cargo con lo demás de la carta y cablea sus órdenes. */
export function cablearDeCargo(cont: HTMLElement, p: ProyeccionJugador, sel: Seleccion, ctx: ContextoFicha): void {
  const mas = cont.querySelector('.mg-mas');
  if (mas) cont.querySelector('.losa-cuerpo')?.append(mas);
  const params = { caravanaId: sel.id };
  cablearOrden(cont, '[data-mg-ultima]', ctx, 'detenerEncargo', params, () => ctx.aviso('Acaba esta vuelta y se queda en casa.'));
  alTocar(cont, 'data-mg-ya', async (_v, b) => {
    const c = p.caravanas.find((x) => x.id === sel.id);
    if (!c || !(await confirmar(`No comercia más y viene derecha a ${nombreDePlaza(p, c.origenAsentamientoId)} con lo que lleve.`, { titulo: '¿Que vuelva ya?', aceptar: 'Que vuelva', peligro: true }))) return;
    b.toggleAttribute('disabled', true);
    ctx.fallo(await ctx.ejecutar('cancelarEncargo', params));
    b.toggleAttribute('disabled', false);
  });
}

/** Dónde está lo elegido: para una ruta, por dónde pasa. */
export function sitioDe(p: ProyeccionJugador, sel: Seleccion, rutas: readonly Ruta[]): { x: number; y: number }[] {
  const r = sel.tipo === 'caravana' && tieneCargo(p) ? rutas.find((x) => x.caravana.id === sel.id) : undefined;
  if (r) return r.plazas.flatMap((id) => lugarDe(p, id) ?? []);
  const cerco = sel.tipo === 'cerco' ? p.cercos?.find((c) => c.id === sel.id) : undefined;
  if (cerco) return [sitioDeCerco(p, cerco)];
  const cosas = [p.batallas?.map((b) => ({ id: b.battleId, posicion: b.punto })), p.ejercitos, p.ejercitosAvistados, p.caravanas, p.caravanasAvistadas, p.pueblos, p.avanzadas, p.obrasDeMapa, p.alijos, p.campamentosMercenarios, p.campamentosBandidos] as { id: string; posicion?: { x: number; y: number }; posicionActual?: { x: number; y: number } }[][];
  const x = cosas.flatMap((l) => l ?? []).find((y) => y.id === sel.id), donde = x?.posicionActual ?? x?.posicion ?? lugarDe(p, sel.id);
  return donde ? [donde] : [];
}
