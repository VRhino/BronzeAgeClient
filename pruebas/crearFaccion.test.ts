// Quien no tiene Facción: pedir entrar en una, o crear la suya pieza a pieza (Víctor, 2026-12-02: las piezas del sigilo en cuadros, no en desplegables). El elegido va marcado, y elegir
// otro cuadro cambia el escudo que se manda al motor.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { botones, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Sigilo } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const confirmar = vi.hoisted(() => vi.fn(async () => true));
vi.mock('../src/ui/dialogo', async (original) => ({ ...(await original<object>()), confirmar }));

const { cablearFaccion, htmlFaccion } = await import('../src/ui/faccion');
const { motivosParaCrearFaccion } = await import('../src/ui/validarFaccion');
const { CATALOGO_SIGILO, sigiloAleatorio, svgPiezaSigilo } = await import('../src/sigilo/sigilo');

const proy = (x: object = {}): ProyeccionJugador => ({
  heroeId: 'h-1', heroe: { solicitudesFaccionIds: ['f-2'] }, faccionId: null, instante: 0, nombresDeCompaneros: {}, asentamientos: [], asentamientosConocidos: [], asentamientosAvistados: [], plazasPropias: [], relaciones: [],
  facciones: [
    { id: 'f-1', nombre: 'Micenas', nivel: 2, ciudadanosIds: ['a', 'b'] },
    { id: 'f-2', nombre: 'Troya', nivel: 1, ciudadanosIds: ['c'] },
    { id: 'f-3', nombre: 'Ugarit', nivel: 1, ciudadanosIds: ['d', 'e'] },
    { id: 'f-4', nombre: 'Casa de Ahiram', nivel: 1, ciudadanosIds: ['g'], esBot: true },
  ],
  directorioFacciones: [{ id: 'f-3', nombre: 'Ugarit', nivel: 1, ciudadanos: 2, ciudadanosMaximo: 2 }], ...x,
}) as unknown as ProyeccionJugador;

/** La ventana en uso: lo que enseña, y un clic en uno de sus botones. */
function ventana(p: ProyeccionJugador) {
  const ejecutar = vi.fn(async () => null), ve = (): string => htmlFaccion(p, () => {});
  return { ejecutar, ve, toca: async (atributo: string, valor = ''): Promise<void> => {
    expect(ve()).toContain(valor ? `${atributo}="${valor}"` : atributo);
    const b = botones();
    cablearFaccion({ proyeccion: p, cuerpo: b.cuerpo, ejecutar, repintar: () => {}, cerrar: () => {}, verEnMapa: () => {} });
    await b.tocar(atributo, valor);
  } };
}

describe('entrar en una', () => {
  test('se pide en las que tienen sitio, se retira lo pedido, y las de bots no salen hasta quitar «Sin bots»', async () => {
    const v = ventana(proy());
    expect(v.ve()).toContain('data-fa-pide="f-1"');
    expect(v.ve()).toContain('data-fa-retira="f-2"');
    expect(v.ve()).not.toContain('data-fa-pide="f-3"');
    expect(texto(v.ve())).toContain('Está llena');
    expect(v.ve()).not.toContain('Casa de Ahiram');
    await v.toca('data-fa-pide', 'f-1');
    await v.toca('data-fa-retira', 'f-2');
    expect(v.ejecutar.mock.calls).toEqual([['solicitarIngreso', { faccionId: 'f-1' }], ['cancelarSolicitud', { faccionId: 'f-2' }]]);
    await v.toca('data-fa-sinbots');
    expect(texto(v.ve())).toContain('Casa de Ahiram Nivel 1 1 ciudadano Solo de bots');
    expect(v.ve()).not.toContain('data-fa-pide="f-4"');
    await v.toca('data-fa-sinbots');
  });

  test('con la puerta abierta se entra al momento, previo aviso; con la cerrada no se pide, y las abiertas van delante', async () => {
    const v = ventana(proy({ facciones: [{ id: 'f-5', nombre: 'Tebas', nivel: 1, ciudadanosIds: [], puerta: 'cerrada' }, { id: 'f-6', nombre: 'Argos', nivel: 1, ciudadanosIds: [], puerta: 'con_permiso' }, { id: 'f-7', nombre: 'Pilos', nivel: 1, ciudadanosIds: [], puerta: 'abierta', busca: 'Mercaderes' }], directorioFacciones: [], heroe: {} }));
    expect(texto(v.ve())).toMatch(/Pilos.*Entrar.*Mercaderes.*Argos.*Pedir entrar.*Tebas.*Cerrada/);
    await v.toca('data-fa-pide', 'f-6');
    expect(confirmar).not.toHaveBeenCalled();
    await v.toca('data-fa-pide', 'f-7');
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(v.ejecutar.mock.calls).toEqual([['solicitarIngreso', { faccionId: 'f-6' }], ['solicitarIngreso', { faccionId: 'f-7' }]]);
    await v.toca('data-fa-abiertas');
    expect(texto(v.ve())).not.toContain('Argos');
    await v.toca('data-fa-abiertas');
  });
});

describe('crear la tuya', () => {
  const v = ventana(proy()), elegida = (): string[] => [...v.ve().matchAll(/data-fa-(?:usa|pinta)="(\w+)"[^>]*aria-pressed="true"/g)].map((m) => m[1]!), cuantas = (a: string): number => v.ve().split(`${a}="`).length - 1;
  beforeAll(() => v.toca('data-fa-lado', 'crear'));

  test('cada pieza es una rejilla con un cuadro por opción del catálogo, con uno marcado y sin desplegables', async () => {
    for (const [pieza, ids] of [['forma', CATALOGO_SIGILO.formas], ['campo', CATALOGO_SIGILO.campos], ['emblema', CATALOGO_SIGILO.emblemas], ['orla', CATALOGO_SIGILO.orlas]] as const) {
      await v.toca('data-fa-pieza', pieza);
      expect(cuantas('data-fa-usa')).toBe(ids.length);
      expect(elegida()).toHaveLength(1);
    }
    await v.toca('data-fa-pieza', 'colores');
    for (const color of ['colorPrimarioId', 'colorSecundarioId', 'colorEmblemaId', 'colorOrlaId']) {
      await v.toca('data-fa-color', color);
      expect(cuantas('data-fa-pinta')).toBe(CATALOGO_SIGILO.colores.length);
      expect(elegida()).toHaveLength(1);
    }
    expect(v.ve()).not.toContain('<select');
  });

  test('elegir otro cuadro cambia la marca, y sin nombre no se puede fundar', async () => {
    await v.toca('data-fa-pieza', 'emblema');
    const otro = CATALOGO_SIGILO.emblemas.find((x) => x !== elegida()[0])!;
    await v.toca('data-fa-usa', otro);
    expect(elegida()).toEqual([otro]);
    expect(texto(v.ve())).toContain('Ponle un nombre.');
    expect(v.ve()).toMatch(/data-fa-funda[^>]*disabled|disabled[^>]*data-fa-funda/);
  });

  test('cada pieza suelta es un SVG', () => {
    for (const [tipo, ids] of [['forma', CATALOGO_SIGILO.formas], ['campo', CATALOGO_SIGILO.campos], ['orla', CATALOGO_SIGILO.orlas], ['emblema', CATALOGO_SIGILO.emblemas]] as const)
      for (const id of ids) expect(svgPiezaSigilo(tipo, id, 38)).toMatch(/^<svg[^>]*>.+<\/svg>$/s);
  });
});

describe('lo que impide crearla', () => {
  const s: Sigilo = { ...sigiloAleatorio(), colorPrimarioId: CATALOGO_SIGILO.colores[0]!.id, colorSecundarioId: CATALOGO_SIGILO.colores[1]!.id, orlaId: 'ninguna' };
  test('el nombre que ya existe (sin mirar mayúsculas), también si solo llega en el directorio', () => {
    expect(motivosParaCrearFaccion(proy(), 'Argos', s)).toEqual([]);
    expect(motivosParaCrearFaccion(proy(), '  micenas ', s)).toEqual(['Ese nombre ya lo tiene otra Facción.']);
    expect(motivosParaCrearFaccion(proy({ facciones: [] }), 'Ugarit', s)).toEqual(['Ese nombre ya lo tiene otra Facción.']);
  });
  test('los dos colores iguales, y el escudo de otra (sin borde, su color no cuenta)', () => {
    expect(motivosParaCrearFaccion(proy(), 'Argos', { ...s, colorSecundarioId: s.colorPrimarioId })).toEqual(['El color principal y el secundario tienen que ser distintos.']);
    const p = proy({ facciones: [{ id: 'f-1', nombre: 'Micenas', nivel: 1, sigilo: { ...s, colorOrlaId: CATALOGO_SIGILO.colores[2]!.id } }] });
    expect(motivosParaCrearFaccion(p, 'Argos', { ...s, colorOrlaId: CATALOGO_SIGILO.colores[3]!.id })).toEqual(['Micenas ya lleva ese escudo. Cambia alguna pieza o algún color.']);
    expect(motivosParaCrearFaccion(p, 'Argos', { ...s, orlaId: CATALOGO_SIGILO.orlas.find((x) => x !== 'ninguna')! })).toEqual([]);
  });
});
