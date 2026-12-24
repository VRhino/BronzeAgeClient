// PUEBLOS Y OBRAS DE MAPA (Economia_Construccion §14 y §14.0; motor 7086ebc). Un pueblo es de su plaza madre: un extractor sobre un nodo de piedra
// o mineral, o una ALDEA AGRÍCOLA en un punto fértil de la zona para su cultivo (tanda 69: trigo, vid u olivo; motor b55e90f: cebada o sésamo;
// motor 3d05872: la GANADERA, solo corrales y rebaño, sin granjas, y la de trigo ya sin corrales; acarrea lo que da). Se levanta en tres pasos:
//   1. marcar   desde la plaza madre, su Gobernador o su Maestro de Obras, residente y dentro: `marcarPueblo { nodoId }` o `marcarAldea { punto, cultivo }`;
//   2. llevar   la obra queda «pendiente de materiales» en el mapa: una columna de la Facción lleva lo que pide en su carro o en sus caravanas
//               enganchadas y, a la puerta de la obra, cualquiera de sus ciudadanos lo entrega (`entregarEnObra`);
//   3. esperar  con todo entregado arranca la obra (4-8 h) y el pueblo queda activo.
// La aldea sube de nivel igual (`mejorarAldea` deja otra obra de materiales) y sigue produciendo mientras tanto; desde el motor c1ad93d, también la
// Cantera y las minas (niveles 1 a 3, cada uno con la madre en ese nivel). Aquí no se decide ninguna regla: las
// cifras salen de `GET /v1/datos` y el motor valida; su rechazo se enseña tal cual.
//   plaza      la ventana Territorio (`panelTerritorio.ts` y `fichaTerritorio.ts`), con lo que se cuenta aquí (`fueraDe`, `cupo`, `nodosLibres`…)
//   mapa       los pueblos y las obras se pintan (`dibujarPueblosYObras`) y se seleccionan (`pueblosYObrasBajoElClic`, fichas `FICHA_PUEBLO`/`FICHA_OBRA`)
//   ascenso    la subida de nivel de la plaza (el nivel 2 pide un pueblo activo, aldea o extractor) se pinta en `panelCentro.ts`
//   dentro     se entra en un pueblo activo como de visita, con la columna entera (`entrarEnPueblo` / `salirDePueblo`); dentro se gestiona con esa
//              columna (`lugarDeFuera.ts`): guarnición, carga, escolta del carro de acarreo y mejora del pueblo. La escolta también se cede desde la plaza.
import { bloqueDeDatos, catalogoDeCaravanas, catalogoDeTecnologia, techosDeZona, type ProyeccionJugador } from '../apiCliente';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE, faccionColor } from '../paletas';
import type { Asentamiento, AvanzadaDeMapa, Caravana, ObraDeMapa, Point, PuebloDeMapa } from '../tiposDominio';
import { motivoSinRecuperar, ocupada } from './incidentes';
import { agarre } from './agarre';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { dibujarIconoMapa } from '../mundo/iconosMapa';
import { dentro } from '../mundo/fronteras';
import { capaDe, capaDeCultivo, esCultivo, sitioDeAldea, sitiosDeAldea, type Cultivo, type MotivoDeSitio, type OrillaDeAldea, type SitiosDeAldea } from '../mundo/fertilidad';
import { colorDeFertilidad } from '../mundo/capasDelMapa';
import { radioDelMapa } from '../mundo/tamanos';
import { NOMBRE_DE_CULTIVO } from './capasMapa';
import type { ContextoFicha, ContextoPlaza, FichaMapaExtra, ObjetoBajoElClic } from './ganchos';
import { confirmar } from './dialogo';
import { duracion, miles } from './juegoVisual';
import { dibujoDeAvanzada, faccionAmiga, madreDe, puertaDeAvanzada, reglasDeObra as reglasDeAvanzadas } from './avanzadas';
import type { AccionPuerta, VentanaPuerta } from './accionesPuerta';
import { cablearOrden, htmlFicha, lejania, rasgo, rasgos, selloDe } from './fichaMundo';
import { acto, adobes, cabecera, escapar, lacre } from './piezas';
import { fila, precio, reloj } from './ventanaPlaza';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import { sitioDePueblo } from './almacenPuerta';
import { ventanaDeGuarnicion } from './guarnicionDeFuera';
import { ventanaDeTrasvase } from './panelAlmacen';
import { tieneCargoEnPlaza } from './cargosPlaza';
import { recursoDeExtractor } from '../motor/proyeccion';
import { nombreDeTecnologia } from './aedas';

interface ParamsPueblos {
  nivelMadreMinimo?: { extractor?: number; aldea?: number };
  cupoPorNivel?: Record<string, number>;
  capacidadAlmacenLocal?: number;
  costeAdicional?: Record<string, number>;
  aldea?: {
    fertilidadMinima?: number;
    /** Desde el motor del 23-11 (Tamaños y distancias): 15 a una plaza y 7,5 a otro pueblo o aldea; antes una sola cifra (`separacionMinima`). */
    separacionAPlaza?: number;
    separacionAPueblo?: number;
    niveles?: Record<string, { granjas: number; corrales: number; coste: Record<string, number>; obraMinutos: number }>;
    /** Tanda 69: lo que da cada cultivo, desde qué nivel, si lleva corrales y si lleva granjas (`granjas`, por defecto sí). Desde el motor
     * 3d05872 los corrales son solo de la ganadera, que no lleva granjas. El nivel (`nivelMadre`) es, desde el motor b55e90f, el que ha
     * alcanzado alguna plaza de la Facción, no el de la madre. */
    cultivos?: Partial<Record<Cultivo, { produce: string; nivelMadre: number; corrales: boolean; granjas?: boolean; /** Lo que da cada granja por minuto con fertilidad 1 (trigo 8). */ produccion?: number }>>;
  };
  /** La Cantera y las minas de pueblo por nivel (motor c1ad93d, 2026-11-10): el `factor` multiplica lo que sacan y los trabajadores que piden;
   * el nivel 2 y el 3 piden la plaza madre en ese nivel operativo (`nivelMadre`) y su `coste`, que se lleva como una obra. */
  extractor?: { niveles?: Record<string, NivelExtractor> };
}
interface NivelExtractor { factor: number; nivelMadre?: number; coste?: Record<string, number>; obraMinutos?: number }

/** Los cultivos de una aldea (tanda 69, Economia_Construccion §14.0), en el orden en que se ofrecen; lo que dan y su nivel salen de los datos. */
const CULTIVOS: { id: Cultivo; nombre: string; conArticulo: string; aldea: string; granja: string; produce: string; nivelMadre: number; corrales: boolean; granjas: boolean; uso: string }[] = [
  { id: 'trigo', nombre: 'Trigo', conArticulo: 'el trigo', aldea: 'Aldea de trigo', granja: 'Granja', produce: 'trigo', nivelMadre: 1, corrales: false, granjas: true, uso: 'Trigo para la plaza. Sin corrales: el rebaño es de la aldea ganadera.' },
  { id: 'vid', nombre: 'Vid', conArticulo: 'la vid', aldea: 'Aldea de viñas', granja: 'Viña', produce: 'uva', nivelMadre: 3, corrales: false, granjas: true, uso: 'Uva para la bodega, que hace el vino. Sin corrales.' },
  { id: 'oliva', nombre: 'Olivo', conArticulo: 'el olivo', aldea: 'Aldea de olivos', granja: 'Olivar', produce: 'aceituna', nivelMadre: 4, corrales: false, granjas: true, uso: 'Aceituna para la prensa, que hace el aceite. Sin corrales.' },
  // los de la tierra húmeda (motor b55e90f): la cebada en la alta y el sésamo en la baja
  { id: 'cebada', nombre: 'Cebada', conArticulo: 'la cebada', aldea: 'Aldea de cebada', granja: 'Cebadal', produce: 'cebada', nivelMadre: 3, corrales: false, granjas: true, uso: 'Cebada para la bodega, que hace la cerveza. Sin corrales.' },
  { id: 'sesamo', nombre: 'Sésamo', conArticulo: 'el sésamo', aldea: 'Aldea de sésamo', granja: 'Campo de sésamo', produce: 'sesamo', nivelMadre: 4, corrales: false, granjas: true, uso: 'Sésamo para la prensa, que hace aceite. Sin corrales.' },
  // la aldea ganadera (motor 3d05872): solo corrales y su rebaño, sin granjas, en la tierra del trigo y desde el nivel 1
  { id: 'ganado', nombre: 'Ganado', conArticulo: 'el ganado', aldea: 'Aldea ganadera', granja: 'Corral', produce: 'piel', nivelMadre: 1, corrales: true, granjas: false, uso: 'Corrales con un rebaño que crece solo y da piel, carne y leche. Sin granjas: pasta en la tierra del trigo.' },
];
/** Un cultivo con lo que dicen los datos de juego (`PUEBLOS_EXTRACTORES.aldea.cultivos`) por encima de lo de serie. */
export function cultivo(id: Cultivo): (typeof CULTIVOS)[number] {
  const base = CULTIVOS.find((c) => c.id === id) ?? CULTIVOS[0]!;
  const datos = reglasDePueblos()?.aldea?.cultivos?.[id];
  return datos ? { ...base, produce: datos.produce, nivelMadre: datos.nivelMadre, corrales: datos.corrales, granjas: datos.granjas ?? true } : base;
}
/** Lo que tiene una aldea en un nivel, según lo que lleva su cultivo: «2 granjas», «1 corral» (la ganadera). */
export function piezasDeAldea(c: (typeof CULTIVOS)[number], n: { granjas: number; corrales: number }): string {
  const cuenta = (k: number, uno: string, varios: string): string => `${k} ${k === 1 ? uno : varios}`;
  return [c.granjas ? cuenta(n.granjas, 'granja', 'granjas') : '', c.corrales ? cuenta(n.corrales, 'corral', 'corrales') : ''].filter(Boolean).join(' y ');
}
/** El cultivo de una aldea; sin el dato, trigo (las de antes de la tanda 69). */
export const cultivoDe = (x: PuebloDeMapa): Cultivo => (esCultivo(x.cultivo) ? x.cultivo : 'trigo');
interface Especie { oroPorCabeza?: number; topePorCorral: number; pieDeCriaPorCorral: number; crecimientoPorHora: number; productos: Record<string, number> }

/** Los tipos de nodo que admiten un pueblo extractor (el ganado ya no: sale de las aldeas). */
const NODOS_EXTRAIBLES = new Set(['piedra', 'cobre', 'estano', 'hierro', 'oro']);

export const distancia = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const n0 = (v: number): string => String(Math.floor(v));
/** «15» o «7,5»: la cifra de una distancia con su coma decimal si la tiene. */
const cifra = (v: number): string => String(v).replace('.', ',');
/** El carro de acarreo con su buey (un carro básico de la flota), que toda obra de pueblo se lleva además de lo suyo. */
export function costeCarro(): Record<string, number> | undefined {
  const c = catalogoDeCaravanas(alLlegarDatos);
  return c ? sumar(c.carros.basico?.costo, c.animales.buey?.costo) : undefined;
}
const sumar = (...xs: (Record<string, number> | undefined)[]): Record<string, number> => {
  const r: Record<string, number> = {};
  for (const x of xs) for (const [k, n] of Object.entries(x ?? {})) r[k] = (r[k] ?? 0) + n;
  return r;
};

export const esAldea = (x: { tipo: string }): boolean => x.tipo === 'aldeaAgricola';
/** El nombre de un pueblo sin su nivel: «Aldea de trigo», «Cantera», «Mina de estaño». */
export const tipoSinNivel = (x: PuebloDeMapa): string => (esAldea(x) ? cultivo(cultivoDe(x)).aldea : EDIFICIO_NOMBRE[x.tipo] ?? x.tipo);
/** Su nombre propio (Peticiones del playtest §6) o, si no llega, su tipo. */
export const nombreSinNivel = (x: PuebloDeMapa): string => x.nombre || tipoSinNivel(x);
/** El nombre de un pueblo con su nivel, si llega: la aldea y, desde el motor c1ad93d, también la Cantera y las minas. */
export function nombreDePueblo(x: PuebloDeMapa): string {
  return `${nombreSinNivel(x)}${x.nivelAldea ? ` (nivel ${x.nivelAldea})` : ''}`;
}
/** El nivel de un pueblo; sin el dato (un extractor de antes del motor c1ad93d), 1. */
export const nivelDePueblo = (x: PuebloDeMapa): number => x.nivelAldea ?? 1;

// ---------------------------------------------------------------- los niveles de la Cantera y las minas (motor c1ad93d, 2026-11-10)
// Suben del 1 al 3 con la orden de la aldea (`mejorarAldea { heroeId, puebloId }`), la del Gobernador o el Maestro de Obras de la madre, y solo si
// la madre tiene ya el nivel operativo que pide el siguiente (`PUEBLOS_EXTRACTORES.extractor.niveles.N.nivelMadre`; si no, `pueblo.nivel_insuficiente`).
// La mejora deja una obra de materiales (`ObraDeMapa` `mejoraAldea` con `destinoId` = el pueblo), como la de la aldea; mientras, saca con su nivel de antes.

/** El nivel `n` de la Cantera y las minas, de los datos de juego. */
const nivelDeExtractor = (n: number): NivelExtractor | undefined => reglasDePueblos()?.extractor?.niveles?.[String(n)];

/** Lo que multiplica el nivel de un extractor lo que saca (y los trabajadores que pide); sin los datos, su propio nivel (1, 2, 3). */
export const factorDeExtractor = (x: PuebloDeMapa): number => nivelDeExtractor(nivelDePueblo(x))?.factor ?? nivelDePueblo(x);

/** El nivel siguiente de un extractor, si lo hay y la madre tiene ya el nivel operativo que pide; si no, nada (no se enseña el botón). */
export function siguienteDeExtractor(x: PuebloDeMapa, madre: { nivel: number; nivelActual?: number } | undefined): (NivelExtractor & { nivel: number; coste: Record<string, number> }) | undefined {
  if (esAldea(x) || !madre) return undefined;
  const nivel = nivelDePueblo(x) + 1;
  const sig = nivelDeExtractor(nivel);
  if (!sig?.coste) return undefined;
  return (madre.nivelActual ?? madre.nivel) >= (sig.nivelMadre ?? 1) ? { ...sig, coste: sig.coste, nivel } : undefined;
}

/** Por qué no se puede subir aún (playtest del 2026-12-07: el botón faltaba sin decir nada): el nivel siguiente existe pero la madre no rinde aún como el que pide. */
export function madreQueFaltaParaSubir(x: PuebloDeMapa, madre: { nivel: number; nivelActual?: number } | undefined): { nivel: number; pide: number; rinde: number } | undefined {
  if (esAldea(x) || !madre) return undefined;
  const nivel = nivelDePueblo(x) + 1;
  const sig = nivelDeExtractor(nivel);
  const rinde = madre.nivelActual ?? madre.nivel;
  return sig?.coste && rinde < (sig.nivelMadre ?? 1) ? { nivel, pide: sig.nivelMadre ?? 1, rinde } : undefined;
}

/** Lo que de verdad saca de media un extractor (playtest del 2026-12-07): su nodo de `nodo` se vacía a `ritmo` y para `cooldown` minutos antes de volver lleno. */
export function mediaDeExtractor(ritmo: number, nodo: number | undefined, cooldown: number | undefined): number | undefined {
  return nodo && cooldown && ritmo > 0 ? nodo / (nodo / ritmo + cooldown) : undefined;
}

/** «De media N por minuto…» de un extractor, si se sabe su nodo y la regeneración (`REGENERACION_NODOS`). */
export function textoMedia(x: PuebloDeMapa): string {
  const r = recursoDeExtractor(x.tipo);
  const ritmo = x.produccion?.[r] ?? 0;
  const nodo = x.nodoId ? estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === x.nodoId)?.cantidadInicial : undefined;
  const cooldown = bloqueDeDatos<{ metales?: { cooldownMinutos?: number } }>('REGENERACION_NODOS', alLlegarDatos)?.metales?.cooldownMinutos;
  const media = esAldea(x) ? undefined : mediaDeExtractor(ritmo, nodo, cooldown);
  return media === undefined ? '' : `De media ${media.toFixed(1).replace('.', ',')} por minuto: su nodo de ${n0(nodo!)} se vacía y para ${cooldown} min antes de volver lleno.`;
}

/** La nota de por qué no sube, con el nombre de la madre. */
export const textoMadreQueFalta = (f: { nivel: number; pide: number; rinde: number }, madre: string): string =>
  `Para subir a nivel ${f.nivel}, ${madre} tiene que rendir como nivel ${f.pide} (ahora rinde como ${f.rinde}).`;

const VECES: Record<number, string> = { 2: 'el doble', 3: 'el triple' };
export const veces = (f: number): string => VECES[f] ?? `×${f}`;

/** ¿Puede el jugador subir de nivel los pueblos de esa madre? Su Gobernador o su Maestro de Obras (desde la plaza o desde dentro del pueblo). */
export function gestionaLaMadre(p: ProyeccionJugador, madreId: string): boolean {
  const a = madreDe(p, { madreId }).a ?? ({ id: madreId } as Asentamiento);
  return tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'maestroObras');
}
/** El pueblo de una obra: comparten número (`obra-7` ↔ `pueblo-7`). */
export const puebloDeObra = (obraId: string): string => obraId.replace(/^obra-/, 'pueblo-');
export const faltan = (o: ObraDeMapa): Record<string, number> =>
  Object.fromEntries(Object.entries(o.requerido).map(([k, n]) => [k, Math.max(0, n - (o.entregado[k] ?? 0))] as const).filter(([, n]) => n > 0));

const NOMBRE_OBRA: Record<ObraDeMapa['tipo'], string> = {
  pueblo: 'Obra de pueblo', aldea: 'Obra de aldea', mejoraAldea: 'Mejora de aldea', avanzada: 'Obra de avanzada', mejoraAvanzada: 'Mejora de avanzada', reparacion: 'Reparación de avanzada',
};

/** Repinta cuando llegan los datos de juego (la primera vez se piden en segundo plano). */
const alLlegarDatos = (): void => { if (estadoCliente.proyeccionUltima) alCargarDatos?.(); };
export const reglasDePueblos = (): ParamsPueblos | null => bloqueDeDatos<ParamsPueblos>('PUEBLOS_EXTRACTORES', alLlegarDatos);
let alCargarDatos: (() => void) | undefined;
/** Pone lo que se repinta cuando llegan. */
export const repintarConDatos = (f: () => void): void => { alCargarDatos = f; };

function nombrePlaza(p: ProyeccionJugador, id: string): string {
  return p.asentamientos.find((a) => a.id === id)?.nombre ?? p.asentamientosAvistados?.find((a) => a.id === id)?.nombre ?? id;
}

// ---------------------------------------------------------------- lo que tiene una plaza fuera de la muralla (Territorio y Mundo)

/** Lo de fuera de una plaza: sus pueblos, sus avanzadas y las obras de algo nuevo (la mejora o la reparación va con lo suyo). De una ajena, lo que se ve. */
export function fueraDe(p: ProyeccionJugador, a: Asentamiento): { pueblos: PuebloDeMapa[]; avanzadas: AvanzadaDeMapa[]; obras: ObraDeMapa[] } {
  return {
    pueblos: (p.pueblos ?? []).filter((x) => x.madreId === a.id),
    avanzadas: (p.avanzadas ?? []).filter((x) => x.madreId === a.id),
    obras: (p.obrasDeMapa ?? []).filter((o) => o.madreId === a.id && (o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'avanzada')),
  };
}

/** Cuántos pueblos y cuántas avanzadas deja una plaza de ese nivel. */
export function cuposConNivel(nivel: number): { pueblos: number | null; avanzadas: number | null } {
  const porNivel = reglasDeAvanzadas()?.cupoPorNivelDeLaMadre;
  return { pueblos: reglasDePueblos()?.cupoPorNivel?.[String(nivel)] ?? null, avanzadas: porNivel === undefined ? null : nivel * porNivel };
}

export interface Cupo { usados: number; total: number | null }
/** Pueblos y aldeas, con sus obras, frente a los que deja el nivel de la plaza. */
export function cupo(p: ProyeccionJugador, a: Asentamiento): Cupo {
  const { pueblos, obras } = fueraDe(p, a);
  return { usados: pueblos.length + obras.filter((o) => o.tipo !== 'avanzada').length, total: cuposConNivel(a.nivelActual ?? a.nivel).pueblos };
}
export function cupoDeAvanzadas(p: ProyeccionJugador, a: Asentamiento): Cupo {
  const { avanzadas, obras } = fueraDe(p, a);
  return { usados: avanzadas.length + obras.filter((o) => o.tipo === 'avanzada').length, total: cuposConNivel(a.nivelActual ?? a.nivel).avanzadas };
}

/** Cada yacimiento por su nombre: uno y varios. */
export const NOMBRE_DE_NODO: Record<string, [string, string]> = { piedra: ['Cantera', 'Canteras'], cobre: ['Veta de cobre', 'Vetas de cobre'], estano: ['Veta de estaño', 'Vetas de estaño'], hierro: ['Veta de hierro', 'Vetas de hierro'], oro: ['Veta de oro', 'Vetas de oro'] };

interface Extractor { costo?: Record<string, number>; tiempoConstruccionMinutos?: number; requiereTecnologia?: string }
/** El edificio que explota un yacimiento, del catálogo. */
function extractorDe(nodo: string): Extractor | undefined {
  const catalogo = bloqueDeDatos<Record<string, Extractor>>('EDIFICIO_CATALOGO', alLlegarDatos) ?? {}, id = Object.keys(catalogo).find((k) => recursoDeExtractor(k) === nodo);
  return id ? catalogo[id] : undefined;
}

/** Los yacimientos dentro de la zona de la plaza; vacío si aún no llegó su zona o el mapa. */
export function nodosDeLaZona(a: Asentamiento): { id: string; tipo: string; posicion: Point }[] {
  const zona = a.zonaReal;
  return zona ? (estadoCliente.mapaCache?.mapa.nodos ?? []).filter((n) => dentro(zona, n.posicion)) : [];
}
/** `pide`: la tecnología que falta para explotarlo. */
export interface NodoLibre { id: string; tipo: string; posicion: Point; d: number; pide?: string }
/** Los yacimientos de la zona sin pueblo ni obra, del más cercano al más lejano. */
export function nodosLibres(p: ProyeccionJugador, a: Asentamiento): NodoLibre[] {
  const ocupados = new Set([...(p.pueblos ?? []).map((x) => x.nodoId), ...(p.obrasDeMapa ?? []).map((o) => o.nodoId)]);
  return nodosDeLaZona(a).filter((n) => NODOS_EXTRAIBLES.has(n.tipo) && !ocupados.has(n.id)).map((n) => {
    const tec = extractorDe(n.tipo)?.requiereTecnologia;
    return { id: n.id, tipo: n.tipo, posicion: n.posicion, d: distancia(n.posicion, a.posicion), pide: tec && !(p.tecnologiasAdoptadas ?? []).includes(tec) ? nombreDeTecnologia(catalogoDeTecnologia(alLlegarDatos), tec) : undefined };
  }).sort((x, y) => x.d - y.d);
}

/** Las parcelas de bosque de la zona, y las que no explota nadie. */
export function parcelasDeLaZona(p: ProyeccionJugador, a: Asentamiento): { libres: number; total: number } {
  const zona = a.zonaReal, ocupadas = fuentesOcupadas(p), todas = zona ? (estadoCliente.mapaCache?.mapa.parcelas ?? []).filter((x) => dentro(zona, x.centro)) : [];
  return { libres: todas.filter((x) => !ocupadas.has(x.id)).length, total: todas.length };
}

/** El rebaño de una aldea: su tope y su pie de cría (los que se pueden comprar) por los corrales de su nivel. */
export function rebanoDe(x: PuebloDeMapa): { cabezas: number; tope?: number; pie?: number; oro?: number } | null {
  if (!x.rebano) return null;
  const especie = bloqueDeDatos<Record<string, Especie>>('ESPECIES', alLlegarDatos)?.[x.rebano.especie], corrales = reglasDePueblos()?.aldea?.niveles?.[String(nivelDePueblo(x))]?.corrales;
  return especie && corrales ? { cabezas: x.rebano.cabezas, tope: especie.topePorCorral * corrales, pie: especie.pieDeCriaPorCorral * corrales, oro: especie.oroPorCabeza } : { cabezas: x.rebano.cabezas };
}

/** Lo que cuesta, lo que tarda y lo que saca al empezar un pueblo minero sobre ese yacimiento, con su carro. */
export function costeDeExtractorNuevo(nodo: string): { coste: Record<string, number>; minutos: number; saca: number } {
  const x = extractorDe(nodo);
  return { coste: sumar(x?.costo, reglasDePueblos()?.costeAdicional, costeCarro()), minutos: x?.tiempoConstruccionMinutos ?? 0, saca: Number(Object.entries(x ?? {}).find(([k]) => k.startsWith('produccionBase'))?.[1] ?? 0) };
}

export const dibujoDePueblo = (x: PuebloDeMapa): string => (!esAldea(x) ? `e-${x.tipo}` : x.cultivo === 'ganado' ? 'o-aldeaGanado' : 'o-aldea');

/** Abre el mundo para elegir dónde va la aldea: pinta la tierra buena de su cultivo y enseña su carta en cada punto que se toca. */
export function elegirSitioDeAldea({ proyeccion: p, asentamiento: a, ejecutar }: ContextoPlaza, id: Cultivo): void {
  const cult = cultivo(id);
  selectorDePunto.abrir?.(`Toca dónde levantar la ${cult.aldea.toLowerCase()}. En color, la tierra buena para ${cult.conArticulo}: del amarillo, justa, al verde oscuro, la mejor. En gris, la que queda pegada a una ciudad o a otro pueblo.`, a.posicion, a.zonaReal,
    (punto) => ejecutar('marcarAldea', { asentamientoId: a.id, heroeId: p.heroeId, punto, cultivo: id }), sitiosDeLaPlaza(p, a, id), id,
    (punto) => { const q = estadoCliente.proyeccionUltima ?? p; return htmlCartaDeAldea(q, q.asentamientos.find((x) => x.id === a.id) ?? a, id, punto); });
}
export function elegirSitioDeAtalaya({ proyeccion: p, asentamiento: a, ejecutar }: ContextoPlaza): void {
  selectorDePunto.abrir?.('Toca dónde levantar la atalaya: dentro de la zona, fuera de la ciudad y sin pisar otro pueblo, avanzada o campamento.', a.posicion, a.zonaReal,
    (posicion) => ejecutar('colocarAvanzada', { asentamientoId: a.id, heroeId: p.heroeId, posicion }), null);
}

/** Lo que ocupa un nodo o una parcela: los edificios que explotan una parcela (`fuenteId`, de las plazas que el cliente ve por dentro) y los pueblos y obras. */
export function fuentesOcupadas(p: ProyeccionJugador): Set<string> {
  return new Set([
    ...[...p.asentamientos, ...(p.asentamientosAvistados ?? [])].flatMap((x) => (x.edificios ?? []).map((ed) => ed.fuenteId)),
    ...(p.pueblos ?? []).map((x) => x.nodoId),
    ...(p.obrasDeMapa ?? []).map((o) => o.nodoId),
  ].filter((x): x is string => Boolean(x)));
}

const coma = (n: number): string => n.toFixed(2).replace('.', ',');

// ---------------------------------------------------------------- plaza: subpestaña «Territorio» (la zona y sus pueblos)

/** El carro de acarreo de un pueblo, si hay: su tipo y lo que lleva de capacidad (500 básico, 800 reforzado: el acarreo no usa el factor del animal). */
export function fichaDelCarro(p: ProyeccionJugador, x: PuebloDeMapa): { carro: Caravana; tipo: string; capacidad?: number } | undefined {
  const carro = x.carroId ? p.caravanas.find((k) => k.id === x.carroId) : undefined;
  const tipo = carro?.carros?.[0]?.tipoCarro;
  return carro && tipo ? { carro, tipo, capacidad: catalogoDeCaravanas(alLlegarDatos)?.carros[tipo]?.capacidadBase } : undefined;
}

/** «Mejorar a reforzado» (Peticiones del playtest §1): con el carro básico parado en su pueblo y la fábrica del reforzado (Carpintería) activa en la madre. */
export function ofertaMejoraDeCarro(p: ProyeccionJugador, a: Asentamiento, x: PuebloDeMapa): { costo: Record<string, number>; basica: number; reforzada: number } | undefined {
  const f = fichaDelCarro(p, x);
  const def = catalogoDeCaravanas(alLlegarDatos)?.carros.reforzado;
  if (!f || f.tipo !== 'basico' || f.carro.estado !== 'disponible' || !def || !f.capacidad) return undefined;
  return a.edificios.some((y) => y.tipo === def.fabrica && y.estado === 'activo') ? { costo: def.costo, basica: f.capacidad, reforzada: def.capacidadBase } : undefined;
}

/** El cultivo de la aldea que se levanta, si el motor lo dice (contrato 0.53.0); sin él (motor de antes), ninguno: no se da por trigo. */
const aldeaDeObra = (o: ObraDeMapa): (typeof CULTIVOS)[number] | undefined => (o.tipo === 'aldea' && esCultivo(o.cultivo) ? cultivo(o.cultivo) : undefined);
/** El dibujo y el nombre de cada obra de fuera de la muralla. */
const OBRA_DE_FUERA: Record<ObraDeMapa['tipo'], [string, string]> = {
  pueblo: ['o-pueblo', 'Pueblo'], aldea: ['o-aldea', 'Aldea'], mejoraAldea: ['o-aldea', 'Mejora de aldea'],
  avanzada: ['o-avanzada', 'Atalaya'], mejoraAvanzada: ['o-mejoraAvanzada', 'Mejora de avanzada'], reparacion: ['ruinas', 'Reparación de avanzada'],
};
export function obraDeFuera(o: ObraDeMapa): { id: string; nombre: string } {
  const c = aldeaDeObra(o);
  if (c) return { id: o.cultivo === 'ganado' ? 'o-aldeaGanado' : 'o-aldea', nombre: c.aldea };
  const [id, nombre] = OBRA_DE_FUERA[o.tipo] ?? ['o-obra', 'Obra'];
  return { id, nombre };
}
/** Lo que pide una obra de fuera y lo que ya le han llevado. */
export const entregaDeObra = (o: ObraDeMapa): { pedido: number; hecho: number } => ({
  pedido: Object.values(o.requerido).reduce((t, n) => t + n, 0),
  hecho: Object.entries(o.requerido).reduce((t, [r, n]) => t + Math.min(n, o.entregado[r] ?? 0), 0),
});

/** El mayor nivel ALCANZADO (no el operativo) entre las plazas que la Facción de `a` tiene ahora, como el motor (`nivel_maximo_de_plazas`, b55e90f):
 * lo que desbloquea los cultivos de las aldeas. Las plazas propias llegan todas en FACCION (como avistadas, con su nivel) y la de dentro, en
 * `asentamientos`. */
export function nivelAlcanzadoEnLaFaccion(p: ProyeccionJugador, a: Asentamiento): number {
  const propias = [...(p.asentamientos ?? []), ...(p.plazasPropias ?? []), ...(p.asentamientosAvistados ?? [])].filter((x) => x.faccionId === a.faccionId);
  return Math.max(a.nivel, ...propias.map((x) => x.nivel));
}

/** Los cultivos que la Facción del jugador ya desbloqueó (por el mayor nivel alcanzado entre sus plazas, como `nivelAlcanzadoEnLaFaccion`): las
 * capas de fertilidad del mapa enseñan solo esos (Víctor, 2026-11-10: «que el jugador no pueda ver los que no tiene disponibles»). Sin Facción
 * ni plazas, los de nivel 1 (el trigo). La ganadera no sale: no tiene capa propia, mira la del trigo. */
export function cultivosDesbloqueados(p: ProyeccionJugador | null | undefined): Cultivo[] {
  const fid = p?.faccionId;
  const propias = p && fid ? [...(p.asentamientos ?? []), ...(p.plazasPropias ?? []), ...(p.asentamientosAvistados ?? [])].filter((x) => x.faccionId === fid) : [];
  const nivel = Math.max(1, ...propias.map((x) => x.nivel));
  return CULTIVOS.map((c) => cultivo(c.id)).filter((c) => nivel >= c.nivelMadre && capaDeCultivo(c.id) === c.id).map((c) => c.id);
}

/** Los cultivos que puede tener la siguiente aldea de esta plaza: los que ya desbloqueó su Facción, sea cual sea el nivel de la madre (motor
 * b55e90f; regla de interfaz: lo que no se puede no se enseña). */
export const cultivosPosibles = (p: ProyeccionJugador, a: Asentamiento): (typeof CULTIVOS)[number][] => {
  const nivel = nivelAlcanzadoEnLaFaccion(p, a);
  return CULTIVOS.map((c) => cultivo(c.id)).filter((c) => nivel >= c.nivelMadre);
};

/** Lo que cuesta una aldea nueva: su nivel 1, lo que pide todo pueblo y el carro de acarreo con su buey; `null` sin los datos. */
export function costeDeAldeaNueva(): Record<string, number> | null {
  const pr = reglasDePueblos(), aldea1 = pr?.aldea?.niveles?.['1'];
  return aldea1 ? sumar(aldea1.coste, pr?.costeAdicional, costeCarro()) : null;
}

// ---------------------------------------------------------------- Territorio de una plaza ajena: solo lo que se ve de fuera

/** ¿Hay algo que enseñar en el Territorio de esta plaza? Siempre en la de tu Facción; en una ajena, solo con nodos en su zona, pueblos o avanzadas a la vista. */
export function hayTerritorioQueVer(p: ProyeccionJugador, a: Asentamiento): boolean {
  if (esDeMiFaccion(p, a)) return true;
  const f = fueraDe(p, a);
  return f.pueblos.length > 0 || f.avanzadas.length > 0 || nodosDeLaZona(a).length > 0;
}

/** Quien abre el mapa para elegir un punto (lo pone `main.ts`): `alElegir` devuelve el error del motor, o `null` si salió bien (y el mapa se cierra).
 * `sitios`, si los hay, se pintan sobre el mapa (los de la aldea). Con `carta`, tocar solo elige el sitio y sale esa carta junto a él, con
 * «Colocar aquí» (que llama a `alElegir`) y «Otro punto». */
export const selectorDePunto: { abrir: ((texto: string, centro: Point, zona: Point[][] | undefined, alElegir: (q: Point) => Promise<string | null>, sitios?: SitiosDeAldea | null, cultivo?: Cultivo, carta?: (q: Point) => string) => void) | null } = { abrir: null };

/** Lo que ocupa sitio para una aldea: las plazas por un lado y los pueblos (y sus obras) por otro, que piden separaciones distintas. */
export function ocupadosParaAldea(p: ProyeccionJugador): { plazas: Point[]; pueblos: Point[] } {
  return {
    plazas: [...p.asentamientos.map((a) => a.posicion), ...(p.asentamientosAvistados ?? []).map((a) => a.posicion)],
    pueblos: [...(p.pueblos ?? []).map((x) => x.posicion), ...(p.obrasDeMapa ?? []).filter((o) => o.tipo !== 'mejoraAldea').map((o) => o.posicion)],
  };
}

/** Los mínimos de la aldea: fertilidad y las dos separaciones (`PUEBLOS_EXTRACTORES.aldea`); 0,3, 15 y 7,5 mientras no lleguen los datos. */
export function reglasDeAldea(): { fertilidadMinima: number; separacionAPlaza: number; separacionAPueblo: number } {
  const r = reglasDePueblos()?.aldea;
  return { fertilidadMinima: r?.fertilidadMinima ?? 0.3, separacionAPlaza: r?.separacionAPlaza ?? 15, separacionAPueblo: r?.separacionAPueblo ?? 7.5 };
}

/** El anillo de la siguiente aldea de la plaza (motor 5907aa6, `anillo_de_aldea`): la k-ésima (contando las que tiene en cualquier estado) va
 * en el anillo que añade a la zona el primer nivel cuyo cupo de pueblos llega a k. Con el cupo 2/3/4/5/6 y los techos 30/50/70/80/90 u (23-11): las
 * dos primeras hasta 30 u, la tercera de 30 a 50 u, y así. */
export function anilloDeAldea(p: ProyeccionJugador, a: Asentamiento): { desde: number; hasta: number } {
  const { pueblos, obras } = fueraDe(p, a);
  const k = pueblos.filter(esAldea).length + obras.filter((o) => o.tipo === 'aldea').length + 1;
  const techos = techosDeZona(alLlegarDatos);
  const cupos = reglasDePueblos()?.cupoPorNivel ?? { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };
  const nivel = Math.min(techos.length, Math.max(1, Number(Object.keys(cupos).map(Number).sort((x, y) => x - y).find((n) => (cupos[String(n)] ?? 0) >= k) ?? techos.length)));
  return { desde: nivel === 1 ? 0 : techos[nivel - 2]!, hasta: techos[nivel - 1]! };
}

/** Si el mapa ya bajado no trae la capa de fertilidad de ese cultivo (un mundo de antes de la cebada y el sésamo), por qué no se ven sus sitios;
 * `''` si la trae o el mapa aún no está. */
export function capaQueFalta(cultivo: Cultivo): string {
  const mapa = estadoCliente.mapaCache?.mapa;
  if (!mapa || capaDe(mapa, cultivo)) return '';
  return `Este mundo no trae la fertilidad ${NOMBRE_DE_CULTIVO[capaDeCultivo(cultivo)].de}: no se pueden enseñar sus sitios (hay que generar el mundo de nuevo).`;
}

/** La orilla que guarda la aldea (`ORILLA_RIO` del motor, `junto_al_rio` con el radio de la aldea mayor); 0,75 y 1,5 mientras no lleguen los datos. */
function orillaDeAldea(): OrillaDeAldea {
  const o = bloqueDeDatos<{ mediaAnchura?: number; mediaAnchuraNavegable?: number }>('ORILLA_RIO', alLlegarDatos);
  return { media: Number(o?.mediaAnchura ?? 0.75), mediaNavegable: Number(o?.mediaAnchuraNavegable ?? 1.5), radio: radioDelMapa('aldea', 3) };
}

/** Dónde cabe la aldea de ese cultivo en esta plaza, con el mapa ya bajado; `null` si aún no está o no trae la capa de fertilidad del cultivo. */
export function sitiosDeLaPlaza(p: ProyeccionJugador, a: Asentamiento, cultivo: Cultivo): SitiosDeAldea | null {
  const mapa = estadoCliente.mapaCache?.mapa;
  if (!mapa) return null;
  const { fertilidadMinima, separacionAPlaza, separacionAPueblo } = reglasDeAldea();
  return sitiosDeAldea(mapa, zonaDeAldeaNueva(p, a), ocupadosParaAldea(p), fertilidadMinima, { plaza: separacionAPlaza, pueblo: separacionAPueblo }, cultivo);
}

/** Donde va la siguiente aldea de la plaza: su zona real, el anillo que le toca y la orilla de los ríos. */
function zonaDeAldeaNueva(p: ProyeccionJugador, a: Asentamiento) {
  const radio = Math.max(...(a.zonaReal ?? []).flat().map((q) => Math.hypot(q.x - a.posicion.x, q.y - a.posicion.y)), 6);
  return { centro: a.posicion, radio, poligono: a.zonaReal, anillo: anilloDeAldea(p, a), rio: orillaDeAldea() };
}

/** Lo que estorba en un punto, dicho al jugador: [qué pasa, por qué]. Las plazas y los pueblos se nombran si se conocen. */
function textoDeMotivo(p: ProyeccionJugador, a: Asentamiento, m: MotivoDeSitio, conArticulo: string, f: number): [string, string] {
  const en = (q: Point, r: Point): boolean => Math.hypot(q.x - r.x, q.y - r.y) < 0.01;
  switch (m.tipo) {
    case 'fuera': return ['Fuera de la zona de la plaza', `La aldea va dentro de la zona de ${a.nombre ?? 'la plaza'}.`];
    case 'agua': return ['Ahí no hay tierra firme', 'Ni en el agua ni en las cumbres.'];
    case 'anillo': return ['Fuera del anillo de esta aldea', `Esta va ${m.desde > 0 ? `de ${n0(m.desde)} a` : 'hasta'} ${n0(m.hasta)} u de la plaza, y aquí queda a ${n0(m.d)} u.`];
    case 'pobre': return [`Tierra pobre para ${conArticulo}`, `Hace falta ${coma(m.minima)} de fertilidad, y aquí hay ${coma(f)}.`];
    case 'rio': return ['Pegada al río', 'Una aldea no puede pisar la orilla.'];
    case 'plaza': {
      const plaza = [...p.asentamientos, ...(p.asentamientosAvistados ?? [])].find((x) => en(x.posicion, m.centro));
      return [plaza?.nombre ? `Pegada a ${plaza.nombre}` : 'Pegada a una plaza', `Una aldea va a ${cifra(m.radio)} u de toda plaza, y esta queda a ${n0(m.d)} u.`];
    }
    case 'pueblo': {
      const pueblo = (p.pueblos ?? []).find((x) => en(x.posicion, m.centro));
      return [pueblo ? `Pegada a ${nombreSinNivel(pueblo)}` : 'Pegada a una obra de pueblo', `Una aldea va a ${cifra(m.radio)} u de todo pueblo o aldea, y esta queda a ${n0(m.d)} u.`];
    }
  }
}

/** La carta de la aldea en el punto tocado del mapa: cómo es la tierra, lo que daría y lo que cuesta; si no cabe, por qué. El camino hasta la plaza solo lo mira el motor. */
export function htmlCartaDeAldea(p: ProyeccionJugador, a: Asentamiento, cultivoId: Cultivo, punto: Point): string {
  const cult = cultivo(cultivoId), pr = reglasDePueblos(), mapa = estadoCliente.mapaCache?.mapa;
  const { fertilidadMinima, separacionAPlaza, separacionAPueblo } = reglasDeAldea();
  const sitio = mapa ? sitioDeAldea(mapa, zonaDeAldeaNueva(p, a), ocupadosParaAldea(p), fertilidadMinima, { plaza: separacionAPlaza, pueblo: separacionAPueblo }, capaDeCultivo(cult.id), punto) : null;
  const mejor = sitiosDeLaPlaza(p, a, cult.id)?.mejor ?? 0, motivo = sitio?.motivo ? textoDeMotivo(p, a, sitio.motivo, cult.conArticulo, sitio.f) : null;
  const { pueblos, obras } = fueraDe(p, a), numero = pueblos.filter(esAldea).length + obras.filter((o) => o.tipo === 'aldea').length + 1;
  const n1 = pr?.aldea?.niveles?.['1'], porGranja = pr?.aldea?.cultivos?.[cult.id]?.produccion, cien = (f: number): number => Math.round(f * 100);
  // la tierra en los colores del mapa, de la mínima a 1: el triángulo es este punto y la raya, la mejor de la zona
  const enBarra = (x: number): string => `${(Math.max(0, Math.min(1, (x - fertilidadMinima) / (1 - fertilidadMinima))) * 100).toFixed(1)}%`;
  const rampa = Array.from({ length: 8 }, (_, i) => `rgb(${colorDeFertilidad(fertilidadMinima + ((1 - fertilidadMinima) * i) / 7, fertilidadMinima).join(',')})`).join(',');
  const tierra = sitio && cult.granjas ? `<div class="vp-suelo"><b>Tierra de ${cien(sitio.f)} de 100</b><span style="background:linear-gradient(90deg,${rampa})">${mejor ? `<i style="left:${enBarra(mejor)}"></i>` : ''}${sitio.f >= fertilidadMinima ? `<u style="left:${enBarra(sitio.f)}"></u>` : ''}</span>${mejor ? `<small>${sitio.f >= mejor - 0.005 ? 'La mejor de la zona.' : `La mejor de la zona tiene ${cien(mejor)}.`}</small>` : ''}</div>` : '';
  const da = !n1 || motivo ? '' : !cult.granjas ? fila(dibujoA('vaca', 40), piezasDeAldea(cult, n1), 'Con su rebaño.')
    : sitio && porGranja ? fila(dibujoA(`r-${cult.produce}`, 40), `Daría ${cifra(Math.round(n1.granjas * porGranja * sitio.f * 10) / 10)} por minuto`, `${piezasDeAldea(cult, n1)}, con toda la gente.`) : '';
  return `${cabecera(cult.aldea, 'data-aldea-otro')}<div class="losa-cuerpo"><div class="escena">${dibujo(cult.id === 'ganado' ? 'o-aldeaGanado' : 'o-aldea')}${motivo ? lacre('No cabe', 'r') : ''}</div>
    ${motivo ? `<p class="vp-pista"><b class="vp-mal">${escapar(motivo[0])}.</b> ${escapar(motivo[1])}</p>` : `<p class="vp-pista">La ${numero}.ª aldea de ${escapar(a.nombre ?? 'la plaza')}, a ${n0(distancia(punto, a.posicion))} u.</p>`}
    ${tierra}${da}${motivo ? '' : `<div class="vp-pagar">${precio(a, costeDeAldeaNueva() ?? {})}${n1 ? reloj(duracion(n1.obraMinutos)) : ''}<small>Con su carro</small></div>`}</div>
    <div class="losa-pie">${motivo ? '' : acto('Marcar aquí', 'data-aldea-colocar', { id: 'o-aldea', clase: 'fuerte' })}${acto('Otro punto', 'data-aldea-otro')}</div>`;
}

// ---------------------------------------------------------------- mapa: pintar, seleccionar y fichas

const COLOR_AJENO = '#9a927f';

const COLOR_REBELDES = '#15110e';
/** El anillo y la llama de un incidente sobre su icono del mapa: naranja en resistencia, rojo en ocupación. */
function marcaDeIncidente(ctx: CanvasRenderingContext2D, x: number, y: number, tam: number, tipo: 'resistencia' | 'ocupacion'): void {
  const r = tam * 0.62;
  ctx.save();
  ctx.lineWidth = Math.max(2, tam * 0.14);
  ctx.strokeStyle = tipo === 'ocupacion' ? '#c9402f' : '#df8530';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.stroke();
  // la llama, arriba a la derecha
  const fx = x + r * 0.9, fy = y - r * 0.9, f = tam * 0.42;
  ctx.fillStyle = '#f0a040';
  ctx.strokeStyle = '#1a120c';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx, fy - f);
  ctx.bezierCurveTo(fx + f * 0.9, fy - f * 0.3, fx + f * 0.7, fy + f * 0.8, fx, fy + f * 0.8);
  ctx.bezierCurveTo(fx - f * 0.7, fy + f * 0.8, fx - f * 0.8, fy - f * 0.1, fx, fy - f);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Pinta pueblos (casa; granero si es aldea) y obras (martillo, más tenue). Los propios en el color de tu Facción. */
export function dibujarPueblosYObras(ctx: CanvasRenderingContext2D, p: ProyeccionJugador, escala: number, k: number): void {
  const color = (madreId: string, propio: boolean): string => {
    if (!propio) {
      const f = p.asentamientosAvistados?.find((a) => a.id === madreId)?.faccionId;
      return f ? faccionColor(f, p.facciones) : COLOR_AJENO;
    }
    return faccionColor(p.faccionId ?? '', p.facciones);
  };
  // ocupado: de la bandera rebelde (negra); en resistencia: el suyo, con su anillo de brasa (`marcaDeIncidente`)
  const deIncidente = (x: PuebloDeMapa | AvanzadaDeMapa, propio: string): string => (ocupada(x) ? COLOR_REBELDES : propio);
  for (const x of p.pueblos ?? []) {
    dibujarIconoMapa(ctx, esAldea(x) ? 'aldea' : 'pueblo', x.posicion.x * escala, x.posicion.y * escala, 14 * k, deIncidente(x, color(x.madreId, x.propio)));
    if (x.incidente) marcaDeIncidente(ctx, x.posicion.x * escala, x.posicion.y * escala, 14 * k, x.incidente.tipo);
  }
  for (const x of p.avanzadas ?? []) {
    ctx.save();
    if (x.enRuinas) ctx.globalAlpha = 0.5;
    dibujarIconoMapa(ctx, 'avanzada', x.posicion.x * escala, x.posicion.y * escala, (11 + 2 * x.etapa) * k, deIncidente(x, color(x.madreId, x.propia)));
    if (x.incidente) marcaDeIncidente(ctx, x.posicion.x * escala, x.posicion.y * escala, (11 + 2 * x.etapa) * k, x.incidente.tipo);
    ctx.restore();
  }
  ctx.save();
  for (const o of p.obrasDeMapa ?? []) {
    if (o.tipo === 'mejoraAldea') continue; // la aldea ya se pinta; su mejora se ve en su ficha
    ctx.globalAlpha = o.terminaEn !== undefined ? 0.9 : 0.6;
    dibujarIconoMapa(ctx, 'obra', o.posicion.x * escala, o.posicion.y * escala, 13 * k, color(o.madreId, o.propia));
  }
  ctx.restore();
}

/** Los pueblos, avanzadas y obras bajo el clic, del más cercano al más lejano. Con columna, el clic además la lleva hacia el pueblo, la avanzada o
 * la obra propia sin terminar. */
export function pueblosYObrasBajoElClic(p: ProyeccionJugador, punto: Point): ObjetoBajoElClic[] {
  const conColumna = !!miColumna(p);
  return [
    ...(p.obrasDeMapa ?? []).filter((o) => o.tipo !== 'mejoraAldea').map((o) => ({ tipo: 'obraMapa', id: o.id, d: distancia(o.posicion, punto), o })),
    ...(p.pueblos ?? []).map((x) => ({ tipo: 'puebloMapa', id: x.id, d: distancia(x.posicion, punto), o: undefined, posicion: x.posicion })),
    ...(p.avanzadas ?? []).map((x) => ({ tipo: 'avanzadaMapa', id: x.id, d: distancia(x.posicion, punto), o: undefined, posicion: x.posicion })),
  ].filter((c) => c.d < agarre(12)).sort((a, b) => a.d - b.d).map((c) => {
    // Con columna, el clic lleva hacia el pueblo o la avanzada (como a una plaza) y a una obra propia sin terminar (para entregar a su puerta).
    const destino = c.o ? (c.o.propia && !c.o.terminaEn ? c.o.posicion : undefined) : c.posicion;
    const ir = destino && conColumna ? { tipo: 'punto' as const, punto: destino } : undefined;
    return { tipo: c.tipo, id: c.id, ...(ir ? { ir } : {}) };
  });
}

const ETAPA_AVANZADA: Record<number, string> = { 1: 'Atalaya', 2: 'Fuerte', 3: 'Ciudadela' };
/** Lo que es una avanzada por su etapa, y una obra de mapa por su tipo (para la lista de qué hay bajo un clic). */
export const nombreDeAvanzada = (etapa: number): string => ETAPA_AVANZADA[etapa] ?? 'Avanzada';
/** El nombre de una obra de mapa: la mejora de un extractor dice de qué y a qué nivel («Mejora de la mina a nivel 2»). */
export function nombreDeObra(o: ObraDeMapa, p: ProyeccionJugador | null | undefined = estadoCliente.proyeccionUltima): string {
  const x = o.tipo === 'mejoraAldea' ? (p?.pueblos ?? []).find((y) => y.id === o.destinoId) : undefined;
  if (x && !esAldea(x)) return `Mejora de ${x.tipo === 'cantera' ? 'la cantera' : 'la mina'} a nivel ${nivelDePueblo(x) + 1}`;
  const c = aldeaDeObra(o);
  return c ? `Obra de ${c.aldea.toLowerCase()}` : NOMBRE_OBRA[o.tipo] ?? 'Obra';
}

/** La obra pendiente de la avanzada (mejora o reparación) o de la aldea (subida de nivel) `destinoId`, si la hay. */
export const obraSobre = (p: ProyeccionJugador, destinoId: string): ObraDeMapa | undefined =>
  (p.obrasDeMapa ?? []).find((o) => o.destinoId === destinoId && (o.tipo === 'mejoraAvanzada' || o.tipo === 'reparacion' || o.tipo === 'mejoraAldea'));

/** «Atacar» un pueblo o una avanzada ajenos (no de una Facción aliada ni vasalla), y «La batalla» si ya la hay; con el motivo si aún no se puede. */
function puertaDeAtaque(p: ProyeccionJugador, x: { madreId: string; posicion: Point; batallaId?: string }, propio: boolean, c: ContextoFicha): AccionPuerta[] {
  const acciones: AccionPuerta[] = [];
  if (x.batallaId && (p.batallas ?? []).some((b) => b.battleId === x.batallaId)) acciones.push({ id: 'batalla', etiqueta: 'La batalla', icono: 'batalla', titulo: 'Abre la batalla: desde ella te unes a un lado.' });
  if (propio || faccionAmiga(p, madreDe(p, x).faccionId) || x.batallaId) return acciones;
  const { distancia: d, impide } = c.alcance(x.posicion, true);
  if (d === null) return acciones;
  acciones.push({ id: 'atacar', etiqueta: 'Atacar', icono: 'batalla', principal: true, motivo: impide || undefined });
  return acciones;
}

/** Lo que le pasa a un pueblo o a una avanzada: la atacan, está en resistencia, la tienen los rebeldes o está en ruinas. */
const rasgosDe = (x: PuebloDeMapa | AvanzadaDeMapa): string => rasgos(
  Boolean(x.batallaId) && rasgo('batalla', 'La están atacando'),
  x.incidente !== undefined && (x.incidente.tipo === 'resistencia' ? rasgo('levanta', 'En resistencia') : rasgo('levanta', 'La tienen los rebeldes', [`Gravedad ${x.incidente.gravedad} de 4.`])),
  'enRuinas' in x && x.enRuinas && rasgo('ruinas', 'En ruinas'),
);

/** «Recuperar» a la puerta de una estructura ocupada de tu Facción: apagado, con el motivo, hasta que tu columna esté en su puerta. */
function accionRecuperar(p: ProyeccionJugador, x: PuebloDeMapa | AvanzadaDeMapa): AccionPuerta[] {
  if (!ocupada(x) || !('propio' in x ? x.propio : x.propia)) return [];
  return [{ id: 'recuperar', etiqueta: 'Recuperar', icono: 'batalla', principal: true, motivo: motivoSinRecuperar(p, x) || undefined, titulo: 'Lanza la lucha contra los rebeldes: 30 segundos de convocatoria para que se unan los héroes de tu Facción y sus aliadas.' }];
}

function cablearAtaque(cont: HTMLElement, p: ProyeccionJugador, x: { id: string; batallaId?: string }, tipo: 'pueblo' | 'avanzada', c: ContextoFicha): void {
  cablearOrden(cont, '[data-puerta="recuperar"]', c, 'recuperarEstructura', { heroeId: p.heroeId, [`${tipo}Id`]: x.id }, () => c.aviso('Lanzas la recuperación: 30 segundos para que se unan.'));
  cablearOrden(cont, '[data-puerta="atacar"]', c, 'atacar', { heroeId: p.heroeId, objetivo: { tipo, id: x.id } }, () => c.aviso(tipo === 'pueblo' ? 'Atacas el pueblo.' : 'Atacas la avanzada.'));
  cont.querySelector('[data-puerta="batalla"]')?.addEventListener('click', () => { if (x.batallaId) c.verBatalla(x.batallaId); });
}

/** La carta de una avanzada: qué es, de qué plaza, qué le pasa, su obra y lo que se hace a su puerta. */
export const FICHA_AVANZADA: FichaMapaExtra = {
  tipo: 'avanzadaMapa',
  buscar: (p, id) => (p.avanzadas ?? []).find((x) => x.id === id),
  html: (p, x: AvanzadaDeMapa, c) => {
    const puerta = puertaDeAvanzada(p, x, c.ejecutar, c.repintar), madre = madreDe(p, x), obra = fichaDeObra(p, obraSobre(p, x.id));
    return htmlFicha(p, {
      titulo: nombreDeAvanzada(x.etapa), escena: dibujo(dibujoDeAvanzada(x.etapa)), faccionId: madre.faccionId, sello: selloDe(p, x.propia ? p.faccionId : madre.faccionId),
      dice: [`De ${escapar(nombrePlaza(p, x.madreId))}.`, lejania(p, x.posicion)],
      cuerpo: `${rasgosDe(x)}${obra.cuerpo}`,
      lugar: x.posicion, acciones: [...puerta.acciones, ...obra.acciones, ...accionRecuperar(p, x), ...puertaDeAtaque(p, x, x.propia, c)], motivo: puerta.nota,
    });
  },
  cablear: (cont, p, x: AvanzadaDeMapa, c) => {
    cablearOrden(cont, '[data-puerta="entrar"]', c, 'entrarEnAvanzada', { heroeId: p.heroeId, avanzadaId: x.id });
    cablearOrden(cont, '[data-puerta="viveres"]', c, 'repostar', { heroeId: p.heroeId, lugarId: x.id });
    cablearObra(cont, p, obraSobre(p, x.id), c);
    cablearAtaque(cont, p, x, 'avanzada', c);
  },
  ventanas: (p, x: AvanzadaDeMapa, c) => puertaDeAvanzada(p, x, c.ejecutar, c.repintar).ventanas,
};

export const FICHA_PUEBLO: FichaMapaExtra = {
  tipo: 'puebloMapa',
  buscar: (p, id) => (p.pueblos ?? []).find((x) => x.id === id),
  html: (p, x: PuebloDeMapa, c) => {
    const entrar = puertaDePueblo(p, x), obra = fichaDeObra(p, obraSobre(p, x.id)), madre = madreDe(p, x);
    const ventanas: AccionPuerta[] = [];
    if (x.propio && !ocupada(x) && columnaALaPuerta(p, x.posicion)) ventanas.push({ id: 'guarnicion', etiqueta: 'Guarnición', icono: 'defensa', ventana: true, titulo: 'Deja o recoge tropa de tu columna sin entrar.' });
    if (cargaALaPuerta(p, x)) ventanas.push({ id: 'almacen', etiqueta: 'Almacén', icono: 'e-almacen', ventana: true, titulo: 'Pasa bienes entre el almacén del pueblo y el carro de tu columna sin entrar.' });
    return htmlFicha(p, {
      titulo: nombreDePueblo(x), escena: dibujo(esAldea(x) ? dibujoDePueblo(x) : 'o-pueblo'), faccionId: madre.faccionId, sello: selloDe(p, x.propio ? p.faccionId : madre.faccionId, 'Tuyo'),
      dice: [`De ${escapar(nombrePlaza(p, x.madreId))}.`, lejania(p, x.posicion), x.propio && x.fertilidad !== undefined && `Fertilidad ${x.fertilidad.toFixed(2).replace('.', ',')}.`],
      cuerpo: `${x.propio ? rasgos(rasgo('caravana', x.carroId ? 'Su carro lleva a la plaza' : 'Sin carro de acarreo', [], Boolean(x.carroId))) : ''}${rasgosDe(x)}${obra.cuerpo}`,
      lugar: x.posicion, acciones: [...entrar.acciones, ...obra.acciones, ...ventanas, ...accionRecuperar(p, x), ...puertaDeAtaque(p, x, x.propio, c)], motivo: entrar.nota,
    });
  },
  cablear: (cont, p, x: PuebloDeMapa, c) => {
    cablearOrden(cont, '[data-puerta="entrar"]', c, 'entrarEnPueblo', { heroeId: p.heroeId, puebloId: x.id });
    cablearObra(cont, p, obraSobre(p, x.id), c);
    cablearAtaque(cont, p, x, 'pueblo', c);
  },
  ventanas: (p, x: PuebloDeMapa, c) => {
    const ventanas: Record<string, () => VentanaPuerta> = {};
    // la guarnición de un pueblo o una aldea de tu Facción, con la columna a su puerta (motor 906fb24: guarnecerPueblo / retirarDePueblo)
    if (x.propio && !ocupada(x) && columnaALaPuerta(p, x.posicion)) {
      ventanas.guarnicion = () => ventanaDeGuarnicion(p, x, c.ejecutar);
    }
    if (cargaALaPuerta(p, x)) {
      ventanas.almacen = () => ventanaDeTrasvase(p, [sitioDelPueblo(x)], c.ejecutar, c.repintar);
    }
    return ventanas;
  },
};

/** ¿«Almacén» a la puerta del pueblo? En uno de tu Facción, el Líder de su columna a la puerta, con algo que sacar o algo que dejarle (lo que
 * produce, en el carro) (motor 2026-11-19, nucleo 0.50.0). */
function cargaALaPuerta(p: ProyeccionJugador, x: PuebloDeMapa): boolean {
  const mi = miColumna(p);
  if (!x.propio || ocupada(x) || mi === undefined || !(mi.participantes.length === 1 || mi.liderId === p.heroeId) || !columnaALaPuerta(p, x.posicion)) return false;
  const suyos = produce(x);
  return Object.values(x.almacen).some((n) => n >= 1) || Object.entries(mi.suministro ?? {}).some(([r, n]) => n >= 1 && suyos.includes(r));
}

/** El almacén del pueblo para la ventana «Almacén» (a la puerta y dentro). */
export function sitioDelPueblo(x: PuebloDeMapa) {
  return sitioDePueblo(x, nombreSinNivel(x), produce(x));
}

/** «Entrar» en el pueblo: con tu columna a su puerta, en uno de tu Facción o de una aliada o vasalla (el acceso es el de la plaza madre). Entra
 * el que va solo; un ejército, por orden de su Líder. Si aún no se puede, no hay botón y la nota dice por qué. */
function puertaDePueblo(p: ProyeccionJugador, x: PuebloDeMapa): { acciones: AccionPuerta[]; nota: string } {
  const mi = miColumna(p);
  if (!mi || ocupada(x) || !(x.propio || faccionAmiga(p, madreDe(p, x).faccionId)) || !columnaALaPuerta(p, x.posicion)) return { acciones: [], nota: '' };
  const solo = mi.participantes.length === 1;
  if (!solo && mi.liderId !== p.heroeId) return { acciones: [], nota: 'Solo el Líder hace entrar al ejército.' };
  return { acciones: [{ id: 'entrar', etiqueta: solo ? 'Entrar' : 'Entrar con el ejército', icono: 'puerta', principal: true }], nota: '' };
}

/** ¿Cancela esta obra a su puerta? La de un pueblo o una aldea (levantarlo o su subida de nivel, motor 2026-11-19, Víctor: «estando parado en la
 * construcción junto al botón de entregar materiales»): el Gobernador o el Maestro de Obras de la madre, con su columna a la puerta. Las de una
 * avanzada se cancelan desde la plaza. */
function cancelaObraALaPuerta(p: ProyeccionJugador, o: ObraDeMapa): boolean {
  return o.propia && (o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'mejoraAldea') && gestionaLaMadre(p, o.madreId) && columnaALaPuerta(p, o.posicion);
}

/** Lo de una obra en su carta y en la del pueblo o la avanzada que mejora: lo entregado de cada material, lo que llevas tú y, a su puerta, entregarlo o cancelarla. */
export function fichaDeObra(p: ProyeccionJugador, o: ObraDeMapa | undefined, conNombre = true): { cuerpo: string; acciones: AccionPuerta[] } {
  if (!o?.propia) return { cuerpo: '', acciones: [] };
  const mi = miColumna(p), filas = Object.entries(o.requerido), hay = ([r, n]: [string, number]): number => Math.min(n, o.entregado[r] ?? 0), levantando = o.terminaEn !== undefined;
  const pedido = filas.reduce((t, [, n]) => t + n, 0), hecho = pedido ? filas.reduce((t, f) => t + hay(f), 0) / pedido : 1;
  const material = ([r, n]: [string, number]): string => {
    const dado = hay([r, n]), llevas = Math.floor(mi?.suministro?.[r] ?? 0);
    return `<div class="mu-material">${dibujo(`r-${r}`)}<span><b>${escapar(RECURSO_NOMBRE[r] ?? r)}</b>${dado < n && mi ? `<small${llevas >= n - dado ? ' class="si"' : ''}>Llevas ${miles(llevas)}</small>` : ''}</span><b>${miles(dado)} de ${miles(n)}</b></div>`;
  };
  const mejora = o.tipo === 'mejoraAldea', acciones: AccionPuerta[] = [];
  if (!levantando) acciones.push({ id: 'entregar', etiqueta: 'Entregar', icono: 'alijo', principal: true, titulo: 'Entrega lo que falta de lo que llevas: primero el carro, luego las caravanas enganchadas.',
    motivo: !mi ? 'Hace falta tu columna con los materiales.' : columnaALaPuerta(p, o.posicion) ? undefined : 'Acércate a la obra.' });
  if (cancelaObraALaPuerta(p, o)) acciones.push({ id: 'cancelar', etiqueta: mejora ? 'Cancelar la mejora' : 'Cancelar la obra', icono: 'ruinas', titulo: `${mejora ? 'El pueblo sigue en su nivel. ' : ''}Lo entregado no se devuelve.` });
  return { acciones, cuerpo: `<div class="mu-obra">${conNombre ? `<b>${escapar(nombreDeObra(o, p))}</b>` : ''}<span>${levantando ? `Lista en ${textoEnTiempoReal(o.terminaEn! - p.instante)}` : `Materiales entregados: ${Math.floor(hecho * 100)} %`}</span>${levantando ? '' : adobes(hecho)}${filas.map(material).join('')}</div>` };
}

function cablearObra(cont: HTMLElement, p: ProyeccionJugador, o: ObraDeMapa | undefined, c: ContextoFicha): void {
  if (!o) return;
  cablearOrden(cont, '[data-puerta="entregar"]', c, 'entregarEnObra', { heroeId: p.heroeId, obraId: o.id, materiales: {} });
  cont.querySelector('[data-puerta="cancelar"]')?.addEventListener('click', async () => {
    const mejora = o.tipo === 'mejoraAldea';
    if (!await confirmar(mejora ? 'El pueblo sigue en su nivel y produciendo. Lo entregado no se devuelve.' : 'Lo entregado no se devuelve.', { titulo: mejora ? '¿Cancelar la mejora?' : '¿Cancelar la obra?', aceptar: mejora ? 'Cancelar la mejora' : 'Cancelar la obra', cancelar: 'Volver', peligro: true })) return;
    c.fallo(await c.ejecutar('cancelarObra', { heroeId: p.heroeId, obraId: o.id }));
  });
}

export const FICHA_OBRA: FichaMapaExtra = {
  tipo: 'obraMapa',
  buscar: (p, id) => (p.obrasDeMapa ?? []).find((o) => o.id === id),
  html: (p, o: ObraDeMapa) => {
    const madre = madreDe(p, o);
    return htmlFicha(p, {
      titulo: nombreDeObra(o, p), escena: dibujo('o-obra'), faccionId: madre.faccionId, sello: selloDe(p, o.propia ? p.faccionId : madre.faccionId),
      dice: [`De ${escapar(nombrePlaza(p, o.madreId))}.`, lejania(p, o.posicion), !o.propia && 'Aún no se puede atacar.'], lugar: o.posicion, ...fichaDeObra(p, o, false),
    });
  },
  cablear: (cont, p, o: ObraDeMapa, c) => cablearObra(cont, p, o, c),
};

// ---------------------------------------------------------------- dentro del pueblo
// Motor fd9cd58 (Economia_Construccion §14.0.1): dentro, el ciudadano de la Facción de la madre gestiona con la COLUMNA con la que entró. Las
// órdenes no llevan héroe (es el de la cuenta):
//   guarnecerPueblo / retirarDePueblo { puebloId, escuadronIds }   escuadras de la columna a la guarnición (cupo de Liderazgo por héroe) y vuelta
//   cargarDePueblo / dejarEnPueblo   { puebloId, recurso, cantidad } del almacén local al carro de la columna y vuelta (solo lo que el pueblo produce)
//   asignarEscolta / quitarEscolta   sobre su carro de acarreo, con escuadras de la columna (el cupo, el del Mercado de la madre)
//   mejorarAldea                     el Gobernador o el Maestro de Obras de la madre, residente en ella (la aldea o, desde c1ad93d, el extractor)
// El corral y el rebaño siguen solos, y el carro de acarreo se repone solo.

/** El pueblo en el que está el héroe, si está dentro de uno. */
export function puebloActual(p: ProyeccionJugador): PuebloDeMapa | undefined {
  const u = p.heroe.ubicacion;
  return u.tipo === 'pueblo' ? (p.pueblos ?? []).find((x) => x.id === u.puebloId) : undefined;
}

/** Lo que produce el pueblo (lo único que se le puede dejar, `Pueblo::recursos` del motor): la aldea, lo de sus granjas y, si lleva corrales (la
 * ganadera, desde el motor 3d05872), lo de su rebaño (piel, carne y leche); un extractor, lo que guarda su almacén. */
export function produce(x: PuebloDeMapa): string[] {
  if (!esAldea(x)) return Object.keys(x.almacen).filter((r) => r);
  const c = cultivo(cultivoDe(x));
  const rebano = c.corrales ? ['piel', 'carne', 'leche'] : [];
  return [...new Set([...(c.granjas ? [c.produce] : []), ...rebano])];
}

/** El rebaño de una aldea como un vaso micénico (Víctor 2026-12-17): cada corral con una vaca por cabeza, la raya roja del pie de cría, las que
 * faltan para llegar a ella en perfil rojo a trazos y, por encima, el sitio de las que se sacrifican; y lo que está pasando ahora. Las cabezas se
 * reparten entre los corrales solo para pintarlas (el motor no las lleva por corral). */
/** `nombre` llega ya escapado. */
export function htmlRebano(cabezas: number, nombre: string, esp: Especie, corrales: number, lleno: boolean): string {
  const pie = esp.pieDeCriaPorCorral * corrales, tope = esp.topePorCorral * corrales, enteras = Math.floor(cabezas);
  const estado = enteras < pie ? ['Faltan ' + (pie - enteras) + ' para el pie', 'Todo lo que nace se queda en el rebaño: hasta llegar a la raya solo da leche.']
    : lleno ? ['No se sacrifica', 'El almacén está lleno: el rebaño crece hasta el tope. Cuando el carro lo vacíe, las que sobran se sacrifican.']
    : ['Se sacrifica lo que nace', 'Pie completo: cada cabeza que nace de más entra en el almacén como piel y carne.'];
  const vaca = (c: string): string => `<svg viewBox="0 0 32 22" class="${c}"><use href="#rebano-vaca"/></svg>`;
  const corral = (i: number): string => {
    const n = Math.floor(enteras / corrales) + (i < enteras % corrales ? 1 : 0);
    const reses = Array.from({ length: esp.topePorCorral }, (_, k) => (k === esp.pieDeCriaPorCorral ? `<i class="rebano-raya"><span>pie de cría ${esp.pieDeCriaPorCorral}</span></i><small>Las que sobran: se sacrifican</small>` : '')
      + vaca(k < n ? 'viva' : k < esp.pieDeCriaPorCorral ? 'falta' : 'libre')).join('');
    return `<div class="rebano-corral"><h5><span>Corral ${i + 1}</span><span>${n} / ${esp.topePorCorral}</span></h5><small>Pie de cría: se guardan para criar</small><div class="rebano-reses">${reses}</div></div>`;
  };
  const da = Object.entries(esp.productos).map(([r, k]) => `${k} de ${(RECURSO_NOMBRE[r] ?? r).toLowerCase()}`).join(', ');
  return `<div class="rebano-vaso">
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="rebano-vaca" viewBox="0 0 32 22"><path d="M5 8 q2-3 8-3 h9 q3 0 4.5 -1.5 l1.5 -2 l.6 2.4 q2.6 .6 2.4 3.2 l-2 1.2 q-.8 2 -2.6 2.4 v2.3 q0 2-1.4 2.4 v4.6 h-1.8 l-.4-4.2 h-8.6 l-.6 4.2 h-1.8 v-4.6 q-2-.6-2.6-2.8 q-1.6 1.4-2.8 5 l-1-.4 q.6-3.6 2.4-6.6 q-.6-1.4 1-3.6z"/></symbol></svg>
    <div class="rebano-cab"><div><div class="rebano-kick">Rebaño ${nombre}</div><div class="rebano-num">${enteras}<small>cabezas</small></div><div>pie de cría ${pie} · tope ${tope}</div></div>
      <div class="rebano-estado"><b>${estado[0]}</b>${estado[1]}</div></div>
    <div class="rebano-corrales">${Array.from({ length: corrales }, (_, i) => corral(i)).join('')}</div>
    <div class="rebano-flujo"><div><b>Vivas → leche</b>Cada cabeza viva da leche cada minuto.</div>
      <div class="${enteras < pie || lleno ? 'apagado' : ''}"><b>Las que sobran → sacrificio</b>Cada cabeza da ${da}.</div></div>
  </div>`;
}

/** El rebaño de esa aldea en su vaso; nada si no lo lleva o aún no llegan sus reglas. */
export function rebanoEnVaso(x: PuebloDeMapa): string {
  const especie = x.rebano && bloqueDeDatos<Record<string, Especie>>('ESPECIES', alLlegarDatos)?.[x.rebano.especie], corrales = reglasDePueblos()?.aldea?.niveles?.[String(nivelDePueblo(x))]?.corrales;
  const lleno = x.capacidad > 0 && Object.values(x.almacen).reduce((t, n) => t + n, 0) >= x.capacidad;
  return x.rebano && especie && corrales ? htmlRebano(x.rebano.cabezas, escapar(x.rebano.especie), especie, corrales, lleno) : '';
}

// ---------------------------------------------------------------- avanzadas: se colocan desde el mapa (decisión de Víctor, 2026-10-29)
// Desde 0.148.0, como la aldea (Víctor, 2026-11-04): el Gobernador o el Maestro de Obras de la madre, residente y dentro, elige el sitio en el mapa desde
// Territorio (`colocarAvanzada { asentamientoId, heroeId, posicion }`), dentro de la zona de la madre. Deja una obra que se levanta como la de un pueblo:
// se le entregan los materiales a su puerta con una columna.

export const esDeMiFaccion = (p: ProyeccionJugador, a: Asentamiento): boolean => Boolean(p.faccionId) && a.faccionId === p.faccionId;


