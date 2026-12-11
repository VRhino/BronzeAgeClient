// Lo que mide en el mapa cada cosa, en radio: `TAMANOS_MAPA.radio` del motor (la plaza por nivel y muralla, la aldea por nivel, la avanzada por etapa), con
// las cifras de hoy mientras no llegan. Lo usan la puerta (`ui/puerta.ts`) y las maquetas del mundo 3D (`mundo3d/huellas.ts`).
export interface RadiosDelMapa {
  plaza?: { sinMuralla?: Record<string, number>; conMuralla?: Record<string, number> };
  pueblo?: number;
  aldea?: Record<string, number>;
  avanzada?: Record<string, number>;
  campamentoMercenarios?: number;
  campamentoBandidos?: number;
  alijo?: number;
}

/** Las cifras de hoy (25-11, tanda 6) para cuando aún no llegan los datos del motor. */
export const RADIOS_DE_SERIE: Required<RadiosDelMapa> = {
  plaza: { sinMuralla: { 1: 1.38, 2: 1.76, 3: 4.21, 4: 5.13, 5: 5.68 }, conMuralla: { 1: 1.38, 2: 1.98, 3: 4.65, 4: 5.71, 5: 6.27 } },
  pueblo: 1.27,
  aldea: { 1: 2.3, 2: 3.0, 3: 3.58 },
  avanzada: { atalaya: 0.9, fuerte: 1.69, ciudadela: 2.28 },
  campamentoMercenarios: 2.2,
  campamentoBandidos: 1.29,
  alijo: 0.52,
};

let fuente: () => RadiosDelMapa | undefined = () => undefined;
/** De dónde salen las cifras del motor (`TAMANOS_MAPA.radio` de `/v1/datos`): lo fija `ui/puerta.ts`, para que el mundo 3D no cargue el cliente de red. */
export function fijarFuenteDeTamanos(f: () => RadiosDelMapa | undefined): void {
  fuente = f;
}

export function radios(): RadiosDelMapa {
  return fuente() ?? RADIOS_DE_SERIE;
}

export const tabla = (t: Record<string, number> | undefined, clave: string | number, serie: Record<string, number>): number => t?.[String(clave)] ?? serie[String(clave)] ?? Object.values(serie).at(-1) ?? 0;

/** Lo que mide una plaza: por nivel, y más con muralla. */
export function radioDePlaza(nivel: number, conMuralla: boolean): number {
  const r = radios().plaza;
  const n = Math.min(5, Math.max(1, Math.floor(nivel) || 1));
  return tabla(conMuralla ? r?.conMuralla : r?.sinMuralla, n, (conMuralla ? RADIOS_DE_SERIE.plaza.conMuralla : RADIOS_DE_SERIE.plaza.sinMuralla)!);
}

export const ETAPA = ['atalaya', 'fuerte', 'ciudadela'];

/** Lo que mide en el mapa lo que no es una plaza: el pueblo, la aldea por nivel (con sus campos), la avanzada por etapa (1 a 3), y los campamentos y el alijo. */
export function radioDelMapa(clase: 'pueblo' | 'aldea' | 'avanzada' | 'campamentoMercenarios' | 'campamentoBandidos' | 'alijo', nivel = 1): number {
  const R = radios();
  if (clase === 'aldea') return tabla(R.aldea, Math.min(3, Math.max(1, nivel)), RADIOS_DE_SERIE.aldea);
  if (clase === 'avanzada') return tabla(R.avanzada, ETAPA[Math.min(3, Math.max(1, nivel)) - 1]!, RADIOS_DE_SERIE.avanzada);
  return R[clase] ?? RADIOS_DE_SERIE[clase];
}
