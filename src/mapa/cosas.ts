// Lo que hay de pie en el mapa: qué miniatura lleva cada cosa, de qué color, con qué rótulo y qué capa la enseña. Lo pinta `pintar.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { ciudadDeNivel } from '../dibujos/dibujos';
import { APAGADO, RECURSO_NOMBRE, faccionColor } from '../paletas';
import { bandidosEnElMapa } from '../mundo/bandidos';
import { caravanaEnElMapa } from '../mundo/caravanas';
import { sitioDeCerco } from '../mundo/cercos';
import { relacionCon, type Relacion } from '../mundo/relacion';
import type { Asentamiento } from '../tiposDominio';
import { dibujoDeAvanzada, nombreDeEtapa } from '../ui/avanzadas';
import { NOMBRE_DE_CULTIVO } from '../ui/capasMapa';
import { esCultivo } from '../mundo/fertilidad';
import { arrasadaAun, cuandoCorto } from '../ui/cercoReglas';
import { miColumna } from '../ui/ejercitos';
import { dibujoDeBandidos } from '../ui/fichaMundo';
import { cuentaAtras } from '../ui/juegoVisual';
import { nombreDeBatalla } from '../ui/panelBatalla';
import { colorDe, reglas, tramoDe } from '../ui/ordenPublico';
import { dibujoDePueblo, palabraDeSaqueo, saqueadoAun } from '../ui/pueblos';
import { blancoDelEncargo, encargosDelMapa, laTuya, type Blanco } from '../ui/tablonLogica';

type Punto = { x: number; y: number };
export interface Seleccion { tipo: string; id: string }
export interface Cosa {
  /** Lo que se elige al tocarla; sin él, solo se mira. */
  sel?: Seleccion;
  donde: Punto;
  dibujo: string;
  color: string;
  /** Su tamaño respecto al de una ciudad. */
  parte: number;
  /** El rótulo de debajo: el de cerca y, si se quiere también de lejos, ese. */
  texto?: string;
  deLejos?: string;
  tono?: 'tu' | 'mal' | 'suyo';
  tenue?: boolean;
  gira?: boolean;
  /** Vista de lejos es solo un punto de su color. */
  menuda?: boolean;
  /** Flota sobre lo que haya en ese punto. */
  encima?: boolean;
  /** Clavado en la esquina de lo que haya en ese punto. */
  prendido?: boolean;
  /** Lo que tiene al lado y no debe tapar. */
  junto?: Punto;
  /** Adónde va. */
  va?: Punto;
}
type Apuros = Pick<Asentamiento, 'tomada' | 'levantamiento' | 'arrasadaHasta' | 'reconquista' | 'abandonada'>;
export interface PlazaEnMapa extends Cosa {
  sel: Seleccion;
  nombre: string;
  faccionId: string;
  pasa: Apuros;
  nivel: number;
  /** El color de su tramo de Orden, si se sabe. */
  orden?: string;
  /** Lo que le pasa: un dibujo por cosa, a su lado. */
  avisos: string[];
  /** Tu héroe está dentro. */
  aqui: boolean;
}

export const COLOR_DE_RELACION: Record<Relacion, string> = { tuya: '#4f8fe8', vasallaje: '#63b7d6', aliada: '#7cc05a', guerra: '#e0402f', neutral: '#cbbd9a', sinFaccion: '#8b8478' };
const SIN_FACCION = APAGADO;
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V'];

/** El color de cada Facción en el mapa: el suyo o, con esa capa, el de lo que es para la tuya. */
export const colorEnElMapa = (p: ProyeccionJugador, porRelacion: boolean) => (faccionId: string | null | undefined): string =>
  !faccionId || faccionId.startsWith('sin-') ? SIN_FACCION : porRelacion ? COLOR_DE_RELACION[relacionCon(p, faccionId)] : faccionColor(faccionId, p.facciones);

const ES_AMIGA = new Set<Relacion>(['tuya', 'aliada', 'vasallaje']);
const esAmiga = (p: ProyeccionJugador, faccionId: string | undefined): boolean => ES_AMIGA.has(relacionCon(p, faccionId));

/** Las plazas que se conocen: las que se ven, las que se recuerdan y la que pisas, que no llega entre las que se ven. */
export function plazasDelMapa(p: ProyeccionJugador, capas: ReadonlySet<string>): PlazaEnMapa[] {
  const color = colorEnElMapa(p, capas.has('relaciones')), r = reglas(), u = p.heroe.ubicacion, dentro = u.tipo === 'asentamiento' ? u.asentamientoId : '', propias = new Map((p.plazasPropias ?? []).map((a) => [a.id, a]));
  const plaza = (id: string, posicion: Punto, nombre: string | undefined, faccionId: string, nivel: number, tenue: boolean, pasa: Apuros = {}): PlazaEnMapa => {
    const mia = propias.get(id), apuro = pasa.tomada ? 'tomada' : pasa.levantamiento ? 'levanta' : '';
    return {
      sel: { tipo: 'asentamiento', id }, donde: posicion, dibujo: ciudadDeNivel(nivel, arrasadaAun(p, pasa) !== undefined), color: pasa.abandonada ? APAGADO : color(faccionId), parte: 1, nombre: nombre ?? 'Plaza', faccionId, pasa, nivel, tenue, aqui: id === dentro,
      avisos: [...(pasa.abandonada ? ['ruinas'] : []), ...(apuro && capas.has('levantamientos') ? [apuro] : []), ...(mia?.comida && mia.comida.estado !== 'bien' && capas.has('comida') ? ['hambre'] : []), ...(capas.has('otros') && p.aedasAvistados?.some((a) => a.enAsentamientoId === id) ? ['aedas'] : [])],
      ...(mia?.ordenPublico && r && capas.has('orden') ? { orden: colorDe(tramoDe(mia.ordenPublico.efectivo, r)) } : {}),
    };
  };
  const l = [
    ...(p.asentamientosAvistados ?? []).map((a) => plaza(a.id, a.posicion, a.nombre, a.faccionId, a.nivel, false, a)),
    ...(p.asentamientosConocidos ?? []).map((c) => plaza(c.asentamientoId, c.posicion, c.nombre, c.faccionId, c.nivel, true)),
  ], ya = new Set(l.map((x) => x.sel.id));
  return [...l, ...(p.asentamientos ?? []).filter((a) => !ya.has(a.id)).map((a) => plaza(a.id, a.posicion, a.nombre, a.faccionId, a.nivel, false, a))];
}

const heroes = (n: number): string => `${n} ${n === 1 ? 'héroe' : 'héroes'}`;
const RECURSO_DE: Record<string, string> = { cantera: 'piedra', mina: 'hierro', minaCobre: 'cobre', minaEstano: 'estano', minaHierro: 'hierro' };

/** Lo demás que hay en el mundo, con las capas puestas. */
export function cosasDelMapa(p: ProyeccionJugador, capas: ReadonlySet<string>): Cosa[] {
  const out: Cosa[] = [], color = colorEnElMapa(p, capas.has('relaciones')), nombre = (f: string | undefined): string => [...p.facciones, ...(p.directorioFacciones ?? [])].find((x) => x.id === f)?.nombre ?? 'nadie';
  const plazas = [...(p.asentamientosAvistados ?? []), ...(p.asentamientos ?? []), ...(p.plazasPropias ?? [])], deLaMadre = (id: string): string => color(plazas.find((a) => a.id === id)?.faccionId);

  if (capas.has('pueblos')) for (const x of p.pueblos ?? []) {
    const ocupado = x.incidente?.tipo === 'ocupacion', saqueado = !x.incidente && saqueadoAun(p, x), da = x.tipo === 'aldeaAgricola' ? (esCultivo(x.cultivo) ? NOMBRE_DE_CULTIVO[x.cultivo].nombre : 'Aldea') : RECURSO_NOMBRE[RECURSO_DE[x.tipo] ?? ''];
    out.push({ sel: { tipo: 'puebloMapa', id: x.id }, donde: x.posicion, dibujo: dibujoDePueblo(x), color: ocupado || saqueado ? APAGADO : deLaMadre(x.madreId), parte: x.cultivo === 'ganado' ? 0.42 : 0.74, menuda: true,
      ...(x.incidente ? { tono: 'mal', texto: ocupado ? 'Ocupada' : 'Resistencia', deLejos: ocupado ? 'Ocupada' : 'Resistencia', tenue: ocupado } : saqueado ? { tono: 'mal', texto: palabraDeSaqueo(x), deLejos: palabraDeSaqueo(x) } : { texto: x.nombre || da }) });
  }
  if (capas.has('avanzadas')) for (const x of p.avanzadas ?? []) out.push({ sel: { tipo: 'avanzadaMapa', id: x.id }, donde: x.posicion, dibujo: x.enRuinas ? 'ruinas' : dibujoDeAvanzada(x.etapa), color: deLaMadre(x.madreId), parte: 0.92, texto: x.enRuinas ? 'En ruinas' : nombreDeEtapa(x.etapa),
    ...(x.incidente?.tipo === 'ocupacion' ? { tono: 'mal', texto: 'Ocupada', deLejos: 'Ocupada', color: APAGADO } : {}) });
  for (const o of p.obrasDeMapa ?? []) if (o.tipo !== 'mejoraAldea' && capas.has(['pueblo', 'aldea'].includes(o.tipo) ? 'pueblos' : 'avanzadas')) out.push({ sel: { tipo: 'obraMapa', id: o.id }, donde: o.posicion, dibujo: 'o-obra', color: deLaMadre(o.madreId), parte: 0.84, menuda: true, texto: o.terminaEn === undefined ? 'Obra parada' : `Obra, ${cuentaAtras(o.terminaEn)}` });
  if (capas.has('otros')) {
    for (const c of p.campamentosMercenarios ?? []) out.push({ sel: { tipo: 'mercenarios', id: c.id }, donde: c.posicion, dibujo: 'mercenarios', color: SIN_FACCION, parte: 0.84, texto: 'Mercenarios' });
    for (const a of p.alijos ?? []) out.push({ sel: { tipo: 'alijo', id: a.id }, donde: a.posicion, dibujo: 'alijo', color: SIN_FACCION, parte: 0.84, texto: 'Alijo' });
    for (const a of p.aedasAvistados ?? []) if (!a.enAsentamientoId) out.push({ sel: { tipo: 'aeda', id: a.id }, donde: a.posicion, dibujo: 'aedas', color: SIN_FACCION, parte: 0.8, texto: 'Aeda' });
  }
  if (capas.has('bandidos')) for (const c of bandidosEnElMapa(p)) out.push({ sel: { tipo: 'campamento', id: c.id }, donde: c.posicion, dibujo: `bandidos${dibujoDeBandidos(c.nivel)}`, color: SIN_FACCION, parte: 0.84 + c.nivel * 0.06, tono: 'mal', texto: `Bandidos ${ROMANO[c.nivel] ?? c.nivel}`, deLejos: ROMANO[c.nivel] ?? `${c.nivel}` });

  const adjuntas = new Set([...p.ejercitos, ...(p.ejercitosAvistados ?? [])].flatMap((e) => [...(e.caravanasAdjuntasIds ?? []), ...(e.caravanaFundacionId ? [e.caravanaFundacionId] : [])]));
  for (const c of p.caravanas ?? []) {
    if (adjuntas.has(c.id) || !caravanaEnElMapa(c) || !capas.has(c.tipo === 'acarreo' ? 'acarreo' : 'caravanas')) continue;
    out.push({ sel: { tipo: 'caravana', id: c.id }, donde: c.posicionActual, dibujo: c.escoltaIds?.length || c.escoltaMercenarios?.length ? 'caravanaEscolta' : 'caravana', color: color(p.faccionId), parte: c.tipo === 'acarreo' ? 0.6 : 0.8, gira: (c.ruta?.find((q) => Math.abs(q.x - c.posicionActual.x) > 0.5)?.x ?? Infinity) < c.posicionActual.x });
  }
  if (capas.has('caravanas')) for (const c of p.caravanasAvistadas ?? []) if (!adjuntas.has(c.id)) out.push({ sel: { tipo: 'caravanaAjena', id: c.id }, donde: c.posicionActual, dibujo: c.escoltada ? 'caravanaEscolta' : 'caravana', color: color(c.faccionId), parte: 0.8 });

  const mia = miColumna(p), u = p.heroe.ubicacion, enPlaza = u.tipo === 'asentamiento' ? u.asentamientoId : '';
  for (const e of p.ejercitos) {
    // dentro de una plaza lo dice ella (`aqui`); dentro de otro sitio, a su lado
    const dentro = e === mia && Boolean(e.dentroDe) && e.dentroDe !== enPlaza;
    if ((e.dentroDe && !dentro) || e.enBatalla || (e !== mia && !capas.has('ejercitos'))) continue;
    const va = e.estado !== 'estacionado' && (e.ruta?.length ?? 0) > 1 ? { va: e.ruta!.at(-1)! } : {};
    if (e === mia) { out.push({ donde: e.posicionActual, dibujo: 'tu', color: color(p.faccionId), parte: 1.05, tono: 'tu', texto: 'Tú', deLejos: 'Tú', ...va, ...(dentro ? { donde: { x: e.posicionActual.x - 1, y: e.posicionActual.y }, junto: e.posicionActual } : {}) }); continue; }
    const lider = p.heroesVisibles?.find((h) => h.heroeId === (e.liderId ?? e.participantes[0]?.heroeId))?.displayName, n = e.participantes.length;
    out.push({ sel: { tipo: e.formacion ? 'formacion' : 'ejercito', id: e.id }, donde: e.posicionActual, dibujo: e.tipo === 'ejercito' || e.formacion ? 'ejercito' : 'columna', color: color(e.faccionId ?? p.faccionId), parte: 0.95, tono: 'suyo', texto: e.formacion ? `Formación, ${heroes(n)}` : lider ?? heroes(n), deLejos: heroes(n), ...va });
  }
  for (const e of p.ejercitosAvistados ?? []) {
    if (!capas.has(esAmiga(p, e.faccionId) ? 'ejercitos' : 'enemigos')) continue;
    const grupo = e.tipo === 'ejercito' || e.enFormacion ? 'ejercito' : 'columna';
    out.push({ sel: { tipo: e.enFormacion ? 'formacion' : 'ejercitoAjeno', id: e.id }, donde: e.posicionActual, dibujo: relacionCon(p, e.faccionId) === 'guerra' ? `${grupo}En` : grupo, color: color(e.faccionId), parte: 0.95, tono: 'suyo', texto: `${nombre(e.faccionId)}, ${heroes(e.participantes)}`, deLejos: heroes(e.participantes) });
  }
  if (capas.has('encargos')) {
    const papeles = new Map<string, { b: Blanco; n: number; mio: boolean }>();
    for (const { d, e } of encargosDelMapa(p)) {
      const b = blancoDelEncargo(p, d, e.objetivo), ya = papeles.get(b.id);
      if (b.donde) papeles.set(b.id, { b, n: (ya?.n ?? 0) + 1, mio: Boolean(ya?.mio || laTuya(p, e)) });
    }
    for (const { b, n, mio } of papeles.values()) out.push({ sel: b.sel, donde: b.donde!, dibujo: mio ? 'encargoMio' : 'encargo', color: SIN_FACCION, parte: 0.8, prendido: true, ...(n > 1 ? { texto: String(n), deLejos: String(n) } : {}) });
  }
  if (capas.has('batallas')) {
    for (const c of p.cercos ?? []) out.push({ sel: { tipo: 'cerco', id: c.id }, donde: sitioDeCerco(p, c), junto: plazas.find((a) => a.id === c.asentamientoId)?.posicion, dibujo: 'cerco', color: color(c.atacanteId), parte: 0.8, tono: 'mal', texto: c.cita ? `Asalto: ${cuandoCorto(c.cita.en)}` : 'Cerco', deLejos: 'Cerco' });
    for (const b of p.batallas ?? []) {
      const texto = `${b.contexto.tipo === 'campamento_bandidos' ? 'Batalla' : nombreDeBatalla(b)}${b.estado === 'convocando' && b.convocatoriaHasta !== undefined ? `, ${cuentaAtras(b.convocatoriaHasta)}` : ''}`;
      out.push({ sel: { tipo: 'batalla', id: b.battleId }, donde: b.punto, dibujo: 'batalla', color: SIN_FACCION, parte: 1.1, encima: plazas.some((a) => Math.hypot(a.posicion.x - b.punto.x, a.posicion.y - b.punto.y) < 2), tono: 'mal', texto, deLejos: texto });
    }
  }
  return out;
}
