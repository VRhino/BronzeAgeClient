// Chips en lugar de desplegables, grupo 1 (lista del 2026-12-07, 5.3 a 5.15): la fusión, la anexión y las propuestas. Cada uno trae su `.eleccion` con las opciones, la elegida
// marcada y el input oculto con el atributo que tenía el select (así sus lectores siguen igual). Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Faccion } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { htmlFusion } = await import('../src/ui/panelFusion');
const { htmlAnexion } = await import('../src/ui/panelAnexion');
const { tarjeta } = await import('../src/ui/panelDiplomacia');

const e = (v: string): string => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Los valores de los chips, en orden, y el marcado. */
const valores = (h: string): string[] => [...h.matchAll(/data-eleccion-valor="([^"]*)"/g)].map((m) => m[1]!);
const marcado = (h: string): string | undefined => /class="eleccion-op activo"[^>]*data-eleccion-valor="([^"]*)"/.exec(h)?.[1];

describe('5.3 y 5.15 la fusión y la anexión', () => {
  const yo = { id: 'f-1', nombre: 'Micenas', reyId: 'heroe-1' } as Faccion;
  const p = { heroeId: 'heroe-1', faccionId: 'f-1', instante: 0, facciones: [yo, { id: 'f-2', nombre: 'Hattusa', reyId: 'heroe-7' }, { id: 'f-3', nombre: 'Troya', reyId: 'heroe-8' }] } as unknown as ProyeccionJugador;

  test('fusión: las Facciones en chips con su blasón (#sel-fusion) y el Rey tú o el otro (#rey-fusion)', () => {
    const h = htmlFusion(p, yo, e);
    expect(h).not.toContain('<select');
    expect(h).toContain('<input type="hidden" id="sel-fusion" value="f-2" />');
    expect(h).toContain('<input type="hidden" id="rey-fusion" value="yo" />');
    expect(valores(h)).toEqual(['f-2', 'f-3', 'yo', 'otro']);
    expect(h).toMatch(/eleccion-icono" aria-hidden="true"><svg/);
  });

  test('anexión: las Facciones en chips con su blasón (#sel-anexion)', () => {
    const h = htmlAnexion(p, yo, e);
    expect(h).toContain('<input type="hidden" id="sel-anexion" value="f-2" />');
    expect(valores(h)).toEqual(['f-2', 'f-3']);
    expect(h).toMatch(/eleccion-icono" aria-hidden="true"><svg/);
  });

  test('5.3 y 5.4 propuestas: el Rey de la nueva en chips y el tributo en fichas de recurso, con lo del borrador marcado', () => {
    const rey = tarjeta({ tipo: 'fusion', nombre: 'Nueva', rey: 'otro' }, 0, e);
    expect(rey).toContain('<input type="hidden" data-propuesta-campo="rey" data-i="0" value="otro" />');
    expect(marcado(rey)).toBe('otro');
    const tributo = tarjeta({ tipo: 'vasallaje', recurso: 'cobre', cantidad: 10 }, 0, e);
    expect(tributo).toContain('eleccion-fichas');
    expect(tributo).toContain('<input type="hidden" data-propuesta-campo="recurso" data-i="0" value="cobre" />');
    expect(valores(tributo)).toEqual(['trigo', 'madera', 'piedra', 'cobre', 'estano', 'oro']);
    expect(marcado(tributo)).toBe('cobre');
  });
});
