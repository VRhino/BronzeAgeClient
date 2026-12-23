// El jinete sobre su caballo de la batalla del navegador: el cuerpo del caballo mide lo que el servidor le da y el aire sigue a la velocidad.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { caballo } from '../src/batalla/figurasComun';
import { aireDe, cabecea, cabeceoDe, figuraDeTropa, LARGO_CABALLO_M, ponerPostura, vaLiso } from '../src/batalla/figurasTropa';

const M_POR_UNIDAD = 1.8 / 0.136;

describe('caballería de la batalla', () => {
  test('el aire: quieto, trote y galope según la velocidad', () => {
    expect([0, 0.2, 2, 4.9, 5, 9].map(aireDe)).toEqual(['quieto', 'quieto', 'trote', 'trote', 'galope', 'galope']);
  });

  test('el cuerpo del caballo mide 1,6 m y el jinete va encima; las patas se mueven al andar y quietas no', () => {
    const g = figuraDeTropa('exploradores_caballo', 0xd8b020)!;
    const cuerpo = mergeGeometries(caballo(0x99633a, 0x3a2416, 8).slice(0, 3))!; // el cuerpo, sin cuello, cabeza ni cola
    cuerpo.computeBoundingBox();
    expect(cuerpo.boundingBox!.getSize(new THREE.Vector3()).z * M_POR_UNIDAD).toBeCloseTo(LARGO_CABALLO_M, 1);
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

test('los escaramuzadores con jabalina: al tirar la blanden sobre el hombro, de punta al frente, en vez de voltearla como la honda', () => {
  const g = figuraDeTropa('escaramuzadores_jabalina', 0x3366cc)!, arma = g.getObjectByName('arma')!;
  ponerPostura(g, 'escaramuzadores_jabalina', false, 0, 0);
  expect(arma.rotation.order).toBe('XYZ');
  expect(arma.rotation.x).toBeCloseTo(Math.PI / 2 - 0.35);
  expect(arma.position.y).toBeCloseTo(0.1);
});

test('los arqueros: el arco y el carcaj, sin arma en la mano que se mueva', () => {
  const g = figuraDeTropa('arqueros', 0x3366cc)!;
  expect(g.children.filter((o) => o.name === 'cuerpo')).toHaveLength(4);
  expect(g.getObjectByName('arma')).toBeUndefined();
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
  const ids = ['inmortales', 'arqueros_escitas', 'honderos_rodios'];
  const piezas = ids.map((id) => figuraDeTropa(id, 0x3366cc)!.children.length);
  expect(piezas).toEqual([9, 8, 7]);
});
