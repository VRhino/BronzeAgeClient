// La ventana de los Aedas de la plaza: el que está de paso y vende saberes, y los que viven en ella y cantan épicas; se toca a quién oír. Compra y encarga cantos el Rey o el Gobernador estando dentro.
// Solo en una plaza de tu Facción: al de paso solo le compra ella. Su CSS, en `estilos/sitios.css`.
import { catalogoDeTecnologia, type CatalogoTecnologia, type ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import { nombreDeAeda } from '../mundo/aedas';
import { EDIFICIO_NOMBRE } from '../paletas';
import type { AedaResidenteProyectado, Asentamiento } from '../tiposDominio';
import { nombreDeTecnologia, precioDeAeda } from './aedas';
import { mostrar as mostrarAviso } from './avisos';
import { confirmar } from './dialogo';
import { textoEnTiempoReal } from './estadoCliente';
import { ROMANO } from './faccionComun';
import { soyRey } from './faccionLogica';
import { saber } from './faccionSaber';
import { estaDentro } from './flotaLogica';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { acto, escapar, letrero } from './piezas';
import { alTocar, cuantoHay, mandar, reloj, type Pintado } from './ventanaPlaza';

const dePaso = (p: ProyeccionJugador, a: Asentamiento) => (p.aedasAvistados ?? []).filter((x) => x.enAsentamientoId === a.id);
const deCasa = (p: ProyeccionJugador, a: Asentamiento): AedaResidenteProyectado[] => (p.aedasResidentes ?? []).filter((x) => x.asentamientoId === a.id);
export const hayAedasEnPlaza = (p: ProyeccionJugador, a: Asentamiento): boolean => Boolean(p.faccionId) && a.faccionId === p.faccionId && dePaso(p, a).length + deCasa(p, a).length > 0;

const manda = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): boolean => estaDentro(p, a) && (soyRey(p) || a.cargos?.gobernadorId === p.heroeId);
/** El dibujo de un Aeda, siempre el mismo para el mismo: hay cinco. */
const figuraDe = (id: string, casa: boolean): string => `aeda${Number(/(\d+)$/.exec(id)?.[1] ?? 0) % 5}${casa ? '-casa' : ''}`;

let oyendo: string | null = null;

// ---------------------------------------------------------------- lo que pide un canto

type Capitulo = CatalogoTecnologia['EPICAS'][string]['capitulos'][number];
const DIBUJO_DE_HECHO: Record<string, string> = { obra: 'construir', batalla: 'batalla', defensa: 'defensa', conquista: 'levanta', ascenso: 'ciudad5', adopcion: 'misiones', caravana: 'caravana' };
const dibujoDeHecho = (x: Capitulo, alto: number): string => dibujoA(x.edificio ? `e-${x.edificio}` : DIBUJO_DE_HECHO[x.hecho] ?? 'lira', alto);
function quePide(cat: CatalogoTecnologia, { hecho, cantidad: n, edificio }: Capitulo): string {
  switch (hecho) {
    case 'obra': return edificio ? `Acabad la obra o una mejora: ${EDIFICIO_NOMBRE[edificio] ?? edificio}` : 'Acabad una obra o una mejora';
    case 'batalla': return n > 1 ? `Ganad ${n} batallas a otras Facciones` : 'Ganad una batalla a otra Facción';
    case 'defensa': return n > 1 ? `Resistid ${n} asedios en esta ciudad` : 'Resistid un asedio en esta ciudad';
    case 'conquista': return n > 1 ? `Conquistad ${n} ciudades` : 'Conquistad una ciudad';
    case 'ascenso': return 'Subid de nivel esta ciudad';
    case 'adopcion': return n > 1 ? `Aprended otros ${n} saberes` : 'Aprended otro saber';
    case 'caravana': return `Que lleguen ${n} caravanas de esta ciudad con ${cat.AEDAS.epica.cargaMinimaCaravana ?? 100} o más de carga`;
    default: return cat.TITULO_CAPITULO[hecho] ?? hecho;
  }
}

// ---------------------------------------------------------------- la sala

function htmlSala(c: ContextoPlaza, cat: CatalogoTecnologia | null): string {
  const { proyeccion: p, asentamiento: a } = c, casa = deCasa(p, a), r = cat?.AEDAS.residentes;
  const caben = a.edificios.some((e) => e.tipo === 'palacio' && e.estado === 'activo') && (a.poblacion?.nobleza ?? 0) > 0 ? r?.cupoPorNivel?.[a.nivel] ?? 0 : 0;
  const quien = (id: string, dib: string, alto: number, nombre: string, texto: string, mas = ''): string =>
    `<button type="button" class="st-per" data-oir="${escapar(id)}" aria-pressed="${id === oyendo}">${dibujoA(dib, alto)}<b>${escapar(nombre)}</b><small>${texto}</small>${mas}</button>`;
  return `<div class="st-sala">${dibujo('sala-aedas')}<div class="st-gente">${dePaso(p, a).map((x) => quien(x.id, figuraDe(x.id, false), 132, nombreDeAeda(x.id), 'De paso')).join('')}<span class="st-fuego">${dibujoA('hoguera', 64)}</span>${
    casa.map((x) => quien(x.id, figuraDe(x.id, true), 112, x.nombre, x.epica ? 'Canta' : 'Está libre', x.epica || !manda(c) || !p.tecnologia?.epicasPosibles?.length ? '' : '<b class="pz-cuenta">!</b>')).join('')}${
    Array.from({ length: Math.max(0, caben - casa.length) }, () => `<span class="st-per vacio" tabindex="0"${letrero('Sitio libre', ['Vienen a vivir donde hay Palacio y nobles.', ...(r?.llegadaMinutos ? [`Llega uno cada ${textoEnTiempoReal(r.llegadaMinutos * 60_000)}.`] : [])])}>${dibujoA('asiento', 34)}<b>Sitio libre</b></span>`).join('')}</div></div>`;
}

// ---------------------------------------------------------------- el de paso

function htmlVenta(c: ContextoPlaza, cat: CatalogoTecnologia | null, id: string): string {
  const { proyeccion: p, asentamiento: a } = c, oro = Math.floor(cuantoHay(a, 'oro')), puede = manda(c), estancia = cat?.AEDAS.itinerantes?.estanciaMinutos;
  const rollos = (p.tecnologia?.reveladas ?? []).flatMap(({ tecnologiaId }) => {
    const pide = precioDeAeda(p, cat, tecnologiaId), s = saber(p, tecnologiaId, 74, c.refrescar);
    if (pide === null || !s) return [];
    const falta = Math.ceil(pide - oro);
    const trato = s.antes.length ? `<span class="st-pega">${dibujoA('candado', 24)}Antes hay que aprender ${escapar(s.antes.join(' y '))}</span>`
      : `<span class="st-oro${falta > 0 && puede ? ' no' : ''}">${miles(pide)}${dibujoA('r-oro', 24)}</span>${!puede ? '' : falta > 0 ? `<span class="st-pega">Faltan ${miles(falta)} de oro</span>` : acto('Comprar', `data-comprar="${escapar(tecnologiaId)}"`, { clase: 'fuerte' })}`;
    return `<article class="st-rollo">${s.medallon}<div><h4>${escapar(s.nombre)}</h4><small>Era ${ROMANO[s.era] ?? s.era}</small><span class="st-abre">${s.abre}</span></div><div class="st-trato">${trato}</div></article>`;
  });
  return `<div class="st-quien"><h3>${escapar(nombreDeAeda(id))}</h3>${estancia ? `<small>Se queda ${textoEnTiempoReal(estancia * 60_000)} en cada ciudad y sigue camino</small>` : ''}</div>${rollos.length
    ? `<p class="st-dice">«He visto cosas que aquí no conocéis.»</p>${rollos.join('')}<p class="vp-pista">${puede ? 'Lo paga el almacén de la ciudad. Al comprarlo os saltáis lo que os faltara y ya podéis aprenderlo en Facción.' : 'Los compra el Rey o el Gobernador desde dentro, y los paga el almacén de la ciudad.'}</p>`
    : `<div class="st-calla">${dibujoA('lira', 64)}<p>«Ya os he contado todo lo que sé.»</p></div>`}`;
}

// ---------------------------------------------------------------- los de casa

/** La épica que canta, pintada en un friso: un cuadro por capítulo y, al final, el saber que se gana. */
function htmlCanto(c: ContextoPlaza, cat: CatalogoTecnologia, x: AedaResidenteProyectado): string {
  const e = x.epica!, capitulos = cat.EPICAS[e.tecnologiaId]?.capitulos ?? [], ahora = capitulos[e.capitulo], s = saber(c.proyeccion, e.tecnologiaId, 70);
  const espera = e.ultimoHechoEn === undefined ? 0 : cat.AEDAS.epica.enfriamientoMinutos * 60_000 - (c.proyeccion.instante - e.ultimoHechoEn);
  const cuadro = (y: Capitulo, i: number): string => {
    const ya = i < e.capitulo, hoy = i === e.capitulo;
    return `<span class="${ya ? 'ya' : hoy ? 'hoy' : 'aun'}"${letrero(`${i + 1}. ${cat.TITULO_CAPITULO[y.hecho] ?? ''}`, [`${quePide(cat, y)}.`, ...(ya ? ['Hecho.'] : [])])} tabindex="0">${dibujoDeHecho(y, 54)}<em>${ya ? '' : Array.from({ length: y.cantidad }, (_, j) => `<i${hoy && j < e.hechos ? ' class="si"' : ''}></i>`).join('')}</em></span>`;
  };
  return `<div class="st-epica"><h4>${escapar(cat.EPICAS[e.tecnologiaId]?.nombre ?? e.nombre)}</h4>
    <div class="st-friso">${capitulos.map(cuadro).join('')}<span class="fin"${letrero(s?.nombre ?? '', ['Lo que ganáis al acabar el canto.'])} tabindex="0">${s?.medallon ?? ''}</span></div>
    ${ahora ? `<div class="st-cap"><span class="st-num">${e.capitulo + 1}<small>de ${e.capitulos}</small></span><span><b>${escapar(cat.TITULO_CAPITULO[ahora.hecho] ?? e.tituloCapitulo)}</b>${escapar(quePide(cat, ahora))}. ${ahora.cantidad > 1 ? `Lleváis ${e.hechos}.` : ''}${espera > 0 ? `<small>${reloj(textoEnTiempoReal(espera))} para que cuente el siguiente hecho</small>` : ''}</span></div>` : ''}
    <p class="st-gana">Al acabarlo podréis aprender <b>${escapar(s?.nombre ?? '')}</b>, aunque os falte algo.</p></div>`;
}

function htmlLibre(c: ContextoPlaza, cat: CatalogoTecnologia, x: AedaResidenteProyectado): string {
  const posibles = c.proyeccion.tecnologia?.epicasPosibles ?? [], calla = (texto: string): string => `<div class="st-calla">${dibujoA('lira', 64)}<p>${texto}</p></div>`;
  if (!posibles.length) return calla('Ahora no hay ningún canto que podáis pedirle.');
  if (!manda(c)) return calla('Espera a que el Rey o el Gobernador le encargue un canto desde la ciudad.');
  return `<p class="st-dice">«¿Qué hazaña queréis que cante?»</p><div class="st-cantos">${posibles.map((id) => {
    const s = saber(c.proyeccion, id, 66), canto = cat.EPICAS[id];
    return canto && s ? `<button type="button" class="st-canto" data-cantar="${escapar(id)}" data-aeda="${escapar(x.id)}">${s.medallon}<span><b>${escapar(canto.nombre)}</b><small>Para aprender ${escapar(s.nombre)}</small><span class="st-pasos">${
      canto.capitulos.map((y) => `<span${letrero(cat.TITULO_CAPITULO[y.hecho] ?? '', [`${quePide(cat, y)}.`])}>${dibujoDeHecho(y, 30)}${y.cantidad > 1 ? `<u>${y.cantidad}</u>` : ''}</span>`).join('')}</span></span><strong>Que lo cante</strong></button>` : '';
  }).join('')}</div><p class="vp-pista">No cuesta nada. Cada hecho cuenta ${textoEnTiempoReal(cat.AEDAS.epica.enfriamientoMinutos * 60_000)} después del anterior.</p>`;
}

function htmlLoQueDan({ proyeccion: p, asentamiento: a }: ContextoPlaza, cat: CatalogoTecnologia): string {
  const n = deCasa(p, a).length, r = cat.AEDAS.residentes, orden = a.ordenPublico?.factores.find((f) => f.id === 'aedas')?.puntos;
  const da = (dib: string, alto: number, cuanto: string, nombre: string, texto: string): string => `<span${letrero(nombre, [texto])} tabindex="0">${dibujoA(dib, alto)}<b>${cuanto}</b>${nombre}</span>`;
  const parte = (x: number): string => `${Math.round(x * 100)}\u00a0%`;
  return `<div class="st-dan">${orden ? da('orden', 30, `+${orden}`, 'Orden', 'Lo que suman los Aedas que viven aquí.') : ''}${
    r?.bonoFelicidad ? da('g-pesants', 38, `+${parte(n * r.bonoFelicidad)}`, 'Más felices', 'Con la gente contenta, la ciudad crece más.') : ''}${
    r?.bonoNobleza ? da('g-nobleza', 38, `+${parte(n * r.bonoNobleza)}`, 'Más nobles', `Cada Aeda de casa hace que los nobles crezcan un ${parte(r.bonoNobleza)} más deprisa.`) : ''}${
    da('ti-mecenasAedas', 34, `+${n}`, 'Título de Mecenas', 'Es de la Facción con más: cada Aeda de casa suma 1 y cada canto acabado, 10.')}</div>`;
}

export function htmlAedas(c: ContextoPlaza): Pintado {
  const { proyeccion: p, asentamiento: a } = c, cat = catalogoDeTecnologia(c.refrescar), viene = dePaso(p, a), casa = deCasa(p, a);
  oyendo = [...viene, ...casa].find((x) => x.id === oyendo)?.id ?? viene[0]?.id ?? casa[0]?.id ?? null;
  const x = casa.find((y) => y.id === oyendo);
  if (!x) return { html: `${htmlSala(c, cat)}${oyendo ? htmlVenta(c, cat, oyendo) : ''}` };
  const deja = x.epica && manda(c) ? `<button type="button" class="vp-liso mal" data-callar="${escapar(x.id)}">Que deje el canto</button>` : '';
  return { html: `${htmlSala(c, cat)}<div class="st-quien"><h3>${escapar(x.nombre)}</h3><small>Vive en ${escapar(a.nombre ?? 'la ciudad')}</small>${deja}</div>${cat ? `${x.epica ? htmlCanto(c, cat, x) : htmlLibre(c, cat, x)}${htmlLoQueDan(c, cat)}` : ''}` };
}

export function cablearAedas(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a, proyeccion: p } = c, cat = catalogoDeTecnologia(() => {});
  alTocar(cuerpo, 'data-oir', (id) => { oyendo = id; c.refrescar(); });
  alTocar(cuerpo, 'data-comprar', async (id, b) => {
    const nombre = nombreDeTecnologia(cat, id);
    if (!await confirmar(`Lo paga el almacén de la ciudad: ${miles(precioDeAeda(p, cat, id) ?? 0)} de oro. Después hay que aprenderlo en Facción.`, { titulo: `¿Comprar ${nombre}?`, aceptar: 'Comprar' })) return;
    if (await mandar(c, b, 'comprarTecnologiaAeda', { asentamientoId: a.id, tecnologiaId: id })) mostrarAviso(`${nombre}: ya podéis aprenderlo en Facción.`);
  });
  alTocar(cuerpo, 'data-cantar', (id, b) => void mandar(c, b, 'empezarEpica', { asentamientoId: a.id, aedaId: b.getAttribute('data-aeda'), tecnologiaId: id }));
  alTocar(cuerpo, 'data-callar', async (id, b) => {
    if (await confirmar('Se pierde todo lo cantado hasta ahora. Después podrá empezar otro.', { titulo: '¿Que deje el canto?', aceptar: 'Que lo deje', peligro: true })) await mandar(c, b, 'abandonarEpica', { asentamientoId: a.id, aedaId: id });
  });
}
