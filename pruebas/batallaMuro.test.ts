// El muro de escudos (Víctor, 2026-12-21): solo las de escudo mediano o grande lo forman, aunque su tecnología lo traiga; y formadas en él,
// la 1.ª fila adelanta el escudo, las de detrás lo suben y las de lanza la tienden por encima.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { combatientes, danoCuerpoACuerpo, empujar, fondo, formar, paso, REGLAS, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';
import { figuraDeTropa, ponerPostura } from '../src/batalla/figurasTropa';

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };

test('quién forma muro: las de escudo grande sí; los hacheros ligeros (rodela), los arqueros y la caballería no', () => {
  const b = crearBatalla(ticketDe('muro'), datosDe(datos as never), spawns as never, 600);
  const muro = (id: string) => b.bloques.find((x) => x.tropa.id === id)!.permitidas.includes('muro_escudos');
  for (const id of ['lanceros_pesados', 'hoplitas_ciudadanos', 'epilektoi', 'espartiatas', 'hipaspistas', 'hequetai', 'espadachines_bronce', 'shardana', 'guerreros_filisteos', 'lanceros_mimbre', 'inmortales']) expect(muro(id), id).toBe(true);
  for (const id of ['hacheros_ligeros', 'arqueros', 'caballeria_tesalia']) expect(muro(id), id).toBe(false);
});

test('en muro: la 1.ª fila adelanta el escudo, la 2.ª lo sube, y la lanza va tendida en las dos primeras', () => {
  const g = figuraDeTropa('hoplitas_ciudadanos', 0x3366cc)!, arma = g.getObjectByName('arma')!;
  const escudo = g.children.find((o) => o.name === 'cuerpo')!; // el aspis, la primera pieza
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0);
  expect([escudo.position.z, escudo.position.y]).toEqual([0, 0]);
  const enReposo = arma.rotation.x;
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 0);
  expect(escudo.position.z).toBeGreaterThan(0);
  expect(arma.rotation.x).toBeGreaterThan(1.2);
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 1);
  expect(escudo.position.y).toBeGreaterThan(0);
  ponerPostura(g, 'hoplitas_ciudadanos', false, 0, null, undefined, null, null, false, 3);
  expect(arma.rotation.x).toBe(enReposo);
});

test('el muro, 2 filas de fondo (Víctor, 2026-12-21)', () => {
  const b = crearBatalla(ticketDe('muro'), datosDe(datos as never), spawns as never, 600), h = b.bloques.find((x) => x.tropa.id === 'hoplitas_ciudadanos')!;
  expect(formar(b, YO, h.id, 'muro_escudos')).toBeNull();
  expect(h.columnas).toBe(8);
});

// ─── lo que paga el muro y ¡Empujad! (Víctor, 2026-12-21) ───
const cero = { perforante: 0, cortante: 0, contundente: 0 };
const ESPADA: Tropa = { id: 'espadachines_bronce', nombre: 'Espadachines', velocidad: 30, tier: 3, poderBase: 2, combate: { vida: 1e9, dano: { ...cero, cortante: 64 }, penetracion: cero, defensa: { ...cero, cortante: 10 }, alivio: cero, bloqueo: 0, cadencia: 1.5, alcance: 1.5 } };
const HACHA: Tropa = { ...ESPADA, id: 'hacheros_ligeros' };
const CABALLO: Tropa = { ...ESPADA, id: 'caballeria_tesalia', velocidad: 84 };
const bloque = (id: string, lado: Bloque['lado'], x: number, y: number, rumbo: number, tropa: Tropa, extra: Partial<Bloque> = {}): Bloque => ({
  id, squadId: id, lado, nombre: id, mando: { humano: lado }, tropa, nivel: 0, x, y, rumbo, columnas: 10, formacion: 'linea', permitidas: ['linea', 'muro_escudos'],
  soldados: 30, iniciales: 30, herida: 0, moral: 100, moralInicial: 100, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [], ...extra,
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 800, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
/** El muro `a` (al este) pegado de frente a `d` (al oeste), tras unos pasos para que se toquen. */
const enContacto = (muro: Tropa, otra: Tropa) => {
  const a = bloque('a', 'atacante', 0, 0, 0, muro, { formacion: 'muro_escudos', columnas: 15 });
  const d = bloque('d', 'defensor', fondo(a) + 1.2, 0, Math.PI, otra);
  const bt = campo(a, d);
  for (let k = 0; k < 8; k++) paso(bt);
  return { a, d, bt };
};

test('el muro paga: −25 % de daño y ×1,5 por flancos y espalda', () => {
  const a = bloque('a', 'atacante', 0, 0, 0, ESPADA), d = bloque('d', 'defensor', fondo(a) + 1, 0, Math.PI, ESPADA);
  const pega = (f: string) => danoCuerpoACuerpo({ ...a, formacion: f }, d, 1) / combatientes({ ...a, formacion: f }, d);
  expect(pega('muro_escudos') / pega('linea')).toBeCloseTo(REGLAS.muro.dano, 9);
  expect(REGLAS.muro.dano).toBe(0.75);
  const l = bloque('l', 'defensor', 0, 12, -Math.PI / 2, ESPADA);
  const recibe = (f: string) => danoCuerpoACuerpo(l, { ...a, formacion: f }, 1) / combatientes(l, { ...a, formacion: f });
  expect(recibe('muro_escudos') / recibe('linea')).toBeCloseTo(1.5, 9);
});

test('¡Empujad!: echa atrás a los de delante, que quedan sin pegar ni cubrirse y reciben ×1,5; el muro avanza; y espera', () => {
  const { a, d, bt } = enContacto(ESPADA, { ...HACHA, combate: { ...HACHA.combate, bloqueo: 20 } });
  const x0 = a.x, antes = d.hombres!.map((h) => h.x), recibia = danoCuerpoACuerpo(a, d, 1);
  expect(empujar(bt, 'atacante', 'a')).toBeNull();
  const em = REGLAS.empuje.bajo, movidos = d.hombres!.filter((h, k) => h.x - antes[k]! > em.metros - 0.01);
  expect(movidos.length).toBeGreaterThan(5);
  expect(movidos.every((h) => (h.aturdido ?? 0) === bt.t + em.aturde)).toBe(true);
  expect(d.desequilibrada).toBe(em.aturde);
  expect(a.x - x0).toBeCloseTo(em.metros, 9);
  expect(danoCuerpoACuerpo(d, a, 1)).toBe(0);
  // sin bloquear (bloqueo 20: deja pasar 500/520) y ×1,5
  expect(danoCuerpoACuerpo(a, d, 1) / recibia).toBeCloseTo(1.5 / (500 / 520), 5);
  expect(a.empujeEspera).toBe(em.espera);
  expect(empujar(bt, 'atacante', 'a')).toBe('en_espera');
  // pasa el aturdimiento: vuelven a pegar
  for (let k = 0; k * REGLAS.paso < em.aturde + 0.01; k++) paso(bt);
  expect(d.desequilibrada).toBe(0);
});

test('por el tier: los de tier 4 y 5 empujan más lejos, aturden más y esperan menos', () => {
  expect([REGLAS.empuje.bajo, REGLAS.empuje.alto]).toEqual([{ metros: 1, aturde: 1.5, espera: 25 }, { metros: 2, aturde: 2.5, espera: 15 }]);
  const { a, bt } = enContacto({ ...ESPADA, tier: 5 }, HACHA), x0 = a.x;
  expect(empujar(bt, 'atacante', 'a')).toBeNull();
  expect([a.x - x0, a.empujeEspera]).toEqual([2, 15]);
});

test('¡Empujad! no vale contra la caballería, ni fuera del muro, ni para las que no forman muro', () => {
  expect(empujar(enContacto(ESPADA, CABALLO).bt, 'atacante', 'a')).toBe('sin_blanco');
  const { a, bt } = enContacto(ESPADA, HACHA);
  a.formacion = 'linea';
  expect(empujar(bt, 'atacante', 'a')).toBe('formacion_no_permitida');
  const h = enContacto(HACHA, ESPADA);
  expect(empujar(h.bt, 'atacante', 'a')).toBe('formacion_no_permitida');
});

test('¡Empujad! con la pelea guardada de antes de unas bajas: no cuenta a los que ya no están (caía el servidor)', () => {
  const { d, bt } = enContacto(ESPADA, HACHA);
  bt.pelea!.fija = true;
  d.hombres = d.hombres!.slice(0, 2);
  d.soldados = 2;
  expect(() => empujar(bt, 'atacante', 'a')).not.toThrow();
});
