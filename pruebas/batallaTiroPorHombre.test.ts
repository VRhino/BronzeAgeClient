// El tiro sobre hombres (docs/Batallas_Por_Individuos.md §7.3): una casa para el tiro tenso y no el que va por alto; el daño llega con el vuelo,
// al hombre al que iba, y si cae antes no se le da a otro.
import { describe, expect, test } from 'vitest';
import { paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { solidosDe, type Solidos } from '../servidor-batalla/solidos';
import type { Trazado } from '../src/batalla/campo/pueblo';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const tirador = (id: string): Tropa => ({ ...MILICIA, id, combate: { ...MILICIA.combate, dano: { ...cero, perforante: 150 }, alcance: 40, precision: 100, municion: 99 } });
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, soldados = 20): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y: 0, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados, iniciales: soldados, herida: 0, moral: 1e9, moralInicial: 1e9, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
});
// una casa larga en medio (de x −1,5 a 1,5), en un campo de 200 m sin agua
const CASA: Solidos = solidosDe({ casas: [{ x: 0, y: 0, ancho: 3, fondo: 40, giro: 0 }], cerca: [], extraccion: null, campamentos: { atacante: { tramos: [] }, defensor: { tramos: [] } } } as unknown as Trazado,
  { lado: 200, celda: 4, n: 50, celdas: new Uint8Array(2500) });
const campo = (solidos: Solidos | undefined, ...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 200, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } }, solidos });

describe('el tiro sobre hombres', () => {
  test('una casa en medio: las piedras (tenso) caen en ella y no hacen daño; las flechas (por alto) pasan por encima', () => {
    for (const [id, pasa] of [['honderos', false], ['arqueros', true]] as const) {
      const a = bloque('a', 'atacante', tirador(id), -15, 0), d = bloque('d', 'defensor', MILICIA, 15, Math.PI), b = campo(CASA, a, d);
      const caen: number[] = [];
      for (let k = 0; k < 120; k++) {
        paso(b);
        caen.push(...a.disparos!.map((x) => x.x));
      }
      expect(caen.length).toBeGreaterThan(50);
      if (pasa) expect(d.herida + (d.iniciales - d.soldados) * 800).toBeGreaterThan(0);
      else {
        expect(d.herida).toBe(0);
        expect(d.soldados).toBe(20);
        expect(caen.every((x) => Math.abs(x + 1.5) < 0.1)).toBe(true);
      }
    }
  });

  test('el daño llega con el vuelo, al hombre al que iba; si cae antes, no se le da a nadie', () => {
    for (const cae of [false, true]) {
      const a = bloque('a', 'atacante', tirador('honderos'), -20, 0, 1), d = bloque('d', 'defensor', MILICIA, 20, Math.PI), b = campo(undefined, a, d);
      a.recarga = 0; // un disparo en el primer paso (el único hombre suelta sin retraso), y ninguno más hasta dentro de 5 s
      a.tropa = { ...a.tropa, combate: { ...a.tropa.combate, alcance: 80 } }; // a 40 m, en la mitad de su alcance: acierta seguro
      paso(b);
      const v = b.vuelos![0]!;
      expect(b.vuelos).toHaveLength(1);
      expect(v.hombre).not.toBeNull();
      expect(v.llega).toBeGreaterThan(1); // unos 30 m a 28 m/s
      if (cae) d.hombres!.splice(d.hombres!.indexOf(v.hombre as never), 1, { ...v.hombre! }); // otro en su sitio: el suyo ya no está
      paso(b);
      expect(d.heridas?.some((x) => x > 0) ?? false).toBe(false);
      for (let k = 0; k < 4; k++) paso(b);
      expect(d.herida > 0).toBe(!cae);
      if (!cae) expect(d.heridas![d.hombres!.indexOf(v.hombre as never)]).toBeGreaterThan(0);
    }
  });
});
