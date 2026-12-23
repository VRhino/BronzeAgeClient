// Lo que falta para subir de rango: en la carta del Séquito y en la hoguera, «Es el rango más alto» solo en el último, no cuando la ficha llega sin `renombreSiguienteRango`.
import { expect, test, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({
  bloqueDeDatos: () => ({ plazos: [], renombre: { atacar: { bandidosPorNivel: 1 }, defensaGanada: 1, escoltaLlegada: 1, gradoMedalla: [1] },
    rangos: [{ id: 'a_sueldo', renombre: 0 }, { id: 'lanza', renombre: 100 }, { id: 'capitan', renombre: 300 }, { id: 'veterano', renombre: 700 }, { id: 'senor_de_la_guerra', renombre: 1500 }] }),
}));
import type { FichaMercenario } from '../src/tiposDominio';
import { renombreDelSiguienteRango } from '../src/ui/mercenarios';

const siguiente = (rango: number, extra: Partial<FichaMercenario> = {}): number | undefined => renombreDelSiguienteRango({ rango, medallas: [], ...extra } as unknown as FichaMercenario);

test('el renombre que pide el siguiente rango: el de la ficha o, si no lo trae, el de las reglas; en el último, ninguno', () => {
  expect(siguiente(1)).toBe(100);
  expect(siguiente(2, { renombreSiguienteRango: 320 })).toBe(320);
  expect(siguiente(5)).toBeUndefined();
});
