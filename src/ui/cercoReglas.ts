// Las cuentas del cerco (reglas en `Docs/Mechanics/Cerco.md` del motor): en qué va cada uno, quién va primero, cuándo toca asaltar, las brechas, la comida y quién manda. Quien decide es el motor.
import { bloqueDeDatos, catalogoDeTecnologia, instanteDeMundo, radioDeEncuentro, radioDeProteccionMercenarios, type ProyeccionJugador } from '../apiCliente';
import { ciudadDeNivel } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import type { ArmaDeAsedio, ArmasDeAsedio, AsentamientoAvistado, BatallaVisible, Brecha, CercoDeMapa, DescansoDeAsalto, Ejercito, Reconquista } from '../tiposDominio';
import { nombreDeTecnologia } from './aedas';
import { miColumna, tropaDe } from './ejercitos';
import { ritmoDelMundo, textoEnTiempoReal } from './estadoCliente';
import { miles } from './juegoVisual';
import { minutosHerido } from './panelHeroe';
import { cuantos } from './piezas';
import { proteccionRestante } from './proteccionPlaza';
import { distanciaAlBorde } from './puerta';

export interface ReglasCerco {
  horaMinima: number; horaMaxima: number; cambioDeHoraMinutos: number;
  costePorNivel: Record<string, number>; comidaDelCampamento: number; prestigioMinimo: number;
  divisorDeReputacion: number; esperaPorDia: number;
  cierreDeTurnoMinutos: number; avisoMinimoMinutos: number; descansoMinutos: number; vetoMinutos: number;
  nivelTrasArrasar: number[]; descansoArrasadaMinutos: number; plazoReconquistaMinutos: number; fraccionCosteReconquista: number;
  brechaCadaMinutos: number; brechasAbiertas: number; brechaMadera: number; brechaObraMinutos: number;
  salidaCadaMinutos: number; fraccionSalidaViveres: number; bloqueoMinutos: number; hambreEsperandoTurnoMinutos: number;
  noPresentarseReputacion: number; fraccionReembolso: number; fraccionBotinDelDefensor: number; tributoMaximo: number; sinRebelionMinutos: number;
  duracionSinMurallaMinutos: number; duracionConMurallaMinutos: number; eleccionMinutos: number;
  almacenInicial: number; almacenAmpliaciones: ({ tope: number } & Record<string, number>)[];
  convocatoriaMinutos: number; armas: Record<ArmaDeAsedio, { madera: number; minutos: number; tecnologia: string; tope?: number }>;
}

export const reglasCerco = (alCargar?: () => void): ReglasCerco | null => bloqueDeDatos<ReglasCerco>('CERCO', alCargar);
/** Los héroes que caben por bando en un asalto. */
export const cabenEnElAsalto = (): number => bloqueDeDatos<{ capacidad?: { asedio?: number } }>('BATALLA')?.capacidad?.asedio ?? 15;

const MINUTO = 60_000, DIA = 86_400_000;

// ---------------------------------------------------------------- el reloj: los asaltos van a la hora de Madrid

const EN_MADRID = { timeZone: 'Europe/Madrid' };
const formatoDia = new Intl.DateTimeFormat('sv-SE', EN_MADRID);
const formatoHora = new Intl.DateTimeFormat('es-ES', { ...EN_MADRID, hour: '2-digit', minute: '2-digit' });
const formatoSemana = new Intl.DateTimeFormat('es-ES', { ...EN_MADRID, weekday: 'long' });
const formatoNumero = new Intl.DateTimeFormat('es-ES', { ...EN_MADRID, day: 'numeric' });

const diasEntre = (real: number, ahora: number): number => Math.round((Date.parse(formatoDia.format(real)) - Date.parse(formatoDia.format(ahora))) / DIA);

/** Un momento real dicho desde `ahora`: «hoy», «mañana», «ayer», «el viernes» y, a una semana o más, «el miércoles 30»; con su hora. */
export function fechaDe(real: number, ahora: number): { dia: string; hora: string } {
  const dias = diasEntre(real, ahora);
  const cerca = ({ '-1': 'ayer', '0': 'hoy', '1': 'mañana' } as Record<string, string>)[String(dias)];
  return { dia: cerca ?? `el ${formatoSemana.format(real)}${Math.abs(dias) < 7 ? '' : ` ${formatoNumero.format(real)}`}`, hora: formatoHora.format(real) };
}

/** De un instante de mundo al reloj real, al minuto. */
const aReal = (t: number): number => Math.round((Date.now() + (t - (instanteDeMundo() ?? Date.now())) / ritmoDelMundo()) / MINUTO) * MINUTO;
/** «hoy a las 21:00». */
export const cuando = (t: number): string => { const f = fechaDe(aReal(t), Date.now()); return `${f.dia} a las ${f.hora}`; };
/** «Hoy, 21:00»; `junto`, lo que va entre el día y la hora. */
export const cuandoCorto = (t: number, junto = ', '): string => { const f = fechaDe(aReal(t), Date.now()), d = f.dia.replace(/^el /, ''); return `${d[0]!.toUpperCase()}${d.slice(1)}${junto}${f.hora}`; };
export const diaDe = (t: number): string => fechaDe(aReal(t), Date.now()).dia;
/** Los días que faltan para un instante de mundo: 0, hoy. */
export const diasHasta = (t: number): number => diasEntre(aReal(t), Date.now());
/** «5 días»; el último, «Hoy». */
export const quedan = (t: number): string => (diasHasta(t) > 0 ? cuantos(diasHasta(t), 'día') : 'Hoy');
/** «Hoy», «Jue», «Vie». */
export const diaCorto = (n: number): string => { if (!n) return 'Hoy'; const d = formatoSemana.format(Date.now() + n * DIA); return `${d[0]!.toUpperCase()}${d.slice(1, 3)}`; };

/** Minutos de mundo dichos en tiempo real: «Nada», «40 min», «18 h», «2 d 14 h». */
export function textoDeComida(minutos: number): string {
  const m = Math.floor(minutos / ritmoDelMundo()), h = Math.floor(m / 60);
  return m < 1 ? 'Nada' : h < 1 ? `${m} min` : h < 24 ? `${h} h` : `${Math.floor(h / 24)} d ${h % 24} h`;
}

/** Las horas reales que le quedan al día de hoy en Madrid. */
export function horasDeHoy(): number {
  const [h, m] = formatoHora.format(Date.now()).split(':').map(Number);
  return 24 - h! - m! / 60;
}

/** Los descansos se cuentan por días: el día en que vencen ya se asalta. */
const antesDelDia = (t: number, hasta: number | undefined): boolean => hasta !== undefined && formatoDia.format(aReal(t)) < formatoDia.format(aReal(hasta));

/** El primer asalto de un cerco plantado ahora: la primera `hora` de la ciudad pasados el aviso mínimo y, si la arrasaron, su descanso. */
export function primerAsalto(hora: number, arrasadaHasta: number | undefined, r: ReglasCerco, ahora: number): number {
  const desde = ahora + r.avisoMinimoMinutos * MINUTO, [h, m] = formatoHora.format(aReal(desde)).split(':').map(Number);
  let t = desde + ((hora * 60 - h! * 60 - m! + 1440) % 1440) * MINUTO * ritmoDelMundo();
  while (antesDelDia(t, arrasadaHasta)) t += DIA * ritmoDelMundo();
  return t;
}

// ---------------------------------------------------------------- los cercos

/** Lo que se sabe de la ciudad cercada, esté donde esté en la proyección. */
export interface Ciudad { id: string; nombre: string; nivel: number; muralla?: boolean; brechas: Brecha[]; descanso?: DescansoDeAsalto; arrasadaHasta?: number; /** Solo de las tuyas: el nivel de su muralla. */ material?: number }
export function ciudadDe(p: ProyeccionJugador, id: string): Ciudad {
  const tuya = [...p.asentamientos, ...(p.plazasPropias ?? [])].find((a) => a.id === id), vista = p.asentamientosAvistados.find((a) => a.id === id), a = tuya ?? vista;
  const vieja = p.asentamientosConocidos.find((x) => x.asentamientoId === id), recintos = tuya?.recintos ?? [];
  return {
    id, nombre: a?.nombre ?? vieja?.nombre ?? 'la ciudad', nivel: a?.nivel ?? vieja?.nivel ?? 1, muralla: tuya?.recintos ? recintos.length > 0 : vista?.tieneMuralla,
    brechas: a?.brechas ?? [], descanso: a?.descansoDeAsalto, arrasadaHasta: a?.arrasadaHasta, material: recintos.length ? Math.max(...recintos.map((x) => x.nivel)) : undefined,
  };
}

/** ¿Vas con quien lo plantó? Los de su Facción y quien esté en su campamento. */
export const esNuestro = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.atacanteId === p.faccionId || cercoActual(p)?.id === c.id;

/** La batalla del asalto, desde que se convoca. */
export const asaltoDe = (p: ProyeccionJugador, c: CercoDeMapa): BatallaVisible | undefined => (p.batallas ?? []).find((b) => b.contexto.tipo === 'asedio' && b.contexto['cercoId'] === c.id);

/** El cerco en cuyo campamento estás. */
export function cercoActual(p: ProyeccionJugador): CercoDeMapa | undefined {
  const u = p.heroe.ubicacion;
  return u.tipo === 'cerco' ? p.cercos?.find((c) => c.id === u.cercoId) : undefined;
}

export const cercosDe = (p: ProyeccionJugador, asentamientoId: string): CercoDeMapa[] => enOrden((p.cercos ?? []).filter((c) => c.asentamientoId === asentamientoId));

/** Quién va primero: el que ya tiene hora, luego el que perdió la ciudad y al final el que rompió un lazo hace poco; entre medias, el que más pesa y, a igual peso, el que plantó antes. */
export const enOrden = (cercos: readonly CercoDeMapa[]): CercoDeMapa[] => {
  const conHora = (c: CercoDeMapa): number => Number(Boolean(c.cita || c.eleccionHasta));
  const grupo = (c: CercoDeMapa): number => (c.reconquista ? 0 : c.lazoRoto ? 2 : 1);
  return [...cercos].sort((a, b) => conHora(b) - conHora(a) || grupo(a) - grupo(b) || b.pesoDeTurno - a.pesoDeTurno || a.plantadoEn - b.plantadoEn);
};

/** Los que compiten por el turno de ese cerco: hay un asalto al día por Facción defensora, sea cual sea la ciudad. */
export const colaDe = (p: ProyeccionJugador, c: CercoDeMapa): CercoDeMapa[] => enOrden((p.cercos ?? []).filter((x) => x.defensoraId === c.defensoraId));

/** El primer asalto que puede tocarle: el que ya tiene hora o, si no, su primer día aún sin cerrar que no frene la ciudad. Arrasada, frena a todos; el descanso de siempre, no a quien la perdió. */
export function proximoAsalto(c: CercoDeMapa, { descanso, arrasadaHasta }: Pick<Ciudad, 'descanso' | 'arrasadaHasta'>, r: ReglasCerco, ahora: number): number {
  if (c.cita) return c.cita.en;
  const frena = (t: number): boolean => antesDelDia(t, arrasadaHasta) || (descanso !== undefined && !c.reconquista && c.peso <= descanso.peso && antesDelDia(t, descanso.hasta));
  let t = c.primeraHora;
  while (t - r.cierreDeTurnoMinutos * MINUTO <= ahora || frena(t)) t += DIA;
  return t;
}

/** El descanso que tendrá la ciudad si aguanta el asalto que `primero` ya tiene a su hora. */
export const descansoTras = (primero: CercoDeMapa, r: ReglasCerco): DescansoDeAsalto | undefined =>
  primero.cita && { hasta: primero.cita.en + r.duracionConMurallaMinutos * MINUTO + r.descansoMinutos * MINUTO, peso: primero.peso };

/** Cuándo puede tocarle el asalto, si la ciudad aguanta el que ya tenga puesto otro. */
export function cuandoToca(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): number {
  const primero = colaDe(p, c)[0] ?? c, { descanso, arrasadaHasta } = ciudadDe(p, c.asentamientoId);
  return proximoAsalto(c, { descanso: (primero.asentamientoId === c.asentamientoId ? descansoTras(primero, r) : undefined) ?? descanso, arrasadaHasta }, r, p.instante);
}

/** Cuándo se abriría la siguiente brecha de una ciudad: una al día como mucho, a un día de plantar y de la última salida ganada; nada con todas abiertas. */
export function siguienteBrecha(cercos: readonly CercoDeMapa[], brechas: readonly Brecha[], r: ReglasCerco): number | null {
  if (!cercos.length || brechas.length >= r.brechasAbiertas) return null;
  const cada = r.brechaCadaMinutos * MINUTO;
  // shortcut: una brecha ya cerrada no llega, y la siguiente se anuncia antes de lo debido si se cerró hace menos de un día; hasta que el motor mande cuándo fue la última
  return Math.max(Math.min(...cercos.map((c) => Math.max(c.plantadoEn + cada, c.sinSalidasHasta ?? 0))), ...brechas.map((b) => b.abiertaEn + cada));
}

/** Los héroes de dentro del campamento: los de las columnas que están en él. */
export const columnasDentro = (p: ProyeccionJugador, c: CercoDeMapa): Ejercito[] => p.ejercitos.filter((e) => e.dentroDe === c.id);

type Campamento = NonNullable<CercoDeMapa['campamento']>;
/** Lo que cabe de cada recurso, y la siguiente ampliación. */
export const topeDelAlmacen = (r: ReglasCerco, ampliaciones: number): number => (ampliaciones ? r.almacenAmpliaciones[ampliaciones - 1]?.tope : undefined) ?? r.almacenInicial;
export const minutosDeComida = (x: Campamento): number => (x.trigoPorMinuto > 0 ? (x.almacen['trigo'] ?? 0) / x.trigoPorMinuto : Infinity);

// ---------------------------------------------------------------- las armas de asedio

export const ARMAS: ArmaDeAsedio[] = ['escalas', 'ariete', 'torre'];
const COMO_SE_CUENTAN: Record<ArmaDeAsedio, [string, string]> = { escalas: ['un juego de escalas', 'juegos de escalas'], ariete: ['un ariete', 'arietes'], torre: ['una torre', 'torres'] };
export const unArma = (arma: ArmaDeAsedio): string => COMO_SE_CUENTAN[arma][0];
/** «2 torres, un ariete y 3 juegos de escalas»; nada si no hay ninguna. */
export const textoDeArmas = (x: ArmasDeAsedio): string =>
  [...ARMAS].reverse().filter((a) => x[a] > 0).map((a) => (x[a] === 1 ? unArma(a) : `${miles(x[a])} ${COMO_SE_CUENTAN[a][1]}`)).join(', ').replace(/, ([^,]*)$/, ' y $1');

/** ¿Hay aún muralla que asaltar? Sin ella, o con el muro ya ganado, no se arma nada. */
export const sirvenLasArmas = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.campamento !== undefined && ciudadDe(p, c.asentamientoId).muralla !== false && !c.cita?.fase && !c.eleccionHasta;

/** Cuándo salen del campamento hacia el asalto: la que no esté armada entonces, no va. */
export const salenLasArmas = (p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): number => cuandoToca(p, c, r) - r.convocatoriaMinutos * MINUTO;

/** Por qué no se puede armar ahora; nada si se puede. */
export function impideArmar(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, arma: ArmaDeAsedio): string | null {
  const { armas, armando, almacen } = c.campamento!, { madera, tecnologia, tope = Infinity } = r.armas[arma], falta = madera - (almacen['madera'] ?? 0);
  return !(p.tecnologiasAdoptadas ?? []).includes(tecnologia) ? `Tu Facción no sabe aún ${nombreDeTecnologia(catalogoDeTecnologia(), tecnologia)}.`
    : c.batallaId ? 'Con la batalla en marcha no se arma nada.'
      : armas[arma] + Number(armando?.arma === arma) >= tope ? 'No caben más.'
        : armando ? 'Se arma una cada vez.'
          : falta > 0 ? `Faltan ${miles(Math.ceil(falta))} de madera.` : null;
}

// ---------------------------------------------------------------- quién manda y qué hace falta para plantar

/** El Rey o un General de cualquier ciudad: los que plantan. */
export function mandaCercos(p: ProyeccionJugador): boolean {
  const f = p.facciones.find((x) => x.id === p.faccionId);
  return f?.reyId === p.heroeId || Boolean(f?.miembros?.find((m) => m.heroeId === p.heroeId)?.cargos.some((x) => x.startsWith('general@')));
}
/** Levantarlo y ampliar su almacén: ellos y quien lo plantó. */
export const mandaEn = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.atacanteId === p.faccionId && (c.liderId === p.heroeId || mandaCercos(p));

/** Una ciudad que se puede cercar: con mando, de otra Facción y sin alianza ni vasallaje. */
export const cercable = (p: ProyeccionJugador, faccionId: string): boolean => mandaCercos(p) && ['guerra', 'neutral'].includes(relacionCon(p, faccionId));

export const costeDeCerco = (r: ReglasCerco, nivel: number, fraccion = 1): [string, number][] => Object.entries(r.costePorNivel).map(([recurso, n]) => [recurso, n * nivel * fraccion]);

/** Hasta cuándo puede tu Facción reconquistar con ventaja esa ciudad; nada si no la perdió. */
export const reconquistaHasta = (p: ProyeccionJugador, a: { reconquista?: Reconquista }): number | undefined =>
  (a.reconquista?.faccionId === p.faccionId && a.reconquista!.hasta > p.instante ? a.reconquista!.hasta : undefined);

/** Hasta cuándo no la asalta nadie por arrasada; nada si ya pasó. */
export const arrasadaAun = (p: ProyeccionJugador, a: { arrasadaHasta?: number }): number | undefined => (a.arrasadaHasta !== undefined && a.arrasadaHasta > p.instante ? a.arrasadaHasta : undefined);

/** En qué nivel queda una ciudad al arrasarla: 0, en ruinas. */
export const nivelTrasArrasar = (r: ReglasCerco, nivel: number): number => r.nivelTrasArrasar[Math.min(nivel, r.nivelTrasArrasar.length) - 1] ?? 0;

/** Lo que lleva la columna: su carro y sus caravanas adjuntas. */
export function loQueLleva(p: ProyeccionJugador, c: Ejercito | undefined): Record<string, number> {
  const todo: Record<string, number> = { ...c?.suministro };
  for (const x of p.caravanas) if (c?.caravanasAdjuntasIds?.includes(x.id)) for (const [r, n] of Object.entries(x.contenido ?? {})) todo[r] = (todo[r] ?? 0) + n;
  return todo;
}

/** Los minutos que comería el campamento con los víveres y el trigo que trae la columna. */
export function minutosAlPlantar(p: ProyeccionJugador, c: Ejercito, r: ReglasCerco): number {
  const l = bloqueDeDatos<{ factorConsumoEnMarcha: number; factorConsumoEstacionado: number }>('LOGISTICA'), racion = bloqueDeDatos<{ racionPorSoldadoPorMinuto: number }>('MILITAR')?.racionPorSoldadoPorMinuto, heroe = bloqueDeDatos<{ consumoPorParticipante: number }>('MOVIMIENTO')?.consumoPorParticipante;
  if (!l || racion === undefined || heroe === undefined) return Infinity;
  const soldados = c.participantes.reduce((t, x) => t + (tropaDe(p, c, x.heroeId) ?? []).reduce((u, s) => u + s.cantidad, 0), 0);
  return ((p.heroe.viveres ?? 0) + (loQueLleva(p, c)['trigo'] ?? 0)) / (r.comidaDelCampamento * (soldados * racion + c.participantes.length * heroe) * l.factorConsumoEnMarcha * l.factorConsumoEstacionado);
}

export interface RequisitoDeCerco { dibujo: string; nombre: string; falta: string | null }

function sinEjercito(p: ProyeccionJugador, c: Ejercito | undefined): string | null {
  const herido = minutosHerido(p);
  return !c || c.tipo !== 'ejercito' ? 'Solo un ejército planta un cerco.' : c.formacion ? 'Tu ejército aún se está formando.' : c.liderId !== p.heroeId ? 'Lo planta el Líder del ejército.'
    : herido !== null ? `Estás herido: faltan ${herido} min.` : c.enBatalla ? 'Tu ejército está en una batalla.' : null;
}

export function requisitosDeCerco(p: ProyeccionJugador, a: AsentamientoAvistado, r: ReglasCerco): RequisitoDeCerco[] {
  const c = miColumna(p), prestigio = p.facciones.find((f) => f.id === p.faccionId)?.prestigio ?? 0, protegida = proteccionRestante(a, p.instante);
  const cerca = (x: { x: number; y: number }): boolean => p.campamentosMercenarios.some((m) => Math.hypot(m.posicion.x - x.x, m.posicion.y - x.y) <= radioDeProteccionMercenarios());
  return [
    { dibujo: 'general', nombre: 'Mandas: Rey o General', falta: mandaCercos(p) ? null : 'Solo planta un cerco el Rey o un General.' },
    { dibujo: 'ejercito', nombre: 'Llevas tú el ejército', falta: sinEjercito(p, c) },
    { dibujo: ciudadDeNivel(a.nivel), nombre: 'Al pie de la ciudad', falta: c && distanciaAlBorde(p, c.posicionActual, a.posicion) <= radioDeEncuentro() + 1e-9 ? null : 'Acércate más a la ciudad.' },
    ...(reconquistaHasta(p, a) === undefined ? [{ dibujo: 'laurel', nombre: `${r.prestigioMinimo} de prestigio`, falta: prestigio >= r.prestigioMinimo ? null : `Tu Facción tiene ${Math.floor(prestigio)} de prestigio.` }] : []),
    { dibujo: 'relacion', nombre: 'Ni aliada ni vasalla', falta: ['guerra', 'neutral'].includes(relacionCon(p, a.faccionId)) ? null : 'Antes hay que romper el trato que tenéis.' },
    { dibujo: 'defensa', nombre: 'Sin protección', falta: protegida === undefined ? null : `Está protegida ${textoEnTiempoReal(protegida)} más.` },
    { dibujo: 'cerco', nombre: 'Ningún otro cerco vuestro', falta: cercosDe(p, a.id).some((x) => x.atacanteId === p.faccionId) ? 'Tu Facción ya la tiene cercada.' : null },
    { dibujo: 'mercenarios', nombre: 'Lejos de mercenarios', falta: cerca(a.posicion) || (c && cerca(c.posicionActual)) ? 'Junto a un campamento de mercenarios nadie inicia un combate.' : null },
  ];
}
