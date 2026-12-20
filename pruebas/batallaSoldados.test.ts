import { describe, expect, test } from 'vitest';
import type { BloqueVisto } from '../servidor-batalla/protocolo';
import { empacarDesvios, enElCampo, hombresEn, posicionesDe, sitios, sitiosDe, Tropa } from '../src/batalla/soldados';

const bloque = (extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id: 'b', lado: 'atacante', nombre: 'b', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'muro_escudos', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'espadachines_cobre', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', ruta: [], blanco: null, tiros: null, ...extra,
});

/** Corre `segundos` a 60 cuadros por segundo, con el bloque en `b(t)`. */
function correr(t: Tropa, b: (s: number) => BloqueVisto, segundos: number, desde = 0) {
  for (let s = desde; s < desde + segundos; s += 1 / 60) t.actualizar(b(s), 1 / 60);
}

describe('los soldados de un bloque', () => {
  test('los sitios: filas desde el frente, la última centrada, y la cuña en punta', () => {
    const s = sitios('muro_escudos', 25, 9, 9, 3.6, 'b');
    expect(s.filter((x) => x.fila === 0)).toHaveLength(9);
    expect(s.filter((x) => x.fila === 2).map((x) => x.lado)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(s[0]!.delante).toBeGreaterThan(s[24]!.delante);
    const cuna = sitios('cuna', 10, 5, 5, 3, 'b');
    expect([0, 1, 2, 3].map((f) => cuna.filter((x) => x.fila === f).length)).toEqual([1, 2, 3, 4]);
  });

  test('el desvío es fijo por bloque y sitio, y la dispersa está más desordenada que la línea', () => {
    expect(sitios('linea', 20, 7, 7, 3.6, 'x')).toEqual(sitios('linea', 20, 7, 7, 3.6, 'x'));
    const fuera = (f: string) => Math.max(...sitios(f, 20, 10, 10, 2, 'x').map((s, i) => Math.abs(s.lado - ((i % 10) - 4.5))));
    expect(fuera('dispersa')).toBeGreaterThan(2 * fuera('linea'));
  });

  test('desvíos: ida y vuelta a 5 cm, los de menos de 25 cm no se mandan y en formación va vacío', () => {
    const b = bloque({ x: 10, y: -4, rumbo: 0.7 }), sitiosB = posicionesDe(b);
    expect(empacarDesvios(b, sitiosB)).toEqual([]);
    expect(sitiosDe(b)).toHaveLength(25);
    const hombres = sitiosB.map((p, i) => (i === 3 ? { x: p.x + 1.234, y: p.y - 0.567 } : i === 7 ? { x: p.x + 0.2, y: p.y } : p));
    const desvios = empacarDesvios(b, hombres);
    expect(desvios).toHaveLength(3);
    expect(desvios[0]).toBe(3);
    posicionesDe({ ...b, desvios }).forEach((p, i) => {
      if (i === 7) return; // dentro de los 25 cm: se queda en su sitio
      expect(Math.abs(p.x - hombres[i]!.x)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(Math.abs(p.y - hombres[i]!.y)).toBeLessThanOrEqual(0.05 + 1e-9);
    });
  });

  test('un soldado con desvío llega a la posición del servidor y los demás a sus sitios', () => {
    const t = new Tropa(), b = bloque({ desvios: [4, 15, -20] });
    correr(t, () => b, 5);
    const quedan = posicionesDe(bloque()), p = quedan[4]!;
    t.soldados.forEach((s, i) => {
      const esperado = i === 4 ? { x: p.x + 1.5, y: p.y - 2 } : quedan[i]!;
      expect(Math.hypot(s.x - esperado.x, s.y - esperado.y)).toBeLessThan(0.15);
    });
  });

  test('el arrollado por una carga (derribados) sale despedido deprisa, sin girarse, y ladeado; el que no, anda a su paso', () => {
    const t = new Tropa(), antes = bloque();
    t.actualizar(antes, 0);
    const hombres = posicionesDe(antes);
    hombres[0] = { x: hombres[0]!.x + 3, y: hombres[0]!.y };
    hombres[1] = { x: hombres[1]!.x + 3, y: hombres[1]!.y };
    const b = { ...antes, desvios: empacarDesvios(antes, hombres), derribados: [0] };
    const x0 = t.soldados.map((s) => s.x), rumbo0 = t.soldados[0]!.rumbo;
    correr(t, () => b, 0.25);
    expect(t.soldados[0]!.x - x0[0]!).toBeGreaterThan(1.5);
    expect(t.soldados[1]!.x - x0[1]!).toBeLessThan(0.6);
    expect(t.soldados[0]!.rumbo).toBe(rumbo0);
    expect(Math.abs(t.soldados[0]!.balanceo)).toBeGreaterThan(0.3);
  });

  test('al caer el hombre 3, el último soldado toma su sitio desde donde estaba (como `quitarHombres` del servidor) y los demás no se mueven', () => {
    const t = new Tropa(), antes = bloque();
    t.actualizar(antes, 0);
    const donde = t.soldados.map((s) => ({ x: s.x, y: s.y })), hombres = posicionesDe(antes);
    hombres[3] = hombres.pop()!;
    const despues = bloque({ soldados: 24 });
    t.actualizar({ ...despues, desvios: empacarDesvios(despues, hombres) }, 0);
    expect(t.soldados).toHaveLength(24);
    t.soldados.forEach((s, i) => expect(Math.hypot(s.x - (i === 3 ? donde[24]! : donde[i]!).x, s.y - (i === 3 ? donde[24]! : donde[i]!).y), `${i}`).toBeLessThan(1e-9));
  });

  test('siguen al bloque: arrancan en onda desde la primera fila y van en su sitio cuando el bloque marcha', () => {
    const t = new Tropa(), anda = (s: number) => bloque({ x: s < 1 ? 0 : (s - 1) * 1.5 });
    correr(t, anda, 1);
    correr(t, anda, 0.25, 1);
    const fila = (f: number) => t.soldados.filter((s) => sitios('muro_escudos', 25, 9, 9, 3.6, 'b')[s.sitio]!.fila === f);
    const avance = (f: number) => Math.max(...fila(f).map((s) => s.x - enElCampo(bloque(), sitios('muro_escudos', 25, 9, 9, 3.6, 'b')[s.sitio]!).x));
    expect(avance(0)).toBeGreaterThan(avance(2));
    correr(t, anda, 6, 1.25);
    const b = anda(7.25), s = sitios('muro_escudos', 25, 9, 9, 3.6, 'b');
    for (const x of t.soldados) expect(Math.hypot(x.x - enElCampo(b, s[x.sitio]!).x, x.y - enElCampo(b, s[x.sitio]!).y)).toBeLessThan(0.3);
  });

  test('al caer hombres se quitan los de los últimos sitios y los demás siguen donde estaban, sin saltos', () => {
    const t = new Tropa();
    correr(t, () => bloque(), 0.5);
    t.actualizar(bloque({ soldados: 20 }), 1 / 60);
    expect(t.soldados).toHaveLength(20);
    expect(t.soldados.map((s) => s.sitio)).toEqual(Array.from({ length: 20 }, (_, i) => i));
    const antes = t.soldados.map((s) => ({ ...s }));
    t.actualizar(bloque({ soldados: 20 }), 1 / 60);
    t.soldados.forEach((s, i) => expect(Math.hypot(s.x - antes[i]!.x, s.y - antes[i]!.y)).toBeLessThan(0.1));
    correr(t, () => bloque({ soldados: 20 }), 4);
    const s = sitios('muro_escudos', 20, 9, 9, 3.6, 'b');
    for (const x of t.soldados) expect(Math.hypot(x.x - enElCampo(bloque(), s[x.sitio]!).x, x.y - enElCampo(bloque(), s[x.sitio]!).y)).toBeLessThan(0.15);
  });

  test('los círculos del trazo y de Espacio caen donde se ponen sus soldados', () => {
    // los de un bloque que ya está allí: en los mismos sitios que sus soldados
    for (const b of [bloque({ x: 10, y: -4, rumbo: 0.7 }), bloque({ tropaId: 'honderos', formacion: 'dispersa', soldados: 20, columnas: 10, frente: 20, fondo: 4 })]) {
      const t = new Tropa();
      t.actualizar(b, 0);
      expect(hombresEn(b, b)).toEqual(t.soldados.map((s) => ({ x: s.x, y: s.y })));
    }
    // en otro sitio y con otros hombres de frente (los de un trazo): los del bloque cuando llegue y se forme así, con la misma separación
    const b = bloque({ formacion: 'linea', tropaId: 'x' }), lateral = b.frente / b.columnas, filas = b.fondo / Math.ceil(b.soldados / b.columnas);
    const llegado = bloque({ formacion: 'linea', tropaId: 'x', x: 50, y: 20, rumbo: Math.PI / 2, columnas: 13, frente: 13 * lateral, fondo: 2 * filas });
    const t = new Tropa();
    t.actualizar(llegado, 0);
    const hombres = hombresEn(b, { x: 50, y: 20, rumbo: Math.PI / 2 }, 13);
    expect(hombres).toHaveLength(25);
    hombres.forEach((h, i) => {
      expect(h.x).toBeCloseTo(t.soldados[i]!.x, 9);
      expect(h.y).toBeCloseTo(t.soldados[i]!.y, 9);
    });
  });
});
