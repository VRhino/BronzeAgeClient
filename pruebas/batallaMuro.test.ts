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

test('en muro: la 1.ª fila adelanta el escudo, la 2.ª lo sube, y la lanza va en alto en las dos primeras', () => {
  const g = figuraDeTropa('epilektoi', 0x3366cc)!, escudo = g.getObjectByName('brazoI')!, lucha = g.getObjectByName('brazoDLucha')!;
  const antes = escudo.position.clone();
  ponerPostura(g, 'epilektoi', false, 0, null, undefined, null, null, false, 0);
  expect(escudo.position.z).toBeGreaterThan(antes.z);
  expect(lucha.visible).toBe(true);
  ponerPostura(g, 'epilektoi', false, 0, null, undefined, null, null, false, 1);
  expect(escudo.position.y).toBeGreaterThan(antes.y);
  ponerPostura(g, 'epilektoi', false, 0, null, undefined, null, null, false, 3);
  expect(lucha.visible).toBe(false);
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

test('¡Empujad! no vale contra la caballería, ni fuera del muro', () => {
  expect(empujar(enContacto(ESPADA, CABALLO).bt, 'atacante', 'a')).toBe('sin_blanco');
  const { a, bt } = enContacto(ESPADA, HACHA);
  a.formacion = 'linea';
  expect(empujar(bt, 'atacante', 'a')).toBe('formacion_no_permitida');
});

test('¡Empujad! con la pelea guardada de antes de unas bajas: no cuenta a los que ya no están (caía el servidor)', () => {
  const { d, bt } = enContacto(ESPADA, HACHA);
  bt.pelea!.fija = true;
  d.hombres = d.hombres!.slice(0, 2);
  d.soldados = 2;
  expect(() => empujar(bt, 'atacante', 'a')).not.toThrow();
});

/** 12 s de `d` contra el muro `a`, de frente, empujando `a` siempre que puede: los pasos en que un enemigo está entre los hombres del muro o lo pasa de lado a lado. */
const seMeten = (muro: Tropa) => {
  const a = bloque('a', 'atacante', 0, 0, 0, muro, { formacion: 'muro_escudos', columnas: 9, soldados: 18, iniciales: 18 });
  const d = bloque('d', 'defensor', 6, 0, Math.PI, HACHA, { columnas: 6, soldados: 18, iniciales: 18, orden: { atacar: 'a', correr: true } });
  const bt = campo(a, d), antes = new Map<object, number>();
  let dentro = 0, pasan = 0, empujones = 0;
  for (let k = 0; k * REGLAS.paso < 12; k++) {
    if (empujar(bt, 'atacante', 'a') === null) empujones++;
    paso(bt);
    const xs = a.hombres!.map((h) => h.x), ys = a.hombres!.map((h) => h.y), medio = (Math.min(...xs) + Math.max(...xs)) / 2;
    for (const h of d.hombres!) {
      const enAncho = h.y > Math.min(...ys) && h.y < Math.max(...ys), lado = Math.sign(h.x - medio);
      if (enAncho && h.x > Math.min(...xs) && h.x < Math.max(...xs)) dentro++;
      if (enAncho && antes.get(h) === -lado) pasan++;
      antes.set(h, enAncho ? lado : 0);
    }
  }
  return { dentro, pasan, empujones };
};
test('el muro no se atraviesa, ni al empujar (Víctor, 2026-12-26: «los enemigos se le meten en la formación incluso atravesándolos»)', () => {
  for (const tier of [3, 5]) {
    const r = seMeten({ ...ESPADA, tier });
    expect(r.empujones, `tier ${tier}`).toBe(1);
    expect([r.dentro, r.pasan], `tier ${tier}`).toEqual([0, 0]);
  }
});

test('dos muros que se empujan no se cruzan: el empujado retrocede entero, con su bandera (Víctor, 2026-12-26)', () => {
  const a = bloque('a', 'atacante', 0, 0, 0, ESPADA, { formacion: 'muro_escudos', columnas: 15 }), d = bloque('d', 'defensor', fondo(a) + 1.2, 0, Math.PI, ESPADA, { formacion: 'muro_escudos', columnas: 15 });
  const bt = campo(a, d);
  for (let k = 0, x0 = d.x; k * REGLAS.paso < 60; k++, x0 = d.x) {
    if (empujar(bt, 'atacante', 'a') === null) expect(d.x - x0).toBeCloseTo(REGLAS.empuje.bajo.metros, 9);
    empujar(bt, 'defensor', 'd');
    paso(bt);
    expect(Math.max(...a.hombres!.map((h) => h.x)), `a los ${bt.t} s`).toBeLessThan(Math.min(...d.hombres!.map((h) => h.x)));
  }
});

test('tu caballería cruza tu muro sin descolocarlo (Víctor, 2026-12-26)', () => {
  const a = bloque('a', 'atacante', 0, 0, 0, ESPADA, { formacion: 'muro_escudos', columnas: 9, soldados: 18, iniciales: 18 }), d = bloque('d', 'defensor', 6, 0, Math.PI, HACHA, { columnas: 6, soldados: 18, iniciales: 18, orden: { atacar: 'a', correr: true } });
  const c = bloque('c', 'atacante', -40, 0, 0, CABALLO, { formacion: 'compacta', permitidas: ['compacta'], columnas: 5, soldados: 15, iniciales: 15 }), bt = campo(a, d, c);
  for (let k = 0; k < 12; k++) paso(bt);
  const sitios = a.hombres!.map((h) => ({ x: h.x, y: h.y }));
  c.orden = { atacar: 'd', correr: true };
  let peor = 0;
  for (let k = 0; k < 60; k++) {
    paso(bt);
    peor = Math.max(peor, ...a.hombres!.map((h, i) => Math.hypot(h.x - sitios[i]!.x, h.y - sitios[i]!.y)));
  }
  expect(c.hombres!.filter((h) => h.x > 0).length).toBeGreaterThan(7);
  expect(peor).toBeLessThan(1);
});
