// Las cuentas de los últimos siete días de una ruta: qué días cuentan, qué suman y cómo se dicen.
import { describe, expect, test, vi } from 'vitest';
import type { Caravana, Encargo } from '../src/tiposDominio';
import { texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { cuentaDe, htmlCifras, htmlCuenta, MIDE, robadoPorSitio } = await import('../src/ui/cuentaDeRutas');

const DIA = 86_400_000, VIERNES = Date.UTC(2026, 11, 25, 9), HOY = Math.floor(VIERNES / DIA);
const ruta = (encargo: Partial<Encargo>): Caravana => ({ id: 'c', encargo } as Caravana);
const dia = (atras: number, entregado: Record<string, number>, oro: [number, number] = [0, 0], vueltas = 1) => ({ dia: HOY - atras, vueltas, entregado, cobrado: oro[0], pagado: oro[1] });
const robo = (atras: number, madera: number) => ({ en: VIERNES - atras * DIA, punto: { x: 12.5, y: 30 }, carga: { madera } });

describe('las cuentas de una ruta', () => {
  const c = cuentaDe(ruta({ dias: [dia(7, { madera: 900 }), dia(6, { madera: 100 }), dia(1, { madera: 1000, trigo: 200 }, [80, 30], 2), dia(0, { madera: 400 }, [0, 10], 0)], robos: [robo(7, 5000), robo(3, 40), robo(1, 60)] }), VIERNES);

  test('solo cuentan hoy y los seis días de antes', () => {
    expect(c.dias).toEqual([{ madera: 100 }, {}, {}, {}, {}, { madera: 1000, trigo: 200 }, { madera: 400 }]);
    expect(c.entregado).toEqual({ madera: 1500, trigo: 200 });
    expect([c.vueltas, c.cobrado, c.pagado, c.robos.length, c.robado]).toEqual([3, 80, 40, 2, { madera: 100 }]);
    expect([MIDE.entregado(c), MIDE.oro(c), MIDE.robado(c)]).toEqual([1700, 40, 100]);
  });

  test('la ficha dice qué entregó, el oro, y cuándo y dónde le robaron', () => {
    const html = htmlCuenta(c, VIERNES), dice = texto(html);
    expect(dice).toContain('1500 de madera, 200 de trigo');
    expect(dice).toContain('Entregado en 3 vueltas.');
    expect(dice).toContain('+40 de oro');
    expect(dice).toContain('100 de madera, robado');
    expect(dice).toContain('2 robos, el último ayer.');
    expect(html).toContain('data-mg-ver="12.5,30"');
    expect([...html.matchAll(/<small>([^<]*)<\/small>/g)].map((x) => x[1])).toEqual(['S', 'D', 'L', 'M', 'X', 'J', 'Hoy']);
    expect(html).toContain('title="Ayer: 1200 entregadas y 60 robadas"');
  });

  test('en el mapa, los robos del mismo sitio van en una sola calavera', () => {
    const otro = { ...robo(2, 7), punto: { x: 1, y: 2 } };
    expect(robadoPorSitio([robo(3, 40), otro, robo(1, 60)])).toEqual([{ punto: { x: 12.5, y: 30 }, n: 100 }, { punto: { x: 1, y: 2 }, n: 7 }]);
  });

  test('si gasta más de lo que cobra, el oro va en rojo; sin nada, lo dice', () => {
    expect(htmlCifras(cuentaDe(ruta({ dias: [dia(0, { cobre: 5 }, [10, 25])] }), VIERNES))).toMatch(/class="mal">.*−15/);
    const nueva = cuentaDe(ruta({}), VIERNES);
    expect(texto(htmlCuenta(nueva, VIERNES))).toContain('Aún no ha entregado nada.');
    expect(texto(htmlCifras(nueva)).trim()).toBe('0');
  });
});
