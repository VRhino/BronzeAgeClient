// Las batallas por individuos, fase 1 (docs/Batallas_Por_Individuos.md §5.4): cada hombre de una escuadra sigue a su ancla por las puertas y
// las calles de la aldea de trigo de nivel 1 sin entrar en los sólidos y sin que la escuadra cambie de columnas; en campo abierto va en su
// sitio; dos escuadras aliadas se cruzan; una bandera cuenta los hombres que están dentro; y cae el hombre de la primera fila más cercano.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { trazadoDeAldea } from '../src/batalla/campo/aldea';
import { estampar, refinar, type Rejilla } from '../src/batalla/campo/pueblo';
import { empacarDesvios, enElCampo, sitiosDe } from '../src/batalla/soldados';
import { CELDA_CAMINO } from '../servidor-batalla/campoAparte';
import { enRecta } from '../servidor-batalla/camino';
import { RADIO_A_PIE } from '../servidor-batalla/hombres';
import { fondo, frente, paso, type Bandera, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { choca, despejado, solidosDe } from '../servidor-batalla/solidos';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.5, alcance: 2 } };

/** Una milicia de 30 en línea, 10 de frente. */
const milicia = (id: string, x: number, y: number, rumbo: number, extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado: 'atacante', nombre: id, mando: { humano: 'ana' }, tropa: MILICIA, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } } });
/** Lo que pide `sitiosDe` / `empacarDesvios`, como lo manda el servidor. */
const visto = (b: Bloque) => ({ id: b.id, tropaId: b.tropa.id, formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b), x: b.x, y: b.y, rumbo: b.rumbo });
/** Lo más lejos que está un hombre de su sitio (m). */
const lejos = (b: Bloque) => Math.max(...sitiosDe(visto(b)).map((s, i) => { const p = enElCampo(b, s), h = b.hombres![i]!; return Math.hypot(h.x - p.x, h.y - p.y); }));

describe('el movimiento por hombre', () => {
  test('en la aldea de trigo 1: del campamento atacante por su puerta (6,8 m) y un paso de ~3 m a la granja del centro, sin cambiar de columnas ni chocar', () => {
    const LADO = 1200, libre = (c: number): Rejilla => ({ lado: LADO, celda: c, n: Math.ceil(LADO / c), celdas: new Uint8Array(Math.ceil(LADO / c) ** 2) });
    const trigo1 = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 1, recurso: 'trigo', cultivo: 'trigo' });
    const spawns = { atacante: { x: 275, y: 0 }, defensor: { x: -275, y: 0 }, eje: { x: 1, y: 0 }, puntos: [], giro: 0, distancia: 275, radio: 25 };
    const t = trazadoDeAldea(trigo1, spawns as never)!, r = refinar(libre(4), CELDA_CAMINO), s = solidosDe(t, libre(4));
    estampar(t, r);
    const cm = t.campamentos.atacante.centro, b = milicia('m', cm.x, cm.y, Math.PI, { orden: { mover: t.centro } }), bt = { ...campo(b), noSePisa: r, solidos: s };
    let k = 0, choques = 0;
    for (; k < 2000 && 'mover' in b.orden; k++) {
      paso(bt);
      expect(b.columnas).toBe(10);
      choques += b.hombres!.filter((h) => choca(s, h, RADIO_A_PIE)).length;
    }
    expect('mover' in b.orden, 'el ancla llega').toBe(false);
    for (let i = 0; i < 60; i++) {
      paso(bt);
      choques += b.hombres!.filter((h) => choca(s, h, RADIO_A_PIE)).length;
    }
    expect(Math.hypot(b.x - t.centro.x, b.y - t.centro.y)).toBeLessThan(0.5);
    expect(choques).toBe(0);
    expect(b.hombres).toHaveLength(30);
    expect(lejos(b)).toBeLessThan(0.5);
  });

  test('en campo abierto, marchando en formación, los desvíos van vacíos o casi', () => {
    const b = milicia('m', 0, 0, 0, { orden: { mover: { x: 60, y: 0 } } }), bt = campo(b);
    for (let k = 0; 'mover' in b.orden; k++) {
      paso(bt);
      if (k >= 4) expect(empacarDesvios(visto(b), b.hombres!).length / 3).toBeLessThanOrEqual(2);
    }
  });

  test('el ancla espera a los que se quedan atrás (a un cuarto de su paso, sin pararse) y vuelve a su paso cuando la alcanzan', () => {
    const b = milicia('m', 0, 0, 0, { orden: { mover: { x: 200, y: 0 } } }), bt = campo(b), anda = () => { const x = b.x; paso(bt); return b.x - x; };
    anda();
    const suelto = anda();
    for (const h of b.hombres!) h.x -= 10;
    anda();
    const frenado = anda();
    expect(frenado / suelto).toBeGreaterThan(0.2);
    expect(frenado / suelto).toBeLessThan(0.3);
    let k = 0;
    while (anda() < suelto * 0.99) k++;
    expect(k, 'pasos hasta volver a su paso').toBeLessThan(40);
  });

  test('dos escuadras aliadas que se cruzan llegan las dos', () => {
    const a = milicia('a', -30, 0, 0, { orden: { mover: { x: 30, y: 0 } } }), c = milicia('c', 0, -30, Math.PI / 2, { orden: { mover: { x: 0, y: 30 } } }), bt = campo(a, c);
    for (let k = 0; k < 400 && ('mover' in a.orden || 'mover' in c.orden); k++) paso(bt);
    for (let k = 0; k < 20; k++) paso(bt);
    expect(['mover' in a.orden, 'mover' in c.orden]).toEqual([false, false]);
    expect(lejos(a)).toBeLessThan(0.5);
    expect(lejos(c)).toBeLessThan(0.5);
  });

  test('una bandera cuenta los hombres dentro de su círculo, no el centro de la escuadra', () => {
    // el ancla, a 21 m de la bandera (fuera de sus 20 m); la primera fila, mirando a ella, a 19,95 m
    const f: Bandera = { id: 'f', x: 0, y: 0, de: 'defensor', dueno: 'defensor', base: false, bloqueada: false, progreso: 0, tomando: null, disputado: false };
    const b = milicia('m', 21, 0, Math.PI), bt = { ...campo(b), banderas: [f] };
    paso(bt);
    expect(f.tomando).toBe('atacante');
    const lejana = milicia('m', 23, 0, Math.PI), f2 = { ...f, progreso: 0, tomando: null }, bt2 = { ...campo(lejana), banderas: [f2] };
    paso(bt2);
    expect(f2.tomando).toBeNull();
  });

  test('en el cuerpo a cuerpo cae el hombre de la primera fila más cercano al enemigo, y el último ocupa su sitio', () => {
    // el enemigo, a medio metro de su frente y delante de su ala izquierda (y > 0)
    const m = milicia('m', 0, 0, 0), e = milicia('e', fondo(m) + 0.5, 4, Math.PI, { lado: 'defensor', mando: { ia: 'defensor' } }), bt = campo(m, e);
    paso(bt);
    for (let k = 0; k < 200 && m.soldados === 30; k++) {
      const antes = m.hombres!.map((h) => ({ ...h }));
      paso(bt);
      if (m.soldados === 30) continue;
      expect(m.soldados).toBe(29);
      expect(m.hombres).toHaveLength(29);
      // la primera fila (sitios 0 a 9): el que cayó (el más cercano al enemigo) es el único que no está donde estaba; ahí va el que era el último
      const fila = antes.slice(0, 10).map((h, i) => [i, Math.hypot(h.x - e.x, h.y - e.y)] as const).sort((x, y) => x[1] - y[1]);
      const movidos = m.hombres!.slice(0, 10).flatMap((h, i) => (Math.hypot(h.x - antes[i]!.x, h.y - antes[i]!.y) > 0.5 ? [i] : []));
      expect(movidos).toEqual([fila[0]![0]]);
      expect(Math.hypot(m.hombres![fila[0]![0]]!.x - antes[29]!.x, m.hombres![fila[0]![0]]!.y - antes[29]!.y)).toBeLessThan(0.6);
    }
    expect(m.soldados).toBe(29);
  });
});

// la mesa, aldea de trigo nivel 1: la milicia se quedaba parada para siempre junto al poste de la puerta del campamento. `enRecta` miraba cada
// medio metro y, con celdas de 1 m, no veía la esquina del poste: el ancla iba recta, su paso caía en el poste y se paraba
test('la línea recta no se cuela por la esquina de una celda que no se pisa', () => {
  const r: Rejilla = { lado: 10, celda: 1, n: 10, celdas: new Uint8Array(100) };
  r.celdas[5 * 10 + 5] = 1; // la celda de x, y en [0, 1)
  // x + y = 0,04: corta un triangulito de la celda junto a (0, 0), entre dos muestras de medio metro
  expect(enRecta(r, { x: -1.2, y: 1.24 }, { x: 1.2, y: -1.16 })).toBe(false);
  expect(enRecta(r, { x: -1.2, y: 1.14 }, { x: 1.2, y: -1.26 })).toBe(true);
  // por la esquina justa, entre dos que no se pisan, no se pasa
  r.celdas[5 * 10 + 5] = 0;
  [r.celdas[4 * 10 + 5], r.celdas[5 * 10 + 4]] = [1, 1];
  expect(enRecta(r, { x: -0.5, y: -0.5 }, { x: 0.5, y: 0.5 })).toBe(false);
});

// la mesa, aldea de trigo nivel 1: el corral era su caja, y la media línea de la milicia que pasaba junto a él se quedaba apiñada en la
// hierba, fuera de su cerca redonda, porque sus sitios caían en las esquinas de la caja
test('el corral de la aldea es su cerca redonda: no se cruza, pero junto a ella (donde estaban las esquinas de su caja) se pisa', () => {
  const trigo1 = create(PuebloEnBatallaSchema, { tipo: TipoEstructuraOcupable.ESTRUCTURA_ALDEA, nivel: 1, recurso: 'trigo', cultivo: 'trigo' });
  const spawns = { atacante: { x: 275, y: 0 }, defensor: { x: -275, y: 0 }, eje: { x: 1, y: 0 }, puntos: [], giro: 0, distancia: 275, radio: 25 };
  const t = trazadoDeAldea(trigo1, spawns as never)!, s = solidosDe(t, { lado: 1200, celda: 4, n: 300, celdas: new Uint8Array(300 * 300) });
  // el corral de la planta (aldea-1.json): en (15, −1,5) ul, de 12 × 9; a 4,55 m por ul, radio (9 − 0,3) / 2 ul
  const k = 13.65 / 3, c = { x: 15 * k, y: -1.5 * k }, r = 4.35 * k;
  expect(choca(s, { x: c.x + r * 0.85, y: c.y + r * 0.85 }, RADIO_A_PIE), 'en la esquina de la caja, fuera del círculo').toBe(false);
  expect(choca(s, { x: c.x + r, y: c.y }, RADIO_A_PIE), 'sobre la cerca').toBe(true);
  expect(despejado(s, { x: c.x + r + 5, y: c.y }, c, RADIO_A_PIE), 'de fuera adentro').toBe(false);
});
