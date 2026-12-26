// Las figuras de las tropas en la batalla del navegador: las de dibujo (`figurasDibujo.ts`), con la túnica del color de quién la lleva.
// Las medidas, en las del muñeco del mapa (0,136 de alto = 1,8 m). Cada pieza es un hijo de la figura, que `Tropel` pinta por instancias.
import * as THREE from 'three';
import { ZANCADA } from './soldados';
import { hombroJinete } from './figurasComun';
import { DIBUJO, figuraDibujo, posturaDibujo, verDeLejos } from './figurasDibujo';

/** La figura de la tropa `tropaId` con la túnica `color`; `null` si no tiene (va el muñeco de siempre). `marcha`: la del mapa del mundo (`figuraDibujo`). */
export function figuraDeTropa(tropaId: string, color: number, marcha = false): THREE.Group | null {
  if (!DIBUJO[tropaId]) return null;
  const g = figuraDibujo(tropaId, color, marcha);
  ponerPostura(g, tropaId, false, 0);
  return g;
}

/** Las jabalinas de un hombre de las de jabalinas como habilidad: las que le quedan (con la de la mano) y si tiene una en la mano (no vuela la suya). */
export interface Jabalinas { quedan: number; enMano: boolean }
/** El tamaño de cada figura frente a la milicia (Víctor, 2026-12-14: la milicia tiene el tamaño bueno; las levas, con sombrero, piel o
 * gorro y juntas, se veían más grandes). */
export const escalaDeTropa = (tropaId: string): number => (tropaId === 'granjeros' || tropaId === 'lenadores' || tropaId === 'mineros' ? 0.85 : 1);

/** El muro de escudos formado (Víctor, 2026-12-21): la 1.ª fila adelanta el escudo (`adelanta`) y lo corre hacia el vecino de la izquierda
 * (`abre`), solapándolo; las de detrás lo suben (`sube`) y lo pegan a la espalda del de delante (`pega`); y las de lanza de las 2 primeras
 * filas la tienden al frente por encima de los escudos (`lanza`, rad; la mano, `alto` más arriba). */
const MURO = { adelanta: 0.012, abre: 0.008, sube: 0.02, pega: 0.008, lanza: 1.35, alto: 0.012, empujon: 0.03 };

/** De pie o de rodillas (la milicia), y el golpe: `golpe` de 0 a 1 (0, quieto con el arma en su sitio). La lanza de pie, al luchar, baja
 * hacia delante; la de rodillas va casi tendida al frente. `volteo`: el hondero que dispara, la honda girando sobre la cabeza en ese ángulo
 * (rad), o el de jabalina que la blande; `null`, colgando. `erizo`: la fila del falangita si la falange está formada (quieta o
 * luchando), para tender o alzar la sarisa; `null`, la lleva derecha. `cuadro`: la falange está en cuadro, y la tienden sus 4 primeras filas, escalonada, y las de detrás la alzan en abanico. `muro`: la fila del hombre si su escuadra está formada en muro de escudos (quieta o luchando); `null`, como siempre; `empujon`, de 1 a 0, el escudo de la 1.ª fila adelantado de golpe (¡Empujad!). `paso`: la fase y la velocidad del soldado, para el aire de un caballo y las piernas. `lejos`: las de dibujo, en su pieza entera y quieta. Pone al día las matrices de las piezas que cambian. */
export function ponerPostura(g: THREE.Group, tropaId: string, rodilla: boolean, golpe: number, volteo: number | null = null, paso: { fase: number; velocidad: number } = { fase: 0, velocidad: 0 }, jabalinas: Jabalinas | null = null, erizo: number | null = null, cuadro = false, muro: number | null = null, empujon = 0, lejos = false): void {
  if (!DIBUJO[tropaId] || verDeLejos(g, lejos)) return;
  if (DIBUJO[tropaId] !== 'pie') ponerPosturaMontada(g, golpe, paso.fase, paso.velocidad, DIBUJO[tropaId] === 'montada');
  posturaDibujo(g, tropaId, { rodilla, golpe, volteo, paso, jabalinas, erizo, cuadro, muro, empujon }, MURO);
}

// ---- El caballo ----

/** De metros a las medidas de la figura (0,136 = 1,8 m): el caballo se dibuja en metros para que mida lo que el servidor le da. */
export const M = 0.136 / 1.8;
/** El cuerpo del caballo: 1,6 m de largo, el diámetro del radio de un montado en el servidor (`RADIO_MONTADO` 0,8 m, hombres.ts). */
export const LARGO_CABALLO_M = 1.6;
export const LOMO = 1.15 * M; // la altura del lomo, donde se sienta el jinete
export const PATA = 0.7 * M; // el largo de cada pata, de la cadera al suelo
/** Las caderas de las cuatro patas (delantera izquierda, delantera derecha, trasera izquierda, trasera derecha). */
export const CADERAS = [[-0.17, 0.62], [0.17, 0.62], [-0.17, -0.62], [0.17, -0.62]].map(([x, z]) => new THREE.Vector3(x! * M, PATA, z! * M));
export const REPOSO_ARMA = 0.9;
const GOLPE_ARMA = 0.6;

/** Las que van lisas, sin el vaivén de andar de los soldados (`Soldado.alto` y `.balanceo`, que suben, bajan y mecen la figura entera): el carro. */
export const vaLiso = (tropaId: string) => DIBUJO[tropaId] === 'carro';

const TROTE_MIN = 0.3, GALOPE_MIN = 5;
export const aireDe = (velocidad: number): 'quieto' | 'trote' | 'galope' => (velocidad < TROTE_MIN ? 'quieto' : velocidad < GALOPE_MIN ? 'trote' : 'galope');

/** Cada aire: metros por ciclo de las patas, cuánto giran (rad) y lo que sube el lomo (m). Al galope, las patas de cada par juntas y el salto
 * más largo; al trote, en diagonal y el paso más corto. */
const AIRE = { trote: { ciclo: 3, giro: 0.5, bote: 0.06 }, galope: { ciclo: 5, giro: 0.9, bote: 0.18 } };

/** El cabeceo de un montado (rad, Víctor, 2026-12-20: «como un galopar, hacia enfrente y hacia atrás», en vez del vaivén de lado de la
 * infantería): acompasado con sus patas (`fase` de ZANCADA), suave al trote y más amplio al galope; quieto, nada. */
const CABECEO = { trote: 0.04, galope: 0.1 };
export function cabeceoDe(fase: number, velocidad: number): number {
  const aire = aireDe(velocidad);
  return aire === 'quieto' ? 0 : Math.sin((fase * ZANCADA) / AIRE[aire].ciclo) * CABECEO[aire];
}
/** Las montadas (no el carro, que va liso), que cabecean en vez de mecerse de lado. */
export const cabecea = (tropaId: string) => DIBUJO[tropaId] === 'montada';

/** Pone la postura de un caballo con su jinete: `fase` de ZANCADA (la del soldado) y `velocidad` mueven las patas y el lomo; `golpe` baja la
 * lanza, que gira desde el hombro del jinete. */
function ponerPosturaMontada(g: THREE.Group, golpe: number, fase: number, velocidad: number, bota: boolean): void {
  const mano = hombroJinete();
  const aire = aireDe(velocidad), a = aire === 'quieto' ? null : AIRE[aire], f = a ? (fase * ZANCADA) / a.ciclo : 0;
  const bote = a && bota ? Math.abs(Math.sin(f)) * a.bote * M : 0;
  for (const o of g.children) {
    if (o.name === 'monta') o.position.y = bote;
    else if (o.name === 'arma') {
      o.position.copy(mano).y += bote;
      o.rotation.x = REPOSO_ARMA + GOLPE_ARMA * golpe;
    } else if (o.name.startsWith('pata')) {
      const i = Number(o.name.slice(4));
      // trote: la delantera izquierda con la trasera derecha; galope: delanteras juntas y traseras juntas, algo desfasadas
      const desfase = aire === 'galope' ? (i < 2 ? 0 : 2.5) : i === 0 || i === 3 ? 0 : Math.PI;
      o.rotation.x = a ? Math.sin(f + desfase) * a.giro : 0;
      o.position.y = PATA + bote; // la cadera sube con el lomo (x y z, los de cada caballo, se quedan)
    } else continue;
    o.updateMatrix();
  }
}
