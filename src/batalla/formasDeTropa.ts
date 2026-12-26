// Cómo se colocan los hombres de las tropas iniciales en cada una de sus formaciones (Víctor, 2026-12-14), en el navegador y en el servidor de
// batallas (reglas.ts). Qué formaciones tiene cada tropa lo dice el motor (`formaciones` de `TROPAS_RECLUTABLES`). El reposo va por el tier
// (`REPOSO_POR_TIER`, 2026-12-21); la línea de la milicia, la de Conquest (la fila de delante de rodillas, la de detrás de pie, al tresbolillo).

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


/** Cómo forma la tropa en `formacion`; en una que no es suya (la que trae el ticket), como en su reposo. `null`: la tropa no tiene las suyas. Con
 * `tier`, el reposo es el de su tier (`REPOSO_POR_TIER`), para toda tropa. */
export const formaDe = (tropaId: string, formacion: string, tier?: number): FormaDeTropa | null => {
  if (formacion === 'reposo' && tier) return REPOSO_POR_TIER[Math.max(1, Math.min(5, tier)) - 1]!;
  const f = FORMAS[tropaId];
  return f ? (f[formacion] ?? f.reposo!) : null;
};
