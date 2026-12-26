// El tablón de encargos de una ciudad o de una Facción: los papeles clavados y, para quien tiene cargo, la mesa donde los cuelga. La lógica, en `tablonLogica.ts`; su CSS, en `estilos/tablon.css`.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import type { Seleccion } from '../mapa/cosas';
import type { AceptacionEncargo, CercoDeMapa, EncargoDeTablon, PagaEncargo, Point, TareaDeCerco, TipoEncargo } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { barra, dibujoDeObjeto } from './casillaObjeto';
import { puntosDe, tareaDe, tareasDe, type Tarea } from './cercoTareas';
import type { Eleccion } from './elegirSitio';
import { estadoCliente } from './estadoCliente';
import { colorDeFaccion } from './faccionLogica';
import { miles } from './juegoVisual';
import { BIENES, nombreDeBien } from './mercadoComun';
import type { MisionVista } from './misiones';
import { banderin, cobrarEncargo, htmlPremios } from './misionesPiezas';
import { nombreDeHeroe } from './nombres';
import { nombreDeObjeto } from './objetosHeroe';
import type { Ejecutar } from './panelCarro';
import { acto, banda, cinta, escapar, lacre, letrero } from './piezas';
import { OBJETO_DE_PREMIO, premiosDeEncargo } from './recompensasMision';
import {
  abiertos, aLaVista, blancoDe, blancoDelEncargo, blancosDe, borradoresDe, CARGO_NOMBRE, claveDeEncargo, cuandoVuelve, cuanto, cupoDe, diasDe, enSuyo, enTotal, esTuyo, hecho, laTuya, nombreDePremio, noSeCuelga, ordenDeColgar,
  pasaDeMedallas, pasoDe, pides, plazoDe, porCobrarDe, porColgar, porColgarEnCerco, porQueNo, premias, PREMIOS, reglasDeEncargos, retirable, tablones, tareasQuePides, TIPOS, titulo, type Blanco, type DuenoTablon, type PorColgar, type Premio,
} from './tablonLogica';
import { alTocar, mandar, persona, type Pintado } from './ventanaPlaza';

export interface ContextoTablon {
  proyeccion: ProyeccionJugador;
  cuerpo: HTMLElement;
  ejecutar: Ejecutar;
  repintar: () => void;
  /** Cierra la ventana y enseña esa cosa en el mapa. */
  verCosa: (sel: Seleccion, donde: Point) => void;
  /** Cierra la ventana, elige en el mapa y vuelve. */
  buscarEnMapa: (e: Eleccion) => void;
}

let filtro: TipoEncargo | '' = '';
/** La mesa de colgar de un tablón: cerrada, con lo que os falta o con un encargo a medias. */
let mesa: { de: string; a?: PorColgar; familia?: string } | null = null;
/** Lo que el Gobernador va a añadir a un encargo ajeno. */
let premio: { id: string; paga: Partial<PagaEncargo> } | null = null;
export const soltarTablon = (): void => { filtro = ''; mesa = premio = null; };
/** Qué parte del tablón se ve: al cambiar, se olvida el scroll. */
export const ambitoDeTablon = (): string => (mesa ? (mesa.a ? 'editor' : 'mesa') : filtro);

const TIPO: Partial<Record<TipoEncargo, { nombre: string; dibujo: string; que: string; pregunta: string; busca: string; nadie: string }>> = {
  material: { nombre: 'Material', dibujo: 'r-madera', que: 'Traer lo que falta', pregunta: '¿Para qué?', busca: 'la ciudad, el pueblo o la avanzada', nadie: '' },
  porte: { nombre: 'Porte', dibujo: 'caravana', que: 'Llevar algo a una ciudad', pregunta: '¿A dónde?', busca: 'la ciudad', nadie: '' },
  escolta: { nombre: 'Escolta', dibujo: 'ejercito', que: 'Acompañar una caravana', pregunta: '¿A quién?', busca: 'la caravana', nadie: 'Ninguna caravana sale' },
  limpieza: { nombre: 'Bandidos', dibujo: 'bandidos2', que: 'Echar un campamento', pregunta: '¿Cuáles?', busca: 'el campamento', nadie: 'Ninguno a la vista' },
  guarnicion: { nombre: 'Guarnición', dibujo: 'defensa', que: 'Dejar tropa guardando', pregunta: '¿Dónde?', busca: 'lo que hay que guardar', nadie: 'No hay donde quepa tropa' },
  ataque: { nombre: 'Ataque', dibujo: 'batalla', que: 'Ir contra un enemigo', pregunta: '¿Contra qué?', busca: 'al enemigo', nadie: 'Nadie en guerra a la vista' },
};
const DE_AQUI: Partial<Record<TipoEncargo, string>> = { escolta: 'casco', limpieza: 'batalla', guarnicion: 'columna', ataque: 'ejercito', salida: 'defensa', asalto: 'ariete' };

const toca = (orden: string): string => `data-tablon="${escapar(orden)}"`;
const boton = (orden: string, dentro: string, clase = 'vp-liso', mas = ''): string => `<button type="button" class="${clase}" ${toca(orden)}${mas}>${dentro}</button>`;
const apagado = (si: boolean): string => (si ? ' disabled' : ''), elegido = (si: boolean): string => ` aria-pressed="${si}"`;
const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1), sinArticulo = (s: string): string => mayuscula(s.replace(/^(el|la) /, ''));
const dibujoDe = (b: Blanco, lado: number): string => dibujoEn(b.dibujo, lado, b.color);
/** El dibujo de una tarea de un cerco; la caravana que se corta, del color de los cercados. */
export const dibujoDeTarea = (p: ProyeccionJugador, c: CercoDeMapa, x: Tarea, lado: number): string =>
  `<i class="en-tarea">${dibujoEn(x.dibujo, lado, colorDeFaccion(p, x.encima ? c.defensoraId : p.faccionId ?? ''))}${x.encima ? `<em>${dibujoEn(x.encima, lado * 0.6)}</em>` : ''}</i>`;
const deAqui = (o: EncargoDeTablon['objetivo'], lado: number): string => dibujoEn(o.recurso ? `r-${o.recurso}` : DE_AQUI[o.tipo]!, lado);

// ---------------------------------------------------------------- un papel

const CABEN = 6;
/** Quién lo ha cogido, contigo delante, y los sitios que quedan. */
function gente(p: ProyeccionJugador, e: EncargoDeTablon): string {
  const l = [...e.aceptaciones].sort((x, y) => Number(y.heroeId === p.heroeId) - Number(x.heroeId === p.heroeId)), ve = e.puestos > CABEN ? l.slice(0, CABEN - 1) : l, mas = l.slice(ve.length), libres = e.puestos - l.length, huecos = Math.max(0, Math.min(CABEN - ve.length - Number(mas.length > 0), libres));
  const lleva = (a: AceptacionEncargo): string => (a.cumplida ? 'Ya ha cumplido.' : e.cantidad > 1 ? `Lleva ${enSuyo(e.objetivo, hecho(p, e, a))} de ${enSuyo(e.objetivo, e.cantidad)}.` : 'Va a por ello.');
  return `<div class="en-gente">${ve.map((a) => `<span class="${a.cumplida ? 'si' : ''}${a.heroeId === p.heroeId ? ' yo' : ''}"${letrero(a.heroeId === p.heroeId ? 'Tú' : nombreDeHeroe(p, a.heroeId), [lleva(a)])} tabindex="0">${persona(p, a.heroeId, 38)}<u style="--l:${Math.round((hecho(p, e, a) / e.cantidad) * 100)}%"></u></span>`).join('')}${
    mas.length ? `<em${letrero('Y más', [`${mas.map((a) => nombreDeHeroe(p, a.heroeId)).join(', ')}.`])} tabindex="0">+${mas.length}</em>` : ''}${'<i></i>'.repeat(huecos)}${libres > huecos ? `<small>${huecos ? `y ${libres - huecos} más` : `Aún ${libres === 1 ? 'cabe' : 'caben'} ${libres}`}</small>` : ''}</div>`;
}

type DePapel = Pick<EncargoDeTablon, 'objetivo' | 'cantidad' | 'puestos' | 'hasta' | 'paga' | 'texto'>;
/** La cara de un papel: a dónde va, hasta cuándo, qué pide y las palabras de quien lo cuelga. */
function cara(p: ProyeccionJugador, e: DePapel, b: Blanco, cobra = false): string {
  const plazo = plazoDe(p, e.hasta), [cifra, que] = cuanto(e);
  return `<i class="en-clavo"></i><div class="en-escena en-${e.objetivo.tipo}">${deAqui(e.objetivo, 40)}<i></i>${dibujoDe(b, 56)}<em${plazo.ya ? ' class="ya"' : ''}>${plazo.ya ? `Quedan ${plazo.texto}` : `${cobra ? 'Se recoge hasta' : 'Hasta'} ${plazo.texto}`}</em></div>
    <h4>${escapar(titulo(e.objetivo, b))}</h4><p>${cifra ? `<b>${cifra}</b> ` : ''}${que}${e.objetivo.origenId ? `. <span>Sale del almacén</span>` : ''}</p>${e.texto.trim() ? `<q>${escapar(e.texto)}</q>` : ''}`;
}
/** Lo que hoy ya no te llevas aunque lo cumplas. */
interface Sin { medallas: boolean; participacion: boolean }
const paga = (p: ProyeccionJugador, e: DePapel, sin?: Sin): string => htmlPremios(p, premiosDeEncargo(e.paga).map((x) => (sin?.medallas && x.clave === OBJETO_DE_PREMIO.medallasHeroe ? { ...x, hoyNo: 'Hoy ya no te caben más del tablón. Mañana, sí' }
  : sin?.participacion && x.tipo === 'participacion' ? { ...x, hoyNo: `Hoy ya te han sumado ${reglasDeEncargos().encargosConParticipacionPorDia} encargos. Mañana, sí` } : x)));

/** Lo que suma quien ayuda en un cerco. */
export const laurel = (puntos: number): string => `<span class="en-lau">${dibujoA('laurel', 26)}<b>+${puntos}</b></span>`;
const premioDe = (p: ProyeccionJugador, d: DuenoTablon, e: DePapel, sin?: Sin): string => (d.tipo === 'cerco' ? laurel(puntosDe(tareaDe(e.objetivo))) : paga(p, e, sin));

const dibujoDeCargo = (cargo: string, alto: number): string => dibujoA(cargo === 'rey' ? 'corona' : `c-${cargo}`, alto);
/** En un cerco, sin cargo: también cuelga quien lo plantó, y el motor lo llama General. */
function firma(p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon, conNombre: boolean): string {
  const cargo = d.tipo === 'cerco' ? undefined : e.cargo, suyo = e.autorId === p.heroeId, quien = e.autorId ? (suyo ? 'Tú' : nombreDeHeroe(p, e.autorId)) : 'La ciudad';
  return `<span class="en-firma"${letrero(suyo ? 'Lo pides tú' : `Lo pide ${e.autorId ? quien : 'la ciudad'}`, [cargo ? `${CARGO_NOMBRE[cargo] ?? cargo}.` : e.autorId ? '' : 'Llevaba un día sin pedir nada nadie.'])} tabindex="0">${e.autorId ? persona(p, e.autorId, 30) : dibujoA('ciudad3', 28)}${cargo ? `<i>${dibujoDeCargo(cargo, 18)}</i>` : ''}</span>${conNombre ? `<small>${escapar(quien)}</small>` : ''}`;
}

/** Un papel clavado; `enMapa`, el de la carta de lo que pide, que ya está en el mapa. */
export function papel(p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon, enMapa = false): string {
  const b = blancoDelEncargo(p, d, e.objetivo), mia = laTuya(p, e), cobra = porCobrarDe(p, e), acabado = Boolean(mia?.cumplida) && !cobra, motivo = mia ? '' : porQueNo(p, d, e), retira = retirable(p, d, e), sin: Sin = { medallas: !acabado && pasaDeMedallas(p, e), participacion: !mia?.cumplida && (p.heroe.encargosConParticipacionHoy ?? 0) >= reglasDeEncargos().encargosConParticipacionPorDia }, clave = claveDeEncargo(d, e);
  const pie = acabado ? '<small class="fa-mot">Ya lo has cumplido</small>'
    : cobra ? (sin.medallas ? '<small class="fa-mot">Mañana lo recoges</small>' : boton(`cobra:${e.id}`, 'Recoger', 'vp-liso fa-si'))
    : mia ? `${enMapa ? '' : `${banderin(p, clave, titulo(e.objetivo, b))}${b.donde ? boton(`mapa:${e.id}`, dibujoEn('mapa', 26), 'en-ico', ` aria-label="Verlo en el mapa"${letrero('Verlo en el mapa')}`) : ''}`}${boton(`deja:${e.id}`, 'Dejarlo')}`
    : `${retira ? boton(`retira:${e.id}`, 'Retirarlo', 'vp-liso', letrero('Retirarlo', d.tipo === 'cerco' ? [] : ['Lo que se apartó para pagarlo vuelve.'])) : ''}${motivo ? `<small class="fa-mot">${motivo}</small>` : boton(`toma:${e.id}`, 'Aceptar', 'vp-liso fa-si')}`;
  const anade = !enMapa && premias(p, d) && !e.cerrado && !cobra && e.autorId !== p.heroeId, abierto = premio?.id === e.id;
  return `<div class="en-papel${mia && !acabado ? ' mio' : ''}${cobra ? ' hecho' : ''}${acabado || motivo ? ' gris' : ''}">${cara(p, e, b, cobra)}${
    mia && !mia.cumplida && e.cantidad > 1 ? `<span class="fa-av">${barra(hecho(p, e, mia) / e.cantidad, 'o')}<b>${enSuyo(e.objetivo, hecho(p, e, mia))} de ${enSuyo(e.objetivo, e.cantidad)}</b></span>` : ''}${gente(p, e)}${premioDe(p, d, e, sin)}
    <div class="en-pie">${firma(p, d, e, !mia || cobra)}${anade ? boton(`premia:${e.id}`, `${dibujoDeObjeto(OBJETO_DE_PREMIO.medallasHeroe, 26)}<i>+</i>`, 'en-ico', `${elegido(abierto)} aria-label="Añadir premio"${letrero('Añadir premio', ['Pones medallas o planos de los que reparte la ciudad.'])}`) : ''}<span>${pie}</span></div>${
    cobra ? lacre('Cumplido', 'v') : ''}${abierto && anade ? premiar(d, e) : ''}</div>`;
}

/** Unos cuantos premios iguales que se encienden hasta el que se toca. */
const filaDePremio = (k: Premio, n: number, tope: number, orden: string): string => (tope > 0
  ? `<span class="en-pon">${Array.from({ length: tope }, (_, i) => boton(`${orden}:${k}:${i + 1 === n ? i : i + 1}`, dibujoDeObjeto(OBJETO_DE_PREMIO[k], 30), '', `${elegido(i < n)} aria-label="${i + 1} ${nombreDePremio(k)}"`)).join('')}</span>` : '');
const TOPE_DE_PREMIO: Record<Premio, number> = { medallasHeroe: 5, medallasUnidad: 5, planos2: 2, planos3: 1 };
/** Cuántos se pueden dar a cada uno: los que permite el cupo, y no más de cinco medallas del héroe entre todo. */
const topeDe = (d: DuenoTablon, k: Premio, personas: number, ya = 0): number => Math.min(TOPE_DE_PREMIO[k] - (k === 'medallasHeroe' ? ya : 0), Math.floor((d.tablon.cupo?.[k] ?? 0) / Math.max(1, personas)));
function premiar(d: DuenoTablon, e: EncargoDeTablon): string {
  const personas = e.puestos - e.aceptaciones.filter((a) => a.cobrada).length, filas = PREMIOS.map((k) => filaDePremio(k, premio?.paga[k] ?? 0, topeDe(d, k, personas, e.paga.medallasHeroe), 'suma')).join('');
  return `<div class="en-regalo"><b>Añadir a cada uno</b>${filas || `<p>No os queda nada que repartir ${cuandoVuelve('medallasHeroe')}.</p>`}<div>${boton(`premia:${e.id}`, 'Dejarlo')}${filas ? boton(`da:${e.id}`, 'Ponerlo', 'vp-liso fa-si', apagado(!Object.values(premio?.paga ?? {}).some(Boolean))) : ''}</div></div>`;
}

// ---------------------------------------------------------------- el corcho

const peso = (p: ProyeccionJugador, d: DuenoTablon, e: EncargoDeTablon): number => { const a = laTuya(p, e); return a?.cobrada ? 6 : a?.cumplida ? 0 : a ? 1 : porQueNo(p, d, e) ? 5 : e.autorId === p.heroeId ? 3 : 2; };
/** El regalo del primero del día y las medallas del héroe que el tablón te da hoy. */
function deHoy(p: ProyeccionJugador): string {
  const tope = reglasDeEncargos().medallasHeroePorDia, van = Math.min(tope, p.heroe.medallasDeEncargosHoy ?? 0), ya = Boolean(p.heroe.encargosConParticipacionHoy);
  return `<div class="en-hoy"><span class="en-cofre">${ya ? dibujoA('laurel', 44) : (bloqueDeDatos<{ primerEncargoDelDia: { objeto: string }[] }>('BOTIN_OBJETOS')?.primerEncargoDelDia ?? []).map((x) => `<span${letrero(nombreDeObjeto(x.objeto))} tabindex="0">${dibujoDeObjeto(x.objeto, 38)}</span>`).join('')}</span><p>${ya ? '<b>Hoy ya has ayudado</b>Mañana, el primero vuelve a traer regalo.' : '<b>El primero de hoy trae regalo</b>Te lo llevas además de lo que pague.'}</p>
    <span class="en-medallas"${letrero('Medallas del héroe hoy', [`El tablón te da ${tope} al día como mucho.`])} tabindex="0">${Array.from({ length: tope }, (_, i) => `<i${i < van ? ' class="si"' : ''}>${dibujoDeObjeto(OBJETO_DE_PREMIO.medallasHeroe, 24)}</i>`).join('')}<small>${van >= tope ? 'Las de hoy ya son tuyas' : `${van} de ${tope} hoy`}</small></span></div>`;
}
const MUCHOS = 8;
function corcho(p: ProyeccionJugador, d: DuenoTablon): string {
  const todos = aLaVista(p, d), hay = TIPOS.filter((q) => todos.some((e) => e.objetivo.tipo === q)), manda = pides(p, d).length > 0, n = abiertos(d), cabe = d.tablon.abiertosMaximo, cerco = d.tipo === 'cerco';
  const l = todos.filter((e) => !filtro || todos.length <= MUCHOS || e.objetivo.tipo === filtro).sort((x, y) => peso(p, d, x) - peso(p, d, y) || x.hasta - y.hasta), medalla = (dentro: string): string => `<span class="ms-med">${dentro}</span>`;
  return `${todos.length > MUCHOS ? `<div class="en-tipos en-filtro">${boton('filtro:', `${medalla(dibujoEn('tribuna', 30))}<b>Todo</b>`, '', elegido(!filtro))}${hay.map((q) => boton(`filtro:${q}`, `${medalla(`${dibujoEn(TIPO[q]!.dibujo, 30)}<i>${todos.filter((e) => e.objetivo.tipo === q).length}</i>`)}<b>${TIPO[q]!.nombre}</b>`, '', elegido(filtro === q))).join('')}</div>` : ''}
    <div class="en-corcho">${manda ? `<div class="en-alto"><span role="img" aria-label="${n} de ${cabe}"${letrero(`Caben ${cabe} encargos`, [cerco ? 'Los cuelgan el Rey, un General o quien plantó el cerco.' : d.tipo === 'faccion' || cabe > 7 ? `Hay ${n} colgados.` : 'Con una Sala del Consejo caben catorce.'])} tabindex="0">${Array.from({ length: cabe }, (_, i) => `<i${i < n ? ' class="si"' : ''}></i>`).join('')}</span>${boton('mesa', cerco ? 'Pedir ayuda' : 'Colgar un encargo', 'vp-liso fa-si', apagado(n >= cabe))}</div>${n >= cabe ? '<p>No queda sitio. Espera a que venza uno o retira alguno.</p>' : ''}` : ''}
    ${l.length ? `<div class="en-papeles">${l.map((e) => papel(p, d, e)).join('')}</div>` : `<p>${manda ? (cerco ? 'Aún no hay nada pedido.' : 'El tablón está vacío.') : 'Nadie pide nada ahora mismo.'}</p>`}</div>`;
}

// ---------------------------------------------------------------- la mesa: colgar uno

/** Lo que hay para pagar, descontado lo del encargo a medias. */
function paraPagar(p: ProyeccionJugador, d: DuenoTablon, gasto: Partial<PagaEncargo> = {}): string {
  const { fondo, cupo } = d.tablon, una = (dentro: string, n: number, nombre: string, detalle: string, de = 0): string => `<span${n < 0 ? ' class="no"' : ''}${letrero(nombre, [detalle])} tabindex="0">${dentro}<b>${miles(n)}</b>${de ? `<u style="--l:${Math.round(Math.max(0, n / de) * 100)}%"></u>` : ''}</span>`;
  const deCupo = premias(p, d) && cupo ? PREMIOS.flatMap((k) => { const de = cupoDe(p, d)[k], n = cupo[k] - (gasto[k] ?? 0); return de ? una(dibujoDeObjeto(OBJETO_DE_PREMIO[k], 32), n, mayuscula(nombreDePremio(k)), `Quedan ${Math.max(0, n)} de ${de} ${cuandoVuelve(k)}. Con más nivel de ciudad hay más.`, de) : []; }).join('') : '';
  const deFondo = fondo === undefined || d.tipo === 'cerco' ? '' : una(dibujoA('moneda', 26), fondo - (gasto.monedas ?? 0), 'Monedas', d.tipo === 'faccion' ? 'Salen de la capital.' : 'Las que guarda la ciudad.');
  return deFondo || deCupo ? `<div class="en-cupo"><small>Para pagar</small>${deFondo}${deCupo}</div>` : '';
}
function htmlMesa(p: ProyeccionJugador, d: DuenoTablon): string {
  const faltan = borradoresDe(p, d);
  return `${paraPagar(p, d)}${faltan.length ? `${cinta('Lo que os falta ahora')}<div class="en-sueltos">${faltan.map((x, i) => {
    const b = blancoDe(p, x.objetivo.objetivoId), falta = b.falta[x.objetivo.recurso ?? ''], pega = noSeCuelga(d, x);
    return `<div><i>${deAqui(x.objetivo, 38)}</i><i>${dibujoDe(b, 46)}</i><span><b>${escapar(titulo(x.objetivo, b))}</b>${falta ? `Le faltan ${miles(falta)}` : escapar(b.detalle)}</span><div>${boton(`cambia:${i}`, 'Cambiar')}${boton(`cuelga:${i}`, 'Colgar', 'vp-liso fa-si', `${apagado(Boolean(pega))}${letrero('Colgarlo tal cual', [pega || `Para ${x.puestos === 1 ? 'uno' : x.puestos}, ${x.dias} días y ${x.paga.monedas} monedas para cada uno.`])}`)}</div></div>`;
  }).join('')}</div>` : ''}${cinta(faltan.length ? 'Pedir otra cosa' : '¿Qué pides?')}<div class="en-tipos">${pides(p, d).map((q) => { const hay = blancosDe(p, d, q).length > 0; return boton(`tipo:${q}`, `<span class="ms-med">${dibujoEn(TIPO[q]!.dibujo, 34)}</span><b>${TIPO[q]!.nombre}</b><small>${hay ? TIPO[q]!.que : TIPO[q]!.nadie}</small>`, '', apagado(!hay)); }).join('')}</div>`;
}

const masMenos = (que: string, dentro: string, n: number, minimo: number, maximo: number): string =>
  `<span class="en-num">${boton(`${que}:-1`, '−', '', `${apagado(n <= minimo)} aria-label="Menos"`)}<b>${dentro}</b>${boton(`${que}:1`, '+', '', `${apagado(n >= maximo)} aria-label="Más"`)}</span>`;
const A_LA_VISTA = 12, PALABRAS = 90, PUESTOS = 10, PASO_MONEDAS = 10;
const FALTA = 'Falta', FAMILIAS: Record<string, string[]> = {
  Comida: ['trigo', 'harina', 'pan', 'carne', 'leche', 'queso', 'uva', 'vino', 'aceituna', 'aceite', 'cebada', 'cerveza', 'sesamo', 'aceiteSesamo'],
  Taller: ['lingoteCobre', 'lingoteEstano', 'lingoteBronce', 'lingoteHierro', 'cuero', 'cueroCurtido', 'cueroCalidad', 'chatarraCobre', 'chatarraBronce', 'chatarraHierro'],
  Guerra: ['armaMadera', 'armaCobre', 'armaBronce', 'armaBronceCalidad', 'armaHierro', 'armaHierroCalidad', 'armaduraBasica', 'armaduraIntermedia', 'armaduraBronce', 'armaduraBronceCalidad', 'carroGuerra'],
};
const familiaDe = (r: string): string => Object.keys(FAMILIAS).find((f) => FAMILIAS[f]!.includes(r)) ?? 'Materias';
/** Qué se pide, por familias; delante, lo que le falta a quien se le lleva. */
function queBien(b: Blanco, recurso: string, cerco: boolean): string {
  const faltan = Object.keys(b.falta), hay = [...(faltan.length ? [FALTA] : []), ...(cerco ? [] : ['Materias', ...Object.keys(FAMILIAS)])];
  const pedida = mesa?.familia ?? '', ve = hay.includes(pedida) ? pedida : cerco || faltan.includes(recurso) ? FALTA : familiaDe(recurso), bienes = ve === FALTA ? faltan : BIENES.filter((r) => familiaDe(r) === ve);
  return `${cinta('¿Qué?')}${hay.length > 1 ? `<div class="en-dias en-familias">${hay.map((f) => boton(`familia:${f}`, f, '', elegido(f === ve))).join('')}</div>` : ''}<div class="en-fila en-bienes">${bienes.map((r) => boton(`bien:${r}`, `${dibujoA(`r-${r}`, 32)}<b>${escapar(nombreDeBien(r))}</b>${b.falta[r] ? `<small>Faltan ${miles(b.falta[r])}</small>` : ''}`, '', elegido(r === recurso))).join('')}</div>`;
}
/** Lo que hace falta en un cerco. */
function queHaceFalta(p: ProyeccionJugador, d: DuenoTablon, a: PorColgar): string {
  const c = p.cercos!.find((x) => x.id === d.id)!, puede = tareasQuePides(p, d);
  return `${cinta('¿Qué hace falta?')}<div class="en-fila en-tareas">${tareasDe(c, false).filter(([t]) => puede.includes(t)).map(([t, x]) => boton(`tarea:${t}`, `${dibujoDeTarea(p, c, x, 38)}<b>${x.nombre}</b>`, '', elegido(t === tareaDe(a.objetivo)))).join('')}</div>`;
}
function htmlEditor(p: ProyeccionJugador, d: DuenoTablon, a: PorColgar): string {
  const { tipo, objetivoId, recurso } = a.objetivo, cerco = d.tipo === 'cerco', b = blancoDelEncargo(p, d, a.objetivo), gasto = enTotal(a.paga, a.puestos), todos = blancosDe(p, d, tipo), { paso, tope } = pasoDe(d, a);
  const ve = todos.slice(0, A_LA_VISTA), donde = ve.some((x) => x.id === objetivoId) ? ve : [b, ...ve.slice(1)], e: DePapel = { ...a, hasta: p.instante + a.dias * 86_400_000 }, juntos = a.puestos > 1;
  const cada = recurso || tipo === 'guarnicion' ? `<span class="en-cada">${masMenos('cantidad', `${recurso ? dibujoA(`r-${recurso}`, 26) : ''}${enSuyo(a.objetivo, a.cantidad)}`, a.cantidad, paso, tope)}<small>cada uno${juntos && recurso ? `<br>${miles(a.cantidad * a.puestos)} en total` : ''}</small></span>` : '';
  const premios = premias(p, d) ? (['medallasHeroe', 'planos2', 'medallasUnidad', 'planos3'] as const).map((k) => filaDePremio(k, a.paga[k], Math.max(a.paga[k], topeDe(d, k, a.puestos)), 'paga')).filter(Boolean).join('') : d.tipo === 'plaza' ? '<p>Las medallas y los planos los añade el Gobernador.</p>' : '';
  return `${paraPagar(p, d, gasto)}<div class="en-taller"><div class="en-muestra"><div class="en-corcho"><div class="en-papel">${cara(p, e, b)}<div class="en-gente">${'<i></i>'.repeat(Math.min(CABEN, a.puestos))}${a.puestos > CABEN ? `<small>y ${a.puestos - CABEN} más</small>` : ''}</div>${premioDe(p, d, e)}</div></div></div><div class="en-hace">
    ${cerco ? queHaceFalta(p, d, a) : ''}${donde.length < 2 ? '' : `${cinta(TIPO[tipo]!.pregunta)}<div class="en-fila">${donde.map((x) => boton(`donde:${x.id}`, `${dibujoDe(x, 44)}<b>${escapar(sinArticulo(x.nombre))}</b><small>${Object.values(x.falta).some(Boolean) ? 'Le falta material' : escapar(x.detalle)}</small>`, '', elegido(x.id === objetivoId))).join('')}</div>`}${todos.length > 1 ? boton('busca', `${dibujoA('mapa', 24)}Buscar en el mapa`, 'vp-liso en-busca') : ''}
    ${!recurso || cerco && (recurso === 'trigo' || !Object.keys(b.falta).length) ? '' : queBien(b, recurso, cerco)}
    <div class="en-dos"><div>${cinta('¿Entre cuántos?')}<div class="en-cuantos"><span>${Array.from({ length: PUESTOS }, (_, i) => boton(`puestos:${i + 1}`, dibujoA('casco', 24), '', `${elegido(i < a.puestos)} aria-label="${i + 1}"`)).join('')}</span>${cada}</div></div>${cerco ? '' : `<div>${cinta('¿Qué se lleva cada uno?')}<div class="en-paga"><span class="en-cada">${masMenos('monedas', `${dibujoA('moneda', 24)}${a.paga.monedas}`, a.paga.monedas, 0, Math.min(500, Math.floor((d.tablon.fondo ?? Infinity) / a.puestos)))}${juntos && gasto.monedas ? `<small>${miles(gasto.monedas)} en total</small>` : ''}</span>${premios}</div></div>`}</div>
    ${cinta('¿Hasta cuándo?')}<div class="en-dias">${diasDe(p, d, tipo).map((n) => boton(`dias:${n}`, mayuscula(plazoDe(p, p.instante + n * 86_400_000).texto.replace(/^el /, '')), '', elegido(n === a.dias))).join('')}</div>
    ${cinta('Unas palabras')}<textarea rows="2" maxlength="${PALABRAS}" data-tablon-texto aria-label="Unas palabras" placeholder="Si quieres decir algo más">${escapar(a.texto)}</textarea></div></div>`;
}

/** El tablón; `mas` (HTML) va debajo, salvo mientras se cuelga uno. */
export function pintarTablon(p: ProyeccionJugador, d: DuenoTablon, mas: string): Pintado {
  if (mesa?.de === d.id && !pides(p, d).length) mesa = null;
  if (mesa?.de !== d.id) return { html: `${d.tipo === 'plaza' && esTuyo(p, d) ? deHoy(p) : ''}${corcho(p, d)}${mas}` };
  const { a } = mesa, pega = a ? noSeCuelga(d, a) : '';
  return {
    html: a ? htmlEditor(p, d, a) : htmlMesa(p, d),
    pie: `${pega ? `<p class="fa-pie fa-mot">${pega}</p>` : ''}<div class="losa-pie">${acto(a && d.tipo !== 'cerco' ? 'Atrás' : 'Volver al tablón', toca('atras'))}${a ? acto('Colgarlo', toca('sella'), { clase: 'fuerte', apagado: Boolean(pega) }) : ''}</div>`,
  };
}

// ---------------------------------------------------------------- elegirlo en el mapa

const CAPAS_DE_ELEGIR: ReadonlySet<string> = new Set(['territorios', 'pueblos', 'avanzadas', 'bandidos', 'caravanas', 'enemigos', 'batallas']);
/** Elegir en el mapa a dónde apunta: vale lo que esté rodeado de oro, y se coge lo más cercano a donde se toque. */
function enElMapa(p0: ProyeccionJugador, d: DuenoTablon, a: PorColgar, alElegir: (b: Blanco) => void): Eleccion {
  const { tipo, objetivoId } = a.objetivo, valen = (): Blanco[] => blancosDe(estadoCliente.proyeccionUltima ?? p0, d, tipo).filter((b) => b.donde), lejos = (b: Blanco, q: Point): number => Math.hypot(b.donde!.x - q.x, b.donde!.y - q.y);
  const elegida = (q: Point): Blanco | undefined => valen().sort((x, y) => lejos(x, q) - lejos(y, q))[0], ahora = blancoDe(p0, objetivoId);
  const eleccion: Eleccion = {
    dibujo: 'encargo', pregunta: TIPO[tipo]!.pregunta, pista: `Toca ${TIPO[tipo]!.busca}.`, ver: [[ahora, ...valen().slice(0, A_LA_VISTA)].flatMap((b) => b.donde ?? [])], capas: CAPAS_DE_ELEGIR,
    suelo(ctx, escala) {
      const suya = eleccion.punto && elegida(eleccion.punto)?.id;
      for (const b of valen()) {
        ctx.beginPath(); ctx.ellipse(b.donde!.x * escala, b.donde!.y * escala, 46, 25, 0, 0, 7);
        ctx.fillStyle = b.id === suya ? '#ffd23fcc' : '#ffd23f55'; ctx.fill(); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = b.id === suya ? 7 : 2.4; ctx.stroke();
      }
    },
    encima() {},
    carta(q) {
      const b = elegida(q);
      if (!b) return `<header><h2>${escapar(TIPO[tipo]!.nombre)}</h2></header>${banda}<div class="losa-cuerpo"><p class="vp-pista">Ya no queda nada que elegir.</p></div>`;
      const falta = Object.entries(b.falta);
      return `<header><h2>${escapar(titulo({ ...a.objetivo, ...(falta[0] ? { recurso: falta[0][0] } : {}) }, b))}</h2></header>${banda}<div class="losa-cuerpo"><div class="escena">${dibujoDe(b, 88)}</div>${b.detalle ? `<p class="vp-pista">${escapar(b.detalle)}</p>` : ''}${falta.length ? `<p class="vp-pista">Le faltan ${falta.map(([r, n]) => `${miles(n)} de ${nombreDeBien(r).toLowerCase()}`).join(', ')}.</p>` : ''}</div>
        <div class="losa-pie">${acto('Pedirlo aquí', 'data-eleccion="marcar"', { id: 'encargo', clase: 'fuerte' })}${acto('Otro', 'data-eleccion="otro"')}</div>`;
    },
    mandar(q) { const b = elegida(q); if (b) alElegir(b); return Promise.resolve(b ? null : 'Ya no queda nada que elegir.'); },
  };
  return eleccion;
}

// ---------------------------------------------------------------- cablear

type Orden = (x: string, b: HTMLElement, n: string) => void;
const alPulsar = (cuerpo: HTMLElement, hacer: Record<string, Orden>): void => alTocar(cuerpo, 'data-tablon', (x, b) => { const [que, dato = '', n = ''] = x.split(':'); hacer[que!]?.(dato, b, n); });
/** Lo que se hace en cualquier papel, esté donde esté: cogerlo, dejarlo, cobrarlo, retirarlo y verlo en el mapa. */
export function cablearPapeles(c: Pick<ContextoTablon, 'proyeccion' | 'cuerpo' | 'ejecutar'> & Partial<Pick<ContextoTablon, 'verCosa'>>): void {
  const p = c.proyeccion, encargo = (id: string): { d: DuenoTablon; e: EncargoDeTablon } | undefined => tablones(p).flatMap((d) => d.tablon.encargos.map((e) => ({ d, e }))).find(({ e }) => e.id === id), orden = (tipo: string): Orden => (encargoId, b) => void mandar(c, b, tipo, { encargoId });
  alPulsar(c.cuerpo, {
    toma: orden('aceptarEncargo'), deja: orden('dejarEncargo'), retira: orden('retirarEncargo'),
    cobra: (encargoId, b) => { const x = encargo(encargoId); if (x) void cobrarEncargo(c, b, encargoId, premiosDeEncargo(x.e.paga)); },
    mapa: (id) => { const x = encargo(id), b = x && blancoDelEncargo(p, x.d, x.e.objetivo); if (b?.donde) c.verCosa?.(b.sel, b.donde); },
  });
}
/** La ficha de un encargo cogido: su papel. */
export function papelDe(p: ProyeccionJugador, m: Pick<MisionVista, 'dueno' | 'duenoId' | 'id'>): string {
  const d = m.dueno === 'tablon' ? tablones(p).find((x) => x.id === m.duenoId) : undefined, e = d?.tablon.encargos.find((x) => x.id === m.id);
  return d && e ? `<div class="en-suelta">${papel(p, d, e)}</div>` : '';
}

/** Abre la mesa con un encargo para eso. */
export function pedirAyuda(p: ProyeccionJugador, d: DuenoTablon, tipo: TipoEncargo, objetivoId: string): void { soltarTablon(); mesa = { de: d.id, a: porColgar(p, d, tipo, blancoDe(p, objetivoId)) }; }

/** Cambia a dónde apunta: si le falta algo, se pide eso. */
function apunta(p: ProyeccionJugador, d: DuenoTablon, a: PorColgar, b: Blanco): void {
  const { objetivo } = porColgar(p, d, a.objetivo.tipo, b);
  delete mesa?.familia;
  a.objetivo = a.objetivo.recurso && !Object.keys(b.falta).length ? { ...objetivo, recurso: a.objetivo.recurso } : objetivo;
}

export function cablearTablon(c: ContextoTablon, d: DuenoTablon): void {
  const p = c.proyeccion, orden = (b: HTMLElement, tipo: string, params: object): Promise<boolean> => mandar(c, b, tipo, params);
  const cuelga = async (b: HTMLElement, x: PorColgar): Promise<void> => {
    if (!await orden(b, 'colgarEncargo', ordenDeColgar(d, x))) return;
    mostrarAviso(`Colgado: ${titulo(x.objetivo, blancoDelEncargo(p, d, x.objetivo))}.`);
    soltarTablon();
    c.repintar();
  };
  const cambia = (hacer: (a: PorColgar) => void): void => { if (mesa?.a) { hacer(mesa.a); c.repintar(); } };
  alPulsar(c.cuerpo, {
    filtro: (q) => { filtro = filtro === q ? '' : q as TipoEncargo; c.repintar(); },
    mesa: () => { mesa = { de: d.id, ...(d.tipo === 'cerco' ? { a: porColgarEnCerco(p, d, 'abastecer') } : {}) }; premio = null; c.repintar(); },
    atras: () => { mesa = mesa?.a && d.tipo !== 'cerco' ? { de: d.id } : null; c.repintar(); },
    tarea: (t) => cambia((a) => { const x = porColgarEnCerco(p, d, t as TareaDeCerco); Object.assign(a, { ...x, puestos: a.puestos, dias: Math.max(a.dias, x.dias), texto: a.texto }); }),
    premia: (id) => { premio = premio?.id === id ? null : { id, paga: {} }; c.repintar(); },
    suma: (k, _b, n) => { if (premio) premio.paga[k as Premio] = Number(n); c.repintar(); },
    da: async (encargoId, b) => { if (premio && await orden(b, 'premiarEncargo', { encargoId, premio: enTotal(premio.paga, 1) })) { premio = null; c.repintar(); } },
    cuelga: (i, b) => { const x = borradoresDe(p, d)[Number(i)]; if (x) void cuelga(b, x); },
    cambia: (i) => { mesa = { de: d.id, a: borradoresDe(p, d)[Number(i)] }; c.repintar(); },
    tipo: (q) => { const tipo = q as TipoEncargo, b = blancosDe(p, d, tipo)[0]; if (b) mesa = { de: d.id, a: porColgar(p, d, tipo, b) }; c.repintar(); },
    donde: (id) => cambia((a) => apunta(p, d, a, blancoDe(p, id))),
    familia: (f) => { if (mesa) mesa.familia = f; c.repintar(); },
    busca: () => { const a = mesa?.a; if (a) c.buscarEnMapa(enElMapa(p, d, a, (b) => apunta(p, d, a, b))); },
    bien: (r) => cambia((a) => { a.objetivo = { ...a.objetivo, recurso: r }; }),
    puestos: (n) => cambia((a) => { a.puestos = Number(n); }),
    cantidad: (s) => cambia((a) => { const { paso, tope } = pasoDe(d, a); a.cantidad = Math.max(paso, Math.min(tope, (Math.floor(a.cantidad / paso) + (Number(s) > 0 ? 1 : a.cantidad % paso ? 0 : -1)) * paso)); }),
    dias: (n) => cambia((a) => { a.dias = Number(n); a.cantidad = Math.min(a.cantidad, pasoDe(d, a).tope); }),
    monedas: (s) => cambia((a) => { a.paga = { ...a.paga, monedas: Math.max(0, a.paga.monedas + Number(s) * PASO_MONEDAS) }; }),
    paga: (k, _b, n) => cambia((a) => { a.paga = { ...a.paga, [k]: Number(n) }; }),
    sella: (_x, b) => { if (mesa?.a) void cuelga(b, mesa.a); },
  });
  c.cuerpo.querySelector<HTMLTextAreaElement>('[data-tablon-texto]')?.addEventListener('input', (ev) => { if (mesa?.a) mesa.a.texto = (ev.target as HTMLTextAreaElement).value; });
}
