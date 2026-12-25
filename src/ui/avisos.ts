// Avisos de eventos del backend que le tocan al jugador (cursor `GET .../eventos?desde=`):
//  - que alguien mire su defensa, una columna suya, una caravana, o pida el plano de una plaza (intel de la taberna, Doc 5.12.10);
//  - los INFORMES DE COMBATE (doc 02 §4.1b: `combate.resuelto`, `combate.campamento_destruido`, `combate.ataque_campamento_fallido`; y de una batalla jugada, `heroe.cierre_batalla`) en los
//    que va tu héroe: un briefing con ganador, poder de cada bando y bajas por escuadra (`ui/informeCombate.ts`).
// Todo se guarda en un HISTORIAL consultable (localStorage, por partida y héroe) con un contador de no leídos, de modo que lo ocurrido mientras
// estabas dentro, o con la pestaña cerrada, no se pierde. El backend entrega los que nombran a tu héroe (doc 02 §4.1b, 2026-10-07); aquí se mira
// `heroesIds` para saber en qué lado ibas.
//
// AGRUPACIÓN (bloque J4): cada aviso declara su CATEGORÍA y su URGENCIA. Los URGENTES (te atacan, un combate tuyo, deserción, piden unirse a tu
// ejército, y las propuestas de diplomacia que añada J1) hacen toast propio, no se agrupan y salen arriba y destacados. Los de BAJA urgencia
// (inteligencia, movimientos…) no hacen toast: suman a la insignia de «Avisos», y los repetidos (misma `clave`: tipo + origen) se
// funden en UNA línea con contador y rango de horas. La insignia cuenta líneas (grupos) sin leer, no eventos.
// Un evento nuevo = una rama en `procesar` que llame a `anotar` con su categoría y urgencia.
import { anotarHechoMercenario, textoDeHechoMercenario } from './mercenarios';
import { bloqueDeDatos, consultarEventos, tropasReclutables, type ReglasPrestigio } from '../apiCliente';
import type { EventoDominio } from '../tiposDominio';
import { MINIMO_FORMACION } from './ejercitos';
import { estadoCliente, fechaReal, textoEnTiempoReal } from './estadoCliente';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { enumerar, informeDeEvento, textoDeBotin, type InformeDeCombate } from './informeCombate';
import { nombreDeFaccion, plazo } from './faccionLogica';
import { catalogoDeDecisiones, efectosDe } from './decisiones';
import { CARGOS } from './panelGobierno';
import { romano } from './ventanaHeroeAjeno';
import { textoDeMision } from './misiones';
import { RECURSOS_POR_INDICE, RECURSO_NOMBRE } from '../paletas';
import { textoDeHechoAeda } from './aedas';
import { nombreDeCaravana } from './flotaLogica';
import { nombreDePueblo } from './pueblos';
import type { ProyeccionJugador } from '../apiCliente';
import { NOMBRE_POLITICA, ordenPoliticas } from './raciones';
import { textoDeNivelSubido } from './progresionHeroe';
import { medallasDeHeroe, motivoDeLugar, textoDeBotinDeObjetos, textoDeObjetoUsado } from './objetosHeroe';
import { textoDeHechoArmeria } from './armeria';
import { anotarCalidadDeForja } from './armeriaForja';
import { avisoDeCerco } from './cercoAvisos';
import { anotarFinal } from './cercoFinal';
import { avisoDeTramo, reglas } from './ordenPublico';
import { avisarDeConvocatoriaDeOrden, avisarDeConvocatoriaDeSaqueo, pilaDeAvisos } from './prisa';
import { nombreDeEstructura } from './saqueo';
import { avisoDeEncargo } from './tablonLogica';
import { TEXTO_DE_LIBERACION } from './ordenPublico';

/** Los eventos de «alguien te ha mirado»: el backend los emite sin decir quién. */
const CODIGOS_DE_AVISO = new Set(['asentamiento.observado', 'columna.observada', 'caravana.observada', 'asentamiento.informe_pedido']);
const MAX_HISTORIAL = 80;

/** Lo que otros deciden sobre ti en una Facción. */
const TU_SITIO_EN_LA_FACCION: Record<string, (faccion: string) => string> = {
  'faccion.ciudadania_union': (f) => `Ya eres de ${f}. Empiezas de Recluta.`,
  'faccion.solicitud_denegada': (f) => `${f} no te deja entrar.`,
  'faccion.ascenso': (f) => `Asciendes a Miembro de ${f}: ya puedes sacar del almacén, ampliar caravanas, tener cargos y fundar.`,
  'faccion.expulsado': (f) => `Te echan de ${f}.`,
};
/** El `motivo` de `faccion.prestigio` (motor `prestigio.rs`). */
const MOTIVO_DE_PRESTIGIO: Record<number, string> = {
  1: 'una victoria contra otra Facción', 2: 'conquistar una plaza', 3: 'fundar una plaza', 4: 'subir una plaza de nivel', 5: 'comerciar con otra Facción',
};

/** Lo que abre pasar de `antes` a `ahora` de prestigio (`PRESTIGIO`): una alianza más a la vez, otra estatua en la capital, la Maravilla. */
export function loQueAbreElPrestigio(antes: number, ahora: number): string[] {
  const r = bloqueDeDatos<ReglasPrestigio>('PRESTIGIO');
  if (!r) return [];
  const cruza = (u: number): boolean => antes < u && ahora >= u;
  const cada = r.alianzas?.unaMasCada;
  return [
    cada && Math.floor(ahora / cada) > Math.floor(antes / cada) ? 'una alianza más a la vez' : '',
    (r.estatuas ?? []).some(cruza) ? 'otra estatua en la capital' : '',
    r.maravilla !== undefined && cruza(r.maravilla) ? 'la Maravilla' : '',
  ].filter(Boolean);
}

export type CategoriaAviso = 'combate' | 'diplomacia' | 'movimientos' | 'inteligencia' | 'economia' | 'aedas' | 'orden';
/** Orden y nombre de las categorías en el panel. */
export const CATEGORIAS: readonly (readonly [CategoriaAviso, string])[] = [
  ['combate', 'Combate'], ['diplomacia', 'Diplomacia'], ['orden', 'Orden'], ['movimientos', 'Ejércitos'], ['inteligencia', 'Espías'], ['economia', 'Bienes y tropas'], ['aedas', 'Aedas y saber'],
];

export interface EntradaAviso {
  version: number;
  /** Fecha de mundo del evento (ISO), si el backend la manda. */
  momento?: string;
  texto: string;
  /** `peligro` = te atacaron; `combate` = un combate tuyo; `baja` = te retiraron tropa; `mirada` = alguien te observó. */
  clase: 'peligro' | 'combate' | 'baja' | 'mirada';
  informe?: InformeDeCombate;
  /** `escuadra.combatio` con números (batalla 0): su informe es el de otra entrada del mismo instante (`informeDe`). */
  buscaInforme?: boolean;
  /** Cabecera de la línea («Te observaron»); sin ella, la del panel por `clase`. */
  titulo?: string;
  categoria: CategoriaAviso;
  /** Urgente: pide decisión o es grave. Hace toast, no se agrupa y sale arriba. */
  urgente: boolean;
  leido: boolean;
  /** Cuántos avisos iguales (misma `clave`) se han fundido en esta línea. */
  veces: number;
  /** Tipo + origen: solo los NO urgentes con `clave` se agrupan. */
  clave?: string;
  /** Dónde ocurrió, para «Ver en el mapa» (en unidades del mapa). */
  punto?: { x: number; y: number };
  /** Primera y última llegada, en hora real (ms): el rango se enseña como horas, que no cambian con el reloj del panel. */
  desde: number;
  hasta: number;
}
/** Lo que aporta cada rama de `procesar`; `anotar` rellena el resto. */
type AvisoNuevo = Pick<EntradaAviso, 'version' | 'momento' | 'texto' | 'clase' | 'categoria' | 'urgente'> & Partial<Pick<EntradaAviso, 'titulo' | 'clave' | 'informe' | 'buscaInforme' | 'punto'>>;
type Modo = 'vivo' | 'recuperado';

let ultimaVersion: number | null = null;
let historial: EntradaAviso[] = [];
let clave = '';
let temporizador: ReturnType<typeof setTimeout> | undefined;
/** Toast de aviso en pantalla: el último texto y cuántos urgentes más llegaron mientras tanto (se funden en uno en vez de pisarse). */
let toastActual: { texto: string; extra: number } | null = null;
const oyentes = new Set<() => void>();
/** La medalla del héroe que llevabas la última vez que se miró. */
let medallaPuesta: ProyeccionJugador['heroe']['medalla'];
/** La experiencia de la última batalla: su hecho llega junto al del combate, antes o después. */
let experienciaDe: { momento?: string; gana: NonNullable<InformeDeCombate['experiencia']> } | null = null;
/** Quien quiera enseñar un briefing nada más llegar (lo pone `main.ts`). */
let alInforme: ((informe: InformeDeCombate) => void) | null = null;

export function alLlegarInforme(cb: (informe: InformeDeCombate) => void): void { alInforme = cb; }
export function alCambiarAvisos(cb: () => void): void { oyentes.add(cb); }
/** El informe de una entrada: el suyo o, si lo busca, el de la entrada con informe del mismo instante; si no está, ninguno. */
export const informeDe = (a: EntradaAviso | undefined): InformeDeCombate | undefined => a?.informe ?? (a?.buscaInforme && a.momento ? historial.find((x) => x.informe && x.momento === a.momento)?.informe : undefined);
export const historialDeAvisos = (): readonly EntradaAviso[] => historial;
/** Cuenta GRUPOS (líneas), no eventos. */
export const avisosNoLeidos = (): number => historial.filter((a) => !a.leido).length;
export const hayPeligroSinLeer = (): boolean => historial.some((a) => !a.leido && a.clase === 'peligro');
const cambia = (): void => { guardar(); oyentes.forEach((cb) => cb()); };
/** Da por vistos los avisos que digas. */
export function marcarAvisosLeidos(cuales: (a: EntradaAviso) => boolean = () => true): void {
  const pendientes = historial.filter((a) => !a.leido && cuales(a));
  pendientes.forEach((a) => { a.leido = true; });
  if (pendientes.length) cambia();
}
/** Quita del historial los avisos que digas. */
export function borrarAvisos(cuales: (a: EntradaAviso) => boolean): void {
  const quedan = historial.filter((a) => !cuales(a));
  if (quedan.length === historial.length) return;
  historial = quedan;
  cambia();
}

function guardar(): void {
  try { localStorage.setItem(clave, JSON.stringify({ ultimaVersion, historial })); } catch { /* sin almacenamiento: el historial dura lo que la pestaña */ }
}

/** Carga el historial guardado de esta partida y héroe. Devuelve la versión hasta la que ya se había avisado, o 0. Si la partida va por detrás de lo guardado, es otra: empieza de cero. */
function cargar(gameId: string, heroeId: string, version: number): number {
  clave = `bac_avisos_${gameId}_${heroeId}`;
  try {
    const g = JSON.parse(localStorage.getItem(clave) ?? 'null') as { ultimaVersion?: number; noLeidos?: number; historial?: Partial<EntradaAviso>[] } | null;
    // shortcut: una partida nueva que ya va por delante de lo guardado no se nota; cuando el motor mande un id de partida, que vaya en la clave.
    if ((g?.ultimaVersion ?? 0) > version) { historial = []; return 0; }
    // Lo guardado antes de J4 no trae categoría ni urgencia: se deducen de la clase; y eran no leídos los `noLeidos` primeros.
    historial = (g?.historial ?? []).map((a, i) => ({
      version: 0, texto: '', clase: 'mirada', ...a,
      categoria: a.categoria ?? (a.clase === 'baja' ? 'economia' : a.clase === 'peligro' || a.clase === 'combate' ? 'combate' : 'inteligencia'),
      urgente: a.urgente ?? (a.clase === 'peligro' || a.clase === 'combate'),
      leido: a.leido ?? i >= (g?.noLeidos ?? 0),
      veces: a.veces ?? 1,
      desde: a.desde ?? 0,
      hasta: a.hasta ?? 0,
    }));
    return g?.ultimaVersion ?? 0;
  } catch {
    historial = [];
    return 0;
  }
}

/** Un aviso flotante que vale en cualquier pantalla (`.aviso-global`), bajo lo que corre prisa. */
export function mostrar(texto: string, peligro = false): void {
  let el = document.querySelector<HTMLElement>('.aviso-global');
  if (!el) {
    el = document.createElement('div');
    el.className = 'aviso-global';
    el.setAttribute('role', 'status');
    pilaDeAvisos().append(el);
  }
  el.classList.toggle('peligro', peligro);
  el.textContent = texto;
  el.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { el!.hidden = true; toastActual = null; }, 8000);
}

/** Toast de un aviso urgente: si ya hay otro en pantalla no lo pisa, sino que se actualiza con «· +N más en Avisos». */
function toastDeAviso(texto: string, peligro: boolean): void {
  const visible = toastActual !== null && document.querySelector<HTMLElement>('.aviso-global')?.hidden === false;
  if (!visible) { toastActual = { texto, extra: 0 }; mostrar(texto, peligro); return; }
  toastActual!.extra++;
  mostrar(`${toastActual!.texto} · +${toastActual!.extra} más en Avisos`, peligro || document.querySelector('.aviso-global')?.classList.contains('peligro') === true);
}

/** Olvida el cursor y el historial en memoria (al cambiar de partida o cerrar sesión): el siguiente refresco vuelve a cargarlos. */
export function reiniciarAvisos(): void {
  ultimaVersion = null;
  historial = [];
  clave = '';
  medallaPuesta = undefined;
  oyentes.forEach((cb) => cb());
}

/**
 * Anota un aviso en el historial. Los de baja urgencia con la misma `clave` se funden en la línea anterior (contador + rango de horas, y vuelve
 * arriba como no leída); los urgentes van siempre aparte. Hace toast solo si es urgente y llega en vivo (`peligro` lo pinta en terracota).
 */
export function anotar(a: AvisoNuevo, modo: Modo, peligro = false): void {
  const instante = estadoCliente.proyeccionUltima?.instante, ahora = modo === 'recuperado' && a.momento && instante !== undefined ? fechaReal(Date.parse(a.momento), instante) : Date.now();
  const previa = a.clave && !a.urgente ? historial.findIndex((x) => x.clave === a.clave) : -1;
  const antes = previa >= 0 ? historial.splice(previa, 1)[0] : undefined;
  historial.unshift({ ...a, leido: false, veces: (antes?.veces ?? 0) + 1, desde: antes?.desde || ahora, hasta: ahora });
  if (modo === 'vivo' && a.urgente) toastDeAviso(a.texto, peligro);
}

/**
 * La deserción por hambre (`tropas.desercion`, con `heroeId` desde el backend 2026-10-07): una columna sin ración pierde moral y, a 0, deserta un
 * 5 % por minuto. Llega un evento por escuadra y minuto, así que los de una tanda se juntan en un solo aviso.
 */
function avisarDeDesercion(eventos: readonly EventoDominio[], heroeId: string, modo: Modo): void {
  const porEscuadra = new Map<string, number>();
  let ultimo: EventoDominio | undefined;
  for (const e of eventos) {
    const p = e.payload as { heroeId?: string; escuadronNombre?: string; desertores?: number } | undefined;
    if (e.codigo !== 'tropas.desercion' || p?.heroeId !== heroeId) continue;
    porEscuadra.set(p.escuadronNombre ?? 'una escuadra', (porEscuadra.get(p.escuadronNombre ?? 'una escuadra') ?? 0) + (p.desertores ?? 0));
    ultimo = e;
  }
  if (!ultimo) return;
  const texto = `Desertan por hambre (sin víveres, moral a 0): ${[...porEscuadra].map(([n, d]) => `${n} −${d}`).join(', ')}. Pasa trigo del carro a tus víveres.`;
  anotar({ version: ultimo.version, momento: ultimo.momento, texto, clase: 'baja', titulo: 'Deserción', categoria: 'combate', urgente: true }, modo, true);
}

// --- bloque J1: alianza, vasallaje y acuerdo comercial con aceptación (backend 2026-10-09). Los eventos llegan a todos: solo se avisa a las Facciones implicadas.
function avisoDeRelacion(e: EventoDominio): { texto: string; pideDecision: boolean } | null {
  const p = e.payload as { tipo?: string | number; faccionAId?: string; faccionBId?: string; faccionId?: string; expiraEn?: number; propuestaId?: string; relacionId?: string } | undefined;
  const proy = estadoCliente.proyeccionUltima;
  if (!proy?.faccionId || !p?.faccionAId || !p.faccionBId || !(e.codigo.startsWith('diplomacia.relacion_') || e.codigo === 'diplomacia.acuerdo_roto')) return null;
  const nombre = (id: string) => proy.facciones.find((f) => f.id === id)?.nombre ?? proy.directorioFacciones?.find((f) => f.id === id)?.nombre ?? id;
  // El motor manda el tipo como número (0 alianza, 1 vasallaje, 2 acuerdo comercial) solo en la propuesta; al resolverla se busca en la relación que nace o en la propuesta.
  const tipo = typeof p.tipo === 'number' ? ({ 0: 'alianza', 1: 'vasallaje', 2: 'comercio' } as Record<number, string>)[p.tipo]
    : p.tipo ?? proy.relaciones?.find((r) => r.id === p.relacionId)?.tipo ?? proy.propuestasRelacion?.find((x) => x.id === p.propuestaId)?.tipo;
  const que = tipo === 'alianza' ? 'la alianza' : tipo === 'vasallaje' ? 'el vasallaje' : tipo === 'comercio' ? 'el acuerdo comercial' : 'la propuesta';
  const soyA = p.faccionAId === proy.faccionId;
  const soyB = p.faccionBId === proy.faccionId;
  switch (e.codigo) {
    case 'diplomacia.relacion_propuesta':
      return soyB ? { texto: `${nombre(p.faccionAId)} te propone ${tipo === 'alianza' ? 'una alianza' : tipo === 'comercio' ? 'un acuerdo comercial' : 'un vasallaje'}: decide en la pestaña Facción (solo tu Rey responde)${p.expiraEn ? `, ${plazo(p.expiraEn, proy.instante)}` : ''}.`, pideDecision: true } : null;
    case 'diplomacia.relacion_aceptada':
      return soyA || soyB ? { texto: `${nombre(p.faccionBId)} acepta ${que} de ${nombre(p.faccionAId)}.`, pideDecision: false } : null;
    case 'diplomacia.relacion_rechazada':
      return soyA ? { texto: `${nombre(p.faccionBId)} rechaza ${que} que le proponías.`, pideDecision: false } : null;
    case 'diplomacia.relacion_retirada':
      return soyB ? { texto: `${nombre(p.faccionAId)} retira ${que} que te proponía.`, pideDecision: false } : null;
    case 'diplomacia.acuerdo_roto': {
      // `faccionId`: quien lo rompió; ausente si lo acabó la guerra, una anexión o una fusión.
      if (!soyA && !soyB) return null;
      const otra = nombre(soyA ? p.faccionBId : p.faccionAId);
      return { texto: !p.faccionId ? `Se acaba el acuerdo comercial con ${otra}.` : p.faccionId === proy.faccionId ? `Rompes el acuerdo comercial con ${otra}.` : `${otra} rompe el acuerdo comercial contigo.`, pideDecision: false };
    }
    default: return null;
  }
}

/** Que tu Facción entre en guerra, te ofrezcan la paz o se firme. */
function avisoDeGuerra(e: EventoDominio): ReturnType<typeof avisoDeRelacion> {
  const proy = estadoCliente.proyeccionUltima, mia = proy?.faccionId, p = (e.payload ?? {}) as { atacanteId?: string; contraId?: string; arrastradas?: string[]; faccionAId?: string; faccionBId?: string; faccionId?: string };
  if (!mia) return null;
  const n = (id = ''): string => nombreDeFaccion(proy, id), otra = n(p.faccionAId === mia ? p.faccionBId : p.faccionAId);
  if (e.codigo === 'diplomacia.guerra_declarada') {
    const texto = p.contraId === mia ? `${n(p.atacanteId)} os declara la guerra.` : p.atacanteId === mia ? `Declaráis la guerra a ${n(p.contraId)}.`
      : p.arrastradas?.includes(mia) ? `${n(p.atacanteId)} declara la guerra a ${n(p.contraId)} y vuestros tratos os meten en ella.` : null;
    return texto ? { texto, pideDecision: false } : null;
  }
  if ((p.faccionAId !== mia && p.faccionBId !== mia) || (e.codigo === 'diplomacia.paz_propuesta' && p.faccionId === mia)) return null;
  return e.codigo === 'diplomacia.paz_propuesta' ? { texto: `${otra} os ofrece la paz.`, pideDecision: true } : e.codigo === 'diplomacia.paz_firmada' ? { texto: `Paz con ${otra}: se acabó la guerra.`, pideDecision: false } : null;
}

/** Anota un evento del backend en el historial (y avisa si es nuevo). `silencioso`: lo ocurrido mientras no mirabas, sin toast ni briefing. */
/** Los de descontento que se han visto en la proyección: al dispersarse ya no están en ella y el hecho no dice su origen. */
const descontentosVistos = new Set<string>();

/** El nombre de la plaza `id` si estás dentro o tienes cargo en ella (a quien avisan los hechos del orden de una plaza); `null` si no. */
function plazaConVoz(id: string): string | null {
  const proy = estadoCliente.proyeccionUltima;
  const propia = [...(proy?.asentamientos ?? []), ...(proy?.plazasPropias ?? [])].find((x) => x.id === id);
  const dentro = proy?.heroe.ubicacion.tipo === 'asentamiento' && proy.heroe.ubicacion.asentamientoId === id;
  if (!proy || !(dentro || Object.values(propia?.cargos ?? {}).includes(proy.heroeId))) return null;
  return propia?.nombre ?? proy.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? 'tu plaza';
}

/** La plaza de tu Facción con ese id, con su nombre y dónde está: a quien avisan el levantamiento y la plaza tomada (a todos los de la Facción dueña, no solo a quien está dentro). */
function plazaDeTuFaccion(id: string): { nombre: string; punto: { x: number; y: number } } | null {
  const proy = estadoCliente.proyeccionUltima;
  const plaza = proy && [...proy.asentamientos, ...(proy.plazasPropias ?? []), ...proy.asentamientosAvistados].find((x) => x.id === id);
  return plaza && plaza.faccionId === proy.faccionId ? { nombre: plaza.nombre ?? 'tu plaza', punto: plaza.posicion } : null;
}

/** Quién pierde la silla por llevar días fuera y a quién pasa; sin heredero, queda vacía. */
function textoDeRelevo(p: ProyeccionJugador, q: { heroeId?: string; cargo: string; relevadoId?: string }, plazaId = ''): string {
  const rey = q.cargo === 'rey', silla = rey ? 'el trono' : `la silla de ${CARGOS[q.cargo as keyof typeof CARGOS]?.nombre ?? q.cargo} de ${plazaDeTuFaccion(plazaId)?.nombre ?? 'una plaza'}`;
  const pasa = !q.heroeId ? 'y queda vacía' : q.heroeId === p.heroeId ? 'y pasa a ti' : `y pasa a ${nombreDeHeroe(p, q.heroeId)}`;
  return q.relevadoId === p.heroeId ? `Pierdes ${silla} por llevar días fuera, ${pasa}.` : `${nombreDeHeroe(p, q.relevadoId ?? '')} lleva días fuera: pierde ${silla}, ${pasa}.`;
}

/** Los hechos del levantamiento y de la plaza tomada que se avisan en la lista (las convocatorias de batalla, además, con su toast). */
const CODIGOS_DE_REBELDES = new Set(['orden.levantamiento_convocado', 'orden.levantamiento_cancelado', 'orden.levantamiento_empieza', 'orden.levantamiento_sofocado', 'orden.plaza_tomada', 'orden.retoma_fallida', 'orden.plaza_retomada']);
/** Los que son urgentes: la convocatoria, el comienzo y la caída de la plaza. */
const URGENTES_DE_REBELDES = new Set(['orden.levantamiento_convocado', 'orden.levantamiento_empieza', 'orden.plaza_tomada']);
/** Por qué se cancela un levantamiento (`causa` de `orden.levantamiento_cancelado`). */
const TEXTO_DE_CANCELACION: Record<number, string> = { 2: 'la plaza cambió de dueño', 3: 'la plaza cayó en ruina' };

/** Lo que dice el aviso de un hecho del levantamiento o de la plaza tomada; las cifras (el aviso y la calma) salen de las reglas del orden. */
export function textoDeRebeldes(codigo: string, plaza: string, q: Record<string, unknown>): string | null {
  const l = reglas()?.levantamiento;
  const en = (minutos: number | undefined): string => (minutos === undefined ? 'poco' : textoEnTiempoReal(minutos * 60_000));
  switch (codigo) {
    case 'orden.levantamiento_convocado': return `Los rebeldes de ${plaza} se levantarán en ${en(l?.avisoMinutos)}. Llegan aunque suba el Orden: hay que vencerlos.`;
    case 'orden.levantamiento_cancelado': return `Se cancela el levantamiento de ${plaza}: ${TEXTO_DE_CANCELACION[Number(q.causa)] ?? 'ya no se levantan'}.`;
    case 'orden.levantamiento_empieza': return `¡Los rebeldes asaltan ${plaza}! Defiéndela.`;
    case 'orden.levantamiento_sofocado': return `${plaza} sofoca el levantamiento: los rebeldes no lo intentarán de nuevo en ${en(l?.calmaMinutos)}.`;
    case 'orden.plaza_tomada': return `Los rebeldes toman ${plaza}: no produce ni se administra hasta que la retomes.`;
    case 'orden.retoma_fallida': return `Los rebeldes aguantan: no retomas ${plaza}.`;
    case 'orden.plaza_retomada': return `Retomas ${plaza}: vuelve a funcionar y la gente se anima unas horas.`;
    default: return null;
  }
}

const CODIGOS_DE_INCIDENTE = new Set(['orden.resistencia', 'orden.resistencia_fin', 'orden.ocupacion', 'orden.ocupacion_rechazada', 'orden.liberada', 'orden.recuperacion_fallida']);

/** Lo que dice un aviso de resistencia u ocupación (`estructura`: «Mina de cobre», «la aldea», «la atalaya»…; `q.causa` de `orden.liberada`: 0 administrativa, 1 conquista, 2 ruina, 3 batalla). */
export function textoDeIncidente(codigo: string, estructura: string, plaza: string, q: Record<string, unknown>): string | null {
  const de = `${estructura} de ${plaza}`;
  switch (codigo) {
    case 'orden.resistencia': return `${de} se pone en resistencia: ${Number(q.tipo) === 1 ? 'resta orden, la comida no se toca' : 'produce la mitad'}.`;
    case 'orden.resistencia_fin': return `${de} deja la resistencia y vuelve a trabajar.`;
    case 'orden.ocupacion': return `Los rebeldes ocupan ${de} (gravedad ${Number(q.gravedad ?? 0)} de 4).`;
    case 'orden.ocupacion_rechazada': return `La guarnición de ${plaza} rechaza a los rebeldes que intentaban ocupar ${estructura}.`;
    case 'orden.liberada': return `${de} queda libre: ${TEXTO_DE_LIBERACION[Number(q.causa)] ?? 'ya no la ocupan'}.`;
    case 'orden.recuperacion_fallida': return `Los rebeldes aguantan: no recuperas ${de}.`;
    default: return null;
  }
}

export function procesar(e: EventoDominio, heroeId: string, modo: Modo): void {
  const silencioso = modo !== 'vivo';
  const base = { version: e.version, momento: e.momento };
  if (CODIGOS_DE_AVISO.has(e.codigo)) {
    // Intel: informativo, se agrupa por tipo y plaza (o columna/caravana) de origen.
    const titulo = e.codigo === 'asentamiento.informe_pedido' ? 'Pidieron tu plano' : 'Te observaron';
    anotar({ ...base, texto: e.mensaje, clase: 'mirada', titulo, categoria: 'inteligencia', urgente: false, clave: `${e.codigo}|${e.asentamientoId ?? ''}` }, modo);
    return;
  }
  if (e.codigo.startsWith('cerco.')) {
    const proy = estadoCliente.proyeccionUltima, x = proy && avisoDeCerco(e, proy), q = (e.payload ?? {}) as { x?: number; y?: number; cercoId?: string };
    if (!silencioso) anotarFinal(e);
    if (x) anotar({ ...base, texto: x.texto, clase: x.clase, titulo: x.titulo, categoria: 'combate', urgente: x.urgente, clave: `${e.codigo}|${q.cercoId ?? ''}|${e.version}`, punto: q.x !== undefined && q.y !== undefined ? { x: q.x / 1000, y: q.y / 1000 } : undefined }, modo, x.peligro);
    return;
  }
  if (e.codigo.startsWith('convocatoria.')) {
    // Ejército en preparación dentro de un lugar (backend 2026-10-08): llegan al Líder y a cada integrante (`heroesIds`).
    const p = e.payload as { heroeId?: string; liderId?: string; heroesIds?: string[]; expiraEn?: number } | undefined;
    const proy = estadoCliente.proyeccionUltima;
    const quien = proy && p?.heroeId ? nombreDeHeroe(proy, p.heroeId) : 'Un héroe';
    const mio = p?.heroeId === heroeId;
    const meToca = mio || p?.liderId === heroeId || (p?.heroesIds ?? []).includes(heroeId);
    let texto: string | null = null;
    switch (e.codigo) {
      case 'convocatoria.unido': texto = mio ? 'Te has unido al ejército en preparación: esperad a que su Líder pulse «Salir con el ejército».' : meToca ? `${quien} se une al ejército en preparación.` : null; break;
      case 'convocatoria.seleccion_cambiada': texto = !mio && meToca ? `${quien} cambia su tropa en el ejército en preparación.` : null; break;
      case 'convocatoria.union_rechazada': texto = mio ? 'El Líder ha rechazado tu petición de unirte al ejército.' : null; break;
      case 'convocatoria.separado': texto = !mio && meToca ? `${quien} se separa del ejército en preparación.` : null; break;
      case 'convocatoria.cancelada': texto = meToca ? 'El Líder ha cancelado la salida del ejército: seguís dentro.' : null; break;
      case 'convocatoria.partio': texto = meToca ? 'El ejército sale: su Líder lo dirige con clics en el mapa.' : null; break;
    }
    if (!texto) return;
    anotar({ ...base, texto, clase: 'mirada', titulo: 'Ejército en preparación', categoria: 'movimientos', urgente: false, clave: e.codigo }, modo);
    return;
  }
  if (e.codigo === 'heroe.nivel_subio') {
    // Tu héroe sube de nivel (motor c82d6ed, `emitir_propio`: solo lo oye él): una vez aunque cruce varios, con el nivel nuevo. Hasta el 30 trae
    // Liderazgo y un punto de atributo.
    const p = (e.payload ?? {}) as { nivel?: number };
    anotar({ ...base, texto: textoDeNivelSubido(Number(p.nivel ?? 0)), clase: 'mirada', titulo: 'Nivel', categoria: 'economia', urgente: true, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'heroe.botin') {
    // Los objetos que llegan sin pedirlo (motor 457c278, Objetos_Del_Heroe §3.7; solo lo oye el héroe): a la mochila, al almacén si no cabía o perdidos.
    anotar({ ...base, texto: textoDeBotinDeObjetos((e.payload ?? {}) as Record<string, unknown>), clase: 'mirada', titulo: 'Botín', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'heroe.objeto_usado') {
    const payload = (e.payload ?? {}) as Record<string, unknown>;
    anotar({ ...base, texto: textoDeObjetoUsado(payload, estadoCliente.proyeccionUltima?.heroe.escuadrones ?? []), clase: 'mirada', titulo: 'Objeto', categoria: 'economia', urgente: Boolean(payload.montura), clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'heroe.experiencia_de_batalla') {
    const d = (e.payload ?? {}) as { ganada?: number; medalla?: number }, gana = { ganada: Number(d.ganada ?? 0) / 1000, medalla: Number(d.medalla ?? 0) / 1000 };
    if (gana.ganada <= 0) return;
    experienciaDe = { momento: e.momento, gana };
    const informe = historial.find((a) => a.informe && a.momento === e.momento)?.informe;
    if (informe) informe.experiencia = gana;
    return;
  }
  // El equipo nuevo ya se ve en la Base: el hecho no necesita aviso.
  if (e.codigo === 'heroe.equipo_cambiado') return;
  // La Armería (0.207.0, motor 457c278): lo comprado, vendido y forjado, y quién abre o cierra la forja de una plaza de tu Facción.
  if (e.codigo === 'heroe.objeto_comprado' || e.codigo === 'heroe.objeto_vendido' || e.codigo === 'heroe.objeto_forjado' || e.codigo === 'asentamiento.forja_configurada') {
    const proy = estadoCliente.proyeccionUltima;
    const nombrePlaza = (n: string): string => {
      const id = n.startsWith('as-') ? n : `as-${n}`;
      return proy?.asentamientos.find((x) => x.id === id)?.nombre ?? proy?.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? proy?.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre ?? 'una plaza';
    };
    const datos = (e.payload ?? {}) as Record<string, unknown>;
    // la calidad que salió, para la ficha de la pieza recién forjada (la pieza no la lleva: solo sus cifras ya multiplicadas)
    if (e.codigo === 'heroe.objeto_forjado' && datos.pieza !== undefined && datos.calidad !== undefined) anotarCalidadDeForja(String(datos.pieza), Number(datos.calidad));
    const texto = textoDeHechoArmeria(e.codigo, datos, nombrePlaza);
    if (texto) anotar({ ...base, texto, clase: 'mirada', titulo: e.codigo === 'asentamiento.forja_configurada' ? 'Forja' : 'Armería', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo.startsWith('encargo.')) {
    const q = (e.payload ?? {}) as { encargoId?: string; heroeId?: string }, proy = estadoCliente.proyeccionUltima, x = proy && avisoDeEncargo(proy, e.codigo, q);
    if (x) anotar({ ...base, ...x, clase: 'mirada', categoria: 'economia', clave: `${e.codigo}|${q.encargoId ?? ''}` }, modo);
    return;
  }
  if (e.codigo === 'mision.cumplida' || e.codigo === 'mision.reclamada') {
    // Misiones (motor, mecánica 49): `mision` y `dueno` (`heroe-N`, `as-N`, `f-N`). Al reclamar (recompensas flexibles, motor 168a3be), solo
    // lo que se dio: `participacion` (la de cada uno), `xp` y `oro` en milésimas, `recursos` ([recurso, milésimas]) y `escuadras` ([tropa, soldados, id]).
    const p = e.payload as { mision?: string; dueno?: string; participacion?: number; oro?: number; monedas?: number; xp?: number; recursos?: [string, number][]; escuadras?: [string, number, string][] } | undefined;
    const { titulo } = textoDeMision(p?.mision ?? '');
    const deQuien = p?.dueno?.startsWith('as-') ? ' de la plaza' : p?.dueno?.startsWith('f-') ? ' de la Facción' : '';
    const cumplida = e.codigo === 'mision.cumplida';
    const dado = [
      ...(p?.participacion ? [`+${p.participacion} de participación`] : []),
      ...(p?.xp ? [`+${Math.round(p.xp / 1000)} XP de Facción`] : []),
      ...(p?.oro ? [`+${Math.round(p.oro / 1000)} oro`] : []),
      ...(p?.monedas ? [`+${p.monedas} monedas`] : []),
      ...(p?.recursos ?? []).map(([r, n]) => `+${Math.round(n / 1000)} ${(RECURSO_NOMBRE[r] ?? r).toLowerCase()}`),
      ...(p?.escuadras ?? []).map(([t, n]) => `+${n} ${tropasReclutables()?.find((x) => x.id === t)?.nombre ?? t} en tu campamento`),
    ];
    const premio = dado.join(', ') || 'Recompensa';
    const texto = cumplida ? `¡Misión${deQuien} cumplida: ${titulo}! Reclama la recompensa en Misiones.` : `${premio} por la misión${deQuien} «${titulo}».`;
    anotar({ ...base, texto, clase: 'mirada', titulo: cumplida ? 'Misión cumplida' : 'Recompensa de misión', categoria: 'economia', urgente: cumplida, clave: `${e.codigo}|${p?.dueno ?? ''}|${p?.mision ?? ''}` }, modo);
    return;
  }
  if (e.codigo === 'ejercito.entra_en_campamento') {
    // El ejército entra entero en un campamento y se desarma (backend 2026-10-08): cada uno queda dentro, residente o de visita.
    const p = e.payload as { heroesIds?: string[] } | undefined;
    if (!(p?.heroesIds ?? []).includes(heroeId)) return;
    const texto = 'El ejército ha entrado en el campamento y se ha desarmado: cada uno queda dentro (los que no residen, de visita).';
    anotar({ ...base, texto, clase: 'mirada', titulo: 'Ejército en el campamento', categoria: 'movimientos', urgente: false, clave: e.codigo }, modo);
    return;
  }
  if (e.codigo === 'columna.union_rechazada' || e.codigo === 'columna.union_en_campo') {
    // Unirse en campo: la respuesta, al solicitante. La petición, al Líder, va con su reloj (`prisa.ts`).
    const p = e.payload as { heroeId?: string } | undefined;
    const proy = estadoCliente.proyeccionUltima;
    let texto: string | null = null;
    if (e.codigo === 'columna.union_rechazada' && p?.heroeId === heroeId) texto = 'El Líder ha rechazado tu petición de unirte al ejército.';
    else if (e.codigo === 'columna.union_en_campo' && p?.heroeId === heroeId) {
      const mia = proy?.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === heroeId));
      texto = mia?.formacion
        ? `Te has unido a la formación (${mia.participantes.length}/${MINIMO_FORMACION}): aún no es un ejército, hacen falta ${MINIMO_FORMACION} héroes antes de que se deshaga (${textoEnTiempoReal(mia.formacion.expiraEn - (proy?.instante ?? 0))}).`
        : 'Te has unido al ejército: ahora sigues su destino.';
    }
    if (!texto) return;
    anotar({ ...base, texto, clase: 'mirada', titulo: 'Unirse en campo', categoria: 'movimientos', urgente: false, clave: e.codigo }, modo);
    return;
  }
  if (e.codigo === 'bandidos.caravana_interceptada') {
    // Los bandidos ganan: con `ejercitoId`, la emboscada a la columna que lleva caravanas (también la de Fundación); sin él, el acoso a una caravana
    // suelta. La caravana se pierde con su carga. `bajasEscolta`, en soldados. Si gana la defensa llega `bandidos.campamento_vencido`, que ya avisa.
    const p = (e.payload ?? {}) as { ejercitoId?: string; bajasEscolta?: number };
    const bajas = Number(p.bajasEscolta ?? 0);
    const texto = p.ejercitoId
      ? `Los bandidos os emboscan y se llevan la caravana${bajas ? `; caen ${bajas} de tu tropa` : ''}.`
      : `Los bandidos asaltan una caravana y se la llevan con su carga${bajas ? `; caen ${bajas} de su escolta` : ''}.`;
    anotar({ ...base, texto, clase: 'peligro', titulo: 'Emboscada', categoria: 'combate', urgente: true, clave: `${e.codigo}|${e.version}` }, modo, true);
    return;
  }
  if (e.codigo === 'bandidos.campamento_vencido') {
    // Una columna (o la escolta de una caravana) que lleva caravanas vence la emboscada y el campamento cae (motor 87f74932). Desde la tanda 69 no da
    // oro: madera, piedra y trigo (en milésimas) al carro o a la caravana, y monedas (en unidades) a los héroes.
    const p = (e.payload ?? {}) as { nivel?: number; madera?: number; piedra?: number; trigo?: number; monedas?: number };
    const mil = (n: number | undefined): number => Number(n ?? 0) / 1000;
    const botin = textoDeBotin({ madera: mil(p.madera), piedra: mil(p.piedra), trigo: mil(p.trigo) }, Number(p.monedas ?? 0), 1, '');
    const texto = `Vencéis a los bandidos que os emboscaron${p.nivel ? ` (nivel ${p.nivel})` : ''}: el campamento cae${botin ? ` y os lleváis ${botin}` : ''}.`;
    anotar({ ...base, texto, clase: 'combate', titulo: 'Bandidos', categoria: 'combate', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'construccion.buey_asignado') {
    // El molino de la plaza tiene ya su buey (tanda 69, `asignarBuey`).
    anotar({ ...base, texto: 'El molino de la plaza tiene ya su buey: muele el doble.', clase: 'mirada', titulo: 'Obras', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'construccion.receta_elegida') {
    // Un taller de la plaza cambia de receta (`elegirReceta`): el recurso que produce llega por su índice.
    const producido = RECURSOS_POR_INDICE[Number((e.payload as { insumo?: number } | undefined)?.insumo)];
    const texto = producido ? `Un taller de la plaza hace ahora ${(RECURSO_NOMBRE[producido] ?? producido).toLowerCase()}.` : undefined;
    if (texto) anotar({ ...base, texto, clase: 'mirada', titulo: 'Obras', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo in TU_SITIO_EN_LA_FACCION) {
    const p = (e.payload ?? {}) as { heroeId?: string; faccionId?: string }, proy = estadoCliente.proyeccionUltima;
    if (p.heroeId !== heroeId || !proy) return;
    anotar({ ...base, texto: TU_SITIO_EN_LA_FACCION[e.codigo]!(nombreDeFaccion(proy, p.faccionId ?? '')), clase: 'baja', titulo: 'Facción', categoria: 'diplomacia', urgente: true, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'zona.avanzada_rival') {
    const q = (e.payload ?? {}) as { faccionId?: string; tierraPerdida?: number; x?: number; y?: number }, proy = estadoCliente.proyeccionUltima;
    if (proy) anotar({ ...base, texto: `${nombreDeFaccion(proy, q.faccionId ?? '')} marca una atalaya junto a vuestra frontera. En pie, os quitaría ${miles(Number(q.tierraPerdida ?? 0))} u de tierra.`, clase: 'baja', titulo: 'Frontera', categoria: 'combate', urgente: true, clave: `${e.codigo}|${e.version}`, punto: q.x !== undefined && q.y !== undefined ? { x: Number(q.x) / 1000, y: Number(q.y) / 1000 } : undefined }, modo);
    return;
  }
  if (e.codigo === 'asentamiento.ruinas') {
    const q = (e.payload ?? {}) as { faccionId?: string; nombre?: string; motivo?: string };
    if (q.motivo === 'arrasada' || q.faccionId !== estadoCliente.proyeccionUltima?.faccionId) return; // la arrasada la cuenta el final del cerco
    const porQue = { abandonada: 'nadie volvió a cuidarla', tomada: 'nadie echó a los rebeldes' }[q.motivo ?? ''] ?? 'no había con qué mantenerla';
    anotar({ ...base, texto: `${q.nombre} cae en ruinas: ${porQue}.`, clase: 'baja', titulo: 'Ciudad perdida', categoria: 'diplomacia', urgente: true, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'faccion.abandono_aviso') {
    anotar({ ...base, texto: 'Nadie de la Facción entraba desde hacía días y vuestras ciudades iban a perder niveles. En cuanto vuelve uno, la cuenta se para.', clase: 'baja', titulo: 'Abandono', categoria: 'diplomacia', urgente: true, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'cargo.relevo') {
    const q = (e.payload ?? {}) as { heroeId?: string; cargo: string; faccionId?: string; relevadoId?: string }, proy = estadoCliente.proyeccionUltima;
    if (!proy || q.faccionId !== proy.faccionId) return;
    anotar({ ...base, texto: textoDeRelevo(proy, q, e.asentamientoId), clase: 'baja', titulo: 'Relevo', categoria: 'diplomacia', urgente: [q.heroeId, q.relevadoId].includes(heroeId), clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'decision.elegida') {
    const d = catalogoDeDecisiones()[Number((e.payload as { decision?: number } | undefined)?.decision)], plaza = plazaDeTuFaccion(e.asentamientoId ?? '');
    if (d && plaza) anotar({ ...base, texto: `${plaza.nombre} elige ${d.nombre}, su decisión del nivel ${romano(d.nivel)}: ${enumerar(efectosDe(d).map(([, t]) => t))}.`, clase: 'mirada', titulo: 'Decisión', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'faccion.prestigio') {
    // Tu Facción gana prestigio (tanda 69, Diplomacia_Facciones §3.5b). Los de cada motivo se funden en una línea con su contador; el que cruza un
    // umbral (una alianza más, una estatua, la Maravilla) va suelto y lo dice.
    const p = (e.payload ?? {}) as { ganado?: number; total?: number; motivo?: number };
    const ganado = Number(p.ganado ?? 0);
    const total = Number(p.total ?? 0);
    const por = MOTIVO_DE_PRESTIGIO[Number(p.motivo)];
    const abre = loQueAbreElPrestigio(total - ganado, total);
    const texto = `Tu Facción gana ${ganado} de prestigio${por ? ` por ${por}` : ''} y llega a ${total.toLocaleString('es-ES')}.${abre.length ? ` Ya cabe ${enumerar(abre)}.` : ''}`;
    anotar({ ...base, texto, clase: abre.length ? 'baja' : 'mirada', titulo: 'Prestigio', categoria: 'diplomacia', urgente: false, clave: abre.length ? `${e.codigo}|${e.version}` : `${e.codigo}|${p.motivo ?? ''}` }, modo);
    return;
  }
  if (e.codigo === 'consumo.politica_alimentaria' || e.codigo === 'poblacion.hambruna') {
    // Comida y logística v2.1 (contrato 0.45.0): cambian las raciones de una plaza (la política, por su número en `POLITICAS_ALIMENTARIAS`) o muere gente de hambre.
    const proy = estadoCliente.proyeccionUltima;
    const id = e.asentamientoId ?? '';
    const plaza = proy?.asentamientos.find((x) => x.id === id)?.nombre ?? proy?.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? 'tu plaza';
    const p = (e.payload ?? {}) as Record<string, number>;
    if (e.codigo === 'consumo.politica_alimentaria') {
      const politica = ordenPoliticas()[Number(p.politica)];
      const texto = `Cambian las raciones de ${plaza}: ${politica ? NOMBRE_POLITICA[politica] : 'otra política'}.`;
      anotar({ ...base, texto, clase: 'mirada', titulo: 'Raciones', categoria: 'economia', urgente: false, clave: `${e.codigo}|${id}|${e.version}` }, modo);
      return;
    }
    const muertos = [['pesants', 'campesino', 'campesinos'], ['artesanos', 'artesano', 'artesanos'], ['nobleza', 'noble', 'nobles']]
      .filter(([k]) => Number(p[k!] ?? 0) > 0).map(([k, uno, varios]) => { const n = Number(p[k!]); return `${n} ${n === 1 ? uno : varios}`; });
    if (!muertos.length) return;
    anotar({ ...base, texto: `Mueren de hambre en ${plaza}: ${enumerar(muertos)}.`, clase: 'baja', titulo: 'Hambre', categoria: 'economia', urgente: true, clave: `${e.codigo}|${id}|${e.version}` }, modo, true);
    return;
  }
  if (e.codigo === 'construccion.obra_cancelada') {
    // Alguien con cargo cancela una obra o mejora en curso (motor 87f74932): no se devuelve nada.
    const p = (e.payload ?? {}) as { mejora?: number };
    const texto = p.mejora ? 'Se ha cancelado una mejora en curso de la plaza: el edificio sigue en su nivel.' : 'Se ha cancelado una obra en curso de la plaza.';
    anotar({ ...base, texto, clase: 'mirada', titulo: 'Obras', categoria: 'economia', urgente: false, clave: `${e.codigo}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'ejercito.caravana_en_casa' || e.codigo === 'ejercito.caravana_soltada') {
    // Una caravana se desengancha de tu columna (motor 854a757e): al entrar en su origen o al dejarla tú dentro de una plaza.
    const texto = textoDeCaravanaDejada(e.codigo, (e.payload ?? {}) as Record<string, unknown>);
    const p = e.payload as { caravana?: number } | undefined;
    anotar({ ...base, texto, clase: 'mirada', titulo: 'Caravanas', categoria: 'economia', urgente: false, clave: `${e.codigo}|${p?.caravana ?? ''}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'comercio.caravana_perdida' || e.codigo === 'comercio.carros_perdidos') {
    // Una caravana de tu plaza se pierde o pierde carros (contrato 0.63.0): a los residentes de su origen y al Líder de la columna que la llevaba.
    const p = (e.payload ?? {}) as Record<string, unknown>;
    const entera = e.codigo === 'comercio.caravana_perdida';
    const punto = p.x !== undefined && p.y !== undefined ? { x: Number(p.x) / 1000, y: Number(p.y) / 1000 } : undefined;
    anotar({ ...base, texto: textoDeCaravanaPerdida(e.codigo, p), clase: 'baja', titulo: entera ? 'Caravana perdida' : 'Carros perdidos', categoria: 'economia', urgente: entera, clave: `${e.codigo}|${String(p.caravanaId ?? '')}|${e.version}`, punto }, modo);
    return;
  }
  if (e.codigo === 'orden.tramo_cambio') {
    // El orden de una plaza cruza un tramo (contrato 0.65.0): solo a quien está dentro o tiene cargo en ella, y solo si el cambio importa (`avisoDeTramo`).
    const plaza = plazaConVoz(e.asentamientoId ?? '');
    if (!plaza) return;
    const p = (e.payload ?? {}) as Record<string, number>;
    const texto = avisoDeTramo(Number(p.antes), Number(p.ahora), plaza);
    if (texto) anotar({ ...base, texto, clase: 'mirada', titulo: 'Orden público', categoria: 'orden', urgente: false, clave: `${e.codigo}|${e.asentamientoId ?? ''}|${e.version}` }, modo);
    return;
  }
  if (e.codigo === 'bandidos.campamento_aparece' || e.codigo === 'bandidos.campamento_disperso') {
    // Un campamento de descontento aparece o se dispersa junto a tu plaza (contrato 0.66.0): mismo criterio que `orden.tramo_cambio`. El hecho no dice de qué origen es, pero solo
    // los de descontento llegan sin punto cuando no se ven; a los demás se les mira en la proyección (si siguen a la vista) o en los que se vieron (`descontentosVistos`).
    // shortcut: uno que aparece y se dispersa entre dos sondeos no se ve en la proyección y no avisa, cuando el hecho traiga el origen.
    const plaza = plazaConVoz(e.asentamientoId ?? '');
    const p = (e.payload ?? {}) as { campamentoId?: string; x?: number; y?: number };
    const sale = e.codigo === 'bandidos.campamento_disperso';
    if (!plaza || !p.campamentoId) return;
    const oculto = p.x === undefined;
    if (oculto || (!sale && estadoCliente.proyeccionUltima?.campamentosBandidos.find((c) => c.id === p.campamentoId)?.origen === 'descontento')) descontentosVistos.add(p.campamentoId);
    if (!descontentosVistos.has(p.campamentoId)) return;
    const punto = !sale && p.x !== undefined && p.y !== undefined ? { x: Number(p.x) / 1000, y: Number(p.y) / 1000 } : undefined;
    anotar({ ...base, texto: sale ? `Se dispersa un campamento de descontento junto a ${plaza}.` : `Aparece un campamento de descontento junto a ${plaza}${oculto ? ', donde nadie vigila' : ''}.`, clase: 'mirada', titulo: 'Orden público', categoria: 'orden', urgente: false, clave: `${e.codigo}|${p.campamentoId}|${e.version}`, punto }, modo);
    return;
  }
  if (e.codigo === 'orden.ocupacion_convocada' || e.codigo === 'orden.recuperacion_convocada' || e.codigo === 'orden.levantamiento_empieza' || e.codigo === 'orden.retoma_convocada') {
    // Los 30 s para defender una estructura o la plaza de los rebeldes, para recuperarla o para retomarla (fases 3 y 4): aviso urgente con reloj, solo en vivo (el resultado llega con los de abajo).
    if (!silencioso) avisarDeConvocatoriaDeOrden(e.codigo, e.payload);
    if (e.codigo !== 'orden.levantamiento_empieza') return;
  }
  if (CODIGOS_DE_REBELDES.has(e.codigo)) {
    const q = (e.payload ?? {}) as Record<string, unknown>;
    const plaza = plazaDeTuFaccion(e.asentamientoId ?? (typeof q.plazaId === 'string' ? q.plazaId : ''));
    const texto = plaza ? textoDeRebeldes(e.codigo, plaza.nombre, q) : null;
    if (!plaza || !texto) return;
    const urgente = URGENTES_DE_REBELDES.has(e.codigo);
    anotar({ ...base, texto, clase: urgente ? 'peligro' : 'mirada', titulo: e.codigo === 'orden.plaza_tomada' ? 'Plaza tomada' : urgente ? 'Levantamiento' : 'Orden público', categoria: 'orden', urgente, clave: `${e.codigo}|${e.asentamientoId ?? ''}|${e.version}`, punto: plaza.punto }, modo);
    return;
  }
  if (CODIGOS_DE_INCIDENTE.has(e.codigo)) {
    const plaza = plazaConVoz(e.asentamientoId ?? '');
    const q = (e.payload ?? {}) as Record<string, unknown>;
    const proy = estadoCliente.proyeccionUltima;
    const ids = { puebloId: typeof q.puebloId === 'string' ? q.puebloId : undefined, avanzadaId: typeof q.avanzadaId === 'string' ? q.avanzadaId : undefined, tipo: q.tipo === undefined ? undefined : Number(q.tipo) };
    const sitio = ids.puebloId ? proy?.pueblos?.find((x) => x.id === ids.puebloId)?.posicion : ids.avanzadaId ? proy?.avanzadas?.find((x) => x.id === ids.avanzadaId)?.posicion : undefined;
    const punto = sitio ?? (q.x !== undefined && q.y !== undefined ? { x: Number(q.x) / 1000, y: Number(q.y) / 1000 } : undefined);
    const texto = plaza ? textoDeIncidente(e.codigo, nombreDeEstructura(proy, ids), plaza, q) : null;
    if (texto) anotar({ ...base, texto, clase: 'mirada', titulo: 'Orden público', categoria: 'orden', urgente: false, clave: `${e.codigo}|${ids.puebloId ?? ids.avanzadaId ?? ''}|${e.version}`, punto }, modo);
    return;
  }
  if (e.codigo === 'heroe.expulsado' && Number((e.payload as Record<string, unknown> | undefined)?.motivo) === 4) {
    // Los rebeldes ocupan el pueblo o la atalaya donde estabas: sales a la puerta (contrato de la fase 3, motivo 4).
    if (!e.heroesIds?.includes(heroeId)) return;
    const q = (e.payload ?? {}) as Record<string, unknown>;
    const ids = typeof q.sitioId === 'string' ? (q.sitioId.startsWith('av-') ? { avanzadaId: q.sitioId, tipo: 2 } : { puebloId: q.sitioId }) : {};
    const proy = estadoCliente.proyeccionUltima;
    const sitio = 'puebloId' in ids ? proy?.pueblos?.find((x) => x.id === ids.puebloId)?.posicion : 'avanzadaId' in ids ? proy?.avanzadas?.find((x) => x.id === ids.avanzadaId)?.posicion : undefined;
    anotar({ ...base, texto: `Los rebeldes ocupan ${nombreDeEstructura(proy, ids)} y te echan: sales a la puerta.`, clase: 'peligro', titulo: 'Orden público', categoria: 'orden', urgente: true, clave: `${e.codigo}|${String(q.sitioId ?? '')}|${e.version}`, punto: sitio }, modo, true);
    return;
  }
  if (e.codigo === 'bandidos.saqueo_convocado') {
    // La caravana se para 30 s y la Facción del defensor puede unirse (contrato 0.66.0): aviso urgente con reloj, solo en vivo (el resultado llega con los de abajo).
    if (!silencioso) avisarDeConvocatoriaDeSaqueo(e.payload);
    return;
  }
  if (e.codigo === 'bandidos.caravana_saqueada' || e.codigo === 'bandidos.saqueo_rechazado') {
    // El saqueo de una caravana (contrato 0.66.0): le roban un porcentaje y sigue, o su escolta rechaza el asalto y cae el campamento (el botín lo cuenta `bandidos.campamento_vencido`).
    const p = (e.payload ?? {}) as Record<string, unknown>;
    const punto = p.x !== undefined && p.y !== undefined ? { x: Number(p.x) / 1000, y: Number(p.y) / 1000 } : undefined;
    const robo = e.codigo === 'bandidos.caravana_saqueada';
    anotar({ ...base, texto: textoDeSaqueo(e.codigo, p), clase: robo ? 'peligro' : 'mirada', titulo: 'Saqueo', categoria: 'combate', urgente: true, clave: `${e.codigo}|${String(p.caravanaId ?? '')}|${e.version}`, punto }, modo, robo);
    return;
  }
  if (CODIGOS_DE_ENCARGO.has(e.codigo)) {
    // Encargos de caravana (motor 2c4bca6, Comercio_Caravanas §12): narración de economía, agrupada por caravana y tipo.
    const texto = textoDeEncargo(e.codigo, (e.payload ?? {}) as Record<string, unknown>);
    if (!texto) return;
    const terminado = e.codigo === 'comercio.encargo_terminado';
    const p = e.payload as { caravana?: number; caravanaId?: string } | undefined;
    anotar({ ...base, texto, clase: 'mirada', titulo: terminado ? 'Encargo terminado' : 'Caravanas', categoria: 'economia', urgente: false, clave: `${e.codigo}|${p?.caravanaId ?? p?.caravana ?? ''}` }, modo);
    return;
  }
  if (e.codigo === 'escuadra.repuesta_a_distancia' || e.codigo === 'escuadra.combatio') {
    const texto = textoDeCedida(e.codigo, (e.payload ?? {}) as Record<string, unknown>, estadoCliente.proyeccionUltima);
    if (!texto) return;
    const combate = e.codigo === 'escuadra.combatio';
    anotar({ ...base, texto, clase: combate ? 'combate' : 'mirada', titulo: combate ? 'Tropa cedida' : 'Reposición', categoria: combate ? 'combate' : 'economia', urgente: false, clave: `${e.codigo}|${e.version}`, buscaInforme: combate && !Number((e.payload as { batalla?: number } | undefined)?.batalla ?? 0) }, modo);
    return;
  }
  if (e.codigo.startsWith('mercenarios.') || e.codigo === 'sequito.repuesto') {
    // Mercenarios por contrato (motor 7aa44b9): la pestaña de la Facción se acuerda de los que acaban, para valorarlos.
    anotarHechoMercenario(e);
    const texto = textoDeHechoMercenario(e.codigo, (e.payload ?? {}) as Record<string, unknown>, estadoCliente.proyeccionUltima);
    if (!texto) return;
    const p = e.payload as { mercenario?: number } | undefined;
    const importante = ['mercenarios.terminado', 'mercenarios.orden_caducada', 'mercenarios.aviso_vencimiento', 'mercenarios.cesion_propuesta', 'mercenarios.mando_nivel'].includes(e.codigo);
    anotar({ ...base, texto, clase: importante ? 'baja' : 'mirada', titulo: 'Mercenarios', categoria: 'diplomacia', urgente: importante, clave: `${e.codigo}|${p?.mercenario ?? ''}|${e.version}` }, modo);
    return;
  }
  if (e.codigo.startsWith('aedas.')) {
    // Los Aedas (Tecnologia_Aedas §6-7): lo que le revelan, le venden o le cantan a tu Facción. Lo que hace aparecer una tecnología, urgente.
    const h = textoDeHechoAeda(e, estadoCliente.proyeccionUltima);
    if (!h) return;
    anotar({ ...base, texto: h.texto, clase: h.importante ? 'baja' : 'mirada', titulo: h.titulo, categoria: 'aedas', urgente: h.importante, clave: `${e.codigo}|${e.version}|${(e.payload as { tecnologia?: string } | undefined)?.tecnologia ?? ''}` }, modo);
    return;
  }
  const relacion = avisoDeRelacion(e) ?? avisoDeGuerra(e);
  if (relacion) {
    // Diplomacia: pocos eventos y todos importan (una propuesta recibida pide decisión): urgentes, con toast propio y sin agrupar.
    anotar({ ...base, texto: relacion.texto, clase: relacion.pideDecision ? 'peligro' : 'baja', titulo: 'Diplomacia', categoria: 'diplomacia', urgente: true }, modo, relacion.pideDecision);
    return;
  }
  const informe = informeDeEvento(e, heroeId, estadoCliente.proyeccionUltima);
  if (!informe) return;
  if (experienciaDe?.momento === e.momento) informe.experiencia = experienciaDe?.gana;
  anotar({ ...base, texto: informe.resumen, clase: informe.teAtacaron ? 'peligro' : 'combate', categoria: 'combate', urgente: true, informe }, modo, informe.teAtacaron);
  if (!silencioso) alInforme?.(informe);
}

/** Se acabó la medalla que llevabas: el motor no lo cuenta, solo deja de mandarla. */
export function avisarDeMedalla(p: ProyeccionJugador): void {
  const antes = medallaPuesta, quedan = medallasDeHeroe(p.heroe).reduce((t, x) => t + x.item.cantidad, 0);
  medallaPuesta = p.heroe.medalla;
  if (!antes || medallaPuesta || antes.hasta > p.instante) return;
  const texto = !quedan ? 'No te quedan más.' : `Tienes ${quedan} más.${motivoDeLugar(p) ? ' Se usan dentro de una plaza, un pueblo o un campamento.' : ''}`;
  anotar({ version: ultimaVersion ?? 0, momento: new Date(antes.hasta).toISOString(), texto, clase: 'mirada', titulo: 'Se acabó tu medalla', categoria: 'economia', urgente: false, clave: 'medalla' }, 'vivo');
  mostrar(`Se acabó tu medalla. ${texto}`);
  cambia();
}

const LUGAR_CEDIDA = ['', 'la plaza', 'el pueblo', 'la avanzada', 'la caravana'];

/** Peticiones_Playtest §4 y §8: el texto de `escuadra.repuesta_a_distancia` y de `escuadra.combatio` (cifras en milésimas; ids numéricos). */
export function textoDeCedida(codigo: string, d: Record<string, unknown>, p: ProyeccionJugador | null): string | null {
  const tropa = String(d.tropa ?? 'tropa').replace(/_/g, ' ');
  if (codigo === 'escuadra.repuesta_a_distancia') {
    const coste = ((d.coste ?? []) as [string, number][]).map(([r, n]) => `${RECURSO_NOMBRE[r] ?? r} ${Number(n) / 1000}`).join(', ');
    return `Repones a distancia ${Number(d.soldados ?? 0)} soldados de una escuadra cedida${coste ? ` (${coste})` : ''}.`;
  }
  if (codigo !== 'escuadra.combatio') return null;
  const lugar = Number(d.lugar ?? 0);
  const nombre = lugar === 1 ? p?.asentamientos.find((a) => a.id === `as-${d.donde}`)?.nombre : lugar === 4 ? (() => { const c = p?.caravanas.find((x) => x.id === `car-${d.donde}`); return c && nombreDeCaravana(c); })() : lugar === 2 ? (() => { const x = p?.pueblos?.find((y) => y.id === `pueblo-${d.donde}`); return x && nombreDePueblo(x); })() : undefined;
  const donde = `${LUGAR_CEDIDA[lugar] ?? 'un lugar'} ${nombre ?? `(${String(d.donde)})`}`;
  const xp = Number(d.experiencia ?? 0) / 1000;
  return `Tu escuadra de ${tropa} combatió en ${donde} y ${d.gana ? 'ganó' : 'perdió'}: ${Number(d.bajas ?? 0)} bajas, +${xp} de experiencia${d.aniquilada ? ', y quedó aniquilada' : ''}.`;
}

const CODIGOS_DE_ENCARGO = new Set(['comercio.encargo_dado', 'comercio.caravana_espera', 'comercio.caravana_carga', 'comercio.caravana_descarga', 'comercio.encargo_terminado', 'comercio.parada_saltada', 'comercio.caravana_sale_de_batalla', 'comercio.encargo_cancelado']);
const DATOS_DE_ENCARGO = new Set(['caravana', 'plaza', 'destino', 'modo', 'carros', 'finPaso', 'tirado', 'aBordo', 'motivo', 'volcado', 'perdido']);

/** El nombre de una caravana de la que solo se tiene el id; si ya no existe, su número. */
const laCaravana = (id: unknown): string => nombreDeCaravana(estadoCliente.proyeccionUltima?.caravanas.find((c) => c.id === id) ?? { id: String(id) });

/** El texto de un hecho del encargo de una caravana; las cifras llegan en milésimas y los recursos, como claves sueltas del payload. */
export function textoDeEncargo(codigo: string, p: Record<string, unknown>): string | null {
  const proy = estadoCliente.proyeccionUltima;
  const num = (k: string): number => Number(p[k] ?? 0) / 1000;
  const cifra = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  const plaza = (k: string): string => {
    const id = String(p[`${k}Id`] ?? `as-${String(p[k] ?? '')}`);
    return proy?.asentamientos.find((x) => x.id === id)?.nombre ?? proy?.asentamientosAvistados.find((x) => x.id === id)?.nombre ?? proy?.asentamientosConocidos.find((x) => x.asentamientoId === id)?.nombre ?? 'una plaza';
  };
  const idCaravana = String(p.caravanaId ?? `car-${String(p.caravana ?? '?')}`);
  const caravana = laCaravana(idCaravana);
  const recursos = Object.entries(p).filter(([k, v]) => !DATOS_DE_ENCARGO.has(k) && Number(v) > 0).map(([k, v]) => `${cifra(Number(v) / 1000)} ${RECURSO_NOMBRE[k]?.toLowerCase() ?? k}`).join(', ');
  const ajena = (k: string): boolean => {
    const id = String(p[`${k}Id`] ?? `as-${String(p[k] ?? '')}`);
    const x = proy?.asentamientos.find((y) => y.id === id) ?? proy?.asentamientosAvistados.find((y) => y.id === id);
    return !!proy && !!x && x.faccionId !== proy.faccionId;
  };
  switch (codigo) {
    case 'comercio.encargo_dado': return `${caravana} recibe ${p.modo === 1 ? 'un envío' : 'una ruta'} hacia ${plaza('destino')}.`;
    case 'comercio.caravana_espera': return `${caravana} espera en ${plaza('plaza')}${recursos ? `: faltan ${recursos}` : ''}.`;
    case 'comercio.caravana_carga': return `${caravana} ${ajena('plaza') ? 'compra' : 'carga'} en ${plaza('plaza')}${recursos ? ` ${recursos}` : ''}.`;
    case 'comercio.caravana_descarga': {
      const tirado = num('tirado');
      return `${caravana} ${ajena('plaza') ? 'vende' : 'descarga'} en ${plaza('plaza')}${recursos ? ` ${recursos}` : ''}${tirado > 0 ? ` (tira ${cifra(tirado)} que no cabe)` : ''}.`;
    }
    case 'comercio.caravana_sale_de_batalla': return `${caravana} sale de la batalla y reanuda su camino.`;
    case 'comercio.encargo_cancelado': {
      // El motor da el motivo y, si falta una orden, el recurso; si la plaza ya no la compra o ya no la vende se mira en la parada de la caravana.
      const c = proy?.caravanas.find((x) => x.id === idCaravana);
      const k = c?.encargo;
      const fuera = k ? [k.destinoAsentamientoId, ...(k.masParadas ?? []).map((m) => m.asentamientoId)] : [];
      const parada = k ? [k.paradaDestino, ...(k.masParadas ?? []).map((m) => m.parada)][fuera.indexOf(String(p.plazaId ?? `as-${String(p.plaza ?? '')}`))] : undefined;
      const recurso = RECURSO_NOMBRE[String(p.recurso ?? '')]?.toLowerCase() ?? String(p.recurso ?? '');
      const lado = parada?.dejar.some((l) => l.recurso === p.recurso) ? 'compra' : parada?.recoger.some((l) => l.recurso === p.recurso) ? 'vende' : 'compra ni vende';
      const motivo = p.motivo === 'sin_acuerdo' ? 'comercia contigo' : p.motivo === 'sin_mercado' ? 'tiene Mercado' : `${lado} ${recurso}`;
      return `La ruta de ${caravana} se canceló: ${plaza('plaza')} ya no ${motivo}; la caravana vuelve a casa.`;
    }
    case 'comercio.parada_saltada': return `${caravana} se salta la parada en ${plaza('plaza')}: ya no vale.`;
    case 'comercio.encargo_terminado': {
      const motivo = ['cumplido', 'cancelado', 'su destino se perdió', 'la caravana fue destruida'][Number(p.motivo ?? 0)] ?? 'terminado';
      const volcado = num('volcado'), perdido = num('perdido');
      return `${caravana} termina su encargo: ${motivo}.${volcado > 0 ? ` Vuelca ${cifra(volcado)} en el almacén.` : ''}${perdido > 0 ? ` Se pierden ${cifra(perdido)}.` : ''}`;
    }
  }
  return null;
}

/** Por qué se perdió una caravana, en boca del jugador (`causa` del hecho o de la ficha de la flota). */
export const TEXTO_CAUSA_PERDIDA: Record<string, string> = {
  batalla: 'la destruyeron en una batalla', sin_camino: 'no encontró camino de vuelta',
  sin_plaza: 'se quedó sin plaza a la que ir', sin_pueblo: 'su pueblo dejó de existir', ruina: 'su plaza cayó en ruina',
};
const CAUSA_POR_NUMERO = ['', 'batalla', '', 'sin_camino', 'sin_plaza', 'sin_pueblo', 'ruina'];

/** El texto de `comercio.caravana_perdida` (la caravana entera) y `comercio.carros_perdidos` (solo unos carros, en una batalla): nombre, causa, carros
 * y carga (en milésimas). */
export function textoDeCaravanaPerdida(codigo: string, p: Record<string, unknown>): string {
  const nombre = String(p.nombre || laCaravana(p.caravanaId));
  const carros = Number(p.carros ?? 0);
  const n = Number(p.carga ?? 0) / 1000;
  const carga = n > 0 ? `${Number.isInteger(n) ? n : n.toFixed(1)} de carga` : '';
  if (codigo === 'comercio.carros_perdidos') return `${nombre} pierde ${carros} ${carros === 1 ? 'carro' : 'carros'} en una batalla${carga ? ` con ${carga}` : ''}; sigue con los demás.`;
  const causa = TEXTO_CAUSA_PERDIDA[CAUSA_POR_NUMERO[Number(p.causa ?? 0)] ?? ''] ?? 'se perdió';
  const lleva = [carros ? `${carros} ${carros === 1 ? 'carro' : 'carros'}` : '', carga].filter(Boolean).join(' y ');
  return `${nombre} se ha perdido: ${causa}.${lleva ? ` Se pierden ${lleva}.` : ''}`;
}

/** El texto de `bandidos.caravana_saqueada` (el porcentaje en ppm y lo robado en milésimas) y `bandidos.saqueo_rechazado`: la caravana por su nombre. Tras una batalla
 * (el saqueo jugado como batalla de caravana, motor del 2026-12-13) trae `carrosPerdidos` en lugar del porcentaje: los carros que se quedaron los bandidos, destruidos. */
export function textoDeSaqueo(codigo: string, p: Record<string, unknown>): string {
  const nombre = laCaravana(p.caravanaId);
  const bajas = Number(p.bajasEscolta ?? 0);
  const escolta = bajas ? `; caen ${bajas} de su escolta` : '';
  const carros = p.carrosPerdidos === undefined ? null : Number(p.carrosPerdidos);
  const perdidos = !carros ? '' : carros === 1 ? 'un carro' : `${carros} carros`;
  if (codigo === 'bandidos.saqueo_rechazado') return `La escolta de ${nombre} rechaza el asalto del campamento de nivel ${Number(p.nivel ?? 0)} y el campamento cae${perdidos ? `, aunque pierde ${perdidos}` : ''}${escolta}.`;
  if (carros !== null) return `Los bandidos saquean ${nombre}${perdidos ? ` y destruyen ${perdidos}` : ''}${escolta}.`;
  const robado = Number(p.robado ?? 0) / 1000;
  const pct = Number(p.porcentaje ?? 0) / 10_000;
  return `Los bandidos saquean ${nombre} y se llevan el ${pct} % de la carga${robado > 0 ? ` (${Number.isInteger(robado) ? robado : robado.toFixed(1)})` : ''}${Number(p.directo ?? 0) ? ', sin escolta que la defienda' : escolta}. Sigue su camino.`;
}

/** El texto de una caravana que deja tu columna: `ejercito.caravana_en_casa` (entra en su origen) o `ejercito.caravana_soltada` (la deja su Líder dentro;
 * con `enCasa`, en su origen). `volcado` (al almacén) y `dejado` (lo que la columna ya no puede llevar y se queda en ella) llegan en milésimas. La de
 * Fundación no trae plaza. */
export function textoDeCaravanaDejada(codigo: string, p: Record<string, unknown>): string {
  const proy = estadoCliente.proyeccionUltima;
  const cifra = (k: string): string => { const n = Number(p[k] ?? 0) / 1000; return Number.isInteger(n) ? String(n) : n.toFixed(1); };
  const id = `car-${String(p.caravana ?? '?')}`;
  const c = proy?.caravanas.find((x) => x.id === id);
  const nombre = c?.tipo === 'construccion' ? 'La Caravana de Fundación' : c?.nombre ?? `La caravana ${id}`;
  const plazaId = `as-${String(p.plaza ?? '')}`;
  const plaza = proy?.asentamientos.find((x) => x.id === plazaId)?.nombre ?? proy?.asentamientosAvistados.find((x) => x.id === plazaId)?.nombre ?? proy?.asentamientosConocidos.find((x) => x.asentamientoId === plazaId)?.nombre ?? plazaId;
  const dejado = Number(p.dejado ?? 0) > 0 ? ` ${cifra('dejado')} que tu columna ya no puede llevar se quedan en ella.` : '';
  if (codigo === 'ejercito.caravana_en_casa' || Number(p.enCasa ?? 0) === 1) {
    return `${nombre} vuelve a la flota de ${plaza}${Number(p.volcado ?? 0) > 0 ? ` y vuelca ${cifra('volcado')} en su almacén` : ''}.${dejado}`;
  }
  if (p.plaza === undefined) return `${nombre} se queda esperando y vuelve a contar su caducidad.`;
  return `${nombre} queda aparcada en ${plaza}.${dejado}`;
}

/** Recorta el historial, lo guarda y avisa a quien pinte (el panel, la insignia). */
export function refrescarAvisos(): void {
  if (historial.length > MAX_HISTORIAL) historial.length = MAX_HISTORIAL;
  guardar();
  oyentes.forEach((cb) => cb());
}

/** Tras cada proyección: pide lo nuevo y avisa. Lo que pasó en tu ausencia, y todo lo de la primera vez, entra en silencio y sin ver. */
export async function avisarDeEventos(gameId: string, version: number): Promise<void> {
  const proy = estadoCliente.proyeccionUltima, heroeId = proy?.heroeId;
  // Los nombres de las demás Facciones llegan con el mapa, después de tu héroe: hasta entonces esperan.
  if (!heroeId || (proy?.faccionId && !proy.directorioFacciones)) return;
  const primera = ultimaVersion === null, desde = ultimaVersion ?? cargar(gameId, heroeId, version);
  if (!primera && version <= desde) return;
  ultimaVersion = version;
  try {
    const eventos = consultarEventos(desde), callado = (e: EventoDominio): boolean => primera || e.enTuAusencia === true;
    for (const modo of ['recuperado', 'vivo'] as const) {
      const suyos = eventos.filter((e) => callado(e) === (modo === 'recuperado'));
      for (const e of suyos) procesar(e, heroeId, modo);
      avisarDeDesercion(suyos, heroeId, modo);
    }
    for (const c of estadoCliente.proyeccionUltima?.campamentosBandidos ?? []) if (c.origen === 'descontento') descontentosVistos.add(c.id);
    refrescarAvisos();
  } catch {
    // Un aviso perdido no es un error del juego: el cursor ya avanzó y la proyección sigue siendo la verdad.
  }
}
