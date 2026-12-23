// Las figuras de dibujo de la muestra (Víctor, 2026-12-23): pocas piezas, el arma en la derecha (−x) y el escudo en la izquierda (+x), las
// piernas que andan, el escudo que se adelanta en el muro, la pieza de lejos y el caballo que trota.
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { cabecea, figuraDeTropa, ponerPostura } from '../src/batalla/figurasTropa';

const A_PIE = ['espadachines_bronce', 'hoplitas_ciudadanos', 'espartiatas'];
const centro = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
const pieza = (g: THREE.Group, n: string) => g.getObjectByName(n)!;

test('las de a pie: pocas piezas a la vista, el arma en la derecha y el escudo en la izquierda', () => {
  for (const id of A_PIE) {
    const g = figuraDeTropa(id, 0x3366cc)!;
    g.updateMatrixWorld(true);
    expect(g.children.filter((o) => o.visible).length, id).toBe(5);
    expect(centro(pieza(g, 'brazoD')).x, id).toBeLessThan(0);
    expect(centro(pieza(g, 'brazoI')).x, id).toBeGreaterThan(0);
  }
});

test('las piernas se mueven andando y no quietas; el golpe mueve el brazo del arma', () => {
  for (const id of A_PIE) {
    const g = figuraDeTropa(id, 0x3366cc)!;
    ponerPostura(g, id, false, 0, null, { fase: 1, velocidad: 0 });
    expect(pieza(g, 'piernaD').rotation.x, id).toBe(0);
    ponerPostura(g, id, false, 0, null, { fase: 1, velocidad: 2 });
    expect(pieza(g, 'piernaD').rotation.x, id).not.toBe(0);
    expect(pieza(g, 'piernaI').rotation.x, id).toBeCloseTo(-pieza(g, 'piernaD').rotation.x);
  }
  // la espada, el tajo; la lanza, en alto y adelantada en la estocada
  const e = figuraDeTropa('espadachines_bronce', 0x3366cc)!;
  ponerPostura(e, 'espadachines_bronce', false, 1);
  expect(pieza(e, 'brazoD').rotation.x).toBeGreaterThan(1);
  const h = figuraDeTropa('hoplitas_ciudadanos', 0x3366cc)!;
  ponerPostura(h, 'hoplitas_ciudadanos', false, 0.2);
  const z = pieza(h, 'brazoDLucha').position.z;
  expect([pieza(h, 'brazoD').visible, pieza(h, 'brazoDLucha').visible]).toEqual([false, true]);
  ponerPostura(h, 'hoplitas_ciudadanos', false, 1);
  expect(pieza(h, 'brazoDLucha').position.z).toBeGreaterThan(z);
});

test('en el muro, la 1.ª fila adelanta el escudo y lo corre hacia el vecino de su izquierda (+x); la 2.ª lo sube; la lanza, en alto', () => {
  const g = figuraDeTropa('hoplitas_ciudadanos', 0x3366cc)!, escudo = pieza(g, 'brazoI'), antes = escudo.position.clone();
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 0);
  expect(escudo.position.z).toBeGreaterThan(antes.z);
  expect(escudo.position.x).toBeGreaterThan(antes.x);
  expect(pieza(g, 'brazoDLucha').visible).toBe(true);
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 1);
  expect(escudo.position.y).toBeGreaterThan(antes.y);
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 3);
  expect(pieza(g, 'brazoD').visible).toBe(true);
});

test('de lejos, una sola pieza; de cerca, otra vez las que se mueven', () => {
  for (const id of [...A_PIE, 'companeros']) {
    const g = figuraDeTropa(id, 0x3366cc)!;
    ponerPostura(g, id, false, 0, null, undefined, null, null, false, null, 0, true);
    expect(g.children.filter((o) => o.visible).map((o) => o.name), id).toEqual(['lejos']);
    ponerPostura(g, id, false, 0);
    expect(pieza(g, 'lejos').visible, id).toBe(false);
  }
});

test('los compañeros: caballo con cuatro patas que trotan, la lanza en la derecha que se baja al golpear, y cabecean', () => {
  const g = figuraDeTropa('companeros', 0x3366cc)!, arma = pieza(g, 'arma');
  expect(g.children.length).toBe(7);
  g.updateMatrixWorld(true);
  expect(centro(arma).x).toBeLessThan(0);
  ponerPostura(g, 'companeros', false, 0, null, { fase: 1, velocidad: 8 });
  expect(pieza(g, 'pata0').rotation.x).not.toBe(0);
  const reposo = arma.rotation.x;
  ponerPostura(g, 'companeros', false, 1);
  expect(arma.rotation.x).toBeGreaterThan(reposo);
  expect(cabecea('companeros')).toBe(true);
});

test('una figura por dueño: el mismo color comparte geometrías, otro no', () => {
  const geo = (c: number) => (pieza(figuraDeTropa('espartiatas', c)!, 'cuerpo') as THREE.Mesh).geometry;
  expect(geo(0x3366cc)).toBe(geo(0x3366cc));
  expect(geo(0x3366cc)).not.toBe(geo(0xc8402f));
});
