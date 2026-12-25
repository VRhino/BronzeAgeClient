let puesto = '#4f8fe8';

/** El cursor de marchar (`cursores.css`) es un estandarte: aquí toma el color de tu Facción. */
export function tenirEstandarte(color: string): void {
  if (color === puesto) return;
  const raiz = document.documentElement, dibujo = getComputedStyle(raiz).getPropertyValue('--cursor-marchar');
  raiz.style.setProperty('--cursor-marchar', dibujo.replace(encodeURIComponent(puesto), encodeURIComponent(color)));
  puesto = color;
}
