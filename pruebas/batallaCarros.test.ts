// Los carros de guerra (Víctor, 2026-12-20): el sitio de un carro con sus dos caballos (unos 3 × 2 m), aunque su velocidad sea la de la infantería:
// forman a 2,6 m de lado y 3,6 m entre filas, y ni al formar ni al chocar se meten unos en otros ni en el enemigo (radio 1,2 m).
import { expect, test } from 'vitest';
import { RADIO_A_PIE, RADIO_CARRO } from '../servidor-batalla/hombres';
import { fondo, frente, paso, pieza, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const combate = { vida: 1e9, dano: { ...cero, perforante: 132 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 2.2, alcance: 2 };
const CARROS: Tropa = { id: 'carros_guerra', nombre: 'Carros de guerra', velocidad: 30, tier: 4, poderBase: 13, combate };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate };
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, orden: Bloque['orden'], soldados: number, columnas: number): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y: 0, rumbo, columnas, formacion: 'linea', permitidas: ['linea'],
  soldados, iniciales: soldados, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [],
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });

test('forman con el sitio de un carro: 2,6 m de lado y 3,6 m entre filas; la infantería, igual que antes', () => {
  const c = bloque('c', 'atacante', CARROS, 0, 0, { quieto: true }, 6, 3);
  expect([pieza(c).lateral, pieza(c).filas]).toEqual([2.6, 3.6]);
  expect([frente(c), fondo(c)]).toEqual([3 * 2.6, 2 * 3.6]);
  expect(pieza(bloque('m', 'atacante', MILICIA, 0, 0, { quieto: true }, 6, 3)).lateral).toBe(1.05);
});

test('al chocar contra la milicia, ningún carro se mete en otro ni en un enemigo', () => {
  const c = bloque('c', 'atacante', CARROS, -20, 0, { atacar: 'm' }, 6, 3), m = bloque('m', 'defensor', MILICIA, 10, Math.PI, { quieto: true }, 30, 10);
  const bt = campo(c, m);
  let entreCarros = Infinity, conEnemigo = Infinity;
  for (let k = 0; k < 200; k++) {
    paso(bt);
    for (const [i, p] of c.hombres!.entries()) {
      for (const q of c.hombres!.slice(i + 1)) entreCarros = Math.min(entreCarros, Math.hypot(p.x - q.x, p.y - q.y));
      for (const q of m.hombres!) conEnemigo = Math.min(conEnemigo, Math.hypot(p.x - q.x, p.y - q.y));
    }
  }
  expect(c.golpean?.length).toBeGreaterThan(0);
  expect(entreCarros).toBeGreaterThanOrEqual(2 * RADIO_CARRO - 0.05);
  expect(conEnemigo).toBeGreaterThanOrEqual(RADIO_CARRO + RADIO_A_PIE - 0.05);
});
