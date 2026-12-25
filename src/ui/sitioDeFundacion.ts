// FUNDAR SIN ADIVINAR (Víctor, 2026-11-22): antes de pulsar «Fundar aquí», el cliente mira lo mismo que el motor (`territorio::fundacion::validar` y
// `Nucleo::validar_fundacion`, Fundacion_Y_Refundacion §5) para decir por qué no se puede, qué suelo cercano vale y pintar en rojo los círculos donde no se
// funda (los campamentos de mercenarios, las plazas y lo que construyen otras Facciones, si se conoce). Quien decide sigue siendo el motor: esto solo evita adivinar. Lo que el cliente
// no sabe (una plaza que nunca vio) lo rechaza el motor con su motivo, que el panel enseña igual.
import { bloqueDeDatos, distanciasDeFundar, type ProyeccionJugador } from '../apiCliente';
import type { MapaGenerado } from '../terreno';
import { dentroDe, zonasConocidas } from '../mundo/fronteras';
import type { Prohibido } from '../mundo3d/estado';
import { construidoPorOtros, reglasDeZona } from './avanzadas';
import { densidadBosqueEn, pendienteEn } from '../mundo/pintarArtefacto';

type Punto = { x: number; y: number };

/** Una de las cosas que pide el suelo: `falta`, por qué aquí no se cumple (sin él, se cumple); `detalle`, la cifra. */
export interface Requisito { id: 'cuesta' | 'bosque' | 'rio' | 'nodo' | 'merc' | 'plaza'; nombre: string; falta: string | null; detalle: string }

export interface SitioDeFundacion {
  requisitos: Requisito[];
  /** Por qué no se puede fundar aquí, dicho para el jugador (lo primero que falla); `null` si nada lo impide. */
  motivo: string | null;
  /** Los círculos prohibidos cerca del punto, para pintarlos. */
  prohibidos: Prohibido[];
}

/** Hasta dónde se pintan los círculos prohibidos alrededor del punto. */
const ALCANCE_PROHIBIDOS = 80;

interface OrillaRio { mediaAnchura?: number; mediaAnchuraNavegable?: number; radio?: { plaza?: number } }

/** Por dónde va la calle mayor de la plaza que se funda. */
export type EjeDeCalle = 'norte_sur' | 'este_oeste';
/** Lo que mide la calle mayor del Centro Urbano a cada punta, y hasta dónde el agua la fija ella: 60 y 70 celdas del trazado del motor. */
const MEDIA_CALLE = 10.92, ALCANCE_DEL_AGUA = 12.74;

const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);

function aSegmento(p: Punto, a: Punto, b: Punto): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
  const t = l > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** La clase de terreno de la celda (`rasters.terreno`: 1 agua…), o `null` sin la capa. */
function terrenoEn(mapa: MapaGenerado, p: Punto): number | null {
  const r = mapa.rasters?.terreno;
  if (!r) return null;
  const c = Math.min(r.columnas - 1, Math.max(0, Math.floor(p.x / r.celda)));
  const f = Math.min(r.filas - 1, Math.max(0, Math.floor(p.y / r.celda)));
  return r.datos[f * r.columnas + c]!;
}

/** Las plazas que se conocen, propias y ajenas. */
function plazasConocidas(p: ProyeccionJugador): { nombre?: string; posicion: Punto }[] {
  return [...p.asentamientos, ...p.asentamientosAvistados, ...p.asentamientosConocidos];
}

/** Los campamentos de mercenarios: los del artefacto (todos) y, por si acaso, los de la proyección. */
function campamentos(p: ProyeccionJugador, mapa: MapaGenerado): Punto[] {
  return [...(mapa.campamentos ?? []).map((c) => c.posicion), ...(p.campamentosMercenarios ?? []).map((c) => c.posicion)];
}

/** La distancia a lo que construye otra Facción que no es una ciudad: la tierra que siempre es de cada una. */
const aDeOtros = (): number => reglasDeZona().nucleoCiudad + reglasDeZona().sitio;
const deOtros = (p: ProyeccionJugador): Prohibido[] => construidoPorOtros(p).map((x) => ({ centro: x.posicion, radio: x.ruinas ? reglasDeZona().sitio : aDeOtros(), de: x.ruinas ? 'ruinas' : 'ajeno' }));

/** Los tramos de río a menos de `alcance` de `centro`, contando lo que pide cada uno: medio cauce y `margen`. */
function riosA(mapa: MapaGenerado, centro: Punto, margen: number, alcance: number): { a: Punto; b: Punto; limite: number }[] {
  const orilla = bloqueDeDatos<OrillaRio>('ORILLA_RIO');
  return (mapa.rios ?? []).flatMap((r) => {
    const limite = (r.navegable ? Number(orilla?.mediaAnchuraNavegable ?? 1.5) : Number(orilla?.mediaAnchura ?? 0.75)) + margen;
    return r.puntos.slice(1).map((b, k) => ({ a: r.puntos[k]!, b, limite })).filter((x) => aSegmento(centro, x.a, x.b) < limite + alcance);
  });
}

/** Las dos puntas de la calle mayor de una plaza en `centro`, o `null` si hay un río, un lago o el mar tan cerca que la fija el agua. `aguaEn`, el agua del relieve, si se tiene. */
export function calleAlFundar(mapa: MapaGenerado, centro: Punto, eje: EjeDeCalle, aguaEn = (x: number, y: number): boolean => terrenoEn(mapa, { x, y }) === 1): [Punto, Punto] | null {
  if (riosA(mapa, centro, ALCANCE_DEL_AGUA, 0).length) return null;
  for (let y = -ALCANCE_DEL_AGUA; y <= ALCANCE_DEL_AGUA; y += 0.5) for (let x = -ALCANCE_DEL_AGUA; x <= ALCANCE_DEL_AGUA; x += 0.5) if (Math.hypot(x, y) <= ALCANCE_DEL_AGUA && aguaEn(centro.x + x, centro.y + y)) return null;
  const [dx, dy] = eje === 'norte_sur' ? [0, MEDIA_CALLE] : [MEDIA_CALLE, 0];
  return [{ x: centro.x - dx, y: centro.y - dy }, { x: centro.x + dx, y: centro.y + dy }];
}

/** Las reglas del suelo para los puntos a `alcance` o menos de `centro`: lo que cae más lejos de lo que mira cada una se descarta una sola vez. */
function reglasDelSuelo(p: ProyeccionJugador, mapa: MapaGenerado, centro: Punto, alcance: number): (punto: Punto) => Requisito[] {
  const d = distanciasDeFundar();
  const fundacion = bloqueDeDatos<{ pendienteMaximaParaFundar?: number; densidadBosqueMaximaParaFundar?: number; distanciaMinimaANodo?: number }>('FUNDACION');
  const pendienteMaxima = Number(fundacion?.pendienteMaximaParaFundar ?? 0.3), bosqueMaximo = Number(fundacion?.densidadBosqueMaximaParaFundar ?? 0.7), aNodo = Number(fundacion?.distanciaMinimaANodo ?? 10);
  // el Centro Urbano y sus primeras casas, en seco (`ORILLA_RIO`)
  const orillas = riosA(mapa, centro, Number(bloqueDeDatos<OrillaRio>('ORILLA_RIO')?.radio?.plaza ?? 1.35), alcance);
  const zonas = [...(p.zonasFusionadas ?? []), ...zonasConocidas(p)].map((z) => dentroDe(z.contornos)), ajenos = deOtros(p).filter((x) => distancia(x.centro, centro) < x.radio + alcance);
  const plazas = plazasConocidas(p), camps = campamentos(p, mapa), nodos = (mapa.nodos ?? []).filter((n) => distancia(n.posicion, centro) < aNodo + alcance + 60);
  const grados = (x: number): number => Math.round((Math.atan(x) * 180) / Math.PI);
  const cerca = <T>(lista: T[], de: (x: T) => Punto, punto: Punto): { x: T; d: number } | undefined => {
    let mejor: { x: T; d: number } | undefined;
    for (const x of lista) { const dist = distancia(de(x), punto); if (!mejor || dist < mejor.d) mejor = { x, d: dist }; }
    return mejor;
  };
  const aparta = (minima: number, dist: number): string => `aléjate ${Math.max(1, Math.ceil(minima - dist))} más`;
  return (punto) => {
    const pendiente = pendienteEn(mapa, punto) ?? 0, bosque = densidadBosqueEn(mapa, punto) ?? 0;
    const plaza = cerca(plazas, (x) => x.posicion, punto), camp = cerca(camps, (x) => x, punto), nodo = cerca(nodos, (x) => x.posicion, punto);
    const quien = plaza?.x.nombre ?? 'otra ciudad', ajeno = ajenos.find((x) => distancia(x.centro, punto) < x.radio);
    return [
      { id: 'cuesta', nombre: 'Llano', falta: pendiente > pendienteMaxima ? `Demasiada cuesta, ${grados(pendiente)}°: busca un sitio más llano.` : null, detalle: `La cuesta aquí es de ${grados(pendiente)}°. Vale hasta ${grados(pendienteMaxima)}°.` },
      { id: 'bosque', nombre: 'Sin bosque cerrado', falta: bosque >= bosqueMaximo ? 'Bosque cerrado: busca la orilla o un claro.' : null, detalle: 'En la orilla del bosque y en los claros sí se funda.' },
      { id: 'rio', nombre: 'En seco', falta: terrenoEn(mapa, punto) === 1 ? 'Sobre el agua no se funda: busca tierra firme.' : orillas.some((x) => aSegmento(punto, x.a, x.b) < x.limite) ? 'Demasiado pegado al río: las primeras casas se mojarían.' : null, detalle: 'Cerca del agua sí, pero no encima. Junto a un río, la ciudad podrá tender un puente.' },
      { id: 'nodo', nombre: 'Lejos de yacimientos', falta: nodo && nodo.d < aNodo ? `Muy cerca de un yacimiento: ${aparta(aNodo, nodo.d)}.` : null, detalle: `${nodo ? `El más cercano está a ${Math.floor(nodo.d)}.` : 'No hay ninguno cerca.'} Hacen falta ${aNodo} o más.` },
      { id: 'merc', nombre: 'Lejos de mercenarios', falta: camp && camp.d < d.campamentos ? `Muy cerca de los mercenarios: ${aparta(d.campamentos, camp.d)}.` : null, detalle: `${camp ? `Su campamento está a ${Math.floor(camp.d)}.` : 'No hay ninguno cerca.'} Hacen falta ${d.campamentos} o más.` },
      { id: 'plaza', nombre: 'Lejos de otra Facción', falta: zonas.some((z) => z(punto)) ? 'Dentro del territorio de otra ciudad: sal de su frontera.' : ajeno ? `Muy cerca ${ajeno.de === 'ruinas' ? 'de unas ruinas' : 'de lo que construye otra Facción'}: ${aparta(ajeno.radio, distancia(ajeno.centro, punto))}.` : plaza && plaza.d < d.plazas ? `Muy cerca de ${quien}: ${aparta(d.plazas, plaza.d)}.` : null,
        detalle: `${plaza ? `La ciudad más cercana que conoces está a ${Math.floor(plaza.d)}.` : 'No conoces ninguna ciudad.'} Hacen falta ${d.plazas} hasta cualquier ciudad y ${aDeOtros()} hasta lo demás que construya otra Facción.` },
    ];
  };
}

export function sitioDeFundacion(p: ProyeccionJugador, mapa: MapaGenerado, punto: Punto): SitioDeFundacion {
  const d = distanciasDeFundar(), { ancho, alto } = mapa.config;
  const cerca = (lista: Punto[], radio: number, de: Prohibido['de']): Prohibido[] =>
    lista.filter((c) => distancia(c, punto) < ALCANCE_PROHIBIDOS + radio).map((centro) => ({ centro, radio, de }));
  const prohibidos = [...cerca(campamentos(p, mapa), d.campamentos, 'campamento'), ...cerca(plazasConocidas(p).map((x) => x.posicion), d.plazas, 'plaza'), ...deOtros(p).filter((x) => distancia(x.centro, punto) < ALCANCE_PROHIBIDOS + x.radio)]
    .filter((x, i, todos) => todos.findIndex((y) => y.de === x.de && distancia(y.centro, x.centro) < 0.5) === i);
  const requisitos = reglasDelSuelo(p, mapa, punto, 0)(punto);
  const fuera = punto.x < 0 || punto.y < 0 || punto.x > ancho || punto.y > alto;
  return { requisitos, motivo: fuera ? 'Fuera del mapa.' : requisitos.find((r) => r.falta)?.falta ?? null, prohibidos };
}

/** Los puntos de una rejilla de 1 u, a `alcance` o menos de `centro`, donde sí se puede fundar. */
export function dondeSeFunda(p: ProyeccionJugador, mapa: MapaGenerado, centro: Punto, alcance: number): Punto[] {
  const requisitos = reglasDelSuelo(p, mapa, centro, alcance), out: Punto[] = [], { ancho, alto } = mapa.config;
  for (let y = Math.ceil(centro.y - alcance); y <= centro.y + alcance; y++) for (let x = Math.ceil(centro.x - alcance); x <= centro.x + alcance; x++) {
    const q = { x, y };
    if (x >= 0 && y >= 0 && x <= ancho && y <= alto && distancia(q, centro) <= alcance && requisitos(q).every((r) => !r.falta)) out.push(q);
  }
  return out;
}
