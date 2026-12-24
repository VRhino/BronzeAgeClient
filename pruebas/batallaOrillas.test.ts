// Las orillas de la batalla (`src/batalla/orillas.ts`): la distancia al agua, y las piedras y los juncos junto al agua, sin juncos en la playa y
// nada en lo construido.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { generarCampo, recortar, type Campo, type Mundo } from '../src/batalla/campo/generador';
import { distanciaAlAgua, ORILLA, piedrasYJuncos } from '../src/batalla/orillas';
import { GEO, TIPOS_DE_MATA } from '../src/mundo3d/matas';

function mundo(marAlEste: boolean): Mundo {
  const agua = (x: number) => marAlEste && x >= 100;
  return {
    ancho: 200, alto: 200, alturaEn: () => 100, aguaEn: (x) => agua(x), marEn: (x) => agua(x), celda: 4,
    terrenoCelda: (i) => (agua((i + 0.5) * 4) ? 1 : 3), bosqueCelda: () => 0, fertilidadCelda: () => 128,
    rios: marAlEste ? [] : [{ puntos: [{ x: 100, y: 0 }, { x: 100, y: 100 }, { x: 100, y: 200 }], vados: [] }],
  };
}

const TAMANOS = [0.35, 0.3, 0.9, 1.3, 0.5];
function piezas(c: Campo, sinNada: (x: number, z: number) => boolean = () => false) {
  const g = piedrasYJuncos(c, new THREE.MeshBasicMaterial(), TAMANOS, sinNada), r: Record<string, { x: number; z: number }[]> = { junco: [], piedra: [] };
  for (const m of g.children as THREE.InstancedMesh[]) {
    const tipo = TIPOS_DE_MATA[GEO.indexOf(m.geometry)]!;
    const mt = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mt); p.setFromMatrixPosition(mt); r[tipo]!.push({ x: p.x, z: p.z }); }
  }
  return r;
}

describe('las orillas de la batalla', { timeout: 30_000 }, () => {
  const rio = generarCampo(recortar(mundo(false), { x: 100, y: 100 }), { atacante: null, defensor: null });
  const costa = generarCampo(recortar(mundo(true), { x: 100, y: 100 }), { atacante: null, defensor: null });

  test('la distancia al agua es 0 en el agua y crece hacia tierra', () => {
    const d = distanciaAlAgua(rio), n = rio.nAlturas;
    for (let k = 0; k < n * n; k++) if (!Number.isNaN(rio.lamina[k]!)) expect(d[k]).toBe(0);
    expect(d.reduce((a, v) => (Number.isFinite(v) ? Math.max(a, v) : a), 0)).toBeGreaterThan(100);
  });

  test('el río lleva juncos y piedras en sus orillas, y solo ahí', () => {
    const r = piezas(rio), d = distanciaAlAgua(rio), n = rio.nAlturas;
    expect(r.junco!.length).toBeGreaterThan(50);
    expect(r.piedra!.length).toBeGreaterThan(50);
    for (const a of [...r.junco!, ...r.piedra!]) {
      const i = Math.round((a.x + rio.lado / 2) / rio.pasoAlturas), j = Math.round((a.z + rio.lado / 2) / rio.pasoAlturas);
      expect(d[j * n + i]).toBeLessThanOrEqual(ORILLA.piedras);
    }
  });

  test('la playa del mar, piedras sueltas y ningún junco', () => {
    const r = piezas(costa);
    expect(r.piedra!.length).toBeGreaterThan(0);
    expect(r.junco).toHaveLength(0);
  });

  test('nada donde está construido', () => {
    const r = piezas(rio, (x) => x < 0);
    for (const a of [...r.junco!, ...r.piedra!]) expect(a.x).toBeGreaterThanOrEqual(-ORILLA.paso);
  });
});
