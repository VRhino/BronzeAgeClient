// La ventana «Mantenimiento»: lo que se paga de cada recurso, si llega y lo que dura, y el aviso de la gracia, de la ocupación o de que algo no llega. Sin DOM.
import { expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlMantenimiento } = await import('../src/ui/panelMantenimiento');
const { estadoCliente } = await import('../src/ui/estadoCliente');

await new Promise<void>((listo) => { if (api.bloqueDeDatos('MANTENIMIENTO', listo)) listo(); });

const AHORA = 10 * 86_400_000;
estadoCliente.proyeccionUltima = { instante: AHORA } as ProyeccionJugador;

const ventana = (x: Partial<Asentamiento> = {}): string => texto(htmlMantenimiento(contextoDe({
  nombre: 'Tebas', nivel: 2, fundadoEn: 0, medidorMantenimiento: 80, mantenimiento: { madera: 1.5, piedra: 0.5 },
  almacen: { madera: { cantidad: 300, capacidad: 800, porMinuto: 2.5 }, piedra: { cantidad: 15, capacidad: 800, porMinuto: -0.5 } }, ...x,
})).html);

test('lo que se paga de cada recurso, si llega y cuánto dura', () => {
  const t = ventana();
  expect(t).toContain('Al día 80 de 100');
  expect(t).toContain('1,5 de madera Hay 300. Entra tanto o más de lo que sale. Llega');
  expect(t).toContain('0,5 de piedra Hay 15. Al ritmo de ahora se acaba en 30 min. Justo');
  expect(ventana({ mantenimiento: undefined })).not.toContain('Se paga cada minuto');
});

test('en la gracia de la plaza recién fundada no paga, y dice hasta cuándo', () => {
  const t = ventana({ fundadoEn: AHORA - 60 * 60_000, almacen: {} });
  expect(t).toContain('Recién fundada Aún no paga mantenimiento. Empieza en 23 h.');
  expect(t).not.toContain('No llega');
});

test('ocupada no paga, y dice hasta cuándo', () => {
  expect(ventana({ ocupacionHasta: AHORA + 90 * 60_000 })).toContain('No paga mantenimiento. Vuelve a pagar en 1 h 30 min.');
});

test('si un recurso no llega, se paga lo que hay y baja la columna', () => {
  expect(ventana({ almacen: { madera: { cantidad: 300, capacidad: 800 } } })).toContain('0,5 de piedra Hay 0. Se paga lo que hay y la columna baja. No llega');
});

test('con el mantenimiento sin pagar, dice como qué nivel rinde y lo que falta para recuperarlo', () => {
  expect(ventana({ nivel: 3, nivelActual: 2, rachaMantenimientoSano: 7 })).toMatch(/rinde como nivel II ?\. Vuelve a rendir como nivel III cuando pague (\d+) minutos seguidos\. Lleva 7 de \1/);
});
