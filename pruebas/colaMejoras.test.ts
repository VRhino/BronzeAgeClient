// Las mejoras en cola (motor: `Edificio.mejora_en_cola`): salen en la cola de obras junto a los edificios nuevos, por prioridad, y «Mejorar»
// se ofrece mientras haya sitio en la cola, sin mirar las cuadrillas.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento, Edificio } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { colaDeObras, seOfreceMejorar } = await import('../src/ui/panelObras');
const { htmlObrasHud } = await import('../src/ui/hudPlaza');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('NECESIDADES', listo)) listo(); });
});

const ed = (id: string, extra: Partial<Edificio> = {}): Edificio => ({ id, tipo: 'granja', estado: 'activo', posicion: { x: 0, y: 0 }, ...extra }) as Edificio;
const plaza = (edificios: Edificio[]): Asentamiento => ({ id: 'as-1', edificios }) as unknown as Asentamiento;

describe('cola de obras con mejoras', () => {
  test('mezcla edificios nuevos y mejoras por prioridad, de mayor a menor', () => {
    const a = plaza([ed('nuevo', { estado: 'en_cola', prioridad: 500 }), ed('mejora', { mejoraEnCola: 2, prioridad: 900 }), ed('activo'), ed('otra', { mejoraEnCola: 3, prioridad: 100 })]);
    expect(colaDeObras(a).map((e) => e.id)).toEqual(['mejora', 'nuevo', 'otra']);
  });

  test('el panel de obras enseña «Edificio → nivel N» y deja mover y quitar la mejora', () => {
    const html = htmlObrasHud(plaza([ed('m', { mejoraEnCola: 2, prioridad: 900 })]), (s) => s, true);
    expect(html).toContain('Granja → nivel 2');
    expect(html).toContain('obras-hud-casilla mejora');
    expect(html).toContain('<span class="obras-hud-mejora">↑2</span>');
    expect(html).toContain('data-cola-quitar="m"');
    expect(html).toContain('data-cola-mover="arriba" data-edificio="m"');
  });

  test('una mejora en marcha lleva la misma marca que en la cola', () => {
    const html = htmlObrasHud(plaza([ed('m', { mejora: { nivelObjetivo: 3, completaEn: Date.now() + 60_000 } } as Partial<Edificio>)]), (s) => s, true);
    expect(html).toContain('obras-hud-icono mejora');
    expect(html).toContain('<span class="obras-hud-mejora">↑3</span>');
  });
});

describe('cuándo se ofrece mejorar', () => {
  test('un edificio activo sin mejora se puede mejorar, haya cuadrilla libre o no', () => {
    expect(seOfreceMejorar(plaza([ed('a')]), ed('a'))).toBe(true);
    expect(seOfreceMejorar(plaza([ed('a'), ed('b', { estado: 'en_construccion' }), ed('c', { mejora: { nivelObjetivo: 2, completaEn: 1 } })]), ed('a'))).toBe(true);
  });

  test('no con una mejora en curso o en cola, ni en obra', () => {
    expect(seOfreceMejorar(plaza([]), ed('a', { mejora: { nivelObjetivo: 2, completaEn: 1 } }))).toBe(false);
    expect(seOfreceMejorar(plaza([]), ed('a', { mejoraEnCola: 2 }))).toBe(false);
    expect(seOfreceMejorar(plaza([]), ed('a', { estado: 'en_construccion' }))).toBe(false);
  });

  test('no con la cola llena (contando las mejoras en cola)', () => {
    const tope = bloqueDeDatos<{ maximoEnCola: number }>('NECESIDADES')!.maximoEnCola;
    const cola = Array.from({ length: tope }, (_, i) => ed(`q${i}`, i % 2 ? { mejoraEnCola: 2, prioridad: 1 } : { estado: 'en_cola', prioridad: 1 }));
    expect(seOfreceMejorar(plaza(cola), ed('a'))).toBe(false);
    expect(seOfreceMejorar(plaza(cola.slice(1)), ed('a'))).toBe(true);
  });
});
