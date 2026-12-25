import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ bloqueDeDatos: () => null, distanciasDeFundar: () => ({ plazas: 20, campamentos: 20 }), techosDeZona: () => [20], costoCompletoDeCaravanaDeFundacion: () => null, costoDeRefundacion: () => null }));
import type { ProyeccionJugador } from '../src/apiCliente';
import type { MapaGenerado } from '../src/terreno';
import type { Ejercito } from '../src/tiposDominio';
import { traducirOrden } from '../src/motor/ordenes';
import { calleElegida, htmlFundar, type SueloDeFundar } from '../src/ui/ventanaFundar';

const mapa = { nodos: [] } as unknown as MapaGenerado;
const p = (extra: object = {}) => ({ heroeId: 'h-1', faccionId: 'f-1', instante: 0, caravanas: [], heroesVisibles: [], nombresDeCompaneros: { 'h-2': 'Bea' }, heroe: {}, asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], ...extra }) as unknown as ProyeccionJugador;
const columna = (extra: object = {}) => ({ id: 'ej-1', participantes: [], posicionActual: { x: 0, y: 0 }, liderId: 'h-1', caravanaFundacionId: 'car-1', ...extra }) as unknown as Ejercito;
const suelo = (calle: SueloDeFundar['calle']): SueloDeFundar => ({ centro: { x: 50, y: 50 }, tierra: [], calle, sitio: { requisitos: [], motivo: null, prohibidos: [] }, sitios: null, parcelas: [] });
const html = (calle: SueloDeFundar['calle'], col = columna()): string => htmlFundar(p(), col, 0, suelo(calle), mapa);
const calle: SueloDeFundar['calle'] = [{ x: 50, y: 39 }, { x: 50, y: 61 }];
const marcada = (h: string): string[] => [...h.matchAll(/data-calle="(\w+)" aria-checked="true"/g)].map((m) => m[1]!);

describe('Fundar: la calle mayor', () => {
  beforeEach(() => { calleElegida.eje = 'norte_sur'; });

  it('quien funda elige entre dos, y sale marcada la elegida', () => {
    expect(marcada(html(calle))).toEqual(['norte_sur']);
    calleElegida.eje = 'este_oeste';
    expect(marcada(html(calle))).toEqual(['este_oeste']);
  });

  it('junto al agua no hay nada que elegir: la decide el agua', () => {
    expect(html(null)).toContain('La decide el agua');
    expect(html(null)).not.toContain('data-calle');
  });

  it('si funda otro, no se enseña', () => {
    expect(html(null, columna({ liderId: 'h-2' }))).not.toContain('La calle mayor');
  });

  it('la orden de fundar la lleva', () => {
    expect(traducirOrden('fundar', { calleMayor: 'norte_sur' })).toEqual({ case: 'fundar', value: { calleMayor: 1 } });
    expect(traducirOrden('fundar', { calleMayor: 'este_oeste' })).toEqual({ case: 'fundar', value: { calleMayor: 2 } });
  });
});
