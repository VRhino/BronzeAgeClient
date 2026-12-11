// El oro de una parada ajena (Víctor, 2026-12-11): bajo cada parada en una plaza de otra Facción, lo que se paga y se cobra a sus órdenes, del oro de la
// capital, y en rojo si la capital no llega. Sin DOM: sobre el HTML del formulario de encargo con el balance de pruebas.
import { beforeAll, expect, test, vi } from 'vitest';
import { writeFileSync } from 'node:fs';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { htmlFormulario } = await import('../src/ui/encargoCaravana');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const orden = (id: string, tipo: 'compra' | 'venta', recurso: string, precioUnitario: number) =>
  ({ id, asentamientoId: 'as-9', tipo, recurso, cantidad: 100, cantidadCumplida: 0, precioUnitario, creadoEn: 0, expiraEn: 1e9, estado: 'activa' });
const proy = (oro: number) => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 0, heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  facciones: [{ id: 'f-1', nombre: 'Micenas', reyId: 'h-1', capitalId: 'as-1', acuerdosComerciales: [{ faccionId: 'f-2', desde: 0 }] }, { id: 'f-2', nombre: 'Hattusa', reyId: 'h-2' }],
  relaciones: [], ordenes: [orden('o-1', 'compra', 'trigo', 2), orden('o-2', 'venta', 'vino', 5)], propuestasRelacion: [], propuestasAnexion: [], propuestasFusion: [],
  asentamientos: [{ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 0, y: 0 }, nivel: 3, almacen: { trigo: { cantidad: 500, capacidad: 1000 }, oro: { cantidad: oro, capacidad: 5000 } }, cargos: { gobernadorId: 'h-1' } }],
  asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', posicion: { x: 0, y: 80 }, nivel: 2 }],
  asentamientosConocidos: [], ejercitos: [], caravanas: [], plazasPropias: [],
}) as never;
const linea = (recoger: object[], dejar: object[]) => ({ recoger, esperarExistencias: false, dejar, desecharSobrante: false });
// Recoge 100 de trigo en el origen; en Argos vende todo a 2 y compra 20 de vino a 5.
const encargo = { modo: 'ruta', destinoAsentamientoId: 'as-9', paradaOrigen: linea([{ recurso: 'trigo', cantidad: 100 }], []), paradaDestino: linea([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], [{ recurso: 'trigo', precioMin: 2 }]), vueltas: 0, paradaActual: 'origen', fase: '', cancelado: false };
const formulario = (id: string, oro: number, k: object = encargo): string => {
  const p = proy(oro) as { asentamientos: object[] };
  return htmlFormulario({ id, tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'esperando', posicionActual: { x: 0, y: 0 }, encargo: k } as never, p as never, p.asentamientos[0] as never, 100, (t) => t);
};

test('la parada ajena dice lo que paga y cobra, con la tasa, y de qué capital sale', () => {
  const html = formulario('car-1', 1098);
  if (process.env.CAPTURA) writeFileSync(process.env.CAPTURA, html);
  // 100 × 2 × 0,92 = 184 cobrados; 20 × 5 × 1,08 = 108 pagados
  expect(html).toContain('Pagas ≈ <b>108 🪙</b> · Cobras ≈ <b>184 🪙</b>');
  expect(html).toContain('del oro de tu capital (Tirinto: 1098 🪙)');
  expect(html).not.toContain('encargo-oro falta');
});

test('si la capital no llega, la línea sale en rojo y avisa de que comprará menos', () => {
  const sinVenta = { ...encargo, paradaOrigen: linea([], []), paradaDestino: linea([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], []) };
  const html = formulario('car-2', 50, sinVenta);
  expect(html).toContain('encargo-oro falta');
  expect(html).toContain('no llega: comprará menos');
});
