// El mapa donde se elige el campamento: el mundo en un lienzo, tapado por la niebla salvo alrededor de los campamentos, y las marcas encima, en HTML. La cámara
// encuadra lo elegido en el hueco que dejan los paneles. Su CSS, `estilos/nacer.css`.
import type { MapaGenerado, Point } from '../terreno';
import { RADIO_FOCO, RADIO_FRONTERA } from '../mundo/analisisCampamento';
import { imagenDeLejos, imagenDeZona } from '../mundo/pintarArtefacto';

export interface Marca { punto: Point; html: string }
export interface Sitio extends Marca { color: string }

export interface MapaDeNacer {
  fijarMundo: (m: MapaGenerado) => void;
  /** Los campamentos (cada `html` es un `<button>`), los que se miran de cerca y lo que hay a su alrededor. */
  fijar: (sitios: Sitio[], marcados: number[], cerca: Marca[]) => void;
  /** Vuela hasta encuadrar los marcados; `mundo`, el mapa entero. */
  volar: (a: 'marcados' | 'mundo', ms?: number) => void;
  acercar: (k: number) => void;
  destruir: () => void;
}

interface Hueco { cx: number; cy: number; w: number; h: number }
interface Camara { x: number; y: number; escala: number }

const LADO_NIEBLA = 256;
/** Unidades de mundo por píxel de la textura de niebla: una nube grande mide unas 300 u. */
const MUNDO_POR_TEXEL = 4;
let texturaNiebla: HTMLCanvasElement | null = null;
/** Nubes oscuras que se repiten sin costura (ruido de valor de 4 octavas sobre una rejilla que da la vuelta). */
function texturaDeNiebla(): HTMLCanvasElement {
  if (texturaNiebla) return texturaNiebla;
  const c = document.createElement('canvas');
  c.width = c.height = LADO_NIEBLA;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(LADO_NIEBLA, LADO_NIEBLA);
  let semilla = 0x2f6e2b1;
  const azar = (): number => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
  const octavas = [4, 8, 16, 32].map((celdas) => ({ celdas, v: Array.from({ length: celdas * celdas }, azar) }));
  const suave = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < LADO_NIEBLA; y++) {
    for (let x = 0; x < LADO_NIEBLA; x++) {
      let n = 0, peso = 0, a = 1;
      for (const { celdas, v } of octavas) {
        const fx = (x / LADO_NIEBLA) * celdas, fy = (y / LADO_NIEBLA) * celdas;
        const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = suave(fx - x0), ty = suave(fy - y0);
        const g = (i: number, j: number): number => v[((j % celdas) * celdas) + (i % celdas)]!;
        const arriba = g(x0, y0) + (g(x0 + 1, y0) - g(x0, y0)) * tx, abajo = g(x0, y0 + 1) + (g(x0 + 1, y0 + 1) - g(x0, y0 + 1)) * tx;
        n += (arriba + (abajo - arriba) * ty) * a;
        peso += a;
        a *= 0.5;
      }
      n /= peso;
      // del azul de la noche al gris de la bruma
      img.data.set([12 + n * 38, 15 + n * 40, 22 + n * 44, 255], (y * LADO_NIEBLA + x) * 4);
    }
  }
  ctx.putImageData(img, 0, 0);
  return (texturaNiebla = c);
}

const RADIO_ZONA = RADIO_FRONTERA * 1.35;
const topa = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));

/** Pone el lienzo a la medida de su caja, en píxeles del aparato. */
function preparar(lienzo: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const dpr = window.devicePixelRatio || 1, W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
  const ctx = lienzo.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/** Monta el mapa en `caja`. `alrededor`: los paneles que la tapan (la ficha, a la derecha; la tira, abajo). */
export function montarMapaDeNacer(caja: HTMLElement, alrededor: { ficha: HTMLElement; tira: HTMLElement }, alElegir: (i: number) => void): MapaDeNacer {
  caja.innerHTML = '<canvas class="ent-lienzo"></canvas><div class="ent-marcas"></div><canvas class="ent-mini" aria-hidden="true"></canvas>';
  const lienzo = caja.querySelector<HTMLCanvasElement>('.ent-lienzo')!, capa = caja.querySelector<HTMLElement>('.ent-marcas')!, mini = caja.querySelector<HTMLCanvasElement>('.ent-mini')!;
  let mapa: MapaGenerado | null = null;
  let sitios: Sitio[] = [], marcados: number[] = [];
  let marcas: { el: HTMLElement; punto: Point }[] = [];
  const camara: Camara = { x: 0, y: 0, escala: 0 };
  /** El suelo de cerca de cada campamento ya mirado. */
  const zonas = new Map<number, { centro: Point; suelo: HTMLCanvasElement }>();
  let vuelo: { desde: Camara; hasta: Camara; t0: number; ms: number } | null = null;
  let marco = 0;

  /** Lo que queda a la vista entre los paneles. */
  function hueco(): Hueco {
    const r = caja.getBoundingClientRect(), f = alrededor.ficha.getBoundingClientRect(), t = alrededor.tira.getBoundingClientRect();
    const w = f.left > r.left && f.top < r.bottom ? f.left - r.left : r.width, h = t.height && t.top > r.top && t.top < r.bottom ? t.top - r.top : r.height;
    return { cx: w / 2, cy: h / 2, w: Math.max(1, w), h: Math.max(1, h) };
  }
  const entero = (m: MapaGenerado, v: Hueco): number => Math.min(v.w / m.config.ancho, v.h / m.config.alto);

  function encuadre(a: 'marcados' | 'mundo'): Camara {
    const v = hueco();
    if (a === 'mundo' || !marcados.length) return mapa ? { x: mapa.config.ancho / 2, y: mapa.config.alto / 2, escala: entero(mapa, v) } : { ...camara };
    const xs = marcados.map((i) => sitios[i]!.punto.x), ys = marcados.map((i) => sitios[i]!.punto.y), margen = RADIO_FRONTERA * 1.12;
    const x0 = Math.min(...xs) - margen, x1 = Math.max(...xs) + margen, y0 = Math.min(...ys) - margen, y1 = Math.max(...ys) + margen;
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, escala: Math.min(v.w / (x1 - x0), v.h / (y1 - y0)) };
  }

  /** La niebla de guerra: todo lo que queda fuera de la frontera de algún campamento, bajo nubes que derivan despacio. Fuera del mundo no se abre. */
  const niebla = document.createElement('canvas'), nieblaMini = document.createElement('canvas');
  function pintarNiebla(m: MapaGenerado, bruma: HTMLCanvasElement, destino: CanvasRenderingContext2D, w: number, h: number, aDestino: (p: Point) => Point, escala: number, ahora: number): void {
    const ctx = preparar(bruma, w, h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    const patron = ctx.createPattern(texturaDeNiebla(), 'repeat')!;
    const deriva = (ahora / 1000) * 3, o = aDestino({ x: deriva, y: deriva * 0.4 });
    patron.setTransform(new DOMMatrix().translate(o.x, o.y).scale(escala * MUNDO_POR_TEXEL));
    ctx.fillStyle = patron;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    const a = aDestino({ x: 0, y: 0 });
    ctx.beginPath(); ctx.rect(a.x, a.y, m.config.ancho * escala, m.config.alto * escala); ctx.clip();
    ctx.globalCompositeOperation = 'destination-out';
    for (const s of sitios) {
      const p = aDestino(s.punto), dentro = RADIO_FRONTERA * escala * 0.9, fuera = Math.max(RADIO_FRONTERA * escala * 1.1, dentro + 1);
      if (p.x + fuera < 0 || p.y + fuera < 0 || p.x - fuera > w || p.y - fuera > h) continue;
      const g = ctx.createRadialGradient(p.x, p.y, dentro, p.x, p.y, fuera);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, fuera, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    destino.save();
    destino.setTransform(1, 0, 0, 1, 0, 0);
    destino.drawImage(bruma, 0, 0);
    destino.restore();
  }

  function mover(ahora: number): void {
    if (!vuelo) return;
    const t = topa((ahora - vuelo.t0) / vuelo.ms, 0, 1), k = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, { desde: a, hasta: b } = vuelo;
    // un vuelo largo se aleja a medio camino
    const lejos = Math.hypot(b.x - a.x, b.y - a.y) * Math.min(a.escala, b.escala) > caja.clientWidth * 0.6;
    camara.x = a.x + (b.x - a.x) * k;
    camara.y = a.y + (b.y - a.y) * k;
    camara.escala = Math.exp(Math.log(a.escala) + (Math.log(b.escala) - Math.log(a.escala)) * k) * (lejos ? 1 - 0.55 * Math.sin(Math.PI * k) : 1);
    if (t >= 1) vuelo = null;
  }

  function dibujar(ahora: number): void {
    marco = requestAnimationFrame(dibujar);
    if (!mapa) return;
    mover(ahora);
    const w = caja.clientWidth, h = caja.clientHeight, v = hueco(), k = camara.escala;
    const aPantalla = (p: Point): Point => ({ x: (p.x - camara.x) * k + v.cx, y: (p.y - camara.y) * k + v.cy });
    const ctx = preparar(lienzo, w, h);
    ctx.fillStyle = '#0d1a2b';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    const o = aPantalla({ x: 0, y: 0 });
    ctx.drawImage(imagenDeLejos(mapa), o.x, o.y, mapa.config.ancho * k, mapa.config.alto * k);
    // de cerca, el suelo con su relieve: se hace una vez por campamento, con la cámara ya quieta
    for (const i of marcados) {
      const z = zonas.get(i);
      if (z) {
        const p = aPantalla({ x: z.centro.x - RADIO_ZONA, y: z.centro.y - RADIO_ZONA });
        ctx.save();
        ctx.beginPath(); ctx.rect(o.x, o.y, mapa.config.ancho * k, mapa.config.alto * k); ctx.clip();
        ctx.drawImage(z.suelo, p.x, p.y, 2 * RADIO_ZONA * k, 2 * RADIO_ZONA * k);
        ctx.restore();
      } else if (!vuelo && k > 0.5) zonas.set(i, { centro: sitios[i]!.punto, suelo: imagenDeZona(mapa, sitios[i]!.punto, RADIO_ZONA, 1000) });
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(52, 104, 168, 0.95)';
    for (const r of mapa.rios) {
      ctx.lineWidth = topa(k * (r.navegable ? 2.4 : 1.5), 1, 4);
      ctx.beginPath();
      for (const q of r.puntos) { const p = aPantalla(q); ctx.lineTo(p.x, p.y); }
      ctx.stroke();
    }
    // fuera de lo marcado, el mundo en penumbra; de lejos, no
    const centros = marcados.map((i) => ({ ...aPantalla(sitios[i]!.punto), color: sitios[i]!.color })), aro = RADIO_FRONTERA * k;
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    for (const p of centros) { ctx.moveTo(p.x + aro, p.y); ctx.arc(p.x, p.y, aro, 0, Math.PI * 2, true); }
    ctx.fillStyle = `rgba(8, 6, 4, ${(0.55 * topa((k - 0.35) / 0.6, 0, 1)).toFixed(3)})`;
    ctx.fill('evenodd');
    pintarNiebla(mapa, niebla, ctx, w, h, aPantalla, k, ahora);
    for (const p of centros) {
      ctx.setLineDash([9, 8]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff6de';
      ctx.beginPath(); ctx.arc(p.x, p.y, aro, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = p.color;
      ctx.fillStyle = `${p.color}1f`;
      ctx.beginPath(); ctx.arc(p.x, p.y, RADIO_FOCO * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    capa.classList.toggle('ent-lejos', k < 0.62);
    for (const { el, punto } of marcas) { const p = aPantalla(punto); el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; }
    if (mini.clientWidth) dibujarMini(mapa, v, ahora);
  }

  function dibujarMini(m: MapaGenerado, v: Hueco, ahora: number): void {
    const w = mini.clientWidth, h = mini.clientHeight, k = w / m.config.ancho, ctx = preparar(mini, w, h);
    ctx.drawImage(imagenDeLejos(m), 0, 0, w, h);
    pintarNiebla(m, nieblaMini, ctx, w, h, (p) => ({ x: p.x * k, y: p.y * k }), k, ahora);
    ctx.strokeStyle = '#fff3d4';
    ctx.lineWidth = 2;
    ctx.strokeRect((camara.x - v.cx / camara.escala) * k, (camara.y - v.cy / camara.escala) * k, (v.w / camara.escala) * k, (v.h / camara.escala) * k);
    sitios.forEach((s, i) => {
      const si = marcados.includes(i);
      ctx.beginPath();
      ctx.arc(s.punto.x * k, s.punto.y * k, si ? 6 : 4, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = si ? 2.5 : 1.5;
      ctx.strokeStyle = si ? '#ffe08a' : '#fff6de';
      ctx.stroke();
    });
  }

  function volarA(hasta: Camara, ms: number): void {
    vuelo = { desde: { ...camara }, hasta, t0: performance.now(), ms };
  }

  /** Acerca o aleja sin mover el punto `(x, y)` de la caja. */
  function acercar(factor: number, x?: number, y?: number): void {
    if (!mapa) return;
    vuelo = null;
    const v = hueco(), dx = (x ?? v.cx) - v.cx, dy = (y ?? v.cy) - v.cy, antes = camara.escala;
    camara.escala = topa(antes * factor, 0.8 * entero(mapa, v), 6);
    camara.x += dx / antes - dx / camara.escala;
    camara.y += dy / antes - dy / camara.escala;
  }

  // arrastrar mueve el mapa y no elige lo que hay debajo
  const dedos = new Map<number, { x: number; y: number }>();
  let movido = false;
  const alMover = (ev: PointerEvent): void => {
    const a = dedos.get(ev.pointerId), b = { x: ev.clientX, y: ev.clientY };
    if (!a || !mapa || (!movido && Math.hypot(b.x - a.x, b.y - a.y) <= 6)) return;
    movido = true;
    vuelo = null;
    const otro = [...dedos].find(([id]) => id !== ev.pointerId)?.[1];
    if (otro) {
      const r = caja.getBoundingClientRect();
      acercar(Math.hypot(b.x - otro.x, b.y - otro.y) / (Math.hypot(a.x - otro.x, a.y - otro.y) || 1), (b.x + otro.x) / 2 - r.left, (b.y + otro.y) / 2 - r.top);
    } else {
      camara.x = topa(camara.x - (b.x - a.x) / camara.escala, 0, mapa.config.ancho);
      camara.y = topa(camara.y - (b.y - a.y) / camara.escala, 0, mapa.config.alto);
    }
    dedos.set(ev.pointerId, b);
  };
  const alSoltar = (ev: PointerEvent): void => { dedos.delete(ev.pointerId); };
  caja.addEventListener('pointerdown', (ev) => { if (!dedos.size) movido = false; if (ev.target !== mini) dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); });
  window.addEventListener('pointermove', alMover);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  capa.addEventListener('click', (ev) => {
    const i = Array.from(capa.children).indexOf((ev.target as HTMLElement).closest('button')!);
    if (i >= 0 && !(movido && ev.detail)) alElegir(i); // con el teclado, `detail` es 0
  });
  caja.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const r = caja.getBoundingClientRect();
    acercar(Math.exp(-ev.deltaY * 0.0015), ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
  mini.addEventListener('click', (ev) => {
    if (!mapa) return;
    const r = mini.getBoundingClientRect(), k = mapa.config.ancho / r.width, x = (ev.clientX - r.left) * k, y = (ev.clientY - r.top) * k;
    const i = sitios.findIndex((s) => Math.hypot(s.punto.x - x, s.punto.y - y) < 14 * k);
    if (i >= 0) alElegir(i);
    else volarA({ x, y, escala: camara.escala }, 500);
  });
  marco = requestAnimationFrame(dibujar);

  return {
    fijarMundo: (m) => { mapa = m; mini.style.aspectRatio = `${m.config.ancho} / ${m.config.alto}`; Object.assign(camara, encuadre('mundo')); },
    fijar: (s, m, cerca) => {
      sitios = s; marcados = m;
      const todas: Marca[] = [...s, ...cerca];
      capa.innerHTML = todas.map((x) => x.html).join('');
      marcas = todas.map((x, i) => ({ el: capa.children[i] as HTMLElement, punto: x.punto }));
    },
    volar: (a, ms = 900) => { if (mapa) volarA(encuadre(a), ms); },
    acercar,
    destruir: () => {
      cancelAnimationFrame(marco);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
    },
  };
}
