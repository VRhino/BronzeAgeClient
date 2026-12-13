import { describe, expect, it } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { Resultado, ResultadoOrdenSchema } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { enviarOrden, plantillas } from '../src/ui/panelAdmin';

describe('panel de administración (F4)', () => {
  it('manda la orden con los parámetros del JSON y escribe lo que contesta el motor', async () => {
    const mandadas: unknown[] = [];
    const responde = (r: Parameters<typeof create<typeof ResultadoOrdenSchema>>[1]) => ({
      ordenar: async (cuerpo: unknown) => { mandadas.push(cuerpo); return create(ResultadoOrdenSchema, r); },
    });
    const texto = JSON.stringify(plantillas({ heroe: 'heroe-7' }).dar_escuadra);

    expect(await enviarOrden(responde({ resultado: Resultado.ORDEN_ACEPTADA, creadas: [{ id: 'esc-3' }] }), 'dar_escuadra', texto)).toBe('Aceptada\nCreadas: esc-3');
    expect(mandadas[0]).toEqual({ case: 'administracion', value: { codigo: 'dar_escuadra', parametros: { heroe_id: 'heroe-7', tropa_id: 'milicia_lanceros', cantidad: 25 } } });
    expect(await enviarOrden(responde({ resultado: Resultado.ORDEN_RECHAZADA, rechazo: { codigo: 'orden.forma_invalida', mensaje: 'falta cantidad' } }), 'dar_escuadra', '{}'))
      .toBe('Rechazada: orden.forma_invalida falta cantidad');
    expect(await enviarOrden(responde({ resultado: Resultado.ORDEN_SIN_CAMBIOS }), 'fijar_controlador', '{}')).toBe('Sin cambios');

    expect(await enviarOrden(responde({}), 'dar_escuadra', '{ heroe_id: 1 }')).toMatch(/^JSON no válido/);
    expect(await enviarOrden(responde({}), 'dar_escuadra', '[1]')).toBe('Los parámetros van entre { }');
    expect(mandadas).toHaveLength(3);
  });
});
