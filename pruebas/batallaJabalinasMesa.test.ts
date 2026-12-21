// La mesa de jabalinas con las tropas de verdad (Víctor, 2026-12-20: «siempre sale que no tienen a nadie a tiro aunque estén dentro de la zona
// de disparo»): peltastas, escaramuzadores y agrianos que se acercan a unos hoplitas quietos lanzan al mandarlo.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { distancia, enAbanico, lanzarJabalinas, ordenar, paso } from '../servidor-batalla/reglas';

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };

test.each(['peltastas', 'escaramuzadores_jabalina', 'agrianos'])('%s, andando hacia unos hoplitas, lanza en cuanto los tiene a tiro sin pararse', (tropa) => {
  const b = crearBatalla(ticketDe('jabalinas'), datosDe(datos as never), spawns as never, 600);
  alSeco(b, spawns as never);
  const a = b.bloques.find((x) => x.tropa.id === tropa)!, h = b.bloques.find((x) => x.tropa.id === 'hoplitas_ciudadanos')!;
  b.bloques = b.bloques.filter((x) => x === a || x === h);
  h.mando = { humano: 'otro' };
  for (let k = 0; k < 20; k++) paso(b);
  expect(ordenar(b, YO, a.id, { mover: { x: h.x, y: h.y } })).toBeNull();
  for (let k = 0; k < 4000 && distancia(a, h) > a.tropa.combate.alcance - 2; k++) paso(b);
  expect('mover' in a.orden && enAbanico(a, h)).toBe(true);
  expect(lanzarJabalinas(b, YO, a.id)).toBeNull();
  paso(b);
  expect(b.vuelos?.some((v) => v.de === a)).toBe(true);
});

test.each(['peltastas', 'agrianos'])('%s, mandado a atacar a unos hoplitas, lanza en cuanto los tiene a tiro', (tropa) => {
  const b = crearBatalla(ticketDe('jabalinas'), datosDe(datos as never), spawns as never, 600);
  alSeco(b, spawns as never);
  const a = b.bloques.find((x) => x.tropa.id === tropa)!, h = b.bloques.find((x) => x.tropa.id === 'hoplitas_ciudadanos')!;
  b.bloques = b.bloques.filter((x) => x === a || x === h);
  h.mando = { humano: 'otro' };
  for (let k = 0; k < 20; k++) paso(b);
  expect(ordenar(b, YO, a.id, { atacar: h.id })).toBeNull();
  for (let k = 0; k < 4000 && distancia(a, h) > a.tropa.combate.alcance - 1; k++) paso(b);
  const r = [];
  for (let k = 0; k < 12; k++) { r.push([distancia(a, h).toFixed(1), JSON.stringify(a.orden), lanzarJabalinas(b, YO, a.id)]); a.andanada = false; paso(b); }
  expect(r.some((x) => x[2] === null)).toBe(true);
});
