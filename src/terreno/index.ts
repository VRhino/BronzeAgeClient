// Punto de entrada del módulo de terreno — ver README.md de esta carpeta para qué es y por qué existe.
export { evaluarElevacion, evaluarTerreno } from './elevacion';
export { evaluarFertilidad } from './fertilidad';
export { evaluarBioma } from './biomas';
export { contornosBosques } from './bosques';
export type { BiomaTipo, MapaGenerado, Point, RasterU8, RasterU16, RastersDeMundo, TerrenoTipo } from './tipos';
