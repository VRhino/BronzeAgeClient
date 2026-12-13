// La línea de población del blasón de la plaza (0.266.2): la figura, las almas, el sello de lo que pasa y la sarta de cuentas. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlBlasonHud, poblacionDelBlason, htmlPieDePlaza, cablearBlasonHud } = await import('../src/ui/hudPlaza');
await new Promise<void>((listo) => { if (api.bloqueDeDatos('POBLACION', listo)) listo(); });

type Comida = NonNullable<Asentamiento['comida']>;
const COMIDA: Comida = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (c: Partial<Comida> = {}, x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, posicion: { x: 5, y: 5 }, edificios: viviendas, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, comida: { ...COMIDA, ...c }, ...x }) as unknown as Asentamiento;
const e = (t: string): string => t;
const blason = (a: Asentamiento): string => htmlBlasonHud({ nombre: 'Tebas', faccion: 'Casa', escudo: '', nivel: 2, renombrar: false, editando: false, residencia: null, capital: null, abierto: null, ascenso: null, poblacion: poblacionDelBlason(a) }, e);

describe('la población del blasón', () => {
  test('crece: sello verde con el ritmo en el letrero', () => {
    const html = blason(plaza());
    expect(html).toContain('data-abrir-poblacion');
    expect(html).toContain('asent-blason-sello sube" title="Crece +');
    expect(html).toContain('almas por minuto');
    expect(html).toContain('<b>40</b>');
  });

  test('no crece: aviso amarillo con el motivo', () => {
    const html = blason(plaza({ estado: 'hambruna', crecimiento: 0, enRecuperacion: true }, { nutricionPoblacion: 10 }));
    expect(html).toContain('asent-blason-sello quieta" title="No crece: Hambruna"');
  });

  test('baja: sello rojo con el ritmo negativo', () => {
    const html = blason(plaza({ estado: 'hambruna', crecimiento: 0, mortalidad: true }, { nutricionPoblacion: 0 }));
    expect(html).toContain('asent-blason-sello baja" title="Baja −');
  });

  test('la sarta: llenas la gente, huecas el sitio, tenues lo que pasa del sitio', () => {
    const html = blason(plaza());
    const cuentas = html.match(/<i[^>]*><\/i>/g)!;
    expect(cuentas).toHaveLength(20);
    expect(cuentas.filter((c) => c.includes('"ll"')).length).toBeGreaterThan(0);
    expect(cuentas.some((c) => c === '<i></i>')).toBe(true);
    expect(cuentas.some((c) => c.includes('"ce"'))).toBe(true);
  });

  test('de visita en una plaza ajena (sin población) no sale', () => {
    expect(poblacionDelBlason(plaza({}, { poblacion: undefined }))).toBeNull();
    expect(blason(plaza({}, { poblacion: undefined }))).not.toContain('data-abrir-poblacion');
  });

  test('un clic en la línea abre la pestaña Población', () => {
    const el = { querySelector: (s: string) => (s === '[data-abrir-poblacion]' ? { addEventListener: (_: string, f: () => void) => f() } : null) } as unknown as HTMLElement;
    const poblacion = vi.fn();
    cablearBlasonHud(el, { editar: vi.fn(), guardar: vi.fn(), cancelar: vi.fn(), residencia: vi.fn(), capital: vi.fn(), ascenso: vi.fn(), poblacion });
    expect(poblacion).toHaveBeenCalledOnce();
  });
});

describe('la barra de arriba', () => {
  test('una sola barra, sin la población ni letreros de placas', () => {
    const html = htmlPieDePlaza(plaza({}, { almacen: { madera: { cantidad: 10, capacidad: 100 } }, medidorMantenimiento: 80 } as Partial<Asentamiento>), e);
    expect(html.startsWith('<div class="asent-pie-barra">')).toBe(true);
    expect(html).not.toContain('asent-pie-titulo');
    expect(html).not.toContain('pob-pieza');
    expect(html).toContain('data-abrir-almacen');
    expect(html).toContain('data-abrir-estado');
  });
});
