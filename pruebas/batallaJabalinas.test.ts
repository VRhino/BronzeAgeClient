// Las jabalinas en el aire (Víctor, 2026-12-20: no es lo mismo una piedra que una jabalina): las tropas de jabalina tiran jabalinas, y
// cada una vuela de punta según su arco.
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { Piedras } from '../src/batalla/piedras';
import { tiroDe } from '../src/batalla/tirosDeTropa';

test('las de jabalina tiran jabalinas; las hondas, piedras; los arcos, flechas', () => {
  expect(['escaramuzadores_jabalina', 'peltastas', 'peltastas_ificrates', 'agrianos'].map((t) => tiroDe(t).proyectil)).toEqual(Array(4).fill('jabalina'));
  expect(['honderos', 'honderos_rodios'].map((t) => tiroDe(t).proyectil)).toEqual(['piedra', 'piedra']);
  expect(['arqueros', 'arqueros_compuesto', 'arqueros_escitas'].map((t) => tiroDe(t).proyectil)).toEqual(Array(3).fill('flecha'));
});

test('la flecha va en su propia malla, de punta, y sube más que la jabalina', () => {
  const p = new Piedras(), [, jabalinas, flechas] = p.grupo.children as THREE.InstancedMesh[];
  const cima = (tropa: string, malla: THREE.InstancedMesh) => {
    const q = new Piedras(), m = new THREE.Matrix4(), i = p.grupo.children.indexOf(malla);
    q.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 2, 20), 1, tiroDe(tropa), false);
    q.actualizar(0.5 + 0.25);
    (q.grupo.children[i] as THREE.InstancedMesh).getMatrixAt(0, m);
    return new THREE.Vector3().setFromMatrixPosition(m).y;
  };
  p.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 2, 20), 1, tiroDe('arqueros'), false);
  p.actualizar(0.3);
  expect([jabalinas!.count, flechas!.count]).toEqual([0, 1]);
  expect(cima('arqueros', flechas!)).toBeGreaterThan(cima('escaramuzadores_jabalina', jabalinas!));
});

test('la jabalina va en su propia malla, de punta hacia donde vuela: subiendo al salir y bajando al llegar', () => {
  const p = new Piedras(), [piedras, jabalinas] = p.grupo.children as THREE.InstancedMesh[];
  const lanzar = () => p.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 2, 20), 1, tiroDe('escaramuzadores_jabalina'), false);
  const rumbo = (t: number) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    p.actualizar(t);
    jabalinas!.getMatrixAt(0, m);
    m.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  };
  lanzar();
  const alSalir = rumbo(0.3);
  expect(piedras!.count).toBe(0);
  expect(jabalinas!.count).toBe(1);
  expect(alSalir.z).toBeGreaterThan(0.9);
  expect(alSalir.y).toBeGreaterThan(0);
  expect(rumbo(0.55).y).toBeLessThan(0);
});
