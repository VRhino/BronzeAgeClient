// El rebaño de la aldea ganadera en el resumen (2026-12-17): vacas por cabeza, la raya del pie de cría y lo que pasa ahora.
import { describe, expect, test, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { htmlRebano } = await import('../src/ui/pueblos');

const vacuno = { topePorCorral: 40, pieDeCriaPorCorral: 20, crecimientoPorHora: 0.15, productos: { piel: 60, carne: 60, pielDeToro: 2 } };
const cuenta = (html: string, clase: string): number => html.split(`class="${clase}"`).length - 1;

describe('el rebaño de la aldea ganadera', () => {
  test('por debajo del pie: las que faltan a trazos y solo leche', () => {
    const h = htmlRebano(23.4, 'vacuno', vacuno, 2, false);
    expect([cuenta(h, 'viva'), cuenta(h, 'falta'), cuenta(h, 'libre')]).toEqual([23, 17, 40]);
    expect(h).toContain('Faltan 17 para el pie');
    expect(cuenta(h, 'rebano-raya')).toBe(2);
    expect(h).toContain('class="apagado"');
  });
  test('con el pie completo se sacrifica lo que nace; con el almacén lleno, no', () => {
    expect(htmlRebano(40, 'vacuno', vacuno, 2, false)).toContain('Se sacrifica lo que nace');
    expect(htmlRebano(40, 'vacuno', vacuno, 2, false)).not.toContain('class="apagado"');
    expect(htmlRebano(62, 'vacuno', vacuno, 2, true)).toContain('No se sacrifica');
  });
});
