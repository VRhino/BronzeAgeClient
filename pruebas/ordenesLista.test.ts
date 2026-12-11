// La pestaña Órdenes (Víctor, 2026-12-11): de inicio, la lista de órdenes en pie con el «＋» delante; el «＋» abre la boleta y una ficha su
// detalle en el hueco de al lado. Sin DOM: sobre el HTML, y el clic con un botón de mentira.
import { expect, test, vi } from 'vitest';
import { writeFileSync } from 'node:fs';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
const { cablearOrdenes, htmlOrdenes } = await import('../src/ui/panelMercado');

const e = (s: string): string => s;
const orden = (id: string, tipo: 'venta' | 'compra', recurso: string, cantidad: number, cumplida: number) =>
  ({ id, asentamientoId: 'as-1', tipo, recurso, cantidad, cantidadCumplida: cumplida, precioUnitario: 1, creadoEn: 0, expiraEn: 3_600_000, estado: 'activa', apartado: cantidad - cumplida });
const a = { id: 'as-1', nombre: 'Eretria', posicion: { x: 0, y: 0 }, nivel: 2, heroesFundadoresIds: ['h'], cargos: { gobernadorId: 'h' }, almacen: { oro: { cantidad: 1538, capacidad: 2000 }, queso: { cantidad: 10, capacidad: 2000 } }, espacioComercioUsado: 2600, espacioComercioTotal: 3000 } as never;
const p = { heroeId: 'h', instante: 0, ordenes: [orden('o-1', 'venta', 'madera', 1000, 0), orden('o-2', 'venta', 'queso', 2000, 40)] } as never;

/** Pulsa el botón `data-orden-ver="ver"` como lo haría el clic (sin DOM). */
function pulsar(ver: string): void {
  const boton = { dataset: { ordenVer: ver }, addEventListener: (_: string, f: () => void) => f() };
  const raiz = { querySelector: () => null, querySelectorAll: (sel: string) => (sel === '[data-orden-ver]' ? [boton] : []) };
  cablearOrdenes(raiz as never, a, vi.fn());
}

test('de inicio, solo la lista: el «＋» delante de las fichas y ni la boleta ni el detalle a la vista', () => {
  const html = htmlOrdenes(p, a, e);
  expect(html.indexOf('data-orden-ver="crear"')).toBeLessThan(html.indexOf('data-orden-ver="o-1"'));
  expect(html).toContain('<div data-orden-panel="crear" hidden>');
  expect(html).toMatch(/data-orden-panel="o-2" hidden/);
});

test('el «＋» abre la boleta; una ficha, su detalle con «Borrar»; pulsarla otra vez lo cierra', () => {
  pulsar('crear');
  expect(htmlOrdenes(p, a, e)).toContain('<div data-orden-panel="crear">');
  pulsar('o-2');
  const html = htmlOrdenes(p, a, e);
  if (process.env.CAPTURA) writeFileSync(process.env.CAPTURA, html);
  expect(html).toContain('<div data-orden-panel="crear" hidden>');
  const detalle = html.slice(html.indexOf('data-orden-panel="o-2"'));
  expect(detalle.slice(0, 40)).not.toContain('hidden');
  expect(detalle).toContain('<strong>40</strong> / 2000 vendido');
  expect(detalle).toContain('data-orden-borrar="o-2"');
  pulsar('o-2');
  expect(htmlOrdenes(p, a, e)).toMatch(/data-orden-panel="o-2" hidden/);
});

test('la boleta pide el total de la orden en enteros y el precio por unidad sale de él, hacia abajo para no pasar del total', async () => {
  const { precioDeTotal } = await import('../src/ui/mercadoLogica');
  const html = htmlOrdenes(p, a, e);
  expect(html).toContain('🪙 Total</span><input class="form-input" type="number" min="1" step="1" placeholder="mercado" data-orden="importe"');
  expect(html).not.toContain('data-orden="precio"');
  expect(precioDeTotal(500, 1673)).toBe(0.298864);
  expect(Math.ceil(3 * precioDeTotal(2, 3))).toBe(2); // 0,666666 × 3 no pasa de 2
});
