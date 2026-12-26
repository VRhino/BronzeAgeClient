// Territorio: el mapa de la zona de la plaza, con lo que tiene fuera de la muralla, y debajo la ficha de lo que se toca o de lo que se va a marcar. De visita, solo lo que se ve desde fuera.
import { bloqueDeDatos } from '../apiCliente';
import { dibujoA, dibujoDeNodo } from '../dibujos/dibujos';
import type { Cultivo } from '../mundo/fertilidad';
import { pintarFondo } from '../mapa/pintar';
import type { AvanzadaDeMapa, ObraDeMapa, Point, PuebloDeMapa } from '../tiposDominio';
import { dibujoDeAvanzada, nombreDeEtapa, reglasDeObra } from './avanzadas';
import { estadoCliente } from './estadoCliente';
import { LLEVAR, cablearFicha, etapas, fichaDeAvanzada, fichaDeNodo, fichaDeObra, fichaDePueblo, plegar } from './fichaTerritorio';
import type { ContextoPlaza } from './ganchos';
import { ocupada } from './incidentes';
import { duracion } from './juegoVisual';
import { acto, cinta, escapar, lacre } from './piezas';
import {
  NOMBRE_DE_NODO, capaQueFalta, costeDeAldeaNueva, costeDeExtractorNuevo, cultivosPosibles, cupo, cupoDeAvanzadas, dibujoDePueblo, esDeMiFaccion, faltan, fueraDe,
  nodosDeLaZona, nodosLibres, nombreDeObra, nombreSinNivel, parcelasDeLaZona, reglasDeAldea, reglasDePueblos, sitiosDeLaPlaza, type NodoLibre } from './pueblos';
import { elegirSitioDeAldea, elegirSitioDeAtalaya } from './elegirSitio';
import { alTocar, cifra, enPuntos, fila, mandar, precio, reloj } from './ventanaPlaza';

type Nuevo = 'aldea' | 'mina' | 'avanzada';
/** Lo abierto bajo el mapa: algo de fuera (su id), algo nuevo por marcar o nada. Se olvida al cambiar de plaza. */
let plaza = '', abierto = '', nuevo: Nuevo | '' = '';
let cultivoNuevo: Cultivo = 'trigo', nodoNuevo = '';

// ---------------------------------------------------------------- el mapa

interface Lugar { id: string; punto: Point; dibujo: string; alto: number; nombre: string; nivel?: number; mal?: string }

const malDe = (x: PuebloDeMapa | AvanzadaDeMapa): string => (x.batallaId ? 'Ataque' : ocupada(x) ? 'Rebeldes' : x.incidente ? 'Resistencia' : 'enRuinas' in x && x.enRuinas ? 'En ruinas' : '');
const parada = (o: ObraDeMapa): boolean => o.terminaEn === undefined && Object.keys(faltan(o)).length > 0;

function lugares({ proyeccion: p, asentamiento: a }: ContextoPlaza): Lugar[] {
  const { pueblos, avanzadas, obras } = fueraDe(p, a), mia = esDeMiFaccion(p, a), conPueblo = new Set(pueblos.map((x) => x.nodoId));
  const nodos = mia ? nodosLibres(p, a) : nodosDeLaZona(a).filter((n) => !conPueblo.has(n.id));
  return [
    { id: '', punto: a.posicion, dibujo: `ciudad${a.nivelActual ?? a.nivel}`, alto: 60, nombre: a.nombre ?? 'La plaza' },
    ...pueblos.map((x) => ({ id: x.id, punto: x.posicion, dibujo: dibujoDePueblo(x), alto: 42, nombre: nombreSinNivel(x), nivel: mia ? x.nivelAldea ?? 1 : undefined, mal: malDe(x) })),
    ...avanzadas.map((x) => ({ id: x.id, punto: x.posicion, dibujo: x.enRuinas ? 'ruinas' : dibujoDeAvanzada(x.etapa), alto: 50, nombre: nombreDeEtapa(x.etapa), mal: malDe(x) })),
    ...(mia ? obras : []).map((o) => ({ id: o.id, punto: o.posicion, dibujo: 'o-obra', alto: 42, nombre: nombreDeObra(o, p), mal: parada(o) ? 'Parada' : '' })),
    ...nodos.map((n) => ({ id: n.id, punto: n.posicion, dibujo: dibujoDeNodo(n.tipo), alto: 27, nombre: NOMBRE_DE_NODO[n.tipo]?.[0] ?? n.tipo })),
  ];
}

/** El ancho con el que se reparten los dibujos para que no se pisen; con la ventana más estrecha encogen a la vez. */
const ANCHO = 560;
/** El trozo de mundo que se ve: la zona entera, y más cuanto más sobra; un mapa más alto enseña más mundo, a la misma escala. */
function encuadre({ asentamiento: a }: ContextoPlaza, puntos: Point[], proporcion: number): { x: number; y: number; ancho: number; alto: number } {
  const todos = [...(a.zonaReal ?? []).flat(), ...puntos], xs = todos.map((q) => q.x), ys = todos.map((q) => q.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const ancho = Math.max(12, x1 - x0, (y1 - y0) * Math.max(proporcion, PROPORCION.entero)) * 1.12, alto = ancho / proporcion;
  return { x: (x0 + x1 - ancho) / 2, y: (y0 + y1 - alto) / 2, ancho, alto };
}

/** Aparta los dibujos que se pisarían; la plaza (el primero) no se mueve. */
function repartir(l: { x: number; y: number; alto: number }[], alto: number): void {
  for (let vuelta = 0; vuelta < 40; vuelta++) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i]!, b = l[j]!, dx = b.x - a.x || 0.1, dy = b.y - a.y, d = Math.hypot(dx, dy), falta = (a.alto + b.alto) * 0.48 - d;
    if (falta <= 0) continue;
    const mueve = i === 0 ? 0 : falta / 2;
    a.x -= (dx / d) * mueve; a.y -= (dy / d) * mueve; b.x += (dx / d) * (falta - mueve); b.y += (dy / d) * (falta - mueve);
  }
  for (const q of l.slice(1)) { q.x = Math.max(26, Math.min(ANCHO - 26, q.x)); q.y = Math.max(30, Math.min(alto - 22, q.y)); }
}

/** El ancho entre el alto del mapa en una pantalla baja; en las altas ocupa esa parte del alto. */
const PROPORCION = { entero: 1.9, bajo: 2.5 }, DEL_ALTO = { entero: 0.46, bajo: 0.36 };
function proporcion(): number {
  const como = abierto || nuevo ? 'bajo' : 'entero';
  return Math.min(PROPORCION[como], Math.round((ANCHO / (globalThis.innerHeight * DEL_ALTO[como])) * 100) / 100 || Infinity);
}

function mapita(c: ContextoPlaza, l: Lugar[]): string {
  const { proyeccion: p, asentamiento: a } = c, prop = proporcion(), m = encuadre(c, l.map((x) => x.punto), prop), alto = ANCHO / prop;
  const en = (q: Point): { x: number; y: number } => ({ x: ((q.x - m.x) / m.ancho) * ANCHO, y: ((q.y - m.y) / m.alto) * alto }), n1 = (v: number): string => v.toFixed(1);
  const sitios = l.map((x) => ({ ...en(x.punto), alto: x.alto + (x.mal ? 16 : 0) })), centro = sitios[0]!;
  repartir(sitios, alto);
  const zona = (a.zonaReal ?? []).map((poligono) => `M${poligono.map((q) => { const v = en(q); return `${n1(v.x)} ${n1(v.y)}`; }).join('L')}Z`).join('');
  const sendas = l.map((x, i) => { const s = sitios[i]!; return i && x.alto > 30 ? `M${n1(centro.x)} ${n1(centro.y)}Q${n1((centro.x + s.x) / 2 - (s.y - centro.y) * 0.12)} ${n1((centro.y + s.y) / 2 + (s.x - centro.x) * 0.12)} ${n1(s.x)} ${n1(s.y)}` : ''; }).join('');
  const carros = fueraDe(p, a).pueblos.flatMap((x) => p.caravanas.filter((k) => k.id === x.carroId && !k.enEstancia && (k.estado === 'en_transito' || k.estado === 'retornando')));
  const donde = (q: { x: number; y: number }): string => `left:${n1((q.x / ANCHO) * 100)}%;top:${n1((q.y / alto) * 100)}%`;
  return `<div class="vp-mapita" style="aspect-ratio:${prop}"><span data-suelo></span><svg viewBox="0 0 ${ANCHO} ${n1(alto)}" aria-hidden="true">${zona ? `<path class="fuera" fill-rule="evenodd" d="M0 0H${ANCHO}V${n1(alto)}H0Z${zona}"/><path class="linde" d="${zona}"/>` : ''}<path d="${sendas}"/></svg>
    ${l.map((x, i) => `<button type="button" class="vp-lu${x.mal ? ' mal' : ''}" style="${donde(sitios[i]!)}" data-lugar="${escapar(x.id)}" aria-pressed="${abierto !== '' && x.id === abierto}" aria-label="${escapar(x.nombre)}">${dibujoA(x.dibujo, x.alto)}${x.nivel ? enPuntos(x.nivel, 3) : ''}${x.mal ? `<em>${x.mal}</em>` : ''}</button>`).join('')}
    ${carros.map((k) => `<span class="vp-acarreo" style="${donde(en(k.posicionActual))}">${dibujoA('caravana', 25)}</span>`).join('')}</div>`;
}

/** El suelo de verdad bajo el mapa, que solo se pinta al cambiar el encuadre. */
let suelo: { clave: string; lienzo: HTMLCanvasElement } | null = null;
function ponerSuelo(c: ContextoPlaza): void {
  const hueco = c.cuerpo.querySelector('[data-suelo]'), mapa = estadoCliente.mapaCache?.mapa;
  if (!hueco || !mapa) return;
  const m = encuadre(c, lugares(c).map((x) => x.punto), proporcion()), clave = [m.x, m.y, m.ancho, m.alto].map((n) => n.toFixed(1)).join();
  if (suelo?.clave !== clave) {
    const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d');
    lienzo.width = ANCHO * 2; lienzo.height = Math.round((ANCHO * 2) / proporcion());
    if (!ctx) return;
    const escala = lienzo.width / m.ancho;
    ctx.setTransform(1, 0, 0, 1, -m.x * escala, -m.y * escala);
    const pinta = (): void => { if (pintarFondo(ctx, mapa, c.proyeccion, escala)) requestAnimationFrame(pinta); };
    pinta();
    suelo = { clave, lienzo };
  }
  hueco.replaceWith(suelo.lienzo);
}

// ---------------------------------------------------------------- el resumen

const hueco = (id: string, usados: number, total: number): string => `<span class="vp-cup" role="img" aria-label="${usados} de ${total}">${Array.from({ length: Math.max(total, usados) }, (_, i) => dibujoA(i < usados ? id : `${id}Libre`, 24)).join('')}</span>`;
const datoDe = (id: string, valor: string | number, que: string): string => `<div class="dato">${dibujoA(id, 27)}<b>${valor}</b><span>${escapar(que)}</span></div>`;

/** Los yacimientos por su clase, con cuántos hay. */
function porClase(nodos: { tipo: string }[], libres: boolean): string {
  const cuenta = new Map<string, number>();
  for (const n of nodos) cuenta.set(n.tipo, (cuenta.get(n.tipo) ?? 0) + 1);
  return [...cuenta].sort(([x], [y]) => x.localeCompare(y)).map(([t, n]) => { const [uno, varios] = NOMBRE_DE_NODO[t] ?? [t, t]; return datoDe(dibujoDeNodo(t), n, `${n === 1 ? uno : varios}${libres ? (n === 1 ? ' libre' : ' libres') : ''}`.toLowerCase()); }).join('');
}

function deVisita({ proyeccion: p, asentamiento: a }: ContextoPlaza): string {
  const { pueblos, avanzadas } = fueraDe(p, a), aldeas = pueblos.filter((x) => x.tipo === 'aldeaAgricola').length, minas = pueblos.length - aldeas;
  return `${fila(dibujoA('territorio', 40), 'Lo que se ve desde fuera', 'Dónde están sus pueblos y sus avanzadas. Lo que guardan no se sabe.')}
    <div class="datos cuatro">${minas ? datoDe('o-pueblo', minas, minas === 1 ? 'pueblo' : 'pueblos') : ''}${aldeas ? datoDe('o-aldea', aldeas, aldeas === 1 ? 'aldea' : 'aldeas') : ''}${avanzadas.length ? datoDe('o-avanzada', avanzadas.length, avanzadas.length === 1 ? 'avanzada' : 'avanzadas') : ''}${porClase(nodosDeLaZona(a), false)}</div>`;
}

/** Lo que pide que vaya alguien: lo atacado, lo perdido, lo que está en ruinas y las obras sin materiales. */
function hayQueIr({ proyeccion: p, asentamiento: a }: ContextoPlaza): string {
  const { pueblos, avanzadas, obras } = fueraDe(p, a);
  const va = (id: string, dib: string, titulo: string, texto: string, sello: string): string => `<button type="button" class="vp-fila" data-lugar="${escapar(id)}">${dibujoA(dib, 36)}<span><b>${escapar(titulo)}</b>${texto}</span>${sello}</button>`;
  const lista = [
    ...[...pueblos, ...avanzadas].flatMap((x) => {
      const n = 'etapa' in x ? nombreDeEtapa(x.etapa) : nombreSinNivel(x);
      return x.batallaId ? [va(x.id, 'batalla', `Atacan ${n}`, 'Se lucha a sus puertas.', lacre('Ahora', 'r'))] : ocupada(x) ? [va(x.id, 'levanta', `${n} es de los rebeldes`, 'No manda nada a la plaza.', lacre('Rebeldes', 'r'))]
        : 'enRuinas' in x && x.enRuinas ? [va(x.id, 'ruinas', `${n} en ruinas`, 'Ni vigila ni guarda.', lacre('Ruinas', 'r'))] : [];
    }),
    ...(p.obrasDeMapa ?? []).filter((o) => o.madreId === a.id && parada(o)).map((o) => va(obras.includes(o) ? o.id : o.destinoId ?? o.id, 'columna', nombreDeObra(o, p), 'Espera a que le lleven los materiales.', lacre('Parada', 'a'))),
  ];
  return lista.length ? cinta('Hay que ir') + lista.join('') : '';
}

function resumen(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a } = c, pu = cupo(p, a), av = cupoDeAvanzadas(p, a), desde = reglasDeObra()?.nivelMadre?.atalaya ?? 1, nivel = a.nivelActual ?? a.nivel, bosque = parcelasDeLaZona(p, a), libres = nodosLibres(p, a);
  const cabe = (x: { usados: number; total: number | null }): boolean => x.total !== null && x.usados < x.total, sitio = (x: { usados: number; total: number | null }): string => (cabe(x) ? `Queda sitio para ${x.total! - x.usados}` : 'Lleno: sube la ciudad de nivel');
  const nuevos = c.cargo === null || !c.resideAqui ? [] : [
    ...(cabe(pu) ? [['aldea', 'o-aldea', 'Aldea', 'Trigo, ganado o viñas'], ...(libres.some((n) => !n.pide) ? [['mina', 'o-pueblo', 'Pueblo minero', 'Sobre un yacimiento']] : [])] : []),
    ...(cabe(av) && nivel >= desde ? [['avanzada', 'o-avanzada', 'Atalaya', 'Vigila y crece a fuerte']] : []),
  ];
  return `<div class="vp-cupos">${pu.total === null ? '' : `<div><b>Pueblos y aldeas</b>${hueco('casita', pu.usados, pu.total)}<small>${sitio(pu)}</small></div>`}${av.total === null ? '' : `<div><b>Avanzadas</b>${hueco('torrecita', av.usados, av.total)}<small>${nivel < desde ? `Desde el nivel ${desde}` : sitio(av)}</small></div>`}</div>
    <div class="datos cuatro">${porClase(libres, true)}${bosque.total ? datoDe('arbol', `${bosque.libres} de ${bosque.total}`, 'bosques libres') : ''}</div>
    ${hayQueIr(c)}
    ${nuevos.length ? `${cinta('Marcar algo nuevo')}<div class="vp-solar tres">${nuevos.map(([id, dib, n, texto]) => `<button type="button" class="vp-edif" data-nuevo="${id}">${dibujoA(dib!, 56)}<b>${n}</b><small>${texto}</small></button>`).join('')}</div>` : ''}`;
}

// ---------------------------------------------------------------- marcar algo nuevo

const PARA: Record<Cultivo, string> = { trigo: 'Para el pan', ganado: 'Piel, carne y leche', vid: 'Para el vino', cebada: 'Para la cerveza', oliva: 'Para el aceite', sesamo: 'Para el aceite' };
const volver = (titulo: string): string => `<div class="vp-tit"><button type="button" class="vp-atras" data-lugar="" aria-label="Volver al territorio">‹</button><h3>${titulo}</h3></div>`;
const pagar = (coste: Record<string, number>, minutos: number, nota: string, boton: string): string => `<div class="vp-pagar">${precio(null, coste)}${reloj(duracion(minutos))}${nota && `<small>${nota}</small>`}</div>${LLEVAR}<div class="vp-fin2">${boton}</div>`;

function aldeaNueva(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a } = c, posibles = cultivosPosibles(p, a), cult = posibles.find((x) => x.id === cultivoNuevo) ?? posibles[0]!, n1 = reglasDePueblos()?.aldea?.niveles?.['1'], porGranja = reglasDePueblos()?.aldea?.cultivos?.[cult.id]?.produccion ?? 0;
  const falta = capaQueFalta(cult.id), s = falta ? null : sitiosDeLaPlaza(p, a, cult.id), { separacionAPlaza, separacionAPueblo, fertilidadMinima } = reglasDeAldea(), cien = (f: number): number => Math.round(f * 100);
  const tope = bloqueDeDatos<Record<string, { topePorCorral: number }>>('ESPECIES')?.vacuno?.topePorCorral;
  const tierra = falta ? fila(dibujoA('fertil', 34), 'No se sabe dónde cabe', escapar(falta)) : !s ? ''
    : s.validos.length ? fila(dibujoA('fertil', 34), `La mejor tierra libre: ${cien(s.mejor)} de 100`, cult.granjas ? `Allí daría hasta ${cifra((n1?.granjas ?? 0) * porGranja * s.mejor)} por minuto al empezar.` : `El rebaño crece solo${tope ? `, hasta ${tope} cabezas por corral` : ''}.`)
      : fila(dibujoA('fertil', 34), 'No cabe en ningún sitio', s.cerca.length ? `La tierra buena está a menos de ${cifra(separacionAPlaza)} u de una plaza o de ${cifra(separacionAPueblo)} u de un pueblo.` : `No hay tierra de ${cien(fertilidadMinima)} o más en la franja que le toca.`, '', 'grave');
  return `${volver('¿Qué se cultiva?')}<div class="vp-solar tres bajo">${posibles.map((x) => `<button type="button" class="vp-edif" data-cultivo="${x.id}" aria-pressed="${x === cult}">${dibujoA(x.corrales ? 'vaca' : `r-${x.produce}`, 40)}<b>${escapar(x.nombre)}</b><small>${PARA[x.id]}</small></button>`).join('')}</div>${tierra}
    ${pagar(costeDeAldeaNueva() ?? {}, n1?.obraMinutos ?? 0, 'Con su carro', acto('Elegir el sitio', `data-sitio-aldea="${cult.id}"`, { id: 'mapa', clase: 'fuerte', apagado: s !== null && !s.validos.length }))}`;
}

function minaNueva(c: ContextoPlaza): string {
  const nodos = nodosLibres(c.proyeccion, c.asentamiento), n = elegido(nodos);
  if (!n) return volver('¿En qué yacimiento?');
  const { coste, minutos } = costeDeExtractorNuevo(n.tipo);
  return `${volver('¿En qué yacimiento?')}${nodos.map((x) => `<button type="button" class="vp-fila" data-nodo="${escapar(x.id)}" aria-pressed="${x === n}"${x.pide ? ' disabled' : ''}>${dibujoA(dibujoDeNodo(x.tipo), 34)}<span><b>${NOMBRE_DE_NODO[x.tipo]?.[0] ?? x.tipo}</b>A ${Math.round(x.d)} u de la plaza</span>${x.pide ? `<em class="vp-motivo">Pide ${escapar(x.pide)}</em>` : x === n ? lacre('Aquí', 'v') : ''}</button>`).join('')}
    ${pagar(coste, minutos, 'Con su carro', acto('Marcar el pueblo', `data-marcar="${escapar(n.id)}"`, { id: 'o-pueblo', clase: 'fuerte' }))}`;
}
const elegido = (nodos: NodoLibre[]): NodoLibre | undefined => { const l = nodos.filter((n) => !n.pide); return l.find((n) => n.id === nodoNuevo) ?? l[0]; };

function atalayaNueva(): string {
  const r = reglasDeObra(), obra = r?.obras?.atalaya;
  return `${volver('Una atalaya nueva')}${etapas(1)}${fila(dibujoA('o-avanzada', 46), `A más de ${r?.distanciaALaMadre ?? 15} u de la plaza`, 'Ve lejos, avisa de quien pasa y guarda sitio para tu tropa.')}${pagar(obra?.costo ?? {}, obra?.minutos ?? 0, '', acto('Elegir el sitio', 'data-sitio-atalaya', { id: 'mapa', clase: 'fuerte' }))}`;
}

// ---------------------------------------------------------------- la ventana

function ficha(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a } = c, { pueblos, avanzadas, obras } = fueraDe(p, a), x = pueblos.find((y) => y.id === abierto), av = avanzadas.find((y) => y.id === abierto), o = obras.find((y) => y.id === abierto);
  if (x) return fichaDePueblo(c, x);
  if (av) return fichaDeAvanzada(c, av);
  if (!esDeMiFaccion(p, a)) return '';
  const n = nodosLibres(p, a).find((y) => y.id === abierto);
  return o ? fichaDeObra(c, o) : n ? fichaDeNodo(c, n) : '';
}

export function htmlTerritorio(c: ContextoPlaza): { html: string } {
  if (plaza !== c.asentamiento.id) { plaza = c.asentamiento.id; abierto = nuevo = ''; plegar(); }
  const abajo = nuevo === 'aldea' ? aldeaNueva(c) : nuevo === 'mina' ? minaNueva(c) : nuevo === 'avanzada' ? atalayaNueva() : ficha(c);
  if (!abajo) abierto = '';
  return { html: `${mapita(c, lugares(c))}<div class="vp-bajo2">${abajo || (esDeMiFaccion(c.proyeccion, c.asentamiento) ? resumen(c) : deVisita(c))}</div>` };
}

/** Deja abierta la ficha de algo de fuera, para cuando se abra la ventana. */
export const mirarEnTerritorio = (asentamientoId: string, id: string): void => { plaza = asentamientoId; abierto = id; nuevo = ''; plegar(); };

export function cablearTerritorio(c: ContextoPlaza): void {
  const { cuerpo } = c;
  ponerSuelo(c);
  alTocar(cuerpo, 'data-lugar', (id) => { abierto = abierto === id ? '' : id; nuevo = ''; plegar(); c.refrescar(); });
  alTocar(cuerpo, 'data-nuevo', (x) => { nuevo = x as Nuevo; c.refrescar(); });
  alTocar(cuerpo, 'data-cultivo', (x) => { cultivoNuevo = x as Cultivo; c.refrescar(); });
  alTocar(cuerpo, 'data-nodo', (x) => { nodoNuevo = x; c.refrescar(); });
  alTocar(cuerpo, 'data-marcar', async (nodoId, b) => { if (await mandar(c, b, 'marcarPueblo', { asentamientoId: c.asentamiento.id, heroeId: c.proyeccion.heroeId, nodoId })) { nuevo = abierto = ''; c.refrescar(); } });
  const alMarcar: ContextoPlaza = { ...c, ejecutar: async (...orden) => { const error = await c.ejecutar(...orden); if (!error) { nuevo = abierto = ''; c.refrescar(); } return error; } };
  alTocar(cuerpo, 'data-sitio-aldea', (x) => elegirSitioDeAldea(alMarcar, x as Cultivo));
  alTocar(cuerpo, 'data-sitio-atalaya', () => elegirSitioDeAtalaya(alMarcar));
  cablearFicha(c, abierto);
}
