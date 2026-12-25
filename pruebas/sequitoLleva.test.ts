// Detalles 19-12, punto 2: al salir con su comandante un mercenario del Séquito lleva solo lo que decide el motor (`conducta::que_lleva`), no todas sus escuadras.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  bloqueDeDatos: () => null, catalogoDeCaravanas: () => null, catalogoDePoliticas: () => null, cupoDeFlota: () => null,
  tropasReclutables: () => [{ id: 'lanceros', nombre: 'Lanceros', escalon: 1 }, { id: 'honderos', nombre: 'Honderos', escalon: 1 }, { id: 'hacheros', nombre: 'Hacheros', escalon: 2 }],
  radioDeEncuentro: () => 2, radioDePuerta: () => 2, distanciasDeFundar: () => ({ plazas: 60, campamentos: 60 }), proyeccionAlInstante: () => ({ ejercitos: [] }),
}));
import type { ContratoMercenario } from '../src/tiposDominio';
import { escuadrasQueLleva } from '../src/ui/sequitoLleva';

const esc = (id: string, tropaId: string, cantidad: number, liderazgo: number, enLoadoutActivo = false) => ({ id, tropaId, cantidad, unidades: 40, nivel: 1, liderazgo, enLoadoutActivo });
const orin = (extra: object): ContratoMercenario => ({
  mercenarioId: 'm-1', liderazgo: 10, ...extra,
  escuadras: [esc('s-1', 'lanceros', 40, 4, true), esc('s-2', 'honderos', 30, 4, false), esc('s-3', 'hacheros', 20, 4, true), esc('s-4', 'lanceros', 0, 4, true)],
}) as unknown as ContratoMercenario;

describe('escuadrasQueLleva', () => {
  it('con loadout fijado, solo las de su loadout (y con hombres)', () => {
    expect(escuadrasQueLleva(orin({ loadoutFijadoId: 'l-1' })).map((s) => s.id)).toEqual(['s-1', 's-3']);
  });
  it('sin loadout fijado, las que caben en su Liderazgo: más escalón primero, sin pasarse', () => {
    expect(escuadrasQueLleva(orin({})).map((s) => s.id)).toEqual(['s-3', 's-1']);
  });
  it('una que no cabe no corta a las de detrás', () => {
    const c = orin({ liderazgo: 6 });
    c.escuadras![1]!.liderazgo = 1;
    expect(escuadrasQueLleva(c).map((s) => s.id)).toEqual(['s-3', 's-2']);
  });
});
