// Los nombres sobre el mundo: elementos HTML encima del lienzo, colocados en cada fotograma donde cae en pantalla su punto del mundo. Se
// reutilizan por su id; los que quedan detrás de la cámara, fuera de la pantalla o más allá de `lejos` se esconden. Las de lo que se puede
// seleccionar (plazas, campamentos, columnas y caravanas) se pulsan como si se pulsara el elemento: `alPulsar` recibe su punto del mundo.
import * as THREE from 'three';
import type { EtiquetaEnVista } from './estado';

/** Las etiquetas de algo que se selecciona con un clic. */
const PULSABLES = new Set<EtiquetaEnVista['tipo']>(['plaza', 'pueblo', 'campamento', 'columna', 'ejercito', 'caravana', 'aeda']);
/** Cuánto sube cada etiqueta sobre el suelo de su punto, en u: las de plazas y campamentos sobre la maqueta; las de columnas, ejércitos y
 * caravanas sobre la cabeza de las figuras (a la escala `MUNDO3D.tropa`). */
const ALTURA: Partial<Record<EtiquetaEnVista['tipo'], number>> = { plaza: 1.5, pueblo: 0.8, campamento: 1.1, nodo: 0.35, columna: 0.55, ejercito: 0.55, caravana: 0.55, aeda: 0.4 };

/** El contenido: el escudo a la izquierda (si lo hay) y el nombre con su subtexto debajo. */
function pintar(el: HTMLElement, e: EtiquetaEnVista): void {
  if (!e.sigilo && !e.subtexto) { el.textContent = e.texto; return; }
  el.replaceChildren();
  if (e.sigilo) {
    const escudo = document.createElement('span');
    escudo.className = 'mundo3d-etiqueta-escudo';
    escudo.innerHTML = e.sigilo; // SVG que genera el propio cliente (`svgSigilo`), sin texto del servidor
    el.appendChild(escudo);
  }
  const textos = document.createElement('span');
  textos.className = 'mundo3d-etiqueta-textos';
  const nombre = document.createElement('span');
  nombre.className = 'mundo3d-etiqueta-nombre';
  nombre.textContent = e.texto;
  textos.appendChild(nombre);
  if (e.subtexto) {
    const sub = document.createElement('span');
    sub.className = 'mundo3d-etiqueta-sub';
    sub.textContent = e.subtexto;
    textos.appendChild(sub);
  }
  el.appendChild(textos);
}

export class Etiquetas {
  readonly capa = document.createElement('div');
  private readonly vivas = new Map<string, { el: HTMLElement; texto: string; posicion: { x: number; y: number }; donde?: string; color?: string }>();
  private readonly v = new THREE.Vector3();

  constructor(contenedor: HTMLElement, private readonly alPulsar?: (punto: { x: number; y: number }) => void) {
    this.capa.className = 'mundo3d-etiquetas';
    contenedor.appendChild(this.capa);
  }

  /** Coloca `lista` vista con `camara` en un lienzo de `ancho` × `alto` px. `alturaU(x, y)` da el suelo; `cerca` (x, y) el punto desde el que se
   * mide `lejos`. */
  actualizar(lista: readonly EtiquetaEnVista[], camara: THREE.Camera, ancho: number, alto: number, alturaU: (x: number, y: number) => number, cerca: { x: number; y: number }, lejos: number): void {
    const usadas = new Set<string>();
    for (const e of lista) {
      if (Math.hypot(e.posicion.x - cerca.x, e.posicion.y - cerca.y) > lejos) continue;
      const v = this.v.set(e.posicion.x, alturaU(e.posicion.x, e.posicion.y) + (ALTURA[e.tipo] ?? 0.1), e.posicion.y).project(camara);
      if (v.z > 1 || v.z < -1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) continue;
      usadas.add(e.id);
      let viva = this.vivas.get(e.id);
      if (!viva) {
        const el = document.createElement('span');
        el.className = `mundo3d-etiqueta mundo3d-etiqueta-${e.tipo}${e.tenue ? ' es-tenue' : ''}`;
        this.capa.appendChild(el);
        const nueva = { el, texto: '', posicion: e.posicion };
        if (this.alPulsar && PULSABLES.has(e.tipo)) {
          el.classList.add('es-pulsable');
          el.addEventListener('click', (ev) => { ev.stopPropagation(); this.alPulsar!(nueva.posicion); });
        }
        viva = nueva;
        this.vivas.set(e.id, viva);
      }
      viva.posicion = e.posicion;
      const clave = `${e.texto}|${e.subtexto ?? ''}|${e.sigilo ?? ''}`;
      if (viva.texto !== clave) { pintar(viva.el, e); viva.texto = clave; }
      if (viva.color !== (e.color ?? '')) { viva.color = e.color ?? ''; viva.el.style.borderLeftColor = viva.color; }
      if (viva.el.classList.contains('es-tenue') !== !!e.tenue) viva.el.classList.toggle('es-tenue', !!e.tenue);
      // con `transform` y no con left/top: así moverla no obliga a recolocar la página en cada fotograma, y solo se escribe si cambió
      const donde = `translate(${(((v.x + 1) / 2) * ancho).toFixed(1)}px, ${(((1 - v.y) / 2) * alto).toFixed(1)}px) translate(-50%, -100%)`;
      if (viva.donde !== donde) { viva.el.style.transform = donde; viva.donde = donde; }
    }
    for (const [id, viva] of this.vivas) if (!usadas.has(id)) { viva.el.remove(); this.vivas.delete(id); }
  }

  destruir(): void {
    this.capa.remove();
    this.vivas.clear();
  }
}
