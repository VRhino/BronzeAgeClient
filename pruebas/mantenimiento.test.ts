// El mantenimiento en la ventana del Estado (contrato 0.47.0): un hueco por recurso que pide con lo que hay, lo que se paga y lo que dura, el medidor,
// y el aviso de la gracia, de la ocupación o de que algo no llega. Sin DOM.
import { expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlMantenimiento } = await import('../src/ui/raciones');
const { estadoCliente } = await import('../src/ui/estadoCliente');

await new Promise<void>((listo) => { if (api.bloqueDeDatos('MANTENIMIENTO', listo)) listo(); });

const e = (t: string): string => t;
const AHORA = 10 * 86_400_000;
estadoCliente.proyeccionUltima = { instante: AHORA } as ProyeccionJugador;

const plaza = (x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', fundadoEn: 0, medidorMantenimiento: 80, mantenimiento: { madera: 1.5, piedra: 0.5 },
    almacen: { madera: { cantidad: 300, capacidad: 800 }, piedra: { cantidad: 15, capacidad: 800 } }, ...x }) as Asentamiento;

test('un hueco por recurso con lo que hay, lo que se paga y lo que dura, y el medidor', () => {
  const html = htmlMantenimiento(plaza(), e);
  expect(html).toContain('🪵');
  expect(html).toContain('despensa-cuenta">300');
  expect(html).toContain('paga 1,5/min');
  expect(html).toContain('⏳ 3 h 20 min');
  expect(html).toContain('despensa-dura poco">⏳ 30 min');
  expect(html).toContain('medidor bien');
  expect(html).not.toContain('mantenimiento-aviso');
  expect(htmlMantenimiento(plaza({ mantenimiento: undefined }), e)).toBe('');
});

test('en la gracia de la plaza recién fundada no paga, y dice hasta cuándo', () => {
  const html = htmlMantenimiento(plaza({ fundadoEn: AHORA - 60 * 60_000, almacen: {} }), e);
  expect(html).toContain('Recién fundada: ahora no paga mantenimiento. Empieza a pagar en 23 h.');
  expect(html).not.toContain('se paga lo que hay');
});

test('ocupada no paga, y dice hasta cuándo', () => {
  const html = htmlMantenimiento(plaza({ ocupacionHasta: AHORA + 90 * 60_000 }), e);
  expect(html).toContain('Ocupada: ahora no paga mantenimiento. Vuelve a pagar en 1 h 30 min.');
});

test('si un recurso no llega, se paga lo que hay y baja el medidor', () => {
  const html = htmlMantenimiento(plaza({ almacen: { madera: { cantidad: 300, capacidad: 800 } } }), e);
  expect(html).toContain('despensa-hueco vacio');
  expect(html).toContain('no llega');
  expect(html).toContain('se paga lo que hay y baja el medidor');
});
