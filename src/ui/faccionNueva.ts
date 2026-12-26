// La ventana de Facción de quien no tiene ninguna: pedir entrar en una o crear la suya, con su nombre y su escudo pieza a pieza. Con la puerta abierta entra al momento; en las demás pide permiso, en varias a la vez, y entra en la primera que se lo dé.
import { horasDeEnfriamientoDeIngresoEnFaccion, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { minutosEntre } from '../mundo/tiempoDeMarcha';
import { CATALOGO_SIGILO, colorHex, nombreDeId, sigiloAleatorio, svgPiezaSigilo, svgSigilo } from '../sigilo/sigilo';
import type { Faccion, FaccionDelDirectorio, Point, Sigilo } from '../tiposDominio';
import { barra } from './casillaObjeto';
import { confirmar } from './dialogo';
import { textoEnTiempoReal } from './estadoCliente';
import { escudo, type ContextoFaccion } from './faccionComun';
import { ciudadanosDe, colorDeFaccion, esDeBots, esperaParaEntrar, laFaccion, lasDemas, llena, nombreDeFaccion, plazasConocidas } from './faccionLogica';
import { dibujoDePuerta } from './faccionPuerta';
import { acto, cuantos, escapar, letrero } from './piezas';
import { motivosParaCrearFaccion } from './validarFaccion';
import { alTocar, mandar, palanca, type Pintado } from './ventanaPlaza';

type Lado = 'entrar' | 'crear';
let lado: Lado = 'entrar';
export const ladoSinFaccion = (): Lado => lado;
/** Abre la ventana por ese lado. */
export const ponLado = (x: Lado): void => { lado = x; };

// ---------------------------------------------------------------- pedir entrar

let busca = '', sinBots = true, soloAbiertas = false;
/** Dónde se puede entrar, delante: abiertas, con permiso, cerradas, llenas y las de bots. */
const orden = (p: ProyeccionJugador, f: Faccion): number => (esDeBots(p, f.id) ? 4 : llena(p, f.id) ? 3 : ['abierta', 'con_permiso', 'cerrada'].indexOf(f.puerta ?? 'con_permiso'));

/** Una Facción a la que se puede pedir entrar. Desde un campamento (`desde`), con los que han jugado hoy y a cuánto queda su ciudad. */
export function filaDeFaccion(p: ProyeccionJugador, f: Faccion | FaccionDelDirectorio, desde?: Point): string {
  const n = ciudadanosDe(p, f.id), tope = p.directorioFacciones?.find((x) => x.id === f.id)?.ciudadanosMaximo, ciudades = plazasConocidas(p).filter((x) => x.faccionId === f.id).length, puerta = f.puerta ?? 'con_permiso', { conectadosHoy, ciudad = undefined } = 'conectadosHoy' in f ? f : {}, lejos = desde && ciudad && minutosEntre(p, desde, ciudad);
  const pide = p.heroe.solicitudesFaccionIds?.includes(f.id) ? `<button type="button" class="vp-liso mal" data-fa-retira="${escapar(f.id)}">Retirar</button>` : llena(p, f.id) ? '<small class="fa-mot">Está llena</small>' : puerta === 'cerrada' ? '<small class="fa-mot">Cerrada</small>'
    : `<button type="button" class="vp-liso fa-si" data-fa-pide="${escapar(f.id)}"${esperaParaEntrar(p) ? ' disabled' : ''}>${puerta === 'abierta' ? 'Entrar' : 'Pedir entrar'}</button>`;
  return `<div>${escudo(p, f.id, 58)}<span><b>${escapar(f.nombre)}</b><small>Nivel ${f.nivel}${ciudades ? `, ${ciudades === 1 ? 'una ciudad' : `${ciudades} ciudades`}` : ''}</small><span class="fa-av">${tope ? barra(n / tope, 'o') : ''}<small>${tope ? `${n} de ${tope}` : cuantos(n, 'ciudadano')}</small></span>${
    conectadosHoy === undefined ? '' : `<span class="ec-datos"><span${letrero('Hoy', [`${conectadosHoy === 1 ? 'Uno de los suyos ha' : `${conectadosHoy} de los suyos han`} jugado hoy.`])} tabindex="0">${dibujoA('casco', 19, '#8a7a5c')}${conectadosHoy} hoy</span>${
      ciudad ? `<span>${dibujoA('ciudad2', 19, colorDeFaccion(p, f.id))}${lejos ? `A ${textoEnTiempoReal(lejos * 60_000)}` : 'Con ciudad'}</span>` : '<span>Sin ciudad aún</span>'}</span>`}</span>${
    esDeBots(p, f.id) ? '<small class="fa-mot">Solo de bots</small>' : `<span class="fa-ent" style="--faccion:${colorDeFaccion(p, f.id)}">${dibujoDePuerta(puerta, 44)}${pide}</span>`}${f.busca ? `<q>${escapar(f.busca)}</q>` : ''}</div>`;
}

function pintarEntrar(p: ProyeccionJugador): string {
  const q = busca.trim().toLowerCase(), l = lasDemas(p).filter((f) => f.derrotadaPor === undefined && f.nombre.toLowerCase().includes(q) && (!sinBots || !esDeBots(p, f.id)) && (!soloAbiertas || orden(p, f) === 0)).sort((a, b) => orden(p, a) - orden(p, b));
  const pedidas = p.heroe.solicitudesFaccionIds ?? [], espera = esperaParaEntrar(p);
  return `${espera ? `<p class="vp-fila vp-aviso">${dibujoA('puerta', 38)}<span><b>Acabas de salir de una Facción</b>Podrás entrar en otra dentro de ${espera}. Crear la tuya, ya puedes.</span></p>` : ''}<p class="fa-pie">Con la puerta abierta entras al momento. En las demás puedes pedirlo a la vez, y entras en la primera que te diga que sí.${pedidas.length ? ` Has pedido ${pedidas.length}.` : ''}</p>
    <div class="fa-busca"><input id="fa-busca" value="${escapar(busca)}" placeholder="Buscar una Facción" aria-label="Buscar una Facción"><span class="fa-pal">Abiertas${palanca(soloAbiertas, 'Solo con la puerta abierta', 'data-fa-abiertas')}</span><span class="fa-pal">Sin bots${palanca(sinBots, 'Sin bots', 'data-fa-sinbots', ['Un jugador no entra en una Facción de bots.'])}</span></div>
    <div class="fa-facs">${l.map((f) => filaDeFaccion(p, f)).join('')}</div>${l.length ? '' : `<p class="fa-nadie">${q ? 'Ninguna se llama así.' : soloAbiertas ? 'Ninguna tiene la puerta abierta ahora.' : sinBots ? 'Todavía no hay ninguna de jugadores. Puedes crear la primera.' : 'Todavía no hay ninguna. Puedes crear la primera.'}</p>`}`;
}

/** Entrar ya, si la puerta está abierta y lo confirmas, o pedirlo. */
export async function pedirEntrar(c: Pick<ContextoFaccion, 'proyeccion' | 'ejecutar'>, faccionId: string, b: HTMLElement): Promise<void> {
  const p = c.proyeccion;
  if (laFaccion(p, faccionId)?.puerta === 'abierta' && !await confirmar(`Entras ya, de Recluta. Si luego te vas, en ${horasDeEnfriamientoDeIngresoEnFaccion()} h no podrás entrar en otra.`, { titulo: `¿Entrar en ${nombreDeFaccion(p, faccionId)}?`, aceptar: 'Entrar' })) return;
  await mandar(c, b, 'solicitarIngreso', { faccionId });
}
export function cablearPedir(c: Pick<ContextoFaccion, 'cuerpo' | 'proyeccion' | 'ejecutar'>): void {
  alTocar(c.cuerpo, 'data-fa-pide', (faccionId, b) => void pedirEntrar(c, faccionId, b));
  alTocar(c.cuerpo, 'data-fa-retira', (faccionId, b) => void mandar(c, b, 'cancelarSolicitud', { faccionId }));
}

// ---------------------------------------------------------------- crear la tuya

type Pieza = 'forma' | 'campo' | 'colores' | 'emblema' | 'orla';
const PIEZAS: Record<Pieza, string> = { forma: 'Forma', campo: 'Fondo', colores: 'Colores', emblema: 'Emblema', orla: 'Borde' };
const DE_PIEZA = { forma: ['formaId', CATALOGO_SIGILO.formas], campo: ['campoId', CATALOGO_SIGILO.campos], emblema: ['emblemaId', CATALOGO_SIGILO.emblemas], orla: ['orlaId', CATALOGO_SIGILO.orlas] } as const;
const DE_COLOR = { colorPrimarioId: 'Principal', colorSecundarioId: 'Secundario', colorEmblemaId: 'Emblema', colorOrlaId: 'Borde' } as const;
type Color = keyof typeof DE_COLOR;
let nombreNuevo = '', escudoNuevo: Sigilo | null = null, pieza: Pieza = 'forma', color: Color = 'colorPrimarioId';
const elEscudo = (): Sigilo => (escudoNuevo ??= sigiloAleatorio());

function pintarCrear(p: ProyeccionJugador): string {
  const s = elEscudo(), motivos = motivosParaCrearFaccion(p, nombreNuevo, s);
  const muestras = pieza === 'colores'
    ? `<div class="fa-que">${(Object.entries(DE_COLOR) as [Color, string][]).map(([c, t]) => `<button type="button" data-fa-color="${c}" aria-pressed="${color === c}"><i style="background:${colorHex(s[c])}"></i>${t}</button>`).join('')}</div><div class="fa-rej fa-pint">${CATALOGO_SIGILO.colores.map((c) => `<button type="button" data-fa-pinta="${c.id}" style="--c:${c.hex}" aria-label="${escapar(c.nombre)}"${letrero(c.nombre)} aria-pressed="${s[color] === c.id}"></button>`).join('')}</div>`
    : `<div class="fa-rej">${DE_PIEZA[pieza][1].map((x) => `<button type="button" data-fa-usa="${x}" aria-label="${escapar(nombreDeId(x))}" aria-pressed="${s[DE_PIEZA[pieza as keyof typeof DE_PIEZA][0]] === x}">${svgPiezaSigilo(pieza as keyof typeof DE_PIEZA, x, 38)}</button>`).join('')}</div>`;
  return `<div class="fa-taller"><div class="fa-colg">${svgSigilo(s, 150, { canto: true })}</div><div class="fa-quien"><label for="fa-nombre">Cómo se llama</label><input id="fa-nombre" maxlength="32" value="${escapar(nombreNuevo)}" placeholder="Hasta 32 letras" autocomplete="off"><button type="button" class="vp-liso" data-fa-azar>Un escudo al azar</button><p>El escudo no se podrá cambiar.</p></div></div>
    <div class="bp-sub fa-pz">${(Object.entries(PIEZAS) as [Pieza, string][]).map(([q, t]) => `<button type="button" data-fa-pieza="${q}" aria-pressed="${pieza === q}">${q === 'colores' ? `<span class="fa-tin"><i style="background:${colorHex(s.colorPrimarioId)}"></i><i style="background:${colorHex(s.colorSecundarioId)}"></i></span>` : svgPiezaSigilo(q, s[DE_PIEZA[q][0]], 28)}${t}</button>`).join('')}</div>${muestras}
    ${motivos.length ? `<ul class="fa-males">${motivos.map((m) => `<li>${escapar(m)}</li>`).join('')}</ul>` : ''}
    <p class="fa-pie"><small>Casi todos los emblemas son de game-icons.net (CC BY 3.0): Lorc, Delapouite, Caro Asercion, Cathelineau, Skoll, Willdabeast y Carl Olsen.</small></p>`;
}

export function pintarSinFaccion(p: ProyeccionJugador): Pintado {
  const lengua = `<nav class="losa-lengua bp-pes fa-pes">${([['entrar', 'puerta', 'Entrar en una'], ['crear', 'corona', 'Crear la tuya']] as const).map(([q, d, t]) => `<button type="button" data-fa-lado="${q}" aria-pressed="${lado === q}">${dibujoA(d, 30)}<span>${t}</span></button>`).join('')}</nav>`;
  return lado === 'entrar' ? { lengua, html: pintarEntrar(p) }
    : { lengua, html: pintarCrear(p), pie: `<div class="losa-pie">${acto('Fundar la Facción', 'data-fa-funda', { clase: 'fuerte', apagado: motivosParaCrearFaccion(p, nombreNuevo, elEscudo()).length > 0 })}</div>` };
}

export function cablearSinFaccion(c: ContextoFaccion): void {
  const { cuerpo, repintar } = c, pon = (x: Partial<Sigilo>): void => { escudoNuevo = { ...elEscudo(), ...x }; repintar(); };
  alTocar(cuerpo, 'data-fa-lado', (x) => { lado = x as Lado; repintar(); });
  cuerpo.querySelector<HTMLInputElement>('#fa-busca')?.addEventListener('input', (ev) => { busca = (ev.target as HTMLInputElement).value; repintar(); });
  cuerpo.querySelector<HTMLInputElement>('#fa-nombre')?.addEventListener('input', (ev) => { nombreNuevo = (ev.target as HTMLInputElement).value; repintar(); });
  alTocar(cuerpo, 'data-fa-sinbots', () => { sinBots = !sinBots; repintar(); });
  alTocar(cuerpo, 'data-fa-abiertas', () => { soloAbiertas = !soloAbiertas; repintar(); });
  cablearPedir(c);
  alTocar(cuerpo, 'data-fa-pieza', (x) => { pieza = x as Pieza; repintar(); });
  alTocar(cuerpo, 'data-fa-color', (x) => { color = x as Color; repintar(); });
  alTocar(cuerpo, 'data-fa-pinta', (x) => pon({ [color]: x }));
  alTocar(cuerpo, 'data-fa-usa', (x) => { if (pieza !== 'colores') pon({ [DE_PIEZA[pieza][0]]: x }); });
  alTocar(cuerpo, 'data-fa-azar', () => pon(sigiloAleatorio()));
  alTocar(cuerpo, 'data-fa-funda', async (_, b) => {
    if (await mandar(c, b, 'crearFaccion', { nombre: nombreNuevo.trim(), sigilo: elEscudo() })) { nombreNuevo = ''; escudoNuevo = null; }
  });
}
