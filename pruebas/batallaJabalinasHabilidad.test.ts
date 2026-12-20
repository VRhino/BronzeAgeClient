// Las jabalinas como habilidad (Víctor, 2026-12-20): no tiran solas; al mandárselo, todos los hombres lanzan a la vez, no vuelven a poder
// hasta que caen las que vuelan, los escaramuzadores tienen 3 lanzamientos y sin ellos pelean cuerpo a cuerpo. La IA la usa sola.
import { describe, expect, test } from 'vitest';
import { pensarIa } from '../servidor-batalla/ia';
import { lanzarJabalinas, ordenar, paso, trabados, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { figuraDeTropa, ponerPostura } from '../src/batalla/figurasTropa';
import { lanzamientosDe } from '../src/batalla/tirosDeTropa';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
// la munición, sus lanzamientos (como la pone `datosDe`)
const JABALINAS: Tropa = { ...MILICIA, id: 'escaramuzadores_jabalina', combate: { ...MILICIA.combate, dano: { ...cero, perforante: 150 }, alcance: 30, precision: 100, municion: 3 } };
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, mando: Bloque['mando'] = { humano: lado }): Bloque => ({
  id, squadId: id, lado, nombre: id, mando, tropa, nivel: 0, x, y: 0, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados: 20, iniciales: 20, herida: 0, moral: 1e9, moralInicial: 1e9, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 400, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
const hasta = (b: Batalla, si: () => boolean) => {
  for (let k = 0; k < 400 && !si(); k++) paso(b);
};

describe('las jabalinas, una habilidad', () => {
  test('3 lanzamientos para los escaramuzadores; las demás de jabalina, como hoy hasta que Víctor diga', () => {
    expect(lanzamientosDe('escaramuzadores_jabalina')).toBe(3);
    for (const id of ['peltastas', 'agrianos', 'honderos']) expect(lanzamientosDe(id)).toBeNull();
  });

  test('sin mandarlo no tiran; mandado, todos a la vez (una por hombre) y no otra hasta que caen', () => {
    const a = bloque('a', 'atacante', JABALINAS, -12, 0), d = bloque('d', 'defensor', MILICIA, 12, Math.PI), b = campo(a, d);
    for (let k = 0; k < 8; k++) paso(b);
    expect(b.vuelos ?? []).toHaveLength(0);
    expect(lanzarJabalinas(b, 'atacante', 'a')).toBeNull();
    paso(b);
    expect(a.disparos).toHaveLength(20);
    expect(new Set(a.disparos!.map((x) => x.i)).size).toBe(20);
    expect(a.tiros).toBe(2);
    expect(lanzarJabalinas(b, 'atacante', 'a')).toBe('sin_blanco'); // aún vuelan
    hasta(b, () => !b.vuelos?.length);
    expect(d.herida + (d.iniciales - d.soldados)).toBeGreaterThan(0);
    expect(lanzarJabalinas(b, 'atacante', 'a')).toBeNull();
    expect(lanzarJabalinas(b, 'defensor', 'a')).toBe('no_es_tuyo');
  });

  test('a las 3, sin jabalinas: no puede lanzar y, mandada atacar, va al cuerpo a cuerpo', () => {
    const a = bloque('a', 'atacante', JABALINAS, -12, 0), d = bloque('d', 'defensor', MILICIA, 12, Math.PI), b = campo(a, d);
    for (let n = 0; n < 3; n++) {
      expect(lanzarJabalinas(b, 'atacante', 'a')).toBeNull();
      paso(b);
      hasta(b, () => !b.vuelos?.length);
    }
    expect(a.tiros).toBe(0);
    expect(lanzarJabalinas(b, 'atacante', 'a')).toBe('sin_jabalinas');
    expect(ordenar(b, 'atacante', 'a', { atacar: 'd' })).toBeNull();
    hasta(b, () => trabados(b, a).length > 0);
    expect(trabados(b, a)).toContain(d);
  });

  test('la IA lanza sola en cuanto tiene a uno a tiro', () => {
    const a = bloque('a', 'atacante', JABALINAS, -12, 0, { ia: 'atacante' }), d = bloque('d', 'defensor', MILICIA, 12, Math.PI), b = campo(a, d);
    for (let k = 0; k < 20 && a.tiros === undefined; k++) {
      pensarIa(b, 1);
      paso(b);
    }
    expect(a.tiros).toBe(2);
  });

  test('la figura: el haz baja con las que quedan y la de la mano se va mientras vuela', () => {
    const g = figuraDeTropa('escaramuzadores_jabalina', 0x993333)!, ver = (papel: string) => g.children.filter((o) => o.name === papel && o.visible).length;
    ponerPostura(g, 'escaramuzadores_jabalina', false, 0, null, undefined, { quedan: 3, enMano: true });
    expect([ver('haz'), ver('arma')]).toEqual([2, 2]); // el asta y la punta
    ponerPostura(g, 'escaramuzadores_jabalina', false, 0, null, undefined, { quedan: 2, enMano: false });
    expect([ver('haz'), ver('arma')]).toEqual([1, 0]);
    ponerPostura(g, 'escaramuzadores_jabalina', false, 0, null, undefined, { quedan: 0, enMano: false });
    expect([ver('haz'), ver('arma')]).toEqual([0, 0]);
  });
});
