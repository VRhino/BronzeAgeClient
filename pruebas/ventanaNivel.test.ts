// La ventana de la plaza con Subir de nivel, Fundación y Población (0.266.2): lo que pinta cada pestaña. Sin DOM.
import { describe, expect, test, vi } from 'vitest';
import datosPlaza from './plaza/datos.json';
import type { Asentamiento } from '../src/tiposDominio';

// Los datos de la mesa con lo que añadió el motor después: el nivel 2 pide población total y la cesta de `ORDEN_PUBLICO` (Orden_Publico §2.1).
const datos = structuredClone(datosPlaza) as typeof datosPlaza & { documentos: Record<string, Record<string, unknown>> };
datos.documentos.Economia_Construccion!.NIVEL_ASENTAMIENTO!.requisitos['2'] = { poblacion: 400, edificios: ['lenera'], pueblosActivos: 2 } as never;
datos.documentos.Orden_Publico = { ORDEN_PUBLICO: { cesta: [{ nivel: 2, bienes: ['carne'], puntos: -10 }, { nivel: 3, bienes: ['pan', 'queso'], puntos: -7.5 }] } };

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const api = await import('../src/apiCliente');
const { htmlPoblacion } = await import('../src/ui/pestanaPoblacion');
const { htmlAscensoPlaza } = await import('../src/ui/panelCentro');
const { htmlFundacionDePlaza, fundacionLista } = await import('../src/ui/panelFundacionDePlaza');
const { barraBronce } = await import('../src/ui/ventanaNivel');
for (const k of ['POBLACION', 'NIVEL_ASENTAMIENTO', 'ASCENSO_ASENTAMIENTO', 'ORDEN_PUBLICO', 'EDIFICIO_CATALOGO', 'FUNDACION']) await new Promise<void>((listo) => { if (api.bloqueDeDatos(k, listo)) listo(); });

const e = (t: string): string => t;
const viviendas = [1, 2, 3, 4].map((i) => ({ id: `v${i}`, tipo: 'vivienda', estado: 'activo' }));
const plaza = (x: Partial<Asentamiento> = {}): Asentamiento =>
  ({ id: 'as-1', nombre: 'Tebas', faccionId: 'f-1', nivel: 2, nivelActual: 2, posicion: { x: 5, y: 5 }, edificios: viviendas, almacen: {}, poblacion: { pesants: 30, artesanos: 10, nobleza: 0 }, nutricionPoblacion: 100, ...x }) as unknown as Asentamiento;
const contexto = (a: Asentamiento, cargo: 'gobernador' | null = null, p: object = {}) =>
  ({ proyeccion: { heroeId: 'h', faccionId: 'f-1', instante: 0, pueblos: [], caravanas: [], asentamientos: [a], facciones: [{ id: 'f-1', nivel: 1 }], heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: a.id } }, ...p }, asentamiento: a, cargo, escapar: e, refrescar: () => {}, resideAqui: true, cuerpo: null }) as never;

describe('pestaña Población', () => {
  test('crece: el sello dice Crece con su ritmo, las clases con su sitio y «Qué la está moviendo» sale plegada', () => {
    const h = htmlPoblacion(contexto(plaza()));
    expect(h).toContain('Crece');
    expect(h).toContain('almas por minuto');
    expect(h).toContain('30 de 60');
    expect(h).toContain('el nivel 3 pide');
    expect(h).toContain('Qué la está moviendo');
    expect(h).not.toMatch(/<details[^>]* open/);
    expect(h).toContain('Faltan');
  });

  test('con hambruna baja y marca lo que más frena', () => {
    const a = plaza({ nutricionPoblacion: 0, comida: { politica: 'normal', estado: 'hambruna', crecimiento: 0, enRecuperacion: true, mortalidad: true, umbralRecuperacion: 40 } as never });
    const h = htmlPoblacion(contexto(a));
    expect(h).toContain('Baja');
    expect(h).toContain('el que más frena: <b>Hambruna</b>');
    expect(h).toContain('vn-f clave');
  });

  test('sin crecer dice por qué', () => {
    const h = htmlPoblacion(contexto(plaza({ poblacion: { pesants: 60, artesanos: 40, nobleza: 0 } })));
    expect(h).toContain('No crece');
    expect(h).toContain('sin sitio');
  });

  test('«Construir una Vivienda» solo sale a quien puede construir', () => {
    expect(htmlPoblacion(contexto(plaza(), 'gobernador'))).toContain('data-construir-vivienda');
    expect(htmlPoblacion(contexto(plaza(), null))).not.toContain('data-construir-vivienda');
  });

  test('en el nivel más alto no hay «Subir de nivel ›»', () => {
    expect(htmlPoblacion(contexto(plaza({ nivel: 5, nivelActual: 5 })))).not.toContain('data-ir-subir');
    expect(htmlPoblacion(contexto(plaza()))).toContain('data-ir-subir');
  });
});

describe('pestaña Subir de nivel', () => {
  test('lleva la fila de niveles, el botón apagado con lo que falta y los requisitos con sus marcas', () => {
    const p = { heroeId: 'h', faccionId: 'f-1', pueblos: [] } as never;
    const h = htmlAscensoPlaza(p, plaza(), true, e);
    expect(h).toContain('vn-escalon');
    expect(h).toContain('Requisitos del nivel 3');
    expect(h).toMatch(/id="btn-solicitar-ascenso"[^>]* disabled/);
    expect(h).toMatch(/requisitos?<\/small>/);
    expect(h).toContain('✗');
  });

  test('quien no es Gobernador lo ve en el botón', () => {
    const h = htmlAscensoPlaza({ heroeId: 'h', faccionId: 'f-1', pueblos: [] } as never, plaza(), false, e);
    expect(h).toContain('solo el Gobernador');
  });
});

describe('Subir al nivel 2 y la cesta', () => {
  const p = { heroeId: 'h', faccionId: 'f-1', pueblos: [] } as never;
  const sube1 = (x: Partial<Asentamiento> = {}) => htmlAscensoPlaza(p, plaza({ nivel: 1, nivelActual: 1, poblacion: { pesants: 318, artesanos: 54, nobleza: 3 }, ...x }), true, e);

  test('pide la población total, con su barra y el reparto, y no una fila por clase', () => {
    const h = sube1();
    expect(h).toContain('Población');
    expect(h).toContain('375 / 400');
    expect(h).toContain('318 pesants · 54 artesanos · 3 nobles');
    expect(h).not.toContain('>Pesants<');
  });

  test('la cesta con un bien sin cubrir: su porcentaje, el bien en rojo y la fila sin cumplir', () => {
    const h = sube1({ cesta: { carne: 0.62 } });
    expect(h).toContain('La gente come su cesta');
    expect(h).toMatch(/vn-ficha falta"[^>]*>[^<]*Carne[^<]*<small>62 %/);
    expect(h).toContain('Aún no come entero: carne');
    expect(h).not.toContain('data-ir-orden');
  });

  test('con la cesta entera la fila se cumple, y los bienes de los niveles de abajo cuentan hasta el objetivo', () => {
    expect(sube1({ cesta: { carne: 1 } })).toContain('La plaza come entera la cesta');
    const h = htmlAscensoPlaza(p, plaza({ cesta: { carne: 1, pan: 1 } }), true, e);
    expect(h).toContain('Aún no come entero: queso');
    expect(h).toMatch(/Pan[^<]*<small>100 %/);
  });

  test('con población y sin cesta, la gente no ha comido nada de ella; sin población, lo comprueba el servidor', () => {
    expect(sube1()).toContain('Carne <small>0 %</small>');
    expect(sube1({ poblacion: undefined })).toContain('lo comprueba el servidor');
  });

  test('el botón del orden sale solo si el factor cesta es negativo', () => {
    const orden = (puntos: number) => ({ efectivo: 0, hacia: 0, sinTopeDeComida: 0, sinIncidentes: 0, estado: 'normalidad', factores: [{ id: 'cesta', puntos }], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1 });
    const h = sube1({ cesta: { carne: 0.5 }, ordenPublico: orden(-5) });
    expect(h).toContain('data-ir-orden');
    expect(h).toContain('resta <b>−5</b> de orden público');
    expect(sube1({ cesta: { carne: 0.5 }, ordenPublico: orden(0) })).not.toContain('data-ir-orden');
    expect(sube1({ cesta: { carne: 0.5 } })).not.toContain('data-ir-orden');
  });

  test('los edificios pedidos son cartas con su nombre y ✓ o ✗', () => {
    const h = sube1();
    expect(h).toContain('vn-cartas');
    expect(h).toMatch(/vn-carta falta"[^]*?<i aria-hidden="true">✗<\/i>/);
    const hecho = sube1({ edificios: [...viviendas, { id: 'l', tipo: 'lenera', estado: 'activo' }] as never });
    expect(hecho).toMatch(/vn-carta hecho"[^]*?<i aria-hidden="true">✓<\/i>/);
  });
});

describe('pestaña Fundación', () => {
  test('los cinco pasos con su sello, el pie que lanza y «En marcha»', () => {
    const h = htmlFundacionDePlaza(contexto(plaza()));
    expect((h.match(/<li class="(ok|falta)"/g) ?? []).length).toBe(5);
    expect(h).toContain('data-lanzar-fundacion');
    expect(h).toContain('En marcha · 0');
    expect(h).toContain('no tiene ninguna Caravana de Fundación');
  });

  test('el «!» de la pestaña sale con `fundacionLista`: sin coste en el almacén no está lista', () => {
    expect(fundacionLista(contexto(plaza()) as never)).toBe(false);
  });
});

describe('barraBronce', () => {
  test('es determinista y limita la fracción', () => {
    expect(barraBronce(0.5, true)).toBe(barraBronce(0.5, true));
    expect(barraBronce(7, false)).toBe(barraBronce(1, false));
    expect(barraBronce(Number.NaN, true)).toBe(barraBronce(0, true));
  });
});
