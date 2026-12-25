// Las ventanas del cerco (maqueta aprobada por Víctor; estilos en `estilos/cerco.css`): plantarlo, el campamento por dentro, el asalto y la ciudad cercada. Quien decide es el motor.
import { bloqueDeDatos, capacidadDeViveres, instanteDeMundo, type ProyeccionJugador } from '../apiCliente';
import { ciudadDeNivel, dibujo } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import { RECURSO_NOMBRE, faccionColor } from '../paletas';
import type { ArmaDeAsedio, ArmasDeAsedio, Asentamiento, AsentamientoAvistado, Brecha, CercoDeMapa } from '../tiposDominio';
import {
  ARMAS, arrasadaAun, asaltoDe, cabenEnElAsalto, cercoActual, cercosDe, ciudadDe, colaDe, columnasDentro, costeDeCerco, cuando, cuandoCorto, cuandoToca, diaCorto, diaDe, diasHasta, horasDeHoy, impideArmar, loQueLleva, mandaEn,
  minutosAlPlantar, minutosDeComida, primerAsalto, quedan, reconquistaHasta, reglasCerco, requisitosDeCerco, salenLasArmas, sirvenLasArmas, siguienteBrecha, textoDeArmas, textoDeComida, topeDelAlmacen, unArma, type Ciudad, type ReglasCerco,
} from './cercoReglas';
import { htmlGana, htmlVentaja, reabrirFinal } from './cercoFinal';
import { htmlMuralla } from './cercoMuralla';
import { tablonDelCampamento, tablonDeLaCiudad } from './cercoTablon';
import { factorDeDecisiones } from './decisiones';
import { confirmar } from './dialogo';
import { filaHeroe, miColumna } from './ejercitos';
import { ritmoDelMundo, textoEnTiempoReal } from './estadoCliente';
import { escudoDe } from './fichaMundo';
import type { PanelDeCerco } from './hudMundo';
import { nombreDeFaccion } from './interaccionAjena';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { acto, banda, cabecera, cinta, cuantos, dato, datos, escapar, lacre, letrero, nota, recursos, tropa } from './piezas';
import { reloj, segundosParaEntrar } from './saqueo';

const MINUTO = 60_000;
type Tono = 'v' | 'r' | 'a';
/** Lo que dice el sello, su color, el título y una línea. */
type Aviso = [string, Tono, string, string];
export type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

const nombreDe = (p: ProyeccionJugador, faccionId: string): string => escapar(nombreDeFaccion(p, faccionId));
const htmlAviso = ([sello, tono, titulo, texto]: Aviso): string => `<div class="mu-fallo cerco-aviso${tono === 'r' ? ' no' : ''}">${lacre(sello, tono)}<div><b>${titulo}</b><p>${texto}</p></div></div>`;
const pista = (texto: string): string => `<p class="mu-pista cerco-pista">${texto}</p>`;
const pie = (error: string, botones = '', motivo = ''): string =>
  `<p class="losa-fallo" data-campo="${error}" role="alert"></p>${botones ? `<div class="losa-pie">${botones}</div>` : ''}<p class="losa-motivo">${escapar(motivo)}</p>${banda}`;
const enDias = (minutos: number): string => cuantos(Math.round(minutos / 1440), 'día');

// ---------------------------------------------------------------- lo común: el camino, quién va primero y la muralla

type Paso = [dibujo: string, titulo: string, detalle: string, estado?: 'ya' | 'es' | '', faccion?: string];
const htmlCamino = (pasos: Paso[]): string => `<ol class="cerco-camino">${pasos.map(([d, titulo, detalle, estado = '', faccion]) => `<li class="${estado}"><span>${dibujo(d, faccion)}</span><b>${titulo}</b><small>${escapar(detalle)}</small></li>`).join('')}</ol>`;

function caminoDe(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const defiendes = c.defensoraId === p.faccionId, toca = cuandoToca(p, c, r), dueno = c.atacanteId === p.faccionId ? 'Es vuestro' : `Es de ${nombreDeFaccion(p, c.atacanteId)}`;
  return htmlCamino([
    ['cerco', 'Plantado', cuandoCorto(c.plantadoEn), 'ya', faccionColor(c.atacanteId, p.facciones)], c.cita ? ['avisos', 'El turno', dueno, 'ya'] : ['avisos', 'El turno', cuandoCorto(toca - r.cierreDeTurnoMinutos * MINUTO), 'es'],
    ['ariete', 'El asalto', cuandoCorto(toca), c.cita ? 'es' : undefined], [ciudadDeNivel(ciudadDe(p, c.asentamientoId).nivel), 'La ciudad', defiendes ? 'Aguantar' : 'Decidís', '', faccionColor(c.defensoraId, p.facciones)],
  ]);
}

/** Los estandartes que caben; de los demás, cuántos son. */
const EN_LA_COLA = 6;

function htmlCola(p: ProyeccionJugador, cola: CercoDeMapa[], r: ReglasCerco): string {
  const max = Math.max(1, ...cola.map((c) => c.pesoDeTurno)), ciudades = new Set(cola.map((c) => c.asentamientoId)).size > 1;
  const van = cola.map((c, i) => [c, i] as const).filter(([c, i]) => i < EN_LA_COLA || c.atacanteId === p.faccionId);
  return `<div class="cerco-cola">${van.map(([c, i]) => {
    const tuyo = c.atacanteId === p.faccionId, nombre = nombreDeFaccion(p, c.atacanteId), espera = c.peso > 0 ? Math.round((c.pesoDeTurno / c.peso - 1) * 100) : 0, peso = miles(Math.round(c.pesoDeTurno));
    return `<div class="cerco-est${tuyo ? ' tu' : ''}" tabindex="0"${letrero(`${nombre}: pesa ${peso}`, [espera > 0 ? `Por esperar suma un ${espera} %.` : 'Aún no suma por esperar.', c.reconquista ? 'La ciudad era suya: va primero pese lo que pese.' : c.lazoRoto ? 'Rompió hace poco un trato con ellos: va detrás de todos.' : ''].filter(Boolean))}>
      <span class="cerco-asta" style="--a:${Math.round(58 + (46 * c.pesoDeTurno) / max)}px">${escudoDe(p, c.atacanteId, 46)}</span><b>${tuyo ? 'Vosotros' : escapar(nombre)}</b><span class="cerco-peso">${dibujo('laurel')}${peso}</span>${c.reconquista ? `<span class="cerco-suya">Era ${tuyo ? 'vuestra' : 'suya'}</span>` : ''}
      ${ciudades ? `<small>${escapar(ciudadDe(p, c.asentamientoId).nombre)}</small>` : ''}${i ? `<em>${i + 1}.º</em>` : lacre(c.cita ? `${tuyo ? 'Asaltáis' : 'Asalta'} ${diaDe(c.cita.en)}` : 'Primero', tuyo ? 'v' : 'r')}</div>`;
  }).join('')}</div>${pista(`${cola.length > van.length ? `Y ${cola.length - van.length} más. ` : ''}Cuenta el prestigio y la reputación. Cada día de espera suma un ${r.esperaPorDia * 100} %. Quien perdió la ciudad va primero durante ${enDias(r.plazoReconquistaMinutos)}.`)}`;
}

function htmlMuro(p: ProyeccionJugador, ciudad: Ciudad, defensoraId: string, r: ReglasCerco, siguiente: number | null): string {
  if (ciudad.muralla === false) return nota(dibujo('e-muralla'), 'No tiene muralla', `El asalto dura ${r.duracionSinMurallaMinutos} minutos.`);
  return `<div class="cerco-muro">${htmlMuralla(ciudad.brechas, siguiente !== null, faccionColor(defensoraId, p.facciones), ciudad.material)}<span>${dibujo('brecha')}<b>${ciudad.brechas.length}</b> de ${r.brechasAbiertas} brechas</span></div>`;
}

const nombreDeBrecha = (i: number): string => ['La primera brecha', 'La segunda brecha', 'La tercera brecha'][i] ?? 'Otra brecha';

// ---------------------------------------------------------------- plantar

const barra = (recurso: string, hay: number, pide: number, texto: string, antes = pide): string =>
  `<div class="cerco-pago${hay < pide ? ' no' : ''}">${dibujo(`r-${recurso}`)}<span><b>${antes > pide ? `<s>${miles(antes)}</s> ` : ''}${miles(pide)}</b><u><i style="width:${Math.min(100, (hay / pide) * 100)}%"></i></u><small>${hay < pide ? `Faltan ${miles(Math.ceil(pide - hay))}` : `${texto} ${miles(Math.floor(hay))}`}</small></span></div>`;

/** Con quién más entra en guerra: el señor y los vasallos de esa Facción. */
function arrastre(p: ProyeccionJugador, faccionId: string): string {
  const liga = p.facciones.find((f) => f.id === faccionId)?.liga, otros = liga?.tieneVasallaje ? liga.miembrosIds.filter((x) => x !== faccionId && x !== p.faccionId) : [];
  return otros.length ? `También con ${otros.map((x) => nombreDe(p, x)).join(', ')}.` : 'Solo acaba con la paz de las dos Facciones.';
}

export function htmlPlantar(p: ProyeccionJugador, a: AsentamientoAvistado, r: ReglasCerco): string {
  const columna = miColumna(p), sellos = requisitosDeCerco(p, a, r), re = reconquistaHasta(p, a), arrasada = arrasadaAun(p, a), entero = costeDeCerco(r, a.nivel), coste = costeDeCerco(r, a.nivel, re === undefined ? 1 : r.fraccionCosteReconquista), lleva = loQueLleva(p, columna);
  const falta = sellos.find((x) => x.falta)?.falta ?? coste.filter(([x, n]) => (lleva[x] ?? 0) < n).map(([x, n]) => `Te faltan ${miles(Math.ceil(n - (lleva[x] ?? 0)))} de ${RECURSO_NOMBRE[x]!.toLowerCase()}.`)[0] ?? '';
  const hora = (p.facciones.find((f) => f.id === a.faccionId) ?? p.directorioFacciones?.find((f) => f.id === a.faccionId))?.horaDeAsalto?.hora ?? r.horaMinima, asalto = primerAsalto(hora, arrasada, r, p.instante);
  const otros = cercosDe(p, a.id), come = columna ? minutosAlPlantar(p, columna, r) : Infinity;
  const aviso: Aviso = falta ? ['Aún no', 'r', escapar(falta), 'El campamento se queda donde está tu columna.']
    : arrasada !== undefined ? [cuandoCorto(asalto, ' '), 'a', 'Podéis cercarla, pero no asaltarla aún', `La arrasaron: hasta ${diaDe(arrasada)} no la asalta nadie.`]
      : re !== undefined ? [quedan(re), 'v', 'Podéis reconquistarla', `Os la quitó ${nombreDe(p, a.faccionId)}. Tenéis hasta ${diaDe(re)}.`]
        : ['Puedes', 'v', 'Todo listo para plantar', 'El campamento se queda donde está tu columna.'];
  return `${cabecera(`Cercar ${a.nombre}`, 'data-panel-cerrar', 'cerco')}${banda}<div class="losa-cuerpo">
    ${htmlAviso(aviso)}${re === undefined ? '' : cinta('Vuestra ventaja') + htmlVentaja()}
    ${cinta('Qué pasará')}${htmlCamino([['cerco', 'Plantas', 'Hoy', 'es'], ['avisos', 'Se cierra el turno', cuandoCorto(asalto - r.cierreDeTurnoMinutos * MINUTO)], ['ariete', 'Primer asalto', cuandoCorto(asalto)], [ciudadDeNivel(a.nivel), 'Decides', 'Si ganáis']])}
    ${cinta('Qué hace falta')}<div class="mu-pide cerco-pide">${sellos.map((x) => `<div${x.falta ? ' class="mal"' : ''} tabindex="0"${letrero(x.nombre, x.falta ? [x.falta] : [])}>${dibujo(x.dibujo)}<i>${x.falta ? '✕' : '✓'}</i><span>${x.nombre}</span></div>`).join('')}</div>
    ${cinta('Qué cuesta')}<div class="cerco-pagos">${coste.map(([x, n], i) => barra(x, lleva[x] ?? 0, n, 'Llevas', entero[i]![1])).join('')}</div>${pista('Sale de tu carro y de tus caravanas. Si lo levantas antes de tener la hora, vuelve la mitad.')}
    ${otros.length ? cinta('Ya la cercan') + htmlCola(p, otros, r) : ''}
    ${cinta('Antes de decidir')}
    ${relacionCon(p, a.faccionId) === 'neutral' ? nota(dibujo('batalla'), `Es declarar la guerra a ${nombreDeFaccion(p, a.faccionId)}`, arrastre(p, a.faccionId), '', 'grave') : ''}
    ${arrasada !== undefined && come * MINUTO < asalto - p.instante ? nota(dibujo('r-trigo'), 'No os llega la comida al asalto', `Hay para ${textoDeComida(come)}, y faltan ${cuantos(diasHasta(asalto), 'día')}.`, '', 'grave')
      : nota(dibujo('r-trigo'), 'La tropa come cuatro veces más', Number.isFinite(come) ? `Con lo que lleváis hay para ${textoDeComida(come)}.` : 'Lleva trigo de sobra.')}
    ${nota(dibujo('alijo'), `Su almacén guarda ${miles(r.almacenInicial)} de cada cosa`, `Se amplía con madera y piedra, hasta ${miles(topeDelAlmacen(r, r.almacenAmpliaciones.length))}.`)}
    ${nota(dibujo('e-muralla'), a.tieneMuralla === false ? 'No tiene muralla' : 'Tiene muralla', a.tieneMuralla === false ? arrasada !== undefined ? 'Cayó entera al arrasarla. Pueden levantarla mientras esperáis.' : `El asalto dura ${r.duracionSinMurallaMinutos} minutos.` : `El asalto dura ${r.duracionConMurallaMinutos} minutos. Cada día se le puede abrir una brecha.`)}
    </div>${pie('error-cerco', acto('Plantar el cerco', `data-cerco="plantar:${escapar(a.id)}"`, { id: 'cerco', clase: 'fuerte', apagado: falta !== '' }), falta)}`;
}

// ---------------------------------------------------------------- el campamento por dentro

const verLaEleccion = (c: CercoDeMapa): string => `<div class="cerco-ampliar">${acto('Ver qué se decide', `data-cerco="decidir:${c.id}"`, { id: 'corona', clase: 'fuerte' })}</div>`;

/** En qué está vuestro cerco. */
function estadoDe(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): Aviso {
  const batalla = asaltoDe(p, c), cola = colaDe(p, c), puesto = cola.findIndex((x) => x.id === c.id), toca = cuandoToca(p, c, r), hambre = c.campamento?.sinViveresDesde, ciudad = escapar(ciudadDe(p, c.asentamientoId).nombre);
  const asaltais = c.cita ? `Asaltáis ${cuando(c.cita.en)}` : '';
  if (batalla) return batalla.estado === 'convocando' ? ['Ya', 'r', 'El asalto está a punto de empezar', 'Únete desde «El asalto».'] : ['Se lucha', 'r', 'La batalla ha empezado', 'Puedes entrar mientras quede sitio.'];
  if (c.eleccionHasta) return ['Ganado', 'v', `Habéis tomado ${ciudad}`, 'Se está decidiendo qué hacer con ella.'];
  if (hambre && !c.cita) return [`Quedan ${textoEnTiempoReal(Math.max(hambre + r.hambreEsperandoTurnoMinutos * MINUTO, c.primeraHora) - p.instante)}`, 'r', 'No queda nada que comer', 'La tropa deserta. Si no llega comida a tiempo, el cerco se levanta solo.'];
  if (hambre) return ['Sin comida', 'r', 'No queda nada que comer', `La tropa deserta. ${asaltais}.`];
  if (c.cita) return [cuandoCorto(c.cita.en, ' '), 'v', asaltais, 'Para pelear hay que estar dentro del campamento.'];
  const primero = cola[0]!, turno = toca - r.cierreDeTurnoMinutos * MINUTO, arrasada = arrasadaAun(p, ciudadDe(p, c.asentamientoId));
  if (puesto === 0) return [cuandoCorto(turno, ' '), 'a', `El turno se decide ${cuando(turno)}`, `${arrasada === undefined ? '' : `La arrasaron: hasta ${diaDe(arrasada)} no la asalta nadie. `}Si es vuestro, asaltáis ${cuando(toca)}.`];
  const otro = nombreDe(p, primero.atacanteId);
  if (primero.reconquista) return [`Vais ${puesto + 1}.º`, 'a', `${otro} va delante`, `${escapar(ciudadDe(p, primero.asentamientoId).nombre)} era suya y ha venido a reconquistarla. ${primero.cita ? `Asalta ${cuando(primero.cita.en)}` : `Os podría tocar ${cuando(toca)}`}.`];
  return [`Vais ${puesto + 1}.º`, 'a', primero.cita ? `${otro} asalta ${cuando(primero.cita.en)}` : `${otro} va por delante`, `Os podría tocar ${cuando(toca)}.`];
}

/** Lo que ya ha pasado, de lo último a lo primero. */
function htmlSucesos(p: ProyeccionJugador, c: CercoDeMapa, ciudad: Ciudad, r: ReglasCerco): string {
  const pasado: [number, string, string][] = [
    ...ciudad.brechas.map((b, i): [number, string, string] => [b.abiertaEn, 'brecha', `${nombreDeBrecha(i)}, abierta`]),
    ...(c.cita ? [[c.cita.en - r.cierreDeTurnoMinutos * MINUTO, 'avisos', `El turno ${c.atacanteId === p.faccionId ? 'es vuestro' : `es de ${nombreDe(p, c.atacanteId)}`}`] as [number, string, string]] : []),
    ...(c.sinSalidasHasta ? [[c.sinSalidasHasta - r.salidaCadaMinutos * MINUTO, 'general', 'Salieron a por el campamento y ganaron'] as [number, string, string]] : []),
    [c.plantadoEn, 'cerco', `Lo planta ${escapar(nombreDeHeroe(p, c.liderId))}`],
  ];
  return pasado.filter(([t]) => t <= p.instante).sort((x, y) => y[0] - x[0]).map(([t, d, texto]) => `<div class="cerco-suceso">${dibujo(d)}<b>${texto}</b><small>${cuandoCorto(t)}</small></div>`).join('');
}

export function htmlCerco(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const ciudad = ciudadDe(p, c.asentamientoId), hay = c.campamento?.almacen['madera'] ?? 0, sinMuralla = ciudad.muralla === false, siguiente = sinMuralla ? null : siguienteBrecha(cercosDe(p, c.asentamientoId), ciudad.brechas, r);
  const hambre = c.campamento?.sinViveresDesde !== undefined;
  return `${cabecera(`El cerco de ${ciudad.nombre}`, 'data-panel-cerrar', 'cerco')}${banda}<div class="losa-cuerpo">${htmlAviso(estadoDe(p, c, r))}${c.eleccionHasta ? verLaEleccion(c) : ''}${caminoDe(p, c, r)}
    ${cinta('Quién va primero')}${htmlCola(p, colaDe(p, c), r)}
    ${cinta('La muralla')}${htmlMuro(p, ciudad, c.defensoraId, r, hambre ? null : siguiente)}
    ${siguiente === null ? '' : nota(dibujo('r-madera'), hambre ? 'Sin víveres no se abren brechas' : `${nombreDeBrecha(ciudad.brechas.length)}, ${siguiente <= p.instante ? 'en cuanto se pueda' : cuando(siguiente)}`, `La abre el campamento con ${r.brechaMadera} de madera del almacén.`, hay < r.brechaMadera ? lacre('Falta madera', 'r') : '')}
    ${cinta('Lo que ha pasado')}${htmlSucesos(p, c, ciudad, r)}
    ${cinta(ciudad.nombre)}<div class="cerco-datos">${datos(dato(`${sinMuralla ? r.duracionSinMurallaMinutos : r.duracionConMurallaMinutos} min`, sinMuralla ? 'de asalto, sin muralla' : 'de asalto, con muralla'), dato(`Nivel ${ciudad.nivel}`, ciudad.nivel >= 5 ? 'cae en dos asaltos' : 'cae en un solo asalto'))}</div>
    ${nota(dibujo('caravana'), 'Sus pueblos no mandan nada', 'Con el cerco puesto, los carros de grano no salen.')}</div>${pie('error-cerco')}`;
}

/** Lo que siempre sale en el almacén; lo demás, si lo hay. */
const DEL_CERCO = ['trigo', 'madera', 'piedra'];

function htmlDias(c: CercoDeMapa, toca: number): string {
  const horas = minutosDeComida(c.campamento!) / 60 / ritmoDelMundo(), hoy = horasDeHoy(), asalto = Math.min(diasHasta(toca), 4);
  return `<ol class="cerco-dias" aria-label="Días con comida">${[0, 1, 2, 3, 4].map((i) => {
    const lleno = Math.max(0, Math.min(1, i ? (horas - hoy - 24 * (i - 1)) / 24 : horas / hoy));
    return `<li${i === asalto ? ' class="as"' : ''}><i style="--l:${Math.round(lleno * 100)}%">${dibujo('r-trigo')}</i><b>${diaCorto(i)}</b>${i === asalto ? `<span>${dibujo('ariete')}Asalto</span>` : ''}</li>`;
  }).join('')}</ol>`;
}

function htmlAmpliar(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const { ampliaciones, almacen } = c.campamento!, siguiente = r.almacenAmpliaciones[ampliaciones];
  if (!siguiente) return '';
  if (!mandaEn(p, c)) return pista('Lo amplían el Rey, un General o quien plantó el cerco.');
  const { tope, ...pide } = siguiente, coste = Object.entries(pide as Record<string, number>);
  return `<div class="cerco-pagos">${coste.map(([x, n]) => barra(x, almacen[x] ?? 0, n, 'Hay')).join('')}</div><div class="cerco-ampliar">${acto(`Ampliar a ${miles(tope)}`, 'data-cerco="ampliar"', { id: 'alijo', clase: 'fuerte', apagado: coste.some(([x, n]) => (almacen[x] ?? 0) < n) })}</div>`;
}

export function htmlAlmacenDeCerco(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const x = c.campamento!, tope = topeDelAlmacen(r, x.ampliaciones), minutos = minutosDeComida(x), hay = (q: string): number => Math.floor(x.almacen[q] ?? 0), hambre = x.sinViveresDesde !== undefined;
  const otros = Object.keys(x.almacen).filter((q) => !DEL_CERCO.includes(q) && hay(q) > 0), carro = Object.entries(loQueLleva(p, miColumna(p))).filter(([, n]) => n >= 1);
  const tuyos = Math.floor(p.heroe.viveres ?? 0), caben = capacidadDeViveres() * Math.max(1, miColumna(p)?.participantes.length ?? 1);
  return `${cabecera('El almacén del campamento', 'data-panel-cerrar', 'alijo')}${banda}<div class="losa-cuerpo">
    ${htmlAviso([textoDeComida(minutos), hambre ? 'r' : minutos < 1440 * ritmoDelMundo() ? 'a' : 'v', hambre ? 'No hay comida' : minutos < 1 ? 'El almacén no tiene trigo' : 'Comida para la tropa', `${minutos < 1 && !hambre ? 'Come de los víveres de los de dentro. ' : ''}Gasta ${miles(Math.ceil(x.trigoPorMinuto * 1440 * ritmoDelMundo()))} de trigo al día. No baja aunque saques gente.`])}
    ${htmlDias(c, cuandoToca(p, c, r))}
    ${cinta('Lo que hay guardado')}<div class="cerco-alm">${DEL_CERCO.map((q) => `<div>${dibujo(`r-${q}`)}<span><b>${miles(hay(q))}</b><u><i style="width:${Math.min(100, (hay(q) / tope) * 100)}%"></i></u>de ${miles(tope)}</span></div>`).join('')}</div>${otros.length ? `<div class="cerco-otros">${recursos(otros.map((q) => [q, hay(q)]))}</div>` : ''}
    ${cinta('Llevas en el carro')}${carro.length ? `<div class="cerco-carro">${carro.map(([q, n]) => {
      const cabe = Math.floor(tope - (x.almacen[q] ?? 0)), pasa = Math.min(Math.floor(n), cabe);
      return `<button type="button" data-cerco="dejar:${q}:${pasa}"${pasa < 1 ? ' disabled' : ''}>${dibujo(`r-${q}`)}<b>${miles(Math.floor(n))}</b><span>${pasa < 1 ? 'No cabe más' : pasa < Math.floor(n) ? `Dejar ${miles(pasa)}` : `Dejar ${escapar(RECURSO_NOMBRE[q] ?? q).toLowerCase()}`}</span></button>`;
    }).join('')}</div>` : pista('Tu carro está vacío.')}
    ${cinta('El tamaño del almacén')}<ol class="cerco-tam">${[0, ...r.almacenAmpliaciones].map((_, i) => `<li class="${i === x.ampliaciones ? 'es' : i < x.ampliaciones ? 'ya' : ''}"${i === x.ampliaciones ? ' aria-current="step"' : ''}><i>${dibujo('alijo')}</i><b>${miles(topeDelAlmacen(r, i))}</b></li>`).join('')}</ol>${pista('Lo que cabe de cada cosa. Lo que no cabe se queda en tu carro.')}${htmlAmpliar(p, c, r)}
    ${nota(dibujo('r-trigo'), 'Tus víveres', `${tuyos} de ${caben}, para cuando salgas.`, acto('Llenar', 'data-cerco="viveres"', { apagado: tuyos >= caben || hay('trigo') < 1 }), 'cerco-corta')}
    ${nota(dibujo('brecha'), `Una brecha cuesta ${r.brechaMadera} de madera`, hay('madera') < r.brechaMadera ? 'Aquí no hay bastante.' : `Aquí hay para ${Math.floor(hay('madera') / r.brechaMadera)}.`)}</div>${pie('error-cerco')}`;
}

const ARMA: Record<ArmaDeAsedio, [nombre: string, que: string]> = {
  escalas: ['Juego de escalas', 'Cuatro escalas para subir al muro. No sirven contra una empalizada.'],
  ariete: ['Ariete', 'Rompe las puertas. Vale también contra una empalizada.'],
  torre: ['Torre de asedio', 'Se arrima al muro y tu tropa pasa a lo alto. No sirve contra una empalizada.'],
};

/** Las armadas y, si hay tope, los sitios que quedan; la que se está armando, a medias. */
function htmlPiezas(arma: ArmaDeAsedio, hay: number, armando: boolean, tope?: number): string {
  if (tope === undefined) return `<div class="cerco-piezas"><i class="${hay ? 'ya' : armando ? 'es' : ''}">${dibujo(arma)}</i><b>× ${miles(hay)}</b></div>`;
  return `<div class="cerco-piezas" role="img" aria-label="${hay} de ${tope}">${Array.from({ length: tope }, (_, i) => `<i class="${i < hay ? 'ya' : armando && i === hay ? 'es' : ''}">${dibujo(arma)}</i>`).join('')}</div>`;
}

/** Lo que va al asalto tal como está, o cuándo estará la que se arma. */
function avisoDeArmas(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): Aviso {
  const { armas, armando } = c.campamento!, salen = salenLasArmas(p, c, r), listas = textoDeArmas(armas);
  if (asaltoDe(p, c)) return ['Fuera', 'r', 'Las armas ya han salido', 'Aquí quedan las que se armen para otro día.'];
  if (armando) {
    const llega = armando.listaEn <= salen;
    return [textoEnTiempoReal(armando.listaEn - p.instante), llega ? 'a' : 'r', `Se arma ${unArma(armando.arma)}`, `${llega ? `Estará ${cuando(armando.listaEn)}` : 'No llega a tiempo para el próximo asalto'}.${listas ? ` Listo: ${listas}.` : ''}`];
  }
  return listas ? ['Listo', 'v', `Al asalto: ${listas}`, `Salen ${cuando(salen)}. Lo que no esté armado, no va.`] : ['Nada', 'r', 'No hay ninguna armada', `Para el asalto, tienen que estar listas ${cuando(salen)}.`];
}

export function htmlArmas(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const { armas, armando, almacen } = c.campamento!, manda = mandaEn(p, c);
  return `${cabecera('Armas de asedio', 'data-panel-cerrar', 'torre')}${banda}<div class="losa-cuerpo">${htmlAviso(avisoDeArmas(p, c, r))}
    ${nota(dibujo('r-madera'), `Hay ${miles(Math.floor(almacen['madera'] ?? 0))} de madera`, 'Las armas se hacen aquí, con la del almacén. Al empezar una se gasta su madera.', acto('Traer más', 'data-panel="almacen"'), 'cerco-corta')}
    ${ARMAS.map((arma) => {
      const { madera, minutos, tope } = r.armas[arma], impide = manda ? impideArmar(p, c, r, arma) : null, [nombre, que] = ARMA[arma];
      return `<section class="cerco-arma">${htmlPiezas(arma, armas[arma], armando?.arma === arma, tope)}<div><h3>${nombre}</h3><p>${que}</p><p class="cerco-precio">${recursos([['madera', madera]])}<span>${dibujo('avisos')}${textoEnTiempoReal(minutos * MINUTO)}</span></p></div>
        ${manda ? `<div class="cerco-armar">${acto('Armar', `data-cerco="armar:${arma}"`, { id: 'martillo', clase: 'fuerte', apagado: impide !== null })}${impide ? `<small>${escapar(impide)}</small>` : ''}</div>` : ''}</section>`;
    }).join('')}
    ${manda ? '' : pista('Las mandan armar el Rey, un General o quien plantó el cerco.')}
    ${cinta('Antes de gastar la madera')}${nota(dibujo('batalla'), 'Se gastan en el asalto', 'Las que van no vuelven, se usen o no.')}${nota(dibujo('general'), 'Una salida os rompe una', 'Si salen a por el campamento y ganan, perdéis la que se esté armando o la más cara.')}</div>${pie('error-cerco')}`;
}

export function htmlGente(p: ProyeccionJugador, c: CercoDeMapa): string {
  const columnas = columnasDentro(p, c), dentro = columnas.reduce((t, x) => t + x.participantes.length, 0), caben = cabenEnElAsalto(), mia = miColumna(p);
  const guardia = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'cerco' && s.contenedor.cercoId === c.id), llevas = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === mia?.id && s.cantidad > 0);
  const ajenas = (c.campamento?.guarnicionIds.length ?? 0) - guardia.length;
  const escuadra = (s: (typeof guardia)[number], orden: string, hace: string): string => `<button type="button" data-cerco="${orden}:${escapar(s.id)}">${tropa(s.tropaId, 66)}<b>${escapar(s.nombre)}</b><small>${hace}</small></button>`;
  return `${cabecera('Quién está', 'data-panel-cerrar', 'compania')}${banda}<div class="losa-cuerpo">
    <div class="cerco-huecos" role="img" aria-label="${dentro} de ${caben} héroes para el asalto">${Array.from({ length: caben }, (_, i) => `<i${i < dentro ? ' class="ll"' : ''}>${i < dentro ? dibujo('casco') : ''}</i>`).join('')}</div>${pista(`<b>${dentro} de ${caben}</b> héroes para el asalto. Vuestros mercenarios llenan los huecos.`)}
    ${cinta('Dentro del campamento')}${columnas.sort((x, y) => Number(y === mia) - Number(x === mia)).map((x) => `<section class="mu-hueste">${[...x.participantes].sort((a, b) => Number(b.heroeId === x.liderId) - Number(a.heroeId === x.liderId)).map((q, i) => filaHeroe(p, x, q.heroeId, '', i > 0)).join('')}</section>`).join('')}
    ${cinta('Se quedan de guardia')}${guardia.length ? `<div class="cerco-guarda">${guardia.map((s) => escuadra(s, 'sacar', 'Tuya. Llévatela')).join('')}</div>` : ''}
    ${pista(`${ajenas > 0 ? `${guardia.length ? 'Y ' : 'Hay '}${cuantos(ajenas, 'escuadra')} de otros. ` : guardia.length ? '' : 'Nadie todavía. '}Defienden el campamento si salen a por él, también cuando no estéis.`)}
    ${llevas.length ? `${cinta('Dejar tropa tuya')}<div class="cerco-guarda">${llevas.map((s) => escuadra(s, 'guardar', 'Dejar aquí')).join('')}</div>` : ''}</div>${pie('error-cerco')}`;
}

/** Colgar uno ocupa la ventana entera, con sus botones al pie. */
export function htmlTablonDeCerco(p: ProyeccionJugador, c: CercoDeMapa): string {
  const x = tablonDelCampamento(p, c);
  return `${cabecera('El tablón del cerco', 'data-panel-cerrar', 'tribuna')}${banda}<div class="losa-cuerpo"><div class="vp">${x.html}</div></div>${x.pie ?? ''}${banda}`;
}

// ---------------------------------------------------------------- el asalto

/** El asalto a una ciudad: quiénes van, cuánto dura y unirse. Vale para los dos bandos. */
export function htmlAsalto(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, cerrar = 'data-panel-cerrar'): string {
  const b = asaltoDe(p, c);
  if (!b) return '';
  const ciudad = ciudadDe(p, c.asentamientoId), tuyo = b.ladoPropio ?? b.ladoParaUnirse ?? (c.defensoraId === p.faccionId ? 'defensor' : 'atacante'), defiendes = tuyo === 'defensor', suyo = defiendes ? 'atacante' : 'defensor', mio = b.bandos[tuyo], lleno = mio.capacidadMaxima > 0 && mio.heroes >= mio.capacidadMaxima;
  const convoca = b.estado === 'convocando', falta = b.convocatoriaHasta ? segundosParaEntrar(b.convocatoriaHasta, instanteDeMundo() ?? p.instante) : 0, rival = nombreDe(p, defiendes ? c.atacanteId : c.defensoraId), dura = ciudad.muralla === false ? r.duracionSinMurallaMinutos : r.duracionConMurallaMinutos;
  const bando = (lado: 'atacante' | 'defensor'): string => { const x = b.bandos[lado], caben = x.capacidadMaxima || cabenEnElAsalto(); return `<div class="cerco-huecos ${lado === tuyo ? '' : 'en'}">${Array.from({ length: Math.max(caben, x.heroes) }, (_, i) => `<i${i < x.heroes ? ' class="ll"' : ''}>${i < x.heroes ? dibujo('casco', faccionColor(lado === 'atacante' ? c.atacanteId : c.defensoraId, p.facciones)) : ''}</i>`).join('')}</div>${pista(`<b>${x.heroes} de ${caben}</b> ${lado === 'defensor' ? 'héroes, y la guarnición de la ciudad' : 'héroes'}.`)}`; };
  const fase = c.cita && c.cita.fases > 1 ? c.cita.fase : b.contexto['fase'] === 'interior' ? 2 : b.contexto['fase'] === 'murallas' ? 1 : 0;
  const armas = textoDeArmas((b.contexto['armas'] ?? {}) as ArmasDeAsedio);
  const etapa = (n: number, d: string, nombre: string): string => `<div class="${n < fase ? 'ya' : n === fase ? 'es' : ''}">${dibujo(d)}<b>${nombre}</b><small>${n < fase ? 'Ayer, ganada' : n === fase ? 'Ahora' : 'Mañana, si ganáis'}</small></div>`;
  return `${cabecera(`El asalto a ${ciudad.nombre}`, cerrar, 'ariete')}${banda}<div class="losa-cuerpo">
    ${htmlAviso(convoca ? [reloj(falta), 'r', defiendes ? `${rival} os ataca enseguida` : 'El asalto empieza enseguida', 'También podrás unirte con la batalla empezada, mientras quede sitio.'] : ['Se lucha', 'r', 'La batalla ha empezado', b.ladoPropio ? 'Ya estás dentro.' : lleno ? 'Vuestro bando está lleno.' : 'Aún puedes entrar: queda sitio.'])}
    ${fase ? `${cinta('Dos días, por ser de nivel 5')}<div class="cerco-fases">${etapa(1, 'e-muralla', 'La muralla')}<i></i>${etapa(2, 'trono', 'El interior')}</div>` : ''}
    ${cinta(defiendes ? 'Defendéis' : 'Vosotros')}${bando(tuyo)}${cinta(nombreDeFaccion(p, defiendes ? c.atacanteId : c.defensoraId))}${bando(suyo)}
    ${armas ? nota(dibujo('torre'), defiendes ? 'Traen armas de asedio' : 'Lleváis armas de asedio', `${armas}.`) : ''}
    ${nota(dibujo('porton'), convoca ? `Al empezar se cierra ${defiendes ? 'la ciudad' : 'el campamento'}` : `Ya no se entra en ${defiendes ? 'la ciudad' : 'el campamento'}`, `Se unen los que ${convoca ? 'estén' : 'ya estén'} dentro.`)}
    ${cinta('La muralla')}${htmlMuro(p, ciudad, c.defensoraId, r, null)}
    <div class="cerco-datos">${datos(dato(`${dura} min`, defiendes ? 'para aguantar' : 'para tomarla'), dato(defiendes ? 'Ganáis' : `Gana ${rival}`, 'si se acaba el tiempo'))}</div></div>
    ${pie('error-cerco', b.ladoPropio ? '' : acto(defiendes ? 'Unirme a la defensa' : 'Unirme al asalto', `data-cerco="unirse:${escapar(b.battleId)}"`, { id: defiendes ? 'defensa' : 'general', clase: 'fuerte', apagado: lleno || b.ladoParaUnirse === undefined }),
      b.ladoPropio ? 'Estás en el asalto. La batalla se abre sola al empezar.' : lleno ? 'No queda sitio en vuestro bando.' : b.ladoParaUnirse === undefined ? 'Ahora no puedes unirte.' : '')}`;
}

// ---------------------------------------------------------------- te cercan

/** Lo que cuesta cerrar una brecha: sus celdas, al precio de su muralla. */
export function costeDeBrecha(a: Asentamiento, b: Brecha): [string, number][] {
  const tarifa = bloqueDeDatos<{ tarifaPorCelda?: Record<string, Record<string, number>> }>('MURALLA')?.tarifaPorCelda?.[a.recintos?.find((x) => x.id === b.recintoId)?.nivel ?? 1] ?? {}, factor = factorDeDecisiones(a, 'factorCosteMuralla');
  return Object.entries(tarifa).map(([x, n]) => [x, n * b.celdas * factor]);
}

function htmlQuienCerca(p: ProyeccionJugador, cercos: CercoDeMapa[], r: ReglasCerco): string {
  const [primero] = cercos, toca = cuandoToca(p, primero!, r), hoy = primero!.cita, varios = cercos.length > 1, turno = toca - r.cierreDeTurnoMinutos * MINUTO, quien = nombreDe(p, primero!.atacanteId);
  const aviso: Aviso = primero!.eleccionHasta ? ['Perdida', 'r', `${quien} ha tomado la ciudad`, 'Está decidiendo qué hacer con ella.'] : hoy ? [cuandoCorto(hoy.en, ' '), 'r', `${quien} os asalta ${cuando(hoy.en)}`, 'Para defenderla hay que estar dentro.']
    : varios ? [cuandoCorto(turno, ' '), 'a', `El turno se decide ${cuando(turno)}`, 'Solo hay un asalto al día para toda vuestra Facción.'] : [cuandoCorto(toca, ' '), 'a', `${quien} os ha cercado`, `El primer asalto puede ser ${cuando(toca)}.`];
  const sale = (c: CercoDeMapa): string => (c.sinSalidasHasta && c.sinSalidasHasta > p.instante ? lacre('Ya salisteis', 'v') : c.eleccionHasta ? '' : `<span class="cerco-corta">${acto('Salir a por él', 'data-cerco="salir"', { id: 'general' })}</span>`);
  return `${htmlAviso(aviso)}${primero!.eleccionHasta ? verLaEleccion(primero!) : ''}${caminoDe(p, primero!, r)}
    ${cinta(varios ? 'Quiénes os cercan' : 'Quién os cerca')}${varios ? htmlCola(p, cercos, r) : ''}${cercos.map((c) => nota(escudoDe(p, c.atacanteId, 46), nombreDeFaccion(p, c.atacanteId), `Lo plantó ${escapar(nombreDeHeroe(p, c.liderId))}, ${diaDe(c.plantadoEn)}.`, sale(c))).join('')}
    ${cinta('Ganar una salida')}${pista(`Un ejército vuestro puede atacar su campamento desde el mundo, hasta ${textoEnTiempoReal(r.bloqueoMinutos * MINUTO)} antes del asalto.`)}
    ${htmlGana([['r-trigo', `Os lleváis el ${Math.round(r.fraccionSalidaViveres * 100)} % de su trigo`], ['brecha', 'Un día sin brechas nuevas'], ['r-chatarraBronce', 'Y lo que suelten los caídos']])}
    ${cinta('Mientras dure')}${nota(dibujo('caravana'), 'Vuestros pueblos no mandan nada', 'Los carros de grano no salen hasta que se vaya.')}${nota(dibujo('porton'), 'La puerta sigue abierta para vosotros', 'Se entra y se sale. Volver a la base también vale.')}${nota(dibujo('corona'), 'La capital no se puede mudar', 'Hasta que se vaya el último cerco.')}${nota(dibujo('levanta'), 'No habrá levantamientos nuevos', 'Pero con el Orden por los suelos les abrirían una puerta.')}`;
}

function htmlSuMuralla(p: ProyeccionJugador, ciudad: Ciudad, cercos: CercoDeMapa[], r: ReglasCerco): string {
  const siguiente = ciudad.muralla === false ? null : siguienteBrecha(cercos, ciudad.brechas, r), a = p.asentamientos.find((x) => x.id === ciudad.id), cierra = a && cargoDeObras(p, a.cargos);
  const fin = (b: Brecha): string => {
    if (b.cierraEn) return lacre(textoEnTiempoReal(b.cierraEn - p.instante), 'a');
    if (!cierra) return '';
    const coste = costeDeBrecha(a, b);
    return `<span class="cerco-cierra">${recursos(coste)}${acto('Cerrar', `data-cerco="cerrar:${b.id}"`, { apagado: coste.some(([x, n]) => (a.almacen?.[x]?.cantidad ?? 0) < n) })}</span>`;
  };
  return `${htmlMuro(p, ciudad, p.faccionId!, r, siguiente)}${ciudad.muralla === false ? '' : pista('Os abren como mucho una al día, os cerquen cuantos os cerquen. No se cierran solas.')}
    ${ciudad.brechas.length ? `${cinta('Las brechas')}${ciudad.brechas.map((b, i) => nota(dibujo('brecha'), nombreDeBrecha(i), b.cierraEn ? 'En obra.' : `Abierta ${diaDe(b.abiertaEn)}. Cerrarla tarda ${textoEnTiempoReal(r.brechaObraMinutos * MINUTO)}.`, fin(b))).join('')}${cierra ? '' : pista('Las cierra el Gobernador o el Maestro de Obras.')}`
    : ciudad.muralla === false ? '' : nota(dibujo('defensa'), 'La muralla está entera', siguiente === null ? '' : `La primera brecha llegaría ${cuando(siguiente)}.`)}
    ${siguiente !== null && ciudad.brechas.length ? nota(dibujo('ariete'), nombreDeBrecha(ciudad.brechas.length), `Llegaría ${siguiente <= p.instante ? 'en cualquier momento' : cuando(siguiente)}.`) : ''}`;
}

const cargoDeObras = (p: ProyeccionJugador, cargos?: { gobernadorId?: string | null; maestroObrasId?: string | null }): 'gobernador' | 'maestroObras' | null =>
  (cargos?.gobernadorId === p.heroeId ? 'gobernador' : cargos?.maestroObrasId === p.heroeId ? 'maestroObras' : null);

export function htmlHora(p: ProyeccionJugador, r: ReglasCerco): string {
  const f = p.facciones.find((x) => x.id === p.faccionId), hora = f?.horaDeAsalto?.hora ?? r.horaMinima, nueva = f?.horaDeAsalto?.nueva, rey = f?.reyId === p.heroeId;
  return `<div class="cerco-hora"><span>${dibujo('avisos')}<b>${hora}:00</b></span><p>Es la hora a la que os pueden asaltar, <b>la misma para todas vuestras ciudades</b>. La sabe todo el mundo, y es hora de Madrid.</p></div>
    ${cinta(rey ? 'Cambiarla' : 'Solo la cambia el Rey')}<div class="cerco-horas">${Array.from({ length: r.horaMaxima - r.horaMinima + 1 }, (_, i) => r.horaMinima + i).map((h) => `<button type="button" data-cerco="hora:${h}" aria-pressed="${(nueva?.hora ?? hora) === h}"${rey ? '' : ' disabled'}>${h}:00</button>`).join('')}</div>
    ${nueva ? nota(dibujo('misiones'), `Desde ${diaDe(nueva.en)}, a las ${nueva.hora}:00`, 'Los cercos ya puestos siguen con la hora de antes.') : nota(dibujo('misiones'), `El cambio tarda ${enDias(r.cambioDeHoraMinutos)}`, 'Y no mueve los cercos que ya están puestos.')}`;
}

/** Las partes de la ciudad cercada, como lengüetas de una ventana de la plaza. */
export const PARTES_DE_CERCADA: [string, string][] = [['cerco', 'El cerco'], ['muralla', 'La muralla'], ['hora', 'La hora'], ['tablon', 'Tablón']];
export function htmlCercada(p: ProyeccionJugador, plazaId: string, parte: string): string {
  const r = reglasCerco(), cercos = cercosDe(p, plazaId);
  if (!r || !cercos.length) return '';
  return `${parte === 'muralla' ? htmlSuMuralla(p, ciudadDe(p, plazaId), cercos, r) : parte === 'hora' ? htmlHora(p, r) : parte === 'tablon' ? `<div class="vp">${tablonDeLaCiudad(p, cercos, 'data-cercada="1"')}</div>` : htmlQuienCerca(p, cercos, r)}<p class="losa-fallo" data-campo="error-cerco" role="alert"></p>`;
}

// ---------------------------------------------------------------- las órdenes

/** Levantar el cerco, diciendo antes lo que cuesta. */
export async function levantar(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, ejecutar: Ejecutar): Promise<string | null> {
  const texto = c.cita ? `Ya tenéis la hora, así que cuenta como no presentarse: ${-r.noPresentarseReputacion} de reputación menos, la mitad del almacén para ${nombreDeFaccion(p, c.defensoraId)} y ${enDias(r.vetoMinutos)} sin volver a cercarla.`
    : 'Vuelve la mitad de lo que costó y lo que hay en el almacén, lo que quepa en tu carro. El resto se pierde.';
  if (!await confirmar(texto, { titulo: '¿Levantar el cerco?', aceptar: 'Levantarlo', peligro: true })) return null;
  return ejecutar('levantarCerco', { heroeId: p.heroeId, cercoId: c.id });
}

async function plantar(p: ProyeccionJugador, plazaId: string, ejecutar: Ejecutar): Promise<string | null> {
  const a = p.asentamientosAvistados.find((x) => x.id === plazaId);
  if (!a) return null;
  const declaraGuerra = relacionCon(p, a.faccionId) === 'neutral', rival = nombreDeFaccion(p, a.faccionId);
  if (!await confirmar(`${declaraGuerra ? 'Plantar el cerco es la guerra, y con ellos entran su señor y sus vasallos. ' : ''}Todo el mundo verá vuestro campamento.`, { titulo: declaraGuerra ? `¿Declarar la guerra a ${rival}?` : `¿Cercar ${a.nombre}?`, aceptar: 'Plantar el cerco', peligro: declaraGuerra })) return null;
  return ejecutar('plantarCerco', { heroeId: p.heroeId, asentamientoId: a.id, ...(declaraGuerra ? { declaraGuerra } : {}) });
}

/** Los botones de cualquiera de estas ventanas (`data-cerco="orden:dato"`). `plazaId`: la ciudad cercada, si la ventana es suya. */
export function cablearCerco(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, plazaId?: string): void {
  const heroeId = p.heroeId, cercoId = cercoActual(p)?.id, ejercitoId = miColumna(p)?.id;
  const ORDENES: Record<string, (dato: string, otro: string) => Promise<string | null>> = {
    plantar: (id) => plantar(p, id, ejecutar),
    dejar: (recurso, cantidad) => ejecutar('depositarEnCerco', { ejercitoId, cercoId, recurso, cantidad: Number(cantidad) }),
    ampliar: () => ejecutar('ampliarAlmacenDeCerco', { heroeId, cercoId }),
    armar: (arma) => ejecutar('armarEnCerco', { heroeId, cercoId, arma }),
    viveres: () => ejecutar('repostar', { heroeId, lugarId: cercoId }),
    guardar: (id) => ejecutar('guarnecerCerco', { heroeId, cercoId, escuadronIds: [id] }),
    sacar: (id) => ejecutar('retirarDeCerco', { heroeId, cercoId, escuadronIds: [id] }),
    salir: async () => { document.querySelector<HTMLElement>('#btn-salir-mundo')?.click(); return null; },
    decidir: async (id) => { reabrirFinal(id, p, ejecutar); return null; },
    unirse: (battleId) => ejecutar('unirseABatalla', { heroeId, battleId }),
    cerrar: (id) => ejecutar('repararBrecha', { asentamientoId: plazaId, cargo: cargoDeObras(p, p.asentamientos.find((a) => a.id === plazaId)?.cargos), brecha: Number(id) }),
    hora: (h) => ejecutar('fijarHoraDeAsalto', { heroeId, faccionId: p.faccionId, hora: Number(h) }),
  };
  raiz.querySelectorAll<HTMLButtonElement>('[data-cerco]').forEach((b) => b.addEventListener('click', async () => {
    const [orden, dato = '', otro = ''] = b.dataset.cerco!.split(':');
    b.disabled = true;
    const mensaje = await ORDENES[orden!]!(dato, otro);
    b.disabled = false;
    const error = raiz.querySelector<HTMLElement>('[data-campo="error-cerco"]');
    if (error) error.textContent = mensaje ?? '';
  }));
}

/** Las ventanas del campamento en el que estás: id, nombre y dibujo. */
export const partesDelCampamento = (p: ProyeccionJugador, c: CercoDeMapa): [PanelDeCerco, string, string][] => [
  ['cerco', 'El cerco', 'cerco'], ...(asaltoDe(p, c) ? [['asalto', 'El asalto', 'ariete'] as [PanelDeCerco, string, string]] : []), ['gente', 'Quién está', 'compania'], ...(c.campamento ? [['almacen', 'Almacén', 'alijo'], ...(sirvenLasArmas(p, c) ? [['armas', 'Armas', 'torre']] : []), ['tablon', 'Tablón', 'tribuna']] as [PanelDeCerco, string, string][] : []),
];
