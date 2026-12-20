// Los escudos contra proyectiles (Víctor, 2026-12-20): cada tropa con el escudo de su figura para una parte de lo que le llega de frente; por el
// flanco, nada; las flechas, que caen por alto, la mitad salvo en testudo; el muro de escudos, ×1,5.
import { expect, test } from 'vitest';
import { columnasPara, paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { ESCUDOS, escudoDe } from '../src/batalla/tirosDeTropa';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const BLANCO = (id: string): Tropa => ({ id, nombre: id, velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: cero, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 2, alcance: 2 } });
const TIRADOR = (id: string): Tropa => ({ ...BLANCO(id), combate: { ...BLANCO(id).combate, dano: { ...cero, perforante: 100 }, alcance: 80, precision: 100, municion: 99 } });
const bloque = (id: string, lado: Bloque['lado'], t: Tropa, x: number, y: number, rumbo: number, formacion = 'linea'): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: t, nivel: 0, x, y, rumbo, columnas: columnasPara(t.id, formacion, 10), formacion,
  permitidas: [formacion], soldados: 10, iniciales: 10, herida: 0, moral: 1e9, moralInicial: 1e9, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
});
/** El daño medio de un acierto de `tirador` a `blanco` (de frente, o de flanco si `flanco`), en `formacion`. */
function golpe(tirador: string, blanco: string, formacion = 'linea', flanco = false, lejos = 30): number {
  const a = bloque('a', 'atacante', TIRADOR(tirador), -lejos, 0, 0), d = bloque('d', 'defensor', BLANCO(blanco), 0, 0, flanco ? Math.PI / 2 : Math.PI, formacion);
  const b: Batalla = { bloques: [a, d], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } };
  paso(b);
  return b.vuelos![0]!.dano;
}

test('los tipos: rodela 15 %, pelta 20, mimbre 25, redondo 35, grande 45 y torre 55', () => {
  expect(Object.values(ESCUDOS).map((e) => e.para)).toEqual([0.15, 0.2, 0.25, 0.35, 0.45, 0.55]);
  expect(['hacheros_ligeros', 'peltastas', 'lanceros_mimbre', 'shardana', 'hequetai', 'lanceros_pesados', 'granjeros'].map(escudoDe)).toEqual(['rodela', 'pelta', 'mimbre', 'redondo', 'aspis', 'torre', null]);
});

test('de frente para su parte (las piedras y las flechas de cerca, entera; las de lejos, la mitad); de flanco, nada; sin escudo, nada', () => {
  const sin = golpe('honderos', 'granjeros');
  expect(golpe('honderos', 'shardana') / sin).toBeCloseTo(0.65, 9);
  // alcance 80: a 30 m va tensa; a 60, por alto (más del 60 %)
  expect(golpe('arqueros', 'shardana') / golpe('arqueros', 'granjeros')).toBeCloseTo(0.65, 9);
  expect(golpe('arqueros', 'shardana', 'linea', false, 60) / golpe('arqueros', 'granjeros', 'linea', false, 60)).toBeCloseTo(1 - 0.35 / 2, 9);
  expect(golpe('honderos', 'shardana', 'linea', true) / golpe('honderos', 'granjeros', 'linea', true)).toBeCloseTo(1, 9);
});

test('en testudo, el escudo para las flechas entero; en muro de escudos, ×1,5', () => {
  expect(golpe('arqueros', 'lanceros_pesados', 'testudo', false, 60) / golpe('arqueros', 'granjeros', 'testudo', false, 60)).toBeCloseTo(0.45, 9);
  expect(golpe('honderos', 'lanceros_pesados', 'muro_escudos') / golpe('honderos', 'granjeros', 'muro_escudos')).toBeCloseTo(1 - 0.8, 9);
  expect(golpe('honderos', 'shardana', 'muro_escudos') / golpe('honderos', 'granjeros', 'muro_escudos')).toBeCloseTo(1 - 0.525, 9);
});
