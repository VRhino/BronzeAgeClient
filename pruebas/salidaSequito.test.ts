// «Salir al mundo» con Séquito: un mercenario «Contigo» en el mismo lugar hace ejército la columna al salir, así que no se ofrece «Columna personal»
// sino «Sales en ejército con» y su carta con «Quitar». Y el loadout se elige con cartas (`htmlEleccion`), no con un desplegable.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));

const { htmlSalidaComoEjercito, cablearSalidaComoEjercito } = await import('../src/ui/salidaComoEjercito');
const { htmlLoadouts } = await import('../src/ui/ventanaSalida');

const e = (s: string): string => s;
const aqui = { tipo: 'asentamiento', asentamientoId: 'as-1' };
const contigo = (ubicacion: object) => ({
  mercenarioId: 'm-7', orden: { tipo: 'unirse', objetivo: { campo: 'heroeId', id: 'h' }, dadaPorId: 'h', unido: false }, ubicacion,
  escuadras: [{ id: 's-1', tropaId: 'lanceros', cantidad: 40, unidades: 40, nivel: 1, prestada: false, liderazgo: 2, enLoadoutActivo: true }],
});
const proy = (sequito: object[]): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', nombresDeCompaneros: { 'm-7': 'Arnth', 'm-8': 'Bela', 'm-9': 'Cato' },
  heroe: { displayName: 'Yo', ubicacion: aqui, sequito },
}) as unknown as ProyeccionJugador;

describe('Salir al mundo con el Séquito', () => {
  it('con un «Contigo» en el mismo lugar no sale «Columna personal» y sí «Sales en ejército con» y su carta con Quitar', () => {
    const html = htmlSalidaComoEjercito(proy([contigo(aqui)]), e);
    expect(html).not.toContain('Columna personal</label>');
    expect(html).toContain('Sales en ejército con');
    expect(html).toContain('Arnth');
    expect(html).toContain('40 hombres');
    expect(html).toContain('data-salida-seq-quitar="m-7" data-plaza="as-1">Quitar');
  });
  it('sin él (o en otro lugar) vuelve la columna personal', () => {
    for (const p of [proy([]), proy([contigo({ tipo: 'asentamiento', asentamientoId: 'as-2' })])]) {
      const html = htmlSalidaComoEjercito(p, e);
      expect(html).toContain('Columna personal</label>');
      expect(html).not.toContain('Sales en ejército con');
    }
  });
  it('en un campamento de mercenarios, «Quitar» lo deja guardando tu plaza de residencia; sin Facción no hay Quitar', () => {
    const campo = { tipo: 'mercenarios', campamentoId: 'cm-1' };
    const enCampo = (faccionId: string | null): ProyeccionJugador => ({
      heroeId: 'h', faccionId, nombresDeCompaneros: { 'm-7': 'Arnth' },
      heroe: { displayName: 'Yo', ubicacion: campo, residenciaId: 'as-3', sequito: [contigo(campo)] },
    }) as unknown as ProyeccionJugador;
    expect(htmlSalidaComoEjercito(enCampo('f-1'), e)).toContain('data-salida-seq-quitar="m-7" data-plaza="as-3">Quitar');
    const sinFaccion = htmlSalidaComoEjercito(enCampo(null), e);
    expect(sinFaccion).toContain('Sales en ejército con');
    expect(sinFaccion).not.toContain('data-salida-seq-quitar');
  });
  it('el loadout sale como cartas con su input oculto data-salida-loadout', () => {
    const html = htmlLoadouts([{ id: 'l-1', displayName: 'Asalto', activo: true }, { id: 'l-2', displayName: 'Ligero' }], 'l-2', e);
    expect(html).toContain('class="eleccion eleccion-cartas"');
    expect(html).toMatch(/<input type="hidden" data-salida-loadout value="l-2" \/>/);
    expect(html).toContain('<b>Asalto</b><small>activo</small>');
    expect(html).not.toContain('<select');
  });
});

describe('Salir al mundo: volver a añadir a los del Séquito', () => {
  const sin = (orden: object | null, ubicacion: object = aqui, id = 'm-8') => ({ mercenarioId: id, orden, ubicacion, escuadras: [{ id: 's-9', tropaId: 'lanceros', cantidad: 10, unidades: 10, nivel: 1, prestada: false, liderazgo: 1, enLoadoutActivo: true }] });
  const guardando = { tipo: 'guardar', objetivo: { campo: 'asentamientoId', id: 'as-1' } };

  it('los que están aquí y no van «Contigo» salen con «Añadir»; los «Contigo» y los de otro lugar, no', () => {
    const html = htmlSalidaComoEjercito(proy([contigo(aqui), sin(guardando), sin(guardando, { tipo: 'asentamiento', asentamientoId: 'as-2' }, 'm-9')]), e);
    expect(html).toContain('data-salida-seq-anadir="m-8">Añadir');
    expect(html).not.toContain('data-salida-seq-anadir="m-7"');
    expect(html).not.toContain('data-salida-seq-anadir="m-9"');
    expect(html).toContain('data-salida-seq-quitar="m-7"');
  });
  it('sin «Contigo» sale la columna personal y, aparte, «Añadir» para quien está aquí', () => {
    const html = htmlSalidaComoEjercito(proy([sin(null)]), e);
    expect(html).toContain('Columna personal</label>');
    expect(html).toContain('data-salida-seq-anadir="m-8"');
  });
  it('«Añadir» manda `ordenarMercenario` «unirse» al héroe', () => {
    let clic: (() => void) | undefined;
    const boton = { dataset: { salidaSeqAnadir: 'm-8' }, disabled: false, addEventListener: (_: string, f: () => void) => { clic = f; } };
    const raiz = { querySelector: () => null, querySelectorAll: (s: string) => (s === '[data-salida-seq-anadir]' ? [boton] : []) };
    const enviado: [string, object][] = [];
    cablearSalidaComoEjercito(raiz as unknown as ParentNode, proy([sin(null)]), null, 'Salir', () => ({ escuadronIds: [], carga: {} }), async (t, params) => { enviado.push([t, params]); return null; }, () => {});
    clic!();
    expect(enviado).toEqual([['ordenarMercenario', { mercenarioIds: ['m-8'], tipo: 'unirse', objetivo: { heroeId: 'h' } }]]);
  });
});
