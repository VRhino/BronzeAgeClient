// Las batallas por individuos, fase 2 (docs/Batallas_Por_Individuos.md §6.3): pegan los hombres que tienen un enemigo al alcance, solo la
// primera fila de frente; los enemigos no se solapan; un ataque por el flanco cuenta flanco; el bonus de carga, para los que llegan corriendo;
// y un 30 contra 30 de milicias de frente dura y causa bajas como en main.
import { describe, expect, test } from 'vitest';
import { sitiosDe } from '../src/batalla/soldados';
import { RADIO_A_PIE } from '../servidor-batalla/hombres';
import { fondo, frente, ladoTocado, paso, trabados, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: { ...cero, perforante: 10 }, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const INMORTAL: Tropa = { ...MILICIA, combate: { ...MILICIA.combate, vida: 1e9 } };

/** Una milicia de 30 en línea, 10 de frente. */
const milicia = (id: string, lado: Bloque['lado'], x: number, y: number, rumbo: number, orden: Bloque['orden'], extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: MILICIA, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [], ...extra,
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
const filas = (b: Bloque) => sitiosDe({ id: b.id, tropaId: b.tropa.id, formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b) }).map((s) => s.fila);

describe('el cuerpo a cuerpo por hombre', () => {
  test('cara a cara, línea contra línea: solo pega la primera fila, y ningún par de enemigos se solapa en ningún paso', () => {
    // los dos van al choque: parada, la milicia (de lanza) se afianzaría sola y su 2.ª fila pegaría
    const a = milicia('a', 'atacante', -15, 0, 0, { atacar: 'd' }, { tropa: INMORTAL }), d = milicia('d', 'defensor', 15, 0, Math.PI, { atacar: 'a' }, { tropa: INMORTAL });
    const bt = campo(a, d);
    let solape = Infinity;
    for (let k = 0; k < 160; k++) {
      paso(bt);
      for (const p of a.hombres!) for (const q of d.hombres!) solape = Math.min(solape, Math.hypot(p.x - q.x, p.y - q.y));
    }
    expect(trabados(bt, a)).toEqual([d]);
    for (const b of [a, d]) {
      const f = filas(b);
      expect(b.golpean!.length).toBe(10);
      expect(b.golpean!.every((i) => f[i] === 0)).toBe(true);
    }
    expect(solape).toBeGreaterThanOrEqual(2 * RADIO_A_PIE - 0.01);
  });

  test('un ataque por el flanco cuenta flanco (o retaguardia, los que pasan de su esquina), nunca frente: lo mira cada hombre', () => {
    const a = milicia('a', 'atacante', -15, 0, 0, { atacar: 'd' }, { tropa: INMORTAL }), d = milicia('d', 'defensor', 15, 0, Math.PI / 2, { quieto: true }, { tropa: INMORTAL, columnas: 3 }); // en columna: su costado, a lo largo
    const bt = campo(a, d);
    for (let k = 0; k < 160; k++) paso(bt);
    expect(a.golpean!.length).toBeGreaterThan(0);
    const lados = a.golpean!.map((i) => ladoTocado(d, a.hombres![i]!));
    expect(lados).toContain('flanco');
    expect(lados).not.toContain('frente');
  });

  test('el bonus de la carga es solo para los que llegan corriendo', () => {
    // pegados de frente; la carga, encendida a mano; los hombres de `a`, sin correr o tras correr 12 m
    const dano = (corrido: number) => {
      const a = milicia('a', 'atacante', 0, 0, 0, { quieto: true }, { carga: 3, corrido: Array(30).fill(corrido) });
      const d = milicia('d', 'defensor', fondo(a) + 1, 0, Math.PI, { quieto: true }, { tropa: INMORTAL, mando: { humano: 'bea' } });
      d.tropa = { ...INMORTAL, combate: { ...INMORTAL.combate, dano: cero } };
      const bt = campo(a, d);
      paso(bt);
      return d.herida / a.golpean!.length;
    };
    // infantería en línea: +30 %
    expect(dano(12) / dano(0)).toBeCloseTo(1.3, 5);
  });

  test('en desbandada, cada hombre corre por su cuenta hacia su borde, sin esperar a los demás', () => {
    const a = milicia('a', 'atacante', 0, 0, 0, { quieto: true }), bt = campo(a);
    paso(bt);
    [a.estado, a.moral] = ['desbandada', 0];
    const antes = a.hombres!.map((h) => ({ ...h }));
    for (let k = 0; k < 8; k++) paso(bt);
    const huida = bt.huida.atacante;
    // todos hacia su borde (x negativa), y el ancla no los espera
    expect(a.hombres!.every((h, i) => (h.x - antes[i]!.x) * huida.x + (h.y - antes[i]!.y) * huida.y > 1)).toBe(true);
    expect(a.rezago).toBe(0);
  });

  test('equilibrio: un 30 contra 30 de milicias de frente dura y causa bajas dentro de ±25 % de lo de main (65,5 s y 32 bajas)', () => {
    // los dos van al choque (parada, la milicia se afianzaría sola: el equilibrio es sin afianzar)
    const a = milicia('a', 'atacante', -15, 0, 0, { atacar: 'd' }), d = milicia('d', 'defensor', 15, 0, Math.PI, { atacar: 'a' });
    const bt = campo(a, d);
    let contacto = -1;
    for (let k = 0; k < 4000 && ![a, d].some((b) => b.estado === 'desbandada' || b.estado === 'muerto'); k++) {
      paso(bt);
      if (contacto < 0 && trabados(bt, a).length) contacto = bt.t;
    }
    const dura = bt.t - contacto, bajas = 60 - a.soldados - d.soldados;
    expect(dura).toBeGreaterThan(65.5 * 0.75);
    expect(dura).toBeLessThan(65.5 * 1.25);
    expect(bajas).toBeGreaterThan(32 * 0.75);
    expect(bajas).toBeLessThan(32 * 1.25);
  });
});
