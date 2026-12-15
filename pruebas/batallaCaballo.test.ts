// El jinete sobre su caballo de la batalla del navegador: el cuerpo del caballo mide lo que el servidor le da y el aire sigue a la velocidad.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { aireDe, figuraDeTropa, LARGO_CABALLO_M, ponerPostura } from '../src/batalla/figurasTropa';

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
