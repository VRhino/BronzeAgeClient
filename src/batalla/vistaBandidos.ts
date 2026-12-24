// Lo de un campamento de bandidos con escena en la vista de la batalla (`campo/bandidos.ts`): las casas de la vista de la aldea (`ciudad3d`), los
// decorados de `decorados.ts` (empalizadas, muros, corral, rocas, tiendas, carros, hogueras, barricadas y botín) y los pájaros. Los caminos ya van
// en el suelo del campo.
import * as THREE from 'three';
import { CIUDAD3D, COLOR } from '../ciudad3d/config';
import { montarEdificio } from '../ciudad3d/modelos';
import { MallasDePiezas, Piezas } from '../ciudad3d/piezas';
import type { CampamentoDeBandidos } from './campo/bandidos';
import { aSegmento, barricada, botin, carroEn, corral, empalizada, hoguera, muro, roca, sueltos, Taller, tienda, type P, type Tramo } from './decorados';
import { alturaDelCampo, type Campo } from './campo/generador';
import { manchas } from '../mundo3d/ruido';
import { pajaro } from '../mundo3d/vida';

/** El campamento, con sus `empalizadas` (los tramos de los campamentos del trazado); en `suelo`, la tierra pisada. */
export function pintarBandidos(c: Campo, b: CampamentoDeBandidos, empalizadas: Tramo[], suelo: THREE.Mesh): THREE.Group {
  const grupo = new THREE.Group(), material = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), k = CIUDAD3D.metrosPorUl;
  const h = (x: number, y: number) => alturaDelCampo(c, x, y), t = new Taller(h);
  // en la guarida, una calavera de buey en los dos postes de la puerta por la que entra el camino
  const camino = b.escena.caminos[0]!.puntos.map((q) => b.en(q)), alCamino = (q: P) => Math.min(...camino.slice(1).map((z, i) => aSegmento(q, camino[i]!, z)));
  const puerta = b.escena.nombre === 'La guarida' ? sueltos(empalizadas).sort((u, v) => alCamino(u) - alCamino(v)).slice(0, 2) : undefined;
  empalizada(t, empalizadas, b.centro, puerta);
  muro(t, b.muros);
  corral(t, b.corral);
  b.rocas.forEach((r) => roca(t, r));
  pisado(c, b, suelo);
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
    else carroEn(t, q, giro, Math.min(largo / 4.4, fondo / 2.4), true);
  }
  for (const [a, z] of b.escena.barricadas) barricada(t, b.en(a!), b.en(z!));
  b.escena.botin.forEach((q, i) => botin(t, b.en(q), i));
  grupo.add(...t.mallas());
  for (const q0 of b.escena.pajaros ?? []) { const q = b.en(q0); grupo.add(bandada(q, h(q.x, q.y))); }
  return grupo;
}

/** La tierra pisada, solo en el color del suelo: bajo las piezas, las banderas, las hogueras y el corral, y en sendas de cada una a la más
 * cercana, de bordes desiguales. */
function pisado(c: Campo, b: CampamentoDeBandidos, suelo: THREE.Mesh): void {
  const E = b.escena, sitios: [P, number][] = [
    ...E.piezas.filter((q) => q[0] !== 'granja').map((q): [P, number] => [b.en([q[1], q[2]]), Math.max(q[3], q[4]) / 2 + 3]),
    ...[E.bandera, ...(E.banderas ?? []).map((q) => [q[1], q[2]]), ...(E.hogueras ?? []).map((q) => q.en), ...E.botin].filter((q) => q).map((q): [P, number] => [b.en(q as [number, number]), 5]),
  ];
  if (E.corral) sitios.push([b.en([E.corral[0]!, E.corral[1]!]), E.corral[2]! + 1]);
  if (!sitios.length) return;
  const sendas = sitios.map(([q]) => sitios.map(([z]) => z).filter((z) => z !== q).sort((u, v) => Math.hypot(u.x - q.x, u.y - q.y) - Math.hypot(v.x - q.x, v.y - q.y))[0]).map((z, i) => [sitios[i]![0], z] as const).filter(([q, z]) => z && Math.hypot(z.x - q.x, z.y - q.y) < 40);
  const tierra = new THREE.Color().setHex(COLOR.tierra, THREE.SRGBColorSpace), attr = suelo.geometry.getAttribute('color') as THREE.BufferAttribute, col = attr.array as Float32Array;
  const n = c.nAlturas, p = c.pasoAlturas, x0 = Math.min(...sitios.map(([q, r]) => q.x - r)) - 4, x1 = Math.max(...sitios.map(([q, r]) => q.x + r)) + 4, y0 = Math.min(...sitios.map(([q, r]) => q.y - r)) - 4, y1 = Math.max(...sitios.map(([q, r]) => q.y + r)) + 4;
  for (let j = Math.max(0, Math.floor((y0 + c.lado / 2) / p)); j < Math.min(n, Math.ceil((y1 + c.lado / 2) / p)); j++) for (let i = Math.max(0, Math.floor((x0 + c.lado / 2) / p)); i < Math.min(n, Math.ceil((x1 + c.lado / 2) / p)); i++) {
    const q = { x: -c.lado / 2 + i * p, y: -c.lado / 2 + j * p }, borde = 0.7 + 0.6 * manchas(q.x, q.y, 5, 71);
    let f = 0;
    for (const [z, r] of sitios) f = Math.max(f, 1 - Math.hypot(q.x - z.x, q.y - z.y) / (r * borde));
    for (const [a, z] of sendas) f = Math.max(f, 1 - aSegmento(q, a, z!) / (2.2 * borde));
    if (f <= 0) continue;
    const k = (j * n + i) * 3, m = Math.min(0.85, f * 2);
    for (let e = 0; e < 3; e++) col[k + e] = col[k + e]! * (1 - m) + (e ? (e === 1 ? tierra.g : tierra.b) : tierra.r) * m;
  }
  attr.needsUpdate = true;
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
