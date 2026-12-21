// El giro de una escuadra (Víctor, 2026-12-21: «acomodación individual»): la formación no gira entera sobre su centro; la escuadra encara
// ya el avance y cada hombre va por su cuenta a su nuevo puesto, que se le da conservando el orden respecto al nuevo frente (sin cruzarse).
// Al llegar, lo mismo con el rumbo final.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { fondo, frente, ordenar, paso, type Bloque } from '../servidor-batalla/reglas';
import { enElCampo, sitiosDe } from '../src/batalla/soldados';

/** Adónde va cada hombre de `b`: su sitio en el campo. */
const sitiosDeB = (b: Bloque) => sitiosDe({ id: b.id, tropaId: b.tropa.id, formacion: b.formacion, soldados: b.soldados, columnas: b.columnas, frente: frente(b), fondo: fondo(b) }).map((s) => enElCampo(b, s));

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };

test('una orden a 90°: sin giro del bloque, cada uno a su puesto sin cruzarse, y al final en formación y encarados', () => {
  const b = crearBatalla(ticketDe('falange'), datosDe(datos as never), spawns as never, 600);
  alSeco(b, spawns as never);
  const h = b.bloques.find((x) => x.tropa.id === 'hoplitas_ciudadanos')!;
  b.bloques = [h];
  b.fase = 'en_curso' as never;
  for (let k = 0; k < 20; k++) paso(b);
  const izquierda = h.rumbo + Math.PI / 2, destino = { x: h.x + Math.cos(izquierda) * 20, y: h.y + Math.sin(izquierda) * 20 };
  const antes = h.hombres!.map((p) => ({ ...p }));
  expect(ordenar(b, YO, h.id, { mover: destino, rumbo: izquierda })).toBeNull();
  paso(b);
  // sin fase de giro: encarada ya al avance, de golpe
  expect(Math.cos(h.rumbo - izquierda)).toBeCloseTo(1, 6);
  // los puestos nuevos, conservando el orden: lo que andan en total es menos que si cada uno fuera al de su número
  const de = h.reasignas!.at(-1)!.de, sitios = sitiosDeB(h);
  expect(new Set(de).size).toBe(de.length);
  const recorrido = (a: number[]) => a.reduce((t, viejo, i) => t + Math.hypot(antes[viejo]!.x - sitios[i]!.x, antes[viejo]!.y - sitios[i]!.y), 0);
  expect(recorrido(de)).toBeLessThan(recorrido(de.map((_, i) => i)));
  for (let k = 0; k < 200 && !('quieto' in h.orden); k++) paso(b);
  for (let k = 0; k < 40; k++) paso(b);
  expect('quieto' in h.orden).toBe(true);
  expect(Math.cos(h.rumbo - izquierda)).toBeCloseTo(1, 6);
  expect(Math.hypot(h.x - destino.x, h.y - destino.y)).toBeLessThan(0.5);
  const fin = sitiosDeB(h);
  h.hombres!.forEach((p, i) => expect(Math.hypot(p.x - fin[i]!.x, p.y - fin[i]!.y)).toBeLessThan(0.3));
});
