// El suelo de Fundar: lo de fuera de la tierra que tendría en penumbra, la tierra de trigo en verde y, en dorado y con su borde, dónde se puede fundar. Una
// textura de un texel por unidad que el suelo mezcla con su color, como la capa de fertilidad.
import * as THREE from 'three';
import { cajaDe, dentroDe } from '../mundo/fronteras';
import type { FundacionEnVista } from './estado';

/** Reparte cada valor de la rejilla de lado `n` entre sus vecinos: las esquinas de los cuadros se vuelven curvas. */
function suavizar(campo: Float32Array<ArrayBuffer>, n: number): Float32Array<ArrayBuffer> {
  const pasar = (a: Float32Array<ArrayBuffer>, salto: number) => a.map((v, i) => ((a[i - salto] ?? 0) + 2 * v + (a[i + salto] ?? 0)) / 4);
  return pasar(pasar(campo, 1), n);
}

/** El suelo de `fun` alrededor de su centro: rojo, dónde se funda; verde, la fertilidad donde cabe la aldea; azul, dónde cabe; alfa, la tierra que tendría. */
export function pixelesDeFundar(fun: Pick<FundacionEnVista, 'centro' | 'tierra' | 'posibles' | 'sitios'>): { lado: number; x0: number; y0: number; datos: Uint8Array<ArrayBuffer> } {
  const caja = cajaDe(fun.tierra), medio = Math.ceil(Math.max(fun.centro.x - caja.x0, caja.x1 - fun.centro.x, fun.centro.y - caja.y0, caja.y1 - fun.centro.y)) + 10, lado = 2 * medio + 1, x0 = Math.round(fun.centro.x) - medio, y0 = Math.round(fun.centro.y) - medio;
  let vale = new Float32Array(lado * lado), fertil = new Float32Array(lado * lado), cabe = new Float32Array(lado * lado), suya = new Float32Array(lado * lado);
  const poner = (campo: Float32Array, x: number, y: number, v: number): void => { if (x > x0 && y > y0 && x < x0 + lado - 1 && y < y0 + lado - 1) campo[(y - y0) * lado + x - x0] = v; };
  for (const q of fun.posibles) poner(vale, q.x, q.y, 1);
  const dentro = dentroDe(fun.tierra);
  for (let y = y0 + 1; y < y0 + lado - 1; y++) for (let x = x0 + 1; x < x0 + lado - 1; x++) if (dentro({ x, y })) poner(suya, x, y, 1);
  const paso = fun.sitios?.paso ?? 0;
  for (const q of fun.sitios?.validos ?? []) for (let b = 0; b < paso; b++) for (let a = 0; a < paso; a++) { poner(cabe, q.x + a, q.y + b, 1); poner(fertil, q.x + a, q.y + b, q.f); }
  for (let k = 0; k < 2; k++) { vale = suavizar(vale, lado); suya = suavizar(suya, lado); }
  for (let k = 0; k < 4; k++) { cabe = suavizar(cabe, lado); fertil = suavizar(fertil, lado); }
  const datos = new Uint8Array(lado * lado * 4);
  for (let i = 0; i < vale.length; i++) datos.set([vale[i]! * 255, fertil[i]! * 255, cabe[i]! * 255, suya[i]! * 255], i * 4);
  return { lado, x0, y0, datos };
}

export class CapaDeFundar {
  private readonly uniformes = {
    uSueloDeFundar: { value: null as THREE.DataTexture | null },
    /** La esquina y el lado de la textura; con lado 0 no se pinta nada. */
    uCajaDeFundar: { value: new THREE.Vector3() },
  };
  private puesta: FundacionEnVista | null = null;

  fijar(fun: FundacionEnVista | null): void {
    if (fun === this.puesta) return;
    this.puesta = fun;
    if (!fun) { this.uniformes.uCajaDeFundar.value.z = 0; return; }
    const { lado, x0, y0, datos } = pixelesDeFundar(fun), t = new THREE.DataTexture(datos, lado, lado, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    this.uniformes.uSueloDeFundar.value?.dispose();
    this.uniformes.uSueloDeFundar.value = t;
    this.uniformes.uCajaDeFundar.value.set(x0, y0, lado);
  }

  /** Mete la capa en el sombreado del suelo, sobre `diffuseColor`. Usa `vSueloXZ`, que ya pone el suelo. */
  parchear(sh: THREE.WebGLProgramParametersWithUniforms): void {
    Object.assign(sh.uniforms, this.uniformes);
    sh.fragmentShader = 'uniform sampler2D uSueloDeFundar; uniform vec3 uCajaDeFundar;\n'
      + sh.fragmentShader.replace('#include <lights_lambert_fragment>', `if (uCajaDeFundar.z > 0.0) {
        vec4 s = texture2D(uSueloDeFundar, (vSueloXZ - uCajaDeFundar.xy + 0.5) / uCajaDeFundar.z);
        float dentro = smoothstep(0.35, 0.65, s.a);
        vec3 trigo = mix(vec3(0.5, 0.42, 0.04), vec3(0.03, 0.36, 0.04), smoothstep(0.35, 0.75, s.g / max(s.b, 0.01)));
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.4, 1.0, dentro), trigo, s.b * dentro * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.8, 0.26), 0.22 * step(0.5, s.r));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.66, 0.05), 1.0 - smoothstep(2.0, 3.0, abs(s.r - 0.5) / max(fwidth(s.r), 0.012)));
      }
      #include <lights_lambert_fragment>`);
  }

  destruir(): void {
    this.uniformes.uSueloDeFundar.value?.dispose();
  }
}
