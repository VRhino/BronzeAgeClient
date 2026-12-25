// Las fábricas de la muralla (docs/Mundo_3D.md, «La muralla»): el dibujo de sus piedras, uno por fábrica, que se repite cada `LADO` m por las
// cajas de una pieza con `Pieza.fabrica` y multiplica su color. Se coloca por el sitio de la caja, así que las hiladas siguen de una a otra.
import * as THREE from 'three';
import { CIUDAD3D } from './config';
import { hash3 } from './estado';

/** Bloques enormes encajados; piedra en seco; adobe; adobe con vigas de atado; sillares iguales; hiladas altas y bajas alternas; las losas del paso. */
export type Fabrica = 'ciclopea' | 'seco' | 'adobe' | 'vigas' | 'sillar' | 'alterna' | 'losas';

const LADO = 16, PX = 1024, POR_M = PX / LADO;

/** Una piedra de `x0`, `y0` a `x1`, `y1` (m, y hacia arriba), de tono `t`: la junta alrededor, clara por arriba y oscura por abajo; `r`, sus esquinas redondas (m). */
function piedra(d: Uint8Array, x0: number, y0: number, x1: number, y1: number, t: number, junta: number, r = 0): void {
  const a = Math.round((x0 + junta / 2) * POR_M), b = Math.round((x1 - junta / 2) * POR_M), c = Math.round((y0 + junta / 2) * POR_M), e = Math.round((y1 - junta / 2) * POR_M), q = r * POR_M;
  for (let y = c; y < e; y++) for (let x = a; x < b; x++) {
    const dx = Math.max(0, a + q - x, x - (b - 1 - q)), dy = Math.max(0, c + q - y, y - (e - 1 - q));
    if (dx * dx + dy * dy > q * q) continue;
    const borde = y >= e - 3 ? 1.12 : y < c + 3 ? 0.8 : x < a + 2 || x >= b - 2 ? 0.92 : 1;
    d[(y % PX) * PX + (((x % PX) + PX) % PX)] = Math.min(255, t * borde * (0.96 + 0.08 * hash3(x, y, 3)) * 255);
  }
}

/** Hiladas de `altos` m (en vueltas) y piedras de `l0` a `l1` m, con tonos de `t0` a 1. */
function hiladas(d: Uint8Array, altos: number[], l0: number, l1: number, t0: number, junta: number, r = 0): void {
  const n = Math.round((2 * LADO) / (l0 + l1));
  for (let y = 0, j = 0; y < LADO - 0.01; y += altos[j % altos.length]!, j++) {
    const largos = Array.from({ length: n }, (_, i) => l0 + (l1 - l0) * hash3(i, j, 7)), s = LADO / largos.reduce((a, b) => a + b);
    let x = (j % 2) * (l0 / 2) + (l1 - l0) * hash3(j, 0, 8);
    largos.forEach((l, i) => { piedra(d, x, y, x + l * s, y + altos[j % altos.length]!, t0 + (1 - t0) * hash3(i, j, 9), junta, r); x += l * s; });
  }
}

/** Piedras irregulares encajadas, unas `nx` × `ny`: cada punto, de la semilla más cercana, con su junta en la mediatriz. */
function encajadas(d: Uint8Array, nx: number, ny: number, t0: number, junta: number): void {
  const w = LADO / nx, h = LADO / ny, de = (i: number, n: number) => ((i % n) + n) % n;
  const semilla = (i: number, j: number): [number, number] => [(i + 0.5 + 0.95 * (hash3(de(i, nx), de(j, ny), 1) - 0.5) + (j % 2 ? 0.35 : 0)) * w, (j + 0.5 + 0.8 * (hash3(de(i, nx), de(j, ny), 2) - 0.5)) * h];
  for (let cj = 0; cj < ny; cj++) for (let ci = 0; ci < nx; ci++) {
    const cerca: { x: number; y: number; tono: number }[] = [];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 1; i++) { const [x, y] = semilla(i, j); cerca.push({ x, y, tono: t0 + (1 - t0) * hash3(de(i, nx), de(j, ny), 4) }); }
    for (let py = Math.ceil(cj * h * POR_M); py < (cj + 1) * h * POR_M; py++) for (let px = Math.ceil(ci * w * POR_M); px < (ci + 1) * w * POR_M; px++) {
      const x = px / POR_M, y = py / POR_M;
      let m = Infinity, suya = cerca[0]!, borde = Infinity, arriba = 0;
      for (const s of cerca) { const q = (s.x - x) ** 2 + (s.y - y) ** 2; if (q < m) { m = q; suya = s; } }
      for (const s of cerca) {
        if (s === suya) continue;
        const dx = s.x - suya.x, dy = s.y - suya.y, l = Math.sqrt(dx * dx + dy * dy), q = l / 2 - ((x - suya.x) * dx + (y - suya.y) * dy) / l;
        if (q < borde) { borde = q; arriba = dy / l; }
      }
      const t = borde < junta / 2 ? 0.5 : suya.tono * (borde < junta / 2 + 0.07 ? 1 + 0.16 * arriba : 1) * (0.95 + 0.1 * hash3(px, py, 5));
      d[py * PX + px] = Math.min(255, t * 255);
    }
  }
}

const adobe = (d: Uint8Array): void => { d.fill(218); hiladas(d, [0.4], 0.8, 0.8, 0.93, 0.03); };

const DIBUJOS: Record<Fabrica, (d: Uint8Array) => void> = {
  ciclopea: (d) => encajadas(d, 6, 10, 0.72, 0.12),
  seco: (d) => hiladas(d, [0.5, 0.4, 0.6, 0.5], 0.7, 1.7, 0.66, 0.08, 0.12),
  adobe,
  vigas: (d) => {
    adobe(d);
    // las vigas de atado, y las cabezas de las que las cruzan
    for (let y = 1; y < LADO; y += 2) {
      piedra(d, -0.1, y, LADO + 0.1, y + 0.32, 0.6, 0);
      for (let x = 0.5; x < LADO; x += 2) piedra(d, x, y - 0.08, x + 0.42, y + 0.4, 0.42, 0, 0.1);
    }
  },
  sillar: (d) => hiladas(d, [1], 2, 2, 0.88, 0.07),
  alterna: (d) => hiladas(d, [1.2, 0.4], 2, 2, 0.88, 0.07),
  losas: (d) => hiladas(d, [1.2, 0.9, 1.1], 1, 2.4, 0.86, 0.07, 0.05),
};

const TEXTURAS = new Map<Fabrica, THREE.DataTexture>();
function texturaDe(f: Fabrica): THREE.DataTexture {
  let t = TEXTURAS.get(f);
  if (!t) {
    const d = new Uint8Array(PX * PX).fill(f === 'seco' ? 100 : 135);
    DIBUJOS[f](d);
    t = new THREE.DataTexture(d, PX, PX, THREE.RedFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    TEXTURAS.set(f, t);
  }
  return t;
}

const DE_FABRICA = new WeakMap<THREE.Material, Map<Fabrica, THREE.Material>>();

/** Los materiales de fábrica que ya salieron de `m` (`materialDeFabrica`): lo que se le cambie después a `m` va también en ellos. */
export const fabricasDe = (m: THREE.Material): THREE.Material[] => [...(DE_FABRICA.get(m)?.values() ?? [])];

/** El material `m` con las piedras de la fábrica `f`, para las cajas de una malla instanciada. */
export function materialDeFabrica(m: THREE.Material, f: Fabrica): THREE.Material {
  let suyas = DE_FABRICA.get(m);
  if (!suyas) DE_FABRICA.set(m, (suyas = new Map()));
  let r = suyas.get(f);
  if (!r) {
    r = m.clone();
    r.onBeforeCompile = (s) => {
      s.uniforms.uFabrica = { value: texturaDe(f) };
      s.vertexShader = 'varying vec2 vFabrica;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 lados = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), en = position * lados;
        float aLoLargo = dot(instanceMatrix[3].xyz, instanceMatrix[0].xyz / lados.x) + en.x, deTraves = dot(instanceMatrix[3].xyz, instanceMatrix[2].xyz / lados.z) + en.z;
        vFabrica = (abs(normal.y) > 0.5 ? vec2(aLoLargo, deTraves) : vec2(abs(normal.x) > 0.5 ? deTraves : aLoLargo, instanceMatrix[3].y + en.y)) * ${(CIUDAD3D.metrosPorUl / LADO).toFixed(5)};`);
      s.fragmentShader = 'uniform sampler2D uFabrica;\nvarying vec2 vFabrica;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb *= texture2D(uFabrica, vFabrica).r;');
    };
    r.customProgramCacheKey = () => 'fabrica';
    suyas.set(f, r);
  }
  return r;
}
