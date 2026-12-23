// Cómo se mueve la población (0.266.2): el cliente rehace la cuenta del motor (`Poblacion::crecer`) con lo que llega de la plaza. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { movimientoDePoblacion, textoRitmo } = await import('../src/ui/crecimientoPoblacion');
await new Promise<void>((listo) => { if (api.bloqueDeDatos('POBLACION', listo)) listo(); });

type Comida = NonNullable<Asentamiento['comida']>;
const COMIDA: Comida = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
// 4 Viviendas: 60 pesants y 40 artesanos de sitio
const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (c: Partial<Comida> = {}, x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, posicion: { x: 5, y: 5 }, edificios: viviendas, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, comida: { ...COMIDA, ...c }, ...x }) as unknown as Asentamiento;

describe('movimientoDePoblacion', () => {
  test('bien alimentada y con sitio: crece como el motor (tasa × comida × espacio)', () => {
    const m = movimientoDePoblacion(plaza())!;
    // pesants: 30 × 0,024 × 1 × (60 − 30) / 60
    expect(m.porClase[0]).toBeCloseTo(30 * 0.024 * 0.5, 6);
    expect(m.tendencia).toBe('sube');
    expect(m.frena).toEqual([]);
  });

  test('en el empuje de la fundación, los campesinos crecen a su tasa y sale en «Ayuda»', () => {
    const m = movimientoDePoblacion(plaza({}, { empujeHastaMs: Date.now() + 3_600_000 }))!;
    expect(m.porClase[0]).toBeCloseTo(30 * 0.06 * 0.5, 6);
    expect(m.ayuda.some((f) => f.titulo === 'Plaza recién fundada: campesinos')).toBe(true);
  });

  test('el pan que se come multiplica a los campesinos y sale en «Ayuda»; el que no, en «Podría ayudar»', () => {
    const m = movimientoDePoblacion(plaza({}, { comidaPoblacion: { pan: 3, trigo: 10 } }))!;
    expect(m.porClase[0]).toBeCloseTo(30 * 0.024 * 0.5 * 2, 6);
    expect(m.ayuda.some((f) => f.titulo.includes('Pan'))).toBe(true);
    expect(m.podria.some((f) => f.titulo.includes('Pan'))).toBe(false);
    expect(m.podria.some((f) => f.titulo.includes('Queso'))).toBe(true);
  });

  test('en recuperación no crece y es lo que más frena', () => {
    const m = movimientoDePoblacion(plaza({ estado: 'leve', crecimiento: 0.5, enRecuperacion: true }, { nutricionPoblacion: 28 }))!;
    expect(m.total).toBe(0);
    expect(m.tendencia).toBe('quieta');
    expect(m.frena[m.clave]!.titulo).toBe('Se repone del hambre');
  });

  test('con mortalidad baja y la hambruna es lo que más frena', () => {
    const m = movimientoDePoblacion(plaza({ estado: 'hambruna', crecimiento: 0, enRecuperacion: true, mortalidad: true }, { nutricionPoblacion: 0 }))!;
    expect(m.porClase[0]).toBeCloseTo(-30 * 0.0005, 9);
    expect(m.tendencia).toBe('baja');
    expect(m.frena[m.clave]!.titulo).toBe('Hambruna');
  });

  test('con las Viviendas llenas, el sitio frena', () => {
    const m = movimientoDePoblacion(plaza({}, { poblacion: { pesants: 60, artesanos: 40, nobleza: 0 } }))!;
    expect(m.total).toBe(0);
    expect(m.frena.map((f) => f.titulo)).toEqual(['No caben más campesinos', 'No caben más artesanos']);
  });

  test('textoRitmo', () => {
    expect(textoRitmo(2.5)).toBe('+2,5');
    expect(textoRitmo(-0.55)).toBe('−0,55');
    expect(textoRitmo(-0.0038)).toBe('−0,004');
    expect(textoRitmo(0)).toBe('0');
  });
});
