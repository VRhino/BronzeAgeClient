// La infantería de choque de dibujo: cada tropa, con las piezas comunes.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  aspis, bola, BR, BRO, brazo, brazoI, CAPA, capa, cara, caja, cimera, conico, corintio, CU, CUO, disco, ESCUDO, espada, HI, HOMBRO_D, hombreras, LI, lanzas, ojos, perfil, pintar, piernas, RO, TORO, tronco, tubo,
  type Pieza, type Tropa, type V,
} from './figurasComun';

const espadachinesBronce = (t: number, n: number): Pieza[] => {
  const dir: V = [-0.15, 1, 0.1];
  return [
    {
      nombre: 'cuerpo', pivote: [0, 0, 0],
      con: [tronco(perfil(t, CU, t), n), ...cara(n), ...conico(n), tubo([9, 27, -3], [12, 12, -7], 1.8, 1.5, CUO, n)],
      sin: [...ojos(), caja(2.4, 34, 15.5, [0, 35.5, 0], CUO, 0, 0.69)],
    },
    { nombre: 'brazoD', pivote: HOMBRO_D, con: [...brazo(HOMBRO_D, [-16, 40, 4], [-15, 50, 8], t, CU, n), ...espada([-15, 50, 8], dir, BR, n)] },
    brazoI(t, [disco(ESCUDO, 14, 2, BRO, Math.round(1.5 * n)), disco(ESCUDO, 12.5, 2.2, BR, Math.round(1.5 * n)), bola([12, 31, 11.4], 3, BR, n)], n, [disco(ESCUDO, 8, 2.4, BRO, Math.round(1.5 * n)), disco(ESCUDO, 6.5, 2.5, BR, Math.round(1.5 * n))]),
    ...piernas(CU, n),
  ];
};

const hoplitas = (t: number, n: number): Pieza[] => {
  const yelmo = corintio(n);
  const toro = [mergeVertices(pintar(new THREE.ExtrudeGeometry(TORO, { depth: 0.6, bevelEnabled: false, curveSegments: 3 }).scale(1.05, 1.05, 1).translate(12, 32, 11.4), LI))];
  return [
    { nombre: 'cuerpo', pivote: [0, 0, 0], con: [tronco(perfil(t, t, LI, LI), n), ...yelmo.con, cimera([0, 59, -1], 16, 5.5, RO, n, false, 1.25 * Math.PI), ...hombreras(t)], sin: yelmo.sin },
    ...lanzas(t, BR, 11, n), brazoI(t, aspis(t, n), n, toro), ...piernas(BR, n),
  ];
};

const espartiatas = (t: number, n: number): Pieza[] => {
  const yelmo = corintio(n);
  const lambda = [-1, 1].map((s) => caja(2.4, 18, 1.4, [12 + s * 3, 31, 11.6], RO, 0, s * 0.33));
  return [
    { nombre: 'cuerpo', pivote: [0, 0, 0], con: [tronco(perfil(t, BR, BR), n), ...yelmo.con, cimera([0, 58, -0.5], 18, 5.5, RO, n, true), capa(35, 46, 10.1, 9.5, CAPA, n), capa(24, 35, 10.8, 10.1, t, n)], sin: yelmo.sin },
    ...lanzas(t, HI, 13, n), brazoI(t, aspis(LI, n, t), n, lambda), ...piernas(BR, n),
  ];
};

export const INFANTERIA: Record<string, Tropa> = {
  espadachines_bronce: { tipo: 'pie', piezas: espadachinesBronce },
  hoplitas_ciudadanos: { tipo: 'pie', piezas: hoplitas, lanza: true },
  espartiatas: { tipo: 'pie', piezas: espartiatas, lanza: true },
};
