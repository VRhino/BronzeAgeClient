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
  /** Ni un junco a menos de esto (m) del mar, ni en el agua a más de `juncosAgua` de tierra. */
  playa: 25,
  juncosAgua: 2.5,
  /** Cada cuántos metros se mira si va algo. */
  paso: 1.5,
};

const ARENA_MOJADA = new THREE.Color(0x9c8c68), TIERRA_MOJADA = new THREE.Color(0x4f4532), GRAVA = new THREE.Color(0x8f8a7c);
const PIEDRA = TIPOS_DE_MATA.indexOf('piedra'), JUNCO = TIPOS_DE_MATA.indexOf('junco');
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const distancias = new WeakMap<Campo, { alAgua: Float32Array; aTierra: Float32Array; alMar: Float32Array }>();
/** Por vértice de las alturas (m): al agua más cercana (0 en el agua), a tierra (0 en tierra) y al mar. El mar es el agua unida a la que el
 * recorte marca de mar: la marca va por celdas de decenas de metros, así que solo siembra, y la orilla la da la lámina. */
export function distanciasDe(c: Campo): { alAgua: Float32Array; aTierra: Float32Array; alMar: Float32Array } {
  let d = distancias.get(c);
  if (!d) {
    const n = c.nAlturas, agua = Uint8Array.from(c.lamina, (v) => (Number.isNaN(v) ? 0 : 1)), mar = new Uint8Array(n * n), pila: number[] = [];
    const marca = (k: number) => {
      const i = k % n, j = (k - i) / n;
      return muestra(c.recorte.mar, c.recorte.centro.x + (-c.lado / 2 + i * c.pasoAlturas) / c.escala, c.recorte.centro.y + (-c.lado / 2 + j * c.pasoAlturas) / c.escala);
    };
    for (let k = 0; k < n * n; k++) if (agua[k] && marca(k) >= 0.5) { mar[k] = 1; pila.push(k); }
    // por el agua que el recorte da algo de mar: sin subir por la boca de un río
    while (pila.length) {
      const k = pila.pop()!, i = k % n;
      for (const v of [i > 0 ? k - 1 : -1, i + 1 < n ? k + 1 : -1, k - n, k + n]) if (v >= 0 && v < n * n && agua[v] && !mar[v] && marca(v) >= 0.2) { mar[v] = 1; pila.push(v); }
    }
    const m = (a: Float32Array) => a.map((v) => v * c.pasoAlturas);
    d = { alAgua: m(distanciaATierra(agua.map((v) => 1 - v), n, n)), aTierra: m(distanciaATierra(agua, n, n)), alMar: m(distanciaATierra(mar.map((v) => 1 - v), n, n)) };
    distancias.set(c, d);
  }
  return d;
}

/** La distancia (m) de cada vértice de las alturas al agua más cercana: 0 en el agua. */
export const distanciaAlAgua = (c: Campo): Float32Array => distanciasDe(c).alAgua;

const verticeDe = (c: Campo, x: number, z: number) => {
  const n = c.nAlturas, a = (v: number) => Math.min(n - 1, Math.max(0, Math.round((v + c.lado / 2) / c.pasoAlturas)));
  return a(z) * n + a(x);
};

/** Si en (x, z) del campo no va un junco: en la playa o cerca del mar, o en el agua lejos de tierra. */
export function sinJunco(c: Campo, x: number, z: number): boolean {
  const d = distanciasDe(c), k = verticeDe(c, x, z);
  return zonaDelCampo(c, x, z) === ZONA.arena || d.alMar[k]! < ORILLA.playa || d.aTierra[k]! > ORILLA.juncosAgua;
}

/** Si (x, z) del campo cae en el agua (la lámina, a 2 m). */
export const enElAgua = (c: Campo, x: number, z: number): boolean => !Number.isNaN(c.lamina[verticeDe(c, x, z)]!);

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
  const grupo = new THREE.Group(), { alAgua: d, aTierra, alMar } = distanciasDe(c), n = c.nAlturas, medio = c.jugable / 2 + 40;
  const piezas: { t: number; x: number; z: number; r: number; esc: number }[] = [];
  for (let z = -medio; z < medio; z += ORILLA.paso) {
    for (let x = -medio; x < medio; x += ORILLA.paso) {
      const gi = Math.round((c.recorte.centro.x * c.escala + x) / ORILLA.paso), gj = Math.round((c.recorte.centro.y * c.escala + z) / ORILLA.paso);
      const px = x + (azar(gi, gj, 3) - 0.5) * ORILLA.paso, pz = z + (azar(gi, gj, 4) - 0.5) * ORILLA.paso;
      const i = Math.round((px + c.lado / 2) / c.pasoAlturas), j = Math.round((pz + c.lado / 2) / c.pasoAlturas);
      if (i < 0 || j < 0 || i >= n || j >= n) continue;
      const k = j * n + i, lam = c.lamina[k]!, enAgua = !Number.isNaN(lam), cubre = enAgua ? lam - c.alturas[k]! : 0;
      if (cubre > ORILLA.vadeable || d[k]! > ORILLA.piedras || sinNada(px, pz)) continue;
      // lo que se aleja de la orilla, por tierra o por el agua
      const lejos = enAgua ? aTierra[k]! : d[k]!, r = azar(gi, gj, 5), u = azar(gi, gj, 6);
      const playa = zonaDelCampo(c, px, pz) === ZONA.arena || alMar[k]! < ORILLA.playa;
      const mata = ruido(c, px, pz, 9, 41), pedregal = ruido(c, px, pz, 12, 43);
      if (!sinJunco(c, px, pz) && lejos < ORILLA.juncos * (0.5 + mata) && u < 0.9 * suave(0.35, 0.55, mata)) {
        // a matas tupidas: de 3 a 7 tallos juntos
        for (let t = 0, m = 3 + Math.floor(5 * r); t < m; t++) {
          const a = azar(gi, gj, 20 + t) * 6.28, l = 0.7 * Math.sqrt(azar(gi, gj, 40 + t));
          piezas.push({ t: JUNCO, x: px + Math.cos(a) * l, z: pz + Math.sin(a) * l, r: azar(gi, gj, 60 + t), esc: 0.8 + 0.6 * azar(gi, gj, 80 + t) });
        }
      } else if (u < (playa ? 0.06 : 0.25) * suave(0.4, 0.65, pedregal) + 0.04) piezas.push({ t: PIEDRA, x: px, z: pz, r, esc: 0.5 + 1.5 * r * r });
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

