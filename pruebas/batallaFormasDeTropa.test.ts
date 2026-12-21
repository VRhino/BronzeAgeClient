import { describe, expect, test } from 'vitest';
import { formaDe, formacionVista, formacionesDe } from '../src/batalla/formasDeTropa';
import { sitios } from '../src/batalla/soldados';

describe('las formaciones propias de las tropas iniciales', () => {
  test('cada tropa solo toma las suyas; las demás tropas, todas las del servidor', () => {
    const todas = ['reposo', 'linea', 'columna', 'dispersa'];
    expect(formacionesDe('mineros', todas)).toEqual(['reposo']);
    expect(formacionesDe('granjeros', todas)).toEqual(['reposo']);
    expect(formacionesDe('milicia_lanceros', todas)).toEqual(['reposo', 'linea']);
    expect(formacionesDe('honderos', todas)).toEqual(['reposo', 'linea', 'dispersa']);
    expect(formacionesDe('espadachines_cobre', todas)).toEqual(todas);
  });

  test('la línea de la milicia: dos filas, la de detrás medio paso corrida', () => {
    const s = sitios('linea', 25, 13, 9, 3.6, 'm', formaDe('milicia_lanceros', 'linea'));
    expect(new Set(s.map((x) => x.fila))).toEqual(new Set([0, 1]));
    expect(s.filter((x) => x.fila === 0)).toHaveLength(13);
    const delante = s.filter((x) => x.fila === 0).map((x) => x.lado).sort((a, b) => a - b);
    const detras = s.filter((x) => x.fila === 1).map((x) => x.lado).sort((a, b) => a - b);
    // cada uno de detrás cae entre dos de delante (con su poco desorden)
    for (const l of detras) expect(delante.some((d, i) => i > 0 && delante[i - 1]! < l && l < d)).toBe(true);
  });

  test('en una formación que no es suya, la tropa forma como en su reposo', () => {
    expect(formaDe('mineros', 'linea')).toBe(formaDe('mineros', 'reposo'));
    expect(formaDe('espadachines_cobre', 'linea')).toBeNull();
    // y así se ve en su carta: «En reposo», no la línea del ticket
    expect(formacionVista('mineros', 'linea')).toBe('reposo');
    expect(formacionVista('milicia_lanceros', 'linea')).toBe('linea');
    expect(formacionVista('espadachines_cobre', 'linea')).toBe('linea');
  });
});
