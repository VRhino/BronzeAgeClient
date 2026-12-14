// El tiro a distancia visto desde el navegador (`src/batalla/tiro.ts`): la distancia, el abanico y el acierto, como el servidor
// (`servidor-batalla/reglas.ts`).
import { describe, expect, test, vi } from 'vitest';
import type { BloqueVisto } from '../servidor-batalla/protocolo';
import { distancia, enAbanico as enAbanicoDelServidor, fondo, frente, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import type { DeTiro } from '../src/batalla/tiro';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { abanico, acierto, distanciaEntre, enAbanico } = await import('../src/batalla/tiro');

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const HONDEROS: Tropa = {
  id: 'honderos', nombre: 'Honderos', velocidad: 30, tier: 2, poderBase: 5,
  combate: { vida: 470, dano: { ...cero, contundente: 126 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.8, alcance: 30, precision: 30, municion: 30 },
};
const TIRO: DeTiro = { alcance: 30, cadencia: 1.8, precision: 30, municion: 30 };

/** El mismo bloque en el servidor y como lo ve el navegador. */
function par(id: string, lado: 'atacante' | 'defensor', x: number, y: number, rumbo: number): [Bloque, BloqueVisto] {
  const s: Bloque = {
    id, squadId: id, lado, nombre: id, mando: { ia: lado }, tropa: HONDEROS, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'dispersa', permitidas: ['reposo', 'dispersa'],
    soldados: 20, iniciales: 20, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
  };
  const v: BloqueVisto = {
    id, lado, nombre: id, x, y, rumbo, frente: frente(s), fondo: fondo(s), columnas: s.columnas, formacion: s.formacion, heroe: false, sinFuerza: false,
    soldados: s.soldados, moral: s.moral, estado: s.estado, tropaId: 'honderos', iniciales: 20, de: null, abatidos: 0, hace: 'combate', ruta: [], blanco: null, tiros: null,
  };
  return [s, v];
}

describe('el tiro visto desde el navegador', () => {
  test('la distancia entre bloques es la del servidor, también girados', () => {
    const [a, va] = par('a', 'atacante', 0, 0, 0);
    for (const [x, y, rumbo] of [[25, 0, Math.PI], [10, 18, 0.7], [-3, 31, 2.1], [2, 1, 0]] as const) {
      const [b, vb] = par('b', 'defensor', x, y, rumbo);
      expect(distanciaEntre(va, vb)).toBeCloseTo(distancia(a, b), 6);
    }
  });

  test('el abanico es el del servidor: delante sí, al lado o detrás no', () => {
    const [a, va] = par('a', 'atacante', 0, 0, 0.3);
    for (const [x, y] of [[20, 5], [0, 15], [-15, 0], [25, 18], [3, -1]] as const) expect(enAbanico(va, { x, y })).toBe(enAbanicoDelServidor(a, { x, y }));
  });

  test('el borde del abanico: todo delante del frente, dentro del abanico y hasta el alcance', () => {
    const [, va] = par('a', 'atacante', 5, -3, 0.8), borde = abanico(va, 30);
    const f = { x: Math.cos(0.8), y: Math.sin(0.8) }, cx = 5 + (f.x * va.fondo) / 2, cy = -3 + (f.y * va.fondo) / 2;
    for (const p of borde) {
      expect((p.x - cx) * f.x + (p.y - cy) * f.y).toBeGreaterThanOrEqual(-1e-9);
      // un poco hacia dentro (hacia un punto 5 m delante del frente), dentro del abanico
      expect(enAbanico(va, { x: p.x + (cx + f.x * 5 - p.x) * 0.01, y: p.y + (cy + f.y * 5 - p.y) * 0.01 })).toBe(true);
    }
    expect(Math.max(...borde.map((p) => (p.x - cx) * f.x + (p.y - cy) * f.y))).toBeCloseTo(30, 1);
  });

  test('aciertan como en el servidor: su precisión hasta la mitad del alcance y la mitad en el máximo', () => {
    expect(acierto(TIRO, 10)).toBeCloseTo(0.3);
    expect(acierto(TIRO, 30)).toBeCloseTo(0.15);
  });
});
