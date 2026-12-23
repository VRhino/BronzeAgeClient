// Mercenarios por contrato (motor 7aa44b9, Mercenarios_Por_Contrato; entrada 48). El motor crea a los mercenarios y los ofrece en el TABLÓN de su campamento; un cargo
// de una Facción humana va allí en persona, con el oro en el carro, y lo contrata por 1, 3 o 7 días, como permanente o para su Séquito, sin elegir objetivo.
// Mientras dura, es ciudadano con MARCA de esa Facción: sin orden está disponible en su plaza y obedece las órdenes (guardar, atacar bandidos, unirse) de quien le alcance.
//
// La interfaz es la de un juego de estrategia (Víctor, 2026-11-01): tarjetas con insignia de rango y medallas, el precio de cada plazo como fichas que se
// eligen, el trabajo con su icono, y en cada carta lo que hace y «Terminar». El cliente adelanta lo que el motor
// va a decir (quién firma, qué orden cabe en cada contrato, si llega el oro) para no dejar pulsar lo que se va a rechazar; quien decide sigue siendo el motor.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, CampamentoMercenarios, Convocatoria, ContratoMercenario, EventoDominio, FichaMercenario, ObjetivoMercenario, OfertaMercenario, Point, SlotEquipo } from '../tiposDominio';
import { dibujoA } from '../dibujos/dibujos';
import { agarre } from './agarre';
import { insigniaDeRango } from './juegoVisual';
import { ayuda } from './ayuda';
import { fuentesDeContrato, type FuenteDeContrato, type PagarContratoCon } from './columnaQuePaga';
import { confirmar } from './dialogo';
import { htmlEleccion } from './eleccion';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { iconoMini } from './iconosTropa';
import { tropaConColor } from './tropaConColor';
import { cablearLoQueDecides, htmlLoQueDecides } from './mercenarioDecide';
import { tieneQueDecidir } from './mercenarioDecideReglas';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { fichaDeObjeto, nombreDeClase } from './clasesHeroe';
import { HUECOS, ICONO_HUECO, htmlFichaDePieza, iconoDeObjeto, nombreDeObjeto, rarezaDeObjeto } from './objetosHeroe';
import { estaContigo, plazasLibres } from './sequitoReglas';
import { escapar, letrero } from './piezas';
import { atributoTip, registrarTip } from './tipFicha';
import { mandar } from './ventanaPlaza';

type Escapar = (s: string) => string;

// ── catálogo de textos e iconos ──

export const RANGO_MERCENARIO: Record<string, string> = { a_sueldo: 'A sueldo', lanza: 'Lanza', capitan: 'Capitán', veterano: 'Veterano', senor_de_la_guerra: 'Señor de la guerra' };
const RANGO_POR_NUMERO = ['', 'a_sueldo', 'lanza', 'capitan', 'veterano', 'senor_de_la_guerra'];
const MEDALLA: Record<string, { nombre: string; icono: string; como: string }> = {
  palabra_cumplida: { nombre: 'Palabra cumplida', icono: '✋', como: 'contratos acabados por plazo' },
  cazador_de_bandidos: { nombre: 'Cazador de bandidos', icono: '🏹', como: 'campamentos de bandidos vencidos' },
  muralla: { nombre: 'Muralla', icono: '🧱', como: 'defensas ganadas de lo que guardaba' },
  buen_camino: { nombre: 'Buen camino', icono: '🐂', como: 'caravanas escoltadas hasta su destino' },
  asaltante: { nombre: 'Asaltante', icono: '🔥', como: 'asaltos ganados a pueblos, avanzadas o plazas' },
  campana: { nombre: 'Campaña', icono: '⚑', como: 'campañas acabadas dentro del ejército' },
  bien_valorado: { nombre: 'Bien valorado', icono: '👍', como: 'valoraciones buenas' },
  leal: { nombre: 'Leal', icono: '⚓', como: 'días seguidos como permanente' },
};
const GRADO = ['', 'bronce', 'plata', 'oro'];
const TRABAJO: Record<string, { nombre: string; icono: string; texto: string }> = {
  temporal: { nombre: 'Temporal', icono: '⏳', texto: 'De 1, 3 o 7 días. Queda disponible en la plaza: defiende si la atacan y se le da una orden desde su sitio.' },
  servicio_personal: { nombre: 'Para mí', icono: '⛑', texto: 'Entra en tu Séquito: va contigo y solo le mandas tú. De 1, 3 o 7 días, y lo pagas tú.' },
  permanente: { nombre: 'Permanente', icono: '🏛', texto: 'Hasta que lo despidas. Reside en la plaza que elijas y queda disponible en ella. Solo lo firman el Rey o el Embajador.' },
};
export const ORDEN: Record<string, { nombre: string; icono: string; texto: string }> = {
  guardar: { nombre: 'Guardar', icono: '🛡', texto: 'Guarnece, escolta y defiende lo que guarda. Sin plazo.' },
  atacar: { nombre: 'Atacar', icono: '⚔', texto: 'Un solo ataque contra un campamento de bandidos. Caduca a las 24 h si no ataca.' },
  unirse: { nombre: 'Unirse', icono: '⚑', texto: 'Se une a ese ejército o convocatoria, y a ningún otro.' },
};
const CARGO: Record<string, string> = { rey: 'Rey', embajador: 'Embajador', general: 'General', gobernador: 'Gobernador', maestroCaravanas: 'Maestro de Caravanas' };
const FIN: Record<string, string> = { plazo: 'se cumplió el plazo', despido: 'despedido', plaza_perdida: 'se perdió la plaza que lo firmó', sin_ciudadanos: 'no quedan ciudadanos sin marca', faccion_perdida: 'dejó de ser ciudadano' };
// Los tipos de orden como los numera el motor (`tipo_orden_a_u8`; el 1 era `ir_a`, ya quitado).
const TIPOS_ORDEN: Record<number, string> = { 0: 'guardar', 2: 'atacar', 3: 'unirse' };
/** Qué órdenes admite cada trabajo (`TRABAJOS_MERCENARIOS.admite`); `atacar`, solo a unos bandidos. */
const ADMITE: Record<string, string[]> = { temporal: ['guardar', 'unirse', 'atacar'], permanente: ['guardar', 'unirse', 'atacar'], servicio_personal: ['guardar', 'unirse'] };
const PLAZOS = [1, 3, 7];

const oro = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const nombreTropa = (id: string): string => id.replace(/_/g, ' ');
const dias = (d: number): string => `${d} día${d === 1 ? '' : 's'}`;

// ── insignias y ficha (la del rango, `insigniaDeRango`, está en juegoVisual.ts: la usa también la tira del grupo) ──

function medallaHtml(m: FichaMercenario['medallas'][number], e: Escapar, entera: boolean): string {
  const x = MEDALLA[m.id] ?? { nombre: m.id, icono: '★', como: '' };
  const titulo = `${x.nombre}${m.grado ? ` (${GRADO[m.grado]})` : ''}${entera ? `: ${m.cuenta} ${x.como}${m.siguienteUmbral !== undefined ? `; el grado siguiente, a ${m.siguienteUmbral}` : ''}` : ''}`;
  return `<span class="merc-medalla merc-grado-${m.grado}" title="${e(titulo)}">${x.icono}${entera && m.siguienteUmbral !== undefined ? `<small>${m.cuenta}/${m.siguienteUmbral}</small>` : ''}</span>`;
}

/** Las medallas de un mercenario, en barro: de más metal cuanto mejor es su grado. */
export function medallasDe(f: FichaMercenario): string {
  const suyas = f.medallas.filter((m) => m.grado > 0);
  return suyas.length ? `<div class="bp-aq">${suyas.map((m) => `<span${letrero(MEDALLA[m.id]?.nombre ?? m.id, [`De ${GRADO[m.grado]}`])} tabindex="0">${dibujoA(`ob-medalla_tropa_${['muy_pequena', 'pequena', 'mediana', 'grande'][m.grado]}`, 34)}<small>${escapar(MEDALLA[m.id]?.nombre ?? m.id)}</small></span>`).join('')}</div>` : '';
}

/** Cómo sube el renombre, con las cifras del bloque `MERCENARIOS_CONTRATO` (Mercenarios_Por_Contrato §8.2-§8.3); sin el bloque, nada. */
function ayudaRenombre(): string {
  const b = bloqueDeDatos<{ plazos: { dias: number; renombre: number }[]; renombre: { atacar: { bandidosPorNivel: number }; defensaGanada: number; escoltaLlegada: number; gradoMedalla: number[] }; rangos: { id: string; renombre: number }[] }>('MERCENARIOS_CONTRATO');
  if (!b) return '';
  const n = (x: number): string => x.toLocaleString('es-ES');
  const r = b.renombre;
  return ayuda('merc:renombre', `El renombre solo se gana bajo contrato. Acabar un contrato temporal sin despido: ${b.plazos.map((x) => `+${x.renombre} (${dias(x.dias)})`).join(', ')}. Vencer bandidos con «Atacar»: +${r.atacar.bandidosPorNivel} por nivel del campamento. Defender lo que guarda: +${r.defensaGanada}. Escolta que llega a su destino: +${r.escoltaLlegada}. Cada grado nuevo de una medalla: ${r.gradoMedalla.map((x) => `+${x}`).join(', ')}. Si lo despiden, pierde lo ganado en ese contrato.<br>Rangos: ${b.rangos.filter((x) => x.renombre > 0).map((x) => `${RANGO_MERCENARIO[x.id] ?? x.id} ${n(x.renombre)}`).join(', ')}. Cada rango nuevo da un premio de tropa.`, 'Cómo sube el renombre');
}

/** El renombre que pide el siguiente rango: el de la ficha completa o, si llega reducida (sin `renombreSiguienteRango`), el del bloque `MERCENARIOS_CONTRATO`; `undefined` en el último rango o sin el bloque. */
export function renombreDelSiguienteRango(f: FichaMercenario): number | undefined {
  return f.renombreSiguienteRango ?? bloqueDeDatos<{ rangos: { id: string; renombre: number }[] }>('MERCENARIOS_CONTRATO')?.rangos.find((x) => x.id === RANGO_POR_NUMERO[f.rango + 1])?.renombre;
}

/** La ficha de un mercenario. `entera`: con la cuenta de cada medalla y el historial (la propia y la del tablón); si no, la reducida del héroe público. */
export function htmlFichaMercenario(f: FichaMercenario, e: Escapar, entera = true, conRango = true): string {
  const siguiente = renombreDelSiguienteRango(f);
  const proximo = e(RANGO_MERCENARIO[RANGO_POR_NUMERO[f.rango + 1] ?? ''] ?? 'el siguiente rango');
  const medallas = f.medallas.filter((m) => m.grado > 0 || (entera && m.cuenta > 0));
  const h = f.historial;
  const cumplidos = h && h.firmados > 0 ? Math.round((h.terminados / h.firmados) * 100) : undefined;
  return `<div class="merc-ficha">
    ${conRango ? `<div class="merc-rango">${insigniaDeRango(f.rango)}<div><strong>${e(RANGO_MERCENARIO[f.rangoId] ?? f.rangoId)}</strong><small>${f.renombre}${siguiente ? ` / ${siguiente}` : ''} de renombre${ayudaRenombre()}</small></div></div>` : `<div class="seq-fila"><span class="seq-ico">★</span><span>${siguiente ? `Renombre ${f.renombre} / ${siguiente} para ${proximo}` : `Renombre ${f.renombre}${RANGO_POR_NUMERO[f.rango + 1] ? '' : ' · rango máximo'}`}</span>${ayudaRenombre()}${siguiente ? `<div class="seq-barra"><i style="width:${Math.min(100, (f.renombre / siguiente) * 100).toFixed(1)}%"></i></div>` : ''}</div>`}
    ${conRango && siguiente ? `<div class="faccion-xp-barra merc-renombre" title="${f.renombre} de ${siguiente} para el rango siguiente"><span style="width:${Math.min(100, (f.renombre / siguiente) * 100).toFixed(1)}%"></span></div>` : ''}
    ${medallas.length ? `<div class="merc-medallas">${medallas.map((m) => medallaHtml(m, e, entera)).join('')}</div>` : ''}
    ${entera && h ? `<div class="merc-historial" title="Contratos firmados, cumplidos, despidos y valoraciones buenas y malas"><span>📜 ${h.firmados}</span><span>✓ ${h.terminados}</span><span>✗ ${h.despidos}</span><span>👍 ${h.buenas}</span><span>👎 ${h.malas}</span>${cumplidos !== undefined ? `<span class="merc-fiable">${cumplidos} % cumplidos</span>` : ''}</div>` : ''}
  </div>`;
}

/** El héroe público mercenario en una ficha del mapa: insignia, marca, rango y renombre, y sus medallas como iconos (la ficha reducida). */
export function htmlMercenarioPublico(contratado: string | undefined, f: FichaMercenario | undefined, e: Escapar): string {
  if (!contratado && !f) return '';
  const rango = f ? `${e(RANGO_MERCENARIO[f.rangoId] ?? f.rangoId)} · ${f.renombre} de renombre` : '';
  return `<div class="merc-publico">${f ? insigniaDeRango(f.rango, 22) : ''}<span><strong>${contratado ? `Mercenario ${e(contratado)}` : 'Mercenario sin contrato'}</strong><small>${rango}</small></span>${f ? `<span class="merc-medallas">${f.medallas.filter((m) => m.grado > 0).map((m) => medallaHtml(m, e, false)).join('')}</span>` : ''}</div>`;
}

/** La chapa de la marca para listas de ciudadanos. */
export const chapaDeMarca = (marca?: string): string =>
  marca ? `<span class="merc-marca merc-marca-${marca === 'permanente' ? 'perm' : 'temp'}" title="${marca === 'sequito' ? 'Mercenario del Séquito de un ciudadano: no es miembro' : `Mercenario con contrato ${marca}`}: no recibe cargos, trono ni mando">${marca === 'permanente' ? '🏛' : marca === 'sequito' ? '⛑' : '⚔'} ${marca === 'sequito' ? 'séquito' : marca}</span>` : '';

// ── el mundo visto para elegir ──

function nombreDePlaza(p: ProyeccionJugador, id: string): string {
  return p.asentamientos.find((x) => x.id === id)?.nombre || p.asentamientosAvistados.find((x) => x.id === id)?.nombre || p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre || id;
}

function posicionDePlaza(p: ProyeccionJugador, id: string): Point | undefined {
  return p.asentamientos.find((x) => x.id === id)?.posicion ?? p.asentamientosAvistados.find((x) => x.id === id)?.posicion ?? p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.posicion;
}

/** Dónde está el jugador: su columna, el lugar donde está dentro o el campamento. */
export function miPosicion(p: ProyeccionJugador): Point | undefined {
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
function posicionDeObjetivo(p: ProyeccionJugador, o?: ObjetivoMercenario): Point | undefined {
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
function textoDePuesto(p: ProyeccionJugador, puesto?: string): string {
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

interface Opcion { valor: string; etiqueta: string; detalle?: string; plaza?: string; posicion?: Point }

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
  const o = (campo: string, id: string, resto: Omit<Opcion, 'valor'>): Opcion => ({ valor: `${campo}:${id}`, ...resto });
  return {
    plazas: plazasDe(p, (f) => f === p.faccionId).map((x) => o('asentamientoId', x.id, { etiqueta: `🏰 ${x.nombre}`, plaza: x.id, posicion: x.posicion })),
    pueblos: (p.pueblos ?? []).filter((x) => x.propio).map((x) => o('puebloId', x.id, { etiqueta: `${x.tipo === 'aldeaAgricola' ? (x.cultivo === 'ganado' ? '🐄 Aldea' : '🌾 Aldea') : '⛏ Pueblo'} de ${nombreDePlaza(p, x.madreId)}`, plaza: x.madreId, posicion: x.posicion })),
    avanzadas: (p.avanzadas ?? []).filter((x) => x.propia && !x.enRuinas).map((x) => o('avanzadaId', x.id, { etiqueta: `🗼 Avanzada de ${nombreDePlaza(p, x.madreId)}`, plaza: x.madreId, posicion: x.posicion })),
    caravanas: p.caravanas.filter((x) => x.estado !== 'en_taller' && (!x.faccionId || x.faccionId === p.faccionId)).map((x) => o('caravanaId', x.id, { etiqueta: `🐂 ${textoDeObjetivo(p, { campo: 'caravanaId', id: x.id })}`, plaza: x.origenAsentamientoId, posicion: x.posicionActual })),
  };
}

/** Ordena por cercanía y pone la distancia como detalle del chip: en un mapa grande, lo primero que se mira es qué queda a mano. */
export function porCercania(p: ProyeccionJugador, lista: Opcion[]): Opcion[] {
  const yo = miPosicion(p);
  if (!yo) return lista;
  const d = (o: Opcion): number => (o.posicion ? Math.hypot(o.posicion.x - yo.x, o.posicion.y - yo.y) : Infinity);
  return [...lista].sort((a, b) => d(a) - d(b)).map((o) => (Number.isFinite(d(o)) ? { ...o, detalle: `a ${Math.round(d(o))} u` } : o));
}

// ── quién puede (§3.2 y §6.5): el cliente lo adelanta para no ofrecer lo que se va a rechazar ──

interface Puestos { rey: boolean; embajador: boolean; resideEnPlaza: boolean; local: (cargo: string, plaza?: string) => boolean; plazaDe: (cargo: string) => string | undefined }

function misPuestos(p: ProyeccionJugador): Puestos {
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
function puestoParaFirmar(p: ProyeccionJugador, yo: Puestos, trabajo: string): string | null {
  if (yo.rey && yo.resideEnPlaza) return 'Rey';
  if (yo.embajador && yo.resideEnPlaza) return 'Embajador';
  if (trabajo === 'permanente') return null;
  const cargo = ['general', 'gobernador', 'maestroCaravanas'].find((c) => yo.plazaDe(c));
  return cargo ? `${CARGO[cargo]} de ${nombreDePlaza(p, yo.plazaDe(cargo)!)}` : null;
}

/** ¿Puede el jugador despedir o prorrogar este contrato? El Rey, el Embajador y los cargos de la plaza de la que cuelga (`gestiona` del motor). */
function puedeGestionar(yo: Puestos, c: ContratoMercenario): boolean {
  return yo.rey || yo.embajador || ['general', 'gobernador', 'maestroCaravanas'].some((cargo) => yo.local(cargo, c.asentamientoId));
}

/** Las órdenes que el jugador puede dar a ese contrato: las que admite su trabajo (§6.4) y le deja dar su cargo (§6.5). El Maestro de Caravanas solo manda `guardar` sobre una caravana (`caravana`). */
function ordenesPosibles(yo: Puestos, c: ContratoMercenario, caravana = false): Set<string> {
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
function puedeTerminar(yo: Puestos, c: ContratoMercenario): boolean {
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
export function insigniaConNivel(p: ProyeccionJugador, heroeId: string): string {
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

/** Objetivos, lugares y héroes como chips en una fila con desplazamiento (el input oculto lleva `atributos`); sin opciones, `vacio`. */
export const htmlSelect = (atributos: string, opciones: Opcion[], e: Escapar, vacio = 'Ninguno a la vista'): string =>
  opciones.length ? htmlEleccion(atributos, opciones, undefined, e, 'fila') : `<input type="hidden" ${atributos} value="" />${vacio ? `<small class="asent-lado-nota">${e(vacio)}</small>` : ''}`;

/** `campo:id` → `{ campo: id }`, la forma del `oneof` que traduce `ordenes.ts`. */
export function objetivoDe(valor: string | undefined): Record<string, string> | null {
  if (!valor) return null;
  const i = valor.indexOf(':');
  return i > 0 ? { [valor.slice(0, i)]: valor.slice(i + 1) } : null;
}

/** El botón 📍: cierra la ventana y centra el mapa ahí (lo cablea quien pinta la ventana con `[data-centrar-x]`). */
const botonCentrar = (pos: Point | undefined, titulo: string): string =>
  pos ? `<button class="merc-icono-btn" type="button" data-centrar-x="${pos.x}" data-centrar-y="${pos.y}" title="${titulo}">📍</button>` : '';

// ── el tablón del campamento ──

const SIN_PAGO = 'Se paga con tu almacén personal (si resides aquí), con el carro que llevas aquí o con tus monedas, y no tienes ninguno: llega con tu columna para contratar.';

/** Lo que el jugador eligió en cada oferta (trabajo y plazo): vive entre repintados. */
const eleccion = new Map<string, { trabajo: string; plazo: number }>();
let ordenTablon: 'renombre' | 'precio' = 'renombre';
/** Con qué eligió pagar (si puede elegir); sin elegir, lo que el motor usa por defecto (la primera de `fuentesDeContrato`). */
let pagarConElegido: PagarContratoCon | null = null;

/** Una cifra de tarifa: en oro, «48 🪙», o en monedas (tanda 69), «4800 💰». */
const cifraDe = (n: number, enMonedas: boolean): string => (enMonedas ? `${n.toLocaleString('es-ES')} 💰` : `${oro(n)} 🪙`);
/** Lo que falta para pagar, para leerse tras «Te faltan». */
const faltaDe = (n: number, f: FuenteDeContrato | undefined): string => (f?.enMonedas ? `${n.toLocaleString('es-ES')} monedas` : `${oro(n)} de oro${f ? ` en ${f.nombre}` : ''}`);

/** Desde la taberna de una plaza (tanda 69): el tablón de los campamentos de su región, pagado con el almacén de la plaza o con monedas. */
interface TablonDeRegion {
  /** La plaza desde cuya taberna se contrata: las distancias a cada campamento se miden desde ella. */
  plaza: { posicion: Point };
  fuentes: FuenteDeContrato[];
}

const SIN_PLAZA = 'Para firmar como Rey o Embajador tienes que residir en una plaza de tu Facción: el contrato cuelga de ella.';
const SIN_PAGO_REGION = 'Desde la taberna se paga con el oro del almacén de la plaza (firma el Rey, el Embajador o el Gobernador) o con tus monedas, y no tienes ninguna de las dos cosas.';

/** De qué campamento de la región viene una oferta, a qué distancia de la plaza y el 📍 para verlo. */
function htmlCampamentoDeOferta(p: ProyeccionJugador, o: OfertaMercenario, region: TablonDeRegion): string {
  const pos = p.campamentosMercenarios.find((c) => c.id === o.campamentoId)?.posicion;
  const lejos = pos ? ` · a ${Math.round(Math.hypot(pos.x - region.plaza.posicion.x, pos.y - region.plaza.posicion.y))} u` : '';
  return `<div class="merc-campamento"><span>⛺ De un campamento de la región${lejos}</span>${botonCentrar(pos, 'Ver su campamento en el mapa')}</div>`;
}

const escTip: Escapar = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
// `data-tip="objeto:<id>"`: la ficha de la pieza (la de la pestaña Equipo) al pasar por encima de un hueco del tablón.
registrarTip('objeto', (id) => htmlFichaDePieza({ itemDefinitionId: id }, escTip));

/** Lo que lleva puesto un ofrecido: los siete huecos de la pestaña Equipo del héroe, en pequeño; cada pieza, con su ficha en el tooltip. */
function htmlEquipoDeOferta(eq: Record<SlotEquipo, string | null>, e: Escapar): string {
  return `<div class="obj-huecos merc-equipo">${HUECOS.map(([hueco, nombre]) => {
    const x = eq[hueco];
    return x
      ? `<div class="obj-hueco ${rarezaDeObjeto(x)}"${atributoTip('objeto', x, e)}><i aria-hidden="true">${iconoDeObjeto(x)}</i><span>${nombre}</span><strong>${e(nombreDeObjeto(x))}</strong></div>`
      : `<div class="obj-hueco vacio"><i aria-hidden="true">${ICONO_HUECO[hueco]}</i><span>${nombre}</span><strong>Vacío</strong></div>`;
  }).join('')}</div>`;
}

function htmlOferta(p: ProyeccionJugador, o: OfertaMercenario, yo: Puestos, fuente: FuenteDeContrato | undefined, e: Escapar, region?: TablonDeRegion): string {
  // Lo que hay en lo que paga y en qué se cobra (abajo, cuando se sabe el trabajo): con monedas, la tarifa en monedas (tanda 69).
  const id = e(o.heroeId);
  const herido = o.heridoHasta !== undefined && o.heridoHasta > p.instante;
  const publico = p.heroesVisibles.find((h) => h.heroeId === o.heroeId);
  const tropa = o.tropa.length
    ? `<div class="merc-tropa">${o.tropa.map((s) => `<span title="${e(nombreTropa(s.tropaId))}, nivel ${s.nivel}">${iconoMini(s.tropaId)}${s.cantidad}</span>`).join('')}</div>`
    : '<small class="asent-lado-nota">Sin tropa propia</small>';
  // El temporal lo firma quien tenga un puesto que alcance; el permanente, solo el Rey o el Embajador, y elige la plaza donde residirá.
  const alcanzables: Record<string, Opcion[]> = {
    temporal: puestoParaFirmar(p, yo, 'temporal') ? [{ valor: 'faccion', etiqueta: 'Tu Facción' }] : [],
    permanente: puestoParaFirmar(p, yo, 'permanente') ? porCercania(p, objetivosPropios(p).plazas) : [],
  };
  // «Para mí» (entrada 82): cualquier jugador, con Facción o sin ella, si le queda plaza en el Séquito; el primero de la fila. El almacén o el fondo de la plaza
  // no pagan un Séquito (§3.4): pagando con ellos no se ofrece (Víctor, 2026-12-11).
  const pagaLaPlaza = fuente?.pagarCon === 'almacenPlaza' || fuente?.pagarCon === 'fondoPlaza';
  const sequitoLibre = plazasLibres(p.heroe) > 0;
  alcanzables['servicio_personal'] = sequitoLibre && !pagaLaPlaza ? [{ valor: 'sequito', etiqueta: 'Tú' }] : [];
  // Solo se muestra lo que se puede hacer (regla de Víctor): los contratos que alguno de tus puestos alcanza. Herido o sin ninguno, ni
  // contratos ni botón: la línea de abajo dice por qué. Si lo elegido ya no se puede, vale el primero que sí.
  const disponibles = ['servicio_personal', 'temporal', 'permanente'].filter((t) => alcanzables[t]!.length);
  const el = eleccion.get(o.heroeId) ?? { trabajo: disponibles[0] ?? 'temporal', plazo: 3 };
  const trabajo = disponibles.includes(el.trabajo) ? el.trabajo : disponibles[0] ?? el.trabajo;
  const puede = !herido && disponibles.length > 0;
  const personal = trabajo === 'servicio_personal';
  const carro = fuente?.saldo ?? 0, enMonedas = fuente?.enMonedas ?? false;
  // Con el vale la firma sale gratis, pero solo la de sus días: ni otro plazo ni el permanente.
  const conVale = fuente?.vale !== undefined;
  const precio = (plazo?: number) => { const t = o.tarifas.find((x) => x.plazoDias === plazo); return conVale ? (plazo === fuente!.vale ? 0 : undefined) : t && (enMonedas ? t.monedas : t.oro); };
  // «Permanente» solo a quien puede firmarlo (Rey o Embajador que reside en una plaza).
  const fichas = [...PLAZOS.map((d) => ({ valor: String(d), texto: dias(d), oro: precio(d) })), ...(disponibles.includes('permanente') ? [{ valor: 'perm', texto: 'Permanente', oro: precio(undefined) }] : [])]
    .map((f) => {
      const elegida = puede && (conVale ? f.valor === String(fuente!.vale) : trabajo === 'permanente' ? f.valor === 'perm' : f.valor === String(el.plazo));
      const falta = f.oro !== undefined && f.oro > carro;
      const cifra = `<span>${f.texto}</span><strong>${f.oro === undefined ? '—' : conVale ? 'gratis' : cifraDe(f.oro, enMonedas)}</strong>`;
      // El precio se ve siempre; se elige solo si ese plazo se puede firmar (el permanente, con su trabajo disponible).
      const elegible = puede && (conVale ? f.oro !== undefined : f.valor !== 'perm' ? disponibles.some((t) => t !== 'permanente') : disponibles.includes('permanente'));
      return elegible
        ? `<button type="button" class="merc-tarifa${elegida ? ' activo' : ''}${falta ? ' caro' : ''}" data-merc-tarifa="${f.valor}"${falta ? ` title="Te faltan ${e(faltaDe(f.oro! - carro, fuente))}"` : ''}>${cifra}</button>`
        : `<div class="merc-tarifa fija${falta ? ' caro' : ''}">${cifra}</div>`;
    }).join('');
  const trabajos = disponibles.map((t) =>
    `<button type="button" class="merc-trabajo${t === trabajo ? ' activo' : ''}" data-merc-trabajo="${t}" title="${e(TRABAJO[t]!.texto)}"><span>${TRABAJO[t]!.icono}</span>${TRABAJO[t]!.nombre}</button>`).join('');
  const residencia = disponibles.includes('permanente') ? `<label data-merc-para="permanente"${trabajo === 'permanente' ? '' : ' hidden'}><span>Residirá en</span>${htmlSelect('data-merc-objetivo="permanente"', alcanzables['permanente']!, e, '')}</label>` : '';
  const firma = personal ? null : puestoParaFirmar(p, yo, trabajo);
  const elegido = conVale ? precio(fuente!.vale) : trabajo === 'permanente' ? precio(undefined) : precio(el.plazo);
  const motivo = herido ? 'Está herido: espera a que sane.'
    : !puede ? (pagaLaPlaza && sequitoLibre ? 'El almacén de la plaza no paga tu Séquito: para contratar para ti, paga con tus monedas o con tu vale.' : p.faccionId === null ? 'Tu Séquito no tiene plaza libre: sin Facción solo se contrata para ti.' : (yo.rey || yo.embajador) && !yo.resideEnPlaza ? SIN_PLAZA : 'Tu Séquito está lleno y ninguno de tus cargos puede firmarle un contrato a tu Facción.')
      : !fuente ? (personal && region ? 'Desde la taberna, para ti se paga solo con tus monedas, y no tienes.' : region ? SIN_PAGO_REGION : SIN_PAGO)
        : conVale && trabajo === 'permanente' ? `Tu vale paga un contrato de ${fuente.vale} días, no un permanente.`
          : elegido !== undefined && elegido > carro ? `Te faltan ${faltaDe(elegido - carro, fuente)}.` : '';
  return `<article class="merc-oferta${herido ? ' herido' : ''}" data-merc-oferta="${id}">
    <header class="merc-oferta-cab">
      ${o.ficha ? insigniaDeRango(o.ficha.rango, 36) : ''}
      <div><strong>${e(nombreDeHeroe(p, o.heroeId))}</strong><small><span class="merc-rango-nombre">${o.ficha ? e(RANGO_MERCENARIO[o.ficha.rangoId] ?? o.ficha.rangoId) : ''}</span>${publico ? ` · ${e(nombreDeClase(publico.classDefinitionId))}` : ''}${o.nivel ? ` · nivel ${o.nivel}` : ''}${herido ? ` · <span class="merc-herido">herido ${textoEnTiempoReal(o.heridoHasta! - p.instante)}</span>` : ''}</small></div>
    </header>
    ${o.equipamiento ? htmlEquipoDeOferta(o.equipamiento, e) : ''}
    ${region ? htmlCampamentoDeOferta(p, o, region) : ''}
    ${o.ficha ? htmlFichaMercenario(o.ficha, e, true, false) : ''}
    ${tropa}
    <div class="merc-seccion">Plazo y precio</div>
    <div class="merc-tarifas">${fichas}</div>
    ${puede ? `<div class="merc-seccion">Contrato</div>
    <div class="merc-trabajos">${trabajos}</div>
    <div class="merc-contratar">${residencia}</div>
    <footer class="merc-oferta-pie">
      <small>${personal ? `Entra en tu Séquito: plaza ${(p.heroe.mando?.plazas ?? 1) - plazasLibres(p.heroe) + 1} de ${p.heroe.mando?.plazas ?? 1}` : firma ? `Firmarás como <strong>${e(firma)}</strong>` : ''}</small>
      <button class="btn-primary" type="button" data-merc-contratar="${id}" data-merc-trabajo-elegido="${trabajo}" data-merc-pagar-con="${fuente?.pagarCon ?? ''}"${conVale ? ` data-merc-plazo-vale="${fuente!.vale}"` : ''}${motivo ? ` disabled title="${e(motivo)}"` : ''}>Contratar${conVale ? ' · gratis con tu vale' : elegido !== undefined ? ` · ${cifraDe(elegido, enMonedas)}` : ''}</button>
    </footer>` : ''}
    ${motivo ? `<small class="merc-motivo">${e(motivo)}</small>` : puede && (yo.rey || yo.embajador) && !yo.resideEnPlaza ? `<small class="merc-motivo">${SIN_PLAZA}</small>` : ''}
  </article>`;
}

/** La subpestaña «Mercenarios» del campamento `c`: su tablón, con contratar. Con `region`, el de los campamentos de la región desde la taberna de
 * una plaza (tanda 69), con sus formas de pago. */
export function htmlTablonMercenarios(p: ProyeccionJugador, tablon: OfertaMercenario[] | undefined, e: Escapar, c?: Pick<CampamentoMercenarios, 'id' | 'residentesIds'>, region?: TablonDeRegion): string {
  const info = region
    ? ayuda('plaza:mercenarios-region', 'Los mercenarios que se ofrecen en los campamentos de la región de esta plaza: se contratan desde aquí, sin ir. Se paga con el oro del almacén de la plaza (firma el Rey, el Embajador o el Gobernador) o con tus monedas (firma el cargo que alcance el trabajo). Lo pagado no se devuelve nunca. Prorrogar sigue siendo en persona.')
    : ayuda('camp:mercenarios', 'Mercenarios que se ofrecen a sueldo. Firma el Rey, el Embajador o el cargo local que alcance (el de más rango), aquí en persona (dentro o con tu columna a la puerta). La tarifa se paga con tu almacén personal, si resides aquí, o con el carro que llevas: el de tu columna o, dentro de tu residencia, el que trajiste al entrar. También con tus monedas, a la tarifa en monedas (100 por cada oro). Lo pagado no se devuelve nunca. Mientras dura, el mercenario es ciudadano de tu Facción con marca, y sin orden queda disponible en su plaza, donde la defiende si la atacan: se le manda desde su sitio (guarnición, escolta, ejército) y desde el botón «Mercenarios» de la plaza.');
  // De dónde sale el pago (`pagar_con`, motor 2b2c2a58; las monedas, tanda 69): si hay más de uno, se elige como en el mercado del campamento.
  const fuentes = region ? region.fuentes : fuentesDeContrato(p, c);
  const fuente = fuentes.find((f) => f.pagarCon === pagarConElegido) ?? fuentes[0];
  const yo = misPuestos(p);
  const renombre = (o: OfertaMercenario) => o.ficha?.renombre ?? 0;
  const precio = (o: OfertaMercenario) => o.tarifas.find((t) => t.plazoDias === 1)?.oro ?? Infinity;
  const lista = [...(tablon ?? [])].sort((a, b) => (ordenTablon === 'renombre' ? renombre(b) - renombre(a) : precio(a) - precio(b)));
  const chip = (v: typeof ordenTablon, t: string) => `<button type="button" class="merc-chip${ordenTablon === v ? ' activo' : ''}" data-merc-ordenar-tablon="${v}">${t}</button>`;
  const conMayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
  const bolsa = !fuente
    ? `<span class="merc-bolsa merc-bolsa-sin" title="${e(region ? SIN_PAGO_REGION : SIN_PAGO)}">🪙 sin oro a mano</span>`
    : fuentes.length > 1
      ? `<div class="merc-bolsa merc-pagar"><span>Pagar con</span>${htmlEleccion('data-merc-pagar', fuentes.map((f) => ({ valor: f.pagarCon, etiqueta: conMayuscula(f.nombre), detalle: f.vale !== undefined ? `🎫 ×${f.saldo}` : f.enMonedas ? `💰 ${f.saldo.toLocaleString('es-ES')}` : `🪙 ${oro(f.saldo)}` })), fuente.pagarCon, e, 'chips', 'Pagar con')}</div>`
      : fuente.vale !== undefined
        ? `<span class="merc-bolsa" title="Paga entera la firma de un contrato de ${fuente.vale} días">🎫 ${e(fuente.nombre)}</span>`
      : fuente.enMonedas
        ? `<span class="merc-bolsa" title="Se paga con tus monedas, a la tarifa en monedas">💰 ${fuente.saldo.toLocaleString('es-ES')} monedas</span>`
        : `<span class="merc-bolsa" title="${e(`Se paga con el oro de ${fuente.nombre}`)}">🪙 ${oro(fuente.saldo)} en ${e(fuente.nombre)}</span>`;
  return `<div class="merc-tablon-cab"><strong class="heroe-sub">${region ? 'Mercenarios de la región' : 'Tablón de mercenarios'}${info}</strong>${bolsa}</div>
    ${lista.length > 1 ? `<div class="merc-orden-tablon">Ordenar por ${chip('renombre', 'renombre')}${chip('precio', 'precio')}</div>` : ''}
    ${lista.length ? `<div class="merc-ofertas">${lista.map((o) => htmlOferta(p, o, yo, fuente, e, region)).join('')}</div>` : `<p class="mapa-lista-vacia">${region ? 'Nadie se ofrece ahora en los campamentos de la región.' : 'Nadie se ofrece ahora en este campamento.'}</p>`}`;
}

export function cablearTablonMercenarios(raiz: HTMLElement, ejecutar: Ejecutar, error: (m: string) => void, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-ordenar-tablon]').forEach((b) => b.addEventListener('click', () => { ordenTablon = b.dataset.mercOrdenarTablon as typeof ordenTablon; repintar(); }));
  raiz.querySelector<HTMLSelectElement>('[data-merc-pagar]')?.addEventListener('change', (ev) => { pagarConElegido = (ev.target as HTMLSelectElement).value as PagarContratoCon; repintar(); });
  raiz.querySelectorAll<HTMLElement>('[data-merc-oferta]').forEach((caja) => {
    const id = caja.dataset.mercOferta!;
    const el = (): { trabajo: string; plazo: number } => eleccion.get(id) ?? { trabajo: caja.querySelector<HTMLElement>('[data-merc-contratar]')?.dataset.mercTrabajoElegido ?? 'temporal', plazo: 3 };
    caja.querySelectorAll<HTMLButtonElement>('[data-merc-trabajo]').forEach((b) => b.addEventListener('click', () => { eleccion.set(id, { ...el(), trabajo: b.dataset.mercTrabajo! }); repintar(); }));
    caja.querySelectorAll<HTMLButtonElement>('[data-merc-tarifa]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.mercTarifa!;
      // «Permanente» es a la vez plazo y trabajo; un plazo devuelve a uno temporal si se venía del permanente.
      eleccion.set(id, v === 'perm' ? { ...el(), trabajo: 'permanente' } : { trabajo: el().trabajo === 'permanente' ? (caja.querySelector<HTMLElement>('[data-merc-trabajo]:not([data-merc-trabajo="permanente"])')?.dataset.mercTrabajo ?? 'temporal') : el().trabajo, plazo: Number(v) });
      repintar();
    }));
    const boton = caja.querySelector<HTMLButtonElement>('[data-merc-contratar]');
    boton?.addEventListener('click', async () => {
      const plazo = Number(boton.dataset.mercPlazoVale) || el().plazo;
      const trabajo = boton.dataset.mercTrabajoElegido ?? el().trabajo;
      const residencia = trabajo === 'permanente' ? objetivoDe(caja.querySelector<HTMLSelectElement>('[data-merc-objetivo="permanente"]')?.value)?.asentamientoId : undefined;
      if (trabajo === 'permanente' && !residencia) { error('El permanente necesita una plaza de tu Facción donde residir.'); return; }
      boton.disabled = true;
      const pagarCon = boton.dataset.mercPagarCon || undefined;
      const m = await ejecutar('contratarMercenario', trabajo === 'permanente'
        ? { mercenarioId: id, trabajo, residenciaAsentamientoId: residencia, pagarCon }
        : { mercenarioId: id, trabajo, plazoDias: plazo, pagarCon });
      boton.disabled = false;
      error(m ?? '');
      if (!m) eleccion.delete(id);
    });
  });
}

// ── la ventana «Mercenarios» de la plaza ──

interface Terminado { momento: number; motivo: string; firmadoPorId?: string; trabajo?: string }
/** Los contratos que acabaron hace poco (hecho `mercenarios.terminado`), para valorarlos mientras dura `valoracionHoras`. */
const terminados = new Map<string, Terminado>();
/** Lo último que se vio de cada contrato: al acabar ya no viaja, y la valoración quiere saber quién lo firmó. */
const vistos = new Map<string, ContratoMercenario>();
/** Las valoraciones ya dadas (el motor rechaza la segunda). */
const valorados = new Set<string>();
// Lo elegido en la pestaña «Contratados» vive entre repintados: la búsqueda, el orden, el filtro y la fila de prórroga abierta bajo una carta (una a la vez).
let buscado = '';
let ordenarPor: 'duracion' | 'nombre' | 'nivel' = 'duracion';
let soloDisponibles = false;
let prorrogaAbierta: string | null = null;
/** Para buscar: en minúsculas y sin tildes. */
const normalizar = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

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

/** La lista de contratos acabados por valorar, con 👍 y 👎. */
function htmlValorar(p: ProyeccionJugador, e: Escapar): string {
  const pendientes = porValorar(p, false);
  return pendientes.length ? `<section class="merc-valorar"><strong class="heroe-sub">Contratos acabados: valóralos</strong>
      ${pendientes.map(([id, t]) => `<div class="merc-valorar-fila"><span><strong>${e(nombreDeHeroe(p, id))}</strong><small>${e(TRABAJO[t.trabajo ?? '']?.nombre ?? 'Contrato')} · ${e(FIN[t.motivo] ?? t.motivo)} · quedan ${textoEnTiempoReal(Math.max(0, t.momento + horasDeValoracion() * 3_600_000 - p.instante))}</small></span><button class="btn-secondary" type="button" data-merc-valorar="${e(id)}" data-buena="si" data-momento="${t.momento}" title="Suma la mitad del renombre que ganó con este contrato">👍 Buena</button><button class="btn-secondary" type="button" data-merc-valorar="${e(id)}" data-buena="no" data-momento="${t.momento}" title="Le quita el renombre que ganó con este contrato">👎 Mala</button></div>`).join('')}
    </section>` : '';
}

/** Los botones de valorar, también los del Séquito. */
export function cablearValorar(raiz: HTMLElement, ejecutar: Ejecutar, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-valorar]').forEach((b) => b.addEventListener('click', async () => {
    if (await mandar({ ejecutar }, b, 'valorarMercenario', { mercenarioId: b.dataset.mercValorar, buena: b.dataset.buena === 'si' })) { valorados.add(`${b.dataset.mercValorar}|${b.dataset.momento}`); repintar(); }
  }));
}

const vencePronto = (p: ProyeccionJugador, c: ContratoMercenario): boolean =>
  c.venceEn !== undefined && !!c.plazoDias && c.venceEn - p.instante < c.plazoDias * 86_400_000 * 0.2;

/** Lo que pide atención en la ventana de la plaza (contratos a punto de vencer y valoraciones pendientes): la cifra de su botón. */
export function mercenariosQuePidenAtencion(p: ProyeccionJugador, a: Asentamiento): number {
  return (a.contratos ?? []).filter((c) => !estaContigo(c) && vencePronto(p, c)).length + porValorar(p, false).length;
}

/** Dónde anda un mercenario: su columna (va en un ejército de la Facción) o su residencia. */
function dondeAnda(p: ProyeccionJugador, id: string, residencia?: string): { texto: string; posicion?: Point } {
  const columna = p.ejercitos.find((x) => x.participantes.some((y) => y.heroeId === id));
  if (columna) return { texto: columna.estado === 'marchando' ? 'en marcha' : columna.estado === 'regresando' ? 'regresando' : 'en el mapa', posicion: columna.posicionActual };
  if (residencia?.startsWith('as-')) return { texto: `en ${nombreDePlaza(p, residencia)}`, posicion: posicionDePlaza(p, residencia) };
  if (residencia?.startsWith('camp-')) return { texto: 'en su campamento', posicion: p.campamentosMercenarios.find((c) => c.id === residencia)?.posicion };
  return { texto: 'fuera de la vista' };
}

/** Su tropa a la vista: las escuadras que lleva en su columna y las que tiene en la guarnición de esta plaza. */
function htmlTropaDeContrato(p: ProyeccionJugador, a: Asentamiento, id: string, e: Escapar): string {
  const lleva = p.heroesVisibles.find((h) => h.heroeId === id)?.escuadrasQueLleva ?? [];
  const tropa = [...lleva, ...(a.guarnicion ?? []).filter((g) => g.heroeId === id).map((g) => ({ tropaId: g.tropaId, cantidad: g.cantidad, nivel: undefined }))];
  return tropa.length
    ? `<div class="merc-tropa">${tropa.map((s) => `<span title="${e(nombreTropa(s.tropaId))}${s.nivel ? `, nivel ${s.nivel}` : ''}">${tropaConColor(s.tropaId, { lado: 26 })}${s.cantidad}</span>`).join('')}</div>`
    : '<small class="asent-lado-nota">Su tropa está en su campamento</small>';
}

/** Qué hace un mercenario del pool de la plaza `a`: su orden, o, sin ella, «Disponible» en su plaza o «Volviendo a la plaza» si está fuera. */
export function actividadDeMercenario(p: ProyeccionJugador, a: Asentamiento, c: ContratoMercenario): string {
  const o = c.orden;
  if (!o) return c.ubicacion && !(c.ubicacion.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id) ? 'Volviendo a la plaza' : 'Disponible';
  const x = o.objetivo;
  if (o.tipo === 'atacar') return 'Atacando bandidos';
  if (o.tipo === 'unirse') {
    const lider = x?.campo === 'convocatoriaId' ? p.convocatorias?.find((y) => y.id === x.id)?.liderId : x?.campo === 'ejercitoId' ? p.ejercitos.find((y) => y.id === x.id)?.liderId : x?.id;
    return `En el ejército de ${lider ? nombreDeHeroe(p, lider) : '—'}`;
  }
  if (x?.campo === 'caravanaId') { const t = textoDeObjetivo(p, x); return `Escolta de ${t.startsWith('Caravana') ? `la c${t.slice(1)}` : `la caravana ${t}`}`; }
  const lugar = textoDeObjetivo(p, x);
  return `Guarnición ${x?.campo === 'asentamientoId' ? 'de' : 'del'} ${x?.campo === 'asentamientoId' ? lugar : lugar.charAt(0).toLowerCase() + lugar.slice(1)}`;
}

function htmlContrato(p: ProyeccionJugador, a: Asentamiento, c: ContratoMercenario, yo: Puestos, e: Escapar): string {
  const id = e(c.mercenarioId);
  const miembro = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.find((m) => m.heroeId === c.mercenarioId);
  const publico = p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId);
  const ficha = publico?.fichaMercenario;
  const clase = fichaDeObjeto(c.equipamiento?.arma?.itemDefinitionId ?? '')?.clase ?? publico?.classDefinitionId;
  const sub = [ficha ? RANGO_MERCENARIO[ficha.rangoId] ?? ficha.rangoId : '', clase ? nombreDeClase(clase) : '', publico?.nivel ? `nivel ${publico.nivel}` : ''].filter(Boolean).join(' · ');
  const texto = normalizar(nombreDeHeroe(p, c.mercenarioId));
  const permanente = c.trabajo === 'permanente';
  const retenido = c.retenidoHasta !== undefined && c.retenidoHasta > p.instante;
  const anda = dondeAnda(p, c.mercenarioId, miembro?.residenciaId);
  const total = (c.plazoDias ?? 0) * 86_400_000;
  const queda = c.venceEn !== undefined ? Math.max(0, c.venceEn - p.instante) : undefined;
  const pronto = vencePronto(p, c);
  const barra = queda !== undefined && total > 0
    ? `<div class="merc-plazo${pronto ? ' pronto' : ''}" title="Quedan ${textoEnTiempoReal(queda)} de ${dias(c.plazoDias!)}"><span style="width:${Math.min(100, (queda / total) * 100).toFixed(1)}%"></span></div>`
    : '';
  const o = c.orden;
  const actividad = actividadDeMercenario(p, a, c);
  const donde = o ? posicionDeObjetivo(p, o.objetivo) : anda.posicion;
  const orden = `<span class="merc-orden-icono">${o ? ORDEN[o.tipo]?.icono ?? '•' : '…'}</span><span><strong class="merc-actividad${esDisponible(c) ? ' libre' : ''}">${e(actividad)}</strong>${o ? `<small>${e([o.puesto ? `de ${textoDePuesto(p, o.puesto)}` : '', o.venceEn !== undefined ? `caduca en ${textoEnTiempoReal(Math.max(0, o.venceEn - p.instante))}` : '', o.tipo === 'unirse' && o.unido ? 'ya dentro' : ''].filter(Boolean).join(' · '))}</small>` : ''}</span>${botonCentrar(donde, o ? 'Ver el objetivo de la orden en el mapa' : 'Ver dónde anda en el mapa')}`;
  const gestiona = puedeGestionar(yo, c) && !c.finAplazado;
  const otrasPlazas = objetivosPropios(p).plazas.filter((x) => x.plaza !== c.asentamientoId);
  // «Terminar» si tiene orden y puedes quitársela; «Atacar bandidos» si está disponible y puedes mandarle atacar (abre el mapa para tocar el campamento).
  const botonesDeOrden = [
    puedeTerminar(yo, c) ? `<button class="btn-secondary" type="button" data-merc-terminar="${id}" title="Le quita la orden: queda disponible y vuelve a su plaza">Terminar</button>` : '',
    esDisponible(c) && ordenesPosibles(yo, c).has('atacar') ? `<button class="btn-secondary" type="button" data-merc-atacar-bandidos="${id}" title="${e(ORDEN['atacar']!.texto)}">⚔ Atacar bandidos</button>` : '',
  ].join('');
  // La prórroga se paga con oro (el carro o el almacén personal, como diga el motor) o, si tienes, con tus monedas (tanda 69).
  const misMonedas = p.heroe.monedas ?? 0;
  const pagoProrroga = misMonedas > 0
    ? htmlEleccion(`data-merc-prorroga-pago="${id}"`, [
      { valor: '', etiqueta: 'Con oro', icono: '🪙', titulo: 'Con el oro del carro o de tu almacén personal' },
      { valor: 'monedas', etiqueta: 'Con monedas', icono: '💰', detalle: `tienes ${misMonedas.toLocaleString('es-ES')}`, titulo: 'Con tus monedas, a la tarifa en monedas' },
    ], '', e, 'chips', 'Con qué pagas la prórroga')
    : '';
  const filaProrroga = prorrogaAbierta === c.mercenarioId
    ? `<div class="merc-ordenar-fila">${htmlEleccion(`data-merc-prorroga="${id}"`, PLAZOS.map((d) => ({ valor: String(d), etiqueta: `+${dias(d)}` })), undefined, e, 'chips', 'Días de prórroga')}${pagoProrroga}<button class="btn-primary" type="button" data-merc-prorrogar="${id}" title="En persona: en su campamento base, con el carro de tu columna o, si resides allí y estás dentro, con tu almacén personal; o con tu columna junto a la suya, con el carro de la columna. Con monedas, en cualquiera de esos sitios. Pagas la tarifa de hoy.">Prorrogar</button></div>`
    : '';
  return `<article class="merc-contrato${pronto ? ' pronto' : ''}${c.finAplazado ? ' acabado' : ''}" data-merc-texto="${e(texto)}"${texto.includes(normalizar(buscado)) ? '' : ' hidden'}>
    <div class="merc-contrato-cab">
      ${insigniaDeRango(ficha?.rango ?? 1, 30)}
      <span class="merc-nombre"><strong>${e(nombreDeHeroe(p, c.mercenarioId))}</strong><small>${e([sub, anda.texto].filter(Boolean).join(' · '))}</small></span>
      ${botonCentrar(anda.posicion, 'Ver dónde anda en el mapa')}
    </div>
    <div class="merc-linea"><span class="merc-linea-icono" title="${e(TRABAJO[c.trabajo]?.texto ?? '')}">${TRABAJO[c.trabajo]?.icono ?? '•'}</span><span><strong>${e(TRABAJO[c.trabajo]?.nombre ?? c.trabajo)}</strong>${permanente && c.asentamientoId ? ` reside en ${e(nombreDePlaza(p, c.asentamientoId))}` : ''}</span></div>
    ${permanente ? '' : `<div class="merc-tiempo"><span class="${pronto ? 'merc-aviso' : ''}">⏳ ${queda !== undefined ? `Quedan ${textoEnTiempoReal(queda)}${pronto ? ' · prorrógalo a tiempo' : ''}` : ''}</span>${barra}</div>`}
    <div class="merc-linea merc-orden-actual">${orden}</div>
    ${htmlTropaDeContrato(p, a, c.mercenarioId, e)}
    ${retenido ? `<small class="merc-motivo">Retenido: sigue en su puesto ${textoEnTiempoReal(c.retenidoHasta! - p.instante)} más.</small>` : ''}
    ${c.finAplazado ? `<small class="merc-motivo">Contrato acabado (${e(FIN[c.finAplazado] ?? c.finAplazado)}): sale al terminar su batalla.</small>` : ''}
    ${c.firmadoPorId === p.heroeId && !c.comandanteId && tieneQueDecidir(p, c.mercenarioId, c) ? `<div class="losa vp">${htmlLoQueDecides(p, c.mercenarioId, c)}</div>` : ''}
    <footer class="merc-acciones">
      <small class="merc-firma">✍ ${e(nombreDeHeroe(p, c.firmadoPorId))}, ${e(textoDePuesto(p, c.puestoFirma))}${c.renombre ? ` · +${c.renombre} de renombre al acabar` : ''}</small>
      <span class="merc-acciones-botones">
      ${botonesDeOrden}
      ${permanente || !gestiona ? '' : `<button class="btn-secondary${filaProrroga ? ' activo' : ''}" type="button" data-merc-prorrogar-abrir="${id}">Prorrogar</button>`}
      ${htmlCesion(p, c, yo, e)}
      ${permanente && !c.comandanteId && (yo.rey || yo.embajador) && !c.finAplazado && otrasPlazas.length ? `${htmlSelect(`data-merc-mudar-a="${id}"`, porCercania(p, otrasPlazas), e)}<button class="btn-secondary" type="button" data-merc-mudar="${id}" title="A distancia y sin espera">Mudar</button>` : ''}
      ${gestiona ? `<button class="btn-secondary merc-peligro" type="button" data-merc-despedir="${id}" title="A distancia. No se devuelve nada.">Despedir</button>` : ''}
      </span>
      ${filaProrroga}
    </footer>
  </article>`;
}

/** La cesión de un permanente (§6.7): a quién está cedido o propuesto, que lo ven todos los miembros; el Rey y el Embajador lo ceden o lo revocan. */
function htmlCesion(p: ProyeccionJugador, c: ContratoMercenario, yo: Puestos, e: Escapar): string {
  if (c.trabajo !== 'permanente') return '';
  const manda = (yo.rey || yo.embajador) && !c.finAplazado;
  const id = e(c.mercenarioId);
  if (c.comandanteId) {
    const chapa = `<span class="merc-chip activo" title="Solo le manda su comandante">⚑ Cedido a ${e(nombreDeHeroe(p, c.comandanteId))}</span>`;
    return c.devolucionAplazada ? `${chapa}<small class="asent-lado-nota">Vuelve al acabar su batalla</small>` : `${chapa}${manda ? `<button class="btn-secondary" type="button" data-merc-revocar="${id}" title="Vuelve al pool al momento, sin despido">Revocar</button>` : ''}`;
  }
  if (c.cesion) return `<span class="merc-chip" title="La propuesta dura 48 h">⚑ ${c.cesion.aceptada ? 'Aceptado' : 'Propuesto'} a ${e(nombreDeHeroe(p, c.cesion.comandanteId))}${!c.cesion.aceptada && c.cesion.venceEn !== undefined ? ` · ${textoEnTiempoReal(Math.max(0, c.cesion.venceEn - p.instante))}` : ''}</span>`;
  if (!manda) return '';
  // A un ciudadano sin marca (los bots los rechaza el motor: `mercenario.solo_jugadores`), también a ti.
  const miembros = (p.facciones.find((f) => f.id === p.faccionId)?.miembros ?? []).filter((m) => !m.marca).map((m) => ({ valor: m.heroeId, etiqueta: nombreDeHeroe(p, m.heroeId) }));
  return `${htmlSelect(`data-merc-ceder-a="${id}"`, miembros, e, 'Nadie')}<button class="btn-secondary" type="button" data-merc-ceder="${id}" title="Pasa a su Séquito si acepta en 48 h">Ceder</button>`;
}

/** Los contratos de la plaza para el orden elegido: por duración (el que vence antes primero, los permanentes al final), por nombre o por nivel (el más alto primero, sin nivel a la vista al final). */
function ordenarContratos(p: ProyeccionJugador, contratos: ContratoMercenario[]): ContratoMercenario[] {
  const nivel = (c: ContratoMercenario): number => p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId)?.nivel ?? -1;
  const nombre = (c: ContratoMercenario): string => nombreDeHeroe(p, c.mercenarioId);
  return [...contratos].sort(ordenarPor === 'nombre' ? (x, y) => nombre(x).localeCompare(nombre(y), 'es')
    : ordenarPor === 'nivel' ? (x, y) => nivel(y) - nivel(x)
    : (x, y) => (x.venceEn ?? Infinity) - (y.venceEn ?? Infinity));
}

/** La ventana «Mercenarios» de la plaza: arriba la búsqueda, el orden y el filtro; debajo, un contrato por carta con sus órdenes y acciones. */
export function htmlMercenariosPlaza(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const contratos = (a.contratos ?? []).filter((c) => !estaContigo(c));
  for (const c of contratos) vistos.set(c.mercenarioId, c);
  const yo = misPuestos(p);
  const info = ayuda('plaza:mercenarios', 'Los mercenarios a sueldo de esta plaza. Se contratan en la pestaña «Contratar» (con una Taberna activa) o en persona, en el tablón de un campamento de mercenarios. Sin orden está disponible: defiende su plaza si la atacan. Las órdenes se dan desde su sitio (la guarnición, la escolta de una caravana, «Salir al mundo» para un ejército) y aquí se quitan con «Terminar»; solo «Atacar bandidos» se da desde aquí. Las da y las quita quien le alcanza: el Rey y el Embajador a todos; el General y el Gobernador a los de su plaza, y el Maestro de Caravanas la escolta de una caravana.');
  const mostrados = ordenarContratos(p, soloDisponibles ? contratos.filter(esDisponible) : contratos);
  const herramientas = `<div class="merc-herramientas">
    <input class="form-input merc-buscar" type="search" placeholder="Buscar mercenario…" autocomplete="off" aria-label="Buscar mercenario por nombre" data-merc-buscar value="${e(buscado)}" />
    ${htmlEleccion('data-merc-ordenar-por', [{ valor: 'duracion', etiqueta: 'Duración', icono: '⏳', titulo: 'El contrato que vence antes, primero; los permanentes, al final' }, { valor: 'nombre', etiqueta: 'Nombre', icono: '🔤' }, { valor: 'nivel', etiqueta: 'Nivel', icono: '⭐', titulo: 'El de más nivel, primero' }], ordenarPor, e, 'chips', 'Ordenar por')}
    <button type="button" class="merc-chip${soloDisponibles ? ' activo' : ''}" data-merc-solo aria-pressed="${soloDisponibles}" title="Solo los que no tienen orden y con el contrato en vigor">Solo disponibles</button>
  </div>`;
  return `<section class="plaza-mercenarios">
    <div class="merc-tablon-cab"><h3>Mercenarios${info}</h3></div>
    ${htmlValorar(p, e)}
    ${contratos.length ? `${herramientas}<div class="merc-contratos">${mostrados.map((c) => htmlContrato(p, a, c, yo, e)).join('')}</div>
    <p class="mapa-lista-vacia" data-merc-sin-coincidencias${mostrados.length === 0 ? '' : ' hidden'}>Ningún mercenario coincide.</p>`
    : '<p class="mapa-lista-vacia">Esta plaza no tiene mercenarios a sueldo.</p>'}
    <p class="faction-error" role="alert" data-merc-error></p>
  </section>`;
}

/** `elegirPunto`: abre el mapa para tocar en él (`selectorDePunto.abrir` de `ui/pueblos.ts`, lo pone `main.ts`); `alElegir` devuelve el rechazo, o `null` si salió bien. */
export type ElegirPunto = (texto: string, centro: Point, alElegir: (q: Point) => Promise<string | null>) => void;

export function cablearMercenariosPlaza(raiz: HTMLElement, p: ProyeccionJugador, a: Asentamiento, ejecutar: Ejecutar, repintar: () => void, elegirPunto?: ElegirPunto): void {
  const error = (m: string): void => { const el = raiz.querySelector<HTMLElement>('[data-merc-error]'); if (el) el.textContent = m; };
  const con = (selector: string, tipo: string, params: (b: HTMLButtonElement) => object | null | Promise<object | null>, despues?: (b: HTMLButtonElement) => void): void => {
    raiz.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => b.addEventListener('click', async () => {
      const x = await params(b);
      if (!x) return;
      b.disabled = true;
      const m = await ejecutar(tipo, x);
      b.disabled = false;
      error(m ?? '');
      if (!m) despues?.(b);
    }));
  };
  // La búsqueda no repinta (perdería el foco): esconde las cartas que no casan.
  raiz.querySelector<HTMLInputElement>('[data-merc-buscar]')?.addEventListener('input', (ev) => {
    buscado = (ev.target as HTMLInputElement).value;
    const n = normalizar(buscado);
    let visibles = 0;
    raiz.querySelectorAll<HTMLElement>('[data-merc-texto]').forEach((x) => { const casa = (x.dataset.mercTexto ?? '').includes(n); x.hidden = !casa; if (casa) visibles += 1; });
    const nada = raiz.querySelector<HTMLElement>('[data-merc-sin-coincidencias]');
    if (nada) nada.hidden = visibles > 0;
  });
  raiz.querySelector<HTMLInputElement>('[data-merc-ordenar-por]')?.addEventListener('change', (ev) => { ordenarPor = (ev.target as HTMLInputElement).value as typeof ordenarPor; repintar(); });
  raiz.querySelector('[data-merc-solo]')?.addEventListener('click', () => { soloDisponibles = !soloDisponibles; repintar(); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-prorrogar-abrir]').forEach((b) => b.addEventListener('click', () => {
    prorrogaAbierta = prorrogaAbierta === b.dataset.mercProrrogarAbrir ? null : b.dataset.mercProrrogarAbrir!;
    repintar();
  }));
  con('[data-merc-terminar]', 'terminarOrdenMercenario', (b) => ({ mercenarioIds: [b.dataset.mercTerminar] }), repintar);
  // «Atacar bandidos»: el mapa pide tocar un campamento de bandidos; el más cercano al toque (dentro de su agarre) es el objetivo.
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-atacar-bandidos]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.mercAtacarBandidos!;
    const campamentos = p.campamentosBandidos;
    if (!campamentos.length) { error('No hay ningún campamento de bandidos a la vista.'); return; }
    elegirPunto?.('Toca en el mapa el campamento de bandidos que atacará.', a.posicion, async (q) => {
      const cerca = campamentos.map((x) => ({ x, d: Math.hypot(x.posicion.x - q.x, x.posicion.y - q.y) })).filter((y) => y.d < agarre(25)).sort((m, n) => m.d - n.d)[0];
      if (!cerca) return 'Ahí no hay un campamento de bandidos: toca uno.';
      return ejecutar('ordenarMercenario', { mercenarioIds: [id], tipo: 'atacar', objetivo: { campamentoId: cerca.x.id } });
    });
  }));
  con('[data-merc-prorrogar]', 'prorrogarContrato', (b) => {
    const id = b.dataset.mercProrrogar;
    const pagarCon = raiz.querySelector<HTMLSelectElement>(`[data-merc-prorroga-pago="${id}"]`)?.value || undefined;
    return { mercenarioId: id, plazoDias: Number(raiz.querySelector<HTMLSelectElement>(`[data-merc-prorroga="${id}"]`)?.value ?? 1), pagarCon };
  }, () => { prorrogaAbierta = null; repintar(); });
  con('[data-merc-mudar]', 'mudarMercenario', (b) => {
    const a = objetivoDe(raiz.querySelector<HTMLSelectElement>(`[data-merc-mudar-a="${b.dataset.mercMudar}"]`)?.value)?.asentamientoId;
    if (!a) { error('Elige otra plaza de tu Facción.'); return null; }
    return { mercenarioId: b.dataset.mercMudar, asentamientoId: a };
  });
  con('[data-merc-despedir]', 'despedirMercenario', async (b) => (await confirmar('El oro pagado no se devuelve, pierde el renombre de este contrato y tu Facción tardará en poder recontratarlo.', { titulo: '¿Despedirlo?', aceptar: 'Despedir' }) ? { mercenarioId: b.dataset.mercDespedir } : null));
  cablearValorar(raiz, ejecutar, repintar);
  cablearLoQueDecides(raiz, ejecutar, repintar);
  con('[data-merc-ceder]', 'proponerCesion', (b) => {
    const a = raiz.querySelector<HTMLSelectElement>(`[data-merc-ceder-a="${b.dataset.mercCeder}"]`)?.value;
    if (!a) { error('Elige a quién cederlo.'); return null; }
    return { mercenarioId: b.dataset.mercCeder, comandanteId: a };
  });
  con('[data-merc-revocar]', 'acabarCesion', async (b) => (await confirmar('Vuelve al pool de la Facción al momento, sin despido. Lo que su comandante le prestó vuelve a él.', { titulo: '¿Revocar la cesión?', aceptar: 'Revocar' }) ? { mercenarioId: b.dataset.mercRevocar } : null));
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
  const orden = tipo ? `«${ORDEN[tipo]!.nombre}»` : '';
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
