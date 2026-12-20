// Un bloque desbandado encajado entre dos enemigos que lo pisan sigue huyendo (el bloqueo de `andar` no lo para): antes los tres quedaban
// parados para siempre (el escenario «asedio» de la IA no acababa).
import { expect, test } from 'vitest';
import { paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const LANCERO: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: cero, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const bloque = (id: string, lado: Bloque['lado'], x: number, rumbo: number, extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: LANCERO, nivel: 0, x, y: 0, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
});

test('el desbandado entre dos enemigos que lo pisan se va hacia su borde', () => {
  const huye = bloque('h', 'defensor', 0, Math.PI, { estado: 'desbandada', moral: 0 });
  const bt: Batalla = { bloques: [bloque('a', 'atacante', -2, 0), huye, bloque('e', 'atacante', 2, Math.PI)], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } };
  for (let k = 0; k < 80; k++) paso(bt);
  expect(huye.x).toBeGreaterThan(10);
});
