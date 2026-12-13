// El componente único de tropa: su nombre lleva la clase de la rareza de su tier y el icono sale solo si se pide.
import { describe, expect, test, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  tropasReclutables: () => [{ id: 'arqueros', tier: 1 }, { id: 'inmortales', tier: 4 }],
  bloqueDeDatos: () => null,
}));
const { tropaConColor, cartaDeEscuadra } = await import('../src/ui/tropaConColor');

describe('tropaConColor', () => {
  test('el nombre lleva la clase de rareza de su tier', () => {
    expect(tropaConColor('arqueros', { nombre: 'Arqueros' })).toContain('tropa-nombre r-comun">Arqueros<');
    expect(tropaConColor('inmortales', { nombre: 'Inmortales' })).toContain('tropa-nombre r-epica">Inmortales<');
  });
  test('solo icono o icono y nombre, y el nombre se escapa', () => {
    expect(tropaConColor('arqueros', { lado: 20 })).not.toContain('tropa-nombre');
    const h = tropaConColor('arqueros', { lado: 20, nombre: '<b>' });
    expect(h).toContain('<svg');
    expect(h).toContain('&#60;b&#62;');
  });
  test('la prestada lleva la cinta en el cuadro, también en las cartas comunes; sin cuadro no hay cinta', () => {
    expect(tropaConColor('arqueros', { lado: 34, prestada: true })).toContain('tropa-cuadro r-comun prestada');
    expect(tropaConColor('arqueros', { lado: 34, prestada: true })).toContain('class="tropa-cinta"');
    expect(tropaConColor('arqueros', { lado: 34 })).not.toContain('tropa-cinta');
    expect(tropaConColor('arqueros', { nombre: 'Arqueros', prestada: true })).not.toContain('tropa-cinta');
    expect(cartaDeEscuadra({ tropaId: 'arqueros', nombre: 'Arqueros', prestada: { campamentoId: 'c-1' } }, '')).toContain('tropa-cinta');
    expect(cartaDeEscuadra({ tropaId: 'arqueros', nombre: 'Arqueros' }, '')).not.toContain('tropa-cinta');
  });
});
