// Órdenes de mercado y carros libres (diseño comercio y caravanas, 2026-12-11, §1-§3): qué recursos se ofrecen, cuánto aparta una orden y si cabe, y qué
// se le puede hacer a una caravana. Más la proyección de lo nuevo del contrato.
import { describe, expect, it } from 'vitest';
import { accionesDeCarros, apartadoDeOrden, casillaDeOrden, motivoOrden, recursosParaOrden } from '../src/ui/mercadoLogica';
import { explicarError } from '../src/ui/erroresServidor';
import { traducirOrden } from '../src/motor/ordenes';
import type { Asentamiento, Caravana, OrdenMercado } from '../src/tiposDominio';

const orden = (o: Partial<OrdenMercado>): OrdenMercado => ({ id: 'o1', asentamientoId: 'as-1', tipo: 'venta', recurso: 'madera', cantidad: 10, cantidadCumplida: 0, precioUnitario: 2, creadoEn: 0, expiraEn: 1, estado: 'activa', ...o });
const plaza = (extra: Partial<Asentamiento> = {}): Asentamiento => ({ almacen: { madera: { cantidad: 100 }, oro: { cantidad: 50 } }, espacioComercioUsado: 0, espacioComercioTotal: 1000, ...extra } as unknown as Asentamiento);
const caravana = (extra: Partial<Caravana> = {}): Caravana => ({ id: 'car-1', tipo: 'comercial', estado: 'disponible', carros: [{ tipoCarro: 'basico', animal: 'buey' }], contenido: {}, ...extra } as unknown as Caravana);

describe('recursosParaOrden: una por recurso y sentido', () => {
  const ordenes = [orden({ recurso: 'madera', tipo: 'venta' }), orden({ id: 'o2', recurso: 'piedra', tipo: 'compra' }), orden({ id: 'o3', recurso: 'trigo', estado: 'cancelada' }), orden({ id: 'o4', recurso: 'cuero', asentamientoId: 'as-2' })];
  const todos = ['madera', 'piedra', 'trigo', 'cuero'];
  it('quita el que ya tiene orden activa de ese sentido en esta plaza', () => {
    expect(recursosParaOrden(todos, ordenes, 'as-1', 'venta')).toEqual(['piedra', 'trigo', 'cuero']);
    expect(recursosParaOrden(todos, ordenes, 'as-1', 'compra')).toEqual(['madera', 'trigo', 'cuero']);
  });
});

describe('apartadoDeOrden y motivoOrden', () => {
  it('una venta aparta la cantidad; una compra, el oro que cuesta', () => {
    expect(apartadoDeOrden('venta', 10, 3)).toBe(10);
    expect(apartadoDeOrden('compra', 10, 3)).toBe(30);
    expect(apartadoDeOrden('compra', 10)).toBeNull();
  });
  it('cabe: nada que avisar', () => {
    expect(motivoOrden(plaza(), 'venta', 'madera', 100)).toBeNull();
    expect(motivoOrden(plaza(), 'compra', 'madera', 10, 5)).toBeNull();
  });
  it('sin existencias o sin oro', () => {
    expect(motivoOrden(plaza(), 'venta', 'madera', 101)).toBe('No tienes tanto');
    expect(motivoOrden(plaza(), 'compra', 'madera', 10, 6)).toBe('Falta 10 de oro');
  });
  it('sin espacio de comercio, contando lo ya usado', () => {
    expect(motivoOrden(plaza({ espacioComercioUsado: 950 }), 'venta', 'madera', 60)).toBe('En el puesto solo caben 50');
    expect(motivoOrden(plaza({ espacioComercioTotal: 10 }), 'compra', 'madera', 10, 5)).toBe('En el puesto solo cabe oro por 10');
  });
  it('dos espacios espejo: las ventas no quitan sitio a las compras ni al revés', () => {
    expect(motivoOrden(plaza({ espacioComercioUsado: 1000 }), 'compra', 'madera', 10, 5)).toBeNull();
    expect(motivoOrden(plaza({ espacioComercioOroUsado: 1000 }), 'venta', 'madera', 60)).toBeNull();
    expect(motivoOrden(plaza({ espacioComercioOroUsado: 990 }), 'compra', 'madera', 10, 5)).toBe('En el puesto solo cabe oro por 10');
  });
  it('sin precio en una compra no se puede saber: lo decide el servidor', () => {
    expect(motivoOrden(plaza(), 'compra', 'madera', 5000)).toBeNull();
  });
});

describe('accionesDeCarros: qué se ofrece según la caravana', () => {
  const taller = (extra: Partial<Caravana> = {}) => caravana({ estado: 'en_taller', ...extra });
  it('en el taller con carros y sin carga: quitar y descartar', () => expect(accionesDeCarros(taller(), true, true, true)).toEqual({ quitar: true, descartar: true }));
  it('en el taller sin carros: solo descartar', () => expect(accionesDeCarros(taller({ carros: [] }), true, true, true)).toEqual({ quitar: false, descartar: true }));
  it('con carga, nada', () => expect(accionesDeCarros(taller({ contenido: { madera: 5 } }), true, true, true)).toEqual({ quitar: false, descartar: false }));
  it('disponible o de viaje, sin Mercado, sin residir, fuera de la plaza o no comercial: nada', () => {
    const nada = { quitar: false, descartar: false };
    expect(accionesDeCarros(caravana(), true, true, true)).toEqual(nada);
    expect(accionesDeCarros(caravana({ estado: 'en_transito' }), true, true, true)).toEqual(nada);
    expect(accionesDeCarros(taller(), true, true, false)).toEqual(nada);
    expect(accionesDeCarros(taller(), false, true, true)).toEqual(nada);
    expect(accionesDeCarros(taller(), true, false, true)).toEqual(nada);
    expect(accionesDeCarros(taller({ tipo: 'acarreo' }), true, true, true)).toEqual(nada);
  });
});

describe('órdenes nuevas y textos', () => {
  it('las órdenes del contrato se traducen', () => {
    expect(traducirOrden('cancelarOrdenMercado', { ordenId: 'ord-3' })).toMatchObject({ case: 'cancelarOrdenMercado', value: { ordenId: 'ord-3' } });
    expect(traducirOrden('quitarCarroCaravana', { caravanaId: 'car-2', carroIndice: 1 })).toMatchObject({ value: { caravanaId: 'car-2', carroIndice: 1n } });
    expect(traducirOrden('asignarCarroLibre', { caravanaId: 'car-2', carroIndice: 0 })).toMatchObject({ value: { carroIndice: 0n } });
    expect(traducirOrden('destruirCarroLibre', { asentamientoId: 'as-1', carroIndice: 2 })).toMatchObject({ value: { asentamientoId: 'as-1', carroIndice: 2n } });
    expect(traducirOrden('disolverCaravana', { caravanaId: 'car-2' })).toMatchObject({ value: { caravanaId: 'car-2' } });
  });
  it('los rechazos nuevos tienen texto', () => {
    for (const c of ['orden.repetida', 'orden.recurso_oro', 'orden.precio_no_positivo', 'orden.sin_oro', 'orden.sin_espacio', 'caravana.carro_libre_inexistente', 'caravana.con_carga', 'caravana.no_en_taller', 'caravana.sin_carro_con_animal']) {
      expect(explicarError(c)).not.toBe(c);
    }
  });
});

describe('casillaDeOrden: qué recursos ofrece la boleta (Víctor, 2026-12-11)', () => {
  const a = { id: 'as-1', almacen: { madera: { cantidad: 100, capacidad: 2000 }, cobre: { cantidad: 0, capacidad: 2000 }, queso: { cantidad: 2000, capacidad: 2000 } } } as unknown as Asentamiento;
  const ventaMadera = [{ asentamientoId: 'as-1', estado: 'activa', tipo: 'venta', recurso: 'madera' }] as unknown as OrdenMercado[];
  it('al vender, solo lo que hay y sin orden de venta', () => {
    expect(['madera', 'cobre', 'queso', 'estano'].map((r) => casillaDeOrden(a, r, [], 'venta'))).toEqual(['libre', 'oculta', 'libre', 'oculta']);
    expect(casillaDeOrden(a, 'madera', ventaMadera, 'venta')).toBe('oculta');
  });
  it('al comprar, apagado lo que ya llena su almacén; lo vacío sí se ofrece', () => {
    expect(['madera', 'cobre', 'queso', 'estano'].map((r) => casillaDeOrden(a, r, ventaMadera, 'compra'))).toEqual(['libre', 'libre', 'apagada', 'libre']);
  });
});
