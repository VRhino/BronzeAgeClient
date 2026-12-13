// Las rayas sobre el terreno que vienen de la proyección: caminos (su grosor dice si es sendero, camino o calzada), fronteras (la silueta real
// de lo que se ve, en una banda de greca; a trazos la de lo que se recuerda), la zona propia (también en greca) y el anillo de protección de los
// campamentos de mercenarios.
// Caminos y fronteras van bajo la niebla y lo propio encima, como en `render.ts`: de una frontera solo se ve el tramo que cae en lo explorado.
// Se recortan a una caja alrededor del héroe y se rehacen cuando cambian o cuando el héroe se aleja de donde se hicieron.
import * as THREE from 'three';
import { periodoDeCamino, texturaDeCamino } from './caminos';
import { ANCHOS, type TrazoEnVista } from './estado';
import { cinta, recorridos, tramosEnCaja } from './lineas';
import type { NieblaDeGuerra } from './niebla';
import type { SueloPintado } from './terreno';

type Punto = { x: number; y: number };

/** Lo que sube cada clase de raya sobre el suelo y cuánto se adelanta en el z-buffer: lo de encima tapa a lo de debajo. */
const CAPA = { camino: { dy: 0.04, f: -2 }, frontera: { dy: 0.06, f: -3 }, zona: { dy: 0.08, f: -4 }, anillo: { dy: 0.08, f: -4 } } as const;
/** La frontera de una zona que solo se recuerda va a trazos: lleno y hueco, en u. */
const RECORDADA = [0.4, 0.6] as const;
/** Lo que mide la greca en el lienzo: una vuelta del meandro por cuadro (a lo ancho de la banda y lo mismo a lo largo). */
const GRECA_PX = 64;
let texturaGreca: THREE.CanvasTexture | null = null;

/** La greca continua de la frontera y la zona (0.266.3, Víctor: la de la barra de la plaza), en blanco: el material le pone el color de la
 * Facción. En el lienzo, x va a lo ancho de la banda e y a lo largo. */
function greca(): THREE.CanvasTexture {
  if (texturaGreca) return texturaGreca;
  const lienzo = Object.assign(document.createElement('canvas'), { width: GRECA_PX, height: GRECA_PX });
  const c = lienzo.getContext('2d')!;
  c.strokeStyle = '#fff';
  c.lineWidth = 7;
  c.lineCap = 'square';
  c.lineJoin = 'miter';
  c.beginPath();
  for (const [i, [x, y]] of ([[6, 0], [6, 58], [58, 58], [58, 10], [22, 10], [22, 42], [42, 42], [42, 26]] as const).entries()) (i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.stroke();
  c.beginPath();
  c.moveTo(6, 58);
  c.lineTo(6, 64);
  c.stroke();
  texturaGreca = new THREE.CanvasTexture(lienzo);
  texturaGreca.colorSpace = THREE.SRGBColorSpace;
  texturaGreca.wrapS = THREE.ClampToEdgeWrapping;
  texturaGreca.wrapT = THREE.RepeatWrapping;
  texturaGreca.anisotropy = 8;
  return texturaGreca;
}

/** Por dentro de la greca, el color de la Facción se desvanece hacia el centro: `hondo` veces el ancho de la banda (0.266.3, Víctor: «el
 * degradado solo abarque la profundidad de 3 veces el ancho de la banda»), desde `pico` de opacidad junto a la raya hasta nada. */
const DEGRADADO = { hondo: 3, pico: 0.4 } as const;
const texturasDegradado = new Map<1 | -1, THREE.DataTexture>();

/** El degradado a lo ancho de su cinta, en blanco (el material le pone el color): opaco del lado de la raya, transparente del de dentro. El
 * interior queda a la izquierda (u = 0) si `haciaDentro` es 1, a la derecha si es -1. */
function degradado(haciaDentro: 1 | -1): THREE.DataTexture {
  let t = texturasDegradado.get(haciaDentro);
  if (t) return t;
  const n = 32, datos = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), a = haciaDentro === 1 ? u : 1 - u;
    datos.set([255, 255, 255, Math.round(255 * a * a)], 4 * i);
  }
  t = new THREE.DataTexture(datos, n, 1, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.needsUpdate = true;
  texturasDegradado.set(haciaDentro, t);
  return t;
}

/** Cuánto más opaco va el degradado de un color oscuro: sobre el suelo, un tinte negro solo oscurece, y con la misma opacidad que uno claro se
 * confunde con la sombra de una nube. Hasta ×1,6 para el negro; nada desde una luminancia de 0,35. */
export function refuerzo(color: string): number {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(color);
  if (!m) return 1;
  const [r, g, b] = [m[1]!, m[2]!, m[3]!].map((h) => parseInt(h, 16) / 255);
  const luz = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return 1 + 0.6 * Math.min(1, Math.max(0, (0.35 - luz) / 0.35));
}

/** ¿Va en greca? La frontera y la zona; la raya tenue entre provincias no. */
const enGreca = (t: TrazoEnVista): boolean => (t.tipo === 'frontera' || t.tipo === 'zona') && !t.tenue;
/** Lo que tarda en u un camino de tierra en nacer de un sendero (estrecharse y fundirse). */
const FUNDIDO = 3;

/** ¿Llega `p` a alguno de esos senderos (a menos de 1 u de su trazo)? */
function tocaA(p: Punto, senderos: readonly TrazoEnVista[]): boolean {
  const cerca = (a: Punto, b: Punto): boolean => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
    const k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
    return Math.hypot(a.x + k * dx - p.x, a.y + k * dy - p.y) < 1;
  };
  return senderos.some((t) => t.puntos.some((q, i) => i > 0 && cerca(t.puntos[i - 1]!, q)));
}

export class Trazos {
  readonly grupo = new THREE.Group();
  private readonly materiales = new Map<string, THREE.Material>();
  private clave = '';
  private centro = { x: NaN, y: NaN };
  /** Los caminos de ahora (donde no crecen árboles) y lo que los resume. */
  caminos: TrazoEnVista[] = [];
  claveCaminos = '';

  /** Cada cinta puesta, con lo que hace falta para rehacerla y la firma del suelo bajo ella. */
  private puestas: { malla: THREE.Mesh; hacer: () => THREE.BufferGeometry | null; caja: [number, number, number, number]; firma: number }[] = [];
  private version = -1;

  constructor(private readonly niebla: NieblaDeGuerra, private readonly suelo: SueloPintado) {}

  private material(t: TrazoEnVista): THREE.Material {
    const clave = `${t.tipo}|${t.color}|${t.bajoNiebla}|${t.tenue ?? false}|${t.escalon ?? ''}`;
    let m = this.materiales.get(clave);
    if (!m) {
      const f = CAPA[t.tipo].f, comunes = { color: t.color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f };
      // el camino es suelo (le da la luz), con la textura de su escalón y los bordes fundidos con el terreno; las rayas políticas, color plano
      // para que se lean (la frontera y la zona, su greca)
      m = t.tipo === 'camino'
        ? new THREE.MeshLambertMaterial({ ...comunes, color: 0xffffff, map: texturaDeCamino(t.escalon ?? 1), transparent: true, depthWrite: false, vertexColors: true })
        : enGreca(t) ? new THREE.MeshBasicMaterial({ ...comunes, map: greca(), transparent: true, depthWrite: false })
        : new THREE.MeshBasicMaterial({ ...comunes, transparent: t.tipo === 'anillo' || !!t.tenue, opacity: t.tenue ? 0.45 : t.tipo === 'anillo' ? 0.7 : 1, depthWrite: !t.tenue });
      if (t.bajoNiebla) this.niebla.aplicar(m);
      this.materiales.set(clave, m);
    }
    return m;
  }

  /** El del degradado por dentro de una greca: su color, más opaco si es oscuro (`refuerzo`). Es el único tinte del territorio: el resto de la
   * zona deja el suelo como es (0.266.3, Víctor). */
  private materialDegradado(t: TrazoEnVista, haciaDentro: 1 | -1): THREE.Material {
    const clave = `degradado|${t.color}|${t.bajoNiebla}|${haciaDentro}`;
    let m = this.materiales.get(clave);
    if (!m) {
      const f = CAPA[t.tipo].f + 1;
      m = new THREE.MeshBasicMaterial({ color: t.color, map: degradado(haciaDentro), transparent: true, opacity: Math.min(1, DEGRADADO.pico * refuerzo(t.color)), depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
      if (t.bajoNiebla) this.niebla.aplicar(m);
      this.materiales.set(clave, m);
    }
    return m;
  }

  /** Rehace las rayas si cambiaron o si (cx, cy) se alejó más de un cuarto de `radio` de donde se hicieron; recorta a `radio` u. */
  actualizar(trazos: readonly TrazoEnVista[], cx: number, cy: number, radio: number): void {
    const clave = trazos.map((t) => {
      const a = t.puntos[0]!, b = t.puntos[t.puntos.length - 1]!;
      return `${t.tipo}:${t.color}:${t.bajoNiebla}:${t.recordada ?? false}:${t.haciaDentro ?? 0}:${t.tenue ?? false}:${t.ancho}:${t.escalon ?? ''}:${t.puntos.length}:${a.x},${a.y}:${b.x},${b.y}`;
    }).join('|');
    if (clave === this.clave && Math.hypot(cx - this.centro.x, cy - this.centro.y) < radio / 4) {
      if (this.suelo.version !== this.version) this.recolocar();
      return;
    }
    this.version = this.suelo.version;
    if (clave !== this.clave) {
      this.caminos = trazos.filter((t) => t.tipo === 'camino');
      this.claveCaminos = clave.split('|').filter((c) => c.startsWith('camino:')).join('|');
    }
    this.clave = clave;
    this.centro = { x: cx, y: cy };
    this.vaciar();
    const senderos = trazos.filter((t) => t.tipo === 'camino' && t.escalon === 0);
    for (const t of trazos) {
      const capa = CAPA[t.tipo];
      // de un camino o una greca, lo andado hasta cada vértice: la textura sigue en su sitio aunque el recorte empiece en otro vértice
      let andado: Map<Punto, number> | null = null, total = 0, fundeInicio = 0, fundeFin = 0;
      if (t.tipo === 'camino' || enGreca(t)) {
        const s = recorridos(t.puntos);
        andado = new Map(t.puntos.map((q, k) => [q, s[k]!]));
        total = s[s.length - 1] ?? 0;
      }
      if (t.tipo === 'camino') {
        // el camino de tierra que sale de un sendero nace de él: se estrecha hasta su ancho y se funde en `FUNDIDO` u (Víctor 0.251.1: el
        // cambio de golpe parecía otra cosa)
        if (t.escalon !== 0) {
          if (tocaA(t.puntos[0]!, senderos)) fundeInicio = Math.min(FUNDIDO, total / 2);
          if (tocaA(t.puntos[t.puntos.length - 1]!, senderos)) fundeFin = Math.min(FUNDIDO, total / 2);
        }
      }
      for (const tramo of tramosEnCaja(t.puntos, cx - radio, cy - radio, cx + radio, cy + radio)) {
        // un contorno va corrido medio ancho hacia dentro: donde se tocan dos zonas, cada raya queda de su lado y se ven las dos
        const desplazar = t.haciaDentro ? t.haciaDentro * (t.ancho / 2 + 0.02) : 0;
        const textura = andado ? { periodo: t.tipo === 'camino' ? periodoDeCamino(t.ancho) : t.ancho, desde: andado.get(tramo[0]!) ?? 0 } : undefined;
        const fundir = andado && t.tipo === 'camino' ? { desde: andado.get(tramo[0]!) ?? 0, total, inicio: fundeInicio, fin: fundeFin, anchoMin: ANCHOS.caminos[0] } : undefined;
        const hondo = enGreca(t) && t.haciaDentro ? DEGRADADO.hondo * t.ancho : 0;
        const caja = cajaDe(tramo, Math.max(t.ancho / 2 + Math.abs(desplazar), hondo) + 0.5);
        const poner = (hacer: () => THREE.BufferGeometry | null, material: THREE.Material, orden: number): void => {
          const geo = hacer();
          if (!geo) return;
          const malla = new THREE.Mesh(geo, material);
          malla.receiveShadow = t.tipo === 'camino';
          malla.renderOrder = orden;
          this.grupo.add(malla);
          this.puestas.push({ malla, hacer, caja, firma: this.suelo.firma(...caja) });
        };
        // el degradado por dentro, desde la raya hasta `hondo` u, debajo de la greca
        if (hondo && t.haciaDentro) {
          const lado = t.haciaDentro;
          poner(() => cinta(tramo, (x, y) => this.suelo.alturaU(x, y), hondo, { dy: capa.dy - 0.01, desplazar: lado * (hondo / 2 + 0.02), textura: { periodo: hondo } }), this.materialDegradado(t, lado), 0);
        }
        poner(() => cinta(tramo, (x, y) => this.suelo.alturaU(x, y), t.ancho, { dy: capa.dy, trazo: t.recordada ? RECORDADA : undefined, desplazar, textura, fundir }), this.material(t), hondo ? 1 : 0);
        // donde nace de un sendero, el sendero sigue encima esos mismos `FUNDIDO` u y se apaga mientras el camino aparece: los dos se cruzan
        // y en el paso nunca queda un trozo casi transparente (Víctor 0.251.1)
        if (fundir && (fundeInicio || fundeFin)) {
          const ancho = ANCHOS.caminos[0], sendero = { ...t, escalon: 0 as const, ancho };
          poner(() => cinta(tramo, (x, y) => this.suelo.alturaU(x, y), ancho, { dy: capa.dy, textura: { periodo: periodoDeCamino(ancho), desde: fundir.desde }, fundir: { ...fundir, anchoMin: ancho, salir: true } }), this.material(sendero), 1);
        }
      }
    }
  }

  /** Rehace las cintas cuyo suelo cambió (otro detalle de su tesela, o la que faltaba). */
  private recolocar(): void {
    this.version = this.suelo.version;
    for (const p of this.puestas) {
      const firma = this.suelo.firma(...p.caja);
      if (firma === p.firma) continue;
      p.firma = firma;
      const geo = p.hacer();
      if (!geo) continue;
      p.malla.geometry.dispose();
      p.malla.geometry = geo;
    }
  }

  private vaciar(): void {
    this.puestas = [];
    for (const m of [...this.grupo.children]) {
      this.grupo.remove(m);
      (m as THREE.Mesh).geometry.dispose();
    }
  }

  destruir(): void {
    this.vaciar();
    for (const m of this.materiales.values()) m.dispose();
    // las texturas de los caminos se quedan: son de todas las vistas y se hacen una vez
  }
}

/** La caja de unos puntos, con `margen` u de más. */
function cajaDe(puntos: readonly Punto[], margen: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of puntos) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return [x0 - margen, y0 - margen, x1 + margen, y1 + margen];
}
