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
    expect(html).toContain('data-conv-comercial="car-1"');
    expect(html).toContain('data-conv-comercial="car-2"');
    expect(html).not.toMatch(/data-conv-comercial="car-[34567]"/);
  });

  it('sin caravanas libres o sin ser el Líder no sale la pregunta', () => {
    expect(htmlPreparacion(proy(true, []), e)!.izquierda).not.toContain('Caravanas de la plaza');
    expect(htmlPreparacion(proy(false, [caravana('car-1')]), e)!.izquierda).not.toContain('Caravanas de la plaza');
  });

  it('al salir con una marcada, parte y la engancha al ejército recién salido', async () => {
    const p = proy(true, [caravana('car-1'), caravana('car-8')]);
    const oyentes = new Map<string, () => unknown>();
    const el = (clave: string, props: object) => ({ ...props, disabled: false, addEventListener: (_: string, f: () => unknown) => oyentes.set(clave, f) });
    const marca = el('marca', { checked: true, dataset: { convComercial: 'car-8' } });
    const partir = el('partir', { dataset: { conv: 'partir' } });
    const raiz = {
      querySelector: () => null,
      querySelectorAll: (sel: string) => (sel === 'input[data-conv-comercial]' ? [marca] : sel === '[data-conv]' ? [partir] : []),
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
