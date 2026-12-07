// El componente común de chips (src/ui/eleccion.ts) que sustituye a los desplegables: el input oculto con los atributos del select, la elegida
// marcada (o la primera que se puede) y el clic que pasa el valor y lanza `change`. Sin DOM: el clic, con objetos mínimos.
import { describe, expect, test, vi } from 'vitest';
import { elegirChip, htmlEleccion } from '../src/ui/eleccion';

const e = (t: string): string => t.replace(/"/g, '&quot;');
const OPS = [{ valor: 'a', etiqueta: 'Abierta' }, { valor: 'b', etiqueta: 'Cerrada', detalle: 'nadie entra' }];

describe('htmlEleccion', () => {
  test('el input oculto lleva los atributos del select y el valor elegido', () => {
    const html = htmlEleccion('data-arm-abierta id="x"', OPS, 'b', e);
    expect(html).toContain('<input type="hidden" data-arm-abierta id="x" value="b" />');
    expect(html).toMatch(/class="eleccion-op activo"[^>]*data-eleccion-valor="b"/);
    expect(html).toContain('<small>nadie entra</small>');
  });

  test('sin elegida válida, la primera que se puede', () => {
    const html = htmlEleccion('data-x', [{ valor: 'a', etiqueta: 'A', deshabilitada: true }, ...OPS.slice(1)], 'zz', e, 'fila');
    expect(html).toContain('value="b"');
    expect(html).toContain('eleccion eleccion-fila');
  });

  test('con null, ninguna marcada y el input vacío', () => {
    const html = htmlEleccion('data-x', OPS, null, e, 'fichas');
    expect(html).toContain('value=""');
    expect(html).not.toContain('activo');
  });
});

describe('elegirChip', () => {
  test('marca el chip, pone el valor y lanza change con burbuja', () => {
    const clases = () => ({ on: false, toggle(_c: string, v: boolean) { this.on = v; } });
    const a = { dataset: { eleccionValor: 'a' }, classList: clases(), setAttribute: vi.fn() };
    const b = { dataset: { eleccionValor: 'b' }, classList: clases(), setAttribute: vi.fn(), closest: () => grupo };
    const entrada = { value: 'a', dispatchEvent: vi.fn() };
    const grupo = { querySelector: () => entrada, querySelectorAll: () => [a, b] };
    vi.stubGlobal('Event', class { constructor(public type: string, public init: EventInit) {} });
    expect(elegirChip(b as unknown as HTMLElement)).toBe(entrada);
    expect(entrada.value).toBe('b');
    expect(b.classList.on).toBe(true);
    expect(a.classList.on).toBe(false);
    expect(entrada.dispatchEvent.mock.calls[0]![0]).toMatchObject({ type: 'change', init: { bubbles: true } });
  });
});
