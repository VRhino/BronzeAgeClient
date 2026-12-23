// Lo de un campamento de bandidos con escena en la vista de la batalla (`campo/bandidos.ts`): las tiendas y las casas de la vista de la aldea (`ciudad3d`),
// la carreta de las caravanas del mundo y, por código y sencillos, la hoguera, el carro volcado, la barricada, el botín y los pájaros. Las rocas y
// los caminos ya van en el suelo del campo.
import * as THREE from 'three';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { montarEdificio } from '../ciudad3d/modelos';
import { MallasDePiezas, Piezas } from '../ciudad3d/piezas';
import type { CampamentoDeBandidos } from './campo/bandidos';
import { aSegmento, corral, empalizada, muro, sueltos, Taller, tienda, type P, type Tramo } from './decorados';
import { alturaDelCampo, type Campo } from './campo/generador';
import { carro } from '../mundo3d/figuras';
import { pajaro } from '../mundo3d/vida';

/** El campamento, con sus `empalizadas` (los tramos de los campamentos del trazado). */
export function pintarBandidos(c: Campo, b: CampamentoDeBandidos, empalizadas: Tramo[]): THREE.Group {
  const grupo = new THREE.Group(), material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), p = new Piezas(), k = CIUDAD3D.metrosPorUl;
  const h = (x: number, y: number) => alturaDelCampo(c, x, y), t = new Taller(h);
  // en la guarida, una calavera de buey en los dos postes de la puerta por la que entra el camino
  const camino = b.escena.caminos[0]!.puntos.map((q) => b.en(q)), alCamino = (q: P) => Math.min(...camino.slice(1).map((z, i) => aSegmento(q, camino[i]!, z)));
  const puerta = b.escena.nombre === 'La guarida' ? sueltos(empalizadas).sort((u, v) => alCamino(u) - alCamino(v)).slice(0, 2) : undefined;
  empalizada(t, empalizadas, b.centro, puerta);
  muro(t, b.muros);
  corral(t, b.corral);
  for (const [que, x0, y0, largo, fondo, g] of b.escena.piezas) {
    const q = b.en([x0, y0]), giro = g + b.giro, cos = Math.cos(giro), sin = Math.sin(giro), y = h(q.x, q.y);
    const en = (u: number, v: number) => ({ x: q.x + u * cos - v * sin, z: q.y + u * sin + v * cos });
    if (que === 'tienda') tienda(t, q, largo, fondo, giro, Math.abs(x0 * 31 + y0));
    else if (que === 'granja') {
      // la casa de la vista de la aldea, en ul
      const casa = new Piezas(), ancho = largo / k + 0.4, alto = fondo / k + 0.4;
      montarEdificio(casa, { id: `${que}-${x0}`, tipo: 'vivienda', x: -ancho / 2, y: -alto / 2, ancho, alto, estado: 'activo', avance: null, mejora: false, danado: false, nivel: 1, estilo: 1, semilla: Math.abs(x0 * 31 + y0) });
      const o = new MallasDePiezas(casa.lista, material).grupo;
      o.scale.setScalar(k);
      o.rotation.y = -giro;
      o.position.set(q.x, y, q.y);
      grupo.add(o);
    } else if (que === 'carreta') {
      // el carro de caravana del mundo, de `largo` m con su buey
      const o = carro(true, 'buey'), z = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).z;
      o.scale.setScalar(largo / z);
      o.rotation.y = Math.PI / 2 - giro;
      o.position.set(q.x, y, q.y);
      grupo.add(o);
    } else if (que === 'hoguera') {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, s = en(Math.cos(a) * 0.8, Math.sin(a) * 0.8); p.caja(COLOR.piedraOscura, s.x, s.z, 0.4, 0.3, 0.25, a, y); }
      p.forma('cilindro', COLOR.carbon, q.x, q.y, 1.2, 1.2, 0.1, 0, y);
      p.forma('cono', COLOR.fuego, q.x, q.y, 0.7, 0.7, 1, 0, y + 0.1);
      for (const a of [0.4, 2.5, 4.4]) { const s = en(Math.cos(a) * 1.9, Math.sin(a) * 1.9); p.caja(COLOR.tronco, s.x, s.z, 1.6, 0.4, 0.4, a + Math.PI / 2, y); }
    } else {
      // el carro volcado, de lado: el suelo de tablas en pie, el lateral en tierra, una rueda debajo y otra arriba, y lo que llevaba, por el suelo
      const tabla = en(0, fondo / 2 - 0.15), lateral = en(0, -0.2), arriba = en(-0.4, fondo / 2 - 0.4);
      p.caja(COLOR.madera, tabla.x, tabla.z, largo * 0.8, 0.2, 1.5, giro, y);
      p.caja(COLOR.maderaOscura, lateral.x, lateral.z, largo * 0.8, fondo * 0.6, 0.15, giro, y);
      p.forma('cilindro', COLOR.madera, arriba.x, arriba.z, 1.3, 1.3, 0.15, 0, y + 1.5);
      p.forma('cilindro', COLOR.maderaOscura, arriba.x, arriba.z, 0.3, 0.3, 1.5, 0, y);
      const lanza = [en(largo * 0.4, fondo / 2 - 0.2), en(largo * 0.75, fondo / 2 + 0.6)] as const;
      p.viga(COLOR.madera, lanza[0].x, lanza[0].z, lanza[1].x, lanza[1].z, y, 0.15);
      for (let i = 0; i < 3; i++) { const s = en(-1.5 + i * 1.2, -fondo / 2 - 0.4 - (i % 2) * 0.5); sacos(p, s.x, s.z, y, giro + i); }
    }
  }
  // la barricada: troncos atravesados y estacas
  for (const [a, z] of b.escena.barricadas) {
    const A = b.en(a!), B = b.en(z!), y = h((A.x + B.x) / 2, (A.y + B.y) / 2), l = Math.hypot(B.x - A.x, B.y - A.y), giro = Math.atan2(B.y - A.y, B.x - A.x);
    for (const alto of [0.22, 0.64, 1.06]) p.forma('cilindro', COLOR.tronco, A.x, A.y, 0.45, 0.45, l, giro - Math.PI / 2, y + alto, Math.PI / 2);
    for (let t = 0.5; t < l; t += 1.2) p.forma('cilindro', COLOR.estaca, A.x + ((B.x - A.x) * t) / l, A.y + ((B.y - A.y) * t) / l, 0.15, 0.15, 1.8, 0, y, ((t / 1.2) % 2 < 1 ? 1 : -1) * 0.4);
  }
  // el botín: sacos y cestas
  b.escena.botin.forEach((q0, i) => {
    const q = b.en(q0), y = h(q.x, q.y);
    for (let j = 0; j < 4; j++) sacos(p, q.x + Math.cos(j * 1.7 + i) * 0.9, q.y + Math.sin(j * 1.7 + i) * 0.9, y, j);
    for (let j = 0; j < 2; j++) p.forma('cilindro', COLOR.zarzo, q.x + Math.cos(j * 3 + i) * 1.8, q.y + Math.sin(j * 3 + i) * 1.8, 0.7, 0.7, 0.55, 0, y);
  });
  grupo.add(new MallasDePiezas(p.lista, material).grupo, ...t.mallas());
  for (const q0 of b.escena.pajaros ?? []) { const q = b.en(q0); grupo.add(bandada(q, h(q.x, q.y))); }
  return grupo;
}

/** Diez pájaros claros dando vueltas a unos 20 m sobre `q`, por encima de los árboles: siempre, el cliente no sabe si los de debajo siguen escondidos. */
function bandada(q: { x: number; y: number }, suelo: number): THREE.InstancedMesh {
  const n = 10, m = new THREE.InstancedMesh(pajaro(), new THREE.MeshBasicMaterial({ color: 0xf4f0e4, side: THREE.DoubleSide }), n), o = new THREE.Object3D();
  m.frustumCulled = false;
  m.onBeforeRender = () => {
    const t = performance.now() / 1000;
    for (let i = 0; i < n; i++) {
      const a = t * 0.5 + i * 0.7, r = 9 + (i % 3) * 3;
      o.position.set(q.x + Math.cos(a) * r, suelo + 20 + (i % 4) + Math.sin(t + i) * 0.6, q.y + Math.sin(a) * r);
      o.rotation.set(0, -a, Math.sin(t * 9 + i) * 0.3);
      o.scale.setScalar(12);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return m;
}

/** Un saco de lona tumbado de cualquier manera. */
function sacos(p: Piezas, x: number, z: number, y: number, giro: number): void {
  p.forma('cilindro', COLOR.lona, x, z, 0.6, 0.55, 0.65, giro, y);
  p.forma('cupula', COLOR.lona, x, z, 0.55, 0.5, 0.18, giro, y + 0.65);
}

/** La hoguera de señales, en `grupo` (con su pie en el suelo): una pila de leña de unos 3 m, la llama y una columna de humo que se ve de lejos. */
export function hogueraDeSenales(grupo: THREE.Group): { llama: THREE.Object3D; humo: THREE.Mesh[] } {
  const p = new Piezas();
  p.forma('cono', COLOR.tronco, 0, 0, 3.4, 3.4, 3, 0, 0);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; p.caja(COLOR.tronco, Math.cos(a) * 1.9, Math.sin(a) * 1.9, 2.2, 0.4, 0.4, a + Math.PI / 2, 0); }
  grupo.add(new MallasDePiezas(p.lista, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })).grupo);
  const llama = new THREE.Group();
  for (const [color, r, alto] of [[0xff6a14, 1.5, 4.5], [0xffd23f, 0.8, 2.8]] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, alto, 7), new THREE.MeshBasicMaterial({ color }));
    m.position.y = 2 + alto / 2;
    llama.add(m);
  }
  llama.onBeforeRender = () => llama.scale.set(1, 0.85 + 0.15 * Math.sin(performance.now() / 90), 1);
  const material = new THREE.MeshBasicMaterial({ color: 0x8a8580, transparent: true, opacity: 0.35, depthWrite: false }), bola = new THREE.SphereGeometry(1, 8, 6);
  const humo = Array.from({ length: 10 }, (_, i) => {
    const s = new THREE.Mesh(bola, material);
    s.scale.setScalar(1.6 + i * 0.6);
    s.onBeforeRender = () => s.position.set(Math.sin(performance.now() / 3000 + i) * i * 0.4, 6 + i * 4.5, i * 0.8);
    return s;
  });
  grupo.add(llama, ...humo);
  return { llama, humo };
}
