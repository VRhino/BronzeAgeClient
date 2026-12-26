// La roca de las aldeas de mina y de cantera (`src/ciudad3d/macizo.ts`), en sus dos trazados y tres niveles: tapa su macizo, no se come la
// explanada, las rampas ni el llano, y en ella no hay árboles.
import { create } from '@bufbuild/protobuf';
import * as THREE from 'three';
import { expect, test } from 'vitest';
import { mapaDeMina, relieveDe } from '../src/batalla/campo/mina';
import { caraDelMacizo, enElRelieve, sueloSinRoca } from '../src/ciudad3d/macizo';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { idConTrazado } from './batalla/tickets';

const CASOS = (['cobre', 'piedra'] as const).flatMap((recurso) => (['a', 'b'] as const).flatMap((t) => [1, 2, 3].map((nivel) => [recurso, t, nivel] as const)));

test.each(CASOS)('la de %s, trazado %s, nivel %i', (recurso, trazado, nivel) => {
  const r = relieveDe(mapaDeMina(create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel, recurso }), idConTrazado(trazado))!);
  const g = caraDelMacizo({ ...r, muros: r.muros! }), p = g.getAttribute('position'), [u0, v0, u1, v1] = r.caja;

  // el centro de cada celda: en la roca, la cáscara encima y mirando arriba; en lo demás, nada encima. Árboles, solo fuera
  g.computeBoundingSphere();
  const malla = new THREE.Mesh(g), rayo = new THREE.Raycaster(), abajo = new THREE.Vector3(0, -1, 0);
  for (let u = u0 + 1.5; u < u1; u += 3) for (let v = v0 + 1.5; v < v1; v += 3) {
    rayo.set(new THREE.Vector3(u, 50, v), abajo);
    const clase = r.clase(u, v), choque = rayo.intersectObject(malla)[0]?.point.y;
    if (clase === 3) expect(choque, `roca en ${u},${v}`).toBeGreaterThan(4);
    else { expect(choque, `nada en ${u},${v}`).toBeUndefined(); expect(sueloSinRoca(r, u, v)).toBe(r.altura(u, v)); }
    if (clase > 0) expect(enElRelieve(r, u, v)).toBe(true);
  }
  expect(enElRelieve(r, 0, 0)).toBe(false);

  // y sus paredes no se salen de su línea más de 0,5 ul (2 m), sin contar las piedras del pie
  let fuera = 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    if (p.getY(i) > 3 && ![[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([a, b]) => r.clase(x + a!, z + b!) === 3)) fuera++;
  }
  expect(fuera).toBe(0);
  g.dispose();
});
