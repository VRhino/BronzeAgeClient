// Las capas del mapa: qué se enseña y qué no. Se encienden por grupos, o de golpe con una vista, y lo puesto se recuerda en este navegador.
import { NOMBRE_DE_CULTIVO } from '../ui/capasMapa';
import { esCultivo, type Cultivo } from '../mundo/fertilidad';

/** `cargo`: solo para quien tiene un cargo en la Facción. */
export interface Capa { id: string; nombre: string; dibujo: string; deSerie?: true; cargo?: true; enemiga?: true }
export interface GrupoDeCapas { nombre: string; dibujo: string; capas: Capa[] }

const DIBUJO_DE_CULTIVO: Partial<Record<Cultivo, string>> = { trigo: 'fertil', vid: 'vid', oliva: 'olivo' };
const deCultivo = (c: Cultivo): Capa => ({ id: c, nombre: `Tierra ${NOMBRE_DE_CULTIVO[c].de}`, dibujo: DIBUJO_DE_CULTIVO[c] ?? `r-${NOMBRE_DE_CULTIVO[c].da}` });

/** Los grupos de capas; de los cultivos, solo los que tu Facción ya sabe plantar. */
export const gruposDeCapas = (cultivos: readonly Cultivo[], cargo: boolean): GrupoDeCapas[] => [
  { nombre: 'Política', dibujo: 'territorio', capas: [{ id: 'territorios', nombre: 'Territorios', dibujo: 'territorio', deSerie: true }, { id: 'relaciones', nombre: 'Color según tu relación', dibujo: 'relacion' }] },
  { nombre: 'Guerra', dibujo: 'ejercito', capas: [
    { id: 'ejercitos', nombre: 'Tuyos y aliados', dibujo: 'ejercito', deSerie: true }, { id: 'enemigos', nombre: 'Los demás a la vista', dibujo: 'ejercitoEn', deSerie: true, enemiga: true },
    { id: 'batallas', nombre: 'Batallas y cercos', dibujo: 'batalla', deSerie: true }, { id: 'bandidos', nombre: 'Bandidos', dibujo: 'bandidos3', deSerie: true }, { id: 'avanzadas', nombre: 'Avanzadas', dibujo: 'o-mejoraAvanzada', deSerie: true },
  ] },
  { nombre: 'Rutas', dibujo: 'caravanaEscolta', capas: [
    { id: 'caravanas', nombre: 'Caravanas', dibujo: 'caravana', deSerie: true }, { id: 'circuitos', nombre: 'Rutas de la Facción', dibujo: 'ruta', deSerie: true, cargo: true },
    { id: 'riesgo', nombre: 'Tramos con peligro', dibujo: 'riesgo', deSerie: true, cargo: true }, { id: 'robos', nombre: 'Dónde han robado', dibujo: 'calavera', cargo: true }, { id: 'grosor', nombre: 'Más ancha si mueve más', dibujo: 'grosor', cargo: true }, { id: 'acarreo', nombre: 'Carros de los pueblos', dibujo: 'n-piedra' },
  ] },
  { nombre: 'Plazas', dibujo: 'orden', capas: [
    { id: 'levantamientos', nombre: 'Levantamientos', dibujo: 'levanta', deSerie: true }, { id: 'orden', nombre: 'Orden', dibujo: 'orden', deSerie: true, cargo: true }, { id: 'comida', nombre: 'Falta de comida', dibujo: 'hambre', deSerie: true, cargo: true },
  ] },
  { nombre: 'Tierra', dibujo: 'o-aldea', capas: [
    { id: 'pueblos', nombre: 'Pueblos y aldeas', dibujo: 'o-aldea', deSerie: true }, { id: 'otros', nombre: 'Mercenarios, alijos y aedas', dibujo: 'mercenarios', deSerie: true }, { id: 'nodos', nombre: 'Yacimientos', dibujo: 'n-cobre', deSerie: true },
    ...cultivos.map(deCultivo), { id: 'parcelas', nombre: 'Parcelas de bosque', dibujo: 'bosque' },
  ] },
  { nombre: 'Marcas', dibujo: 'objetivo', capas: [{ id: 'encargos', nombre: 'Encargos del tablón', dibujo: 'encargo', deSerie: true }] },
].map((g): GrupoDeCapas => ({ ...g, capas: (g.capas as Capa[]).filter((c) => cargo || !c.cargo) }));

/** Las vistas: con un toque, solo lo que hace falta para mirar una cosa. `Todo`, lo de serie. */
export const VISTAS: Record<string, { dibujo: string; capas: string[] | null }> = {
  Todo: { dibujo: 'territorio', capas: null },
  Guerra: { dibujo: 'batalla', capas: ['territorios', 'relaciones', 'ejercitos', 'enemigos', 'batallas', 'bandidos', 'avanzadas', 'encargos'] },
  Comercio: { dibujo: 'caravana', capas: ['territorios', 'circuitos', 'riesgo', 'robos', 'grosor', 'caravanas', 'bandidos', 'pueblos', 'encargos'] },
  Plazas: { dibujo: 'ciudad3', capas: ['territorios', 'orden', 'comida', 'levantamientos', 'pueblos'] },
  Limpio: { dibujo: 'relieve', capas: ['territorios'] },
};

const CLAVE = 'bronzeage.mapa.capas3';
/** Lo guardado de cuando los yacimientos no eran de serie: se lee con ellos encendidos. */
const CLAVE_VIEJA = 'bronzeage.mapa.capas2';
const DE_SERIE = gruposDeCapas([], true).flatMap((g) => g.capas).filter((c) => c.deSerie).map((c) => c.id);
let puestas: Set<string> | null = null;

function leer(): Set<string> {
  try {
    const nuevas = localStorage.getItem(CLAVE), guardadas: unknown = JSON.parse(nuevas ?? localStorage.getItem(CLAVE_VIEJA) ?? 'null');
    if (Array.isArray(guardadas)) return new Set([...guardadas.filter((x): x is string => typeof x === 'string'), ...(nuevas ? [] : ['nodos'])]);
  } catch { /* sin almacenamiento */ }
  return new Set(DE_SERIE);
}
function guardar(nuevas: Iterable<string>): void {
  puestas = new Set(nuevas);
  try { localStorage.setItem(CLAVE, JSON.stringify([...puestas])); } catch { /* sin almacenamiento */ }
}

/** Las capas encendidas; sin cargo, las que lo piden no cuentan. */
export function capasPuestas(cargo: boolean): ReadonlySet<string> {
  puestas ??= leer();
  return cargo ? puestas : new Set([...puestas].filter((id) => !DE_CARGO.has(id)));
}
const DE_CARGO = new Set(gruposDeCapas([], true).flatMap((g) => g.capas).filter((c) => c.cargo).map((c) => c.id));

/** Enciende o apaga una capa. Los cultivos comparten sitio: encender uno apaga el que hubiera. */
export function cambiarCapa(id: string): void {
  const antes = puestas ??= leer();
  guardar(antes.has(id) ? [...antes].filter((x) => x !== id) : [...[...antes].filter((x) => !esCultivo(id) || !esCultivo(x)), id]);
}
export const ponerVista = (nombre: string): void => guardar(VISTAS[nombre]?.capas ?? DE_SERIE);
/** La vista que coincide con lo encendido; vacío si es una mezcla tuya. */
export const vistaPuesta = (): string => {
  const ahora = puestas ??= leer();
  return Object.entries(VISTAS).find(([, v]) => { const suyas = v.capas ?? DE_SERIE; return suyas.length === ahora.size && suyas.every((x) => ahora.has(x)); })?.[0] ?? '';
};
/** El cultivo cuya tierra se pinta, de los que se pueden ver. */
export const cultivoPuesto = (cultivos: readonly Cultivo[]): Cultivo | undefined => cultivos.find((c) => (puestas ??= leer()).has(c));
