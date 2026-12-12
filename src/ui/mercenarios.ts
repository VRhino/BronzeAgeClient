// Mercenarios por contrato (motor 7aa44b9, Mercenarios_Por_Contrato; entrada 48). El motor crea a los mercenarios y los ofrece en el TABLÓN de su campamento; un cargo
// de una Facción humana va allí en persona, con el oro en el carro, y lo contrata para un trabajo (defender, escoltar, atacar, acompañar) por 1, 3 o 7 días,
// o como permanente. Mientras dura, es ciudadano con MARCA de esa Facción y obedece las órdenes (guardar, ir a, atacar, unirse) de quien le alcance.
//
// La interfaz es la de un juego de estrategia (Víctor, 2026-11-01): tarjetas con insignia de rango y medallas, el precio de cada plazo como fichas que se
// eligen, el trabajo con su icono, y los botones de órdenes en cada carta, solo los que admite ese contrato. El cliente adelanta lo que el motor
// va a decir (quién firma, qué orden cabe en cada contrato, si llega el oro) para no dejar pulsar lo que se va a rechazar; quien decide sigue siendo el motor.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import type { Asentamiento, CampamentoMercenarios, ContratoMercenario, EventoDominio, FichaMercenario, ObjetivoMercenario, OfertaMercenario, Point, SlotEquipo } from '../tiposDominio';
import { ayuda } from './ayuda';
import { fuentesDeContrato, type FuenteDeContrato, type PagarContratoCon } from './columnaQuePaga';
import { confirmar } from './dialogo';
import { htmlEleccion } from './eleccion';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { iconoMini } from './iconosTropa';
import { tropaConColor } from './tropaConColor';
import { pintarLoQueDecides } from './mercenarioDecide';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { fichaDeObjeto, nombreDeClase } from './clasesHeroe';
import { HUECOS, ICONO_HUECO, htmlFichaDePieza, iconoDeObjeto, nombreDeObjeto, rarezaDeObjeto } from './objetosHeroe';
import { estaContigo, plazasLibres } from './sequitoReglas';
import { atributoTip, registrarTip } from './tipFicha';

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
  defender: { nombre: 'Defender', icono: '🛡', texto: 'Guarda una plaza, un pueblo o una avanzada tuya y la defiende si la atacan.' },
  escoltar: { nombre: 'Escoltar', icono: '🐂', texto: 'Protege una caravana tuya (también un carro de acarreo, un encargo o una ruta).' },
  atacar: { nombre: 'Atacar', icono: '⚔', texto: 'Un solo ataque contra bandidos o contra algo de una Facción en guerra contigo.' },
  acompanar: { nombre: 'Acompañar', icono: '⚑', texto: 'Se une a una convocatoria o a un ejército tuyo y va con él.' },
  servicio_personal: { nombre: 'Para mí', icono: '⛑', texto: 'Entra en tu Séquito: va contigo y solo le mandas tú. De 1, 3 o 7 días, y lo pagas tú.' },
  permanente: { nombre: 'Permanente', icono: '🏛', texto: 'Hasta que lo despidas. Reside en la plaza que elijas y admite todas las órdenes. Solo lo firman el Rey o el Embajador.' },
};
export const ORDEN: Record<string, { nombre: string; icono: string; texto: string }> = {
  guardar: { nombre: 'Guardar', icono: '🛡', texto: 'Guarnece, escolta y defiende lo que guarda. Sin plazo.' },
  ir_a: { nombre: 'Ir a', icono: '➜', texto: 'Va a un punto del mapa. Caduca a las 24 h.' },
  atacar: { nombre: 'Atacar', icono: '⚔', texto: 'Un solo ataque contra ese objetivo. Caduca a las 24 h si no ataca, o con la paz.' },
  unirse: { nombre: 'Unirse', icono: '⚑', texto: 'Se une a ese ejército o convocatoria, y a ningún otro.' },
};
const CARGO: Record<string, string> = { rey: 'Rey', embajador: 'Embajador', general: 'General', gobernador: 'Gobernador', maestroCaravanas: 'Maestro de Caravanas' };
const FIN: Record<string, string> = { plazo: 'se cumplió el plazo', despido: 'despedido', plaza_perdida: 'se perdió la plaza que lo firmó', sin_ciudadanos: 'no quedan ciudadanos sin marca', faccion_perdida: 'dejó de ser ciudadano' };
const TRABAJOS = ['defender', 'escoltar', 'atacar', 'acompanar', 'permanente'] as const;
// Los tipos de orden como los numera el motor (`textoDeHechoMercenario` los indexa); «ir_a» ya no se da desde la interfaz (sus contratos viejos siguen mostrándose).
const TIPOS_ORDEN = ['guardar', 'ir_a', 'atacar', 'unirse'] as const;
const ORDENES_QUE_SE_DAN = TIPOS_ORDEN.filter((t) => t !== 'ir_a');
/** Qué órdenes admite cada trabajo (`TRABAJOS_MERCENARIOS.admite`); en defender y escoltar, `guardar` solo sobre el objetivo del contrato y `atacar` cerca de él. */
const ADMITE: Record<string, string[]> = { defender: ['guardar', 'atacar'], escoltar: ['guardar'], atacar: ['atacar'], acompanar: ['unirse', 'atacar', 'guardar'], permanente: ['guardar', 'atacar', 'unirse'] };
const PLAZOS = [1, 3, 7];

const oro = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const nombreTropa = (id: string): string => id.replace(/_/g, ' ');
const dias = (d: number): string => `${d} día${d === 1 ? '' : 's'}`;

// ── insignias y ficha ──

/** La insignia del rango: un escudo con tantos galones como su rango (1 a 5), del bronce al oro. */
export function insigniaDeRango(rango: number, lado = 26): string {
  const color = rango >= 5 ? '#f1dcae' : rango >= 4 ? '#d8b878' : rango >= 3 ? '#c9a15e' : rango >= 2 ? '#a9793f' : '#8a6a45';
  const galones = Array.from({ length: Math.max(1, Math.min(5, rango)) }, (_, i) => `<path d="M7 ${18.5 - i * 2.8} l5 -2.4 l5 2.4" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`).join('');
  return `<svg class="merc-insignia" width="${lado}" height="${lado}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L21 5 V12 C21 17 17 20.5 12 22 C7 20.5 3 17 3 12 V5 Z" fill="#14100c" stroke="${color}" stroke-width="1.4"/>${galones}</svg>`;
}

function medallaHtml(m: FichaMercenario['medallas'][number], e: Escapar, entera: boolean): string {
  const x = MEDALLA[m.id] ?? { nombre: m.id, icono: '★', como: '' };
  const titulo = `${x.nombre}${m.grado ? ` (${GRADO[m.grado]})` : ''}${entera ? `: ${m.cuenta} ${x.como}${m.siguienteUmbral !== undefined ? `; el grado siguiente, a ${m.siguienteUmbral}` : ''}` : ''}`;
  return `<span class="merc-medalla merc-grado-${m.grado}" title="${e(titulo)}">${x.icono}${entera && m.siguienteUmbral !== undefined ? `<small>${m.cuenta}/${m.siguienteUmbral}</small>` : ''}</span>`;
}

/** La ficha de un mercenario. `entera`: con la cuenta de cada medalla y el historial (la propia y la del tablón); si no, la reducida del héroe público. */
function htmlFichaMercenario(f: FichaMercenario, e: Escapar, entera = true, conRango = true): string {
  const siguiente = f.renombreSiguienteRango;
  const medallas = f.medallas.filter((m) => m.grado > 0 || (entera && m.cuenta > 0));
  const h = f.historial;
  const cumplidos = h && h.firmados > 0 ? Math.round((h.terminados / h.firmados) * 100) : undefined;
  return `<div class="merc-ficha">
    ${conRango ? `<div class="merc-rango">${insigniaDeRango(f.rango)}<div><strong>${e(RANGO_MERCENARIO[f.rangoId] ?? f.rangoId)}</strong><small>${f.renombre}${siguiente ? ` / ${siguiente}` : ''} de renombre</small></div></div>` : `<small class="merc-renombre-texto">Renombre ${f.renombre}${siguiente ? ` / ${siguiente} para ${e(RANGO_MERCENARIO[RANGO_POR_NUMERO[f.rango + 1] ?? ''] ?? 'el siguiente rango')}` : ' · rango máximo'}</small>`}
    ${siguiente ? `<div class="faccion-xp-barra merc-renombre" title="${f.renombre} de ${siguiente} para el rango siguiente"><span style="width:${Math.min(100, (f.renombre / siguiente) * 100).toFixed(1)}%"></span></div>` : ''}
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
    case 'punto': return o.punto;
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
    case 'punto': return `Punto (${Math.round(o.punto?.x ?? 0)}, ${Math.round(o.punto?.y ?? 0)})`;
    default: return id;
  }
}

interface Opcion { valor: string; etiqueta: string; detalle?: string; plaza?: string; posicion?: Point; liderId?: string; bandidos?: boolean }
const clave = (o: ObjetivoMercenario | undefined): string => (o ? `${o.campo}:${o.id ?? ''}` : '');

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
    caravanas: p.caravanas.filter((x) => !x.faccionId || x.faccionId === p.faccionId).map((x) => o('caravanaId', x.id, { etiqueta: `🐂 ${textoDeObjetivo(p, { campo: 'caravanaId', id: x.id })}`, plaza: x.origenAsentamientoId, posicion: x.posicionActual })),
    ejercitos: p.ejercitos.filter((x) => x.faccionId === p.faccionId && x.tipo === 'ejercito').map((x) => o('ejercitoId', x.id, { etiqueta: `⚑ Ejército de ${x.liderId ? nombreDeHeroe(p, x.liderId) : x.id}`, posicion: x.posicionActual, liderId: x.liderId })),
    convocatorias: (p.convocatorias ?? []).map((x) => o('convocatoriaId', x.id, { etiqueta: `⚑ Convocatoria de ${nombreDeHeroe(p, x.liderId)}`, liderId: x.liderId, posicion: posicionDeObjetivo(p, { campo: 'convocatoriaId', id: x.id }) })),
  };
}

function objetivosAtacables(p: ProyeccionJugador): Opcion[] {
  const guerra = enGuerraCon(p);
  const enemigas = plazasDe(p, (f) => guerra.has(f));
  const madres = new Set(enemigas.map((x) => x.id));
  const faccion = (id?: string) => p.facciones.find((f) => f.id === id)?.nombre ?? id ?? '';
  return [
    ...p.campamentosBandidos.map((x) => ({ valor: `campamentoId:${x.id}`, etiqueta: `☠ Bandidos (${x.id})`, posicion: x.posicion, bandidos: true })),
    ...enemigas.map((x) => ({ valor: `asentamientoId:${x.id}`, etiqueta: `🏰 ${x.nombre} (en guerra)`, posicion: x.posicion })),
    ...(p.pueblos ?? []).filter((x) => !x.propio && madres.has(x.madreId)).map((x) => ({ valor: `puebloId:${x.id}`, etiqueta: `⛏ Pueblo de ${nombreDePlaza(p, x.madreId)} (en guerra)`, posicion: x.posicion })),
    ...(p.avanzadas ?? []).filter((x) => !x.propia && madres.has(x.madreId)).map((x) => ({ valor: `avanzadaId:${x.id}`, etiqueta: `🗼 Avanzada de ${nombreDePlaza(p, x.madreId)} (en guerra)`, posicion: x.posicion })),
    ...p.ejercitosAvistados.filter((x) => guerra.has(x.faccionId)).map((x) => ({ valor: `ejercitoId:${x.id}`, etiqueta: `⚔ Columna de ${faccion(x.faccionId)} (en guerra)`, posicion: x.posicionActual })),
    ...(p.caravanasAvistadas ?? []).filter((x) => x.faccionId && guerra.has(x.faccionId)).map((x) => ({ valor: `caravanaId:${x.id}`, etiqueta: `🐂 Caravana de ${faccion(x.faccionId)} (en guerra)`, posicion: x.posicionActual })),
  ];
}

/** Ordena por cercanía y pone la distancia como detalle del chip: en un mapa grande, lo primero que se mira es qué queda a mano. */
export function porCercania(p: ProyeccionJugador, lista: Opcion[]): Opcion[] {
  const yo = miPosicion(p);
  if (!yo) return lista;
  const d = (o: Opcion): number => (o.posicion ? Math.hypot(o.posicion.x - yo.x, o.posicion.y - yo.y) : Infinity);
  return [...lista].sort((a, b) => d(a) - d(b)).map((o) => (Number.isFinite(d(o)) ? { ...o, detalle: `a ${Math.round(d(o))} u` } : o));
}

// ── quién puede (§3.2 y §6.5): el cliente lo adelanta para no ofrecer lo que se va a rechazar ──

interface Puestos { rey: boolean; embajador: boolean; resideEnPlaza: boolean; local: (cargo: string, plaza?: string) => boolean; algunLocal: (cargo: string) => boolean }

function misPuestos(p: ProyeccionJugador): Puestos {
  const f = p.facciones.find((x) => x.id === p.faccionId);
  const cargos = f?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos ?? [];
  return {
    rey: !!f && (f.reyId === p.heroeId || cargos.includes('rey')),
    embajador: !!f && (f.embajadorId === p.heroeId || cargos.includes('embajador')),
    // el contrato que firma el Rey o el Embajador cuelga de la plaza donde reside (`mercenarios.sin_plaza`)
    resideEnPlaza: !!f?.miembros?.find((m) => m.heroeId === p.heroeId)?.residenciaId?.startsWith('as-'),
    local: (cargo, plaza) => plaza !== undefined && cargos.includes(`${cargo}@${plaza}`),
    algunLocal: (cargo) => cargos.some((c) => c.startsWith(`${cargo}@`)),
  };
}

/** Con qué puesto firmaría el jugador ese trabajo sobre ese objetivo (el de más rango que alcance), o `null`. */
function puestoParaFirmar(p: ProyeccionJugador, yo: Puestos, trabajo: string, o: Opcion): string | null {
  if (yo.rey && yo.resideEnPlaza) return 'Rey';
  if (yo.embajador && yo.resideEnPlaza) return 'Embajador';
  if (trabajo === 'permanente') return null;
  const local = (c: string): string | null => (yo.local(c, o.plaza) ? `${CARGO[c]} de ${nombreDePlaza(p, o.plaza!)}` : null);
  switch (trabajo) {
    case 'defender': return local('general') ?? local('gobernador');
    case 'escoltar': return local('gobernador') ?? local('maestroCaravanas');
    // Bandidos «de su zona»: la zona la comprueba el motor. El General además ataca lo de quien esté en guerra.
    case 'atacar': return yo.algunLocal('general') ? 'General' : o.bandidos && yo.algunLocal('gobernador') ? 'Gobernador' : null;
    case 'acompanar': return yo.algunLocal('general') && o.liderId === p.heroeId ? 'General' : null;
    default: return null;
  }
}

/** ¿Puede el jugador despedir o prorrogar este contrato? El Rey, el Embajador y los cargos de la plaza de la que cuelga (`gestiona` del motor). */
function puedeGestionar(yo: Puestos, c: ContratoMercenario): boolean {
  return yo.rey || yo.embajador || ['general', 'gobernador', 'maestroCaravanas'].some((cargo) => yo.local(cargo, c.asentamientoId));
}

/** Las órdenes que el jugador puede dar a ese contrato: las que admite su trabajo (§6.4) y le deja dar su cargo (§6.5). */
function ordenesPosibles(yo: Puestos, c: ContratoMercenario): Set<string> {
  const admite = ADMITE[c.trabajo] ?? [];
  // Un cedido solo obedece a su comandante, desde su Séquito (§6.7).
  if (c.finAplazado || c.comandanteId) return new Set();
  if (yo.rey || yo.embajador) return new Set(admite);
  const plaza = c.asentamientoId;
  const mias = new Set<string>();
  if (yo.local('general', plaza)) ['guardar', 'atacar', 'unirse'].forEach((x) => mias.add(x));
  if (yo.local('gobernador', plaza)) ['guardar', 'atacar'].forEach((x) => mias.add(x));
  if (c.trabajo === 'escoltar' && yo.local('maestroCaravanas', plaza)) ['guardar'].forEach((x) => mias.add(x));
  return new Set(admite.filter((x) => mias.has(x)));
}

/** Los mercenarios disponibles presentes en la plaza `a` que el jugador puede mandar `guardar` (los de su Séquito y los del pool, sin los «Contigo» ni los cedidos): para meterlos en una caravana parada en ella (§6.9). Quien decide es el motor. */
export function mercenariosParaCaravana(p: ProyeccionJugador, a: Asentamiento): ContratoMercenario[] {
  const aqui = (c: ContratoMercenario): boolean => c.ubicacion?.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id && !c.finAplazado;
  const yo = misPuestos(p);
  const pool = (a.contratos ?? []).filter((c) => !c.comandanteId && ordenesPosibles(yo, c).has('guardar'));
  return [...(p.heroe.sequito ?? []), ...pool].filter((c, i, l) => aqui(c) && !estaContigo(c) && l.findIndex((x) => x.mercenarioId === c.mercenarioId) === i);
}

/** Lo que se guarda: una plaza (`asentamientoId`), un pueblo o aldea (`puebloId`) o una avanzada (`avanzadaId`), como el `oneof` de `ObjetivoMercenario`. */
export interface ObjetivoDeGuarnicion { campo: 'asentamientoId' | 'puebloId' | 'avanzadaId'; id: string }

const guarda = (c: ContratoMercenario, o: ObjetivoDeGuarnicion): boolean => c.orden?.tipo === 'guardar' && c.orden.objetivo?.campo === o.campo && c.orden.objetivo.id === o.id;

/** La guarnición de `o` en mercenarios, solo con el pool de su plaza madre `madre` (sin los del Séquito, los cedidos ni los «Contigo»): los que ya la guardan (orden `guardar` sobre ella)
 * y los que puedes mandarle. La orden se da a distancia (el motor lo lleva), así que no se pide que estén presentes. Un defensor o escolta solo guarda el objetivo de su contrato (`ADMITE`). */
export function mercenariosParaGuarnicion(p: ProyeccionJugador, madre: Asentamiento | undefined, o: ObjetivoDeGuarnicion): { guardando: ContratoMercenario[]; libres: ContratoMercenario[] } {
  const yo = misPuestos(p);
  const pool = (madre?.contratos ?? []).filter((c) => !c.comandanteId && !estaContigo(c) && !c.finAplazado);
  const propioDelContrato = (c: ContratoMercenario): boolean => (c.trabajo !== 'defender' && c.trabajo !== 'escoltar') || (c.objetivo?.campo === o.campo && c.objetivo.id === o.id);
  return { guardando: pool.filter((c) => guarda(c, o)), libres: pool.filter((c) => !guarda(c, o) && ordenesPosibles(yo, c).has('guardar') && propioDelContrato(c)) };
}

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
  return `<div class="salida-tropa-cab"><strong class="heroe-sub">Mercenarios</strong></div>
      ${guardando.length ? `<div class="salida-huecos">${guardando.map((m) => `<div class="salida-hueco lleno" title="${nombre(m)} guarda ${lugar}"><span class="salida-hueco-icono">${insigniaConNivel(p, m.mercenarioId)}</span><span class="salida-hueco-nombre">${nombre(m)}</span><small>Guarda ${lugar}</small></div>`).join('')}</div>` : ''}
      ${libres.length ? `<div class="salida-elegir">${libres.map((m) => `<button class="salida-candidata" type="button" data-guarnicion-mercenario="${e(m.mercenarioId)}">${insigniaConNivel(p, m.mercenarioId)}<span><strong>${nombre(m)}</strong><small>Ponerlo a guardar ${lugar}</small></span></button>`).join('')}</div>` : ''}`;
}

/** Cablea los botones de `htmlMercenariosGuarnicion`: `ordenarMercenario` guardar sobre `o`; `alTerminar` recibe el mensaje de rechazo (o `null`). */
export function cablearMercenariosGuarnicion(raiz: HTMLElement, o: ObjetivoDeGuarnicion, ejecutar: Ejecutar, alTerminar: (mensaje: string | null) => void): void {
  // shortcut: sin «Quitar» a un mercenario que guarda (no hay orden neutra); se le da otra orden desde la ventana Mercenarios. Mejorar si el motor ofrece soltar la orden.
  raiz.querySelectorAll<HTMLButtonElement>('[data-guarnicion-mercenario]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const m = await ejecutar('ordenarMercenario', { mercenarioIds: [b.dataset.guarnicionMercenario], tipo: 'guardar', objetivo: { [o.campo]: o.id } });
    b.disabled = false;
    alTerminar(m);
  }));
}

/** ¿Puede el jugador sacar a ese mercenario de una caravana? Quien lo puso: su comandante o quien le da la orden (el motor rechaza lo demás). */
export function puedeSacarDeCaravana(p: ProyeccionJugador, a: Asentamiento, heroeId: string): boolean {
  const c = [...(p.heroe.sequito ?? []), ...(a.contratos ?? [])].find((x) => x.mercenarioId === heroeId);
  return !!c && (c.comandanteId === p.heroeId || ordenesPosibles(misPuestos(p), c).has('guardar'));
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
  const propios = objetivosPropios(p);
  const candidatos: Record<string, Opcion[]> = {
    defender: [...propios.plazas, ...propios.pueblos, ...propios.avanzadas],
    escoltar: propios.caravanas,
    atacar: objetivosAtacables(p),
    acompanar: [...propios.convocatorias, ...propios.ejercitos],
    permanente: propios.plazas,
  };
  // Solo los objetivos que alguno de tus cargos alcanza; el permanente, solo con Rey o Embajador.
  const alcanzables: Record<string, Opcion[]> = Object.fromEntries(TRABAJOS.map((t) => [t, porCercania(p, candidatos[t]!.filter((x) => puestoParaFirmar(p, yo, t, x)))]));
  // «Para mí» (entrada 82): cualquier jugador, con Facción o sin ella, si le queda plaza en el Séquito; el primero de la fila. El almacén o el fondo de la plaza
  // no pagan un Séquito (§3.4): pagando con ellos no se ofrece (Víctor, 2026-12-11).
  const pagaLaPlaza = fuente?.pagarCon === 'almacenPlaza' || fuente?.pagarCon === 'fondoPlaza';
  const sequitoLibre = plazasLibres(p.heroe) > 0;
  alcanzables['servicio_personal'] = sequitoLibre && !pagaLaPlaza ? [{ valor: `heroeId:${p.heroeId}`, etiqueta: 'Tú' }] : [];
  // Solo se muestra lo que se puede hacer (regla de Víctor): los trabajos que alguno de tus cargos alcanza. Herido o sin ninguno, ni
  // trabajos ni objetivo ni botón: la línea de abajo dice por qué. Si lo elegido ya no se puede, vale el primero que sí.
  const disponibles = ['servicio_personal', ...TRABAJOS].filter((t) => alcanzables[t]!.length);
  const el = eleccion.get(o.heroeId) ?? { trabajo: disponibles[0] ?? 'defender', plazo: 3 };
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
  const objetivos = disponibles.filter((t) => t !== 'servicio_personal').map((t) => `<label data-merc-para="${t}"${t === trabajo ? '' : ' hidden'}><span>${t === 'permanente' ? 'Residirá en' : 'Objetivo'}</span>${htmlSelect(`data-merc-objetivo="${t}"`, alcanzables[t]!, e, '')}</label>`).join('');
  const primero = alcanzables[trabajo]?.[0];
  const firma = primero ? puestoParaFirmar(p, yo, trabajo, primero) : null;
  const elegido = conVale ? precio(fuente!.vale) : trabajo === 'permanente' ? precio(undefined) : precio(el.plazo);
  const motivo = herido ? 'Está herido: espera a que sane.'
    : !puede ? (pagaLaPlaza && sequitoLibre ? 'El almacén de la plaza no paga tu Séquito: para contratar para ti, paga con tus monedas o con tu vale.' : p.faccionId === null ? 'Tu Séquito no tiene plaza libre: sin Facción solo se contrata para ti.' : (yo.rey || yo.embajador) && !yo.resideEnPlaza ? SIN_PLAZA : 'Tu Séquito está lleno y ninguno de tus cargos puede firmarle un trabajo sobre algo que tengas a la vista.')
      : !fuente ? (personal && region ? 'Desde la taberna, para ti se paga solo con tus monedas, y no tienes.' : region ? SIN_PAGO_REGION : SIN_PAGO)
        : conVale && trabajo === 'permanente' ? `Tu vale paga un contrato de ${fuente.vale} días, no un permanente.`
          : elegido !== undefined && elegido > carro ? `Te faltan ${faltaDe(elegido - carro, fuente)}.` : '';
  return `<article class="merc-oferta${herido ? ' herido' : ''}" data-merc-oferta="${id}" data-faccion="${e(p.faccionId ?? '')}" data-yo="${e(p.heroeId)}">
    <header class="merc-oferta-cab">
      ${o.ficha ? insigniaDeRango(o.ficha.rango, 36) : ''}
      <div><strong>${e(nombreDeHeroe(p, o.heroeId))}</strong><small><span class="merc-rango-nombre">${o.ficha ? e(RANGO_MERCENARIO[o.ficha.rangoId] ?? o.ficha.rangoId) : ''}</span>${publico ? ` · ${e(nombreDeClase(publico.classDefinitionId))} · nivel ${publico.nivel}` : ''}${herido ? ` · <span class="merc-herido">herido ${textoEnTiempoReal(o.heridoHasta! - p.instante)}</span>` : ''}</small></div>
    </header>
    ${o.equipamiento ? htmlEquipoDeOferta(o.equipamiento, e) : ''}
    ${region ? htmlCampamentoDeOferta(p, o, region) : ''}
    ${o.ficha ? htmlFichaMercenario(o.ficha, e, true, false) : ''}
    ${tropa}
    <div class="merc-seccion">Plazo y precio</div>
    <div class="merc-tarifas">${fichas}</div>
    ${puede ? `<div class="merc-seccion">Trabajo</div>
    <div class="merc-trabajos">${trabajos}</div>
    <div class="merc-contratar">${objetivos}</div>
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
    : ayuda('camp:mercenarios', 'Mercenarios que se ofrecen a sueldo. Firma el Rey, el Embajador o el cargo local que alcance (el de más rango), aquí en persona (dentro o con tu columna a la puerta). La tarifa se paga con tu almacén personal, si resides aquí, o con el carro que llevas: el de tu columna o, dentro de tu residencia, el que trajiste al entrar. También con tus monedas, a la tarifa en monedas (100 por cada oro). Lo pagado no se devuelve nunca. Mientras dura, el mercenario es ciudadano de tu Facción con marca, y sin orden solo se defiende: se le manda desde el botón «Mercenarios» de la plaza.');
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
    const el = (): { trabajo: string; plazo: number } => eleccion.get(id) ?? { trabajo: caja.querySelector<HTMLElement>('[data-merc-contratar]')?.dataset.mercTrabajoElegido ?? 'defender', plazo: 3 };
    caja.querySelectorAll<HTMLButtonElement>('[data-merc-trabajo]').forEach((b) => b.addEventListener('click', () => { eleccion.set(id, { ...el(), trabajo: b.dataset.mercTrabajo! }); repintar(); }));
    caja.querySelectorAll<HTMLButtonElement>('[data-merc-tarifa]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.mercTarifa!;
      // «Permanente» es a la vez plazo y trabajo; un plazo devuelve a uno temporal si se venía del permanente.
      eleccion.set(id, v === 'perm' ? { ...el(), trabajo: 'permanente' } : { trabajo: el().trabajo === 'permanente' ? (caja.querySelector<HTMLElement>('[data-merc-trabajo]:not([data-merc-trabajo="permanente"])')?.dataset.mercTrabajo ?? 'defender') : el().trabajo, plazo: Number(v) });
      repintar();
    }));
    const boton = caja.querySelector<HTMLButtonElement>('[data-merc-contratar]');
    boton?.addEventListener('click', async () => {
      const plazo = Number(boton.dataset.mercPlazoVale) || el().plazo;
      const trabajo = boton.dataset.mercTrabajoElegido ?? el().trabajo;
      const elegido = trabajo === 'servicio_personal' ? { heroeId: caja.dataset.yo! } : objetivoDe(caja.querySelector<HTMLSelectElement>(`[data-merc-objetivo="${trabajo}"]`)?.value);
      if (!elegido) { error(trabajo === 'permanente' ? 'El permanente necesita una plaza de tu Facción donde residir.' : 'Elige a qué apunta el contrato.'); return; }
      boton.disabled = true;
      const pagarCon = boton.dataset.mercPagarCon || undefined;
      const m = await ejecutar('contratarMercenario', trabajo === 'permanente'
        ? { mercenarioId: id, trabajo, objetivo: { faccionId: caja.dataset.faccion }, residenciaAsentamientoId: elegido.asentamientoId, pagarCon }
        : { mercenarioId: id, trabajo, objetivo: elegido, plazoDias: plazo, pagarCon });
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
// Lo elegido en la pestaña «Contratados» vive entre repintados: la búsqueda, el orden, el filtro y la fila abierta bajo una carta (una a la vez).
let buscado = '';
let ordenarPor: 'duracion' | 'nombre' | 'nivel' = 'duracion';
let soloDisponibles = false;
let ordenAbierta: { id: string; tipo: string } | null = null;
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
function porValorar(p: ProyeccionJugador, personal: boolean): [string, Terminado][] {
  const f = p.facciones.find((x) => x.id === p.faccionId);
  const horas = horasDeValoracion();
  return [...terminados.entries()].filter(([id, t]) => p.instante - t.momento < horas * 3_600_000 && !valorados.has(`${id}|${t.momento}`)
    && (t.trabajo === 'servicio_personal') === personal && (personal || f?.reyId === p.heroeId || !t.firmadoPorId || t.firmadoPorId === p.heroeId));
}
export const pendientesDeValorar = (p: ProyeccionJugador, personal: boolean): number => porValorar(p, personal).length;

/** La lista de contratos acabados por valorar, con 👍 y 👎. */
export function htmlValorar(p: ProyeccionJugador, e: Escapar, personal: boolean): string {
  const pendientes = porValorar(p, personal);
  return pendientes.length ? `<section class="merc-valorar"><strong class="heroe-sub">Contratos acabados: valóralos</strong>
      ${pendientes.map(([id, t]) => `<div class="merc-valorar-fila"><span><strong>${e(nombreDeHeroe(p, id))}</strong><small>${e(TRABAJO[t.trabajo ?? '']?.nombre ?? 'Contrato')} · ${e(FIN[t.motivo] ?? t.motivo)} · quedan ${textoEnTiempoReal(Math.max(0, t.momento + horasDeValoracion() * 3_600_000 - p.instante))}</small></span><button class="btn-secondary" type="button" data-merc-valorar="${e(id)}" data-buena="si" data-momento="${t.momento}" title="Suma la mitad del renombre que ganó con este contrato">👍 Buena</button><button class="btn-secondary" type="button" data-merc-valorar="${e(id)}" data-buena="no" data-momento="${t.momento}" title="Le quita el renombre que ganó con este contrato">👎 Mala</button></div>`).join('')}
    </section>` : '';
}

/** Los botones de `htmlValorar`. */
export function cablearValorar(raiz: HTMLElement, ejecutar: Ejecutar, error: (m: string) => void, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-valorar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const m = await ejecutar('valorarMercenario', { mercenarioId: b.dataset.mercValorar, buena: b.dataset.buena === 'si' });
    b.disabled = false;
    error(m ?? '');
    if (!m) { valorados.add(`${b.dataset.mercValorar}|${b.dataset.momento}`); repintar(); }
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

/** Los objetivos que admite cada orden para ese contrato: `guardar` de un defensor o un escolta solo vale sobre el objetivo de su contrato. */
function objetivosDe(p: ProyeccionJugador, c: ContratoMercenario, t: string): Opcion[] {
  const propios = objetivosPropios(p);
  if (t === 'guardar') {
    const todos = [...propios.plazas, ...propios.pueblos, ...propios.avanzadas, ...propios.caravanas];
    return c.trabajo === 'defender' || c.trabajo === 'escoltar' ? todos.filter((x) => x.valor === clave(c.objetivo)) : todos;
  }
  if (t === 'atacar') return objetivosAtacables(p);
  if (t === 'unirse') return [...propios.convocatorias, ...propios.ejercitos];
  return [];
}

/** La fila para elegir el objetivo de la orden, abierta bajo los botones de la carta (como en el Séquito). */
function htmlFilaDeOrden(p: ProyeccionJugador, c: ContratoMercenario, tipo: string, e: Escapar): string {
  const nota = c.trabajo === 'defender' && tipo === 'atacar' ? '<small class="asent-lado-nota">Un defensor solo ataca lo que esté cerca de lo que defiende.</small>' : '';
  return `<div class="merc-ordenar-fila">${htmlSelect(`data-merc-objetivo="${e(c.mercenarioId)}"`, porCercania(p, objetivosDe(p, c, tipo)), e)}<button class="btn-primary" type="button" data-merc-ordenar="${e(c.mercenarioId)}" data-tipo="${tipo}">Dar la orden</button></div>${nota}`;
}

function htmlContrato(p: ProyeccionJugador, a: Asentamiento, c: ContratoMercenario, yo: Puestos, e: Escapar): string {
  const id = e(c.mercenarioId);
  const miembro = p.facciones.find((f) => f.id === p.faccionId)?.miembros?.find((m) => m.heroeId === c.mercenarioId);
  const publico = p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId);
  const ficha = publico?.fichaMercenario;
  const clase = fichaDeObjeto(c.equipamiento?.arma?.itemDefinitionId ?? '')?.clase ?? publico?.classDefinitionId;
  const sub = [ficha ? RANGO_MERCENARIO[ficha.rangoId] ?? ficha.rangoId : '', clase ? nombreDeClase(clase) : '', publico ? `nivel ${publico.nivel}` : ''].filter(Boolean).join(' · ');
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
  const orden = o
    ? `<span class="merc-orden-icono">${ORDEN[o.tipo]?.icono ?? '•'}</span><span><strong>${e(ORDEN[o.tipo]?.nombre ?? o.tipo)}</strong> ${e(textoDeObjetivo(p, o.objetivo))}<small>${e(o.puesto ? `de ${textoDePuesto(p, o.puesto)}` : 'orden inicial')}${o.venceEn !== undefined ? ` · caduca en ${textoEnTiempoReal(Math.max(0, o.venceEn - p.instante))}` : ''}${o.tipo === 'unirse' && o.unido ? ' · ya dentro' : ''}</small></span>${botonCentrar(posicionDeObjetivo(p, o.objetivo), 'Ver el objetivo de la orden en el mapa')}`
    : '<span class="merc-orden-icono">…</span><span class="merc-sin-orden">Sin orden: solo se defiende</span>';
  const gestiona = puedeGestionar(yo, c) && !c.finAplazado;
  const otrasPlazas = objetivosPropios(p).plazas.filter((x) => x.plaza !== c.asentamientoId);
  // Solo los botones de las órdenes que le puedes dar; pulsar uno abre bajo la carta la fila del objetivo.
  const posibles = ORDENES_QUE_SE_DAN.filter((t) => ordenesPosibles(yo, c).has(t));
  const abierta = ordenAbierta?.id === c.mercenarioId && (posibles as string[]).includes(ordenAbierta.tipo) ? ordenAbierta.tipo : null;
  const ordenes = posibles.length
    ? `<div class="merc-ordenes">${posibles.map((t) => `<button type="button" class="merc-orden${o?.tipo === t || abierta === t ? ' activo' : ''}" data-merc-tipo="${t}" data-merc="${id}" title="${e(ORDEN[t]!.texto)}"><span>${ORDEN[t]!.icono}</span>${ORDEN[t]!.nombre}</button>`).join('')}</div>${abierta ? htmlFilaDeOrden(p, c, abierta, e) : ''}`
    : '';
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
    <div class="merc-linea"><span class="merc-linea-icono" title="${e(TRABAJO[c.trabajo]?.texto ?? '')}">${TRABAJO[c.trabajo]?.icono ?? '•'}</span><span><strong>${e(TRABAJO[c.trabajo]?.nombre ?? c.trabajo)}</strong> ${permanente ? (c.asentamientoId ? `reside en ${e(nombreDePlaza(p, c.asentamientoId))}` : '') : e(textoDeObjetivo(p, c.objetivo))}</span>${permanente ? '' : botonCentrar(posicionDeObjetivo(p, c.objetivo), 'Ver el objetivo del contrato en el mapa')}</div>
    ${permanente ? '' : `<div class="merc-tiempo"><span class="${pronto ? 'merc-aviso' : ''}">⏳ ${queda !== undefined ? `Quedan ${textoEnTiempoReal(queda)}${pronto ? ' · prorrógalo a tiempo' : ''}` : ''}</span>${barra}</div>`}
    <div class="merc-linea merc-orden-actual">${orden}</div>
    ${ordenes}
    ${htmlTropaDeContrato(p, a, c.mercenarioId, e)}
    ${retenido ? `<small class="merc-motivo">Retenido: sigue en su puesto ${textoEnTiempoReal(c.retenidoHasta! - p.instante)} más.</small>` : ''}
    ${c.finAplazado ? `<small class="merc-motivo">Contrato acabado (${e(FIN[c.finAplazado] ?? c.finAplazado)}): sale al terminar su batalla.</small>` : ''}
    ${c.firmadoPorId === p.heroeId && !c.comandanteId ? `<div class="merc-decisiones" data-merc-decisiones="${id}"></div>` : ''}
    <footer class="merc-acciones">
      <small class="merc-firma">✍ ${e(nombreDeHeroe(p, c.firmadoPorId))}, ${e(textoDePuesto(p, c.puestoFirma))}${c.renombre ? ` · +${c.renombre} de renombre al acabar` : ''}</small>
      <span class="merc-acciones-botones">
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
  const info = ayuda('plaza:mercenarios', 'Los mercenarios a sueldo de esta plaza. Se contratan en la pestaña «Contratar» (con una Taberna activa) o en persona, en el tablón de un campamento de mercenarios. Sin orden un mercenario solo se defiende. Ordena quien le alcanza: el Rey y el Embajador a todos; el General, el Gobernador y el Maestro de Caravanas a los de su plaza. Una orden solo la cambia un cargo de igual o más rango que quien la dio.');
  // Disponible: en esta plaza y con el contrato en vigor (los «Contigo» ya no están en la lista).
  const aqui = (c: ContratoMercenario): boolean => c.ubicacion?.tipo === 'asentamiento' && c.ubicacion.asentamientoId === a.id && !c.finAplazado;
  const mostrados = ordenarContratos(p, soloDisponibles ? contratos.filter(aqui) : contratos);
  const herramientas = `<div class="merc-herramientas">
    <input class="form-input merc-buscar" type="search" placeholder="Buscar mercenario…" autocomplete="off" aria-label="Buscar mercenario por nombre" data-merc-buscar value="${e(buscado)}" />
    ${htmlEleccion('data-merc-ordenar-por', [{ valor: 'duracion', etiqueta: 'Duración', icono: '⏳', titulo: 'El contrato que vence antes, primero; los permanentes, al final' }, { valor: 'nombre', etiqueta: 'Nombre', icono: '🔤' }, { valor: 'nivel', etiqueta: 'Nivel', icono: '⭐', titulo: 'El de más nivel, primero' }], ordenarPor, e, 'chips', 'Ordenar por')}
    <button type="button" class="merc-chip${soloDisponibles ? ' activo' : ''}" data-merc-solo aria-pressed="${soloDisponibles}" title="Solo los que están en esta plaza y con el contrato en vigor">Solo disponibles</button>
  </div>`;
  return `<section class="plaza-mercenarios">
    <div class="merc-tablon-cab"><h3>Mercenarios${info}</h3></div>
    ${htmlValorar(p, e, false)}
    ${contratos.length ? `${herramientas}<div class="merc-contratos">${mostrados.map((c) => htmlContrato(p, a, c, yo, e)).join('')}</div>
    <p class="mapa-lista-vacia" data-merc-sin-coincidencias${mostrados.length === 0 ? '' : ' hidden'}>Ningún mercenario coincide.</p>`
    : '<p class="mapa-lista-vacia">Esta plaza no tiene mercenarios a sueldo.</p>'}
    <p class="faction-error" role="alert" data-merc-error></p>
  </section>`;
}

export function cablearMercenariosPlaza(raiz: HTMLElement, p: ProyeccionJugador, a: Asentamiento, ejecutar: Ejecutar, repintar: () => void): void {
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
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-tipo]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.merc!, tipo = b.dataset.mercTipo!;
    ordenAbierta = ordenAbierta?.id === id && ordenAbierta.tipo === tipo ? null : { id, tipo };
    repintar();
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-merc-prorrogar-abrir]').forEach((b) => b.addEventListener('click', () => {
    prorrogaAbierta = prorrogaAbierta === b.dataset.mercProrrogarAbrir ? null : b.dataset.mercProrrogarAbrir!;
    repintar();
  }));
  con('[data-merc-ordenar]', 'ordenarMercenario', (b) => {
    const objetivo = objetivoDe(raiz.querySelector<HTMLInputElement>(`[data-merc-objetivo="${b.dataset.mercOrdenar}"]`)?.value);
    if (!objetivo) { error('Elige el objetivo de la orden.'); return null; }
    return { mercenarioIds: [b.dataset.mercOrdenar], tipo: b.dataset.tipo, objetivo };
  }, () => { ordenAbierta = null; repintar(); });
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
  cablearValorar(raiz, ejecutar, error, repintar);
  raiz.querySelectorAll<HTMLElement>('[data-merc-decisiones]').forEach((caja) => {
    const c = a.contratos?.find((x) => x.mercenarioId === caja.dataset.mercDecisiones);
    if (c) pintarLoQueDecides(caja, p, c.mercenarioId, c, ejecutar, repintar);
  });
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
    case 'mercenarios.orden_caducada': {
      const motivo: Record<string, string> = { plazo: 'venció el plazo', objetivo: 'el objetivo ya no vale', paz: 'llegó la paz', salida: 'salió de lo que acompañaba' };
      return `Caduca la orden ${orden} de ${quien}: ${motivo[String(d.motivo ?? '')] ?? String(d.motivo ?? '')}. Sin orden, solo se defiende.`;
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
