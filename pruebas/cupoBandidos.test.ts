import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ rendimientosBandidos: () => ({ ventanaHoras: 24, completas: 8 }) }));
import { cupoDeBandidos, htmlCupoBandidos } from '../src/ui/cupoBandidos';

const H = 3_600_000;
const r = { ventanaHoras: 24, completas: 8 };

describe('cupo diario de botín de bandidos', () => {
  it('solo cuenta las de las últimas 24 h y dice cuándo se libera la más vieja', () => {
    const ahora = 100 * H;
    expect(cupoDeBandidos([ahora - 30 * H, ahora - 20 * H, ahora - 1 * H], ahora, r)).toEqual({ usadas: 2, completas: 8, liberaEnMin: 4 * 60 });
  });
  it('con más de las completas en la ventana, el botín vuelve cuando bajan de 8 (cuentan también las de solo monedas)', () => {
    const ahora = 100 * H;
    const diez = Array.from({ length: 10 }, (_, i) => ahora - (20 - i) * H); // hace 20 h, 19 h, … 11 h
    expect(cupoDeBandidos(diez, ahora, r)).toEqual({ usadas: 8, completas: 8, liberaEnMin: 6 * 60 }); // la 3.ª más vieja (hace 18 h)
  });
  it('sin ninguna, nada que liberar; el anillo con plaza dice que no gasta cupo', () => {
    expect(cupoDeBandidos([], 0, r).liberaEnMin).toBeNull();
    expect(htmlCupoBandidos([], 0, true)).toContain('no gasta tu cupo');
  });
});
