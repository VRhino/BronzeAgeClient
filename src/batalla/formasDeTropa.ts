// Las formaciones propias de las tropas iniciales en las batallas del navegador (Víctor, 2026-12-14): qué formaciones puede tomar cada una y
// cómo se colocan sus hombres. La usan el navegador y el servidor de batallas (reglas.ts), no el motor. Las medidas salen del reposo de
// Conquest (levas: 1,7 m entre hombres, desordenados, más que en Conquest por petición de Víctor) y de su línea de la milicia (la fila de
// delante de rodillas, la de detrás de pie, al tresbolillo).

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

/** La turba de las levas: dispersa, algo menos que los honderos dispersos. */
const TURBA: FormaDeTropa = { columnas: (n) => n / 4, lateral: 1.7, filas: 1.7, radio: 0.45 };

const FORMAS: Record<string, Record<string, FormaDeTropa>> = {
  granjeros: { reposo: TURBA },
  lenadores: { reposo: TURBA },
  mineros: { reposo: TURBA },
  // en reposo, ordenados pero separados; en línea, dos filas
  milicia_lanceros: {
    reposo: { columnas: (n) => n / 3, lateral: 1.6, filas: 1.8, radio: 0.05 },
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
    reposo: { columnas: (n) => n / 3, lateral: 1.3, filas: 1.5, radio: 0.12 },
    dispersa: { columnas: (n) => n / 4, lateral: 2.0, filas: 2.0, radio: 0.35 },
  },
};

/** El reposo por el tier de la tropa (Víctor, 2026-12-21): su cohesión, que muestra su entrenamiento. Del tier 1 (las levas, en turba) al 5 (alineados,
 * casi como en línea), cada tier más junto y más ordenado. El tier `t`, en `[t - 1]`. */
export const REPOSO_POR_TIER: readonly FormaDeTropa[] = [
  { columnas: (n) => n / 4, lateral: 2.2, filas: 2.2, radio: 0.45 },
  { columnas: (n) => n / 3, lateral: 1.8, filas: 1.8, radio: 0.32 },
  { columnas: (n) => n / 3, lateral: 1.5, filas: 1.5, radio: 0.2 },
  { columnas: (n) => n / 3, lateral: 1.25, filas: 1.25, radio: 0.12 },
  { columnas: (n) => n / 3, lateral: 1.1, filas: 1.1, radio: 0 },
];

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
