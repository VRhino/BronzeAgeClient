// Punto 7 (0.266.4): tocar el mapa elige el sitio de la aldea y sale su carta; el porqué de un sitio que no vale lo calcula el cliente con las
// mismas reglas que pintan los cuadritos (`sitioDeAldea` y `sitiosDeAldea` comparten la comprobación).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento } from '../src/tiposDominio';
import type { MapaGenerado } from '../src/terreno';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { sitioDeAldea, sitiosDeAldea } = await import('../src/mundo/fertilidad');
const { htmlCartaDeAldea } = await import('../src/ui/pueblos');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
  // `datos.json` es de antes de `cultivos.<cultivo>.produccion` (motor, 2026-12-05): se pone la del trigo de hoy
  const pe = bloqueDeDatos<{ aldea: { cultivos: Record<string, { produccion?: number }> } }>('PUEBLOS_EXTRACTORES', () => {})!;
  pe.aldea.cultivos.trigo!.produccion = 8;
});

// 60×60 celdas de 1 u, todo tierra firme; el trigo da 0,8 salvo en las columnas 50 en adelante, que dan 0,1
const capa = (valor: (c: number) => number) => ({ columnas: 60, filas: 60, celda: 1, datos: Uint8Array.from({ length: 3600 }, (_, i) => valor(i % 60)) });
const mapa = { rasters: { terreno: capa(() => 3), fertilidad: capa((c) => (c >= 50 ? 26 : 204)) }, rios: [] } as unknown as MapaGenerado;

describe('por qué no cabe una aldea en un punto', () => {
  const zona = { centro: { x: 30, y: 30 }, radio: 28, anillo: { desde: 0, hasta: 26 } };
  const ocupados = { plazas: [{ x: 30, y: 30 }], pueblos: [{ x: 30, y: 50 }] };
  const mirar = (x: number, y: number) => sitioDeAldea(mapa, zona, ocupados, 0.3, { plaza: 15, pueblo: 7.5 }, 'trigo', { x, y })!;

  test('cada motivo, en el orden del motor', () => {
    expect(mirar(30, 1).motivo?.tipo).toBe('fuera');
    expect(mirar(30, 3).motivo).toMatchObject({ tipo: 'anillo', hasta: 26 });
    expect(mirar(53, 30).motivo).toMatchObject({ tipo: 'pobre', minima: 0.3 });
    expect(mirar(36, 30).motivo).toMatchObject({ tipo: 'plaza', radio: 15 });
    expect(mirar(33, 50).motivo).toMatchObject({ tipo: 'pueblo', radio: 7.5, d: 3 });
    expect(mirar(10, 30)).toEqual({ f: 0.8, motivo: null });
  });

  test('dice lo mismo que los cuadritos del mapa', () => {
    const s = sitiosDeAldea(mapa, zona, ocupados, 0.3, { plaza: 15, pueblo: 7.5 }, 'trigo')!;
    expect(s.validos.length).toBeGreaterThan(0);
    for (const q of s.validos.slice(0, 50)) expect(mirar(q.x, q.y).motivo).toBeNull();
    for (const q of s.cerca.slice(0, 50)) expect(['plaza', 'pueblo', 'rio']).toContain(mirar(q.x, q.y).motivo?.tipo);
  });
});

describe('la carta de la aldea en el punto tocado', () => {
  const a = { id: 'as-1', nombre: 'Cnosos', nivel: 1, faccionId: 'f-1', posicion: { x: 30, y: 30 }, almacen: { madera: { cantidad: 1410 }, oro: { cantidad: 5 } },
    zonaReal: [Array.from({ length: 32 }, (_, i) => ({ x: 30 + 28 * Math.cos((i / 32) * Math.PI * 2), y: 30 + 28 * Math.sin((i / 32) * Math.PI * 2) }))], edificios: [] } as unknown as Asentamiento;
  const p = { heroeId: 'h', faccionId: 'f-1', asentamientos: [a], asentamientosAvistados: [], pueblos: [{ id: 'pueblo-1', tipo: 'aldeaAgricola', nombre: 'Ámnisos', madreId: 'as-1', propio: true, posicion: { x: 30, y: 50 }, almacen: {}, capacidad: 0 }], obrasDeMapa: [] } as unknown as ProyeccionJugador;
  estadoCliente.mapaCache = { mapa } as never;

  test('en un buen sitio: la tierra, lo que daría, el coste (con lo que falta marcado) y «Marcar aquí»', () => {
    const html = htmlCartaDeAldea(p, a, 'trigo', { x: 10, y: 30 }), t = texto(html);
    expect(t).toContain('Aldea de trigo');
    expect(t).toContain('La 2.ª aldea de Cnosos, a 20 u.');
    expect(t).toContain('Tierra de 80 de 100');
    expect(t).toContain('Daría 12,8 por minuto'); // 2 granjas × 8 × 0,8
    expect(html).toContain('data-aldea-colocar');
    expect(html).toMatch(/class="no"[^>]*data-nombre="oro"/i);
  });

  test('donde no cabe: el porqué, con el nombre de lo que estorba, y solo elegir otro punto', () => {
    const html = htmlCartaDeAldea(p, a, 'trigo', { x: 33, y: 50 });
    expect(html).toContain('Pegada a Ámnisos');
    expect(html).toContain('esta queda a 3 u');
    expect(html).not.toContain('data-aldea-colocar');
    expect(html).toContain('Otro punto');
  });
});
