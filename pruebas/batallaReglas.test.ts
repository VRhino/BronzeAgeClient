// Las reglas de la batalla del servidor de batallas (`servidor-batalla/reglas.ts`, docs/Analisis_Batallas_Bandidos.md §3), una por una:
// mover, contacto, lado, cuerpo a cuerpo, moral, desbandada, IA y final. Con la milicia de lanceros del catálogo del motor.
import { describe, expect, test } from 'vitest';
import { piezaDeVisto, sitiosDeMover } from '../src/batalla/trazo';
import type { BloqueVisto } from '../servidor-batalla/protocolo';
import { pisable, aciertoDeTiro, combatientes, desplegar, zonaDeDespliegue, distancia, danoCuerpoACuerpo, final, fondo, formar, frente, ladoTocado, MAX_COLA, meterEnZona, ordenar, paso, pieza, queHace, REGLAS, rutaDe, trabados, trazoValido, type Bandera, type Batalla, type Bloque, type Mando, type Suministro, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
// ids de prueba: sin formas propias (`src/batalla/formasDeTropa.ts`), para probar las de cada formación; las propias, en su prueba
const MILICIA: Tropa = {
  id: 'lanceros_de_prueba', nombre: 'Milicia de lanceros', velocidad: 30, tier: 2, poderBase: 2,
  combate: { vida: 800, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 1.5, alcance: 2 },
};
const HONDEROS: Tropa = { ...MILICIA, id: 'honderos_de_prueba', combate: { ...MILICIA.combate, dano: { ...cero, contundente: 126 }, alcance: 30, precision: 30, municion: 30 } };

/** Un bloque de 25 en línea (9 de frente) en (x, y), mirando a `rumbo` (0 = este). */
function bloque(id: string, lado: 'atacante' | 'defensor', x: number, y: number, rumbo: number, extra: Partial<Bloque> = {}): Bloque {
  const mando: Mando = lado === 'atacante' ? { humano: 'ana' } : { ia: 'defensor' };
  return {
    id, squadId: id, lado, nombre: id, mando, tropa: MILICIA, nivel: 0, x, y, rumbo, columnas: 9, formacion: 'linea', permitidas: ['reposo', 'linea', 'dispersa', 'muro_escudos', 'testudo', 'cuna'], soldados: 25, iniciales: 25, herida: 0,
    moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
  };
}

const suministro = (extra: Partial<Suministro> = {}): Suministro => ({ id: 's', x: 0, y: 0, de: 'atacante', dueno: 'atacante', progreso: 0, tomando: null, disputado: false, ...extra });
const bandera = (extra: Partial<Bandera> = {}): Bandera => ({ id: 'b', x: 0, y: 0, de: 'defensor', dueno: 'defensor', base: false, bloqueada: false, progreso: 0, tomando: null, disputado: false, ...extra });

function batalla(...bloques: Bloque[]): Batalla {
  return { bloques, t: 0, jugable: 600, duracion: 600, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } };
}

const correr = (b: Batalla, segundos: number) => {
  for (let t = 0; t < segundos; t += 0.25) paso(b);
};

describe('las reglas de la batalla', () => {
  test('los abatidos: cada baja va a quien la hizo, repartida por el daño de cada uno; la suma, las bajas del enemigo', () => {
    const a1 = bloque('a1', 'atacante', 0, 0, 0), a2 = bloque('a2', 'atacante', 0.5, 9.5, -Math.PI / 2), d = bloque('d', 'defensor', 4.6, 0, Math.PI), b = batalla(a1, a2, d);
    correr(b, 20);
    const muertos = 25 - d.soldados;
    expect(muertos).toBeGreaterThan(0);
    expect((a1.abatidos ?? 0) + (a2.abatidos ?? 0)).toBeCloseTo(muertos, 6);
    expect(a1.abatidos ?? 0).toBeGreaterThan(0);
  });

  test('lo que hace cada bloque: parado, en marcha, a la carrera, combatiendo y retirándose', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 200, 0, Math.PI), b = batalla(a, d);
    expect(queHace(b, a)).toBe('quieto');
    ordenar(b, 'ana', 'a', { mover: { x: 50, y: 0 } });
    expect(queHace(b, a)).toBe('marcha');
    ordenar(b, 'ana', 'a', { mover: { x: 50, y: 0 }, correr: true });
    expect(queHace(b, a)).toBe('carrera');
    [d.x, d.y] = [4.1, 0];
    expect(queHace(b, a)).toBe('combate');
    ordenar(b, 'ana', 'a', { retirada: true });
    expect(queHace(b, a)).toBe('retirada');
  });

  test('la retirada: corre hacia el borde de su bando y sale del campo; sus hombres siguen vivos', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 200, 0, Math.PI, { mando: { humano: 'bea' } }), b = batalla(a, d);
    b.jugable = 100;
    expect(ordenar(b, 'ana', 'a', { retirada: true })).toBeNull();
    correr(b, 30);
    expect([a.estado, a.soldados, a.x < -50]).toEqual(['fuera', 25, true]);
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'aniquilacion' });
  });

  test('el héroe sin soldados: solo puede retirarse, no hace daño y no cuenta para ganar', () => {
    const h = bloque('h', 'atacante', 0, 0, 0, { soldados: 1, iniciales: 1, heroe: 'ana', sinFuerza: true });
    const d = bloque('d', 'defensor', 4.1, 0, Math.PI), b = batalla(h, d);
    expect(ordenar(b, 'ana', 'h', { mover: { x: 10, y: 0 } })).toBe('solo_retirada');
    expect(ordenar(b, 'ana', 'h', { retirada: true })).toBeNull();
    expect(danoCuerpoACuerpo(h, d, 1)).toBe(0);
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'aniquilacion' });
  });

  test('el suministro cura a los heridos y repone la munición, un 10 % por segundo, y no devuelve a los muertos', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, { soldados: 20, herida: 700 }), h = bloque('h', 'atacante', 5, 0, 0, { tropa: HONDEROS, tiros: 0 }), b = batalla(a, h);
    b.suministros = [suministro()];
    paso(b); // 0,25 s: el 10 % de 25 hombres de 800 de vida por segundo son 500
    expect([a.herida, h.tiros]).toEqual([200, 0.75]); // y el 10 % de 30 disparos por hombre son 3 por segundo
    correr(b, 60);
    expect([a.herida, a.soldados, h.tiros]).toEqual([0, 20, 30]); // no pasa de la munición que llevaba, y los 5 muertos siguen muertos
  });

  test('el suministro disputado (los dos bandos dentro) ni cura ni repone', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, { herida: 700 }), d = bloque('d', 'defensor', 10, 0, Math.PI, { mando: { humano: 'bea' } }), b = batalla(a, d);
    b.suministros = [suministro()];
    correr(b, 5);
    expect([b.suministros[0]!.disputado, a.herida]).toEqual([true, 700]);
  });

  test('el suministro se toma en 30 s, sin el dueño dentro; con el dueño dentro, vuelve a 0', () => {
    const s = suministro(), a = bloque('a', 'atacante', 90, 0, 0), d = bloque('d', 'defensor', 10, 0, Math.PI, { mando: { humano: 'bea' } }), b = batalla(a, d);
    b.suministros = [s];
    correr(b, 15);
    expect([s.tomando, Math.round(s.progreso)]).toEqual(['defensor', 50]);
    d.x = -10;
    a.x = 10; // los dos dentro (sin tocarse: encima, sus hombres pelearían todos con todos): disputado, y el dueño dentro lo devuelve a 0
    correr(b, 10);
    expect([s.disputado, s.progreso]).toEqual([true, 0]);
    a.x = 90;
    correr(b, 31);
    expect([s.dueno, s.progreso]).toEqual(['defensor', 0]);
  });

  test('la bandera se toma en 60 s y no cura ni repone nada', () => {
    const f = bandera(), a = bloque('a', 'atacante', 0, 0, 0, { herida: 700 }), d = bloque('d', 'defensor', 200, 0, Math.PI, { mando: { humano: 'bea' } }), b = batalla(a, d);
    b.banderas = [f];
    correr(b, 30);
    expect([f.tomando, Math.round(f.progreso), a.herida]).toEqual(['atacante', 50, 700]);
    correr(b, 31);
    expect([f.dueno, f.progreso, f.tomando]).toEqual(['atacante', 0, null]);
  });

  test('la base del defensor está bloqueada mientras tenga otra bandera; si la recupera, la base pierde lo tomado', () => {
    const otra = bandera({ id: 'A', x: 0 }), base = bandera({ id: 'C', x: 100, base: true }), a = bloque('a', 'atacante', 100, 0, 0), d = bloque('d', 'defensor', -200, 0, Math.PI, { mando: { humano: 'bea' } });
    const b = batalla(a, d);
    b.banderas = [otra, base];
    correr(b, 10);
    expect([base.bloqueada, base.progreso, base.tomando]).toEqual([true, 0, null]); // el atacante está encima y no avanza
    otra.dueno = 'atacante';
    correr(b, 20);
    expect([base.bloqueada, Math.round(base.progreso)]).toEqual([false, 33]);
    otra.dueno = 'defensor'; // el defensor recupera la A
    correr(b, 1);
    expect([base.bloqueada, base.progreso, base.tomando]).toEqual([true, 0, null]);
  });

  test('la base del atacante no está bloqueada: el defensor puede tomarla desde el principio', () => {
    const base = bandera({ id: 'atacante-A', de: 'atacante', dueno: 'atacante', base: true }), a = bloque('a', 'atacante', 200, 0, 0), d = bloque('d', 'defensor', 0, 0, Math.PI, { mando: { humano: 'bea' } });
    const b = batalla(a, d);
    b.banderas = [base];
    correr(b, 6);
    expect([base.bloqueada, base.tomando, Math.round(base.progreso)]).toEqual([false, 'defensor', 10]);
  });

  test('el final: quien toma la bandera base del otro gana, también el atacante; las demás banderas no deciden; con el tiempo, el defensor', () => {
    const a = bloque('a', 'atacante', -200, 0, 0), d = bloque('d', 'defensor', 200, 0, Math.PI, { mando: { humano: 'bea' } }), b = batalla(a, d);
    const otra = bandera({ id: 'A' }), suya = bandera({ id: 'C', base: true }), nuestra = bandera({ id: 'atacante-A', de: 'atacante', dueno: 'atacante', base: true });
    b.banderas = [otra, suya, nuestra];
    otra.dueno = 'atacante';
    expect(final(b)).toBeNull();
    suya.dueno = 'atacante';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'bandera_base' });
    suya.dueno = 'defensor';
    nuestra.dueno = 'defensor';
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'bandera_base' });
    // las dos bases en el mismo paso: gana el atacante (aunque su base vaya antes en la lista)
    b.banderas = [nuestra, otra, suya];
    suya.dueno = 'atacante';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'bandera_base' });
    suya.dueno = 'defensor';
    nuestra.dueno = 'atacante';
    b.t = b.duracion;
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'tiempo_agotado' }); // con una bandera tomada y el tiempo agotado, aguanta el defensor
    suya.dueno = 'atacante';
    d.estado = 'muerto';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'aniquilacion' }); // la aniquilación va primero
  });

  test('lo que no se pisa: no se manda ahí, y el que va hacia ello se para en la orilla', () => {
    // una franja de agua honda de x = 20 a x = 40 (celdas de 4 m en un campo de 200)
    const celdas = new Uint8Array(50 * 50);
    for (let j = 0; j < 50; j++) for (let i = 30; i < 35; i++) celdas[j * 50 + i] = 1;
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    b.noSePisa = { lado: 200, celda: 4, n: 50, celdas };
    expect(pisable(b, { x: 30, y: 0 })).toBe(false);
    expect(ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } })).toBe('no_se_pisa');
    expect(ordenar(b, 'ana', 'a', { mover: { x: 60, y: 0 } })).toBeNull();
    correr(b, 20);
    expect(a.x).toBeLessThan(20);
    expect(a.x).toBeGreaterThan(17);
    expect(a.orden).toEqual({ quieto: true });
  });

  test('mover: andando a velocidad/20 m/s, en línea recta, y se para al llegar', () => {
    const a = bloque('a', 'atacante', 0, 0, 0);
    const b = batalla(a);
    expect(ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } })).toBeNull();
    correr(b, 10);
    expect(a.x).toBeCloseTo(15, 5);
    correr(b, 20);
    expect(a.x).toBeCloseTo(30, 5);
    expect('quieto' in a.orden).toBe(true);
  });

  test('correr: ×2,2; llegar corriendo 12 m al contacto es una carga (daño ×1,3 tres segundos, −10 de moral al cargado)', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    ordenar(b, 'ana', 'a', { mover: { x: 100, y: 0 }, correr: true });
    correr(b, 10);
    expect(a.x).toBeCloseTo(33, 5);

    const choque = (corriendo: boolean) => {
      const at = bloque('a', 'atacante', 0, 0, 0), de = bloque('d', 'defensor', 40, 0, Math.PI, { mando: { humano: 'beto' } }), bt = batalla(at, de);
      ordenar(bt, 'ana', 'a', { atacar: 'd', correr: corriendo });
      while (!trabados(bt, at).length) paso(bt);
      const vivos = de.soldados * MILICIA.combate.vida - de.herida;
      correr(bt, 2.75);
      return { carga: at.carga ?? 0, moral: de.moral, dano: vivos - (de.soldados * MILICIA.combate.vida - de.herida) };
    };
    const corriendo = choque(true), andando = choque(false);
    expect(corriendo.carga).toBeGreaterThan(0);
    expect(andando.carga).toBe(0);
    expect(corriendo.moral).toBeLessThanOrEqual(andando.moral - 10); // disciplina del tier 2: ×1; y más bajas por la carga
    expect(corriendo.dano / andando.dano).toBeCloseTo(1.3, 1);
  });

  test('desengancharse: los 3 primeros segundos recibe golpes por la retaguardia, aunque ya no esté pegado; luego ya no', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 0, 0, Math.PI, { mando: { humano: 'beto' } }), b = batalla(a, d);
    d.x = a.x + fondo(a) / 2 + fondo(d) / 2 + 0.5; // pegados de frente
    expect(trabados(b, a)).toEqual([d]);
    const vida = () => a.soldados * MILICIA.combate.vida - a.herida;
    expect(ordenar(b, 'ana', 'a', { mover: { x: -100, y: 0 }, correr: true })).toBeNull();
    expect(a.desengancha).toBe(3);
    let antes = vida();
    paso(b);
    const primero = antes - vida();
    // por cada hombre que le pega, lo de uno de los `combatientes` de frente, ×2 y sin bloqueo
    const deFrente = danoCuerpoACuerpo(d, { ...a, desengancha: 0 }, 0.25) / combatientes(d, a);
    expect(d.golpean!.length).toBeGreaterThan(0);
    expect(primero).toBeCloseTo(d.golpean!.length * 2 * deFrente / (1 - MILICIA.combate.bloqueo / (MILICIA.combate.bloqueo + 500)), 5);
    correr(b, 1.5);
    expect(distancia(a, d)).toBeGreaterThan(1);
    antes = vida();
    const desenganche = danoCuerpoACuerpo(d, a, 0.25);
    paso(b);
    expect(vida()).toBeLessThan(antes); // ya despegado, le siguen dando
    expect(antes - vida()).toBeLessThanOrEqual(desenganche + 1e-6); // hombre a hombre o por el desenganche, no las dos cosas
    correr(b, 2);
    antes = vida();
    correr(b, 2);
    expect(vida()).toBe(antes);
    // seguir atacando al mismo no es desengancharse
    const a2 = bloque('a', 'atacante', 0, 0, 0), d2 = bloque('d', 'defensor', fondo(a) + 0.5, 0, Math.PI), b2 = batalla(a2, d2);
    ordenar(b2, 'ana', 'a', { atacar: 'd' });
    expect(a2.desengancha).toBe(0);
  });

  test('las órdenes solo valen para tus bloques, vivos y dentro del campo', () => {
    const b = batalla(bloque('a', 'atacante', 0, 0, 0), bloque('d', 'defensor', 50, 0, Math.PI));
    expect(ordenar(b, 'beto', 'a', { quieto: true })).toBe('no_es_tuyo');
    expect(ordenar(b, 'ana', 'd', { quieto: true })).toBe('no_es_tuyo');
    expect(ordenar(b, 'ana', 'a', { mover: { x: 400, y: 0 } })).toBe('fuera_del_campo');
    expect(ordenar(b, 'ana', 'a', { mover: { x: Number.NaN, y: 0 } })).toBe('fuera_del_campo');
    expect(ordenar(b, 'ana', 'x', { quieto: true })).toBe('no_existe');
    b.bloques[0]!.estado = 'desbandada';
    expect(ordenar(b, 'ana', 'a', { quieto: true })).toBe('huyendo');
  });

  test('contacto: el que se mueve se para con sus primeros hombres al alcance del enemigo (2 m) y los dos quedan trabados', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 40, 0, Math.PI, { mando: { ia: 'defensor' }, moral: 100 });
    const b = batalla(a, d);
    ordenar(b, 'ana', 'a', { mover: { x: 60, y: 0 } });
    // el defensor no se mueve si no lo atacan desde lejos: se le quita el radio dejándolo con una orden de alto
    d.orden = { mover: { x: 40, y: 0 } };
    for (let k = 0; k < 120 && !trabados(b, a).length; k++) paso(b);
    correr(b, 2);
    expect(distancia(a, d)).toBeLessThanOrEqual(MILICIA.combate.alcance);
    expect(a.x).toBeLessThan(40);
    expect(trabados(b, a).map((e) => e.id)).toEqual(['d']);
  });

  test('el lado: frente hasta 45°, flanco de 45° a 135° y retaguardia después', () => {
    const d = bloque('d', 'defensor', 0, 0, 0);
    expect(ladoTocado(d, bloque('a', 'atacante', 10, 1, Math.PI))).toBe('frente');
    expect(ladoTocado(d, bloque('a', 'atacante', 0, 10, 0))).toBe('flanco');
    expect(ladoTocado(d, bloque('a', 'atacante', -10, 0, 0))).toBe('retaguardia');
    // en un bloque ancho (60 hombres, 20 de frente), el que choca de frente contra un ala sigue siendo frente
    const ancho = bloque('w', 'defensor', 0, 0, 0, { columnas: 20, soldados: 60 });
    expect(ladoTocado(ancho, bloque('a', 'atacante', 5, 8, Math.PI))).toBe('frente');
    expect(ladoTocado(ancho, bloque('a', 'atacante', 0, 14, 0))).toBe('flanco');
  });

  test('cuerpo a cuerpo: 25 milicianos contra 25, de frente, causan unas 0,29 bajas por segundo', () => {
    // frente con frente: 9 m de contacto, 9 combatientes
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 4.1, 0, Math.PI);
    expect(distancia(a, d)).toBeLessThanOrEqual(1);
    expect(combatientes(a, d)).toBe(9);
    const porSegundo = danoCuerpoACuerpo(a, d, 1) / MILICIA.combate.vida;
    expect(porSegundo).toBeCloseTo(0.288, 2);
    // por el flanco, ×1,5; las tropas de tiro, el golpe de su proyectil por `REGLAS.cuerpoDeTiro` (mínimo)
    const flanco = bloque('f', 'atacante', 0, 0, Math.PI / 2), tocado = bloque('t', 'defensor', 0, 8, 0);
    expect(ladoTocado(tocado, flanco)).toBe('flanco');
    const honderos = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS });
    const sinHondas = bloque('s', 'atacante', 0, 0, 0, { tropa: { ...HONDEROS, combate: { ...HONDEROS.combate, municion: 0 } } });
    expect(danoCuerpoACuerpo(honderos, d, 1)).toBeGreaterThan(0);
    expect(danoCuerpoACuerpo(honderos, d, 1)).toBeCloseTo(danoCuerpoACuerpo(sinHondas, d, 1) * REGLAS.cuerpoDeTiro, 9);
  });

  test('tiro: dispara quieto a su alcance, con acierto por precisión y por distancia, gasta munición y no si está trabado o andando', () => {
    const h = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS, mando: { humano: 'ana' } });
    const lejos = (dist: number) => bloque('d', 'defensor', fondo(h) / 2 + dist + fondo(h) / 2, 0, Math.PI, { mando: { humano: 'beto' } });
    const vida = (x: Bloque) => x.soldados * MILICIA.combate.vida - x.herida;
    // a 15 m (la mitad del alcance): las piedras tardan en llegar (15 m a 28 m/s); en 20 s, de media 25 hombres × 20 s / 1,5 × 30 % × 126
    // de frente (§7.1: cada piedra a un hombre, acierta con esa probabilidad)
    let d = lejos(15), b = batalla(h, d);
    paso(b);
    expect(vida(d)).toBe(25 * 800);
    expect(h.tiros).toBeCloseTo(30 - 0.25 / 1.5, 5);
    for (let k = 1; k < 80; k++) paso(b);
    expect(Math.abs((25 * 800 - vida(d)) / ((25 * 20 / 1.5) * 0.3 * 126) - 1)).toBeLessThan(0.15);
    // a 30 m, la mitad; a 31, nada
    const h2 = { ...h, tiros: undefined }; d = lejos(30); b = batalla(h2, d);
    for (let k = 0; k < 80; k++) paso(b);
    // (0,2: tiran por filas, en andanadas de 9, y en 20 s caben pocas)
    expect(Math.abs((25 * 800 - vida(d)) / ((25 * 20 / 1.5) * 0.3 * 126 * 0.5) - 1)).toBeLessThan(0.2);
    d = lejos(31); b = batalla({ ...h, tiros: undefined }, d);
    paso(b);
    expect(vida(d)).toBe(25 * 800);
    // sin munición, o andando, no dispara
    d = lejos(15); b = batalla({ ...h, tiros: 0 }, d);
    paso(b);
    expect(vida(d)).toBe(25 * 800);
    const h3 = { ...h, tiros: undefined }; d = lejos(15); b = batalla(h3, d);
    ordenar(b, 'ana', 'h', { mover: { x: 0, y: 50 } });
    paso(b);
    expect(vida(d)).toBe(25 * 800);
    // mandado a atacar desde lejos: se acerca hasta su alcance, se para y dispara
    const h4 = { ...h, tiros: undefined }; d = lejos(80); b = batalla(h4, d);
    ordenar(b, 'ana', 'h', { atacar: 'd' });
    correr(b, 60);
    expect(distancia(h4, d)).toBeLessThanOrEqual(30);
    expect(distancia(h4, d)).toBeGreaterThan(29);
    expect(vida(d)).toBeLessThan(25 * 800);
  });

  test('formaciones: solo las permitidas; cambian el frente y el fondo, la velocidad y el daño recibido, y cambiar cuesta 3 s', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    expect(formar(b, 'ana', 'a', 'cuadro')).toBe('formacion_no_permitida');
    expect(formar(b, 'beto', 'a', 'muro_escudos')).toBe('no_es_tuyo');
    expect([frente(a), fondo(a)]).toEqual([9 * 1.05, 3 * 1.05]);
    expect(formar(b, 'ana', 'a', 'muro_escudos')).toBeNull();
    expect(a.columnas).toBe(13); // 2 filas (0.271.71): 25 / 2
    expect(frente(a)).toBeCloseTo(13 * 0.65, 5);
    expect(fondo(a)).toBeCloseTo(2 * 0.65, 5);
    expect(a.cambiando).toBe(3);
    ordenar(b, 'ana', 'a', { mover: { x: 100, y: 0 } });
    correr(b, 10);
    expect(a.x).toBeCloseTo(1.5 * 0.6 * 10, 5); // el muro va a ×0,6

    // lo que recibe un bloque según su formación: cuerpo a cuerpo y tiro
    const golpea = bloque('g', 'defensor', 5, 0, Math.PI, { columnas: 3 }); // estrecho: luchan los mismos con cualquier frente del tocado
    const recibe = (f: string, extra: Partial<Bloque> = {}) => {
      const t = bloque('t', 'atacante', 0, 0, 0, extra);
      t.formacion = f;
      return danoCuerpoACuerpo(golpea, t, 1) / danoCuerpoACuerpo(golpea, bloque('t', 'atacante', 0, 0, 0), 1);
    };
    expect(recibe('dispersa')).toBeCloseTo(0.7, 5);
    expect(recibe('linea', { cambiando: 1 })).toBeCloseTo(1.25, 5);
    const honderos = bloque('h', 'defensor', 15, 0, Math.PI, { tropa: HONDEROS });
    const tiro = (f: string) => aciertoDeTiro(honderos, { ...bloque('t', 'atacante', 0, 0, 0), formacion: f });
    expect(tiro('dispersa') / tiro('linea')).toBeCloseTo(0.5, 5);
  });

  test('el héroe: +1 de moral por segundo a los suyos a 30 m, hasta la inicial; si su bloque se desbanda, su bando pierde 10', () => {
    const conHeroe = bloque('h', 'atacante', 0, 0, 0, { heroe: 'ana' });
    const cerca = bloque('c', 'atacante', 0, 20, 0, { moral: 80 }), lejos = bloque('l', 'atacante', 0, 60, 0, { moral: 80 });
    const b = batalla(conHeroe, cerca, lejos, bloque('d', 'defensor', 200, 0, Math.PI, { mando: { humano: 'beto' } }));
    correr(b, 4);
    expect(cerca.moral).toBeCloseTo(84, 5);
    expect(lejos.moral).toBe(80); // por encima del 70 %, la calma no sube
    correr(b, 30);
    expect(cerca.moral).toBe(100);
    conHeroe.moral = 20;
    paso(b);
    expect(conHeroe.estado).toBe('desbandada');
    expect(lejos.moral).toBeCloseTo(70, 5); // tier 2: disciplina ×1
  });

  test('desplegar: tus bloques, donde quieras en el rectángulo de tu placa (200 m de lado a lado, 100 de fondo)', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a, bloque('d', 'defensor', 100, 0, Math.PI));
    // el atacante huye hacia −x: el fondo va por x (de −60 a 40) y el ancho por y (de −100 a 100)
    const zona = zonaDeDespliegue(b, 'atacante', { x: -10, y: 0 });
    expect(desplegar(b, 'ana', 'a', { x: -10, y: 99 }, zona)).toBeNull();
    expect([a.x, a.y]).toEqual([-10, 99]);
    // la esquina: a más de 100 m de la placa, pero dentro del rectángulo
    expect(desplegar(b, 'ana', 'a', { x: -58, y: 98 }, zona)).toBeNull();
    expect(desplegar(b, 'ana', 'a', { x: -10, y: 101 }, zona)).toBe('fuera_del_despliegue');
    expect(desplegar(b, 'ana', 'a', { x: 41, y: 0 }, zona)).toBe('fuera_del_despliegue');
    expect(desplegar(b, 'ana', 'a', { x: -61, y: 0 }, zona)).toBe('fuera_del_despliegue');
    expect(desplegar(b, 'ana', 'a', { x: Number.NaN, y: 0 }, zona)).toBe('fuera_del_despliegue');
    expect(desplegar(b, 'ana', 'd', { x: -10, y: 0 }, zona)).toBe('no_es_tuyo');
    expect([a.x, a.y]).toEqual([-58, 98]);
  });

  test('las bajas: el daño acumulado mata a un soldado por cada `vida` y baja la moral', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 4.1, 0, Math.PI, { herida: 790 });
    const b = batalla(a, d);
    paso(b);
    expect(d.soldados).toBe(24);
    // −150 × 1/25 por la baja, × la disciplina de tier 2 (1,0)
    expect(d.moral).toBeCloseTo(94, 5);
  });

  test('moral: trabado por la retaguardia pierde 4 por segundo, y sin enemigos a 30 m se recupera hasta el 70 %', () => {
    const d = bloque('d', 'defensor', 0, 0, 0, { tropa: { ...MILICIA, combate: { ...MILICIA.combate, vida: 1e9 } } });
    const a = bloque('a', 'atacante', -4.1, 0, 0, { tropa: { ...MILICIA, combate: { ...MILICIA.combate, dano: cero } } });
    const b = batalla(a, d);
    correr(b, 2);
    expect(d.moral).toBeCloseTo(92, 5);
    const solo = bloque('s', 'atacante', 0, 0, 0, { moral: 60 });
    const b2 = batalla(solo);
    correr(b2, 20);
    expect(solo.moral).toBeCloseTo(70, 5);
  });

  test('moral: uno solo por la espalda no asusta como una tropa entera: entero desde un tercio de sus hombres (Víctor, 2026-12-26)', () => {
    const pierde = (n: number) => {
      const d = bloque('d', 'defensor', 0, 0, 0, { tropa: { ...MILICIA, combate: { ...MILICIA.combate, vida: 1e9 } } });
      const a = bloque('a', 'atacante', 0, 0, 0, { soldados: n, iniciales: n, columnas: n, tropa: { ...MILICIA, combate: { ...MILICIA.combate, vida: 1e9, dano: cero } } });
      a.x = -(fondo(a) + fondo(d)) / 2 - 0.5;
      correr(batalla(a, d), 2);
      return 100 - d.moral;
    };
    expect(pierde(1)).toBeCloseTo((8 * 3) / 25, 5);
    expect(pierde(3)).toBeCloseTo((8 * 9) / 25, 5);
    // y los que persiguen a la que se desengancha, aunque ya nadie la alcance hombre a hombre
    const a = bloque('a', 'atacante', 0, 0, Math.PI, { desengancha: 3, ignorar: ['d'], orden: { mover: { x: -100, y: 0 } } }), d = bloque('d', 'defensor', 0, 0, Math.PI), b = batalla(a, d);
    d.x = fondo(a) + 3;
    paso(b);
    expect(trabados(b, a)).toEqual([]);
    expect(a.moral).toBeCloseTo(99, 5);
  });

  test('desbandada: por debajo de 25 huye hacia su borde, no obedece ni devuelve golpes, y se rehace una sola vez', () => {
    const a = bloque('a', 'atacante', 0, 0, 0, { moral: 20 });
    const b = batalla(a, bloque('d', 'defensor', 4.1, 0, Math.PI));
    paso(b);
    expect(a.estado).toBe('desbandada');
    expect(danoCuerpoACuerpo(a, b.bloques[1]!, 1)).toBe(0);
    expect(ordenar(b, 'ana', 'a', { quieto: true })).toBe('huyendo');
    const x0 = a.x;
    correr(b, 4);
    expect(a.x).toBeLessThan(x0 - 10);
    // lejos de enemigos, +2 por segundo: a los 40 vuelve a obedecer
    b.bloques[1]!.x = 500;
    b.bloques[1]!.estado = 'fuera';
    correr(b, 20);
    expect(['firme', 'vacilante']).toContain(a.estado);
    expect(a.rehecho).toBe(true);
    a.moral = 10;
    correr(b, 30);
    expect(a.estado === 'desbandada' || a.estado === 'fuera').toBe(true);
  });

  test('salir del campo: el que cruza el borde del área jugable sale, con sus supervivientes', () => {
    const a = bloque('a', 'atacante', -295, 0, Math.PI, { moral: 10 });
    const b = batalla(a);
    correr(b, 3);
    expect(a.estado).toBe('fuera');
    expect(a.soldados).toBe(25);
  });

  test('IA: los bandidos de un campamento cargan contra el más cercano cuando se acerca a 40 m, y no antes (deciden cada 2 s)', () => {
    const d = bloque('bandidos-1', 'defensor', 0, 0, Math.PI), a = bloque('a', 'atacante', -60, 0, 0);
    const b = batalla(a, d);
    paso(b);
    expect('quieto' in d.orden).toBe(true);
    a.x = -30;
    correr(b, 2);
    expect(d.orden).toEqual({ atacar: 'a', correr: true });
  });

  test('final: aniquilación cuando a un bando no le queda nada firme ni vacilante; si se acaba el tiempo, gana el defensor', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 100, 0, Math.PI);
    const b = batalla(a, d);
    expect(final(b)).toBeNull();
    b.t = 600;
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'tiempo_agotado' });
    b.t = 0;
    d.estado = 'desbandada';
    expect(final(b)).toEqual({ ganador: 'atacante', razon: 'aniquilacion' });
    a.estado = 'muerto';
    expect(final(b)).toEqual({ ganador: 'defensor', razon: 'aniquilacion' });
  });

  test('un choque de igual a igual, con la vida doble, lo decide la moral en medio minuto o más', () => {
    const tropa = { ...MILICIA, combate: { ...MILICIA.combate, vida: 2 * MILICIA.combate.vida } };
    const a = bloque('a', 'atacante', 0, 0, 0, { tropa }), d = bloque('d', 'defensor', 4.1, 0, Math.PI, { dia: 0.9, tropa });
    const b = batalla(a, d);
    let t = 0;
    while (!final(b) && t < 300) {
      paso(b);
      t += 0.25;
    }
    expect(final(b)?.ganador).toBe('atacante');
    expect(t).toBeGreaterThan(30);
    expect(t).toBeLessThan(150);
  });
  describe('la cola de órdenes (Mayús+clic derecho)', () => {
    test('una orden encadenada espera a que acabe la que lleva y entonces empieza; la ruta va en orden', () => {
      const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
      expect(ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } })).toBeNull();
      expect(ordenar(b, 'ana', 'a', { mover: { x: 30, y: 30 } }, true)).toBeNull();
      expect(rutaDe(b, a)).toEqual([{ x: 30, y: 0 }, { x: 30, y: 30 }]);
      let t = 0;
      while (!('mover' in a.orden && a.orden.mover.y === 30) && t++ < 400) paso(b);
      // pasó por el primer punto antes de ir al segundo
      expect(Math.hypot(a.x - 30, a.y)).toBeLessThan(2);
      expect(rutaDe(b, a)).toEqual([{ x: 30, y: 30 }]);
      correr(b, 60);
      expect([Math.round(a.x), Math.round(a.y), 'quieto' in a.orden, a.cola]).toEqual([30, 30, true, []]);
    });

    test('una orden normal, o Alto, vacía la cola; sin orden en marcha, encadenar es dar la orden', () => {
      const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
      ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } }, true);
      expect([a.orden, a.cola]).toEqual([{ mover: { x: 30, y: 0 } }, []]);
      ordenar(b, 'ana', 'a', { mover: { x: 30, y: 30 } }, true);
      ordenar(b, 'ana', 'a', { mover: { x: 50, y: 0 } });
      expect([a.orden, rutaDe(b, a)]).toEqual([{ mover: { x: 50, y: 0 } }, [{ x: 50, y: 0 }]]);
      ordenar(b, 'ana', 'a', { mover: { x: 30, y: 30 } }, true);
      ordenar(b, 'ana', 'a', { quieto: true });
      expect([a.orden, rutaDe(b, a)]).toEqual([{ quieto: true }, []]);
    });

    test('puntos de paso y ataque final: la ruta sigue al enemigo; si cae antes de llegar, la cola sigue con la siguiente', () => {
      const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 200, 50, Math.PI), b = batalla(a, d);
      ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } });
      expect(ordenar(b, 'ana', 'a', { atacar: 'd' }, true)).toBeNull();
      expect(rutaDe(b, a)).toEqual([{ x: 30, y: 0 }, { x: 200, y: 50 }]);
      a.orden = { atacar: 'd' };
      a.cola = [{ mover: { x: 10, y: 10 } }];
      d.estado = 'muerto';
      paso(b);
      expect([a.orden, a.cola]).toEqual([{ mover: { x: 10, y: 10 } }, []]);
    });

    test('lo encadenado se valida como una orden: fuera del campo, agua, enemigo que no existe; y como mucho MAX_COLA', () => {
      const a = bloque('a', 'atacante', 0, 0, 0), e = bloque('e', 'atacante', 10, 0, 0), b = batalla(a, e);
      ordenar(b, 'ana', 'a', { mover: { x: 30, y: 0 } });
      expect(ordenar(b, 'ana', 'a', { mover: { x: 9999, y: 0 } }, true)).toBe('fuera_del_campo');
      expect(ordenar(b, 'ana', 'a', { atacar: 'e' }, true)).toBe('no_existe');
      expect(ordenar(b, 'ana', 'a', { atacar: 'nadie' }, true)).toBe('no_existe');
      expect(a.cola).toEqual([]);
      for (let i = 0; i < MAX_COLA; i++) expect(ordenar(b, 'ana', 'a', { mover: { x: i, y: 5 } }, true)).toBeNull();
      expect(ordenar(b, 'ana', 'a', { mover: { x: 1, y: 6 } }, true)).toBe('cola_llena');
      expect(a.cola).toHaveLength(MAX_COLA);
    });

    test('un choque en el camino rompe la ruta: se queda quieto, trabado, y sin cola', () => {
      const a = bloque('a', 'atacante', 0, 0, 0), d = bloque('d', 'defensor', 40, 0, Math.PI), b = batalla(a, d);
      ordenar(b, 'ana', 'a', { mover: { x: 200, y: 0 } });
      ordenar(b, 'ana', 'a', { mover: { x: 200, y: 50 } }, true);
      for (let k = 0; k < 160 && !trabados(b, a).length; k++) paso(b);
      correr(b, 2);
      expect(trabados(b, a).length).toBeGreaterThan(0);
      expect([a.orden, a.cola]).toEqual([{ quieto: true }, []]);
    });
  });

  test('varios bloques a un punto: cada uno a su sitio desplazado respecto al centro del grupo, guardando la forma, sin cruzarse y dentro del campo', () => {
    const a = bloque('a', 'atacante', 0, -10, 0), b = bloque('b', 'atacante', 0, 10, 0), bt = batalla(a, b);
    const d = sitiosDeMover([b, a].map(pieza), { mover: { x: 100, y: 0 } }, 299)!;
    expect(d.get('a')).toEqual({ x: 100, y: -10 });
    expect(d.get('b')).toEqual({ x: 100, y: 10 });
    for (const x of [a, b]) ordenar(bt, 'ana', x.id, { mover: d.get(x.id)! });
    correr(bt, 120);
    expect(b.y - a.y).toBeCloseTo(20, 1);
    expect(sitiosDeMover([a, b].map(pieza), { mover: { x: 400, y: 0 } }, 299)!.get('a')!.x).toBe(299); // dentro del campo
    expect(sitiosDeMover([a].map(pieza), { mover: { x: 100, y: 0 } }, 299)).toBeNull(); // una sola va derecha al punto
  });

  test('mover con trazo: los hombres de frente se recortan a los límites de la tropa y el rumbo se toma al llegar', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    expect(ordenar(b, 'ana', 'a', { mover: { x: 20, y: 0 }, rumbo: Math.PI / 2, columnas: 999 })).toBeNull();
    expect(a.columnas).toBe(13); // 25 hombres: de 5 (cuadrado) a 13 (dos filas)
    expect(ordenar(b, 'ana', 'a', { mover: { x: 20, y: 0 }, rumbo: Math.PI / 2, columnas: 1 })).toBeNull();
    expect(a.columnas).toBe(5);
    correr(b, 30);
    expect(a.x).toBeCloseTo(20, 0);
    expect(a.rumbo).toBe(Math.PI / 2);
  });

  test('mover con trazo: un rumbo o unas columnas que no son números se rechazan sin tocar el bloque', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    for (const mala of [{ rumbo: NaN }, { rumbo: Infinity }, { columnas: NaN }, { columnas: Infinity }]) {
      expect(ordenar(b, 'ana', 'a', { mover: { x: 20, y: 0 }, ...mala })).toBe('orden_invalida');
      expect(a.orden).toEqual({ quieto: true });
      expect(a.columnas).toBe(9);
    }
  });

  test('el trazo del protocolo: un frente positivo con rumbo, o un rumbo solo; lo demás no vale', () => {
    expect(trazoValido({})).toBe(true);
    expect(trazoValido({ rumbo: 1 })).toBe(true);
    expect(trazoValido({ rumbo: 1, frente: 30 })).toBe(true);
    for (const mal of [{ frente: 30 }, { rumbo: 1, frente: 0 }, { rumbo: 1, frente: -5 }, { rumbo: 1, frente: NaN }, { rumbo: 1, frente: Infinity }, { rumbo: NaN }, { rumbo: 1, frente: '30' as unknown as number }, { rumbo: '1' as unknown as number }]) expect(trazoValido(mal)).toBe(false);
  });

  test('desplegar con trazo: coloca con su rumbo y frente (recortado) dentro de la zona; fuera de ella o con NaN, no', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a), zona = zonaDeDespliegue(b, 'atacante', { x: -10, y: 0 });
    expect(desplegar(b, 'ana', 'a', { x: -10, y: 20 }, zona, { rumbo: 1, columnas: 99 })).toBeNull();
    expect([a.y, a.rumbo, a.columnas]).toEqual([20, 1, 13]);
    expect(desplegar(b, 'ana', 'a', { x: -10, y: 110 }, zona, { rumbo: 2, columnas: 7 })).toBe('fuera_del_despliegue');
    expect(desplegar(b, 'ana', 'a', { x: -10, y: 0 }, zona, { rumbo: NaN })).toBe('orden_invalida');
    expect([a.y, a.rumbo, a.columnas]).toEqual([20, 1, 13]);
  });

  test('en el despliegue, un grupo que se sale de la zona se corre entero lo justo para entrar; si no cabe, por ese lado se queda', () => {
    const b = batalla(bloque('a', 'atacante', 0, 0, 0)), zona = zonaDeDespliegue(b, 'atacante', { x: -10, y: 0 });
    // fondo por x (de −60 a 40), ancho por y (de −100 a 100): la fila de detrás (x = −65) se sale 5 m
    const sitios = new Map([['delante', { x: -30, y: 50 }], ['detras', { x: -65, y: 50 }]]);
    meterEnZona(sitios, zona);
    expect([...sitios.values()]).toEqual([{ x: -25, y: 50 }, { x: -60, y: 50 }]);
    const ancho = new Map([['izq', { x: 0, y: -110 }], ['der', { x: 0, y: 110 }]]);
    meterEnZona(ancho, zona);
    expect([...ancho.values()]).toEqual([{ x: 0, y: -110 }, { x: 0, y: 110 }]);
  });

  test('rehacer el frente con un trazo en combate cuesta como cambiar de formación; el mismo frente, nada', () => {
    const a = bloque('a', 'atacante', 0, 0, 0), b = batalla(a);
    expect(ordenar(b, 'ana', 'a', { mover: { x: 10, y: 0 }, columnas: a.columnas })).toBeNull();
    expect(a.cambiando ?? 0).toBe(0);
    expect(ordenar(b, 'ana', 'a', { mover: { x: 10, y: 0 }, columnas: a.columnas - 2 })).toBeNull();
    expect(a.cambiando).toBe(REGLAS.cambio.dura);
  });

  test('la escuadra para el reparto: la separación del servidor es la que deduce el navegador de su frente y su fondo, y las de tiro se distinguen', () => {
    const a = bloque('a', 'atacante', 3, 4, 0), h = bloque('h', 'atacante', 0, 0, 0, { tropa: HONDEROS });
    expect(pieza(a)).toEqual({ id: 'a', x: 3, y: 4, soldados: 25, lateral: 1.05, filas: 1.05, tiro: false });
    expect(pieza(h).tiro).toBe(true);
    const visto = { id: 'a', x: 3, y: 4, soldados: 25, columnas: 9, frente: frente(a), fondo: fondo(a) } as BloqueVisto;
    expect(piezaDeVisto(visto, false)).toEqual(pieza(a));
  });

});

test('las formas propias de las tropas iniciales y el abanico de tiro: el servidor coincide con lo que pinta el navegador (2026-12-14)', () => {
  // la milicia en línea: 2 filas a 1,05 m (13 delante y 12 detrás); en reposo, la de su tier 2 (1,8 × 1,8, 0.271.74); los honderos dispersos, 2,0 × 2,0
  const milicia = bloque('m', 'atacante', 0, 0, 0, { tropa: { ...MILICIA, id: 'milicia_lanceros' }, columnas: 13 });
  expect([frente(milicia), fondo(milicia)]).toEqual([13 * 1.05, 2 * 1.05]);
  expect(formar(batalla(milicia), 'ana', 'm', 'reposo')).toBeNull();
  expect([milicia.columnas, frente(milicia), fondo(milicia)]).toEqual([9, 9 * 1.8, 3 * 1.8]);
  const honderos = bloque('h', 'atacante', 0, 0, 0, { tropa: { ...HONDEROS, id: 'honderos' } });
  expect(formar(batalla(honderos), 'ana', 'h', 'dispersa')).toBeNull();
  // la dispersa, 4 filas de fondo (0.271.68)
  expect([honderos.columnas, frente(honderos), fondo(honderos)]).toEqual([7, 7 * 2.0, 4 * 2.0]);

  // dispara solo dentro de su abanico (35° a cada lado desde las esquinas del frente): al de delante sí, al de al lado no, aunque esté más cerca
  const tirador = bloque('t', 'atacante', 0, 0, 0, { tropa: HONDEROS, columnas: 5, soldados: 10 });
  const delante = bloque('d', 'defensor', 25, 0, Math.PI), alLado = bloque('l', 'defensor', 0, 15, -Math.PI / 2);
  const b = batalla(tirador, delante, alLado);
  paso(b);
  expect(tirador.blanco).toBe('d');
  expect(tirador.tiros).toBeCloseTo(30 - 0.25 / 1.5, 9);
  // sin el de delante, el de al lado sigue fuera de su abanico: no dispara
  b.bloques.splice(1, 1);
  paso(b);
  expect(tirador.blanco).toBeNull();
});
