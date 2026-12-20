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
/** Lo que dura el polvo (s) y su tamaño máximo (m). */
const POLVO_S = 0.7;
const POLVO_M = 1.4;

const ADELANTE = new THREE.Vector3(0, 0, 1);

interface Vuelo { desde: THREE.Vector3; hasta: THREE.Vector3; t: number; dura: number; polvo: boolean; arco: number; proyectil: TiroDeTropa['proyectil'] }
interface Polvo { donde: THREE.Vector3; t: number }

export class Piedras {
  readonly grupo = new THREE.Group();
  private piedras: THREE.InstancedMesh;
  /** Las que vuelan de punta, cada una en su malla. */
  private dePunta: Record<'jabalina' | 'flecha', THREE.InstancedMesh>;
  private polvo: THREE.InstancedMesh;
  private vuelos: Vuelo[] = [];
  private nubes: Polvo[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private rumbo = new THREE.Vector3();

  constructor() {
    this.piedras = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshLambertMaterial({ color: 0x8a8478 }), MAX_PIEDRAS);
    this.dePunta = {
      jabalina: new THREE.InstancedMesh(JABALINA, new THREE.MeshLambertMaterial({ color: 0x6a4a2a }), MAX_PIEDRAS),
      flecha: new THREE.InstancedMesh(FLECHA, new THREE.MeshLambertMaterial({ color: 0xd8c8a0 }), MAX_PIEDRAS),
    };
    this.polvo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ color: 0xb8a582, transparent: true, opacity: 0.55, depthWrite: false }), MAX_POLVO);
    for (const im of [this.piedras, this.dePunta.jabalina, this.dePunta.flecha, this.polvo]) {
      im.count = 0;
      im.frustumCulled = false;
      this.grupo.add(im);
    }
  }

  /** Un proyectil de `desde` a `hasta` (en la escena: x, altura, y del campo) que llega en `dura` s, por alto o tenso y piedra o jabalina,
   * según `tiro`; con `polvo`, el que falla. Sale un poco más tarde al azar (hasta un paso del servidor) y llega igual: si no, los de un paso
   * saldrían todos a la vez. */
  lanzar(desde: THREE.Vector3, hasta: THREE.Vector3, dura: number, tiro: TiroDeTropa, polvo: boolean): void {
    if (this.vuelos.length >= MAX_PIEDRAS) this.vuelos.shift();
    const espera = Math.random() * Math.min(0.25, dura / 2), proyectil = tiro.proyectil;
    const arco = tiro.forma === 'alto' ? ARCO_ALTURA_ALTO : proyectil === 'jabalina' ? ARCO_JABALINA : ARCO;
    this.vuelos.push({ desde: desde.clone(), hasta: hasta.clone(), t: -espera, dura: Math.max(0.05, dura - espera), polvo, arco, proyectil });
  }

  /** Avanza `dt` segundos: las que fallan, al llegar, dejan su polvo. */
  actualizar(dt: number): void {
    const vivas: Vuelo[] = [];
    for (const v of this.vuelos) {
      v.t += dt;
      if (v.t < v.dura) vivas.push(v);
      else if (v.polvo) {
        if (this.nubes.length >= MAX_POLVO) this.nubes.shift();
        this.nubes.push({ donde: v.hasta, t: 0 });
      }
    }
    this.vuelos = vivas;
    let np = 0;
    const n = { jabalina: 0, flecha: 0 };
    for (const v of this.vuelos) {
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
    }
    this.piedras.count = np;
    this.piedras.instanceMatrix.needsUpdate = true;
    for (const p of ['jabalina', 'flecha'] as const) {
      this.dePunta[p].count = n[p];
      this.dePunta[p].instanceMatrix.needsUpdate = true;
    }
    this.nubes = this.nubes.filter((n) => (n.t += dt) < POLVO_S);
    this.nubes.forEach((n, i) => {
      // crece deprisa y luego se encoge mientras se posa
      const k = n.t / POLVO_S, lado = POLVO_M * Math.sin(Math.PI * Math.sqrt(k));
      this.p.copy(n.donde).y += lado * 0.3;
      this.polvo.setMatrixAt(i, this.m.compose(this.p, this.q.identity(), this.s.set(lado, lado * 0.6, lado)));
    });
    this.polvo.count = this.nubes.length;
    this.polvo.instanceMatrix.needsUpdate = true;
  }
}
