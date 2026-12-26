// Las marcas del mundo (maqueta aprobada por Víctor): un medallón con el dibujo de cada cosa y una placa con su nombre. El aro dice qué es para ti: un sol amarillo, tú; azul,
// los tuyos y tus aliados; de púas rojas, un enemigo; de bronce, los demás. Aquí, qué marca lleva cada cosa; las pinta `etiquetas.ts`.
import type { ProyeccionJugador } from '../apiCliente';
import { ciudadDeNivel, dibujoDeNodo } from '../dibujos/dibujos';
import { nombreDeAeda } from '../mundo/aedas';
import { sitioDeCerco } from '../mundo/cercos';
import { relacionCon, type Relacion } from '../mundo/relacion';
import { APAGADO, RECURSO_NOMBRE, faccionColor } from '../paletas';
import { svgSigilo } from '../sigilo/sigilo';
import { arrasadaAun, cuandoCorto, reconquistaHasta } from '../ui/cercoReglas';
import { bandidosDeLaGuia } from '../ui/capitulos';
import { tropaDe } from '../ui/ejercitos';
import { palabraDeSaqueo, saqueadoAun } from '../ui/pueblos';
import type { CaravanaEnVista, ColumnaEnVista, FundacionEnVista, MiradaEnVista } from './estado';

type Punto = { x: number; y: number };
export type Trato = 'tu' | 'tuyo' | 'enemigo' | 'neutral' | 'si' | 'no';

export interface EtiquetaEnVista {
  id: string;
  posicion: Punto;
  tipo: 'plaza' | 'pueblo' | 'avanzada' | 'mirada' | 'nodo' | 'campamento' | 'batalla' | 'alijo' | 'columna' | 'ejercito' | 'caravana' | 'aeda' | 'fundar' | 'arbol' | 'trigo' | 'veto';
  /** El dibujo del medallón (`dibujos.ts`); sin él, solo la placa. */
  dibujo?: string;
  trato: Trato;
  texto: string;
  subtexto?: string;
  /** El color de su Facción, para el dibujo, y su escudo (SVG). */
  color?: string;
  sigilo?: string;
  /** Dibujos pequeños junto al subtexto. */
  hay?: string[];
  /** Lo que solo se recuerda, y los yacimientos que quedarían fuera de la plaza. */
  tenue?: boolean;
  elegida?: boolean;
  /** A donde manda la guía de quien llega: con una flecha encima. */
  guia?: boolean;
}

const ANCHO_ESCUDO = 22;
/** El SVG de un sigilo, guardado: las marcas se rehacen en cada fotograma mientras algo anda. */
const escudos = new WeakMap<object, string>();
const SIN_SIGILO = {};
function escudo(sigilo: Parameters<typeof svgSigilo>[0]): string {
  const clave = (sigilo ?? SIN_SIGILO) as object;
  let svg = escudos.get(clave);
  if (svg === undefined) escudos.set(clave, (svg = svgSigilo(sigilo, ANCHO_ESCUDO)));
  return svg;
}

const TRATO: Record<Relacion, Trato> = { tuya: 'tuyo', aliada: 'tuyo', vasallaje: 'tuyo', guerra: 'enemigo', neutral: 'neutral', sinFaccion: 'neutral' };
const DICHO: Partial<Record<Relacion, string>> = { aliada: 'aliada', vasallaje: 'vasallaje', guerra: 'en guerra' };
const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V'];
const ETAPA = ['Avanzada', 'Atalaya', 'Fuerte', 'Ciudadela'];
const junta = (...partes: (string | false | undefined)[]): string => partes.filter(Boolean).join(', ');
const heroes = (n: number): string => `${n} ${n === 1 ? 'héroe' : 'héroes'}`;

export function etiquetasDesdeProyeccion(p: ProyeccionJugador, columnas: readonly ColumnaEnVista[], miradas: readonly MiradaEnVista[], caravanas: readonly CaravanaEnVista[] = []): EtiquetaEnVista[] {
  const out: EtiquetaEnVista[] = [];
  const fichaDe = (f: string) => p.facciones.find((x) => x.id === f) ?? p.directorioFacciones?.find((x) => x.id === f);
  const de = (f: string | null | undefined): { faccion: string; relacion: Relacion; trato: Trato; color?: string; sigilo?: string } => {
    const relacion = relacionCon(p, f ?? undefined), ficha = f ? fichaDe(f) : undefined;
    return { faccion: ficha?.nombre ?? 'Sin Facción', relacion, trato: TRATO[relacion], ...(f ? { color: faccionColor(f, p.facciones), sigilo: escudo(ficha?.sigilo) } : {}) };
  };

  // Un Aeda parado en una plaza y la Armería activa salen en la marca de la plaza: ahí se le oye, y ahí se compra y se forja.
  const conAeda = new Set((p.aedasAvistados ?? []).map((a) => a.enAsentamientoId).filter(Boolean));
  const plaza = (id: string, posicion: Punto, nombre: string, faccionId: string, nivel: number, arrasada = false): EtiquetaEnVista => {
    const { faccion, relacion, ...suyo } = de(faccionId);
    return { id: `plaza:${id}`, posicion, tipo: 'plaza', dibujo: ciudadDeNivel(nivel, arrasada), ...suyo, texto: nombre, subtexto: junta(`Nivel ${nivel}`, relacion !== 'tuya' && faccion) };
  };
  const cercadas = new Set((p.cercos ?? []).map((c) => c.asentamientoId));
  for (const a of p.asentamientosAvistados ?? []) {
    const cercada = cercadas.has(a.id), arrasada = arrasadaAun(p, a) !== undefined, hay = [...(cercada ? ['cerco'] : []), ...(a.armeriaActiva ? ['armeria'] : []), ...(conAeda.has(a.id) ? ['aedaCanta'] : [])];
    const pasa = a.tomada ? 'Tomada por los rebeldes' : a.levantamiento ? 'Levantamiento convocado' : '', cerco = cercada ? 'Cercada' : arrasada ? 'Arrasada' : a.abandonada ? 'Abandonada' : reconquistaHasta(p, a) !== undefined ? 'Era vuestra' : '';
    out.push({ ...plaza(a.id, a.posicion, a.nombre || a.id, a.faccionId, a.nivel, arrasada), ...(hay.length ? { hay } : {}), ...(cerco ? { subtexto: cerco } : {}), ...(a.abandonada ? { color: APAGADO } : {}), ...(pasa ? { subtexto: pasa, trato: 'enemigo' as const } : {}) });
  }
  for (const c of p.asentamientosConocidos ?? []) out.push({ ...plaza(c.asentamientoId, c.posicion, c.nombre || c.asentamientoId, c.faccionId, c.nivel), tenue: true });

  // Los pueblos con nombre; sin él, basta su maqueta.
  const madre = (id: string) => de([...(p.asentamientos ?? []), ...(p.asentamientosAvistados ?? [])].find((a) => a.id === id)?.faccionId);
  for (const x of p.pueblos ?? []) if (x.nombre) {
    const { faccion: _f, relacion: _r, sigilo: _s, ...suyo } = madre(x.madreId);
    out.push({ id: `pueblo:${x.id}`, posicion: x.posicion, tipo: 'pueblo', dibujo: x.tipo === 'aldeaAgricola' ? 'o-aldea' : 'o-pueblo', ...suyo, texto: x.nombre, ...(saqueadoAun(p, x) ? { subtexto: palabraDeSaqueo(x), color: APAGADO } : {}) });
  }
  for (const x of p.avanzadas ?? []) {
    const { faccion, relacion, ...suya } = madre(x.madreId);
    out.push({ id: `avanzada:${x.id}`, posicion: x.posicion, tipo: 'avanzada', dibujo: x.etapa >= 3 ? 'ciudadela' : 'o-avanzada', ...suya, texto: ETAPA[x.etapa] ?? ETAPA[0]!, subtexto: x.enRuinas ? 'En ruinas' : relacion === 'tuya' ? 'Tuya' : faccion });
  }

  for (const c of p.campamentosMercenarios ?? []) out.push({ id: `mercenarios:${c.id}`, posicion: c.posicion, tipo: 'campamento', dibujo: 'mercenarios', trato: 'neutral', texto: 'Mercenarios', subtexto: 'Se contratan tropas' });
  for (const c of p.cercos ?? []) {
    const { faccion, relacion: _r, ...suyo } = de(c.atacanteId);
    out.push({ id: `cerco:${c.id}`, posicion: sitioDeCerco(p, c), tipo: 'campamento', dibujo: 'cerco', ...suyo, texto: c.atacanteId === p.faccionId ? 'Vuestro cerco' : `Cerco de ${faccion}`, subtexto: c.cita ? `Asalto: ${cuandoCorto(c.cita.en)}` : 'Espera turno' });
  }
  // un campamento de bandidos asaltado se ve como su batalla (`bandidosEnElMapa`), y la marca lo cuenta
  const asaltados = new Map((p.batallas ?? []).filter((b) => b.bloqueoCampamentoId).map((b) => [b.bloqueoCampamentoId, b]));
  const guiados = bandidosDeLaGuia(p);
  for (const c of p.campamentosBandidos ?? []) {
    const lucha = asaltados.get(c.id)?.bandos?.atacante;
    out.push({ id: `bandidos:${c.id}`, posicion: c.posicion, tipo: 'campamento', dibujo: `bandidos${Math.max(1, Math.min(3, c.nivel))}`, trato: 'enemigo', texto: `Bandidos ${ROMANO[c.nivel] ?? c.nivel}`, ...(c.id === guiados ? { guia: true } : {}), ...(lucha ? { subtexto: `En combate, ${lucha.heroes} de ${lucha.capacidadMaxima}` } : {}) });
  }
  const conMarca = new Set((p.campamentosBandidos ?? []).map((c) => c.id));
  for (const b of p.batallas ?? []) if (!conMarca.has(b.bloqueoCampamentoId ?? '')) out.push({ id: `batalla:${b.battleId}`, posicion: b.punto, tipo: 'batalla', dibujo: 'batalla', trato: b.ladoPropio ? 'tuyo' : 'neutral', texto: 'Batalla', subtexto: b.ladoPropio ? 'Combates en ella' : b.estado === 'convocando' ? 'Va a empezar' : 'En curso' });
  for (const a of p.alijos ?? []) out.push({ id: `alijo:${a.id}`, posicion: a.posicion, tipo: 'alijo', dibujo: 'alijo', trato: 'neutral', texto: 'Alijo' });
  for (const m of miradas) out.push({ id: `mirada:${m.id}`, posicion: m.centro, tipo: 'mirada', dibujo: 'ojo', trato: 'neutral', texto: `${m.minutos} min`, subtexto: m.abierta ? 'Te la enseñan' : 'Aún no se puede volver a mirar', tenue: !m.abierta });

  for (const c of columnas) {
    if (!c.faccionId && !c.heroe) continue;
    const { faccion, relacion, ...suya } = de(c.faccionId), base = { id: `columna:${c.id}`, posicion: c.posicion, tipo: c.tropa.ejercito ? 'ejercito' as const : 'columna' as const, dibujo: c.formacion || c.tropa.ejercito ? 'ejercito' : 'columna' };
    if (c.mia) {
      const e = p.ejercitos.find((x) => x.id === c.id), soldados = e?.participantes.reduce((t, x) => t + (tropaDe(p, e, x.heroeId) ?? []).reduce((u, s) => u + s.cantidad, 0), 0) ?? 0;
      const tierra = p.territorioPorEjercito?.[c.id], ajena = tierra !== undefined && tierra !== p.faccionId ? `en tierra de ${fichaDe(tierra)?.nombre ?? 'otra Facción'}` : '';
      const va = (p.heroe.viveres ?? 1) < 1 ? 'Sin víveres' : soldados ? `${soldados} soldados` : 'Sin tropa';
      out.push({ ...base, dibujo: 'casco', trato: 'tu', color: suya.color, texto: 'Tú', subtexto: junta(va, ajena) });
    } else if (c.tropa.ejercito || c.formacion) out.push({ ...base, ...suya, texto: c.formacion ? 'Formación' : relacion === 'tuya' && c.heroe ? `Ejército de ${c.heroe}` : `Ejército de ${faccion}`, subtexto: junta(c.formacion && relacion !== 'tuya' && faccion, heroes(c.jinetes.length), DICHO[relacion]) });
    else out.push({ ...base, ...suya, texto: c.heroe ?? faccion, subtexto: junta(c.heroe !== undefined && faccion, DICHO[relacion]) });
  }
  for (const a of p.aedasAvistados ?? []) if (!a.enAsentamientoId) out.push({ id: `aeda:${a.id}`, posicion: a.posicion, tipo: 'aeda', dibujo: 'aedaCanta', trato: 'neutral', texto: nombreDeAeda(a.id), subtexto: 'Aeda, de camino' });
  for (const c of caravanas) {
    if (!c.faccionId) continue;
    const { faccion, relacion, ...suya } = de(c.faccionId), mia = (p.caravanas ?? []).find((x) => x.id === c.id);
    const base = { id: `caravana:${c.id}`, posicion: c.posicion, tipo: 'caravana' as const, dibujo: c.escolta ? 'caravanaEscolta' : 'caravana', ...suya };
    out.push(mia ? { ...base, trato: 'tuyo', texto: c.fundacion ? 'Caravana de Fundación' : mia.nombre ?? 'Tu caravana', subtexto: 'Tuya' } : { ...base, texto: `Caravana de ${faccion}`, subtexto: relacion === 'guerra' ? 'En guerra' : relacion === 'neutral' ? 'Sin guerra' : relacion === 'tuya' ? 'De los tuyos' : relacion === 'sinFaccion' ? '' : 'Aliada' });
  }
  return out;
}

const VETO = { campamento: 'Mercenarios', plaza: 'Otra plaza', ajeno: 'De otra Facción', ruinas: 'Ruinas' };
/** Las marcas de la vista previa de fundar: si aquí se puede (sobre tu columna), cada parcela de bosque, la mejor tierra de trigo y los círculos donde no se funda. */
export function etiquetasDeFundar(f: FundacionEnVista): EtiquetaEnVista[] {
  const out: EtiquetaEnVista[] = [{ id: 'fundar:aqui', posicion: f.centro, tipo: 'fundar', dibujo: 'ciudad1', trato: f.valido ? 'si' : 'no', texto: f.valido ? 'Aquí sí' : 'Aquí no' }];
  f.parcelas.forEach((q, i) => out.push({ id: `arbol:${i}`, posicion: q.centro, tipo: 'arbol', dibujo: 'arbol', trato: q.estado === 'libre' ? 'si' : 'no', texto: '' }));
  const trigal = f.sitios?.validos.reduce<{ x: number; y: number; f: number } | null>((m, q) => (!m || q.f > m.f ? q : m), null);
  if (trigal) out.push({ id: 'trigo:0', posicion: trigal, tipo: 'trigo', dibujo: 'r-trigo', trato: 'si', texto: 'Tierra de trigo' });
  f.prohibidos.forEach((x, i) => {
    // en el borde del círculo que mira hacia tu columna, un poco hacia dentro
    const d = Math.hypot(f.centro.x - x.centro.x, f.centro.y - x.centro.y) || 1, r = Math.min(d, x.radio) - 2;
    out.push({ id: `veto:${i}`, posicion: { x: x.centro.x + ((f.centro.x - x.centro.x) / d) * r, y: x.centro.y + ((f.centro.y - x.centro.y) / d) * r }, tipo: 'veto', trato: 'no', texto: `${VETO[x.de]}: aquí no se funda` });
  });
  return out;
}

/** Un yacimiento; fundando, `dentro` dice si quedaría en la zona de la plaza. */
export const etiquetaDeNodo = (n: { id: string; posicion: Punto; tipo: string; rareza?: string }, dentro?: boolean): EtiquetaEnVista =>
  ({ id: `nodo:${n.id}`, posicion: n.posicion, tipo: 'nodo', dibujo: dibujoDeNodo(n.tipo), trato: dentro ? 'tu' : 'neutral', texto: RECURSO_NOMBRE[n.tipo] ?? n.tipo, ...(dentro === undefined ? {} : { subtexto: `Yacimiento ${n.rareza === 'comun' ? 'común' : n.rareza ?? ''}`.trim(), tenue: !dentro }) });
