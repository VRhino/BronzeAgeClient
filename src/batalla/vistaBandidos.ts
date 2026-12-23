// Lo del campamento de bandidos de nivel 1 en la vista de la batalla (`campo/bandidos.ts`): las tiendas de la vista de la aldea (`ciudad3d`) y, por
// código y sencillos, la hoguera, el carro volcado, la barricada y el botín. Las rocas y los caminos ya van en el suelo del campo.
import * as THREE from 'three';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { montarEdificio } from '../ciudad3d/modelos';
import { MallasDePiezas, Piezas } from '../ciudad3d/piezas';
import type { CampamentoDeBandidos } from './campo/bandidos';
import { alturaDelCampo, type Campo } from './campo/generador';

export function pintarBandidos(c: Campo, b: CampamentoDeBandidos): THREE.Group {
  const grupo = new THREE.Group(), material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), p = new Piezas(), k = CIUDAD3D.metrosPorUl;
  const h = (x: number, y: number) => alturaDelCampo(c, x, y);
  for (const [que, x0, y0, largo, fondo, g] of b.escena.piezas) {
    const q = b.en([x0, y0]), giro = g + b.giro, cos = Math.cos(giro), sin = Math.sin(giro), y = h(q.x, q.y);
    const en = (u: number, v: number) => ({ x: q.x + u * cos - v * sin, z: q.y + u * sin + v * cos });
    if (que === 'tienda') {
      // la del campamento de la vista de la aldea, en ul
      const t = new Piezas(), ancho = largo / k + 0.4, alto = fondo / k + 0.4;
      montarEdificio(t, { id: `tienda-${x0}`, tipo: 'tienda', x: -ancho / 2, y: -alto / 2, ancho, alto, estado: 'activo', avance: null, mejora: false, danado: false, nivel: 1, estilo: 1, semilla: Math.abs(x0 * 31 + y0) });
      const o = new MallasDePiezas(t.lista, material).grupo;
      o.scale.setScalar(k);
      o.rotation.y = -giro;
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
  grupo.add(new MallasDePiezas(p.lista, material).grupo);
  return grupo;
}

/** Un saco de lona tumbado de cualquier manera. */
function sacos(p: Piezas, x: number, z: number, y: number, giro: number): void {
  p.forma('cilindro', COLOR.lona, x, z, 0.6, 0.55, 0.65, giro, y);
  p.forma('cupula', COLOR.lona, x, z, 0.55, 0.5, 0.18, giro, y + 0.65);
}
