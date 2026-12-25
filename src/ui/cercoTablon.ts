// El tablón de un cerco, en el campamento y en la ciudad cercada (maqueta aprobada por Víctor): lo que suma en el momento, lo que pide el mando atacante y quién ayuda más. Sus tareas, en
// `cercoTareas.ts`; los papeles, en `tablon.ts`; su CSS, en `estilos/tablon.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoEn } from '../dibujos/dibujos';
import type { CercoDeMapa, PuestoDeCerco, TareaDeCerco } from '../tiposDominio';
import { porEntrega, puntosDe, tareasDe } from './cercoTareas';
import { colorDeFaccion } from './faccionLogica';
import { nombreDeFaccion } from './interaccionAjena';
import { miles } from './juegoVisual';
import { cinta, letrero } from './piezas';
import { dibujoDeTarea, laurel, pintarTablon } from './tablon';
import { abiertos, pides, tablonDeCerco } from './tablonLogica';
import { nombre, persona, podio, type Pintado } from './ventanaPlaza';

const suNombre = (p: ProyeccionJugador, heroeId: string): string => (heroeId === p.heroeId ? 'Tú' : nombre(p, heroeId));
const conPuntos = (l: PuestoDeCerco[]): PuestoDeCerco[] => l.filter((x) => x.puntos > 0);

/** Los tres primeros, al acabar; con menos de tres no hay podio. */
export function losQueMasAyudaron(p: ProyeccionJugador, l: PuestoDeCerco[]): string {
  const van = conPuntos(l);
  return van.length > 2 ? `<div class="vp">${cinta('Los que más ayudaron')}${podio(p, van, suNombre)}</div>` : '';
}

function tabla(p: ProyeccionJugador, c: CercoDeMapa, l: PuestoDeCerco[], dentro: boolean): string {
  const tareas = tareasDe(c, dentro);
  return `<ol class="en-puestos">${l.map((x, i) => `<li${x.heroeId === p.heroeId ? ' class="yo"' : ''}><i>${i + 1}</i>${persona(p, x.heroeId, 40)}<b>${suNombre(p, x.heroeId)}</b><span>${tareas.filter(([t]) => x.veces[t]).map(([t, y]) =>
    `<em${letrero(y.nombre, [`${x.veces[t]} × ${puntosDe(t)}`])} tabindex="0">${dibujoEn(y.encima ?? y.dibujo, 24, colorDeFaccion(p, p.faccionId ?? ''))}${x.veces[t]}</em>`).join('')}</span><strong>${miles(x.puntos)}</strong></li>`).join('')}</ol>`;
}
function quienAyudaMas(p: ProyeccionJugador, c: CercoDeMapa, l: PuestoDeCerco[], dentro: boolean, titulo = 'Quién ayuda más'): string {
  const van = conPuntos(l);
  return `${cinta(titulo)}${van.length > 2 ? podio(p, van, suNombre) : ''}${van.length ? tabla(p, c, van, dentro) : '<p class="vp-pista">Aún no ha sumado nadie.</p>'}`;
}

/** Dónde se hace: la ventana del campamento o la lengüeta de la ciudad que se abre al tocar la tarea. */
type Puertas = Partial<Record<TareaDeCerco, string>>;
function sumaEnElMomento(p: ProyeccionJugador, cercos: CercoDeMapa[], dentro: boolean, puertas: Puertas): string {
  const c = cercos[0]!, falta = Object.keys(dentro ? c.faltanEnLaCiudad : c.faltanEnElCampamento).length > 0, mios = cercos.flatMap((x) => (dentro ? x.clasificacionDefensora : x.clasificacion).filter((y) => y.heroeId === p.heroeId));
  return `${cinta('Suma en el momento')}<div class="en-suma${dentro ? ' cuatro' : ''}">${tareasDe(c, dentro).map(([t, x]) => {
    const sobra = t === 'materiales' && !falta, hoyYa = t === 'escolta' && mios.some((y) => y.escoltadoHoy), de = porEntrega(t), lleva = Math.floor(mios.reduce((n, y) => n + (y.resto[t] ?? 0), 0));
    const cada = sobra ? 'Ahora no hace falta' : hoyYa ? 'Hoy ya cuenta' : lleva < 0 ? `Antes, repón ${miles(-lleva)}` : x.cada;
    const cara = `${dibujoDeTarea(p, c, x, 50)}<b>${x.nombre}</b><small>${cada}</small>${de && !sobra ? `<u style="--l:${Math.round((Math.max(0, lleva) / de) * 100)}%"></u>` : ''}${laurel(puntosDe(t))}`;
    const dice = letrero(x.nombre, [x.que, lleva > 0 && !sobra ? `Llevas ${miles(lleva)} de los próximos ${miles(de)}.` : '']);
    return puertas[t] && !sobra ? `<button type="button" ${puertas[t]}${dice}>${cara}</button>` : `<div${sobra || hoyYa ? ' class="no"' : ''}${dice} tabindex="0">${cara}</div>`;
  }).join('')}</div>`;
}

const EN_LA_CRONICA = '<p class="vp-pista">Cada punto es también uno de Participación. Al acabar el cerco, los tres primeros quedan en la Crónica.</p>';
export function tablonDelCampamento(p: ProyeccionJugador, c: CercoDeMapa): Pintado {
  const d = tablonDeCerco(c), x = d && (pides(p, d).length || abiertos(d)) ? pintarTablon(p, d, '') : undefined;
  if (x?.pie) return x;
  return { html: `${sumaEnElMomento(p, [c], false, { abastecer: 'data-panel="almacen"', materiales: 'data-panel="almacen"', asalto: 'data-panel="gente"' })}${x ? `${cinta('Lo pide el mando')}${x.html}` : ''}${quienAyudaMas(p, c, c.clasificacion, false)}${EN_LA_CRONICA}` };
}
/** `muralla`: el atributo que abre su lengüeta. */
export function tablonDeLaCiudad(p: ProyeccionJugador, cercos: CercoDeMapa[], muralla: string): string {
  return `${sumaEnElMomento(p, cercos, true, { materiales: muralla })}${cercos.map((c) => quienAyudaMas(p, c, c.clasificacionDefensora, true, cercos.length > 1 ? `Contra ${nombreDeFaccion(p, c.atacanteId)}` : undefined)).join('')}${EN_LA_CRONICA}`;
}
