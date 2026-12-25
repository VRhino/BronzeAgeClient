// El ariete en pantalla (docs/Batallas_Por_Individuos.md, «El ariete»), con las piezas de ciudad3d: un tronco con cabeza de bronce colgado
// de cuerdas de una viga, en un bastidor de troncos sobre cuatro ruedas macizas, bajo un tejado de pieles a dos aguas. Golpeando, el tronco
// se balancea. Roto, un montón de maderos, ruedas y pieles.
import * as THREE from 'three';
import { COLOR } from '../ciudad3d/config';
import { MallasDePiezas, Piezas, oscurecer } from '../ciudad3d/piezas';
import { ARIETE } from '../../servidor-batalla/torres';

/** Un ariete montado: `grupo` (en el sitio y girado: su frente, +x), `tronco` (girarlo en z lo balancea, colgado de su viga), y lo que queda de
 * él roto (`rota`; `entera`, todo lo demás). */
export interface ArieteMontado {
  grupo: THREE.Group;
  entera: THREE.Group;
  tronco: THREE.Group;
  rota: THREE.Group;
}

const L = ARIETE.largo / 2, A = ARIETE.ancho / 2, RUEDA = 0.6, BASE = RUEDA + 0.3, VIGA = 3, TECHO = 3.2;
const oscura = COLOR.maderaOscura, tronco = oscurecer(COLOR.madera, 0.85), pieles = [COLOR.piel, COLOR.pielOscura, COLOR.cuero];
const material = () => new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

export function montarAriete(): ArieteMontado {
  const p = new Piezas();
  // las cuatro ruedas macizas (como las de la torre) y el bastidor
  for (const x of [-L + 1.1, L - 1.1]) for (const z of [-A - 0.3, A - 0.05]) p.forma('cilindro', oscura, x, z, RUEDA * 2, RUEDA * 2, 0.35, 0, RUEDA, Math.PI / 2);
  for (const z of [-A + 0.2, A - 0.2]) p.viga(tronco, -L, z, L, z, BASE - 0.2, 0.4, 0.4);
  for (const x of [-L + 0.3, 0, L - 0.3]) p.viga(tronco, x, -A, x, A, BASE, 0.35, 0.35);
  // los postes de cada costado, la viga de arriba de la que cuelga el tronco y los travesaños
  for (const x of [-L + 0.3, 0, L - 0.3]) for (const z of [-A + 0.2, A - 0.2]) p.caja(tronco, x, z, 0.35, 0.35, VIGA - BASE + 0.2, 0, BASE);
  for (const z of [-A + 0.2, A - 0.2]) p.viga(tronco, -L, z, L, z, VIGA, 0.3, 0.3);
  for (const x of [-L + 0.3, L - 0.3]) p.viga(tronco, x, -A, x, A, VIGA, 0.3, 0.3);
  p.viga(oscura, -L + 0.3, 0, L - 0.3, 0, VIGA + 0.1, 0.35, 0.35);
  // el tejado a dos aguas, de pieles cosidas, en escalones (con aleros a los lados y la cumbrera)
  [[ARIETE.ancho + 0.6, 0], [ARIETE.ancho - 0.5, 0.3], [ARIETE.ancho - 1.6, 0.6], [0.7, 0.85]].forEach(([ancho, y], k) => {
    for (let i = 0; i < 4; i++) p.caja(pieles[(i + k) % 3]!, -L + 0.1 + (i + 0.5) * ((ARIETE.largo - 0.2) / 4), 0, (ARIETE.largo - 0.2) / 4 + 0.02, ancho!, 0.32, 0, TECHO + y!);
  });
  const armazon = new MallasDePiezas(p.lista, material()).grupo;

  // el tronco, colgado de la viga por dos pares de cuerdas: un tronco largo y su cabeza de bronce, que asoma por delante
  const q = new Piezas(), cuelga = VIGA - 1.7;
  q.caja(tronco, 0.4, 0, ARIETE.largo + 0.8, 0.55, 0.55, 0, -cuelga);
  q.caja(COLOR.bronce, L + 1, 0, 0.9, 0.75, 0.75, 0, -cuelga - 0.1);
  for (const x of [-L + 1.5, L - 1.5]) for (const z of [-0.25, 0.25]) q.caja(COLOR.cuerda, x, z, 0.06, 0.06, cuelga - 0.2, 0, -cuelga + 0.5);
  const colgado = new MallasDePiezas(q.lista, material()).grupo, troncoG = new THREE.Group();
  troncoG.add(colgado);
  troncoG.position.set(0, VIGA, 0);

  // roto: maderos tirados, ruedas tumbadas y pieles en el suelo
  const r = new Piezas(), azar = (k: number) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
  for (let k = 0; k < 8; k++) r.caja(k % 3 ? tronco : oscura, (azar(k) - 0.5) * 6, (azar(k + 50) - 0.5) * 4, 2 + azar(k + 9) * 4, 0.4, 0.4, azar(k + 3) * Math.PI, 0.05);
  r.caja(tronco, 0.5, 0.3, ARIETE.largo, 0.55, 0.55, 0.2, 0.05);
  r.caja(COLOR.bronce, L + 0.4, 1, 0.9, 0.75, 0.75, 0.2, 0.05);
  for (let k = 0; k < 3; k++) r.forma('cilindro', oscura, (azar(k + 20) - 0.5) * 6, (azar(k + 30) - 0.5) * 5, RUEDA * 2, RUEDA * 2, 0.35);
  for (let k = 0; k < 5; k++) r.caja(pieles[k % 3]!, (azar(k + 70) - 0.5) * 6, (azar(k + 80) - 0.5) * 5, 1.6, 2.2, 0.05, azar(k + 90) * Math.PI, 0.05);
  const rota = new MallasDePiezas(r.lista, material()).grupo;

  const entera = new THREE.Group(), grupo = new THREE.Group();
  entera.add(armazon, troncoG);
  grupo.add(entera, rota);
  return { grupo, entera, tronco: troncoG, rota };
}
