// El adaptador de lectura (decisión del autor, 2026-10-26): lo que guarda el almacén de la sesión del contrato 05, convertido a la
// `ProyeccionJugador` que ya leen los paneles (la del REST del backend TypeScript). Las unidades se pasan aquí y en ningún otro sitio:
// el contrato viaja en milésimas (espacio, cantidades, ritmos) y sus instantes cuentan desde 2026-01-01; la interfaz trabaja en unidades
// y en ms de época Unix, como antes.
//
// Lo que el contrato no trae, o aún no está traducido, sale vacío (listas) o ausente (opcionales): los paneles ya lo toleran porque el
// backend viejo tampoco lo mandaba siempre.
import type { Almacen, Cuerpo, CuerpoDe } from '../contrato/almacen';
import type { Punto, Ritmo, Cantidades, ObjetivoDeEncargo, ParadaEncargo, ObjetivoMercenario } from '../contrato/gen/bronzeage/v1/common_pb';
import { TipoEntidad } from '../contrato/gen/bronzeage/v1/common_pb';
import * as pb from '../contrato/gen/bronzeage/v1/entities_pb';
import { EstadoBatalla, LadoId, TipoEstructuraOcupable, type Batalla, type ContextoContraRebeldes, type ContextoIntentoOcupacion, type ContextoLevantamiento, type ContextoRetoma } from '../contrato/gen/bronzeage/v1/battle_pb';
import type { Bienvenida } from '../contrato/gen/bronzeage/v1/session_pb';
import type { ProyeccionJugador, PartidaSinHeroe } from '../apiCliente';
import type * as d from '../tiposDominio';

/** 2026-01-01T00:00:00Z: el cero de los instantes del contrato (common.proto). */
export const EPOCA_CONTRATO = Date.UTC(2026, 0, 1);

// ─────────────────────────── unidades ───────────────────────────

/** Un instante del contrato a ms de época Unix (la forma de siempre de la interfaz). */
export const instante = (ms: bigint | undefined): number | undefined => (ms === undefined ? undefined : Number(ms) + EPOCA_CONTRATO);
/** Y al revés: lo que la interfaz da a lo que el contrato espera. */
export const aContrato = (ms: number): bigint => BigInt(Math.round(ms - EPOCA_CONTRATO));

const mil = (v: bigint | number | undefined): number => Number(v ?? 0) / 1000;
const ppm = (v: bigint | number | undefined): number => Number(v ?? 0) / 1_000_000;
const punto = (p: Punto | undefined): d.Point => ({ x: mil(p?.x), y: mil(p?.y) });
const contornos = (zona: pb.ContornoZona[]): d.Point[][] => zona.map((c) => c.puntos.map(punto));
const cantidades = (c: Cantidades | undefined): Record<string, number> =>
  Object.fromEntries(Object.entries(c?.porId ?? {}).map(([k, v]) => [k, mil(v)]));
const opcional = <T>(v: T | undefined | null): T | undefined => (v === undefined || v === null || v === '' ? undefined : v);

/** El valor de un ritmo en el instante de mundo `ahora` (ms del contrato), en unidades. En escalones no se interpola. */
function valorDeRitmo(r: Ritmo | undefined, ahora: number): number {
  if (!r) return 0;
  let v = Number(r.valorEnT0);
  if (!r.enEscalones) v += (Number(r.porMinuto) * (ahora - Number(r.t0Ms))) / 60_000;
  if (r.maximo !== undefined) v = Math.min(v, Number(r.maximo));
  if (r.minimo !== undefined) v = Math.max(v, Number(r.minimo));
  return v / 1000;
}

/** Cuándo llega a cero lo que va bajando. */
const seAgotaEn = (r: Ritmo | undefined): number | undefined => (r && r.porMinuto < 0n ? instante(r.t0Ms + (r.valorEnT0 * 60_000n) / -r.porMinuto) : undefined);

/** Dónde está quien sigue un plan en `ahora` (ms del contrato), y lo que le queda de ruta: empieza en la posición de ahora (como la `ruta` del
 * backend TypeScript), así que en marcha tiene siempre dos puntos o más, también en el último tramo. */
function evaluarPlan(plan: pb.Ejercito['plan'], posicion: Punto | undefined, ahora: number): { posicion: d.Point; ruta: d.Point[] } {
  const v = plan?.vertices ?? [];
  if (v.length === 0) return { posicion: punto(posicion), ruta: [] };
  const t = (i: number) => Number(v[i]!.enMs);
  if (ahora <= t(0)) return { posicion: punto(v[0]!.p), ruta: v.map((x) => punto(x.p)) };
  for (let i = 1; i < v.length; i++) {
    if (ahora < t(i)) {
      const f = (ahora - t(i - 1)) / Math.max(1, t(i) - t(i - 1));
      const a = punto(v[i - 1]!.p), b = punto(v[i]!.p);
      const aqui = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      return { posicion: aqui, ruta: [aqui, ...v.slice(i).map((x) => punto(x.p))] };
    }
  }
  return { posicion: punto(v[v.length - 1]!.p), ruta: [] };
}

/** La posición de algo ajeno en el instante y, si aún anda su plan, `enMarcha` (sin su ruta, que no se enseña): así la vista sabe que tiene que
 * recolocarlo en cada fotograma y no solo cuando el servidor manda algo (con 40-50 héroes en marcha iban a saltos, Víctor 2026-11-03). */
function enPlan(plan: pb.Ejercito['plan'], posicion: Punto | undefined, ahora: number): { posicionActual: d.Point; enMarcha?: true } {
  const { posicion: posicionActual, ruta } = evaluarPlan(plan, posicion, ahora);
  return ruta.length ? { posicionActual, enMarcha: true } : { posicionActual };
}

/** ¿Es tuya (o de tu Facción) esta caravana? La avistada (`caravana_avistada`/`fundacion_avistada` del motor) nunca lleva su plaza de origen; la
 * propia siempre (salvo la de Fundación de la administración, que no tiene, y es tuya si eres su titular). Antes se miraba que no llevase
 * `recursosAvistados`, y una ajena que volvía vacía pasaba por tuya: sin ficha al tocarla (Víctor, 2026-12-14). */
export const esCaravanaPropia = (x: Pick<pb.Caravana, 'faccionId' | 'titularId' | 'origenAsentamientoId'>, faccionId: string | null | undefined, heroeId: string): boolean =>
  Boolean(faccionId && x.faccionId === faccionId) || x.titularId === heroeId || x.origenAsentamientoId !== '';

/** La proyección `p` con lo único que cambia con el reloj en el mapa rehecho en `ahora` (ms del contrato): dónde va cada columna y caravana que
 * anda y lo que le queda de ruta. Lo demás se queda como estaba: rehacer la proyección entera en cada fotograma de la vista 3D reservaba unos
 * 70 MB/s con 50 columnas en marcha, y la recogida de basura daba tirones. Lo que no andaba en `p` no echa a andar sin que cambie el almacén, y
 * entonces llega otra `p`. */
export function moverAlInstante(p: ProyeccionJugador, a: Almacen, ahora: number): ProyeccionJugador {
  const planes = new Map<string, { plan?: pb.Ejercito['plan']; posicion?: Punto }>();
  for (const amb of a.ambitos.values()) for (const e of amb.entidades.values()) if (e.case === 'ejercito' || e.case === 'caravana' || e.case === 'aedaItinerante') planes.set(e.value.id, e.value);
  const propia = <T extends { id: string; posicionActual: d.Point; ruta?: d.Point[] }>(x: T): T => {
    const raw = planes.get(x.id);
    if (!raw || (x.ruta?.length ?? 0) < 2) return x;
    const { posicion, ruta } = evaluarPlan(raw.plan, raw.posicion, ahora);
    return { ...x, posicionActual: posicion, ruta };
  };
  const ajena = <T extends { id: string; posicionActual: d.Point; enMarcha?: true }>(x: T): T => {
    const raw = planes.get(x.id);
    if (!raw || !x.enMarcha) return x;
    const { enMarcha: _, ...resto } = x;
    return { ...resto, ...enPlan(raw.plan, raw.posicion, ahora) } as T;
  };
  return {
    ...p,
    ejercitos: p.ejercitos.map((e) => {
      const x = propia(e);
      return x === e ? e : { ...x, estado: (x.ruta?.length ?? 0) > 0 ? 'marchando' : 'estacionado' };
    }),
    caravanas: p.caravanas.map((c) => conEstancia(propia(c), planes.get(c.id)?.plan, ahora)),
    ejercitosAvistados: p.ejercitosAvistados.map(ajena),
    caravanasAvistadas: p.caravanasAvistadas?.map(ajena),
    aedasAvistados: p.aedasAvistados?.map((x) => {
      const raw = planes.get(x.id);
      if (!raw || !x.enMarcha) return x;
      const { posicionActual, enMarcha } = enPlan(raw.plan, raw.posicion, ahora);
      return { id: x.id, posicion: posicionActual, ...(x.enAsentamientoId ? { enAsentamientoId: x.enAsentamientoId } : {}), ...(enMarcha ? { enMarcha } : {}) };
    }),
  };
}

/** ¿Está la caravana dentro de una plaza, esperando a que empiece su plan? El carro de acarreo que entrega entra en su plaza y el motor le deja ya puesta la vuelta,
 * que empieza al acabar la descarga (Víctor, 2026-12-07: «se quedan en el mapa visibles cuando no se deberían mostrar ya que están dentro»). */
function conEstancia<T extends { enEstancia?: true }>(c: T, plan: pb.Ejercito['plan'] | undefined, ahora: number): T {
  const dentro = Number(plan?.vertices[0]?.enMs ?? -Infinity) > ahora;
  if (!!c.enEstancia === dentro) return c;
  const { enEstancia: _, ...resto } = c;
  return (dentro ? { ...resto, enEstancia: true } : resto) as T;
}

function hex(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += (b[i]! < 16 ? '0' : '') + b[i]!.toString(16);
  return s;
}

// ─────────────────────────── entidades ───────────────────────────

export const ESTADO_EDIFICIO: Record<number, d.Edificio['estado']> = { 1: 'en_cola', 2: 'en_construccion', 3: 'activo' };
const GRUPO_PUERTA: Record<number, d.GrupoPuerta> = { 1: 'neutrales', 2: 'aliados', 3: 'enemigos', 4: 'aedas' };
export const FACHADA: Record<number, d.Edificio['frente']> = { 1: 'norte', 2: 'este', 3: 'sur', 4: 'oeste' };
export const CLASE_CELDA: Record<number, d.CeldaMuro['clase']> = { 1: 'muro', 2: 'puerta', 3: 'torre' };
const TIPO_RELACION: Record<number, string> = { 1: 'vasallaje', 2: 'alianza', 3: 'guerra' };
const POLITICA_UNION: Record<number, 'rechazar' | 'aceptar' | 'preguntar'> = { 1: 'rechazar', 2: 'aceptar', 3: 'preguntar' };
const ESTADO_CARAVANA: Record<number, NonNullable<d.Caravana['estado']>> = { 1: 'disponible', 2: 'preparando', 3: 'adjunta', 4: 'aparcada', 5: 'en_transito', 6: 'retornando', 7: 'esperando', 8: 'en_taller' };
// Por el nombre del contrato: con números a mano el acarreo (3) salía como comercial (playtest del 2026-12-07).
export const TIPO_CARAVANA: Record<number, NonNullable<d.Caravana['tipo']>> = {
  [pb.TipoCaravana.CARAVANA_COMERCIAL]: 'comercial', [pb.TipoCaravana.CARAVANA_DE_FUNDACION]: 'construccion', [pb.TipoCaravana.CARAVANA_DE_ACARREO]: 'acarreo',
};
const CAUSA_PERDIDA: Record<number, d.CausaPerdida> = { 1: 'batalla', 3: 'sin_camino', 4: 'sin_plaza', 5: 'sin_pueblo', 6: 'ruina' };
const ORIGEN_CAMPAMENTO: Record<number, d.CampamentoBandido['origen']> = { [pb.OrigenCampamento.ORIGEN_FUNDACIONAL]: 'fundacional', [pb.OrigenCampamento.ORIGEN_DESCONTENTO]: 'descontento' };
const ESTADO_ORDEN: Record<number, d.OrdenMercado['estado']> = { 1: 'activa', 2: 'cumplida', 3: 'expirada', 4: 'cancelada' };

export function sigilo(s: pb.Faccion['sigilo']): d.Sigilo {
  return {
    formaId: s?.formaId ?? '', campoId: s?.campoId ?? '', emblemaId: s?.emblemaId ?? '', colorPrimarioId: s?.colorPrimarioId ?? '',
    colorSecundarioId: s?.colorSecundarioId ?? '', colorEmblemaId: s?.colorEmblemaId ?? '', orlaId: s?.orlaId ?? '', colorOrlaId: s?.colorOrlaId ?? '',
  };
}

const objetivoDeEncargo = (o: ObjetivoDeEncargo | undefined): d.ObjetivoEncargo => ({ tipo: (o?.tipo ?? 'material') as d.TipoEncargo, objetivoId: o?.objetivoId ?? '', recurso: o?.recurso, origenId: o?.origenId });
/** Milésimas en lo que se carga; minutos o veces en lo demás. */
const cantidadDeEncargo = (o: ObjetivoDeEncargo | undefined, n: bigint): number => (o?.tipo === 'porte' || o?.tipo === 'material' ? mil(n) : Number(n));

function tablonDeEncargos(t: pb.TablonDeEncargos): d.TablonDeEncargos {
  return {
    abiertosMaximo: t.abiertosMaximo, fondo: Number(t.fondo),
    encargos: t.encargos.map((e) => ({
      id: e.id, objetivo: objetivoDeEncargo(e.objetivo), cantidad: cantidadDeEncargo(e.objetivo, e.cantidad), puestos: e.puestos, hasta: instante(e.hastaMs)!, texto: e.texto, autorId: e.autorId, cargo: e.cargo, cerrado: e.cerrado,
      paga: { monedas: Number(e.paga?.monedas ?? 0), medallasHeroe: e.paga?.medallasHeroe ?? 0, medallasUnidad: e.paga?.medallasUnidad ?? 0, planos2: e.paga?.planos2 ?? 0, planos3: e.paga?.planos3 ?? 0 },
      aceptaciones: e.aceptaciones.map((a) => ({ heroeId: a.heroeId, avance: cantidadDeEncargo(e.objetivo, a.avance), cumplida: a.cumplida, cobrada: a.cobrada, sacado: mil(a.sacado), desde: instante(a.desdeMs) })),
    })),
    borradores: t.borradores.map((b) => ({ objetivo: objetivoDeEncargo(b.objetivo), cantidad: cantidadDeEncargo(b.objetivo, b.cantidad), puestos: b.puestos })),
    cupo: t.cupo ? { medallasHeroe: t.cupo.medallasHeroe, medallasUnidad: t.cupo.medallasUnidad, planos2: t.cupo.planos2, planos3: t.cupo.planos3 } : undefined,
  };
}

function faccion(f: pb.Faccion, ahora: number): d.Faccion {
  return {
    id: f.id, nombre: f.nombre, sigilo: sigilo(f.sigilo), reyId: f.reyId ?? null, embajadorId: f.embajadorId ?? null, nivel: f.nivel,
    experiencia: mil(f.experiencia), ciudadanosIds: f.ciudadanosIds, solicitudes: f.solicitudes.map((s) => ({ heroeId: s.heroeId, nivel: s.nivel, clase: s.clase })), puerta: f.puerta as d.PuertaDeFaccion, busca: f.busca || undefined, relevoReyEn: instante(f.relevoReyEnMs), tratosDeHoy: f.tratosDeHoy.map((t) => ({ faccionId: t.faccionId, hasta: instante(t.hastaMs)! })), reputacion: valorDeRitmo(f.reputacion, ahora),
    admiteOtrasEnAtaques: f.admiteOtrasEnAtaques, capitalDesignadaEn: instante(f.capitalDesignadaEnMs),
    capitalId: f.capitalId, derrotadaPor: f.derrotadaPor, esBot: f.esBot, horaDeAsalto: horaDeAsalto(f),
    liga: f.liga ? { miembrosIds: f.liga.miembrosIds, tieneVasallaje: f.liga.tieneVasallaje, granReyId: f.liga.granReyId } : undefined,
    miembros: f.miembros.length ? f.miembros.map((m) => ({ heroeId: m.heroeId, residenciaId: m.residenciaId, cargos: m.cargos, participacion: Number(m.participacion), marca: m.marca, rango: m.rango as d.RangoDeFaccion | undefined })) : undefined,
    capacidad: f.capacidad ? { miembros: f.capacidad.miembros, miembrosMaximo: f.capacidad.miembrosMaximo, permanentes: f.capacidad.permanentes, permanentesMaximo: f.capacidad.permanentesMaximo } : undefined,
    capFundacion: f.capFundacion ? { cap: f.capFundacion.cap, plazas: f.capFundacion.plazas, caravanas: f.capFundacion.caravanas } : undefined,
    cuposDeNivel: f.cuposDeNivel.length ? f.cuposDeNivel.map((c) => ({ nivel: c.nivel, cupo: c.cupo, ocupadas: c.ocupadas })) : undefined,
    encargos: f.encargos && tablonDeEncargos(f.encargos), prestigio: Number(f.prestigio), topeAlianzas: f.topeAlianzas,
    acuerdosComerciales: f.acuerdosComerciales.length ? f.acuerdosComerciales.map((x) => ({ faccionId: x.faccionId, desde: instante(x.desdeMs)! })) : undefined,
    informesRegion: f.informesRegion.length
      ? f.informesRegion.map((x) => ({ region: x.region, tipo: x.tipo === 'ordenes' ? 'ordenes' : 'plazas', compradoEn: instante(x.compradoEnMs)!, caducaEn: instante(x.caducaEnMs), libreEn: instante(x.libreEnMs)! }))
      : undefined,
  };
}

function edificio(e: pb.Edificio): d.Edificio {
  return {
    id: e.id, tipo: e.tipo, estado: ESTADO_EDIFICIO[e.estado] ?? 'activo', ambito: e.ambito === pb.AmbitoEdificio.MAPA ? 'mapa' : 'asentamiento',
    // El sitio viaja en milésimas de unidad LOCAL de la plaza.
    posicion: punto(e.posicion), nivelInterno: e.nivelInterno, completaEn: instante(e.completaEnMs), prioridad: e.prioridad, fuenteId: e.fuenteId,
    pausadoPorAlmacenLleno: e.pausadoPorAlmacenLleno || undefined, danado: e.danado || undefined, arrasado: e.arrasado || undefined,
    mejora: e.mejora ? { nivelObjetivo: e.mejora.nivelObjetivo, completaEn: instante(e.mejora.completaEnMs)! } : undefined,
    mejoraEnCola: e.mejoraEnCola,
    buey: e.buey || undefined, frente: FACHADA[e.frente],
    receta: opcional(e.receta), recetaParada: e.recetaParada || undefined,
  };
}

const celdasDeMuro = (l: pb.CeldaMuro[]): d.CeldaMuro[] => l.map((c) => ({ col: c.col, row: c.fila, clase: CLASE_CELDA[c.clase] ?? 'muro' }));
function recinto(r: pb.Recinto): d.Recinto {
  return {
    id: r.id, nivel: r.nivel, avance: r.avance, mejorandoA: r.mejorandoA, mejoradas: r.mejoradas, siguienteCeldaEn: instante(r.siguienteCeldaEnMs),
    celdas: celdasDeMuro(r.celdas), arrasado: r.arrasado || undefined,
  };
}

/** La plaza tomada y el levantamiento convocado de una plaza (`PlazaTomada`, `LevantamientoConvocado`); `poblacionMinima` 0 = no llega. */
function estadoDeRebeldes(a: pb.Asentamiento): Pick<d.Asentamiento, 'tomada' | 'levantamiento' | 'abandonada'> {
  return {
    ...(a.abandonadaDesdeMs !== undefined ? { abandonada: { desde: instante(a.abandonadaDesdeMs)!, pierdeNivelEn: instante(a.pierdeNivelEnMs) } } : {}),
    ...(a.tomada ? { tomada: { desde: instante(a.tomada.desdeMs)!, nivel: a.tomada.nivel, ruinaEn: instante(a.ruinaEnMs), poblacionMinima: a.tomada.poblacionMinima > 0n ? Number(a.tomada.poblacionMinima) : undefined, proximoDeterioro: instante(a.tomada.proximoDeterioroMs) } } : {}),
    ...(a.levantamiento ? { levantamiento: { batallaEn: instante(a.levantamiento.batallaEnMs) } } : {}),
  };
}

function heridasDelCerco(a: pb.Asentamiento): Pick<d.Asentamiento, 'brechas' | 'descansoDeAsalto' | 'arrasadaHasta' | 'reconquista'> {
  return {
    ...(a.brechas.length ? { brechas: a.brechas.map((b) => ({ id: b.id, recintoId: b.recintoId, desde: b.desde, celdas: b.celdas, abiertaEn: instante(b.abiertaEnMs)!, cierraEn: instante(b.cierraEnMs) })) } : {}),
    ...(a.descansoDeAsalto ? { descansoDeAsalto: { hasta: instante(a.descansoDeAsalto.hastaMs)!, peso: mil(a.descansoDeAsalto.peso) } } : {}),
    ...(a.arrasadaHastaMs !== undefined ? { arrasadaHasta: instante(a.arrasadaHastaMs) } : {}),
    ...(a.reconquistaFaccionId ? { reconquista: { faccionId: a.reconquistaFaccionId, hasta: instante(a.reconquistaHastaMs)! } } : {}),
  };
}

const horaDeAsalto = (f: { horaDeAsalto: number; horaDeAsaltoNueva?: number; horaNuevaEnMs?: bigint }): d.HoraDeAsalto | undefined =>
  (f.horaDeAsalto ? { hora: f.horaDeAsalto, nueva: f.horaDeAsaltoNueva ? { hora: f.horaDeAsaltoNueva, en: instante(f.horaNuevaEnMs)! } : undefined } : undefined);

const puestoDeCerco = (x: pb.PuestoDeCerco): d.PuestoDeCerco => ({
  heroeId: x.heroeId, puntos: Number(x.puntos), escoltadoHoy: x.escoltadoHoy,
  veces: { abastecer: x.abastecer, materiales: x.materiales, escolta: x.escoltas, convoy: x.convoyes, salida: x.salidas, asalto: x.asaltos },
  resto: { abastecer: mil(x.restoTrigo), materiales: mil(x.restoMateriales) },
});

const ARMA: Record<number, d.ArmaDeAsedio> = { 1: 'escalas', 2: 'ariete', 3: 'torre' };
const armasDeAsedio = (a: pb.ArmasDeAsedio | undefined): d.ArmasDeAsedio => ({ escalas: a?.escalas ?? 0, ariete: a?.arietes ?? 0, torre: a?.torres ?? 0 });

function cerco(c: pb.Cerco): d.CercoDeMapa {
  const o = c.opcionesDeFin;
  return {
    id: c.id, asentamientoId: c.asentamientoId, atacanteId: c.faccionAtacanteId, defensoraId: c.faccionDefensoraId, liderId: c.liderId, posicion: punto(c.posicion),
    plantadoEn: instante(c.plantadoEnMs)!, hora: c.hora, primeraHora: instante(c.primeraHoraMs)!,
    cita: c.cita && { en: instante(c.cita.enMs)!, fase: c.cita.fase, fases: c.cita.fases },
    peso: mil(c.peso), pesoDeTurno: mil(c.pesoDeTurno), lazoRoto: c.lazoRoto, reconquista: c.reconquista,
    eleccionHasta: instante(c.eleccionHastaMs), sinSalidasHasta: instante(c.sinSalidasHastaMs), batallaId: opcional(c.batallaId),
    clasificacion: c.clasificacion.map(puestoDeCerco), clasificacionDefensora: c.clasificacionDefensora.map(puestoDeCerco), encargos: c.encargos && tablonDeEncargos(c.encargos),
    faltanEnElCampamento: cantidades(c.faltanEnElCampamento), faltanEnLaCiudad: cantidades(c.faltanEnLaCiudad),
    campamento: c.almacen && {
      almacen: cantidades(c.almacen), ampliaciones: c.ampliacionesDeAlmacen, trigoPorMinuto: mil(c.consumoPorMinuto), sinViveresDesde: instante(c.sinViveresDesdeMs), guarnicionIds: c.guarnicionIds,
      armas: armasDeAsedio(c.armas), armando: c.armando && { arma: ARMA[c.armando.arma]!, listaEn: instante(c.armando.listaEnMs)! },
      finales: o && { oro: mil(o.oro), sinVasallaje: opcional(o.sinVasallaje), tributoMaximo: cantidades(o.tributoMaximoPorMinuto) },
    },
  };
}

function asentamiento(a: pb.Asentamiento, ahora: number): d.Asentamiento {
  return {
    id: a.id, nombre: a.nombre, faccionId: a.faccionId, posicion: punto(a.posicion), nivel: a.nivel, nivelActual: a.nivelActual,
    zonaReal: a.zona.length ? contornos(a.zona) : undefined,
    basePorNivel: a.basePorNivel.length ? a.basePorNivel.map((b) => contornos(b.zona)) : undefined,
    medidorMantenimiento: a.medidorMantenimiento ? valorDeRitmo(a.medidorMantenimiento, ahora) : undefined,
    ocupacionHasta: instante(a.ocupacionHastaMs),
    protegidaHasta: instante(a.protegidaHastaMs), fundadoEn: instante(a.fundadoEnMs),
    ...estadoDeRebeldes(a),
    ...heridasDelCerco(a),
    retomadaHasta: instante(a.retomadaHastaMs),
    mantenimientoPorMinuto: a.medidorMantenimiento ? mil(a.medidorMantenimiento.porMinuto) : undefined,
    empujeHastaMs: instante(a.empujeHastaMs),
    oroProtegido: mil(a.oroProtegido),
    tesoroSinSaqueoHastaMs: instante(a.tesoroSinSaqueoHastaMs),
    fiesta: a.fiesta ? { id: a.fiesta.id, hastaMs: instante(a.fiesta.hastaMs)! } : undefined,
    fiestaDescansoHastaMs: instante(a.fiestaDescansoHastaMs),
    cesta: a.poblacion && Object.keys(a.poblacion.cesta).length ? Object.fromEntries(Object.entries(a.poblacion.cesta).map(([k, v]) => [k, ppm(v)])) : undefined,
    poblacion: a.poblacion
      ? { pesants: valorDeRitmo(a.poblacion.pesants, ahora), artesanos: valorDeRitmo(a.poblacion.artesanos, ahora), nobleza: valorDeRitmo(a.poblacion.nobleza, ahora) }
      : undefined,
    nutricionPoblacion: a.nutricion ? valorDeRitmo(a.nutricion, ahora) : undefined,
    rachaMantenimientoSano: a.rachaMantenimientoSano,
    almacen: Object.keys(a.almacen).length
      ? Object.fromEntries(Object.entries(a.almacen).map(([k, x]) => [k, { cantidad: valorDeRitmo(x.cantidad, ahora), capacidad: mil(x.capacidad), porMinuto: mil(x.cantidad?.porMinuto), producido: mil(x.producidoPorMinuto), produccion: Math.max(mil(x.produccionPorMinuto), mil(x.producidoPorMinuto)), consumido: mil(x.consumidoPorMinuto) }]))
      : undefined,
    edificios: a.edificios.map(edificio),
    permiteReabastecerAliados: a.permiteReabastecerAliados || undefined,
    autoConstruccionPausada: a.autoConstruccionPausada || undefined,
    recetasPausadas: a.recetasPausadas.length ? a.recetasPausadas : undefined,
    reservaManual: a.reservaManual ? cantidades(a.reservaManual) : undefined,
    ultimaCaravanaCreadaEn: instante(a.ultimaCaravanaCreadaEnMs),
    espacioComercioUsado: mil(a.espacioComercioUsado), espacioComercioOroUsado: mil(a.espacioComercioOroUsado), espacioComercioTotal: mil(a.espacioComercioTotal),
    carrosLibres: a.carrosLibres.map((x) => ({ tipoCarro: x.tipoCarro as 'basico' | 'reforzado', animal: x.animal as 'buey' | 'caballo' | 'camello' | undefined })),
    caravanasPerdidas: a.caravanasPerdidas.length ? a.caravanasPerdidas.map((x) => ({
      caravanaId: x.caravanaId, nombre: x.nombre, tipo: TIPO_CARAVANA[x.tipo], causa: CAUSA_PERDIDA[x.causa], posicion: punto(x.posicion),
      contenido: cantidades(x.contenido), carros: x.carros, perdidaEn: instante(x.perdidaEnMs)!,
    })) : undefined,
    ordenPublico: a.ordenPublico ? {
      efectivo: mil(a.ordenPublico.efectivo), hacia: mil(a.ordenPublico.hacia), sinTopeDeComida: mil(a.ordenPublico.sinTopeDeComida), sinIncidentes: mil(a.ordenPublico.sinIncidentes), estado: a.ordenPublico.estado,
      factores: a.ordenPublico.factores.map((f) => ({ id: f.id, puntos: mil(f.puntos) })), guarnicion: mil(a.ordenPublico.guarnicion), guarnicionRequerida: mil(a.ordenPublico.guarnicionRequerida),
      factorProduccion: ppm(a.ordenPublico.factorProduccion), factorDemografico: ppm(a.ordenPublico.factorDemografico),
    } : undefined,
    almacenCerradoACiudadanos: a.almacenCerradoACiudadanos,
    reclutamientoCerradoACiudadanos: a.reclutamientoCerradoACiudadanos || undefined,
    consumoPausado: a.consumoPausado.length ? a.consumoPausado : undefined,
    comidaPoblacion: a.comidaPoblacion ? cantidades(a.comidaPoblacion) : undefined,
    comidaGuarnicion: a.comidaGuarnicion ? cantidades(a.comidaGuarnicion) : undefined,
    // motor 57940ef1 (contrato 0.36.0): la saciedad del último paso de minuto; 0 = aún no ha comido
    ...(a.saciedad > 0n ? { saciedad: Number(a.saciedad) / 1_000_000 } : {}),
    // Comida y logística v2.1 (contrato 0.45.0): política alimentaria, estado, coberturas y multiplicadores; llegan a quien ve la nutrición
    comida: a.politicaAlimentaria ? {
      politica: a.politicaAlimentaria, libreDesde: instante(a.politicaAlimentariaLibreDesdeMs), estado: a.estadoAlimentario,
      coberturaInstantanea: ppm(a.coberturaInstantanea), coberturaMedia: ppm(a.coberturaMedia), tramoDesde: mil(a.tramoNutricionDesde),
      mortalidad: a.mortalidadActiva, umbralRecuperacion: mil(a.umbralRecuperacion), enRecuperacion: a.poblacion?.enRecuperacion ?? false,
      bonusBonanza: ppm(a.bonusBonanza), crecimiento: ppm(a.multiplicadorCrecimiento), talleres: ppm(a.multiplicadorTalleres), recaudacion: ppm(a.multiplicadorRecaudacion),
    } : undefined,
    // motor 6c53ce0 (contrato 0.47.0): lo que pide el mantenimiento por minuto y la mano de obra; de dentro y de la plaza propia (también en FACCION)
    mantenimiento: a.mantenimiento ? cantidades(a.mantenimiento) : undefined,
    manoDeObra: a.manoDeObra ? { ratioPesants: ppm(a.manoDeObra.ratioPesants), ratioArtesanos: ppm(a.manoDeObra.ratioArtesanos), requeridosPesants: mil(a.manoDeObra.requeridosPesants), requeridosPueblos: mil(a.manoDeObra.requeridosPueblos), requeridosArtesanos: mil(a.manoDeObra.requeridosArtesanos) } : undefined,
    // motor fe2c7f3 (contrato 0.48.0): lo que daría la extracción con todos los pesants, con densidad y fertilidad
    extraccionConTodos: a.extraccionConTodos ? cantidades(a.extraccionConTodos) : undefined,
    insolvenciaAscenso: a.insolvenciaAscenso.length ? a.insolvenciaAscenso.map((x) => ({ recurso: x.recurso, llega: mil(x.llega), pide: mil(x.pide) })) : undefined,
    // la Armería (motor 457c278): si está activa (siempre) y, de dentro, su forja y los metales que abre
    armeriaActiva: a.armeriaActiva || undefined,
    forja: a.forja ? forjaDePlaza(a.forja) : undefined,
    metalesArmeria: a.metalesArmeria.length ? a.metalesArmeria : undefined,
    heroesFundadoresIds: a.fundadoresIds,
    casasCompradas: a.casasCompradas,
    cargos: a.cargos
      ? { gobernadorId: a.cargos.gobernadorId ?? null, maestroObrasId: a.cargos.maestroObrasId ?? null, maestroCaravanasId: a.cargos.maestroCaravanasId ?? null, tesoreroId: a.cargos.tesoreroId ?? null, generalId: a.cargos.generalId ?? null }
      : undefined,
    recintos: a.recintos.map(recinto),
    ascenso: a.ascenso ? { nivelObjetivo: a.ascenso.nivelObjetivo, iniciadoEn: instante(a.ascenso.iniciadoEnMs)!, completaEn: instante(a.ascenso.completaEnMs)! } : undefined,
    estiloEpoca: estiloEpoca(a.estiloEpoca),
    puertaCerradaA: a.puertaCerradaA.length ? a.puertaCerradaA.map((g) => GRUPO_PUERTA[g]!).filter(Boolean) : undefined,
    vetadosIds: a.vetadosIds.length ? a.vetadosIds : undefined,
    capitalDeFaccionId: a.capitalDeFaccionId,
    decisiones: a.decisiones.length ? a.decisiones.map((x) => x.id) : undefined,
    decisionesElegibles: a.decisionesElegibles.length ? a.decisionesElegibles.map((x) => x.id) : undefined,
    viaRapida: a.viaRapida || undefined,
    relevos: a.relevos.length ? Object.fromEntries(a.relevos.map((x) => [x.cargo, instante(x.enMs)!])) : undefined,
    participacion: Object.keys(a.participacion).length ? Object.fromEntries(Object.entries(a.participacion).map(([k, v]) => [k, Number(v)])) : undefined,
    encargos: a.encargos && tablonDeEncargos(a.encargos),
    destacadosDeLaSemana: a.destacadosDeLaSemana.length ? a.destacadosDeLaSemana.map((x) => ({ heroeId: x.heroeId, puntos: Number(x.puntos) })) : undefined,
    guarnicionIds: a.guarnicionIds.length ? a.guarnicionIds : undefined,
    cupoGuarnicion: a.cupoGuarnicion,
    guarnicion: a.guarnicion.length ? a.guarnicion.map((g) => ({ tropaId: g.tropaId, cantidad: g.cantidad, heroeId: g.heroeId })) : undefined,
    mercenariosRegion: a.mercenariosRegion.length ? a.mercenariosRegion.map(ofertaMercenario) : undefined,
    contratos: a.contratos.length ? a.contratos.map(contrato) : undefined,
  };
}

/** La ciudad que se dibuja: las calles y caminos del trazado, la huella de cada edificio y las murallas de sus recintos (en unidades locales). */
function trazado(a: pb.Asentamiento): d.TrazadoAsentamiento | undefined {
  const t = a.trazado;
  if (!t) return undefined;
  const rect = (r: pb.RectLocal): d.RectanguloLocal => ({ x: r.x, y: r.y, ancho: r.ancho, alto: r.alto });
  const huellas: Record<string, d.RectanguloLocal> = {};
  for (const e of a.edificios) {
    if (!e.ancho || !e.alto) continue;
    const c = punto(e.posicion);
    huellas[e.id] = { x: c.x - e.ancho / 2, y: c.y - e.alto / 2, ancho: e.ancho, alto: e.alto };
  }
  const T = t.unidadesPorCelda || 3;
  const celda = (c: pb.CeldaMuro): d.RectanguloLocal => ({ x: c.col * T, y: c.fila * T, ancho: T, alto: T });
  const murallas: d.TrazadoMuralla[] = a.recintos.map((r) => {
    const enPie = r.celdas.slice(0, r.avance);
    const de = (clase: pb.ClaseCelda) => enPie.filter((c) => c.clase === clase).map(celda);
    return {
      nivel: r.nivel,
      integridad: r.celdas.length ? r.avance / r.celdas.length : 0,
      muro: de(pb.ClaseCelda.CELDA_MURO),
      puertas: de(pb.ClaseCelda.CELDA_PUERTA),
      torres: de(pb.ClaseCelda.CELDA_TORRE),
      planificado: r.celdas.slice(r.avance).map(celda),
    };
  });
  return { calles: t.calles.map(rect), caminos: t.caminos.map(rect), huellas, agua: t.agua.length ? t.agua.map(rect) : undefined, murallas, radio: t.radioUl || undefined, celda: T };
}

/** La forja de una plaza (`ForjaPlaza`): la apertura de cada grupo de fuera y el fondo, en monedas. */
function forjaDePlaza(f: pb.ForjaPlaza): d.ForjaPlaza {
  const ap = (x: pb.AperturaForja | undefined): d.AperturaForja => ({ abierta: x?.abierta ?? false, recargoPct: x?.recargoPct ?? 0 });
  return { aliados: ap(f.aliados), neutrales: ap(f.neutrales), enemigos: ap(f.enemigos), fondo: Number(f.fondo) };
}

/** Una plaza del contrato como la ve el cliente: su interior y lo que se dibuja de su ciudad (el banco de la vista 3D, `pruebas/ciudad3d/`). */
export function plazaDeContrato(a: pb.Asentamiento, ahora: number): { asentamiento: d.Asentamiento; trazado: d.TrazadoAsentamiento | undefined } {
  return { asentamiento: asentamiento(a, ahora), trazado: trazado(a) };
}

function ejercito(e: pb.Ejercito, ahora: number): d.Ejercito {
  const { posicion, ruta } = evaluarPlan(e.plan, e.posicion, ahora);
  const marcha = ruta.length > 0;
  return {
    id: e.id, dentroDe: opcional(e.dentroDe), faccionId: e.faccionId, origenAsentamientoId: '', escuadronIds: e.escuadronIds,
    participantes: e.participantes.map((p) => ({ heroeId: p.heroeId, unidoEn: instante(p.unidoEnMs)! })),
    ruta, posicionActual: posicion, estado: marcha ? 'marchando' : 'estacionado',
    caravanasAdjuntasIds: e.caravanasAdjuntasIds, suministro: cantidades(e.suministro),
    tipo: e.tipo === pb.TipoColumna.COLUMNA_EJERCITO ? 'ejercito' : 'personal', liderId: opcional(e.liderId),
    formacion: e.formacionExpiraEnMs !== undefined ? { expiraEn: instante(e.formacionExpiraEnMs)! } : undefined,
    politicaDeUnion: POLITICA_UNION[e.politicaDeUnion],
    peticionesDeUnion: e.peticionesDeUnion.map((p) => ({ heroeId: p.heroeId, pedidoEn: instante(p.pedidoEnMs)!, expiraEn: instante(p.expiraEnMs)! })),
    marchaForzada: e.marchaForzada, caravanaFundacionId: opcional(e.caravanaFundacionId), fundacionPendienteHasta: instante(e.fundacionPendienteHastaMs),
    persiguiendo: e.persiguiendo ? { tipo: e.persiguiendo.presaEsCaravana ? 'caravana' : 'ejercito', id: e.persiguiendo.presaId } : undefined,
  };
}

function caravana(c: pb.Caravana, ahora: number): d.Caravana {
  const { posicion, ruta } = evaluarPlan(c.plan, c.posicion, ahora);
  return conEstancia<d.Caravana>({
    id: c.id, nombre: opcional(c.nombre), origenAsentamientoId: c.origenAsentamientoId, destinoAsentamientoId: c.destinoAsentamientoId, posicionActual: posicion, ruta,
    estado: ESTADO_CARAVANA[c.estado], tipo: TIPO_CARAVANA[c.tipo], origenCampamentoId: c.origenCampamentoId, faccionId: c.faccionId, titularId: c.titularId,
    escoltaIds: c.escoltaIds, escolta: c.escolta.length ? c.escolta.map((g) => ({ tropaId: g.tropaId, cantidad: g.cantidad, heroeId: g.heroeId })) : undefined,
    escoltaMercenarios: c.escoltaMercenarios.length ? c.escoltaMercenarios.map((m) => ({ heroeId: m.heroeId, escuadras: m.escuadras.map((g) => ({ tropaId: g.tropaId, cantidad: g.cantidad, heroeId: g.heroeId })) })) : undefined, carros: c.carros.map((x) => ({ tipoCarro: x.tipoCarro as 'basico' | 'reforzado', animal: x.animal as 'buey' | 'caballo' | 'camello' | undefined })),
    contenido: cantidades(c.contenido), capacidad: c.capacidad !== undefined ? mil(c.capacidad) : undefined, caducaEn: instante(c.caducaEnMs), preparaHasta: instante(c.preparaHastaMs), protegidaHasta: instante(c.protegidaHastaMs),
    llegaEn: ruta.length ? instante(c.plan!.vertices.at(-1)!.enMs) : undefined, encargo: c.encargo ? encargo(c.encargo) : undefined,
  }, c.plan, ahora);
}

function parada(p: ParadaEncargo | undefined): d.ParadaEncargo | undefined {
  if (!p) return undefined;
  return {
    recoger: p.recoger.map((l) => ({ recurso: l.recurso, cantidad: mil(l.cantidad), precioMax: l.precioMax === undefined ? undefined : ppm(l.precioMax) })),
    esperarExistencias: p.esperarExistencias,
    dejar: p.dejar.map((l) => ({ recurso: l.recurso, tope: l.tope === undefined ? undefined : mil(l.tope), precioMin: l.precioMin === undefined ? undefined : ppm(l.precioMin) })),
    desecharSobrante: p.desecharSobrante,
  };
}

function encargo(e: pb.Encargo): d.Encargo {
  return {
    modo: e.modo === 'envio' ? 'envio' : 'ruta', destinoAsentamientoId: e.destinoAsentamientoId, salirEn: instante(e.salirEnMs),
    paradaOrigen: parada(e.paradaOrigen), paradaDestino: parada(e.paradaDestino), vueltas: e.vueltas,
    ...(e.masParadas.length ? { masParadas: e.masParadas.map((m) => ({ asentamientoId: m.asentamientoId, parada: parada(m.parada) })) } : {}), ...(e.tramo ? { tramo: e.tramo } : {}),
    paradaActual: e.paradaActual === 'destino' ? 'destino' : 'origen', fase: (['espera', 'descarga', 'carga'].includes(e.fase) ? e.fase : '') as d.Encargo['fase'],
    finPaso: instante(e.finPasoMs), inicioPaso: instante(e.inicioPasoMs), cancelado: e.cancelado, detener: e.detener || undefined,
    dias: e.dias.map((x) => ({ dia: Number(x.dia) + EPOCA_CONTRATO / 86_400_000, vueltas: x.vueltas, entregado: cantidades(x.entregado), cobrado: mil(x.cobrado), pagado: mil(x.pagado) })),
    robos: e.robos.map((x) => ({ en: instante(x.enMs)!, punto: punto(x.punto), carga: cantidades(x.carga) })),
  };
}

const TIPO_OBRA: Record<number, d.ObraDeMapa['tipo']> = { 1: 'pueblo', 2: 'avanzada', 3: 'mejoraAvanzada', 4: 'reparacion', 5: 'aldea', 6: 'mejoraAldea' };

/**
 * Lo que saca cada extractor: el `produccionBase<Recurso>` de su edificio en el catálogo del motor (`Pueblo::recurso`). El motor manda el almacén
 * de un extractor en `almacen_local`, sin el nombre del recurso (solo la aldea llega por recurso, en `almacen_por_recurso`).
 */
export const RECURSO_DE_EXTRACTOR: Record<string, string> = { cantera: 'piedra', mina: 'oro', minaCobre: 'cobre', minaEstano: 'estano', minaHierro: 'hierro' };

/** El recurso que guarda el almacén de un extractor (un tipo nuevo que este cliente no conoce, con su propio nombre). */
export function recursoDeExtractor(tipo: string): string {
  return RECURSO_DE_EXTRACTOR[tipo] ?? tipo;
}

export function puebloDeContrato(x: pb.Pueblo, propio: boolean, ahora: number): d.PuebloDeMapa {
  return pueblo(x, propio, ahora);
}

const TIPO_INCIDENTE: Record<number, d.IncidenteDeEstructura['tipo']> = { [pb.TipoIncidente.RESISTENCIA]: 'resistencia', [pb.TipoIncidente.OCUPACION]: 'ocupacion' };
function incidente(i: pb.Incidente | undefined): d.IncidenteDeEstructura | undefined {
  const tipo = i && TIPO_INCIDENTE[i.tipo];
  return i && tipo ? { tipo, gravedad: i.gravedad, desde: instante(i.desde)!, nivelPlaza: i.nivelPlaza } : undefined;
}

function pueblo(x: pb.Pueblo, propio: boolean, ahora: number): d.PuebloDeMapa {
  const almacen: Record<string, number> = {};
  for (const [r, e] of Object.entries(x.almacenPorRecurso)) almacen[r] = valorDeRitmo(e.cantidad, ahora);
  // el almacén de un extractor, con el nombre de su recurso: con la clave vacía, las placas y el acarreo lo daban por vacío
  if (Object.keys(almacen).length === 0 && x.almacenLocal) almacen[recursoDeExtractor(x.tipoExtractor)] = valorDeRitmo(x.almacenLocal.cantidad, ahora);
  // lo que rinde por minuto (motor 57940ef1): el extractor, en `almacenLocal`; la aldea, recurso a recurso
  const rinde = Object.keys(x.almacenPorRecurso).length
    ? Object.entries(x.almacenPorRecurso).filter(([, e]) => e.produccionPorMinuto > 0n).map(([r, e]) => [r, mil(e.produccionPorMinuto)] as const)
    : x.almacenLocal && x.almacenLocal.produccionPorMinuto > 0n ? [[recursoDeExtractor(x.tipoExtractor), mil(x.almacenLocal.produccionPorMinuto)] as const] : [];
  return {
    id: x.id, madreId: x.asentamientoMadreId, propio, tipo: x.tipoExtractor, nombre: opcional(x.nombre), nodoId: opcional(x.nodoId), posicion: punto(x.posicion),
    almacen, capacidad: mil(x.almacenLocal?.capacidad), carroId: opcional(x.carroAcarreoId), guarnicionId: opcional(x.guarnicionEscuadronId), guarnicionReponeEn: instante(x.guarnicionReponeEnMs),
    batallaId: opcional(x.batallaId), sinSujetarHasta: instante(x.sinSujetarHastaMs), nivelAldea: x.nivelAldea, fertilidad: x.fertilidad === undefined ? undefined : mil(x.fertilidad),
    rebano: x.rebanoEspecie ? { especie: x.rebanoEspecie, cabezas: mil(x.rebanoCabezas) } : undefined,
    produccion: rinde.length ? Object.fromEntries(rinde) : undefined,
    cultivo: opcional(x.cultivo),
    guarnicionJugadoresIds: x.guarnicionJugadoresIds, cupoGuarnicionPorHeroe: x.cupoGuarnicionPorHeroe ? Number(x.cupoGuarnicionPorHeroe) : undefined,
    incidente: incidente(x.incidente),
  };
}

function obraDeMapa(o: pb.ObraDeMapa, propia: boolean): d.ObraDeMapa {
  return {
    id: o.id, madreId: o.asentamientoMadreId, propia, tipo: TIPO_OBRA[o.tipo] ?? 'pueblo', posicion: punto(o.posicion), nodoId: opcional(o.nodoId),
    destinoId: opcional(o.destinoId), requerido: cantidades(o.requerido), entregado: cantidades(o.entregado), terminaEn: instante(o.terminaEnMs),
    ...(o.cultivo ? { cultivo: o.cultivo } : {}),
  };
}

const ESTADO_MISION: Record<number, d.Mision['estado']> = { 1: 'activa', 2: 'cumplida', 3: 'reclamada' };

function mision(m: pb.Mision): d.Mision {
  return {
    id: m.id, estado: ESTADO_MISION[m.estado] ?? 'activa', previa: opcional(m.previa),
    condiciones: m.condiciones.map((c) => ({ contador: c.contador, avance: Number(c.avance), umbral: Number(c.umbral) })),
    recompensaExperiencia: mil(m.recompensaExperiencia), participacion: Number(m.participacion), recompensas: recompensasMision(m.recompensas),
    ...(m.titulo ? { titulo: m.titulo } : {}), ...(m.texto ? { texto: m.texto } : {}),
  };
}

const TIPOS_RECOMPENSA = new Set(['recurso', 'oro', 'xp', 'tropa', 'objeto', 'monedas']);
/** La lista libre de una recompensa de misión: recurso, oro y xp vienen en milésimas; una tropa, en soldados; un objeto, en piezas; las monedas, enteras. Un tipo que este cliente no
 * conoce no se enseña. */
export function recompensasMision(rs: pb.RecompensaMision[]): d.RecompensaMision[] {
  return rs.filter((r) => TIPOS_RECOMPENSA.has(r.tipo)).map((r) => ({
    tipo: r.tipo as d.RecompensaMision['tipo'],
    ...(r.clave ? { clave: r.clave } : {}),
    cantidad: r.tipo === 'tropa' || r.tipo === 'objeto' || r.tipo === 'monedas' ? Number(r.cantidad) : mil(r.cantidad),
  }));
}

const ESTADO_BATALLA: Record<number, d.BatallaVisible['estado']> = {
  [EstadoBatalla.BATALLA_CONVOCANDO]: 'convocando', [EstadoBatalla.BATALLA_ASIGNADA]: 'asignada', [EstadoBatalla.BATALLA_EN_CURSO]: 'en_curso',
  [EstadoBatalla.BATALLA_APLICADA]: 'aplicada', [EstadoBatalla.BATALLA_CANCELADA]: 'cancelada', [EstadoBatalla.BATALLA_FALLIDA]: 'fallida',
};
const LADO: Record<number, 'atacante' | 'defensor'> = { [LadoId.ATACANTE]: 'atacante', [LadoId.DEFENSOR]: 'defensor' };

const ESTRUCTURA_OCUPABLE: Record<number, string> = { [TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR]: 'extractor', [TipoEstructuraOcupable.ESTRUCTURA_ALDEA]: 'aldea', [TipoEstructuraOcupable.ESTRUCTURA_ATALAYA]: 'atalaya' };
function contextoDeRebeldes(c: { case: 'levantamiento'; value: ContextoLevantamiento } | { case: 'retoma'; value: ContextoRetoma }): d.BatallaVisible['contexto'] {
  return c.case === 'levantamiento'
    ? { tipo: 'levantamiento', asentamientoId: c.value.asentamientoId, nivelPlaza: c.value.nivelPlaza, gravedad: c.value.gravedad, campamentos: c.value.campamentos }
    : { tipo: 'retoma', asentamientoId: c.value.asentamientoId, nivelPlaza: c.value.nivelPlaza };
}
function contextoDeOcupacion(c: { case: 'intentoOcupacion'; value: ContextoIntentoOcupacion } | { case: 'contraRebeldes'; value: ContextoContraRebeldes }): d.BatallaVisible['contexto'] {
  const v = c.value;
  return {
    tipo: c.case === 'intentoOcupacion' ? 'intento_ocupacion' : 'contra_rebeldes', puebloId: v.puebloId, avanzadaId: v.avanzadaId, estructura: ESTRUCTURA_OCUPABLE[v.tipo] ?? 'extractor',
    nivel: v.nivel, nivelPlaza: v.nivelPlaza, gravedad: v.gravedad, ...(c.case === 'contraRebeldes' ? { recuperacion: c.value.recuperacion } : {}),
  };
}

const FASE_DE_ASALTO: Record<number, 'murallas' | 'interior'> = { 2: 'murallas', 3: 'interior' };

/** Una batalla del contrato como la lee la interfaz (ficha del mapa, «Unirse»). Solo el contexto que alguna ficha usa; el resto, `tipo: 'otro'`. */
function batallaVisible(b: Batalla): d.BatallaVisible | undefined {
  // quien combate la ve con su ticket; quien no, con su resumen (contrato 0.72.0): de qué es y cuántos hay y caben en cada bando
  const t = b.ticket, r = b.resumen;
  const estado = ESTADO_BATALLA[b.estado];
  if ((!t && !r) || !estado) return undefined;
  const c = (t?.contextoEstrategico ?? r?.contexto)?.tipo;
  const contexto: d.BatallaVisible['contexto'] =
    c?.case === 'asedio' ? { tipo: 'asedio', asentamientoId: c.value.asentamientoId, cercoId: c.value.cercoId, fase: FASE_DE_ASALTO[c.value.fase], armas: armasDeAsedio(c.value.armas) }
    : c?.case === 'cerco' ? { tipo: 'cerco', cercoId: c.value.cercoId, asentamientoId: c.value.asentamientoId }
    : c?.case === 'campoAbierto' ? { tipo: 'campo_abierto', columnas: c.value.solitarios ? 'solitarios' : 'ejercitos' }
    : c?.case === 'caravana' ? { tipo: 'caravana' }
    : c?.case === 'campamentoBandidos' ? { tipo: 'campamento_bandidos', campamentoId: c.value.campamentoId, nivel: c.value.nivel }
    : c?.case === 'intentoOcupacion' || c?.case === 'contraRebeldes' ? contextoDeOcupacion(c)
    : c?.case === 'levantamiento' || c?.case === 'retoma' ? contextoDeRebeldes(c)
    : c?.case === 'saqueoCaravana' ? { tipo: 'saqueo_caravana', campamentoId: c.value.campamentoId, nivel: c.value.nivel, origen: ORIGEN_CAMPAMENTO[c.value.origen] ?? 'exterior', caravanaIds: c.value.caravanas.map((x) => x.caravanaId) }
    : { tipo: 'otro' };
  const bando = (l: 'atacante' | 'defensor') => {
    const s = t?.[l], x = r?.[l];
    return { faccionId: (s ?? x)?.faccionId ?? null, heroes: s ? s.participantes.length + b.incorporaciones.filter((i) => LADO[i.lado] === l).length : x?.heroes ?? 0, capacidadMaxima: (s ?? x)?.capacidadMaxima ?? 0 };
  };
  return {
    battleId: b.id, estado, contexto, punto: punto(b.punto), bandos: { atacante: bando('atacante'), defensor: bando('defensor') }, bloqueoCampamentoId: b.bloqueoCampamentoId,
    ladoPropio: LADO[b.ladoPropio ?? 0], ladoParaUnirse: LADO[b.ladoParaUnirse ?? 0], convocatoriaHasta: instante(b.convocatoriaHastaMs), bloqueoCaravanaIds: b.bloqueoCaravanaIds,
  };
}

function escuadron(e: pb.Escuadron, ahora: number): d.Escuadron {
  const c = e.contenedor?.donde;
  const contenedor: d.Escuadron['contenedor'] =
    c?.case === 'ejercitoId' ? { tipo: 'ejercito', ejercitoId: c.value } : c?.case === 'caravanaId' ? { tipo: 'escolta', caravanaId: c.value } : c?.case === 'puebloId' ? { tipo: 'pueblo', puebloId: c.value } : c?.case === 'asentamientoId' ? { tipo: 'plaza', asentamientoId: c.value } : c?.case === 'avanzadaId' ? { tipo: 'avanzada', avanzadaId: c.value } : c?.case === 'cercoId' ? { tipo: 'cerco', cercoId: c.value } : c?.case === 'fuera' ? { tipo: 'fuera' } : { tipo: 'campamento' };
  return {
    id: e.id, nombre: e.nombre, heroeId: e.heroeId, tropaId: e.tropaId, origen: e.origen as d.Escuadron['origen'], cantidad: e.cantidad, nivel: e.nivel,
    experiencia: mil(e.experiencia), moral: valorDeRitmo(e.moral, ahora), desertaEn: seAgotaEn(e.moral), contenedor,
    enGuarnicion: e.enGuarnicion, habilidadesDesbloqueadas: e.habilidadesDesbloqueadas, formacionesDesbloqueadas: e.formacionesDesbloqueadas,
    formacionSeleccionada: e.formacionSeleccionada, formacion: e.formacion, precioReponer: e.precioReponer ? cantidades(e.precioReponer) : undefined, enBatalla: e.reservaBatalla !== undefined, costeLiderazgo: 0, // lo pone apiCliente con el escalón de la tropa (LIDERAZGO de /v1/datos)
  };
}

function item(i: pb.ItemInstancia): d.ItemInstancia {
  return {
    itemDefinitionId: i.itemDefinitionId, tipo: i.tipo as d.ItemInstancia['tipo'], cantidad: i.cantidad, itemInstanceId: i.itemInstanceId,
    estadisticas: i.estadisticas.map((s) => ({ nombre: s.nombre, valor: Number(s.valor) })), precio: i.precio, casillaInventario: i.casillaInventario,
  };
}

function ubicacion(u: pb.Heroe['ubicacion']): d.HeroeProyectado['ubicacion'] {
  const x = u?.donde;
  switch (x?.case) {
    case 'asentamientoId': return { tipo: 'asentamiento', asentamientoId: x.value };
    case 'ejercitoId': return { tipo: 'columna', ejercitoId: x.value };
    case 'campamentoId': return { tipo: 'mercenarios', campamentoId: x.value };
    case 'desconectadoEn': return { tipo: 'desconectado', punto: punto(x.value) };
    case 'puebloId': return { tipo: 'pueblo', puebloId: x.value };
    case 'avanzadaId': return { tipo: 'avanzada', avanzadaId: x.value };
    case 'cercoId': return { tipo: 'cerco', cercoId: x.value };
    case 'caravanaId': return { tipo: 'caravana', caravanaId: x.value };
    default: return { tipo: 'desconectado', punto: { x: 0, y: 0 } };
  }
}

function heroe(h: pb.Heroe, escuadrones: pb.Escuadron[], ahora: number): d.HeroeProyectado {
  // en el orden de combate del héroe (`ordenar_escuadras`)
  const propias = escuadrones.filter((e) => e.heroeId === h.id).sort((x, y) => h.escuadronesIds.indexOf(x.id) - h.escuadronesIds.indexOf(y.id));
  return {
    id: h.id, jugadorId: h.jugadorId ?? null, controlador: h.esBot ? 'bot' : 'humano', displayName: h.displayName, classDefinitionId: h.classDefinitionId,
    genero: h.femenino ? 'femenino' : 'masculino',
    avatar: { cabezaId: h.avatar?.cabezaId ?? '', peloId: h.avatar?.peloId ?? '', barbaId: h.avatar?.barbaId ?? '', cejasId: h.avatar?.cejasId ?? '' },
    liderazgoBase: h.liderazgoBase, ubicacion: ubicacion(h.ubicacion),
    almacenPersonal: cantidades(h.almacenPersonal), capacidadAlmacenPersonal: mil(h.capacidadAlmacenPersonal), carro: cantidades(h.fueraCarro),
    viveres: h.viveres ? valorDeRitmo(h.viveres, ahora) : undefined,
    escuadrones: propias.map((e) => escuadron(e, ahora)),
    // lo que le falta para el nivel siguiente, en milésimas en el contrato (motor c82d6ed)
    nivel: h.nivel, experienciaHaciaSiguienteNivel: mil(h.experienciaHaciaSiguienteNivel),
    puntosDeAtributoSinGastar: h.puntosDeAtributoSinGastar,
    atributosBase: { fuerza: h.atributosBase?.fuerza ?? 0, destreza: h.atributosBase?.destreza ?? 0, armadura: h.atributosBase?.armadura ?? 0, vitalidad: h.atributosBase?.vitalidad ?? 0 },
    loadouts: h.loadouts.map((l) => ({ id: l.id, displayName: l.displayName, squadIds: l.squadIds, activo: l.activo, liderazgoTotal: l.liderazgoTotal })),
    inventario: h.inventario.map(item), almacenObjetos: h.almacenObjetos.map(item),
    equipamiento: equipamiento(h.equipamiento),
    monedas: Number(h.monedas),
    cupoGuarnicion: h.cupoGuarnicion,
    guarnicionOcupada: propias.filter((e) => e.enGuarnicion).reduce((s, e) => s + e.cantidad, 0),
    heridoHasta: instante(h.heridoHastaMs),
    medallasDeEncargosHoy: h.medallasDeEncargosHoy, encargosConParticipacionHoy: h.encargosConParticipacionHoy,
    semana: h.semana && { encargos: Number(h.semana.encargos), batallas: Number(h.semana.batallas), guarnicion: Number(h.semana.guarnicion), sinHeroe: Number(h.semana.sinHeroe), sinHeroeHoy: Number(h.semana.sinHeroeHoy), guarnicionAlDia: mil(h.semana.guarnicionAlDia) },
    medalla: h.medallaExperienciaPct && h.medallaVenceEnMs !== undefined ? { pct: h.medallaExperienciaPct, hasta: instante(h.medallaVenceEnMs)! } : undefined,
    contratado: h.contratado,
    sequito: h.sequito.length ? h.sequito.map(contrato) : undefined,
    consigna: h.consigna.length ? h.consigna.map(item) : undefined,
    eleccionesPieza: h.eleccionesPieza.length ? h.eleccionesPieza.map((x) => ({ mercenarioId: x.mercenarioId, venceEn: instante(x.venceEnMs)!, candidatas: x.candidatas.map((k) => ({ hueco: k.hueco as d.SlotEquipo, pieza: item(k.pieza!) })) })) : undefined,
    mando: h.mando ? { xp: h.mando.xp, nivel: h.mando.nivel, plazas: h.mando.plazas } : undefined,
    lealtades: h.lealtades.length ? h.lealtades.map((l) => ({ mercenarioId: l.mercenarioId, valor: l.valor, descuentoPct: l.descuentoPct })) : undefined,
    cesiones: h.cesiones.length ? h.cesiones.map(propuestaCesion) : undefined,
    residenciaId: h.residenciaId, solicitudesFaccionIds: h.solicitudesFaccionIds,
    bandidosDestruidos: h.bandidosDestruidosEnMs.map((t) => instante(t)!),
    alijosAbiertos: h.alijosAbiertos,
    volverABaseDesde: instante(h.volverABaseDesdeMs),
    capitulo: h.capitulo, rama: h.rama as d.RamaDeLaGuia | undefined, ramaFija: h.ramaFija, capitulosSaltados: h.capitulosSaltados, faccionLibreEn: instante(h.faccionLibreEnMs),
    llamadasCaravana: h.llamadasCaravana.length ? h.llamadasCaravana.map((x) => ({ caravanaId: x.caravanaId, llamadaPor: x.llamadaPorHeroeId, venceEn: instante(x.venceEnMs)! })) : undefined,
    mudanzaAlFundar: h.mudanzaAlFundar ? { ejercitoId: h.mudanzaAlFundar.ejercitoId, punto: punto(h.mudanzaAlFundar.punto), venceEn: instante(h.mudanzaAlFundar.venceEnMs)!, yaContestado: h.mudanzaAlFundar.yaContestado } : undefined,
    plazasRecordadas: Object.entries(h.plazasRecordadas).map(([asentamientoId, x]) => ({
      asentamientoId, vistoEn: instante(x.vistoEnMs)!,
      // la foto se lee en el instante en que se tomó: el almacén no sigue produciendo en el recuerdo
      almacen: Object.fromEntries(Object.entries(x.almacen).map(([k, v]) => [k, valorDeRitmo(v.cantidad, Number(x.vistoEnMs))])),
      obras: x.cola.length, guarnicion: x.guarnicionEscuadronesIds.length,
    })),
  };
}

/** El equipo puesto por el id de cada pieza: lo público de un héroe y de una oferta del tablón. */
function equipoPublico(eq: pb.Equipamiento | undefined): Record<d.SlotEquipo, string | null> {
  return Object.fromEntries((['arma', 'casco', 'torso', 'guantes', 'pantalones', 'botas', 'montura'] as const).map((k) => [k, eq?.[k]?.itemDefinitionId ?? null])) as Record<d.SlotEquipo, string | null>;
}

function heroePublico(h: pb.Heroe): d.HeroePublico {
  return {
    heroeId: h.id, displayName: h.displayName, classDefinitionId: h.classDefinitionId, nivel: h.nivel, heridoHasta: instante(h.heridoHastaMs),
    escuadrasQueLleva: h.escuadrasQueLleva.map((e) => ({ tropaId: e.tropaId, cantidad: e.cantidad, nivel: e.nivel })),
    // su equipo puesto, por el id de cada pieza (motor 457c278: la clase y el equipo, sin mochila, almacén ni atributos)
    equipamiento: equipoPublico(h.equipamiento),
    contratado: h.contratado, fichaMercenario: h.fichaMercenario ? fichaMercenario(h.fichaMercenario) : undefined,
  };
}

// ── Mercenarios por contrato (motor 7aa44b9) ──

function objetivoMercenario(o: ObjetivoMercenario | undefined): d.ObjetivoMercenario | undefined {
  if (!o?.tipo.case) return undefined;
  return { campo: o.tipo.case, id: o.tipo.value };
}

function ordenMercenario(o: pb.OrdenMercenario): d.OrdenMercenario {
  return {
    tipo: o.tipo, objetivo: objetivoMercenario(o.objetivo), dadaPorId: o.dadaPorId, puesto: o.puesto, dadaEn: instante(o.dadaEnMs), venceEn: instante(o.venceEnMs),
    unido: o.unido,
  };
}

function contrato(c: pb.Contrato): d.ContratoMercenario {
  return {
    mercenarioId: c.mercenarioId, faccionId: c.faccionId, asentamientoId: c.asentamientoId, trabajo: c.trabajo, objetivo: objetivoMercenario(c.objetivo),
    plazoDias: c.plazoDias, firmadoPorId: c.firmadoPorId, puestoFirma: c.puestoFirma, firmadoEn: instante(c.firmadoEnMs), venceEn: instante(c.venceEnMs),
    campamentoBaseId: c.campamentoBaseId, orden: c.orden ? ordenMercenario(c.orden) : undefined, finAplazado: c.finAplazado, retenidoHasta: instante(c.retenidoHastaMs), renombre: c.renombre,
    comandanteId: c.comandanteId, cesion: c.cesion ? propuestaCesion(c.cesion) : undefined, devolucionAplazada: c.devolucionAplazada || undefined,
    renovacionAutomaticaDias: c.renovacionAutomaticaDias,
    premios: c.premios || undefined, tropasDePremio: c.tropasDePremio.length ? c.tropasDePremio : undefined,
    juramentado: c.juramentado || undefined, convocatoriaId: c.convocatoriaId, disponibleParaEjercito: c.disponibleParaEjercito || undefined,
    puntosPorRepartir: c.puntosPorRepartir || undefined,
    tarifas: c.tarifas.length ? c.tarifas.map((t) => ({ plazoDias: t.plazoDias ?? 0, monedas: Number(t.monedas) })) : undefined,
    // lo de abajo solo llega en `Heroe.sequito`, para su comandante
    precioReponerTodo: c.precioReponerTodo === undefined ? undefined : Number(c.precioReponerTodo),
    equipamiento: c.equipamiento ? equipamiento(c.equipamiento) : undefined,
    equipoFijado: c.equipoFijado.length ? c.equipoFijado.map((x) => ({ hueco: x.hueco as d.SlotEquipo })) : undefined,
    loadoutFijadoId: c.loadoutFijadoId,
    escuadras: c.equipamiento ? c.escuadras.map((x) => ({ id: x.id, tropaId: x.tropaId, cantidad: x.cantidad, unidades: x.unidades, precioReponer: x.precioReponer === undefined ? undefined : Number(x.precioReponer), nivel: x.nivel, liderazgo: x.liderazgo, enLoadoutActivo: x.enLoadoutActivo })) : undefined,
    liderazgo: c.liderazgo, ubicacion: c.ubicacion ? ubicacion(c.ubicacion) : undefined,
    ficha: c.ficha ? fichaMercenario(c.ficha) : undefined, nivel: c.nivel || undefined,
  };
}

function propuestaCesion(x: pb.PropuestaCesion): d.PropuestaCesion {
  return { mercenarioId: x.mercenarioId, comandanteId: x.comandanteId, propuestaPorId: x.propuestaPorId, venceEn: instante(x.venceEnMs), aceptada: x.aceptada };
}

function equipamiento(eq: pb.Equipamiento | undefined): Record<d.SlotEquipo, d.ItemInstancia | null> {
  return {
    arma: eq?.arma ? item(eq.arma) : null, casco: eq?.casco ? item(eq.casco) : null, torso: eq?.torso ? item(eq.torso) : null,
    guantes: eq?.guantes ? item(eq.guantes) : null, pantalones: eq?.pantalones ? item(eq.pantalones) : null, botas: eq?.botas ? item(eq.botas) : null,
    montura: eq?.montura ? item(eq.montura) : null,
  };
}

function fichaMercenario(f: pb.FichaMercenario): d.FichaMercenario {
  return {
    rango: f.rango, rangoId: f.rangoId, renombre: f.renombre, renombreSiguienteRango: f.renombreSiguienteRango,
    medallas: f.medallas.map((m) => ({ id: m.id, grado: m.grado, cuenta: m.cuenta, siguienteUmbral: m.siguienteUmbral })),
    historial: f.historial ? { firmados: f.historial.firmados, terminados: f.historial.terminados, despidos: f.historial.despidos, buenas: f.historial.buenas, malas: f.historial.malas } : undefined,
    premios: f.premios,
  };
}

function ofertaMercenario(o: pb.OfertaMercenario): d.OfertaMercenario {
  return {
    heroeId: o.heroeId, desde: instante(o.desdeMs), nivel: o.nivel, ficha: o.ficha ? fichaMercenario(o.ficha) : undefined,
    tropa: o.tropa.map((e) => ({ tropaId: e.tropaId, cantidad: e.cantidad, nivel: e.nivel })), heridoHasta: instante(o.heridoHastaMs),
    // el oro en milésimas, las monedas en unidades (tanda 69: la tarifa en oro × `monedasPorOro`)
    tarifas: o.tarifas.map((t) => ({ plazoDias: t.plazoDias, oro: mil(t.oro), monedas: Number(t.monedas) })),
    campamentoId: opcional(o.campamentoId),
    equipamiento: o.equipamiento ? equipoPublico(o.equipamiento) : undefined,
  };
}

const deDirectorio = (f: pb.FaccionDelDirectorio): d.FaccionDelDirectorio => ({ id: f.id, nombre: f.nombre, sigilo: sigilo(f.sigilo), nivel: f.nivel, ciudadanos: f.ciudadanos, ciudadanosMaximo: f.ciudadanosMaximo || undefined, derrotada: f.derrotada, esBot: f.esBot, puerta: f.puerta as d.PuertaDeFaccion, busca: f.busca || undefined, horaDeAsalto: horaDeAsalto(f) });

function campamentoMercenarios(c: pb.CampamentoMercenarios): d.CampamentoMercenarios {
  return {
    id: c.id, posicion: punto(c.posicion), origen: c.origen, edificios: c.edificios, residentesIds: c.residentesIds, eligieronComoInicial: c.eligieronComoInicial,
    mercado: cantidades(c.mercado), fondos: Object.fromEntries(Object.entries(c.fondos).map(([k, v]) => [k, cantidades(v)])),
    tablon: c.tablon.length ? c.tablon.map(ofertaMercenario) : undefined,
    faccionesQueBuscan: c.faccionesQueBuscan.map((f) => ({ ...deDirectorio(f), conectadosHoy: f.conectadosHoy, ciudad: f.ciudad && punto(f.ciudad) })),
    encargos: c.encargos.map(mision),
  };
}

/** La planta de un campamento (paridad P7 del motor, `layoutCampamento`), en la forma que dibuja `ui/planoCampamento.ts`: celdas de 3 unidades locales,
 * las piezas con su centro en unidades y su huella en celdas, y la empalizada celda a celda (el motor la manda fusionada en rectángulos). */
export function escenaCampamento(c: pb.CampamentoMercenarios): d.EscenaCampamento | undefined {
  if (c.planta.length === 0) return undefined;
  const T = c.trazado?.unidadesPorCelda || 3;
  const celdas = (rects: pb.RectLocal[], clase: 'muro' | 'puerta') =>
    rects.flatMap((r) => {
      const fuera: d.EscenaCampamento['empalizada'] = [];
      for (let col = Math.floor(r.x / T); col < Math.ceil((r.x + r.ancho) / T); col++) {
        for (let row = Math.floor(r.y / T); row < Math.ceil((r.y + r.alto) / T); row++) fuera.push({ col, row, clase });
      }
      return fuera;
    });
  return {
    campamentoId: c.id, origen: c.origen, layoutVersion: c.trazado?.layoutVersion ?? 0, unidadesPorCelda: T,
    edificios: c.planta.map((e) => ({ edificioId: e.id, tipo: e.tipo, posicion: punto(e.posicion), ancho: e.ancho / T, alto: e.alto / T })),
    calles: (c.trazado?.calles ?? []).map((r) => ({ col: r.x / T, row: r.y / T, ancho: r.ancho / T, alto: r.alto / T })),
    caminos: (c.trazado?.caminos ?? []).map((r) => ({ col: r.x / T, row: r.y / T, ancho: r.ancho / T, alto: r.alto / T })),
    radio: c.trazado?.radioUl ?? 0,
    empalizada: [...celdas(c.empalizada, 'muro'), ...celdas(c.empalizadaPuerta, 'puerta')],
  };
}

/** La planta de un pueblo o una aldea (motor 61366539, `urbanismo::planta_de_pueblo`): solo llega en la VISTA de quien está dentro, sea de su Facción
 * o ajeno; si no, `undefined`. El centro de cada pieza en milésimas de ul (como todo `Punto`), sus lados en ul; calles y caminos en ul. */
export function escenaPueblo(x: pb.Pueblo): d.EscenaPueblo | undefined {
  if (x.planta.length === 0) return undefined;
  return {
    puebloId: x.id, tipo: x.tipoExtractor, nivelMadre: x.nivelMadre || undefined, unidadesPorCelda: x.trazado?.unidadesPorCelda || 3, radio: x.trazado?.radioUl ?? 0,
    edificios: x.planta.map((e) => ({ edificioId: e.id, tipo: e.tipo, posicion: punto(e.posicion), ancho: e.ancho, alto: e.alto })),
    calles: (x.trazado?.calles ?? []).map((r) => ({ x: r.x, y: r.y, ancho: r.ancho, alto: r.alto })),
    caminos: (x.trazado?.caminos ?? []).map((r) => ({ x: r.x, y: r.y, ancho: r.ancho, alto: r.alto })),
    cultivo: opcional(x.cultivo),
    estiloEpocaMadre: estiloEpoca(x.estiloEpocaMadre),
  };
}

/** El estilo de época (motor 810cbf1): la Era (1 a 5) y su punto (1 a 3); `undefined` si no viene o viene vacío (se dibuja la Era I). */
export function estiloEpoca(x: pb.EstiloEpoca | undefined): d.EstiloEpoca | undefined {
  return x && x.era >= 1 ? { era: x.era, grado: Math.max(1, Math.min(3, x.grado || 3)) } : undefined;
}

/** El mostrador del campamento donde estás (motor c5c6111): el precio por unidad de cada bien para este héroe (`precios_mercado`, millonésimas de oro;
 * n unidades cuestan ⌈n·p⌉), lo que le queda hoy del cupo (`cupo_diario` menos `Heroe.cupo_campamento`, que vuelve a cero al cambiar el día de mundo,
 * como `CupoDiario::restante`; solo el residente compra con cupo) y, si reside, las tropas que recluta con su precio por soldado. */
function mercadoCampamento(dentro: pb.CampamentoMercenarios[], h: pb.Heroe, ahora: number): ProyeccionJugador['mercadoCampamento'] {
  // el campamento donde está su héroe (la lista de quién está dentro ya no viaja: motor 0.86.0)
  const c = dentro.find((x) => h.ubicacion?.donde?.case === 'campamentoId' && x.id === h.ubicacion.donde.value) ?? dentro[0];
  if (!c) return undefined;
  const precios = Object.fromEntries(Object.entries(c.preciosMercado).map(([r, p]) => [r, Number(p) / 1_000_000]));
  if (!c.residentesIds.includes(h.id)) return { precios, cupoRestante: {} };
  const hoy = Math.floor(ahora / 86_400_000);
  const comprado = h.cupoCampamento?.dia === hoy ? h.cupoCampamento.comprado : {};
  const cupoRestante = Object.fromEntries(Object.entries(cantidades(c.cupoDiario)).map(([r, tope]) => [r, Math.max(0, Math.floor(tope - (comprado[r] ?? 0) / 1000))]));
  const reclutamiento = {
    tropas: c.reclutables.map((t) => ({ tropaId: t.tropaId, precioPorSoldado: mil(t.precioPorSoldado), desbloqueada: t.desbloqueada })),
    poblacion: valorDeRitmo(c.poblacion, ahora),
    topePoblacion: c.poblacion?.maximo !== undefined ? mil(c.poblacion.maximo) : 0,
  };
  return { precios, cupoRestante, reclutamiento };
}

function relacion(r: pb.RelacionPolitica): d.RelacionPolitica {
  return {
    id: r.id, tipo: TIPO_RELACION[r.tipo] ?? 'alianza', faccionAId: r.faccionAId, faccionBId: r.faccionBId,
    estado: r.estado === pb.EstadoRelacion.RELACION_ROTA ? 'rota' : 'activa',
    tributo: r.tributo ? { recurso: r.tributo.recurso, cantidadPorMinuto: mil(r.tributo.cantidadPorMinuto) } : undefined, pazPropuestaPor: r.pazPropuestaPor,
  };
}

/** Una arista de la red (`x1,y1:x2,y2`, en unidades) a sus dos puntos. */
function arista(a: string): d.Point[] {
  return a.split(':').map((p) => {
    const [x, y] = p.split(',').map(Number);
    return { x: x ?? 0, y: y ?? 0 };
  });
}

// ─────────────────────────── la proyección ───────────────────────────

export interface Contexto {
  almacen: Almacen;
  bienvenida: Bienvenida;
  /** Instante de mundo ahora, en ms del contrato (`Sesion.ahoraMundo()`). */
  ahora: number;
  /** El id de la partida para la interfaz (hay una sola por servidor). */
  gameId: string;
  /** El hash del artefacto de mundo, que la interfaz usa como `mapaId`. */
  mapaId: string;
}

/** Lo que ve el jugador sin héroe: dónde puede nacer. */
function sinHeroe(c: Contexto): PartidaSinHeroe {
  return {
    gameId: c.gameId, instante: instante(BigInt(Math.round(c.ahora)))!, version: 0, mapaId: c.mapaId, sinHeroe: true,
    campamentos: c.bienvenida.campamentosParaElegir.map((x) => ({ id: x.campamentoId, posicion: punto(x.posicion), origen: x.origen, eligieronComoInicial: x.eligieronComoInicial, residentes: x.residentes })),
  };
}

/** La última ficha completa de la Facción propia que se vio (ver `proyectar`). */
let ultimaFaccionPropia: pb.Faccion | undefined;

/** El héroe propio: el de la Bienvenida o, si la cuenta lo acaba de crear en esta sesión (la Bienvenida llegó sin él), el del ámbito `HEROE`. */
export const heroePropioId = (bienvenida: Bienvenida | undefined, a: Almacen): string | undefined =>
  bienvenida?.heroeId ?? [...a.ambitos.keys()].find((k) => k.startsWith('HEROE:'))?.slice('HEROE:'.length);

export function proyectar(c: Contexto): ProyeccionJugador | PartidaSinHeroe {
  const { almacen: a, ahora } = c;
  const heroeId = heroePropioId(c.bienvenida, a);
  const ambitoHeroe = heroeId ? a.ambitos.get(`HEROE:${heroeId}`) : undefined;
  if (!heroeId || !ambitoHeroe) return sinHeroe(c);

  const deAmbito = <C extends Cuerpo['case']>(prefijo: string, caso: C): CuerpoDe<C>[] => {
    const r: CuerpoDe<C>[] = [];
    const vistos = new Set<string>();
    for (const [k, amb] of a.ambitos) {
      if (!k.startsWith(prefijo)) continue;
      for (const [ke, e] of amb.entidades) {
        if (e.case !== caso || vistos.has(ke)) continue;
        vistos.add(ke);
        r.push(e.value as CuerpoDe<C>);
      }
    }
    return r;
  };
  const heroePb = ambitoHeroe.entidades.get(`${TipoEntidad.HEROE}:${heroeId}`);
  if (heroePb?.case !== 'heroe') return sinHeroe(c);
  const h = heroePb.value;
  const faccionId = h.faccionId ?? null;

  // Lo propio: HEROE, FACCION, ASENTAMIENTO y CAMPAMENTO. Lo de fuera: VISTA.
  const propiasFacciones = deAmbito('FACCION:', 'faccion');
  const todasFacciones = new Map<string, pb.Faccion>();
  for (const f of [...deAmbito('VISTA:', 'faccion'), ...propiasFacciones]) todasFacciones.set(f.id, f);
  // La propia viaja en `FACCION`. Si ese ámbito falta un momento (una incoherencia lo tira hasta que vuelve como foto, o una reconexión), se
  // queda la última que se vio: sin ella, la pestaña Facción saltaba a «sin Facción» y volvía.
  const propia = faccionId ? todasFacciones.get(faccionId) : undefined;
  if (propia) ultimaFaccionPropia = propia;
  else if (faccionId && ultimaFaccionPropia?.id === faccionId) todasFacciones.set(faccionId, ultimaFaccionPropia);

  // Las plazas: la del interior (ASENTAMIENTO) gana a la ficha de FACCION y de VISTA.
  const plazas = new Map<string, pb.Asentamiento>();
  for (const p of [...deAmbito('VISTA:', 'asentamiento'), ...deAmbito('FACCION:', 'asentamiento'), ...deAmbito('ASENTAMIENTO:', 'asentamiento')]) plazas.set(p.id, p);
  // De visita en una plaza de otra Facción (aliada) el motor no da su interior (ASENTAMIENTO solo va a los de su Facción): se usa su ficha de
  // VISTA o FACCION para que se vea la pantalla de visitante y se pueda salir.
  const interior = deAmbito('ASENTAMIENTO:', 'asentamiento')[0]
    ?? (h.ubicacion?.donde?.case === 'asentamientoId' ? plazas.get(h.ubicacion.donde.value) : undefined);
  const propias = [...plazas.values()].filter((p) => p.faccionId === faccionId);
  const ajenas = [...plazas.values()].filter((p) => p.faccionId !== faccionId);

  const escuadrones = deAmbito('HEROE:', 'escuadron');
  const ejercitosTodos = new Map<string, pb.Ejercito>();
  for (const e of [...deAmbito('VISTA:', 'ejercito'), ...deAmbito('FACCION:', 'ejercito'), ...deAmbito('HEROE:', 'ejercito')]) ejercitosTodos.set(e.id, e);
  const esPropio = (e: pb.Ejercito) => (faccionId ? e.faccionId === faccionId : false) || e.participantes.some((p) => p.heroeId === heroeId);
  const ejercitosPropios = [...ejercitosTodos.values()].filter(esPropio);
  // las batallas activas del mapa y las columnas que tienen apartadas: mientras dura, se ve la batalla y no ellas
  const ESTADOS: Partial<Record<EstadoBatalla, d.BatallaVisible['estado']>> = {
    [EstadoBatalla.BATALLA_CONVOCANDO]: 'convocando', [EstadoBatalla.BATALLA_ASIGNADA]: 'asignada', [EstadoBatalla.BATALLA_EN_CURSO]: 'en_curso',
  };
  const batallas = deAmbito('', 'batalla').filter((b) => ESTADOS[b.estado]).flatMap((b) => batallaVisible(b) ?? []);
  const enBatalla = new Map(deAmbito('', 'batalla').filter((b) => ESTADOS[b.estado]).flatMap((b) => b.bloqueoEjercitoIds.map((e) => [e, b.id] as const)));
  const ejercitosAjenos = [...ejercitosTodos.values()].filter((e) => !esPropio(e) && !e.dentroDe && !enBatalla.has(e.id));

  const caravanasTodas = new Map<string, pb.Caravana>();
  for (const x of [...deAmbito('VISTA:', 'caravana'), ...deAmbito('FACCION:', 'caravana'), ...deAmbito('HEROE:', 'caravana')]) caravanasTodas.set(x.id, x);
  const carPropia = (x: pb.Caravana) => esCaravanaPropia(x, faccionId, heroeId);
  const caravanasPropias = [...caravanasTodas.values()].filter(carPropia);
  const caravanasAjenas = [...caravanasTodas.values()].filter((x) => !carPropia(x));

  // Donde está el héroe (plaza o campamento): las convocatorias que se le enseñan son las de ese lugar, más la suya.
  const lugarDelHeroe = h.ubicacion?.donde?.case === 'campamentoId' || h.ubicacion?.donde?.case === 'asentamientoId' ? h.ubicacion.donde.value : undefined;
  const heroesAjenos = deAmbito('VISTA:', 'heroe').filter((x) => x.id !== heroeId);
  const nombres: Record<string, string> = Object.fromEntries(a.nombresHeroes);
  nombres[h.id] = h.displayName;
  for (const x of heroesAjenos) nombres[x.id] = x.displayName;

  const vista = [...a.ambitos.entries()].find(([k]) => k.startsWith('VISTA:'))?.[1];
  const niebla = vista?.niebla;
  const red = deAmbito('VISTA:', 'redCaminos')[0];
  const fichas = deAmbito('VISTA:', 'fichaConocida').filter((f) => f.tipo === TipoEntidad.TIPO_ENTIDAD_NO_ESPECIFICADO || f.tipo === TipoEntidad.ASENTAMIENTO);

  const trazadoPorAsentamiento: Record<string, d.TrazadoAsentamiento> = {};
  for (const p of plazas.values()) {
    const t = trazado(p);
    if (t) trazadoPorAsentamiento[p.id] = t;
  }

  const territorioPorEjercito: Record<string, string> = {};
  for (const e of ejercitosPropios) if (e.territorioFaccionId) territorioPorEjercito[e.id] = e.territorioFaccionId;

  // El directorio: una entidad por Facción (motor del 2026-12-08), en el orden de siempre, por número de Facción.
  const numeroDeFaccion = (id: string): number => Number(id.slice(2));
  const directorio = deAmbito('VISTA:', 'faccionDelDirectorio').sort((x, y) => numeroDeFaccion(x.id) - numeroDeFaccion(y.id));
  const proyeccion: ProyeccionJugador = {
    gameId: c.gameId,
    instante: instante(BigInt(Math.round(ahora)))!,
    version: Number([...a.ambitos.values()].reduce((m, x) => (x.version > m ? x.version : m), 0n)),
    heroeId,
    faccionId,
    mapaId: c.mapaId,
    facciones: [...todasFacciones.values()].map((f) => faccion(f, ahora)),
    directorioFacciones: directorio.length ? directorio.map(deDirectorio) : undefined,
    // Lo de siempre: SOLO la plaza donde el jugador está (cero o un elemento), con todo su interior.
    asentamientos: interior ? [asentamiento(interior, ahora)] : [],
    // Las de tu Facción con su interior (motor 5776ab69): almacén, población, obras, ascenso y guarnición en FACCION, refrescados en cada paso de
    // minuto de la plaza; la de dentro, de ASENTAMIENTO. Para la pestaña Plazas de la ventana de Facción.
    plazasPropias: propias.filter((p) => p.versionInterior > 0n || p.id === interior?.id).map((p) => asentamiento(p, ahora)),
    asentamientosAvistados: [...ajenas, ...propias].filter((p) => p.id !== interior?.id).map((p) => ({
      id: p.id, nombre: p.nombre, faccionId: p.faccionId, posicion: punto(p.posicion), nivel: p.nivel, zona: contornos(p.zona),
      edificios: p.edificios.length ? p.edificios.map(edificio) : undefined,
      mercadoActivo: p.mercadoActivo, tieneMuralla: p.tieneMuralla, armeriaActiva: p.armeriaActiva || undefined,
      // la protección: su fin si llega (las de tu Facción) y la fundación, de la que sale la del primer día de una ajena
      protegidaHasta: instante(p.protegidaHastaMs), fundadoEn: instante(p.fundadoEnMs),
      ...estadoDeRebeldes(p),
      ...heridasDelCerco(p), decisiones: p.decisiones.length ? p.decisiones.map((x) => x.id) : undefined,
      almacen: Object.keys(p.almacen).length ? Object.fromEntries(Object.entries(p.almacen).map(([k, x]) => [k, { cantidad: valorDeRitmo(x.cantidad, ahora), capacidad: mil(x.capacidad) }])) : undefined,
    })),
    asentamientosConocidos: fichas.map((f) => ({
      asentamientoId: f.asentamientoId, nombre: f.nombre, faccionId: f.faccionId, posicion: punto(f.posicion), nivel: f.nivel,
      conocidoEn: instante(f.conocidoEnMs)!, zona: contornos(f.zona),
    })),
    exploracion: niebla
      ? { tamanoCelda: niebla.tamanoCelda / 1000, columnas: niebla.columnas, filas: niebla.filas, celdas: hex(niebla.celdas), visibles: hex(niebla.visibles) }
      : { tamanoCelda: 5, columnas: 0, filas: 0, celdas: '', visibles: '' },
    territorioPorEjercito,
    caravanas: caravanasPropias.map((x) => caravana(x, ahora)),
    ejercitos: ejercitosPropios.map((e) => {
      const x = ejercito(e, ahora), b = enBatalla.get(e.id);
      return b ? { ...x, enBatalla: b } : x;
    }),
    // Los ejércitos que se preparan dentro (`Convocatoria`, la manda el motor a los de la Facción). La tropa de cada integrante solo se
    // detalla si sus escuadras se conocen (las tuyas); de las de otro héroe, su tropa (`tropaIds`, motor 3cfd61e).
    convocatorias: deAmbito('', 'convocatoria').filter((v) => v.lugarId === lugarDelHeroe || v.integrantes.some((i) => i.heroeId === heroeId)).map((v) => {
      const porId = new Map(escuadrones.map((x) => [x.id, x]));
      const sel = (x: pb.SeleccionDeSalida | undefined) => ({ escuadronIds: x?.escuadronIds ?? [], tropaIds: x?.tropaIds ?? [], carga: cantidades(x?.carga) });
      return {
        id: v.id, lugar: { tipo: v.lugarEsCampamento ? 'campamento' : 'asentamiento', id: v.lugarId }, liderId: v.liderId,
        politicaDeUnion: v.politicaDeUnion === pb.PoliticaUnion.UNION_PREGUNTAR ? 'preguntar' : 'aceptar', creadaEn: instante(v.creadaEnMs)!,
        integrantes: v.integrantes.map((i) => ({
          heroeId: i.heroeId, unidoEn: instante(i.unidoEnMs)!, ...sel(i.seleccion),
          tropas: (i.seleccion?.escuadronIds ?? []).flatMap((id) => {
            const x = porId.get(id);
            return x ? [{ escuadronId: id, tropaId: x.tropaId, nombre: x.nombre, nivel: x.nivel, moral: valorDeRitmo(x.moral, ahora), cantidad: x.cantidad }] : [];
          }),
        })),
        peticiones: v.peticiones.map((x) => ({ heroeId: x.heroeId, pedidoEn: instante(x.pedidoEnMs)!, expiraEn: instante(x.expiraEnMs)!, ...sel(x.seleccion) })),
        soyLider: v.liderId === heroeId, soyIntegrante: v.integrantes.some((i) => i.heroeId === heroeId),
      };
    }),
    ejercitosAvistados: ejercitosAjenos.map((e) => ({
      id: e.id, tipo: e.tipo === pb.TipoColumna.COLUMNA_EJERCITO ? 'ejercito' : 'personal', enFormacion: e.formacionExpiraEnMs !== undefined ? true : undefined,
      faccionId: e.faccionId, ...enPlan(e.plan, e.posicion, ahora), participantes: e.participantes.length,
      heroeIds: e.participantes.map((p) => p.heroeId), teSigue: e.teSigue ? true : undefined,
      caravanaFundacionId: opcional(e.caravanaFundacionId), caravanasAdjuntasIds: [...e.caravanasAdjuntasIds],
    })),
    caravanasAvistadas: caravanasAjenas.map((x) => ({ id: x.id, ...enPlan(x.plan, x.posicion, ahora), faccionId: x.faccionId, escoltada: x.escoltada, recursos: x.recursosAvistados })),
    // Lo que sacó tu héroe de mirar de cerca (`inspeccionar`): viaja en HEROE y vale 10 minutos.
    informesDeInspeccion: deAmbito('HEROE:', 'informeInspeccion').map((i): d.InformeDeInspeccion => {
      const tipo: d.InformeDeInspeccion['objetivo']['tipo'] = i.objetivoId.startsWith('as-') ? 'asentamiento' : i.objetivoId.startsWith('car-') ? 'caravana' : 'ejercito';
      const tropa = (g: { tropaId: string; cantidad: number; heroeId: string }[]) => g.map((x) => ({ tropaId: x.tropaId, cantidad: x.cantidad, heroeId: x.heroeId }));
      const c = i.contenido;
      const contenido: d.ContenidoInforme = c.case === 'plaza'
        ? { asentamientoId: i.objetivoId, faccionId: c.value.faccionId, heroesIds: c.value.heroesIds, guarnicion: tropa(c.value.guarnicion), decisiones: c.value.decisiones.map((x) => x.id) }
        : c.case === 'caravana'
          ? { caravanaId: i.objetivoId, escoltada: c.value.escoltada, recursos: c.value.recursos }
          : { ejercitoId: i.objetivoId, faccionId: c.value?.faccionId ?? '', heroesIds: c.value?.heroesIds ?? [], escuadrones: tropa(c.value?.escuadras ?? []),
            heroes: (c.value?.heroes ?? []).map((h) => ({
              heroeId: h.heroeId, nivel: h.nivel, heridoHasta: instante(h.heridoHastaMs), contratado: h.contratado,
              fichaMercenario: h.fichaMercenario ? fichaMercenario(h.fichaMercenario) : undefined,
              escuadras: h.escuadras.map((x) => ({ tropaId: x.tropaId, cantidad: x.cantidad, nivel: x.nivel })),
            })) };
      return { heroeId: i.heroeId, objetivo: { tipo, id: i.objetivoId }, vistoEn: instante(i.vistoEnMs)!, expiraEn: instante(i.expiraEnMs)!, donde: punto(i.donde), contenido };
    }),
    miConvocatoriaId: deAmbito('', 'convocatoria').find((v) => v.integrantes.some((i) => i.heroeId === heroeId))?.id,
    heroe: (() => {
      // Los víveres viajan en la columna (`Ejercito.viveres`, contract: «en un ejército, los del ejército»); el héroe solo los lleva propios si va sin ella. La interfaz los lee del héroe.
      const x = heroe(h, escuadrones, ahora);
      const columna = ejercitosPropios.find((e) => e.participantes.some((p) => p.heroeId === heroeId));
      if (columna?.viveres) x.viveres = valorDeRitmo(columna.viveres, ahora);
      return x;
    })(),
    heroesVisibles: heroesAjenos.map(heroePublico),
    nombresDeCompaneros: nombres,
    clasesDeCompaneros: Object.fromEntries([...deAmbito('HEROE:', 'grupo').flatMap((g) => g.miembros), ...deAmbito('FACCION:', 'faccion').flatMap((f) => [...f.miembros, ...f.solicitudes])].filter((m) => m.clase).map((m) => [m.heroeId, m.clase])),
    nombresDeDirigentes: {},
    misiones: {
      heroe: h.misiones.map(mision),
      plaza: interior?.misiones.map(mision) ?? [],
      plazaId: interior?.id,
      faccion: (faccionId ? todasFacciones.get(faccionId)?.misiones ?? [] : []).map(mision),
    },
    tecnologiasAdoptadas: deAmbito('FACCION:', 'tecnologias').find((t) => t.faccionId === faccionId)?.adoptadas ?? [],
    // Tecnología (Tecnologia_Aedas): el estado del mundo viaja en `HEROE` (forma pública), lo de tu Facción en `FACCION`. El hito de una revelada y los
    // nombres de las épicas los pone el panel con el catálogo de `/v1/datos`.
    tecnologia: (() => {
      const est = deAmbito('', 'estadoTecnologia')[0];
      if (!est) return undefined;
      const tf = faccionId ? deAmbito('FACCION:', 'tecnologias').find((t) => t.faccionId === faccionId) : undefined;
      return {
        era: est.era, eraDesde: instante(est.eraDesdeMs) ?? 0,
        logros: est.logrosCumplidos.map((l) => ({ contador: l.contador, umbral: Number(l.umbral), en: instante(l.enMs) ?? 0 })),
        contadores: Object.fromEntries(Object.entries(est.contadores ?? {}).map(([c, v]) => [c, Number(v)])),
        ciudadesActivas: est.ciudadesActivas,
        logrosPendientes: (est.logrosPendientes ?? []).map((l) => ({ contador: l.contador, umbral: Number(l.umbral) })),
        propias: faccionId ? { aparecidas: tf?.aparecidas ?? [], adoptadas: tf?.adoptadas ?? [], reveladas: tf?.reveladas ?? [] } : null,
        reveladas: (tf?.detalleReveladas ?? []).map((r) => ({ tecnologiaId: r.tecnologiaId, descubridorFaccionId: r.descubridoraFaccionId, hito: [], cumplidas: r.cumplidas })),
        capitalId: (faccionId ? todasFacciones.get(faccionId)?.capitalId : undefined) ?? null,
        epicasPosibles: tf?.epicasPosibles ?? [],
      } as d.TecnologiaJugador;
    })(),
    aedasResidentes: deAmbito('FACCION:', 'aedaResidente').filter((x) => x.faccionId === faccionId).map((x) => ({
      id: x.id, nombre: x.nombre, asentamientoId: x.asentamientoId,
      epica: x.epica ? {
        tecnologiaId: x.epica.tecnologiaId, nombre: x.epica.tecnologiaId, capitulo: x.epica.capitulo, capitulos: x.epica.capitulos, tituloCapitulo: '',
        hechos: x.epica.hechos, hechosNecesarios: x.epica.hechosNecesarios, ultimoHechoEn: instante(x.epica.ultimoHechoEnMs),
      } : undefined,
    })),
    aedasAvistados: deAmbito('VISTA:', 'aedaItinerante').map((x) => {
      // Como una columna ajena: dónde va ahora y, si aún anda su tramo, `enMarcha` (la vista lo recoloca en cada fotograma, `moverAlInstante`).
      const { posicionActual, enMarcha } = enPlan(x.plan, x.posicion, ahora);
      return { id: x.id, posicion: posicionActual, enAsentamientoId: opcional(x.enAsentamientoId), ...(enMarcha ? { enMarcha } : {}) };
    }),
    // Los tramos ya fundidos (paridad P7); un servidor anterior solo manda las aristas sueltas.
    caminos: !red ? [] : red.tramos.length
      ? red.tramos.map((t) => ({ id: t.id, escalon: Math.min(2, t.escalon) as 0 | 1 | 2, puntos: t.puntos.map(punto) }))
      : red.aristas.map((x, i) => ({ id: x, escalon: (red.escalones[i] ?? 1) as 0 | 1 | 2, puntos: arista(x) })),
    // Las de tu Facción (FACCION) y, de visita dentro de una plaza ajena, las abiertas de esa plaza (VISTA, motor bcc90a0).
    ordenes: deAmbito('', 'ordenMercado').map((o) => ({
      id: o.id, asentamientoId: o.asentamientoId, tipo: o.esCompra ? 'compra' : 'venta', recurso: o.recurso, cantidad: mil(o.cantidad), cantidadCumplida: mil(o.cantidadCumplida),
      precioUnitario: ppm(o.precioUnitario), creadoEn: instante(o.creadoEnMs)!, expiraEn: instante(o.expiraEnMs)!, estado: ESTADO_ORDEN[o.estado] ?? 'activa', apartado: mil(o.apartado),
      comisionPropia: mil(o.comisionPropia), comisionAjena: mil(o.comisionAjena), aCambio: o.aCambio || undefined,
    })),
    campamentosBandidos: deAmbito('VISTA:', 'campamentoBandidos').map((b) => ({
      id: b.id, posicion: punto(b.posicion), poder: b.poder, nivel: Math.min(3, Math.max(1, b.nivel)) as 1 | 2 | 3, bosqueId: opcional(b.bosqueId),
      asentamientoId: b.asentamientoId, campamentoMercenariosId: b.campamentoMercenariosId, origen: ORIGEN_CAMPAMENTO[b.origen] ?? 'exterior',
    })),
    campamentosMercenarios: (() => {
      const m = new Map<string, pb.CampamentoMercenarios>();
      for (const x of [...deAmbito('VISTA:', 'campamentoMercenarios'), ...deAmbito('CAMPAMENTO:', 'campamentoMercenarios')]) m.set(x.id, x);
      return [...m.values()].map(campamentoMercenarios);
    })(),
    campamentosAbiertos: deAmbito('CAMPAMENTO:', 'campamentoMercenarios').map((x) => x.id),
    escenasCampamento: deAmbito('CAMPAMENTO:', 'campamentoMercenarios').map(escenaCampamento).filter((e): e is d.EscenaCampamento => Boolean(e)),
    // la copia con planta: la de VISTA de quien está dentro (lleva otro sello que la de fuera); sin planta, el pueblo sigue con su anillo de huecos
    escenasPueblo: (() => {
      const m = new Map<string, d.EscenaPueblo>();
      for (const x of [...deAmbito('FACCION:', 'pueblo'), ...deAmbito('ASENTAMIENTO:', 'pueblo'), ...deAmbito('VISTA:', 'pueblo')]) {
        const e = escenaPueblo(x);
        if (e) m.set(e.puebloId, e);
      }
      return [...m.values()];
    })(),
    mercadoCampamento: mercadoCampamento(deAmbito('CAMPAMENTO:', 'campamentoMercenarios'), h, ahora),
    pueblos: (() => {
      const propios = [...deAmbito('FACCION:', 'pueblo'), ...deAmbito('ASENTAMIENTO:', 'pueblo')];
      const ids = new Set(propios.map((x) => x.id));
      // El de ASENTAMIENTO (refrescado cada minuto) gana al de FACCION.
      const porId = new Map(propios.map((x) => [x.id, x]));
      return [...[...porId.values()].map((x) => pueblo(x, true, ahora)), ...deAmbito('VISTA:', 'pueblo').filter((x) => !ids.has(x.id)).map((x) => pueblo(x, false, ahora))];
    })(),
    avanzadas: (() => {
      const propias = new Map([...deAmbito('FACCION:', 'avanzada'), ...deAmbito('ASENTAMIENTO:', 'avanzada')].map((x) => [x.id, x]));
      const de = (x: pb.Avanzada, propia: boolean): d.AvanzadaDeMapa => ({
        id: x.id, madreId: x.asentamientoMadreId, etapa: x.etapa, posicion: punto(x.posicion), enRuinas: x.estado === pb.EstadoAvanzada.AVANZADA_EN_RUINAS,
        batallaId: opcional(x.batallaId), propia, invulnerableHasta: instante(x.invulnerableHastaMs), estiloEpocaMadre: estiloEpoca(x.estiloEpocaMadre), incidente: incidente(x.incidente),
        ...(propia ? {
          almacen: Object.fromEntries(Object.entries(x.almacenPorRecurso).map(([r, e]) => [r, valorDeRitmo(e.cantidad, ahora)])),
          capacidad: Object.fromEntries(Object.entries(x.almacenPorRecurso).map(([r, e]) => [r, mil(e.capacidad)])),
          guarnicionSerieIds: x.guarnicionSerieIds, guarnicionJugadoresIds: x.guarnicionJugadoresIds,
          tropaPorEscalon: Object.fromEntries(Object.entries(x.tropaElegidaPorEscalon).map(([k, t]) => [Number(k), t])),
        } : {}),
      });
      return [...[...propias.values()].map((x) => de(x, true)), ...deAmbito('VISTA:', 'avanzada').filter((x) => !propias.has(x.id)).map((x) => de(x, false))];
    })(),
    // con lo de dentro del campamento, si llega por algún lado
    cercos: [...new Map([...deAmbito('VISTA:', 'cerco'), ...deAmbito('FACCION:', 'cerco')].sort((x, y) => Number(Boolean(x.almacen)) - Number(Boolean(y.almacen))).map((x) => [x.id, cerco(x)])).values()],
    obrasDeMapa: (() => {
      const propias = new Map([...deAmbito('FACCION:', 'obra'), ...deAmbito('ASENTAMIENTO:', 'obra')].map((x) => [x.id, x]));
      return [...[...propias.values()].map((x) => obraDeMapa(x, true)), ...deAmbito('VISTA:', 'obra').filter((x) => !propias.has(x.id)).map((x) => obraDeMapa(x, false))];
    })(),
    alijos: deAmbito('HEROE:', 'alijo').map((x) => ({ id: x.id, posicion: punto(x.posicion), recurso: x.recurso, cantidad: mil(x.cantidad), monedas: Number(x.monedas) })),
    miradasIntel: deAmbito('VISTA:', 'mirada').map((m) => ({
      id: m.id, faccionId: m.faccionId, origenId: m.origenId, centro: punto(m.centro), radio: mil(m.radio),
      compradaEn: instante(m.compradaEnMs)!, expiraEn: instante(m.expiraEnMs)!, libreEn: instante(m.libreEnMs)!,
    })),
    informesPlaza: deAmbito('VISTA:', 'informe').map((i) => ({
      asentamientoId: i.asentamientoId, faccionId: i.faccionId, nombre: i.nombre || undefined, nivel: i.nivel, conocidoEn: instante(i.conocidoEnMs)!, heroesIds: i.heroesIds,
      edificios: i.edificios.map((e) => ({ tipo: e.tipo, posicion: punto(e.posicion), estado: ESTADO_EDIFICIO[e.estado] ?? 'activo', nivelInterno: e.nivelInterno, ambito: e.ambito === pb.AmbitoEdificio.MAPA ? 'mapa' as const : 'asentamiento' as const })),
      recintos: i.recintos.map((r) => ({ nivel: r.nivel, avance: r.avance, celdas: celdasDeMuro(r.celdas) })),
      guarnicion: i.guarnicion.map((g) => ({ tropaId: g.tropaId, cantidad: g.cantidad, heroeId: g.heroeId })),
    })),
    tarifasIntel: { mirada: { radio: 0, duracionMinutos: 0, oroBase: 0, oroPorUnidad: 0, cooldownMinutos: 0 }, informe: { oroPorNivel: 0, cooldownMinutos: 0 }, cupoMiradas: { porNivelDeTaberna: [], campamento: 0 }, region: { oro: 0, cooldownMinutos: 0, caducidadMinutos: 0 } },
    zonasFusionadas: deAmbito('VISTA:', 'zonaFaccion').map((z) => ({ faccionId: z.faccionId, contornos: contornos(z.contornos) })),
    relaciones: [...deAmbito('FACCION:', 'relacion'), ...deAmbito('VISTA:', 'relacion')].filter((r, i, l) => l.findIndex((x) => x.id === r.id) === i).map(relacion),
    // Las propuestas en curso de tu Facción (alianza o vasallaje, anexión y fusión): no se proyectaban, así que la diplomacia nunca las enseñaba (0.145.0).
    ...(() => {
      const todas = deAmbito('', 'propuesta');
      const base = (x: pb.Propuesta) => ({ id: x.id, propuestaPor: x.propuestaPor, creadaEn: instante(x.creadaEnMs)!, expiraEn: instante(x.expiraEnMs)! });
      return {
        propuestasRelacion: todas.flatMap((x): d.PropuestaRelacion[] => x.clase.case === 'relacion' ? [{
          ...base(x), tipo: x.clase.value.tipo === pb.TipoRelacion.RELACION_VASALLAJE ? 'vasallaje' : x.clase.value.tipo === pb.TipoRelacion.RELACION_COMERCIO ? 'comercio' : 'alianza', faccionAId: x.clase.value.faccionAId, faccionBId: x.clase.value.faccionBId,
          tributo: x.clase.value.tributo ? { recurso: x.clase.value.tributo.recurso, cantidadPorMinuto: mil(x.clase.value.tributo.cantidadPorMinuto) } : undefined,
        }] : []),
        propuestasAnexion: todas.flatMap((x): d.PropuestaAnexion[] => x.clase.case === 'anexion' ? [{ ...base(x), absorbenteId: x.clase.value.absorbenteId, absorbidaId: x.clase.value.absorbidaId }] : []),
        propuestasFusion: todas.flatMap((x): d.PropuestaFusion[] => x.clase.case === 'fusion' ? [{ ...base(x), faccionAId: x.clase.value.faccionAId, faccionBId: x.clase.value.faccionBId, nuevoNombre: x.clase.value.nuevoNombre, nuevoReyId: x.clase.value.nuevoReyId }] : []),
      };
    })(),
    titulos: deAmbito('VISTA:', 'titulo').map((t) => ({ tituloId: t.tituloId, nombre: t.nombre, poseedorId: t.poseedorId, valorMetrica: mil(t.valorMetrica) })),
    trazadoPorAsentamiento,
    batallas,
  };
  return proyeccion;
}
