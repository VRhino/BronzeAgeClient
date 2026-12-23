// La ventana «El Orden»: hacia dónde va y por qué, las fiestas y qué está pasando. Su CSS, en `estilos/ventanas.css`.
import { catalogoDePoliticas } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { soga } from '../dibujos/soga';
import { RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, OrdenPublico } from '../tiposDominio';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { claseDe, motivoSinRecuperar, ocupada, poderDeRebeldes, type Estructura } from './incidentes';
import { enumerar } from './informeCombate';
import { ahora, cuentaAtras, duracion, miles } from './juegoVisual';
import { colorDe, htmlTiraGrande, nombreDeTramo, reglas, ritmoDeOrden, textoDeOrden, tramoDe, type ReglasOrden } from './ordenPublico';
import { cargosDe } from './panelGobierno';
import { dentroDe } from './panelGuarnicion';
import { mirarEnTerritorio } from './panelTerritorio';
import { acto, cinta, cuantos, escapar, lacre, letrero } from './piezas';
import { nombreDeAvanzada, nombreSinNivel } from './pueblos';
import { NOMBRE_ESTADO } from './raciones';
import { alTocar, cifra, efecto, fila, mandar, motivoDePago, precio } from './ventanaPlaza';
import { romano } from './ventanaHeroeAjeno';

const FIESTA: Record<string, [nombre: string, dibujo: string, una: string]> = { banquete: ['Banquete', 'r-carne', 'un Banquete'], festival: ['Festival', 'taberna', 'un Festival'], juegos: ['Juegos', 'batalla', 'los Juegos'] };
const PASANDO = 'orden:pasando';

/** Lo que mueve el Orden: su dibujo, cómo se llama, sus puntos y la ventana donde se cambia (`ventana:parte`). */
interface Factor { dibujo: string; nombre: string; puntos: number; ir?: string }

function deFactor(a: Asentamiento, id: string, puntos: number): Omit<Factor, 'puntos'> {
  if (id.startsWith('politica:')) {
    const politica = id.slice('politica:'.length);
    return { dibujo: `p-${politica}`, nombre: catalogoDePoliticas()?.catalogo.find((d) => d.id === politica)?.nombre ?? politica, ir: 'gobierno:politicas' };
  }
  const veces = (cada?: number): number => Math.max(1, Math.round(puntos / (cada || puntos))), r = reglas();
  switch (id) {
    case 'hambre': return { dibujo: 'hambre', nombre: NOMBRE_ESTADO[a.comida?.estado ?? ''] ?? 'Falta comida', ir: 'comida:mesa' };
    case 'cesta': {
      const sin = (r?.cesta ?? []).filter((x) => x.nivel <= a.nivel).flatMap((x) => x.bienes).filter((b) => (a.cesta?.[b] ?? 0) < 1).map((b) => (RECURSO_NOMBRE[b] ?? b).toLowerCase());
      return { dibujo: 'r-pan', nombre: `${sin.length > 1 ? 'Faltan' : 'Falta'} ${enumerar(sin) || 'comida'} en la mesa`, ir: 'comida:mesa' };
    }
    case 'bonanza': return { dibujo: 'r-trigo', nombre: 'Bonanza', ir: 'comida:raciones' };
    case 'abundancia': return { dibujo: 'r-trigo', nombre: 'Llevan un día comiendo bien', ir: 'comida:mesa' };
    case 'mantenimiento': return { dibujo: 'pilarRoto', nombre: 'Mantenimiento sin pagar', ir: 'mantenimiento' };
    case 'fiesta': return { dibujo: FIESTA[a.fiesta?.id ?? '']?.[1] ?? 'e-taberna', nombre: FIESTA[a.fiesta?.id ?? '']?.[0] ?? 'Fiesta', ir: 'orden:fiestas' };
    case 'aedas': return { dibujo: 'aedaCanta', nombre: 'Los Aedas que viven aquí' };
    case 'guarnicion': return { dibujo: 'defensa', nombre: 'Guarnición', ir: 'defensa:guarnicion' };
    case 'sin_guarnicion': return { dibujo: 'puerta', nombre: 'Nadie guarda la muralla', ir: 'defensa:guarnicion' };
    case 'muralla': return { dibujo: 'muro1', nombre: puntos > 0 ? 'Muralla cerrada' : 'Sin muralla cerrada', ir: 'defensa:muralla' };
    case 'sin_gobernador': return { dibujo: 'c-gobernador', nombre: 'No hay Gobernador', ir: 'gobierno:cargos' };
    case 'tesoro_vacio': return { dibujo: 'cofre', nombre: 'No hay oro para los sueldos', ir: 'almacen:guardado' };
    case 'tesoro_lleno': return { dibujo: 'cofre', nombre: 'Rebosa el oro', ir: 'almacen:guardado' };
    case 'campamentos': return { dibujo: 'bandidos1', nombre: cuantos(veces(r?.descontento.puntosPorCampamento), 'campamento') + ' de descontento', ir: PASANDO };
    case 'resistencias': { const n = veces(r?.incidentes?.resistenciaPuntos); return { dibujo: 'levanta', nombre: n > 1 ? `${n} lugares se resisten` : 'Un lugar se resiste', ir: PASANDO }; }
    case 'ocupaciones': { const n = veces(r?.incidentes?.ocupacionPuntos); return { dibujo: 'o-aldea', nombre: n > 1 ? `Los rebeldes tienen ${n} lugares` : 'Los rebeldes tienen un lugar', ir: PASANDO }; }
    case 'saqueos': return { dibujo: 'batalla', nombre: 'Saqueos de hace poco' };
    case 'caravanas': return { dibujo: 'caravana', nombre: 'Caravanas asaltadas' };
    case 'conquista': return { dibujo: 'batalla', nombre: 'Conquistada hace poco' };
    case 'retoma': return { dibujo: 'laurel', nombre: `Plaza recuperada${a.retomadaHasta ? `, aún ${cuentaAtras(a.retomadaHasta)}` : ''}` };
    case 'vasallaje': return { dibujo: 'relacion', nombre: 'Vuestra Facción es vasalla' };
    case 'imperio': return { dibujo: 'mapa', nombre: 'Lejos de la capital' };
    case 'capital': return { dibujo: 'corona', nombre: 'Es la capital' };
    default: return { dibujo: 'orden', nombre: id };
  }
}

/** Todo lo que mueve el Orden de la plaza; lo de partida es lo que queda al quitar los factores que manda el motor. */
export function factoresDe(a: Asentamiento): Factor[] {
  const base = reglas()?.base;
  return [...(base ? [{ dibujo: 'hogar', nombre: 'De partida', puntos: base }] : []), ...(a.ordenPublico?.factores ?? []).map((f) => ({ ...deFactor(a, f.id, f.puntos), puntos: f.puntos }))];
}

/** La tira con el tramo de ahora y a qué paso cambia: va encima de las tres partes. */
function cabeza(o: OrdenPublico, r: ReglasOrden): string {
  const { dir, porHora, falta } = ritmoDeOrden(o, r), hacia = `<b>${textoDeOrden(o.hacia)}</b>`;
  return `<div class="vp-tira">${htmlTiraGrande(o, r)}<div class="vp-tramo"><b style="color:${colorDe(o.estado)}">${nombreDeTramo(o.estado)}</b><span>${dir === 'igual' ? `se queda en ${hacia}`
    : `<i class="vp-${dir}">${dir === 'baja' ? '▼' : '▲'} ${dir} ${porHora} por hora</i> y llega a ${hacia} en ${falta}`}</span></div></div>`;
}
const conOrden = (c: ContextoPlaza, pinta: (o: OrdenPublico, r: ReglasOrden) => string): string => {
  const o = c.asentamiento.ordenPublico, r = reglas();
  return o && r ? cabeza(o, r) + pinta(o, r) : '';
};

const enPorCiento = (f: number, que: string): string => (f === 1 ? '' : efecto(f > 1, `${que} ${f > 1 ? '+' : '−'}${Math.abs(Math.round((f - 1) * 100))} %`));

export function htmlPorque(c: ContextoPlaza): { html: string } {
  return { html: conOrden(c, (o) => {
    const todos = factoresDe(c.asentamiento), suman = todos.filter((f) => f.puntos > 0).sort((x, y) => y.puntos - x.puntos), restan = todos.filter((f) => f.puntos < 0).sort((x, y) => x.puntos - y.puntos);
    const suma = suman.reduce((t, f) => t + f.puntos, 0), resta = -restan.reduce((t, f) => t + f.puntos, 0), tope = o.hacia < o.sinTopeDeComida;
    const linea = ({ dibujo, nombre, puntos, ir }: Factor): string => {
      const dentro = `${dibujoA(dibujo, 32)}<span>${escapar(nombre)}</span><b>${textoDeOrden(puntos)}</b>`, clase = `vp-fac${puntos < 0 ? ' mal' : ''}`;
      return ir ? `<button type="button" class="${clase}" data-ir="${ir}">${dentro}</button>` : `<span class="${clase}">${dentro}</span>`;
    };
    return `<div class="vp-mvs vp-efT">${enPorCiento(o.factorProduccion, 'Talleres y minas') + enPorCiento(o.factorDemografico, 'La gente crece') || '<small>Ni ayuda ni estorba.</small>'}</div>
      <div class="vp-soga"><div class="vp-cab"><span class="vp-roj">Resta <b>${textoDeOrden(-resta)}</b></span><span class="vp-ver">Suma <b>${textoDeOrden(suma)}</b></span></div>${soga(resta, suma, o.sinTopeDeComida)}</div>
      <div class="vp-dosO"><div>${restan.map(linea).join('') || '<p class="vp-pista">Nada</p>'}</div><div>${suman.map(linea).join('') || '<p class="vp-pista">Nada</p>'}</div></div>
      ${tope ? `<div class="vp-avi vp-ojo">${dibujoA('hambre', 34)}<p><b>Con hambre el Orden no pasa de ${textoDeOrden(o.hacia)}</b>, por mucha tropa o fiesta que pongas.</p></div>` : ''}
      ${todos.some((f) => f.ir) ? '<p class="vp-pista">Toca una línea para ir a la ventana donde se cambia.</p>' : ''}`;
  }) };
}

/** Lo que cuesta una fiesta con la gente de hoy: el motor cuenta habitantes enteros por clase. */
const costeDe = (a: Asentamiento, porHabitante: Record<string, number>): Record<string, number> => {
  const gente = Object.values(a.poblacion ?? {}).reduce((t, n) => t + Math.floor(n), 0);
  return Object.fromEntries(Object.entries(porHabitante).map(([r, n]) => [r, Math.ceil(n * gente)]));
};

export function htmlFiestas(c: ContextoPlaza): { html: string } {
  return { html: conOrden(c, (o, r) => {
    const a = c.asentamiento, f = r.fiestas, t = ahora(), manda = !a.tomada && cargosDe(a, c.proyeccion.heroeId).some((x) => x === 'gobernador' || x === 'tesorero');
    if (!f) return '';
    const nivel = a.nivelActual ?? a.nivel, curso = a.fiesta && a.fiesta.hastaMs > t ? a.fiesta : undefined, descansa = !curso && (a.fiestaDescansoHastaMs ?? 0) > t, deCurso = f.tipos.find((x) => x.id === curso?.id);
    const tope = r.maximoAlimentario?.[a.comida?.estado ?? ''] ?? 100, luego = f.tipos.filter((x) => x.plaza > nivel);
    const carta = (x: (typeof f.tipos)[number]): string => {
      const [nombre, dibujo] = FIESTA[x.id] ?? [x.id, 'e-taberna'], coste = costeDe(a, x.costePorHabitante), libre = !curso && !descansa, motivo = manda && libre ? motivoDePago(a, coste) : '';
      return `<div class="vp-edif vp-fie${motivo || !libre ? ' pobre' : ''}">${dibujoA(dibujo, 58)}<b>${escapar(nombre)}</b>${efecto(true, `Orden ${textoDeOrden(x.puntos)}`)}${curso ? '' : `<small>Llegaría a ${textoDeOrden(Math.min(tope, o.sinTopeDeComida + x.puntos))}</small>`}${precio(manda ? a : null, coste)}
        ${motivo ? `<span class="vp-motivo">${motivo}</span>` : ''}${manda && libre ? `<button type="button" class="vp-liso" data-celebrar="${escapar(x.id)}"${motivo ? ' disabled' : ''}>Celebrar</button>` : ''}</div>`;
    };
    return `${curso ? fila(dibujoA(FIESTA[curso.id]?.[1] ?? 'e-taberna', 52), `${FIESTA[curso.id]?.[0] ?? 'Fiesta'} en la plaza`, `${deCurso ? `Suma ${cifra(deCurso.puntos)} al Orden hasta que acabe. ` : ''}Luego hay que esperar ${duracion(f.descansoMinutos)} para otra.`, lacre(cuentaAtras(curso.hastaMs), 'v'), 'vp-aviso')
      : descansa ? fila(dibujoA('e-taberna', 52), 'La gente descansa', 'Aún se recoge lo de la última fiesta.', lacre(cuentaAtras(a.fiestaDescansoHastaMs), 'a')) : ''}
      <div class="vp-fies">${f.tipos.filter((x) => x.plaza <= nivel).map(carta).join('')}</div>
      <p class="vp-pista">Duran ${duracion(f.duracionMinutos)}, de una en una, y entre fiesta y fiesta pasan ${duracion(f.descansoMinutos)}.${manda ? '' : ' Las celebran el Gobernador y el Tesorero.'}${luego.map((x) => ` ${FIESTA[x.id]?.[2].replace(/^./, (l) => l.toUpperCase()) ?? x.id}, con el nivel ${romano(x.plaza)}.`).join('')}</p>`;
  }) };
}

export function cablearFiestas(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-celebrar', async (id, b) => {
    const x = reglas()?.fiestas?.tipos.find((t) => t.id === id);
    if (!x || !(await confirmar(`Suma ${x.puntos} al Orden durante ${duracion(reglas()!.fiestas!.duracionMinutos)}. Lo que cuesta se paga ahora.`, { titulo: `¿Celebrar ${FIESTA[id]?.[2] ?? id}?`, aceptar: 'Celebrar' }))) return;
    await mandar(c, b, 'celebrarFiesta', { asentamientoId: c.asentamiento.id, fiesta: id });
  });
}

const deDescontento = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): ContextoPlaza['proyeccion']['campamentosBandidos'] => p.campamentosBandidos.filter((x) => x.origen === 'descontento' && x.asentamientoId === a.id);
const conIncidente = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): Estructura[] => [...(p.pueblos ?? []), ...(p.avanzadas ?? [])].filter((x) => x.madreId === a.id && x.incidente).sort((x, y) => x.incidente!.desde - y.incidente!.desde);

/** El tope de una tabla de tramos con el Orden de ahora. */
const topeCon = (orden: number, tramos: { desde: number; tope: number }[]): number => (tramos.find((x) => orden >= x.desde) ?? tramos.at(-1))?.tope ?? 0;

/** Lo que empieza a pasar según baja el Orden: desde qué valor, con su dibujo. */
function escalera(o: OrdenPublico, r: ReglasOrden): string {
  const libre = (tramos?: { desde: number; tope: number }[]): number | undefined => tramos?.filter((x) => x.tope === 0).at(-1)?.desde;
  const pasos: [string, number | undefined, string][] = [['bandidos1', libre(r.descontento.tramos), 'Salen campamentos de descontento cerca'], ['o-pueblo', libre(r.cadencias?.resistencias.tramos), 'Los pueblos se resisten y dan la mitad'], ['o-aldea', r.cadencias?.ocupaciones.bajoDe, 'Los rebeldes ocupan pueblos y avanzadas'], ['levanta', -100, 'La plaza se levanta']];
  return `${cinta('Qué pasa si baja')}<div class="vp-escala">${pasos.flatMap(([dibujo, v, texto]) => (v === undefined ? [] : [`<span class="${o.efectivo < v || o.efectivo <= -100 ? 'ya' : ''}"><i style="background:${colorDe(tramoDe(v - 1, r))}">${textoDeOrden(v)}</i>${dibujoA(dibujo, 48)}<small>${texto}</small></span>`])).join('')}</div>`;
}

export function htmlPasando(c: ContextoPlaza): { html: string; pie?: string } {
  const { asentamiento: a, proyeccion: p } = c, campamentos = deDescontento(c), incidentes = conIncidente(c), nuestra = a.faccionId === p.faccionId;
  const html = conOrden(c, (o, r) => {
    const caben = topeCon(o.efectivo, r.descontento.tramos), cadena = r.levantamiento?.calmaMinutos;
    const leva = a.levantamiento ? `<div class="vp-leva">${dibujoA('levanta', 74)}<span><b>Levantamiento${a.levantamiento.batallaEn ? ` en ${cuentaAtras(a.levantamiento.batallaEn)}` : ' convocado'}</b>El Orden tocó fondo y la gente ya se arma. Llega aunque ahora suba. Defienden la guarnición y los héroes que estén dentro.<small>${cadena ? `Si ganas, ${duracion(cadena)} de calma. ` : ''}Si pierdes, la plaza queda en sus manos.</small></span></div>` : '';
    const males = [
      campamentos.length ? `${fila(dibujoA('bandidos1', 48), `${cuantos(campamentos.length, 'campamento')} de descontento`, `Con este Orden caben ${caben}. Cada uno resta ${Math.abs(r.descontento.puntosPorCampamento)}. Toca uno para verlo en el mapa.`, '', 'vp-raso')}<div class="vp-mvs vp-camps">${campamentos.map((x) => `<button type="button" class="vp-mv vp-fr" data-ver="${escapar(x.id)}">${dibujoA(`bandidos${Math.min(3, x.nivel)}`, 28)}<span>Nivel ${romano(x.nivel)}</span></button>`).join('')}</div>` : '',
      ...incidentes.map((x) => {
        const pueblo = 'tipo' in x, nombre = pueblo ? nombreSinNivel(x) : nombreDeAvanzada(x.etapa), dibujo = !pueblo ? 'o-avanzada' : claseDe(x) === 'aldea' ? 'o-aldea' : 'o-pueblo', poder = poderDeRebeldes(claseDe(x), x.incidente!.gravedad);
        const ver = `<button type="button" class="vp-liso" data-lugar-ver="${escapar(x.id)}">Ver</button>`, puede = nuestra && !motivoSinRecuperar(p, x);
        return ocupada(x) ? fila(dibujoA(dibujo, 48, '#8f897b'), `${nombre}, ocupada`, `Los rebeldes la tienen.${poder ? ` Su fuerza es ${miles(poder)}.` : ''}`, puede ? `<button type="button" class="vp-liso" data-recupera="${escapar(x.id)}">Recuperar</button>${ver}` : ver)
          : fila(dibujoA(dibujo, 48), `${nombre} se resiste`, claseDe(x) === 'aldea' ? 'Resta Orden, pero sigue dando comida igual.' : 'Da la mitad hasta que suba el Orden.', ver);
      }),
    ].join('');
    const puede = [caben ? cuantos(caben, 'campamento') + ' de descontento' : '', topeCon(o.efectivo, r.cadencias?.resistencias.tramos ?? []) ? 'pueblos que se resistan' : '', r.cadencias && o.efectivo < r.cadencias.ocupaciones.bajoDe ? 'lugares ocupados' : ''].filter(Boolean);
    const calma = !leva && !males ? `<div class="vp-calma">${dibujoA(`ciudad${Math.min(5, a.nivel)}`, 104)}<span><b>Todo en orden</b>${puede.length ? `Pero con este Orden puede haber ${enumerar(puede)}.` : 'Nadie se queja fuera de la taberna.'}</span></div>` : '';
    return `${leva}${calma}${males}${Math.round(o.sinIncidentes) !== Math.round(o.hacia) ? `<p class="vp-pista">Sin todo esto, el Orden iría a ${textoDeOrden(o.sinIncidentes)}.</p>` : ''}${escalera(o, r)}`;
  });
  return { html, pie: a.levantamiento && nuestra && dentroDe(c) ? `<div class="losa-pie">${acto('Sofocarlo ya', `data-sofocar${letrero('Sofocarlo ya', ['La batalla empieza al momento, con quien esté dentro.'])}`, { id: 'batalla', clase: 'fuerte' })}</div>` : undefined };
}

export function cablearPasando(c: ContextoPlaza): void {
  const { asentamiento: a, proyeccion: p } = c;
  alTocar(c.cuerpo, 'data-ver', (id) => { const x = deDescontento(c).find((y) => y.id === id); if (x) c.verEnMapa(x.posicion); });
  alTocar(c.cuerpo, 'data-lugar-ver', (id) => { mirarEnTerritorio(a.id, id); c.ir('territorio'); });
  alTocar(c.cuerpo, 'data-recupera', (id, b) => void mandar(c, b, 'recuperarEstructura', { heroeId: p.heroeId, [p.avanzadas?.some((x) => x.id === id) ? 'avanzadaId' : 'puebloId']: id }));
  alTocar(c.cuerpo, 'data-sofocar', async (_v, b) => {
    if (await confirmar('La batalla empieza al momento, con la guarnición y los héroes que estén dentro. Si pierdes, la plaza queda en manos de los rebeldes.', { titulo: '¿Sofocar el levantamiento?', aceptar: 'A las armas' })) await mandar(c, b, 'sofocarLevantamiento', { heroeId: p.heroeId, asentamientoId: a.id });
  });
}
