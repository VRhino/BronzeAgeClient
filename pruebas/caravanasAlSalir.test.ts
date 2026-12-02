import { describe, expect, it, vi } from 'vitest';

// El ejército ya salido, tal como lo ve el cliente después de `partirConvocatoria`.
const salido = { ejercitos: [{ id: 'ej-7', participantes: [{ heroeId: 'h' }] }] };
vi.mock('../src/apiCliente', () => ({
  bloqueDeDatos: () => null, catalogoDeCaravanas: () => null, catalogoDePoliticas: () => null, cupoDeFlota: () => null, tropasReclutables: () => [],
  radioDeEncuentro: () => 2, radioDePuerta: () => 2, distanciasDeFundar: () => ({ plazas: 60, campamentos: 60 }), proyeccionAlInstante: () => salido,
}));
import type { ProyeccionJugador } from '../src/apiCliente';
import { cablearPreparacion, htmlPreparacion } from '../src/ui/convocatoria';

const e = (s: string): string => s;
const caravana = (id: string, extra: object = {}) => ({ id, tipo: 'comercial', estado: 'disponible', origenAsentamientoId: 'as-1', posicionActual: { x: 50, y: 50 }, contenido: { madera: 40 }, ...extra });
const proy = (soyLider: boolean, caravanas: object[]): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, miConvocatoriaId: 'conv-1',
  heroe: { id: 'h', escuadrones: [], almacenPersonal: {}, carro: {}, liderazgoBase: 10 },
  asentamientos: [{ id: 'as-1', posicion: { x: 50, y: 50 }, heroesFundadoresIds: ['h'], almacen: {} }], asentamientosAvistados: [], asentamientosConocidos: [],
  facciones: [], campamentosMercenarios: [], ejercitos: [], caravanas,
  convocatorias: [{ id: 'conv-1', lugar: { tipo: 'asentamiento', id: 'as-1' }, liderId: 'h', soyLider, politicaDeUnion: 'aceptar', peticiones: [], integrantes: [{ heroeId: 'h', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }] }],
}) as unknown as ProyeccionJugador;

describe('Caravanas de la plaza al salir con el ejército', () => {
  it('el Líder ve las comerciales libres de la plaza (suelta en su origen o aparcada aquí), y no las de fuera, con ruta, en camino, ajenas ni de fundación', () => {
    const p = proy(true, [
      caravana('car-1'), caravana('car-2', { estado: 'aparcada', origenAsentamientoId: 'as-9', posicionActual: { x: 50, y: 50 } }),
      caravana('car-3', { estado: 'en_transito' }), caravana('car-4', { origenAsentamientoId: 'as-9' }), caravana('car-5', { tipo: 'construccion' }),
      caravana('car-6', { posicionActual: { x: 90, y: 10 } }), caravana('car-7', { encargo: { tipo: 'ruta' } }),
    ]);
    const html = htmlPreparacion(p, e)!.izquierda;
    expect(html).toContain('Caravanas de la plaza');
    expect(html).toContain('name="conv-comercial" value="car-1"');
    expect(html).toContain('name="conv-comercial" value="car-2"');
    expect(html).toContain('<strong>Ninguna</strong>');
    expect(html).not.toMatch(/name="conv-comercial" value="car-[34567]"/);
    // va encima de los integrantes
    expect(html.indexOf('Caravanas de la plaza')).toBeLessThan(html.indexOf('Integrantes'));
  });

  it('sin caravanas libres o sin ser el Líder no sale la pregunta', () => {
    expect(htmlPreparacion(proy(true, []), e)!.izquierda).not.toContain('Caravanas de la plaza');
    expect(htmlPreparacion(proy(false, [caravana('car-1')]), e)!.izquierda).not.toContain('Caravanas de la plaza');
  });

  it('al elegir una (o «Ninguna») se contrae a la elegida con «Cambiar», y «Cambiar» las vuelve a enseñar todas', () => {
    const p = proy(true, [caravana('car-1'), caravana('car-8')]);
    const oyentes = new Map<string, () => unknown>();
    const el = (clave: string, props: object) => ({ ...props, disabled: false, addEventListener: (_: string, f: () => unknown) => oyentes.set(clave, f) });
    const ninguna = el('ninguna', { value: '' });
    const cambiar = el('cambiar', { dataset: { convCambiar: 'conv-1:comercial' } });
    const raiz = { querySelector: () => null, querySelectorAll: (sel: string) => (sel === 'input[name="conv-comercial"]' ? [ninguna] : sel === '[data-conv-cambiar]' ? [cambiar] : []) } as unknown as ParentNode;
    cablearPreparacion(raiz, p, async () => null, () => {}, () => {});
    oyentes.get('ninguna')!();
    const contraida = htmlPreparacion(p, e)!.izquierda;
    expect(contraida).toContain('conv-caravanas contraida');
    expect(contraida).toContain('<strong>Ninguna</strong>');
    expect(contraida).not.toContain('value="car-1"');
    expect(contraida).toContain('data-conv-cambiar="conv-1:comercial"');
    oyentes.get('cambiar')!();
    expect(htmlPreparacion(p, e)!.izquierda).toContain('value="car-1"');
  });

  it('lo que el Líder mete en la caravana elegida se carga del almacén de la plaza al salir, tras engancharla', async () => {
    const p = proy(true, [caravana('car-1'), caravana('car-9')]);
    const oyentes = new Map<string, () => unknown>();
    const el = (clave: string, props: object) => ({ ...props, disabled: false, addEventListener: (_: string, f: () => unknown) => oyentes.set(clave, f) });
    const marca = el('marca', { value: 'car-9' });
    const partir = el('partir', { dataset: { conv: 'partir' } });
    const madera = { ...el('madera', { dataset: { carga: 'madera' }, value: '30' }), closest: () => null };
    const bloque = { dataset: { convCargaCaravana: 'car-9' }, querySelector: () => null, querySelectorAll: (sel: string) => (sel === 'input[data-carga]' ? [madera] : []) };
    const raiz = {
      querySelector: (sel: string) => (sel === '[data-conv-carga-caravana]' ? bloque : null),
      querySelectorAll: (sel: string) => (sel === 'input[name="conv-comercial"]' ? [marca] : sel === '[data-conv]' ? [partir] : []),
    } as unknown as ParentNode;
    const ordenes: [string, object][] = [];
    cablearPreparacion(raiz, p, async (tipo, params) => { ordenes.push([tipo, params]); return null; }, () => {}, () => {});
    oyentes.get('marca')!();
    oyentes.get('madera')!();
    await oyentes.get('partir')!();
    expect(ordenes).toEqual([
      ['partirConvocatoria', { heroeId: 'h' }],
      ['adjuntarCaravana', { ejercitoId: 'ej-7', caravanaId: 'car-9', heroeId: 'h' }],
      ['cargarCaravana', { ejercitoId: 'ej-7', caravanaId: 'car-9', asentamientoId: 'as-1', recurso: 'madera', cantidad: 30 }],
    ]);
  });

  it('al salir con una marcada, parte y la engancha al ejército recién salido', async () => {
    const p = proy(true, [caravana('car-1'), caravana('car-8')]);
    const oyentes = new Map<string, () => unknown>();
    const el = (clave: string, props: object) => ({ ...props, disabled: false, addEventListener: (_: string, f: () => unknown) => oyentes.set(clave, f) });
    const marca = el('marca', { value: 'car-8' });
    const partir = el('partir', { dataset: { conv: 'partir' } });
    const raiz = {
      querySelector: () => null,
      querySelectorAll: (sel: string) => (sel === 'input[name="conv-comercial"]' ? [marca] : sel === '[data-conv]' ? [partir] : []),
    } as unknown as ParentNode;
    const ordenes: [string, object][] = [];
    cablearPreparacion(raiz, p, async (tipo, params) => { ordenes.push([tipo, params]); return null; }, () => {}, () => {});
    oyentes.get('marca')!();
    await oyentes.get('partir')!();
    expect(ordenes).toEqual([
      ['partirConvocatoria', { heroeId: 'h' }],
      ['adjuntarCaravana', { ejercitoId: 'ej-7', caravanaId: 'car-8', heroeId: 'h' }],
    ]);
  });
});
