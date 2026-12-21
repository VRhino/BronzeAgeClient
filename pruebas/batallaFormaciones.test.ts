// Las formaciones que quedan en batalla (Víctor, 2026-12-21): sin testudo para nadie y la cuña solo para la caballería y los carros, aunque la
// tecnología del motor las traiga.
import { expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { ticketDe } from './batalla/tickets';
import { crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { CATEGORIA } from '../servidor-batalla/protocolo';
import { blancoDeJabalinas, esDeJabalinas, frente, lanzarJabalinas, type Bloque } from '../servidor-batalla/reglas';
import { REPOSO_POR_TIER, sitios } from '../src/batalla/soldados';
import { YO } from './batalla/tickets';

const bloqueDe = (id: string): Bloque => {
  const t = ticketDe('muro');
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

test('el reposo, por el tier: cada tier más ordenado, y el 5 alineado y algo más suelto que la línea', () => {
  const desorden = (tier: number) => {
    const ss = sitios('reposo', 30, 10, 12.5, 3 * 1.25, 'x', null, tier);
    return ss.reduce((t, s, i) => t + Math.hypot(s.delante - (1.25 * 2) / 2 + s.fila * 1.25 + 0 * i, s.lado - ((i % 10) - 4.5) * 1.25), 0) / ss.length;
  };
  const ds = [1, 2, 3, 4, 5].map(desorden);
  for (let t = 1; t < 5; t++) expect(ds[t]!).toBeLessThan(ds[t - 1]!);
  expect(ds[4]).toBeCloseTo(0, 9);
  expect(REPOSO_POR_TIER[5]).toBe(0);
  const a: Bloque = { ...bloqueDe('hoplitas_ciudadanos'), formacion: 'reposo' };
  expect(frente(a) / a.columnas).toBeGreaterThan(1.05);
});

test('en reposo, sin brace ni habilidades: ni jabalinas ni Al choque', () => {
  const d = datosDe(datos as never), t = ticketDe('jabalinas'), b = crearBatalla(t, d, spawns as never, 600);
  const j = b.bloques.find((x) => x.lado === 'atacante' && esDeJabalinas(x.tropa))!;
  j.formacion = 'reposo';
  expect(lanzarJabalinas(b, YO, j.id)).toBe('en_reposo');
  expect(blancoDeJabalinas(b, j)).toBeNull();
});
