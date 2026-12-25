// El agua de la batalla, en metros y por píxel: su lámina (hasta donde el suelo la corta), el material del agua (olas de ruido que no se
// repiten, destellos del sol, rompientes en el mar) y la franja mojada de la orilla (arena o barro, guijarros, el agua que sube y baja y su
// espuma). Los colores, los del agua del mapa de mundo (`src/mundo3d/agua.ts`). Solo se ve: ni las alturas ni por dónde se pisa cambian.
import * as THREE from 'three';
import { AGUA } from '../mundo3d/agua';
import { distanciasDe } from './orillas';
import type { Campo } from './campo/generador';

/** Cuántos vértices (de 2 m) en seco sigue la lámina, sin verse (`orilla` < 0), para que su borde salga curvo y no por cuadros; y la franja
 * mojada (m). */
const ANILLOS = 2, FRANJA = 13;

export interface LaminaDeLaVista {
  /** El nivel del agua por vértice: el suyo, o el de un vecino de agua hasta `ANILLOS` en seco; NaN donde no va. */
  lamina: Float32Array;
  /** Lo que se aleja (m) de la orilla, suavizada: + en el agua y − en tierra. */
  orilla: Float32Array;
}

const laminas = new WeakMap<Campo, LaminaDeLaVista>();
/** La lámina que se pinta y su orilla. Junto a los ríos el suelo sigue bajo el nivel del agua de 8 a 14 m más allá del agua del campo (la
 * lámina acababa en cuadros, a dientes de sierra, sobre ese suelo): la orilla es la del agua del campo (entre su último vértice y el primero
 * en seco), suavizada, y donde el suelo corta antes la lámina, por donde la corta. */
export function laminaDeLaVista(c: Campo): LaminaDeLaVista {
  let r = laminas.get(c);
  if (r) return r;
  const n = c.nAlturas, h = c.alturas, lam = Float32Array.from(c.lamina), paso = c.pasoAlturas;
  for (let anillo = 1; anillo <= ANILLOS; anillo++) {
    const antes = Float32Array.from(lam);
    for (let k = 0; k < n * n; k++) {
      if (!Number.isNaN(antes[k]!)) continue;
      const i = k % n;
      for (const v of [k - 1, k + 1, k - n, k + n, k - n - 1, k - n + 1, k + n - 1, k + n + 1]) {
        if (v < 0 || v >= n * n || Math.abs((v % n) - i) > 1 || Number.isNaN(antes[v]!)) continue;
        lam[k] = antes[v]!;
        break;
      }
    }
  }
  const { alAgua, aTierra } = distanciasDe(c);
  let orilla = Float32Array.from(c.lamina, (v, k) => (Number.isNaN(v) ? paso / 2 - alAgua[k]! : aTierra[k]! - paso / 2));
  // pasadas de caja de 3 × 3: la distancia a saltos de vértice sale en escalera, y el corte con el suelo, en picos
  const alisar = () => {
    const o = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let s = 0, m = 0;
      for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) { s += orilla[b * n + a]!; m++; }
      o[j * n + i] = s / m;
    }
    orilla = o;
  };
  for (let pasada = 0; pasada < 3; pasada++) alisar();
  // donde el suelo corta la lámina antes: lo que cubre (o sobresale) entre la pendiente
  const hEn = (i: number, j: number) => h[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]!;
  for (let k = 0; k < n * n; k++) {
    if (Number.isNaN(lam[k]!) || Math.abs(orilla[k]!) > 3 * paso) continue;
    const i = k % n, j = (k - i) / n, pendiente = Math.max(0.04, Math.hypot(hEn(i + 1, j) - hEn(i - 1, j), hEn(i, j + 1) - hEn(i, j - 1)) / (2 * paso));
    orilla[k] = Math.min(orilla[k]!, (lam[k]! - h[k]!) / pendiente);
  }
  for (let pasada = 0; pasada < 2; pasada++) alisar();
  r = { lamina: lam, orilla };
  laminas.set(c, r);
  return r;
}

/** Ruido de valor con sus derivadas (x: valor, yz: d/dx, d/dy), y el de un sitio. */
const RUIDO = `
float hashA(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 ruidoD(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = hashA(i), b = hashA(i + vec2(1.0, 0.0)), c = hashA(i + vec2(0.0, 1.0)), d = hashA(i + vec2(1.0, 1.0));
  return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx));
}
float ruido(vec2 p) { return ruidoD(p).x; }`;

/** Las olas: la pendiente de la superficie (d altura / dx, dz) en `p` (m), con tres octavas de ruido de 9, 3,2 y 1,2 m que se mueven cada
 * una a su aire; cada octava se apaga cuando un píxel cubre más de un tercio de su tamaño (`mpp`, m por píxel), que de lejos solo haría moiré. */
const OLAS = `
vec2 olas(vec2 p, float t, float mpp) {
  vec2 g = vec2(0.0);
  float L = 9.0, s = 0.16;
  mat2 R = mat2(0.8, -0.6, 0.6, 0.8);
  for (int o = 0; o < 3; o++) {
    float vis = 1.0 - smoothstep(L * 0.12, L * 0.35, mpp);
    vec2 q = p / L + vec2(0.31, -0.17) * t * (0.35 + 0.25 * float(o));
    g += (ruidoD(q).yz + ruidoD(q * 1.7 + 5.3 - vec2(0.2, 0.27) * t).yz * 0.5) * s * vis;
    p = R * p; L *= 0.36; s *= 0.8;
  }
  return g;
}`;

const c3 = (hex: number) => new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
/** El sol de la batalla (`Vista3D`: la luz direccional en −400, 600, 300). */
const SOL = new THREE.Vector3(-400, 600, 300).normalize();
const reloj = { uTiempo: { value: 0 } };
const tic = () => (reloj.uTiempo.value = (performance.now() / 1000) % 3600);

/** Cada cuántos segundos vuelve a empezar el corrimiento de las olas de un río, en dos fases que se funden (como un mapa de flujo). */
const CICLO = 4;

/** El material de la lámina (atributos `profundidad`: lo que cubre, con signo; `orilla`; `corriente`, m/s; `rapido`; `mar`; `oscurece`),
 * en m del campo (`vMundo`): en la visita, la ciudad va a otra escala. */
function materialDelAgua(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  const u = {
    ...reloj, uSol: { value: SOL },
    uMarSomero: { value: c3(AGUA.somero) }, uMarHondo: { value: c3(AGUA.hondo) },
    uRioSomero: { value: c3(0x6f9a86) }, uRioHondo: { value: c3(0x2f5a52) },
    uEspuma: { value: c3(AGUA.espuma) }, uCielo: { value: c3(AGUA.cielo) },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute float profundidad; attribute float orilla; attribute vec2 corriente; attribute float rapido; attribute float mar; attribute float oscurece;
      varying float vProf; varying float vOrilla; varying vec2 vCorriente; varying float vRapido; varying float vMar; varying float vOscurece; varying vec3 vMundo;
      ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vMundo = transformed;
        vProf = profundidad; vOrilla = orilla; vCorriente = corriente; vRapido = rapido; vMar = mar; vOscurece = oscurece;`);
    sh.fragmentShader = `uniform float uTiempo; uniform vec3 uSol; uniform vec3 uMarSomero; uniform vec3 uMarHondo; uniform vec3 uRioSomero; uniform vec3 uRioHondo;
      uniform vec3 uEspuma; uniform vec3 uCielo;
      varying float vProf; varying float vOrilla; varying vec2 vCorriente; varying float vRapido; varying float vMar; varying float vOscurece; varying vec3 vMundo;
      ${RUIDO}
      ${OLAS}
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float prof = max(vProf, 0.0), mpp = length(fwidth(vMundo.xz));
        // la orilla que se ve, rota: el agua se retira a trozos (más en el mar)
        float dVista = vOrilla - mix(0.5, 2.5, vMar) * ruido(vMundo.xz * 0.11);
        vec3 somero = mix(uRioSomero, uMarSomero, vMar), hondo = mix(uRioHondo, uMarHondo, vMar);
        diffuseColor.rgb = mix(somero, hondo, smoothstep(0.0, mix(2.0, 4.0, vMar), prof));
        // casi transparente en el borde, y se va cerrando con la hondura
        diffuseColor.a = mix(0.12, mix(0.85, 0.93, vMar), smoothstep(0.0, 1.8, prof)) * smoothstep(-0.3, 0.9, dVista);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float f1 = fract(uTiempo / ${CICLO.toFixed(1)}), f2 = fract(uTiempo / ${CICLO.toFixed(1)} + 0.5);
        vec2 corre = vCorriente * ${CICLO.toFixed(1)};
        vec2 gOla = mix(olas(vMundo.xz - corre * f1, uTiempo, mpp), olas(vMundo.xz - corre * f2 + 17.0, uTiempo, mpp), abs(1.0 - 2.0 * f1));
        gOla *= mix(0.35, 1.0, smoothstep(0.0, 1.0, prof));
        vec3 nMundo = normalize(vec3(-gOla.x, 1.0, -gOla.y));
        normal = normalize((viewMatrix * vec4(nMundo, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        {
          vec3 V = inverseTransformDirection(normalize(vViewPosition), viewMatrix);
          // el cielo, cuando se mira de lado
          float fres = pow(1.0 - clamp(dot(nMundo, V), 0.0, 1.0), 5.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uCielo, 0.65 * fres);
          gl_FragColor.a = mix(gl_FragColor.a, 1.0, 0.5 * fres * smoothstep(0.0, 1.0, vOrilla));
          // el sol: destellos sueltos donde la ola lo refleja, contenidos y que se apagan lejos (sin olas finas, serían una mancha)
          float brillo = pow(max(dot(reflect(-V, nMundo), uSol), 0.0), 1200.0);
          brillo *= (1.0 - smoothstep(1.2 * 0.12, 1.2 * 0.35, mpp)) * smoothstep(0.62, 0.85, ruido(vMundo.xz * 2.6 + uTiempo * 0.7) * 0.6 + ruido(vMundo.xz * 0.4 - uTiempo * 0.2) * 0.4);
          gl_FragColor.rgb += vec3(1.0, 0.97, 0.9) * min(brillo, 1.0) * 0.4;
          // la espuma: en los ríos, vetas junto a la orilla y la de los rápidos; en el mar, la del borde y dos rompientes que llegan a la playa
          float d = dVista, roto = smoothstep(0.4, 0.65, ruido(vMundo.xz * 0.9 + vec2(uTiempo * 0.15, 0.0)));
          float espuma = vMar * (1.0 - smoothstep(0.05, 1.6, d + 1.2 * (ruido(vMundo.xz * 1.7) - 0.5))) * smoothstep(-0.8, 0.1, d) * roto;
          // (en el río, apenas unas vetas claras que se deshacen hacia dentro)
          espuma = max(espuma, 0.3 * (1.0 - vMar) * (1.0 - smoothstep(0.0, 2.2, d)) * smoothstep(0.45, 0.8, mix(ruido((vMundo.xz - corre * f1) * 2.3), ruido((vMundo.xz - corre * f2) * 2.3 + 9.0), abs(1.0 - 2.0 * f1)) * 0.6 + ruido(vMundo.xz * 0.5) * 0.4));
          espuma = max(espuma, vRapido * smoothstep(0.35, 0.6, mix(ruido(vMundo.xz * 1.2 - corre * f1 * 2.0), ruido(vMundo.xz * 1.2 - corre * f2 * 2.0 + 9.0), abs(1.0 - 2.0 * f1))));
          for (int i = 0; i < 2; i++) {
            float fase = fract(uTiempo / 9.0 + float(i) * 0.5), frente = mix(18.0, 0.6, fase), ancho = mix(0.8, 2.2, fase);
            float ola = exp(-pow((d - frente) / ancho, 2.0)) * smoothstep(0.0, 0.15, fase) * (1.0 - 0.5 * fase);
            espuma = max(espuma, 0.7 * vMar * ola * smoothstep(0.3, 0.6, ruido(vMundo.xz * 0.18 + float(i) * 7.3 + vec2(0.0, uTiempo * 0.05))));
          }
          espuma *= 1.0 - smoothstep(1.2 * 0.2, 1.2 * 0.6, mpp * 0.25);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uEspuma, 0.8 * espuma);
          gl_FragColor.a = max(gl_FragColor.a, 0.85 * espuma * smoothstep(-0.3, 0.2, vOrilla));
          gl_FragColor.rgb *= 1.0 - vOscurece;
        }`);
  };
  m.customProgramCacheKey = () => 'agua-de-la-batalla';
  return m;
}

/** La lámina de agua del campo (`laminaDeLaVista`), a la resolución de las alturas: `fuera` (x, z) dice qué queda fuera del área jugable, que
 * va `oscuro` (como el suelo); la corriente baja por donde baja la lámina, a `corriente` m/s. */
export function mallaDelAgua(c: Campo, fuera: (x: number, z: number) => boolean, oscuro: number, corriente: number): THREE.Mesh | null {
  const { lamina: lam, orilla } = laminaDeLaVista(c), { alMar } = distanciasDe(c), n = c.nAlturas, L = c.lado, paso = c.pasoAlturas;
  const pos: number[] = [], prof: number[] = [], ori: number[] = [], corre: number[] = [], rapido: number[] = [], mar: number[] = [], osc: number[] = [], idx: number[] = [];
  const indice = new Int32Array(n * n).fill(-1);
  const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const vertice = (k: number): number => {
    if (indice[k]! >= 0) return indice[k]!;
    const i = k % n, j = (k - i) / n, x = -L / 2 + i * paso, z = -L / 2 + j * paso;
    const en = (v: number) => (v >= 0 && v < n * n && !Number.isNaN(lam[v]!) ? lam[v]! : lam[k]!);
    const gx = (en(i + 1 < n ? k + 1 : -1) - en(i > 0 ? k - 1 : -1)) / (2 * paso), gz = (en(k + n) - en(k - n)) / (2 * paso), caida = Math.hypot(gx, gz);
    const v = caida > 1e-4 ? corriente / caida : 0;
    pos.push(x, lam[k]! + 0.05, z);
    prof.push(lam[k]! - c.alturas[k]!);
    ori.push(orilla[k]!);
    corre.push(-gx * v, -gz * v);
    rapido.push(suave(0.09, 0.3, caida));
    mar.push(1 - suave(0, 40, alMar[k]!));
    osc.push(fuera(x, z) ? 1.5 - 1.5 * oscuro : 0);
    return (indice[k] = pos.length / 3 - 1);
  };
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, d = a + n, e = d + 1;
      if ([a, b, d, e].some((v) => Number.isNaN(lam[v]!))) continue;
      idx.push(vertice(a), vertice(d), vertice(b), vertice(b), vertice(d), vertice(e));
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  for (const [nombre, datos, t] of [['profundidad', prof, 1], ['orilla', ori, 1], ['corriente', corre, 2], ['rapido', rapido, 1], ['mar', mar, 1], ['oscurece', osc, 1]] as const)
    g.setAttribute(nombre, new THREE.Float32BufferAttribute(datos, t));
  g.setIndex(idx);
  const malla = new THREE.Mesh(g, materialDelAgua());
  malla.renderOrder = 2;
  malla.onBeforeRender = tic;
  return malla;
}

/** La franja mojada de la orilla, sobre el suelo y sobre el de la ciudad: una malla transparente con los triángulos del suelo, unos
 * centímetros por encima, de hasta `FRANJA` m de tierra junto al agua dentro del área jugable. Todo por píxel: la arena (en el mar) o el barro
 * mojado, de borde irregular; guijarros; el agua que sube y baja por la orilla con su filo de espuma y, en la playa, una línea rota de algas.
 * `encima` (m): lo que queda sobre el suelo, por encima del de una ciudad. */
export function franjaDeOrilla(c: Campo, encima = 0.08): THREE.Mesh | null {
  const { orilla } = laminaDeLaVista(c), { alAgua, alMar } = distanciasDe(c), n = c.nAlturas, L = c.lado, paso = c.pasoAlturas, J = c.jugable / 2;
  const pos: number[] = [], ori: number[] = [], mar: number[] = [], idx: number[] = [], indice = new Int32Array(n * n).fill(-1);
  const vertice = (k: number): number => {
    if (indice[k]! >= 0) return indice[k]!;
    const i = k % n, j = (k - i) / n;
    pos.push(-L / 2 + i * paso, c.alturas[k]! + encima, -L / 2 + j * paso);
    ori.push(orilla[k]!);
    mar.push(1 - Math.min(1, Math.max(0, (alMar[k]! - 20) / 30)));
    return (indice[k] = pos.length / 3 - 1);
  };
  const dentro = (k: number) => { const i = k % n, j = (k - i) / n; return Math.abs(-L / 2 + i * paso) <= J && Math.abs(-L / 2 + j * paso) <= J; };
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, d = a + n, e = d + 1, q = [a, b, d, e];
      if (!q.every(dentro) || Math.min(...q.map((v) => alAgua[v]!)) > FRANJA || q.every((v) => orilla[v]! > 1)) continue;
      idx.push(vertice(a), vertice(d), vertice(b), vertice(b), vertice(d), vertice(e));
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('orilla', new THREE.Float32BufferAttribute(ori, 1));
  g.setAttribute('mar', new THREE.Float32BufferAttribute(mar, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -8 });
  const u = { ...reloj, uArena: { value: c3(0x8f7f5c) }, uBarro: { value: c3(0x4a3f2e) }, uAgua: { value: c3(0x8fb8ac) }, uEspuma: { value: c3(AGUA.espuma) }, uAlga: { value: c3(0x3c3a24) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `attribute float orilla; attribute float mar; varying float vOrilla; varying float vMar; varying vec3 vMundo;
      ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz; vOrilla = orilla; vMar = mar;`);
    sh.fragmentShader = `uniform float uTiempo; uniform vec3 uArena; uniform vec3 uBarro; uniform vec3 uAgua; uniform vec3 uEspuma; uniform vec3 uAlga;
      varying float vOrilla; varying float vMar; varying vec3 vMundo;
      ${RUIDO}
      ` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 p = vMundo.xz;
          float d = -vOrilla, mpp = length(fwidth(p)), n1 = ruido(p * 0.09), n2 = ruido(p * 0.45), fino = 1.0 - smoothstep(0.05, 0.2, mpp);
          if (d < -1.5) discard;
          // lo mojado: de 3 a 9 m (más en la playa), con el borde roto
          float ancho = mix(3.0, 9.0, n1) * mix(1.0, 1.3, vMar), borde = d + (n1 - 0.5) * 4.0 + (n2 - 0.5) * 1.4;
          float mojado = 1.0 - smoothstep(0.55 * ancho, ancho, borde);
          vec3 col = mix(uBarro, uArena, vMar) * mix(0.85, 1.1, n2);
          float a = 0.85 * mojado;
          // guijarros, en manchas
          float g = ruido(p * 6.0), manchaG = smoothstep(0.55, 0.75, ruido(p * 0.2 + 3.1)) * (1.0 - smoothstep(0.0, 1.4 * ancho, d));
          float guijarro = smoothstep(0.73, 0.78, g) * manchaG * fino;
          col = mix(col, mix(uBarro, vec3(0.36, 0.34, 0.3), 0.6) * mix(0.8, 1.25, ruido(p * 13.0)), guijarro);
          a = max(a, 0.9 * guijarro);
          // en la playa, una línea rota de algas por donde llegó el agua
          float alga = vMar * (1.0 - smoothstep(0.0, 0.35, abs(d - mix(3.0, 6.0, n1)))) * smoothstep(0.4, 0.7, ruido(p * 0.7) * 0.6 + ruido(p * 4.0) * 0.4) * fino;
          col = mix(col, uAlga, 0.55 * alga);
          a = max(a, 0.5 * alga);
          // en la playa, el agua que sube y baja, con su filo de espuma
          float sube = 3.5 * (0.5 + 0.5 * sin(uTiempo * 0.55 + n1 * 6.28)) - 0.2;
          float lamina = vMar * (1.0 - smoothstep(sube - 0.3, sube, d)), filo = vMar * (1.0 - smoothstep(0.0, 0.3, abs(d - sube))) * smoothstep(0.35, 0.55, n2);
          col = mix(col, uAgua, 0.22 * lamina);
          col = mix(col, uEspuma, 0.75 * filo);
          a = max(a, max(0.55 * lamina, 0.8 * filo));
          diffuseColor = vec4(col, a * smoothstep(-1.5, 0.3, d) * (1.0 - smoothstep(${(FRANJA - 3).toFixed(1)}, ${FRANJA.toFixed(1)}, d)));
        }`);
  };
  m.customProgramCacheKey = () => 'franja-de-orilla';
  const malla = new THREE.Mesh(g, m);
  malla.renderOrder = 1;
  malla.onBeforeRender = tic;
  return malla;
}
