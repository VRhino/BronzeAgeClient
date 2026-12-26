// Las figuras de batalla de los dibujos de la interfaz: cada pieza que se mueve, una geometría con su contorno; otra entera para de lejos.
// Las piezas, en `figurasComun.ts`; las tropas, por familias.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { K, unir, type Pieza, type Postura, type Tropa } from './figurasComun';
import { HEROES } from './figurasHeroes';
import { INFANTERIA } from './figurasInfanteria';
import { MONTADAS } from './figurasMontadas';
import { TIRADORES } from './figurasTiradores';
import { REPOSO_ARMA } from './figurasTropa';

const TROPAS = { ...INFANTERIA, ...TIRADORES, ...MONTADAS, ...HEROES };
export const DIBUJO: Record<string, Tropa['tipo']> = Object.fromEntries(Object.entries(TROPAS).map(([id, t]) => [id, t.tipo]));

const CONTORNO = { cerca: 1.1, lejos: 1.8 };
const LADOS = { cerca: 8, lejos: 4 };
const MATERIAL = new THREE.MeshLambertMaterial({ vertexColors: true });

interface Suelta { nombre: string; geo: THREE.BufferGeometry; pivote: THREE.Vector3 }
interface Hecha { piezas: Suelta[]; lejos: THREE.BufferGeometry }
const HECHAS = new Map<string, Hecha>();
/** Las piezas de la de lejos, sueltas, para que ande en el mapa del mundo. */
const DE_MARCHA = new Map<string, Suelta[]>();

function hacer(id: string, color: number, n: number): Pieza[] {
  const tropa = TROPAS[id]!, ps = tropa.piezas(color, n);
  if (tropa.tipo === 'pie') for (const p of ps) for (const g of [...p.con, ...(p.sin ?? [])]) g.scale(K, K, K);
  if (tropa.tipo === 'pie') for (const p of ps) p.pivote = [p.pivote[0] * K, p.pivote[1] * K, p.pivote[2] * K];
  for (const p of ps) for (const g of [...p.con, ...(p.sin ?? [])]) g.translate(-p.pivote[0], -p.pivote[1], -p.pivote[2]);
  return ps;
}

const sueltas = (id: string, color: number, que: 'cerca' | 'lejos'): Suelta[] => hacer(id, color, LADOS[que]).filter((p) => que === 'cerca' || p.lejos !== false).map((p) => {
  const geo = unir(p.con, p.sin ?? [], CONTORNO[que] * K);
  if (p.nombre === 'arma' && TROPAS[id]!.tipo === 'montada') geo.rotateX(-REPOSO_ARMA);
  return { nombre: p.nombre, geo, pivote: new THREE.Vector3(...p.pivote) };
});

function hecha(id: string, color: number): Hecha {
  const clave = `${id}|${color}`;
  let h = HECHAS.get(clave);
  if (h) return h;
  const piezas = sueltas(id, color, 'cerca');
  const lejos = mergeGeometries(hacer(id, color, LADOS.lejos).filter((p) => p.lejos !== false).map((p) => unir(p.con, p.sin ?? [], CONTORNO.lejos * K).translate(...p.pivote)))!;
  HECHAS.set(clave, (h = { piezas, lejos }));
  return h;
}

/** Las piezas de la figura, cada una en su pivote, y la de lejos; `marcha`, las piezas también con el detalle de lejos. */
export function figuraDibujo(id: string, color: number, marcha = false): THREE.Group {
  const h = hecha(id, color), clave = `${id}|${color}`, g = new THREE.Group();
  if (marcha && !DE_MARCHA.has(clave)) DE_MARCHA.set(clave, sueltas(id, color, 'lejos'));
  for (const p of [...(marcha ? DE_MARCHA.get(clave)! : h.piezas), { nombre: 'lejos', geo: h.lejos, pivote: new THREE.Vector3() }]) {
    const m = new THREE.Mesh(p.geo, MATERIAL);
    m.name = p.nombre;
    m.position.copy(p.pivote);
    m.userData.pivote = p.pivote;
    m.updateMatrix();
    g.add(m);
  }
  return g;
}

export function verDeLejos(g: THREE.Group, lejos: boolean): boolean {
  for (const o of g.children) o.visible = (o.name === 'lejos') === lejos;
  return lejos;
}

/** El giro del muslo al andar (rad), y el del tajo; lo que adelanta la lanza en la estocada. */
const PASO = 0.45;
const TAJO = 1.7, ESTOCADA = 7 * K;

/** La postura de una de dibujo (la montada ya trae la de su caballo): a pie, `golpe` de 0 a 1; en el muro, `muro` es su fila y `empujon`
 * va de 1 a 0. Luego, lo suyo de cada tropa. */
export function posturaDibujo(g: THREE.Group, id: string, p: Postura, escudo: { adelanta: number; abre: number; sube: number; pega: number; empujon: number }): void {
  const tropa = TROPAS[id]!;
  if (tropa.tipo === 'pie') {
    const { golpe, paso, muro, empujon } = p, lanza = !!tropa.lanza, enAlto = lanza && (golpe > 0 || (muro !== null && muro < 2));
    const a = Math.sin(paso.fase) * PASO * Math.min(1, paso.velocidad / 0.6);
    for (const o of g.children) {
      const pivote = o.userData.pivote as THREE.Vector3;
      if (o.name === 'piernaD') o.rotation.x = a;
      else if (o.name === 'piernaI') o.rotation.x = -a;
      else if (o.name === 'brazoD') {
        o.visible = !enAlto;
        o.rotation.x = lanza ? -0.15 * a : TAJO * golpe;
      } else if (o.name === 'brazoDLucha') {
        o.visible = enAlto;
        o.position.set(pivote.x, pivote.y, pivote.z + ESTOCADA * golpe);
      } else if (o.name === 'brazoI') {
        o.position.set(pivote.x + (muro === 0 ? escudo.abre : 0), pivote.y + (muro !== null && muro > 0 ? escudo.sube : 0), pivote.z + (muro === 0 ? escudo.adelanta + escudo.empujon * empujon : muro !== null ? escudo.pega : 0));
      } else continue;
      o.updateMatrix();
    }
  }
  tropa.postura?.(g, p);
}
