import { vi } from 'vitest';
import type { ProyeccionJugador } from '../../src/apiCliente';
import type { Asentamiento } from '../../src/tiposDominio';
import type { ContextoPlaza } from '../../src/ui/ganchos';
import type { Pintado } from '../../src/ui/ventanaPlaza';

/** Lo que recibe una ventana de la plaza `a`, sin pantalla: por defecto, la mira su Gobernador, `h`, que vive en ella y está dentro. */
export function contextoDe(a: Partial<Asentamiento>, p: Partial<ProyeccionJugador> = {}, x: Partial<ContextoPlaza> = {}): ContextoPlaza {
  const asentamiento = { id: 'as-1', nombre: 'Micenas', faccionId: 'f', posicion: { x: 0, y: 0 }, nivel: 3, edificios: [], almacen: {}, cargos: { gobernadorId: 'h' }, casasCompradas: ['h'], ...a } as Asentamiento;
  const proyeccion = {
    heroeId: 'h', faccionId: 'f', instante: 0, facciones: [], pueblos: [], avanzadas: [], campamentosBandidos: [], heroesVisibles: [], ejercitosAvistados: [], asentamientosAvistados: [], asentamientos: [asentamiento], ejercitos: [], caravanas: [], batallas: [], mercenarios: [], nombresDeCompaneros: {}, asentamientosConocidos: [], relaciones: [], ordenes: [], acuerdos: [],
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
  let tiene: (atributo: string) => string = () => '', suyos: Record<string, string> = {};
  const cuerpo = { querySelector: () => null, querySelectorAll: (s: string) => [{ disabled: false, dataset: {}, querySelectorAll: () => [], toggleAttribute: () => {}, getAttribute: (t: string) => tiene(t), hasAttribute: (t: string) => t in suyos, addEventListener: (_: string, f: () => unknown) => clics.set(s.slice(1, -1), f) }] };
  return { cuerpo: cuerpo as unknown as HTMLElement, tocar: (atributo, valor = '', otros = {}) => { suyos = otros; tiene = (t) => otros[t] ?? valor; return clics.get(atributo)!(); } };
}
/** Una parte del Mercado como se usa: `ve`, su HTML entero; `toca`, un clic en un botón que esté a la vista. */
export function enUso(html: (c: ContextoPlaza) => Pintado, cablear: (c: ContextoPlaza) => void, c: ContextoPlaza): { ve: () => string; toca: (atributo: string, valor?: string) => Promise<void> } {
  const ve = (): string => { const x = html(c); return [x.encima, x.html, x.ficha, x.pie].join(''); };
  return { ve, toca: async (atributo, valor = '') => {
    if (!ve().includes(valor ? `${atributo}="${valor}"` : atributo)) throw new Error(`No está a la vista: ${atributo} ${valor}`);
    const b = botones();
    cablear({ ...c, cuerpo: b.cuerpo });
    await b.tocar(atributo, valor);
  } };
}
/** Lo que se lee de un HTML, sin etiquetas. */
export const texto = (h: string): string => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
