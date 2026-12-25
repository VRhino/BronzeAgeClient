// Las batallas por individuos, fase 1 (docs/Batallas_Por_Individuos.md §5.4): cada hombre de una escuadra sigue a su ancla por las puertas y
// las calles de la aldea de trigo de nivel 1 sin entrar en los sólidos y sin que la escuadra cambie de columnas; en campo abierto va en su
// sitio; dos escuadras aliadas se cruzan sin pisarse; una bandera cuenta los hombres que están dentro; y cae el hombre de la primera fila más cercano.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { PuebloEnBatallaSchema, TipoEstructuraOcupable } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { trazadoDeAldea } from '../src/batalla/campo/aldea';
import { estampar, refinar, type Rejilla } from '../src/batalla/campo/pueblo';
import { empacarDesvios, enElCampo, sitiosDe } from '../src/batalla/soldados';
import { CELDA_CAMINO } from '../servidor-batalla/campoAparte';
import { enRecta } from '../servidor-batalla/camino';
import { RADIO_A_PIE } from '../servidor-batalla/hombres';
import { distancia, fondo, frente, paso, trabados, type Bandera, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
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

  /** Lo más juntos que están dos hombres de escuadras distintas, y los que hay como mucho a 1 m de uno. */
  const apretados = (bs: Bloque[]) => {
    const hs = bs.flatMap((b) => b.hombres!.map((h) => ({ h, b })));
    let junto = Infinity, max = 0;
    for (const p of hs) {
      const ds = hs.filter((q) => q !== p).map((q) => ({ b: q.b, d: Math.hypot(q.h.x - p.h.x, q.h.y - p.h.y) }));
      junto = Math.min(junto, ...ds.filter((q) => q.b !== p.b).map((q) => q.d));
      max = Math.max(max, ds.filter((q) => q.d < 1).length);
    }
    return { junto, max };
  };

  test('diez escuadras aliadas mandadas al mismo punto no se amontonan: ni en marcha ni al llegar hay dos hombres en el mismo sitio, y acaban quietas', () => {
    const bs = Array.from({ length: 10 }, (_, i) => milicia(`m${i}`, 60 * Math.cos(i), 60 * Math.sin(i), i + Math.PI, { orden: { mover: { x: 0, y: 0 } } })), bt = campo(...bs);
    for (let k = 0; k < 800; k++) {
      paso(bt);
      if (k % 20 === 0) expect(apretados(bs).max, `a los ${bt.t} s`).toBeLessThan(13);
    }
    expect(bs.filter((b) => 'mover' in b.orden).map((b) => b.id)).toEqual([]);
    expect(apretados(bs).junto).toBeGreaterThan(0.5);
    const antes = bs.flatMap((b) => b.hombres!.map((h) => ({ ...h })));
    for (let k = 0; k < 20; k++) paso(bt);
    expect(Math.max(...bs.flatMap((b) => b.hombres!).map((h, i) => Math.hypot(h.x - antes[i]!.x, h.y - antes[i]!.y))), 'nadie tiembla').toBeLessThan(0.1);
  }, 30_000);

  test('dos escuadras que se corren a la vez hacia un lado llegan las dos: el sitio de la que también se va no cuenta como ocupado', () => {
    const a = milicia('a', 0, 0, 0, { orden: { mover: { x: 0, y: 11 } } }), c = milicia('c', 0, 11, 0, { orden: { mover: { x: 0, y: 22 } } }), bt = campo(a, c);
    for (let k = 0; k < 200; k++) paso(bt);
    expect([a.y, c.y].map(Math.round)).toEqual([11, 22]);
  });

  test('la que va detrás por el mismo camino espera a la de delante, y la más rápida la adelanta', () => {
    const lenta = milicia('a', 0, 0, 0, { orden: { mover: { x: 100, y: 0 } } }), detras = milicia('c', -8, 0, 0, { orden: { mover: { x: 100, y: 0 }, correr: true } }), bt = campo(lenta, detras);
    for (let k = 0; k < 60; k++) {
      paso(bt);
      expect(distancia(lenta, detras)).toBeGreaterThan(0);
    }
    const rapida = milicia('r', -20, 0, 0, { tropa: { ...MILICIA, velocidad: 60 }, orden: { mover: { x: 100, y: 0 } } }), b2 = campo(milicia('a', 0, 0, 0, { orden: { mover: { x: 100, y: 0 } } }), rapida);
    for (let k = 0; k < 600 && 'mover' in rapida.orden; k++) paso(b2);
    expect(rapida.x).toBeGreaterThan(b2.bloques[0]!.x);
  });

  test('la que va a atacar a uno que ya pelea con otra aliada la rodea y le entra por un lado', () => {
    const a = milicia('a', 0, 0, 0, { orden: { atacar: 'e' } }), c = milicia('c', -12, 0, 0, { orden: { atacar: 'e' } }), e = milicia('e', 6, 0, Math.PI, { lado: 'defensor', mando: { ia: 'defensor' } }), bt = campo(a, c, e);
    for (let k = 0; k < 120 && !trabados(bt, c).length; k++) paso(bt);
    expect(trabados(bt, c)).toEqual([e]);
    expect(trabados(bt, a)).toEqual([e]);
    expect(Math.abs(c.y - a.y)).toBeGreaterThan(4);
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

  test('en el cuerpo a cuerpo cae un hombre al que pegaron, y el último ocupa su sitio', () => {
    // el enemigo, a medio metro de su frente y delante de su ala izquierda (y > 0)
    const m = milicia('m', 0, 0, 0), e = milicia('e', fondo(m) + 0.5, 4, Math.PI, { lado: 'defensor', mando: { ia: 'defensor' } }), bt = campo(m, e);
    paso(bt);
    for (let k = 0; k < 200 && m.soldados === 30; k++) {
      const antes = m.hombres!.map((h) => ({ ...h })), heridas = [...(m.heridas ?? [])];
      paso(bt);
      if (m.soldados === 30) continue;
      expect(m.soldados).toBe(29);
      expect(m.hombres).toHaveLength(29);
      // en su sitio está ahora el que era el último; y era de los heridos, de la primera fila (sitios 0 a 9)
      const cayo = m.hombres!.findIndex((h) => Math.hypot(h.x - antes[29]!.x, h.y - antes[29]!.y) < 0.6);
      expect(cayo).toBeGreaterThanOrEqual(0);
      expect(cayo).toBeLessThan(10);
      expect(heridas[cayo]).toBeGreaterThan(0);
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
  // el corral de la planta (aldea-1.json): en (15, −1,5) ul, de 12 × 9; a 4,55 m por ul, radio (9 − 0,3) / 2 ul; en el campo, con el giro de la aldea
  const k = 13.65 / 3, g = t.planta!.giro, en = (x: number, y: number) => ({ x: x * Math.cos(g) - y * Math.sin(g), y: x * Math.sin(g) + y * Math.cos(g) });
  const r = 4.35 * k, c = en(15 * k, -1.5 * k), mas = (x: number, y: number) => { const d = en(x, y); return { x: c.x + d.x, y: c.y + d.y }; };
  expect(choca(s, mas(r * 0.85, r * 0.85), RADIO_A_PIE), 'en la esquina de la caja, fuera del círculo').toBe(false);
  expect(choca(s, mas(r, 0), RADIO_A_PIE), 'sobre la cerca').toBe(true);
  expect(despejado(s, mas(r + 5, 0), c, RADIO_A_PIE), 'de fuera adentro').toBe(false);
});
