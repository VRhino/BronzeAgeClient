// La comisión del mostrador a la vista (Víctor, 2026-12-22): con 100 de oro compró 462 de piedra a 0,2 en una plaza de otra Facción (el 8 % aparte) y el
// contrato decía «92 cobrado». Quien toma la orden ve lo que paga o cobra con la comisión; el dueño, las comisiones en su contrato. Sin DOM.
import { expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlMercadoDePlaza } = await import('../src/ui/mercadoDePlaza');
const { htmlOrdenes } = await import('../src/ui/panelMercado');
await new Promise<void>((listo) => { if (api.bloqueDeDatos('COMISION', listo)) listo(); });

const e = (s: string): string => s;
const orden = (tipo: 'venta' | 'compra', cumplida = 0) =>
  ({ id: `o-${tipo}`, asentamientoId: 'as-1', tipo, recurso: 'piedra', cantidad: 500, cantidadCumplida: cumplida, precioUnitario: 0.2, creadoEn: 0, expiraEn: 3_600_000, estado: 'activa', apartado: 500 });
const avistada = (faccionId: string) => ({ id: 'as-1', nombre: 'Eretria', faccionId, posicion: { x: 0, y: 0 }, nivel: 2, zona: [], mercadoActivo: true });
const mapa = (faccionId: string, tipo: 'venta' | 'compra') =>
  ({ heroeId: 'h', faccionId: 'f-1', instante: 0, ejercitos: [], asentamientos: [], asentamientosAvistados: [avistada(faccionId)], ordenes: [orden(tipo)] }) as never;

test('en una plaza de otra Facción, comprar 500 a 0,2 cuesta 108: el total en el botón y el sello del 8 %', () => {
  const html = htmlMercadoDePlaza(mapa('f-2', 'venta'), 'as-1', e);
  expect(html).toMatch(/Comprar<small[^>]*>🪙 108<\/small>/);
  expect(html).toContain('⚖️ +8 %');
});

test('vender a una orden de compra de tu Facción cobra con el 3 % de menos', () => {
  const html = htmlMercadoDePlaza(mapa('f-1', 'compra'), 'as-1', e);
  expect(html).toMatch(/Vender<small[^>]*>🪙 97<\/small>/);
  expect(html).toContain('⚖️ −3 %');
});

test('el contrato del dueño lleva las dos comisiones en fichas, la de su Facción y la de otra', () => {
  const a = { id: 'as-1', nombre: 'Eretria', posicion: { x: 0, y: 0 }, nivel: 2, casasCompradas: ['h'], cargos: {}, almacen: { oro: { cantidad: 100, capacidad: 2000 } } } as never;
  const html = htmlOrdenes({ heroeId: 'h', instante: 0, ordenes: [orden('venta', 462)] } as never, a, e);
  expect(html).toContain('<b>92</b> cobrado');
  expect(html).toContain('<i>🛡️ +3 %</i><i>🏳️ +8 %</i>');
});
