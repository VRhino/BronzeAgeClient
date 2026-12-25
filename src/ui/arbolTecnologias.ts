// El árbol de tecnologías de la pestaña Tecnología de Facción (Víctor, 2026-11-06; prototipo del hilo del árbol de tropas,
// https://claude.ai/artifact/Wqbw16kT56pyN1ziBgDJ2M). Reglas suyas:
//   - Carriles por tema (filas) × Eras (columnas). Las líneas solo unen tecnologías del mismo carril; lo que viene de otro lo dice la carta («Pide X»)
//     y el camino entero se dibuja al pasar el ratón. «Ver todas las conexiones» las enseña todas.
//   - Líneas rectas con ángulos rectos y nodos con aire entre ellos.
//   - Las dependencias ocultas de los logros (lo que cuenta el contador pide antes otra tecnología) se pintan como directas, punteadas.
//   - Lo que el canon dice que abren tres tecnologías y el motor no aplica va marcado «canon, sin efecto aún».
//   - Los iconos del cliente (recursos, edificios y tropas).
//   - El árbol se descubre por Eras: solo se ve la Era I hasta que la Facción adopta el 30 % de sus tecnologías (con las de arranque, hacia arriba);
//     entonces aparece la siguiente, bloqueada mientras no empiece en el mundo. Lo oculto no se nombra en ningún sitio. Regla de pantalla: el motor
//     no cambia.
// Todo sale del balance que ya carga el cliente (TECNOLOGIAS, ERAS, TARIFA_ADOPCION, TROPAS_RECLUTABLES, EDIFICIO_CATALOGO) y del estado de la
// Facción (`p.tecnologia`). Los contadores de los logros en curso llegan en la forma pública de `HEROE` desde el motor aa70ece6: la barra del tooltip es «x / umbral».
import { bloqueDeDatos, catalogoDeTecnologia, type ParteLogro, tropasReclutables, type CatalogoTecnologia, type NivelDeEdificio, type ProyeccionJugador, type TropaReclutable } from '../apiCliente';
import type { CondicionHito } from '../tiposDominio';
import { NOMBRE_TEC_EN_PANTALLA } from '../nombresEnPantalla';
import { catalogoDeObjetos } from './clasesHeroe';

type Tec = CatalogoTecnologia['TECNOLOGIAS'][string];

// ── Datos ────────────────────────────────────────────────────────────────────

interface EdificioDelArbol {
  construir: { plaza: number; tec?: string };
  niveles: Record<string, { plaza?: number; edificio?: string; edificioNivel?: number; tec?: string }>;
}
interface RecetaDelArbol { edificio: string; nivel: number; tec?: string; consume: Record<string, number> }
export interface DatosArbol {
  tec: Record<string, Tec>;
  eras: Record<string, { orden: number; nombre: string; plazoSemanas: number; minimoSemanas?: number }>;
  tarifa: Record<string, Record<string, number>>;
  tropas: TropaReclutable[];
  edificios: Record<string, EdificioDelArbol>;
  recetas: Record<string, RecetaDelArbol>;
}
type EntradaCatalogo = { requisitoNivelAsentamientoConstruccion?: number; requiereTecnologia?: string; niveles?: Record<string, NivelDeEdificio> };

/** Los edificios (requisitos de construir y de cada nivel) y las recetas (cada producto, en el primer edificio y nivel que lo hace) del catálogo. */
export function datosDesdeCatalogo(cat: Pick<CatalogoTecnologia, 'TECNOLOGIAS' | 'ERAS' | 'TARIFA_ADOPCION'>, tropas: TropaReclutable[], catalogo: Record<string, EntradaCatalogo>): DatosArbol {
  const edificios: Record<string, EdificioDelArbol> = {};
  const recetas: Record<string, RecetaDelArbol> = {};
  for (const [tipo, v] of Object.entries(catalogo)) {
    const niveles: EdificioDelArbol['niveles'] = {};
    for (const [n, l] of Object.entries(v.niveles ?? {})) niveles[n] = { plaza: l.requisitoNivelAsentamiento, edificio: l.requiereEdificio, edificioNivel: l.requiereEdificioNivel, tec: l.requiereTecnologia };
    edificios[tipo] = { construir: { plaza: v.requisitoNivelAsentamientoConstruccion ?? 1, tec: v.requiereTecnologia }, niveles };
    if (tipo === 'granFundicion') continue;
    for (const [n, l] of Object.entries(v.niveles ?? {}).sort(([a], [b]) => Number(a) - Number(b))) {
      for (const r of l.recetas ?? []) if (!recetas[r.produce]) recetas[r.produce] = { edificio: tipo, nivel: Number(n), tec: r.requiereTecnologia, consume: r.consumePorUnidad };
    }
  }
  const tec = { ...cat.TECNOLOGIAS };
  for (const [id, nombre] of Object.entries(NOMBRE_TEC_EN_PANTALLA)) if (tec[id]) tec[id] = { ...tec[id]!, nombre };
  return { tec, eras: cat.ERAS, tarifa: cat.TARIFA_ADOPCION, tropas, edificios, recetas };
}

let datosCache: { claves: unknown[]; d: DatosArbol } | null = null;
/** Los datos del árbol, o `null` mientras no llegue el balance. */
export function datosDelArbol(alCargar?: () => void): DatosArbol | null {
  const cat = catalogoDeTecnologia(alCargar), tropas = tropasReclutables(alCargar), catalogo = bloqueDeDatos<Record<string, EntradaCatalogo>>('EDIFICIO_CATALOGO', alCargar);
  if (!cat || !tropas || !catalogo) return null;
  const claves = [cat, tropas, catalogo];
  if (!datosCache || datosCache.claves.some((c, i) => c !== claves[i])) datosCache = { claves, d: datosDesdeCatalogo(cat, tropas, catalogo) };
  return datosCache.d;
}

// ── Tablas del cliente ───────────────────────────────────────────────────────

/** De dónde salen las materias primas fuera de las recetas (pueblos y aldeas desde el 2026-11-01). */
export const BRUTO: Record<string, { donde: string; tec?: string }> = {
  madera: { donde: 'Leñera' }, piedra: { donde: 'un pueblo de cantera' }, cobre: { donde: 'un pueblo de mina de cobre' },
  estano: { donde: 'un pueblo de mina de estaño' }, hierro: { donde: 'un pueblo de mina de hierro', tec: 'forja_hierro_temprana' },
  piel: { donde: 'el rebaño de una aldea ganadera' }, trigo: { donde: 'Granja' }, oro: { donde: 'impuestos y pueblo de mina de oro' },
};
/** El hito «edificio» de estos tipos se cumple con un pueblo o una aldea (Tecnologia_Aedas §3). */
// el Corral, desde el motor 3d05872, solo con una aldea ganadera (la de trigo ya no tiene corrales)
export const HITO_PUEBLO: Record<string, string> = { corral: 'una aldea ganadera activa', cantera: 'un pueblo de cantera activo', minaHierro: 'un pueblo de mina de hierro activo' };
/** El texto de cada contador de logro. */
const CONTADOR: Record<string, string> = {
  'extraido.cobre': 'cobre extraído', 'extraido.estano': 'estaño extraído', 'extraido.piedra': 'piedra extraída', 'extraido.hierro': 'hierro extraído',
  'fabricado.equipoBronce': 'piezas de equipo de bronce fabricadas', 'fabricado.armaduraBronce': 'armaduras de bronce fabricadas',
  'batallas.libradas': 'batallas libradas', 'batallas.conHoplitas': 'batallas con hoplitas ciudadanos', 'batallas.campoAbierto': 'batallas en campo abierto',
  'asedios.resistidosEnCombate': 'asedios resistidos combatiendo', 'asedios.resistidosConResidentes': 'asedios resistidos con residentes en persona',
  'asedios.contraMurallaCompleta': 'asedios contra muralla completa', 'conquistas.conMurallaCompleta': 'conquistas de plaza con muralla completa',
  'caravanas.destruidasOCapturadas': 'caravanas destruidas o capturadas', 'bandidos.campamentosDestruidos': 'campamentos de bandidos destruidos',
  'animales.comprados': 'animales comprados a caravanas', 'reclutados.escuadrones': 'escuadras nuevas reclutadas',
  'reclutados.caballeria': 'jinetes reclutados (cada carro cuenta 5)', 'reclutados.arqueros': 'arqueros reclutados',
  'reclutados.escaramuzadores_jabalina': 'escaramuzadores con jabalina reclutados', 'reclutados.arqueros_compuesto': 'arqueros con arco compuesto reclutados',
  'reclutados.jinetes_asirios': 'jinetes asirios reclutados', 'plazasEnNivel.2': 'plazas a la vez en nivel 2 o más (récord)', 'plazasEnNivel.3': 'plazas a la vez en nivel 3 o más (récord)',
  // los doce de las Eras IV y V (motor c82d6ed, Tecnologia_Aedas §7.2)
  'fabricado.armaHierroCalidad': 'armas de hierro de calidad fabricadas', 'caminos.compartidos': 'el primer camino compartido abierto',
  'escuadras.veteranas': 'escuadras que llegan al nivel 5', 'batallas.conTresHeroes': 'batallas con tres héroes o más en un bando',
  'batallas.ganadasEnInferioridad': 'batallas ganadas en inferioridad', 'escuadras.eliteDestruidas': 'escuadras de élite destruidas',
  'batallas.campoAbiertoConCaballeria': 'batallas ganadas en campo abierto con caballería', 'batallas.campoAbiertoConCaballeriaElite': 'batallas ganadas en campo abierto con caballería de élite',
  'batallas.armasCombinadas': 'batallas con armas combinadas', 'batallas.contraCoalicion': 'batallas ganadas por una sola Facción contra una coalición',
  'batallas.conRey': 'batallas en las que combate un Rey', 'persecuciones.deCaballeria': 'ataques de columnas con caballería',
};
/** El texto de un contador de logro («caravanas destruidas o capturadas»), o el id legible. */
export const mayuscula = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1);
export const textoContador = (c: string): string => CONTADOR[c] ?? c.replace(/[._]/g, ' ');
/** Lo que el canon (Doc 6.6, 5.2 y 5.3) dice que abren y el motor aún no aplica. */
export const CANON_CORTO: Record<string, string> = { carpinteria_militar: 'Escalas y defensas', trabajos_asedio: 'Equipo de asedio' };
/** Las tecnologías que cambian una cifra o abren algo que no es contenido (Tecnologia_Aedas §4.1, 2026-11-12), en corto para la carta. */
export const EFECTO_CORTO: Record<string, string> = { disciplina_formacion: 'Formaciones cerradas', ejercito_permanente: '+10 % experiencia de escuadra', logistica_campana: 'Víveres ×1,5' };
/** Las piezas de metal del héroe que abre una tecnología (`OBJETOS.metales`): «de acero». */
export function metalDe(id: string): string | null {
  const metales = catalogoDeObjetos()?.metales;
  const m = metales ? Object.entries(metales).find(([, tec]) => tec === id)?.[0] : undefined;
  return m ? m.replace(/_/g, ' ') : null;
}
/** Carriles por tema, con el icono del edificio que manda en cada uno. Una tecnología nueva sin carril cae en «Otras». */
const CARRILES_BASE = [
  { id: 'gobierno', nombre: 'Gobierno y obras', icono: 'salaConsejo', tecs: ['canteria', 'instituciones_civicas', 'cuerpo_oficiales', 'logistica_campana'] },
  { id: 'infanteria', nombre: 'Infantería', icono: 'barracon', tecs: ['leva_comunal', 'escudos_ligeros', 'armamento_palacial', 'disciplina_formacion', 'panoplia_bronce', 'ciudadania_militar', 'falange_hoplita', 'ejercito_permanente', 'infanteria_profesional', 'reforma_macedonica', 'falange_sarisa', 'cuerpo_hipaspistas'] },
  { id: 'metal', nombre: 'Metalurgia', icono: 'fundicion', tecs: ['metalurgia_cobre', 'aleacion_bronce', 'bronce_calidad_militar', 'forja_hierro_temprana', 'bronce_laminado', 'forja_hierro_estandarizada', 'acero_templado'] },
  { id: 'proyectiles', nombre: 'Proyectiles', icono: 'galeriaDeTiro', tecs: ['hostigamiento_tribal', 'arqueria_palacial', 'arco_compuesto', 'pantalla_escaramuzadores', 'arqueria_especializada', 'hostigadores_profesionales'] },
  { id: 'caballeria', nombre: 'Caballería', icono: 'caballerizas', tecs: ['cria_caballar', 'carros_guerra', 'equitacion_militar', 'caballeria_organizada', 'carga_caballeria', 'formacion_cuna', 'companeros_reales'] },
  { id: 'asedio', nombre: 'Ingeniería y asedio', icono: 'carpinteria', tecs: ['carpinteria_militar', 'trabajos_asedio'] },
];

// ── Requisitos ───────────────────────────────────────────────────────────────

/** Un acumulador: tecnologías (con el motivo), edificios (tipo → nivel mínimo), nivel de plaza y pueblos. */
export interface Acc { tecs: Map<string, Set<string>>; eds: Map<string, number>; plaza: number; pueblos: Set<string> }
const nuevoAcc = (): Acc => ({ tecs: new Map(), eds: new Map(), plaza: 1, pueblos: new Set() });
const anotaTec = (acc: Acc, t: string | undefined, por: string): void => { if (!t) return; if (!acc.tecs.has(t)) acc.tecs.set(t, new Set()); acc.tecs.get(t)!.add(por); };

export interface Grafo {
  D: DatosArbol;
  nodos: Map<string, Nodo>;
  carriles: Carril[];
  accTropa: Map<string, Acc>;
  logroDe: (id: string) => string[];
}
interface Nodo { id: string; d: Tec; acc: Acc; preds: { de: string; tipo: 'hito' | 'implicita' | 'logro' }[]; hijos: string[]; era: number; carril: string; col?: number; fila?: number }
interface Carril { id: string; nombre: string; icono: string; tecs: string[]; visible?: boolean; filas?: number; fila0?: number; filaFin?: number }

export const eraOrd = (D: DatosArbol, id: string): number => D.eras[id]?.orden ?? 99;

/** Lo que pide cada cosa del balance: un edificio a un nivel, un recurso, una tropa, una tecnología (su hito y lo que oculta su logro). */
export function requisitos(D: DatosArbol) {
  function reqEdificio(acc: Acc, tipo: string, nivel: number, por = 'edificio'): void {
    if (tipo === 'centroUrbano') return;
    if ((acc.eds.get(tipo) ?? 0) >= nivel) return;
    acc.eds.set(tipo, nivel);
    const e = D.edificios[tipo];
    if (!e) return;
    acc.plaza = Math.max(acc.plaza, e.construir.plaza || 1);
    anotaTec(acc, e.construir.tec, 'e:' + tipo);
    for (let n = 2; n <= nivel; n++) {
      const l = e.niveles[String(n)]; if (!l) continue;
      acc.plaza = Math.max(acc.plaza, l.plaza || 1);
      anotaTec(acc, l.tec, `e:${tipo}:${n}`);
      if (l.edificio) reqEdificio(acc, l.edificio, l.edificioNivel || 1, por);
    }
  }
  function reqRecurso(acc: Acc, r: string, vistos = new Set<string>()): void {
    if (vistos.has(r)) return;
    vistos.add(r);
    const rc = D.recetas[r];
    if (rc) {
      anotaTec(acc, rc.tec, 'r:' + r);
      reqEdificio(acc, rc.edificio, rc.nivel);
      for (const x of Object.keys(rc.consume)) reqRecurso(acc, x, vistos);
    } else if (BRUTO[r]) {
      if (BRUTO[r]!.donde.startsWith('un pueblo') || BRUTO[r]!.donde.startsWith('el rebaño')) acc.pueblos.add(BRUTO[r]!.donde);
      anotaTec(acc, BRUTO[r]!.tec, 'r:' + r);
    }
  }
  const reqTropa = (t: TropaReclutable): Acc => {
    const acc = nuevoAcc();
    anotaTec(acc, t.tecnologia, 'la habilita');
    reqEdificio(acc, t.edificio, t.nivelRequerido);
    for (const r of Object.keys(t.costoEquipo)) reqRecurso(acc, r);
    return acc;
  };
  // Dependencias ocultas en el logro: lo que cuenta el contador pide antes otras tecnologías en alguna Facción del mundo. Si el contador sube por
  // varias vías, solo cuenta lo que piden todas (las que no piden la propia).
  const logroDe = (id: string): string[] => {
    const c = D.tec[id]?.logro?.contador ?? '';
    const deTropa = (tid: string): string[] => { const t = D.tropas.find((x) => x.id === tid); return t ? [...reqTropa(t).tecs.keys()] : []; };
    const deRecurso = (r: string): string[] => { const a = nuevoAcc(); reqRecurso(a, r); return [...a.tecs.keys()]; };
    let vias: string[][] = [];
    if (c === 'reclutados.caballeria') vias = D.tropas.filter((t) => t.edificio === 'caballerizas').map((t) => deTropa(t.id));
    else if (c.startsWith('reclutados.') && c !== 'reclutados.escuadrones') vias = [deTropa(c.split('.')[1]!)];
    else if (c === 'batallas.conHoplitas') vias = [deTropa('hoplitas_ciudadanos')];
    else if (c === 'fabricado.equipoBronce') vias = ['armaBronce', 'armaBronceCalidad', 'armaduraBronce', 'armaduraBronceCalidad'].map(deRecurso);
    else if (c === 'fabricado.armaduraBronce') vias = [deRecurso('armaduraBronce')];
    else if (c === 'extraido.hierro') vias = [['forja_hierro_temprana']];
    vias = vias.filter((v) => v.length && !v.includes(id));
    if (!vias.length) return [];
    return vias[0]!.filter((x) => D.tec[x] && vias.every((v) => v.includes(x)));
  };
  const reqTec = (id: string): Acc => {
    const acc = nuevoAcc();
    for (const h of D.tec[id]!.hito) {
      if (h.tipo === 'tecnologia') anotaTec(acc, h.id, 'hito');
      else if (h.tipo === 'edificio' && !HITO_PUEBLO[h.edificio]) reqEdificio(acc, h.edificio, h.nivelInterno || 1, 'hito');
      else if (h.tipo === 'edificio' && h.edificio === 'minaHierro') anotaTec(acc, 'forja_hierro_temprana', 'pueblo de mina de hierro');
      else if (h.tipo === 'capitalEnNivel') reqEdificio(acc, h.conEdificio, 1, 'hito');
      else if (h.tipo === 'edificioEnPlazaDeNivel') { reqEdificio(acc, h.edificio, h.nivelInterno || 1, 'hito'); acc.plaza = Math.max(acc.plaza, h.nivelPlaza); }
      else if (h.tipo === 'plazaEnNivel') acc.plaza = Math.max(acc.plaza, h.nivel);
    }
    for (const x of logroDe(id)) anotaTec(acc, x, 'logro');
    acc.tecs.delete(id);
    for (const t of [...acc.tecs.keys()]) if (!D.tec[t]) acc.tecs.delete(t);
    return acc;
  };

  return { reqEdificio, reqRecurso, reqTropa, reqTec, logroDe };
}

/**
 * Las líneas del árbol (Víctor, 2026-11-06): una lista fija; desde el motor nucleo 0.78.0 (2026-12-07) son también su hito, y ni adoptar ni el Aeda se las saltan. Lo que no está en ella va tras las tecnologías
 * de su propio hito. De aquí salen las columnas, el «Pide X» de otro carril, el resaltado y el «Va tras» / «Lleva a» del tooltip.
 */
const DEPENDE_DE: Record<string, string[]> = {
  aleacion_bronce: ['metalurgia_cobre'],
  bronce_calidad_militar: ['aleacion_bronce'],
  bronce_laminado: ['bronce_calidad_militar'],
  forja_hierro_estandarizada: ['forja_hierro_temprana'],
  armamento_palacial: ['metalurgia_cobre'],
  panoplia_bronce: ['bronce_calidad_militar', 'armamento_palacial'],
  arco_compuesto: ['arqueria_palacial', 'aleacion_bronce'],
  arqueria_especializada: ['arco_compuesto'],
  equitacion_militar: ['cria_caballar'],
  caballeria_organizada: ['forja_hierro_temprana', 'equitacion_militar'],
};
const lineasDe = (D: DatosArbol, id: string): string[] =>
  (DEPENDE_DE[id] ?? D.tec[id]!.hito.filter((h) => h.tipo === 'tecnologia').map((h) => (h as { id: string }).id)).filter((x) => D.tec[x]);

export function construirGrafo(D: DatosArbol): Grafo {
  const { reqTropa, reqTec, logroDe } = requisitos(D);
  const carriles: Carril[] = CARRILES_BASE.map((c) => ({ ...c, tecs: c.tecs.filter((t) => D.tec[t]) }));
  const carrilDe = new Map<string, string>();
  carriles.forEach((c) => c.tecs.forEach((t) => carrilDe.set(t, c.id)));
  const sueltas = Object.keys(D.tec).filter((t) => !carrilDe.has(t));
  if (sueltas.length) { carriles.push({ id: 'otras', nombre: 'Otras', icono: 'plaza', tecs: sueltas }); sueltas.forEach((t) => carrilDe.set(t, 'otras')); }

  const nodos = new Map<string, Nodo>();
  for (const id of Object.keys(D.tec)) nodos.set(id, { id, d: D.tec[id]!, acc: reqTec(id), preds: [], hijos: [], era: 0, carril: carrilDe.get(id)! });
  const accTropa = new Map(D.tropas.map((t) => [t.id, reqTropa(t)]));
  for (const n of nodos.values()) {
    const todas = [...n.acc.tecs.keys()];
    // Las líneas son la lista fija de Víctor (`DEPENDE_DE`) o, si no está, las tecnologías de su hito: todas continuas. El tooltip sigue con los
    // requisitos reales del motor.
    n.preds = lineasDe(D, n.id).map((de) => ({ de, tipo: 'hito' as const }));
    n.era = Math.max(eraOrd(D, n.d.era), ...todas.map((t) => eraOrd(D, D.tec[t]!.era)));
  }
  for (const n of nodos.values()) for (const p of n.preds) nodos.get(p.de)!.hijos.push(n.id);
  return { D, nodos, carriles, accTropa, logroDe };
}

let grafoCache: { D: DatosArbol; g: Grafo } | null = null;
export const grafoDe = (D: DatosArbol): Grafo => (grafoCache?.D === D ? grafoCache.g : (grafoCache = { D, g: construirGrafo(D) }).g);

// ── Estado de la Facción ─────────────────────────────────────────────────────

export type EstadoCarta = 'adoptada' | 'adoptable' | 'revelada' | 'logro' | 'bloqueada' | 'futura';
export interface EstadoArbol {
  adoptadas: string[];
  aparecidas: string[];
  reveladas: Map<string, { cumplidas: boolean[]; hito: CondicionHito[]; descubridor: string }>;
  /** Logros del mundo cumplidos. */
  logros: { contador: string; umbral: number }[];
  /** Lo que lleva cada contador de logro en el mundo (forma pública de `HEROE`, motor aa70ece6); el que falta va a 0. */
  contadores?: Record<string, number>;
  /** Las ciudades activas con que se miden los logros de cada Era, en orden (0 sin fijar), y las partes de logro aún pendientes con su umbral de ahora. */
  ciudadesActivas?: number[];
  pendientes?: { contador: string; umbral: number }[];
  eraMundo: string;
}

/** Al 30 % de adoptadas de una Era (con las de arranque, redondeando hacia arriba) aparece la siguiente (Víctor, 2026-11-06). */
const UMBRAL_ERA = 0.3;
/** Cuánto dura una Era, en la cabecera de los árboles. La última (la V, motor c82d6ed) no tiene plazo: no hay otra detrás. */
export function duracionDeEra(x: { orden: number; plazoSemanas: number; minimoSemanas?: number }, ultima: number): string {
  if (x.orden >= ultima) return 'la última Era, sin plazo';
  return x.minimoSemanas !== undefined ? `dura de ${x.minimoSemanas} a ${x.plazoSemanas} semanas` : `dura hasta ${x.plazoSemanas} semanas`;
}
export const erasOrdenadas = (D: DatosArbol): { id: string; orden: number; nombre: string; plazoSemanas: number; minimoSemanas?: number }[] =>
  Object.entries(D.eras).sort((a, b) => a[1].orden - b[1].orden).map(([id, e]) => ({ id, ...e }));
export const tecsDeEra = (D: DatosArbol, o: number): string[] => Object.keys(D.tec).filter((t) => eraOrd(D, D.tec[t]!.era) === o);
export const cupoEra = (D: DatosArbol, o: number): number => Math.ceil(UMBRAL_ERA * tecsDeEra(D, o).length - 1e-9);
export const adoptadasEn = (D: DatosArbol, adoptadas: string[], o: number): number => tecsDeEra(D, o).filter((t) => adoptadas.includes(t)).length;
/** La última Era que la Facción ve. */
export function ultimaEraVisible(D: DatosArbol, adoptadas: string[]): number {
  const eras = erasOrdenadas(D);
  let u = eras[0]?.orden ?? 1;
  for (const e of eras.slice(0, -1)) { if (e.orden !== u || adoptadasEn(D, adoptadas, e.orden) < cupoEra(D, e.orden)) break; u = e.orden + 1; }
  return u;
}

/** Las partes del logro de una tecnología (la Aleación del bronce lleva dos: cobre y estaño). */
export const partesLogro = (t: Tec): ParteLogro[] => (t.logro ? [t.logro, ...(t.logro.ademas ? [t.logro.ademas] : [])] : []);
/** Las ciudades activas que se contaron para la Era de una tecnología; `undefined` si aún no se han contado. */
export const ciudadesDe = (G: Grafo, E: Pick<EstadoArbol, 'ciudadesActivas'>, id: string): number | undefined => E.ciudadesActivas?.[eraOrd(G.D, G.D.tec[id]!.era) - 1] || undefined;
/** Lo que pide ahora una parte del logro de una tecnología, o `undefined` si aún no está fijado: depende de las ciudades activas, que se cuentan al empezar su Era. */
export function umbralDe(G: Grafo, E: Pick<EstadoArbol, 'ciudadesActivas'>, id: string, x: ParteLogro): number | undefined {
  if (x.umbral !== undefined) return x.umbral;
  const n = ciudadesDe(G, E, id);
  if (n === undefined) return undefined;
  return x.unaDeCada === undefined ? Math.ceil(x.porPlaza! * n) : Math.min(x.maximo!, Math.max(x.minimo!, Math.floor(n / x.unaDeCada)));
}
/** ¿Está cumplida esta parte? Con el motor 8feafd4, la que no sale entre las pendientes con su umbral de ahora; antes, un logro cumplido igual o mayor. */
export function parteCumplida(G: Grafo, E: EstadoArbol, id: string, x: ParteLogro): boolean {
  const u = umbralDe(G, E, id, x);
  if (u === undefined) return false;
  if (E.pendientes) return !E.pendientes.some((l) => l.contador === x.contador && l.umbral === u);
  return E.logros.some((l) => l.contador === x.contador && l.umbral >= u);
}
function logroCumplido(G: Grafo, E: EstadoArbol, id: string): boolean { const l = partesLogro(G.D.tec[id]!); return l.length > 0 && l.every((x) => parteCumplida(G, E, id, x)); }
export function estadoDe(G: Grafo, E: EstadoArbol, id: string): EstadoCarta {
  if (E.adoptadas.includes(id)) return 'adoptada';
  if (E.aparecidas.includes(id)) return 'adoptable';
  if (G.nodos.get(id)!.era > eraOrd(G.D, E.eraMundo)) return 'futura';
  if (E.reveladas.has(id)) return 'revelada';
  if (logroCumplido(G, E, id)) return 'logro';
  return 'bloqueada';
}

export function estadoDesdeProyeccion(p: ProyeccionJugador): EstadoArbol | null {
  const t = p.tecnologia;
  if (!t?.propias) return null;
  return {
    adoptadas: t.propias.adoptadas,
    aparecidas: t.propias.aparecidas,
    reveladas: new Map(t.reveladas.map((r) => [r.tecnologiaId, { cumplidas: r.cumplidas, hito: r.hito, descubridor: r.descubridorFaccionId }])),
    logros: t.logros,
    contadores: t.contadores,
    ciudadesActivas: t.ciudadesActivas,
    pendientes: t.logrosPendientes,
    eraMundo: t.era,
  };
}

// ── Disposición ──────────────────────────────────────────────────────────────

interface Disposicion { eraVisible: number; erasVis: ReturnType<typeof erasOrdenadas>; colsEra: Record<number, number>; baseEra: Record<number, number>; NCOL: number; ocupa: Record<string, Set<number>[]>; carriles: Carril[] }

/** Columna: la Era y, dentro de ella, lo largo de la cadena de la misma Era que la precede. Fila: la de su previa del mismo carril si el tramo
 * recto está libre; si no, la primera libre. */
export function disponer(G: Grafo, eraVisible: number): Disposicion {
  const prof = new Map<string, number>();
  const profDe = (id: string): number => {
    if (prof.has(id)) return prof.get(id)!;
    prof.set(id, 0);
    const n = G.nodos.get(id)!;
    const v = Math.max(-1, ...n.preds.map((p) => G.nodos.get(p.de)!).filter((x) => x.era === n.era).map((x) => profDe(x.id))) + 1;
    prof.set(id, v);
    return v;
  };
  const erasVis = erasOrdenadas(G.D).filter((e) => e.orden <= eraVisible);
  const colsEra: Record<number, number> = {}, baseEra: Record<number, number> = {};
  let NCOL = 0;
  for (const e of erasVis) {
    colsEra[e.orden] = 1 + Math.max(0, ...[...G.nodos.values()].filter((n) => n.era === e.orden).map((n) => profDe(n.id)));
    baseEra[e.orden] = NCOL;
    NCOL += colsEra[e.orden]!;
  }
  G.nodos.forEach((n) => { delete n.fila; n.col = n.era <= eraVisible ? baseEra[n.era]! + profDe(n.id) : undefined; });
  const ocupa: Record<string, Set<number>[]> = {};
  const carriles = G.carriles.map((c) => ({ ...c }));
  for (const c of carriles) {
    const occ: Set<number>[] = [];
    ocupa[c.id] = occ;
    const libre = (r: number, col: number): boolean => !occ[r]?.has(col);
    const ts = c.tecs.map((t) => G.nodos.get(t)!).filter((n) => n.era <= eraVisible).sort((a, b) => a.col! - b.col! || c.tecs.indexOf(a.id) - c.tecs.indexOf(b.id));
    for (const n of ts) {
      const dentro = n.preds.map((p) => G.nodos.get(p.de)!).filter((x) => x.carril === c.id && x.fila !== undefined);
      const ok = (r: number): boolean => {
        if (!libre(r, n.col!)) return false;
        const p = dentro.find((q) => q.fila === r);
        if (!p) return true;
        for (let k = p.col! + 1; k < n.col!; k++) if (!libre(r, k)) return false;
        return true;
      };
      n.fila = [...dentro.map((x) => x.fila!), ...Array.from({ length: 12 }, (_, i) => i)].find(ok) ?? 0;
      (occ[n.fila] ??= new Set()).add(n.col!);
    }
    c.visible = ts.length > 0;
    c.filas = Math.max(1, occ.length);
  }
  return { eraVisible, erasVis, colsEra, baseEra, NCOL, ocupa, carriles };
}
