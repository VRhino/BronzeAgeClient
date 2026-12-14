// Las figuras simples de las tropas iniciales en la batalla del navegador (Víctor, 2026-12-14: «proto simple», piezas de three.js y no los
// modelos de Conquest): la túnica del color de quién la lleva y lo que distingue a cada una. Granjeros, sombrero de paja y horca; leñadores,
// piel a los hombros y hacha; mineros, gorro, cinto ancho y pico; milicia, lanza larga sin escudo (y otra figura de rodillas para la fila de
// delante de su línea); honderos, cinta en la cabeza, zurrón y honda. Las medidas, en las del muñeco del mapa (0,136 de alto = 1,8 m).
// Cada pieza es un hijo de la figura, que `Tropel` pinta por instancias; las del arma giran en la mano (`ponerPostura`).
import * as THREE from 'three';

function caja(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z);
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
const MAT = { piel: lambert(0xc89a78), madera: lambert(0x8a6440), hierro: lambert(0x6f6f73), bronce: lambert(0xc08a3e), paja: lambert(0xd9c07a), cuero: lambert(0x5a3c22), pelaje: lambert(0x7a5a3a), lana: lambert(0x3a2e24), piedra: lambert(0x9a948a) };
const TUNICAS = new Map<number, THREE.MeshLambertMaterial>();
const tunica = (color: number) => {
  let m = TUNICAS.get(color);
  if (!m) TUNICAS.set(color, (m = lambert(color)));
  return m;
};

/** Dónde lleva el arma: la mano derecha, de pie y de rodillas. Las piezas del arma se hacen con la mano en el origen. */
const MANO = new THREE.Vector3(0.034, 0.06, 0.004), MANO_RODILLA = new THREE.Vector3(0.034, 0.05, 0.01);

const G = {
  cuerpo: caja(0.055, 0.1, 0.045, 0, 0.05, 0),
  cabeza: caja(0.036, 0.036, 0.036, 0, 0.118, 0),
  // de rodillas: la pierna doblada delante, el cuerpo más bajo
  pierna: caja(0.05, 0.026, 0.06, 0, 0.013, 0.012),
  cuerpoRodilla: caja(0.055, 0.062, 0.045, 0, 0.057, -0.006),
  cabezaRodilla: caja(0.036, 0.036, 0.036, 0, 0.106, -0.004),
  sombrero: new THREE.CylinderGeometry(0.006, 0.032, 0.016, 10).translate(0, 0.143, 0),
  piel: caja(0.06, 0.04, 0.05, 0, 0.082, -0.002),
  gorro: caja(0.04, 0.012, 0.04, 0, 0.142, 0),
  cinto: caja(0.06, 0.016, 0.05, 0, 0.042, 0),
  cinta: caja(0.039, 0.008, 0.039, 0, 0.126, 0),
  zurron: caja(0.012, 0.026, 0.024, -0.035, 0.042, 0.004),
  // las armas, desde la mano
  horcaMango: caja(0.006, 0.16, 0.006, 0, 0.035, 0),
  horcaPuas: caja(0.02, 0.022, 0.004, 0, 0.12, 0),
  hachaMango: caja(0.006, 0.15, 0.006, 0, 0.045, 0),
  hachaHoja: caja(0.004, 0.028, 0.026, 0, 0.105, 0.012),
  picoMango: caja(0.006, 0.15, 0.006, 0, 0.045, 0),
  picoCabeza: caja(0.006, 0.008, 0.06, 0, 0.115, 0),
  // la lanza de la milicia, de 2,5 m (0,19): la más larga, pero sin que el lancero parezca más grande que los demás
  lanzaAsta: caja(0.006, 0.19, 0.006, 0, 0.05, 0),
  lanzaPunta: new THREE.ConeGeometry(0.007, 0.024, 6).translate(0, 0.157, 0),
  hondaCuerda: caja(0.002, 0.05, 0.002, 0, -0.025, 0),
  hondaPiedra: caja(0.008, 0.008, 0.008, 0, -0.052, 0),
};

type Parte = [THREE.BufferGeometry, THREE.Material, 'pie' | 'rodilla' | 'arma' | 'armaRodilla' | 'cuerpo'];

/** Las piezas de cada tropa (sin el cuerpo y la cabeza, que llevan todas). Todas del mismo tamaño: sombreros y pieles poco más anchos
 * que la cabeza y el cuerpo, y las herramientas acaban a la misma altura, algo por encima de la cabeza; solo la lanza sube un poco más. */
const PIEZAS: Record<string, (color: THREE.Material) => Parte[]> = {
  granjeros: () => [[G.sombrero, MAT.paja, 'cuerpo'], [G.horcaMango, MAT.madera, 'arma'], [G.horcaPuas, MAT.hierro, 'arma']],
  lenadores: () => [[G.piel, MAT.pelaje, 'cuerpo'], [G.hachaMango, MAT.madera, 'arma'], [G.hachaHoja, MAT.hierro, 'arma']],
  mineros: () => [[G.gorro, MAT.lana, 'cuerpo'], [G.cinto, MAT.cuero, 'cuerpo'], [G.picoMango, MAT.madera, 'arma'], [G.picoCabeza, MAT.hierro, 'arma']],
  milicia_lanceros: (t) => [
    [G.pierna, t, 'rodilla'], [G.cuerpoRodilla, t, 'rodilla'], [G.cabezaRodilla, MAT.piel, 'rodilla'],
    [G.lanzaAsta, MAT.madera, 'arma'], [G.lanzaPunta, MAT.bronce, 'arma'], [G.lanzaAsta, MAT.madera, 'armaRodilla'], [G.lanzaPunta, MAT.bronce, 'armaRodilla'],
  ],
  honderos: (t) => [[G.cinta, t, 'cuerpo'], [G.zurron, MAT.cuero, 'cuerpo'], [G.hondaCuerda, MAT.cuero, 'arma'], [G.hondaPiedra, MAT.piedra, 'arma']],
};

/** La figura de la tropa `tropaId` con la túnica `color`; `null` si no es una de las iniciales (va el muñeco de siempre). */
export function figuraDeTropa(tropaId: string, color: number): THREE.Group | null {
  const piezas = PIEZAS[tropaId];
  if (!piezas) return null;
  const t = tunica(color), g = new THREE.Group();
  const partes: Parte[] = [[G.cuerpo, t, 'pie'], [G.cabeza, MAT.piel, 'pie'], ...piezas(t)];
  for (const [geo, mat, papel] of partes) {
    const m = new THREE.Mesh(geo, mat);
    m.name = papel;
    if (papel === 'arma') m.position.copy(MANO);
    if (papel === 'armaRodilla') m.position.copy(MANO_RODILLA);
    // las de rodillas, apagadas hasta que se arrodilla
    m.visible = papel !== 'rodilla' && papel !== 'armaRodilla';
    m.updateMatrix();
    g.add(m);
  }
  ponerPostura(g, tropaId, false, 0);
  return g;
}

/** El tamaño de cada figura frente a la milicia (Víctor, 2026-12-14: la milicia tiene el tamaño bueno; las levas, con sombrero, piel o
 * gorro y juntas, se veían más grandes). */
export const escalaDeTropa = (tropaId: string): number => (tropaId === 'granjeros' || tropaId === 'lenadores' || tropaId === 'mineros' ? 0.85 : 1);

/** Cómo lleva el arma cada tropa: inclinada hacia delante (rad, sobre el eje x) en reposo y cuánto se mueve al golpear. */
const ARMA: Record<string, { reposo: number; golpe: number }> = {
  granjeros: { reposo: 0.35, golpe: 0.9 },
  lenadores: { reposo: 0.2, golpe: 1.6 },
  mineros: { reposo: 0.2, golpe: 1.6 },
  milicia_lanceros: { reposo: 0.15, golpe: 0.5 },
  honderos: { reposo: 0, golpe: 0 },
};

/** La mano del hondero al voltear la honda: por encima de la cabeza. */
const MANO_VOLTEO = new THREE.Vector3(0.034, 0.15, 0.004);

/** De pie o de rodillas (la milicia), y el golpe: `golpe` de 0 a 1 (0, quieto con el arma en su sitio). La lanza de pie, al luchar, baja
 * hacia delante; la de rodillas va casi tendida al frente. `volteo`: el hondero que dispara, la honda girando sobre la cabeza en ese ángulo
 * (rad); `null`, colgando. Pone al día las matrices de las piezas que cambian. */
export function ponerPostura(g: THREE.Group, tropaId: string, rodilla: boolean, golpe: number, volteo: number | null = null): void {
  const a = ARMA[tropaId] ?? { reposo: 0, golpe: 0 };
  for (const o of g.children) {
    if (o.name === 'pie') o.visible = !rodilla;
    else if (o.name === 'rodilla') o.visible = rodilla;
    else if (o.name === 'arma') {
      o.visible = !rodilla;
      if (volteo !== null) {
        // la cuerda casi tendida, dando vueltas alrededor de la vertical de la mano alzada
        o.position.copy(MANO_VOLTEO);
        o.rotation.set(Math.PI / 2 + 0.25, volteo, 0, 'YXZ');
        o.updateMatrix();
        continue;
      }
      o.position.copy(MANO);
      o.rotation.set(0, 0, 0, 'XYZ');
      // la lanza de pie, luchando, se baja al frente; las herramientas, un golpe de arriba abajo
      o.rotation.x = tropaId === 'milicia_lanceros' ? a.reposo + (golpe > 0 ? 0.9 + a.golpe * golpe : 0) : a.reposo + a.golpe * golpe;
      o.updateMatrix();
    } else if (o.name === 'armaRodilla') {
      o.visible = rodilla;
      o.rotation.x = 1.35 + 0.15 * golpe;
      o.updateMatrix();
    }
  }
}
