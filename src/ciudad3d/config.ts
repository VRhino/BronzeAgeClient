// Los valores de la vista 3D de la plaza (docs/Ciudad_3D.md). Todo en unidades locales del trazado (ul) salvo donde se dice.
// Escala: una celda del trazado (3 ul) mide el frente de una escuadra de milicia de lanceros en línea, la de las batallas: 13,65 m, 4,55 m por
// ul (Víctor, 2026-12-15; antes 1 ul = 3 m). Una planta, 1 ul.
import { formaDe } from '../batalla/formasDeTropa';

/** La calle es espacio de batalla: la celda (3 ul) mide el frente de la milicia de lanceros (25 hombres, sus `unidadesPorDefecto`) en línea, con
 * su forma propia: 13 de frente a 1,05 m (la separación de Conquest). Las unidades van en metros; el trazado, con la celda. */
const LANCEROS = formaDe('milicia_lanceros', 'linea')!;

export const CIUDAD3D = {
  /** Metros por unidad local: el modelo va en ul; con esto, la aldea en batalla y lo que vive (personas, bestias), a su tamaño en metros. */
  metrosPorUl: (Math.ceil(LANCEROS.columnas(25)) * LANCEROS.lateral) / 3,
  /** Alto de una planta. */
  planta: 1,
  /** Apertura vertical de la cámara, en grados. */
  apertura: 40,
  /** Inclinación sobre el horizonte, en grados. */
  inclinacion: { inicial: 42, min: 12, max: 88 },
  /** Distancia de la cámara a lo que mira: la más cercana (a pie de calle), la más lejana (en veces el radio de la plaza) y la de entrada (en veces el radio de lo construido). */
  distancia: { min: 6, maxPorRadio: 3.2, inicialPorNucleo: 1.7 },
  /** Suavizado de la cámara (1/s): cuanto más, más pegada a lo que se pide. */
  suave: 10,
  /** Holgura alrededor de la plaza que se ve (suelo, árboles), en ul. */
  holgura: 45,
  /** Píxeles por ul de la textura del suelo, y el lado máximo de la textura. */
  sueloPx: 6,
  sueloMax: 4096,
  /** Cuántos milisegundos de mundo pasan entre dos rehechos de una obra que avanza (el armazón crece a saltos del 5 %). */
  pasoObra: 0.05,
} as const;

/** De una subida al muro del fuerte y de la ciudadela (20 m), los metros de arriba, su rellano: ni se pisan desde el suelo ni, los mismos de abajo,
 * desde el muro; en los del medio (8 m) se está en los dos pisos. */
export const TOPE_SUBIDA = 6;

/** Los colores de los materiales (sRGB). Los de cada nivel de plaza salen de aquí. */
export const COLOR = {
  paja: 0xb8955a, pajaVieja: 0x9a7a49, zarzo: 0xb09574, barro: 0x9d8160, madera: 0x7a5636, maderaOscura: 0x54402c,
  adobe: 0xc9ad84, adobeClaro: 0xd8c29b, adobeFresco: 0xbfa27a, enlucido: 0xe9dfc9, enlucidoSombra: 0xd9ccb0,
  piedra: 0xa69d8d, piedraOscura: 0x7f776b, piedraClara: 0xbdb4a2, losa: 0xc2b8a3,
  rojo: 0x9e3b2a, ocre: 0xc8963e, azul: 0x3f6f8f, negro: 0x2b2622, hueco: 0x3a2e24,
  /**
   * Las Eras que siguen a la I (Víctor, 2026-11-16; `modelos.ts`): la teja de barro cocido (de la Era III), la piedra estucada de las columnas
   * dóricas, el mármol, la sillería, el encalado de las casas clásicas y el estuco pintado de las helenísticas.
   */
  teja: 0xa9583b, tejaVieja: 0x8f5a42, estuco: 0xddd3bd, marmol: 0xece7dc, sillar: 0xcdbf9e, encalado: 0xf1ece0, estucoOcre: 0xe2c79a,
  rojoPompeyano: 0x8e3424,
  toldo: [0xd9cfb6, 0xb5553a, 0x6e7f4f, 0xc79a3c, 0x8a5a3c],
  tierra: 0x8b6e4e, tierraOscura: 0x5e4a36, /** El suelo de las ciudades altas (`suelo.ts`): el albero, el patio encalado de las casas y el césped. */ albero: 0xcdb98e, patioEncalado: 0xe4d9bf, cesped: 0x86a257, foso: 0x4c3d2c, talud: 0x8a7556, agua: 0x3e6a7a,
  hoja: 0x5f7a3c, olivo: 0x7d8a58, cipres: 0x3b5634, roble: 0x56783a, tronco: 0x5a4430, seto: 0x6a7f45, heno: 0xc9a85a,
  cultivo: 0x7d9443, trigo: 0xc4a24d, rastrojo: 0xa38a58,
  /** Los talleres de la comida (tanda 69): la uva y el mosto de la bodega, la aceituna y el aceite de la prensa, el queso y el pan; y la cepa. */
  uva: 0x5b2f4f, mosto: 0x6b2840, aceituna: 0x4f5a2a, aceite: 0xb59a2e, queso: 0xe3cf8e, pan: 0xb7793e, cepa: 0x6a4c34, vid: 0x5e8a3a,
  /** La cebada en el campo (verde que amarillea) y en grano, la cerveza, y el sésamo: la mata, su flor y la semilla (motor b55e90f). */
  cebada: 0xc8b46e, cebadaVerde: 0x9ba55a, malta: 0xa7834a, cerveza: 0x8a5a24, espuma: 0xe6dcc0,
  sesamo: 0xe2d4a8, mataSesamo: 0x58803c, florSesamo: 0xeed6dc,
  fuego: 0xc8501c, carbon: 0x2f2a26, bronce: 0xa8783a, cuero: 0x8a5a36,
  lona: 0xd6cbb0, lonaVieja: 0xb9a888, piel: 0x987350, pielOscura: 0x6f5238,
  /** Las bestias de tiro del Albergue de caravanas: bueyes y asnos. */
  buey: 0x8c7a64, asno: 0x8b857b, cuerno: 0xd8cfbd,
  /** El rebaño de los corrales de la aldea ganadera (motor 3d05872): reses de otro pelo y el vellón de las ovejas. */
  res: 0x6e4a32, lana: 0xe6dfcc,
  /** Lo que sale de cada mina: la escombrera (la roca de caja) y el mineral apartado. Oro en cuarzo, malaquita, casiterita y hematites. */
  mina: {
    mina: { escombrera: 0xb3a47e, mineral: 0xd6b544 },
    minaCobre: { escombrera: 0x7c766a, mineral: 0x4f8f6f },
    minaEstano: { escombrera: 0x6c655b, mineral: 0x34302d },
    minaHierro: { escombrera: 0x7f5b45, mineral: 0x8e3f2a },
    // la cantera: el polvo de piedra de su explanada
    cantera: { escombrera: 0xc4bca8, mineral: 0xddd6c4 },
  } as Record<string, { escombrera: number; mineral: number }>,
  /** Las manzanas cercadas (el corral del fuerte) y los espacios grandes de una plaza (`manzanas.ts`). */
  manzana: 0x8a7a4c, espacio: { carga: 0x9a8058, huerto: 0x7d8f4c, era: 0xb09a5c },
  roca: 0x9b9384, rocaClara: 0xc9c1ad,
  estaca: 0xd8c08a, cuerda: 0xe8d8a8, ruina: 0x6f655a, quemado: 0x3f3730,
  seleccion: 0xffd24a,
};
