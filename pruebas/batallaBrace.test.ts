// Afianzarse (brace) y las bonificaciones de daño del cuerpo a cuerpo (Víctor, 2026-12-20): un estado de las tropas de lanza, paradas en Línea o Muro
// de escudos con todos en su sitio; +15 %, hasta 3
// enemigos por hombre, la 2.ª fila pega por encima y solo hacia delante; la caballería que carga de frente contra ella pierde la carga y recibe el doble;
// la lanza +50 % contra la caballería y la caballería +25 % contra las de tiro.
import { describe, expect, test } from 'vitest';
import { sitiosDe } from '../src/batalla/soldados';
import { danoCuerpoACuerpo, fondo, formar, frente, ordenar, paso, REGLAS, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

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

describe('afianzada: un estado, no una orden (Víctor, 2026-12-20)', () => {
  const tras = (bt: Batalla, n = 1) => {
    for (let k = 0; k < n; k++) paso(bt);
  };

  test('la de lanza, quieta en Línea o en Muro de escudos y con todos en su sitio, se afianza sola; otras tropas y formaciones, no', () => {
    const [linea, muro, otra, espada] = [bloque('a', 'atacante', 0, 0, 0, LANCERO), bloque('m', 'atacante', 40, 0, 0, LANCERO, { formacion: 'muro_escudos' }), bloque('r', 'atacante', 80, 0, 0, LANCERO, { formacion: 'reposo', permitidas: ['reposo', 'linea'] }), bloque('e', 'atacante', 120, 0, 0, ESPADA)];
    tras(campo(linea, muro, otra, espada));
    expect([linea, muro, otra, espada].map((b) => !!b.afianzada)).toEqual([true, true, false, false]);
  });

  test('lo pierde al moverse, al cambiar de formación y al desbandarse; parada otra vez y en su sitio, lo recupera', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, LANCERO), bt = campo(a, bloque('e', 'defensor', 200, 0, Math.PI, ESPADA));
    tras(bt);
    expect(a.afianzada).toBe(true);
    ordenar(bt, 'atacante', 'a', { mover: { x: 12, y: 0 } });
    tras(bt);
    expect(a.afianzada).toBe(false);
    tras(bt, 80);
    expect('quieto' in a.orden).toBe(true);
    expect(a.afianzada).toBe(true);
    formar(bt, 'atacante', 'a', 'muro_escudos');
    tras(bt);
    expect(a.afianzada).toBe(false); // cambiando de formación
    tras(bt, 40);
    expect(a.afianzada).toBe(true);
    [a.estado, a.moral] = ['desbandada', 0];
    tras(bt);
    expect(a.afianzada).toBe(false);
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
      // sin afianzar, la misma con otro nombre (no de lanza): si no, se afianzaría sola
      const [a, d] = cara(afianzada ? LANCERO : ESPADA, ESPADA, { afianzada }, { formacion: 'muro_escudos', columnas: 15, soldados: 60, iniciales: 60 });
      const bt = campo(a, d);
      bt.gizmos = true;
      for (let k = 0; k < 40; k++) paso(bt);
      const f = filas(a), porHombre = new Map<number, number>();
      for (const g of a.golpes!) porHombre.set(g.i, (porHombre.get(g.i) ?? 0) + 1);
      return { max: Math.max(...porHombre.values()), segunda: a.golpean!.filter((i) => f[i] === 1).length, primera: a.golpean!.filter((i) => f[i] === 0).length };
    };
    const normal = pega(false), brace = pega(true);
    expect(normal.max).toBe(1);
    expect(brace.max).toBe(REGLAS.brace.blancos);
    expect(brace.segunda).toBeGreaterThan(0);
    expect(brace.primera).toBeGreaterThan(0);
  });

  test('solo pega hacia delante (±30° de su rumbo): al enemigo que tiene detrás no le pega, sin afianzar sí', () => {
    const haciaAtras = (afianzada: boolean) => {
      // ya afianzada (con el enemigo pegado detrás no llegaría a estar toda en su sitio)
      const a = bloque('a', 'atacante', 0, 0, 0, afianzada ? LANCERO : ESPADA, { afianzada }), d = bloque('d', 'defensor', -(fondo(a) + 1), 0, 0, ESPADA);
      const bt = campo(a, d);
      bt.gizmos = true;
      let n = 0;
      // los que la rodean le quedan delante: a esos sí
      for (let k = 0; k < 40; k++) {
        paso(bt);
        n += a.golpes!.filter((g) => Math.abs(Math.atan2(g.y - a.hombres![g.i]!.y, g.x - a.hombres![g.i]!.x)) > (REGLAS.brace.arco * Math.PI) / 180 + 1e-6).length;
      }
      return n;
    };
    expect(haciaAtras(false)).toBeGreaterThan(0);
    expect(haciaAtras(true)).toBe(0);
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
    // y la ligera (los exploradores), el doble de eso (0.271.48, `REGLAS.categorias.ligera.rebote`)
    expect(dano(3) / dano(0)).toBeCloseTo(2 * REGLAS.categorias.ligera.rebote, 9);
    expect(REGLAS.brace.contraCarga).toBe(2);
  });

  test('la carga sigue quitando moral al bloque afianzado (la de siempre)', () => {
    const moral = (afianzada: boolean) => {
      const d = bloque('d', 'defensor', 40, 0, Math.PI, afianzada ? LANCERO : ESPADA), a = bloque('a', 'atacante', 0, 0, 0, CABALLO, { orden: { atacar: 'd', correr: true } });
      const bt = campo(a, d);
      for (let k = 0; k < 120 && !(a.carga! > 0); k++) paso(bt);
      expect(a.carga).toBeGreaterThan(0);
      return d.moral;
    };
    expect(moral(true)).toBeLessThan(100 - REGLAS.categorias.ligera.moral + 1);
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

  test('la caballería hace un 25 % más a las de tiro (y la ligera, ×1,5 encima: 0.271.48); contra las demás, nada', () => {
    const ratio = (ta: Tropa, td: Tropa) => { const [a, d] = cara(ta, td), [, p] = cara(ta, { ...td, combate: { ...td.combate, municion: undefined } }); return danoCuerpoACuerpo(a, d, 1) / danoCuerpoACuerpo(a, p, 1); };
    expect(ratio(CABALLO, TIRO)).toBeCloseTo(1.25 * REGLAS.categorias.ligera.persigue, 9);
    expect(ratio({ ...CABALLO, id: 'caballeria_tesalia' }, TIRO)).toBeCloseTo(1.25, 9);
    expect(ratio(LANCERO, TIRO)).toBeCloseTo(1, 9);
    expect(ratio(CABALLO, ESPADA)).toBeCloseTo(1, 9);
  });
});
