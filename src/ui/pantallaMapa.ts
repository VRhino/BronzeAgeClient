// La cámara de la pantalla Mapa: solo DOM y eventos; la matemática está en `geometriaVista.ts`.
//
// El lienzo mide lo que mide el contenedor (por `devicePixelRatio`) y se REPINTA a cada cambio de cámara (`alCambiar`): ya no se escala
// por CSS una imagen del mundo entero, porque de la vista del mundo a la escala de visión del jugador hay un factor ~80 y la imagen se
// vería a cuadros. Quien pinta fija `ctx.setTransform` con `transformar(ctx)` y dibuja en unidades × `escala`, como siempre.
//
// La usa el MODO MAPA: zoom libre entre el mundo entero y la escala de visión, y arrastre. Solo para mirar. (El modo mundo es 3D y lleva su
// propia cámara: `src/mundo3d/camara.ts`.)

import { fijarEscalaDeAgarre } from './agarre';
import { acotar, aMundo, arrastrar, desdeElCentro, escalaDeVision, escalaMinima, origen, pxDeLienzo, zoomHacia, type Camara } from './geometriaVista';

/** Radio de visión de un héroe solo (`VISION.jugadorSolo`) hasta que lleguen los datos de juego del servidor. */
const RADIO_VISION_POR_DEFECTO = 15;

/** Lo que tapan los paneles por cada lado, en px. */
export interface Margenes { izq: number; der: number; arriba: number; abajo: number }

export interface ControlMapa {
  /** +1 acerca, -1 aleja (botones +/−); el zoom con rueda va por su cuenta. */
  zoomHacia(direccion: 1 | -1): void;
  /** Lleva la vista a que se vean `puntos` en el hueco que dejan los `margenes` (px); si es uno solo, a su centro y a `escala` o más cerca. */
  encuadrar(puntos: readonly { x: number; y: number }[], margenes: Margenes, escala: number): void;
  /** El tamaño del mundo (el del motor es 2.667 × 2.000). */
  fijarMundo(anchoMundo: number, altoMundo: number): void;
  /** El radio de visión del héroe, que fija el zoom máximo (y el inicial). */
  fijarRadioVision(radio: number): void;
  /** La cámara actual (para guardar la vista). */
  estado(): Camara;
  /** Lo que se ve del mundo ahora (u); `null` hasta que se conocen el lienzo y el mundo. */
  zonaVisible(): { minX: number; minY: number; maxX: number; maxY: number } | null;
  /** El punto del mundo bajo un evento del puntero. */
  aMundo(evento: { clientX: number; clientY: number }): { x: number; y: number };
  /** Fija en `ctx` la transformación de la cámara (unidades × `escala` → px del lienzo) y devuelve la `escala` con la que pintar. */
  transformar(ctx: CanvasRenderingContext2D): number;
  destruir(): void;
}

export function instalarZoomPan(
  contenedor: HTMLElement,
  lienzo: HTMLElement,
  opciones: {
    /** La vista guardada; se acota igual que cualquier otra. Sin ella, a escala de visión. */
    camaraInicial?: Camara;
    /** Se dispara en un pointerup que NO fue un arrastre (umbral 5 px): un clic sobre el mapa. */
    alClicar?: (evento: PointerEvent) => void;
    /** La cámara cambió (zoom, arrastre, tamaño): hay que repintar. Agrupado por `requestAnimationFrame`. */
    alCambiar?: () => void;
  } = {}
): ControlMapa {
  const canvas = lienzo.querySelector('canvas')!;
  let camara: Camara | null = opciones.camaraInicial ?? null;
  let mundo = { ancho: 0, alto: 0 };
  let radioVision = RADIO_VISION_POR_DEFECTO;

  const tamano = () => ({ ancho: contenedor.clientWidth, alto: contenedor.clientHeight });
  const topes = (): [number, number] => {
    const t = tamano();
    return [escalaMinima(t, mundo), escalaDeVision(t, radioVision)];
  };

  let pendiente = 0;
  const avisar = (): void => {
    if (pendiente) return;
    pendiente = requestAnimationFrame(() => {
      pendiente = 0;
      opciones.alCambiar?.();
    });
  };

  function aplicar(): void {
    const t = tamano();
    if (t.ancho === 0 || mundo.ancho === 0) return; // sin maquetar o sin mundo: el ResizeObserver o `fijarMundo` reintentarán
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(t.ancho * dpr);
    const h = Math.round(t.alto * dpr);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const [min, max] = topes();
    const base = camara ?? { escala: max, cx: mundo.ancho / 2, cy: mundo.alto / 2 };
    camara = acotar(base, t, mundo, min, max);
    fijarEscalaDeAgarre(camara.escala);
    avisar();
  }

  function zoomA(factor: number, focoX: number, focoY: number): void {
    if (!camara) return;
    camara = zoomHacia(camara, factor, focoX, focoY);
    aplicar();
  }

  // En px del lienzo, no de pantalla: con el `zoom` 0,6 del móvil apaisado el toque caía 0,6 veces más cerca del centro (playtest 2026-12-09).
  const desdeCentro = (evento: { clientX: number; clientY: number }): [number, number] =>
    desdeElCentro(evento.clientX, evento.clientY, contenedor.getBoundingClientRect(), tamano());

  const onWheel = (evento: WheelEvent): void => {
    evento.stopPropagation(); // el modo mapa se abre DENTRO de la pantalla del mundo: que su rueda no mueva también el zoom de debajo
    if ((evento.target as Element).closest('.losa, .mg-bandeja')) return; // las listas y las cartas de encima corren con la rueda
    evento.preventDefault();
    const [x, y] = desdeCentro(evento);
    zoomA(evento.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
  };

  const dedos = new Map<number, { clientX: number; clientY: number }>();
  let ultimoX = 0;
  let ultimoY = 0;
  let inicioX = 0;
  let inicioY = 0;
  let pellizcado = false;
  const onPointerDown = (evento: PointerEvent): void => {
    dedos.set(evento.pointerId, evento);
    pellizcado = dedos.size > 1;
    lienzo.setPointerCapture?.(evento.pointerId);
    if (pellizcado) return;
    inicioX = ultimoX = evento.clientX;
    inicioY = ultimoY = evento.clientY;
    lienzo.classList.add('arrastrando');
  };
  const onPointerMove = (evento: PointerEvent): void => {
    if (!dedos.has(evento.pointerId) || !camara) return;
    if (pellizcado) {
      const separados = (): number => { const [a, b] = [...dedos.values()]; return a && b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0; }, antes = separados();
      dedos.set(evento.pointerId, evento);
      const [a, b] = [...dedos.values()];
      if (a && b && antes) zoomA(separados() / antes, ...desdeCentro({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }));
      return;
    }
    if (Math.hypot(evento.clientX - inicioX, evento.clientY - inicioY) < 5) return; // aún puede ser un clic
    const k = pxDeLienzo(contenedor.clientWidth, contenedor.getBoundingClientRect().width);
    camara = arrastrar(camara, (evento.clientX - ultimoX) * k, (evento.clientY - ultimoY) * k);
    ultimoX = evento.clientX;
    ultimoY = evento.clientY;
    aplicar();
  };
  const onPointerUp = (evento: PointerEvent): void => {
    dedos.delete(evento.pointerId);
    lienzo.classList.remove('arrastrando');
    lienzo.releasePointerCapture?.(evento.pointerId);
    if (evento.type === 'pointerup' && !pellizcado && Math.hypot(evento.clientX - inicioX, evento.clientY - inicioY) < 5) opciones.alClicar?.(evento);
  };

  contenedor.addEventListener('wheel', onWheel, { passive: false });
  lienzo.addEventListener('pointerdown', onPointerDown);
  lienzo.addEventListener('pointermove', onPointerMove);
  lienzo.addEventListener('pointerup', onPointerUp);
  lienzo.addEventListener('pointercancel', onPointerUp);

  // El contenedor puede no estar maquetado aún (innerHTML recién asignado): el observer dispara en cuanto tiene tamaño y en cada cambio.
  const observer = new ResizeObserver(() => aplicar());
  observer.observe(contenedor);

  return {
    estado: () => camara ?? { escala: 1, cx: mundo.ancho / 2, cy: mundo.alto / 2 },
    zoomHacia: (direccion) => zoomA(direccion === 1 ? 1.4 : 1 / 1.4, 0, 0),
    encuadrar: (puntos, m, minima) => {
      const t = tamano(), xs = puntos.map((q) => q.x), ys = puntos.map((q) => q.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
      const escala = puntos.length > 1 ? Math.min((t.ancho - m.izq - m.der) / (b - a + 1), (t.alto - m.arriba - m.abajo) / (d - c + 1)) : Math.max(camara?.escala ?? 0, minima);
      camara = { escala, cx: (a + b) / 2 - (m.izq - m.der) / 2 / escala, cy: (c + d) / 2 - (m.arriba - m.abajo) / 2 / escala };
      aplicar();
    },
    fijarMundo: (anchoMundo, altoMundo) => {
      if (anchoMundo === mundo.ancho && altoMundo === mundo.alto) return;
      mundo = { ancho: anchoMundo, alto: altoMundo };
      aplicar();
    },
    fijarRadioVision: (radio) => {
      if (!(radio > 0) || radio === radioVision) return;
      // Si se estaba a escala de visión, se sigue a la nueva.
      const enElTope = camara && Math.abs(camara.escala - topes()[1]) < 1e-6;
      radioVision = radio;
      if (enElTope && camara) camara = { ...camara, escala: topes()[1] };
      aplicar();
    },
    zonaVisible: () => {
      if (!camara) return null;
      const t = tamano(), o = origen(camara, t);
      return { minX: o.x, minY: o.y, maxX: o.x + t.ancho / camara.escala, maxY: o.y + t.alto / camara.escala };
    },
    aMundo: (evento) => {
      const [x, y] = desdeCentro(evento);
      return camara ? aMundo(camara, x, y) : { x: 0, y: 0 };
    },
    transformar: (ctx) => {
      const c = camara ?? { escala: canvas.width / Math.max(1, mundo.ancho), cx: mundo.ancho / 2, cy: mundo.alto / 2 };
      const dpr = canvas.width / Math.max(1, contenedor.clientWidth);
      const o = origen(c, tamano());
      // El desplazamiento, a px enteros del lienzo: con la cámara siguiendo a la columna, el mundo se mueve fracciones de px en cada fotograma
      // y lo pequeño (los campamentos, los nodos) cambiaba de borde suavizado de uno a otro, titilando. Así todo se mueve a la vez, px a px.
      ctx.setTransform(dpr, 0, 0, dpr, Math.round(-o.x * c.escala * dpr), Math.round(-o.y * c.escala * dpr));
      return c.escala;
    },
    destruir: () => {
      if (pendiente) cancelAnimationFrame(pendiente);
      observer.disconnect();
      contenedor.removeEventListener('wheel', onWheel);
      lienzo.removeEventListener('pointerdown', onPointerDown);
      lienzo.removeEventListener('pointermove', onPointerMove);
      lienzo.removeEventListener('pointerup', onPointerUp);
      lienzo.removeEventListener('pointercancel', onPointerUp);
    },
  };
}
