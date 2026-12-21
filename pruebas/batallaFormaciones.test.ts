// Las formaciones que quedan en batalla (Víctor, 2026-12-21): sin testudo para nadie y la cuña solo para la caballería y los carros, aunque la
// tecnología del motor las traiga.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe } from './batalla/tickets';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { CATEGORIA } from '../servidor-batalla/protocolo';
import { blancoDeJabalinas, esDeJabalinas, frente, lanzarJabalinas, ponerFormacion, type Bloque } from '../servidor-batalla/reglas';
import { REPOSO_POR_TIER } from '../src/batalla/formasDeTropa';
import { YO } from './batalla/tickets';

const bloqueDe = (id: string): Bloque => {
  const t = ticketDe('reposo');
  return crearBatalla(t, datosDe(datos as never), { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 } as never, 600).bloques.find((x) => x.tropa.id === id)!;
};
const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };

test('con todas las formaciones en el ticket: ninguna a pie tiene cuña ni testudo; la caballería y los carros guardan la cuña', () => {
  const d = datosDe(datos as never), t = ticketDe('muro');
  // todas las tropas del catálogo, una escuadra de cada, con todas las formaciones que trae la tecnología
  const base = t.atacante!.participantes[0]!;
  base.escuadras = d.tropas.map((q, k) => ({ ...base.escuadras[0]!, squadId: `q${k}`, tropaId: q.id, formacion: 'testudo' }));
  const b = crearBatalla(t, d, spawns as never, 600), mias = b.bloques.filter((x) => x.squadId?.startsWith('q'));
  expect(mias.length).toBe(d.tropas.length);
  for (const x of mias) {
    expect(x.permitidas, x.tropa.id).not.toContain('testudo');
    expect(x.formacion, x.tropa.id).not.toBe('testudo');
    expect(x.permitidas.includes('cuna'), x.tropa.id).toBe(!!CATEGORIA[x.tropa.id]);
    // ni columna (0.271.73)
    expect(x.permitidas, x.tropa.id).not.toContain('columna');
  }
  // los honderos, con línea, como los rodios
  expect(mias.find((x) => x.tropa.id === 'honderos')!.permitidas).toEqual(['reposo', 'linea', 'dispersa']);
});

test('el reposo, por el tier: cada tier más junto y más ordenado, y el 5 alineado y casi como la línea (0.271.74)', () => {
  for (let t = 1; t < 5; t++) {
    expect(REPOSO_POR_TIER[t]!.lateral).toBeLessThan(REPOSO_POR_TIER[t - 1]!.lateral);
    expect(REPOSO_POR_TIER[t]!.radio).toBeLessThan(REPOSO_POR_TIER[t - 1]!.radio);
  }
  expect(REPOSO_POR_TIER[4]!.radio).toBe(0);
  // el servidor coloca con lo mismo: la separación de su bloque en reposo, la de su tier
  for (const [id, tier] of [['granjeros', 1], ['hacheros_ligeros', 2], ['espadachines_cobre', 3], ['hoplitas_ciudadanos', 4], ['espartiatas', 5]] as const) {
    const b = bloqueDe(id);
    ponerFormacion(b, 'reposo');
    expect(frente(b) / b.columnas, id).toBeCloseTo(REPOSO_POR_TIER[tier - 1]!.lateral, 9);
  }
});

test('en reposo, sin brace ni habilidades: ni jabalinas ni Al choque', () => {
  const d = datosDe(datos as never), t = ticketDe('jabalinas'), b = crearBatalla(t, d, spawns as never, 600);
  const j = b.bloques.find((x) => x.lado === 'atacante' && esDeJabalinas(x.tropa))!;
  j.formacion = 'reposo';
  expect(lanzarJabalinas(b, YO, j.id)).toBe('en_reposo');
  expect(blancoDeJabalinas(b, j)).toBeNull();
});
