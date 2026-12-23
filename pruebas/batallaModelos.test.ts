// Las figuras de dibujo (Víctor, 2026-12-23): todas con las mismas comprobaciones (pocas piezas, el arma en la derecha (−x) y el escudo en
// la izquierda (+x), las piernas que andan, la pieza de lejos y los topes de triángulos), y una prueba por postura especial.
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { DIBUJO } from '../src/batalla/figurasDibujo';
import { cabecea, figuraDeTropa, ponerPostura } from '../src/batalla/figurasTropa';

const centro = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
const pieza = (g: THREE.Group, n: string) => g.getObjectByName(n)!;
const tris = (o: THREE.Object3D) => (o as THREE.Mesh).geometry.index!.count / 3;
const visibles = (g: THREE.Group) => g.children.filter((o) => o.visible);
const TOPES = { pie: { piezas: 7, cerca: 2200, lejos: 700 }, montada: { piezas: 6, cerca: 4500, lejos: 1500 }, carro: { piezas: 14, cerca: 9000, lejos: 3000 } };
const anda = (id: string, velocidad: number) => {
  const g = figuraDeTropa(id, 0x3366cc)!;
  ponerPostura(g, id, false, 0, null, { fase: 1, velocidad });
  return pieza(g, DIBUJO[id] === 'pie' ? 'piernaD' : 'pata0').rotation.x;
};

describe.each(Object.keys(DIBUJO))('%s', (id) => {
  const tope = TOPES[DIBUJO[id]!];

  test('pocas piezas, el arma en la derecha y el escudo en la izquierda', () => {
    const g = figuraDeTropa(id, 0x3366cc)!;
    g.updateMatrixWorld(true);
    expect(g.children.filter((o) => o.name !== 'lejos' && o.name !== 'haz').length).toBeLessThanOrEqual(tope.piezas);
    for (const n of ['brazoD', 'arma']) if (g.getObjectByName(n)) expect(centro(pieza(g, n)).x, n).toBeLessThan(0);
    if (g.getObjectByName('brazoI')) expect(centro(pieza(g, 'brazoI')).x).toBeGreaterThan(0);
  });

  test('las piernas, quietas paradas y moviéndose al andar', () => {
    expect(anda(id, 0)).toBe(0);
    expect(anda(id, 3)).not.toBe(0);
  });

  test('de lejos, una sola pieza; de cerca, otra vez las que se mueven', () => {
    const g = figuraDeTropa(id, 0x3366cc)!;
    ponerPostura(g, id, false, 0, null, undefined, null, null, false, null, 0, true);
    expect(visibles(g).map((o) => o.name)).toEqual(['lejos']);
    ponerPostura(g, id, false, 0);
    expect(pieza(g, 'lejos').visible).toBe(false);
  });

  test('los triángulos, bajo el tope de cerca y de lejos', () => {
    const g = figuraDeTropa(id, 0xc8402f)!;
    expect(visibles(g).reduce((n, o) => n + tris(o), 0)).toBeLessThanOrEqual(tope.cerca);
    expect(tris(pieza(g, 'lejos'))).toBeLessThanOrEqual(tope.lejos);
  });

  if (DIBUJO[id] === 'pie') test('el golpe: la lanza estoca en alto y adelantada; la espada o el hacha, de tajo', () => {
    const g = figuraDeTropa(id, 0x3366cc)!;
    if (!g.getObjectByName('brazoD')) return;
    if (g.getObjectByName('brazoDLucha')) {
      ponerPostura(g, id, false, 0.2);
      const z = pieza(g, 'brazoDLucha').position.z;
      expect([pieza(g, 'brazoD').visible, pieza(g, 'brazoDLucha').visible]).toEqual([false, true]);
      ponerPostura(g, id, false, 1);
      expect(pieza(g, 'brazoDLucha').position.z).toBeGreaterThan(z);
    } else {
      ponerPostura(g, id, false, 1);
      expect(pieza(g, 'brazoD').rotation.x).toBeGreaterThan(1);
    }
  });

  if (DIBUJO[id] === 'montada') test('el arma del jinete se baja al golpear', () => {
    const g = figuraDeTropa(id, 0x3366cc)!, arma = pieza(g, 'arma'), reposo = arma.rotation.x;
    ponerPostura(g, id, false, 1);
    expect(arma.rotation.x).toBeGreaterThan(reposo);
  });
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

test('la milicia de rodillas: solo la figura arrodillada, más baja, con la lanza casi tendida, que se adelanta al golpear', () => {
  const g = figuraDeTropa('milicia_lanceros', 0x3366cc)!, rodilla = pieza(g, 'rodilla');
  expect(rodilla.visible).toBe(false);
  ponerPostura(g, 'milicia_lanceros', true, 0);
  expect(visibles(g).map((o) => o.name)).toEqual(['rodilla']);
  g.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(rodilla), de = new THREE.Box3().setFromObject(pieza(g, 'cuerpo'));
  expect(caja.getSize(new THREE.Vector3()).z).toBeGreaterThan(caja.getSize(new THREE.Vector3()).y);
  expect(caja.max.y).toBeLessThan(de.max.y);
  const z = rodilla.position.z;
  ponerPostura(g, 'milicia_lanceros', true, 1);
  expect(rodilla.position.z).toBeGreaterThan(z);
  ponerPostura(g, 'milicia_lanceros', false, 0);
  expect(rodilla.visible).toBe(false);
});

test('la sarisa de los falangitas: andando, derecha; formados, tendida en las dos primeras filas y alzada en las de atrás', () => {
  const g = figuraDeTropa('falangitas', 0x3366cc)!, arma = pieza(g, 'arma');
  ponerPostura(g, 'falangitas', false, 0);
  expect(arma.rotation.x).toBeCloseTo(0.05, 5);
  for (const [fila, desde, hasta] of [[0, 1.4, 1.6], [1, 1.4, 1.6], [2, 0.5, 0.7], [5, 0.5, 0.7]] as const) {
    ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila);
    expect(arma.rotation.x).toBeGreaterThan(desde);
    expect(arma.rotation.x).toBeLessThan(hasta);
    expect(pieza(g, 'brazosLucha').visible).toBe(fila < 2);
  }
  // en cuadro, las 4 primeras filas tendida desde sus manos, cada una más larga que la de delante sin alargar los brazos; la 5.ª y la 6.ª, alzada en abanico
  const largos = [0, 1, 2, 3].map((fila) => {
    ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila, true);
    expect(arma.rotation.x).toBeGreaterThan(1.3);
    expect(pieza(g, 'brazosLucha').scale.y).toBe(1);
    return [arma.scale.y, arma.position.z];
  });
  expect(largos.map(([l]) => l)).toEqual(largos.map(([l]) => l).sort((a, b) => a! - b!));
  expect(new Set(largos.map(([l]) => l)).size).toBe(4);
  expect(new Set(largos.map(([, z]) => z)).size).toBe(1);
  const alzadas = [4, 5].map((fila) => (ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila, true), arma.rotation.x));
  expect(alzadas[0]).toBeLessThan(1.2);
  expect(alzadas[1]).toBeLessThan(alzadas[0]!);
  expect(alzadas[1]).toBeGreaterThan(0.5);
  expect(arma.scale.y).toBe(1);
});

test('los compañeros cabecean; la infantería, no', () => {
  expect(cabecea('companeros')).toBe(true);
  expect(cabecea('espadachines_bronce')).toBe(false);
});

test('una figura por dueño: el mismo color comparte geometrías, otro no', () => {
  const geo = (c: number) => (pieza(figuraDeTropa('espartiatas', c)!, 'cuerpo') as THREE.Mesh).geometry;
  expect(geo(0x3366cc)).toBe(geo(0x3366cc));
  expect(geo(0x3366cc)).not.toBe(geo(0xc8402f));
});
