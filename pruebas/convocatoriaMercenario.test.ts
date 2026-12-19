// Detalles 19-12, punto 13: un mercenario de tu Séquito enseña su tropa en el ejército que preparas; de un ajeno sin datos, «Tropa sin ver».
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  bloqueDeDatos: () => null, catalogoDeCaravanas: () => null, catalogoDePoliticas: () => null, cupoDeFlota: () => null, tropasReclutables: () => [],
  radioDeEncuentro: () => 2, radioDePuerta: () => 2, distanciasDeFundar: () => ({ plazas: 60, campamentos: 60 }), proyeccionAlInstante: () => ({ ejercitos: [] }),
}));
vi.mock('../src/ui/velocidadColumna', async (original) => {
  const m = await original<typeof import('../src/ui/velocidadColumna')>();
  return { ...m, piezaDeTropa: vi.fn(m.piezaDeTropa) };
});
import type { ProyeccionJugador } from '../src/apiCliente';
import { piezaDeTropa } from '../src/ui/velocidadColumna';
import { htmlPreparacion } from '../src/ui/convocatoria';

const e = (s: string): string => s;
const proy = (sequito: object[]): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, miConvocatoriaId: 'conv-1',
  heroe: { id: 'h', escuadrones: [], almacenPersonal: {}, carro: {}, liderazgoBase: 10, sequito },
  asentamientos: [{ id: 'as-1', posicion: { x: 50, y: 50 }, casasCompradas: [], almacen: {} }], asentamientosAvistados: [], asentamientosConocidos: [], heroesVisibles: [], nombresDeCompaneros: {}, nombresDeDirigentes: {},
  facciones: [], campamentosMercenarios: [], ejercitos: [], caravanas: [],
  convocatorias: [{ id: 'conv-1', lugar: { tipo: 'asentamiento', id: 'as-1' }, liderId: 'h', soyLider: true, politicaDeUnion: 'aceptar', peticiones: [],
    integrantes: [{ heroeId: 'h', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }, { heroeId: 'm', escuadronIds: [], tropaIds: [], tropas: [], carga: {} }] }],
}) as unknown as ProyeccionJugador;

describe('tropa de un mercenario en la convocatoria', () => {
  it('con sus escuadras en el Séquito, se enseñan', () => {
    const html = htmlPreparacion(proy([{ mercenarioId: 'm', escuadras: [{ id: 'a', tropaId: 't', cantidad: 12, nivel: 2 }] }]), e)!.izquierda;
    expect(html).toContain('1 escuadra(s)');
    expect(html).not.toContain('Tropa sin ver');
  });
  it('sin datos, «Tropa sin ver»', () => {
    expect(htmlPreparacion(proy([]), e)!.izquierda).toContain('Tropa sin ver');
  });
});

describe('mercenarios «Contigo» en tu carta', () => {
  const contigo = { mercenarioId: 'm2', orden: { tipo: 'unirse', objetivo: { campo: 'heroeId', valor: 'h' } }, escuadras: [{ id: 'a', tropaId: 't', cantidad: 12, nivel: 2 }] };
  it('sus escuadras salen en tu carta, con su nombre, y suman a las tuyas', () => {
    const html = htmlPreparacion(proy([contigo]), e)!.izquierda;
    expect(html).toContain('data-conv-contigo="m2"');
    expect(html).toContain('1 escuadra(s) · 12 hombres');
  });
  it('los que no van «Contigo» no salen en tu carta', () => {
    expect(htmlPreparacion(proy([{ ...contigo, orden: { tipo: 'acompanar' } }]), e)!.izquierda).not.toContain('data-conv-contigo');
  });
  it('cuentan en la velocidad de la columna', () => {
    vi.mocked(piezaDeTropa).mockClear();
    htmlPreparacion(proy([{ ...contigo, escuadras: [{ id: 'b', tropaId: 'lenta', cantidad: 5, nivel: 1 }] }]), e);
    expect(piezaDeTropa).toHaveBeenCalledWith('lenta');
  });
});
