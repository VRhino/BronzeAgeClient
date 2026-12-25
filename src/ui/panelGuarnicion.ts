// Quién guarda un sitio y las escuadras que dejas o sacas. En la plaza (Defensa › Guarnición): si resides, entre la muralla y tu campamento; de visita en una de tu Facción o a su puerta, entre la
// muralla y tu columna. Un pueblo y una avanzada se cuentan en `guarnicionDeFuera.ts`. El cupo es por héroe y en Liderazgo.
import { dibujoA, figura } from '../dibujos/dibujos';
import type { ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, Escuadron } from '../tiposDominio';
import { dibujoRoto } from './arrasada';
import { columnaALaPuerta, deLaColumna, miColumna } from './ejercitos';
import type { ContextoPlaza } from './ganchos';
import { enumerar } from './informeCombate';
import { mercenariosParaGuarnicion, puedeQuitarle, type ObjetivoDeGuarnicion } from './mercenarios';
import { reglas as reglasDelOrden } from './ordenPublico';
import { cinta, cuantos, escapar, tropa } from './piezas';
import { alTocar, cartaDeEscuadra, cupoDeTropa, fila, mandar, nada, nombre, persona } from './ventanaPlaza';

export const dentroDe = ({ proyeccion: { heroe: { ubicacion: u } }, asentamiento: a }: ContextoPlaza): boolean => u.tipo === 'asentamiento' && u.asentamientoId === a.id;

/** Dónde se deja tropa: la muralla de una plaza, un pueblo o una avanzada. */
export interface Puesto {
  objetivo: ObjetivoDeGuarnicion;
  /** La plaza cuyos mercenarios a sueldo pueden guardarlo. */
  madre: Asentamiento | undefined;
  /** «la plaza», «la aldea», «el fuerte»; y, si la tropa no está ahí sin más, «la muralla». */
  sitio: string;
  muro?: string;
  estacas?: boolean;
  /** De dónde salen y adónde vuelven tus escuadras; `null`, si no puedes moverlas. */
  lado: 'campamento' | 'columna' | null;
  mias: Escuadron[];
  dejar: Escuadron[];
  /** El Liderazgo que te cabe; sin él, aún no se sabe. */
  cupo: number | undefined;
  /** La tropa que se ve además de la tuya y la de los mercenarios. */
  otras: string[][];
  /** Lo propio del sitio y las filas de los demás héroes (HTML). */
  suyo: string;
  demas: string;
  pista: string;
  orden: (que: 'dejar' | 'sacar', escuadra: string) => [string, object];
}

/** De dónde salen y adónde vuelven tus escuadras de la plaza. */
function tuLado(c: ContextoPlaza): 'campamento' | 'columna' | null {
  if (!dentroDe(c) && columnaALaPuerta(c.proyeccion, c.asentamiento.posicion)) return 'columna';
  return c.resideAqui ? 'campamento' : dentroDe(c) && miColumna(c.proyeccion) ? 'columna' : null;
}

/** Tus escuadras en la muralla: las de tu campamento si resides, las dejadas de visita si no. */
const enLaMuralla = ({ proyeccion: p, asentamiento: a, resideAqui }: ContextoPlaza): Escuadron[] =>
  p.heroe.escuadrones.filter((s) => (resideAqui && s.contenedor.tipo === 'campamento' && s.enGuarnicion) || (s.contenedor.tipo === 'plaza' && s.contenedor.asentamientoId === a.id));

/** Los edificios que dan sitio en la muralla de una plaza. */
const CUARTELES: Record<string, string> = { barracon: 'el Barracón', galeriaDeTiro: 'la Galería de tiro' };

/** Cuántos muñecos caben sobre las almenas. */
const EN_ALMENAS = 13;

/** Lo que la tropa de la muralla da al Orden. */
function orden(a: Asentamiento): string {
  const o = a.ordenPublico;
  if (!o) return '';
  if (o.guarnicionRequerida <= 0) return fila(dibujoA('orden', 40), 'Aún no cuenta para el Orden', 'En una plaza de nivel 1 la gente no pide tropa.');
  const puntos = Math.round(o.factores.find((f) => f.id === 'guarnicion')?.puntos ?? 0), tope = reglasDelOrden()?.guarnicionMaximo ?? 30;
  return fila(dibujoA('orden', 40), `${puntos < 0 ? 'Resta' : 'Suma'} ${Math.abs(puntos)} al Orden`, puntos >= tope ? 'No puede sumar más.' : `Con más tropa sumaría hasta ${tope}.`, `<span class="vp-vara" style="--l:${Math.min(100, Math.round((o.guarnicion / o.guarnicionRequerida) * 100))}%"></span>`);
}

function puestoDePlaza(c: ContextoPlaza): Puesto {
  const { proyeccion: p, asentamiento: a } = c, lado = tuLado(c), otras = new Map<string, NonNullable<Asentamiento['guarnicion']>>();
  for (const s of a.guarnicion ?? []) if (s.heroeId !== p.heroeId) otras.set(s.heroeId, [...(otras.get(s.heroeId) ?? []), s]);
  return {
    objetivo: { campo: 'asentamientoId', id: a.id }, madre: a, sitio: 'la plaza', muro: 'la muralla', lado, mias: enLaMuralla(c), cupo: a.cupoGuarnicion ?? (c.resideAqui ? p.heroe.cupoGuarnicion : 0),
    dejar: lado === 'columna' ? deLaColumna(p) : lado ? p.heroe.escuadrones.filter((s) => s.cantidad > 0 && s.contenedor.tipo === 'campamento' && !s.enGuarnicion) : [],
    otras: [...otras.values()].map((l) => l.map((s) => s.tropaId)), suyo: orden(a),
    demas: [...otras].map(([id, l]) => `<div class="vp-fila vp-aj2">${persona(p, id, 50)}<span><b>${nombre(p, id)}</b>${cuantos(l.reduce((t, s) => t + s.cantidad, 0), 'hombre')}</span><span class="tropitas">${l.map((s) => tropa(s.tropaId, 50, [cuantos(s.cantidad, 'hombre')])).join('')}</span></div>`).join(''),
    pista: `Pelean si asedian la plaza. ${lado === 'columna' ? 'Se quedan cuando te vas: las recoges desde dentro o a la puerta.' : 'No salen contigo hasta que las saques.'}`,
    orden: (que, squadId) => [que === 'dejar' ? 'asignarGuarnicion' : 'retirarGuarnicion', { squadId }],
  };
}

export function htmlPuesto(p: ProyeccionJugador, s: Puesto): string {
  const { mias, lado, cupo } = s, uso = mias.reduce((t, x) => t + x.costeLiderazgo, 0), en = `En ${s.muro ?? s.sitio}`;
  const { guardando, libres } = mercenariosParaGuarnicion(p, s.madre, s.objetivo), lleva = (id: string) => p.heroesVisibles.find((h) => h.heroeId === id)?.escuadrasQueLleva ?? [];

  const grupos = [mias.map((x) => x.tropaId), ...s.otras, ...guardando.map((m) => lleva(m.mercenarioId).map((x) => x.tropaId))], total = grupos.flat().length;
  let caben = EN_ALMENAS;
  const arriba = grupos.map((l, i) => { const van = l.slice(0, caben); caben -= van.length; return van.length ? `<span${i === 0 ? ' class="mio"' : ''}>${van.map((t) => figura(`t-${t}`, 60)).join('')}</span>` : ''; }).join('');

  const nadie = '<p class="vp-nadie">Nadie</p>', caidos = Object.keys(CUARTELES).filter((t) => s.muro && s.madre?.edificios.some((e) => e.tipo === t && e.arrasado));
  const tuyas = !lado && !mias.length ? '' : `${cinta('Las tuyas')}${cupo === undefined ? ''  : cupo ? cupoDeTropa(uso, cupo) : caidos.length ? fila(dibujoRoto(caidos[0]!, 44), 'Aquí no cabe más tropa', `Hay que rehacer ${enumerar(caidos.map((t) => CUARTELES[t]!))}. La que está se queda.`, '', 'grave') : fila(dibujoA('e-barracon', 44), 'Aquí no cabe tropa', 'Hace falta un Barracón o una Galería de tiro.')}
    <div class="vp-dos"><div><h4>${en}</h4><div class="vp-cola">${mias.map((x) => cartaDeEscuadra(x, 'data-sacar', 'Sacar', !lado)).join('') || nadie}</div></div>
      ${lado ? `<div class="campo"><h4>En tu ${lado}</h4><div class="vp-cola">${s.dejar.map((x) => { const no = uso + x.costeLiderazgo > (cupo ?? Infinity); return cartaDeEscuadra(x, 'data-dejar', no ? 'No cabe' : 'Dejar', no); }).join('') || nadie}</div></div>` : ''}</div>
    <p class="vp-pista">${s.pista}</p>`;

  const deSueldo = [...guardando, ...libres].map((m) => {
    const guarda = guardando.includes(m), id = escapar(m.mercenarioId), boton = guarda ? (puedeQuitarle(p, m) ? `<button type="button" class="vp-liso" data-relevar="${id}">Relevar</button>` : '') : `<button type="button" class="vp-liso" data-que-guarde="${id}">Que guarde</button>`;
    return `<div class="vp-fila vp-aj2 paga">${persona(p, m.mercenarioId, 50, 'm')}<span><b>${nombre(p, m.mercenarioId)}</b><span class="vp-asueldo">${dibujoA('moneda', 15)}A sueldo</span>${guarda ? `Guarda ${s.sitio}` : 'Sin tarea'}</span><span class="tropitas">${lleva(m.mercenarioId).map((x) => tropa(x.tropaId, 50, [cuantos(x.cantidad, 'hombre')])).join('')}</span>${boton}</div>`;
  }).join('');
  return `<div class="vp-adarve"><div class="vp-filaM">${arriba}${total > EN_ALMENAS ? `<b class="vp-cuantos">+${total - EN_ALMENAS}</b>` : ''}</div><div class="${s.estacas ? 'vp-estacas' : 'vp-almenas'}"></div></div>${s.suyo}${tuyas}${s.demas || deSueldo ? `${cinta('Las de los demás')}${s.demas}${deSueldo}` : mias.length || lado || s.otras.length ? '' : nada('defensa', `Nadie ${en.toLowerCase()}`, 'Ningún héroe ha dejado tropa aquí.')}`;
}

export function cablearPuesto(c: Pick<ContextoPlaza, 'cuerpo' | 'ejecutar'>, { objetivo, orden: mueve }: Puesto): void {
  alTocar(c.cuerpo, 'data-dejar', (id, b) => void mandar(c, b, ...mueve('dejar', id)));
  alTocar(c.cuerpo, 'data-sacar', (id, b) => void mandar(c, b, ...mueve('sacar', id)));
  alTocar(c.cuerpo, 'data-que-guarde', (id, b) => void mandar(c, b, 'ordenarMercenario', { mercenarioIds: [id], tipo: 'guardar', objetivo: { [objetivo.campo]: objetivo.id } }));
  alTocar(c.cuerpo, 'data-relevar', (id, b) => void mandar(c, b, 'terminarOrdenMercenario', { mercenarioIds: [id] }));
}

export const htmlGuarnicion = (c: ContextoPlaza): { html: string } => ({ html: htmlPuesto(c.proyeccion, puestoDePlaza(c)) });
export const cablearGuarnicion = (c: ContextoPlaza): void => cablearPuesto(c, puestoDePlaza(c));

/** Solo en una plaza de tu Facción: la guarnición ajena se ve con «inspeccionar». */
export const hayGuarnicion = ({ asentamiento: a, proyeccion: p }: ContextoPlaza): boolean => a.faccionId === p.faccionId;
