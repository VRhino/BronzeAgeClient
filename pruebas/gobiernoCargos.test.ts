// Gobierno (0.251.1, Víctor 2026-12-07, C + B de la maqueta): los cargos se nombran desde la lista de residentes. Se toca una silla y el residente
// ofrece «Nombrar aquí» (C), o se arrastra el residente a la silla (B). Solo a quien acepta el servidor: ciudadano, reside aquí y sin marca.
// Sin DOM: sobre el HTML y con elementos falsos que guardan sus escuchas.
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.hoisted(() => {
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
});

const { htmlCargosPlaza, cablearCargosPlaza } = await import('../src/ui/panelCentro');

const e = (t: string): string => t.replace(/"/g, '&quot;');
// h-1 Gobernador (y Rey), h-2 y h-3 residen, h-4 es ciudadano de otra plaza, h-5 mercenario con marca, h-6 visita con puntos
const proy = (reyId = 'h-1'): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 0, heroe: { displayName: 'Yo' },
  nombresDeCompaneros: { 'h-2': 'Aquiles', 'h-3': 'Briseida', 'h-4': 'Calcante', 'h-5': 'Diomedes', 'h-6': 'Eneas' },
  heroesVisibles: [],
  facciones: [{
    id: 'f-1', reyId, ciudadanosIds: ['h-1', 'h-2', 'h-3', 'h-4', 'h-5'],
    miembros: [
      { heroeId: 'h-1', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-2', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-3', cargos: [], residenciaId: 'as-1' },
      { heroeId: 'h-4', cargos: [], residenciaId: 'as-9' },
      { heroeId: 'h-5', cargos: [], residenciaId: 'as-1', marca: 'mercenario' },
    ],
  }],
}) as unknown as ProyeccionJugador;
const plaza = (cargos: object = { gobernadorId: 'h-1', tesoreroId: 'h-3' }) => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', cargos, participacion: { 'h-1': 9, 'h-2': 5, 'h-3': 2, 'h-6': 4 }, casasCompradas: ['h-4'] });

/** Un elemento falso: guarda sus escuchas para dispararlas. */
const elemento = (dataset: Record<string, string>) => {
  const escuchas: Record<string, (ev?: unknown) => unknown> = {};
  return { dataset, disabled: false, classList: { add: () => {}, remove: () => {} }, escuchas, addEventListener: (t: string, f: (ev?: unknown) => unknown) => { escuchas[t] = f; } };
};
/** El contexto con las sillas y los botones que `cablearCargosPlaza` busca. */
function contexto(p: ProyeccionJugador, a: object, nodos: { sillas?: ReturnType<typeof elemento>[]; botones?: ReturnType<typeof elemento>[] } = {}) {
  const ejecutar = vi.fn(async () => null as string | null);
  const refrescar = vi.fn();
  const cuerpo = {
    querySelectorAll: (s: string) => (s === '.cargo-silla.elegible' ? nodos.sillas ?? [] : s === '[data-nombrar]' ? nodos.botones ?? [] : []),
    querySelector: () => null,
  };
  return { c: { proyeccion: p, asentamiento: a, escapar: e, cuerpo, refrescar, ejecutar }, ejecutar, refrescar };
}
const fila = (html: string, id: string): string => {
  const i = html.indexOf(`data-heroe="${id}"`);
  return html.slice(html.lastIndexOf('<li', i), html.indexOf('</li>', i));
};

describe('Gobierno: nombrar desde la lista de residentes', () => {
  test('el Gobernador toca una silla y nombra con «Nombrar aquí»; solo a quien el servidor acepta', async () => {
    const p = proy('h-9');
    const a = plaza();
    const silla = elemento({ cargo: 'tesorero' });
    const { c, refrescar } = contexto(p, a, { sillas: [silla] });

    // sin silla tocada: sillas suyas tocables, la del Gobernador no; nadie ofrece botón; se arrastran los que pueden recibirlo
    let html = htmlCargosPlaza(c as never);
    expect(html).toMatch(/class="cargo-silla vacante elegible" data-cargo="maestroObras" role="button"/);
    expect(html).toMatch(/class="cargo-silla yo bloqueada" data-cargo="gobernador">[\s\S]*Lo nombra el Rey/);
    expect(html).not.toContain('Nombrar aquí');
    expect(fila(html, 'h-2')).toContain('draggable="true"');
    expect(fila(html, 'h-5')).toContain('sin cargos');
    expect(fila(html, 'h-5')).not.toContain('draggable');
    expect(fila(html, 'h-4')).not.toContain('draggable'); // compró casa pero reside en otra plaza
    expect(fila(html, 'h-6')).not.toContain('draggable'); // de visita

    // toca la silla del Tesorero: queda marcada y la lista ofrece «Nombrar aquí» (con «ya lo es» al titular)
    cablearCargosPlaza(c as never);
    silla.escuchas.click!();
    expect(refrescar).toHaveBeenCalled();
    html = htmlCargosPlaza(c as never);
    expect(html).toMatch(/cargo-silla elegible marcada" data-cargo="tesorero"[\s\S]*?Elige a quién en la lista/);
    expect(fila(html, 'h-2')).toContain('data-nombrar="h-2"');
    expect(fila(html, 'h-2')).toContain('title="Sustituye a Briseida"');
    expect(fila(html, 'h-3')).toContain('ya lo es');
    expect(fila(html, 'h-4')).not.toContain('data-nombrar');
    expect(fila(html, 'h-5')).not.toContain('data-nombrar');
    expect(fila(html, 'h-6')).not.toContain('data-nombrar');

    // «Nombrar aquí» en Aquiles pide el cargo y desmarca la silla
    const boton = elemento({ nombrar: 'h-2' });
    const { c: c2, ejecutar } = contexto(p, a, { botones: [boton] });
    cablearCargosPlaza(c2 as never);
    boton.escuchas.click!();
    await vi.waitFor(() => expect(ejecutar).toHaveBeenCalledWith('asignarCargoLocal', { asentamientoId: 'as-1', cargo: 'tesorero', heroeId: 'h-2' }));
    await vi.waitFor(() => expect(htmlCargosPlaza(c2 as never)).not.toContain('marcada'));
  });

  test('arrastrar a un residente a una silla lo nombra', async () => {
    const silla = elemento({ cargo: 'general' });
    const { c, ejecutar } = contexto(proy(), plaza(), { sillas: [silla] });
    cablearCargosPlaza(c as never);
    const ev = { preventDefault: vi.fn(), dataTransfer: { getData: () => 'h-3' } };
    silla.escuchas.drop!(ev);
    expect(ev.preventDefault).toHaveBeenCalled();
    await vi.waitFor(() => expect(ejecutar).toHaveBeenCalledWith('asignarCargoLocal', { asentamientoId: 'as-1', cargo: 'general', heroeId: 'h-3' }));
  });

  test('el Rey sin ser Gobernador solo nombra al Gobernador; quien no nombra no ve acciones', () => {
    const sinGobernador = plaza({});
    const rey = htmlCargosPlaza(contexto(proy(), sinGobernador).c as never);
    expect(rey).toMatch(/cargo-silla vacante elegible" data-cargo="gobernador"/);
    expect(rey).toMatch(/cargo-silla vacante bloqueada" data-cargo="tesorero"[\s\S]*?Lo nombra el Gobernador/);

    const nadie = { ...proy('h-9'), heroeId: 'h-2' } as ProyeccionJugador;
    const html = htmlCargosPlaza(contexto(nadie, plaza()).c as never);
    expect(html).not.toContain('elegible');
    expect(html).not.toContain('bloqueada');
    expect(html).not.toContain('draggable');
    expect(html).not.toContain('ranking-accion');
    expect(html).not.toContain('Tócala');
  });
});
