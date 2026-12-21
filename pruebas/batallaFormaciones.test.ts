// Las formaciones que quedan en batalla (Víctor, 2026-12-21): sin testudo para nadie y la cuña solo para la caballería y los carros, aunque la
// tecnología del motor las traiga.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe } from './batalla/tickets';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { CATEGORIA } from '../servidor-batalla/protocolo';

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
  }
});
