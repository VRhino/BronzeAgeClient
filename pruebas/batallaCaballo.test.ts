// El jinete sobre su caballo de la batalla del navegador: el cuerpo del caballo mide lo que el servidor le da y el aire sigue a la velocidad.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { aireDe, cabecea, cabeceoDe, figuraDeTropa, LARGO_CABALLO_M, ponerPostura, vaLiso } from '../src/batalla/figurasTropa';

const M_POR_UNIDAD = 1.8 / 0.136;

describe('caballería de la batalla', () => {
  test('el aire: quieto, trote y galope según la velocidad', () => {
    expect([0, 0.2, 2, 4.9, 5, 9].map(aireDe)).toEqual(['quieto', 'quieto', 'trote', 'trote', 'galope', 'galope']);
  });

  test('el cuerpo del caballo mide 1,6 m y el jinete va encima; las patas se mueven al andar y quietas no', () => {
    const g = figuraDeTropa('exploradores_caballo', 0xd8b020)!;
    const cuerpo = (g.children.find((o) => o.name === 'monta') as THREE.Mesh).geometry;
    cuerpo.computeBoundingBox();
    expect(cuerpo.boundingBox!.getSize(new THREE.Vector3()).z * M_POR_UNIDAD).toBeCloseTo(LARGO_CABALLO_M, 5);
    const cabeza = new THREE.Box3().setFromObject(g).max.y * M_POR_UNIDAD;
    expect(cabeza).toBeGreaterThan(2);
    const pata = g.children.find((o) => o.name === 'pata0')!;
    expect(pata.rotation.x).toBe(0);
    ponerPostura(g, 'exploradores_caballo', false, 0, null, { fase: 1, velocidad: 8 });
    expect(pata.rotation.x).not.toBe(0);
    ponerPostura(g, 'exploradores_caballo', false, 0, null, { fase: 1, velocidad: 0 });
    expect(pata.rotation.x).toBe(0);
  });
});

test('la lanza de la milicia luchando: bajada al frente según el golpe, con su giro puesto de una vez', () => {
  const g = figuraDeTropa('milicia_lanceros', 0x3366cc)!, arma = g.getObjectByName('arma')!;
  ponerPostura(g, 'milicia_lanceros', false, 0.5);
  expect(arma.rotation.x).toBeCloseTo(0.15 + 0.9 + 0.5 * 0.5);
  expect(arma.quaternion.angleTo(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15 + 0.9 + 0.25, 0, 0)))).toBeCloseTo(0);
  ponerPostura(g, 'milicia_lanceros', false, 0);
  expect(arma.rotation.x).toBeCloseTo(0.15);
});

test('los lanceros con escudo de mimbre: figura propia con el escudo, y bajan la lanza como la milicia', () => {
  const g = figuraDeTropa('lanceros_mimbre', 0x3366cc)!;
  expect(g.children.length).toBe(6);
  ponerPostura(g, 'lanceros_mimbre', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(0.15 + 0.9 + 0.5 * 0.5);
});

test('los espadachines de cobre: figura propia con su espada, que golpea de tajo (sin bajarla al frente como las lanzas)', () => {
  const g = figuraDeTropa('espadachines_cobre', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'arma')).toHaveLength(3);
  ponerPostura(g, 'espadachines_cobre', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(-0.1 + 1.5 * 0.5);
});

test('los hacheros ligeros: figura propia con rodela y hacha, que golpea de tajo', () => {
  const g = figuraDeTropa('hacheros_ligeros', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'arma')).toHaveLength(2);
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(4);
  ponerPostura(g, 'hacheros_ligeros', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(0.2 + 1.6 * 0.5);
});

test('los lanceros pesados: escudo de torre y casco, y bajan la lanza como la milicia', () => {
  const g = figuraDeTropa('lanceros_pesados', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(2);
  ponerPostura(g, 'lanceros_pesados', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(0.15 + 0.9 + 0.5 * 0.5);
});

test('los hacheros armados: coraza, casco y hacha doble, que golpea de tajo', () => {
  const g = figuraDeTropa('hacheros_armados', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'arma')).toHaveLength(2);
  ponerPostura(g, 'hacheros_armados', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(0.1 + 1.7 * 0.5);
});

test('los escaramuzadores con jabalina: al tirar la blanden sobre el hombro, de punta al frente, en vez de voltearla como la honda', () => {
  const g = figuraDeTropa('escaramuzadores_jabalina', 0x3366cc)!, arma = g.getObjectByName('arma')!;
  ponerPostura(g, 'escaramuzadores_jabalina', false, 0, 0);
  expect(arma.rotation.order).toBe('XYZ');
  expect(arma.rotation.x).toBeCloseTo(Math.PI / 2 - 0.35);
  expect(arma.position.y).toBeCloseTo(0.1);
});

test('los espadachines de bronce: casco y escudo, y el tajo de los de cobre', () => {
  const g = figuraDeTropa('espadachines_bronce', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(2);
  ponerPostura(g, 'espadachines_bronce', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(-0.1 + 1.5 * 0.5);
});

test('los arqueros: el arco y el carcaj, sin arma en la mano que se mueva', () => {
  const g = figuraDeTropa('arqueros', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(4);
  expect(g.getObjectByName('arma')).toBeUndefined();
});

test('los guerreros filisteos: corona de plumas, escudo redondo con bollón y espada larga, con el tajo de los espadachines', () => {
  const g = figuraDeTropa('guerreros_filisteos', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(4);
  ponerPostura(g, 'guerreros_filisteos', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(-0.1 + 1.5 * 0.5);
});

test('los shardana: casco con cuernos y bola, escudo redondo con bollón y espada larga, con el tajo de los espadachines', () => {
  const g = figuraDeTropa('shardana', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(5);
  ponerPostura(g, 'shardana', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(-0.1 + 1.5 * 0.5);
});

test('los hequetai: panoplia con cuello alto y hombreras, casco con cresta, espada larga y escudo en ocho (0.271.54)', () => {
  const g = figuraDeTropa('hequetai', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(6);
  ponerPostura(g, 'hequetai', false, 0.5);
  expect(g.getObjectByName('arma')!.rotation.x).toBeCloseTo(-0.1 + 1.5 * 0.5);
});

test('los jinetes asirios: a caballo, con la gualdrapa y el casco cónico, que botan con el caballo', () => {
  const g = figuraDeTropa('jinetes_asirios', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const montas = (x: THREE.Group) => x.children.filter((o) => o.name === 'monta');
  expect(montas(g)).toHaveLength(montas(base).length + 2);
  ponerPostura(g, 'jinetes_asirios', false, 0, null, { fase: 1, velocidad: 8 });
  expect(montas(g).at(-1)!.position.y).toBeGreaterThan(0);
});

test('los jinetes escitas: a caballo, con el gorro picudo y el gorito, y el arco en la mano en vez de la lanza', () => {
  const g = figuraDeTropa('jinetes_escitas', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const de = (x: THREE.Group, n: string) => x.children.filter((o) => o.name === n);
  expect(de(g, 'monta')).toHaveLength(de(base, 'monta').length + 2);
  expect(de(g, 'arma')).toHaveLength(2);
  // el arco es más corto que la lanza: no sube tanto desde la mano
  const alto = (x: THREE.Group) => Math.max(...de(x, 'arma').map((o) => ((o as THREE.Mesh).geometry.computeBoundingBox(), (o as THREE.Mesh).geometry.boundingBox!.max.y)));
  expect(alto(g)).toBeLessThan(alto(base));
});

test('los pródromos: a caballo, con el pétaso y una lanza más larga que la de las demás', () => {
  const g = figuraDeTropa('prodromos', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const de = (x: THREE.Group, n: string) => x.children.filter((o) => o.name === n);
  expect(de(g, 'monta')).toHaveLength(de(base, 'monta').length + 1);
  const alto = (x: THREE.Group) => Math.max(...de(x, 'arma').map((o) => ((o as THREE.Mesh).geometry.computeBoundingBox(), (o as THREE.Mesh).geometry.boundingBox!.max.y)));
  expect(alto(g)).toBeGreaterThan(1.5 * alto(base));
});

test('la caballería asiria: el caballo acorazado, más tapado que el de los jinetes asirios, y el jinete con coraza y casco', () => {
  const g = figuraDeTropa('caballeria_asiria', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const montas = (x: THREE.Group) => x.children.filter((o) => o.name === 'monta');
  expect(montas(g)).toHaveLength(montas(base).length + 3);
});

test('la caballería tesalia: a caballo, con la capa y el casco beocio', () => {
  const g = figuraDeTropa('caballeria_tesalia', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const montas = (x: THREE.Group) => x.children.filter((o) => o.name === 'monta');
  expect(montas(g)).toHaveLength(montas(base).length + 2);
});

test('la caballería noble persa, pesada: barda, petral, coraza y tiara', () => {
  const g = figuraDeTropa('caballeria_noble_persa', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const montas = (x: THREE.Group) => x.children.filter((o) => o.name === 'monta');
  expect(montas(g)).toHaveLength(montas(base).length + 4);
});

test('los compañeros: a caballo, con la piel de leopardo, la coraza de lino, la capa y el casco frigio', () => {
  const g = figuraDeTropa('companeros', 0x3366cc)!, base = figuraDeTropa('exploradores_caballo', 0x3366cc)!;
  const montas = (x: THREE.Group) => x.children.filter((o) => o.name === 'monta');
  expect(montas(g)).toHaveLength(montas(base).length + 4);
});

test('los arqueros de arco compuesto: el arco en M con las puntas hacia delante, casco y coselete, sin arma en la mano', () => {
  const g = figuraDeTropa('arqueros_compuesto', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(7);
  expect(g.getObjectByName('arma')).toBeUndefined();
  // las puntas, más adelante que los brazos: el arco se vuelve hacia delante en los extremos
  const caja = (i: number) => new THREE.Box3().setFromObject(g.children.filter((o) => o.name === 'cuerpo')[i]!);
  expect(caja(1).max.z).toBeGreaterThan(caja(0).min.z + 0.01);
});

test('el carro de guerra: dos caballos que trotan, la caja con sus ruedas y dos hombres, el arquero con su arco, y unos 3 m de largo', () => {
  const g = figuraDeTropa('carros_guerra', 0x3366cc)!;
  expect(g.children.filter((o) => o.name.startsWith('pata'))).toHaveLength(8);
  const largo = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).z * M_POR_UNIDAD;
  expect(largo).toBeGreaterThan(2.7);
  expect(largo).toBeLessThan(3.5);
  ponerPostura(g, 'carros_guerra', false, 0, null, { fase: 1, velocidad: 8 });
  expect(g.getObjectByName('pata0')!.rotation.x).not.toBe(0);
  // el carro no bota ni se mece al andar: va liso (Víctor, 2026-12-20)
  expect(g.children.filter((o) => o.name === 'monta').every((o) => o.position.y === 0)).toBe(true);
  expect([vaLiso('carros_guerra'), vaLiso('milicia_lanceros'), vaLiso('exploradores_caballo')]).toEqual([true, false, false]);
  expect(g.getObjectByName('arma')).toBeUndefined(); // el arco va con el arquero, bota con el carro
});

test('los montados cabecean adelante y atrás al galope (Víctor, 0.271.50), más que al trote y nada quietos; los carros y la infantería, no', () => {
  const tope = (v: number) => Math.max(...Array.from({ length: 200 }, (_, i) => Math.abs(cabeceoDe(i * 0.1, v))));
  expect(tope(0)).toBe(0);
  expect(tope(9)).toBeGreaterThan(tope(2));
  expect(tope(2)).toBeGreaterThan(0);
  expect(cabecea('companeros')).toBe(true);
  expect(cabecea('carros_guerra')).toBe(false);
  expect(cabecea('espadachines_bronce')).toBe(false);
});

test('peltastas, ificrates y agrianos: su figura con el haz y la jabalina; las peltas con su pelta (Víctor, 0.271.60)', () => {
  for (const id of ['peltastas', 'peltastas_ificrates', 'agrianos']) {
    const g = figuraDeTropa(id, 0x3366cc)!;
    expect(g.children.filter((o) => o.name === 'haz')).toHaveLength(3);
    expect(g.children.filter((o) => o.name === 'arma')).toHaveLength(2);
  }
  expect(figuraDeTropa('peltastas', 0x3366cc)!.children).toHaveLength(9);
  expect(figuraDeTropa('peltastas_ificrates', 0x3366cc)!.children).toHaveLength(10);
  expect(figuraDeTropa('agrianos', 0x3366cc)!.children).toHaveLength(9);
});

test('las que quedaban, cada una con su figura (Víctor, 0.271.61)', () => {
  const ids = ['hoplitas_ciudadanos', 'epilektoi', 'espartiatas', 'hipaspistas', 'falangitas', 'inmortales', 'arqueros_escitas', 'honderos_rodios'];
  const piezas = ids.map((id) => figuraDeTropa(id, 0x3366cc)!.children.length);
  expect(piezas).toEqual([7, 8, 10, 7, 8, 9, 8, 7]);
});

test('la sarisa de los falangitas: andando, derecha; formados, tendida en las dos primeras filas y alzada en las de atrás', () => {
  const g = figuraDeTropa('falangitas', 0x3366cc)!, arma = g.getObjectByName('arma')!;
  ponerPostura(g, 'falangitas', false, 0);
  expect(arma.rotation.x).toBeCloseTo(0.05, 5);
  for (const [fila, desde, hasta] of [[0, 1.4, 1.6], [1, 1.4, 1.6], [2, 0.5, 0.7], [5, 0.5, 0.7]] as const) {
    ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila);
    expect(arma.rotation.x).toBeGreaterThan(desde);
    expect(arma.rotation.x).toBeLessThan(hasta);
  }
  // en cuadro, las 4 primeras filas tendida desde sus manos, cada una más larga que la de delante; la 5.ª y la 6.ª, alzada en abanico
  const largos = [0, 1, 2, 3].map((fila) => {
    ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila, true);
    expect(arma.rotation.x).toBeGreaterThan(1.3);
    expect(arma.position.z).toBe(0.004);
    return arma.scale.y;
  });
  expect(largos).toEqual([...largos].sort((a, b) => a - b));
  expect(new Set(largos).size).toBe(4);
  const alzadas = [4, 5].map((fila) => (ponerPostura(g, 'falangitas', false, 0, null, undefined, null, fila, true), arma.rotation.x));
  expect(alzadas[0]).toBeLessThan(1.2);
  expect(alzadas[1]).toBeLessThan(alzadas[0]!);
  expect(alzadas[1]).toBeGreaterThan(0.5);
  expect(arma.scale.y).toBe(1);
});
