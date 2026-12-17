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
//   plaza      la subpestaña «Territorio» del Centro urbano (lo que hay en su zona y sus pueblos) (`SUBPESTANA_PUEBLOS`): cupo, lista, marcar, mejorar, reponer carro, destruir;
//              con aire de juego (2026-11-02): la zona en fichas con casillas, cada pueblo y cada obra en su tarjeta y el marcar en dos cartas
//   mapa       los pueblos y las obras se pintan (`dibujarPueblosYObras`) y se seleccionan (`pueblosYObrasBajoElClic`, fichas `FICHA_PUEBLO`/`FICHA_OBRA`)
//   ascenso    la subida de nivel de la plaza (el nivel 2 pide un pueblo activo, aldea o extractor) se pinta en `panelCentro.ts`
//   dentro     se entra en un pueblo activo como de visita, con la columna entera (`entrarEnPueblo` / `salirDePueblo`); dentro se gestiona con esa
//              columna (las partes de `pestanasDePueblo`): guarnición, carga, escolta del carro de acarreo y mejora del pueblo. La escolta también se cede desde la plaza.
import { chipLiderazgo } from './liderazgo';
import { bloqueDeDatos, catalogoDeCaravanas, catalogoDeTecnologia, radioDePuerta, techosDeZona, type ProyeccionJugador } from '../apiCliente';
import { distanciaAlBorde } from './puerta';
import { estadoCliente, textoEnTiempoReal } from './estadoCliente';
import { EDIFICIO_NOMBRE, RECURSO_ICONO, RECURSO_NOMBRE, faccionColor } from '../paletas';
import { iconoEdificio } from './iconosEdificio';
import type { Asentamiento, AvanzadaDeMapa, Caravana, ObraDeMapa, Point, PuebloDeMapa } from '../tiposDominio';
import type { FichaDeIncidente } from './ordenPublico';
import { claseDe, claseDeIncidente, htmlBotonRecuperar, htmlIncidente, motivoSinRecuperar, ocupada } from './incidentes';
import { ayuda } from './ayuda';
import { agarre } from './agarre';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { dibujarIconoMapa } from '../mundo/iconosMapa';
import { capaDe, capaDeCultivo, esCultivo, sitioDeAldea, sitiosDeAldea, type Cultivo, type MotivoDeSitio, type OrillaDeAldea, type SitiosDeAldea } from '../mundo/fertilidad';
import { colorDeFertilidad } from '../mundo/capasDelMapa';
import { radioDelMapa } from '../mundo/tamanos';
import { NOMBRE_DE_CULTIVO } from './capasMapa';
import type { ContextoFicha, ContextoPlaza, FichaMapaExtra, ObjetoBajoElClic, SubpestanaPlaza } from './ganchos';
import { cablearEscolta, escolta, htmlMercenariosPuestos, puntosDeEscoltaDelCarro } from './panelMercado';
import type { Ejecutar } from './panelCarro';
import { nombreDeHeroe } from './nombres';
import { confirmar } from './dialogo';
import { cartaDeEscuadra, candidataDeEscuadra } from './tropaConColor';
import { ICONO_CARRETA, barraAvance, barraDeRitmo, chipRinde, chipsDeCoste, duracion, medallonNivel } from './juegoVisual';
import { mostrar as mostrarAviso } from './avisos';
import { cablearPuertaDeAvanzada, claveDeEtapa, faccionAmiga, iconoDeAvanzada, htmlEleccionDeTropa, madreDe, nombreDeEtapa, puertaDeAvanzada, reglasDeObra as reglasDeObraDeAvanzada } from './avanzadas';
import { htmlAccionesPuerta, type AccionPuerta, type VentanaPuerta } from './accionesPuerta';
import { cablearAlmacenes, cablearAlmacenPuerta, htmlAlmacenPuerta, htmlAlmacenes, sitioDePueblo } from './almacenPuerta';
import { tieneCargoEnPlaza } from './cargosPlaza';
import { recursoDeExtractor } from '../motor/proyeccion';
import { nombreDeTecnologia } from './aedas';
import { textoComida } from './consumoPausado';
import { olvidarEdicion } from './repintado';
import { cablearMercenariosGuarnicion, htmlMercenariosGuarnicion } from './mercenarios';

type Escapar = (valor: string) => string;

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
function cultivo(id: Cultivo): (typeof CULTIVOS)[number] {
  const base = CULTIVOS.find((c) => c.id === id) ?? CULTIVOS[0]!;
  const datos = params()?.aldea?.cultivos?.[id];
  return datos ? { ...base, produce: datos.produce, nivelMadre: datos.nivelMadre, corrales: datos.corrales, granjas: datos.granjas ?? true } : base;
}
/** Lo que tiene una aldea en un nivel, según lo que lleva su cultivo: «2 granjas», «1 corral» (la ganadera). */
function piezasDeAldea(c: (typeof CULTIVOS)[number], n: { granjas: number; corrales: number }): string {
  const cuenta = (k: number, uno: string, varios: string): string => `${k} ${k === 1 ? uno : varios}`;
  return [c.granjas ? cuenta(n.granjas, 'granja', 'granjas') : '', c.corrales ? cuenta(n.corrales, 'corral', 'corrales') : ''].filter(Boolean).join(' y ');
}
/** El cultivo de una aldea; sin el dato, trigo (las de antes de la tanda 69). */
const cultivoDe = (x: PuebloDeMapa): Cultivo => (esCultivo(x.cultivo) ? x.cultivo : 'trigo');
interface Especie { topePorCorral: number; pieDeCriaPorCorral: number; crecimientoPorHora: number; productos: Record<string, number> }

/** Los tipos de nodo que admiten un pueblo extractor (el ganado ya no: sale de las aldeas). */
const NODOS_EXTRAIBLES = new Set(['piedra', 'cobre', 'estano', 'hierro', 'oro']);
const ESPECIE_NOMBRE: Record<string, string> = { vacuno: 'vacuno' };

const distancia = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const n0 = (v: number): string => String(Math.floor(v));
/** «15» o «7,5»: la cifra de una distancia con su coma decimal si la tiene. */
const cifra = (v: number): string => String(v).replace('.', ',');
const listaRecursos = (r: Record<string, number>): string =>
  Object.entries(r).filter(([, n]) => n > 0).map(([k, n]) => `${Math.ceil(n)} ${RECURSO_NOMBRE[k] ?? k}`).join(', ');
/** El carro de acarreo con su buey (un carro básico de la flota), que toda obra de pueblo se lleva además de lo suyo. */
function costeCarro(): Record<string, number> | undefined {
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
const tipoSinNivel = (x: PuebloDeMapa): string => (esAldea(x) ? cultivo(cultivoDe(x)).aldea : EDIFICIO_NOMBRE[x.tipo] ?? x.tipo);
/** Su nombre propio (Peticiones del playtest §6) o, si no llega, su tipo. */
const nombreSinNivel = (x: PuebloDeMapa): string => x.nombre || tipoSinNivel(x);
/** El nombre de un pueblo con su nivel, si llega: la aldea y, desde el motor c1ad93d, también la Cantera y las minas. */
export function nombreDePueblo(x: PuebloDeMapa): string {
  return `${nombreSinNivel(x)}${x.nivelAldea ? ` (nivel ${x.nivelAldea})` : ''}`;
}
/** El nivel de un pueblo; sin el dato (un extractor de antes del motor c1ad93d), 1. */
const nivelDePueblo = (x: PuebloDeMapa): number => x.nivelAldea ?? 1;
const NOMBRE_OBRA: Record<ObraDeMapa['tipo'], string> = {
  pueblo: 'Obra de pueblo', aldea: 'Obra de aldea', mejoraAldea: 'Mejora de aldea', avanzada: 'Obra de avanzada', mejoraAvanzada: 'Mejora de avanzada', reparacion: 'Reparación de avanzada',
};

// ---------------------------------------------------------------- los niveles de la Cantera y las minas (motor c1ad93d, 2026-11-10)
// Suben del 1 al 3 con la orden de la aldea (`mejorarAldea { heroeId, puebloId }`), la del Gobernador o el Maestro de Obras de la madre, y solo si
// la madre tiene ya el nivel operativo que pide el siguiente (`PUEBLOS_EXTRACTORES.extractor.niveles.N.nivelMadre`; si no, `pueblo.nivel_insuficiente`).
// La mejora deja una obra de materiales (`ObraDeMapa` `mejoraAldea` con `destinoId` = el pueblo), como la de la aldea; mientras, saca con su nivel de antes.

/** El nivel `n` de la Cantera y las minas, de los datos de juego. */
const nivelDeExtractor = (n: number): NivelExtractor | undefined => params()?.extractor?.niveles?.[String(n)];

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
function madreQueFaltaParaSubir(x: PuebloDeMapa, madre: { nivel: number; nivelActual?: number } | undefined): { nivel: number; pide: number; rinde: number } | undefined {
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
function textoMedia(x: PuebloDeMapa): string {
  const r = recursoDeExtractor(x.tipo);
  const ritmo = x.produccion?.[r] ?? 0;
  const nodo = x.nodoId ? estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === x.nodoId)?.cantidadInicial : undefined;
  const cooldown = bloqueDeDatos<{ metales?: { cooldownMinutos?: number } }>('REGENERACION_NODOS', alLlegarDatos)?.metales?.cooldownMinutos;
  const media = esAldea(x) ? undefined : mediaDeExtractor(ritmo, nodo, cooldown);
  return media === undefined ? '' : `De media ${media.toFixed(1).replace('.', ',')} por minuto: su nodo de ${n0(nodo!)} se vacía y para ${cooldown} min antes de volver lleno.`;
}

/** La nota de por qué no sube, con el nombre de la madre. */
const textoMadreQueFalta = (f: { nivel: number; pide: number; rinde: number }, madre: string): string =>
  `Para subir a nivel ${f.nivel}, ${madre} tiene que rendir como nivel ${f.pide} (ahora rinde como ${f.rinde}).`;

const VECES: Record<number, string> = { 2: 'el doble', 3: 'el triple' };
const veces = (f: number): string => VECES[f] ?? `×${f}`;

/** «Al nivel N: …» del botón de mejora de un extractor (sin cifras). */
const textoMejoraExtractor = (n: { nivel: number; factor: number }): string =>
  `Al nivel ${n.nivel}: saca ${veces(n.factor)} que en el nivel 1 y pide ${veces(n.factor)} de trabajadores a la plaza. Lo que pide se lleva al pueblo como una obra.`;

/** La ficha de lo que saca un extractor por su nivel: el recurso y su multiplicador. */
function chipDeExtraccion(x: PuebloDeMapa, e: Escapar): string {
  const f = factorDeExtractor(x);
  const r = recursoDeExtractor(x.tipo);
  const titulo = f > 1 ? `Por su nivel saca ${veces(f)} que en el nivel 1, y pide ${veces(f)} de trabajadores a la plaza` : 'Lo que saca de serie: cada nivel más lo multiplica';
  return `<span class="obra-chip" title="${e(titulo)}">${RECURSO_ICONO[r] ?? '⛏'} ${e(RECURSO_NOMBRE[r] ?? r)} ×${f}</span>`;
}

/** ¿Puede el jugador subir de nivel los pueblos de esa madre? Su Gobernador o su Maestro de Obras (desde la plaza o desde dentro del pueblo). */
function gestionaLaMadre(p: ProyeccionJugador, madreId: string): boolean {
  const a = madreDe(p, { madreId }).a ?? ({ id: madreId } as Asentamiento);
  return tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'maestroObras');
}
/** El pueblo de una obra: comparten número (`obra-7` ↔ `pueblo-7`). */
const puebloDeObra = (obraId: string): string => obraId.replace(/^obra-/, 'pueblo-');
const faltan = (o: ObraDeMapa): Record<string, number> =>
  Object.fromEntries(Object.entries(o.requerido).map(([k, n]) => [k, Math.max(0, n - (o.entregado[k] ?? 0))] as const).filter(([, n]) => n > 0));

/** Repinta cuando llegan los datos de juego (la primera vez se piden en segundo plano). */
const alLlegarDatos = (): void => { if (estadoCliente.proyeccionUltima) alCargarDatos?.(); };
const params = (): ParamsPueblos | null => bloqueDeDatos<ParamsPueblos>('PUEBLOS_EXTRACTORES', alLlegarDatos);
let alCargarDatos: (() => void) | undefined;

function nombrePlaza(p: ProyeccionJugador, id: string): string {
  return p.asentamientos.find((a) => a.id === id)?.nombre ?? p.asentamientosAvistados?.find((a) => a.id === id)?.nombre ?? id;
}

/** ¿Está `q` dentro del polígono `zona`? (par-impar). */
export function dentro(q: Point, zona: Point[]): boolean {
  let c = false;
  for (let i = 0, j = zona.length - 1; i < zona.length; j = i++) {
    const a = zona[i]!, b = zona[j]!;
    if (a.y > q.y !== b.y > q.y && q.x < ((b.x - a.x) * (q.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

/** Los de esta plaza: pueblos activos y obras de pueblo o aldea (las de avanzada van aparte). */
function deLaPlaza(p: ProyeccionJugador, a: Asentamiento): { pueblos: PuebloDeMapa[]; obras: ObraDeMapa[] } {
  return {
    pueblos: (p.pueblos ?? []).filter((x) => x.propio && x.madreId === a.id),
    obras: (p.obrasDeMapa ?? []).filter((o) => o.propia && o.madreId === a.id && (o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'mejoraAldea')),
  };
}

/** Pueblos que ocupan cupo: los activos y las obras de pueblo o aldea (pendientes o levantándose); la mejora de una aldea no suma. */
function cupo(p: ProyeccionJugador, a: Asentamiento): { usados: number; total: number | null } {
  const { pueblos, obras } = deLaPlaza(p, a);
  const total = params()?.cupoPorNivel?.[String(a.nivelActual ?? a.nivel)];
  return { usados: pueblos.length + obras.filter((o) => o.tipo !== 'mejoraAldea').length, total: total ?? null };
}

/** Nodos de piedra o mineral dentro de la zona real de la plaza que aún no tienen pueblo ni obra. `pide`: el nombre de la tecnología que su
 * extractor exige (del catálogo de edificios) y la Facción no ha adoptado. */
function nodosLibres(p: ProyeccionJugador, a: Asentamiento): { id: string; tipo: string; d: number; pide?: string }[] {
  const zona = a.zonaReal;
  const nodos = estadoCliente.mapaCache?.mapa.nodos ?? [];
  if (!zona || zona.length < 3) return [];
  const ocupados = new Set([...(p.pueblos ?? []).map((x) => x.nodoId), ...(p.obrasDeMapa ?? []).map((o) => o.nodoId)].filter(Boolean));
  const catalogo = bloqueDeDatos<Record<string, { requiereTecnologia?: string }>>('EDIFICIO_CATALOGO', alLlegarDatos) ?? {};
  const tecnologiaDe = (tipo: string): string | undefined => {
    const edificio = Object.keys(catalogo).find((k) => recursoDeExtractor(k) === tipo);
    const tec = edificio ? catalogo[edificio]?.requiereTecnologia : undefined;
    return tec && !(p.tecnologiasAdoptadas ?? []).includes(tec) ? nombreDeTecnologia(catalogoDeTecnologia(alLlegarDatos), tec) : undefined;
  };
  return nodos
    .filter((n) => NODOS_EXTRAIBLES.has(n.tipo) && !ocupados.has(n.id) && dentro(n.posicion, zona))
    .map((n) => ({ id: n.id, tipo: n.tipo, d: distancia(n.posicion, a.posicion), pide: tecnologiaDe(n.tipo) }))
    .sort((x, y) => x.d - y.d);
}

// ---------------------------------------------------------------- plaza: lo que hay en su zona

const NOMBRE_NODO: Record<string, string> = { piedra: 'Piedra', cobre: 'Cobre', estano: 'Estaño', hierro: 'Hierro', oro: 'Oro' };

/** Lo que ocupa un nodo o una parcela: los edificios que explotan una parcela (`fuenteId`, de las plazas que el cliente ve por dentro) y los pueblos y obras. */
export function fuentesOcupadas(p: ProyeccionJugador): Set<string> {
  return new Set([
    ...[...p.asentamientos, ...(p.asentamientosAvistados ?? [])].flatMap((x) => (x.edificios ?? []).map((ed) => ed.fuenteId)),
    ...(p.pueblos ?? []).map((x) => x.nodoId),
    ...(p.obrasDeMapa ?? []).map((o) => o.nodoId),
  ].filter((x): x is string => Boolean(x)));
}

/** Las parcelas de bosque de dentro de `zona` (un polígono) o de un círculo, con si están ocupadas. */
function parcelasEn(p: ProyeccionJugador, dentroDe: (q: Point) => boolean): { libres: number; ocupadas: number } {
  const ocupadas = fuentesOcupadas(p);
  const todas = (estadoCliente.mapaCache?.mapa.parcelas ?? []).filter((x) => dentroDe(x.centro));
  const usadas = todas.filter((x) => ocupadas.has(x.id)).length;
  return { libres: todas.length - usadas, ocupadas: usadas };
}

/** El icono de lo que hay en un nodo (su recurso). */
const iconoNodo = (t: string): string => RECURSO_ICONO[t] ?? '⛏️';
const coma = (n: number): string => n.toFixed(2).replace('.', ',');
/** Un coste en fichas con icono, sin comparar con el almacén (lo que se lleva al sitio). */
const costeLlano = (coste: Record<string, number>, e: Escapar): string =>
  Object.entries(coste).filter(([, n]) => n > 0).map(([r, n]) => `<span class="obra-coste" title="${e(`${Math.ceil(n)} ${RECURSO_NOMBRE[r] ?? r}`)}">${RECURSO_ICONO[r] ?? '📦'}${Math.ceil(n)}</span>`).join('');
/** Unas casillas, `llenas` de `total` (el cupo de pueblos o de avanzadas). */
const casillas = (llenas: number, total: number): string =>
  `<span class="cupo-casillas" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i${i < llenas ? ' class="usada"' : ''}></i>`).join('')}</span>`;

/**
 * La cabecera de la pestaña Territorio: lo que hay ahora en la zona de influencia de la plaza, una ficha por tipo de nodo y otra para las parcelas
 * de bosque, con los libres en grande y una casilla por sitio (en verde, los libres). Con aire de juego (2026-11-02).
 */
function htmlZona(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const titulo = `<div class="obra-titulo"><span class="faction-kicker">Zona de influencia</span>${ayuda('plaza:zona', 'Lo que cae ahora dentro de la zona de la plaza (crece con su nivel y con las fronteras de las vecinas). Un nodo lo ocupa un pueblo o un edificio que lo explota; una parcela de bosque, una Leñera. Las casillas verdes son los sitios libres.')}</div>`;
  const zona = a.zonaReal;
  if (!zona || zona.length < 3 || !estadoCliente.mapaCache) return `${titulo}<p class="asent-lado-nota">La zona de la plaza aún no ha llegado.</p>`;
  const ocupadas = fuentesOcupadas(p);
  const nodos = estadoCliente.mapaCache.mapa.nodos.filter((n) => dentro(n.posicion, zona));
  const porTipo = new Map<string, { libres: number; ocupados: number }>();
  for (const n of nodos) {
    const t = porTipo.get(n.tipo) ?? { libres: 0, ocupados: 0 };
    if (ocupadas.has(n.id)) t.ocupados++; else t.libres++;
    porTipo.set(n.tipo, t);
  }
  const parcelas = parcelasEn(p, (q) => dentro(q, zona));
  const ficha = (icono: string, nombre: string, libres: number, ocupados: number, ocupa: string): string => {
    const total = libres + ocupados;
    const sitios = total <= 12
      ? `<span class="zona-casillas" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i${i < libres ? ' class="libre"' : ''}></i>`).join('')}</span>`
      : barraAvance(total ? libres / total : 0);
    return `<div class="zona-ficha${libres ? '' : ' agotada'}" title="${e(`${nombre}: ${libres} libre${libres === 1 ? '' : 's'} de ${total}. Lo ocupa ${ocupa}.`)}">
      <span class="zona-icono" aria-hidden="true">${icono}</span><span class="zona-nombre">${e(nombre)}</span>
      <span class="zona-libres"><b>${libres}</b><small>libre${libres === 1 ? '' : 's'} de ${total}</small></span>${sitios}</div>`;
  };
  const fichas = [...porTipo.entries()].sort(([x], [y]) => x.localeCompare(y))
    .map(([t, n]) => ficha(iconoNodo(t), NOMBRE_NODO[t] ?? t, n.libres, n.ocupados, 'un pueblo o un edificio'));
  fichas.push(ficha('🌲', 'Bosque', parcelas.libres, parcelas.ocupadas, 'una Leñera'));
  return `${titulo}<div class="zona-fichas">${fichas.join('')}</div>`;
}

// ---------------------------------------------------------------- plaza: subpestaña «Territorio» (la zona y sus pueblos)

/** El rebaño de una aldea, con su tope (cabezas por corral × corrales del nivel) si llegaron los datos. */
function rebanoDe(x: PuebloDeMapa): { cabezas: number; tope?: number; especie: string } | null {
  if (!x.rebano) return null;
  const especie = bloqueDeDatos<Record<string, Especie>>('ESPECIES', alLlegarDatos)?.[x.rebano.especie];
  const corrales = params()?.aldea?.niveles?.[String(x.nivelAldea ?? 1)]?.corrales;
  return { cabezas: x.rebano.cabezas, tope: especie && corrales ? especie.topePorCorral * corrales : undefined, especie: ESPECIE_NOMBRE[x.rebano.especie] ?? x.rebano.especie };
}

const ESTADO_CARRO_ICONO: Record<string, string> = { disponible: '⏸', en_transito: '➡', retornando: '↩', preparando: '📦', adjunta: '🔗', aparcada: '⏸' };
const fichaRecurso = (r: string, n: number, e: Escapar): string => `<span class="pueblo-recurso" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${n0(n)}</span>`;

/** El pueblo cuyo nombre se está cambiando: vive entre repintados (el sondeo no lo cierra). */
let puebloRenombrando: string | null = null;

/** El nombre de la tarjeta: con ✎ para el Gobernador de la madre y, al pulsarlo, el campo con ✓ y ✕ (como el de la caravana). */
function tituloDePueblo(x: PuebloDeMapa, gobernador: boolean, e: Escapar): string {
  if (gobernador && puebloRenombrando === x.id) {
    return `<span class="caravana-renombrar"><input class="form-input" type="text" maxlength="32" data-pueblo-nombre="${e(x.id)}" value="${e(x.nombre ?? '')}" aria-label="Nombre del pueblo" />
      <button class="caravana-ok" type="button" data-pueblo-guardar="${e(x.id)}" title="Guardar (Intro)" aria-label="Guardar">✓</button><button type="button" data-pueblo-cancelar title="Cancelar (Esc)" aria-label="Cancelar">✕</button></span>`;
  }
  const lapiz = gobernador ? `<button class="caravana-lapiz" type="button" data-pueblo-renombrar="${e(x.id)}" title="Cambiar el nombre del pueblo" aria-label="Cambiar el nombre">✎</button>` : '';
  return `<strong>${e(nombreSinNivel(x))}${lapiz}</strong>`;
}

/** El carro de acarreo de un pueblo, si hay: su tipo y lo que lleva de capacidad (500 básico, 800 reforzado: el acarreo no usa el factor del animal). */
function fichaDelCarro(p: ProyeccionJugador, x: PuebloDeMapa): { carro: Caravana; tipo: string; capacidad?: number } | undefined {
  const carro = x.carroId ? p.caravanas.find((k) => k.id === x.carroId) : undefined;
  const tipo = carro?.carros?.[0]?.tipoCarro;
  return carro && tipo ? { carro, tipo, capacidad: catalogoDeCaravanas(alLlegarDatos)?.carros[tipo]?.capacidadBase } : undefined;
}

/** « · reforzado, 800 de capacidad» (o básico, 500): lo que dice la ficha del carro de un pueblo; vacío si no se sabe. */
function textoDelCarro(p: ProyeccionJugador, x: PuebloDeMapa): string {
  const f = fichaDelCarro(p, x);
  return f ? ` · ${f.tipo === 'reforzado' ? 'reforzado' : 'básico'}${f.capacidad ? `, ${f.capacidad} de capacidad` : ''}` : '';
}

/** «Mejorar a reforzado» (Peticiones del playtest §1): con el carro básico parado en su pueblo y la fábrica del reforzado (Carpintería) activa en la madre. */
function ofertaMejoraDeCarro(p: ProyeccionJugador, a: Asentamiento, x: PuebloDeMapa): { costo: Record<string, number>; basica: number; reforzada: number } | undefined {
  const f = fichaDelCarro(p, x);
  const def = catalogoDeCaravanas(alLlegarDatos)?.carros.reforzado;
  if (!f || f.tipo !== 'basico' || f.carro.estado !== 'disponible' || !def || !f.capacidad) return undefined;
  return a.edificios.some((y) => y.tipo === def.fabrica && y.estado === 'activo') ? { costo: def.costo, basica: f.capacidad, reforzada: def.capacidadBase } : undefined;
}

/** El carro de acarreo dentro de la tarjeta del pueblo: dónde va y lo que lleva, y su escolta (que se cede con el carro parado). */
function carroEnTarjeta(p: ProyeccionJugador, x: PuebloDeMapa, madre: Asentamiento, e: Escapar): string {
  if (!x.carroId) return `<div class="pueblo-carro sin"><span class="pueblo-carro-icono">${ICONO_CARRETA}</span><span class="pueblo-carro-texto"><b>Sin carro de acarreo</b><small>La plaza lo repone sola en cuanto puede pagarlo. Mientras, el pueblo acumula hasta llenarse.</small></span></div>`;
  const c = p.caravanas.find((k) => k.id === x.carroId);
  if (!c) return `<div class="pueblo-carro"><span class="pueblo-carro-icono">${ICONO_CARRETA}</span><span class="pueblo-carro-texto"><b>Carro de acarreo</b></span></div>`;
  const estado = c.estado ?? '';
  const carga = Object.entries(c.contenido ?? {}).filter(([, n]) => n > 0);
  const reside = (madre.casasCompradas ?? []).includes(p.heroeId);
  return `<div class="pueblo-carro ${e(estado)}"><span class="pueblo-carro-icono">${ICONO_CARRETA}</span>
      <span class="pueblo-carro-texto"><b>Carro de acarreo</b><small>${ESTADO_CARRO_ICONO[estado] ?? ''} ${e(ESTADO_CARRO[estado] ?? estado)}${textoDelCarro(p, x)}</small></span>
      ${carga.length ? `<span class="pueblo-carro-carga">${carga.map(([r, n]) => fichaRecurso(r, n, e)).join('')}</span>` : ''}</div>
    <div class="caravana-seccion">${escolta(c, p, reside, c.estado === 'disponible', puntosDeEscoltaDelCarro(madre, alLlegarDatos), e)}${htmlMercenariosPuestos(c, p, e)}</div>`;
}

/**
 * Un pueblo de la plaza como tarjeta (2026-11-02): su emblema (🌾 la aldea, el edificio del extractor), su medallón de nivel (el del extractor desde
 * el motor c1ad93d, con lo que saca por él), el almacén en barra, el rebaño, la fertilidad, el carro de acarreo con su escolta y, para quien
 * gestiona, «⬆ Nivel N» (en un extractor, solo con la madre al nivel que pide), «🛒 Reponer carro» y «✕ Destruir».
 */
function tarjetaPueblo(p: ProyeccionJugador, a: Asentamiento, x: PuebloDeMapa, gestiona: boolean, gobernador: boolean, obras: ObraDeMapa[], e: Escapar): string {
  const aldea = esAldea(x);
  const cult = cultivo(cultivoDe(x));
  const niveles = params()?.aldea?.niveles ?? {};
  const nivel = nivelDePueblo(x);
  const deAhora = aldea ? niveles[String(nivel)] : undefined;
  const siguiente = aldea && x.nivelAldea ? niveles[String(x.nivelAldea + 1)] : undefined;
  const sigExtractor = siguienteDeExtractor(x, a);
  const madreFalta = madreQueFaltaParaSubir(x, a);
  const media = textoMedia(x);
  const obraMejora = obras.find((o) => o.tipo === 'mejoraAldea' && o.destinoId === x.id);
  const mejorando = obraMejora !== undefined;
  // El medallón que late y el chip de la subida abren su obra, con los materiales que hay que llevar (Víctor 2026-12-02).
  const abreObra = (html: string, clase: string): string => (obraMejora
    ? `<button type="button" class="${clase}" data-pueblo-abrir="${e(obraMejora.id)}" aria-expanded="false" title="Ver los materiales de la subida">${html}</button>` : html);
  const guardado = Object.values(x.almacen).reduce((t, n) => t + n, 0);
  const k = x.capacidad > 0 ? Math.min(1, guardado / x.capacidad) : 0;
  const recursos = Object.entries(x.almacen).filter(([, n]) => n > 0);
  // lo que rinde por minuto (Víctor 2026-12-02), aunque el almacén esté lleno
  // cada recurso en una barra, como los extractores de la plaza: lo que da frente a lo que daría con todos los pesants de la madre
  // shortcut: lo de «todos» sale de dividir por `ratioPesants` (el motor manda lo que rinde ya con él); a ratio 0 no hay cifra y queda el chip
  const ratio = a.manoDeObra?.ratioPesants;
  const conBarras = x.produccion !== undefined && (ratio === undefined || ratio > 0);
  const rinde = conBarras ? Object.entries(x.produccion!).filter(([, n]) => n > 0)
    .map(([rr, n]) => `<div class="prod-extractor" title="${e(RECURSO_NOMBRE[rr] ?? rr)}"><span class="prod-cadena"><span class="prod-producto">${RECURSO_ICONO[rr] ?? '📦'}</span></span>${barraDeRitmo(ratio ? n / ratio : n, ratio)}</div>`).join('') : '';
  const r = rebanoDe(x);
  const nodo = x.nodoId ? estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === x.nodoId) : undefined;
  const sub = `${x.nombre ? `${tipoSinNivel(x)} · ` : ''}${nodo ? `${NOMBRE_NODO[nodo.tipo] ?? nodo.tipo} · ` : ''}a ${n0(distancia(x.posicion, a.posicion))} u de la plaza`;
  const chips = [
    x.batallaId ? '<span class="pueblo-alerta">⚔ ¡Atacado!</span>' : '',
    mejorando ? abreObra(`🔨 Subiendo a ${nivel + 1}`, 'obra-chip activa') : '',
    // la fertilidad hace crecer las granjas; a la cría no le cambia nada (la ganadera, motor 3d05872)
    x.fertilidad !== undefined && cult.granjas ? `<span class="obra-chip" title="Fertilidad del punto de la aldea">🌱 ${coma(x.fertilidad)}</span>` : '',
    aldea ? '' : chipDeExtraccion(x, e),
    conBarras ? '' : chipRinde(a.manoDeObra?.ratioPesants, e(`pesants en ${a.nombre ?? 'la plaza'}`)),
    deAhora && cult.granjas ? `<span class="obra-chip" title="Granjas de la aldea">${RECURSO_ICONO[cult.produce] ?? '🌾'} ${deAhora.granjas} granja${deAhora.granjas === 1 ? '' : 's'}</span>` : '',
    deAhora && cult.corrales ? `<span class="obra-chip" title="Corrales de la aldea">🐄 ${deAhora.corrales} corral${deAhora.corrales === 1 ? '' : 'es'}</span>` : '',
  ].join('');
  const coste = costeCarro();
  const mejoraCarro = gestiona ? ofertaMejoraDeCarro(p, a, x) : undefined;
  // ocupado: los rebeldes lo tienen y el motor rechaza mejorar, reponer el carro o mejorarlo; solo queda destruirlo
  const libre = !ocupada(x);
  const acciones = !gestiona ? '' : `<div class="anillo-acciones pueblo-acciones">
      ${libre && aldea && siguiente && !mejorando ? `<button class="anillo-mejorar" type="button" data-pueblo-accion="mejorar" data-pueblo="${e(x.id)}" title="${e(`Al nivel ${nivel + 1}: ${piezasDeAldea(cult, siguiente)}. Lo que pide se lleva a la aldea como una obra.`)}">⬆ Nivel ${nivel + 1} <span class="pueblo-boton-coste">${costeLlano(siguiente.coste, e)}</span></button>` : ''}
      ${libre && sigExtractor && !mejorando ? `<button class="anillo-mejorar" type="button" data-pueblo-accion="mejorar" data-pueblo="${e(x.id)}" title="${e(textoMejoraExtractor(sigExtractor))}">⬆ Nivel ${sigExtractor.nivel} <span class="pueblo-boton-coste">${costeLlano(sigExtractor.coste, e)}</span></button>` : ''}
      ${x.carroId || !libre ? '' : `<button class="pueblo-boton" type="button" data-pueblo-accion="carro" data-pueblo="${e(x.id)}" title="Compra en la plaza un carro con su buey para el acarreo (si no, la plaza lo repone sola en cuanto puede pagarlo).">🛒 Reponer carro${coste ? ` <span class="pueblo-boton-coste">${chipsDeCoste(a, coste, e)}</span>` : ''}</button>`}
      ${libre && mejoraCarro ? `<button class="pueblo-boton" type="button" data-pueblo-accion="mejorar-carro" data-pueblo="${e(x.id)}" title="Pasa el carro de acarreo de ${mejoraCarro.basica} a ${mejoraCarro.reforzada} de capacidad, con lo que cuesta el carro reforzado (se paga del almacén de la plaza).">🛞 Mejorar a reforzado <span class="pueblo-boton-coste">${chipsDeCoste(a, mejoraCarro.costo, e)}</span></button>` : ''}
      <button class="anillo-abandonar" type="button" data-pueblo-accion="destruir" data-pueblo="${e(x.id)}">✕ Destruir</button></div>
    ${libre && madreFalta && !mejorando ? `<small class="obra-mapa-nota">${e(textoMadreQueFalta(madreFalta, a.nombre ?? 'la plaza'))}</small>` : ''}`;
  return `<div class="pueblo-tarjeta ${aldea ? 'aldea' : 'extractor'}${x.batallaId ? ' atacado' : ''}${x.incidente ? ` ${claseDeIncidente(x)}` : ''}">
    <div class="anillo-cab"><span class="pueblo-emblema" aria-hidden="true">${aldea ? RECURSO_ICONO[cult.produce] ?? '🌾' : iconoEdificio(x.tipo, 26)}</span>
      <span class="anillo-titulo">${tituloDePueblo(x, gobernador, e)}<small>${e(sub)}</small></span>
      ${abreObra(medallonNivel(nivel, mejorando ? 'en-obra' : '', `${aldea ? 'Aldea' : x.tipo === 'cantera' ? 'Cantera' : 'Mina'} de nivel ${nivel}`), 'medallon-boton')}</div>
    ${htmlIncidente(x, a, p, htmlBotonRecuperar(p, x, e), e)}
    ${chips ? `<div class="anillo-chips">${chips}</div>` : ''}
    <div class="pueblo-medida${k >= 0.9 ? ' lleno' : ''}" title="Almacén del pueblo: lo acarrea su carro a la plaza; lleno, deja de producir"><span>📦 Almacén</span>${barraAvance(k)}<small>${n0(guardado)} / ${n0(x.capacidad)}</small></div>
    ${recursos.length ? `<div class="pueblo-recursos">${recursos.map(([rr, n]) => fichaRecurso(rr, n, e)).join('')}</div>` : ''}
    ${rinde ? `<div class="pueblo-produce" title="Lo que dan sus edificios cada minuto frente a lo que darían con todos los pesants de la plaza; con el almacén lleno no entra hasta que el carro lo vacíe"><strong>⚒ Produce</strong><div class="prod-extractores">${rinde}</div></div>` : ''}
    ${media ? `<small class="obra-mapa-nota">${e(media)}</small>` : ''}
    ${r ? `<div class="pueblo-medida rebano" title="${e(`Rebaño de ${r.especie}: crece solo hasta llenar los corrales`)}"><span>🐂 Rebaño</span>${r.tope ? barraAvance(Math.min(1, r.cabezas / r.tope)) : '<span></span>'}<small>${n0(r.cabezas)}${r.tope ? ` / ${r.tope}` : ''}</small></div>` : ''}
    ${carroEnTarjeta(p, x, a, e)}
    ${acciones}
  </div>`;
}

const ICONO_OBRA: Record<ObraDeMapa['tipo'], string> = { pueblo: '⛏️', aldea: '🏘️', mejoraAldea: '⬆️', avanzada: '🗼', mejoraAvanzada: '⬆️', reparacion: '🔧' };
/** El cultivo de la aldea que se levanta, si el motor lo dice (contrato 0.53.0); sin él (motor de antes), ninguno: no se da por trigo. */
export const aldeaDeObra = (o: ObraDeMapa): (typeof CULTIVOS)[number] | undefined => (o.tipo === 'aldea' && esCultivo(o.cultivo) ? cultivo(o.cultivo) : undefined);
/** El icono de una obra de mapa: la aldea, el de lo que dará, como la aldea ya activa. */
export function iconoDeObra(o: ObraDeMapa): string {
  const c = aldeaDeObra(o);
  return c ? RECURSO_ICONO[c.produce] ?? ICONO_OBRA.aldea : ICONO_OBRA[o.tipo];
}

/** Una obra de mapa como tarjeta: lo entregado de cada material en fichas con barra (como un trueque) o, levantándose, lo que le queda y sus materiales. */
function tarjetaObra(p: ProyeccionJugador, a: Asentamiento, o: ObraDeMapa, gestiona: boolean, e: Escapar): string {
  const levantando = o.terminaEn !== undefined;
  const completa = !levantando && Object.keys(faltan(o)).length === 0;
  const estado = levantando ? 'levantando' : completa ? 'completa' : 'faltan';
  const nodo = o.nodoId ? estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === o.nodoId) : undefined;
  const sub = `${nodo ? `${NOMBRE_NODO[nodo.tipo] ?? nodo.tipo} · ` : ''}a ${n0(distancia(o.posicion, a.posicion))} u de la plaza`;
  const lineas = Object.entries(o.requerido).map(([r, n]) => {
    const hay = Math.min(n, o.entregado[r] ?? 0);
    return `<span class="pacto-linea${hay >= n ? ' entregada' : ''}" title="${e(`${RECURSO_NOMBRE[r] ?? r}: entregado ${n0(hay)} de ${n}`)}"><i>${RECURSO_ICONO[r] ?? '📦'}</i><b>${n0(hay)}<small>/${n}</small></b>${barraAvance(n ? hay / n : 1)}</span>`;
  }).join('');
  const deAvanzada = o.tipo === 'avanzada' || o.tipo === 'mejoraAvanzada' || o.tipo === 'reparacion';
  // la subida de nivel de un pueblo se cancela con `cancelarObra` sobre su obra (motor 2026-11-19): el pueblo sigue en su nivel y lo entregado se pierde
  const porObra = deAvanzada || o.tipo === 'mejoraAldea';
  // la primera obra de una avanzada no se cancela: se destruye la avanzada (el motor rechaza `cancelarObra` sobre ella)
  const cancelar = gestiona ? `<div class="anillo-acciones"><button class="anillo-abandonar" type="button" ${o.tipo === 'avanzada' ? `data-pueblo-accion="destruir-avanzada" data-avanzada="${e(o.id.replace(/^obra-/, 'av-'))}"` : porObra ? `data-pueblo-accion="cancelar-obra" data-obra="${e(o.id)}"` : `data-pueblo-accion="destruir" data-pueblo="${e(puebloDeObra(o.id))}"`} title="${o.tipo === 'mejoraAldea' ? 'Cancela la subida de nivel: el pueblo sigue en su nivel y no se devuelve lo entregado.' : 'Cancela la obra: no devuelve lo entregado.'}">✕ ${o.tipo === 'mejoraAldea' ? 'Cancelar la mejora' : 'Cancelar'}</button></div>` : '';
  return `<div class="obra-mapa ${estado}">
    <div class="anillo-cab"><span class="pueblo-emblema" aria-hidden="true">${iconoDeObra(o)}</span>
      <span class="anillo-titulo"><strong>${e(nombreDeObra(o, p))}</strong><small>${e(sub)}</small></span>
      <span class="anillo-estado">${levantando ? '🔨 Levantándose' : completa ? '✓ Materiales' : '📦 Faltan materiales'}</span></div>
    ${levantando ? `<div class="anillo-avance">${barraAvance(null)}<small>⏳ ${e(textoEnTiempoReal(o.terminaEn! - p.instante))}</small></div>${lineas ? `<div class="pacto-lineas">${lineas}</div>` : ''}`
      : `<div class="pacto-lineas">${lineas}</div>${completa ? '' : '<small class="obra-mapa-nota">Una columna de tu Facción lo lleva y lo entrega a la puerta de la obra.</small>'}`}
    ${cancelar}
  </div>`;
}

/** El nodo marcado en «Extractor» (se recuerda entre repintados). */
let nodoElegido = '';
/** El cultivo elegido para la aldea nueva (se recuerda entre repintados; si la Facción no llega a su nivel, vuelve al trigo). */
let cultivoElegido: Cultivo = 'trigo';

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
const cultivosPosibles = (p: ProyeccionJugador, a: Asentamiento): (typeof CULTIVOS)[number][] => {
  const nivel = nivelAlcanzadoEnLaFaccion(p, a);
  return CULTIVOS.map((c) => cultivo(c.id)).filter((c) => nivel >= c.nivelMadre);
};
const cultivoDeLaAldeaNueva = (p: ProyeccionJugador, a: Asentamiento): (typeof CULTIVOS)[number] => cultivosPosibles(p, a).find((c) => c.id === cultivoElegido) ?? cultivo('trigo');

/** Lo que cuesta una aldea nueva: su nivel 1, lo que pide todo pueblo y el carro de acarreo con su buey; `null` sin los datos. */
function costeDeAldeaNueva(): Record<string, number> | null {
  const pr = params(), aldea1 = pr?.aldea?.niveles?.['1'];
  return aldea1 ? sumar(aldea1.coste, pr?.costeAdicional, costeCarro()) : null;
}

/** Marcar un pueblo nuevo: dos cartas, la aldea (con su coste, su anillo y si hay tierra) y el extractor (los nodos libres como casillas). */
function htmlMarcar(p: ProyeccionJugador, a: Asentamiento, e: Escapar): string {
  const pr = params();
  const nivel = a.nivelActual ?? a.nivel;
  const { usados, total } = cupo(p, a);
  const titulo = '<div class="obra-titulo"><span class="faction-kicker">Marcar un pueblo nuevo</span></div>';
  if (total !== null && usados >= total) return `${titulo}<p class="pueblo-aviso">🏘 Cupo lleno: para marcar otro pueblo, sube la plaza de nivel o destruye uno.</p>`;
  const costeAldea = costeDeAldeaNueva();
  const nivelAldea = pr?.nivelMadreMinimo?.aldea ?? 1, nivelExtractor = pr?.nivelMadreMinimo?.extractor ?? 1;
  const libres = nivel >= nivelExtractor ? nodosLibres(p, a) : [];
  const abiertos = libres.filter((n) => !n.pide);
  const elegido = abiertos.some((n) => n.id === nodoElegido) ? nodoElegido : abiertos[0]?.id;
  const anillo = anilloDeAldea(p, a);
  const sinAldea = nivel < nivelAldea;
  // El cultivo (tanda 69): trigo siempre; los demás, en cuanto una plaza de la Facción llega a su nivel. Con uno solo posible no hay nada que elegir.
  const posibles = cultivosPosibles(p, a);
  const deLaAldea = cultivoDeLaAldeaNueva(p, a);
  const cultivos = posibles.length > 1
    ? `<div class="pueblo-cultivos" role="radiogroup" aria-label="Cultivo de la aldea">${posibles.map((c) => `<label class="pueblo-nodo pueblo-cultivo"><input type="radio" name="pueblo-cultivo" value="${c.id}" data-pueblo-cultivo${c.id === deLaAldea.id ? ' checked' : ''}><span aria-hidden="true">${RECURSO_ICONO[c.produce] ?? '🌾'}</span><b>${e(c.nombre)}</b></label>`).join('')}</div>`
    : '';
  const sinExtractor = nivel < nivelExtractor || abiertos.length === 0;
  const carta = (bloqueada: boolean, cuerpo: string): string => `<div class="pueblo-opcion${bloqueada ? ' bloqueada' : ''}">${cuerpo}</div>`;
  return `${titulo}<div class="pueblo-opciones">
    ${carta(sinAldea, `<span class="pueblo-opcion-icono" aria-hidden="true">${RECURSO_ICONO[deLaAldea.produce] ?? '🌾'}</span>
      <strong>${deLaAldea.id === 'ganado' ? 'Aldea ganadera' : 'Aldea agrícola'}${ayuda('pueblos:aldea', `Granjas en un punto fértil de la zona para su cultivo (fertilidad ${pr?.aldea?.fertilidadMinima ?? 0.3} o más, a ${cifra(reglasDeAldea().separacionAPlaza)} de toda plaza y a ${cifra(reglasDeAldea().separacionAPueblo)} de todo pueblo o aldea, con camino hasta la plaza). El cultivo se elige al marcarla y no cambia: trigo; ganado, la aldea ganadera, sin granjas y con corrales y un rebaño que crece solo y da piel, carne y leche, que pasta en la tierra del trigo; vid o cebada, que dan uva o cebada para la bodega (el vino o la cerveza), en cuanto una plaza de tu Facción llega al nivel ${cultivo('vid').nivelMadre}; u olivo o sésamo, que dan aceituna o sésamo para la prensa (el aceite), desde que una llega al ${cultivo('oliva').nivelMadre}. La plaza que marca la aldea puede ser de cualquier nivel. Cada cultivo tiene su propia tierra buena: la cebada y el sésamo, la húmeda. Cada aldea va en su anillo: las dos primeras hasta el techo de la zona del nivel 1, la tercera en el anillo que añade el nivel 2, y así, para que no se junten. El nivel 2 de la plaza pide ${pueblosParaElNivel2()}: aldeas o extractores.`)}</strong>
      ${sinAldea ? '' : cultivos}
      <small>${e(deLaAldea.uso)}</small>
      ${sinAldea ? `<span class="anillo-opcion-pide">Desde el nivel ${nivelAldea} de la plaza</span>`
        : `${costeAldea ? `<span class="anillo-opcion-coste" title="Con el carro de acarreo y su buey; se lleva al sitio">${costeLlano(costeAldea, e)}</span>` : ''}
          <small>📍 ${anillo.desde > 0 ? `de ${n0(anillo.desde)} a ` : 'hasta '}${n0(anillo.hasta)} u de la plaza</small>
          ${capaQueFalta(deLaAldea.id) ? `<span class="fundacion-gate falta">${e(capaQueFalta(deLaAldea.id))}</span>` : htmlSitiosDeAldea(sitiosDeLaPlaza(p, a, deLaAldea.id), deLaAldea.conArticulo)}`}
      <button class="pueblo-boton principal" type="button" data-pueblo-accion="elegir-aldea"${sinAldea ? ' disabled' : ''}>🗺 Elegir el sitio</button>`)}
    ${carta(sinExtractor, `<span class="pueblo-opcion-icono" aria-hidden="true">⛏️</span>
      <strong>Extractor${ayuda('pueblos:extractor', 'Una cantera o una mina sobre un nodo libre de la zona. La piedra solo sale de un pueblo de cantera (la Cantera ya no se construye en la plaza), y en el nivel 1 caben dos pueblos: la cantera y la aldea. Pide su edificio, 50 de madera y el carro de acarreo con su buey, que se llevan al sitio.')}</strong>
      <small>Cantera o mina sobre un nodo libre.</small>
      ${nivel < nivelExtractor ? `<span class="anillo-opcion-pide">Desde el nivel ${nivelExtractor} de la plaza</span>`
        : libres.length === 0 ? '<span class="anillo-opcion-pide">No hay nodos de piedra ni de mineral libres en la zona</span>'
          : `<div class="pueblo-nodos">${libres.map((n) => `<label class="pueblo-nodo${n.pide ? ' bloqueada' : ''}"${n.pide ? ` title="Pide ${e(n.pide)}"` : ''}><input type="radio" name="pueblo-nodo" value="${e(n.id)}" data-pueblo-nodo${n.id === elegido ? ' checked' : ''}${n.pide ? ' disabled' : ''}><span aria-hidden="true">${iconoNodo(n.tipo)}</span><b>${e(RECURSO_NOMBRE[n.tipo] ?? n.tipo)}</b><small>a ${n0(n.d)} u</small></label>`).join('')}</div>`}
      <button class="pueblo-boton principal" type="button" data-pueblo-accion="marcar-nodo"${sinExtractor ? ' disabled' : ''}>⛏ Marcar</button>`)}
  </div>`;
}

/** Si la zona tiene sitio para la aldea de ese cultivo (`paraQue`: «el trigo», «la vid», «la cebada»...): en verde con la mejor fertilidad, o en rojo con el porqué. */
function htmlSitiosDeAldea(s: SitiosDeAldea | null, paraQue = 'el trigo'): string {
  if (!s) return '';
  const { fertilidadMinima, separacionAPlaza, separacionAPueblo } = reglasDeAldea();
  if (s.validos.length) return `<span class="fundacion-gate ok">Hay tierra buena para ${paraQue} en su anillo (mejor fertilidad ${coma(s.mejor)}).</span>`;
  if (s.cerca.length) return `<span class="fundacion-gate falta">La tierra fértil de la zona está a menos de ${cifra(separacionAPlaza)} de una plaza o de ${cifra(separacionAPueblo)} de un pueblo. Crecerá la zona con los edificios.</span>`;
  return `<span class="fundacion-gate falta">El anillo de la siguiente aldea no tiene tierra para ${paraQue} con fertilidad ${coma(fertilidadMinima)} o más dentro de la zona: no cabe. La zona crece con cada edificio terminado.</span>`;
}

/** Lo que está abierto bajo la fila de pueblos de Territorio (Víctor, 2026-11-10: un botón con el icono por pueblo, que abre su detalle, uno a
 * la vez; y «Marcar» tras un «+» al principio, plegable): el id de un pueblo o de una obra, `'marcar'`, o `null` (nada). `undefined`: lo de
 * serie, que es «Marcar» abierto si la plaza no tiene ningún pueblo ni obra (y quien mira puede marcar), y nada si tiene. Se olvida al cambiar
 * de plaza. */
let abiertoEnTerritorio: string | null | undefined;
let plazaDeTerritorio = '';

/** Un pueblo u obra como botón con su icono: el tono del borde dice cómo está (atacado, obra a falta de materiales o levantándose), y un
 * distintivo, el nivel de la aldea; el nombre, al pasar el ratón. */
function botonPueblo(id: string, icono: string, nombre: string, tono: string, distintivo: string, abierto: boolean, e: Escapar): string {
  return `<button type="button" class="pueblo-icono-boton${tono ? ` ${tono}` : ''}${abierto ? ' abierto' : ''}" data-pueblo-abrir="${e(id)}" aria-expanded="${abierto}" title="${e(nombre)}" aria-label="${e(nombre)}">`
    + `<span class="pueblo-emblema" aria-hidden="true">${icono}</span>${distintivo}</button>`;
}

// ---------------------------------------------------------------- Territorio de una plaza ajena: solo lo que se ve de fuera

/** Lo que se ve de una plaza ajena: sus pueblos y sus avanzadas, solo con dónde están y qué son (el motor no manda su almacén, guarnición ni nivel). */
function deFueraDe(p: ProyeccionJugador, a: Asentamiento): { pueblos: PuebloDeMapa[]; avanzadas: AvanzadaDeMapa[] } {
  return {
    pueblos: (p.pueblos ?? []).filter((x) => !x.propio && x.madreId === a.id),
    avanzadas: (p.avanzadas ?? []).filter((x) => !x.propia && x.madreId === a.id),
  };
}

/** Los nodos del mapa que caen dentro de la zona de la plaza; vacío si aún no llegó su zona o el mapa. */
function nodosDeLaZona(a: Asentamiento): { id: string; tipo: string }[] {
  const zona = a.zonaReal;
  const nodos = estadoCliente.mapaCache?.mapa.nodos;
  if (!zona || zona.length < 3 || !nodos) return [];
  return nodos.filter((n) => dentro(n.posicion, zona));
}

/** ¿Hay algo que enseñar en el Territorio de esta plaza? Siempre en la de tu Facción; en una ajena, solo con nodos en su zona, pueblos o avanzadas a la vista. */
export function hayTerritorioQueVer(p: ProyeccionJugador, a: Asentamiento): boolean {
  if (esDeMiFaccion(p, a)) return true;
  const f = deFueraDe(p, a);
  return f.pueblos.length > 0 || f.avanzadas.length > 0 || nodosDeLaZona(a).length > 0;
}

/** La zona de una plaza ajena: cuántos nodos de cada tipo caen dentro y en cuántos se ve un pueblo. No dice «libres»: lo que explota un edificio de dentro no se ve. */
function htmlZonaAjena(f: { pueblos: PuebloDeMapa[] }, a: Asentamiento, e: Escapar): string {
  const nodos = nodosDeLaZona(a);
  if (!nodos.length) return '';
  const conPueblo = new Set(f.pueblos.map((x) => x.nodoId).filter(Boolean));
  const porTipo = new Map<string, { total: number; con: number }>();
  for (const n of nodos) {
    const t = porTipo.get(n.tipo) ?? { total: 0, con: 0 };
    t.total++;
    if (conPueblo.has(n.id)) t.con++;
    porTipo.set(n.tipo, t);
  }
  const fichas = [...porTipo.entries()].sort(([x], [y]) => x.localeCompare(y)).map(([t, n]) => {
    const nombre = NOMBRE_NODO[t] ?? t;
    const sub = `nodo${n.total === 1 ? '' : 's'}`;
    return `<div class="zona-ficha" title="${e(`${nombre}: ${n.total} nodo${n.total === 1 ? '' : 's'} en su zona${n.con ? `, ${n.con} con un pueblo a la vista` : ''}.`)}">
      <span class="zona-icono" aria-hidden="true">${iconoNodo(t)}</span><span class="zona-nombre">${e(nombre)}</span>
      <span class="zona-libres"><b>${n.total}</b><small>${sub}</small></span>${n.con ? `<small class="zona-con-pueblo">${n.con} con pueblo</small>` : ''}</div>`;
  });
  return `<div class="obra-titulo"><span class="faction-kicker">Zona de influencia</span>${ayuda('plaza:zona-ajena', 'Los nodos que caen dentro de la zona de esa plaza. Desde fuera se ven los pueblos que has avistado; lo que explotan sus edificios no se sabe.')}</div>
    <div class="zona-fichas">${fichas.join('')}</div>`;
}

/** Un pueblo ajeno como tarjeta: qué es, sobre qué nodo, a cuánto de su plaza y si lo asedian. Nada más llega de fuera. */
function tarjetaPuebloAjeno(a: Asentamiento, x: PuebloDeMapa, e: Escapar): string {
  const aldea = esAldea(x);
  const nodo = x.nodoId ? estadoCliente.mapaCache?.mapa.nodos.find((n) => n.id === x.nodoId) : undefined;
  const sub = `${nodo ? `${NOMBRE_NODO[nodo.tipo] ?? nodo.tipo} · ` : ''}a ${n0(distancia(x.posicion, a.posicion))} u de la plaza`;
  return `<div class="pueblo-tarjeta ${aldea ? 'aldea' : 'extractor'}${x.batallaId ? ' atacado' : ''}${x.incidente ? ` ${claseDeIncidente(x)}` : ''}">
    <div class="anillo-cab"><span class="pueblo-emblema" aria-hidden="true">${iconoDePuebloAjeno(x, 26)}</span>
      <span class="anillo-titulo"><strong>${e(nombreDePuebloAjeno(x))}</strong><small>${e(sub)}</small></span>
      ${x.batallaId ? '<span class="pueblo-alerta">⚔ ¡Atacado!</span>' : ''}</div>${htmlIncidente(x, undefined, undefined, '', e)}</div>`;
}
const nombreDePuebloAjeno = (x: PuebloDeMapa): string => x.nombre || (esAldea(x) ? 'Aldea agrícola' : EDIFICIO_NOMBRE[x.tipo] ?? x.tipo);
const iconoDePuebloAjeno = (x: PuebloDeMapa, tam: number): string => (esAldea(x) ? '🏘️' : iconoEdificio(x.tipo, tam));

/** Una avanzada ajena como tarjeta: su etapa, a cuánto de su plaza y si está en ruinas o la asedian. */
function tarjetaAvanzadaAjena(a: Asentamiento, x: AvanzadaDeMapa, e: Escapar): string {
  return `<div class="pueblo-tarjeta avanzada${x.enRuinas ? ' ruinas' : ''}${x.batallaId ? ' atacado' : ''}${x.incidente ? ` ${claseDeIncidente(x)}` : ''}">
    <div class="anillo-cab"><span class="pueblo-emblema avanzada" aria-hidden="true">${iconoDeAvanzada(x.etapa, 26)}</span>
      <span class="anillo-titulo"><strong>${e(nombreDeEtapa(x.etapa))}</strong><small>a ${n0(distancia(x.posicion, a.posicion))} u de la plaza</small></span>
      ${x.batallaId ? '<span class="pueblo-alerta">⚔ ¡Atacada!</span>' : x.enRuinas ? '<span class="pueblo-alerta ruinas">🏚 En ruinas</span>' : ''}</div>${htmlIncidente(x, undefined, undefined, '', e)}</div>`;
}

/** El Territorio de una plaza ajena, solo para mirar: su zona, los pueblos y las avanzadas que se ven. Sin cupos, sin obras ni nada que gestionar. */
function htmlPueblosAjenos(c: ContextoPlaza): string {
  const { proyeccion: p, asentamiento: a, escapar: e } = c;
  const f = deFueraDe(p, a);
  if (plazaDeTerritorio !== a.id) { plazaDeTerritorio = a.id; abiertoEnTerritorio = undefined; }
  const abierto = abiertoEnTerritorio && f.pueblos.some((x) => x.id === abiertoEnTerritorio) ? abiertoEnTerritorio : null;
  const botones = f.pueblos.map((x) => botonPueblo(x.id, iconoDePuebloAjeno(x, 22), `${nombreDePuebloAjeno(x)}${x.batallaId ? ' · ¡atacado!' : ''}`, x.batallaId ? 'atacado' : '',
    x.batallaId ? '<b class="pueblo-icono-alerta" aria-hidden="true">⚔</b>' : '', abierto === x.id, e)).join('');
  const abierta = f.pueblos.find((x) => x.id === abierto);
  const izquierda = [
    htmlZonaAjena(f, a, e),
    f.pueblos.length ? `<div class="obra-titulo"><span class="faction-kicker">Pueblos</span></div><div class="pueblo-iconos">${botones}</div>${abierta ? `<div class="pueblo-detalle">${tarjetaPuebloAjeno(a, abierta, e)}</div>` : ''}` : '',
  ].join('');
  const derecha = f.avanzadas.length
    ? `<div class="obra-titulo"><span class="faction-kicker">Avanzadas</span></div><div class="pueblo-cartas">${f.avanzadas.map((x) => tarjetaAvanzadaAjena(a, x, e)).join('')}</div>` : '';
  if (!izquierda && !derecha) return '<p class="mapa-lista-vacia">No se ve nada en su territorio.</p>';
  return `<div class="cols-completa territorio-cols">${izquierda ? `<div class="col-completa">${izquierda}</div>` : ''}${derecha ? `<div class="col-completa">${derecha}</div>` : ''}</div>`;
}

function htmlPueblos(c: ContextoPlaza): string {
  if (!esDeMiFaccion(c.proyeccion, c.asentamiento)) return htmlPueblosAjenos(c);
  const { proyeccion: p, asentamiento: a, escapar: e } = c;
  const { pueblos, obras } = deLaPlaza(p, a);
  const gestiona = c.cargo !== null && c.resideAqui;
  const { usados, total } = cupo(p, a);
  const lleno = total !== null && usados >= total;
  // A ventana completa (Víctor, 2026-11-06): la zona, los pueblos y marcar uno a la izquierda; las avanzadas a la derecha.
  const avanzadas = esDeMiFaccion(p, a) ? htmlAvanzadasDeLaPlaza(p, a, gestiona, c.cargo === 'gobernador' && c.resideAqui, e) : '';
  // qué está abierto: lo elegido, si sigue ahí; si no, lo de serie
  if (plazaDeTerritorio !== a.id) { plazaDeTerritorio = a.id; abiertoEnTerritorio = undefined; }
  const puedeMarcar = gestiona && !lleno;
  const ids = new Set([...pueblos.map((x) => x.id), ...obras.map((o) => o.id)]);
  let abierto = abiertoEnTerritorio === undefined ? (ids.size === 0 && puedeMarcar ? 'marcar' : null) : abiertoEnTerritorio;
  if (abierto === 'marcar' ? !puedeMarcar : abierto !== null && !ids.has(abierto)) abierto = null;

  const botones = [
    puedeMarcar ? `<button type="button" class="pueblo-icono-boton pueblo-marcar-boton${abierto === 'marcar' ? ' abierto' : ''}" data-pueblo-abrir="marcar" aria-expanded="${abierto === 'marcar'}" title="Marcar un pueblo nuevo" aria-label="Marcar un pueblo nuevo"><span class="pueblo-emblema" aria-hidden="true">+</span></button>` : '',
    ...pueblos.map((x) => {
      const aldea = esAldea(x);
      const cult = cultivo(cultivoDe(x));
      const nombre = `${nombreSinNivel(x)}${x.batallaId ? ' · ¡atacado!' : ''}${x.incidente ? (ocupada(x) ? ' · ocupado por los rebeldes' : ' · en resistencia') : ''}`;
      const distintivo = `<b class="pueblo-icono-nivel">${nivelDePueblo(x)}</b>${x.batallaId ? '<b class="pueblo-icono-alerta" aria-hidden="true">⚔</b>' : ''}`;
      return botonPueblo(x.id, aldea ? RECURSO_ICONO[cult.produce] ?? '🌾' : iconoEdificio(x.tipo, 22), nombre, [x.batallaId ? 'atacado' : '', claseDeIncidente(x)].filter(Boolean).join(' '), distintivo, abierto === x.id, e);
    }),
    ...obras.map((o) => {
      const levantando = o.terminaEn !== undefined;
      const completa = !levantando && Object.keys(faltan(o)).length === 0;
      const estado = levantando ? 'levantándose' : completa ? 'con todos los materiales' : 'faltan materiales';
      return botonPueblo(o.id, iconoDeObra(o), `${nombreDeObra(o, p)} · ${estado}`, levantando ? 'obra levantando' : completa ? 'obra completa' : 'obra faltan', '', abierto === o.id, e);
    }),
  ].join('');
  const x = pueblos.find((y) => y.id === abierto), o = obras.find((y) => y.id === abierto);
  const detalle = abierto === 'marcar' ? htmlMarcar(p, a, e)
    : x ? tarjetaPueblo(p, a, x, gestiona, c.cargo === 'gobernador' && c.resideAqui, obras, e)
      : o ? tarjetaObra(p, a, o, gestiona, e) : '';
  return `<div class="cols-completa territorio-cols"><div class="col-completa">${htmlZona(p, a, e)}
    <div class="obra-titulo"><span class="faction-kicker">Pueblos</span><span class="obra-chip${lleno ? ' lleno' : ''}" title="Cupo de pueblos por el nivel de la plaza">🏘 ${usados} / ${total ?? '—'}${total ? casillas(usados, total) : ''}</span>${ayuda('plaza:pueblos', 'Un pueblo es de la plaza: se marca aquí, una columna de tu Facción lleva sus materiales hasta la obra en el mapa y los entrega a su puerta (cualquier ciudadano de la columna), y con todo entregado se levanta. Su carro acarrea lo que produce a la plaza. Pulsa un pueblo para ver su detalle, y «+» para marcar uno nuevo.')}</div>
    ${botones ? `<div class="pueblo-iconos">${botones}</div>` : ''}
    ${ids.size === 0 && !puedeMarcar ? '<p class="mapa-lista-vacia">Esta plaza aún no tiene pueblos.</p>' : ''}
    ${detalle ? `<div class="pueblo-detalle">${detalle}</div>` : ''}
    ${gestiona ? (lleno && abierto === null ? '<p class="asent-lado-nota">🏘 Cupo lleno: para marcar otro pueblo, sube la plaza de nivel o destruye uno.</p>' : '')
      : ''}
    </div>${avanzadas ? `<div class="col-completa">${avanzadas}</div>` : ''}</div>`;
}

const ESTADO_CARRO: Record<string, string> = { disponible: 'parado en el pueblo', en_transito: 'camino de la plaza, cargado', retornando: 'volviendo vacío al pueblo', preparando: 'cargando', adjunta: 'enganchado a una columna', aparcada: 'aparcado' };

/** El carro de acarreo del pueblo en su interior (pestaña «Acarreo»): dónde va y lo que lleva y, desde su plaza madre (`madre`), su escolta, que se cede con el
 * carro parado. En Territorio va dentro de la tarjeta del pueblo (`carroEnTarjeta`). */
function htmlCarroDeAcarreo(p: ProyeccionJugador, x: PuebloDeMapa, e: Escapar, madre?: Asentamiento): string {
  const c = x.carroId ? p.caravanas.find((k) => k.id === x.carroId) : undefined;
  if (!x.carroId) return '<p class="asent-lado-nota">Sin carro de acarreo: la plaza madre lo repone sola en cuanto puede pagarlo (o lo compra su Gobernador o su Maestro de Obras con «Reponer carro»). Mientras, el pueblo acumula hasta llenarse.</p>';
  if (!c) return '<p class="asent-lado-nota">Tiene carro de acarreo.</p>';
  const lleva = listaRecursos(c.contenido ?? {});
  const cedidas = (c.escoltaIds ?? []).length;
  const linea = `<p class="asent-lado-nota">Carro de acarreo${e(textoDelCarro(p, x))} ${e(ESTADO_CARRO[c.estado ?? ''] ?? c.estado ?? '')}${lleva ? ` con ${e(lleva)}` : ''}${cedidas ? ` · ${cedidas} escuadra(s) de escolta` : ' · sin escolta'}.</p>`;
  if (!madre) return linea;
  const reside = (madre.casasCompradas ?? []).includes(p.heroeId);
  return `${linea}<div class="escolta-caravana">${escolta(c, p, reside, c.estado === 'disponible', puntosDeEscoltaDelCarro(madre, alLlegarDatos), e)}${htmlMercenariosPuestos(c, p, e)}</div>`;
}

/** Quien abre el mapa para elegir un punto (lo pone `main.ts`): `alElegir` devuelve el error del motor, o `null` si salió bien (y el mapa se cierra).
 * `sitios`, si los hay, se pintan sobre el mapa (los de la aldea). Con `carta`, tocar solo elige el sitio y sale esa carta junto a él, con
 * «Colocar aquí» (que llama a `alElegir`) y «Otro punto». */
export const selectorDePunto: { abrir: ((texto: string, centro: Point, zona: Point[] | undefined, alElegir: (q: Point) => Promise<string | null>, sitios?: SitiosDeAldea | null, cultivo?: Cultivo, carta?: (q: Point) => string) => void) | null } = { abrir: null };

/** Lo que ocupa sitio para una aldea: las plazas por un lado y los pueblos (y sus obras) por otro, que piden separaciones distintas. */
export function ocupadosParaAldea(p: ProyeccionJugador): { plazas: Point[]; pueblos: Point[] } {
  return {
    plazas: [...p.asentamientos.map((a) => a.posicion), ...(p.asentamientosAvistados ?? []).map((a) => a.posicion)],
    pueblos: [...(p.pueblos ?? []).map((x) => x.posicion), ...(p.obrasDeMapa ?? []).filter((o) => o.tipo !== 'mejoraAldea').map((o) => o.posicion)],
  };
}

/** Los mínimos de la aldea: fertilidad y las dos separaciones (`PUEBLOS_EXTRACTORES.aldea`); 0,3, 15 y 7,5 mientras no lleguen los datos. */
export function reglasDeAldea(): { fertilidadMinima: number; separacionAPlaza: number; separacionAPueblo: number } {
  const r = params()?.aldea;
  return { fertilidadMinima: r?.fertilidadMinima ?? 0.3, separacionAPlaza: r?.separacionAPlaza ?? 15, separacionAPueblo: r?.separacionAPueblo ?? 7.5 };
}

/** El anillo de la siguiente aldea de la plaza (motor 5907aa6, `anillo_de_aldea`): la k-ésima (contando las que tiene en cualquier estado) va
 * en el anillo que añade a la zona el primer nivel cuyo cupo de pueblos llega a k. Con el cupo 2/3/4/5/6 y los techos 30/50/70/80/90 u (23-11): las
 * dos primeras hasta 30 u, la tercera de 30 a 50 u, y así. */
export function anilloDeAldea(p: ProyeccionJugador, a: Asentamiento): { desde: number; hasta: number } {
  const { pueblos, obras } = deLaPlaza(p, a);
  const k = pueblos.filter(esAldea).length + obras.filter((o) => o.tipo === 'aldea').length + 1;
  const techos = techosDeZona(alLlegarDatos);
  const cupos = params()?.cupoPorNivel ?? { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 };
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

/** Los pueblos activos que pide el nivel 2 de una plaza (`NIVEL_ASENTAMIENTO.requisitos.2.pueblosActivos`; dos desde el motor 3d05872). */
function pueblosParaElNivel2(): string {
  const n = bloqueDeDatos<{ requisitos?: Record<string, { pueblosActivos?: number }> }>('NIVEL_ASENTAMIENTO', alLlegarDatos)?.requisitos?.['2']?.pueblosActivos ?? 2;
  return n === 1 ? 'un pueblo activo' : `${n} pueblos activos`;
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
  const radio = Math.max(...(a.zonaReal ?? []).map((q) => Math.hypot(q.x - a.posicion.x, q.y - a.posicion.y)), 6);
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

/**
 * La carta de la aldea en el punto tocado del mapa (punto 7, maqueta «rollo con varillas» cerrada con Víctor el 2026-12-14): el pergamino de los
 * contratos con la tierra del punto en la rampa de la capa de fertilidad (y la mejor de la zona), lo que daría, a cuánto queda de la plaza, el
 * coste y la obra, y «Colocar aquí» / «Otro punto»; si no cabe, por qué y solo «Elegir otro punto». El camino hasta la plaza solo lo mira el motor.
 */
export function htmlCartaDeAldea(p: ProyeccionJugador, a: Asentamiento, cultivoId: Cultivo, punto: Point, e: Escapar): string {
  const cult = cultivo(cultivoId), pr = params();
  const mapa = estadoCliente.mapaCache?.mapa;
  const { fertilidadMinima, separacionAPlaza, separacionAPueblo } = reglasDeAldea();
  const zona = zonaDeAldeaNueva(p, a), separacion = { plaza: separacionAPlaza, pueblo: separacionAPueblo };
  const sitio = mapa ? sitioDeAldea(mapa, zona, ocupadosParaAldea(p), fertilidadMinima, separacion, capaDeCultivo(cult.id), punto) : null;
  const mejor = sitiosDeLaPlaza(p, a, cult.id)?.mejor ?? 0;
  const motivo = sitio?.motivo ? textoDeMotivo(p, a, sitio.motivo, cult.conArticulo, sitio.f) : null;
  const { pueblos, obras } = deLaPlaza(p, a);
  const k = pueblos.filter(esAldea).length + obras.filter((o) => o.tipo === 'aldea').length + 1;
  const n1 = pr?.aldea?.niveles?.['1'], porGranja = pr?.aldea?.cultivos?.[cult.id]?.produccion;
  const coste = costeDeAldeaNueva();
  const fila = (etiqueta: string, cuerpo: string): string => `<div class="carta-aldea-fila"><span class="carta-aldea-et">${etiqueta}</span>${cuerpo}</div>`;
  // la tierra en la rampa de la capa de fertilidad, de la mínima a 1: el triángulo es este punto y la raya, la mejor de la zona
  const enBarra = (x: number): string => `${(Math.max(0, Math.min(1, (x - fertilidadMinima) / (1 - fertilidadMinima))) * 100).toFixed(1)}%`;
  const rampa = Array.from({ length: 8 }, (_, i) => { const [r, g, b] = colorDeFertilidad(fertilidadMinima + ((1 - fertilidadMinima) * i) / 7, fertilidadMinima); return `rgb(${r},${g},${b}) ${((i / 7) * 100).toFixed(1)}%`; }).join(',');
  const tierra = sitio && cult.granjas ? fila('Tierra', `<span class="carta-aldea-tierra"><b style="background:linear-gradient(90deg,${rampa})"></b>${mejor ? `<i style="left:${enBarra(mejor)}" title="La mejor de la zona"></i>` : ''}${sitio.f >= fertilidadMinima ? `<em style="left:${enBarra(sitio.f)}"></em>` : ''}</span><span class="carta-aldea-num">${coma(sitio.f)}</span>`)
    + fila('', `<small>${mejor && sitio.f >= mejor - 0.005 ? 'La mejor de la zona.' : mejor ? `La mejor de la zona da ${coma(mejor)}.` : ''}</small>`) : '';
  const daria = !n1 ? '' : cult.granjas
    ? (sitio && porGranja ? fila('Daría', `<span>${RECURSO_ICONO[cult.produce] ?? '🌾'} ${String(Math.round(n1.granjas * porGranja * sitio.f * 10) / 10).replace('.', ',')} por minuto</span><small>${piezasDeAldea(cult, n1)}, con toda la gente</small>`) : '')
    : fila('Tendría', `<span>🐄 ${piezasDeAldea(cult, n1)}</span><small>con su rebaño</small>`);
  const hay = (r: string): number => Math.floor(a.almacen?.[r]?.cantidad ?? 0);
  const fichas = coste ? Object.entries(coste).filter(([, n]) => n > 0).map(([r, n]) => `<span class="carta-aldea-ficha${hay(r) < n ? ' falta' : ''}" title="${e(`${Math.ceil(n)} ${RECURSO_NOMBRE[r] ?? r}`)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.ceil(n)}<small>/${hay(r)}</small></span>`).join('') : '';
  const datos = motivo ? '' : [
    daria,
    fila('Distancia', `<span>📍 a ${n0(distancia(punto, a.posicion))} u de la plaza</span>`),
    fichas ? fila('Coste', `<span class="carta-aldea-fichas">${fichas}</span>`) : '',
    n1 ? fila('Obra', `<span>${duracion(n1.obraMinutos)}</span><small>se lleva al sitio con su carro</small>`) : '',
  ].join('');
  const botones = motivo
    ? '<button class="carta-aldea-colocar" type="button" data-aldea-otro>⌖ Elegir otro punto</button>'
    : `<button class="carta-aldea-colocar" type="button" data-aldea-colocar>${RECURSO_ICONO[cult.produce] ?? '🌾'} Colocar aquí</button><button class="carta-aldea-otro" type="button" data-aldea-otro>Otro punto</button>`;
  return `<div class="orden-detalle carta-aldea" data-aldea-carta>
    <p class="contrato-titulo">Nueva aldea</p>
    <div class="carta-aldea-cab"><span class="carta-aldea-ico" aria-hidden="true">${RECURSO_ICONO[cult.produce] ?? '🌾'}</span><span><h3>${e(cult.aldea)}</h3><small>${e(a.nombre ?? 'La plaza')} · su ${k}.ª aldea</small></span></div>
    ${motivo ? `<div class="carta-aldea-motivo">✗ ${e(motivo[0])}<small>${e(motivo[1])}</small></div>` : ''}
    ${tierra}${datos}
    <div class="carta-aldea-botones">${botones}</div></div>`;
}

function cablearPueblos(c: ContextoPlaza): void {
  const { proyeccion: p, asentamiento: a, cuerpo } = c;
  alCargarDatos = c.refrescar;
  cablearEscolta(cuerpo, p, c.ejecutar, c.refrescar);
  const enviar = async (b: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    b.disabled = true;
    const mensaje = await c.ejecutar(tipo, params);
    b.disabled = false;
    if (mensaje) mostrarAviso(mensaje, true);
  };
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-recuperar-cancelar]').forEach((b) => b.addEventListener('click', () => void enviar(b, 'cancelarBatalla', { battleId: b.dataset.recuperarCancelar })));
  cuerpo.querySelectorAll<HTMLSelectElement>('[data-avanzada-tropa]').forEach((sel) => sel.addEventListener('change', () => {
    const avanzadaId = sel.closest<HTMLElement>('[data-avanzada-tarjeta]')?.dataset.avanzadaTarjeta;
    if (!avanzadaId) return;
    sel.disabled = true;
    void c.ejecutar('elegirTropaDeAvanzada', { heroeId: p.heroeId, avanzadaId, tropaId: sel.value }).then((mensaje) => {
      sel.disabled = false;
      if (mensaje) mostrarAviso(mensaje, true);
    });
  }));
  // un botón de la fila abre su detalle (y cierra el que hubiera); otro clic en el mismo lo cierra
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-pueblo-abrir]').forEach((b) => b.addEventListener('click', () => {
    abiertoEnTerritorio = b.getAttribute('aria-expanded') === 'true' ? null : b.dataset.puebloAbrir!;
    c.refrescar();
  }));
  // El nombre: ✎ abre el campo; Intro o ✓ lo guarda, Esc o ✕ lo deja como estaba.
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-pueblo-renombrar]').forEach((b) => b.addEventListener('click', () => {
    puebloRenombrando = b.dataset.puebloRenombrar!;
    c.refrescar();
    const campo = cuerpo.querySelector<HTMLInputElement>(`[data-pueblo-nombre="${CSS.escape(puebloRenombrando)}"]`);
    campo?.focus();
    campo?.select();
  }));
  const cerrarNombre = (): void => { puebloRenombrando = null; olvidarEdicion(cuerpo); c.refrescar(); };
  const guardarNombre = async (puebloId: string, boton?: HTMLButtonElement): Promise<void> => {
    const campo = cuerpo.querySelector<HTMLInputElement>(`[data-pueblo-nombre="${CSS.escape(puebloId)}"]`);
    if (boton) boton.disabled = true;
    const mensaje = await c.ejecutar('renombrarPueblo', { puebloId, nombre: (campo?.value ?? '').trim() });
    if (boton) boton.disabled = false;
    if (mensaje) { mostrarAviso(mensaje, true); return; }
    cerrarNombre();
  };
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-pueblo-guardar]').forEach((b) => b.addEventListener('click', () => void guardarNombre(b.dataset.puebloGuardar!, b)));
  cuerpo.querySelector('[data-pueblo-cancelar]')?.addEventListener('click', cerrarNombre);
  cuerpo.querySelectorAll<HTMLInputElement>('[data-pueblo-nombre]').forEach((campo) => campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); void guardarNombre(campo.dataset.puebloNombre!); }
    else if (ev.key === 'Escape') { ev.stopPropagation(); cerrarNombre(); }
  }));
  cuerpo.querySelectorAll<HTMLInputElement>('[data-pueblo-nodo]').forEach((r) => r.addEventListener('change', () => { if (r.checked) nodoElegido = r.value; }));
  // el cultivo cambia lo que da y dónde cabe: se repinta la carta
  cuerpo.querySelectorAll<HTMLInputElement>('[data-pueblo-cultivo]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { cultivoElegido = r.value as Cultivo; c.refrescar(); } }));
  cuerpo.querySelectorAll<HTMLButtonElement>('[data-pueblo-accion]').forEach((b) => b.addEventListener('click', () => {
    const puebloId = b.dataset.pueblo ?? '';
    switch (b.dataset.puebloAccion) {
      case 'mejorar': return void enviar(b, 'mejorarAldea', { heroeId: p.heroeId, puebloId });
      case 'carro': return void enviar(b, 'reponerCarroDeAcarreo', { heroeId: p.heroeId, puebloId });
      case 'mejorar-carro': return void enviar(b, 'mejorarCarroDeAcarreo', { heroeId: p.heroeId, puebloId });
      case 'destruir':
        {
        const pueblo = puebloId.startsWith('pueblo-') && (p.pueblos ?? []).some((x) => x.id === puebloId);
        void confirmar(pueblo ? 'No se recupera nada de lo que guarda ni de lo que costó.' : 'Lo entregado no se devuelve.', { titulo: pueblo ? '¿Destruir el pueblo?' : '¿Cancelar la obra?', aceptar: pueblo ? 'Destruir' : 'Cancelar la obra', cancelar: 'Volver', peligro: true })
          .then((ok) => { if (ok) void enviar(b, 'destruirPueblo', { heroeId: p.heroeId, puebloId }); });
      }
        return;
      case 'marcar-nodo': {
        const nodoId = cuerpo.querySelector<HTMLInputElement>('[data-pueblo-nodo]:checked')?.value;
        if (nodoId) void enviar(b, 'marcarPueblo', { asentamientoId: a.id, heroeId: p.heroeId, nodoId });
        return;
      }
      case 'elegir-aldea': {
        const cult = cultivoDeLaAldeaNueva(p, a);
        // los cuadritos verdes son la tierra buena de SU cultivo (`sitiosDeLaPlaza` con su capa); el modo mapa pone además la capa de
        // fertilidad en ese cultivo si está puesta (0.194.0, Víctor 2026-11-10)
        const sinCapa = capaQueFalta(cult.id);
        selectorDePunto.abrir?.(sinCapa ? `Pulsa en el mapa donde levantar la ${cult.aldea.toLowerCase()}. ${sinCapa}` : `Pulsa en el mapa donde levantar la ${cult.aldea.toLowerCase()}: en color, la tierra buena para ${cult.conArticulo} de la zona donde cabe, del amarillo (justa) al verde oscuro (la más fértil) (en gris, buena pero pegada a una plaza, un pueblo o un río). Dentro de los aros rojos no cabe: van alrededor de cada plaza, la tuya también, y de cada pueblo.`, a.posicion, a.zonaReal,
          (punto) => c.ejecutar('marcarAldea', { asentamientoId: a.id, heroeId: p.heroeId, punto, cultivo: cult.id }), sitiosDeLaPlaza(p, a, cult.id), cult.id,
          (punto) => { const q = estadoCliente.proyeccionUltima ?? p; return htmlCartaDeAldea(q, q.asentamientos.find((x) => x.id === a.id) ?? a, cult.id, punto, c.escapar); });
        return;
      }
      case 'recuperar': return void enviar(b, 'recuperarEstructura', { heroeId: p.heroeId, ...(b.dataset.avanzada ? { avanzadaId: b.dataset.avanzada } : { puebloId }) });
      case 'mejorar-avanzada': return void enviar(b, 'mejorarAvanzada', { heroeId: p.heroeId, avanzadaId: b.dataset.avanzada });
      case 'reparar-avanzada': return void enviar(b, 'repararAvanzada', { heroeId: p.heroeId, avanzadaId: b.dataset.avanzada });
      case 'destruir-avanzada':
        void confirmar('Se pierde lo que guarda su almacén, y las escuadras de su guarnición vuelven a los campamentos de sus héroes.', { titulo: '¿Destruir la avanzada?', aceptar: 'Destruir', cancelar: 'Volver', peligro: true })
          .then((ok) => { if (ok) void enviar(b, 'destruirAvanzada', { heroeId: p.heroeId, avanzadaId: b.dataset.avanzada }); });
        return;
      case 'cancelar-obra':
        void confirmar('Lo entregado no se devuelve.', { titulo: '¿Cancelar la obra?', aceptar: 'Cancelar la obra', cancelar: 'Volver', peligro: true })
          .then((ok) => { if (ok) void enviar(b, 'cancelarObra', { heroeId: p.heroeId, obraId: b.dataset.obra }); });
        return;
      case 'elegir-avanzada':
        selectorDePunto.abrir?.('Pulsa en el mapa donde colocar la atalaya: dentro de la zona de la plaza, fuera de la ciudad y sin pisar otro pueblo, avanzada o campamento.', a.posicion, a.zonaReal,
          (punto) => c.ejecutar('colocarAvanzada', { asentamientoId: a.id, heroeId: p.heroeId, posicion: punto }), null);
        return;
    }
  }));
}

export const SUBPESTANA_PUEBLOS: SubpestanaPlaza = { id: 'pueblos', etiqueta: 'Territorio', html: htmlPueblos, cablear: cablearPueblos };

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
const obraSobre = (p: ProyeccionJugador, destinoId: string): ObraDeMapa | undefined =>
  (p.obrasDeMapa ?? []).find((o) => o.destinoId === destinoId && (o.tipo === 'mejoraAvanzada' || o.tipo === 'reparacion' || o.tipo === 'mejoraAldea'));

/** La obra a la puerta (0.193.0): si es tuya y aún pide materiales, un botón «Obra» que abre la entrega; si ya se levanta, una línea con lo que falta. */
function puertaDeObra(p: ProyeccionJugador, o: ObraDeMapa | undefined, c: ContextoFicha): { accion?: AccionPuerta; ventana?: () => VentanaPuerta; nota: string } {
  if (!o || !o.propia) return { nota: '' };
  if (o.terminaEn !== undefined && !cancelaObraALaPuerta(p, o)) return { nota: `<p class="asent-lado-nota">🔨 ${c.escapar(nombreDeObra(o, p))}: se levanta, ${c.escapar(textoEnTiempoReal(o.terminaEn - p.instante))}.</p>` };
  return {
    accion: { id: 'obra', etiqueta: 'Obra', icono: '🔨', ventana: true },
    ventana: () => ({ titulo: nombreDeObra(o, p), icono: '🔨', ancho: 'estrecha', html: htmlEntrega(p, o, c), cablear: (cuerpo) => cablearEntrega(cuerpo, p, o, c) }),
    nota: '',
  };
}

/** «Atacar» un pueblo o una avanzada ajenos (no de una Facción aliada ni vasalla), y «La batalla» si ya la hay; con el motivo si aún no se puede. */
function puertaDeAtaque(p: ProyeccionJugador, x: { madreId: string; posicion: Point; batallaId?: string }, propio: boolean, c: ContextoFicha): AccionPuerta[] {
  const acciones: AccionPuerta[] = [];
  if (x.batallaId && (p.batallas ?? []).some((b) => b.battleId === x.batallaId)) acciones.push({ id: 'batalla', etiqueta: 'La batalla', icono: '⚔', titulo: 'Abre la batalla: desde ella te unes a un lado.' });
  if (propio || faccionAmiga(p, madreDe(p, x).faccionId) || x.batallaId) return acciones;
  const { distancia: d, impide } = c.alcance(x.posicion, true);
  if (d === null) return acciones;
  acciones.push({ id: 'atacar', etiqueta: 'Atacar', icono: '⚔', principal: true, motivo: impide || undefined });
  return acciones;
}

/** Lo que la ficha del mapa añade de un incidente: en resistencia o ocupada por los rebeldes (con su gravedad). */
const notaDeIncidente = (x: PuebloDeMapa | AvanzadaDeMapa): string => (!x.incidente ? '' : x.incidente.tipo === 'resistencia' ? ' <strong>En resistencia.</strong>' : ` <strong>Ocupada por los rebeldes (gravedad ${x.incidente.gravedad} de 4).</strong>`);

/** «Recuperar» a la puerta de una estructura ocupada de tu Facción: apagado, con el motivo, hasta que tu columna esté en su puerta. */
function accionRecuperar(p: ProyeccionJugador, x: PuebloDeMapa | AvanzadaDeMapa): AccionPuerta[] {
  if (!ocupada(x) || !('propio' in x ? x.propio : x.propia)) return [];
  return [{ id: 'recuperar', etiqueta: 'Recuperar', icono: '⚔', principal: true, motivo: motivoSinRecuperar(p, x) || undefined, titulo: 'Lanza la lucha contra los rebeldes: 30 segundos de convocatoria para que se unan los héroes de tu Facción y sus aliadas.' }];
}

function cablearAtaque(cont: HTMLElement, p: ProyeccionJugador, x: { id: string; batallaId?: string }, tipo: 'pueblo' | 'avanzada', c: ContextoFicha): void {
  const r = cont.querySelector<HTMLButtonElement>('[data-puerta="recuperar"]');
  r?.addEventListener('click', async () => {
    r.disabled = true;
    const mensaje = await c.ejecutar('recuperarEstructura', { heroeId: p.heroeId, ...(tipo === 'pueblo' ? { puebloId: x.id } : { avanzadaId: x.id }) });
    r.disabled = false;
    const err = cont.querySelector<HTMLElement>('[data-puerta-error]');
    if (err) err.textContent = mensaje ?? '';
    if (!mensaje) c.aviso('Lanzas la recuperación: 30 segundos para que se unan.');
  });
  const b = cont.querySelector<HTMLButtonElement>('[data-puerta="atacar"]');
  b?.addEventListener('click', async () => {
    b.disabled = true;
    const mensaje = await c.ejecutar('atacar', { heroeId: p.heroeId, objetivo: { tipo, id: x.id } });
    b.disabled = false;
    const err = cont.querySelector<HTMLElement>('[data-puerta-error]');
    if (err) err.textContent = mensaje ?? '';
    if (!mensaje) c.aviso(tipo === 'pueblo' ? 'Atacas el pueblo.' : 'Atacas la avanzada.');
  });
  cont.querySelector<HTMLButtonElement>('[data-puerta="batalla"]')?.addEventListener('click', () => { if (x.batallaId) c.verBatalla(x.batallaId); });
}

/** La ficha de una avanzada: qué es, de qué plaza y si está en ruinas o la atacan, y los botones de lo que se hace a su puerta. */
export const FICHA_AVANZADA: FichaMapaExtra = {
  tipo: 'avanzadaMapa',
  buscar: (p, id) => (p.avanzadas ?? []).find((x) => x.id === id),
  html: (p, x: AvanzadaDeMapa, c) => {
    const e = c.escapar;
    const puerta = puertaDeAvanzada(p, x, e, c.ejecutar);
    const obra = puertaDeObra(p, obraSobre(p, x.id), c);
    const acciones = [...puerta.acciones, ...(obra.accion ? [obra.accion] : []), ...accionRecuperar(p, x), ...puertaDeAtaque(p, x, x.propia, c)];
    return `<span class="faction-kicker">${x.propia ? 'Avanzada de tu Facción' : 'Avanzada ajena'}</span>
      <h3>${e(ETAPA_AVANZADA[x.etapa] ?? 'Avanzada')}</h3>
      <p class="asent-lado-nota">De ${e(nombrePlaza(p, x.madreId))}.${x.enRuinas ? ' En ruinas.' : ''}${x.batallaId ? ' <strong>La están atacando.</strong>' : ''}${notaDeIncidente(x)}</p>
      ${obra.nota}${htmlAccionesPuerta(acciones, e)}${puerta.nota}<p class="faction-error" data-puerta-error role="alert"></p>`;
  },
  cablear: (cont, p, x: AvanzadaDeMapa, c) => { cablearPuertaDeAvanzada(cont, p, x, c.ejecutar); cablearAtaque(cont, p, x, 'avanzada', c); },
  ventanas: (p, x: AvanzadaDeMapa, c) => {
    const obra = puertaDeObra(p, obraSobre(p, x.id), c);
    const ventanas = { ...puertaDeAvanzada(p, x, c.escapar, c.ejecutar).ventanas };
    if (obra.ventana) ventanas.obra = obra.ventana;
    return ventanas;
  },
};

export const FICHA_PUEBLO: FichaMapaExtra = {
  tipo: 'puebloMapa',
  buscar: (p, id) => (p.pueblos ?? []).find((x) => x.id === id),
  html: (p, x: PuebloDeMapa, c) => {
    const e = c.escapar;
    const entrar = puertaDePueblo(p, x);
    const obra = puertaDeObra(p, obraSobre(p, x.id), c);
    const guarnicion: AccionPuerta[] = x.propio && !ocupada(x) && columnaALaPuerta(p, x.posicion) ? [{ id: 'guarnicion', etiqueta: 'Guarnición', icono: '🛡', ventana: true, titulo: 'Deja o recoge tropa de tu columna sin entrar.' }] : [];
    if (cargaALaPuerta(p, x)) guarnicion.push({ id: 'almacen', etiqueta: 'Almacén', icono: '📦', ventana: true, titulo: 'Pasa bienes entre el almacén del pueblo y el carro de tu columna sin entrar.' });
    const acciones = [...entrar.acciones, ...(obra.accion ? [obra.accion] : []), ...guarnicion, ...accionRecuperar(p, x), ...puertaDeAtaque(p, x, x.propio, c)];
    return `<span class="faction-kicker">${x.propio ? 'Pueblo de tu Facción' : 'Pueblo ajeno'}</span>
      <h3>${e(nombreDePueblo(x))}</h3>
      <p class="asent-lado-nota">De ${e(nombrePlaza(p, x.madreId))}.${x.batallaId ? ' <strong>Lo están atacando.</strong>' : ''}${notaDeIncidente(x)}</p>
      ${x.propio ? `<p class="asent-lado-nota">${x.fertilidad !== undefined ? `Fertilidad ${x.fertilidad.toFixed(2).replace('.', ',')}. ` : ''}${x.carroId ? 'Su carro acarrea a la plaza.' : 'Sin carro de acarreo.'}</p>` : ''}
      ${obra.nota}${htmlAccionesPuerta(acciones, e)}${entrar.nota ? `<p class="asent-lado-nota">${e(entrar.nota)}</p>` : ''}<p class="faction-error" data-puerta-error role="alert"></p>`;
  },
  cablear: (cont, p, x: PuebloDeMapa, c) => {
    const b = cont.querySelector<HTMLButtonElement>('[data-puerta="entrar"]');
    b?.addEventListener('click', async () => {
      b.disabled = true;
      const mensaje = await c.ejecutar('entrarEnPueblo', { heroeId: p.heroeId, puebloId: x.id });
      b.disabled = false;
      const err = cont.querySelector<HTMLElement>('[data-puerta-error]');
      if (err) err.textContent = mensaje ?? '';
    });
    cablearAtaque(cont, p, x, 'pueblo', c);
  },
  ventanas: (p, x: PuebloDeMapa, c) => {
    const obra = puertaDeObra(p, obraSobre(p, x.id), c);
    const ventanas: Record<string, () => VentanaPuerta> = {};
    if (obra.ventana) ventanas.obra = obra.ventana;
    // la guarnición de un pueblo o una aldea de tu Facción, con la columna a su puerta (motor 906fb24: guarnecerPueblo / retirarDePueblo)
    if (x.propio && !ocupada(x) && columnaALaPuerta(p, x.posicion)) {
      ventanas.guarnicion = () => ({
        titulo: 'Guarnición', icono: '🛡', ancho: 'normal',
        html: `${htmlGuarnicion(p, x, true, c.escapar)}<p class="faction-error" data-pueblo-dentro-error role="alert"></p>`,
        cablear: (cuerpo) => cablearInteriorPueblo(cuerpo, p, x, c.ejecutar, c.repintar),
      });
    }
    if (cargaALaPuerta(p, x)) {
      const sitio = sitioDelPueblo(x);
      ventanas.almacen = () => ({
        titulo: 'Almacén', icono: '📦', ancho: 'centrada',
        html: htmlAlmacenPuerta(p, sitio, c.escapar),
        cablear: (cuerpo) => cablearAlmacenPuerta(cuerpo, p, sitio, c.ejecutar, c.escapar),
      });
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

/** El almacén del pueblo para la ventana «Almacén» (a la puerta y dentro, en Carga). */
function sitioDelPueblo(x: PuebloDeMapa) {
  return sitioDePueblo(x, nombreDePueblo(x), produce(x));
}

const escaparTexto = (t: string): string => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** «Entrar» en el pueblo: con tu columna a su puerta, en uno de tu Facción o de una aliada o vasalla (el acceso es el de la plaza madre). Entra
 * el que va solo; un ejército, por orden de su Líder. Si aún no se puede, no hay botón y la nota dice por qué. */
function puertaDePueblo(p: ProyeccionJugador, x: PuebloDeMapa): { acciones: AccionPuerta[]; nota: string } {
  const mi = miColumna(p);
  if (!mi || ocupada(x) || !(x.propio || faccionAmiga(p, madreDe(p, x).faccionId))) return { acciones: [], nota: '' };
  const d = distanciaAlBorde(p, mi.posicionActual, x.posicion);
  const puerta = radioDePuerta();
  const solo = mi.participantes.length === 1;
  if (d > puerta) return { acciones: [], nota: `Acerca tu columna: está a ${n0(Math.ceil(d))} del borde y se entra a ${puerta} o menos.` };
  if (!solo && mi.liderId !== p.heroeId) return { acciones: [], nota: 'Solo el Líder hace entrar al ejército.' };
  return { acciones: [{ id: 'entrar', etiqueta: solo ? 'Entrar' : 'Entrar con el ejército', icono: '🚪', principal: true }], nota: '' };
}

/** Lo que pide la obra, recurso a recurso (0.138.0, Víctor 2026-11-04): icono, barra de lo entregado, «faltan» y lo que lleva tu columna de ese
 * material (en verde si alcanza), con la barra del total arriba. */
function htmlMaterialesDeObra(o: ObraDeMapa, lleva: Record<string, number> | undefined, e: Escapar): string {
  const filas = Object.entries(o.requerido);
  const pedido = filas.reduce((t, [, n]) => t + n, 0);
  const hecho = filas.reduce((t, [r, n]) => t + Math.min(n, o.entregado[r] ?? 0), 0);
  const total = pedido > 0 ? hecho / pedido : 1;
  const lineas = filas.map(([r, n]) => {
    const hay = Math.min(n, o.entregado[r] ?? 0);
    const queda = Math.max(0, n - hay);
    const tuyo = Math.floor(lleva?.[r] ?? 0);
    const listo = queda === 0;
    const columna = listo || lleva === undefined ? '' : `<small class="obra-entrega-lleva${tuyo >= queda ? ' alcanza' : tuyo > 0 ? ' parte' : ''}" title="Lo que lleva tu columna de ${e(RECURSO_NOMBRE[r] ?? r)}">🛒 ${n0(tuyo)}</small>`;
    return `<div class="obra-entrega-fila${listo ? ' lista' : ''}">
        <span class="obra-entrega-icono">${RECURSO_ICONO[r] ?? '📦'}</span>
        <span class="obra-entrega-nombre">${e(RECURSO_NOMBRE[r] ?? r)}</span>
        <span class="obra-entrega-barra">${barraAvance(n ? hay / n : 1)}</span>
        <span class="obra-entrega-cifra"><b>${n0(hay)}</b><small>/${n0(n)}</small></span>
        <span class="obra-entrega-falta">${listo ? '✓' : `faltan ${n0(queda)}`}${columna}</span>
      </div>`;
  }).join('');
  return `<div class="obra-entrega">
      <div class="obra-entrega-total"><span>${total >= 1 ? '✓ Todo entregado: se levanta' : '📦 Materiales entregados'}</span><b>${Math.floor(total * 100)} %</b></div>
      ${barraAvance(total)}
      <div class="obra-entrega-filas">${lineas}</div>
    </div>`;
}

/** ¿Cancela esta obra a su puerta? La de un pueblo o una aldea (levantarlo o su subida de nivel, motor 2026-11-19, Víctor: «estando parado en la
 * construcción junto al botón de entregar materiales»): el Gobernador o el Maestro de Obras de la madre, con su columna a la puerta. Las de una
 * avanzada se cancelan desde la plaza. */
function cancelaObraALaPuerta(p: ProyeccionJugador, o: ObraDeMapa): boolean {
  return o.propia && (o.tipo === 'pueblo' || o.tipo === 'aldea' || o.tipo === 'mejoraAldea') && gestionaLaMadre(p, o.madreId) && columnaALaPuerta(p, o.posicion);
}

function htmlEntrega(p: ProyeccionJugador, o: ObraDeMapa, c: { escapar: Escapar }): string {
  const e = c.escapar;
  const mi = miColumna(p);
  const d = mi ? distanciaAlBorde(p, mi.posicionActual, o.posicion) : null;
  const puerta = radioDePuerta();
  const motivo = o.terminaEn !== undefined ? '' : !o.propia ? '' : !mi ? 'Hace falta una columna tuya con los materiales en su carro o en sus caravanas.'
    : d! > puerta ? `Acerca tu columna a la obra: está a ${n0(Math.ceil(d!))} del borde y se entrega a ${puerta} o menos (un clic en la obra la lleva).` : '';
  // Levantándose, lo que se entregó (motor 57940ef1: hasta entonces la obra arrancada llegaba sin materiales).
  return `${o.terminaEn !== undefined ? `<div class="obra-entrega levantando"><div class="obra-entrega-total"><span>🔨 Levantándose</span><b>⏳ ${e(textoEnTiempoReal(o.terminaEn - p.instante))}</b></div>${barraAvance(null)}</div>${Object.keys(o.requerido).length ? htmlMaterialesDeObra(o, undefined, e) : ''}`
      : htmlMaterialesDeObra(o, mi?.suministro, e)}
    ${o.propia && o.terminaEn === undefined ? `<div class="mapa-seleccion-acciones"><button class="btn-primary" type="button" data-obra-entregar="${e(o.id)}"${motivo ? ` disabled title="${e(motivo)}"` : ''}>Entregar materiales</button></div>
      ${motivo ? `<p class="asent-lado-nota">${e(motivo)}</p>` : '<p class="asent-lado-nota">Se entrega lo que falta de lo que lleve tu columna: primero el carro, luego las caravanas enganchadas.</p>'}
      <p class="faction-error" data-obra-error role="alert"></p>` : ''}
    ${cancelaObraALaPuerta(p, o) ? `<div class="mapa-seleccion-acciones"><button class="anillo-abandonar" type="button" data-obra-cancelar="${e(o.id)}" title="${o.tipo === 'mejoraAldea' ? 'El pueblo sigue en su nivel; lo entregado no se devuelve.' : 'Quita la obra; lo entregado no se devuelve.'}">✕ ${o.tipo === 'mejoraAldea' ? 'Cancelar la mejora' : 'Cancelar la obra'}</button></div>
      ${o.terminaEn !== undefined ? '<p class="faction-error" data-obra-error role="alert"></p>' : ''}` : ''}`;
}

function cablearEntrega(cont: HTMLElement, p: ProyeccionJugador, o: ObraDeMapa, c: { ejecutar: (tipo: string, params: object) => Promise<string | null> }): void {
  const b = cont.querySelector<HTMLButtonElement>(`[data-obra-entregar="${o.id}"]`);
  b?.addEventListener('click', async () => {
    b.disabled = true;
    const mensaje = await c.ejecutar('entregarEnObra', { heroeId: p.heroeId, obraId: o.id, materiales: {} });
    b.disabled = false;
    const err = cont.querySelector<HTMLElement>('[data-obra-error]');
    if (err) err.textContent = mensaje ?? '';
  });
  const x = cont.querySelector<HTMLButtonElement>(`[data-obra-cancelar="${o.id}"]`);
  x?.addEventListener('click', async () => {
    const mejora = o.tipo === 'mejoraAldea';
    if (!await confirmar(mejora ? 'El pueblo sigue en su nivel y produciendo. Lo entregado no se devuelve.' : 'Lo entregado no se devuelve.', { titulo: mejora ? '¿Cancelar la mejora?' : '¿Cancelar la obra?', aceptar: mejora ? 'Cancelar la mejora' : 'Cancelar la obra', cancelar: 'Volver', peligro: true })) return;
    x.disabled = true;
    const mensaje = await c.ejecutar('cancelarObra', { heroeId: p.heroeId, obraId: o.id });
    x.disabled = false;
    const err = cont.querySelector<HTMLElement>('[data-obra-error]');
    if (err) err.textContent = mensaje ?? '';
  });
}

export const FICHA_OBRA: FichaMapaExtra = {
  tipo: 'obraMapa',
  buscar: (p, id) => (p.obrasDeMapa ?? []).find((o) => o.id === id),
  html: (p, o: ObraDeMapa, c) => `<span class="faction-kicker">${o.propia ? 'Obra de tu Facción' : 'Obra ajena'}</span>
    <h3>${c.escapar(nombreDeObra(o, p))}</h3>
    <p class="asent-lado-nota">De ${c.escapar(nombrePlaza(p, o.madreId))}.${o.propia ? '' : ' Pendiente, se ve pero no se puede atacar.'}</p>
    ${o.propia ? htmlEntrega(p, o, c) : ''}`,
  cablear: (cont, p, o: ObraDeMapa, c) => cablearEntrega(cont, p, o, c),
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

/** Barra de un almacén o del rebaño frente a su tope. */
function barra(valor: number, tope: number): string {
  const pct = tope > 0 ? Math.min(100, Math.round((valor / tope) * 100)) : 0;
  return `<div class="carro-barra carro-barra-${pct >= 100 ? 'llena' : pct >= 80 ? 'casi' : 'ok'}"><span style="width:${pct}%"></span></div>`;
}

/** Lo que produce el pueblo (lo único que se le puede dejar, `Pueblo::recursos` del motor): la aldea, lo de sus granjas y, si lleva corrales (la
 * ganadera, desde el motor 3d05872), lo de su rebaño (piel, carne y leche); un extractor, lo que guarda su almacén. */
export function produce(x: PuebloDeMapa): string[] {
  if (!esAldea(x)) return Object.keys(x.almacen).filter((r) => r);
  const c = cultivo(cultivoDe(x));
  const rebano = c.corrales ? ['piel', 'carne', 'leche'] : [];
  return [...new Set([...(c.granjas ? [c.produce] : []), ...rebano])];
}

/** La guarnición: los de serie, la tuya (con «Retirar») y lo que puedes dejar de tu columna (con «Dejar»), dentro de tu cupo de Liderazgo. */
function htmlGuarnicion(p: ProyeccionJugador, x: PuebloDeMapa, ciudadano: boolean, e: Escapar): string {
  const aldea = esAldea(x);
  const mias = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'pueblo' && s.contenedor.puebloId === x.id);
  const columna = miColumna(p);
  const libres = columna ? p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0) : [];
  const usado = mias.reduce((t, s) => t + s.costeLiderazgo, 0);
  const cupo = x.cupoGuarnicionPorHeroe;
  const libre = cupo === undefined ? Infinity : cupo - usado;
  const deOtros = Math.max(0, (x.guarnicionJugadoresIds ?? []).length - mias.length);
  const serie = `${aldea ? 'Granjeros' : 'Mineros'} de serie${x.guarnicionReponeEn && x.guarnicionReponeEn > p.instante ? ` (mermada: el siguiente vuelve en ${e(textoEnTiempoReal(x.guarnicionReponeEn - p.instante))})` : ''}`;
  const cabecera = `<div class="carro-ocupacion"><strong class="heroe-sub">Guarnición${ayuda('pueblo:guarnicion', 'Además de los de serie, cada ciudadano de la Facción de la plaza madre puede dejar aquí escuadras de su columna, hasta su cupo de Liderazgo. Defienden el pueblo aunque tú no estés y se quedan al salir; vuelven solas a tu campamento si el pueblo desaparece o dejas la Facción.')}</strong>${cupo !== undefined ? `<span>tu cupo ${usado} / ${cupo}</span>` : ''}</div>
    ${cupo !== undefined ? barra(usado, cupo) : ''}
    <p class="asent-lado-nota">${serie}${deOtros ? ` y ${deOtros} escuadra(s) de otros héroes` : ''}.</p>`;
  // Los mercenarios del pool de la plaza madre (sin ella a la vista, ninguno).
  const mercenarios = htmlMercenariosGuarnicion(p, p.asentamientos.find((a) => a.id === x.madreId), { campo: 'puebloId', id: x.id }, aldea ? 'la aldea' : 'el pueblo', e);
  if (!ciudadano) return `${cabecera}${mercenarios}`;
  const tuyas = mias.length ? `<div class="salida-huecos">${mias.map((s) => cartaDeEscuadra(s, `${s.cantidad} hombres ${chipLiderazgo(s)}`, `<button class="salida-hueco-quitar" type="button" data-pueblo-dentro="retirar" data-escuadra="${e(s.id)}" title="Recogerla a tu columna" aria-label="Retirar ${e(s.nombre)}">✕</button>`)).join('')}</div>` : '';
  const dejar = libres.length ? `<div class="salida-elegir">${libres.map((s) => {
    const cabe = s.costeLiderazgo <= libre;
    return candidataDeEscuadra(s, `data-pueblo-dentro="guarnecer" data-escuadra="${e(s.id)}"${cabe ? '' : ` disabled title="No cabe: te quedan ${Math.max(0, libre)} de Liderazgo"`}`, `${s.cantidad} hombres ${chipLiderazgo(s)} · Dejar`);
  }).join('')}</div>` : '<p class="asent-lado-nota">Tu columna no trae escuadras que dejar.</p>';
  return `${cabecera}${tuyas}<strong class="heroe-sub">De tu columna</strong>${dejar}${mercenarios}`;
}

/** Escolta del carro de acarreo desde dentro: escuadras de tu columna, con el carro parado aquí. */
function htmlEscoltaDentro(p: ProyeccionJugador, x: PuebloDeMapa, e: Escapar): string {
  const c = x.carroId ? p.caravanas.find((k) => k.id === x.carroId) : undefined;
  if (!c) return '';
  const parada = c.estado === 'disponible';
  const cedidas = p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'escolta' && s.contenedor.caravanaId === c.id);
  const columna = miColumna(p);
  const libres = columna ? p.heroe.escuadrones.filter((s) => s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna.id && s.cantidad > 0) : [];
  // Dentro del pueblo no se está en la madre: su Mercado (que fija el cupo) se lee de la ficha que llega de ella.
  const madre = p.asentamientos.find((a) => a.id === x.madreId) ?? (p.asentamientosAvistados.find((a) => a.id === x.madreId) as Asentamiento | undefined);
  const cupo = c.escoltaLiderazgo?.cupo ?? (madre ? puntosDeEscoltaDelCarro(madre, alLlegarDatos) : undefined);
  const usado = c.escoltaLiderazgo?.usado ?? cedidas.reduce((t, s) => t + s.costeLiderazgo, 0);
  const libre = cupo === undefined ? Infinity : cupo - usado;
  const otros = Math.max(0, (c.escoltaIds ?? []).length - cedidas.length);
  return `<div class="carro-ocupacion"><strong class="heroe-sub">Escolta del carro${ayuda('pueblo:escolta', 'Cede escuadras de tu columna al carro de acarreo mientras está parado aquí: viajan con él a la plaza y vuelven. El cupo de escolta, en Liderazgo, es el del Mercado de la plaza madre o, si no tiene, el del primer nivel. «Retirar» las devuelve a tu columna.')}</strong><span>${cupo !== undefined ? `cupo ${usado} / ${cupo}` : madre ? 'la madre no tiene Mercado: sin cupo' : 'cupo desconocido'}</span></div>
    ${cupo !== undefined ? barra(usado, cupo) : ''}
    <p class="asent-lado-nota">${cedidas.length + otros ? `${cedidas.length + otros} escuadra(s) de escolta${otros ? `, ${otros} de otros héroes` : ''}` : 'Sin escolta'}.${parada ? '' : ' Solo se cambia con el carro parado aquí.'}</p>
    ${cedidas.length ? `<div class="salida-huecos">${cedidas.map((s) => cartaDeEscuadra(s, `${s.cantidad} hombres ${chipLiderazgo(s)}`, parada ? `<button class="salida-hueco-quitar" type="button" data-pueblo-dentro="quitar-escolta" data-escuadra="${e(s.id)}" data-caravana="${e(c.id)}" title="Devolverla a tu columna" aria-label="Retirar ${e(s.nombre)}">✕</button>` : '')).join('')}</div>` : ''}
    ${parada && libres.length ? `<div class="salida-elegir">${libres.map((s) => {
      const cabe = s.costeLiderazgo <= libre;
      return candidataDeEscuadra(s, `data-pueblo-dentro="escolta" data-escuadra="${e(s.id)}" data-caravana="${e(c.id)}"${cabe ? '' : ` disabled title="No cabe: quedan ${Math.max(0, libre)} de Liderazgo"`}`, `${s.cantidad} hombres ${chipLiderazgo(s)} · Escoltar`);
    }).join('')}</div>` : ''}`;
}

// DENTRO DEL PUEBLO (decisión de Víctor, 2026-10-29): la misma forma que la pantalla de la plaza. Al centro su trazado (`htmlTrazadoPueblo`), con los
// huecos de todos los niveles aunque aún no estén construidos; las partes (`pestanasDePueblo`) se abren en ventanas, como en la plaza.
// Salir va por la ventana común «Salir al mundo» (ventanaSalida.ts).
export type PestanaPueblo = 'resumen' | 'guarnicion' | 'acarreo' | 'carga';

/** Un carro de acarreo, para el trazado (no es un edificio del catálogo). */
const ICONO_CARRO = '<svg class="icono-edificio" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path fill="var(--relleno, rgba(205,160,90,0.25))" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" d="M5 11h17v9H5z"/><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="23" r="3.5"/><circle cx="18" cy="23" r="3.5"/><path d="M22 15h7"/></g></svg>';

/** El trazado del pueblo: el centro, el almacén, el carro de acarreo y, en una aldea, los huecos de todas sus granjas o, en la ganadera, de
 * todos sus corrales (motor 3d05872: la de trigo ya no tiene rebaño). */
export function htmlTrazadoPueblo(p: ProyeccionJugador, x: PuebloDeMapa, e: Escapar): string {
  const aldea = esAldea(x);
  const cult = cultivo(cultivoDe(x));
  const niveles = Object.entries(params()?.aldea?.niveles ?? {}).sort(([a], [b]) => Number(a) - Number(b));
  const actual = params()?.aldea?.niveles?.[String(x.nivelAldea ?? 1)];
  /** El nivel con el que llega el hueco `i` de un tipo. */
  const llegaCon = (i: number, campo: 'granjas' | 'corrales'): string | undefined => niveles.find(([, n]) => n[campo] > i)?.[0];
  const hueco = (tipo: string, lleno: boolean, titulo: string, estilo: string, icono?: string): string =>
    `<div class="pueblo-hueco${lleno ? '' : ' vacio'}" style="${estilo}" title="${e(titulo)}">${icono ?? iconoEdificio(tipo, 30)}</div>`;
  const anillo: string[] = [];
  if (aldea) {
    const maxGranjas = cult.granjas ? Math.max(actual?.granjas ?? 0, ...niveles.map(([, n]) => n.granjas)) : 0;
    const maxCorrales = cult.corrales ? Math.max(actual?.corrales ?? 0, ...niveles.map(([, n]) => n.corrales)) : 0;
    for (let i = 0; i < maxGranjas; i++) {
      const lleno = i < (actual?.granjas ?? 0);
      anillo.push(`granja|${lleno ? 1 : 0}|${lleno ? `${cult.granja} ${i + 1}` : `${cult.granja} ${i + 1}: llega con el nivel ${llegaCon(i, 'granjas') ?? '?'}`}`);
    }
    for (let i = 0; i < maxCorrales; i++) {
      const lleno = i < (actual?.corrales ?? 0);
      const rebano = lleno && x.rebano && i === 0 ? ` · rebaño de ${n0(x.rebano.cabezas)} cabezas` : '';
      anillo.push(`corral|${lleno ? 1 : 0}|${lleno ? `Corral ${i + 1}${rebano}` : `Corral ${i + 1}: llega con el nivel ${llegaCon(i, 'corrales') ?? '?'}`}`);
    }
  }
  const huecosAnillo = anillo.map((h, i) => {
    const [tipo, lleno, titulo] = h.split('|') as [string, string, string];
    const angulo = (i / anillo.length) * Math.PI * 2 - Math.PI / 2;
    return hueco(tipo, lleno === '1', titulo, `left:${(50 + Math.cos(angulo) * 36).toFixed(1)}%;top:${(50 + Math.sin(angulo) * 36).toFixed(1)}%`);
  }).join('');
  const total = Object.values(x.almacen).reduce((t, n) => t + n, 0);
  const carro = x.carroId ? p.caravanas.find((k) => k.id === x.carroId) : undefined;
  const carroEnCasa = carro?.estado === 'disponible';
  return `<div class="pueblo-trazado${x.batallaId ? ' en-batalla' : ''}">
    <div class="pueblo-recinto"></div>
    ${huecosAnillo}
    <div class="pueblo-hueco centro" style="left:50%;top:50%" title="${e(nombreDePueblo(x))}">${iconoEdificio(aldea ? 'vivienda' : x.tipo, 30)}</div>
    ${hueco('almacen', true, `Almacén · ${n0(total)} / ${n0(x.capacidad)}`, aldea ? 'left:37%;top:67%' : 'left:30%;top:68%')}
    ${carroEnCasa ? hueco('carro', true, 'Carro de acarreo, parado aquí', aldea ? 'left:63%;top:67%' : 'left:70%;top:68%', ICONO_CARRO) : ''}
    ${x.batallaId ? '<p class="pueblo-trazado-aviso">Lo están atacando: si sigues dentro, defiendes.</p>' : ''}
  </div>`;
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

function htmlResumenPueblo(p: ProyeccionJugador, x: PuebloDeMapa, e: Escapar): string {
  const aldea = esAldea(x);
  const cult = cultivo(cultivoDe(x));
  const conCorrales = (n: { granjas: number; corrales: number }): string => piezasDeAldea(cult, n);
  const pr = params();
  const nivel = aldea ? pr?.aldea?.niveles?.[String(x.nivelAldea ?? 1)] : undefined;
  const siguiente = aldea && x.nivelAldea ? pr?.aldea?.niveles?.[String(x.nivelAldea + 1)] : undefined;
  const especie = x.rebano ? bloqueDeDatos<Record<string, Especie>>('ESPECIES', alLlegarDatos)?.[x.rebano.especie] : undefined;
  const mejora = (p.obrasDeMapa ?? []).find((o) => o.tipo === 'mejoraAldea' && o.destinoId === x.id);
  const ciudadano = x.propio;
  // subir de nivel: el Gobernador o el Maestro de Obras de la madre; un extractor, además, con la madre al nivel que pide el siguiente
  const gestor = ciudadano && gestionaLaMadre(p, x.madreId);
  const sigExtractor = gestor && !mejora ? siguienteDeExtractor(x, madreDe(p, x).a) : undefined;
  const madreFalta = ciudadano && !mejora ? madreQueFaltaParaSubir(x, madreDe(p, x).a) : undefined;
  const subible = ciudadano && !gestor && !mejora && (siguienteDeExtractor(x, madreDe(p, x).a) || (aldea && siguiente));
  const media = textoMedia(x);
  const enMarcha = mejora ? ' Tiene una mejora en marcha: sus materiales se entregan en el mapa, a su puerta.' : '';
  const columna = miColumna(p);
  const dentro = columna ? columna.participantes.map((q) => nombreDeHeroe(p, q.heroeId)).join(', ') : '';
  // lo que rinde por minuto (Víctor 2026-12-02): lo que dan sus edificios, quepa o no en el almacén
  const rinde = textoComida(x.produccion);
  const lleno = x.capacidad > 0 && Object.values(x.almacen).reduce((t, n) => t + n, 0) >= x.capacidad;
  return `<p class="asent-lado-nota">De ${e(nombrePlaza(p, x.madreId))}.${x.fertilidad !== undefined && cult.granjas ? ` Fertilidad ${x.fertilidad.toFixed(2).replace('.', ',')}.` : ''}${x.batallaId ? ' <strong>Lo están atacando: si sigues dentro, defiendes.</strong>' : ''}</p>
    ${aldea ? `<strong class="heroe-sub">Aldea</strong>
      <p class="asent-lado-nota">${e(cult.aldea)}, nivel ${x.nivelAldea ?? 1}${nivel ? `: ${conCorrales(nivel)}` : ''}. ${e(cult.uso)}${enMarcha}</p>
      ${gestor && siguiente && !mejora ? `<div class="mapa-seleccion-acciones"><button class="btn-secondary" type="button" data-pueblo-dentro="mejorar" title="${e(`Al nivel ${x.nivelAldea! + 1}: ${conCorrales(siguiente)}. Pide ${listaRecursos(siguiente.coste)}, que se traen como una obra.`)}">Mejorar a nivel ${x.nivelAldea! + 1}</button></div>` : ''}
      ${x.rebano ? (especie && nivel?.corrales ? htmlRebano(x.rebano.cabezas, e(ESPECIE_NOMBRE[x.rebano.especie] ?? x.rebano.especie), especie, nivel.corrales, lleno)
        : `<div class="carro-ocupacion"><strong class="heroe-sub">Rebaño ${e(ESPECIE_NOMBRE[x.rebano.especie] ?? x.rebano.especie)}</strong><span>${n0(x.rebano.cabezas)} cabezas</span></div>`) : ''}` : ''}
    ${aldea ? '' : `<strong class="heroe-sub">${e(EDIFICIO_NOMBRE[x.tipo] ?? x.tipo)}</strong>
      <p class="asent-lado-nota">Nivel ${nivelDePueblo(x)}: ${factorDeExtractor(x) > 1 ? `saca ${veces(factorDeExtractor(x))} que en el nivel 1` : 'saca lo de serie'}.${enMarcha}</p>
      ${sigExtractor ? `<div class="mapa-seleccion-acciones"><button class="btn-secondary" type="button" data-pueblo-dentro="mejorar" title="${e(`${textoMejoraExtractor(sigExtractor)} Pide ${listaRecursos(sigExtractor.coste)}.`)}">Mejorar a nivel ${sigExtractor.nivel}</button></div>` : ''}
      ${madreFalta ? `<p class="asent-lado-nota">${e(textoMadreQueFalta(madreFalta, nombrePlaza(p, x.madreId)))}</p>` : ''}`}
    ${subible ? `<p class="asent-lado-nota">Lo suben de nivel el Gobernador o el Maestro de Obras de ${e(nombrePlaza(p, x.madreId))}.</p>` : ''}
    ${rinde ? `<strong class="heroe-sub">Produce</strong>
      <p class="asent-lado-nota">${e(rinde)}.${lleno ? ' Con el almacén lleno no entra nada hasta que el carro lo vacíe.' : ''}${media ? ` ${e(media)}` : ''}</p>` : ''}
    <strong class="heroe-sub">Dentro</strong>
    <p class="asent-lado-nota">${dentro ? `Tu columna (${e(dentro)}), fuera del mapa: nadie la ve y sigue comiendo de sus víveres.` : 'Tú.'} Al salir vuelve a la puerta con todo lo que trajo; tu guarnición se queda.</p>
    ${ciudadano ? '' : '<p class="asent-lado-nota">Solo los ciudadanos de la Facción de su plaza madre lo gestionan.</p>'}`;
}

/** Las partes del pueblo por dentro, en orden. «Carga» solo para el ciudadano de la Facción de la madre que entró con columna. */
export function pestanasDePueblo(p: ProyeccionJugador, x: PuebloDeMapa): [PestanaPueblo, string][] {
  return [['resumen', 'Resumen'], ['guarnicion', 'Guarnición'], ['acarreo', 'Acarreo y escolta'], ...(x.propio && miColumna(p) ? [['carga', 'Carga'] as [PestanaPueblo, string]] : [])];
}

/** Lo que va dentro de una parte del pueblo (la ventana de su riel), con su línea de error al pie. */
export function htmlCuerpoPueblo(p: ProyeccionJugador, x: PuebloDeMapa, pestana: PestanaPueblo, e: Escapar): string {
  const ciudadano = x.propio;
  const cuerpo = pestana === 'guarnicion' ? htmlGuarnicion(p, x, ciudadano, e)
    : pestana === 'acarreo' ? `<strong class="heroe-sub">Carro de acarreo</strong>${htmlCarroDeAcarreo(p, x, e)}${ciudadano ? htmlEscoltaDentro(p, x, e) : ''}`
    // 0.223.0: la ventana «Almacén» de la puerta (Víctor 2026-11-19, opción 2)
    : pestana === 'carga' ? `<div class="alm-dentro">${htmlAlmacenes(p, [sitioDelPueblo(x)], e)}</div>`
    : htmlResumenPueblo(p, x, e);
  return `${cuerpo}<p class="faction-error" data-pueblo-dentro-error role="alert"></p>`;
}

export function cablearInteriorPueblo(raiz: HTMLElement, p: ProyeccionJugador, x: PuebloDeMapa, ejecutar: Ejecutar, alCargar: () => void): void {
  alCargarDatos = alCargar;
  if (raiz.querySelector('.alm-varios')) cablearAlmacenes(raiz, p, [sitioDelPueblo(x)], ejecutar, escaparTexto);
  const error = raiz.querySelector<HTMLElement>('[data-pueblo-dentro-error]');
  const enviar = async (b: HTMLButtonElement, tipo: string, params: object): Promise<void> => {
    b.disabled = true;
    const mensaje = await ejecutar(tipo, params);
    b.disabled = false;
    if (error) error.textContent = mensaje ?? '';
  };
  cablearMercenariosGuarnicion(raiz, { campo: 'puebloId', id: x.id }, ejecutar, (m) => { if (error) error.textContent = m ?? ''; });
  raiz.querySelectorAll<HTMLButtonElement>('[data-pueblo-dentro]').forEach((b) => b.addEventListener('click', () => {
    const escuadronIds = b.dataset.escuadra ? [b.dataset.escuadra] : [];
    switch (b.dataset.puebloDentro) {
      case 'guarnecer': return void enviar(b, 'guarnecerPueblo', { puebloId: x.id, escuadronIds });
      case 'retirar': return void enviar(b, 'retirarDePueblo', { puebloId: x.id, escuadronIds });
      case 'escolta': return void enviar(b, 'asignarEscolta', { caravanaId: b.dataset.caravana, heroeId: p.heroeId, escuadronIds });
      case 'quitar-escolta': return void enviar(b, 'quitarEscolta', { caravanaId: b.dataset.caravana, heroeId: p.heroeId, escuadronIds });
      case 'mejorar': return void enviar(b, 'mejorarAldea', { heroeId: p.heroeId, puebloId: x.id });
    }
  }));
}

// ---------------------------------------------------------------- avanzadas: se colocan desde el mapa (decisión de Víctor, 2026-10-29)
// Desde 0.148.0, como la aldea (Víctor, 2026-11-04): el Gobernador o el Maestro de Obras de la madre, residente y dentro, elige el sitio en el mapa desde
// Territorio (`colocarAvanzada { asentamientoId, heroeId, posicion }`), dentro de la zona de la madre. Deja una obra que se levanta como la de un pueblo:
// se le entregan los materiales a su puerta con una columna.

interface ReglasAvanzadas { nivelMadre?: Record<string, number>; cupoPorNivelDeLaMadre?: number; obras?: Record<string, { costo?: Record<string, number>; minutos?: number }> }
const reglasAvanzadas = (): ReglasAvanzadas | null => bloqueDeDatos<ReglasAvanzadas>('AVANZADAS');

/** Las avanzadas de una plaza que ocupan cupo: las levantadas (o en ruinas) y las obras de avanzada nueva. */
function avanzadasDe(p: ProyeccionJugador, madreId: string): { avanzadas: AvanzadaDeMapa[]; obras: ObraDeMapa[] } {
  return {
    avanzadas: (p.avanzadas ?? []).filter((x) => x.propia && x.madreId === madreId),
    obras: (p.obrasDeMapa ?? []).filter((o) => o.madreId === madreId && o.tipo === 'avanzada'),
  };
}

function cupoDeAvanzadas(p: ProyeccionJugador, madreId: string, nivel: number): { usados: number; total: number | null } {
  const { avanzadas, obras } = avanzadasDe(p, madreId);
  const porNivel = reglasAvanzadas()?.cupoPorNivelDeLaMadre;
  return { usados: avanzadas.length + obras.length, total: porNivel === undefined ? null : nivel * porNivel };
}

const esDeMiFaccion = (p: ProyeccionJugador, a: Asentamiento): boolean => Boolean(p.faccionId) && a.faccionId === p.faccionId;


/** Una avanzada de la plaza en Territorio: qué es y cómo está, su guarnición y su almacén y, para quien gestiona (Gobernador o Maestro de Obras,
 * residente y dentro), «⬆» a la etapa siguiente, «🔧 Reparar» en ruinas y «✕ Destruir»; el Gobernador elige además su tropa de serie. Su obra
 * en marcha (mejora o reparación) va debajo, como las demás obras. */
function tarjetaAvanzada(p: ProyeccionJugador, a: Asentamiento, x: AvanzadaDeMapa, gestiona: boolean, gobernador: boolean, e: Escapar): string {
  const r = reglasDeObraDeAvanzada();
  const obra = (p.obrasDeMapa ?? []).find((o) => (o.tipo === 'mejoraAvanzada' || o.tipo === 'reparacion') && o.destinoId === x.id);
  const siguiente = x.etapa < 3 ? claveDeEtapa(x.etapa + 1) : null;
  const nivelPide = siguiente ? r?.nivelMadre?.[siguiente] : undefined;
  const nivel = a.nivelActual ?? a.nivel;
  const costoMejora = siguiente ? r?.obras?.[siguiente]?.costo : undefined;
  const costoObra = r?.obras?.[claveDeEtapa(x.etapa)]?.costo;
  const fraccion = r?.fraccionReparacion ?? 0.5;
  const costoReparar = costoObra ? Object.fromEntries(Object.entries(costoObra).map(([k, n]) => [k, Math.ceil(n * fraccion)])) : undefined;
  const serie = x.guarnicionSerieIds?.length ?? 0;
  const jugadores = x.guarnicionJugadoresIds?.length ?? 0;
  const guardado = Object.values(x.almacen ?? {}).reduce((t, n) => t + n, 0);
  const conAlmacen = Object.values(x.capacidad ?? {}).some((n) => n > 0);
  const motivoMejora = nivelPide !== undefined && nivel < nivelPide ? `La plaza tiene que estar a nivel ${nivelPide}.` : '';
  const libre = !ocupada(x);
  const acciones = !gestiona ? '' : `<div class="anillo-acciones pueblo-acciones">
      ${libre && siguiente && !x.enRuinas && !obra ? `<button class="anillo-mejorar" type="button" data-pueblo-accion="mejorar-avanzada" data-avanzada="${e(x.id)}"${motivoMejora ? ` disabled title="${e(motivoMejora)}"` : ` title="${e(`A ${nombreDeEtapa(x.etapa + 1).toLowerCase()}: lo que pide se lleva a su puerta como una obra.`)}"`}>⬆ ${e(nombreDeEtapa(x.etapa + 1))}${costoMejora ? ` <span class="pueblo-boton-coste">${costeLlano(costoMejora, e)}</span>` : ''}</button>` : ''}
      ${x.enRuinas && !obra ? `<button class="anillo-mejorar" type="button" data-pueblo-accion="reparar-avanzada" data-avanzada="${e(x.id)}" title="La deja operativa: lo que pide se lleva a su puerta como una obra.">🔧 Reparar${costoReparar ? ` <span class="pueblo-boton-coste">${costeLlano(costoReparar, e)}</span>` : ''}</button>` : ''}
      <button class="anillo-abandonar" type="button" data-pueblo-accion="destruir-avanzada" data-avanzada="${e(x.id)}">✕ Destruir</button></div>`;
  const tropa = gobernador && !x.enRuinas && libre ? htmlEleccionDeTropa(p, x, true, e) : '';
  return `<div class="pueblo-tarjeta avanzada${x.enRuinas ? ' ruinas' : ''}${x.batallaId ? ' atacado' : ''}${x.incidente ? ` ${claseDeIncidente(x)}` : ''}" data-avanzada-tarjeta="${e(x.id)}">
      <div class="anillo-cab"><span class="pueblo-emblema avanzada" aria-hidden="true">${iconoDeAvanzada(x.etapa, 26)}</span>
        <span class="anillo-titulo"><strong>${e(nombreDeEtapa(x.etapa))}</strong><small>a ${n0(distancia(x.posicion, a.posicion))} u de la plaza</small></span>
        ${x.batallaId ? '<span class="pueblo-alerta">⚔ ¡Atacada!</span>' : x.enRuinas ? '<span class="pueblo-alerta ruinas">🏚 En ruinas</span>' : obra ? `<span class="anillo-estado">${obra.tipo === 'reparacion' ? '🔧 En reparación' : '⬆ Mejorando'}</span>` : ''}</div>
      ${htmlIncidente(x, a, p, htmlBotonRecuperar(p, x, e), e)}
      <div class="avanzada-cifras"><span class="obra-chip" title="Escuadras de serie y de jugadores en su guarnición">⚔ ${serie} de serie${jugadores ? ` · 🛡 ${jugadores} de jugadores` : ''}</span>${conAlmacen ? `<span class="obra-chip" title="Lo que guarda su almacén">📦 ${n0(guardado)}</span>` : ''}</div>
      ${tropa ? `<div class="avanzada-tropa"><small class="asent-lado-nota">Tropa de serie</small>${tropa}</div>` : ''}
      ${acciones}
    </div>${obra ? tarjetaObra(p, a, obra, gestiona, e) : ''}`;
}

/** Los pueblos y atalayas de la plaza `a` con resistencia u ocupación, los más antiguos primero, para «Qué está pasando» de la pestaña Orden. */
export function fichasDeIncidentes(p: ProyeccionJugador, a: Asentamiento): FichaDeIncidente[] {
  const propia = esDeMiFaccion(p, a);
  const de = (x: PuebloDeMapa | AvanzadaDeMapa): FichaDeIncidente => ({
    id: x.id, nombre: 'tipo' in x ? nombreDePueblo(x) : nombreDeAvanzada(x.etapa), clase: claseDe(x), tipo: x.incidente!.tipo, gravedad: x.incidente!.gravedad,
    recuperar: propia ? motivoSinRecuperar(p, x) : 'Solo la Facción dueña lanza la recuperación.', propia,
  });
  return [...(p.pueblos ?? []).filter((x) => x.madreId === a.id && x.incidente), ...(p.avanzadas ?? []).filter((x) => x.madreId === a.id && x.incidente)]
    .sort((x, y) => x.incidente!.desde - y.incidente!.desde).map(de);
}

/** Las avanzadas en Territorio: las que tiene la plaza en tarjetas, su cupo en casillas, sus obras y cómo se coloca una (con lo que pide la atalaya). */
function htmlAvanzadasDeLaPlaza(p: ProyeccionJugador, a: Asentamiento, gestiona: boolean, gobernador: boolean, e: Escapar): string {
  const { avanzadas, obras } = avanzadasDe(p, a.id);
  const { usados, total } = cupoDeAvanzadas(p, a.id, a.nivelActual ?? a.nivel);
  const nivel = reglasAvanzadas()?.nivelMadre?.atalaya;
  const atalaya = reglasAvanzadas()?.obras?.atalaya;
  const tarjetas = avanzadas.map((x) => tarjetaAvanzada(p, a, x, gestiona, gobernador, e));
  return `<div class="obra-titulo"><span class="faction-kicker">Avanzadas</span>${total !== null ? `<span class="obra-chip${usados >= total ? ' lleno' : ''}" title="Cupo de avanzadas por el nivel de la plaza">🗼 ${usados} / ${total}${total ? casillas(usados, total) : ''}</span>` : ''}${ayuda('plaza:avanzadas', 'Un puesto fortificado de la plaza en su zona: atalaya, fuerte y ciudadela. Ve a lo lejos, guarda un almacén y tiene guarnición propia.')}</div>
    ${avanzadas.length + obras.length === 0 ? '<p class="mapa-lista-vacia">Esta plaza aún no tiene avanzadas.</p>'
      : `<div class="pueblo-cartas">${tarjetas.join('')}${obras.map((o) => tarjetaObra(p, a, o, gestiona, e)).join('')}</div>`}
    ${gestiona && atalaya?.costo ? `<div class="avanzada-coste"><span>🗼 Atalaya</span>${costeLlano(atalaya.costo, e)}${atalaya.minutos ? `<small>⏱ ${atalaya.minutos >= 60 ? `${n0(atalaya.minutos / 60)} h` : `${atalaya.minutos} min`} de obra</small>` : ''}${nivel ? `<small>· plaza a nivel ${nivel}</small>` : ''}</div>` : ''}
    ${gestiona ? (() => {
      // Como la aldea (Víctor, 2026-11-04): desde la plaza se elige el sitio en el mapa, ahí queda la obra y se le llevan los materiales.
      const motivo = nivel !== undefined && (a.nivelActual ?? a.nivel) < nivel ? `La plaza tiene que estar a nivel ${nivel}.`
        : total !== null && usados >= total ? `Cupo lleno (${usados} / ${total}): sube la plaza de nivel o destruye una.` : '';
      return `<div class="mapa-seleccion-acciones"><button class="pueblo-boton principal" type="button" data-pueblo-accion="elegir-avanzada"${motivo ? ` disabled title="${e(motivo)}"` : ''}>🗺 Elegir el sitio de la atalaya</button></div>
        <p class="asent-lado-nota">${motivo ? e(motivo) : 'Dentro de la zona, fuera de la ciudad y sin pisar otro pueblo, avanzada o campamento. Lo que pide se lleva a su puerta con una columna.'}</p>`;
    })() : ''}`;
}

