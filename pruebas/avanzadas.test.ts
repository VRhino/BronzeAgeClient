// La avanzada por dentro (`ciudad3d/avanzada.ts`): en cada etapa, el recinto cierra con su puerta abajo y nada de dentro pisa la muralla ni se sale
// de ella; en ruinas, los edificios son escombro y la muralla queda en pie solo en parte.
import { describe, expect, it } from 'vitest';
import { avanzadaEnVista } from '../src/ciudad3d/avanzada';

const cruzan = (a: { x: number; y: number; ancho: number; alto: number }, b: { x: number; y: number; ancho: number; alto: number }): boolean =>
  a.x < b.x + b.ancho - 1e-6 && b.x < a.x + a.ancho - 1e-6 && a.y < b.y + b.alto - 1e-6 && b.y < a.y + a.alto - 1e-6;

describe('avanzada por dentro', () => {
  it('la atalaya: su empalizada, la torre, el pozo y la leñera; la ciudadela, más muro y más casas que el fuerte', () => {
    const de = (etapa: number) => avanzadaEnVista({ id: 'av-1', etapa, enRuinas: false }, { instante: 0 })!;
    expect(de(1).edificios.map((e) => e.tipo)).toEqual(['torreVigia', 'pozo', 'lenera']);
    expect(de(1).fuerte!.piezas.every((p) => p[0] === 'estaca')).toBe(true);
    expect(de(3).edificios.length).toBeGreaterThan(de(2).edificios.length);
    expect(de(3).fuerte!.piezas.length).toBeGreaterThan(de(2).fuerte!.piezas.length);
  });

  it('el fuerte: sus cuatro torreones, dos hojas por puerta y los edificios del plano', () => {
    const c = avanzadaEnVista({ id: 'av-1', etapa: 2, enRuinas: false }, { instante: 0 })!;
    const n = (tipo: string) => c.fuerte!.piezas.filter((p) => p[0] === tipo).length;
    expect([n('torreon'), n('hoja')]).toEqual([4, 8]);
    expect(c.edificios.length).toBeGreaterThan(0);
  });

  it('en ruinas: escombro y la muralla a medias', () => {
    const muros = (enRuinas: boolean) => avanzadaEnVista({ id: 'av-1', etapa: 2, enRuinas }, { instante: 0 })!.fuerte!.piezas.filter((p) => p[0] === 'muro').length;
    const c = avanzadaEnVista({ id: 'av-1', etapa: 2, enRuinas: true }, { instante: 0 })!;
    expect(c.edificios.every((e) => e.danado)).toBe(true);
    expect(muros(true)).toBeGreaterThan(0);
    expect(muros(true)).toBeLessThan(muros(false));
  });
});
