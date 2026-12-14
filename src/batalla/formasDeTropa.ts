// Las formaciones propias de las tropas iniciales en las batallas del navegador (Víctor, 2026-12-14): qué formaciones puede tomar cada una y
// cómo se colocan sus hombres. Solo en el navegador, no en el motor. Las medidas salen del reposo de Conquest (levas: unos 1,2 m entre
// hombres, desordenados) y de su línea de la milicia (la fila de delante de rodillas, la de detrás de pie, al tresbolillo).
// shortcut: solo se ve así; el servidor de batallas sigue con su rectángulo de cada formación (reglas.ts), y su línea de la milicia, a 3
// filas y no a 2. Se lleva al servidor al final, tras la prueba de Víctor.

/** Cómo forma una tropa: columnas por hombres, separación (lateral × entre filas, m), desorden (en fracción de la separación y en grados) y,
 * en la línea de la milicia, las filas al tresbolillo con la primera de rodillas. */
export interface FormaDeTropa {
  columnas: (n: number) => number;
  lateral: number;
  filas: number;
  radio: number;
  grados: number;
  tresbolillo?: boolean;
  rodillas?: boolean;
}

/** La turba de las levas: dispersa pero junta. */
const TURBA: FormaDeTropa = { columnas: (n) => n / 4, lateral: 1.2, filas: 1.2, radio: 0.45, grados: 40 };

const FORMAS: Record<string, Record<string, FormaDeTropa>> = {
  granjeros: { reposo: TURBA },
  lenadores: { reposo: TURBA },
  mineros: { reposo: TURBA },
  // en reposo, ordenados pero separados; en línea, dos filas
  milicia_lanceros: {
    reposo: { columnas: (n) => n / 3, lateral: 1.6, filas: 1.8, radio: 0.05, grados: 3 },
    linea: { columnas: (n) => n / 2, lateral: 0.9, filas: 0.9, radio: 0.03, grados: 2, tresbolillo: true, rodillas: true },
  },
  honderos: {
    reposo: { columnas: (n) => n / 3, lateral: 1.3, filas: 1.5, radio: 0.12, grados: 8 },
    dispersa: { columnas: (n) => n / 2, lateral: 2.0, filas: 2.4, radio: 0.35, grados: 25 },
  },
};

/** Las formaciones que puede tomar la tropa entre las que le deja el servidor; las demás tropas, todas. */
export const formacionesDe = (tropaId: string, permitidas: readonly string[]): string[] =>
  FORMAS[tropaId] ? permitidas.filter((f) => f in FORMAS[tropaId]!) : [...permitidas];

/** Cómo forma la tropa en `formacion`; en una que no es suya (la que trae el ticket), como en su reposo. `null`: la tropa no tiene las suyas. */
export const formaDe = (tropaId: string, formacion: string): FormaDeTropa | null => {
  const f = FORMAS[tropaId];
  return f ? (f[formacion] ?? f.reposo!) : null;
};

/** La formación que se ve en la tropa: la suya, o su reposo si trae otra (la del ticket); las demás tropas, la que traen. */
export const formacionVista = (tropaId: string, formacion: string): string =>
  !FORMAS[tropaId] || formacion in FORMAS[tropaId]! ? formacion : 'reposo';
