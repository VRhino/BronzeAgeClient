// La falange (Víctor, 2026-12-20): los falangitas solo forman en dispersa, línea (3 filas) y cuadro (6 filas, 0.271.67), y en línea y en cuadro se
// afianzan (el brace). El del cuadro, mejorado (0.271.65): +25 % de daño, ×3 a la caballería que le carga de frente, y la infantería que le
// carga de frente pierde su bonus; a cambio, el cuadro va a ×0,8 y recibe ×1,5 por flancos y espalda.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { FORMACIONES_FALANGE } from '../src/batalla/formasDeTropa';
import { combatientes, danoCuerpoACuerpo, formar, paso, REGLAS, type Bloque } from '../servidor-batalla/reglas';
import type { Batalla } from '../servidor-batalla/reglas';

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };
const falange = () => {
  const b = crearBatalla(ticketDe('falange'), datosDe(datos as never), spawns as never, 600);
  alSeco(b, spawns as never);
  return { b, f: b.bloques.find((x) => x.tropa.id === 'falangitas')! };
};

test('solo dispersa, línea y cuadro; y el cuadro, solo ellos (0.271.68)', () => {
  const { b, f } = falange();
  expect(f.permitidas).toEqual(FORMACIONES_FALANGE);
  expect(b.bloques.find((x) => x.tropa.id === 'hoplitas_ciudadanos')!.permitidas).not.toContain('cuadro');
  expect(FORMACIONES_FALANGE).toEqual(['dispersa', 'linea', 'cuadro']);
});

test('en línea, 3 filas de fondo; en cuadro, 4; y en las dos se afianzan quietos', () => {
  const { b, f } = falange();
  b.bloques = [f];
  for (const [formacion, filas] of [['linea', 3], ['cuadro', 6]] as const) {
    expect(formar(b, YO, f.id, formacion)).toBeNull();
    for (let k = 0; k < 80; k++) paso(b);
    expect(Math.ceil(f.soldados / f.columnas)).toBe(filas);
    expect(f.afianzada).toBe(true);
  }
  expect(REGLAS.braceCuadro).toEqual({ ...REGLAS.brace, dano: 1.25, contraCarga: 3 });
});

test('el cuadro afianzado: ×3 a la caballería que carga de frente, sin bonus la infantería que carga, y ×1,5 recibido de flanco', () => {
  const { b, f } = falange(), cab = b.bloques.find((x) => x.tropa.id === 'falangitas')!;
  const otro = (id: string, x: number, y: number, rumbo: number): Bloque => ({ ...structuredClone({ ...f, tropa: undefined, hombres: undefined }), tropa: f.tropa, id, lado: 'defensor', x, y, rumbo, afianzada: false, formacion: 'linea' } as Bloque);
  b.bloques = [f];
  const enCuadro = (formacion: string) => {
    formar(b, YO, f.id, formacion);
    for (let k = 0; k < 80; k++) paso(b);
    expect(f.afianzada).toBe(true);
  };
  const delante = (dist: number) => ({ x: f.x + Math.cos(f.rumbo) * dist, y: f.y + Math.sin(f.rumbo) * dist });
  const caballo: Bloque = { ...otro('c', delante(6).x, delante(6).y, f.rumbo + Math.PI), tropa: { ...f.tropa, id: 'caballeria_tesalia', velocidad: 84 }, carga: 2 };
  const infanteria: Bloque = { ...otro('i', delante(6).x, delante(6).y, f.rumbo + Math.PI), carga: 2 };
  const flanco = otro('l', f.x + Math.cos(f.rumbo + Math.PI / 2) * 12, f.y + Math.sin(f.rumbo + Math.PI / 2) * 12, f.rumbo - Math.PI / 2);
  const contraCaballo = () => danoCuerpoACuerpo(f, caballo, 1) / danoCuerpoACuerpo(f, { ...caballo, carga: 0 }, 1);
  enCuadro('linea');
  expect(contraCaballo()).toBeCloseTo(REGLAS.brace.contraCarga, 5);
  // por hombre que pega (el cuadro es más hondo: por el flanco le tocan más)
  const deFlanco = () => danoCuerpoACuerpo(flanco, f, 1) / combatientes(flanco, f);
  const recibeL = deFlanco();
  enCuadro('cuadro');
  expect(contraCaballo()).toBeCloseTo(3, 5);
  const pega = danoCuerpoACuerpo(f, infanteria, 1);
  expect(pega / danoCuerpoACuerpo({ ...f, afianzada: false }, infanteria, 1)).toBeCloseTo(1.25, 5);
  // la infantería que carga de frente: lo mismo que sin cargar
  expect(danoCuerpoACuerpo(infanteria, f, 1)).toBeCloseTo(danoCuerpoACuerpo({ ...infanteria, carga: 0 }, f, 1), 9);
  // de flanco recibe ×1,5
  expect(deFlanco() / recibeL).toBeCloseTo(REGLAS.cuadro.costado, 5);
});

test('en cuadro afianzado pegan las 4 primeras filas, por encima de la primera (Víctor, 0.271.66); en línea, solo las 2 primeras', () => {
  const pegan = (formacion: string) => {
    const { b, f } = falange(), g = b.bloques.find((x) => x.tropa.id === 'granjeros')!;
    b.bloques = [f, g];
    b.fase = 'en_curso' as never;
    formar(b, YO, f.id, formacion);
    for (let k = 0; k < 80; k++) paso(b);
    // los granjeros (la IA) van a por la falange; en cuanto la tocan, cuántos falangitas tienen a quién pegar
    for (let k = 0; k < 2000 && !(g.herida > 0 || g.soldados < 30); k++) paso(b);
    let blancos = 0;
    for (let k = 0; k < 40; k++) {
      paso(b);
      const p = (b as Batalla).pelea;
      if (p) blancos = Math.max(blancos, p.blancos.get(f)?.filter(Boolean).length ?? 0);
    }
    return { blancos, columnas: f.columnas };
  };
  const linea = pegan('linea'), cuadro = pegan('cuadro');
  expect(linea.blancos).toBeLessThanOrEqual(2 * linea.columnas);
  expect(cuadro.blancos).toBeGreaterThan(2 * cuadro.columnas);
  expect(cuadro.blancos).toBeLessThanOrEqual(4 * cuadro.columnas);
});

test('la afianzada guarda su punto (Víctor, 0.271.68): pelea con lo que le llega, pero nadie sale de su sitio tras el enemigo', () => {
  const { b, f } = falange(), g = b.bloques.find((x) => x.tropa.id === 'granjeros')!;
  b.bloques = [f, g];
  b.fase = 'en_curso' as never;
  formar(b, YO, f.id, 'linea');
  for (let k = 0; k < 80; k++) paso(b);
  expect(f.afianzada).toBe(true);
  const sitios = f.hombres!.map((h) => ({ x: h.x, y: h.y })), ancla = { x: f.x, y: f.y };
  let lejos = 0;
  for (let k = 0; k < 1000; k++) {
    paso(b);
    f.hombres!.forEach((h, i) => (lejos = Math.max(lejos, Math.hypot(h.x - sitios[i]!.x, h.y - sitios[i]!.y))));
  }
  expect(30 - g.soldados).toBeGreaterThan(0);
  expect(f.afianzada).toBe(true);
  expect(Math.hypot(f.x - ancla.x, f.y - ancla.y)).toBeLessThan(0.01);
  expect(lejos).toBeLessThan(0.5);
});
