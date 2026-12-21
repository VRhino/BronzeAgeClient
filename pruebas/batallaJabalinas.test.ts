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

test('la estela, solo de las flechas; y la flecha que falla no levanta polvo (la piedra y la jabalina, sí)', () => {
  const tras = (tropa: string) => {
    const p = new Piedras(), [, , , polvo, estelas] = p.grupo.children as THREE.InstancedMesh[];
    p.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 0, 20), 1, tiroDe(tropa), true);
    p.actualizar(0.6);
    const estela = estelas!.count;
    p.actualizar(0.6);
    return { estela, polvo: polvo!.count };
  };
  expect(tras('arqueros')).toEqual({ estela: 8, polvo: 0 });
  expect(tras('honderos')).toEqual({ estela: 0, polvo: 1 });
  expect(tras('escaramuzadores_jabalina')).toEqual({ estela: 0, polvo: 1 });
});

test('los vuelos se reutilizan: lanzar y avanzar no crean objetos nuevos, y lleno se recicla el que más ha volado', () => {
  const p = new Piedras(), reserva = (p as unknown as { vuelos: object[] }).vuelos, antes = new Set(reserva);
  for (let k = 0; k < 3000; k++) {
    p.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 2, 20), 1, tiroDe(k % 2 ? 'arqueros' : 'honderos'), true);
    if (k % 7 === 0) p.actualizar(0.1);
  }
  expect(reserva.length).toBe(1024);
  expect(reserva.every((v) => antes.has(v))).toBe(true);
  p.actualizar(5);
  expect((p.grupo.children as THREE.InstancedMesh[]).slice(0, 3).map((m) => m.count)).toEqual([0, 0, 0]);
});

test('la estela de la flecha sigue su arco por detrás de ella y se apaga hacia la cola', () => {
  const p = new Piedras(), [, , flechas, , estelas] = p.grupo.children as THREE.InstancedMesh[], m = new THREE.Matrix4(), c = new THREE.Color();
  // por alto, de z 0 a 20 a 2 m de alto: y = 2 + 0,45 · 20 · 4 · k (1 − k), con k = z / 20
  p.lanzar(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 2, 20), 1, tiroDe('arqueros'), false);
  p.actualizar(0.6);
  flechas!.getMatrixAt(0, m);
  const flecha = new THREE.Vector3().setFromMatrixPosition(m), zs: number[] = [], brillos: number[] = [];
  for (let i = 0; i < estelas!.count; i++) {
    estelas!.getMatrixAt(i, m);
    const q = new THREE.Vector3().setFromMatrixPosition(m), k = q.z / 20;
    expect(q.y).toBeCloseTo(2 + 36 * k * (1 - k), 1);
    zs.push(q.z);
    estelas!.getColorAt(i, c);
    brillos.push(c.r);
  }
  expect(zs.every((z, i) => z < flecha.z && (i === 0 || z < zs[i - 1]!))).toBe(true);
  expect(brillos.every((b, i) => i === 0 || b < brillos[i - 1]!)).toBe(true);
  expect(flecha.z - zs.at(-1)!).toBeGreaterThan(4);
});
