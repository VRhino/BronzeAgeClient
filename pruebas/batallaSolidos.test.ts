// Los sólidos de las batallas por individuos (docs/Batallas_Por_Individuos.md §5): `choca`, `sacar` y `despejado` contra cajas giradas y tramos, y, en la
// aldea de trigo de nivel 1, que el A* (rejilla de 1 m) y los sólidos dejan abiertos todos los huecos de 3 m o más.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { trazadoDeAldea } from '../src/batalla/campo/aldea';
import { estampar, refinar, SUELO, type Rejilla, type Trazado } from '../src/batalla/campo/pueblo';
import { buscarCamino, sueloEn } from '../servidor-batalla/camino';
import { CELDA_CAMINO } from '../servidor-batalla/campoAparte';
import { choca, despejado, sacar, solidosDe } from '../servidor-batalla/solidos';

const LADO = 1200;
const libre = (celda: number): Rejilla => ({ lado: LADO, celda, n: Math.ceil(LADO / celda), celdas: new Uint8Array(Math.ceil(LADO / celda) ** 2) });
/** Un punto delante de la puerta de un campamento, a 10 m: la puerta da a la aldea por el eje de la planta más cercano. */
const delanteDe = (cm: { centro: { x: number; y: number }; eje: { x: number; y: number }; lado: number }, c: { x: number; y: number }) => {
  const u = cm.eje, v = { x: -u.y, y: u.x }, dx = cm.centro.x - c.x, dy = cm.centro.y - c.y, px = dx * u.x + dy * u.y, py = dx * v.x + dy * v.y;
  const d = Math.abs(px) >= Math.abs(py) ? { x: -Math.sign(px) * u.x, y: -Math.sign(px) * u.y } : { x: -Math.sign(py) * v.x, y: -Math.sign(py) * v.y };
  return { x: cm.centro.x + d.x * (cm.lado / 2 + 10), y: cm.centro.y + d.y * (cm.lado / 2 + 10) };
};
const traz = (parcial: Partial<Trazado>) => ({ casas: [], cerca: [], extraccion: null, campamentos: { atacante: { tramos: [] }, defensor: { tramos: [] } }, ...parcial }) as unknown as Trazado;

describe('choca, sacar y despejado', () => {
  // una caja de 10 × 4 girada 45°, en (20, 0), un tramo vertical en x = −10 de y = −5 a 5, y un charco de agua en la celda de zonas de (0, 50)
  const zonas = libre(4);
  zonas.celdas[Math.floor((50 + LADO / 2) / 4) * zonas.n + Math.floor((0 + LADO / 2) / 4)] = SUELO.noSePisa;
  const s = solidosDe(traz({ casas: [{ x: 20, y: 0, ancho: 10, fondo: 4, giro: Math.PI / 4 }], cerca: [{ a: { x: -10, y: -5 }, b: { x: -10, y: 5 } }] }), zonas);

  test('choca: dentro de la caja, justo dentro y fuera del radio; el tramo; el agua', () => {
    expect(choca(s, { x: 20, y: 0 }, 0.3)).toBe(true);
    // la caja girada 45°: su eje largo sube en diagonal; el punto (20 + 5·cos45 + 0,2, ...) en la punta cae fuera del radio 0,1 pero dentro de 0,5
    const punta = { x: 20 + 5 * Math.SQRT1_2, y: 5 * Math.SQRT1_2 };
    expect(choca(s, { x: punta.x + 0.2 * Math.SQRT1_2, y: punta.y + 0.2 * Math.SQRT1_2 }, 0.1)).toBe(false);
    expect(choca(s, { x: punta.x + 0.2 * Math.SQRT1_2, y: punta.y + 0.2 * Math.SQRT1_2 }, 0.3)).toBe(true);
    // sin giro, el mismo punto en (25, 0) sí estaría dentro de una caja sin girar: la girada lo deja libre
    expect(choca(s, { x: 25, y: 0 }, 0.3)).toBe(false);
    expect(choca(s, { x: -10.2, y: 0 }, 0.3)).toBe(true);
    expect(choca(s, { x: -10.5, y: 0 }, 0.3)).toBe(false);
    expect(choca(s, { x: -10, y: 5.2 }, 0.3)).toBe(true);
    expect(choca(s, { x: 1, y: 51 }, 0.3)).toBe(true);
    expect(choca(s, { x: 1, y: 47.9 }, 0.3)).toBe(true); // el radio llega a la celda de agua (que empieza en y = 48)
    expect(choca(s, { x: 1, y: 47.5 }, 0.3)).toBe(false);
  });

  test('sacar: un punto libre se queda; uno dentro sale al libre más cercano', () => {
    const libreP = { x: 5, y: 5 };
    expect(sacar(s, libreP, 0.3)).toBe(libreP);
    const q = sacar(s, { x: -10.05, y: 0 }, 0.3);
    expect(choca(s, q, 0.3)).toBe(false);
    expect(Math.hypot(q.x + 10.05, q.y)).toBeLessThan(0.45);
    const c = sacar(s, { x: 20, y: 0 }, 0.3);
    expect(choca(s, c, 0.3)).toBe(false);
    expect(Math.hypot(c.x - 20, c.y)).toBeLessThan(2.6);
  });

  test('despejado: pasa de largo, cruza un tramo, roza una esquina de la caja', () => {
    expect(despejado(s, { x: -20, y: 10 }, { x: 0, y: 10 }, 0.3)).toBe(true);
    expect(despejado(s, { x: -20, y: 0 }, { x: 0, y: 0 }, 0.3)).toBe(false);
    // junto al extremo del tramo: pasa a 0,5 de (−10, 5) con radio 0,3 y no con 0,6
    expect(despejado(s, { x: -20, y: 5.5 }, { x: 0, y: 5.5 }, 0.3)).toBe(true);
    expect(despejado(s, { x: -20, y: 5.5 }, { x: 0, y: 5.5 }, 0.6)).toBe(false);
    // la caja: su esquina de más arriba, a (20 + 5·cos45 − 2·sin45, ...)
    const e = { x: 20 + 5 * Math.SQRT1_2 - 2 * Math.SQRT1_2, y: 5 * Math.SQRT1_2 + 2 * Math.SQRT1_2 };
    expect(despejado(s, { x: e.x - 10, y: e.y + 0.5 }, { x: e.x + 10, y: e.y + 0.5 }, 0.3)).toBe(true);
    expect(despejado(s, { x: e.x - 10, y: e.y + 0.5 }, { x: e.x + 10, y: e.y + 0.5 }, 0.8)).toBe(false);
    expect(despejado(s, { x: 0, y: 40 }, { x: 0, y: 60 }, 0.3)).toBe(false); // por el agua
  });
});

describe('la aldea de trigo de nivel 1', () => {
  const trigo1 = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 1, recurso: 'trigo', cultivo: 'trigo' });
  const ejes = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, { x: Math.cos(1), y: Math.sin(1) }];

  test.each(ejes)('A* de %o: los huecos de 3 m o más quedan abiertos, por el campamento, la granja del centro y la calle', (eje) => {
    const spawns = { atacante: { x: eje.x * 275, y: eje.y * 275 }, defensor: { x: -eje.x * 275, y: -eje.y * 275 }, eje, puntos: [], giro: 0, distancia: 275, radio: 25 };
    const t = trazadoDeAldea(trigo1, spawns as never)!, r = refinar(libre(4), CELDA_CAMINO), s = solidosDe(t, libre(4));
    estampar(t, r);
    // todo sitio donde cabe un círculo de 1,5 m de radio (3 m de paso) es suelo libre de la rejilla del A*
    let cerrados = 0;
    for (let x = t.centro.x - 120; x <= t.centro.x + 120; x += 0.5) for (let y = t.centro.y - 120; y <= t.centro.y + 120; y += 0.5) {
      if (!choca(s, { x, y }, 1.5) && sueloEn(r, { x, y }) === SUELO.noSePisa) cerrados++;
    }
    expect(cerrados).toBe(0);
    // la puerta de cada campamento: de la placa al centro del campamento, y a las cuatro aberturas de la granja del centro
    // los ejes de la planta: la aldea va girada
    const k = t.planta!.metrosPorUl, u = t.campamentos.atacante.eje, v = { x: -u.y, y: u.x };
    for (const l of ['atacante', 'defensor'] as const) {
      expect(despejado(s, delanteDe(t.campamentos[l], t.centro), t.campamentos[l].centro, 0.3), `${l} despejado`).toBe(true);
      expect(buscarCamino(r, t.banderas[l], t.campamentos[l].centro, 400), `${l} A*`).not.toBeNull();
    }
    for (const d of [u, { x: -u.x, y: -u.y }, v, { x: -v.x, y: -v.y }]) {
      const fuera = { x: t.centro.x + d.x * 4.5 * k, y: t.centro.y + d.y * 4.5 * k };
      expect(despejado(s, fuera, t.centro, 0.3), 'abertura despejada').toBe(true);
      expect(buscarCamino(r, fuera, t.centro, 400), 'abertura A*').not.toBeNull();
    }
    // y de una placa a la otra por las calles
    expect(buscarCamino(r, t.banderas.atacante, t.banderas.defensor, 400)).not.toBeNull();
  });

  test('choca: ~900 puntos al azar', () => {
    const eje = ejes[2]!, spawns = { atacante: { x: eje.x * 275, y: eje.y * 275 }, defensor: { x: -eje.x * 275, y: -eje.y * 275 }, eje, puntos: [], giro: 0, distancia: 275, radio: 25 };
    const t = trazadoDeAldea(trigo1, spawns as never)!, s = solidosDe(t, libre(4));
    let semilla = 7;
    const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    const ps = Array.from({ length: 900 }, () => ({ x: t.centro.x + (azar() - 0.5) * 240, y: t.centro.y + (azar() - 0.5) * 240 }));
    const t0 = performance.now();
    let n = 0;
    for (let rep = 0; rep < 100; rep++) for (const p of ps) if (choca(s, p, 0.4)) n++;
    const ms = performance.now() - t0;
    console.log(`choca: ${((900 * 100) / ms).toFixed(0)} llamadas/ms, ${n / 100} de 900 chocan`);
    expect(n).toBeGreaterThan(0);
  });
});
