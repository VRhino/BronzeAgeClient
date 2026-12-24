// La torre de asedio en pantalla (docs/Batallas_Por_Individuos.md, «Las torres de asedio»), con las piezas de ciudad3d: un armazón de troncos
// con riostras en aspa, el frente de tablones con pieles de buey, la espalda abierta con sus pisos y escaleras de mano, ruedas macizas bajo un
// bastidor y arriba una plataforma con pretil y el puente levadizo con sus dos cuerdas. Rota, un montón de maderos, ruedas y pieles.
import * as THREE from 'three';
import { COLOR } from '../ciudad3d/config';
import { MallasDePiezas, Piezas, oscurecer } from '../ciudad3d/piezas';
import { TORRE } from '../../servidor-batalla/torres';

/** Una torre montada: `grupo` (en el sitio y girada: su frente, +x), su `puente` (girarlo en z: 0, bajado; π/2, alzado), las dos `cuerdas`
 * (que van del tope de sus mástiles a la punta del puente: `atar`, tras mover el puente), y lo que queda de ella rota (`rota`; `entera`, todo lo
 * demás). */
export interface TorreMontada {
  grupo: THREE.Group;
  entera: THREE.Group;
  puente: THREE.Group;
  /** Lo alto de su plataforma (m): donde va el puente alzado. */
  alto: number;
  rota: THREE.Group;
  atar: () => void;
}

const L = TORRE.lado / 2, RUEDA = 0.85, BASE = RUEDA * 2 + 0.3, LARGO_PUENTE = TORRE.entra + 2;
const madera = COLOR.madera, oscura = COLOR.maderaOscura, tronco = oscurecer(COLOR.madera, 0.85), pieles = [COLOR.piel, COLOR.pielOscura, COLOR.cuero];
const material = () => new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

/** Monta una torre cuya plataforma está a `alto` m del suelo (el paso del muro de su sitio, más el pretil). */
export function montarTorre(alto: number): TorreMontada {
  const p = new Piezas(), H = Math.max(6, alto), pisos = [BASE, BASE + (H - BASE) / 3, BASE + ((H - BASE) * 2) / 3];
  // ruedas macizas (tres por lado) y su bastidor
  for (const x of [-L + 1.2, 0, L - 1.2]) for (const z of [-L - 0.45, L + 0.1]) p.forma('cilindro', oscura, x, z, RUEDA * 2, RUEDA * 2, 0.35, 0, RUEDA, Math.PI / 2);
  for (const z of [-L + 0.3, L - 0.3]) p.viga(tronco, -L - 0.4, z, L + 0.4, z, RUEDA + 0.2, 0.5, 0.5);
  for (const x of [-L + 0.3, L - 0.3]) p.viga(tronco, x, -L - 0.2, x, L + 0.2, RUEDA + 0.4, 0.45, 0.45);
  // los cuatro postes de tronco, los travesaños de cada piso y las riostras en aspa de los costados
  for (const x of [-L + 0.3, L - 0.3]) for (const z of [-L + 0.3, L - 0.3]) p.caja(tronco, x, z, 0.55, 0.55, H + 0.9 - BASE, 0, BASE);
  for (const y of [...pisos, H]) {
    for (const z of [-L + 0.3, L - 0.3]) p.viga(tronco, -L + 0.3, z, L - 0.3, z, y - 0.3, 0.3, 0.3);
    for (const x of [-L + 0.3, L - 0.3]) p.viga(tronco, x, -L + 0.3, x, L - 0.3, y - 0.3, 0.3, 0.3);
  }
  for (let k = 0; k < 3; k++) {
    const y0 = pisos[k]!, y1 = k < 2 ? pisos[k + 1]! : H, ancho = TORRE.lado - 0.6, lar = Math.hypot(ancho, y1 - y0), a = Math.atan2(ancho, y1 - y0);
    // con giro π/2, `inclina` > 0 echa la pieza hacia -x
    for (const z of [-L + 0.05, L - 0.05]) {
      p.forma('caja', oscura, L - 0.3, z, 0.18, 0.18, lar, Math.PI / 2, y0, a);
      p.forma('caja', oscura, -L + 0.3, z, 0.18, 0.18, lar, Math.PI / 2, y0, -a);
    }
  }
  // el frente, de tablones con pieles de buey colgadas; los costados, cerrados hasta media altura; la espalda, abierta
  p.caja(madera, L - 0.05, 0, 0.2, TORRE.lado - 0.2, H + 0.9 - BASE, 0, BASE);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) p.caja(pieles[(i + j) % 3]!, L + 0.12, -L + 1.2 + i * 1.85, 0.06, 1.6, (H - BASE) / 3 - 0.5, 0, BASE + 0.3 + (j * (H - BASE)) / 3);
  for (const z of [-L + 0.05, L - 0.05]) p.caja(madera, 0, z, TORRE.lado - 0.6, 0.15, (H - BASE) / 2, 0, BASE);
  // los pisos de tablas (de la espalda, abiertos delante para la escalera) y las escaleras de mano de uno a otro
  for (const y of pisos) p.caja(oscurecer(madera, 1.1), -1, 0, TORRE.lado - 2.6, TORRE.lado - 0.8, 0.15, 0, y);
  for (let k = 0; k < 3; k++) {
    const y0 = pisos[k]!, y1 = k < 2 ? pisos[k + 1]! : H, x = L - 1.4, z = k % 2 ? -1.5 : 1.5;
    for (const dz of [-0.35, 0.35]) p.caja(tronco, x, z + dz, 0.1, 0.1, y1 - y0 + 0.4, 0, y0);
    for (let y = y0 + 0.4; y < y1; y += 0.45) p.viga(madera, x, z - 0.35, x, z + 0.35, y, 0.07, 0.07);
  }
  // arriba: la plataforma, su pretil bajo (no por delante: ahí está el puente) y los dos mástiles de las cuerdas
  p.caja(oscurecer(madera, 1.1), 0, 0, TORRE.lado - 0.2, TORRE.lado - 0.2, 0.2, 0, H);
  for (const z of [-L + 0.1, L - 0.1]) p.caja(madera, 0, z, TORRE.lado - 0.2, 0.15, 1, 0, H + 0.2);
  p.caja(madera, -L + 0.1, 0, 0.15, TORRE.lado - 0.2, 1, 0, H + 0.2);
  for (const z of [-TORRE.puente / 2 - 0.4, TORRE.puente / 2 + 0.4]) p.caja(tronco, L - 0.4, z, 0.3, 0.3, 3.4, 0, H);
  const armazon = new MallasDePiezas(p.lista, material()).grupo;

  // el puente, de tablones con dos largueros, con su bisagra en el borde de la plataforma
  const q = new Piezas();
  q.caja(madera, LARGO_PUENTE / 2, 0, LARGO_PUENTE, TORRE.puente, 0.16);
  for (const z of [-TORRE.puente / 2 + 0.1, TORRE.puente / 2 - 0.1]) q.caja(tronco, LARGO_PUENTE / 2, z, LARGO_PUENTE, 0.2, 0.3);
  for (let x = 0.4; x < LARGO_PUENTE; x += 0.7) q.caja(oscura, x, 0, 0.08, TORRE.puente, 0.2, 0, 0.12);
  const puente = new THREE.Group();
  puente.add(new MallasDePiezas(q.lista, material()).grupo);
  puente.position.set(L, H + 0.2, 0);

  // las cuerdas, del tope de cada mástil a la punta del puente
  const cuerdas = [-1, 1].map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: 0x6b5a40 })));
  const tope = (z: number) => new THREE.Vector3(L - 0.4, H + 3.4, z), punta = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const atar = () => {
    cuerdas.forEach((c, i) => {
      const z = i ? TORRE.puente / 2 : -TORRE.puente / 2, a = tope(z < 0 ? z - 0.4 : z + 0.4);
      punta.set(LARGO_PUENTE, 0.1, z).applyAxisAngle(new THREE.Vector3(0, 0, 1), puente.rotation.z).add(puente.position);
      dir.subVectors(punta, a);
      c.position.copy(a);
      c.scale.set(1, dir.length(), 1);
      c.quaternion.setFromUnitVectors(arriba, dir.normalize());
    });
  };

  // rota: maderos tirados, ruedas tumbadas y pieles en el suelo
  const r = new Piezas(), azar = (k: number) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
  for (let k = 0; k < 14; k++) r.forma('caja', k % 3 ? tronco : oscura, (azar(k) - 0.5) * 9, (azar(k + 50) - 0.5) * 9, 0.45, 0.45, 3 + azar(k + 9) * 5, azar(k + 3) * Math.PI, 0.2, Math.PI / 2 - 0.15);
  for (let k = 0; k < 4; k++) r.forma('cilindro', oscura, (azar(k + 20) - 0.5) * 8, (azar(k + 30) - 0.5) * 8, RUEDA * 2, RUEDA * 2, 0.35);
  for (let k = 0; k < 6; k++) r.caja(pieles[k % 3]!, (azar(k + 70) - 0.5) * 8, (azar(k + 80) - 0.5) * 8, 1.6, 2.4, 0.05, azar(k + 90) * Math.PI, 0.05);
  for (let k = 0; k < 8; k++) r.caja(madera, (azar(k + 40) - 0.5) * 7, (azar(k + 60) - 0.5) * 7, 3, 0.3, 0.12, azar(k + 5) * Math.PI, 0.3 + azar(k + 7) * 0.5);
  const rota = new MallasDePiezas(r.lista, material()).grupo;

  const enteraYPuente = new THREE.Group(), grupo = new THREE.Group();
  enteraYPuente.add(armazon, puente, ...cuerdas);
  grupo.add(enteraYPuente, rota);
  return { grupo, entera: enteraYPuente, puente, alto: H, rota, atar };
}
