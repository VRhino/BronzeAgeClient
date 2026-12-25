// Las rutas de las caravanas, sobre el mapa: se tocan las ciudades, el camino se dibuja solo y en cada una se elige qué deja y qué recoge. Las reglas, en `rutasLogica.ts`; el mapa, en `mapaDeRutas.ts`; su CSS (clases `ru-`), en `estilos/comercio.css`.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import { caminoSabido } from '../mundo/tiempoDeMarcha';
import type { Caravana, Encargo, ParadaEncargo } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { recursosDeParadaAjena } from './comercioEntreFacciones';
import { confirmar } from './dialogo';
import { ritmoDelMundo } from './estadoCliente';
import { datosCiudad } from './etiquetaCiudad';
import { capacidadDe, cargaDe, caravanasLibres, circuitoDe, datosDeFlota, enCamino, esperaEnCasa, flotaDe, nombreDeCaravana, tiran, velocidadDe } from './flotaLogica';
import type { ContextoPlaza } from './ganchos';
import { duracion, miles } from './juegoVisual';
import { pequeno, type Mapa, type RutaEnMapa } from './mapaDeRutas';
import { barra, BIENES, ciudad, CRUCE, decimal, enOro, lugarDe, mirando, nombreDeBien, nombreDePlaza, plazo, precioBase, tratoCon, vasija, volver } from './mercadoComun';
import { senas, tren } from './mercadoFlota';
import { acto, cinta, escapar, lacre, letrero } from './piezas';
import { cablearReglas, htmlRegla, vivo, type Regla } from './regla';
import {
  almacenDe, avisoDeLinea, copiaDe, cuantoRecoger, encajar, encargoPara, enMarcha, esAjena, fuenteDe, hayEn, hayTrato, MAX_PARADAS, mejorOrden, minutosDeCarga, motivoSinEncargo, movida, oroDeLaVuelta, paradaEn, paradasDe, pegaDeLaRuta,
  pegaDeParar, podar, sePuede, seRecoge, sinParada, type Lado, type Parada,
} from './rutasLogica';
import { alTocar, fila, mandar, nada, nombre, nombreDeRecurso, reloj, type Pintado } from './ventanaPlaza';

/** La ruta que se está trazando: `en`, la parada abierta (`ve`: si se ve entera), y en ella la balda (`lado`) y el bien (`r`) que se cambian. `cambia`: es la de una caravana que ya la tiene. */
interface Trazo { caravana: string; modo: Encargo['modo']; sale: number; ruta: Parada[]; en: number; ve: boolean; lado: Lado | null; r: string | null; cambiando: boolean; cambia: boolean }
let trazo: Trazo | null = null;
/** La ciudad que se mira en el mapa. */
let mirada: string | null = null;

/** Abre el trazado de una ruta nueva para esa caravana. */
export function trazarRuta(caravana: string, origen: string, destino?: string): void {
  mirada = null;
  trazo = { caravana, modo: 'ruta', sale: 0, ruta: [paradaEn(origen)], en: 0, ve: false, lado: 'recoger', r: null, cambiando: false, cambia: false };
  if (destino) { trazo.ruta.push(paradaEn(destino)); Object.assign(trazo, { ve: true, lado: 'recoger' }); }
}

/** Lo que tarda (minutos de mundo) una caravana a esa velocidad de una ciudad a otra, con `hecho` cuando todo sea ya camino; `null` si no lo hay por tierra. */
export function minutosEntre(p: ProyeccionJugador, desde: string, hasta: string, velocidad: number, hecho = false): number | null {
  const x = lugarDe(p, desde), y = lugarDe(p, hasta), c = x && y && caminoSabido(x, y, p.caminos);
  return c && velocidad ? (hecho ? c.hecho : c.coste) / velocidad : null;
}

// ---------------------------------------------------------------- una ruta dada

const flechita = '<i class="ru-f"></i>';
const linea = (lado: Lado, r: string, n: number | undefined): string => `<span class="ru-m ru-${lado}"${letrero(`${lado === 'dejar' ? 'Deja' : 'Recoge'} ${nombreDeRecurso(r)}`, n === undefined ? ['Todo lo que lleve.'] : [])} tabindex="0">${flechita}${dibujoA(`r-${r}`, 20)}<b>${n === undefined ? 'Todo' : miles(n)}</b></span>`;

/** Las paradas de su ruta, numeradas, con lo que deja y recoge en cada una. */
export function htmlParadas(p: ProyeccionJugador, c: Caravana): string {
  const actual = circuitoDe(c)?.actual;
  return `<ol class="ru-ps">${paradasDe(c.origenAsentamientoId, c.encargo!).map((x, i) => `<li${i === actual ? ' class="aqui"' : ''}><i class="ru-n">${i + 1}</i><b>${nombreDePlaza(p, x.plaza)}</b><span>${x.dejar.map((l) => linea('dejar', l.recurso, l.tope)).join('')}${x.recoger.map((l) => linea('recoger', l.recurso, l.cantidad)).join('')}${x.dejar.length || x.recoger.length ? '' : '<small>Solo pasa</small>'}${x.desecharSobrante ? '<small>Tira lo que no quepa</small>' : ''}${x.esperarExistencias ? '<small>Espera a tenerlo todo</small>' : ''}</span></li>`).join('')}</ol>`;
}

/** Dónde anda y qué hace una caravana con ruta. */
export function situacionEnRuta(p: ProyeccionJugador, c: Caravana): string {
  const k = c.encargo!, { plazas, actual } = circuitoDe(c)!, donde = nombreDePlaza(p, plazas[actual] ?? c.origenAsentamientoId), queda = k.finPaso && k.finPaso > p.instante ? `, quedan ${plazo(k.finPaso - p.instante)}` : '';
  if (enCamino(c)) return `${actual ? 'Va' : 'Vuelve'} a ${donde}${c.llegaEn && c.llegaEn > p.instante ? `, llega en ${plazo(c.llegaEn - p.instante)}` : ''}`;
  if (k.fase === 'descarga') return `Descarga en ${donde}${queda}`;
  if (k.fase === 'carga') return `Carga en ${donde}${queda}`;
  if (k.salirEn && k.salirEn > p.instante && k.vueltas === 0 && k.paradaActual === 'origen') return `En ${donde}, sale en ${plazo(k.salirEn - p.instante)}`;
  const pide = paradasDe(c.origenAsentamientoId, k)[actual], falta = pide?.recoger.filter((l) => (hayEn(p, pide.plaza, l.recurso) ?? Infinity) < l.cantidad).map((l) => nombreDeRecurso(l.recurso)) ?? [];
  return `Espera en ${donde}${k.fase === 'espera' && pide?.esperarExistencias ? (falta.length ? ` a que haya ${falta.join(' y ')}` : ' a tenerlo todo') : ''}`;
}

const conRuta = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): Caravana[] => flotaDe(p, a).filter((c) => c.encargo);
/** Las que esperan en casa sin nada que hacer y con algo que tire de ellas. */
const libres = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): Caravana[] => caravanasLibres(p, a).map((x) => x.caravana).filter((c) => tiran(c).length > 0);
const manda = (c: ContextoPlaza): boolean => motivoSinEncargo(c.proyeccion, c.asentamiento, c.resideAqui) === null;

const lineasDe = (x: Parada): NonNullable<RutaEnMapa['lineas']>[number] => [...x.dejar.map((l) => ({ lado: 'dejar' as const, r: l.recurso, n: l.tope ?? null })), ...x.recoger.map((l) => ({ lado: 'recoger' as const, r: l.recurso, n: l.cantidad }))];
/** Una ruta para el mapa, con lo que carga en cada tramo. */
function enElMapa(caravana: Caravana, ruta: Parada[], modo: Encargo['modo'], cabe: number, elegida: boolean): RutaEnMapa {
  return { caravana, plazas: ruta.map((x) => x.plaza), elegida, tramos: enMarcha(ruta, modo, cabe).sale.map((carga) => ({ carga: Math.round(carga), mal: carga > cabe })), lineas: ruta.map(lineasDe) };
}
/** Las rutas en marcha, en el mapa; al tocar una ciudad, se mira. */
function mapaDeLaPlaza(c: ContextoPlaza, elegida: string | null): Mapa {
  const a = c.asentamiento, d = datosDeFlota(a), l = conRuta(c), sel = l.find((x) => x.id === mirando.ruta);
  return {
    vista: elegida ? 'ciudad' : `ruta:${sel?.id ?? ''}`, trazando: false, elegida, desde: '', pista: l.length || elegida || !manda(c) ? '' : 'Toca una ciudad para mandarle una caravana', velocidad: sel ? velocidadDe(sel, d) : 0,
    rutas: l.map((x) => enElMapa(x, paradasDe(a.id, x.encargo!), x.encargo!.modo, capacidadDe(x, d) ?? Infinity, !elegida && x === sel)),
    pega: () => '', tocar: (z) => { mirada = z; c.refrescar(); }, mirar: (id) => { mirada = null; mirando.ruta = id; c.refrescar(); },
  };
}

// ---------------------------------------------------------------- la lista

function htmlRuta(x: Caravana, c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a } = c, k = x.encargo!, elegida = x.id === mirando.ruta, cabe = x.capacidad ?? capacidadDe(x, datosDeFlota(a)), lleva = cargaDe(x);
  const sello = k.cancelado ? lacre('Vuelve', 'r') : k.detener ? lacre('Última vuelta', 'a') : k.modo === 'ruta' ? lacre(`Vuelta ${k.vueltas + 1}`, 'v') : lacre('Envío');
  const paso = x.estado === 'esperando' && k.finPaso && k.inicioPaso && k.finPaso > p.instante ? barra((p.instante - k.inicioPaso) / (k.finPaso - k.inicioPaso)) : '';
  const cabeza = `<button type="button" class="ru-cab" data-ruta="${escapar(x.id)}" aria-pressed="${elegida}"><span class="ru-tr">${tren(p, x, 0.34, { solo: 1, sinEscolta: true })}</span><span><b>${escapar(nombreDeCaravana(x))}</b><small>${situacionEnRuta(p, x)}</small>${paso}</span>${sello}</button>`;
  if (!elegida) return `<section class="ru-ruta">${cabeza}</section>`;
  const escolta = [...(x.escolta ?? []), ...(x.escoltaMercenarios ?? []).flatMap((m) => m.escuadras)].filter((y) => y.tropaId);
  return `<section class="ru-ruta on">${cabeza}${htmlParadas(p, x)}<div class="ru-pie"><span class="me-cg">${dibujoA('alijo', 22)}${barra(cabe ? lleva / cabe : 0)}<u>${miles(lleva)}${cabe === null ? '' : ` de ${miles(cabe)}`}</u></span><span class="ru-tropa">${escolta.map((y) => figura(`t-${y.tropaId}`, 36)).join('') || '<small>Sin escolta</small>'}</span>${senas(c, x, false)}${esperaEnCasa(x) ? '<button type="button" class="vp-liso" data-escolta>Escolta</button>' : ''}</div>
    ${manda(c) && !k.cancelado ? `<div class="vp-linea2"><button type="button" class="vp-liso" data-cambiar>Cambiar</button>${k.modo === 'ruta' && !k.detener ? `<button type="button" class="vp-liso" data-ultima${letrero('Última vuelta', ['Termina la vuelta comerciando y se queda en casa sin ruta.'])}>Última vuelta</button>` : ''}<button type="button" class="vp-liso mal" data-ya>Volver ya</button></div>` : ''}</section>`;
}

function htmlLista(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, l = conRuta(c), rutas = l.filter((x) => x.encargo!.modo === 'ruta').length, hay = libres(c).length > 0, motivo = motivoSinEncargo(p, a, c.resideAqui), maestro = a.cargos?.maestroCaravanasId;
  if (!l.some((x) => x.id === mirando.ruta)) mirando.ruta = l[0]?.id ?? null;
  return {
    mapa: mapaDeLaPlaza(c, null),
    encima: `<div class="me-cab"><span class="me-cups"><span><b>${rutas}</b>${rutas === 1 ? 'ruta' : 'rutas'}</span><span><b>${l.length - rutas}</b>${l.length - rutas === 1 ? 'envío' : 'envíos'}</span></span>${motivo ? '' : `<button type="button" class="me-crear" data-trazar${hay ? '' : ' disabled'}${letrero('Trazar una ruta', [hay ? 'O toca una ciudad en el mapa.' : 'No hay ninguna caravana libre en casa.'])}><i>+</i>Crear</button>`}</div>`,
    html: `${motivo ? fila(dibujoA('caravana', 40), '', `${escapar(motivo)}${maestro ? ` Hoy, ${nombre(p, maestro)}.` : ''}`, '', 'vp-aviso') : ''}${l.map((x) => htmlRuta(x, c)).join('') || nada('viaje', 'Ninguna ruta en marcha', motivo ? 'Aquí se verán las de la plaza.' : hay ? 'Toca una ciudad del mapa para mandarle una caravana.' : 'Hace falta una caravana en casa, con su carro y su animal.')}`,
  };
}

/** Una ciudad mirada desde el mapa: qué compra y qué vende, o qué guarda, y mandarle una caravana. */
function htmlCiudad(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, z = mirada!, aqui = z === a.id, ajena = esAjena(p, z), pega = aqui ? '' : pegaDeParar(p, [paradaEn(a.id)], z, 1), hay = libres(c), suya = hay[0] ?? conRuta(c)[0] ?? flotaDe(p, a)[0], velocidad = suya ? velocidadDe(suya, datosDeFlota(a)) : 0, min = aqui || !velocidad ? null : minutosEntre(p, a.id, z, velocidad);
  const almacen = almacenDe(p, z), guarda = BIENES.filter((r) => (almacen?.[r]?.cantidad ?? 0) >= 1 && r !== 'oro');
  const bien = (r: string, n: number, parte: number, detalle: string, extra = ''): string => `<span class="vp-bien" tabindex="0"${letrero(nombreDeBien(r), [detalle])}><span class="vp-vasija" style="--l:${Math.round(Math.min(1, parte) * 100)}%">${dibujoA(`r-${r}`, 32)}</span><b>${miles(n)}</b>${extra}</span>`;
  const puesto = (titulo: string, lado: Lado): string => { const l = recursosDeParadaAjena(p, z, lado); return l.length ? `${cinta(titulo)}<div class="vp-estante">${l.map((o) => bien(o.recurso, o.pendiente, 1, `${lado === 'dejar' ? 'Quieren' : 'Quedan'} ${miles(o.pendiente)}, a ${decimal(o.precio)} de oro.`, precioCorto(o.precio))).join('')}</div>` : ''; };
  return {
    mapa: mapaDeLaPlaza(c, z),
    encima: volver('Las rutas', 'data-dejar'),
    html: `<div class="ru-ciudad">${ciudad(p, z, 84)}<span><h3>${nombreDePlaza(p, z)}</h3><small>${tratoCon(p, z)}</small></span>${min === null ? '' : reloj(plazo(min * 60_000))}</div>
      ${pega ? `<p class="ru-por">${dibujoA('candado', 26)}${escapar(pega)}</p>` : ''}
      ${ajena ? (pega ? '' : puesto('Compran', 'dejar') + puesto('Venden', 'recoger')) : almacen ? `${cinta('En su almacén')}${guarda.length ? `<div class="vp-estante">${guarda.map((r) => bien(r, Math.floor(almacen[r]!.cantidad), almacen[r]!.cantidad / (almacen[r]!.capacidad || 1), `Hay ${miles(Math.floor(almacen[r]!.cantidad))}.`)).join('')}</div>` : '<p class="vp-nadie">Está vacío</p>'}` : '<p class="vp-pista">Lo que guarda su almacén no llega hasta aquí.</p>'}`,
    pie: manda(c) && !pega && !aqui ? `<div class="losa-pie">${hay.length ? '' : '<p class="me-pega">Ninguna caravana libre en casa</p>'}${acto('Mandar una caravana', 'data-mandar', { id: 'caravana', clase: 'fuerte', apagado: !hay.length })}</div>` : undefined,
  };
}
const precioCorto = (n: number): string => `<small class="ru-pr">${decimal(n)}${dibujoA('r-oro', 12)}</small>`;

// ---------------------------------------------------------------- el trazado

/** Las horas de salida que se ofrecen, en minutos de verdad. */
function horas(): number[] {
  const tope = ((bloqueDeDatos<{ maxProgramacionDias?: number }>('CARAVANA_PREPARACION')?.maxProgramacionDias ?? 3) * 1440) / ritmoDelMundo();
  return [0, 10, 30, 60, 180, 360, 720, 1440, 2880, 4320].filter((m) => m <= tope);
}
const caravanaDe = (c: ContextoPlaza, t: Trazo): Caravana | undefined => (t.cambia ? conRuta(c) : libres(c)).find((x) => x.id === t.caravana);
/** Con la caravana ya en marcha, las ciudades de su ruta no se cambian; lo que lleva, siempre. */
const ciudadesFijas = (t: Trazo, x: Caravana): boolean => t.cambia && !esperaEnCasa(x);
const lineaAbierta = (t: Trazo): ParadaEncargo['dejar'][number] | ParadaEncargo['recoger'][number] | undefined => (t.lado && t.r ? (t.ruta[t.en]![t.lado] as { recurso: string }[]).find((l) => l.recurso === t.r) as never : undefined);
const verbo = (ajena: boolean, lado: Lado): string => (ajena ? (lado === 'dejar' ? 'Vende' : 'Compra') : lado === 'dejar' ? 'Deja' : 'Recoge');

/** Los pasos en que se mueve un precio: céntimos si vale menos de uno. */
const pasoDePrecio = (precio: number): number => (precio < 1 ? 100 : 10);
function reglas(c: ContextoPlaza, t: Trazo, cabe: number): Record<string, Regla | undefined> {
  const p = c.proyeccion, x = t.ruta[t.en]!, l = lineaAbierta(t);
  if (!l || !t.lado) return {};
  if (t.lado === 'dejar') {
    const d = l as ParadaEncargo['dejar'][number], llega = Math.floor(enMarcha(t.ruta.map((y, i) => (i === t.en ? { ...y, dejar: y.dejar.map((z) => (z === d ? { recurso: d.recurso } : z)) } : y)), t.modo, cabe).llega[t.en]![d.recurso] ?? 0);
    return { cuanto: { vale: d.tope ?? 0, min: 0, max: Math.max(llega, d.tope ?? 0, 1), poner: (n) => { d.tope = n || undefined; } }, precio: reglaDePrecio(p, x.plaza, 'dejar', d.recurso, d.precioMin, (n) => { d.precioMin = n; }) };
  }
  const q = l as ParadaEncargo['recoger'][number];
  return { cuanto: { vale: q.cantidad, min: 1, max: Math.max(cabe, q.cantidad), poner: (n) => { q.cantidad = n; } }, precio: reglaDePrecio(p, x.plaza, 'recoger', q.recurso, q.precioMax, (n) => { q.precioMax = n; }) };
}
function reglaDePrecio(p: ProyeccionJugador, plaza: string, lado: Lado, r: string, precio: number | undefined, poner: (n: number) => void): Regla | undefined {
  if (!esAjena(p, plaza)) return undefined;
  const hoy = mejorOrden(p, plaza, lado, r)?.precio ?? precio ?? precioBase(r) ?? 1, k = pasoDePrecio(hoy);
  return { vale: Math.round((precio ?? hoy) * k), min: 1, max: Math.max(2, Math.round(Math.max(hoy, precioBase(r) ?? 0, precio ?? 0) * 2.5 * k)), poner: (n) => poner(n === Math.round(hoy * k) ? hoy : n / k) };
}

function balda(c: ContextoPlaza, t: Trazo, cabe: number, lado: Lado): string {
  const p = c.proyeccion, x = t.ruta[t.en]!, ajena = esAjena(p, x.plaza), lineas: { r: string; n?: number; precio?: number }[] = lado === 'dejar' ? x.dejar.map((l) => ({ r: l.recurso, n: l.tope, precio: l.precioMin })) : x.recoger.map((l) => ({ r: l.recurso, n: l.cantidad, precio: l.precioMax }));
  const hueco = (l: (typeof lineas)[number]): string => { const mal = ajena && !hayTrato(p, x.plaza, lado, l.r, l.precio), aviso = mal || avisoDeLinea(p, t.ruta, t.modo, cabe, t.en, lado, l.r); return `<button type="button" class="ru-s" data-linea="${lado}:${l.r}" aria-pressed="${t.lado === lado && t.r === l.r}"${letrero(nombreDeBien(l.r), ['Toca para cambiar cuánto.'])}><span class="ru-h">${dibujoA(`r-${l.r}`, 34)}${aviso ? `<i class="ru-ojo${mal ? ' mal' : ''}">!</i>` : ''}</span><b>${l.n === undefined ? 'Todo' : miles(l.n)}</b>${ajena && l.precio !== undefined ? precioCorto(l.precio) : ''}</button>`; };
  return `<section class="ru-ba ru-${lado}"><h4>${flechita}${verbo(ajena, lado)}</h4><div class="ru-ss">${lineas.map(hueco).join('')}<button type="button" class="ru-s vac" data-otra="${lado}" aria-pressed="${t.lado === lado && !t.r}" aria-label="${verbo(ajena, lado)} otra cosa"><span class="ru-h">+</span></button></div></section>`;
}

/** Lo que se abre bajo las baldas: cuánto (y a qué precio) de lo tocado, o qué se puede poner. */
function cajon(c: ContextoPlaza, t: Trazo, cabe: number): string {
  const p = c.proyeccion, i = t.en, x = t.ruta[i]!, ajena = esAjena(p, x.plaza), lado = t.lado, deja = lado === 'dejar', plaza = nombreDePlaza(p, x.plaza);
  if (!lado) return '';
  if (t.r) {
    const reg = reglas(c, t, cabe), r = t.r, l = lineaAbierta(t)!, n = 'cantidad' in l ? l.cantidad : l.tope, precio = 'precioMin' in l ? l.precioMin : 'precioMax' in l ? l.precioMax : undefined, hoy = mejorOrden(p, x.plaza, lado, r), malo = ajena && !hayTrato(p, x.plaza, lado, r, precio);
    const aviso = malo ? (hoy ? `Hoy ${deja ? 'pagan' : 'piden'} ${decimal(hoy.precio)}: a ese precio no hay trato.` : `Hoy no ${deja ? 'compran' : 'venden'} ${nombreDeRecurso(r)}.`) : avisoDeLinea(p, t.ruta, t.modo, cabe, i, lado, r);
    return `<div class="ru-caj ru-${lado}"><div class="me-elige">${vivo('cuanto', `<b>${n === undefined ? `Todo: ${nombreDeRecurso(r)}` : `${miles(n)} de ${nombreDeRecurso(r)}`}</b>`)}${htmlRegla('cuanto', dibujoA(`r-${r}`, 28), 'Cuánto', reg.cuanto!)}</div>${reg.precio ? `<div class="me-elige ru-aPrecio">${vivo('aPrecio', `<b>${deja ? 'No menos de' : 'No más de'} ${enOro(decimal(precio ?? 0))}</b>`)}${htmlRegla('precio', dibujoA('r-oro', 26), 'Precio de cada uno', reg.precio, 1)}</div>` : ''}${vivo('aviso', aviso ? `<p class="ru-aviso${malo ? ' mal' : ''}">${escapar(aviso)}</p>` : '')}<div class="bp-lin">${acto('Quitarlo', 'data-quitar-linea', { clase: 'peligroso' })}${acto('Listo', 'data-listo', { clase: 'fuerte' })}</div></div>`;
  }
  const lista = sePuede(p, t.ruta, t.modo, cabe, i, lado), ya = x[lado].length > 0;
  const pieza = ({ r, hay, precio }: (typeof lista)[number]): string => {
    const va = !deja || !ajena || seRecoge(t.ruta, r), de = va ? -1 : fuenteDe(p, t.ruta, i, r), cap = ajena ? 0 : almacenDe(p, x.plaza)?.[r]?.capacidad ?? 0;
    const cambio = deja && mejorOrden(p, x.plaza, lado, r)?.aCambio;
    const dice = ajena ? `${deja ? 'Quieren' : 'Quedan'} ${miles(hay ?? 0)}, ${cambio ? 'solo a cambio: compra allí algo. Valen' : 'a'} ${decimal(precio!)} de oro.${va ? '' : de < 0 ? ' No hay en ninguna de tus paradas.' : ` Se recoge en ${datosCiudad(p, t.ruta[de]!.plaza).nombre}.`}` : hay === null ? 'No se sabe cuánto hay.' : deja ? `Llega con ${miles(hay)}.` : `Hay ${miles(hay)}.`;
    return `<span class="ru-pz">${vasija(r, `data-poner="${r}"`, hay === null ? '?' : miles(Math.floor(hay)), deja || ajena ? (ajena ? 1 : 0) : (hay ?? 0) / (cap || 1), [dice], { elegida: false, apagada: !va && de < 0 })}${precio === undefined ? '' : cambio ? `<span class="me-pre me-cambio">${CRUCE}</span>` : precioCorto(precio)}${va ? '' : `<small class="ru-de">${de < 0 ? 'No tienes' : `De ${nombreDePlaza(p, t.ruta[de]!.plaza)}`}</small>`}</span>`;
  };
  const titulo = deja ? (ajena ? `Lo que compran en ${plaza}` : 'Lo que lleva') : ajena ? `Lo que venden en ${plaza}` : `Lo que hay en ${plaza}`;
  const vacio = deja ? (ya || ajena ? 'No hay nada más que dejar.' : t.ruta.some((y) => y.recoger.length) ? 'Aquí llega vacía.' : 'Solo se deja lo que se recoge en alguna parada.') : ajena ? 'No venden nada más.' : 'No hay nada más en su almacén.';
  const otra = deja && !ajena && !ya ? t.ruta.findIndex((y, j) => j !== i && !esAjena(p, y.plaza)) : -1;
  return `<div class="ru-caj ru-${lado}"><h4>${titulo}</h4>${lista.length ? `<div class="vp-estante">${lista.map(pieza).join('')}</div>` : `<p class="ru-aviso">${vacio}</p>${otra >= 0 ? `<div class="bp-lin">${acto(`Recoger en ${datosCiudad(p, t.ruta[otra]!.plaza).nombre}`, `data-parada="${otra}"`, { clase: 'fuerte' })}</div>` : ''}`}</div>`;
}

/** Lo que da de sí la ruta: cuánto tarda la vuelta (sin parar, ya con el camino que deja la primera), lo más cargada que va y el oro. */
function resumen(c: ContextoPlaza, t: Trazo, x: Caravana, cabe: number): string {
  const p = c.proyeccion, d = datosDeFlota(c.asentamiento), v = enMarcha(t.ruta, t.modo, cabe), velocidad = velocidadDe(x, d), tramos = t.ruta.map((y, i) => minutosEntre(p, y.plaza, t.ruta[(i + 1) % t.ruta.length]!.plaza, velocidad, t.modo === 'ruta'));
  const min = tramos.reduce<number>((n, m) => n + (m ?? 0), 0) + minutosDeCarga(v.mueve, tiran(x).length, cabe), { paga, cobra, hay, falta } = oroDeLaVuelta(p, t.ruta, t.modo, cabe), gana = Math.round(cobra) - Math.round(paga);
  const sobran = v.trae ? Object.entries(v.queda).filter(([r, n]) => n > (v.trae![r] ?? 0)).map(([r, n]) => `${miles(Math.floor(n - (v.trae![r] ?? 0)))} de ${nombreDeRecurso(r)}`) : [];
  return `<span>${reloj(plazo(min * 60_000))}<small>la vuelta</small></span><span${v.pico > cabe ? ' class="mal"' : ''}><b>${miles(Math.round(v.pico))} de ${miles(cabe)}</b><small>lo más cargada</small></span>${paga || cobra ? `<span${letrero('Por vuelta, más o menos', [`Lo cobra y lo paga el tesoro de tu capital, con la comisión.${hay === null ? '' : ` Hay ${miles(hay)} de oro.`}`])} tabindex="0"><b class="${gana < 0 ? 'baja' : 'sube'}">${gana < 0 ? '−' : '+'}${miles(Math.abs(gana))}</b>${dibujoA('r-oro', 18)}<small>cobra ${miles(Math.round(cobra))}, paga ${miles(Math.round(paga))}</small></span>` : ''}${sobran.length ? `<p class="ru-aviso">Cada vuelta le sobran ${sobran.join(', ')}: se irá llenando.</p>` : ''}${falta ? '<p class="ru-aviso">No hay tanto oro: comprará menos.</p>' : ''}`;
}
/** Lo que impide ponerla en marcha, con los caminos. */
function pegaDelTrazo(c: ContextoPlaza, t: Trazo, x: Caravana, cabe: number): string {
  const p = c.proyeccion, sin = t.ruta.length > 1 ? t.ruta.findIndex((y, i) => minutosEntre(p, y.plaza, t.ruta[(i + 1) % t.ruta.length]!.plaza, velocidadDe(x, datosDeFlota(c.asentamiento)) || 1) === null) : -1;
  return pegaDeLaRuta(p, t.ruta, cabe) || (sin >= 0 ? `No hay camino por tierra desde ${datosCiudad(p, t.ruta[sin]!.plaza).nombre}` : '');
}

function htmlTrazo(c: ContextoPlaza, t: Trazo, x: Caravana): Pintado {
  const { proyeccion: p, asentamiento: a } = c, cabe = Math.floor(capacidadDe(x, datosDeFlota(a)) ?? 0), y = t.ruta[t.en]!, i = t.en, n = t.ruta.length, fijas = ciudadesFijas(t, x), otras = t.cambia ? [] : libres(c), falta = pegaDelTrazo(c, t, x, cabe), ajena = esAjena(p, y.plaza), h = horas();
  const redondo = (atributo: string, texto: string, nombre: string, { puesta, apagado = false, clase = '' }: { puesta?: boolean; apagado?: boolean; clase?: string } = {}): string => `<button type="button" class="ru-b ${clase}" ${atributo} aria-label="${nombre}"${puesta === undefined ? '' : ` aria-pressed="${puesta}"`}${apagado ? ' disabled' : ''}${letrero(nombre)}>${texto}</button>`;
  const casilla = (atributo: string, puesta: boolean, texto: string): string => `<button type="button" class="me-ck" ${atributo} aria-pressed="${puesta}"><i></i>${texto}</button>`;
  const pista = t.cambiando ? `Toca la ciudad que va en vez de ${datosCiudad(p, y.plaza).nombre}` : n < 2 ? 'Toca adónde va la caravana' : '';
  return {
    lengua: '<nav class="losa-lengua ru-sin"></nav>',
    mapa: {
      vista: `trazo:${t.caravana}`, trazando: true, elegida: t.ve ? y.plaza : null, desde: n < MAX_PARADAS && !fijas && !t.cambiando ? t.ruta.at(-1)!.plaza : '', pista, velocidad: velocidadDe(x, datosDeFlota(a)), rutas: [enElMapa(x, t.ruta, t.modo, cabe, true)],
      pega: (z) => (fijas ? 'Las ciudades solo se cambian con la caravana esperando en casa.' : t.cambiando ? (z === y.plaza ? '' : pegaDeParar(p, t.ruta, z, i)) : pegaDeParar(p, t.ruta, z, n)), tocar: (z) => { tocarCiudad(c, t, x, z); c.refrescar(); aLaVista(c, t); },
    },
    html: `<div class="ru-cara">${redondo('data-dejar', '<i></i>', 'Volver sin guardar', { clase: 'atras' })}${otras.length < 2 ? `<span class="ru-tr">${tren(p, { ...x, contenido: {} }, 0.36, { solo: 1, sinEscolta: true })}</span><b>${escapar(nombreDeCaravana(x))}</b>` : `<span class="ru-cars">${otras.map((o) => `<button type="button" data-lleva="${escapar(o.id)}" aria-pressed="${o.id === t.caravana}">${tren(p, { ...o, contenido: {} }, 0.3, { solo: 2, sinEscolta: true })}<b>${escapar(nombreDeCaravana(o))}</b></button>`).join('')}</span>`}
        ${t.cambia ? '' : `<span class="ru-modo" role="group" aria-label="Una vez o siempre">${([['ruta', 'Sin parar'], ['envio', 'Una vez']] as const).map(([m, texto]) => `<button type="button" data-modo="${m}" aria-pressed="${t.modo === m}">${texto}</button>`).join('')}</span>`}</div>
      ${t.modo === 'envio' && !t.cambia ? `<div class="ru-hora">${dibujoA('avisos', 26)}<b>${t.sale ? `Sale en ${duracion(t.sale)}` : 'Sale ya'}</b><span class="vp-cantidad"><button type="button" data-hora="-1" aria-label="Antes"${t.sale ? '' : ' disabled'}>−</button><button type="button" data-hora="1" aria-label="Más tarde"${t.sale === h.at(-1) ? ' disabled' : ''}>+</button></span></div>` : ''}
      <div class="ru-tira">${t.ruta.map((q, j) => `<button type="button" class="ru-t" data-parada="${j}" aria-pressed="${j === i && !t.cambiando && (t.ve || i > 0)}"><i class="ru-n">${j + 1}</i>${ciudad(p, q.plaza, 36)}<b>${nombreDePlaza(p, q.plaza)}</b><span class="ru-q">${lineasDe(q).slice(0, 4).map((l) => `<span class="ru-${l.lado}">${flechita}${dibujoA(`r-${l.r}`, 15)}</span>`).join('')}</span></button>`).join('')}${n < MAX_PARADAS && !fijas && !t.cambiando ? `<span class="ru-t otra"><i class="ru-n">${n + 1}</i>${n < 2 ? 'Toca una ciudad del mapa' : 'Toca otra o déjala así'}</span>` : ''}</div>
      <div class="ru-par${t.ve ? '' : ' plega'}"><div class="ru-quien">${ciudad(p, y.plaza, 46)}<span><b>${nombreDePlaza(p, y.plaza)}</b><small>${i ? tratoCon(p, y.plaza) : 'De aquí sale y aquí vuelve'}</small></span>${i && !fijas ? `${n > 2 ? redondo('data-mover="-1"', '‹', 'Pasar antes', { apagado: !movida(t.ruta, i, -1) }) + redondo('data-mover="1"', '›', 'Pasar después', { apagado: !movida(t.ruta, i, 1) }) : ''}${redondo('data-cambiar-ciudad', dibujoA('viaje', 22), 'Cambiarla por otra ciudad', { puesta: t.cambiando })}${pegaDeParar(p, t.ruta, y.plaza, n) ? '' : redondo('data-repetir', '+', 'Pasar otra vez al final')}${redondo('data-fuera', '✕', `Quitar ${nombreDePlaza(p, y.plaza)}`, { clase: 'fuera' })}` : ''}</div>
        <div class="ru-dos">${vivo('baldas', `${i || t.modo === 'ruta' ? balda(c, t, cabe, 'dejar') : ''}${balda(c, t, cabe, 'recoger')}`)}</div>${cajon(c, t, cabe)}
        ${!ajena && (y.dejar.length || y.recoger.length) ? `<span class="ru-pals">${y.recoger.length ? casilla('data-espera', y.esperarExistencias, 'Espera a tenerlo todo') : ''}${y.dejar.length ? casilla('data-tira', y.desecharSobrante, 'Tira lo que no quepa') : ''}</span>` : ''}${ajena && y.dejar.length && y.recoger.length ? `<p class="ru-cambio">${CRUCE}Lo que vende paga lo que compra. Lo que falte, en oro.</p>` : ''}</div>
      ${n > 1 ? `<div class="ru-res">${vivo('resumen', resumen(c, t, x, cabe))}</div>` : ''}${fijas ? '<p class="vp-pista">Las ciudades se cambian con la caravana esperando en casa. Lo que lleva, siempre.</p>' : ''}`,
    pie: `<div class="losa-pie">${vivo('pega', falta ? `<p class="me-pega">${escapar(falta)}</p>` : '')}${acto(t.cambia ? 'Guardar' : 'Ponerla en marcha', 'data-en-marcha', { id: 'viaje', clase: 'fuerte', apagado: Boolean(falta) })}</div>`,
  };
}

let abierto = '';
/** En una pantalla pequeña, lleva a la vista lo que se acaba de abrir en el panel. */
function aLaVista({ cuerpo }: ContextoPlaza, t: Trazo): void {
  const antes = abierto;
  abierto = [t.en, t.ve, t.lado, t.r, t.cambiando].join();
  if (!pequeno() || abierto === antes) return;
  if (!t.ve || t.cambiando) cuerpo.querySelector('.ru-cara')?.scrollIntoView({ block: 'nearest' });
  else if (t.lado) cuerpo.querySelector('.ru-dos')?.scrollIntoView({ block: 'start' });
}

/** Avisa de lo que se deja de entregar porque ya no se recoge. */
function podada(p: ProyeccionJugador, t: Trazo): void {
  const fuera = podar(p, t.ruta);
  if (fuera.length) mostrarAviso(`Ya no lo lleva: se quita ${fuera.join(', ')}.`);
}
function tocarCiudad(c: ContextoPlaza, t: Trazo, x: Caravana, z: string): void {
  const p = c.proyeccion, n = t.ruta.length, dice = (pega: string): boolean => { if (pega) mostrarAviso(pega, true); return Boolean(pega); };
  if (ciudadesFijas(t, x) && !t.ruta.some((y) => y.plaza === z)) { dice('Las ciudades solo se cambian con la caravana esperando en casa.'); return; }
  if (t.cambiando) {
    const y = t.ruta[t.en]!;
    if (z !== y.plaza && dice(pegaDeParar(p, t.ruta, z, t.en))) return;
    t.ruta[t.en] = copiaDe(y, z);
    encajar(p, t.ruta[t.en]!);
    Object.assign(t, { cambiando: false, ve: true, lado: null, r: null });
    podada(p, t);
    return;
  }
  const ya = t.ruta.flatMap((y, i) => (y.plaza === z ? [i] : []));
  if (ya.length) { abrirParada(p, t, ya[(ya.indexOf(t.en) + 1) % ya.length]!, true); return; }
  if (dice(pegaDeParar(p, t.ruta, z, n))) return;
  if (minutosEntre(p, t.ruta.at(-1)!.plaza, z, 1) === null) { dice('No hay camino por tierra.'); return; }
  t.ruta.push(paradaEn(z));
  abrirParada(p, t, n, true);
}
/** Abre una parada; si aún no hace nada, por la balda que toca. */
function abrirParada(p: ProyeccionJugador, t: Trazo, i: number, ve: boolean): void {
  const y = t.ruta[i]!, hayQueDejar = i > 0 && t.ruta.some((q) => q.recoger.length);
  Object.assign(t, { en: i, ve, cambiando: false, r: null, lado: y.dejar.length || y.recoger.length ? null : hayQueDejar || (i > 0 && esAjena(p, y.plaza) && recursosDeParadaAjena(p, y.plaza, 'dejar').length) ? 'dejar' : 'recoger' });
}

// ---------------------------------------------------------------- la ventana

export function htmlRutas(c: ContextoPlaza): Pintado {
  const x = trazo && manda(c) ? caravanaDe(c, trazo) : undefined;
  if (!x) trazo = null;
  return trazo ? htmlTrazo(c, trazo, x!) : mirada ? htmlCiudad(c) : htmlLista(c);
}

export function cablearRutas(c: ContextoPlaza): void {
  const { cuerpo, refrescar, proyeccion: p, asentamiento: a } = c, al = (atributo: string, hacer: (valor: string) => void): void => alTocar(cuerpo, atributo, (v) => { hacer(v); refrescar(); if (trazo) aLaVista(c, trazo); });
  al('data-dejar', () => { trazo = mirada = null; });
  al('data-trazar', () => trazarRuta(libres(c)[0]!.id, a.id));
  al('data-mandar', () => trazarRuta(libres(c)[0]!.id, a.id, mirada!));
  al('data-ruta', (id) => { mirando.ruta = id; });
  const t = trazo;
  if (!t) {
    const x = conRuta(c).find((y) => y.id === mirando.ruta);
    if (!x) return;
    alTocar(cuerpo, 'data-escolta', () => { mirando.caravana = x.id; c.ir('mercado', 'caravanas'); });
    al('data-cambiar', () => { trazo = { caravana: x.id, modo: x.encargo!.modo, sale: 0, ruta: paradasDe(a.id, x.encargo!), en: 0, ve: false, lado: null, r: null, cambiando: false, cambia: true }; });
    alTocar(cuerpo, 'data-ultima', async (_v, b) => { if (await mandar(c, b, 'detenerEncargo', { caravanaId: x.id })) { mostrarAviso(`${nombreDeCaravana(x)} acaba esta vuelta y se queda en casa.`); refrescar(); } });
    alTocar(cuerpo, 'data-ya', async (_v, b) => { if (await confirmar(`No comercia más y viene derecha a ${datosCiudad(p, a.id).nombre} con lo que lleve.`, { titulo: '¿Que vuelva ya?', aceptar: 'Que vuelva', peligro: true }) && await mandar(c, b, 'cancelarEncargo', { caravanaId: x.id })) refrescar(); });
    return;
  }
  const x = caravanaDe(c, t);
  if (!x) return;
  const cabe = Math.floor(capacidadDe(x, datosDeFlota(a)) ?? 0), y = t.ruta[t.en]!, ajena = esAjena(p, y.plaza);
  al('data-lleva', (id) => { t.caravana = id; });
  al('data-modo', (m) => { t.modo = m as Encargo['modo']; if (m === 'envio') { t.ruta[0]!.dejar = []; if (!t.en && t.lado === 'dejar') t.lado = t.r = null; } });
  al('data-hora', (d) => { const h = horas(); t.sale = h[Math.max(0, Math.min(h.length - 1, h.indexOf(t.sale) + Number(d)))]!; });
  al('data-parada', (i) => { if (t.ve && t.en === Number(i) && !t.cambiando) t.ve = false; else abrirParada(p, t, Number(i), true); });
  al('data-mover', (d) => { t.ruta = movida(t.ruta, t.en, Number(d)) ?? t.ruta; t.en += Number(d); });
  al('data-cambiar-ciudad', () => { Object.assign(t, { cambiando: !t.cambiando, ve: t.cambiando, lado: null, r: null }); });
  al('data-repetir', () => { t.ruta.push(paradaEn(y.plaza)); abrirParada(p, t, t.ruta.length - 1, true); });
  al('data-fuera', () => { t.ruta = sinParada(t.ruta, t.en); Object.assign(t, { en: Math.min(t.en, t.ruta.length) - 1, lado: null, r: null, cambiando: false }); podada(p, t); });
  al('data-otra', (lado) => { Object.assign(t, t.lado === lado && !t.r ? { lado: null } : { lado, r: null }); });
  al('data-linea', (v) => { const [lado, r] = v.split(':') as [Lado, string]; Object.assign(t, t.lado === lado && t.r === r ? { lado: null, r: null } : { lado, r }); });
  al('data-listo', () => { t.lado = t.r = null; });
  al('data-quitar-linea', () => { y[t.lado!] = (y[t.lado!] as { recurso: string }[]).filter((l) => l.recurso !== t.r) as never; t.lado = t.r = null; podada(p, t); });
  al('data-espera', () => { y.esperarExistencias = !y.esperarExistencias; });
  al('data-tira', () => { y.desecharSobrante = !y.desecharSobrante; });
  al('data-poner', (r) => {
    const o = ajena ? mejorOrden(p, y.plaza, t.lado!, r) : undefined;
    if (t.lado === 'recoger') y.recoger.push({ recurso: r, cantidad: cuantoRecoger(t.ruta, cabe, o ? o.pendiente : hayEn(p, y.plaza, r)), precioMax: o?.precio });
    else {
      if (ajena && !seRecoge(t.ruta, r)) {
        const de = t.ruta[fuenteDe(p, t.ruta, t.en, r)]!;
        de.recoger.push({ recurso: r, cantidad: Math.min(cuantoRecoger(t.ruta, cabe, hayEn(p, de.plaza, r)), o?.pendiente ?? Infinity) });
        mostrarAviso(`${nombreDeBien(r)}: se recoge en ${datosCiudad(p, de.plaza).nombre} y se vende aquí.`);
      }
      y.dejar.push({ recurso: r, precioMin: o?.precio });
    }
    t.r = r;
  });
  alTocar(cuerpo, 'data-en-marcha', async (_v, b) => {
    // la que espera su hora la conserva: sin ella, el motor la haría salir ya
    const suHora = x.encargo?.vueltas === 0 && (x.encargo.salirEn ?? 0) > p.instante ? x.encargo.salirEn : undefined, sale = t.cambia ? suHora : t.modo === 'envio' && t.sale ? p.instante + t.sale * 60_000 * ritmoDelMundo() : undefined, datos = encargoPara(p, x, t.ruta, sale);
    if (!await mandar(c, b, t.cambia ? 'cambiarEncargo' : 'encargarCaravana', t.cambia ? datos : { ...datos, modo: t.modo })) return;
    mostrarAviso(t.cambia ? `${nombreDeCaravana(x)}: cambiada. Vale desde la siguiente parada.` : sale ? `${nombreDeCaravana(x)} sale en ${duracion(t.sale)}.` : `${nombreDeCaravana(x)} ya está cargando.`);
    mirando.ruta = x.id;
    trazo = null;
    refrescar();
  });
  cablearReglas(cuerpo, () => reglas(c, t, cabe), () => { const q = htmlTrazo(c, t, x); return q.html + q.pie; }, refrescar);
}
