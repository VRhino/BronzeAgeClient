// Detalles 19-12, punto 4: la carta del Séquito enseña el renombre como barra «40 / 100 para Lanza». «Rango máximo» solo en el último rango, no cuando la ficha llega sin `renombreSiguienteRango`.
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  bloqueDeDatos: () => ({ plazos: [], renombre: { atacar: { bandidosPorNivel: 1 }, defensaGanada: 1, escoltaLlegada: 1, gradoMedalla: [1] },
    rangos: [{ id: 'a_sueldo', renombre: 0 }, { id: 'lanza', renombre: 100 }, { id: 'capitan', renombre: 300 }, { id: 'veterano', renombre: 700 }, { id: 'senor_de_la_guerra', renombre: 1500 }] }),
}));
import type { FichaMercenario } from '../src/tiposDominio';
import { htmlFichaMercenario } from '../src/ui/mercenarios';

const e = (s: string): string => s;
const ficha = (rango: number, rangoId: string, renombre: number, extra: object = {}): FichaMercenario => ({ rango, rangoId, renombre, medallas: [], premios: 0, ...extra }) as FichaMercenario;

describe('renombre en la carta del Séquito', () => {
  it('sin renombreSiguienteRango, el umbral sale del bloque de datos y no es «rango máximo»', () => {
    const html = htmlFichaMercenario(ficha(1, 'a_sueldo', 40), e, false, false);
    expect(html).toContain('Renombre 40 / 100 para Lanza');
    expect(html).not.toContain('rango máximo');
    expect(html).toContain('<div class="seq-barra"><i style="width:40.0%">');
  });
  it('con renombreSiguienteRango manda el de la ficha', () => {
    expect(htmlFichaMercenario(ficha(2, 'lanza', 150, { renombreSiguienteRango: 300 }), e, false, false)).toContain('Renombre 150 / 300 para Capitán');
  });
  it('en el último rango, «rango máximo» y sin barra', () => {
    const html = htmlFichaMercenario(ficha(5, 'senor_de_la_guerra', 2000), e, false, false);
    expect(html).toContain('Renombre 2000 · rango máximo');
    expect(html).not.toContain('seq-barra');
  });
});
