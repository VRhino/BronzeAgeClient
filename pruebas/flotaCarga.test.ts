// La carga de una caravana parada en la plaza y mandarla a otra ciudad: cuánto cabe a cada lado, qué se ofrece y qué se manda.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
vi.mock('../src/ui/avisos', async (original) => ({ ...await original<object>(), mostrar: vi.fn() }));
const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/mercadoFlota');
const { mirando } = await import('../src/ui/mercadoComun');
const { mostrar } = await import('../src/ui/avisos');

beforeAll(async () => { await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); }); });

const almacen = { trigo: { cantidad: 100, capacidad: 1000 }, madera: { cantidad: 995, capacidad: 1000 } };
const abrir = async (extra: object = {}) => {
  mirando.caravana = null;
  const x = { id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: { x: 0, y: 0 }, carros: [{ tipoCarro: 'basico', animal: 'buey' }], contenido: { madera: 40, cobre: 30 }, ...extra };
  const c = contextoDe({ almacen, edificios: [{ id: 'm', tipo: 'mercado', estado: 'activo', nivelInterno: 1 }] } as never, {
    caravanas: [x], asentamientosConocidos: [{ asentamientoId: 'pilos', nombre: 'Pilos', faccionId: 'f', posicion: { x: 40, y: 30 } }, { asentamientoId: 'argos', nombre: 'Argos', faccionId: 'f-2', posicion: { x: 0, y: 60 } }],
  } as never);
  const f = { c, ...enUso(htmlCaravanas, cablearCaravanas, c), mapa: () => htmlCaravanas(c).mapa! };
  await f.toca('data-caravana', 'car-1');
  return f;
};
const mover = (recurso: string, cantidad: number, sentido: string) => ['moverCargaCaravanaAparcada', { heroeId: 'h', asentamientoId: 'as-1', caravanaId: 'car-1', recurso, cantidad, sentido }];

describe('la carga', () => {
  it('en casa se descarga, hasta lo que cabe en el almacén, y no se carga', async () => {
    const f = await abrir();
    expect(f.ve()).not.toContain('data-subir');
    await f.toca('data-bajar', 'madera');
    expect(texto(f.ve())).toContain('Lleva 40. En el almacén caben 5.');
    await f.toca('data-mover');
    expect(vi.mocked(f.c.ejecutar).mock.calls).toEqual([mover('madera', 5, 'descargar')]);
  });
  it('en marcha no se toca', async () => expect((await abrir({ estado: 'en_transito' })).ve()).not.toMatch(/data-(bajar|subir|enviar)/));
  it('la de otra ciudad tuya, aparcada aquí, también se carga, y se la manda a su casa', async () => {
    const f = await abrir({ origenAsentamientoId: 'pilos', estado: 'aparcada' });
    await f.toca('data-subir', 'trigo');
    await f.toca('data-mover');
    expect(vi.mocked(f.c.ejecutar).mock.calls).toEqual([mover('trigo', 100, 'cargar')]);
    await f.toca('data-a-su-casa');
    expect(f.c.ejecutar).toHaveBeenLastCalledWith('enviarCaravanaAlOrigen', { heroeId: 'h', asentamientoId: 'as-1', caravanaId: 'car-1' });
  });
});

describe('mandarla a otra ciudad', () => {
  it('se elige en el mapa, solo de tu Facción, y sale con lo que le pongas', async () => {
    const f = await abrir({ contenido: {} });
    await f.toca('data-enviar');
    expect(f.ve()).toMatch(/data-salir[^>]* disabled/);
    f.mapa().tocar('argos');
    expect(mostrar).toHaveBeenLastCalledWith(expect.stringContaining('Solo a ciudades de tu Facción'), true);
    f.mapa().tocar('pilos');
    await f.toca('data-envio-poner', 'trigo');
    await f.toca('data-envio-poner', 'madera');
    await f.toca('data-envio-quitar');
    await f.toca('data-salir');
    expect(f.c.ejecutar).toHaveBeenCalledWith('prepararCaravana', { caravanaId: 'car-1', heroeId: 'h', destinoAsentamientoId: 'pilos', carga: { trigo: 100 } });
  });
});
