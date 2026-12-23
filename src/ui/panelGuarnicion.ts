// Defensa › Guarnición: quién guarda la plaza y las escuadras que dejas o sacas. Si resides aquí, entre la muralla y tu campamento; de visita en una plaza de tu Facción o a su puerta, entre la
// muralla y tu columna (también desde su carta del mundo). El cupo es por héroe y en Liderazgo.
import { dibujoA, figura } from '../dibujos/dibujos';
import type { Asentamiento, Escuadron } from '../tiposDominio';
import { columnaALaPuerta, miColumna } from './ejercitos';
import type { ContextoPlaza } from './ganchos';
import { mercenariosParaGuarnicion, puedeQuitarle } from './mercenarios';
import { reglas as reglasDelOrden } from './ordenPublico';
import { cinta, cuantos, escapar, tropa } from './piezas';
import { alTocar, cartaDeEscuadra, cupoDeTropa, fila, mandar, nada, nombre, persona } from './ventanaPlaza';

export const dentroDe = ({ proyeccion: { heroe: { ubicacion: u } }, asentamiento: a }: ContextoPlaza): boolean => u.tipo === 'asentamiento' && u.asentamientoId === a.id;

/** De dónde salen y adónde vuelven tus escuadras. */
function tuLado(c: ContextoPlaza): 'campamento' | 'columna' | null {
  if (!dentroDe(c) && columnaALaPuerta(c.proyeccion, c.asentamiento.posicion)) return 'columna';
  return c.resideAqui ? 'campamento' : dentroDe(c) && miColumna(c.proyeccion) ? 'columna' : null;
}

/** Tus escuadras en la muralla: las de tu campamento si resides, las dejadas de visita si no. */
const enLaMuralla = ({ proyeccion: p, asentamiento: a, resideAqui }: ContextoPlaza): Escuadron[] =>
  p.heroe.escuadrones.filter((s) => (resideAqui && s.contenedor.tipo === 'campamento' && s.enGuarnicion) || (s.contenedor.tipo === 'plaza' && s.contenedor.asentamientoId === a.id));

function paraDejar({ proyeccion: p }: ContextoPlaza, lado: 'campamento' | 'columna'): Escuadron[] {
  const columna = miColumna(p)?.id;
  return p.heroe.escuadrones.filter((s) => s.cantidad > 0 && (lado === 'campamento' ? s.contenedor.tipo === 'campamento' && !s.enGuarnicion : s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna));
}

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

export function htmlGuarnicion(c: ContextoPlaza): { html: string } {
  const { proyeccion: p, asentamiento: a } = c, mias = enLaMuralla(c), lado = tuLado(c), cupo = a.cupoGuarnicion ?? (c.resideAqui ? p.heroe.cupoGuarnicion : 0), uso = mias.reduce((t, s) => t + s.costeLiderazgo, 0);
  const otras = new Map<string, NonNullable<Asentamiento['guarnicion']>>();
  for (const s of a.guarnicion ?? []) if (s.heroeId !== p.heroeId) otras.set(s.heroeId, [...(otras.get(s.heroeId) ?? []), s]);
  const { guardando, libres } = mercenariosParaGuarnicion(p, a, { campo: 'asentamientoId', id: a.id }), lleva = (id: string) => p.heroesVisibles.find((h) => h.heroeId === id)?.escuadrasQueLleva ?? [];

  const grupos = [mias, ...otras.values(), ...guardando.map((m) => lleva(m.mercenarioId))].map((l) => l.map((s) => s.tropaId)), total = grupos.flat().length;
  let caben = EN_ALMENAS;
  const arriba = grupos.map((l, i) => { const van = l.slice(0, caben); caben -= van.length; return van.length ? `<span${i === 0 ? ' class="mio"' : ''}>${van.map((t) => figura(`t-${t}`, 60)).join('')}</span>` : ''; }).join('');

  const nadie = '<p class="vp-nadie">Nadie</p>', dejar = lado ? paraDejar(c, lado) : [];
  const tuyas = !lado && !mias.length ? '' : `${cinta('Las tuyas')}${cupo ? cupoDeTropa(uso, cupo) : fila(dibujoA('e-barracon', 44), 'Aquí no cabe tropa', 'Hace falta un Barracón o una Galería de tiro.')}
    <div class="vp-dos"><div><h4>En la muralla</h4><div class="vp-cola">${mias.map((s) => cartaDeEscuadra(s, 'data-sacar', 'Sacar', !lado)).join('') || nadie}</div></div>
      ${lado ? `<div class="campo"><h4>En tu ${lado}</h4><div class="vp-cola">${dejar.map((s) => { const no = uso + s.costeLiderazgo > cupo; return cartaDeEscuadra(s, 'data-dejar', no ? 'No cabe' : 'Dejar', no); }).join('') || nadie}</div></div>` : ''}</div>
    <p class="vp-pista">Pelean si asedian la plaza. ${lado === 'columna' ? 'Se quedan cuando te vas: las recoges desde dentro o a la puerta.' : 'No salen contigo hasta que las saques.'}</p>`;

  const demas = [...otras].map(([id, l]) => `<div class="vp-fila vp-aj2">${persona(p, id, 50)}<span><b>${nombre(p, id)}</b>${cuantos(l.reduce((t, s) => t + s.cantidad, 0), 'hombre')}</span><span class="tropitas">${l.map((s) => tropa(s.tropaId, 50, [cuantos(s.cantidad, 'hombre')])).join('')}</span></div>`).join('');
  const deSueldo = [...guardando, ...libres].map((m) => {
    const guarda = guardando.includes(m), id = escapar(m.mercenarioId), boton = guarda ? (puedeQuitarle(p, m) ? `<button type="button" class="vp-liso" data-relevar="${id}">Relevar</button>` : '') : `<button type="button" class="vp-liso" data-que-guarde="${id}">Que guarde</button>`;
    return `<div class="vp-fila vp-aj2 paga">${persona(p, m.mercenarioId, 50, 'm')}<span><b>${nombre(p, m.mercenarioId)}</b><span class="vp-asueldo">${dibujoA('moneda', 15)}A sueldo</span>${guarda ? 'Guarda la plaza' : 'Sin tarea'}</span><span class="tropitas">${lleva(m.mercenarioId).map((s) => tropa(s.tropaId, 50, [cuantos(s.cantidad, 'hombre')])).join('')}</span>${boton}</div>`;
  }).join('');
  return { html: `<div class="vp-adarve"><div class="vp-filaM">${arriba}${total > EN_ALMENAS ? `<b class="vp-cuantos">+${total - EN_ALMENAS}</b>` : ''}</div><div class="vp-almenas"></div></div>${orden(a)}${tuyas}${demas || deSueldo ? `${cinta('Las de los demás')}${demas}${deSueldo}` : mias.length || lado ? '' : nada('defensa', 'Nadie en la muralla', 'Ningún héroe ha dejado tropa aquí.')}` };
}

export function cablearGuarnicion(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a } = c;
  alTocar(cuerpo, 'data-dejar', (squadId, b) => void mandar(c, b, 'asignarGuarnicion', { squadId }));
  alTocar(cuerpo, 'data-sacar', (squadId, b) => void mandar(c, b, 'retirarGuarnicion', { squadId }));
  alTocar(cuerpo, 'data-que-guarde', (id, b) => void mandar(c, b, 'ordenarMercenario', { mercenarioIds: [id], tipo: 'guardar', objetivo: { asentamientoId: a.id } }));
  alTocar(cuerpo, 'data-relevar', (id, b) => void mandar(c, b, 'terminarOrdenMercenario', { mercenarioIds: [id] }));
}

/** Solo en una plaza de tu Facción: la guarnición ajena se ve con «inspeccionar». */
export const hayGuarnicion = ({ asentamiento: a, proyeccion: p }: ContextoPlaza): boolean => a.faccionId === p.faccionId;
