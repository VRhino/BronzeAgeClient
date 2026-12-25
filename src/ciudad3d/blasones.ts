// Los blasones de los pendones de una muralla (`Blason`), en la visita y en la batalla de la plaza.
import * as THREE from 'three';
import { svgSigilo } from '../sigilo/sigilo';
import type { Sigilo } from '../tiposDominio';
import type { Blason } from './murallas';

const PLANO = new THREE.PlaneGeometry(1, 1);

/** Un plano por blasón, por la cara de fuera de su pendón. */
export const planosDeBlason = (blasones: readonly Blason[], material: THREE.Material): THREE.Mesh[] => blasones.map((b) => {
  const m = new THREE.Mesh(PLANO, material);
  m.position.set(b.x, b.y, b.z);
  m.scale.set(b.ancho, b.alto, 1);
  m.rotation.y = Math.atan2(b.nx, b.nz);
  return m;
});

/**
 * El material del blasón de un sigilo (para todos sus pendones): la textura del SVG del sigilo, transparente fuera del escudo, solo por delante y
 * adelantado para no parpadear contra el paño. Hasta que carga la imagen no se ve; al llegar, aparece sin rehacer nada.
 */
export function materialDeBlason(sigilo: Sigilo): THREE.MeshLambertMaterial {
  const textura = new THREE.Texture();
  textura.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshLambertMaterial({ map: textura, transparent: true, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.visible = false;
  const img = new Image();
  img.onload = () => {
    textura.image = img;
    textura.needsUpdate = true;
    material.visible = true;
  };
  // un SVG suelto pide su espacio de nombres
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgSigilo(sigilo, 160).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  return material;
}
