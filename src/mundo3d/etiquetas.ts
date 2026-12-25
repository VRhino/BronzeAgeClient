// Las marcas sobre el mundo (`carteles.ts` dice cuáles): elementos HTML encima del lienzo, colocados en cada fotograma donde cae en pantalla su
// punto del mundo. Se reutilizan por su id; las que quedan detrás de la cámara, fuera de la pantalla o más allá de `lejos` se esconden. Donde se
// amontonan, manda la que más importa: las demás pasan su placa al otro lado o se quedan en el medallón. Las de lo que se puede seleccionar se
// pulsan como si se pulsara el elemento: `alPulsar` recibe su punto del mundo.
import * as THREE from 'three';
import { dibujo } from '../dibujos/dibujos';
import { escapar } from '../ui/piezas';
import type { EtiquetaEnVista, Trato } from './carteles';

type Tipo = EtiquetaEnVista['tipo'];

/** De más a menos importante cuando se tapan (lo elegido y tu columna, antes que nada). */
const ORDEN: Tipo[] = ['fundar', 'batalla', 'plaza', 'ejercito', 'columna', 'campamento', 'trigo', 'veto', 'caravana', 'avanzada', 'pueblo', 'aeda', 'alijo', 'mirada', 'nodo', 'arbol'];
const peso = (e: EtiquetaEnVista): number => (e.trato === 'tu' && e.tipo !== 'nodo' ? -2 : e.elegida ? -1 : ORDEN.indexOf(e.tipo));
const PULSABLES = new Set<Tipo>(['plaza', 'pueblo', 'avanzada', 'campamento', 'batalla', 'alijo', 'columna', 'ejercito', 'caravana', 'aeda']);
/** Cuánto sube cada marca sobre el suelo de su punto, en u: por encima de su maqueta o de la cabeza de las figuras (a la escala `MUNDO3D.tropa`). */
const ALTURA: Partial<Record<Tipo, number>> = { plaza: 1.5, pueblo: 0.8, avanzada: 1, campamento: 1.1, batalla: 0.8, nodo: 0.35, columna: 0.55, ejercito: 0.55, caravana: 0.55, aeda: 0.4 };

const puas = (n: number): string => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n, r = i % 2 ? 19.5 : 24;
  return `${(25 + r * Math.sin(a)).toFixed(1)} ${(25 - r * Math.cos(a)).toFixed(1)}`;
}).join('L');
const redondo = (color: string): string => `<circle cx="25" cy="25" r="23" fill="${color}"/>`;
const ARO: Record<Trato, string> = {
  tu: `<path d="M${puas(16)}Z" fill="#f6c94f"/>`, enemigo: `<path d="M${puas(11)}Z" fill="#d9402c"/>`,
  tuyo: redondo('#4f8fe8'), neutral: redondo('#c99a55'), si: redondo('#5fc04a'), no: redondo('#d9402c'),
};

function html(e: EtiquetaEnVista): string {
  const medalla = e.dibujo ? `<span class="marca-med"><svg viewBox="0 0 50 50" aria-hidden="true"><g stroke="#1a1008" stroke-width="1.6">${ARO[e.trato]}<circle cx="25" cy="25" r="17.5" fill="#f0dcae"/></g></svg>${dibujo(e.dibujo)}${e.sigilo ? `<i>${e.sigilo}</i>` : ''}</span>` : '';
  return `${medalla}${e.texto ? `<span class="marca-placa"><b>${escapar(e.texto)}</b>${e.subtexto || e.hay ? `<small>${escapar(e.subtexto ?? '')}${(e.hay ?? []).map((d) => dibujo(d)).join('')}</small>` : ''}</span>` : ''}`;
}

interface Viva { el: HTMLElement; clave: string; posicion: { x: number; y: number }; ancho: number; medalla: number; alto: number; donde?: string; clase?: string }
type Caja = [x0: number, y0: number, x1: number, y1: number];
/** El borde derecho lo tapan los estandartes de tus ventanas. */
const ESTANDARTES = 72;
const chocan = (a: Caja, b: Caja): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export class Etiquetas {
  readonly capa = document.createElement('div');
  private readonly vivas = new Map<string, Viva>();
  private readonly v = new THREE.Vector3();

  constructor(contenedor: HTMLElement, private readonly alPulsar?: (punto: { x: number; y: number }) => void) {
    this.capa.className = 'marcas-mundo';
    contenedor.appendChild(this.capa);
  }

  /** Coloca `lista` vista con `camara` en un lienzo de `ancho` × `alto` px. `alturaU(x, y)` da el suelo; `cerca` (x, y) el punto desde el que se
   * mide `lejos`; `astas`, la punta de la bandera de cada plaza: su marca va pegada a ella, a la izquierda, para no tapar la tela. */
  actualizar(lista: readonly EtiquetaEnVista[], camara: THREE.Camera, ancho: number, alto: number, alturaU: (x: number, y: number) => number, cerca: { x: number; y: number }, lejos: number, astas: ReadonlyMap<string, { x: number; y: number; base: number }> = new Map()): void {
    const puestas = new Set<string>(), ocupadas: Caja[] = [];
    for (const e of [...lista].sort((a, b) => peso(a) - peso(b))) {
      if (Math.hypot(e.posicion.x - cerca.x, e.posicion.y - cerca.y) > lejos) continue;
      const asta = astas.get(e.id), en = asta ?? e.posicion;
      const v = this.v.set(en.x, alturaU(en.x, en.y) + (asta?.base ?? ALTURA[e.tipo] ?? 0.1), en.y).project(camara);
      if (v.z > 1 || v.z < -1 || v.x < -1.1 || v.x > 1.1 || v.y < -1.1 || v.y > 1.1) continue;
      puestas.add(e.id);
      const viva = this.vivas.get(e.id) ?? this.nueva(e);
      viva.posicion = e.posicion;
      const clave = JSON.stringify([e.dibujo, e.trato, e.texto, e.subtexto, e.hay, e.color, e.tenue, e.elegida, e.guia, e.sigilo?.length]);
      if (viva.clave !== clave) this.pinta(viva, e, clave);
      const x = ((v.x + 1) / 2) * ancho, y = ((1 - v.y) / 2) * alto, m = viva.medalla / 2, y0 = asta ? y : y - viva.alto - 8, y1 = y0 + viva.alto;
      const derecha: Caja = asta ? [x - viva.ancho, y0, x, y1] : [x - m, y0, x - m + viva.ancho, y1], izquierda: Caja = asta ? derecha : [x + m - viva.ancho, y0, x + m, y1], sola: Caja = asta ? [x - viva.medalla, y0, x, y1] : [x - m, y0, x + m, y1];
      const cabe = (c: Caja): boolean => c[0] > 0 && c[2] < ancho - ESTANDARTES && !ocupadas.some((o) => chocan(c, o));
      const lado = cabe(derecha) ? '' : cabe(izquierda) ? 'a-la-izquierda' : 'sin-placa', caja = lado === '' ? derecha : lado === 'sin-placa' ? sola : izquierda;
      const visible = lado !== 'sin-placa' || (viva.medalla > 0 && !ocupadas.some((o) => chocan(sola, o)));
      if (visible) ocupadas.push(caja);
      const clase = visible ? lado : 'tapada';
      if (viva.clase !== clase) { viva.el.classList.remove('a-la-izquierda', 'sin-placa', 'tapada'); if (clase) viva.el.classList.add(clase); viva.clase = clase; }
      // con `transform` y no con left/top: así moverla no obliga a recolocar la página en cada fotograma, y solo se escribe si cambió
      const donde = `translate(${caja[0].toFixed(1)}px, ${y0.toFixed(1)}px)`;
      if (viva.donde !== donde) { viva.el.style.transform = donde; viva.donde = donde; }
    }
    for (const [id, viva] of this.vivas) if (!puestas.has(id)) { viva.el.remove(); this.vivas.delete(id); }
  }

  private nueva(e: EtiquetaEnVista): Viva {
    const el = document.createElement('span'), viva: Viva = { el, clave: '', posicion: e.posicion, ancho: 0, medalla: 0, alto: 0 };
    this.capa.appendChild(el);
    if (this.alPulsar && PULSABLES.has(e.tipo)) el.addEventListener('click', (ev) => { ev.stopPropagation(); this.alPulsar!(viva.posicion); });
    this.vivas.set(e.id, viva);
    return viva;
  }

  private pinta(viva: Viva, e: EtiquetaEnVista, clave: string): void {
    const { el } = viva;
    el.className = `marca marca-${e.tipo} es-${e.trato}${e.tenue ? ' es-tenue' : ''}${e.elegida ? ' es-elegida' : ''}${e.guia ? ' es-guia' : ''}${this.alPulsar && PULSABLES.has(e.tipo) ? ' es-pulsable' : ''}`;
    el.style.setProperty('--faccion', e.color ?? '');
    el.innerHTML = html(e);
    Object.assign(viva, { clave, clase: '', ancho: el.offsetWidth, alto: el.offsetHeight, medalla: el.querySelector<HTMLElement>('.marca-med')?.offsetWidth ?? 0 });
  }

  destruir(): void {
    this.capa.remove();
    this.vivas.clear();
  }
}
