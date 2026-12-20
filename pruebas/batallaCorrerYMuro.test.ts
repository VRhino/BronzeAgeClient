// Correr es de cada bloque (la misma orden repartida no se comparte) y los enemigos no se atraviesan: ni el trabado que se va, ni la caballería a la carrera.
import { describe, expect, test } from 'vitest';
import { aCorrer, ordenar, paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: { ...cero, perforante: 10 }, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const CABALLO: Tropa = { ...MILICIA, id: 'caballeria', nombre: 'Caballería', velocidad: 60 };

const bloque = (id: string, lado: Bloque['lado'], x: number, y: number, rumbo: number, orden: Bloque['orden'], extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: MILICIA, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [], ...extra,
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });

describe('correr es de cada bloque', () => {
  test('dos bloques con la misma orden de atacar: el que se pone a correr no hace correr al otro', () => {
    const a = bloque('a', 'atacante', -100, 0, 0, { quieto: true }), b = bloque('b', 'atacante', -100, 40, 0, { quieto: true }), e = bloque('e', 'defensor', 100, 0, Math.PI, { quieto: true });
    const bt = campo(a, b, e), orden = { atacar: 'e', correr: false };
    for (const id of ['a', 'b']) ordenar(bt, 'atacante', id, orden);
    aCorrer(bt, 'atacante', 'a', true);
    expect([a.orden, b.orden]).toMatchObject([{ correr: true }, { correr: false }]);
  });

  test('ni en la cola de un encadenado', () => {
    const a = bloque('a', 'atacante', -100, 0, 0, { mover: { x: -90, y: 0 }, correr: false }), b = bloque('b', 'atacante', -100, 40, 0, { mover: { x: -90, y: 40 }, correr: false });
    const bt = campo(a, b, bloque('e', 'defensor', 100, 0, Math.PI, { quieto: true })), orden = { atacar: 'e', correr: false };
    for (const id of ['a', 'b']) ordenar(bt, 'atacante', id, orden, true);
    aCorrer(bt, 'atacante', 'a', true);
    expect([a.cola![0], b.cola![0]]).toMatchObject([{ correr: true }, { correr: false }]);
  });
});

describe('los enemigos no se atraviesan', () => {
  test('el bloque trabado al que mandan a un punto tras el enemigo no lo atraviesa', () => {
    const a = bloque('a', 'atacante', -8, 0, 0, { atacar: 'd' }), d = bloque('d', 'defensor', 8, 0, Math.PI, { quieto: true });
    const bt = campo(a, d);
    for (let k = 0; k < 40; k++) paso(bt);
    ordenar(bt, 'atacante', 'a', { mover: { x: 60, y: 0 }, correr: false });
    let maxX = -Infinity;
    for (let k = 0; k < 160; k++) {
      paso(bt);
      maxX = Math.max(maxX, a.x);
    }
    expect(maxX).toBeLessThan(d.x);
    expect(Math.min(...a.hombres!.map((h) => h.x))).toBeLessThan(d.x);
  });

  test('la caballería a la carrera, trabada con una línea fina, no la atraviesa al mandarla más allá', () => {
    const c = bloque('c', 'atacante', -6, 0, 0, { atacar: 'l', correr: true }, { tropa: CABALLO, soldados: 10, iniciales: 10 });
    const l = bloque('l', 'defensor', 0, 0, Math.PI, { quieto: true }, { columnas: 10, soldados: 10, iniciales: 10 });
    const bt = campo(c, l);
    for (let k = 0; k < 30; k++) paso(bt);
    ordenar(bt, 'atacante', 'c', { mover: { x: 60, y: 0 }, correr: true });
    for (let k = 0; k < 200; k++) paso(bt);
    expect(c.x).toBeLessThan(l.x);
    expect(Math.max(...c.hombres!.map((h) => h.x))).toBeLessThan(l.x + 2);
  });
});
