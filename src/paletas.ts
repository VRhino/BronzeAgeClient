import { colorHex } from './sigilo/sigilo';
import type { Sigilo } from './tiposDominio';

const FACCION_COLORES = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#d35400', '#16a085'];

/** Nombre y glifo legibles por recurso — presentación pura, copia de `cliente/`. */
export const RECURSO_NOMBRE: Record<string, string> = {
  madera: 'Madera',
  piedra: 'Piedra',
  trigo: 'Trigo',
  cobre: 'Cobre',
  estano: 'Estaño',
  oro: 'Oro',
  piel: 'Piel',
  // la comida de la tanda 69 (motor d0326fd)
  harina: 'Harina',
  pan: 'Pan',
  carne: 'Carne',
  leche: 'Leche',
  queso: 'Queso',
  uva: 'Uva',
  vino: 'Vino',
  aceituna: 'Aceituna',
  // el id sigue siendo `aceite`; el de sésamo es otro recurso (motor c82d6ed)
  aceite: 'Aceite de oliva',
  // los cultivos de la tierra húmeda (motor b55e90f)
  cebada: 'Cebada',
  cerveza: 'Cerveza',
  sesamo: 'Sésamo',
  aceiteSesamo: 'Aceite de sésamo',
  lingoteCobre: 'Lingote de cobre',
  lingoteEstano: 'Lingote de estaño',
  lingoteBronce: 'Lingote de bronce',
  cuero: 'Cuero',
  cueroCurtido: 'Cuero curtido',
  cueroCalidad: 'Cuero de calidad',
  armaMadera: 'Arma de madera',
  armaCobre: 'Arma de cobre',
  armaBronce: 'Arma de bronce',
  armaBronceCalidad: 'Arma de bronce de calidad',
  armaduraBasica: 'Armadura básica',
  armaduraIntermedia: 'Armadura intermedia',
  armaduraBronce: 'Armadura de bronce',
  armaduraBronceCalidad: 'Armadura de bronce de calidad',
  hierro: 'Hierro',
  lingoteHierro: 'Lingote de hierro',
  armaHierro: 'Arma de hierro',
  armaHierroCalidad: 'Arma de hierro de calidad',
  carroGuerra: 'Carro de guerra',
  chatarraCobre: 'Chatarra de cobre',
  chatarraBronce: 'Chatarra de bronce',
  chatarraHierro: 'Chatarra de hierro',
  // las cinco materias raras (motor 435909fc): las dan los extractores y la cría y las piden las recetas de calidad
  alumbre: 'Alumbre',
  cobreArsenical: 'Cobre arsenical',
  casiteritaPura: 'Casiterita pura',
  hierroMeteorico: 'Hierro meteórico',
  pielDeToro: 'Piel de toro',
};

/** Los recursos en el orden del motor (`Recurso` de `crates/asentamiento/src/recurso.rs`): un hecho que nombra un recurso por su índice
 * (`construccion.receta_elegida`, `construccion.receta_alternada`) se lee con esta lista. */
export const RECURSOS_POR_INDICE: readonly string[] = [
  'madera', 'piedra', 'trigo', 'cobre', 'estano', 'oro', 'piel', 'hierro', 'lingoteCobre', 'lingoteEstano', 'lingoteBronce', 'lingoteHierro',
  'cuero', 'cueroCurtido', 'cueroCalidad', 'armaMadera', 'armaCobre', 'armaBronce', 'armaBronceCalidad', 'armaHierro', 'armaHierroCalidad',
  'armaduraBasica', 'armaduraIntermedia', 'armaduraBronce', 'armaduraBronceCalidad', 'carroGuerra', 'chatarraCobre', 'chatarraBronce', 'chatarraHierro',
  'harina', 'pan', 'carne', 'leche', 'queso', 'uva', 'aceituna', 'vino', 'aceite', 'cebada', 'cerveza', 'sesamo', 'aceiteSesamo',
  'alumbre', 'cobreArsenical', 'casiteritaPura', 'hierroMeteorico', 'pielDeToro',
];

export const RECURSO_ICONO: Record<string, string> = {
  // cada materia rara, junto a lo que la da (el orden de este objeto es el del almacén)
  madera: '🪵', piedra: '🪨', alumbre: '🧂', trigo: '🌾', cobre: '🟠', cobreArsenical: '♦️', estano: '⚙️', casiteritaPura: '💠', oro: '🪙', piel: '🐑', pielDeToro: '🐂',
  // la comida, junto al trigo y a la piel (el orden de este objeto es el del almacén)
  harina: '🥣', pan: '🍞', carne: '🥩', leche: '🥛', queso: '🧀', uva: '🍇', vino: '🍷', cebada: '🍃', cerveza: '🍺',
  aceituna: '🌿', sesamo: '🌼', aceite: '🏺', aceiteSesamo: '🫙',
  lingoteCobre: '🔶', lingoteEstano: '🔩', lingoteBronce: '🟫', cuero: '🟤', cueroCurtido: '🧵',
  cueroCalidad: '✨', armaMadera: '🏹', armaCobre: '🗡️', armaBronce: '⚔️', armaBronceCalidad: '🛡️',
  armaduraBasica: '🥋', armaduraIntermedia: '🛡️', armaduraBronce: '🛡️', armaduraBronceCalidad: '🛡️',
  hierro: '⛓️', hierroMeteorico: '☄️', lingoteHierro: '🔳', armaHierro: '🗡️', armaHierroCalidad: '⚔️', carroGuerra: '🛞',
  chatarraCobre: '🔩', chatarraBronce: '🔩', chatarraHierro: '🔩',
};

export const RECURSO_COLOR: Record<string, string> = {
  madera: '#6b4226',
  piedra: '#8d8d8d',
  trigo: '#c9a227',
  cobre: '#b5651d',
  estano: '#2f6fd1',
  oro: '#ffd700',
  piel: '#b5658a',
  harina: '#e2d6b8',
  pan: '#c8913f',
  carne: '#a8443a',
  leche: '#ece9dc',
  queso: '#e3bf45',
  uva: '#6b3a7a',
  vino: '#7a1f3a',
  aceituna: '#7a8a3a',
  aceite: '#c9b23a',
  cebada: '#d6b45c',
  cerveza: '#b07a26',
  sesamo: '#e6d2a0',
  aceiteSesamo: '#b8863a',
  lingoteCobre: '#d98a4a',
  lingoteEstano: '#5a8fd9',
  lingoteBronce: '#a97142',
  cuero: '#8a5a3c',
  cueroCurtido: '#6b4226',
  cueroCalidad: '#4a2e18',
  armaMadera: '#7a5c3a',
  armaCobre: '#c98a4a',
  armaBronce: '#a97142',
  armaBronceCalidad: '#8a5a2e',
  armaduraBasica: '#a9a9a9',
  armaduraIntermedia: '#8d8d8d',
  armaduraBronce: '#6b6b6b',
  armaduraBronceCalidad: '#5a4a3a',
  hierro: '#9aa3ad',
  lingoteHierro: '#b4bcc6',
  armaHierro: '#7d8790',
  armaHierroCalidad: '#5f6a74',
  carroGuerra: '#8a6a3c',
  chatarraCobre: '#8a5a3c',
  chatarraBronce: '#7a5c3a',
  chatarraHierro: '#6b6f74',
  alumbre: '#e6e1f0',
  cobreArsenical: '#c0504a',
  casiteritaPura: '#3a8fd9',
  hierroMeteorico: '#5a5070',
  pielDeToro: '#3a2418',
};

/** Las materias raras: se marcan en morado allí donde salen (almacén, mercado, recetas). */
export const RECURSOS_RAROS: ReadonlySet<string> = new Set(['alumbre', 'cobreArsenical', 'casiteritaPura', 'hierroMeteorico', 'pielDeToro']);

const BIOMA_COLOR: Record<string, string> = {
  agua: '#3a6ea5',
  costa: '#c9b98a',
  estepa: '#b0a15a',
  llanuraFertil: '#5a8f4a',
  colina: '#7a6b4a',
  montana: '#6b6b6b',
  cima: '#e9edf0',
};

const BIOMA_TIERRA_PLANA = '#93c26b';
export const BIOMA_COLOR_SIMPLE: Record<string, string> = {
  agua: BIOMA_COLOR.agua!,
  costa: BIOMA_TIERRA_PLANA,
  estepa: BIOMA_TIERRA_PLANA,
  llanuraFertil: BIOMA_TIERRA_PLANA,
  colina: BIOMA_TIERRA_PLANA,
  montana: BIOMA_COLOR.montana!,
  cima: BIOMA_COLOR.cima!,
};

export const EDIFICIO_COLOR: Record<string, string> = {
  centroUrbano: '#9b59b6',
  vivienda: '#e8e2d0',
  granja: '#d4b106',
  cantera: '#8d8d8d',
  lenera: '#3f7d3a',
  almacen: '#7a5c3a',
  granero: '#b8933f',
  mina: '#f1c40f',
  minaCobre: '#c0703c',
  minaEstano: '#2f6fd1',
  fundicion: '#b33a3a',
  granFundicion: '#7a1f1f',
  corral: '#b5658a',
  curtiduria: '#8a5a3c',
  armeria: '#a83232',
  carpinteria: '#6b4226',
  barracon: '#8b3a3a',
  galeriaDeTiro: '#4a7a4a',
  palacio: '#c9a227',
  mercado: '#2d9c8f',
  taberna: '#a8743c',
  puestoMercado: '#7fc9bf',
  albergueCaravanas: '#4f8a6e',
  maravilla: '#ffd700',
  plaza: '#f0e8c8',
  plazaDeArmas: '#c97a7a',
  patioDeGremios: '#c99a6b',
  tallerCarpinteria: '#a87850',
  pozo: '#d8e4e8',
  parque: '#c8e0b8',
  molino: '#c9b98a',
  horno: '#b5651d',
  quesera: '#e3bf45',
  bodega: '#7a1f3a',
  prensa: '#7a8a3a',
  estatua: '#d8d0c0',
};

/** Nombre legible por tipo de edificio — presentación pura, mantenida a mano (copia de `cliente/`). */
export const EDIFICIO_NOMBRE: Record<string, string> = {
  centroUrbano: 'Centro Urbano',
  vivienda: 'Vivienda',
  granja: 'Granja',
  cantera: 'Cantera',
  lenera: 'Leñera',
  almacen: 'Almacén',
  granero: 'Granero',
  mina: 'Mina de oro',
  minaCobre: 'Mina de cobre',
  minaEstano: 'Mina de estaño',
  minaHierro: 'Mina de hierro',
  corral: 'Corral',
  fundicion: 'Fundición',
  granFundicion: 'Gran Fundición',
  curtiduria: 'Curtiduría',
  armeria: 'Armería',
  carpinteria: 'Carpintería',
  tallerCarpinteria: 'Taller de carpintería',
  barracon: 'Barracón',
  galeriaDeTiro: 'Galería de Tiro',
  caballerizas: 'Caballerizas',
  salaConsejo: 'Sala del Consejo',
  palacio: 'Palacio',
  tesoro: 'Tesoro',
  mercado: 'Mercado',
  taberna: 'Taberna',
  puestoMercado: 'Puesto de mercado',
  albergueCaravanas: 'Albergue de caravanas',
  maravilla: 'Maravilla',
  muralla: 'Muralla',
  plaza: 'Plaza',
  plazaDeArmas: 'Plaza de Armas',
  patioDeGremios: 'Patio de Gremios',
  pozo: 'Pozo',
  parque: 'Parque',
  // los talleres de la comida y la estatua de la tanda 69 (motor d0326fd)
  molino: 'Molino',
  horno: 'Horno',
  quesera: 'Quesera',
  bodega: 'Bodega',
  prensa: 'Prensa',
  estatua: 'Estatua',
};

/** El color de una Facción en el mapa: el primario de su sigilo; sin sigilo, uno de la paleta fija por orden. */
export function faccionColor(faccionId: string, facciones: { id: string; sigilo?: Sigilo }[]): string {
  const idx = facciones.findIndex((f) => f.id === faccionId);
  const sigilo = facciones[idx]?.sigilo;
  if (sigilo) return colorHex(sigilo.colorPrimarioId);
  return FACCION_COLORES[Math.max(0, idx) % FACCION_COLORES.length]!;
}

/**
 * La niebla de guerra se pinta con el MISMO color del fondo de la página (`--bg-primary`), no con negro: así
 * lo no explorado no se lee como un agujero quemado en el mapa sino como mapa que todavía no está, que es lo
 * que es.
 *
 * Tres opacidades para los tres estados. La del recuerdo (62%) se eligió para que el terreno siga
 * reconociéndose —la forma de la costa, dónde había bosque— pero nadie confunda esa zona con lo que está
 * mirando: es "de noche", no "apagado".
 */
export const NIEBLA = {
  /** `--bg-primary` del tema, en RGB. */
  color: [10, 14, 23] as const,
  /** Nunca visto: opaco. */
  alfaSinVer: 255,
  /** Visto antes: filtro oscuro, como si fuera de noche. */
  alfaRecordado: 158,
  /** Viéndolo: sin filtro. */
  alfaVisible: 0,
};
