// La ciudad: La gente, Subir de nivel y Fundar otra. Con los datos de juego de verdad (`pruebas/plaza/datos.json`).
import { describe, expect, test, vi } from 'vitest';
import { contextoDe, texto } from './plaza/contexto';
import datosPlaza from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

// Lo que añadió el motor después: el nivel 2 pide población total y la cesta de `ORDEN_PUBLICO` (Orden_Publico §2.1).
const datos = structuredClone(datosPlaza) as typeof datosPlaza & { documentos: Record<string, Record<string, unknown>> };
datos.documentos.Economia_Construccion!.NIVEL_ASENTAMIENTO!.requisitos['2'] = { poblacion: 400, edificios: ['lenera'], pueblosActivos: 2 } as never;
datos.documentos.Orden_Publico = { ORDEN_PUBLICO: { cesta: [{ nivel: 2, bienes: ['carne'], puntos: -10 }, { nivel: 3, bienes: ['pan', 'queso'], puntos: -7.5 }] } };

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos, costoCompletoDeCaravanaDeFundacion } = await import('../src/apiCliente');
const { htmlGente } = await import('../src/ui/panelGente');
const { ascensoPosible, htmlSubir } = await import('../src/ui/panelCentro');
const { fundacionLista, htmlFundar } = await import('../src/ui/panelFundacionDePlaza');
for (const k of ['POBLACION', 'NIVEL_ASENTAMIENTO', 'ASCENSO_ASENTAMIENTO', 'ORDEN_PUBLICO', 'EDIFICIO_CATALOGO', 'FUNDACION']) await new Promise<void>((listo) => { if (bloqueDeDatos(k, listo)) listo(); });

const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (x: Partial<Asentamiento> = {}): Partial<Asentamiento> => ({ nivel: 2, nivelActual: 2, posicion: { x: 5, y: 5 }, edificios: viviendas as never, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, ...x });
const lleno = (coste: Record<string, number>): Asentamiento['almacen'] => Object.fromEntries(Object.entries(coste).map(([r, n]) => [r, { cantidad: n, capacidad: n }])) as never;

describe('La gente', () => {
  const gente = (x: Partial<Asentamiento> = {}, cargo: 'gobernador' | null = null): string => htmlGente(contextoDe(plaza(x), {}, { cargo })).html;

  test('crece: su ritmo, cada clase con su sitio y lo que pide el nivel siguiente', () => {
    const t = texto(gente());
    expect(t).toMatch(/40 almas ▲ [\d,]+ por minuto/);
    expect(t).toContain('30 de 60');
    expect(t).toContain('Nivel III:');
  });

  test('con hambruna baja, y lo que más frena va marcado', () => {
    const html = gente({ nutricionPoblacion: 0, comida: { politica: 'normal', estado: 'hambruna', crecimiento: 0, enRecuperacion: true, mortalidad: true, umbralRecuperacion: 40 } as never });
    expect(texto(html)).toMatch(/40 almas ▼/);
    expect(html).toMatch(/vp-peor"[^>]*data-nombre="Hambruna"/);
  });

  test('sin sitio no crece', () => {
    const t = texto(gente({ poblacion: { pesants: 60, artesanos: 40, nobleza: 0 } }));
    expect(t).toContain('100 almas No crece');
  });

  test('la Vivienda solo la ofrece a quien puede construir', () => {
    expect(gente({}, 'gobernador')).toContain('data-una-casa');
    expect(gente()).not.toContain('data-una-casa');
  });
});

describe('Subir de nivel', () => {
  const NIVEL_1 = { nivel: 1, nivelActual: 1, poblacion: { pesants: 318, artesanos: 54, nobleza: 3 } };
  const sube = (x: Partial<Asentamiento> = {}, cargo: 'gobernador' | null = 'gobernador') => htmlSubir(contextoDe(plaza({ ...NIVEL_1, ...x }), {}, { cargo }));

  test('pide la población total, con el reparto en su letrero', () => {
    const { html } = sube();
    expect(texto(html)).toContain('375 de 400 almas');
    expect(html).toContain('318 campesinos, 54 artesanos y 3 nobles');
    expect(texto(html)).not.toContain('campesinos');
  });

  test('sin lo que pide no hay botón, y dice qué falta; quien no es Gobernador ve quién lo pide', () => {
    const { pie } = sube();
    expect(pie).not.toContain('data-subir');
    expect(texto(pie!)).toBe('Aún no se puede: falta gente, edificios, pueblos, comida en la mesa y materiales.');
    expect(texto(sube({}, null).pie!)).toMatch(/^Lo pide el Gobernador/);
  });

  test('con todo cumplido se puede pedir', () => {
    const coste = bloqueDeDatos<{ porNivelObjetivo: Record<string, { costo: Record<string, number> }> }>('ASCENSO_ASENTAMIENTO')!.porNivelObjetivo['2']!.costo;
    const c = contextoDe(plaza({ ...NIVEL_1, poblacion: { pesants: 346.5, artesanos: 54, nobleza: 0 }, cesta: { carne: 1 }, almacen: lleno(coste), edificios: [{ id: 'l', tipo: 'lenera', estado: 'activo' }] as never }), { pueblos: ['p1', 'p2'].map((id) => ({ id, propio: true, madreId: 'as-1' })) as never });
    expect(ascensoPosible(c.proyeccion, c.asentamiento)).toBe(true);
    expect(htmlSubir(c).pie).toContain('data-subir');
    // como el motor: cuentan los habitantes enteros de cada clase
    c.asentamiento.poblacion = { pesants: 345.5, artesanos: 54.5, nobleza: 0 };
    expect(ascensoPosible(c.proyeccion, c.asentamiento)).toBe(false);
  });

  test('la cesta: lo que no llega a todos se dice, y los bienes de los niveles de abajo cuentan hasta el objetivo', () => {
    expect(sube({ cesta: { carne: 0.62 } }).html).toContain('Solo llega para 62 de cada 100.');
    expect(sube().html).toContain('No llega a la mesa.');
    expect(sube({ cesta: { carne: 1 } }).pie).not.toContain('comida en la mesa');
    const { html, pie } = sube({ nivel: 2, nivelActual: 2, cesta: { carne: 1, pan: 1 } });
    expect(html.match(/<i class="si"[^>]*data-tip/g)).toHaveLength(2);
    expect(pie).toContain('comida en la mesa');
  });

  test('lo que la mesa le resta al Orden sale solo si resta', () => {
    const orden = (puntos: number) => ({ efectivo: 0, hacia: 0, sinTopeDeComida: 0, sinIncidentes: 0, estado: 'normalidad', factores: [{ id: 'cesta', puntos }], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1 }) as never;
    expect(texto(sube({ ordenPublico: orden(-5) }).html)).toContain('le resta 5 al Orden.');
    expect(sube({ ordenPublico: orden(0) }).html).not.toContain('data-ver-orden');
    expect(sube().html).not.toContain('data-ver-orden');
  });

  test('en obra y en el nivel más alto no se pide nada', () => {
    expect(sube({ ascenso: { nivelObjetivo: 2, iniciadoEn: 0, completaEn: Date.now() + 60_000 } as never })).toEqual({ html: expect.stringContaining('Sube a nivel II') });
    expect(sube({ nivel: 5, nivelActual: 5 }).html).toContain('Es el nivel más alto.');
  });
});

describe('Fundar otra', () => {
  test('pide estar dentro, el nivel II y pagarla; con todo, se lanza', () => {
    const vacia = contextoDe(plaza()), pobre = contextoDe(plaza({ nivel: 1, nivelActual: 1 }), { heroe: { ubicacion: { tipo: 'mundo', x: 0, y: 0 } } as never });
    expect(fundacionLista(vacia)).toBe(false);
    expect(htmlFundar(vacia).pie).not.toContain('data-lanzar-fundacion');
    expect(texto(htmlFundar(pobre).pie!)).toMatch(/^Falta que estés dentro, nivel II/);
    const rica = contextoDe(plaza({ almacen: lleno(costoCompletoDeCaravanaDeFundacion()!) }));
    expect(fundacionLista(rica)).toBe(true);
    expect(htmlFundar(rica).pie).toContain('data-lanzar-fundacion');
  });

  test('con la tuya esperando se puede salir con ella o desarmarla, y no lanzar otra', () => {
    const k = { id: 'k1', tipo: 'construccion', origenAsentamientoId: 'as-1', titularId: 'h', posicionActual: { x: 5, y: 5 }, estado: 'disponible' };
    const { pie } = htmlFundar(contextoDe(plaza(), { caravanas: [k] as never }));
    expect(pie).toContain('data-desarmar="k1"');
    expect(pie).toContain('data-salir');
    expect(pie).not.toContain('data-lanzar-fundacion');
  });
});
