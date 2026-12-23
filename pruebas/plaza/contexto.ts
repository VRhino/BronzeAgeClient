import { vi } from 'vitest';
import type { ProyeccionJugador } from '../../src/apiCliente';
import type { Asentamiento } from '../../src/tiposDominio';
import type { ContextoPlaza } from '../../src/ui/ganchos';

/** Lo que recibe una ventana de la plaza `a`, sin pantalla: por defecto, la mira su Gobernador, `h`, que vive en ella y está dentro. */
export function contextoDe(a: Partial<Asentamiento>, p: Partial<ProyeccionJugador> = {}, x: Partial<ContextoPlaza> = {}): ContextoPlaza {
  const asentamiento = { id: 'as-1', nombre: 'Micenas', faccionId: 'f', nivel: 3, edificios: [], almacen: {}, cargos: { gobernadorId: 'h' }, casasCompradas: ['h'], ...a } as Asentamiento;
  const proyeccion = {
    heroeId: 'h', faccionId: 'f', instante: 0, facciones: [], pueblos: [], avanzadas: [], campamentosBandidos: [], heroesVisibles: [], asentamientosAvistados: [], asentamientos: [asentamiento], ejercitos: [], caravanas: [], batallas: [], mercenarios: [], nombresDeCompaneros: {},
    ...p, heroe: { displayName: 'Héctor', residenciaId: asentamiento.id, ubicacion: { tipo: 'asentamiento', asentamientoId: asentamiento.id }, escuadrones: [], carro: {}, ...p.heroe },
  } as unknown as ProyeccionJugador;
  return {
    proyeccion, asentamiento, cuerpo: {} as HTMLElement, cargo: 'gobernador', resideAqui: true, escapar: (s) => s,
    ejecutar: vi.fn(async () => null), refrescar: vi.fn(), ir: vi.fn(), verEdificio: vi.fn(), verEnMapa: vi.fn(), verTropa: vi.fn(), salir: vi.fn(), ...x,
  };
}
/** El cuerpo de una ventana con todos sus botones: `tocar('data-mirar', 'cobre')` hace el clic en el que lleva ese atributo y ese valor; `otros`, el resto de sus atributos. */
export function botones(): { cuerpo: HTMLElement; tocar: (atributo: string, valor?: string, otros?: Record<string, string>) => unknown } {
  const clics = new Map<string, () => unknown>();
  let tiene: (atributo: string) => string = () => '';
  const cuerpo = { querySelector: () => null, querySelectorAll: (s: string) => [{ disabled: false, dataset: {}, querySelectorAll: () => [], toggleAttribute: () => {}, getAttribute: (t: string) => tiene(t), addEventListener: (_: string, f: () => unknown) => clics.set(s.slice(1, -1), f) }] };
  return { cuerpo: cuerpo as unknown as HTMLElement, tocar: (atributo, valor = '', otros = {}) => { tiene = (t) => otros[t] ?? valor; return clics.get(atributo)!(); } };
}
/** Lo que se lee de un HTML, sin etiquetas. */
export const texto = (h: string): string => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
