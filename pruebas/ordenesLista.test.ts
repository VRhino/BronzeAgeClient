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
const { precioDeTotal } = await import('../src/ui/mercadoLogica');

beforeAll(async () => { for (const b of ['PRECIO_BASE', 'COMISION']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); }); });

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
  expect(f.c.ejecutar).toHaveBeenCalledWith('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'venta', recurso: 'trigo', cantidad: 100, precio: 1.5 });
  expect(f.ve()).not.toContain('data-sellar');
});

test('al sellarlo se avisa, aunque la ventana se repinte ya con el contrato puesto', async () => {
  const f = puestos();
  await f.toca('data-redactar', 'venta');
  await f.toca('data-que', 'trigo');
  vi.mocked(f.c.ejecutar).mockImplementation(async () => { f.c.proyeccion.ordenes = [...ordenes, orden('o-3', 'venta', 'trigo', 100, 0)] as never; htmlPuestos(f.c); return null; });
  await f.toca('data-sellar');
  expect(mostrar).toHaveBeenLastCalledWith('Contrato sellado: se vende trigo.');
});

test('con «que el mercado ponga el precio» va sin precio', async () => {
  const f = puestos();
  await f.toca('data-redactar', 'compra');
  await f.toca('data-que', 'trigo');
  await f.toca('data-de-mercado');
  await f.toca('data-sellar');
  expect(f.c.ejecutar).toHaveBeenCalledWith('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'compra', recurso: 'trigo', cantidad: 100 });
});

test('el precio de cada uno sale del total, hacia abajo para no pasar de él', () => {
  expect(precioDeTotal(500, 1673)).toBe(0.298864);
  expect(Math.ceil(3 * precioDeTotal(2, 3))).toBe(2); // 0,666666 × 3 no pasa de 2
});

test('en la plaza de otro, con tu carro a su puerta: cuánto pagas con la comisión, y se toma', async () => {
  const c = contextoDe({ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', edificios: [], almacen: undefined, casasCompradas: [], cargos: undefined }, {
    asentamientos: [], asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', nivel: 2, posicion: { x: 0, y: 0 }, mercadoActivo: true }], ordenes: [{ ...orden('o-9', 'venta', 'vino', 100, 0, 5), asentamientoId: 'as-9' }],
    ejercitos: [{ id: 'ej-1', liderId: 'h', participantes: [{ heroeId: 'h' }], posicionActual: { x: 0, y: 0 }, suministro: { oro: 108 } }], heroe: { ubicacion: { tipo: 'columna', ejercitoId: 'ej-1' } },
  } as never);
  const f = enUso(htmlMostrador, cablearMostrador, c);
  await f.toca('data-orden', 'o-9');
  expect(texto(f.ve())).toMatch(/108 Pagas .*20 Te llevas/); // 20 × 5 y su 8 %
  await f.toca('data-tomar');
  expect(c.ejecutar).toHaveBeenCalledWith('comerciarEnPlaza', { heroeId: 'h', asentamientoId: 'as-9', ordenId: 'o-9', cantidad: 20 });
  expect(mostrar).toHaveBeenLastCalledWith('Compras 20 de vino por 108 de oro, con la comisión.');
});
