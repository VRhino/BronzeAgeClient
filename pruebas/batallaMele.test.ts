// El cuerpo a cuerpo, solo de cerca y sin nada en medio (Víctor, 2026-12-15: unos mineros fuera de la granja del centro de la aldea y unos
// hoplitas dentro se hacían daño a 20 m, con la cerca en medio). Por la abertura de la cerca, los mineros van en columna (una fila de 51 m):
// su rectángulo, recto, atravesaba la cerca; y el navegador los pintaba en corro, en su centro.
import { expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { trazadoDeAldea } from '../src/batalla/campo/aldea';
import { estampar, type Rejilla } from '../src/batalla/campo/pueblo';
import { formaDe } from '../src/batalla/formasDeTropa';
import { sitios } from '../src/batalla/soldados';
import { enRecta } from '../servidor-batalla/camino';
import { columnasPara, frente, fondo, paso, trabados, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const N = 500, eje = { x: 1, y: 0 };
const spawns = { atacante: { x: 275, y: 0 }, defensor: { x: -275, y: 0 }, eje, puntos: [], giro: 0, distancia: 275, radio: 25 };
const trigo1 = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 1, recurso: 'trigo', cultivo: 'trigo' });
const tropa = (id: string): Tropa => ({ id, nombre: id, velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 800, dano: { perforante: 64, cortante: 0, contundente: 0 }, penetracion: { perforante: 0, cortante: 0, contundente: 0 }, defensa: { perforante: 0, cortante: 0, contundente: 0 }, alivio: { perforante: 0, cortante: 0, contundente: 0 }, bloqueo: 0, cadencia: 1.5, alcance: 2 } });
const bloque = (id: string, lado: 'atacante' | 'defensor', tropaId: string, formacion: string, x: number, y: number, orden: Bloque['orden']): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa: tropa(tropaId), nivel: 0, x, y, rumbo: 0, columnas: columnasPara(tropaId, formacion, 30), formacion, permitidas: [formacion],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [],
});

test('unos mineros que van a por unos hoplitas metidos en la granja del centro no los golpean con la cerca en medio', () => {
  const t = trazadoDeAldea(trigo1, spawns as never)!, r: Rejilla = { lado: 2000, celda: 4, n: N, celdas: new Uint8Array(N * N) }, c = t.centro;
  estampar(t, r);
  const h = bloque('h', 'atacante', 'hoplitas_ciudadanos', 'linea', c.x + 6, c.y + 6, { quieto: true } as never);
  const m = bloque('m', 'defensor', 'mineros', 'reposo', c.x - 40, c.y - 15, { atacar: 'h' } as never);
  const bt: Batalla = { bloques: [h, m], t: 0, jugable: 800, duracion: 900, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } }, noSePisa: r };
  let golpes = 0;
  for (let i = 0; i < 200; i++) {
    paso(bt);
    if (!trabados(bt, m).length) continue;
    golpes++;
    expect(enRecta(r, m, h), `paso ${i}: (${m.x.toFixed(1)}, ${m.y.toFixed(1)})`).toBe(true);
  }
  // y llegan: por la abertura
  expect(golpes).toBeGreaterThan(0);
});

test('una tropa con su forma propia, estrechada en columna por el servidor, se pinta en columna', () => {
  const b = bloque('m', 'defensor', 'mineros', 'reposo', 0, 0, { quieto: true } as never);
  b.columnas = 1;
  const s = sitios('reposo', 30, 1, frente(b), fondo(b), 'm', formaDe('mineros', 'reposo'));
  const lados = s.map((x) => x.lado), delantes = s.map((x) => x.delante);
  expect(Math.max(...lados) - Math.min(...lados)).toBeLessThan(2);
  expect(Math.max(...delantes) - Math.min(...delantes)).toBeGreaterThan(fondo(b) * 0.8);
});
