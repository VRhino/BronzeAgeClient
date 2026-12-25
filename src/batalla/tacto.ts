// Lo que hace un toque del dedo en el campo de batalla, con los botones del ratón. Puro.

/** Un toque: el botón izquierdo (elegir) si cae en algo tuyo o si no hay nada elegido; si no, el derecho (mandar allí a lo elegido). */
export const botonDelToque = (tocaLoTuyo: boolean, hayElegidas: boolean): 0 | 2 => (tocaLoTuyo || !hayElegidas ? 0 : 2);
/** Lo que se mueve un dedo (px) antes de contar como arrastre de la cámara y no como toque. */
export const TEMBLOR = 10;
/** Lo que toca el dedo: lo que hay justo ahí o, si no hay nada, a un dedo de distancia (`hay` dice qué hay en un punto; antes abajo, que se toca a los hombres y cuenta su huella). */
export function bajoElDedo<T>(x: number, y: number, hay: (x: number, y: number) => T | undefined): T | undefined {
  for (const [dx, dy] of [[0, 0], [0, 16], [16, 0], [-16, 0], [0, -16]] as const) { const algo = hay(x + dx, y + dy); if (algo) return algo; }
  return undefined;
}
