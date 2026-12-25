// Los puestos del Mercado (0.271.106): cada orden en pie es un contrato colgado, al tocarlo se abre y se rompe; «Vender algo» y «Comprar algo» escriben uno nuevo, con su precio.
import { beforeAll, expect, test, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const mostrar = vi.hoisted(() => vi.fn());
vi.mock('../src/ui/avisos', () => ({ mostrar }));
const { bloqueDeDatos } = await import('../src/apiCliente');
const { cablearPuestos, htmlPuestos } = await import('../src/ui/mercadoPuestos');
const { cablearMostrador, htmlMostrador } = await import('../src/ui/mercadoMostrador');
const { precioDeTotal, tratoACambio } = await import('../src/ui/mercadoLogica');

const DIA = 86_400_000;
beforeAll(async () => { for (const b of ['PRECIO_BASE', 'COMISION', 'REPUTACION']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); }); });

const orden = (id: string, tipo: 'venta' | 'compra', recurso: string, cantidad: number, cumplida: number, precioUnitario = 1) =>
  ({ id, asentamientoId: 'as-1', tipo, recurso, cantidad, cantidadCumplida: cumplida, precioUnitario, creadoEn: 0, expiraEn: 3_600_000, estado: 'activa', apartado: cantidad - cumplida });
const a = { almacen: { oro: { cantidad: 1538, capacidad: 2000 }, queso: { cantidad: 10, capacidad: 2000 }, trigo: { cantidad: 300, capacidad: 2000 } }, espacioComercioUsado: 2600, espacioComercioTotal: 3000 };
const ordenes = [orden('o-1', 'venta', 'madera', 1000, 0), orden('o-2', 'venta', 'queso', 2000, 40)];
const puestos = (plaza: object = a) => { const c = contextoDe(plaza, { ordenes } as never); return { c, ...enUso(htmlPuestos, cablearPuestos, c) }; };

test('de inicio, los contratos colgados y ninguno abierto; tocar uno lo abre, y otra vez lo cierra', async () => {
  const f = puestos();
  expect(f.ve()).not.toMatch(/data-romper|data-sellar/);
  await f.toca('data-contrato', 'o-2');
  expect(texto(f.ve())).toContain('40 vendidas faltan 1960');
  expect(f.ve()).toContain('data-romper="o-2"');
  await f.toca('data-contrato', 'o-2');
  expect(f.ve()).not.toContain('data-romper');
});

test('sin ser Gobernador ni Tesorero el contrato se mira y no se rompe', async () => {
  const f = puestos({ ...a, cargos: { generalId: 'h' } });
  await f.toca('data-contrato', 'o-2');
  expect(f.ve()).not.toContain('data-romper');
  await f.toca('data-contrato', 'o-2');
});

test('vender: se ofrece lo que hay y no se vende ya, sale al precio normal y se manda el precio de cada uno', async () => {
  const f = puestos();
  await f.toca('data-redactar', 'venta');
  expect([...f.ve().matchAll(/data-que="(\w+)"/g)].map((m) => m[1])).toEqual(['trigo']);
  expect(f.ve()).toMatch(/data-sellar[^>]* disabled/);
  await f.toca('data-que', 'trigo');
  expect(texto(f.ve())).toMatch(/100 Trigo 150 en total/);
  expect(texto(f.ve())).toContain('Su precio normal');
  await f.toca('data-sellar');
  expect(f.c.ejecutar).toHaveBeenCalledWith('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'venta', recurso: 'trigo', cantidad: 100, precio: 1.5, aCambio: false, duracionMs: 3 * DIA });
  expect(f.ve()).not.toContain('data-sellar');
});

test('al sellarlo se avisa, aunque la ventana se repinte ya con el contrato puesto', async () => {
  const f = puestos();
  await f.toca('data-redactar', 'venta');
  await f.toca('data-que', 'trigo');
  vi.mocked(f.c.ejecutar).mockImplementation(async () => { f.c.proyeccion.ordenes = [...ordenes, orden('o-3', 'venta', 'trigo', 100, 0)] as never; htmlPuestos(f.c); return null; });
  await f.toca('data-sellar');
  expect(mostrar).toHaveBeenLastCalledWith('Contrato sellado por 3 días: se vende trigo.');
});

test('con «que el mercado ponga el precio» va sin precio', async () => {
  const f = puestos();
  await f.toca('data-redactar', 'compra');
  await f.toca('data-que', 'trigo');
  await f.toca('data-de-mercado');
  await f.toca('data-sellar');
  expect(f.c.ejecutar).toHaveBeenCalledWith('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'compra', recurso: 'trigo', cantidad: 100, aCambio: false, duracionMs: 3 * DIA });
});

test('comprar a cambio, por siete días: dice lo que se dará de lo que se vende y no pide oro', async () => {
  const f = puestos({ ...a, almacen: { ...a.almacen, oro: { cantidad: 0, capacidad: 2000 } } });
  await f.toca('data-redactar', 'compra');
  await f.toca('data-que', 'trigo');
  expect(texto(f.ve())).toContain('Falta 150 de oro');
  await f.toca('data-paga', 'cambio');
  await f.toca('data-dura', '7');
  expect(texto(f.ve())).toMatch(/100 Trigo 138 o 138 de lo que vendéis/); // 150 de valor y su 8 %, a 1 cada madera o queso
  expect(f.ve()).not.toContain('data-de-mercado');
  await f.toca('data-sellar');
  expect(f.c.ejecutar).toHaveBeenCalledWith('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'compra', recurso: 'trigo', cantidad: 100, precio: 1.5, aCambio: true, duracionMs: 7 * DIA });
});

test('sin nada a la venta no se puede comprar a cambio', async () => {
  const f = puestos();
  f.c.proyeccion.ordenes = [];
  await f.toca('data-redactar', 'compra');
  await f.toca('data-que', 'trigo');
  await f.toca('data-paga', 'cambio');
  expect(texto(f.ve())).toContain('Pon antes algo a la venta');
  expect(f.ve()).toMatch(/data-sellar[^>]* disabled/);
});

test('el precio de cada uno sale del total, hacia abajo para no pasar de él', () => {
  expect(precioDeTotal(500, 1673)).toBe(0.298864);
  expect(Math.ceil(3 * precioDeTotal(2, 3))).toBe(2); // 0,666666 × 3 no pasa de 2
});

const enArgos = (ordenesDeArgos: ReturnType<typeof orden>[], suministro: Record<string, number>) => {
  const c = contextoDe({ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', edificios: [], almacen: undefined, casasCompradas: [], cargos: undefined }, {
    asentamientos: [], asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', nivel: 2, posicion: { x: 0, y: 0 }, mercadoActivo: true }], ordenes: ordenesDeArgos.map((o) => ({ ...o, asentamientoId: 'as-9' })),
    ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual: { x: 0, y: 0 }, suministro }], heroe: { ubicacion: { tipo: 'columna', ejercitoId: 'ej-1' } },
  } as never);
  return { c, ...enUso(htmlMostrador, cablearMostrador, c) };
};
const vino = orden('o-9', 'venta', 'vino', 100, 0, 5), quierenCobre = orden('o-8', 'compra', 'cobre', 100, 0, 5), venden = orden('o-7', 'venta', 'madera', 500, 0, 2);

test('en la plaza de otro, con tu carro a su puerta: cuánto pagas con la comisión, y se toma', async () => {
  const { c, ...f } = enArgos([vino], { oro: 108 });
  await f.toca('data-orden', 'o-9');
  expect(texto(f.ve())).toMatch(/108 Pagas .*20 Te llevas/); // 20 × 5 y su 8 %
  await f.toca('data-tomar');
  expect(c.ejecutar).toHaveBeenCalledWith('comerciarEnPlaza', { heroeId: 'h', asentamientoId: 'as-9', ordenId: 'o-9', cantidad: 20 });
  expect(mostrar).toHaveBeenLastCalledWith('Compras 20 de vino por 108 de oro, con la comisión.');
});

test('sin oro, se paga con lo que la plaza quiere: 40 de cobre a 5 son 92 de madera a 2, y es el primer trato del día', async () => {
  const { c, ...f } = enArgos([venden, quierenCobre], { cobre: 40 });
  await f.toca('data-orden', 'o-7');
  expect(texto(f.ve())).toMatch(/40 Das 92 Te llevas/);
  expect(texto(f.ve())).toContain('Cobre por valor de 200 de oro. 16 son la comisión de Argos.');
  expect(texto(f.ve())).toContain('+3 de reputación');
  await f.toca('data-tomar');
  expect(c.ejecutar).toHaveBeenCalledWith('comerciarACambio', { heroeId: 'h', asentamientoId: 'as-9', cantidad: 92, ordenVentaId: 'o-7', ordenCompraId: 'o-8' });
  expect(mostrar).toHaveBeenLastCalledWith('Trato cerrado: 92 de madera por 40 de cobre.');
});

test('con oro en el carro se elige: con oro o con lo que quieren', async () => {
  const f = enArgos([venden, quierenCobre], { oro: 200, cobre: 40 });
  await f.toca('data-orden', 'o-7');
  expect(texto(f.ve())).toMatch(/Pagas .* Te llevas/);
  await f.toca('data-con', 'o-8');
  expect(texto(f.ve())).toMatch(/40 Das 92 Te llevas/);
});

test('lo que solo quieren a cambio no se vende por oro: se elige qué te llevas', async () => {
  const f = enArgos([venden, { ...quierenCobre, aCambio: true } as never], { cobre: 40 });
  await f.toca('data-orden', 'o-8');
  expect(texto(f.ve())).toContain('Elige qué te llevas a cambio');
  expect(f.ve()).not.toContain('data-tomar');
  await f.toca('data-por', 'o-7');
  expect(texto(f.ve())).toMatch(/40 Das 92 Te llevas/);
});

test('el trato a cambio hace las cuentas del motor', () => {
  const con = (carro: { lleva: number; oro: number; sitio: number }, tasa: number) => tratoACambio(venden as never, quierenCobre as never, carro, tasa);
  const justo = con({ lleva: 40, oro: 0, sitio: 1000 }, 0.08);
  expect([justo.cuanto, justo.cuenta(92)]).toEqual([92, { das: 40, oro: 0 }]);
  const conOro = con({ lleva: 20, oro: 500, sitio: 1000 }, 0.08); // 20 de cobre cubren 46; los otros 46 × 2 × 1,08 = 99,36
  expect([conOro.sinOro, conOro.cuenta(92)]).toEqual([46, { das: 20, oro: 100 }]);
  expect(con({ lleva: 10, oro: 0, sitio: 1000 }, 0.03).cuanto).toBe(24); // 10 × 5 × 0,97 = 48,5
  const cabe = con({ lleva: 40, oro: 0, sitio: 30 }, 0.03);
  expect(cabe.cuanto - cabe.cuenta(cabe.cuanto).das).toBeLessThanOrEqual(30);
});
