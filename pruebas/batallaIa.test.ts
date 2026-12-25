// La IA de batalla, fase 1 (`servidor-batalla/ia.ts`, docs/Analisis_Batallas_Bandidos.md §3.8), una regla por prueba.
import { describe, expect, test } from 'vitest';
import { paso, type Bandera, type Batalla, type Bloque, type Carro, type Mando, type Suministro, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = {
  id: 'lanceros_de_prueba', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2,
  combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.5, alcance: 2 },
};
const HONDEROS: Tropa = { ...MILICIA, id: 'honderos_de_prueba', combate: { ...MILICIA.combate, dano: { ...cero, contundente: 126 }, alcance: 30, precision: 30, municion: 30 } };

/** Un bloque de 25 de `lado` en (x, y), de la IA salvo que se diga otra cosa; el atacante mira al este y el defensor al oeste. */
function bloque(id: string, lado: 'atacante' | 'defensor', x: number, y: number, extra: Partial<Bloque> = {}, mando: Mando = { ia: lado }): Bloque {
  return {
    id, squadId: id, lado, nombre: id, mando, tropa: MILICIA, nivel: 0, x, y, rumbo: lado === 'atacante' ? 0 : Math.PI, columnas: 9, formacion: 'linea',
    permitidas: ['linea', 'muro_escudos'], soldados: 25, iniciales: 25, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false,
    orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
  };
}
const batalla = (bloques: Bloque[], extra: Partial<Batalla> = {}): Batalla => ({
  bloques, t: 0, jugable: 600, duracion: 600, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } }, ...extra,
});
/** Un paso de juego en el que la IA piensa (el primero de cada 2 s). */
const pensar = (b: Batalla) => { b.iaEn = 0; paso(b); };
const correr = (b: Batalla, segundos: number) => { for (let t = 0; t < segundos; t += 0.25) paso(b); };
const bandera = (id: string, de: 'atacante' | 'defensor', x: number, extra: Partial<Bandera> = {}): Bandera => ({ id, x, y: 0, de, dueno: de, base: false, bloqueada: false, progreso: 0, tomando: null, disputado: false, ...extra });
const carro = (id: string, dueno: 'atacante' | 'defensor', x: number, extra: Partial<Carro> = {}): Carro => ({
  id, x, y: 0, de: dueno, dueno, progreso: 0, tomando: null, disputado: false, destino: null, movidoPor: null, asegurando: 0, asegurado: null, ...extra,
});
const suministro = (x: number, extra: Partial<Suministro> = {}): Suministro => ({ id: 's', x, y: 0, de: 'atacante', dueno: 'atacante', progreso: 0, tomando: null, disputado: false, ...extra });

describe('cuándo piensa', () => {
  test('cada 2 s de juego, no cada paso', () => {
    const a = bloque('a', 'atacante', 0, 0), d = bloque('d', 'defensor', 200, 0, {}, { humano: 'bea' }), b = batalla([a, d]);
    paso(b);
    expect(a.orden).toMatchObject({ atacar: 'd' });
    a.orden = { quieto: true };
    correr(b, 1.5);
    expect(a.orden).toEqual({ quieto: true }); // aún no
    correr(b, 0.5);
    expect(a.orden).toMatchObject({ atacar: 'd' });
  });

  test('las escuadras de un humano no las toca nunca', () => {
    const a = bloque('a', 'atacante', 0, 0, {}, { humano: 'ana' }), d = bloque('d', 'defensor', 50, 0);
    const b = batalla([a, d]);
    pensar(b);
    expect(a.orden).toEqual({ quieto: true });
    expect([a.guardia, a.escaramuza, a.repone]).toEqual([undefined, undefined, undefined]);
  });

  test('los bandidos de un campamento esperan y cargan a 40 m; los de un saqueo de caravana siguen el plan del bando', () => {
    const enemigo = () => bloque('a', 'atacante', -100, 0, {}, { humano: 'ana' });
    const campamento = bloque('bandidos-1', 'defensor', 0, 0), b = batalla([enemigo(), campamento]);
    pensar(b);
    expect(campamento.orden).toEqual({ quieto: true });
    const saqueo = bloque('bandidos-1', 'atacante', -200, 0), c = batalla([saqueo, bloque('d', 'defensor', 200, 0, {}, { humano: 'bea' })], { carros: [carro('c', 'defensor', 100)], llegadas: { atacante: { x: -250, y: 0 }, defensor: { x: 250, y: 0 } } });
    pensar(c);
    expect(saqueo.orden).toEqual({ mover: { x: 100, y: 0 } });
  });
});

describe('cada escuadra', () => {
  test('el cuerpo a cuerpo corre a cargar cuando el enemigo está cerca, y de lejos anda', () => {
    const a = bloque('a', 'atacante', 0, 0), d = bloque('d', 'defensor', 200, 0, {}, { humano: 'bea' }), b = batalla([a, d]);
    pensar(b);
    expect(a.orden).toEqual({ atacar: 'd', correr: false });
    d.x = 30;
    pensar(b);
    expect(a.orden).toEqual({ atacar: 'd', correr: true });
  });

  test('los tiradores no cargan: con Escaramuza puesta, se quedan detrás de su cuerpo a cuerpo, mirando al enemigo', () => {
    const lanceros = bloque('l', 'atacante', 0, 0), t = bloque('t', 'atacante', 0, 10, { tropa: HONDEROS }), d = bloque('d', 'defensor', 200, 0, {}, { humano: 'bea' });
    const b = batalla([lanceros, t, d]);
    pensar(b);
    expect(t.escaramuza).toBe(true);
    expect(t.orden).toMatchObject({ mover: { x: expect.any(Number), y: expect.any(Number) }, rumbo: 0 });
    expect((t.orden as { mover: { x: number } }).mover.x).toBeLessThan(lanceros.x - 5);
    correr(b, 20);
    expect(t.x).toBeLessThan(lanceros.x);
  });

  test('donde hay puertas, cada escuadra de tiro sigue a la suya: no van todas al mismo sitio', () => {
    const cuerpos = ['l1', 'l2', 'l3'].map((id, i) => bloque(id, 'atacante', 0, i * 30)), tiro = ['t1', 't2', 't3'].map((id, i) => bloque(id, 'atacante', -40, i, { tropa: HONDEROS }));
    pensar(batalla([...cuerpos, ...tiro, bloque('d', 'defensor', 250, 30, {}, { humano: 'bea' })], { puertas: [] }));
    const ys = tiro.map((t) => (t.orden as { mover: { y: number } }).mover.y).sort((a, b) => a - b);
    expect(ys[1]! - ys[0]!).toBeGreaterThan(20);
    expect(ys[2]! - ys[1]!).toBeGreaterThan(20);
  });

  test('un tirador dispara al enemigo más cercano a su alcance que no esté trabado con los suyos', () => {
    // l y 'cerca' están trabados; 'lejos' está libre, a 28 m, al alcance
    const t = bloque('t', 'atacante', 0, 0, { tropa: HONDEROS }), l = bloque('l', 'atacante', 30, 0), cerca = bloque('cerca', 'defensor', 31.5, 0, {}, { humano: 'bea' });
    const lejos = bloque('lejos', 'defensor', 28, 9, {}, { humano: 'bea' });
    pensar(batalla([t, l, cerca, lejos]));
    expect(t.orden).toEqual({ atacar: 'lejos' });
  });

  test('si todos los que alcanza están trabados con los suyos, dispara al más cercano igualmente', () => {
    const t = bloque('t', 'atacante', 0, 0, { tropa: HONDEROS }), l = bloque('l', 'atacante', 25, 0), e = bloque('e', 'defensor', 26.5, 0, {}, { humano: 'bea' });
    pensar(batalla([t, l, e]));
    expect(t.orden).toEqual({ atacar: 'e' });
  });

  test('el cuerpo a cuerpo acude a defender a sus tiradores si los atacan', () => {
    const t = bloque('t', 'atacante', 0, 0, { tropa: HONDEROS }), e = bloque('e', 'defensor', 3, 0, {}, { humano: 'bea' }), l = bloque('l', 'atacante', 0, 40);
    const lejano = bloque('lejano', 'defensor', 100, 0, {}, { humano: 'bea' });
    pensar(batalla([t, e, l, lejano]));
    expect(l.orden).toMatchObject({ atacar: 'e' }); // aunque el más cercano a él es otro
  });

  test('muy herida, y libre, va a su suministro, se queda hasta curarse y vuelve a su tarea sin repetirlo', () => {
    const a = bloque('a', 'atacante', 0, 0, { soldados: 10, herida: 300 }), d = bloque('d', 'defensor', 300, 0, {}, { humano: 'bea' });
    const b = batalla([a, d], { suministros: [suministro(-60)] });
    pensar(b);
    expect(a.orden).toEqual({ mover: { x: -60, y: 0 }, correr: true });
    correr(b, 30);
    expect([a.herida, a.curada, a.repone]).toEqual([0, true, false]);
    expect(a.orden).toMatchObject({ atacar: 'd' }); // vuelve
    a.x = 100;
    correr(b, 4);
    expect(a.repone).toBe(false); // sigue muy herida, pero ya se curó
  });

  test('sin munición va a su suministro, y con él tiene que esperar a tenerla toda', () => {
    const t = bloque('t', 'atacante', 0, 0, { tropa: HONDEROS, tiros: 0 }), d = bloque('d', 'defensor', 300, 0, {}, { humano: 'bea' });
    const b = batalla([t, d], { suministros: [suministro(-30)] });
    pensar(b);
    expect(t.orden).toMatchObject({ mover: { x: -30, y: 0 } });
    correr(b, 6);
    expect(t.repone).toBe(true); // ya dentro, aún sin la munición toda
    expect(t.tiros).toBeGreaterThan(0);
    correr(b, 10);
    expect([t.tiros, t.repone]).toEqual([30, false]);
  });

  test('trabada, no se va a su suministro; y sin suministro propio, no hay a dónde ir', () => {
    const a = bloque('a', 'atacante', 0, 0, { soldados: 10 }), e = bloque('e', 'defensor', 3.6, 0, {}, { humano: 'bea' });
    pensar(batalla([a, e], { suministros: [suministro(-60)] }));
    expect(a.repone).toBeFalsy();
    const solo = bloque('s', 'atacante', 0, 0, { soldados: 10 });
    pensar(batalla([solo, bloque('d', 'defensor', 300, 0, {}, { humano: 'bea' })], { suministros: [suministro(-60, { dueno: 'defensor' })] }));
    expect(solo.repone).toBe(false);
  });

  test('muro de escudos cuando recibe mucho tiro, si lo permite; de vuelta a línea al no haber tiradores a su alcance', () => {
    const a = bloque('a', 'atacante', 0, 0), t = bloque('t', 'defensor', 20, 0, { tropa: HONDEROS, blanco: 'a' }, { humano: 'bea' }), b = batalla([a, t]);
    pensar(b);
    expect(a.formacion).toBe('muro_escudos');
    expect(a.cambiando).toBeGreaterThan(0);
    t.x = 200;
    t.blanco = null;
    a.cambiando = 0;
    pensar(b);
    expect(a.formacion).toBe('linea');
    // sin la formación permitida, o con poco tiro, no cambia
    const c = bloque('c', 'atacante', 0, 0, { permitidas: ['linea'] }), u = bloque('u', 'defensor', 20, 0, { tropa: HONDEROS, blanco: 'c' }, { humano: 'bea' });
    pensar(batalla([c, u]));
    expect(c.formacion).toBe('linea');
    const e = bloque('e', 'atacante', 0, 0, { soldados: 100 }), v = bloque('v', 'defensor', 20, 0, { tropa: HONDEROS, blanco: 'e', soldados: 10 }, { humano: 'bea' });
    pensar(batalla([e, v]));
    expect(e.formacion).toBe('linea');
  });
});

describe('el plan del bando con banderas', () => {
  const escena = () => {
    const base = bandera('base-a', 'atacante', -200, { base: true }), a1 = bandera('A', 'defensor', 100), a2 = bandera('B', 'defensor', 200), bd = bandera('base-d', 'defensor', 300, { base: true, bloqueada: true });
    const g = bloque('g', 'atacante', -197, 0), l1 = bloque('l1', 'atacante', -150, 0), l2 = bloque('l2', 'atacante', -150, 20);
    const d = bloque('d', 'defensor', 250, 0, {}, { humano: 'bea' });
    return { g, l1, l2, d, a1, a2, bd, b: batalla([g, l1, l2, d], { banderas: [base, a1, a2, bd] }) };
  };

  test('el atacante deja una escuadra en Guardia en su base y las demás van a por la bandera del defensor más cercana', () => {
    const { g, l1, l2, b } = escena();
    pensar(b);
    expect([g.guardia, g.puesto]).toEqual([true, { x: -200, y: 0 }]);
    expect(g.orden).toEqual({ quieto: true }); // a 3 m, en su sitio
    expect([l1.guardia, l2.guardia]).toEqual([false, false]);
    expect(l1.orden).toMatchObject({ mover: { x: 100, y: 0 } });
    expect(l2.orden).toMatchObject({ mover: { x: 100, y: 0 } });
  });

  test('con la bandera tomada va a la siguiente, y a la base en cuanto se desbloquea; si le toman la suya, no deja de guardarla', () => {
    const { l1, a1, a2, bd, b } = escena();
    a1.dueno = 'atacante';
    pensar(b);
    expect(l1.orden).toMatchObject({ mover: { x: 200, y: 0 } });
    a2.dueno = 'atacante';
    bd.bloqueada = false;
    pensar(b);
    expect(l1.orden).toMatchObject({ mover: { x: 300, y: 0 } });
  });

  test('el defensor deja una escuadra en Guardia en cada bandera suya y la reserva acude a la que le toman', () => {
    const base = bandera('base-a', 'atacante', -200, { base: true }), a1 = bandera('A', 'defensor', 100), a2 = bandera('B', 'defensor', 200), bd = bandera('base-d', 'defensor', 300, { base: true, bloqueada: true });
    const g1 = bloque('g1', 'defensor', 100, 0), g2 = bloque('g2', 'defensor', 200, 0), g3 = bloque('g3', 'defensor', 300, 0), r = bloque('r', 'defensor', 250, 60);
    const e = bloque('e', 'atacante', -100, 0, {}, { humano: 'ana' });
    const b = batalla([g1, g2, g3, r, e], { banderas: [base, a1, a2, bd] });
    pensar(b);
    expect([g1, g2, g3].map((x) => [x.guardia, x.puesto])).toEqual([[true, { x: 100, y: 0 }], [true, { x: 200, y: 0 }], [true, { x: 300, y: 0 }]]);
    expect([r.guardia, r.orden]).toEqual([false, { quieto: true }]); // nada que acudir: espera
    a1.tomando = 'atacante';
    pensar(b);
    expect(r.orden).toMatchObject({ mover: { x: 100, y: 0 } });
  });

  test('un guardia ataca al que se acerca a su bandera y la reserva no se mueve de su sitio sin motivo', () => {
    const f = bandera('A', 'defensor', 100), g = bloque('g', 'defensor', 100, 0), e = bloque('e', 'atacante', 80, 0, {}, { humano: 'ana' });
    pensar(batalla([g, e], { banderas: [f] }));
    expect(g.orden).toEqual({ atacar: 'e', correr: true });
    expect(g.puesto).toEqual({ x: 100, y: 0 });
  });
});

describe('el plan del bando con carros', () => {
  test('las escuadras escoltan sus carros: en Guardia en ellos, y atacan a quien los esté tomando', () => {
    const c = carro('c', 'defensor', 100), g = bloque('g', 'defensor', 60, 0), e = bloque('e', 'atacante', 90, 0, {}, { humano: 'ana' });
    const b = batalla([g, e], { carros: [c], llegadas: { atacante: { x: -250, y: 0 }, defensor: { x: 250, y: 0 } } });
    pensar(b);
    expect([g.guardia, g.puesto]).toEqual([true, { x: 100, y: 0 }]);
    expect(g.orden).toEqual({ atacar: 'e', correr: true });
    e.x = 400; // se aleja: vuelve a escoltarlo
    c.x = 130;
    pensar(b);
    expect(g.orden).toEqual({ mover: { x: 130, y: 0 } });
  });

  test('el bando sin carros va a por los del otro, y sin ninguno que tomar, a por el enemigo', () => {
    const c = carro('c', 'defensor', 100), a = bloque('a', 'atacante', -100, 0), d = bloque('d', 'defensor', 250, 0, {}, { humano: 'bea' });
    const b = batalla([a, d], { carros: [c], llegadas: { atacante: { x: -250, y: 0 }, defensor: { x: 250, y: 0 } } });
    pensar(b);
    expect(a.orden).toEqual({ mover: { x: 100, y: 0 } });
    c.asegurado = 'defensor';
    pensar(b);
    expect(a.orden).toMatchObject({ atacar: 'd' });
  });

  test('la IA no rompe el movimiento de los carros: el de un bando sin humanos va solo a su círculo de llegada', () => {
    const c = carro('c', 'defensor', 100), g = bloque('g', 'defensor', 100, 0), e = bloque('e', 'atacante', -300, 0, {}, { humano: 'ana' });
    const b = batalla([g, e], { carros: [c], llegadas: { atacante: { x: -250, y: 0 }, defensor: { x: 250, y: 0 } } });
    correr(b, 10);
    expect(c.x).toBeGreaterThan(105);
    expect(Math.abs(g.x - c.x)).toBeLessThan(20); // y su escolta, con él
  });
});
