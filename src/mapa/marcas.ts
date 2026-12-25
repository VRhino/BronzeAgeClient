// Las miniaturas del mapa: cada dibujo de `dibujos.svg`, con el color de su Facción, pasado a lienzo una vez por tamaño.

/** Una miniatura lista para pintar; `x` e `y`, desde sus pies. */
export interface Marca { lienzo: HTMLCanvasElement; x: number; y: number; w: number; h: number }

const imagenes = new Map<string, HTMLImageElement>();
const marcas = new Map<string, Marca>();
/** Cada zoom pide las suyas: al llegar aquí se tiran todas y se rehacen las que se ven. */
const MAX_MARCAS = 400;

/** El dibujo `id` a `escala`; `null` mientras se prepara (al estar llama a `alLlegar`, que ha de ser siempre la misma función). */
export function marca(id: string, color: string, escala: number, dpr: number, alLlegar: () => void): Marca | null {
  const simbolo = document.getElementById(`d-${id}`) as unknown as SVGSymbolElement | null;
  if (!simbolo) return null;
  const e = Math.round(escala * 20) / 20, clave = `${id} ${color}`, hecha = marcas.get(`${clave} ${e} ${dpr}`);
  if (hecha) return hecha;
  const { x, y, width, height } = simbolo.viewBox.baseVal;
  let imagen = imagenes.get(clave);
  if (!imagen) {
    imagenes.set(clave, (imagen = new Image()));
    imagen.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${x} ${y} ${width} ${height}" width="${width * 3}" height="${height * 3}" stroke-linejoin="round" stroke-linecap="round">${simbolo.innerHTML.replaceAll('var(--faccion)', color)}</svg>`)}`;
  }
  if (!imagen.complete || !imagen.naturalWidth) { imagen.addEventListener('load', alLlegar, { once: true }); return null; }
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.ceil(width * e * dpr);
  lienzo.height = Math.ceil(height * e * dpr);
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const nueva = { lienzo, x: x * e, y: y * e, w: width * e, h: height * e };
  if (marcas.size >= MAX_MARCAS) marcas.clear();
  marcas.set(`${clave} ${e} ${dpr}`, nueva);
  return nueva;
}
