// Lo de un campamento de bandidos con escena en la vista de la batalla (`campo/bandidos.ts`): las tiendas y las casas de la vista de la aldea (`ciudad3d`),
// la carreta de las caravanas del mundo y, por código y sencillos, la hoguera, el carro volcado, la barricada, el botín y los pájaros. Las rocas y
// los caminos ya van en el suelo del campo.
import * as THREE from 'three';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { montarEdificio } from '../ciudad3d/modelos';
import { MallasDePiezas, Piezas } from '../ciudad3d/piezas';
import type { CampamentoDeBandidos } from './campo/bandidos';
import { aSegmento, carroEn, corral, hoguera, roca, empalizada, muro, sueltos, Taller, tienda, type P, type Tramo } from './decorados';
import { alturaDelCampo, type Campo } from './campo/generador';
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
  b.rocas.forEach((r) => roca(t, r));
  // la tercera tienda, el único cobertizo; las demás, a dos aguas y redondas por turnos
  let tiendas = 0;
  for (const [que, x0, y0, largo, fondo, g] of b.escena.piezas) {
    const q = b.en([x0, y0]), giro = g + b.giro, y = h(q.x, q.y);
    if (que === 'tienda') tienda(t, q, largo, fondo, giro, tiendas === 2 ? 2 : tiendas % 2, Math.abs(x0 * 31 + y0)), tiendas++;
    else if (que === 'granja') {
      // la casa de la vista de la aldea, en ul
      const casa = new Piezas(), ancho = largo / k + 0.4, alto = fondo / k + 0.4;
      montarEdificio(casa, { id: `${que}-${x0}`, tipo: 'vivienda', x: -ancho / 2, y: -alto / 2, ancho, alto, estado: 'activo', avance: null, mejora: false, danado: false, nivel: 1, estilo: 1, semilla: Math.abs(x0 * 31 + y0) });
      const o = new MallasDePiezas(casa.lista, material).grupo;
      o.scale.setScalar(k);
      o.rotation.y = -giro;
      o.position.set(q.x, y, q.y);
      grupo.add(o);
    } else if (que === 'carreta') carroEn(t, q, giro, largo / 7.2, false);
    else if (que === 'hoguera') hoguera(t, q);
    else carroEn(t, q, giro, largo / 4.4, true);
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
