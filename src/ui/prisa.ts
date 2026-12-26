// Lo que corre prisa, en pantalla y con su reloj: las batallas que se convocan (`saqueo.ts`), quien te persigue, quien pide entrar en tu ejército y las preguntas con plazo que hace el motor. Se
// calcula de la proyección en cada pasada; de los hechos en vivo solo se guardan las convocatorias. Lo que se contesta con «no» es lo que pasa si no se elige. Su CSS, en `estilos/avisos.css`.
import { datosSociales, instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import type { Social } from '../contrato/social';
import { dibujoEn } from '../dibujos/dibujos';
import { miColumna, peticionesVivas, tropaDe } from './ejercitos';
import { estadoCliente } from './estadoCliente';
import { nombreDeCaravana } from './flotaLogica';
import { escudo } from './faccionComun';
import { colorDeFaccion, esDeBots, esperaParaEntrar, laFaccion, llena, nombreDeFaccion } from './faccionLogica';
import { pedirEntrar } from './faccionNueva';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { cuantos, escapar } from './piezas';
import { aLaPuerta } from './puerta';
import { convocatoriaDelHecho, convocatoriaDeOrden, esSaqueo, faseDelAviso, faseDelLanzador, fraccionQueQueda, segundosParaEntrar, textoDelAviso, textoDeOrden, veElAviso, veElAvisoDeOrden, type ConvocatoriaDeOrden, type ConvocatoriaDeSaqueo, type FaseDelAviso } from './saqueo';
import { alTocar, persona } from './ventanaPlaza';

type Boton = { texto: string } & ({ orden: string; params: object } | { hacer: (boton: HTMLElement) => void });
export interface Placa {
  clave: string;
  dibujo: string;
  /** La Facción del color de su dibujo; sin ella, la tuya. */
  faccionId?: string;
  titulo: string;
  texto: string;
  /** En vez del dibujo, el muñeco de alguien (HTML). */
  figura?: string;
  /** Es de tu gente: sale también en Compañía. */
  gente?: boolean;
  /** Es un ataque: en rojo. */
  roja?: boolean;
  /** Una puerta que se te abre: en verde. */
  verde?: boolean;
  /** Los segundos que quedan y qué parte del plazo es (0 a 1); sin él, no lleva reloj. */
  reloj?: { segundos: number; parte: number };
  si?: Boton;
  no?: Boton;
  /** Lleva a la ficha de ese ejército en el mapa. */
  ver?: string;
}

/** Las convocatorias que han llegado en vivo. */
const convocadas = new Map<string, { saqueo: ConvocatoriaDeSaqueo } | { orden: ConvocatoriaDeOrden }>();
/** La batalla de tu héroe, a la que se entra solo al acabar la cuenta (en tiempo real). */
let tuBatalla: { titulo: string; segundos: number; hasta: number; entrar: () => void } | null = null;
/** Lo ya contestado, y por qué se rechazó lo que se rechazó. */
const contestadas = new Set<string>(), fallos = new Map<string, string>();

const DE_ORDEN: Record<ConvocatoriaDeOrden['clase'], { dibujo: string; titulo: string; si: string }> = {
  defender: { dibujo: 'levanta', titulo: '¡Rebeldes!', si: 'Unirse' }, recuperar: { dibujo: 'tomada', titulo: 'Vais a recuperarla', si: 'Unirse' },
  levantamiento: { dibujo: 'levanta', titulo: '¡Levantamiento!', si: 'Ir a defenderla' }, retomar: { dibujo: 'tomada', titulo: 'Vais a retomarla', si: 'Unirse' },
};

function deBatalla(p: ProyeccionJugador, ahora: number, battleId: string, c: { saqueo: ConvocatoriaDeSaqueo } | { orden: ConvocatoriaDeOrden }): Placa | null {
  const lanzada = 'orden' in c && (c.orden.clase === 'recuperar' || c.orden.clase === 'retomar') && c.orden.heroeId === p.heroeId;
  const fase: FaseDelAviso = 'saqueo' in c ? faseDelAviso(p, c.saqueo, ahora) : (lanzada ? faseDelLanzador : faseDelAviso)(p, c.orden, ahora);
  if (!fase) return null;
  const x = 'saqueo' in c ? { dibujo: 'bandidos3', titulo: '¡Bandidos!', si: 'Unirse' } : DE_ORDEN[c.orden.clase], unirse = { orden: 'unirseABatalla', params: { heroeId: p.heroeId, battleId } };
  return {
    clave: `batalla:${battleId}`, dibujo: x.dibujo, titulo: x.titulo, texto: fase.fase === 'entrar' ? 'Ya ha empezado.' : 'saqueo' in c ? `${textoDelAviso(p, c.saqueo.caravanaId)}.` : textoDeOrden(p, c.orden), roja: !lanzada,
    ...(fase.fase === 'convocatoria' ? { reloj: { segundos: fase.segundos, parte: fase.fraccion } } : {}),
    ...(lanzada ? { no: { texto: 'Cancelar', orden: 'cancelarBatalla', params: { battleId } } } : { si: { texto: fase.fase === 'entrar' ? 'Entrar' : x.si, ...unirse } }),
  };
}

/** El plazo entero de las preguntas del motor y de las invitaciones, en ms de mundo: solo para el dibujo del reloj. */
const PLAZO = 60_000;
const SIN_RELOJ = 1e9;
/** Las placas de ahora mismo, de la que antes acaba a la que más dura; las que no tienen reloj, detrás. */
export function placasDe(p: ProyeccionJugador, ahora: number, social: Social | null = null): Placa[] {
  const l: Placa[] = [], h = p.heroe, quien = (id: string): string => nombreDeHeroe(p, id);
  const reloj = (hasta: number, plazo = PLAZO): Placa['reloj'] => ({ segundos: segundosParaEntrar(hasta, ahora), parte: Math.min(1, (hasta - ahora) / plazo) });
  if (tuBatalla) {
    const { titulo, segundos, hasta, entrar } = tuBatalla, quedan = Math.max(0, Math.ceil((hasta - Date.now()) / 1000));
    l.push({ clave: 'tuya', dibujo: 'batalla', roja: true, titulo, texto: 'Entras solo cuando acabe la cuenta.', reloj: { segundos: quedan, parte: quedan / segundos }, si: { texto: 'Entrar', hacer: entrar } });
  }
  for (const [id, c] of convocadas) {
    const x = deBatalla(p, ahora, id, c);
    if (x) l.push(x); else convocadas.delete(id);
  }
  // la convocatoria de una batalla en la que ya estás: tu columna está parada y no ve hasta que empiece
  const mia = p.batallas?.find((b) => b.ladoPropio && b.estado === 'convocando' && b.contexto.tipo !== 'asedio' && !l.some((x) => x.clave === `batalla:${b.battleId}`));
  if (mia && !tuBatalla) {
    const saqueo = esSaqueo(mia), hasta = mia.convocatoriaHasta ?? 0;
    l.push({
      clave: `espera:${mia.battleId}`, dibujo: saqueo ? 'bandidos3' : 'batalla', roja: true, titulo: saqueo ? '¡Te asaltan unos bandidos!' : 'Tu batalla va a empezar',
      texto: hasta > ahora ? 'Entras cuando acabe la cuenta. Mientras, los tuyos pueden unirse.' : 'Preparando el campo de batalla.',
      ...(hasta > ahora && { reloj: { segundos: segundosParaEntrar(hasta, ahora), parte: fraccionQueQueda(hasta, ahora) } }),
    });
  }
  for (const e of p.ejercitosAvistados.filter((x) => x.teSigue)) {
    const suyos = e.heroeIds.map(quien);
    l.push({ clave: `sigue:${e.id}`, dibujo: 'columna', faccionId: e.faccionId, roja: true, titulo: suyos.length > 1 || e.participantes > 1 ? 'Te persigue un ejército' : `${suyos[0] ?? 'Un héroe'} te persigue`, texto: e.faccionId ? `Es de ${nombreDeFaccion(p, e.faccionId)}.` : 'No tiene Facción.', ver: e.id });
  }
  const mio = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId)), junta = (p.convocatorias ?? []).find((x) => x.id === p.miConvocatoriaId);
  const pide = (id: string, desde: number, hasta: number, orden: string, params: object): void => {
    const van = mio && tropaDe(p, mio, id), hombres = (van || []).reduce((t, x) => t + x.cantidad, 0);
    l.push({
      clave: `pide:${id}:${hasta}`, dibujo: 'ejercito', titulo: `${quien(id)} quiere entrar en tu ejército`, texto: hombres ? `Trae ${cuantos(hombres, 'hombre')}.` : 'Si no contestas, no entra.', reloj: reloj(hasta, Math.max(1, hasta - desde)),
      si: { texto: 'Que entre', orden, params: { ...params, heroeId: p.heroeId, solicitanteId: id, aceptar: true } }, no: { texto: 'No', orden, params: { ...params, heroeId: p.heroeId, solicitanteId: id, aceptar: false } },
    });
  };
  if (mio?.liderId === p.heroeId) for (const x of peticionesVivas(mio, ahora)) pide(x.heroeId, x.pedidoEn, x.expiraEn, 'responderPeticionDeUnion', { ejercitoId: mio.id });
  if (junta?.soyLider) for (const x of junta.peticiones) if (x.expiraEn > ahora) pide(x.heroeId, x.pedidoEn, x.expiraEn, 'responderPeticionDeConvocatoria', { convocatoriaId: junta.id });
  const llama = (clave: string, quienId: string, titulo: string, texto: string, faltaMs: number, orden: string, params: object): void => {
    l.push({ clave, dibujo: 'compania', figura: persona(p, quienId, 54), gente: true, titulo, texto, reloj: reloj(ahora + faltaMs), si: { texto: 'Sí', orden, params: { ...params, si: true } }, no: { texto: 'No', orden, params: { ...params, si: false } } });
  };
  for (const x of social?.invitaciones ?? []) llama(`invita:${x.grupoId}`, x.deId, `${x.deNombre} te invita a su grupo`, 'Hasta cinco héroes, de cualquier Facción.', x.faltaMs, 'responderInvitacionGrupo', { grupoId: x.grupoId });
  for (const x of social?.grupo?.solicitudes ?? []) llama(`entra:${x.id}`, x.id, `${x.nombre} quiere entrar en tu grupo`, `Es de nivel ${x.nivel}.`, x.faltaMs, 'responderSolicitudGrupo', { heroeId: x.id });
  const m = h.mudanzaAlFundar;
  if (m && m.yaContestado === undefined && m.venceEn > ahora) {
    const params = (mudarse: boolean): object => ({ heroeId: p.heroeId, mudarse });
    l.push({
      clave: `mudanza:${m.ejercitoId}:${m.venceEn}`, dibujo: 'ciudad1', titulo: '¿Te mudas a la plaza nueva?', reloj: reloj(m.venceEn),
      texto: 'Si te mudas, dejas los cargos de donde vives y no puedes cambiar de casa en 2 horas. Si no eliges, te quedas, y la fundas igual.',
      si: { texto: 'Me mudo', orden: 'responderMudanzaAlFundar', params: params(true) }, no: { texto: 'Me quedo', orden: 'responderMudanzaAlFundar', params: params(false) },
    });
  }
  for (const x of h.llamadasCaravana ?? []) {
    if (x.venceEn <= ahora) continue;
    const c = p.caravanas.find((y) => y.id === x.caravanaId), params = (entregar: boolean): object => ({ heroeId: p.heroeId, caravanaId: x.caravanaId, entregar });
    l.push({
      clave: `llamada:${x.caravanaId}:${x.venceEn}`, dibujo: 'caravana', titulo: `Llaman a casa a ${c ? nombreDeCaravana(c) : 'tu caravana'}`, texto: `Lo pide ${quien(x.llamadaPor)}. Si no eliges, se va sola.`, reloj: reloj(x.venceEn),
      si: { texto: 'Que siga conmigo', orden: 'responderLlamadaDeCaravana', params: params(false) }, no: { texto: 'Que vuelva', orden: 'responderLlamadaDeCaravana', params: params(true) },
    });
  }
  // sin Facción, la de la ciudad en la que estás o a cuya puerta has llegado
  const yo = h.ubicacion.tipo === 'columna' ? miColumna(p)?.posicionActual : undefined, casa = p.asentamientos[0]?.faccionId ?? (yo && p.asentamientosAvistados.find((a) => aLaPuerta(p, yo, a.posicion))?.faccionId), suya = !p.faccionId && casa && !esperaParaEntrar(p) && !h.solicitudesFaccionIds?.includes(casa) && !llena(p, casa) && !esDeBots(p, casa) ? laFaccion(p, casa) : undefined;
  if (suya && suya.puerta !== 'cerrada') {
    const clave = `puerta:${suya.id}`, abierta = suya.puerta === 'abierta';
    l.push({
      clave, dibujo: 'puerta', figura: escudo(p, suya.id, 54), verde: true, titulo: `${suya.nombre} busca gente`, texto: suya.busca ? `«${suya.busca}»` : abierta ? 'Tiene la puerta abierta: entras ya.' : 'Pídelo y te contestan.',
      si: { texto: abierta ? `Entrar en ${suya.nombre}` : 'Pedir entrar', hacer: (b) => { if (enlaces) void pedirEntrar({ proyeccion: p, ejecutar: enlaces.ejecutar }, suya.id, b); } }, no: { texto: 'Ahora no', hacer: () => { contestadas.add(clave); pintarPrisa(); enlaces?.alCambiar(); } },
    });
  }
  // lo que el motor ya ha retirado se olvida: si vuelve a preguntarlo, sale otra vez
  for (const c of contestadas) if (!l.some((x) => x.clave === c)) contestadas.delete(c);
  return l.filter((x) => !contestadas.has(x.clave)).sort((a, b) => (a.reloj?.segundos ?? SIN_RELOJ) - (b.reloj?.segundos ?? SIN_RELOJ));
}

const htmlReloj = (x: Placa): string => (x.reloj ? `<span class="av-reloj" data-reloj="${escapar(x.clave)}" style="--v:${Math.round(x.reloj.parte * 100)}%"><b>${x.reloj.segundos}</b></span>` : '');
/** Lo pintado, para saber qué manda cada botón. */
const pintadas = new Map<string, Placa>();
export const htmlPlaca = (p: ProyeccionJugador, x: Placa): string => (pintadas.set(x.clave, x), `<div class="av-placa${x.roja ? ' r' : x.verde ? ' v' : ''}${x.gente ? ' av-gente' : ''}">${x.figura ?? dibujoEn(x.dibujo, 46, colorDeFaccion(p, x.faccionId ?? p.faccionId ?? ''))}<span><b>${escapar(x.titulo)}</b>${escapar(x.texto)}${fallos.has(x.clave) ? `<em role="alert">${escapar(fallos.get(x.clave)!)}</em>` : ''}</span>${htmlReloj(x)}<div>${
  x.no ? `<button type="button" class="vp-liso" data-prisa-no="${escapar(x.clave)}">${escapar(x.no.texto)}</button>` : ''}${x.si ? `<button type="button" class="vp-liso fa-si" data-prisa-si="${escapar(x.clave)}">${escapar(x.si.texto)}</button>` : ''}${x.ver ? `<button type="button" class="vp-liso" data-prisa-ver="${escapar(x.ver)}">Verlo</button>` : ''}</div></div>`);

/** Lo que pone `main.ts`: mandar la orden (devuelve el rechazo o `null`), ver en el mapa a quien te persigue y abrir Avisos. */
let enlaces: { ejecutar: Ejecutar; verEjercito: (id: string) => void; abrirAvisos: () => void; alCambiar: () => void } | null = null;
export function cablearPrisa(e: NonNullable<typeof enlaces>): void { enlaces = e; }

const placasDeAhora = (p: ProyeccionJugador): Placa[] => placasDe(p, instanteDeMundo() ?? p.instante, datosSociales());
/** Las placas, para lo alto de la ventana de Avisos, donde salen todas, y de la de Compañía. */
export const htmlPlacas = (p: ProyeccionJugador, cuales: (x: Placa) => boolean = () => true): string => { const l = placasDeAhora(p).filter(cuales); return l.length ? `<div class="av-prisa">${l.map((x) => htmlPlaca(p, x)).join('')}</div>` : ''; };
export function cablearPlacas(raiz: HTMLElement): void {
  const contesta = async (clave: string, si: boolean, b: HTMLElement): Promise<void> => {
    const x = pintadas.get(clave), boton = si ? x?.si : x?.no;
    if (!boton || !enlaces) return;
    if ('hacer' in boton) return boton.hacer(b);
    b.toggleAttribute('disabled', true);
    fallos.delete(clave);
    const fallo = await enlaces.ejecutar(boton.orden, boton.params);
    if (fallo) fallos.set(clave, fallo); else contestadas.add(clave);
    b.toggleAttribute('disabled', false);
    pintarPrisa();
    enlaces.alCambiar();
  };
  alTocar(raiz, 'data-prisa-si', (clave, b) => void contesta(clave, true, b));
  alTocar(raiz, 'data-prisa-no', (clave, b) => void contesta(clave, false, b));
  alTocar(raiz, 'data-prisa-ver', (id) => enlaces?.verEjercito(id));
}

/** La pila de arriba, donde salen las placas y el aviso flotante (`avisos.ts`). */
export function pilaDeAvisos(): HTMLElement {
  let el = document.querySelector<HTMLElement>('.av-pila');
  if (!el) {
    el = document.createElement('div');
    el.className = 'av-pila vp';
    el.innerHTML = '<div class="av-placas" role="alert"></div>';
    document.body.append(el);
  }
  return el;
}

/** Las que caben en pantalla (en las pequeñas, el CSS deja una). */
const EN_PANTALLA = 2;
let pintado = '', latido: ReturnType<typeof setInterval> | undefined;
/** Pone al día las placas y sus relojes; mientras quede alguna, se repite cada segundo. */
export function pintarPrisa(): void {
  if (tuBatalla && Date.now() >= tuBatalla.hasta) return tuBatalla.entrar();
  const p = estadoCliente.proyeccionUltima, l = p ? placasDeAhora(p) : [];
  if (l.length && !latido) latido = setInterval(pintarPrisa, 1000);
  if (!l.length) { clearInterval(latido); latido = undefined; }
  if (!l.length && !pintado) return;
  const que = l.map((x) => [x.clave, x.titulo, x.texto, x.si?.texto, x.no?.texto, Boolean(x.reloj), fallos.get(x.clave)].join('|')).join('\n');
  if (que !== pintado) {
    pintado = que;
    const el = pilaDeAvisos().querySelector<HTMLElement>('.av-placas')!, primera = l.find((x) => x.reloj);
    el.innerHTML = `${l.slice(0, EN_PANTALLA).map((x) => htmlPlaca(p!, x)).join('')}${l.length > 1 ? `<button type="button" class="av-otros" data-n="${l.length - 1}" data-m="${l.length - EN_PANTALLA}" data-prisa-todas></button>` : ''}${
      l.length ? `<button type="button" class="av-solo" data-prisa-todas aria-label="Hay algo que corre prisa">${primera ? htmlReloj(primera) : dibujoEn(l[0]!.roja ? 'peligro' : l[0]!.dibujo, 34)}</button>` : ''}`;
    cablearPlacas(el);
    alTocar(el, 'data-prisa-todas', () => enlaces?.abrirAvisos());
    enlaces?.alCambiar();
    return;
  }
  for (const x of l) {
    document.querySelectorAll<HTMLElement>(`[data-reloj="${CSS.escape(x.clave)}"]`).forEach((r) => { r.style.setProperty('--v', `${Math.round(x.reloj!.parte * 100)}%`); r.firstElementChild!.textContent = String(x.reloj!.segundos); });
  }
}

/** Tu héroe tiene batalla: en `segundos`, o antes con el botón, se entra. */
export function avisarDeTuBatalla(titulo: string, segundos: number, entrar: () => void): void {
  tuBatalla = { titulo, segundos, hasta: Date.now() + segundos * 1000, entrar: () => { tuBatalla = null; pintarPrisa(); entrar(); } };
  pintarPrisa();
}
/** `bandidos.saqueo_convocado` en vivo. Uno por batalla (llega un hecho por caravana). */
export function avisarDeConvocatoriaDeSaqueo(payload: unknown): void {
  const c = convocatoriaDelHecho(payload), p = estadoCliente.proyeccionUltima;
  if (!c || !p || convocadas.has(c.battleId) || !veElAviso(p, c)) return;
  convocadas.set(c.battleId, { saqueo: c });
  pintarPrisa();
}
/** Los cuatro hechos en vivo que convocan contra los rebeldes: a quien lanzó la recuperación o la retoma, para cancelarla; a los demás, para unirse. */
export function avisarDeConvocatoriaDeOrden(codigo: string, payload: unknown): void {
  const c = convocatoriaDeOrden(codigo, payload), p = estadoCliente.proyeccionUltima;
  if (!c || !p || convocadas.has(c.battleId)) return;
  const suya = (c.clase === 'recuperar' || c.clase === 'retomar') && c.heroeId === p.heroeId;
  if (!suya && !veElAvisoDeOrden(p, c)) return;
  convocadas.set(c.battleId, { orden: c });
  pintarPrisa();
}
