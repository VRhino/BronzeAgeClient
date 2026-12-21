// Los carros de guerra (Víctor, 2026-12-20): el sitio de un carro con sus dos caballos (unos 3 × 2 m), aunque su velocidad sea la de la infantería:
// forman a 3,5 m de lado y 4,5 m entre filas, y ni al formar ni al chocar se meten unos en otros ni en el enemigo (radio 1,2 m). Y (Víctor, el
// mismo día) tiran flechas con el arco compuesto, cargan y cuentan como caballería en las bonificaciones, y forman en cuña.
import { expect, test } from 'vitest';
import { RADIO_A_PIE, RADIO_CARRO } from '../servidor-batalla/hombres';
import { datosDe } from '../servidor-batalla/batalla';
import { columnasPara, danoCuerpoACuerpo, fondo, frente, paso, pieza, ponerModo, trabados, REGLAS, VELOCIDAD_CARRO, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { sitiosDe } from '../src/batalla/soldados';
import { combateDe, tiroDe } from '../src/batalla/tirosDeTropa';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const combate = { vida: 1e9, dano: { ...cero, perforante: 132 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 0, cadencia: 2.2, alcance: 2 };
const CARROS: Tropa = { id: 'carros_guerra', nombre: 'Carros de guerra', velocidad: 30, tier: 4, poderBase: 13, combate };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate };
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, orden: Bloque['orden'], soldados: number, columnas: number): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y: 0, rumbo, columnas, formacion: 'linea', permitidas: ['linea'],
  soldados, iniciales: soldados, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden, ignorar: [], dia: 1, vistos: [],
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });

test('forman con el sitio de un carro: 3,5 m de lado y 4,5 m entre filas; la infantería, igual que antes', () => {
  const c = bloque('c', 'atacante', CARROS, 0, 0, { quieto: true }, 6, 3);
  expect([pieza(c).lateral, pieza(c).filas]).toEqual([3.5, 4.5]);
  expect([frente(c), fondo(c)]).toEqual([3 * 3.5, 2 * 4.5]);
  expect(pieza(bloque('m', 'atacante', MILICIA, 0, 0, { quieto: true }, 6, 3)).lateral).toBe(1.05);
});

test('al chocar contra la milicia, ningún carro se mete en otro ni en un enemigo', () => {
  const c = bloque('c', 'atacante', CARROS, -20, 0, { atacar: 'm' }, 6, 3), m = bloque('m', 'defensor', MILICIA, 10, Math.PI, { quieto: true }, 30, 10);
  const bt = campo(c, m);
  let entreCarros = Infinity, conEnemigo = Infinity;
  for (let k = 0; k < 200; k++) {
    paso(bt);
    for (const [i, p] of c.hombres!.entries()) {
      for (const q of c.hombres!.slice(i + 1)) entreCarros = Math.min(entreCarros, Math.hypot(p.x - q.x, p.y - q.y));
      for (const q of m.hombres!) conEnemigo = Math.min(conEnemigo, Math.hypot(p.x - q.x, p.y - q.y));
    }
  }
  expect(c.golpean?.length).toBeGreaterThan(0);
  expect(entreCarros).toBeGreaterThanOrEqual(2 * RADIO_CARRO - 0.05);
  expect(conEnemigo).toBeGreaterThanOrEqual(RADIO_CARRO + RADIO_A_PIE - 0.05);
});

const ARQUEROS = { ...CARROS, combate: combateDe(CARROS.id, CARROS.combate) };

test('tiran flechas con el arco compuesto: alcance, acierto y munición de arqueros_compuesto, y la flecha', () => {
  expect(ARQUEROS.combate).toMatchObject({ alcance: 55, precision: 60, municion: 24, cadencia: 2.2 });
  expect(tiroDe('carros_guerra').proyectil).toBe('flecha');
  const c = bloque('c', 'atacante', ARQUEROS, 0, 0, { quieto: true }, 6, 3), m = bloque('m', 'defensor', MILICIA, 40, Math.PI, { quieto: true }, 30, 10);
  const bt = campo(c, m);
  let tirados = 0;
  for (let k = 0; k < 60; k++) [, tirados] = [paso(bt), tirados + (c.disparos?.length ?? 0)];
  expect(tirados).toBeGreaterThan(0);
  expect(c.tiros).toBeLessThan(24);
});

test('cargan y cuentan como caballería: la carga entera, +25 % contra las de tiro, las lanzas +50 % contra ellos; y pegan entero aunque tiren', () => {
  const contra = (tropa: Tropa, carga = 0, a: Tropa = ARQUEROS) => {
    const d = bloque('d', 'defensor', tropa, 0, 0, { quieto: true }, 30, 10), x = bloque('a', 'atacante', a, 0, fondo(d) / 2 + 2, { quieto: true }, 6, 3);
    Object.assign(x, { y: 0, x: fondo(d) / 2 + fondo(x) / 2 + 0.5, rumbo: Math.PI, carga });
    return [danoCuerpoACuerpo(x, d, 1), danoCuerpoACuerpo(d, x, 1)] as const;
  };
  expect(contra(MILICIA, 3)[0] / contra(MILICIA)[0]).toBeCloseTo(1 + REGLAS.carga.caballeria, 9);
  const TIRO: Tropa = { ...MILICIA, id: 'x', combate: { ...MILICIA.combate, municion: 10 } }, ESPADA: Tropa = { ...MILICIA, id: 'y' };
  expect(contra(TIRO)[0] / contra(ESPADA)[0]).toBeCloseTo(REGLAS.bonos.caballeriaContraTiro, 9);
  expect(contra(MILICIA)[1] / contra(ESPADA)[1]).toBeCloseTo(REGLAS.bonos.lanzaContraCaballeria, 9);
  // sin el arco pegan lo mismo: los carros no tienen el cuerpo a cuerpo mínimo de las de tiro
  expect(contra(ESPADA)[0]).toBeCloseTo(contra(ESPADA, 0, CARROS)[0], 9);
});

test('en cuña: en punta y sin que ningún carro quede a menos de 2,2 m de otro (2,4 menos el desorden de la cuña; al moverse se apartan)', () => {
  const c = { ...bloque('c', 'atacante', ARQUEROS, 0, 0, { quieto: true }, 15, columnasPara('carros_guerra', 'cuna', 15)), formacion: 'cuna' };
  const ss = sitiosDe({ id: 'c', tropaId: c.tropa.id, formacion: 'cuna', soldados: 15, columnas: c.columnas, frente: frente(c), fondo: fondo(c) });
  expect(ss.filter((s) => s.fila === 0)).toHaveLength(1);
  for (const [i, s] of ss.entries()) for (const t of ss.slice(i + 1)) expect(Math.hypot(s.delante - t.delante, s.lado - t.lado)).toBeGreaterThanOrEqual(2 * RADIO_CARRO - 0.2);
});

test('los carros en cuña, en punta entera (Víctor: «la cuña es 1 2 3»): 6 en filas de 1, 2 y 3, la punta delante; y los demás también', () => {
  const c = { ...bloque('c', 'atacante', ARQUEROS, 0, 0, { quieto: true }, 6, columnasPara('carros_guerra', 'cuna', 6)), formacion: 'cuna' };
  const ss = sitiosDe({ id: 'c', tropaId: c.tropa.id, formacion: 'cuna', soldados: 6, columnas: c.columnas, frente: frente(c), fondo: fondo(c) });
  expect([0, 1, 2].map((f) => ss.filter((s) => s.fila === f).length)).toEqual([1, 2, 3]);
  expect(ss.find((s) => s.fila === 0)!.delante).toBeGreaterThan(Math.max(...ss.filter((s) => s.fila === 2).map((s) => s.delante)));
  expect(columnasPara('carros_guerra', 'cuna', 15)).toBe(5);
  expect(columnasPara('exploradores_caballo', 'cuna', 15)).toBe(5);
});

test('van a la velocidad de la caballería ligera, no a la de infantería que trae el motor', () => {
  const json = { documentos: { Combate: { MILITAR: { varianzaCombate: 0, poderPorHeroe: 0, bonusPoderPorNivelEscuadra: 0 } }, Heroe_Y_Tropa: { TROPAS_RECLUTABLES: [CARROS, MILICIA] }, Generacion_Del_Mundo: { CAMPAMENTOS_BANDIDOS: { niveles: [] } } } };
  const [carros, milicia] = datosDe(json).tropas;
  expect([carros!.velocidad, milicia!.velocidad]).toEqual([VELOCIDAD_CARRO, 30]);
  expect(VELOCIDAD_CARRO).toBe(84);
});

test('al choque (B): las montadas que tiran y cargan dejan de tirar y van al cuerpo a cuerpo; las demás de tiro no pueden ponerse así', () => {
  const ARQ: Tropa = { ...MILICIA, id: 'arqueros', combate: { ...MILICIA.combate, alcance: 55, precision: 60, municion: 24 } };
  const c = bloque('c', 'atacante', ARQUEROS, 0, 0, { atacar: 'm' }, 6, 3), m = bloque('m', 'defensor', MILICIA, 40, Math.PI, { quieto: true }, 30, 10), a = bloque('a', 'atacante', ARQ, 0, 30, { quieto: true }, 10, 5);
  const bt = campo(c, m, a);
  expect(ponerModo(bt, 'atacante', 'a', 'choque', true)).toBe('modo_no_permitido');
  expect(ponerModo(bt, 'atacante', 'c', 'choque', true)).toBeNull();
  for (let k = 0; k < 120 && !trabados(bt, c).length; k++) paso(bt);
  expect(trabados(bt, c)).toEqual([m]);
  expect(c.tiros ?? 24).toBe(24);
});
