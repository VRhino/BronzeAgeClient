// Lo que ayuda y lo que estorba al héroe: herido, sin víveres y la medalla, y la medalla en Tu base, en los avisos y en el informe del combate.
import { create } from '@bufbuild/protobuf';
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { botones, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ItemInstancia } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import type { ContextoBase } from '../src/ui/baseComun';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const confirmar = vi.fn(async () => true);
vi.mock('../src/ui/dialogo', () => ({ confirmar }));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { Almacen } = await import('../src/contrato/almacen');
const { EPOCA_CONTRATO, proyectar } = await import('../src/motor/proyeccion');
const { efectosDelHeroe } = await import('../src/ui/efectosHeroe');
const { PESTANA_HEROE } = await import('../src/ui/panelHeroe');
const { avisarDeMedalla, historialDeAvisos, procesar, reiniciarAvisos } = await import('../src/ui/avisos');
const { htmlAvisos } = await import('../src/ui/ventanaAvisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { htmlParte } = await import('../src/ui/parteCombate');
const { fichaDeObjeto } = await import('../src/ui/clasesHeroe');
const { accionesDe, textoDeEfecto } = await import('../src/ui/objetosHeroe');

const MIN = 60_000;
beforeAll(async () => {
  for (const b of ['OBJETOS', 'CLASES_HEROE', 'HEROE', 'MILITAR', 'PROGRESION_HEROE', 'LIDERAZGO']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const medalla = (id: string, casilla: number, cantidad: number): ItemInstancia => ({ itemDefinitionId: `medalla_heroe_${id}`, casillaInventario: casilla, cantidad }) as ItemInstancia;
const tropa = (tipo: string, desertaEn?: number): object => ({ id: 'e', tropaId: 'honderos', nombre: 'Honderos', nivel: 1, cantidad: 10, contenedor: { tipo }, desertaEn });
const proy = (heroe: object = {}, instante = 0): ProyeccionJugador => ({
  heroeId: 'h', faccionId: '', instante, asentamientos: [], facciones: [], directorioFacciones: [], ejercitos: [], ejercitosAvistados: [], campamentosMercenarios: [], caravanas: [], asentamientosAvistados: [], asentamientosConocidos: [], heroesVisibles: [], batallas: [],
  heroe: {
    id: 'h', displayName: 'Ilar', nivel: 3, classDefinitionId: 'arco_lanza', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, liderazgoBase: 14, monedas: 0, puntosDeAtributoSinGastar: 0, atributosBase: { fuerza: 1, destreza: 1, armadura: 1, vitalidad: 1 },
    escuadrones: [], inventario: [medalla('grande', 0, 1), medalla('muy_pequena', 4, 6)], almacenObjetos: [], equipamiento: {}, experienciaHaciaSiguienteNivel: 1, ...heroe,
  },
}) as unknown as ProyeccionJugador;

describe('los efectos', () => {
  test('sano, comido y sin medalla: ninguno', () => {
    expect(efectosDelHeroe(proy({ heridoHasta: -1, medalla: { pct: 20, hasta: -1 }, escuadrones: [tropa('ejercito')] }))).toEqual([]);
  });

  test('de lo más urgente a lo menos, cada uno con lo que le queda', () => {
    const l = efectosDelHeroe(proy({ heridoHasta: 102_000, medalla: { pct: 20, hasta: 72 * MIN }, escuadrones: [tropa('ejercito', 150_000), tropa('ejercito', 125_500), tropa('campamento', 1)] }));
    expect(l.map((x) => [x.id, x.malo, x.queda])).toEqual([['herido', true, '1:42'], ['hambre', true, '2:06'], ['medalla', false, '1 h 12']]);
    expect(l.map((x) => +x.parte.toFixed(2))).toEqual([0.85, 0.42, 0.6]);
    expect(l[2]).toMatchObject({ dibujo: 'ob-medalla_heroe_pequena', nombre: '+20 % de experiencia' });
  });

  test('recién salido de una Facción, lo que falta para entrar en otra; vencida, nada', () => {
    expect(efectosDelHeroe(proy({ faccionLibreEn: 72 * MIN })).map((x) => [x.id, x.malo, x.queda])).toEqual([['espera', true, '1 h 12']]);
    expect(efectosDelHeroe(proy({ faccionLibreEn: 72 * MIN }, 73 * MIN))).toEqual([]);
  });
  test('sin moral ya desertan: no hay cuenta', () => {
    expect(efectosDelHeroe(proy({ escuadrones: [tropa('ejercito', -5)] }))[0]).toMatchObject({ queda: 'Huyen', parte: 0, texto: 'Tu tropa deserta minuto a minuto.' });
  });

  test('salen de lo que manda el motor: la moral que baja y la medalla que corre', () => {
    const almacen = new Almacen();
    const moral = (porMinuto: bigint): object => ({ valorEnT0: 60_000n, t0Ms: 30_000n, porMinuto });
    almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'h' }, version: 1n, entidades: [
      { cuerpo: { case: 'heroe', value: { id: 'h', escuadronesIds: ['e1', 'e2'], medallaExperienciaPct: 35, medallaVenceEnMs: 90_000n } } },
      ...([['e1', -20_000n], ['e2', 5_000n]] as const).map(([id, por]) => ({ cuerpo: { case: 'escuadron', value: { id, heroeId: 'h', tropaId: 'honderos', moral: moral(por) } } })),
    ] } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
    const { heroe } = proyectar({ almacen, bienvenida: { heroeId: 'h' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
    expect(heroe.escuadrones.map((s) => s.desertaEn)).toEqual([EPOCA_CONTRATO + 30_000 + 3 * MIN, undefined]);
    expect(heroe.medalla).toEqual({ pct: 35, hasta: EPOCA_CONTRATO + 90_000 });
  });
});

describe('la medalla en Tu base', () => {
  const abrir = (p: ProyeccionJugador) => {
    vi.stubGlobal('document', { querySelector: () => null, querySelectorAll: () => [] });
    const b = botones(), ejecutar = vi.fn(async (): Promise<string | null> => null), c = { proyeccion: p, cuerpo: b.cuerpo, ejecutar, irA: () => null, repintar: () => {}, ajustes: [] } as unknown as ContextoBase;
    PESTANA_HEROE.cablear(c);
    return { tocar: b.tocar, ejecutar, html: PESTANA_HEROE.pintar(c).html };
  };

  test('un botón por tipo, de la que menos da a la que más; pregunta antes de gastarla', async () => {
    const t = abrir(proy());
    expect([...t.html.matchAll(/data-medalla="(\d+)"/g)].map((m) => m[1])).toEqual(['4', '0']);
    expect(texto(t.html)).toContain('durante 2 horas de juego. +10 % 6 +50 % 1');
    confirmar.mockResolvedValueOnce(false);
    await t.tocar('data-medalla', '4');
    expect(t.ejecutar).not.toHaveBeenCalled();
    await t.tocar('data-medalla', '4');
    expect(confirmar).toHaveBeenLastCalledWith(textoDeEfecto(fichaDeObjeto('medalla_heroe_muy_pequena')!), expect.objectContaining({ titulo: '¿Usar la medalla?' }));
    await vi.waitFor(() => expect(t.ejecutar).toHaveBeenCalledWith('usarObjeto', { casilla: 4 }));
  });

  test('con una puesta, o donde no se usan, no se ofrecen', () => {
    const puesta = proy({ medalla: { pct: 50, hasta: 30 * MIN } }), fuera = proy({ ubicacion: { tipo: 'mapa' } });
    expect(abrir(puesta).html).not.toContain('data-medalla');
    expect(texto(abrir(puesta).html)).toContain('+50 % de experiencia');
    expect(abrir(fuera).html).not.toContain('data-medalla');
    expect(accionesDe(puesta, 'mochila', 4).map((a) => a.accion)).toEqual([]);
    expect(accionesDe(proy(), 'mochila', 4).map((a) => a.accion)).toEqual(['usar']);
  });
});

describe('los avisos y el informe', () => {
  beforeEach(() => { vi.stubGlobal('document', { querySelector: () => ({ classList: { toggle: () => {} } }) }); reiniciarAvisos(); });

  test('cuando se acaba lo dice una vez, con las que quedan y dónde usar otra', () => {
    avisarDeMedalla(proy({ medalla: { pct: 20, hasta: 5000 } }, 1000));
    avisarDeMedalla(proy({}, 5200));
    avisarDeMedalla(proy({}, 8000));
    expect(historialDeAvisos().map((a) => [a.titulo, a.texto])).toEqual([['Se acabó tu medalla', 'Tienes 7 más.']]);
    expect(htmlAvisos(proy())).toContain('Usar otra');
    expect(htmlAvisos(proy({ ubicacion: { tipo: 'mapa' } }))).not.toContain('Usar otra');
  });

  test('si deja de llegar sin haberse acabado, no dice nada', () => {
    avisarDeMedalla(proy({ medalla: { pct: 20, hasta: 50_000 } }, 1000));
    avisarDeMedalla(proy({}, 5200));
    expect(historialDeAvisos()).toEqual([]);
  });

  test('la experiencia de la batalla va a su informe, llegue antes o después', () => {
    estadoCliente.proyeccionUltima = proy();
    const xp = { codigo: 'heroe.experiencia_de_batalla', payload: { heroe: 1, ganada: 14_400, medalla: 2400 } }, cierre = { codigo: 'heroe.cierre_batalla', payload: { battleId: 'b', heroeId: 'h', ganaSuBando: 1, escuadras: [] } };
    const manda = (l: object[], momento: string): void => l.forEach((e, i) => procesar({ mensaje: '', version: i + 1, momento, ...e } as never, 'h', 'recuperado'));
    manda([xp, cierre], '2026-12-24T10:00:00.000Z');
    manda([cierre, xp], '2026-12-24T11:00:00.000Z');
    manda([cierre], '2026-12-24T12:00:00.000Z');
    const partes = historialDeAvisos().map((a) => texto(htmlParte(proy(), a.informe!)));
    expect(partes.map((t) => t.includes('+14,4 de experiencia 2,4 por tu medalla'))).toEqual([false, true, true]);
    estadoCliente.proyeccionUltima = null;
  });
});
