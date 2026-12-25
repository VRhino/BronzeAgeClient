// La avanzada por dentro (`ciudad3d/avanzada.ts`): cada etapa, su plano (lo que hay dentro y su muro o empalizada); en ruinas, los edificios
// son escombro y el muro queda en pie solo en parte.
import { describe, expect, it } from 'vitest';
import { arribaDelFuerte, type Etapa } from '../src/batalla/campo/fuerte';
import { avanzadaEnVista } from '../src/ciudad3d/avanzada';
import { PILAR } from '../src/ciudad3d/acabados';
import { montarFuerte } from '../src/ciudad3d/modelos';
import { Piezas } from '../src/ciudad3d/piezas';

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

  it.each([2, 3] as Etapa[])('etapa %i: cada Era, su piedra, y ninguna estorba en lo alto del muro', (etapa) => {
    const fabricas = [1, 2, 3, 4, 5].map((era) => {
      const c = avanzadaEnVista({ id: 'av-1', etapa, enRuinas: false }, { instante: 0, epoca: { era, grado: 3 } })!, p = new Piezas(), K = 4.55;
      montarFuerte(p, c);
      const dentro = (x: number, y: number, [, u, v, l, s, g]: (typeof c.fuerte & object)['piezas'][number], margen: number) =>
        Math.abs((x - u) * Math.cos(g) + (y - v) * Math.sin(g)) < l / 2 + margen && Math.abs((y - v) * Math.cos(g) - (x - u) * Math.sin(g)) < s / 2 + margen;
      const torres = c.fuerte!.piezas.filter(([t]) => t === 'torre'), altas = p.lista.filter((q) => q.forma === 'caja' && !q.inclina);
      for (const m of c.fuerte!.piezas.filter(([t]) => t === 'muro')) for (const b of [-5, -2.5, 0, 2.5, 5]) {
        const x = m[1] - (Math.sin(m[5]) * b) / K, y = m[2] + (Math.cos(m[5]) * b) / K;
        if (torres.some((t) => dentro(x, y, t, 0.5 / K))) continue;
        const pies = arribaDelFuerte({ centro: { x: 0, y: 0 }, giro: 0, etapa }, x * K, y * K)! / K;
        // lo que se alza entre los pies y la cabeza de quien está ahí (0,45 m: el escalón de una cuesta)
        const estorba = altas.find((q) => q.y < pies + 2 / K && q.y + q.alto > pies + 0.45 / K && dentro(x, y, ['', q.x, q.z, q.ancho, q.fondo, q.giro, 0, 0], 0));
        expect(estorba, `Era ${era}, (${x * K}, ${y * K})`).toBeUndefined();
      }
      return p.lista.find((q) => q.fabrica && q.fabrica !== 'losas')!.fabrica;
    });
    expect(new Set(fabricas).size).toBe(5);
  }, 30_000);

  it.each([2, 3] as Etapa[])('etapa %i: en la boca de sus puertas no asoma ninguna piedra, hasta casi 5 m sobre su piso', (etapa) => {
    const c = avanzadaEnVista({ id: 'av-1', etapa, enRuinas: false }, { instante: 0 })!, p = new Piezas(), K = 4.55;
    montarFuerte(p, c);
    for (const [, u, v, l, s, g] of c.fuerte!.piezas.filter(([t]) => t === 'torreon')) for (let a = -l / 2 + (PILAR + 0.3) / K; a < l / 2 - (PILAR + 0.3) / K; a += 0.05) for (let b = -s / 2 + 0.05; b < s / 2; b += 0.2) {
      const x = u + a * Math.cos(g) - b * Math.sin(g), y = v + a * Math.sin(g) + b * Math.cos(g);
      const piso = Math.max(...c.fuerte!.piezas.filter(([t, hu, hv]) => t === 'hoja' && Math.hypot(hu - u, hv - v) < l).map((h) => h[7]));
      const piedra = p.lista.find((q) => q.fabrica && q.y < piso + 4.9 / K && q.y + q.alto > piso + 0.2 / K && Math.abs((x - q.x) * Math.cos(q.giro) + (y - q.z) * Math.sin(q.giro)) < q.ancho / 2 && Math.abs((y - q.z) * Math.cos(q.giro) - (x - q.x) * Math.sin(q.giro)) < q.fondo / 2);
      expect(piedra, `(${x * K}, ${y * K})`).toBeUndefined();
    }
  });
});
