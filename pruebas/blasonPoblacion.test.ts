// La población en el blasón de la plaza (0.266.2; rehecho en 0.271.98): las almas, si crecen y la sarta de cuentas. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlBlasonHud, poblacionDelBlason, htmlBarraPlaza, cablearBlasonHud } = await import('../src/ui/hudPlaza');
const { htmlExplicacionRinde } = await import('../src/ui/ventanaNivel');
await new Promise<void>((listo) => { if (api.bloqueDeDatos('POBLACION', listo)) listo(); });

type Comida = NonNullable<Asentamiento['comida']>;
const COMIDA: Comida = { politica: 'normal', estado: 'bien', coberturaInstantanea: 1, coberturaMedia: 1, tramoDesde: 80, mortalidad: false, umbralRecuperacion: 40, enRecuperacion: false, bonusBonanza: 1, crecimiento: 1, talleres: 1, recaudacion: 1 };
const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (c: Partial<Comida> = {}, x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, posicion: { x: 5, y: 5 }, edificios: viviendas, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, comida: { ...COMIDA, ...c }, ...x }) as unknown as Asentamiento;
const e = (t: string): string => t;
const blason = (a: Asentamiento): string => htmlBlasonHud({ nombre: 'Tebas', faccion: 'Casa', escudo: '', nivel: 2, renombrar: false, editando: false, residencia: null, capital: null, abierto: null, ascenso: null, poblacion: poblacionDelBlason(a) }, e);

describe('la población del blasón', () => {
  test('crece: en verde, con el ritmo por minuto a la vista y en el letrero', () => {
    const html = blason(plaza());
    expect(html).toContain('data-abrir-poblacion');
    expect(html).toMatch(/pz-ritmo sube">▲ [\d.,]+ por min</);
    expect(html).toMatch(/data-detalle="Crece \+[\d.,]+ almas por minuto\./);
    expect(html).toContain('<b>40</b> almas');
  });

  test('no crece: lo dice, con el motivo en el letrero', () => {
    const html = blason(plaza({ estado: 'hambruna', crecimiento: 0, enRecuperacion: true }, { nutricionPoblacion: 10 }));
    expect(html).toContain('pz-ritmo quieta">No crece<');
    expect(html).toContain('data-detalle="No crece: Hambruna.');
  });

  test('baja: el ritmo hacia abajo', () => {
    const html = blason(plaza({ estado: 'hambruna', crecimiento: 0, mortalidad: true }, { nutricionPoblacion: 0 }));
    expect(html).toMatch(/data-detalle="Baja −.*pz-ritmo baja">▼ [\d.,]+ por min</);
  });

  test('la sarta: diez cuentas son el tope, llenas hasta la gente; pasado el tope, cuentas rojas de más', () => {
    const lleno = blason(plaza()).match(/<i[^>]*><\/i>/g)!;
    expect(lleno).toHaveLength(10);
    expect(lleno.some((c) => c === '<i></i>')).toBe(true);
    expect(lleno.some((c) => c.includes('"ll"'))).toBe(true);
    expect(blason(plaza())).toMatch(/40 de [\d.]+ que caben en las casas: cada cuenta son [\d.]+\./);
    const pasado = blason(plaza({}, { poblacion: { pesants: 300, artesanos: 100, nobleza: 0 } })).match(/<i[^>]*><\/i>/g)!;
    expect(pasado.length).toBeGreaterThan(10);
    expect(pasado.slice(10).every((c) => c.includes('ll ex'))).toBe(true);
  });

  test('rinde como: un botón que abre la explicación; ésta enseña los niveles y la racha', () => {
    const b = htmlBlasonHud({ nombre: 'Tebas', faccion: 'Casa', escudo: '', nivel: 4, nivelActual: 3, renombrar: false, editando: false, residencia: null, capital: null, abierto: null, ascenso: null, poblacion: null }, e);
    expect(b).toContain('data-rinde-como');
    expect(b).toContain('Rinde como nivel III');
    const v = htmlExplicacionRinde(4, 3, 12, e);
    expect(v).toContain('Rinde como nivel 3');
    expect(v).toContain('tu plaza');
    expect(v).toContain('12 min de 30 min seguidos');
    expect(htmlExplicacionRinde(4, 3, 0, e)).toContain('Paga el mantenimiento entero 30 min seguidos');
  });

  test('de visita en una plaza ajena (sin población) no sale', () => {
    expect(poblacionDelBlason(plaza({}, { poblacion: undefined }))).toBeNull();
    expect(blason(plaza({}, { poblacion: undefined }))).not.toContain('data-abrir-poblacion');
  });

  test('un clic en la línea abre la pestaña Población', () => {
    const el = { querySelector: (s: string) => (s === '[data-abrir-poblacion]' ? { addEventListener: (_: string, f: () => void) => f() } : null) } as unknown as HTMLElement;
    const poblacion = vi.fn();
    cablearBlasonHud(el, { editar: vi.fn(), guardar: vi.fn(), cancelar: vi.fn(), residencia: vi.fn(), capital: vi.fn(), ascenso: vi.fn(), rinde: vi.fn(), poblacion });
    expect(poblacion).toHaveBeenCalledOnce();
  });
});

describe('la barra de arriba', () => {
  test('el almacén, el mantenimiento y la comida, cada uno con su ventana; de visita, vacía', () => {
    const html = htmlBarraPlaza(plaza({}, { almacen: { madera: { cantidad: 10, capacidad: 100 } }, medidorMantenimiento: 80 } as Partial<Asentamiento>), e);
    expect(html).toContain('data-abrir-almacen');
    expect(html).toContain('data-abrir-estado="mantenimiento"');
    expect(html).toContain('data-abrir-estado="consumo"');
    expect(htmlBarraPlaza(plaza({}, { nutricionPoblacion: undefined, comida: undefined }), e)).toBe('');
  });
});
