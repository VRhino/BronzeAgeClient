// Mercenarios › A sueldo (Mercenarios_Por_Contrato §6): los que ha contratado esta plaza, cada uno con lo que hace y lo que le queda; en la ficha del que mires, lo que puedes mandarle. Se enseña SOLO lo que
// alcanza tu cargo; quien decide es el motor. Su CSS, en `estilos/sitios.css`.
import { radioDePuerta, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { ContratoMercenario, Point } from '../tiposDominio';
import { barra } from './casillaObjeto';
import { nombreDeClase } from './clasesHeroe';
import { confirmar } from './dialogo';
import { miColumna } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { nombreDeBandidos } from './fichaMundo';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { ciudad, nombreDePlaza } from './mercadoComun';
import { cablearLoQueDecides, htmlLoQueDecides } from './mercenarioDecide';
import {
  actividadDeMercenario, cablearValorar, contratosASueldo, esDisponible, FIN, misPuestos, objetivosPropios, ordenesPosibles, porCercania, porValorar, posicionDeObjetivo, puedeGestionar, puedeTerminar, rangoDe,
  textoDePuesto, vencePronto,
} from './mercenarios';
import { PLAZOS } from './mercenariosHoguera';
import { nombreDeHeroe } from './nombres';
import { acto, cuantos, escapar, lacre, tropa } from './piezas';
import { DIBUJO_DE_SITIO } from './sequito';
import { alTocar, mandar, nada, nombre, persona, type Pintado } from './ventanaPlaza';

type Mandato = 'atacar' | 'prorrogar' | 'ceder' | 'mudar';
const ORDENES = ['plazo', 'nivel', 'nombre'] as const;
/** Desde cuántos hace falta ordenar y desde cuántos buscar. */
const PARA_ORDENAR = 5, PARA_BUSCAR = 7;

let mirado: string | null = null;
let mandato: Mandato | null = null;
let orden: (typeof ORDENES)[number] = 'plazo';
let soloLibres = false;
let buscado = '';
let conMonedas = false;

const llano = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const publico = (p: ProyeccionJugador, c: ContratoMercenario) => p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId);
const queda = (p: ProyeccionJugador, hasta: number): string => textoEnTiempoReal(Math.max(0, hasta - p.instante));
const quedan = (tiempo: string): string => (/^1 /.test(tiempo) ? 'Le queda' : 'Le quedan');
const quien = (p: ProyeccionJugador, heroeId: string, puesto: string | undefined): string => `${nombre(p, heroeId)}${puesto ? `, ${escapar(textoDePuesto(p, puesto))}` : ''}`;

function distintivo(p: ProyeccionJugador, c: ContratoMercenario): string {
  const f = publico(p, c)?.fichaMercenario;
  return f ? `<em class="st-ran st-r${f.rango - 1}">${escapar(rangoDe(f.rangoId))}</em>` : '';
}

/** Dónde está, en dibujo: esperando a su hoguera, o lo que guarda, escolta, ataca o acompaña. */
function escena({ proyeccion: p, asentamiento: a }: ContextoPlaza, c: ContratoMercenario): string {
  const o = c.orden, aqui = !c.ubicacion || (c.ubicacion.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id);
  const [dib, alto] = c.comandanteId ? ['columna', 46] : !o ? (aqui ? ['hoguera', 32] : ['ciudad2', 48]) : o.tipo === 'atacar' ? ['guarida2', 36] : o.tipo === 'unirse' ? ['ejercito', 46] : [DIBUJO_DE_SITIO[o.objetivo?.campo ?? ''] ?? 'ciudad2', 46];
  return `<span class="st-vi ${!o && aqui && !c.comandanteId ? 'st-e-casa' : 'st-e-cam'}">${persona(p, c.mercenarioId, 62, 'm')}${dibujoA(dib as string, alto as number)}</span>`;
}

const sello = (p: ProyeccionJugador, c: ContratoMercenario): string =>
  c.finAplazado || (c.retenidoHasta ?? 0) > p.instante ? lacre('Acabó', 'r') : c.venceEn === undefined ? lacre('Fijo', 'v') : lacre(queda(p, c.venceEn), vencePronto(p, c) ? 'r' : 'a');

/** Su tropa a la vista: la que lleva y la que tiene en la guarnición de esta plaza. */
const tropaDe = ({ proyeccion: p, asentamiento: a }: ContextoPlaza, c: ContratoMercenario): { tropaId: string; cantidad: number }[] => [...(publico(p, c)?.escuadrasQueLleva ?? []), ...(a.guarnicion ?? []).filter((g) => g.heroeId === c.mercenarioId)];

const filaDe = (c: ContextoPlaza, x: ContratoMercenario): string => {
  const p = c.proyeccion, nivel = publico(p, x)?.nivel, texto = llano(nombreDeHeroe(p, x.mercenarioId));
  return `<button type="button" class="st-suel${esDisponible(x) ? ' st-li' : ''}" data-su-mira="${escapar(x.mercenarioId)}" data-su-texto="${escapar(texto)}" aria-pressed="${mirado === x.mercenarioId}"${texto.includes(llano(buscado)) ? '' : ' hidden'}>${escena(c, x)}<span class="st-que"><b>${nombre(p, x.mercenarioId)}</b><small>${distintivo(p, x)}${nivel ? ` nivel ${nivel}` : ''}</small><strong>${escapar(actividadDeMercenario(p, c.asentamiento, x))}</strong><span class="st-tris">${tropaDe(c, x).slice(0, 4).map((t) => tropa(t.tropaId, 28)).join('')}</span></span>${sello(p, x)}</button>`;
};

const porOrden = (p: ProyeccionJugador): ((x: ContratoMercenario, y: ContratoMercenario) => number) => ({
  plazo: (x: ContratoMercenario, y: ContratoMercenario) => (x.venceEn ?? Infinity) - (y.venceEn ?? Infinity) || 0, nivel: (x: ContratoMercenario, y: ContratoMercenario) => (publico(p, y)?.nivel ?? 0) - (publico(p, x)?.nivel ?? 0),
  nombre: (x: ContratoMercenario, y: ContratoMercenario) => nombreDeHeroe(p, x.mercenarioId).localeCompare(nombreDeHeroe(p, y.mercenarioId), 'es'),
})[orden];

const acabados = (p: ProyeccionJugador): string => porValorar(p, false).map(([id, t]) =>
  `<div class="bp-nota st-val">${persona(p, id, 62, 'm')}<span><b>¿Cumplió ${nombre(p, id)}?</b>Acabó su contrato: ${escapar(FIN[t.motivo] ?? t.motivo)}. Lo que digas cambia su renombre.</span><span class="bp-col">${['si', 'no'].map((v) => acto(v === 'si' ? 'Cumplió' : 'Mal', `data-merc-valorar="${escapar(id)}" data-momento="${t.momento}" data-buena="${v}"`, { clase: v === 'si' ? 'fuerte' : '' })).join('')}</span></div>`).join('');

export function htmlSueldo(c: ContextoPlaza): Pintado {
  const p = c.proyeccion, todos = contratosASueldo(c.asentamiento), x = todos.find((y) => y.mercenarioId === mirado), lista = todos.filter((y) => !soloLibres || esDisponible(y)).sort(porOrden(p));
  return {
    html: `${acabados(p)}${todos.length >= PARA_ORDENAR ? `<div class="st-elige">${todos.length >= PARA_BUSCAR ? `<input type="search" placeholder="Buscar" aria-label="Buscar un mercenario" data-su-busca value="${escapar(buscado)}">` : ''}<button type="button" class="st-gira" data-su-orden>Por ${orden}</button><button type="button" data-su-libres aria-pressed="${soloLibres}">Sin órdenes</button></div>` : ''}
      ${todos.length ? `<div class="st-suels">${lista.map((y) => filaDe(c, y)).join('') || '<p class="st-pide">Todos tienen algo que hacer.</p>'}</div>` : nada('mercenarios', 'Nadie a sueldo', `${escapar(c.asentamiento.nombre ?? 'La ciudad')} no tiene mercenarios.`)}`,
    ficha: x && fichaDe(c, x),
  };
}

// ── la ficha de uno ──

/** ¿Están juntas tu columna y la suya? Solo así se renueva desde aquí un contrato de la plaza. */
function juntos(p: ProyeccionJugador, c: ContratoMercenario): boolean {
  const mia = miColumna(p)?.posicionActual, suya = p.ejercitos.find((e) => e.participantes.some((y) => y.heroeId === c.mercenarioId))?.posicionActual;
  return Boolean(mia && suya && Math.hypot(mia.x - suya.x, mia.y - suya.y) <= radioDePuerta());
}
const guaridas = ({ proyeccion: p, asentamiento: a }: ContextoPlaza) => p.campamentosBandidos.map((g) => ({ g, lejos: Math.round(Math.hypot(g.posicion.x - a.posicion.x, g.posicion.y - a.posicion.y)) })).sort((x, y) => x.lejos - y.lejos).slice(0, 8);
const miembros = (p: ProyeccionJugador) => (p.facciones.find((f) => f.id === p.faccionId)?.miembros ?? []).filter((m) => !m.marca);
const otrasPlazas = (p: ProyeccionJugador, c: ContratoMercenario) => porCercania(p, objetivosPropios(p).plazas).filter((x) => x.plaza !== c.asentamientoId);

/** Lo que puedes mandarle ahora, por su orden. */
function mandatos(c: ContextoPlaza, x: ContratoMercenario): [Mandato, string][] {
  const p = c.proyeccion, yo = misPuestos(p), fijo = x.trabajo === 'permanente' && !x.finAplazado && !x.comandanteId && (yo.rey || yo.embajador);
  const lista: [Mandato, string, boolean][] = [
    ['atacar', 'Atacar bandidos', esDisponible(x) && ordenesPosibles(yo, x).has('atacar') && p.campamentosBandidos.length > 0], ['prorrogar', 'Prorrogar', x.trabajo !== 'permanente' && !x.finAplazado && puedeGestionar(yo, x) && juntos(p, x)],
    ['ceder', 'Ceder', fijo && !x.cesion], ['mudar', 'Mudar', fijo && otrasPlazas(p, x).length > 0],
  ];
  return lista.filter(([, , puede]) => puede).map(([id, texto]) => [id, texto]);
}

function elegir(c: ContextoPlaza, x: ContratoMercenario, que: Mandato): string {
  const p = c.proyeccion;
  if (que === 'atacar') return `<h4 class="bp-h4">¿A qué guarida?</h4><div class="st-quienes">${guaridas(c).map(({ g, lejos }) => `<button type="button" data-su-ataca="${escapar(g.id)}">${dibujoA(`guarida${g.nivel}`, 46)}<b>${nombreDeBandidos(g.nivel)}</b><small>A ${lejos} u</small></button>`).join('')}</div>`;
  if (que === 'ceder') return `<h4 class="bp-h4">¿A quién se lo cedes?</h4><div class="st-quienes">${miembros(p).map((m) => `<button type="button" data-su-cede="${escapar(m.heroeId)}">${persona(p, m.heroeId, 74)}<b>${m.heroeId === p.heroeId ? 'A ti' : nombre(p, m.heroeId)}</b></button>`).join('')}</div>`;
  if (que === 'mudar') return `<h4 class="bp-h4">¿Dónde vivirá?</h4><div class="st-quienes">${otrasPlazas(p, x).map((o) => `<button type="button" data-su-muda="${escapar(o.plaza!)}">${ciudad(p, o.plaza!, 50)}<b>${nombreDePlaza(p, o.plaza!)}</b></button>`).join('')}</div>`;
  const monedas = p.heroe.monedas ?? 0, formas: [boolean, string, number, string][] = [[false, 'r-oro', miColumna(p)?.suministro?.['oro'] ?? 0, 'el oro de tu carro'], [true, 'moneda', monedas, 'tus monedas']];
  const paga = monedas ? `<div class="st-paga" role="group" aria-label="Con qué pagas">${formas.map(([m, dib, hay, texto]) => `<button type="button" data-su-paga="${m ? 'monedas' : 'oro'}" aria-pressed="${m === conMonedas}">${dibujoA(dib, 24)}<span><b>${miles(Math.floor(hay))}</b><small>${texto}</small></span></button>`).join('')}</div>` : '';
  return `<h4 class="bp-h4">Prorrogar</h4>${paga}<div class="bp-ren">${PLAZOS.map((d) => `<button type="button" data-su-mas="${d}"><b>+${d}</b><span>${d === 1 ? 'día' : 'días'}</span></button>`).join('')}</div><p class="vp-pista">Se paga su tarifa de hoy${paga ? '' : ' con el oro de tu carro'}.</p>`;
}

/** En qué está su contrato: lo que le queda, su cesión o que se va. */
function plazoDe(c: ContextoPlaza, x: ContratoMercenario): string {
  const p = c.proyeccion, k = x.cesion, avisa = (t: string): string => `<small class="bp-rojo">${t}</small>`;
  if (x.finAplazado) return avisa(`Su contrato acabó (${escapar(FIN[x.finAplazado] ?? x.finAplazado)}): se va al terminar su batalla.`);
  if ((x.retenidoHasta ?? 0) > p.instante) return avisa(`Su contrato venció. Sigue en su puesto ${queda(p, x.retenidoHasta!)} más.`);
  const cesion = x.devolucionAplazada ? '<small>Vuelve al acabar su batalla.</small>' : x.comandanteId ? `<small>Solo le manda ${nombre(p, x.comandanteId)}.</small>`
    : k ? `<small>${k.aceptada ? `${nombre(p, k.comandanteId)} lo ha aceptado: se va con él al acabar su batalla.` : `Propuesto a ${nombre(p, k.comandanteId)}.${k.venceEn === undefined ? '' : ` Tiene ${queda(p, k.venceEn)} para aceptarlo.`}`}</small>` : '';
  if (x.venceEn === undefined || !x.plazoDias) return cesion;
  const tiempo = queda(p, x.venceEn), pronto = vencePronto(p, x), renueva = puedeGestionar(misPuestos(p), x) && !juntos(p, x);
  return `${cesion}${barra((x.venceEn - p.instante) / (x.plazoDias * 86_400_000), pronto ? 'r' : 'o')}<small${pronto ? ' class="bp-rojo"' : ''}>${quedan(tiempo)} ${tiempo} de ${cuantos(x.plazoDias, 'día')}.</small>${renueva ? '<small>Se renueva en persona, con tu columna junto a la suya.</small>' : ''}`;
}

/** Adónde llevar el mapa: a su columna o a lo que le han mandado; nada si está en esta plaza. */
function dondeVerlo({ proyeccion: p, asentamiento: a }: ContextoPlaza, x: ContratoMercenario): Point | undefined {
  const donde = p.ejercitos.find((e) => e.participantes.some((y) => y.heroeId === x.mercenarioId))?.posicionActual ?? posicionDeObjetivo(p, x.orden?.objetivo);
  return donde && Math.hypot(donde.x - a.posicion.x, donde.y - a.posicion.y) > 1 ? donde : undefined;
}

function fichaDe(c: ContextoPlaza, x: ContratoMercenario): string {
  const p = c.proyeccion, yo = misPuestos(p), h = publico(p, x), o = x.orden, suyos = mandatos(c, x), gestiona = puedeGestionar(yo, x) && !x.finAplazado, tropas = tropaDe(c, x), liso = (texto: string, atributos: string, mal = false): string => `<button type="button" class="vp-liso${mal ? ' mal' : ''}" ${atributos}>${texto}</button>`;
  const botones = [
    puedeTerminar(yo, x) ? liso('Quitarle la orden', 'data-su-fin') : '', ...suyos.map(([id, texto]) => liso(texto, `data-su-haz="${id}" aria-pressed="${mandato === id}"`)),
    x.comandanteId && !x.devolucionAplazada && (yo.rey || yo.embajador) && !x.finAplazado ? liso('Que vuelva', 'data-su-vuelve') : '', dondeVerlo(c, x) ? liso('Ver en el mapa', 'data-su-mapa') : '', gestiona ? liso('Despedir', 'data-su-echa', true) : '',
  ].join('');
  return `<div class="bp-fc">${persona(p, x.mercenarioId, 88, 'm')}<span><b>${nombre(p, x.mercenarioId)}</b>${distintivo(p, x)}<small>${h ? `${escapar(nombreDeClase(h.classDefinitionId))}, nivel ${h.nivel}. ` : ''}${x.trabajo === 'permanente' && x.asentamientoId ? `Vive en ${nombreDePlaza(p, x.asentamientoId)}. ` : ''}${x.firmadoPorId === p.heroeId ? 'Lo firmaste tú' : `Lo firmó ${quien(p, x.firmadoPorId, x.puestoFirma)}`}.</small></span></div>
    ${mandato && suyos.some(([id]) => id === mandato) ? `${mandato === 'prorrogar' ? `<div class="st-esta">${plazoDe(c, x)}</div>` : ''}${elegir(c, x, mandato)}` : `<div class="st-esta"><b>${escapar(actividadDeMercenario(p, c.asentamiento, x))}</b>${o && !x.comandanteId ? `<small>Lo mandó ${quien(p, o.dadaPorId, o.puesto)}.${o.venceEn === undefined ? '' : ` Si no cumple en ${queda(p, o.venceEn)}, lo deja.`}</small>` : esDisponible(x) ? '<small>Si atacan la ciudad, la defiende.</small>' : ''}${plazoDe(c, x)}${x.renombre ? `<small>Al acabar ganará ${miles(x.renombre)} de renombre.</small>` : ''}</div>
    ${tropas.length ? `<div class="st-suya">${tropas.map((t) => `<span>${tropa(t.tropaId, 54)}<b>${miles(t.cantidad)}</b></span>`).join('')}</div>` : '<p class="vp-pista">Su tropa no está a la vista.</p>'}
    ${x.firmadoPorId === p.heroeId && !x.comandanteId ? htmlLoQueDecides(p, x.mercenarioId, x) : ''}`}<div class="bp-lin">${botones}</div>`;
}

export function cablearSueldo(c: ContextoPlaza): void {
  const p = c.proyeccion, x = contratosASueldo(c.asentamiento).find((y) => y.mercenarioId === mirado), pinta = (): void => c.refrescar();
  const manda = async (b: HTMLElement, tipo: string, params: object): Promise<void> => { if (await mandar(c, b, tipo, params)) { mandato = null; pinta(); } };
  cablearValorar(c.cuerpo, c.ejecutar, pinta);
  cablearLoQueDecides(c.cuerpo, c.ejecutar, pinta);
  alTocar(c.cuerpo, 'data-su-mira', (id) => { mirado = mirado === id ? null : id; mandato = null; pinta(); });
  alTocar(c.cuerpo, 'data-ficha-x', () => { mirado = null; pinta(); });
  alTocar(c.cuerpo, 'data-su-orden', () => { orden = ORDENES[(ORDENES.indexOf(orden) + 1) % ORDENES.length]!; pinta(); });
  alTocar(c.cuerpo, 'data-su-libres', () => { soloLibres = !soloLibres; pinta(); });
  // Buscar no repinta, que perdería el foco: esconde las filas que no casan.
  c.cuerpo.querySelector<HTMLInputElement>('[data-su-busca]')?.addEventListener('input', (ev) => {
    buscado = (ev.target as HTMLInputElement).value;
    c.cuerpo.querySelectorAll<HTMLElement>('[data-su-texto]').forEach((f) => { f.hidden = !f.dataset.suTexto!.includes(llano(buscado)); });
  });
  if (!x) return;
  const mercenarioId = x.mercenarioId;
  alTocar(c.cuerpo, 'data-su-haz', (id) => { mandato = mandato === id ? null : (id as Mandato); pinta(); });
  alTocar(c.cuerpo, 'data-su-mapa', () => c.verEnMapa(dondeVerlo(c, x)!));
  alTocar(c.cuerpo, 'data-su-fin', (_v, b) => void manda(b, 'terminarOrdenMercenario', { mercenarioIds: [mercenarioId] }));
  alTocar(c.cuerpo, 'data-su-ataca', (campamentoId, b) => void manda(b, 'ordenarMercenario', { mercenarioIds: [mercenarioId], tipo: 'atacar', objetivo: { campamentoId } }));
  alTocar(c.cuerpo, 'data-su-mas', (d, b) => void manda(b, 'prorrogarContrato', { mercenarioId, plazoDias: Number(d), ...(conMonedas && p.heroe.monedas ? { pagarCon: 'monedas' } : {}) }));
  alTocar(c.cuerpo, 'data-su-paga', (con) => { conMonedas = con === 'monedas'; pinta(); });
  alTocar(c.cuerpo, 'data-su-cede', (comandanteId, b) => void manda(b, 'proponerCesion', { mercenarioId, comandanteId }));
  alTocar(c.cuerpo, 'data-su-muda', (asentamientoId, b) => void manda(b, 'mudarMercenario', { mercenarioId, asentamientoId }));
  alTocar(c.cuerpo, 'data-su-vuelve', async (_v, b) => { if (await confirmar('Vuelve a la Facción al momento, y lo que su comandante le prestó vuelve a él.', { titulo: '¿Que vuelva?', aceptar: 'Que vuelva' })) await manda(b, 'acabarCesion', { mercenarioId }); });
  alTocar(c.cuerpo, 'data-su-echa', async (_v, b) => { if (await confirmar('Lo pagado no se devuelve, pierde el renombre de este contrato y tardaréis en poder volver a contratarlo.', { titulo: `¿Despedir a ${nombreDeHeroe(p, mercenarioId)}?`, aceptar: 'Despedir', peligro: true })) await manda(b, 'despedirMercenario', { mercenarioId }); });
}
