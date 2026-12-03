// Lo que decides de un mercenario (§3.7, §8.3, §8.6): qué se enseña y cuándo.
import { describe, expect, test } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContratoMercenario, EleccionPieza } from '../src/tiposDominio';
import { loQueDecides, mandasTu, tieneQueDecidir } from '../src/ui/mercenarioDecideReglas';

const eleccion = (venceEn: number) => ({ mercenarioId: 'm1', venceEn, candidatas: [] }) as EleccionPieza;
const yo = (elecciones: EleccionPieza[] = []) => ({ heroeId: 'h1', instante: 1000, heroe: { eleccionesPieza: elecciones } }) as unknown as ProyeccionJugador;
const contrato = (x: object) => ({ mercenarioId: 'm1', comandanteId: 'h1', firmadoPorId: 'h1', ...x }) as ContratoMercenario;

describe('lo que decides', () => {
  test('la pieza pendiente se enseña aunque no haya contrato, hasta que vence', () => {
    expect(loQueDecides(yo([eleccion(2000)]), 'm1').pieza).toBeDefined();
    expect(tieneQueDecidir(yo([eleccion(2000)]), 'm1')).toBe(true);
    expect(tieneQueDecidir(yo([eleccion(900)]), 'm1')).toBe(false);
    expect(tieneQueDecidir(yo([eleccion(2000)]), 'otro')).toBe(false);
  });
  test('puntos y premios solo si mandas tú', () => {
    const c = contrato({ puntosPorRepartir: 3, premios: 2, tropasDePremio: ['lancero'] });
    expect(loQueDecides(yo(), 'm1', c)).toMatchObject({ puntos: 3, premios: 2, tropas: ['lancero'] });
    expect(loQueDecides(yo(), 'm1', contrato({ ...c, comandanteId: 'h9' }))).toMatchObject({ puntos: 0, premios: 0 });
  });
  test('un premio sin tropas que elegir no se enseña', () => expect(loQueDecides(yo(), 'm1', contrato({ premios: 1 })).premios).toBe(0));
  test('en un contrato de plaza manda quien lo firmó', () => {
    expect(mandasTu(yo(), contrato({ comandanteId: undefined }))).toBe(true);
    expect(mandasTu(yo(), contrato({ comandanteId: undefined, firmadoPorId: 'h2' }))).toBe(false);
  });
});
