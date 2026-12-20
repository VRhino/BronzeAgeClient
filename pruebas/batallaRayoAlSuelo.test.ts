// El punto del suelo bajo el ratón (`rayoAlSuelo` de src/batalla/vistaCampo.ts): por las alturas del campo, lo mismo que el rayo contra la malla.
import * as THREE from 'three';
import { expect, test, vi } from 'vitest';
import type { Campo } from '../src/batalla/campo/generador';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { rayoAlSuelo } = await import('../src/batalla/vistaCampo');

// un campo de 200 m con lomas, a muestras de 2 m, y su malla como la del suelo (dos triángulos por celda)
const n = 101, paso = 2, lado = (n - 1) * paso, alturas = new Float32Array(n * n), pos = new Float32Array(n * n * 3), idx: number[] = [];
for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const x = -lado / 2 + i * paso, z = -lado / 2 + j * paso, h = 8 * Math.sin(x / 23) * Math.cos(z / 17) + 0.05 * x;
  alturas[j * n + i] = h;
  pos.set([x, h, z], (j * n + i) * 3);
  if (i < n - 1 && j < n - 1) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
}
const campo = { lado, nAlturas: n, pasoAlturas: paso, alturas } as unknown as Campo;
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setIndex(idx);
const malla = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

test('toca el suelo donde la malla, a menos de un palmo, desde varios sitios y ángulos', () => {
  const ray = new THREE.Raycaster();
  for (const [o, mira] of [[[0, 80, 120], [10, 0, -20]], [[-90, 30, -90], [40, 0, 30]], [[50, 200, 0], [50, 0, 1]], [[0, 12, 0], [60, 0, 0]]] as const) {
    ray.set(new THREE.Vector3(...o), new THREE.Vector3(...mira).sub(new THREE.Vector3(...o)).normalize());
    const deMalla = ray.intersectObject(malla)[0]!.point, mio = rayoAlSuelo(campo, ray.ray.origin, ray.ray.direction)!;
    expect(mio.distanceTo(deMalla)).toBeLessThan(0.25);
  }
});

test('mirando arriba o fuera del campo, nada', () => {
  expect(rayoAlSuelo(campo, new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, 1, 0))).toBeNull();
  expect(rayoAlSuelo(campo, new THREE.Vector3(0, 50, 0), new THREE.Vector3(1, -0.01, 0).normalize())).toBeNull();
});
