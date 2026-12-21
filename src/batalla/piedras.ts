// Los proyectiles en el aire y el polvo que levantan al caer (Víctor, 2026-12-14): cada uno vuela en arco desde la mano del tirador hasta
// su punto, el que dice el servidor y en lo que tarda allí (docs/Batallas_Por_Individuos.md §7.2); el que falla deja una nubecilla de polvo
// que crece y se apaga. El daño lo cuenta el servidor al llegar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { TiroDeTropa } from './tirosDeTropa';

/** Lo que vuela a la vez como mucho (un 15 contra 15 de tiradores llega a unos 900): si se llena, lo más viejo se recicla. */
const MAX_PIEDRAS = 1024;
const MAX_POLVO = 512;
/** Altura del arco por metro de tiro: tenso, la jabalina (más tendida que la piedra) y por alto. */
const ARCO = 0.18;
const ARCO_JABALINA = 0.12;
const ARCO_ALTURA_ALTO = 0.45;
/** La jabalina en vuelo: 1,8 m de asta a lo largo de z con su punta, más gruesa que una de verdad para que se vea de lejos. */
const JABALINA = mergeGeometries([new THREE.BoxGeometry(0.08, 0.08, 1.8), new THREE.ConeGeometry(0.1, 0.25, 5).rotateX(Math.PI / 2).translate(0, 0, 1)]);
/** La flecha en vuelo: 0,9 m de astil fino a lo largo de z, punta y las plumas en cruz detrás (más gruesa que una de verdad, para verla). */
const FLECHA = mergeGeometries([new THREE.BoxGeometry(0.06, 0.06, 0.9), new THREE.ConeGeometry(0.08, 0.15, 4).rotateX(Math.PI / 2).translate(0, 0, 0.52),
  new THREE.BoxGeometry(0.24, 0.015, 0.2).translate(0, 0, -0.35), new THREE.BoxGeometry(0.015, 0.24, 0.2).translate(0, 0, -0.35)]);
/** La estela de la flecha (Víctor, 2026-12-20; solo de las flechas): el camino que acaba de recorrer, siguiendo su arco, en `TRAMOS` trozos
 * rectos de blanco brillante (suman luz) que se apagan hacia atrás; cubre el último `ESTELA_K` del vuelo. */
const TRAMOS = 8;
const ESTELA_K = 0.3;
const ESTELA = new THREE.BoxGeometry(0.05, 0.05, 1);
/** Lo que dura el polvo (s) y su tamaño máximo (m). */
const POLVO_S = 0.7;
const POLVO_M = 1.4;

const ADELANTE = new THREE.Vector3(0, 0, 1);
const PUNTAS = ['jabalina', 'flecha'] as const;

interface Vuelo { desde: THREE.Vector3; hasta: THREE.Vector3; t: number; dura: number; polvo: boolean; arco: number; proyectil: TiroDeTropa['proyectil'] }
interface Polvo { donde: THREE.Vector3; t: number }

const nuevoVuelo = (): Vuelo => ({ desde: new THREE.Vector3(), hasta: new THREE.Vector3(), t: 0, dura: 1, polvo: false, arco: 0, proyectil: 'piedra' });
const nuevoPolvo = (): Polvo => ({ donde: new THREE.Vector3(), t: 0 });

export class Piedras {
  readonly grupo = new THREE.Group();
  private piedras: THREE.InstancedMesh;
  /** Las que vuelan de punta, cada una en su malla. */
  private dePunta: Record<'jabalina' | 'flecha', THREE.InstancedMesh>;
  private estelas: THREE.InstancedMesh;
  private polvo: THREE.InstancedMesh;
  // los vuelos y las nubes, en reservas fijas que se reutilizan (Víctor, 2026-12-20): los vivos son los `nv`/`nn` primeros; el que acaba se
  // cambia por el último vivo. Ni lanzar ni cada fotograma crean objetos
  private vuelos = Array.from({ length: MAX_PIEDRAS }, nuevoVuelo);
  private nv = 0;
  private nubes = Array.from({ length: MAX_POLVO }, nuevoPolvo);
  private nn = 0;
  private cuenta = { jabalina: 0, flecha: 0 };
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private rumbo = new THREE.Vector3();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private color = new THREE.Color();

  constructor() {
    this.piedras = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshLambertMaterial({ color: 0x8a8478 }), MAX_PIEDRAS);
    this.dePunta = {
      jabalina: new THREE.InstancedMesh(JABALINA, new THREE.MeshLambertMaterial({ color: 0x6a4a2a }), MAX_PIEDRAS),
      flecha: new THREE.InstancedMesh(FLECHA, new THREE.MeshLambertMaterial({ color: 0xd8c8a0 }), MAX_PIEDRAS),
    };
    this.estelas = new THREE.InstancedMesh(ESTELA, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_PIEDRAS * TRAMOS);
    // el brillo de cada tramo (por instancia): con la mezcla que suma luz, más oscuro es más tenue
    this.estelas.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PIEDRAS * TRAMOS * 3), 3);
    this.polvo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ color: 0xb8a582, transparent: true, opacity: 0.55, depthWrite: false }), MAX_POLVO);
    for (const im of [this.piedras, this.dePunta.jabalina, this.dePunta.flecha, this.polvo, this.estelas]) {
      im.count = 0;
      im.frustumCulled = false;
      this.grupo.add(im);
    }
  }

  /** Un proyectil de `desde` a `hasta` (en la escena: x, altura, y del campo) que llega en `dura` s, por alto o tenso y piedra o jabalina,
   * según `tiro`; con `polvo`, el que falla. Sale un poco más tarde al azar (hasta un paso del servidor) y llega igual: si no, los de un paso
   * saldrían todos a la vez. */
  lanzar(desde: THREE.Vector3, hasta: THREE.Vector3, dura: number, tiro: TiroDeTropa, polvo: boolean): void {
    // lleno: se recicla el que más ha volado
    const v = this.nv < MAX_PIEDRAS ? this.vuelos[this.nv++]! : this.vuelos.reduce((a, b) => (b.t / b.dura > a.t / a.dura ? b : a));
    const espera = Math.random() * Math.min(0.25, dura / 2), proyectil = tiro.proyectil;
    v.desde.copy(desde);
    v.hasta.copy(hasta);
    v.t = -espera;
    v.dura = Math.max(0.05, dura - espera);
    v.proyectil = proyectil;
    v.arco = tiro.forma === 'alto' ? ARCO_ALTURA_ALTO : proyectil === 'jabalina' ? ARCO_JABALINA : ARCO;
    // la flecha que falla no levanta polvo (Víctor, 2026-12-20)
    v.polvo = polvo && proyectil !== 'flecha';
  }

  /** El punto del arco de `v` a la fracción `k` del vuelo, en `fuera`. */
  private punto(v: Vuelo, k: number, largo: number, fuera: THREE.Vector3): THREE.Vector3 {
    fuera.lerpVectors(v.desde, v.hasta, k).y += v.arco * largo * 4 * k * (1 - k);
    return fuera;
  }

  /** Los tramos de la estela de la flecha `v` (en `k` de su vuelo) desde la instancia `ne`; devuelve la siguiente libre. */
  private estela(v: Vuelo, k: number, largo: number, ne: number): number {
    const desde = Math.max(0, k - ESTELA_K), paso = (k - desde) / TRAMOS;
    if (paso <= 0) return ne;
    for (let i = 0; i < TRAMOS; i++) {
      // de delante (i = 0, junto a la flecha) hacia atrás
      const a = this.punto(v, k - i * paso, largo, this.a), b = this.punto(v, k - (i + 1) * paso, largo, this.b);
      this.rumbo.subVectors(a, b);
      const l = this.rumbo.length();
      this.q.setFromUnitVectors(ADELANTE, this.rumbo.divideScalar(l || 1));
      this.estelas.setMatrixAt(ne, this.m.compose(this.p.addVectors(a, b).multiplyScalar(0.5), this.q, this.s.set(1, 1, l)));
      this.estelas.setColorAt(ne++, this.color.setScalar(0.9 * (1 - i / TRAMOS)));
    }
    return ne;
  }

  /** Avanza `dt` segundos: las que fallan, al llegar, dejan su polvo. */
  actualizar(dt: number): void {
    for (let i = 0; i < this.nv; ) {
      const v = this.vuelos[i]!;
      v.t += dt;
      if (v.t < v.dura) {
        i++;
        continue;
      }
      if (v.polvo) {
        // lleno: se recicla la nube más vieja
        const nube = this.nn < MAX_POLVO ? this.nubes[this.nn++]! : this.nubes.reduce((a, b) => (b.t > a.t ? b : a));
        nube.donde.copy(v.hasta);
        nube.t = 0;
      }
      // el último vivo a su sitio, y este a la reserva
      this.vuelos[i] = this.vuelos[--this.nv]!;
      this.vuelos[this.nv] = v;
    }
    let np = 0, ne = 0;
    const n = this.cuenta;
    n.jabalina = n.flecha = 0;
    for (let i = 0; i < this.nv; i++) {
      const v = this.vuelos[i]!;
      // aún en la mano (`espera`): sin pintar
      const k = Math.max(0, v.t) / v.dura, largo = v.desde.distanceTo(v.hasta), alto = v.arco * largo * 4 * k * (1 - k);
      this.p.lerpVectors(v.desde, v.hasta, k).y += alto;
      this.s.setScalar(v.t < 0 ? 0 : 1);
      if (v.proyectil === 'piedra') {
        this.piedras.setMatrixAt(np++, this.m.compose(this.p, this.q.identity(), this.s));
        continue;
      }
      // la jabalina y la flecha, de punta según su vuelo: la tangente del arco
      this.rumbo.subVectors(v.hasta, v.desde).y += v.arco * largo * 4 * (1 - 2 * k);
      this.q.setFromUnitVectors(ADELANTE, this.rumbo.normalize());
      this.dePunta[v.proyectil].setMatrixAt(n[v.proyectil]++, this.m.compose(this.p, this.q, this.s));
      if (v.proyectil === 'flecha' && v.t > 0) ne = this.estela(v, k, largo, ne);
    }
    this.estelas.count = ne;
    this.estelas.instanceMatrix.needsUpdate = true;
    this.estelas.instanceColor!.needsUpdate = true;
    this.piedras.count = np;
    this.piedras.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < PUNTAS.length; i++) {
      const malla = this.dePunta[PUNTAS[i]!];
      malla.count = n[PUNTAS[i]!];
      malla.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < this.nn; ) {
      const nube = this.nubes[i]!;
      if ((nube.t += dt) < POLVO_S) {
        // crece deprisa y luego se encoge mientras se posa
        const k = nube.t / POLVO_S, lado = POLVO_M * Math.sin(Math.PI * Math.sqrt(k));
        this.p.copy(nube.donde).y += lado * 0.3;
        this.polvo.setMatrixAt(i++, this.m.compose(this.p, this.q.identity(), this.s.set(lado, lado * 0.6, lado)));
        continue;
      }
      this.nubes[i] = this.nubes[--this.nn]!;
      this.nubes[this.nn] = nube;
    }
    this.polvo.count = this.nn;
    this.polvo.instanceMatrix.needsUpdate = true;
  }
}
