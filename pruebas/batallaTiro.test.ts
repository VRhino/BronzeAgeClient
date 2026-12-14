// El tiro a distancia visto desde el navegador (`src/batalla/tiro.ts`): que adivina el blanco y la distancia como el servidor
// (`servidor-batalla/reglas.ts`) y que la munición baja con su cadencia.
import { describe, expect, test, vi } from 'vitest';
import type { BloqueVisto } from '../servidor-batalla/protocolo';
import { blancoDeTiro, distancia, fondo, frente, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import type { DeTiro } from '../src/batalla/tiro';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { abanico, acierto, blancoDe, distanciaEntre, enAbanico, Municion } = await import('../src/batalla/tiro');

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const HONDEROS: Tropa = {
  id: 'honderos', nombre: 'Honderos', velocidad: 30, tier: 2, poderBase: 5,
  combate: { vida: 470, dano: { ...cero, contundente: 126 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.8, alcance: 30, precision: 30, municion: 30 },
};
const TIRO: DeTiro = { alcance: 30, cadencia: 1.8, precision: 30, municion: 30 };

/** El mismo bloque en el servidor y como lo ve el navegador. */
function par(id: string, lado: 'atacante' | 'defensor', x: number, y: number, rumbo: number, extra: Partial<Bloque> = {}): [Bloque, BloqueVisto] {
  const s: Bloque = {
    id, squadId: id, lado, nombre: id, mando: { ia: lado }, tropa: HONDEROS, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
    soldados: 20, iniciales: 20, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
  };
  const v: BloqueVisto = {
    id, lado, nombre: id, x, y, rumbo, frente: frente(s), fondo: fondo(s), columnas: s.columnas, formacion: s.formacion, heroe: false, sinFuerza: false,
    soldados: s.soldados, moral: s.moral, estado: s.estado, tropaId: 'honderos', iniciales: 20, de: null, abatidos: 0, hace: 'combate', blanco: null, tiros: null,
  };
  return [s, v];
}

const batalla = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 600, duracion: 600, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });

describe('el tiro visto desde el navegador', () => {
  test('la distancia entre bloques es la del servidor, también girados', () => {
    const [a, va] = par('a', 'atacante', 0, 0, 0);
    for (const [x, y, rumbo] of [[25, 0, Math.PI], [10, 18, 0.7], [-3, 31, 2.1], [2, 1, 0]] as const) {
      const [b, vb] = par('b', 'defensor', x, y, rumbo);
      expect(distanciaEntre(va, vb)).toBeCloseTo(distancia(a, b), 6);
    }
  });

  test('dispara como el servidor dentro de su abanico: al mandado si está a tiro, si no al más cercano, y a nadie fuera de alcance', () => {
    const [a, va] = par('a', 'atacante', 0, 0, 0);
    const [cerca, vcerca] = par('cerca', 'defensor', 20, 0, Math.PI);
    const [lejos, vlejos] = par('lejos', 'defensor', 25, 8, Math.PI);
    const [fuera, vfuera] = par('fuera', 'defensor', 80, 0, Math.PI);
    const vistos = [va, vcerca, vlejos, vfuera];
    expect(blancoDe(va, vistos, TIRO, 30)?.id).toBe(blancoDeTiro(batalla(a, cerca, lejos, fuera), a)?.id);
    expect(blancoDe(va, vistos, TIRO, 30)?.id).toBe('cerca');
    a.orden = { atacar: 'lejos' };
    expect(blancoDe(va, vistos, TIRO, 30, 'lejos')?.id).toBe(blancoDeTiro(batalla(a, cerca, lejos, fuera), a)?.id);
    expect(blancoDe(va, vistos, TIRO, 30, 'fuera')?.id).toBe('cerca');
    expect(blancoDe(va, [va, vfuera], TIRO, 30)).toBeNull();
  });

  test('solo dispara hacia delante: al de al lado o detrás no, aunque esté más cerca', () => {
    const [, va] = par('a', 'atacante', 0, 0, 0);
    const [, lado] = par('lado', 'defensor', 0, 15, 0), [, detras] = par('detras', 'defensor', -15, 0, 0), [, delante] = par('delante', 'defensor', 28, 0, Math.PI);
    expect(blancoDe(va, [va, lado, detras, delante], TIRO, 30)?.id).toBe('delante');
    expect(blancoDe(va, [va, lado, detras], TIRO, 30)).toBeNull();
  });

  test('el borde del abanico: cerrado, todo delante del frente y a no más del alcance de él', () => {
    const [, va] = par('a', 'atacante', 5, -3, 0.8), borde = abanico(va, 30);
    const f = { x: Math.cos(0.8), y: Math.sin(0.8) }, cx = 5 + (f.x * va.fondo) / 2, cy = -3 + (f.y * va.fondo) / 2;
    for (const p of borde) {
      expect((p.x - cx) * f.x + (p.y - cy) * f.y).toBeGreaterThanOrEqual(-1e-9);
      // un poco hacia dentro (hacia un punto 5 m delante del frente), dentro del abanico
      expect(enAbanico(va, { x: p.x + (cx + f.x * 5 - p.x) * 0.01, y: p.y + (cy + f.y * 5 - p.y) * 0.01 })).toBe(true);
    }
    const lejos = Math.max(...borde.map((p) => (p.x - cx) * f.x + (p.y - cy) * f.y));
    expect(lejos).toBeCloseTo(30, 1);
  });

  test('no dispara sin piedras, andando ni con un enemigo encima', () => {
    const [, va] = par('a', 'atacante', 0, 0, 0);
    const [, vb] = par('b', 'defensor', 20, 0, Math.PI);
    expect(blancoDe(va, [va, vb], TIRO, 0)).toBeNull();
    expect(blancoDe({ ...va, hace: 'marcha' }, [va, vb], TIRO, 30)).toBeNull();
    const [, encima] = par('c', 'defensor', 3, 0, Math.PI);
    expect(blancoDe(va, [va, vb, encima], TIRO, 30)).toBeNull();
  });

  test('aciertan como en el servidor: su precisión hasta la mitad del alcance y la mitad en el máximo', () => {
    expect(acierto(TIRO, 10)).toBeCloseTo(0.3);
    expect(acierto(TIRO, 30)).toBeCloseTo(0.15);
  });

  test('la munición baja una piedra por cadencia disparando y no pasa de cero', () => {
    const [, va] = par('a', 'atacante', 0, 0, 0), m = new Municion();
    expect(m.de(va, TIRO)).toBe(30);
    m.gastar(va, TIRO, 18);
    expect(m.de(va, TIRO)).toBeCloseTo(20);
    m.gastar(va, TIRO, 100);
    expect(m.de(va, TIRO)).toBe(0);
  });
});
