// Las caravanas perdidas (0.261.16): el aviso dice nombre, causa, carros y carga con «Ver en el mapa»; la flota enseña una ficha gris 24 h con su ✕,
// que la quita solo en este navegador.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v), removeItem: (k: string) => void almacenamiento.delete(k) });

const { catalogoDeCaravanas } = await import('../src/apiCliente');
const { cablearCaravanas, htmlCaravanas } = await import('../src/ui/mercadoFlota');
const { historialDeAvisos, procesar, textoDeCaravanaPerdida, textoDeEncargo } = await import('../src/ui/avisos');
const { htmlAvisos } = await import('../src/ui/ventanaAvisos');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); });
});

const HORA = 3_600_000;
const perdida = { caravanaId: 'car-9', nombre: 'La Gaviota', tipo: 'comercial', causa: 'sin_camino', posicion: { x: 40, y: 12 }, contenido: { trigo: 30, madera: 20 }, carros: 3, perdidaEn: 0 };
const flota = (instante: number) => enUso(htmlCaravanas, cablearCaravanas, contextoDe({ caravanasPerdidas: [perdida] } as never, { instante }));

describe('aviso', () => {
  test('caravana entera: nombre, causa, carros y carga; urgente y con sitio para el mapa', () => {
    expect(textoDeCaravanaPerdida('comercio.caravana_perdida', { nombre: 'La Gaviota', causa: 3, carros: 3, carga: 50_000 }))
      .toBe('La Gaviota se ha perdido: no encontró camino de vuelta. Se pierden 3 carros y 50 de carga.');
    procesar({ codigo: 'comercio.caravana_perdida', mensaje: '', version: 7, payload: { nombre: 'La Gaviota', causa: 1, carros: 2, carga: 0, x: 40_000, y: 12_000, caravanaId: 'car-9' } }, 'h', 'recuperado');
    const aviso = historialDeAvisos()[0];
    expect(aviso.texto).toBe('La Gaviota se ha perdido: la destruyeron en una batalla. Se pierden 2 carros.');
    expect(aviso.urgente).toBe(true);
    expect(aviso.punto).toEqual({ x: 40, y: 12 });
    expect(texto(htmlAvisos(contextoDe({}).proyeccion))).toContain('Ver en el mapa');
  });

  test('de una caravana y una ciudad que ya no existen, el número de una y ningún id', () => {
    expect(textoDeEncargo('comercio.caravana_descarga', { caravanaId: 'car-77', plazaId: 'as-77', trigo: 5_000 })).toBe('Caravana 77 descarga en una plaza 5 trigo.');
    expect(textoDeCaravanaPerdida('comercio.caravana_perdida', { caravanaId: 'car-77', causa: 1 })).toMatch(/^Caravana 77 se ha perdido/);
  });

  test('carros perdidos: cuántos y que sigue con los demás', () => {
    expect(textoDeCaravanaPerdida('comercio.carros_perdidos', { nombre: 'La Gaviota', carros: 1, carga: 12_500 }))
      .toBe('La Gaviota pierde 1 carro en una batalla con 12.5 de carga; sigue con los demás.');
  });
});

describe('ficha en la flota', () => {
  test('sale con causa, carros y carga aunque la flota esté vacía', () => {
    const h = flota(HORA).ve();
    expect(h).toContain('me-cara perdida');
    for (const x of ['La Gaviota', 'No encontró camino de vuelta, hace 1 h', '3 carros']) expect(texto(h)).toContain(x);
    expect(h).toMatch(/Trigo.*30.*Madera.*20/s);
  });

  test('a las 24 h ya no sale', () => {
    expect(flota(24 * HORA).ve()).not.toContain('me-cara perdida');
  });

  test('el ✕ la quita solo aquí', async () => {
    const f = flota(HORA);
    await f.toca('data-perdida-quitar', 'car-9|0');
    expect(f.ve()).not.toContain('me-cara perdida');
  });
});
