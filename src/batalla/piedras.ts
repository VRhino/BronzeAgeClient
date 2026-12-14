// Las piedras de los honderos en el aire y el polvo que levantan al caer (Víctor, 2026-12-14): cada una vuela en arco desde la mano del
// hondero hasta su punto; la que falla deja allí una nubecilla de polvo que crece y se apaga. Solo se ve: el daño lo cuenta el servidor.
import * as THREE from 'three';

/** Lo que vuela a la vez como mucho (con dos bloques de 20 honderos, unas 30): si se llena, la más vieja se recicla. */
const MAX_PIEDRAS = 256;
const MAX_POLVO = 128;
/** Velocidad de la piedra (m/s) y altura del arco por metro de tiro. */
const VELOCIDAD = 28;
const ARCO = 0.18;
/** Lo que dura el polvo (s) y su tamaño máximo (m). */
const POLVO_S = 0.7;
const POLVO_M = 1.4;

interface Vuelo { desde: THREE.Vector3; hasta: THREE.Vector3; t: number; dura: number; polvo: boolean }
interface Polvo { donde: THREE.Vector3; t: number }

export class Piedras {
  readonly grupo = new THREE.Group();
  private piedras: THREE.InstancedMesh;
  private polvo: THREE.InstancedMesh;
  private vuelos: Vuelo[] = [];
  private nubes: Polvo[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();

  constructor() {
    this.piedras = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshLambertMaterial({ color: 0x8a8478 }), MAX_PIEDRAS);
    this.polvo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshLambertMaterial({ color: 0xb8a582, transparent: true, opacity: 0.55, depthWrite: false }), MAX_POLVO);
    for (const im of [this.piedras, this.polvo]) {
      im.count = 0;
      im.frustumCulled = false;
      this.grupo.add(im);
    }
  }

  /** Una piedra de `desde` a `hasta` (en la escena: x, altura, y del campo); con `polvo`, la que falla y da en el suelo. */
  lanzar(desde: THREE.Vector3, hasta: THREE.Vector3, polvo: boolean): void {
    if (this.vuelos.length >= MAX_PIEDRAS) this.vuelos.shift();
    this.vuelos.push({ desde: desde.clone(), hasta: hasta.clone(), t: 0, dura: Math.max(0.3, desde.distanceTo(hasta) / VELOCIDAD), polvo });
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
    this.vuelos.forEach((v, i) => {
      const k = v.t / v.dura, alto = ARCO * v.desde.distanceTo(v.hasta) * 4 * k * (1 - k);
      this.p.lerpVectors(v.desde, v.hasta, k).y += alto;
      this.piedras.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(1)));
    });
    this.piedras.count = this.vuelos.length;
    this.piedras.instanceMatrix.needsUpdate = true;
    this.nubes = this.nubes.filter((n) => (n.t += dt) < POLVO_S);
    this.nubes.forEach((n, i) => {
      // crece deprisa y luego se encoge mientras se posa
      const k = n.t / POLVO_S, lado = POLVO_M * Math.sin(Math.PI * Math.sqrt(k));
      this.p.copy(n.donde).y += lado * 0.3;
      this.polvo.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(lado, lado * 0.6, lado)));
    });
    this.polvo.count = this.nubes.length;
    this.polvo.instanceMatrix.needsUpdate = true;
  }
}
