// Los modos de comportamiento de una escuadra (`servidor-batalla/reglas.ts`, ponerModo): Guardia, Escaramuza y Disparar a voluntad, y el ataque
// «al cuerpo a cuerpo» de las de tiro (Alt+clic derecho). Sin tocar, todo se comporta como antes.
import { describe, expect, test } from 'vitest';
import { aCorrer, distancia, ordenar, paso, ponerModo, REGLAS, trabados, type Batalla, type Bloque, type Mando, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = {
  id: 'lanceros_de_prueba', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2,
  combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.5, alcance: 2 },
};
const HONDEROS: Tropa = { ...MILICIA, id: 'honderos_de_prueba', combate: { ...MILICIA.combate, dano: { ...cero, contundente: 126 }, alcance: 30, precision: 30, municion: 30 } };

/** Un bloque de 25 de `lado` en (x, y) mirando a `rumbo`; los del atacante son de Ana, los del defensor de Bea (quietos si nadie les manda) y los de `ia`, de la IA. */
function bloque(id: string, lado: 'atacante' | 'defensor', x: number, y: number, rumbo: number, extra: Partial<Bloque> = {}, ia = false): Bloque {
  const mando: Mando = ia ? { ia: lado } : { humano: lado === 'atacante' ? 'ana' : 'bea' };
  return {
    id, squadId: id, lado, nombre: id, mando, tropa: MILICIA, nivel: 0, x, y, rumbo, columnas: 9, formacion: 'linea', permitidas: ['reposo', 'linea'], soldados: 25, iniciales: 25, herida: 0,
    moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
  };
}
const batalla = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 600, duracion: 600, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
const correr = (b: Batalla, segundos: number) => { for (let t = 0; t < segundos; t += 0.25) paso(b); };
const tiros = (b: Bloque) => b.tiros ?? b.tropa.combate.municion!;

describe('sin tocar nada, las escuadras se comportan como siempre', () => {
  const escena = () => {
    const a = bloque('a', 'atacante', 0, 0, 0, { orden: { atacar: 'd', correr: true } }), h = bloque('h', 'atacante', 50, 20, 0, { tropa: HONDEROS });
    return batalla(a, h, bloque('d', 'defensor', 75, 0, Math.PI));
  };

  test('persigue sin límite, las de tiro disparan al más cercano sin que se lo manden y no se apartan', () => {
    const b = escena();
    correr(b, 20);
    const [a, h, d] = b.bloques as [Bloque, Bloque, Bloque];
    expect(a.x).toBeGreaterThan(REGLAS.guardia.radio + 10); // fue a por él, a 75 m
    expect(tiros(h)).toBeLessThan(30);
    expect(d.soldados).toBeLessThan(25);
    expect([a.guardia, a.escaramuza, a.sinVoluntad, h.replegando]).toEqual([undefined, undefined, undefined, false]);
  });

  test('con los valores por defecto puestos a mano, la batalla sale idéntica', () => {
    const [x, y] = [escena(), escena()];
    for (const bl of y.bloques.filter((q) => q.mando && 'humano' in q.mando && q.lado === 'atacante')) {
      ponerModo(y, 'ana', bl.id, 'guardia', false);
      if (bl.id === 'h') {
        ponerModo(y, 'ana', bl.id, 'escaramuza', false);
        ponerModo(y, 'ana', bl.id, 'voluntad', true);
      }
    }
    correr(x, 40);
    correr(y, 40);
    const foto = (b: Batalla) => b.bloques.map((q) => [q.id, q.x, q.y, q.soldados, q.herida, q.moral, q.tiros]);
    expect(foto(y)).toEqual(foto(x));
  });
});

describe('Guardia: mantiene el sitio y no persigue', () => {
  test('el objetivo fuera de su radio no se persigue: se queda donde está', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 80, 0, Math.PI), b = batalla(a, d);
    expect(ponerModo(b, 'ana', 'a', 'guardia', true)).toBeNull();
    expect(ordenar(b, 'ana', 'a', { atacar: 'd', correr: true })).toBeNull();
    correr(b, 30);
    expect(Math.hypot(a.x, a.y)).toBeLessThan(1);
    expect(a.orden).toEqual({ quieto: true });
  });

  test('dentro de su radio sí persigue, y si el enemigo se aleja demasiado lo da por perdido y vuelve a su puesto', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', REGLAS.guardia.radio - 5, 0, Math.PI), b = batalla(a, d);
    ponerModo(b, 'ana', 'a', 'guardia', true);
    ordenar(b, 'ana', 'a', { atacar: 'd', correr: true });
    correr(b, 5);
    expect(a.x).toBeGreaterThan(5); // fue a por él
    d.x = 200; // huye lejos del puesto
    correr(b, 30);
    expect(Math.hypot(a.x, a.y)).toBeLessThan(1); // y vuelve
    expect(a.orden).toEqual({ quieto: true });
  });
});

describe('Escaramuza: las de tiro se apartan del cuerpo a cuerpo que se les acerca', () => {
  const escena = (escaramuza: boolean, x = 30) => {
    const h = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS }), e = bloque('e', 'defensor', x, 0, Math.PI, {}, true), b = batalla(h, e);
    if (escaramuza) ponerModo(b, 'ana', 'h', 'escaramuza', true);
    return b;
  };

  test('sin escaramuza, el cuerpo a cuerpo las alcanza; con ella, retroceden a la carrera y no las toca', () => {
    const sin = escena(false), con = escena(true);
    correr(sin, 12);
    correr(con, 12);
    expect(trabados(sin, sin.bloques[0]!).length).toBe(1);
    expect(trabados(con, con.bloques[0]!).length).toBe(0);
    expect(con.bloques[0]!.x).toBeLessThan(-10);
    expect(con.bloques[0]!.soldados).toBe(25);
  });

  test('mientras se aparta no dispara; y se aparta aunque esté quieta, pero no si le mandan ir a un sitio', () => {
    const b = escena(true, 22), h = b.bloques[0]!;
    correr(b, 3);
    expect(h.replegando).toBe(true);
    expect(tiros(h)).toBe(30);
    // la orden de atacar a otro más lejos no la hace avanzar mientras se aparta
    const lejos = escena(true, 22);
    lejos.bloques.push(bloque('l', 'defensor', 150, 0, Math.PI));
    ordenar(lejos, 'ana', 'h', { atacar: 'l' });
    paso(lejos);
    expect(lejos.bloques[0]!.x).toBeLessThan(-0.8);
    const otra = escena(true, 22);
    ordenar(otra, 'ana', 'h', { mover: { x: 100, y: 0 } });
    correr(otra, 3);
    expect(otra.bloques[0]!.x).toBeGreaterThan(0);
  });

  test('las de tiro enemigas no la asustan, y contra el borde del campo se queda y tira', () => {
    const h = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS }), e = bloque('e', 'defensor', 25, 0, Math.PI, { tropa: HONDEROS }), b = batalla(h, e);
    ponerModo(b, 'ana', 'h', 'escaramuza', true);
    correr(b, 3);
    expect([h.x, h.replegando]).toEqual([0, false]);
    const borde = bloque('h', 'atacante', -b.jugable / 2 + 1, 0, 0, { tropa: HONDEROS }), cerca = bloque('e', 'defensor', borde.x + 15, 0, Math.PI, { mando: { humano: 'bea' } }), c = batalla(borde, cerca);
    ponerModo(c, 'ana', 'h', 'escaramuza', true);
    correr(c, 3);
    expect(borde.x).toBeGreaterThan(-c.jugable / 2); // no sale del campo
    expect(tiros(borde)).toBeLessThan(30);
  });
});

describe('Disparar a voluntad: apagado, solo tiran al objetivo que se les manda', () => {
  const escena = () => {
    const h = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS }), d = bloque('d', 'defensor', 20, 0, Math.PI), b = batalla(h, d);
    return { h, d, b };
  };

  test('encendido (de serie) tira al más cercano; apagado, no tira sin orden', () => {
    const { h, d, b } = escena();
    correr(b, 4);
    expect(d.soldados + d.herida / 800).toBeLessThan(25);
    const q = escena();
    ponerModo(q.b, 'ana', 'h', 'voluntad', false);
    correr(q.b, 4);
    expect([q.d.soldados, q.d.herida, tiros(q.h)]).toEqual([25, 0, 30]);
    expect(h.sinVoluntad).toBeUndefined();
  });

  test('apagado, al objetivo que se le manda sí le tira', () => {
    const { h, d, b } = escena();
    ponerModo(b, 'ana', 'h', 'voluntad', false);
    ordenar(b, 'ana', 'h', { atacar: 'd' });
    correr(b, 4);
    expect(tiros(h)).toBeLessThan(30);
    expect(d.soldados + d.herida / 800).toBeLessThan(25);
  });
});

describe('Alt+clic derecho: las de tiro van al cuerpo a cuerpo en vez de tirar', () => {
  test('con `cuerpo` no tiran: se acercan hasta el contacto; sin él, se paran a su alcance y tiran', () => {
    const escena = () => batalla(bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS }), bloque('d', 'defensor', 25, 0, Math.PI));
    const cuerpo = escena(), tiro = escena();
    ordenar(cuerpo, 'ana', 'h', { atacar: 'd', correr: true, cuerpo: true });
    ordenar(tiro, 'ana', 'h', { atacar: 'd', correr: true });
    correr(cuerpo, 15);
    correr(tiro, 15);
    expect(trabados(cuerpo, cuerpo.bloques[0]!).length).toBe(1);
    expect(tiros(cuerpo.bloques[0]!)).toBe(30);
    expect(distancia(tiro.bloques[0]!, tiro.bloques[1]!)).toBeGreaterThan(REGLAS.contacto + 5);
    expect(tiros(tiro.bloques[0]!)).toBeLessThan(30);
  });
});

describe('ponerModo se valida en el servidor', () => {
  test('solo el dueño, solo si está en pie, y Escaramuza y Disparar a voluntad solo para las de tiro', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), h = bloque('h', 'atacante', 0, 20, 0, { tropa: HONDEROS }), d = bloque('d', 'defensor', 80, 0, Math.PI), ia = bloque('i', 'defensor', 80, 20, Math.PI, {}, true), b = batalla(a, h, d, ia);
    expect(ponerModo(b, 'ana', 'a', 'guardia', true)).toBeNull();
    expect(ponerModo(b, 'ana', 'a', 'escaramuza', true)).toBe('modo_no_permitido');
    expect(ponerModo(b, 'ana', 'a', 'voluntad', false)).toBe('modo_no_permitido');
    expect([ponerModo(b, 'ana', 'h', 'escaramuza', true), ponerModo(b, 'ana', 'h', 'voluntad', false)]).toEqual([null, null]);
    expect([h.escaramuza, h.sinVoluntad, a.guardia, a.escaramuza]).toEqual([true, true, true, undefined]);
    expect(ponerModo(b, 'ana', 'd', 'guardia', true)).toBe('no_es_tuyo');
    expect(ponerModo(b, 'ana', 'i', 'guardia', true)).toBe('no_es_tuyo'); // la IA no tiene modos
    expect(ponerModo(b, 'ana', 'nadie', 'guardia', true)).toBe('no_existe');
    // lo que no es un modo o un booleano no toca nada del bloque
    expect(ponerModo(b, 'ana', 'a', 'soldados' as never, true)).toBe('modo_no_permitido');
    expect(ponerModo(b, 'ana', 'a', 'guardia', 'si' as never)).toBe('modo_no_permitido');
    expect([a.soldados, a.guardia]).toEqual([25, true]);
    a.estado = 'desbandada';
    expect(ponerModo(b, 'ana', 'a', 'guardia', false)).toBe('huyendo');
    h.sinFuerza = true;
    expect(ponerModo(b, 'ana', 'h', 'guardia', true)).toBe('solo_retirada');
  });
});

describe('la C cambia el paso de la que va de camino (aCorrer, Víctor 2026-12-16)', () => {
  test('la que marcha pasa a la carrera con su cola, y vuelve al paso; quieta, nada; ajena, no', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, { orden: { mover: { x: 100, y: 0 } }, cola: [{ mover: { x: 100, y: 50 } }] }), b = batalla(a, bloque('d', 'defensor', 300, 0, Math.PI));
    expect(aCorrer(b, 'ana', 'a', true)).toBeNull();
    expect([a.orden, ...a.cola!].map((o) => 'mover' in o && o.correr)).toEqual([true, true]);
    const antes = a.x;
    correr(b, 2);
    expect(a.x - antes).toBeGreaterThan(2 * MILICIA.velocidad / 10);
    expect(aCorrer(b, 'ana', 'a', false)).toBeNull();
    expect('mover' in a.orden && a.orden.correr).toBe(false);
    expect(aCorrer(b, 'bea', 'a', true)).toBe('no_es_tuyo');
  });
});
