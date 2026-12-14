// El pueblo en el campo de batalla (`src/batalla/campo/pueblo.ts`) y la búsqueda de camino (`servidor-batalla/camino.ts`): el trazado sale igual
// del mismo pueblo, deja libres las entradas, y los bloques rodean las casas, pasan por la entrada de la cerca y no atraviesan lo que no se pisa.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { estampar, PUEBLO, SUELO, trazadoDelPueblo, type Rejilla } from '../src/batalla/campo/pueblo';
import { buscarCamino, enRecta, sueloEn } from '../servidor-batalla/camino';
import { frente, paso, pisable, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const LADO = 2000, CELDA = 4, N = LADO / CELDA;
const rejilla = (): Rejilla => ({ lado: LADO, celda: CELDA, n: N, celdas: new Uint8Array(N * N) });
const spawnsCon = (eje: { x: number; y: number }) => ({ atacante: { x: eje.x * 100, y: eje.y * 100 }, defensor: { x: -eje.x * 100, y: -eje.y * 100 }, eje, puntos: [], giro: 0, distancia: 100, radio: 25 });
const extractor = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_EXTRACTOR, nivel: 3, recurso: 'cobre' });
const aldea = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 5, recurso: 'trigo', cultivo: 'trigo' });
const EJES = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, { x: Math.cos(1), y: Math.sin(1) }];

describe('el trazado del pueblo', () => {
  test('del mismo pueblo sale el mismo; de otro, otro', () => {
    const sp = spawnsCon(EJES[0]!);
    expect(trazadoDelPueblo('p-1', extractor, sp)).toEqual(trazadoDelPueblo('p-1', extractor, sp));
    expect(trazadoDelPueblo('p-1', extractor, sp).casas).not.toEqual(trazadoDelPueblo('p-2', extractor, sp).casas);
  });

  test('más casas cuanto más nivel; la aldea con campos y el extractor con su extracción', () => {
    const sp = spawnsCon(EJES[0]!), a = trazadoDelPueblo('p', aldea, sp), e = trazadoDelPueblo('p', { ...extractor, nivel: 1 }, sp);
    expect(a.casas.length).toBeGreaterThan(e.casas.length);
    expect([a.campos.length, a.extraccion]).toEqual([4, null]);
    expect([e.campos.length, e.extraccion !== null]).toEqual([0, true]);
  });

  test.each(EJES.flatMap((eje) => [extractor, aldea].map((p) => [eje, p] as const)))('desde cada placa y cada campamento se llega al centro, por las entradas (eje %o)', (eje, p) => {
    for (const id of ['a', 'b', 'c']) {
      const t = trazadoDelPueblo(id, p, spawnsCon(eje)), r = rejilla();
      estampar(t, r);
      expect(sueloEn(r, t.centro)).toBe(SUELO.libre);
      // las casas, la cerca y las empalizadas no se pisan
      for (const c of t.casas) expect(pisable({ noSePisa: r } as Batalla, c)).toBe(false);
      for (const s of [...t.cerca, ...t.campamentos.atacante.tramos]) expect(sueloEn(r, { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 })).toBe(SUELO.noSePisa);
      for (const l of ['atacante', 'defensor'] as const) {
        expect(buscarCamino(r, t.suministros[l], t.centro, 300), `${id} ${l}`).not.toBeNull();
        expect(buscarCamino(r, t.banderas[l], t.centro, 300), `${id} ${l}`).not.toBeNull();
      }
    }
  });
});

describe('la búsqueda de camino', () => {
  const sp = spawnsCon({ x: 1, y: 0 }), t = trazadoDelPueblo('p-1', extractor, sp), r = rejilla();
  estampar(t, r);

  test('rodea una casa en vez de atravesarla', () => {
    const libre = (p: { x: number; y: number }) => sueloEn(r, p) === SUELO.libre;
    // una casa con suelo libre a los dos lados
    const [desde, hasta] = t.casas.flatMap((c) => [6, 7, 8, 9].flatMap((d) => [[{ x: c.x - d, y: c.y }, { x: c.x + d, y: c.y }], [{ x: c.x, y: c.y - d }, { x: c.x, y: c.y + d }]])).find(([a, b]) => libre(a!) && libre(b!))!;
    expect(enRecta(r, desde!, hasta!)).toBe(false);
    const camino = buscarCamino(r, desde!, hasta!, 300)!;
    expect(camino.at(-1)).toEqual(hasta);
    let antes = desde!;
    for (const p of camino) {
      expect(enRecta(r, antes, p)).toBe(true);
      antes = p;
    }
  });

  test('entra en el pueblo por la entrada de la cerca, no por encima', () => {
    const R = PUEBLO.cerca + PUEBLO.cercaPorNivel * t.nivel, fuera = { x: t.centro.x + R + 15, y: t.centro.y + 20 }, dentro = t.centro;
    const camino = buscarCamino(r, fuera, dentro, 300)!;
    expect(enRecta(r, fuera, dentro)).toBe(false);
    let antes = fuera;
    for (const p of camino) {
      expect(enRecta(r, antes, p)).toBe(true);
      antes = p;
    }
    // y desde una esquina, rodea hasta una entrada
    const esquina = { x: t.centro.x + R + 6, y: t.centro.y + R - 4 };
    expect(buscarCamino(r, esquina, dentro, 300)).not.toBeNull();
  });

  test('sin camino (un destino que no se pisa), null', () => {
    const c = t.casas[0]!;
    expect(buscarCamino(r, { x: c.x - 20, y: c.y }, c, 300)).toBeNull();
  });
});

describe('los bloques en el pueblo', () => {
  const tropa: Tropa = { id: 'milicia_lanceros', nombre: 'Lanceros', velocidad: 40, tier: 1, poderBase: 1, combate: { vida: 100, dano: { perforante: 10, cortante: 0, contundente: 0 }, penetracion: { perforante: 0, cortante: 0, contundente: 0 }, defensa: { perforante: 0, cortante: 0, contundente: 0 }, alivio: { perforante: 0, cortante: 0, contundente: 0 }, bloqueo: 0, cadencia: 2, alcance: 1 } };
  const bloque = (x: number, y: number, destino: { x: number; y: number }): Bloque => ({
    id: 'b', squadId: 'b', lado: 'atacante', nombre: 'b', mando: { humano: 'yo' }, tropa, nivel: 0, x, y, rumbo: 0, columnas: 5, formacion: 'linea', permitidas: ['linea'],
    soldados: 15, iniciales: 15, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { mover: destino }, ignorar: [], dia: 1, vistos: [],
  });
  const sp = spawnsCon({ x: 1, y: 0 }), t = trazadoDelPueblo('p-1', extractor, sp), r = rejilla();
  estampar(t, r);
  const batalla = (b: Bloque): Batalla => ({ bloques: [b], t: 0, jugable: 600, duracion: 900, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } }, noSePisa: r });

  test('llega al centro desde fuera sin pisar nunca una casa', () => {
    const b = bloque(t.centro.x + 80, t.centro.y + 20, t.centro), bt = batalla(b);
    for (let k = 0; k < 400 && 'mover' in b.orden; k++) {
      paso(bt);
      expect(pisable(bt, b)).toBe(true);
    }
    expect(Math.hypot(b.x - t.centro.x, b.y - t.centro.y)).toBeLessThan(0.5);
  });

  test('de fuera a dentro de la cerca, por una esquina: rodea hasta una entrada, sin pisar la cerca', () => {
    const R = PUEBLO.cerca + PUEBLO.cercaPorNivel * t.nivel, destino = { x: t.centro.x + R - 8, y: t.centro.y + R - 8 };
    const b = bloque(t.centro.x + R + 8, t.centro.y + R - 8, destino), bt = batalla(b);
    let k = 0;
    for (; k < 600 && 'mover' in b.orden; k++) {
      paso(bt);
      expect(pisable(bt, b)).toBe(true);
    }
    expect('mover' in b.orden).toBe(false);
    expect(Math.hypot(b.x - destino.x, b.y - destino.y)).toBeLessThan(0.5);
    // a 2 m/s (velocidad 40) en línea recta serían 16 m, 32 pasos; bajando hasta la entrada y subiendo, más de 50 m
    expect(k).toBeGreaterThan(100);
  });

  test('una escuadra en línea pasa en columna por una calle estrecha, sin pisar las casas, y sale con su frente', () => {
    // un muro de casas en x = 0 con una calle de dos celdas (8 m) en medio
    const muro = rejilla(), i0 = N / 2;
    for (let j = 0; j < N; j++) if (j < N / 2 - 1 || j > N / 2) muro.celdas[j * N + i0] = SUELO.noSePisa;
    const b = { ...bloque(-30, 2, { x: 30, y: 2 }), soldados: 60, iniciales: 60, columnas: 20 }, bt = { ...batalla(b), noSePisa: muro };
    let menos = b.columnas;
    for (let k = 0; k < 400 && 'mover' in b.orden; k++) {
      paso(bt);
      menos = Math.min(menos, b.columnas);
      // las puntas del frente, de través a su marcha (hacia +x), no pisan las casas
      for (const s of [-1, 1]) expect(pisable(bt, { x: b.x, y: b.y + (s * frente(b)) / 2 }), `${b.x} ${b.columnas}`).toBe(true);
    }
    expect('mover' in b.orden).toBe(false);
    expect(menos).toBeLessThanOrEqual(8);
    expect([b.columnas, b.estrecho, b.formacion, b.cambiando ?? 0]).toEqual([20, undefined, 'linea', 0]);
    // y si se para justo a la salida, también abre el frente
    const c = { ...bloque(-30, 2, { x: 6, y: 2 }), soldados: 60, iniciales: 60, columnas: 20 }, ct = { ...batalla(c), noSePisa: muro };
    for (let k = 0; k < 400 && 'mover' in c.orden; k++) paso(ct);
    expect([Math.round(c.x), c.columnas, c.estrecho]).toEqual([6, 20, undefined]);
  });
});
