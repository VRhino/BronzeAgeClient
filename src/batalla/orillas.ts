// Las orillas de la batalla: la arena o la tierra mojada junto al agua, a trozos de distinto ancho, con manchas de grava, y las piedras y los
// juncos que la acaban. Solo se ve: ni las alturas ni por dónde se pisa cambian.
import * as THREE from 'three';
import { distanciaATierra } from '../mundo3d/agua';
import { colorDeMata, GEO as GEO_MATAS, TIPOS_DE_MATA } from '../mundo3d/matas';
import { azar, manchas } from '../mundo3d/ruido';
import { alturaDelCampo, muestra, ZONA, zonaDelCampo, type Campo } from './campo/generador';

export const ORILLA = {
  /** Ancho medio (m) de la franja mojada; cada trozo, de 0,5 a 1,5 veces. */
  mojada: 7,
  /** Hasta dónde (m) de la orilla llegan las piedras y los juncos, por tierra y por el agua (donde cubre menos de `vadeable`). */
  piedras: 5,
  juncos: 4,
  vadeable: 0.6,
  /** Cada cuántos metros se mira si va algo. */
  paso: 1.5,
};

const ARENA_MOJADA = new THREE.Color(0x9c8c68), TIERRA_MOJADA = new THREE.Color(0x4f4532), GRAVA = new THREE.Color(0x8f8a7c);
const PIEDRA = TIPOS_DE_MATA.indexOf('piedra'), JUNCO = TIPOS_DE_MATA.indexOf('junco');
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Si (x, z) del campo es playa o agua del mar, donde no crecen juncos. */
export const juntoAlMar = (c: Campo, x: number, z: number): boolean =>
  zonaDelCampo(c, x, z) === ZONA.arena || muestra(c.recorte.mar, c.recorte.centro.x + x / c.escala, c.recorte.centro.y + z / c.escala) >= 0.5;

const distancias = new WeakMap<Campo, Float32Array>();
/** La distancia (m) de cada vértice de las alturas al agua más cercana: 0 en el agua. */
export function distanciaAlAgua(c: Campo): Float32Array {
  let d = distancias.get(c);
  if (!d) {
    const n = c.nAlturas;
    d = distanciaATierra(Uint8Array.from(c.lamina, (v) => (Number.isNaN(v) ? 1 : 0)), n, n).map((v) => v * c.pasoAlturas);
    distancias.set(c, d);
  }
  return d;
}

/** El ruido de un sitio del campo, en metros absolutos del mundo: el mismo sitio, el mismo ruido. */
const ruido = (c: Campo, x: number, z: number, m: number, semilla: number) => manchas(c.recorte.centro.x * c.escala + x, c.recorte.centro.y * c.escala + z, m, semilla);

/** Moja `color` (el del suelo seco en el vértice `k`, en x, z) si está junto al agua: arena mojada en la playa y tierra mojada en el resto,
 * en una franja que se ensancha y se estrecha, con manchas de grava. */
export function mojarOrilla(c: Campo, k: number, x: number, z: number, color: THREE.Color): void {
  const d = distanciaAlAgua(c)[k]!;
  if (d > ORILLA.mojada * 2) return;
  const ancho = ORILLA.mojada * (0.5 + ruido(c, x, z, 18, 31)), playa = zonaDelCampo(c, x, z) === ZONA.arena;
  color.lerp(playa ? ARENA_MOJADA : TIERRA_MOJADA, 0.8 * (1 - suave(0.5 * ancho, ancho, d)));
  const grava = suave(0.55, 0.7, ruido(c, x, z, 7, 37));
  if (grava > 0) color.lerp(GRAVA, 0.6 * grava * (1 - suave(ancho, 2 * ancho, d)));
}

/** Las piedras y los juncos de las orillas, a `tamanos` (por tipo de mata), sin nada donde `sinNada` (lo construido). Los juncos, solo en los ríos y los lagos (no en la
 * playa), a matas; las piedras, a manchas, algunas asomando del agua. */
export function piedrasYJuncos(c: Campo, material: THREE.Material, tamanos: readonly number[], sinNada: (x: number, z: number) => boolean): THREE.Group {
  const grupo = new THREE.Group(), d = distanciaAlAgua(c), n = c.nAlturas, medio = c.jugable / 2 + 40;
  const piezas: { t: number; x: number; z: number; r: number; esc: number }[] = [];
  for (let z = -medio; z < medio; z += ORILLA.paso) {
    for (let x = -medio; x < medio; x += ORILLA.paso) {
      const gi = Math.round((c.recorte.centro.x * c.escala + x) / ORILLA.paso), gj = Math.round((c.recorte.centro.y * c.escala + z) / ORILLA.paso);
      const px = x + (azar(gi, gj, 3) - 0.5) * ORILLA.paso, pz = z + (azar(gi, gj, 4) - 0.5) * ORILLA.paso;
      const i = Math.round((px + c.lado / 2) / c.pasoAlturas), j = Math.round((pz + c.lado / 2) / c.pasoAlturas);
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const k = j * n + i, lam = c.lamina[k]!, enAgua = !Number.isNaN(lam), cubre = enAgua ? lam - c.alturas[k]! : 0;
      if (cubre > ORILLA.vadeable || d[k]! > ORILLA.piedras || sinNada(px, pz)) continue;
      // en el agua, cuánto se aleja de la orilla (por lo que cubre); en tierra, su distancia
      const lejos = enAgua ? cubre / ORILLA.vadeable * ORILLA.juncos : d[k]!, r = azar(gi, gj, 5), u = azar(gi, gj, 6);
      const playa = juntoAlMar(c, px, pz);
      const mata = ruido(c, px, pz, 9, 41), pedregal = ruido(c, px, pz, 12, 43);
      if (!playa && lejos < ORILLA.juncos * (0.5 + mata) && u < 0.9 * suave(0.35, 0.55, mata)) piezas.push({ t: JUNCO, x: px, z: pz, r, esc: 0.9 + 0.7 * r });
      else if (u < (playa ? 0.06 : 0.25) * suave(0.4, 0.65, pedregal) + 0.04) piezas.push({ t: PIEDRA, x: px, z: pz, r, esc: (enAgua ? 1.6 : 1) * (0.8 + 2.5 * r * r) });
    }
  }
  const mt = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), tono = new THREE.Color();
  for (const t of [PIEDRA, JUNCO]) {
    const suyas = piezas.filter((a) => a.t === t);
    if (!suyas.length) continue;
    const malla = new THREE.InstancedMesh(GEO_MATAS[t]!, material, suyas.length);
    suyas.forEach((a, m) => {
      const esc = tamanos[t]! * a.esc;
      q.setFromEuler(eu.set(0, a.r * 6.28, 0));
      mt.compose(p.set(a.x, alturaDelCampo(c, a.x, a.z) - 0.05, a.z), q, s.set(esc, esc, esc));
      malla.setMatrixAt(m, mt);
      const w = { x: c.recorte.centro.x + a.x / c.escala, y: c.recorte.centro.y + a.z / c.escala };
      malla.setColorAt(m, colorDeMata(t, w.x, w.y, a.r, 0.5, tono));
    });
    grupo.add(malla);
  }
  return grupo;
}

