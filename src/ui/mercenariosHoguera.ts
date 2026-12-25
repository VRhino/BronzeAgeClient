// Mercenarios › Contratar (Mercenarios_Por_Contrato §3 y §5): los que se ofrecen, alrededor de su hoguera, y el contrato del que mires. En una plaza son los de los campamentos de su región; en un
// campamento, los de su tablón. Su CSS, en `estilos/sitios.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, OfertaMercenario } from '../tiposDominio';
import { barra, cosa } from './casillaObjeto';
import { clasesDeHeroe, fichaDeObjeto, nombreDeClase } from './clasesHeroe';
import { fuenteDeVale, fuentesDeContrato, type FuenteDeContrato } from './columnaQuePaga';
import { textoEnTiempoReal } from './estadoCliente';
import type { ContextoCampamento, ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { nombreDePlaza, volver } from './mercadoComun';
import { GRADO, MEDALLA, misPuestos, objetivosPropios, porCercania, puestoParaFirmar, rangoDe, renombreDelSiguienteRango } from './mercenarios';
import { HUECOS } from './objetosHeroe';
import { escapar, heroe, letrero, tropa } from './piezas';
import { plazasLibres } from './sequitoReglas';
import { compraIntelEn } from './tabernaLogica';
import { alTocar, cifra, mandar, nombre, type Pintado } from './ventanaPlaza';

type Trabajo = 'servicio_personal' | 'temporal' | 'permanente';
const TRABAJOS: [Trabajo, string, string, string][] = [
  ['servicio_personal', 'Para mí', 'Va contigo y solo le mandas tú', 'casco'], ['temporal', 'Unos días', 'Defiende la ciudad y cumple órdenes', 'misiones'], ['permanente', 'Para siempre', 'Vive en la ciudad que digas', 'e-palacio'],
];
export const PLAZOS = [1, 3, 7];
/** Con cuántos ofrecidos hace falta buscar entre ellos. */
const MUCHOS = 4;

let abierto: string | null = null;
let clase: string | null = null;
let porPrecio = false;
let con: string | null = null;
let trabajo: Trabajo = 'servicio_personal';
let dias = 3;
let vivira: string | null = null;

/** Con qué se paga desde la taberna de `a`: el almacén de la plaza y su fondo, si no está vacío, para el Rey, el Embajador o el Gobernador que estén dentro; y tus monedas. */
export function fuentesDeRegion(p: ProyeccionJugador, a: Asentamiento): FuenteDeContrato[] {
  const fuentes: FuenteDeContrato[] = [], fondo = a.forja?.fondo ?? 0, monedas = p.heroe.monedas ?? 0;
  if (compraIntelEn(p, a)) {
    fuentes.push({ pagarCon: 'almacenPlaza', nombre: 'el almacén de la plaza', saldo: a.almacen?.['oro']?.cantidad ?? 0, enMonedas: false });
    if (fondo > 0) fuentes.push({ pagarCon: 'fondoPlaza', nombre: 'el fondo de la plaza', saldo: fondo, enMonedas: true });
  }
  if (monedas > 0) fuentes.push({ pagarCon: 'monedas', nombre: 'tus monedas', saldo: monedas, enMonedas: true });
  return [...fuenteDeVale(p), ...fuentes];
}

type Contexto = ContextoPlaza | ContextoCampamento;
const campDe = (c: Contexto) => ('campamento' in c ? c.campamento : undefined);
const tablonDe = (c: Contexto): OfertaMercenario[] => campDe(c)?.tablon ?? c.asentamiento.mercenariosRegion ?? [];
const fuentesDe = (c: Contexto): FuenteDeContrato[] => ('campamento' in c ? fuentesDeContrato(c.proyeccion, c.campamento) : fuentesDeRegion(c.proyeccion, c.asentamiento));
const fuenteDe = (c: Contexto): FuenteDeContrato | undefined => { const l = fuentesDe(c); return l.find((f) => f.pagarCon === con) ?? l[0]; };
const claseDe = (p: ProyeccionJugador, o: OfertaMercenario): string => p.heroesVisibles.find((h) => h.heroeId === o.heroeId)?.classDefinitionId ?? fichaDeObjeto(o.equipamiento?.arma ?? '')?.clase ?? 'lanza_escudo_redondo';
const herido = (p: ProyeccionJugador, o: OfertaMercenario): boolean => (o.heridoHasta ?? 0) > p.instante;

/** Lo que cuesta ese plazo (sin él, para siempre) pagando con `f`; un vale solo paga el suyo. */
function tarifa(o: OfertaMercenario, plazo: number | undefined, f: FuenteDeContrato | undefined): number | undefined {
  if (f?.vale !== undefined) return plazo === f.vale ? 0 : undefined;
  const t = o.tarifas.find((x) => x.plazoDias === plazo);
  return t && (f?.enMonedas ? t.monedas : t.oro);
}
const precio = (n: number | undefined, f: FuenteDeContrato | undefined, alto = 18): string =>
  `<span class="st-oro${n !== undefined && f && f.vale === undefined && n > f.saldo ? ' no' : ''}">${n === undefined ? '—' : f?.vale !== undefined ? 'Gratis' : `${cifra(n)}${dibujoA(f?.enMonedas ? 'moneda' : 'r-oro', alto)}`}</span>`;

/** Lo que puedes firmar con lo que pagas: para ti, si te queda sitio y no paga la plaza; para tu Facción, si un cargo tuyo lo alcanza. */
function trabajosDe(p: ProyeccionJugador, f: FuenteDeContrato | undefined): Trabajo[] {
  const yo = misPuestos(p), pagaLaPlaza = f?.pagarCon === 'almacenPlaza' || f?.pagarCon === 'fondoPlaza';
  const puede: Record<Trabajo, boolean> = { servicio_personal: plazasLibres(p.heroe) > 0 && !pagaLaPlaza, temporal: !!puestoParaFirmar(p, yo, 'temporal'), permanente: f?.vale === undefined && !!puestoParaFirmar(p, yo, 'permanente') && objetivosPropios(p).plazas.length > 0 };
  return TRABAJOS.map(([t]) => t).filter((t) => puede[t]);
}
const trabajoDe = (p: ProyeccionJugador, f: FuenteDeContrato | undefined): Trabajo | undefined => { const l = trabajosDe(p, f); return l.includes(trabajo) ? trabajo : l[0]; };
const plazasDondeVivir = (p: ProyeccionJugador) => porCercania(p, objetivosPropios(p).plazas);
const viveEn = (p: ProyeccionJugador): string => { const l = plazasDondeVivir(p); return (l.find((x) => x.plaza === vivira) ?? l[0])!.plaza!; };
const plazoDe = (t: Trabajo | undefined, f: FuenteDeContrato | undefined): number | undefined => (t === 'permanente' ? undefined : f?.vale ?? dias);
const enSequito = (p: ProyeccionJugador): [number, number] => { const plazas = p.heroe.mando?.plazas ?? 1; return [plazas - plazasLibres(p.heroe), plazas]; };

/** Por qué no puedes firmar nada, pagando con `f`. */
function porQueNo(p: ProyeccionJugador, f: FuenteDeContrato | undefined): string {
  const yo = misPuestos(p), [van, caben] = enSequito(p);
  if (van < caben && f) return 'Lo de la ciudad no paga a los que van contigo. Paga con tus monedas o con tu vale.';
  if ((yo.rey || yo.embajador) && !yo.resideEnPlaza) return 'Tu Séquito está lleno, y para contratar para tu Facción tienes que vivir en una de sus ciudades.';
  return `Tu Séquito está lleno: ${van} de ${caben}.${p.faccionId ? ' Para tu Facción contratan el Rey, el Embajador y los cargos de la ciudad.' : ''}`;
}

function pagarCon(c: Contexto): string {
  const l = fuentesDe(c), f = fuenteDe(c);
  if (!f) return `<p class="st-nota st-pega">${dibujoA('candado', 28)}${campDe(c) ? 'No llevas con qué pagar: entra con tu columna y oro en su carro.' : 'Paga el oro de la ciudad, si la gobiernas, o tus monedas. No tienes ninguna de las dos cosas.'}</p>`;
  return `<div class="st-paga" role="group" aria-label="Con qué pagas">${l.map((x) => `<button type="button" data-ho-con="${x.pagarCon}" aria-pressed="${x.pagarCon === f.pagarCon}">${dibujoA(x.vale !== undefined ? 'contrato' : x.enMonedas ? 'moneda' : 'r-oro', 24)}<span><b>${miles(Math.floor(x.saldo))}</b><small>${escapar(x.nombre.charAt(0).toUpperCase() + x.nombre.slice(1))}</small></span></button>`).join('')}</div>`;
}

const distintivo = (o: OfertaMercenario): string => (o.ficha ? `<em class="st-ran st-r${o.ficha.rango - 1}">${escapar(rangoDe(o.ficha.rangoId))}</em>` : '');

export function htmlHoguera(c: Contexto): Pintado {
  const p = c.proyeccion, todos = tablonDe(c), mirado = todos.find((o) => o.heroeId === abierto);
  if (mirado) return contrato(c, mirado);
  if (!todos.length) return { html: `<div class="st-corro st-solo">${dibujo('sala-noche')}<div><span class="st-fuego">${dibujoA('hoguera', 86)}</span></div></div><p class="st-pide">Hoy no se ofrece nadie en ${campDe(c) ? 'este campamento' : 'los campamentos de la región'}.</p>` };
  const f = fuenteDe(c), plazo = f?.vale ?? 1, coste = (o: OfertaMercenario): number => tarifa(o, plazo, f) ?? Infinity;
  const clases = (clasesDeHeroe() ?? []).filter((k) => todos.some((o) => claseDe(p, o) === k.id)), suya = clases.some((k) => k.id === clase) ? clase : null;
  const lista = todos.filter((o) => !suya || claseDe(p, o) === suya).sort((a, b) => (porPrecio ? coste(a) - coste(b) : (b.ficha?.renombre ?? 0) - (a.ficha?.renombre ?? 0)));
  return { html: `${pagarCon(c)}${todos.length > MUCHOS ? `<div class="st-filtro" role="group" aria-label="Clase de héroe">${clases.map((k) => `<button type="button" data-ho-clase="${k.id}" aria-pressed="${suya === k.id}" aria-label="${escapar(k.nombre)}"${letrero(k.nombre, ['Ver solo los de esta clase.'])}>${dibujoA(`ob-${k.id}`, 30)}</button>`).join('')}<span></span><button type="button" class="st-gira" data-ho-orden>${porPrecio ? 'Por precio' : 'Por fama'}</button></div>` : ''}
    <div class="st-corro">${dibujo('sala-noche')}<div><span class="st-hog">${dibujoA('hoguera', 70)}</span>${lista.map((o) => { const mal = herido(p, o); return `<button type="button" class="st-mer${mal ? ' st-malo' : ''}" data-ho-abre="${escapar(o.heroeId)}">${heroe(claseDe(p, o), 96, 'm')}${distintivo(o)}<b>${nombre(p, o.heroeId)}</b><small>Nivel ${o.nivel}</small><span class="st-tris">${o.tropa.slice(0, 4).map((t) => tropa(t.tropaId, 28)).join('')}</span>${mal ? '<u class="st-her">Herido</u>' : precio(tarifa(o, plazo, f), f)}</button>`; }).join('')}</div></div>` };
}

function medallas(o: OfertaMercenario): string {
  const suyas = (o.ficha?.medallas ?? []).filter((m) => m.cuenta > 0 && MEDALLA[m.id]);
  return suyas.length ? `<div class="st-conds">${suyas.map((m) => { const x = MEDALLA[m.id]!; return `<span class="st-cond st-g${m.grado}" tabindex="0"${letrero(m.grado ? `${x.nombre}, de ${GRADO[m.grado]}` : x.nombre, [`${miles(m.cuenta)} ${x.como}.`, m.siguienteUmbral === undefined ? '' : `Con ${miles(m.siguienteUmbral)}, la siguiente.`].filter(Boolean))}><i>${dibujoA(x.dibujo, 30)}</i><b>${miles(m.cuenta)}</b></span>`; }).join('')}</div>` : '';
}
function historial(o: OfertaMercenario): string {
  const h = o.ficha?.historial;
  if (!h) return '';
  if (!h.firmados) return '<div class="st-hist"><span>Es su primer contrato.</span></div>';
  const palabras = h.buenas + h.malas ? `, ${h.buenas === 1 ? '1 buena palabra' : `${h.buenas} buenas palabras`} y ${h.malas === 1 ? '1 mala' : `${h.malas} malas`}` : '';
  return `<div class="st-hist"${h.despidos ? `${letrero('Despidos', [`Lo han despedido ${h.despidos === 1 ? 'una vez' : `${h.despidos} veces`}.`])} tabindex="0"` : ''}><span class="st-cum" style="--l:${Math.round((h.terminados / h.firmados) * 100)}%"><i></i></span><span><b>${h.terminados} de ${h.firmados}</b> contratos cumplidos${palabras}</span></div>`;
}

/** A qué distancia de la plaza acampa, con el botón de verlo. */
function acampa(c: Contexto, o: OfertaMercenario): string {
  const donde = campDe(c) ? undefined : c.proyeccion.campamentosMercenarios.find((x) => x.id === o.campamentoId)?.posicion, a = c.asentamiento;
  return donde ? `<p class="st-lejos2">${dibujoA('mercenarios', 26)}Acampa a ${Math.round(Math.hypot(donde.x - a.posicion.x, donde.y - a.posicion.y))} u de ${escapar(a.nombre ?? 'aquí')}<button type="button" class="vp-liso" data-ho-mapa>Ver en el mapa</button></p>` : '';
}

function contrato(c: Contexto, o: OfertaMercenario): Pintado {
  const p = c.proyeccion, f = fuenteDe(c), ficha = o.ficha, sube = ficha && renombreDelSiguienteRango(ficha), suya = claseDe(p, o), caben = trabajosDe(p, f), t = trabajoDe(p, f), plazo = plazoDe(t, f), n = tarifa(o, plazo, f), mal = herido(p, o), firma = Boolean(!mal && t);
  const falta = !f ? 'No llevas con qué pagar' : n === undefined ? 'Ese plazo no se paga así' : f.vale === undefined && n > f.saldo ? `Te faltan ${cifra(n - f.saldo)} ${f.enMonedas ? 'monedas' : 'de oro'}` : '';
  const html = `${volver('Todos los que se ofrecen', 'data-ho-cierra')}<div class="st-ctr"><div class="me-perg"><div class="st-cabC">${heroe(suya, 128, 'm')}<div><h3>${nombre(p, o.heroeId)}</h3>${distintivo(o)}<small>${escapar(nombreDeClase(suya))}, nivel ${o.nivel}</small>${ficha ? `<span class="st-ren" tabindex="0"${letrero('Renombre', ['Sube al cumplir contratos y con cada buena palabra. Cuanto más, más cobra.'])}>${barra(sube ? ficha.renombre / sube : 1, 'o')}<small>Renombre ${miles(ficha.renombre)}${sube ? ` de ${miles(sube)}` : ''}</small></span>` : ''}</div></div>
    ${medallas(o)}${historial(o)}
    ${o.equipamiento ? `<div class="st-siete">${HUECOS.map(([h, nombreHueco]) => { const x = o.equipamiento![h]; return x ? cosa({ itemDefinitionId: x }, { alto: 34, detalle: `${nombreHueco}.` }) : `<span class="bp-cosa bp-hue" tabindex="0"${letrero(nombreHueco, ['No lleva.'])}></span>`; }).join('')}</div>` : ''}
    ${o.tropa.length ? `<div class="st-suya">${o.tropa.map((x) => `<span>${tropa(x.tropaId, 60, [`Nivel ${x.nivel}`])}<b>${miles(x.cantidad)}</b></span>`).join('')}</div>` : '<p class="vp-pista">No trae tropa.</p>'}
    ${acampa(c, o)}</div>
    ${mal ? `<p class="st-nota st-pega">${dibujoA('vitalidad', 30)}Está herido. Podrás contratarlo en ${textoEnTiempoReal(o.heridoHasta! - p.instante)}.</p>` : `${pagarCon(c)}${!t ? `<p class="st-nota st-pega">${dibujoA('candado', 30)}${porQueNo(p, f)}</p>` : `
    <div class="st-tras" role="group" aria-label="Para qué">${TRABAJOS.filter(([x]) => caben.includes(x)).map(([x, titulo, texto, dib]) => `<button type="button" data-ho-trabajo="${x}" aria-pressed="${x === t}">${dibujoA(dib, 44)}<b>${titulo}</b><small>${texto}</small></button>`).join('')}</div>
    ${t === 'permanente' ? `<div class="st-vive"><b>Vivirá en</b>${plazasDondeVivir(p).map((x) => `<button type="button" class="vp-liso" data-ho-vive="${escapar(x.plaza!)}" aria-pressed="${x.plaza === viveEn(p)}">${nombreDePlaza(p, x.plaza!)}</button>`).join('')}</div>`
    : `<div class="bp-ren">${PLAZOS.map((d) => { const cuesta = tarifa(o, d, f); return `<button type="button" data-ho-dias="${d}" aria-pressed="${d === plazo}"${cuesta === undefined ? ' disabled' : ''}><b>${d}</b><span>${d === 1 ? 'día' : 'días'}</span>${precio(cuesta, f)}</button>`; }).join('')}</div>`}`}`}</div>`;
  const [van, sitios] = enSequito(p);
  return { html, pie: firma ? `<div class="losa-pie"><span class="st-firma">${t === 'servicio_personal' ? `<b>${van + 1} de ${sitios}</b>en tu Séquito` : `<b>${escapar(puestoParaFirmar(p, misPuestos(p), t!)!)}</b>Así firmarás`}</span>${falta ? `<span class="me-pega">${falta}</span>` : ''}<button type="button" class="acto fuerte" data-ho-firma${falta ? ' disabled' : ''}><span>Contratar</span>${precio(n, f)}</button></div>` : undefined };
}

export function cablearHoguera(c: Contexto): void {
  const pone = (atributo: string, hacer: (v: string) => void): void => alTocar(c.cuerpo, atributo, (v) => { hacer(v); c.refrescar(); });
  pone('data-ho-con', (v) => { con = v; });
  pone('data-ho-clase', (v) => { clase = clase === v ? null : v; });
  pone('data-ho-orden', () => { porPrecio = !porPrecio; });
  pone('data-ho-abre', (v) => { abierto = v; });
  pone('data-ho-cierra', () => { abierto = null; });
  pone('data-ho-trabajo', (v) => { trabajo = v as Trabajo; });
  pone('data-ho-dias', (v) => { dias = Number(v); });
  pone('data-ho-vive', (v) => { vivira = v; });
  alTocar(c.cuerpo, 'data-ho-mapa', () => { const o = tablonDe(c).find((x) => x.heroeId === abierto); c.verEnMapa(c.proyeccion.campamentosMercenarios.find((x) => x.id === o!.campamentoId)!.posicion); });
  alTocar(c.cuerpo, 'data-ho-firma', async (_v, b) => {
    const p = c.proyeccion, f = fuenteDe(c)!, t = trabajoDe(p, f)!;
    if (await mandar(c, b, 'contratarMercenario', { mercenarioId: abierto, trabajo: t, ...(t === 'permanente' ? { residenciaAsentamientoId: viveEn(p) } : { plazoDias: plazoDe(t, f) }), pagarCon: f.pagarCon })) { abierto = null; c.refrescar(); }
  });
}
