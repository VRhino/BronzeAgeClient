// Cebada, sésamo y una receta por bodega y prensa (motor b55e90f) en el cliente, con los datos de juego de verdad (`pruebas/plaza/datos.json`,
// sacado de Docs/Mechanics del motor): los tres recursos nuevos, el desbloqueo de cultivos por Facción, la capa de fertilidad de cada cultivo, la
// receta de la bodega y la prensa con su selector y el tope de tres por plaza.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { botones, contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, Edificio, PuebloDeMapa } from '../src/tiposDominio';
import type { MapaGenerado } from '../src/terreno';
import { ArtefactoDeMundoSchema, EncodingRaster } from '../src/contrato/gen/bronzeage/v1/world_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { construibles } = await import('../src/ui/panelObras');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { explicarError } = await import('../src/ui/erroresServidor');
const { RECURSO_NOMBRE, RECURSO_ICONO, RECURSO_COLOR, RECURSOS_POR_INDICE } = await import('../src/paletas');
const { cablearCarta, htmlCarta } = await import('../src/ui/cartaEdificio');
const { htmlTalleres } = await import('../src/ui/panelAlmacen');
const { htmlTooltipEdificio } = await import('../src/ui/vistaCiudad');
const { recetasElegibles, recetasDistintas } = await import('../src/ui/recetasUnicas');
const { historialDeAvisos, procesar } = await import('../src/ui/avisos');
const { produce, nivelAlcanzadoEnLaFaccion, cultivosPosibles, sitiosDeLaPlaza, capaQueFalta } = await import('../src/ui/pueblos');
const { sitiosDeAldea, fertilidadEn } = await import('../src/mundo/fertilidad');
const { mapaDesdeArtefacto } = await import('../src/mundo/artefacto');
const { htmlCapas, htmlVista } = await import('../src/ui/capasMapa');
const { cultivoDeLaCapa, fijarCapa, fijarCultivoDeLaCapa } = await import('../src/mundo/capasDelMapa');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

type Estado = Edificio['estado'];
const edificio = (id: string, tipo: string, extra: Partial<Edificio> = {}): Edificio => ({ id, tipo, estado: 'activo' as Estado, nivelInterno: 1, posicion: { x: 0, y: 0 }, ...extra }) as Edificio;
const plaza = (nivel: number, edificios: Edificio[] = [], nivelActual = nivel): Asentamiento =>
  ({ id: 'as-1', faccionId: 'f-1', nivel, nivelActual, posicion: { x: 50, y: 50 }, cargos: { gobernadorId: 'h' }, almacen: { madera: { cantidad: 9000 }, piedra: { cantidad: 9000 } }, edificios }) as unknown as Asentamiento;

describe('los tres recursos nuevos', () => {
  test('tienen nombre, icono y color, y su índice en los hechos es el del motor', () => {
    for (const r of ['cebada', 'cerveza', 'sesamo']) {
      expect(RECURSO_NOMBRE[r]).toBeTruthy();
      expect(RECURSO_ICONO[r]).toBeTruthy();
      expect(RECURSO_COLOR[r]).toBeTruthy();
    }
    expect(RECURSO_NOMBRE.sesamo).toBe('Sésamo');
    // y el aceite de sésamo, el 42 (motor c82d6ed)
    expect(RECURSOS_POR_INDICE).toHaveLength(47);
    // y los cinco raros detrás, del 42 al 46 (motor asentamiento/src/recurso.rs)
    expect(RECURSOS_POR_INDICE.slice(42)).toEqual(['alumbre', 'cobreArsenical', 'casiteritaPura', 'hierroMeteorico', 'pielDeToro']);
    expect(RECURSOS_POR_INDICE.slice(38, 42)).toEqual(['cebada', 'cerveza', 'sesamo', 'aceiteSesamo']);
    expect([RECURSO_NOMBRE.aceite, RECURSO_NOMBRE.aceiteSesamo]).toEqual(['Aceite de oliva', 'Aceite de sésamo']);
    expect(RECURSO_ICONO.aceiteSesamo && RECURSO_COLOR.aceiteSesamo).toBeTruthy();
    expect([RECURSOS_POR_INDICE[34], RECURSOS_POR_INDICE[35]]).toEqual(['uva', 'aceituna']);
  });

  test('los iconos de los cultivos y sus productos no se repiten con los de otros recursos', () => {
    const iconos = Object.values(RECURSO_ICONO);
    for (const r of ['cebada', 'cerveza', 'sesamo']) expect(iconos.filter((i) => i === RECURSO_ICONO[r])).toHaveLength(1);
  });
});

describe('las aldeas de cebada y de sésamo, desbloqueadas por la Facción', () => {
  const aldea = (cultivo: string): PuebloDeMapa => ({ id: 'pueblo-1', tipo: 'aldeaAgricola', madreId: 'as-1', propio: true, posicion: { x: 0, y: 0 }, almacen: {}, capacidad: 1000, cultivo }) as PuebloDeMapa;
  /** Los cultivos que se ofrecen al marcar una aldea desde una madre de nivel 1, con otras plazas de esos niveles (alcanzado, operativo y Facción). */
  const cultivos = (otras: { nivel: number; nivelActual?: number; faccionId?: string }[]): string[] => {
    const a = plaza(1);
    const avistadas = otras.map((o, i) => ({ id: `as-${i + 2}`, faccionId: o.faccionId ?? 'f-1', nivel: o.nivel, posicion: { x: 300, y: 300 }, zona: [] }));
    const proyeccion = { heroeId: 'h', faccionId: 'f-1', facciones: [], asentamientos: [a], asentamientosAvistados: avistadas, pueblos: [], obrasDeMapa: [], avanzadas: [], caravanas: [] } as unknown as ProyeccionJugador;
    return cultivosPosibles(proyeccion, a).map((x) => x.id);
  };

  test('dan su cultivo, sin rebaño', () => {
    expect(produce(aldea('cebada'))).toEqual(['cebada']);
    expect(produce(aldea('sesamo'))).toEqual(['sesamo']);
  });

  test('una madre de nivel 1 ofrece la vid y la cebada si otra plaza de la Facción llegó al 3, y el olivo y el sésamo si llegó al 4', () => {
    // la ganadera (motor 3d05872) sale desde el nivel 1, la última
    expect(cultivos([])).toEqual(['trigo', 'ganado']);
    expect(cultivos([{ nivel: 2 }])).toEqual(['trigo', 'ganado']);
    expect(cultivos([{ nivel: 3 }])).toEqual(['trigo', 'vid', 'cebada', 'ganado']);
    expect(cultivos([{ nivel: 2 }, { nivel: 4 }])).toEqual(['trigo', 'vid', 'oliva', 'cebada', 'sesamo', 'ganado']);
  });

  test('cuenta el nivel alcanzado, no el operativo, y solo las plazas de la Facción', () => {
    expect(cultivos([{ nivel: 4, nivelActual: 2 }])).toEqual(['trigo', 'vid', 'oliva', 'cebada', 'sesamo', 'ganado']);
    expect(cultivos([{ nivel: 5, faccionId: 'f-9' }])).toEqual(['trigo', 'ganado']);
    const a = plaza(3, [], 1);
    expect(nivelAlcanzadoEnLaFaccion({ asentamientos: [a], asentamientosAvistados: [] } as unknown as ProyeccionJugador, a)).toBe(3);
  });

  test('el rechazo dice que lo que falta es una plaza de la Facción con el nivel', () => {
    expect(explicarError('pueblo.cultivo_bloqueado')).toContain('Ninguna plaza de tu Facción');
  });
});

describe('la tierra de la cebada y del sésamo', () => {
  // 10×10 celdas de 1 u, todo tierra firme: la cebada en la mitad de la izquierda y el sésamo en la de abajo.
  const capa = (valor: (c: number, f: number) => number) => ({ columnas: 10, filas: 10, celda: 1, datos: Uint8Array.from({ length: 100 }, (_, i) => valor(i % 10, Math.floor(i / 10))) });
  const mapa = { rasters: { terreno: capa(() => 3), fertilidad: capa(() => 0), fertilidadCebada: capa((c) => (c < 5 ? 200 : 0)), fertilidadSesamo: capa((_, f) => (f >= 5 ? 150 : 0)) } } as unknown as MapaGenerado;
  const zona = { centro: { x: 5, y: 5 }, radio: 4 };

  test('cada una mira su capa', () => {
    const cebada = sitiosDeAldea(mapa, zona, [], 0.3, 1, 'cebada')!;
    expect(cebada.validos.length).toBeGreaterThan(0);
    expect(cebada.validos.every((q) => q.x < 5)).toBe(true);
    const sesamo = sitiosDeAldea(mapa, zona, [], 0.3, 1, 'sesamo')!;
    expect(sesamo.validos.every((q) => q.y >= 5)).toBe(true);
    expect(fertilidadEn(mapa, { x: 2.5, y: 2.5 }, 'cebada')).toBeCloseTo(200 / 255);
    expect(fertilidadEn(mapa, { x: 2.5, y: 2.5 }, 'sesamo')).toBe(0);
  });

  test('en Territorio, los cuadritos de la aldea nueva son los de su cultivo, y sin su capa se dice (0.194.0)', () => {
    const a = { ...plaza(3), posicion: { x: 5, y: 5 }, zonaReal: [[{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]] } as Asentamiento;
    // la plaza no cuenta como ocupada: la zona del banco es de 10 u y la aldea guarda 15 a una plaza (23-11)
    const p = { heroeId: 'h', faccionId: 'f-1', facciones: [], asentamientos: [], asentamientosAvistados: [], pueblos: [], obrasDeMapa: [], avanzadas: [], caravanas: [] } as unknown as ProyeccionJugador;
    estadoCliente.mapaCache = { mapa } as never;
    const cebada = sitiosDeLaPlaza(p, a, 'cebada')!;
    expect(cebada.validos.length).toBeGreaterThan(0);
    expect(cebada.validos.every((q) => q.x < 5)).toBe(true);
    expect(sitiosDeLaPlaza(p, a, 'trigo')!.validos).toHaveLength(0);
    expect(capaQueFalta('cebada')).toBe('');
    expect(capaQueFalta('vid')).toContain('no trae la fertilidad de la vid');
    estadoCliente.mapaCache = null as never;
  });

  test('el artefacto del mundo trae sus dos capas (23 y 24)', () => {
    const raster = (v: number) => ({ columnas: 2, filas: 2, tamanoCelda: 1000, encoding: EncodingRaster.ENCODING_U8, datos: Uint8Array.from([v, v, v, v]) });
    const m = mapaDesdeArtefacto(create(ArtefactoDeMundoSchema, { fertilidadCebada: raster(7), fertilidadSesamo: raster(9) }));
    expect(m.rasters?.fertilidadCebada?.datos[0]).toBe(7);
    expect(m.rasters?.fertilidadSesamo?.datos[3]).toBe(9);
  });
});

describe('la capa de fertilidad, por cultivo', () => {
  test('una casilla por cultivo desbloqueado, y se recuerda el elegido (0.192.0)', () => {
    const cinco = ['trigo', 'vid', 'oliva', 'cebada', 'sesamo'] as const;
    const html = htmlCapas(0.3, cinco);
    expect([...html.matchAll(/data-capa-fertilidad=/g)]).toHaveLength(5);
    fijarCultivoDeLaCapa('sesamo');
    expect(cultivoDeLaCapa()).toBe('sesamo');
    fijarCapa('fertilidad', true);
    expect(htmlCapas(0.3, cinco)).toContain('data-capa-fertilidad="sesamo" checked');
    // sin el sésamo desbloqueado no sale su casilla, y la capa pinta el trigo
    expect(htmlCapas(0.3, ['trigo', 'vid'])).not.toContain('data-capa-fertilidad="sesamo"');
    expect(htmlCapas(0.3, ['trigo', 'vid'])).toContain('data-capa-fertilidad="trigo" checked');
    // la ventana «Vista» del mundo enseña lo mismo
    expect(htmlVista(0.3, cinco)).toContain('data-ver-cultivo="sesamo" aria-pressed="true"');
    expect(htmlVista(0.3, ['trigo', 'vid'])).toContain('data-ver-cultivo="trigo" aria-pressed="true"');
    fijarCapa('fertilidad', false);
    fijarCultivoDeLaCapa('trigo');
  });

  test('de serie, solo el trigo', () => {
    const html = htmlCapas(0.3);
    expect([...html.matchAll(/data-capa-fertilidad=/g)]).toHaveLength(1);
    expect(html).toContain('Fertilidad del trigo');
  });
});

describe('la receta de la bodega y la prensa', () => {
  const bodega = (id: string, extra: Partial<Edificio> = {}) => edificio(id, 'bodega', extra);
  const prensa = (id: string, extra: Partial<Edificio> = {}) => edificio(id, 'prensa', extra);
  type Contexto = Parameters<typeof htmlCarta>[0];
  const carta = (a: Asentamiento, e: Edificio, cargo: Contexto['cargo'] = 'gobernador'): string => htmlCarta(contextoDe(a, {}, { cargo }), e, false);
  /** La carta con la lista de recetas abierta: las que se pueden elegir y su HTML. */
  const recetas = (a: Asentamiento, e: Edificio, adoptadas?: string[]): { html: string; elegibles: string[] } => {
    const { cuerpo, tocar } = botones(), c = contextoDe(a, { tecnologia: adoptadas && { propias: { adoptadas } } } as never, { cuerpo });
    cablearCarta(c, e, () => {}, null);
    tocar('data-cambiar-receta');
    const html = htmlCarta(c, e, false);
    tocar('data-cambiar-receta');
    return { html, elegibles: [...html.matchAll(/data-receta-nueva="(\w+)" aria-pressed="false">/g)].map((m) => m[1]!) };
  };

  test('la bodega trabaja una bebida en los niveles 3 y 4 y dos en el 5; la prensa, siempre una fuente', () => {
    expect([3, 4, 5].map((n) => recetasDistintas('bodega', n))).toEqual([1, 1, 2]);
    expect([4, 5].map((n) => recetasDistintas('prensa', n))).toEqual([1, 1]);
  });

  test('sin elegir, la bodega hace vino y la prensa aceite de aceituna; con cargo y sola en la plaza, se puede cambiar', () => {
    const b = bodega('ed-1'), p = prensa('ed-2', { receta: 'aceiteSesamo' });
    expect(carta(plaza(3, [b]), b)).toContain('data-nombre="vino"');
    expect(carta(plaza(3, [b]), b)).toContain('data-cambiar-receta');
    expect(recetas(plaza(3, [b]), b).elegibles).toEqual(['cerveza']);
    expect(carta(plaza(4, [p]), p, 'maestroObras')).toContain('data-nombre="aceite de sésamo"');
    expect(recetas(plaza(4, [p]), p).elegibles).toEqual(['aceite']);
  });

  test('sin cargo se ve la receta, pero no el botón de cambiarla', () => {
    const b = bodega('ed-1', { receta: 'cerveza' }), html = carta(plaza(3, [b]), b, null);
    expect(html).toContain('data-nombre="cerveza"');
    expect(html).not.toContain('data-cambiar-receta');
  });

  test('con dos bodegas en el nivel 3 o 4 no se puede cambiar ninguna, y se dice por qué; en el 5, sí', () => {
    const [b1, b2] = [bodega('ed-1'), bodega('ed-2')];
    for (const nivel of [3, 4]) {
      const { html, elegibles } = recetas(plaza(nivel, [b1, b2]), b1);
      expect(elegibles).toEqual([]);
      expect(html).toContain('En este nivel de plaza, todos hacen lo mismo');
      expect(html).toContain('Cabe 1 receta distinta en la plaza a la vez.');
    }
    expect(recetas(plaza(5, [b1, b2]), b1).elegibles).toEqual(['cerveza']);
  });

  test('las prensas sacan todas el aceite de la misma fuente, también en el nivel 5', () => {
    const [p1, p2] = [prensa('ed-1'), prensa('ed-2')];
    expect(recetasElegibles(plaza(5, [p1, p2]), p1)).toEqual([]);
    expect(recetasElegibles(plaza(5, [p1]), p1)).toEqual(['aceiteSesamo']);
  });

  test('las obras en marcha cuentan para el tope de recetas distintas', () => {
    const [b1, b2] = [bodega('ed-1'), bodega('ed-2', { estado: 'en_construccion' })];
    expect(recetasElegibles(plaza(4, [b1, b2]), b1)).toEqual([]);
  });

  test('una receta parada lo dice, y deja volver a la que trabaja la plaza', () => {
    const [b1, b2] = [bodega('ed-1', { receta: 'vino' }), bodega('ed-2', { receta: 'cerveza', recetaParada: true })];
    const a = plaza(5, [b1, b2], 4);
    expect(texto(carta(a, b2))).toContain('Parado. Con la plaza en este nivel no caben tantas recetas distintas en las bodegas.');
    expect(recetas(a, b2).elegibles).toEqual(['vino']);
    expect(htmlTooltipEdificio({ produccionDeAsentamiento: [] } as unknown as ProyeccionJugador, b2)).toContain('Parado por el nivel de la plaza');
  });

  test('el molino no elige receta', () => {
    const m = edificio('ed-1', 'molino');
    expect(carta(plaza(3, [m]), m)).not.toContain('data-cambiar-receta');
  });

  test('en «Talleres» sale solo la receta activa de cada bodega, y la parada, como parada', () => {
    const con = (...e: Edificio[]): string => texto(htmlTalleres(contextoDe({ ...plaza(5, e), almacen: { uva: { cantidad: 99 }, cebada: { cantidad: 99 }, sesamo: { cantidad: 99 }, aceituna: { cantidad: 99 } } } as never)).html);
    expect(con(bodega('ed-1'))).toMatch(/^Bodega /);
    expect(con(bodega('ed-1'), bodega('ed-2', { receta: 'cerveza' }))).toMatch(/Bodega: vino .*Bodega: cerveza/);
    expect(con(bodega('ed-1'), bodega('ed-2', { receta: 'cerveza', recetaParada: true }))).toContain('Parado: con la plaza en este nivel no caben tantas recetas distintas');
  });

  test('el aviso del hecho nombra el recurso producido, por su índice', () => {
    const hecho = (insumo: number, version: number) => procesar({ codigo: 'construccion.receta_elegida', mensaje: '', version, asentamientoId: 'as-1', payload: { insumo } }, 'h', 'recuperado');
    const antes = historialDeAvisos().length;
    hecho(RECURSOS_POR_INDICE.indexOf('cerveza'), 9001);
    hecho(RECURSOS_POR_INDICE.indexOf('aceiteSesamo'), 9002);
    const textos = historialDeAvisos().slice(0, historialDeAvisos().length - antes).map((x) => x.texto);
    expect(textos.some((t) => t.includes('cerveza'))).toBe(true);
    expect(textos.some((t) => t.includes('aceite de sésamo'))).toBe(true);
  });

  test('una armería ofrece las recetas que puede hacer, sin tope de recetas distintas, y dice qué pide cada una de las otras', () => {
    const [a1, a2] = [edificio('ed-1', 'armeria', { nivelInterno: 3 }), edificio('ed-2', 'armeria', { nivelInterno: 3, receta: 'armaMadera' })], a = plaza(3, [a1, a2]);
    const { html, elegibles } = recetas(a, a1, ['metalurgia_cobre']);
    expect(elegibles).toEqual(['armaCobre', 'armaduraBasica', 'armaduraIntermedia']); // a1 sin elegir trabaja el arma de madera (la primera del nivel 1, como el motor)
    expect(html.match(/<em>Pide /g)).toHaveLength(6);
    expect(html).not.toContain('Caben');
    // sin dato de tecnologías, todas menos la que además pide un edificio
    expect(recetas(a, a1).elegibles).toHaveLength(8);
  });
});

describe('tres bodegas y tres prensas por plaza', () => {
  const ofrece = (a: Asentamiento, tipo: string): boolean => {
    estadoCliente.proyeccionUltima = { faccionId: 'f-1', facciones: [{ id: 'f-1', nombre: 'Uno', nivel: 1, prestigio: 0, capitalId: 'as-1' }], tecnologiasAdoptadas: [] } as unknown as ProyeccionJugador;
    return construibles(a, 'gobernador').some((x) => x.tipo === tipo);
  };

  test('con dos se ofrece la tercera; con tres, de cualquier estado, no se ofrece la cuarta', () => {
    for (const tipo of ['bodega', 'prensa']) {
      expect(ofrece(plaza(5, [edificio('ed-1', tipo), edificio('ed-2', tipo)]), tipo)).toBe(true);
      expect(ofrece(plaza(5, [edificio('ed-1', tipo), edificio('ed-2', tipo, { estado: 'en_construccion' }), edificio('ed-3', tipo, { estado: 'en_cola' })]), tipo)).toBe(false);
    }
  });

  test('los rechazos nuevos tienen su texto', () => {
    for (const codigo of ['obra.tope_por_plaza', 'receta.no_se_elige', 'receta.desconocida', 'receta.tope_por_plaza', 'edificio.desconocido']) {
      expect(explicarError(codigo)).not.toBe(codigo);
    }
  });
});
