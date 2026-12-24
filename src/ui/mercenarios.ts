// Las reglas de los mercenarios por contrato (Mercenarios_Por_Contrato): quién firma, qué órdenes admite cada contrato y quién las da, y lo que dicen sus hechos. El cliente adelanta lo que el motor va a
// decir para no ofrecer lo que rechazaría; quien decide es el motor. Los pintan `mercenariosHoguera.ts` (contratar), `mercenariosSueldo.ts` (los de la plaza) y `sequito.ts` (los tuyos).
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, Convocatoria, ContratoMercenario, EventoDominio, FichaMercenario, ObjetivoMercenario, Point } from '../tiposDominio';
import { dibujoA } from '../dibujos/dibujos';
import { insigniaDeRango } from './juegoVisual';
import { estadoCliente } from './estadoCliente';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { estaContigo } from './sequitoReglas';
import { escapar, letrero } from './piezas';
import { mandar } from './ventanaPlaza';

type Escapar = (s: string) => string;

// ── catálogo de textos e iconos ──

const RANGO_MERCENARIO: Record<string, string> = { a_sueldo: 'A sueldo', lanza: 'Lanza', capitan: 'Capitán', veterano: 'Veterano', senor_de_la_guerra: 'Señor de la guerra' };
export const rangoDe = (rangoId: string): string => RANGO_MERCENARIO[rangoId] ?? rangoId;
const RANGO_POR_NUMERO = ['', 'a_sueldo', 'lanza', 'capitan', 'veterano', 'senor_de_la_guerra'];
export const nombreDelRango = (numero: number): string => rangoDe(RANGO_POR_NUMERO[numero] ?? '');
export const MEDALLA: Record<string, { nombre: string; dibujo: string; como: string }> = {
  palabra_cumplida: { nombre: 'Palabra cumplida', dibujo: 'contrato', como: 'contratos acabados por plazo' },
  cazador_de_bandidos: { nombre: 'Cazador de bandidos', dibujo: 'guarida2', como: 'campamentos de bandidos vencidos' },
  muralla: { nombre: 'Muralla', dibujo: 'defensa', como: 'defensas ganadas de lo que guardaba' },
  buen_camino: { nombre: 'Buen camino', dibujo: 'caravana', como: 'caravanas escoltadas hasta su destino' },
  asaltante: { nombre: 'Asaltante', dibujo: 'levanta', como: 'asaltos ganados a pueblos, avanzadas o plazas' },
  campana: { nombre: 'Campaña', dibujo: 'ejercito', como: 'campañas acabadas dentro del ejército' },
  bien_valorado: { nombre: 'Bien valorado', dibujo: 'laurel', como: 'valoraciones buenas' },
  leal: { nombre: 'Leal', dibujo: 'hogar', como: 'días seguidos como permanente' },
};
export const GRADO = ['', 'bronce', 'plata', 'oro'];
export const ORDEN: Record<string, string> = { guardar: 'Guardar', atacar: 'Atacar', unirse: 'Unirse' };
const CARGO: Record<string, string> = { rey: 'Rey', embajador: 'Embajador', general: 'General', gobernador: 'Gobernador', maestroCaravanas: 'Maestro de Caravanas' };
export const FIN: Record<string, string> = { plazo: 'se cumplió el plazo', despido: 'despedido', plaza_perdida: 'se perdió la plaza que lo firmó', sin_ciudadanos: 'no quedan ciudadanos sin marca', faccion_perdida: 'dejó de ser ciudadano' };
// Los tipos de orden como los numera el motor (`tipo_orden_a_u8`; el 1 era `ir_a`, ya quitado).
const TIPOS_ORDEN: Record<number, string> = { 0: 'guardar', 2: 'atacar', 3: 'unirse' };
/** Qué órdenes admite cada trabajo (`TRABAJOS_MERCENARIOS.admite`); `atacar`, solo a unos bandidos. */
const ADMITE: Record<string, string[]> = { temporal: ['guardar', 'unirse', 'atacar'], permanente: ['guardar', 'unirse', 'atacar'], servicio_personal: ['guardar', 'unirse'] };

const oro = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// ── insignias y ficha (la del rango, `insigniaDeRango`, está en juegoVisual.ts: la usa también la tira del grupo) ──

/** Las medallas de un mercenario, en barro: de más metal cuanto mejor es su grado. */
export function medallasDe(f: FichaMercenario): string {
  const suyas = f.medallas.filter((m) => m.grado > 0);
  return suyas.length ? `<div class="bp-aq">${suyas.map((m) => `<span${letrero(MEDALLA[m.id]?.nombre ?? m.id, [`De ${GRADO[m.grado]}`])} tabindex="0">${dibujoA(`ob-medalla_tropa_${['muy_pequena', 'pequena', 'mediana', 'grande'][m.grado]}`, 34)}<small>${escapar(MEDALLA[m.id]?.nombre ?? m.id)}</small></span>`).join('')}</div>` : '';
}

/** El renombre que pide el siguiente rango: el de la ficha completa o, si llega reducida (sin `renombreSiguienteRango`), el del bloque `MERCENARIOS_CONTRATO`; `undefined` en el último rango o sin el bloque. */
export function renombreDelSiguienteRango(f: FichaMercenario): number | undefined {
  return f.renombreSiguienteRango ?? bloqueDeDatos<{ rangos: { id: string; renombre: number }[] }>('MERCENARIOS_CONTRATO')?.rangos.find((x) => x.id === RANGO_POR_NUMERO[f.rango + 1])?.renombre;
}

/** El héroe público mercenario en una ficha del mapa: insignia, marca, rango y renombre, y sus medallas como iconos (la ficha reducida). */
export function htmlMercenarioPublico(contratado: string | undefined, f: FichaMercenario | undefined, e: Escapar): string {
  if (!contratado && !f) return '';
  const suyas = f?.medallas.filter((m) => m.grado > 0 && MEDALLA[m.id]) ?? [];
  return `<div class="merc-publico">${f ? insigniaDeRango(f.rango, 22) : ''}<span><strong>${contratado ? `Mercenario ${e(contratado)}` : 'Mercenario sin contrato'}</strong><small>${f ? `${e(rangoDe(f.rangoId))}, ${f.renombre} de renombre` : ''}</small></span>${suyas.length ? `<span class="merc-medallas">${suyas.map((m) => `<span class="merc-medalla merc-grado-${m.grado}" title="${e(`${MEDALLA[m.id]!.nombre} (${GRADO[m.grado]})`)}">${dibujoA(MEDALLA[m.id]!.dibujo, 20)}</span>`).join('')}</span>` : ''}</div>`;
}

// ── el mundo visto para elegir ──

function nombreDePlaza(p: ProyeccionJugador, id: string): string {
  return p.asentamientos.find((x) => x.id === id)?.nombre || p.asentamientosAvistados.find((x) => x.id === id)?.nombre || p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre || id;
}

function posicionDePlaza(p: ProyeccionJugador, id: string): Point | undefined {
  return p.asentamientos.find((x) => x.id === id)?.posicion ?? p.asentamientosAvistados.find((x) => x.id === id)?.posicion ?? p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.posicion;
}

/** Dónde está el jugador: su columna, el lugar donde está dentro o el campamento. */
function miPosicion(p: ProyeccionJugador): Point | undefined {
  const u = p.heroe.ubicacion;
  const columna = p.ejercitos.find((x) => x.participantes.some((y) => y.heroeId === p.heroeId));
  if (columna) return columna.posicionActual;
  if (u.tipo === 'asentamiento') return posicionDePlaza(p, u.asentamientoId);
  if (u.tipo === 'mercenarios') return p.campamentosMercenarios.find((c) => c.id === u.campamentoId)?.posicion;
  if (u.tipo === 'pueblo') return p.pueblos?.find((x) => x.id === u.puebloId)?.posicion;
  if (u.tipo === 'avanzada') return p.avanzadas?.find((x) => x.id === u.avanzadaId)?.posicion;
  if (u.tipo === 'cerco') return p.cercos?.find((x) => x.id === u.cercoId)?.posicion;
  return u.tipo === 'desconectado' ? u.punto : undefined;
}

/** Dónde está un objetivo, si se ve. */
export function posicionDeObjetivo(p: ProyeccionJugador, o?: ObjetivoMercenario): Point | undefined {
  if (!o) return undefined;
  const id = o.id ?? '';
  switch (o.campo) {
    case 'asentamientoId': return posicionDePlaza(p, id);
    case 'puebloId': return p.pueblos?.find((x) => x.id === id)?.posicion;
    case 'avanzadaId': return p.avanzadas?.find((x) => x.id === id)?.posicion;
    case 'caravanaId': return p.caravanas.find((x) => x.id === id)?.posicionActual ?? p.caravanasAvistadas?.find((x) => x.id === id)?.posicionActual;
    case 'campamentoId': return p.campamentosBandidos.find((x) => x.id === id)?.posicion;
    case 'ejercitoId': return p.ejercitos.find((x) => x.id === id)?.posicionActual ?? p.ejercitosAvistados.find((x) => x.id === id)?.posicionActual;
    case 'convocatoriaId': {
      const c = p.convocatorias?.find((x) => x.id === id);
      if (!c) return undefined;
      return c.lugar.tipo === 'asentamiento' ? posicionDePlaza(p, c.lugar.id) : p.campamentosMercenarios.find((x) => x.id === c.lugar.id)?.posicion;
    }
    default: return undefined;
  }
}

/** «Rey», «General de Micenas». */
export function textoDePuesto(p: ProyeccionJugador, puesto?: string): string {
  if (!puesto) return 'orden inicial';
  const [cargo, donde] = puesto.split('@');
  return `${CARGO[cargo!] ?? cargo}${donde ? ` de ${nombreDePlaza(p, donde)}` : ''}`;
}

export function textoDeObjetivo(p: ProyeccionJugador, o?: ObjetivoMercenario): string {
  if (!o) return '—';
  const id = o.id ?? '';
  switch (o.campo) {
    case 'asentamientoId': return nombreDePlaza(p, id);
    case 'puebloId': {
      const x = p.pueblos?.find((y) => y.id === id);
      return x ? `${x.tipo === 'aldeaAgricola' ? 'Aldea' : 'Pueblo'} de ${nombreDePlaza(p, x.madreId)}` : `Pueblo ${id}`;
    }
    case 'avanzadaId': {
      const x = p.avanzadas?.find((y) => y.id === id);
      return x ? `Avanzada de ${nombreDePlaza(p, x.madreId)}` : `Avanzada ${id}`;
    }
    case 'caravanaId': {
      const x = p.caravanas.find((y) => y.id === id);
      if (x?.nombre) return `${x.nombre}${x.destinoAsentamientoId ? ` (a ${nombreDePlaza(p, x.destinoAsentamientoId)})` : ''}`;
      return x ? `Caravana de ${nombreDePlaza(p, x.origenAsentamientoId)}${x.destinoAsentamientoId ? ` a ${nombreDePlaza(p, x.destinoAsentamientoId)}` : ''}` : `Caravana ${id}`;
    }
    case 'campamentoId': return `Bandidos (${id})`;
    case 'ejercitoId': {
      const x = p.ejercitos.find((y) => y.id === id);
      return x?.liderId ? `Ejército de ${nombreDeHeroe(p, x.liderId)}` : `Ejército ${id}`;
    }
    case 'convocatoriaId': {
      const x = p.convocatorias?.find((y) => y.id === id);
      return x ? `Convocatoria de ${nombreDeHeroe(p, x.liderId)}` : `Convocatoria ${id}`;
    }
    case 'faccionId': return p.facciones.find((f) => f.id === id)?.nombre ?? id;
    default: return id;
  }
}

interface Opcion { valor: string; plaza?: string; posicion?: Point; detalle?: string }

/** Las Facciones en guerra con la tuya (relación de guerra activa). */
export function enGuerraCon(p: ProyeccionJugador): Set<string> {
  const r = new Set<string>();
  for (const x of p.relaciones ?? []) {
    if (x.tipo !== 'guerra' || x.estado !== 'activa') continue;
    if (x.faccionAId === p.faccionId) r.add(x.faccionBId);
    if (x.faccionBId === p.faccionId) r.add(x.faccionAId);
  }
  return r;
}

function plazasDe(p: ProyeccionJugador, cumple: (faccionId: string) => boolean): { id: string; nombre: string; posicion: Point }[] {
  const m = new Map<string, { id: string; nombre: string; posicion: Point; faccionId: string }>();
  for (const a of p.asentamientosConocidos) m.set(a.asentamientoId, { id: a.asentamientoId, nombre: a.nombre ?? a.asentamientoId, posicion: a.posicion, faccionId: a.faccionId });
  for (const a of [...p.asentamientosAvistados, ...p.asentamientos]) m.set(a.id, { id: a.id, nombre: a.nombre ?? a.id, posicion: a.posicion, faccionId: a.faccionId });
  return [...m.values()].filter((x) => cumple(x.faccionId));
}

export function objetivosPropios(p: ProyeccionJugador) {
  const o = (campo: string, id: string, plaza: string, posicion: Point): Opcion => ({ valor: `${campo}:${id}`, plaza, posicion });
  return {
    plazas: plazasDe(p, (f) => f === p.faccionId).map((x) => o('asentamientoId', x.id, x.id, x.posicion)),
    pueblos: (p.pueblos ?? []).filter((x) => x.propio).map((x) => o('puebloId', x.id, x.madreId, x.posicion)),
    avanzadas: (p.avanzadas ?? []).filter((x) => x.propia && !x.enRuinas).map((x) => o('avanzadaId', x.id, x.madreId, x.posicion)),
    caravanas: p.caravanas.filter((x) => x.estado !== 'en_taller' && (!x.faccionId || x.faccionId === p.faccionId)).map((x) => o('caravanaId', x.id, x.origenAsentamientoId, x.posicionActual)),
  };
}

/** Lo más cercano a ti, primero, con su distancia. */
export function porCercania(p: ProyeccionJugador, lista: Opcion[]): Opcion[] {
  const yo = miPosicion(p);
  if (!yo) return lista;
  const d = (o: Opcion): number => (o.posicion ? Math.hypot(o.posicion.x - yo.x, o.posicion.y - yo.y) : Infinity);
  return [...lista].sort((a, b) => d(a) - d(b)).map((o) => (Number.isFinite(d(o)) ? { ...o, detalle: `a ${Math.round(d(o))} u` } : o));
}

// ── quién puede (§3.2 y §6.5): el cliente lo adelanta para no ofrecer lo que se va a rechazar ──

interface Puestos { rey: boolean; embajador: boolean; resideEnPlaza: boolean; local: (cargo: string, plaza?: string) => boolean; plazaDe: (cargo: string) => string | undefined }

export function misPuestos(p: ProyeccionJugador): Puestos {
  const f = p.facciones.find((x) => x.id === p.faccionId);
  const cargos = f?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos ?? [];
  return {
    rey: !!f && (f.reyId === p.heroeId || cargos.includes('rey')),
    embajador: !!f && (f.embajadorId === p.heroeId || cargos.includes('embajador')),
    // el contrato que firma el Rey o el Embajador cuelga de la plaza donde reside (`mercenarios.sin_plaza`)
    resideEnPlaza: !!f?.miembros?.find((m) => m.heroeId === p.heroeId)?.residenciaId?.startsWith('as-'),
    local: (cargo, plaza) => plaza !== undefined && cargos.includes(`${cargo}@${plaza}`),
    plazaDe: (cargo) => cargos.find((c) => c.startsWith(`${cargo}@`))?.split('@')[1],
  };
}

/** Con qué puesto firmaría el jugador un contrato temporal o permanente (el de más rango que alcance), o `null`. */
export function puestoParaFirmar(p: ProyeccionJugador, yo: Puestos, trabajo: string): string | null {
  if (yo.rey && yo.resideEnPlaza) return 'Rey';
  if (yo.embajador && yo.resideEnPlaza) return 'Embajador';
  if (trabajo === 'permanente') return null;
  const cargo = ['general', 'gobernador', 'maestroCaravanas'].find((c) => yo.plazaDe(c));
  return cargo ? `${CARGO[cargo]} de ${nombreDePlaza(p, yo.plazaDe(cargo)!)}` : null;
}

/** ¿Puede el jugador despedir o prorrogar este contrato? El Rey, el Embajador y los cargos de la plaza de la que cuelga (`gestiona` del motor). */
export function puedeGestionar(yo: Puestos, c: ContratoMercenario): boolean {
  return yo.rey || yo.embajador || ['general', 'gobernador', 'maestroCaravanas'].some((cargo) => yo.local(cargo, c.asentamientoId));
}

/** Las órdenes que el jugador puede dar a ese contrato: las que admite su trabajo (§6.4) y le deja dar su cargo (§6.5). El Maestro de Caravanas solo manda `guardar` sobre una caravana (`caravana`). */
export function ordenesPosibles(yo: Puestos, c: ContratoMercenario, caravana = false): Set<string> {
  const admite = ADMITE[c.trabajo] ?? [];
  // Un cedido solo obedece a su comandante, desde su Séquito (§6.7).
  if (c.finAplazado || c.comandanteId) return new Set();
  if (yo.rey || yo.embajador) return new Set(admite);
  const plaza = c.asentamientoId;
  const mias = new Set<string>();
  if (yo.local('general', plaza)) ['guardar', 'atacar', 'unirse'].forEach((x) => mias.add(x));
  if (yo.local('gobernador', plaza)) ['guardar', 'atacar'].forEach((x) => mias.add(x));
  if (caravana && yo.local('maestroCaravanas', plaza)) mias.add('guardar');
  return new Set(admite.filter((x) => mias.has(x)));
}

/** ¿Puede quien mira quitarle su orden? Quien podría dársela (mismo alcance y rango que `ordenesPosibles`). */
export function puedeTerminar(yo: Puestos, c: ContratoMercenario): boolean {
  return !!c.orden && ordenesPosibles(yo, c, c.orden.objetivo?.campo === 'caravanaId').has(c.orden.tipo);
}

/** Disponible (diseño 2026-12-12): del pool de la plaza, sin ser un cedido, sin orden y con el contrato sin acabar. */
export const esDisponible = (c: ContratoMercenario): boolean => !c.orden && !c.comandanteId && !c.finAplazado;

/** Los mercenarios disponibles presentes en la plaza `a` que el jugador puede mandar `guardar` (los de su Séquito, sin los «Contigo», y los del pool sin orden): para meterlos en una caravana parada en ella (§6.9). Quien decide es el motor. */
export function mercenariosParaCaravana(p: ProyeccionJugador, a: Asentamiento): ContratoMercenario[] {
  const aqui = (c: ContratoMercenario): boolean => c.ubicacion?.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id && !c.finAplazado;
  const yo = misPuestos(p);
  const pool = (a.contratos ?? []).filter((c) => esDisponible(c) && ordenesPosibles(yo, c, true).has('guardar'));
  return [...(p.heroe.sequito ?? []), ...pool].filter((c, i, l) => aqui(c) && !estaContigo(c) && l.findIndex((x) => x.mercenarioId === c.mercenarioId) === i);
}

/** Lo que se guarda: una plaza (`asentamientoId`), un pueblo o aldea (`puebloId`) o una avanzada (`avanzadaId`), como el `oneof` de `ObjetivoMercenario`. */
export interface ObjetivoDeGuarnicion { campo: 'asentamientoId' | 'puebloId' | 'avanzadaId'; id: string }

const guarda = (c: ContratoMercenario, o: ObjetivoDeGuarnicion): boolean => c.orden?.tipo === 'guardar' && c.orden.objetivo?.campo === o.campo && c.orden.objetivo.id === o.id;

/** La guarnición de `o` en mercenarios, solo con el pool de su plaza madre `madre` (sin los del Séquito ni los cedidos): los que ya la guardan (orden `guardar` sobre ella, que se les quita con «Quitar»)
 * y los disponibles que puedes mandarle. La orden se da a distancia (el motor lo lleva), así que no se pide que estén presentes. */
export function mercenariosParaGuarnicion(p: ProyeccionJugador, madre: Asentamiento | undefined, o: ObjetivoDeGuarnicion): { guardando: ContratoMercenario[]; libres: ContratoMercenario[] } {
  const yo = misPuestos(p);
  const pool = (madre?.contratos ?? []).filter((c) => !c.comandanteId && !estaContigo(c) && !c.finAplazado);
  return { guardando: pool.filter((c) => guarda(c, o)), libres: pool.filter((c) => esDisponible(c) && ordenesPosibles(yo, c).has('guardar')) };
}

/** Los mercenarios del pool de la plaza donde preparas tu ejército `c`: los que ya van (orden `unirse` a esa convocatoria, con «Quitar») y los disponibles presentes que puedes mandarle unirse. */
export function mercenariosParaEjercito(p: ProyeccionJugador, c: Convocatoria): { van: ContratoMercenario[]; libres: ContratoMercenario[] } {
  const pool = c.soyLider && c.lugar.tipo === 'asentamiento' ? (p.asentamientos.find((x) => x.id === c.lugar.id)?.contratos ?? []).filter((x) => !x.comandanteId && !x.finAplazado) : [];
  if (!pool.length) return { van: [], libres: [] };
  const yo = misPuestos(p);
  const aqui = (x: ContratoMercenario): boolean => x.ubicacion?.tipo === 'asentamiento' && x.ubicacion.asentamientoId === c.lugar.id;
  return {
    van: pool.filter((x) => x.orden?.tipo === 'unirse' && x.orden.objetivo?.campo === 'convocatoriaId' && x.orden.objetivo.id === c.id),
    libres: pool.filter((x) => esDisponible(x) && aqui(x) && ordenesPosibles(yo, x).has('unirse')),
  };
}

/** Quitarle la orden a uno de la lista de `mercenariosParaEjercito` o de una guarnición: «Quitar» solo si quien mira puede (`terminarOrdenMercenario`). */
export const puedeQuitarle = (p: ProyeccionJugador, c: ContratoMercenario): boolean => puedeTerminar(misPuestos(p), c);

/** El rango de un mercenario en su insignia (la de las cartas de «Contratados») con su nivel pequeño debajo (sin nivel a la vista, solo la insignia): su icono en las cartas de guarnición. */
function insigniaConNivel(p: ProyeccionJugador, heroeId: string): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === heroeId);
  return `<span class="merc-insignia-nivel">${insigniaDeRango(h?.fichaMercenario?.rango ?? 1, 30)}${h?.nivel ? `<small>Nv ${h.nivel}</small>` : ''}</span>`;
}

/** La sección «Mercenarios» de una guarnición (plaza, pueblo, aldea o avanzada): los que ya la guardan y los que puedes mandarle; vacía si no hay ninguno. `lugar`: «la plaza», «el pueblo»... */
export function htmlMercenariosGuarnicion(p: ProyeccionJugador, madre: Asentamiento | undefined, o: ObjetivoDeGuarnicion, lugar: string, e: Escapar): string {
  const { guardando, libres } = mercenariosParaGuarnicion(p, madre, o);
  if (!guardando.length && !libres.length) return '';
  const nombre = (m: ContratoMercenario): string => e(nombreDeHeroe(p, m.mercenarioId));
  const yo = misPuestos(p);
  return `<div class="salida-tropa-cab"><strong class="heroe-sub">Mercenarios</strong></div>
      ${guardando.length ? `<div class="salida-huecos">${guardando.map((m) => `<div class="salida-hueco lleno" title="${nombre(m)} guarda ${lugar}"><span class="salida-hueco-icono">${insigniaConNivel(p, m.mercenarioId)}</span><span class="salida-hueco-nombre">${nombre(m)}</span><small>Guarda ${lugar}</small>${puedeTerminar(yo, m) ? `<button class="salida-hueco-quitar" type="button" data-guarnicion-quitar="${e(m.mercenarioId)}" title="Quitarlo de la guarnición: queda disponible" aria-label="Quitar">✕</button>` : ''}</div>`).join('')}</div>` : ''}
      ${libres.length ? `<div class="salida-elegir">${libres.map((m) => `<button class="salida-candidata" type="button" data-guarnicion-mercenario="${e(m.mercenarioId)}">${insigniaConNivel(p, m.mercenarioId)}<span><strong>${nombre(m)}</strong><small>Ponerlo a guardar ${lugar}</small></span></button>`).join('')}</div>` : ''}`;
}

/** Cablea los botones de `htmlMercenariosGuarnicion`: `ordenarMercenario` guardar sobre `o` y «Quitar» (`terminarOrdenMercenario`); `alTerminar` recibe el mensaje de rechazo (o `null`). */
export function cablearMercenariosGuarnicion(raiz: HTMLElement, o: ObjetivoDeGuarnicion, ejecutar: Ejecutar, alTerminar: (mensaje: string | null) => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-guarnicion-mercenario]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const m = await ejecutar('ordenarMercenario', { mercenarioIds: [b.dataset.guarnicionMercenario], tipo: 'guardar', objetivo: { [o.campo]: o.id } });
    b.disabled = false;
    alTerminar(m);
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-guarnicion-quitar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const m = await ejecutar('terminarOrdenMercenario', { mercenarioIds: [b.dataset.guarnicionQuitar] });
    b.disabled = false;
    alTerminar(m);
  }));
}

/** ¿Puede el jugador sacar a ese mercenario de una caravana? Quien lo puso: su comandante o quien le da la orden (el motor rechaza lo demás). */
export function puedeSacarDeCaravana(p: ProyeccionJugador, a: Asentamiento, heroeId: string): boolean {
  const c = [...(p.heroe.sequito ?? []), ...(a.contratos ?? [])].find((x) => x.mercenarioId === heroeId);
  return !!c && (c.comandanteId === p.heroeId || ordenesPosibles(misPuestos(p), c, true).has('guardar'));
}

// ── utilidades de formulario ──

/** `campo:id` → `{ campo: id }`, la forma del `oneof` que traduce `ordenes.ts`. */
export function objetivoDe(valor: string | undefined): Record<string, string> | null {
  if (!valor) return null;
  const i = valor.indexOf(':');
  return i > 0 ? { [valor.slice(0, i)]: valor.slice(i + 1) } : null;
}

// ── los que acaban, y los de la plaza ──

interface Terminado { momento: number; motivo: string; firmadoPorId?: string; trabajo?: string }
/** Los contratos que acabaron hace poco (hecho `mercenarios.terminado`), para valorarlos mientras dura `valoracionHoras`. */
const terminados = new Map<string, Terminado>();
/** Lo último que se vio de cada contrato: al acabar ya no viaja, y la valoración quiere saber quién lo firmó. */
const vistos = new Map<string, ContratoMercenario>();
/** Las valoraciones ya dadas (el motor rechaza la segunda). */
const valorados = new Set<string>();

/** Lo llama `avisos.ts` con cada hecho `mercenarios.*`. */
export function anotarHechoMercenario(e: EventoDominio): void {
  const datos = (e.payload ?? {}) as Record<string, unknown>;
  if (datos.mercenario === undefined) return;
  const id = `heroe-${String(datos.mercenario)}`;
  const momento = e.momento ? Date.parse(e.momento) : Date.now();
  if (e.codigo === 'mercenarios.terminado') {
    // El de un Séquito no va en la Facción: se busca en el Séquito de la última proyección, que aún lo lleva.
    const c = vistos.get(id) ?? estadoCliente.proyeccionUltima?.heroe.sequito?.find((x) => x.mercenarioId === id);
    terminados.set(id, { momento, motivo: String(datos.motivo ?? ''), firmadoPorId: c?.firmadoPorId, trabajo: c?.trabajo });
  }
  if (e.codigo === 'mercenarios.valorado') { const t = terminados.get(id); if (t) valorados.add(`${id}|${t.momento}`); }
  if (e.codigo === 'mercenarios.contratado') terminados.delete(id);
}

const horasDeValoracion = (): number => bloqueDeDatos<{ valoracionHoras?: number }>('MERCENARIOS_CONTRATO')?.valoracionHoras ?? 72;

/** Los contratos acabados que aún puedes valorar: los de tu Facción (`personal` falso) o los de tu Séquito, que valora su comandante (§3.4). */
export function porValorar(p: ProyeccionJugador, personal: boolean): [string, Terminado][] {
  const f = p.facciones.find((x) => x.id === p.faccionId);
  const horas = horasDeValoracion();
  return [...terminados.entries()].filter(([id, t]) => p.instante - t.momento < horas * 3_600_000 && !valorados.has(`${id}|${t.momento}`)
    && (t.trabajo === 'servicio_personal') === personal && (personal || f?.reyId === p.heroeId || !t.firmadoPorId || t.firmadoPorId === p.heroeId));
}
export const pendientesDeValorar = (p: ProyeccionJugador, personal: boolean): number => porValorar(p, personal).length;

/** Los botones de valorar, también los del Séquito. */
export function cablearValorar(raiz: HTMLElement, ejecutar: Ejecutar, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-valorar]').forEach((b) => b.addEventListener('click', async () => {
    if (await mandar({ ejecutar }, b, 'valorarMercenario', { mercenarioId: b.dataset.mercValorar, buena: b.dataset.buena === 'si' })) { valorados.add(`${b.dataset.mercValorar}|${b.dataset.momento}`); repintar(); }
  }));
}

export const vencePronto = (p: ProyeccionJugador, c: ContratoMercenario): boolean =>
  c.venceEn !== undefined && !!c.plazoDias && c.venceEn - p.instante < c.plazoDias * 86_400_000 * 0.2;

/** Lo que pide atención en la ventana de la plaza (contratos a punto de vencer y valoraciones pendientes): la cifra de su botón. */
export function mercenariosQuePidenAtencion(p: ProyeccionJugador, a: Asentamiento): number {
  return contratosASueldo(a).filter((c) => vencePronto(p, c)).length + porValorar(p, false).length;
}

/** Los contratados de la plaza `a`: ni los de un Séquito ni los que van «Contigo», salvo los cedidos, que siguen siendo de la Facción. Se recuerdan para saber a quién valorar cuando acaben. */
export function contratosASueldo(a: Asentamiento): ContratoMercenario[] {
  const suyos = (a.contratos ?? []).filter((c) => c.comandanteId || !estaContigo(c));
  for (const c of suyos) vistos.set(c.mercenarioId, c);
  return suyos;
}

/** Qué hace un mercenario de la plaza `a`: a quién está cedido, su orden o, sin ella, si espera en la plaza o vuelve a ella. */
export function actividadDeMercenario(p: ProyeccionJugador, a: Asentamiento, c: ContratoMercenario): string {
  const o = c.orden, x = o?.objetivo;
  if (c.comandanteId) return `Cedido a ${nombreDeHeroe(p, c.comandanteId)}`;
  if (!o) return c.ubicacion && !(c.ubicacion.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id) ? `Vuelve a ${a.nombre ?? 'la ciudad'}` : 'Esperando órdenes';
  if (o.tipo === 'atacar') return 'Ataca a los bandidos';
  if (o.tipo === 'unirse') {
    const lider = x?.campo === 'convocatoriaId' ? p.convocatorias?.find((y) => y.id === x.id)?.liderId : x?.campo === 'ejercitoId' ? p.ejercitos.find((y) => y.id === x.id)?.liderId : x?.id;
    return `En el ejército de ${lider ? nombreDeHeroe(p, lider) : '—'}`;
  }
  const que = textoDeObjetivo(p, x), articulo = /^Pueblo/.test(que) ? 'el ' : /^(Aldea|Avanzada|Caravana)/.test(que) ? 'la ' : x?.campo === 'caravanaId' ? 'la caravana ' : '';
  return `${x?.campo === 'caravanaId' ? 'Escolta' : 'Guarda'} ${articulo}${articulo && !articulo.startsWith('la car') ? que.charAt(0).toLowerCase() + que.slice(1) : que}`;
}

// ── los hechos ──

/** « por 12 de oro» o, si se pagó con monedas (tanda 69: el hecho lleva `oro` en milésimas y `monedas`, uno de los dos a 0), « por 1200 monedas». */
function pagado(d: Record<string, unknown>): string {
  const monedas = Number(d.monedas ?? 0), oroPagado = Number(d.oro ?? 0) / 1000;
  return monedas > 0 ? ` por ${monedas.toLocaleString('es-ES')} monedas` : oroPagado > 0 ? ` por ${oro(oroPagado)} de oro` : '';
}

const LO_FIJADO: Record<string, string> = { arma: 'el arma', casco: 'el casco', torso: 'el torso', guantes: 'los guantes', pantalones: 'los pantalones', botas: 'las botas', montura: 'la montura', loadout: 'el loadout' };

/** El texto de un hecho `mercenarios.*` o `sequito.repuesto` (los ids de héroe llegan como números). */
export function textoDeHechoMercenario(codigo: string, d: Record<string, unknown>, p: ProyeccionJugador | null): string | null {
  const quien = d.mercenario === undefined ? 'Un mercenario' : p ? nombreDeHeroe(p, `heroe-${String(d.mercenario)}`) : `heroe-${String(d.mercenario)}`;
  const tipo = TIPOS_ORDEN[Number(d.tipo ?? -1)];
  const orden = tipo ? `«${ORDEN[tipo]}»` : '';
  switch (codigo) {
    case 'mercenarios.contratado': return d.comandante !== undefined ? `${quien} entra en tu Séquito${pagado(d)}.` : `${quien} entra a sueldo de tu Facción${pagado(d)}.`;
    case 'mercenarios.prorrogado': return `Se prorroga el contrato de ${quien}${pagado(d)}.`;
    case 'mercenarios.terminado': return `Acaba el contrato de ${quien}: ${FIN[String(d.motivo ?? '')] ?? String(d.motivo ?? 'terminado')}. Puedes valorarlo en ${d.comandante !== undefined ? 'Base › Séquito' : 'el botón «Mercenarios» de su plaza'}.`;
    case 'mercenarios.valorado': return `${quien} recibe su valoración.`;
    case 'mercenarios.ordenado': return `${quien} recibe la orden ${orden}.`;
    case 'mercenarios.orden_cumplida': return `${quien} cumple la orden ${orden}.`;
    case 'mercenarios.orden_terminada': return `${quien} deja la orden ${orden} y queda libre.`;
    case 'mercenarios.orden_caducada': {
      const motivo: Record<string, string> = { plazo: 'venció el plazo', objetivo: 'el objetivo ya no vale', paz: 'llegó la paz', salida: 'salió de lo que acompañaba' };
      return `Caduca la orden ${orden} de ${quien}: ${motivo[String(d.motivo ?? '')] ?? String(d.motivo ?? '')}. Vuelve a su estado inicial.`;
    }
    case 'sequito.repuesto': {
      const soldados = ((d.escuadras ?? []) as [string, number][]).reduce((n, [, k]) => n + k, 0);
      return `Repones la tropa de ${quien}: +${soldados.toLocaleString('es-ES')} soldados por 💰 ${Number(d.monedas ?? 0).toLocaleString('es-ES')} monedas.`;
    }
    case 'mercenarios.mudado': return `${quien} se muda a otra plaza.`;
    case 'mercenarios.mando_xp': return `Ganas ${String(d.xp ?? 0)} de Mando con tu Séquito (llevas ${Number(d.total ?? 0).toLocaleString('es-ES')}).`;
    case 'mercenarios.mando_nivel': return `Subes a Mando ${String(d.nivel ?? '')}: tu Séquito tiene ${String(d.plazas ?? '')} plaza${Number(d.plazas) === 1 ? '' : 's'}.`;
    case 'mercenarios.aviso_vencimiento': return `El contrato de ${quien} vence en ${String(d.horas ?? '')} h: renuévalo en Base › Séquito.`;
    case 'mercenarios.fijado': return d.fijado ? `Fijas ${LO_FIJADO[String(d.que)] ?? 'algo'} de ${quien}${d.prestada ? ' con una pieza prestada' : ''}.` : `Sueltas ${LO_FIJADO[String(d.que)] ?? 'algo'} de ${quien}: vuelve a elegirlo él.`;
    case 'mercenarios.prestamo_devuelto': return `Vuelve lo que prestaste a ${quien} (${String(d.hueco ?? '')}): ${d.destino === 'almacen' ? 'a tu almacén de objetos' : d.destino === 'mochila' ? 'a tu mochila' : 'no cabía y se perdió'}.`;
    case 'mercenarios.cesion_propuesta': return p && `heroe-${String(d.comandante)}` === p.heroeId ? `Te proponen ceder a ${quien} a tu Séquito: contesta en Base › Séquito.` : `Proponen ceder a ${quien} al Séquito de ${p ? nombreDeHeroe(p, `heroe-${String(d.comandante)}`) : 'un ciudadano'}.`;
    case 'mercenarios.cesion_respondida': return `${p ? nombreDeHeroe(p, `heroe-${String(d.comandante)}`) : 'Alguien'} ${d.acepta ? 'acepta' : 'rechaza'} la cesión de ${quien}${d.reservada ? ': llega al acabar su batalla' : ''}.`;
    case 'mercenarios.cesion_caducada': return `Caduca la cesión de ${quien}: sigue en la Facción.`;
    case 'mercenarios.cedido': return `${quien} pasa al Séquito de ${p ? nombreDeHeroe(p, `heroe-${String(d.comandante)}`) : 'un ciudadano'}.`;
    case 'mercenarios.entra_en_caravana': return `${quien} entra en una caravana con su columna.`;
    case 'mercenarios.sale_de_caravana': return d.enLaPlaza ? `${quien} sale de la caravana, en la plaza.` : `${quien} sale de la caravana, en el mapa.`;
    case 'mercenarios.cesion_acabada': return `${quien} vuelve al pool de la Facción.`;
    default: return null;
  }
}
