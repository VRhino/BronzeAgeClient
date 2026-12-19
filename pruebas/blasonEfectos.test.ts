// Los estados malos de la plaza en la carta del blasón (0.271.8): escasez, hambre y recuperación con punto rojo, primero los en contra;
// y arriba, con el blasón a la vista, no se repiten. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { efectosDePlaza, htmlEfectosIconos } = await import('../src/ui/hudPlaza');
const { htmlEstados } = await import('../src/ui/estados');

type Comida = NonNullable<Asentamiento['comida']>;
const COMIDA: Comida = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const plaza = (c: Partial<Comida>, x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', nivel: 2, edificios: [], nutricionPoblacion: 10, comida: { ...COMIDA, ...c }, ...x }) as unknown as Asentamiento;
const e = (t: string): string => t;

describe('los estados malos en el blasón', () => {
  test('bien alimentada: nada', () => {
    expect(efectosDePlaza(plaza({}))).toEqual([]);
  });

  test('escasez grave, muertes y recuperación: en contra, con punto rojo', () => {
    const ef = efectosDePlaza(plaza({ estado: 'grave', coberturaMedia: 0.55, crecimiento: 0, mortalidad: true, enRecuperacion: true }));
    expect(ef.map((x) => x.nombre)).toEqual(['Escasez grave', 'Mueren de hambre', 'Recuperándose (10/40)']);
    expect(ef.every((x) => !x.bueno)).toBe(true);
    expect(ef[0]!.detalle[0]).toContain('55 %');
    const html = htmlEfectosIconos(plaza({ estado: 'grave' }), e);
    expect(html).toContain('efecto-punto malo');
    expect(html).toContain('data-nombre="Escasez grave"');
  });

  test('los en contra van delante de los a favor', () => {
    const ef = efectosDePlaza(plaza({ estado: 'leve' }, { protegidaHasta: Date.now() + 3_600_000 }));
    expect(ef.map((x) => x.bueno)).toEqual([false, true]);
  });

  test('arriba no se repiten si se ve el blasón; sin él, sí', () => {
    const p = { instante: Date.now(), heroe: { escuadrones: [] }, asentamientos: [plaza({ estado: 'grave' })] } as unknown as ProyeccionJugador;
    expect(htmlEstados(p, e)).toContain('Escasez grave');
    expect(htmlEstados(p, e, true)).not.toContain('Escasez grave');
  });
});
