// Las formaciones propias de las tropas iniciales en las batallas del navegador (Víctor, 2026-12-14): qué formaciones puede tomar cada una y
// cómo se colocan sus hombres. La usan el navegador y el servidor de batallas (reglas.ts), no el motor. El reposo va por el tier
// (`REPOSO_POR_TIER`, 2026-12-21); la línea de la milicia, la de Conquest (la fila de delante de rodillas, la de detrás de pie, al tresbolillo).

import { CATEGORIA } from '../../servidor-batalla/protocolo';

/** Cómo forma una tropa: columnas por hombres, separación (lateral × entre filas, m), desorden (en fracción de la separación) y,
 * en la línea de la milicia, las filas al tresbolillo con la primera de rodillas. */
export interface FormaDeTropa {
  columnas: (n: number) => number;
  lateral: number;
  filas: number;
  radio: number;
  tresbolillo?: boolean;
  rodillas?: boolean;
}

/** El reposo por el tier de la tropa (Víctor, 2026-12-21): su cohesión, que muestra su entrenamiento. Del tier 1 (las levas, en turba) al 5 (alineados,
 * casi como en línea), cada tier más junto y más ordenado. El tier `t`, en `[t - 1]`. */
export const REPOSO_POR_TIER: readonly FormaDeTropa[] = [
  { columnas: (n) => n / 4, lateral: 2.2, filas: 2.2, radio: 0.45 },
  { columnas: (n) => n / 3, lateral: 1.8, filas: 1.8, radio: 0.32 },
  { columnas: (n) => n / 3, lateral: 1.5, filas: 1.5, radio: 0.2 },
  { columnas: (n) => n / 3, lateral: 1.25, filas: 1.25, radio: 0.12 },
  { columnas: (n) => n / 3, lateral: 1.1, filas: 1.1, radio: 0 },
];

const FORMAS: Record<string, Record<string, FormaDeTropa>> = {
  // el reposo, el de su tier (`REPOSO_POR_TIER`)
  granjeros: { reposo: REPOSO_POR_TIER[0]! },
  lenadores: { reposo: REPOSO_POR_TIER[0]! },
  mineros: { reposo: REPOSO_POR_TIER[0]! },
  // en línea, dos filas
  milicia_lanceros: {
    reposo: REPOSO_POR_TIER[1]!,
    linea: { columnas: (n) => n / 2, lateral: 1.05, filas: 1.05, radio: 0.03, tresbolillo: true, rodillas: true },
  },
  // los falangitas (Víctor, 2026-12-20): en línea, 3 filas de fondo; en cuadro, 6 (0.271.67); dispersa, la de siempre (4 filas, 0.271.68)
  falangitas: {
    linea: { columnas: (n) => n / 3, lateral: 1.05, filas: 1.05, radio: 0.03 },
    cuadro: { columnas: (n) => n / 6, lateral: 1.0, filas: 1.0, radio: 0.03 },
    dispersa: { columnas: (n) => n / 4, lateral: 2.0, filas: 2.0, radio: 0.35 },
  },
  // los honderos, también en línea (Víctor, 2026-12-21), como los rodios
  honderos: {
    linea: { columnas: (n) => n / 3, lateral: 1.05, filas: 1.05, radio: 0.05 },
    reposo: REPOSO_POR_TIER[1]!,
    dispersa: { columnas: (n) => n / 4, lateral: 2.0, filas: 2.0, radio: 0.35 },
  },
};


/** Las formaciones que puede tomar la tropa entre las que le deja el servidor; las demás tropas, todas. */
export const formacionesDe = (tropaId: string, permitidas: readonly string[]): string[] =>
  FORMAS[tropaId] ? permitidas.filter((f) => f in FORMAS[tropaId]!) : [...permitidas];

/** Cómo forma la tropa en `formacion`; en una que no es suya (la que trae el ticket), como en su reposo. `null`: la tropa no tiene las suyas. Con
 * `tier`, el reposo es el de su tier (`REPOSO_POR_TIER`), para toda tropa. */
export const formaDe = (tropaId: string, formacion: string, tier?: number): FormaDeTropa | null => {
  if (formacion === 'reposo' && tier) return REPOSO_POR_TIER[Math.max(1, Math.min(5, tier)) - 1]!;
  const f = FORMAS[tropaId];
  return f ? (f[formacion] ?? f.reposo!) : null;
};

/** La formación que se ve en la tropa: la suya, o su reposo si trae otra (la del ticket); las demás tropas, la que traen. */
export const formacionVista = (tropaId: string, formacion: string): string =>
  !FORMAS[tropaId] || formacion in FORMAS[tropaId]! ? formacion : 'reposo';

/** Las formaciones de la caballería y los carros (Víctor, 2026-12-20: la línea o el cuadro no tienen sentido en ellas): dispersa, compacta y cuña. */
export const FORMACIONES_CABALLERIA = ['dispersa', 'compacta', 'cuna'];
/** Las formaciones de los falangitas (Víctor, 2026-12-20): dispersa, línea (3 filas) y cuadro (6 filas), las dos últimas con su brace. Cómo se
 * colocan, en `FORMAS`. */
export const FORMACIONES_FALANGE = ['dispersa', 'linea', 'cuadro'];
/** Las que forman muro de escudos (Víctor, 2026-12-21): solo las de escudo mediano o grande (torre, aspis, en ocho, redondo y el de mimbre de
 * los lanceros y los inmortales), aunque su tecnología lo traiga; las demás, no. */
export const MURO_DE_ESCUDOS = new Set(['lanceros_pesados', 'hoplitas_ciudadanos', 'epilektoi', 'espartiatas', 'hipaspistas', 'hequetai', 'espadachines_bronce', 'shardana', 'guerreros_filisteos', 'lanceros_mimbre', 'inmortales']);

/** Las formaciones que toma la tropa en batalla de las `permitidas` por la tecnología, y en cuál empieza si trae `formacion`. */
export function formacionesEnBatalla(tropaId: string, permitidas: string[], formacion: string): { permitidas: string[]; formacion: string } {
  // una tropa con formaciones propias solo toma las suyas, y la que no es suya pasa a su reposo
  if (formaDe(tropaId, 'reposo')) {
    const suyas = formacionesDe(tropaId, permitidas);
    permitidas = suyas.length ? suyas : ['reposo'];
    if (!permitidas.includes(formacion)) formacion = permitidas.includes('reposo') ? 'reposo' : permitidas[0]!;
  }
  // la caballería y los carros: solo dispersa, compacta y cuña, la traiga o no su tecnología (Víctor, 2026-12-20); de las demás, a compacta
  if (CATEGORIA[tropaId]) [permitidas, formacion] = [FORMACIONES_CABALLERIA, FORMACIONES_CABALLERIA.includes(formacion) ? formacion : 'compacta'];
  // los falangitas: solo dispersa, línea y cuadro (Víctor, 2026-12-20); de las demás, a línea. El cuadro es solo suyo: las demás, aunque su
  // tecnología lo traiga, no lo toman (antes formaba como la línea y no salía en la barra)
  if (tropaId === 'falangitas') [permitidas, formacion] = [FORMACIONES_FALANGE, FORMACIONES_FALANGE.includes(formacion) ? formacion : 'linea'];
  else if (permitidas.includes('cuadro')) [permitidas, formacion] = [permitidas.filter((f) => f !== 'cuadro'), formacion === 'cuadro' ? 'linea' : formacion];
  // sin testudo ni columna para nadie, y la cuña solo para la caballería y los carros (Víctor, 2026-12-21), aunque su tecnología los traiga
  const fuera = CATEGORIA[tropaId] ? ['testudo', 'columna'] : ['testudo', 'columna', 'cuna'];
  if (permitidas.some((f) => fuera.includes(f))) [permitidas, formacion] = [permitidas.filter((f) => !fuera.includes(f)), fuera.includes(formacion) ? 'linea' : formacion];
  // el muro de escudos, solo las de escudo mediano o grande (`MURO_DE_ESCUDOS`)
  if (!MURO_DE_ESCUDOS.has(tropaId) && permitidas.includes('muro_escudos')) [permitidas, formacion] = [permitidas.filter((f) => f !== 'muro_escudos'), formacion === 'muro_escudos' ? 'linea' : formacion];
  return { permitidas, formacion };
}
