// Afianzarse (brace) y las bonificaciones de daño del cuerpo a cuerpo (Víctor, 2026-12-20): solo las tropas de lanza, paradas y en línea; +15 %, hasta 3
// enemigos por hombre, la 2.ª fila pega por encima y solo hacia delante; la caballería que carga de frente contra ella pierde la carga y recibe el doble;
// la lanza +50 % contra la caballería y la caballería +25 % contra las de tiro.
import { describe, expect, test } from 'vitest';
import { sitiosDe } from '../src/batalla/soldados';
import { afianzar, danoCuerpoACuerpo, fondo, formar, frente, ordenar, paso, REGLAS, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const LANCERO: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: { ...cero, perforante: 10 }, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const ESPADA: Tropa = { ...LANCERO, id: 'espadachines_bronce' };
const CABALLO: Tropa = { ...LANCERO, id: 'exploradores_caballo', velocidad: 90 };
const TIRO: Tropa = { ...LANCERO, id: 'honderos', combate: { ...LANCERO.combate, municion: 10 } };

const bloque = (id: string, lado: Bloque['lado'], x: number, y: number, rumbo: number, tropa: Tropa, extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea', 'muro_escudos'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
const filas = (b: Bloque) => sitiosDe({ id: b.id, tropaId: b.tropa.id, formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b) }).map((s) => s.fila);
/** Dos bloques pegados de frente: `a` mira al este y `d`, al oeste. */
const cara = (ta: Tropa, td: Tropa, ea: Partial<Bloque> = {}, ed: Partial<Bloque> = {}) => {
  const a = bloque('a', 'atacante', 0, 0, 0, ta, ea);
  return [a, bloque('d', 'defensor', fondo(a) + 1, 0, Math.PI, td, ed)] as const;
};

describe('afianzar: quién puede y cuándo se pierde', () => {
  test('solo de lanza, parada (sin cola) y en línea; con otra cosa se rechaza, y dejarlo siempre vale', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, LANCERO), bt = campo(a, bloque('e', 'atacante', 20, 0, 0, ESPADA), bloque('m', 'atacante', 40, 0, 0, LANCERO, { formacion: 'muro_escudos' }), bloque('o', 'atacante', 60, 0, 0, LANCERO, { orden: { mover: { x: 90, y: 0 } } }), bloque('c', 'atacante', 80, 0, 0, LANCERO, { cola: [{ mover: { x: 90, y: 0 } }] }));
    expect(afianzar(bt, 'atacante', 'a', true)).toBeNull();
    expect(a.afianzada).toBe(true);
    for (const id of ['e', 'm', 'o', 'c']) expect(afianzar(bt, 'atacante', id, true)).toBe('no_puede_afianzar');
    expect(afianzar(bt, 'atacante', 'e', false)).toBeNull();
    expect(afianzar(bt, 'atacante', 'a', false)).toBeNull();
    expect(a.afianzada).toBe(false);
    expect(afianzar(bt, 'defensor', 'a', true)).toBe('no_es_tuyo');
    expect(afianzar(bt, 'atacante', 'z', true)).toBe('no_existe');
    expect(afianzar(bt, 'atacante', 'a', 'si' as never)).toBe('orden_invalida');
  });

  test('se pierde al recibir una orden de mover, atacar o retirada, al cambiar de formación y al desbandarse; «alto» no la quita', () => {
    const parada = (): [Batalla, Bloque] => {
      const a = bloque('a', 'atacante', 0, 0, 0, LANCERO), bt = campo(a, bloque('e', 'defensor', 100, 0, Math.PI, ESPADA));
      afianzar(bt, 'atacante', 'a', true);
      return [bt, a];
    };
    for (const orden of [{ mover: { x: 30, y: 0 } }, { atacar: 'e' }, { retirada: true as const }]) {
      const [bt, a] = parada();
      ordenar(bt, 'atacante', 'a', orden);
      paso(bt);
      expect(a.afianzada, JSON.stringify(orden)).toBeFalsy();
    }
    let [bt, a] = parada();
    ordenar(bt, 'atacante', 'a', { quieto: true });
    paso(bt);
    expect(a.afianzada).toBe(true);
    [bt, a] = parada();
    formar(bt, 'atacante', 'a', 'muro_escudos');
    paso(bt);
    expect(a.afianzada).toBeFalsy();
    [bt, a] = parada();
    [a.estado, a.moral] = ['desbandada', 0];
    paso(bt);
    expect(a.afianzada).toBeFalsy();
  });

  test('con ella no se afianza el que huye', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, LANCERO, { estado: 'desbandada' });
    expect(afianzar(campo(a), 'atacante', 'a', true)).toBe('huyendo');
  });
});

describe('afianzada: el daño', () => {
  test('+15 % en cada golpe', () => {
    const dano = (si: boolean) => { const [a, d] = cara(LANCERO, ESPADA, { afianzada: si }); return danoCuerpoACuerpo(a, d, 1); };
    expect(dano(true) / dano(false)).toBeCloseTo(REGLAS.brace.dano, 9);
    expect(REGLAS.brace.dano).toBe(1.15);
  });

  test('cada hombre pega hasta a 3 enemigos distintos con el daño entero a cada uno, y la 2.ª fila pega por encima de la 1.ª', () => {
    const pega = (afianzada: boolean) => {
      const [a, d] = cara(LANCERO, ESPADA, { afianzada }, { formacion: 'muro_escudos', columnas: 15, soldados: 60, iniciales: 60 });
      const bt = campo(a, d);
      bt.gizmos = true;
      for (let k = 0; k < 40; k++) paso(bt);
      const f = filas(a), porHombre = new Map<number, number>();
      for (const g of a.golpes!) porHombre.set(g.i, (porHombre.get(g.i) ?? 0) + 1);
      return { max: Math.max(...porHombre.values()), segunda: a.golpean!.filter((i) => f[i] === 1).length, primera: a.golpean!.filter((i) => f[i] === 0).length };
    };
    const normal = pega(false), brace = pega(true);
    expect(normal.max).toBe(1);
    expect(normal.segunda).toBe(0);
    expect(brace.max).toBe(REGLAS.brace.blancos);
    expect(brace.segunda).toBeGreaterThan(0);
    expect(brace.primera).toBeGreaterThan(0);
  });

  test('solo pega hacia delante (±30° de su rumbo): al enemigo que tiene detrás no le pega, sin afianzar sí', () => {
    const golpea = (afianzada: boolean) => {
      const a = bloque('a', 'atacante', 0, 0, 0, LANCERO, { afianzada }), d = bloque('d', 'defensor', -(fondo(a) + 1), 0, 0, ESPADA);
      const bt = campo(a, d);
      for (let k = 0; k < 40; k++) paso(bt);
      return a.golpean!.length;
    };
    expect(golpea(false)).toBeGreaterThan(0);
    expect(golpea(true)).toBe(0);
  });
});

describe('afianzada contra la carga de caballería', () => {
  test('la caballería que carga de frente pierde el bonus de la carga contra ella, pero no de flanco', () => {
    const carga = (afianzada: boolean, y = 0) => {
      const d = bloque('d', 'defensor', 0, 0, 0, LANCERO, { afianzada }), a = bloque('a', 'atacante', y ? 0 : fondo(d) + 1, y || 0, Math.PI, CABALLO, { carga: 3 });
      return danoCuerpoACuerpo(a, d, 1);
    };
    expect(carga(false) / carga(true)).toBeCloseTo(1 + REGLAS.carga.caballeria, 9);
    expect(carga(false, 8) / carga(true, 8)).toBeCloseTo(1, 9);
  });

  test('y recibe el doble del daño de ese bloque mientras le dura la carga', () => {
    const dano = (carga: number) => {
      const d = bloque('d', 'defensor', 0, 0, 0, LANCERO, { afianzada: true }), a = bloque('a', 'atacante', fondo(d) + 1, 0, Math.PI, CABALLO, { carga });
      return danoCuerpoACuerpo(d, a, 1);
    };
    expect(dano(3) / dano(0)).toBeCloseTo(2, 9);
    expect(REGLAS.brace.contraCarga).toBe(2);
  });

  test('la carga sigue quitando moral al bloque afianzado (la de siempre)', () => {
    const moral = (afianzada: boolean) => {
      const d = bloque('d', 'defensor', 40, 0, Math.PI, LANCERO, { afianzada }), a = bloque('a', 'atacante', 0, 0, 0, CABALLO, { orden: { atacar: 'd', correr: true } });
      const bt = campo(a, d);
      for (let k = 0; k < 120 && !(a.carga! > 0); k++) paso(bt);
      expect(a.carga).toBeGreaterThan(0);
      return d.moral;
    };
    expect(moral(true)).toBeLessThan(100 - REGLAS.carga.moral + 1);
    expect(moral(true)).toBeCloseTo(moral(false), 5);
  });
});

describe('las bonificaciones contra caballería y contra tiro, con o sin brace', () => {
  test('la lanza hace un 50 % más a la caballería; las demás tropas, no', () => {
    const ratio = (ta: Tropa) => { const [a, d] = cara(ta, CABALLO), [, p] = cara(ta, { ...CABALLO, velocidad: 30 }); return danoCuerpoACuerpo(a, d, 1) / danoCuerpoACuerpo(a, p, 1); };
    expect(ratio(LANCERO)).toBeCloseTo(1.5, 9);
    expect(ratio(ESPADA)).toBeCloseTo(1, 9);
    for (const id of ['lanceros_mimbre', 'lanceros_pesados', 'hoplitas_ciudadanos', 'falangitas']) expect(ratio({ ...LANCERO, id })).toBeCloseTo(1.5, 9);
  });

  test('la caballería hace un 25 % más a las de tiro; contra las demás, nada', () => {
    const ratio = (ta: Tropa, td: Tropa) => { const [a, d] = cara(ta, td), [, p] = cara(ta, { ...td, combate: { ...td.combate, municion: undefined } }); return danoCuerpoACuerpo(a, d, 1) / danoCuerpoACuerpo(a, p, 1); };
    expect(ratio(CABALLO, TIRO)).toBeCloseTo(1.25, 9);
    expect(ratio(LANCERO, TIRO)).toBeCloseTo(1, 9);
    expect(ratio(CABALLO, ESPADA)).toBeCloseTo(1, 9);
  });
});
