// La carga de la caballería como impacto (Víctor, 2026-12-20: «al cargar quedan expuestos solo los 2 primeros… en vez de formar una cuña de verdad
// y atravesar en la colisión y después repartirse a pegar»): la cuña en punta entera, el golpe de impacto de cada jinete que llega corriendo, la
// escuadra que se mete en el enemigo apartando a los que pilla y se reparte a pegar; las lanzas afianzadas la paran en seco.
import { describe, expect, test } from 'vitest';
import { taponar, vecinosDe } from '../servidor-batalla/pelea';
import { CATEGORIA, columnasPara, danoCuerpoACuerpo, fondo, frente, ladoRecibido, paso, ponerModo, recargar, REGLAS, trabados, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { sitiosDe } from '../src/batalla/soldados';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const combate = { vida: 1e9, dano: { ...cero, cortante: 100 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 2, alcance: 2 };
const TESALIA: Tropa = { id: 'caballeria_tesalia', nombre: 'Tesalia', velocidad: 84, tier: 4, poderBase: 10, combate };
const ESPADA: Tropa = { id: 'espadachines_bronce', nombre: 'Espadas', velocidad: 30, tier: 2, poderBase: 2, combate };
const LANZA: Tropa = { ...ESPADA, id: 'milicia_lanceros', nombre: 'Lanzas' };
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, orden: Bloque['orden'], soldados: number, formacion = 'linea'): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y: 0, rumbo, columnas: columnasPara(tropa.id, formacion, soldados), formacion,
  permitidas: [formacion], soldados, iniciales: soldados, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [],
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });

/** 20 de caballería tesalia (en `formacion`) cargan a la carrera desde 60 m contra 40 de a pie en línea, quietos; hasta 3 s tras el choque. */
function cargar(formacion: string, contra: Tropa = ESPADA, quien: Tropa = TESALIA) {
  const c = bloque('c', 'atacante', quien, -60, 0, { atacar: 'd', correr: true }, 20, formacion), d = bloque('d', 'defensor', contra, 0, Math.PI, { quieto: true }, 40);
  const bt = campo(c, d);
  // donde estaba el ancla al tocar al enemigo: en el paso del choque ya empieza a meterse
  let k = 0, xChoque = c.x;
  for (; k < 400 && !(c.carga! > 0); k++) [xChoque] = [c.x, paso(bt)];
  const golpeanAlChocar = c.golpean?.length ?? 0, enemigos = d.hombres!.map((h) => ({ ...h })), borde = Math.min(...enemigos.map((h) => h.x));
  for (let j = 0; j < 3 / REGLAS.paso; j++) paso(bt);
  // lo que pasan del borde de la línea enemiga los 5 jinetes más hondos, de media; y los enemigos arrollados (a más de 1 m de donde estaban)
  const hondos = c.hombres!.map((h) => h.x - borde).sort((a, b) => b - a).slice(0, 5);
  const arrollados = d.hombres!.filter((h, i) => Math.hypot(h.x - enemigos[i]!.x, h.y - enemigos[i]!.y) > 1).length;
  return { c, d, k, metido: c.x - xChoque, dentro: hondos.reduce((s, x) => s + x, 0) / 5, arrollados, golpeanAlChocar, golpean: c.golpean?.length ?? 0 };
}

test('la cuña, en punta entera para todas: 20 jinetes en filas de 1, 2, 3, 4, 5 y 5', () => {
  const c = bloque('c', 'atacante', TESALIA, 0, 0, { quieto: true }, 20, 'cuna');
  const ss = sitiosDe({ id: 'c', tropaId: c.tropa.id, formacion: 'cuna', soldados: 20, columnas: c.columnas, frente: frente(c), fondo: fondo(c) });
  expect([0, 1, 2, 3, 4, 5].map((f) => ss.filter((s) => s.fila === f).length)).toEqual([1, 2, 3, 4, 5, 5]);
});

describe('la carga se mete en el enemigo', () => {
  test('la caballería que carga atraviesa la línea (Víctor, 0.271.37: «se quedan fijos» en el borde) y la deforma; en cuña, más', () => {
    const linea = cargar('linea'), cuna = cargar('cuna');
    expect(cuna.k).toBeLessThan(400);
    expect(CATEGORIA.caballeria_tesalia).toBe('media');
    // las 3 filas de espadas, a 1,05 m: los de delante las pasan
    expect(linea.dentro).toBeGreaterThan(2.5);
    expect(cuna.dentro).toBeGreaterThan(linea.dentro);
    expect(cuna.metido).toBeGreaterThan(linea.metido);
    expect(linea.arrollados).toBeGreaterThanOrEqual(5);
    expect(cuna.golpean).toBeGreaterThan(2 * Math.max(1, cuna.golpeanAlChocar));
    expect(cuna.golpean).toBeGreaterThanOrEqual(10);
  });

  test('el golpe cuenta por donde entró, aunque los caballos atraviesen la tropa (Víctor, 2026-12-26)', () => {
    for (const [rumbo, lado] of [[Math.PI, 'frente'], [0, 'retaguardia'], [Math.PI / 2, 'flanco']] as const) {
      const c = bloque('c', 'atacante', TESALIA, -60, 0, { atacar: 'd', correr: true }, 20), d = bloque('d', 'defensor', ESPADA, 0, rumbo, { quieto: true }, 40), bt = campo(c, d);
      while (!(c.carga! > 0) && bt.t < 60) paso(bt);
      const lados = new Set<string>();
      while (c.carga! > 0) {
        for (const h of c.hombres!) lados.add(ladoRecibido(d, c, h));
        paso(bt);
      }
      expect([...lados], lado).toEqual([lado]);
    }
  });

  test('las lanzas afianzadas la paran en seco: ni se mete ni da golpe de impacto', () => {
    const r = cargar('cuna', LANZA);
    expect(r.d.afianzada).toBe(true);
    expect(r.metido).toBeLessThan(0.5);
    expect(r.dentro).toBeLessThan(0);
  });
});

test('cada jinete que llega corriendo da un golpe de impacto, uno solo, al alcanzar a su primer enemigo', () => {
  const r = cargar('cuna');
  expect(r.c.impactados!.filter(Boolean).length).toBeGreaterThanOrEqual(r.golpean - 2);
  expect(r.c.impactados!.filter(Boolean).length).toBeLessThanOrEqual(20);
});

test('al apartarse, el de más peso (la caballería que carga) aparta al otro y apenas se mueve él', () => {
  const v = vecinosDe([{ hombres: [{ x: 0, y: 0 }], lado: 0, radio: 0.8, peso: REGLAS.impacto.peso }, { hombres: [{ x: 0.6, y: 0 }], lado: 1, radio: 0.3 }]);
  taponar(v, 1);
  const [a, b] = [v.grupos[0]!.hombres[0]!, v.grupos[1]!.hombres[0]!];
  expect(b.x - a.x).toBeCloseTo(1.1, 9);
  expect(-a.x).toBeCloseTo(0.5 / (REGLAS.impacto.peso + 1), 9);
});

describe('retirarse y recargar', () => {
  /** 20 de tesalia que ya cargaron contra 40 espadas quietos (que no se desbandan) y siguen trabados. */
  function trabada(cargaYVuelta = false) {
    const c = bloque('c', 'atacante', TESALIA, -60, 0, { atacar: 'd', correr: true }, 20, 'cuna'), d = bloque('d', 'defensor', ESPADA, 0, Math.PI, { quieto: true }, 40);
    // con las categorías (0.271.48) la carga los acaba desbandando, y la que persigue a la que huye vuelve a cargarle sola
    d.moral = d.moralInicial = 1e6;
    const bt = campo(c, d);
    expect(ponerModo(bt, 'atacante', 'c', 'volver', cargaYVuelta)).toBeNull();
    for (let k = 0; k < 400 && !(c.carga! > 0); k++) paso(bt);
    return { bt, c, d };
  }
  /** Hasta que vuelve a cargar (o 60 s): lo más lejos que se fue del enemigo y si volvió a cargarle. */
  function hastaOtraCarga(bt: Batalla, c: Bloque, d: Bloque) {
    let lejos = 0, cargas = 0, antes = c.carga! > 0;
    for (let k = 0; k < 60 / REGLAS.paso && cargas < 1; k++) {
      paso(bt);
      lejos = Math.max(lejos, Math.hypot(c.x - d.x, c.y - d.y));
      if (c.carga! > 0 && !antes) cargas++;
      antes = c.carga! > 0;
    }
    return { lejos, cargas };
  }

  test('la orden: sale pagando 1 s de desenganche (no 3), se aleja unos 35 m y vuelve a cargar al mismo', () => {
    const { bt, c, d } = trabada();
    for (let k = 0; k < 4 / REGLAS.paso; k++) paso(bt);
    expect(recargar(bt, 'atacante', 'c')).toBeNull();
    expect(c.desengancha).toBe(REGLAS.vuelta.salida);
    const r = hastaOtraCarga(bt, c, d);
    expect(r.lejos).toBeGreaterThan(REGLAS.vuelta.metros);
    expect(r.cargas).toBe(1);
    expect(c.orden).toEqual({ atacar: 'd', correr: true });
  });

  test('el modo Cargar y volver lo hace solo al acabar cada carga; sin él, se queda trabada', () => {
    const con = trabada(true), sin = trabada(false);
    expect(hastaOtraCarga(con.bt, con.c, con.d).cargas).toBe(1);
    expect(hastaOtraCarga(sin.bt, sin.c, sin.d)).toMatchObject({ cargas: 0 });
  });

  test('solo la caballería', () => {
    const e = bloque('e', 'atacante', ESPADA, -10, 0, { atacar: 'd' }, 20), d = bloque('d', 'defensor', ESPADA, 0, Math.PI, { quieto: true }, 20);
    const bt = campo(e, d);
    expect(recargar(bt, 'atacante', 'e')).toBe('no_es_caballeria');
    expect(ponerModo(bt, 'atacante', 'e', 'volver', true)).toBe('modo_no_permitido');
  });
});

test('los arrollados salen despedidos (Víctor, 0.271.38: «no se ve que los empujen») y no vuelven a su sitio hasta pasado un rato', () => {
  const c = bloque('c', 'atacante', TESALIA, -60, 0, { atacar: 'd', correr: true }, 20), d = bloque('d', 'defensor', ESPADA, 0, Math.PI, { quieto: true }, 30);
  const bt = campo(c, d);
  for (let k = 0; k < 400 && !(c.carga! > 0); k++) paso(bt);
  const ini = d.hombres!.map((h) => ({ ...h })), lejos = (m: number) => d.hombres!.filter((h, i) => Math.hypot(h.x - ini[i]!.x, h.y - ini[i]!.y) > m).length;
  paso(bt);
  expect(lejos(1)).toBeGreaterThanOrEqual(8);
  expect(lejos(2)).toBeGreaterThanOrEqual(3);
  // ningún jinete lo lanza más allá del tope
  expect(Math.max(...d.hombres!.map((h, i) => Math.hypot(h.x - ini[i]!.x, h.y - ini[i]!.y)))).toBeLessThan(REGLAS.impacto.tope + 1);
  for (let j = 0; j < 1.25 / REGLAS.paso; j++) paso(bt);
  expect(lejos(1)).toBeGreaterThanOrEqual(8);
  expect(d.hombres!.some((h) => (h.aturdido ?? 0) > bt.t)).toBe(true);
});

describe('los fallos de la carga que vio Víctor (0.271.39)', () => {
  const en = (b: Bloque, y: number) => Object.assign(b, { y });

  test('la escuadra que huye lleva su bandera con sus hombres, y la carga la alcanza y le cuenta', () => {
    const c = bloque('c', 'atacante', TESALIA, -40, 0, { atacar: 'd', correr: true }, 20), d = bloque('d', 'defensor', ESPADA, 0, 0, { quieto: true }, 30);
    Object.assign(d, { estado: 'desbandada', moral: 10 });
    const bt = campo(c, d);
    let cargo = false, lejosDeSusHombres = 0;
    for (let k = 0; k < 60 / REGLAS.paso && !cargo; k++) {
      paso(bt);
      const mx = d.hombres!.reduce((s, h) => s + h.x, 0) / d.hombres!.length, my = d.hombres!.reduce((s, h) => s + h.y, 0) / d.hombres!.length;
      cargo = c.carga! > 0;
      // hasta la carga (en el paso del choque, el atropello los despide después de mover la bandera)
      if (!cargo) lejosDeSusHombres = Math.max(lejosDeSusHombres, Math.hypot(d.x - mx, d.y - my));
    }
    expect(lejosDeSusHombres).toBeLessThan(0.5);
    expect(cargo).toBe(true);
  });

  test('la que se cruza en medio de una carga se lleva el atropello: no se para en seco sin cargar', () => {
    const c = bloque('c', 'atacante', TESALIA, -80, 0, { atacar: 'd', correr: true }, 20), d = bloque('d', 'defensor', ESPADA, 40, Math.PI, { quieto: true }, 30);
    const i = en(bloque('i', 'defensor', ESPADA, -20, -Math.PI / 2, { mover: { x: -20, y: -40 }, correr: true }, 30), 25);
    const bt = campo(c, d, i);
    for (let k = 0; k < 30 / REGLAS.paso && !(c.carga! > 0); k++) paso(bt);
    expect(c.carga).toBeGreaterThan(0);
    expect(trabados(bt, c).map((x) => x.id)).toContain('i');
    expect(c.penetra! + (c.arrolla ? 1 : 0)).toBeGreaterThan(0);
  });
});

describe('las categorías de la caballería (Víctor, 0.271.48): ligera, media, pesada y carros', () => {
  const EXPLORADORES: Tropa = { ...TESALIA, id: 'exploradores_caballo', nombre: 'Exploradores' }, PERSA: Tropa = { ...TESALIA, id: 'caballeria_noble_persa', nombre: 'Persa' };
  const herido = (b: Bloque) => (b.heridas ?? []).reduce((s, x) => s + x, 0);

  test('cada categoría corre a su velocidad: la ligera un 10 % más que la media y la pesada un 10 % menos', () => {
    const corrido = (t: Tropa) => {
      const c = bloque('c', 'atacante', t, 0, 0, { mover: { x: 300, y: 0 }, correr: true }, 10), bt = campo(c);
      for (let k = 0; k < 40; k++) paso(bt);
      return c.x;
    };
    const [l, m, p] = [corrido(EXPLORADORES), corrido(TESALIA), corrido(PERSA)];
    expect(l / m).toBeCloseTo(1.1, 1);
    expect(p / m).toBeCloseTo(0.9, 1);
  });

  test('la pesada se mete más que la media y la media más que la ligera', () => {
    const [l, m, p] = [cargar('linea', ESPADA, EXPLORADORES), cargar('linea'), cargar('linea', ESPADA, PERSA)];
    expect(p.metido).toBeGreaterThan(m.metido);
    expect(m.metido).toBeGreaterThan(l.metido);
  });

  test('el choque se paga de frente (cada arrollado de la primera fila devuelve el golpe), y por el flanco no', () => {
    const alChocar = (rumboEnemigo: number) => {
      const c = bloque('c', 'atacante', TESALIA, -60, 0, { atacar: 'd', correr: true }, 20), d = bloque('d', 'defensor', ESPADA, 0, rumboEnemigo, { quieto: true }, 40);
      const bt = campo(c, d);
      for (let k = 0; k < 400 && !(c.carga! > 0); k++) paso(bt);
      return herido(c);
    };
    const golpe = 2 * 100 * REGLAS.acierto;
    // de frente, al menos un golpe (a la mitad, la media) por cada jinete de la primera fila; por el flanco, muy poco más que el cuerpo a cuerpo
    expect(alChocar(Math.PI) - alChocar(Math.PI / 2)).toBeGreaterThan(golpe * REGLAS.categorias.media.choque);
  });

  test('contra lanzas afianzadas todas rebotan, y la ligera se lleva el doble', () => {
    const l = cargar('linea', LANZA, EXPLORADORES), m = cargar('linea', LANZA);
    expect(l.metido).toBeLessThan(0.5);
    // el doble mientras dura la carga; el cuerpo a cuerpo de antes y de después, igual
    expect(herido(l.c) / herido(m.c)).toBeGreaterThan(1.4);
  });
});

describe('las formaciones de la caballería (Víctor, 0.271.49): dispersa, compacta y cuña, y mejor cuanto más tier', () => {
  const tier = (t: number): Tropa => ({ ...TESALIA, tier: t });
  const separacion = (t: number, formacion: string) => { const c = bloque('c', 'atacante', tier(t), 0, 0, { quieto: true }, 12, formacion); return frente(c) / c.columnas; };

  test('cuanto más tier, más apretada forma: ×1,25, ×1,1, ×1 y ×0,9 (sin bajar de 1,6 m, lo que miden dos caballos)', () => {
    const [t2, t3, t4, t5] = [2, 3, 4, 5].map((t) => separacion(t, 'compacta'));
    expect(t2! / t4!).toBeCloseTo(1.25, 5);
    expect(t3! / t4!).toBeCloseTo(1.1, 5);
    expect(t5).toBeLessThan(t4!);
    expect(t5).toBeGreaterThanOrEqual(1.6);
  });

  test('la carga en cuña pega más cuanto más tier; en compacta o dispersa, sin extra', () => {
    // cuánto más pega cargando que sin cargar: ×(1 + 1 × lo de su formación)
    const conCarga = (t: number, formacion: string) => {
      const c = bloque('c', 'atacante', tier(t), -2.5, 0, { atacar: 'd' }, 12, formacion), d = bloque('d', 'defensor', ESPADA, 0, Math.PI, { quieto: true }, 12);
      const sin = danoCuerpoACuerpo(c, d, 1);
      c.carga = 3;
      return danoCuerpoACuerpo(c, d, 1) / sin;
    };
    expect(conCarga(2, 'cuna')).toBeCloseTo(1 + 1.2, 9);
    expect(conCarga(5, 'cuna')).toBeCloseTo(1 + 1.5, 9);
    expect(conCarga(5, 'compacta')).toBeCloseTo(2, 9);
    expect(conCarga(5, 'dispersa')).toBeCloseTo(2, 9);
  });
});
