// Tu base sin DOM: las tropas (huestes, formación, orden de combate) y el equipo (lo que se puede hacer con cada pieza).
import { create } from '@bufbuild/protobuf';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Escuadron, ItemInstancia } from '../src/tiposDominio';
import { AmbitoTipo } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { MensajeDeServidorSchema, type MensajeDeServidor } from '../src/contrato/gen/bronzeage/v1/session_pb';
import type { ContextoBase, PestanaDeBase } from '../src/ui/baseComun';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { Almacen } = await import('../src/contrato/almacen');
const { proyectar } = await import('../src/motor/proyeccion');
const { PESTANA_TROPAS } = await import('../src/ui/baseTropas');
const { persona } = await import('../src/ui/ventanaPlaza');
const { PESTANA_EQUIPO } = await import('../src/ui/baseEquipo');

beforeAll(async () => {
  for (const b of ['TROPAS_RECLUTABLES', 'OBJETOS', 'CLASES_HEROE', 'FORMACIONES', 'MILITAR']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const escuadra = (id: string, x: Partial<Escuadron> = {}): Escuadron => ({ id, tropaId: 'honderos', nombre: 'Honderos', cantidad: 20, nivel: 5, experiencia: 220, moral: 80, costeLiderazgo: 6, contenedor: { tipo: 'campamento' }, ...x }) as Escuadron;
const pieza = (id: string, casilla: number, cantidad = 1): ItemInstancia => ({ itemDefinitionId: id, casillaInventario: casilla, cantidad }) as ItemInstancia;
const proy = (heroe: object = {}, x: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f', instante: 0, asentamientos: [{ id: 'as-1', nombre: 'Micenas', posicion: { x: 0, y: 0 }, casasCompradas: ['h'] }], ejercitos: [], campamentosMercenarios: [], caravanas: [], asentamientosAvistados: [], asentamientosConocidos: [],
  tecnologia: { propias: { adoptadas: [], aparecidas: [] } },
  heroe: {
    id: 'h', classDefinitionId: 'arco_lanza', residenciaId: 'as-1', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, liderazgoBase: 14, cupoGuarnicion: 14, guarnicionOcupada: 0, escuadrones: [], loadouts: [], almacenPersonal: {},
    inventario: [], almacenObjetos: [], equipamiento: { arma: pieza('arco_lanza_cobre', 0), casco: null, torso: null, guantes: null, pantalones: null, botas: null, montura: null }, ...heroe,
  }, ...x,
}) as unknown as ProyeccionJugador;

/** La pestaña con sus botones, repintada tras cada toque como en el juego. */
function abrir(pestana: PestanaDeBase, p: ProyeccionJugador) {
  const b = botones(), ejecutar = vi.fn(async (): Promise<string | null> => null);
  const c = { proyeccion: p, cuerpo: b.cuerpo, ejecutar, irA: () => null, repintar: () => pestana.cablear(c) } as unknown as ContextoBase;
  pestana.soltar?.();
  pestana.cablear(c);
  return { tocar: b.tocar, ejecutar, mira: () => pestana.pintar(c) };
}

test('el mercenario de tu Séquito sale con su figura aunque no esté a la vista; de quien no se sabe nada, su sombra', () => {
  const p = proy({ sequito: [{ mercenarioId: 'orin', equipamiento: { arma: pieza('arco_lanza_cobre', 0) } }] }, { heroesVisibles: [], facciones: [] });
  expect(persona(p, 'orin', 60, 'm')).toContain('#d-hm-arco_lanza');
  expect(persona(p, 'otro', 60)).toContain('vp-sombra');
});

describe('Tropas', () => {
  test('una leva se repone sin oro ni materiales, en tu campamento o a distancia, aunque no lleves con qué pagar', async () => {
    const leva = (x: Partial<Escuadron>) => escuadra('e1', { tropaId: 'lenadores', cantidad: 10, ...x });
    const enCampamento = (poblacion: number) => proy({ ubicacion: { tipo: 'mercenarios', campamentoId: 'c' }, residenciaId: 'c', escuadrones: [leva({})] }, {
      campamentosMercenarios: [{ id: 'c', residentesIds: ['h'], posicion: { x: 0, y: 0 } }], mercadoCampamento: { reclutamiento: { poblacion, tropas: [{ tropaId: 'lenadores', desbloqueada: true, precioPorSoldado: 0 }] } },
    });
    const cedida = proy({ escuadrones: [leva({ contenedor: { tipo: 'plaza', asentamientoId: 'as-1' }, precioReponer: {} })] });
    for (const [p, orden] of [[enCampamento(30), 'reclutarEnCampamento'], [cedida, 'reponerCedida']] as const) {
      const t = abrir(PESTANA_TROPAS, p);
      t.tocar('data-tropa', 'e1');
      expect(texto(t.mira().ficha!)).toContain('Solo gastan gente: ni oro ni materiales.');
      expect(t.mira().ficha).not.toMatch(/data-reponer[^>]*disabled|r-oro|data-pagar/);
      await t.tocar('data-reponer');
      expect(t.ejecutar).toHaveBeenCalledWith(orden, expect.anything());
    }
    const sinGente = abrir(PESTANA_TROPAS, enCampamento(5));
    sinGente.tocar('data-tropa', 'e1');
    expect(texto(sinGente.mira().ficha!)).toContain('Faltan reclutas: hay 5 y hacen falta 20.');
  });
  test('la formación elegida, marcada; en batalla no se cambia', async () => {
    const p = proy({ escuadrones: [escuadra('e1', { formacion: 'linea' })] }), t = abrir(PESTANA_TROPAS, p);
    t.tocar('data-tropa', 'e1');
    expect(t.mira().ficha).toMatch(/data-forma="linea" aria-pressed="true"(?! disabled)/);
    expect(texto(t.mira().ficha!)).toContain('Nivel 5, 35 de 150. Al 7, una habilidad.');
    await t.tocar('data-forma', 'dispersa');
    expect(t.ejecutar).toHaveBeenCalledWith('elegirFormacion', { escuadronId: 'e1', formacion: 'dispersa' });
    p.heroe.escuadrones[0]!.enBatalla = true;
    expect(t.mira().ficha).not.toContain('data-forma');
  });

  test('cada tropa enseña solo sus formaciones; la que tu Facción no conoce, apagada', () => {
    const formas = (tropaId: string, formacion: string, adoptadas: string[] = []): string[] => {
      const t = abrir(PESTANA_TROPAS, proy({ escuadrones: [escuadra('e1', { tropaId, formacion })] }, { tecnologia: { propias: { adoptadas, aparecidas: [] } } }));
      t.tocar('data-tropa', 'e1');
      return [...t.mira().ficha!.matchAll(/data-forma="(\w+)" aria-pressed="(\w+)"( disabled)?.*?<small>([^<]+)/g)].map(([, orden, puesta, no, nombre]) => `${nombre}>${orden}${puesta === 'true' ? '*' : ''}${no ? ' no' : ''}`);
    };
    expect(formas('granjeros', 'reposo')).toEqual(['En reposo>reposo*']);
    expect(formas('milicia_lanceros', 'reposo')).toEqual(['En reposo>reposo*', 'Línea>linea']);
    expect(formas('hoplitas_ciudadanos', 'linea')).toEqual(['En reposo>reposo', 'Línea>linea*', 'Dispersa>dispersa', 'Muro de escudos>muro_escudos no']);
    expect(formas('hoplitas_ciudadanos', 'muro_escudos', ['disciplina_formacion'])).toContain('Muro de escudos>muro_escudos*');
    expect(formas('companeros', 'compacta')).toEqual(['Compacta>compacta*', 'Dispersa>dispersa', 'Cuña>cuna']);
    expect(formas('falangitas', 'linea')).toEqual(['Línea>linea*', 'Dispersa>dispersa', 'Cuadro>cuadro']);
  });

  test('el orden de combate: la que se elige cambia el sitio con la de al lado', async () => {
    const t = abrir(PESTANA_TROPAS, proy({ escuadrones: [escuadra('e1'), escuadra('e2'), escuadra('e3')] }));
    t.tocar('data-tropa', 'e1');
    expect(t.mira().ficha).toMatch(/data-mover="-1" disabled/);
    await t.tocar('data-mover', '1');
    expect(t.ejecutar).toHaveBeenCalledWith('ordenarEscuadras', { escuadronIds: ['e2', 'e1', 'e3'] });
  });

  test('una hueste nueva: solo entran las que caben en el Liderazgo, y sin nombre no se guarda', async () => {
    const t = abrir(PESTANA_TROPAS, proy({ escuadrones: [escuadra('e1'), escuadra('e2'), escuadra('e3', { costeLiderazgo: 9 })] }));
    t.tocar('data-hueste-nueva');
    t.tocar('data-mete', 'e1');
    expect(t.mira().html).toMatch(/data-mete="e2" aria-pressed="false">/);
    expect(t.mira().html).toMatch(/data-mete="e3" aria-pressed="false" disabled/);
    expect(t.mira().pie).toMatch(/data-hueste-guarda disabled/);
    t.tocar('data-hueste-deja');
    expect(t.mira().pie).toBeUndefined();
  });

  test('la hueste activa se ve en su estandarte y las demás se activan con «Activar»', async () => {
    const hueste = (id: string, activo: boolean) => ({ id, displayName: id, squadIds: ['e1'], activo, liderazgoTotal: 6 });
    const t = abrir(PESTANA_TROPAS, proy({ escuadrones: [escuadra('e1')], loadouts: [hueste('turba', true), hueste('milicia', false)] }));
    expect(t.mira().html.match(/>Activa<\/i>/g)).toHaveLength(1);
    t.tocar('data-hueste', 'milicia');
    expect(t.mira().html).toContain('data-hueste-activa>Activar</button>');
    await t.tocar('data-hueste-activa');
    expect(t.ejecutar).toHaveBeenCalledWith('guardarLoadout', { loadoutId: 'milicia', displayName: 'milicia', squadIds: ['e1'], activo: true });
  });
});

describe('Equipo', () => {
  test('cada pieza con lo que se puede hacer: ponérsela, darla a una tropa o por qué no', async () => {
    const t = abrir(PESTANA_EQUIPO, proy({ inventario: [pieza('casco_ligera_cobre', 0), pieza('medalla_tropa_pequena', 1), pieza('casco_pesada_cobre', 2)], escuadrones: [escuadra('e1', { nivel: 3 }), escuadra('e2', { nivel: 10 })] }));
    t.tocar('data-ver', 'mochila:0');
    expect(t.mira().ficha).toContain('data-equipar');
    expect(t.mira().ficha).toContain('data-guardar');
    await t.tocar('data-equipar');
    expect(t.ejecutar).toHaveBeenCalledWith('equiparObjeto', { casilla: 0 });
    t.tocar('data-ver', 'mochila:1');
    expect([...t.mira().ficha!.matchAll(/data-usar="([^"]*)"/g)].map((m) => m[1])).toEqual(['e1']);
    await t.tocar('data-usar', 'e1');
    expect(t.ejecutar).toHaveBeenCalledWith('usarObjeto', { casilla: 1, escuadronId: 'e1' });
    t.tocar('data-ver', 'mochila:2');
    expect(t.mira().ficha).not.toContain('data-equipar');
    expect(t.mira().ficha).toContain('no se lleva armadura pesada');
  });
});

test('las escuadras llegan en el orden de combate del héroe, no en el que las manda el motor', () => {
  const almacen = new Almacen();
  almacen.aplicar(create(MensajeDeServidorSchema, { cuerpo: { case: 'foto', value: { ambito: { tipo: AmbitoTipo.AMBITO_HEROE, id: 'h' }, version: 1n, entidades: [
    { cuerpo: { case: 'heroe', value: { id: 'h', escuadronesIds: ['e2', 'e1'], ubicacion: { donde: { case: 'asentamientoId', value: 'as-1' } } } } },
    ...['e1', 'e2'].map((id) => ({ cuerpo: { case: 'escuadron', value: { id, heroeId: 'h', tropaId: 'honderos', contenedor: { donde: { case: 'enCampamento', value: true } } } } })),
  ] } } } as never).cuerpo as MensajeDeServidor['cuerpo']);
  const p = proyectar({ almacen, bienvenida: { heroeId: 'h' } as never, ahora: 0, gameId: 'x', mapaId: 'm' }) as ProyeccionJugador;
  expect(p.heroe.escuadrones.map((s) => s.id)).toEqual(['e2', 'e1']);
});

test('Hazañas dice cuántas batallas ganaste y cuántas perdiste', async () => {
  const avisos = await import('../src/ui/avisos'), { PESTANA_HAZANAS } = await import('../src/ui/baseHazanas');
  const lado = { poder: 1, heroesIds: ['h'], bajas: [] };
  const combate = (version: number, resultado: 'victoria' | 'derrota') => ({ informe: { version, tipo: 'bandidos', resultado, titulo: 'Bandidos', resumen: '', rivalNombre: 'Bandidos', propio: lado, rival: null } });
  vi.spyOn(avisos, 'historialDeAvisos').mockReturnValue([combate(1, 'victoria'), combate(2, 'derrota'), combate(3, 'victoria')] as never);
  const { mira } = abrir(PESTANA_HAZANAS, proy({}, { informesPlaza: [] }));
  expect(texto(mira().html)).toContain('3 batallas desde que entraste 2 ganadas 1 perdida');
});
