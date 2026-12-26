// Tocar el mapa elige el sitio de la aldea o de la atalaya y sale su carta. El porqué de un sitio que no vale lo mira el cliente con las reglas del motor.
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
const { loQueCambia } = await import('../src/mundo/fronteras');
const { htmlCartaDeAldea, htmlCartaDeAtalaya, pegaDeAtalaya, sitioSugerido } = await import('../src/ui/elegirSitio');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
  // `datos.json` es de antes de `cultivos.<cultivo>.produccion` (motor, 2026-12-05): se pone la del trigo de hoy
  const pe = bloqueDeDatos<{ aldea: { cultivos: Record<string, { produccion?: number }> } }>('PUEBLOS_EXTRACTORES', () => {})!;
  pe.aldea.cultivos.trigo!.produccion = 8;
});

const caja = (x0: number, y0: number, x1: number, y1: number) => [[{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]];
// 60×60 celdas de 1 u, todo tierra firme salvo la primera fila; el trigo da 0,8 salvo en las columnas 50 en adelante, que dan 0,1. Un río por x = 5
const capa = (valor: (c: number, f: number) => number) => ({ columnas: 60, filas: 60, celda: 1, datos: Uint8Array.from({ length: 3600 }, (_, i) => valor(i % 60, Math.floor(i / 60))) });
const mapa = { rasters: { terreno: capa((_, f) => (f ? 3 : 1)), fertilidad: capa((c) => (c >= 50 ? 26 : 204)) }, rios: [{ puntos: [{ x: 5, y: 0 }, { x: 5, y: 60 }], navegable: false }] } as unknown as MapaGenerado;
const aro = (tipo: 'plaza' | 'pueblo', x: number, y: number, radio: number) => ({ tipo, centro: { x, y }, radio });

describe('por qué no cabe una aldea en un punto', () => {
  const zona = { zona: caja(2, 2, 58, 58), franja: { nivel: 1, bases: [caja(3, 3, 57, 57)] }, rio: { media: 0.75, mediaNavegable: 1.5, radio: 3.5 } };
  const ocupados = [aro('plaza', 30, 30, 15), aro('pueblo', 30, 50, 7.5)];
  const mirar = (x: number, y: number) => sitioDeAldea(mapa, zona, ocupados, 0.3, 'trigo', { x, y })!;

  test('cada motivo, en el orden del motor', () => {
    expect(mirar(30, 1).motivo?.tipo).toBe('fuera');
    expect(mirar(30, 2.5).motivo).toEqual({ tipo: 'franja', nivel: 0 });
    expect(mirar(53, 30).motivo).toMatchObject({ tipo: 'pobre', minima: 0.3 });
    expect(mirar(36, 30).motivo).toMatchObject({ tipo: 'plaza', radio: 15 });
    expect(mirar(33, 50).motivo).toMatchObject({ tipo: 'pueblo', radio: 7.5, d: 3 });
    expect(mirar(9, 30).motivo).toEqual({ tipo: 'rio' });
    expect(mirar(12, 30)).toEqual({ f: 0.8, motivo: null });
  });

  test('dice lo mismo que los sitios que se pintan', () => {
    const s = sitiosDeAldea(mapa, zona, ocupados, 0.3, 'trigo')!;
    expect(s.validos.length).toBeGreaterThan(0);
    for (const q of s.validos.slice(0, 50)) expect(mirar(q.x, q.y).motivo).toBeNull();
    for (const q of s.cerca.slice(0, 50)) expect(['plaza', 'pueblo', 'rio']).toContain(mirar(q.x, q.y).motivo?.tipo);
  });
});

const a = { id: 'as-1', nombre: 'Cnosos', nivel: 1, faccionId: 'f-1', posicion: { x: 30, y: 30 }, almacen: { madera: { cantidad: 1410 }, oro: { cantidad: 5 } }, zonaReal: caja(2, 1, 58, 55), basePorNivel: [caja(2, 1, 58, 59)], edificios: [] } as unknown as Asentamiento;
const p = {
  heroeId: 'h', faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Minos' }, { id: 'f-2', nombre: 'Hatti' }], asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [{ asentamientoId: 'as-9', faccionId: 'f-2', nombre: 'Hattusa', nivel: 1, conocidoEn: 0, posicion: { x: 30, y: 90 }, zona: caja(2, 55, 58, 120) }],
  pueblos: [{ id: 'pueblo-1', tipo: 'aldeaAgricola', nombre: 'Ámnisos', madreId: 'as-1', propio: true, posicion: { x: 30, y: 50 }, almacen: {}, capacidad: 0 }], obrasDeMapa: [], campamentosBandidos: [{ id: 'b', posicion: { x: 50, y: 12 } }],
  avanzadas: [{ id: 'av-9', madreId: 'as-9', etapa: 2, posicion: { x: 45, y: 58 }, enRuinas: false, propia: false }],
} as unknown as ProyeccionJugador;
estadoCliente.mapaCache = { mapa } as never;

describe('la carta de la aldea en el punto tocado', () => {
  test('en un buen sitio: la tierra, lo que daría, lo que vigila, el coste (con lo que falta marcado) y «Marcar aquí»', () => {
    const html = htmlCartaDeAldea(p, a, 'trigo', { x: 12, y: 30 }), t = texto(html);
    expect(t).toContain('Aldea de trigo');
    expect(t).toContain('La 2.ª de Cnosos, a 18 u de la ciudad.');
    expect(t).toContain('Tierra de 80 de 100');
    expect(t).toContain('Daría 12,8 por minuto'); // 2 granjas × 8 × 0,8
    expect(t).toContain('Vigila 12 a su alrededor');
    expect(html).toContain('data-eleccion="marcar"');
    expect(html).toMatch(/class="no"[^>]*data-nombre="oro"/i);
  });

  test('donde no cabe: el porqué, con el nombre de lo que estorba, y solo elegir otro punto', () => {
    const html = htmlCartaDeAldea(p, a, 'trigo', { x: 33, y: 50 });
    expect(html).toContain('Pegada a Ámnisos');
    expect(html).toContain('Deja 7,5 de distancia. Aquí hay 3.');
    expect(html).not.toContain('data-eleccion="marcar"');
    expect(html).toContain('Otro punto');
    expect(html).toContain('data-eleccion="sugerir"');
  });

  test('sugiere la tierra más fértil, y para el ganado el sitio más cercano a la ciudad; lo que el motor rechazó, no', () => {
    const cerca = { x: 20, y: 0, f: 0.5 }, fertil = { x: 40, y: 0, f: 0.9 }, alLado = { x: 41, y: 0, f: 0.8 }, ciudad = { x: 0, y: 0 };
    expect(sitioSugerido([cerca, fertil, alLado], 'trigo', ciudad)).toBe(fertil);
    expect(sitioSugerido([cerca, fertil, alLado], 'ganado', ciudad)).toBe(cerca);
    expect(sitioSugerido([cerca, fertil, alLado], 'trigo', ciudad, [fertil])).toBe(cerca);
    expect(sitioSugerido([], 'trigo', ciudad)).toBeUndefined();
  });

  test('si el servidor lo rechaza, la carta lo dice y ya no se puede marcar ahí', () => {
    const html = htmlCartaDeAldea(p, a, 'trigo', { x: 12, y: 30 }, 'No hay camino desde la plaza hasta ese punto.');
    expect(html).toContain('No hay camino desde la plaza hasta ese punto.');
    expect(html).not.toContain('data-eleccion="marcar"');
  });
});

describe('la atalaya', () => {
  const pega = (x: number, y: number) => pegaDeAtalaya(p, a, { x, y })?.titulo ?? null;
  test('cada motivo, en el orden del motor', () => {
    expect(pega(30, 0.5)).toBe('Ahí no hay tierra firme');
    expect(pega(7, 20)).toBe('Pegada al río');
    expect(pega(20, 57)).toBe('Esta tierra no es vuestra');
    expect(pega(59, 30)).toBe('Cnosos no llega hasta aquí');
    expect(pega(45, 51)).toBe('Muy cerca de lo de Hatti');
    expect(pega(36, 30)).toBe('Pegada a Cnosos');
    expect(pega(30, 46)).toBe('Pegada a otra construcción');
    expect(pega(50, 14)).toBe('Pegada a un campamento');
    expect(pega(20, 50)).toBeNull();
  });

  test('la tierra que gana y la que le quita a cada una', () => {
    const { gana, centro, quita } = loQueCambia(caja(0, 0, 10, 10), caja(0, 0, 10, 20), [{ faccionId: 'f-2', contornos: caja(0, 14, 10, 30) }]);
    expect([gana, centro, [...quita]]).toEqual([100, { x: 5, y: 15 }, [['f-2', 60]]]);
    expect(loQueCambia(caja(0, 0, 10, 10), caja(0, 0, 10, 10), []).centro).toBeNull();
  });

  test('la carta: lo que gana, a quién se la quita y quién la verá; mientras no contesta el servidor, no se inventa', () => {
    const t = texto(htmlCartaDeAtalaya(p, a, { x: 20, y: 50 }, 1, caja(2, 1, 58, 57)));
    expect(t).toContain('+112');
    expect(t).toContain('112 se la quita a Hatti');
    expect(t).toContain('Está a la vista de su fuerte: recibirá un aviso.');
    expect(texto(htmlCartaDeAtalaya(p, a, { x: 20, y: 50 }, 1, null))).not.toContain('quita');
    expect(texto(htmlCartaDeAtalaya(p, a, { x: 20, y: 50 }, 1, a.zonaReal!))).toContain('Nada');
  });
});
