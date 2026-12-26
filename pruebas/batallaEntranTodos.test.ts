// Trabada, la infantería entra entera a pelear; la de lanza afianzada guarda la línea y pega con las dos filas hasta que le mandan atacar (Víctor, 2026-12-26).
import { describe, expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { datosDe } from '../servidor-batalla/batalla';
import { columnasPara, ladoRecibido, ordenar, paso, trabados, type Batalla, type Bloque } from '../servidor-batalla/reglas';

const TROPAS = new Map(datosDe(datos as never).tropas.map((t) => [t.id, t]));
const escuadra = (id: string, lado: Bloque['lado'], tropaId: string, x: number, rumbo: number, extra: Partial<Bloque> = {}): Bloque => {
  const tropa = TROPAS.get(tropaId)!, n = 25, formacion = tropaId === 'milicia_lanceros' ? 'linea' : 'reposo';
  return {
    id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y: 0, rumbo, columnas: columnasPara(tropaId, formacion, n, tropa.tier), formacion, permitidas: [formacion],
    soldados: n, iniciales: n, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
  };
};
/** `a`, quieta mirando al este, y unos mineros que le atacan de frente. */
const choque = (tropaId: string) => {
  const a = escuadra('a', 'defensor', tropaId, 0, 0), d = escuadra('d', 'atacante', 'mineros', 25, Math.PI, { orden: { atacar: 'a', correr: true } });
  const bt: Batalla = { bloques: [a, d], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } } };
  for (let k = 0; k < 200 && !trabados(bt, a).length; k++) paso(bt);
  return { a, d, bt };
};
const pasos = (bt: Batalla, s: number) => { for (let k = 0; k < s * 4; k++) paso(bt); };
const pegan = (b: Bloque) => b.golpean!.length / b.soldados;
/** Los hombres de la línea de `a` (mira al este), por filas: la de delante y la de detrás. */
const filas = (a: Bloque) => [a.hombres!.filter((h) => h.x > 0), a.hombres!.filter((h) => h.x <= 0)] as const;

test('la vida, el doble de la del catálogo', () => {
  expect(TROPAS.get('mineros')!.combate.vida).toBe(900);
});

test('las levas entran enteras: a los 4 s pega casi toda la tropa de los dos bandos', () => {
  const { a, d, bt } = choque('lenadores');
  pasos(bt, 4);
  expect(pegan(a)).toBeGreaterThan(0.8);
  expect(pegan(d)).toBeGreaterThan(0.8);
});

describe('la milicia quieta en línea', () => {
  test('no sale de sus dos filas, pega con las dos y el de detrás tapa el hueco del de delante', () => {
    const { a, bt } = choque('milicia_lanceros');
    pasos(bt, 4);
    expect(a.afianzada).toBe(true);
    const pega = new Set(a.golpean!.map((i) => a.hombres![i]!));
    for (const f of filas(a)) expect(f.filter((h) => pega.has(h)).length / f.length).toBeGreaterThan(0.8);
    for (let k = 0; k < 200 && a.soldados === 25; k++) paso(bt);
    expect(a.soldados).toBeLessThan(25);
    pasos(bt, 2);
    expect(a.hombres!.every((h) => Math.abs(Math.abs(h.x) - 0.525) < 0.5)).toBe(true);
    expect(filas(a)[0]).toHaveLength(13);
  });

  test('con la orden de atacar rompe la línea y entra entera', () => {
    const { a, bt } = choque('milicia_lanceros');
    pasos(bt, 1);
    ordenar(bt, 'defensor', 'a', { atacar: 'd' });
    pasos(bt, 3);
    expect(a.afianzada).toBe(false);
    expect(pegan(a)).toBeGreaterThan(0.8);
    expect(a.hombres!.filter((h) => Math.abs(Math.abs(h.x) - 0.525) > 0.5).length).toBeGreaterThan(a.soldados / 2);
  });

  test('la máquina no la saca de la línea', () => {
    const { a, bt } = choque('milicia_lanceros');
    a.mando = { ia: 'defensor' };
    pasos(bt, 3);
    expect(a.afianzada).toBe(true);
  });
});

test('nadie va tras el que se retira: la tropa quieta vuelve a su sitio', () => {
  const { a, bt } = choque('lenadores');
  pasos(bt, 2);
  ordenar(bt, 'atacante', 'd', { mover: { x: 100, y: 0 }, correr: true });
  pasos(bt, 6);
  expect(trabados(bt, a)).toEqual([]);
  expect(Math.max(...a.hombres!.map((h) => Math.hypot(h.x - a.x, h.y - a.y)))).toBeLessThan(12);
});

describe('el flanco, solo hasta que la tropa se gira (Víctor, 2026-12-26)', () => {
  /** `a`, quieta mirando al este, y unos mineros que le entran por el costado (`n`), o de frente y otros por el costado (`dos`). */
  const porElCostado = (tropaId: string, dos = false) => {
    const a = escuadra('a', 'defensor', tropaId, 0, 0), ataca = { orden: { atacar: 'a', correr: true } } as const;
    const n = escuadra('n', 'atacante', 'mineros', 5, -Math.PI / 2, { y: dos ? 36 : 30, ...ataca }), d = escuadra('d', 'atacante', 'mineros', 20, Math.PI, ataca);
    const bt: Batalla = { bloques: dos ? [a, d, n] : [a, n], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } } };
    for (let k = 0; k < 200 && !trabados(bt, a).includes(n); k++) paso(bt);
    return { a, d, n, bt };
  };

  test('la que ataca por el costado empieza pegando de flanco; la atacada se gira hacia ella y ya le pega de frente', () => {
    const { a, n, bt } = porElCostado('lenadores');
    paso(bt);
    expect(ladoRecibido(a, n)).toBe('flanco');
    pasos(bt, 3);
    expect(ladoRecibido(a, n)).toBe('frente');
    expect(a.rumbo).toBeGreaterThan(Math.PI / 4);
  });

  test('si ya pelea con otra, no se gira: la segunda le pega de flanco toda la pelea', () => {
    const { a, d, n, bt } = porElCostado('lenadores', true);
    pasos(bt, 5);
    expect(a.estado).not.toBe('desbandada');
    expect([ladoRecibido(a, d), ladoRecibido(a, n)]).toEqual(['frente', 'flanco']);
    expect(Math.abs(a.rumbo)).toBeLessThan(0.3);
  });

  test('la que guarda la línea no se gira', () => {
    const { a, n, bt } = porElCostado('milicia_lanceros');
    pasos(bt, 5);
    expect(a.afianzada).toBe(true);
    expect(a.rumbo).toBe(0);
    expect(n.golpean!.map((i) => ladoRecibido(a, n, n.hombres![i]))).toContain('flanco');
  });
});

describe('la bandera va con sus hombres (Víctor, 2026-12-26)', () => {
  /** `a` echa a `d` y sus hombres van a ayudar a `c`, 14 m al lado, contra `e`: lo que se apartan de media de sus sitios, y lo que anda la bandera. */
  const ayuda = (extra: Partial<Bloque>, orden: Bloque['orden']) => {
    const a = escuadra('a', 'defensor', 'lenadores', 0, 0, extra), c = escuadra('c', 'defensor', 'lenadores', 0, 0, { y: 14 });
    const d = escuadra('d', 'atacante', 'mineros', 12, Math.PI, { orden: { atacar: 'a', correr: true } }), e = escuadra('e', 'atacante', 'mineros', 12, Math.PI, { y: 14, orden: { atacar: 'c', correr: true } });
    const bt: Batalla = { bloques: [a, c, d, e], t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: 1, y: 0 }, defensor: { x: -1, y: 0 } } };
    pasos(bt, 4);
    [d.moral, a.orden] = [0, orden];
    let lejos = 0;
    for (let k = 0; k < 40; k++) {
      paso(bt);
      lejos = Math.max(lejos, Math.hypot(a.hombres!.reduce((t, h) => t + h.x, 0) / a.soldados - a.x, a.hombres!.reduce((t, h) => t + h.y, 0) / a.soldados - a.y));
    }
    return { lejos, anda: Math.hypot(a.x, a.y) };
  };

  test('si van a ayudar a otra, va con ellos', () => {
    const r = ayuda({}, { atacar: 'e', correr: true });
    expect(r.anda).toBeGreaterThan(3);
    expect(r.lejos).toBeLessThan(6);
  });

  test('en guardia y quieta, marca su puesto', () => {
    expect(ayuda({ guardia: true }, { quieto: true }).anda).toBe(0);
  });
});
