// El muro de escudos (Víctor, 2026-12-21): solo las de escudo mediano o grande lo forman, aunque su tecnología lo traiga; y formadas en él,
// la 1.ª fila adelanta el escudo, las de detrás lo suben y las de lanza la tienden por encima.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe, YO } from './batalla/tickets';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { formar } from '../servidor-batalla/reglas';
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
