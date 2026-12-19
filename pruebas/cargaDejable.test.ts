// El carro de ida y vuelta al salir (detalles 19-12, punto 8): dos lados con flechas; lo que ya lleva puede bajar a la plaza al momento (`dejable`).
// Sin DOM en las pruebas: aquí lo que pinta el HTML; las flechas se comprobaron en el navegador.
import { describe, expect, it } from 'vitest';
import { htmlCargaDeSalida } from '../src/ui/cargaDeSalida';

const e = (s: string): string => s;
describe('carga de salida: lo que ya lleva', () => {
  it('lo que ya lleva sale como fila, con su cantidad en el carro y lo que hay en el almacén', () => {
    const html = htmlCargaDeSalida({ trigo: 5 }, 'la plaza', e, { madera: 60 }, {}, 500, 'Carga', true);
    expect(html).toContain('data-carga-fila="madera" data-hay="0" data-ya="60"');
    expect(html).toContain('data-carga-fila="trigo" data-hay="5" data-ya="0"');
  });
  it('dejable lo marca el bloque; sin él, lo que ya lleva no se puede devolver', () => {
    expect(htmlCargaDeSalida({ trigo: 5 }, 'la plaza', e, { madera: 60 }, {}, 500, 'Carga', true)).toContain('data-carga-dejable="1"');
    expect(htmlCargaDeSalida({ trigo: 5 }, 'la plaza', e, { madera: 60 })).toContain('data-carga-dejable="0"');
  });
  it('lo ya elegido y lo que ya lleva cuentan en el total y en lo que cabe', () => {
    const html = htmlCargaDeSalida({ trigo: 300 }, 'la plaza', e, { madera: 60 }, { trigo: 100 });
    expect(html).toContain('160 / 500');
    expect(html).toContain('data-carga-libre>340<');
    expect(html).toContain('value="100" data-carga="trigo"');
  });
});
