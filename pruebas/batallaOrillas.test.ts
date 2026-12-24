// Las orillas de la batalla (`src/batalla/orillas.ts`): la distancia al agua, y las piedras y los juncos junto al agua, sin juncos en la playa y
// nada en lo construido.
import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { generarCampo, recortar, type Campo, type Mundo } from '../src/batalla/campo/generador';
import { distanciaAlAgua, distanciasDe, ORILLA, piedrasYJuncos, sinJunco } from '../src/batalla/orillas';
import { laminaDeLaVista } from '../src/batalla/agua';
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
      // (los tallos de una mata, hasta un metro más allá)
      expect(d[j * n + i]).toBeLessThanOrEqual(ORILLA.piedras + 1);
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

  // un mar de costa torcida, que no cae en las celdas del recorte: ahí la marca de mar por celdas fallaba en la orilla
  const enElMar = (x: number, y: number) => x + 0.35 * (y - 100) >= 103.7;
  const torcida = generarCampo(recortar({ ...mundo(true), aguaEn: enElMar, marEn: enElMar, terrenoCelda: (i, j) => (enElMar((i + 0.5) * 4, (j + 0.5) * 4) ? 1 : 3) }, { x: 100, y: 100 }), { atacante: null, defensor: null });

  test('ningún junco en el mar ni a menos de `ORILLA.playa` de él: ni los de la orilla ni los de la decoración del generador', () => {
    const c = torcida, n = c.nAlturas, mar: { x: number; z: number }[] = [];
    for (let k = 0; k < n * n; k++) {
      const x = -c.lado / 2 + (k % n) * c.pasoAlturas, z = -c.lado / 2 + Math.floor(k / n) * c.pasoAlturas;
      if (!Number.isNaN(c.lamina[k]!) && enElMar(c.recorte.centro.x + x / c.escala, c.recorte.centro.y + z / c.escala) && Math.abs(x) < 400 && Math.abs(z) < 400) mar.push({ x, z });
    }
    const alMar = (a: { x: number; z: number }) => Math.min(...mar.map((m) => Math.hypot(m.x - a.x, m.z - a.z)));
    const JUNCO = TIPOS_DE_MATA.indexOf('junco'), deco: { x: number; z: number }[] = [];
    for (let k = 0; k < c.decoracion.length / 5; k++) {
      const a = { x: c.decoracion[5 * k]!, z: c.decoracion[5 * k + 1]! };
      if (c.decoracion[5 * k + 2] === JUNCO && Math.abs(a.x) < 380 && Math.abs(a.z) < 380) deco.push(a);
    }
    // el generador sí los pone junto al mar: los quita la vista
    expect(deco.some((a) => alMar(a) < ORILLA.playa)).toBe(true);
    for (const a of [...deco.filter((a) => !sinJunco(c, a.x, a.z)), ...piezas(c).junco!.filter((a) => Math.abs(a.x) < 380 && Math.abs(a.z) < 380)])
      expect(alMar(a)).toBeGreaterThanOrEqual(ORILLA.playa - 3);
  });

  test('la lámina que se pinta llega a las cuatro esquinas de cada cuadro con agua, y su orilla pasa entre el agua y la tierra', () => {
    for (const c of [rio, torcida]) {
      const { lamina, orilla } = laminaDeLaVista(c), n = c.nAlturas, agua = (k: number) => !Number.isNaN(c.lamina[k]!);
      const { aTierra, alAgua } = distanciasDe(c);
      let sinLamina = 0, malAgua = 0, malTierra = 0;
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        const q = [j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1];
        if (q.some(agua) && q.some((k) => Number.isNaN(lamina[k]!))) sinLamina++;
      }
      for (let k = 0; k < n * n; k++) {
        // (en el agua, donde cubre; donde el suelo llega a la lámina, la corta)
        if (agua(k) && aTierra[k]! >= 3 * c.pasoAlturas && lamina[k]! - c.alturas[k]! > 0.1) malAgua += orilla[k]! > 0 ? 0 : 1;
        if (!agua(k) && alAgua[k]! >= 3 * c.pasoAlturas) malTierra += orilla[k]! < 0 ? 0 : 1;
      }
      expect({ sinLamina, malAgua, malTierra }).toEqual({ sinLamina: 0, malAgua: 0, malTierra: 0 });
    }
  });
});
