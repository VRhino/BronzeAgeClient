// El orden público en el cliente (0.261.18, contrato 0.65.0): lo que llega del motor se proyecta, la placa de la barra, la pestaña Orden (factores y tope de comida),
// los chips de Políticas y Guarnición y qué cambios de tramo avisan y a quién. Sin DOM.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import datos from './plaza/datos.json';
import type { Asentamiento, OrdenPublico } from '../src/tiposDominio';
import { AsentamientoSchema, FactorDeOrdenSchema, OrdenPublicoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';

const BLOQUE = {
  deterioroPorMinuto: 0.1, recuperacionPorMinuto: 0.05, politicas: { presion_fiscal: -20, plazas_mayores: 10 },
  estados: [
    { id: 'prosperidad', desde: 80 }, { id: 'estabilidad', desde: 50 }, { id: 'normalidad', desde: 20 }, { id: 'tension', desde: -10 }, { id: 'descontento', desde: -40 },
    { id: 'insurgencia', desde: -70 }, { id: 'rebelion', desde: -99.999 }, { id: 'colapso', desde: -100 },
  ],
  descontento: { tramos: [{ desde: -10, tope: 0 }, { desde: -25, tope: 1 }, { desde: -40, tope: 2 }, { desde: -70, tope: 4 }, { desde: -100, tope: 6 }], puntosPorCampamento: -5, puntosMaximo: -30 },
};
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ ...datos, documentos: { ...datos.documentos, Orden_Publico: { ORDEN_PUBLICO: BLOQUE } } }) })));
const almacenamiento = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => almacenamiento.get(k) ?? null, setItem: (k: string, v: string) => void almacenamiento.set(k, v), removeItem: (k: string) => void almacenamiento.delete(k) });

const { bloqueDeDatos } = await import('../src/apiCliente');
const { plazaDeContrato } = await import('../src/motor/proyeccion');
const { avisoDeTramo, chipAutoridad, chipOrdenDePolitica, filasDeOrden, htmlPestanaOrden, htmlPlacaOrden, textoDeEfectoDelTramo, textoDeOrden, topeDeComida } = await import('../src/ui/ordenPublico');
const { historialDeAvisos, procesar } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); });
});

const e = (s: string): string => s;
const orden = (o: Partial<OrdenPublico>): OrdenPublico => ({
  efectivo: 30, hacia: 30, sinTopeDeComida: 30, sinIncidentes: 30, estado: 'normalidad', factores: [], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1, ...o,
});
const plaza = (o: Partial<OrdenPublico> | null, extra: Partial<Asentamiento> = {}): Asentamiento => ({ id: 'as-1', nombre: 'Micenas', faccionId: 'f', nivel: 3, edificios: [], ...(o ? { ordenPublico: orden(o) } : {}), ...extra }) as Asentamiento;

describe('proyección', () => {
  test('las milésimas pasan a puntos y los ppm a multiplicadores; sin orden, nada', () => {
    const pb = create(AsentamientoSchema, {
      id: 'as-1',
      ordenPublico: create(OrdenPublicoSchema, {
        efectivo: -28_500n, hacia: -35_000n, sinTopeDeComida: 15_000n, sinIncidentes: -30_000n, estado: 'descontento', guarnicion: 62_000n, guarnicionRequerida: 90_000n, factorProduccion: 950_000n, factorDemografico: 900_000n,
        factores: [create(FactorDeOrdenSchema, { id: 'hambre', puntos: -45_000n })],
      }),
    });
    const o = plazaDeContrato(pb, 0).asentamiento.ordenPublico!;
    expect(o).toEqual({ efectivo: -28.5, hacia: -35, sinTopeDeComida: 15, sinIncidentes: -30, estado: 'descontento', guarnicion: 62, guarnicionRequerida: 90, factorProduccion: 0.95, factorDemografico: 0.9, factores: [{ id: 'hambre', puntos: -45 }] });
    expect(plazaDeContrato(create(AsentamientoSchema, { id: 'as-2' }), 0).asentamiento.ordenPublico).toBeUndefined();
  });
});

describe('textos', () => {
  test('la cifra lleva signo y el menos de verdad', () => {
    expect([textoDeOrden(-28.4), textoDeOrden(30), textoDeOrden(0), textoDeOrden(-0.2)]).toEqual(['−28', '+30', '0', '0']);
  });

  test('el efecto del tramo sale de los factores del motor y la comida no se toca', () => {
    expect(textoDeEfectoDelTramo(orden({ factorProduccion: 0.95, factorDemografico: 0.9 }))).toBe('Talleres y extractores −5 % · crecimiento −10 % · la comida no se toca');
    expect(textoDeEfectoDelTramo(orden({ factorProduccion: 1.1, factorDemografico: 1.15 }))).toBe('Talleres y extractores +10 % · crecimiento +15 % · la comida no se toca');
    expect(textoDeEfectoDelTramo(orden({}))).toBe('Sin efecto en la producción ni en el crecimiento · la comida no se toca');
  });

  test('cada factor con su nombre de jugador, la base como lo que queda, y adónde ir', () => {
    const a = plaza({
      efectivo: -18, hacia: -25, sinTopeDeComida: -25, guarnicion: 30, guarnicionRequerida: 90,
      factores: [{ id: 'hambre', puntos: -25 }, { id: 'politica:presion_fiscal', puntos: -20 }, { id: 'mantenimiento', puntos: -25 }, { id: 'guarnicion', puntos: 10 }, { id: 'aedas', puntos: 5 }],
    }, { comida: { estado: 'moderada' } as never, nivelActual: 2, politicasActivas: [{ id: 'x', politicaId: 'presion_fiscal', cargo: 'tesorero', activadaEn: 0, expiraEn: 1 }] });
    const filas = filasDeOrden(a);
    expect(filas.map((f) => [f.id, f.nombre, f.puntos])).toEqual([
      ['base', 'Base de la plaza', 30], ['hambre', 'Escasez moderada', -25], ['politica:presion_fiscal', 'Presión Fiscal', -20], ['mantenimiento', 'Mantenimiento', -25],
      ['guarnicion', 'Guarnición', 10], ['aedas', 'Aedas residentes', 5],
    ]);
    expect(filas.find((f) => f.id === 'guarnicion')!.detalle).toBe('autoridad 30 de 90');
    expect(filas.find((f) => f.id === 'politica:presion_fiscal')!.detalle).toBe('política del Tesorero');
    expect(filas.find((f) => f.id === 'mantenimiento')!.detalle).toBe('rinde como nivel 2');
    expect(filas.find((f) => f.id === 'hambre')!.ir).toEqual(['estado:consumo', 'Consumo']);
  });
});

describe('el tope de comida', () => {
  const conHambre = plaza({ efectivo: -42, hacia: -50, sinTopeDeComida: 15, estado: 'insurgencia', factores: [{ id: 'hambre', puntos: -70 }] }, { comida: { estado: 'hambruna' } as never });

  test('solo sale cuando frena: hacia por debajo de lo que sumaría', () => {
    expect(topeDeComida(conHambre)).toEqual({ suma: 15, maximo: -50, estado: 'hambruna' });
    expect(topeDeComida(plaza({ hacia: -25, sinTopeDeComida: -25 }))).toBeNull();
    expect(topeDeComida(plaza(null))).toBeNull();
  });

  test('la pestaña dice «lo de arriba suma» y el máximo solo cuando frena, y nunca «objetivo»', () => {
    const frena = htmlPestanaOrden(conHambre, e);
    expect(frena).toContain('Lo de arriba suma <s>+15</s>');
    expect(frena).toContain('con hambruna el orden no pasa de −50');
    const libre = htmlPestanaOrden(plaza({ efectivo: -18, hacia: -25, sinTopeDeComida: -25, estado: 'descontento' }), e);
    expect(libre).not.toContain('Lo de arriba suma');
    expect(libre).toContain('Ahora está en −18 y baja 6 por hora hasta llegar.');
    expect(frena.toLowerCase() + libre.toLowerCase()).not.toContain('objetivo');
    expect(libre).toContain('llega a <b>−25</b> en <b>~70 min</b>');
  });

});

describe('la placa de la barra', () => {
  test('el letrero va al lado contrario de la etiqueta: derecha si el orden es negativo, izquierda si no', () => {
    expect(htmlPlacaOrden(plaza({ efectivo: -28, hacia: -35, estado: 'descontento' }))).toContain('tit-der');
    expect(htmlPlacaOrden(plaza({ efectivo: 86, hacia: 86, estado: 'prosperidad' }))).not.toContain('tit-der');
  });

  test('lleva la cifra con signo, el color del tramo y abre la pestaña Orden; sin orden no hay placa', () => {
    const h = htmlPlacaOrden(plaza({ efectivo: -28, hacia: -35, estado: 'descontento' }));
    expect(h).toContain('>−28</text>');
    expect(h).toContain('--acento:#df8530');
    expect(h).toContain('data-abrir-orden');
    expect(htmlPlacaOrden(plaza(null))).toBe('');
  });
});

describe('chips', () => {
  test('política: −20 en Presión Fiscal, +10 en Plazas Mayores, nada en las demás', () => {
    expect(chipOrdenDePolitica('presion_fiscal', e)).toContain('malo');
    expect(chipOrdenDePolitica('presion_fiscal', e)).toContain('−20');
    expect(chipOrdenDePolitica('plazas_mayores', e)).toContain('+10');
    expect(chipOrdenDePolitica('comercio_abierto', e)).toBe('');
  });

  test('guarnición: los puntos del factor y la autoridad en el tooltip; en nivel 1, apagado con candado y motivo', () => {
    const n2 = chipAutoridad(plaza({ guarnicion: 62, guarnicionRequerida: 90, factores: [{ id: 'guarnicion', puntos: 21 }] }), e);
    expect(n2).toContain('+21');
    expect(n2).toContain('autoridad 62 de 90');
    expect(n2).not.toContain('apag');
    const n1 = chipAutoridad(plaza({ guarnicionRequerida: 0 }), e);
    expect(n1).toContain('apag');
    expect(n1).toContain('🔒');
    expect(n1).toContain('En nivel 1 la guarnición no da orden');
    expect(chipAutoridad(plaza(null), e)).toBe('');
  });
});

describe('avisos', () => {
  test('empeora y entra en Descontento, Insurgencia, Rebelión o Colapso: avisa', () => {
    expect(avisoDeTramo(3, 4, 'Micenas')).toContain('Micenas cae en Descontento');
    expect(avisoDeTramo(4, 5, 'Micenas')).toContain('Insurgencia');
    expect(avisoDeTramo(5, 6, 'Micenas')).toContain('Rebelión');
    expect(avisoDeTramo(6, 7, 'Micenas')).toContain('Colapso');
    expect(avisoDeTramo(1, 4, 'Micenas')).toContain('Descontento');
  });

  test('mejora y vuelve a Tensión o mejor desde Descontento o peor: avisa', () => {
    expect(avisoDeTramo(4, 3, 'Micenas')).toBe('Micenas se recupera: vuelve a Tensión.');
    expect(avisoDeTramo(7, 2, 'Micenas')).toBe('Micenas se recupera: vuelve a Normalidad.');
  });

  test('los demás cambios no avisan', () => {
    for (const [antes, ahora] of [[0, 1], [1, 2], [2, 3], [3, 2], [2, 1], [1, 0], [5, 4], [7, 6], [6, 5], [7, 4], [4, 4]]) expect(avisoDeTramo(antes!, ahora!, 'Micenas'), `${antes}→${ahora}`).toBeNull();
  });

  test('solo si estás dentro de la plaza o tienes cargo en ella', () => {
    const plazas = [{ id: 'as-1', nombre: 'Micenas', cargos: {} }];
    const propias = [{ id: 'as-2', nombre: 'Kea', cargos: { tesoreroId: 'h' } }];
    estadoCliente.proyeccionUltima = { heroeId: 'h', heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' } }, asentamientos: plazas, plazasPropias: propias, asentamientosAvistados: [{ id: 'as-3', nombre: 'Tirinto' }] } as never;
    const hecho = (version: number, asentamientoId: string) => procesar({ codigo: 'orden.tramo_cambio', mensaje: '', version, asentamientoId, payload: { plaza: 1, antes: 3, ahora: 4 } }, 'h', 'recuperado');
    const antes = historialDeAvisos().length;
    hecho(1, 'as-1'); // dentro
    hecho(2, 'as-2'); // con cargo, fuera
    hecho(3, 'as-3'); // ni lo uno ni lo otro
    const nuevos = historialDeAvisos().slice(0, historialDeAvisos().length - antes);
    expect(nuevos.map((x) => x.texto).sort()).toEqual(['Kea cae en Descontento: produce y crece menos.', 'Micenas cae en Descontento: produce y crece menos.']);
    expect(nuevos.every((x) => x.categoria === 'orden' && x.titulo === 'Orden público' && !x.urgente)).toBe(true);
    estadoCliente.proyeccionUltima = null;
  });
});
