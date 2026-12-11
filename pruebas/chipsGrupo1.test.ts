// Chips en lugar de desplegables, grupo 1 (lista del 2026-12-07, 5.1 a 5.15): la forja de la Armería, el encargo de caravana y sus paradas, la
// fusión, la anexión, las propuestas, la formación y la escuadra que recibe un objeto. Cada uno trae su `.eleccion` con las opciones, la elegida
// marcada y el input oculto con el atributo que tenía el select (así sus lectores siguen igual). Sin DOM.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, Caravana, Escuadron, Faccion } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { htmlArmeria } = await import('../src/ui/armeria');
const { htmlFormulario, htmlPlazaDeParada } = await import('../src/ui/encargoCaravana');
const { htmlFusion } = await import('../src/ui/panelFusion');
const { htmlAnexion } = await import('../src/ui/panelAnexion');
const { tarjeta } = await import('../src/ui/panelDiplomacia');
const { htmlSelectorFormacion, formacionesPermitidas } = await import('../src/ui/progresionEscuadra');
const { htmlAccion } = await import('../src/ui/objetosHeroe');
const { fichaDeObjeto } = await import('../src/ui/clasesHeroe');

beforeAll(async () => {
  for (const b of ['OBJETOS', 'CLASES_HEROE', 'FORMACIONES']) await new Promise<void>((listo) => { if (bloqueDeDatos(b, listo)) listo(); });
});

const e = (v: string): string => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Los valores de los chips, en orden, y el marcado. */
const valores = (h: string): string[] => [...h.matchAll(/data-eleccion-valor="([^"]*)"/g)].map((m) => m[1]!);
const marcado = (h: string): string | undefined => /class="eleccion-op activo"[^>]*data-eleccion-valor="([^"]*)"/.exec(h)?.[1];

describe('5.1 la forja de la Armería', () => {
  test('abierta o cerrada y el recargo, en chips con el borrador marcado y sus inputs data-arm-abierta y data-arm-recargo', () => {
    const a = { id: 'as-1', faccionId: 'f-1', metalesArmeria: [], forja: { aliados: { abierta: true, recargoPct: 100 }, neutrales: { abierta: false, recargoPct: 200 }, enemigos: { abierta: false, recargoPct: 500 }, fondo: 0 } } as unknown as Asentamiento;
    const h = htmlArmeria({ faccionId: 'f-1' } as ProyeccionJugador, a, true, 'abrir', e);
    const aliados = h.slice(h.indexOf('data-arm-grupo="aliados"'), h.indexOf('data-arm-grupo="neutrales"'));
    expect(aliados).toContain('<input type="hidden" data-arm-abierta value="1" />');
    expect(aliados).toContain('<input type="hidden" data-arm-recargo value="100" />');
    expect(aliados).not.toContain('<select');
    const [abierta, recargo] = aliados.split('data-arm-recargo');
    expect(valores(abierta!)).toEqual(['1', '0']);
    expect(marcado(recargo!)).toBe('100');
    expect(valores(recargo!)).toContain('500');
  });
});

describe('5.2 y 5.14 el encargo de caravana', () => {
  const pos = (x: number, y: number) => ({ x, y });
  const a = { id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', posicion: pos(0, 0) } as unknown as Asentamiento;
  const p = {
    faccionId: 'f-1', facciones: [{ id: 'f-1' }], relaciones: [{ id: 'r-1', tipo: 'alianza', estado: 'activa', faccionAId: 'f-1', faccionBId: 'f-2' }],
    ordenes: [{ id: 'o-1', asentamientoId: 'as-9', tipo: 'venta', recurso: 'trigo', cantidad: 10, cantidadCumplida: 0, precioUnitario: 1, estado: 'activa' }],
    asentamientos: [a, { id: 'as-2', nombre: 'Argos', faccionId: 'f-1', posicion: pos(300, 0) }, { id: 'as-3', nombre: 'Tirinto', faccionId: 'f-1', posicion: pos(100, 0) }],
    asentamientosAvistados: [{ id: 'as-9', nombre: 'Hattusa', faccionId: 'f-2', posicion: pos(320, 0) }], asentamientosConocidos: [], caravanas: [],
  } as unknown as ProyeccionJugador;

  test('ruta o envío: dos cartas con su explicación, la ruta marcada, en el input data-enc-modo', () => {
    const h = htmlFormulario({ id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible' } as unknown as Caravana, p, a, 100, e);
    const modo = h.slice(0, h.indexOf('encargo-paradas'));
    expect(modo).toContain('eleccion-cartas');
    expect(modo).toContain('<input type="hidden" data-enc-modo="car-1" value="ruta" />');
    expect(valores(modo)).toEqual(['ruta', 'envio']);
    expect(modo).toContain('una ida y vuelta');
    // la parada 1 sale en chips de fila, con el input data-enc-plaza
    expect(h).toContain('eleccion-fila');
    expect(h).toContain('data-enc-plaza="1"');
  });

  test('las plazas, de la más cercana a la más lejana de la parada anterior, con la distancia; fijas, solo la elegida', () => {
    const desdeOrigen = htmlPlazaDeParada(p, a, 'as-1', 'as-2', false, 'data-enc-plaza="1"', e);
    expect(valores(desdeOrigen)).toEqual(['as-3', 'as-2', 'as-9']);
    expect(marcado(desdeOrigen)).toBe('as-2');
    expect(desdeOrigen).toContain('<input type="hidden" data-enc-plaza="1" value="as-2" />');
    expect(desdeOrigen).toContain('a 100 u');
    expect(desdeOrigen).toContain('<b>Hattusa (ajena)</b><small>a 320 u</small>');
    // desde Argos (la parada anterior), Hattusa queda al lado; Argos no se ofrece otra vez
    expect(valores(htmlPlazaDeParada(p, a, 'as-2', 'as-9', false, 'data-enc-plaza="2"', e))).toEqual(['as-9', 'as-3']);
    const fijas = htmlPlazaDeParada(p, a, 'as-1', 'as-2', true, 'data-enc-plaza="1"', e);
    expect(fijas.match(/ disabled>/g)).toHaveLength(2);
    expect(marcado(fijas)).toBe('as-2');
    const vacia = htmlPlazaDeParada({ ...p, asentamientos: [a], asentamientosAvistados: [] } as unknown as ProyeccionJugador, a, 'as-1', '', false, 'data-enc-plaza="1"', e);
    expect(vacia).toContain('no conoces otra plaza');
    expect(vacia).toContain('value="" />');
  });
});

describe('5.3 y 5.15 la fusión y la anexión', () => {
  const yo = { id: 'f-1', nombre: 'Micenas', reyId: 'heroe-1' } as Faccion;
  const p = { heroeId: 'heroe-1', faccionId: 'f-1', instante: 0, facciones: [yo, { id: 'f-2', nombre: 'Hattusa', reyId: 'heroe-7' }, { id: 'f-3', nombre: 'Troya', reyId: 'heroe-8' }] } as unknown as ProyeccionJugador;

  test('fusión: las Facciones en chips con su blasón (#sel-fusion) y el Rey tú o el otro (#rey-fusion)', () => {
    const h = htmlFusion(p, yo, e);
    expect(h).not.toContain('<select');
    expect(h).toContain('<input type="hidden" id="sel-fusion" value="f-2" />');
    expect(h).toContain('<input type="hidden" id="rey-fusion" value="yo" />');
    expect(valores(h)).toEqual(['f-2', 'f-3', 'yo', 'otro']);
    expect(h).toMatch(/eleccion-icono" aria-hidden="true"><svg/);
  });

  test('anexión: las Facciones en chips con su blasón (#sel-anexion)', () => {
    const h = htmlAnexion(p, yo, e);
    expect(h).toContain('<input type="hidden" id="sel-anexion" value="f-2" />');
    expect(valores(h)).toEqual(['f-2', 'f-3']);
    expect(h).toMatch(/eleccion-icono" aria-hidden="true"><svg/);
  });

  test('5.3 y 5.4 propuestas: el Rey de la nueva en chips y el tributo en fichas de recurso, con lo del borrador marcado', () => {
    const rey = tarjeta({ tipo: 'fusion', nombre: 'Nueva', rey: 'otro' }, 0, e);
    expect(rey).toContain('<input type="hidden" data-propuesta-campo="rey" data-i="0" value="otro" />');
    expect(marcado(rey)).toBe('otro');
    const tributo = tarjeta({ tipo: 'vasallaje', recurso: 'cobre', cantidad: 10 }, 0, e);
    expect(tributo).toContain('eleccion-fichas');
    expect(tributo).toContain('<input type="hidden" data-propuesta-campo="recurso" data-i="0" value="cobre" />');
    expect(valores(tributo)).toEqual(['trigo', 'madera', 'piedra', 'cobre', 'estano', 'oro']);
    expect(marcado(tributo)).toBe('cobre');
  });
});

describe('5.7 y 5.10 la escuadra', () => {
  test('la formación en chips con su dibujo y la elegida marcada; una que ya no se permite, a la vista y apagada', () => {
    const h = htmlSelectorFormacion({ id: 'esc-3', formacion: 'cuna', enBatalla: false }, formacionesPermitidas(['disciplina_formacion']), e);
    expect(h).toContain('<input type="hidden" data-base-formacion="esc-3" value="cuna" />');
    expect(valores(h)).toHaveLength(8);
    expect(marcado(h)).toBe('cuna');
    expect(h.match(/<svg viewBox="0 0 18 18"/g)).toHaveLength(8);
    const fuera = htmlSelectorFormacion({ id: 'esc-3', formacion: 'testudo', enBatalla: false }, formacionesPermitidas(null), e);
    expect(marcado(fuera)).toBe('testudo');
    expect(fuera).toMatch(/data-eleccion-valor="testudo" disabled>/);
    expect(fuera).toContain('ya no la permite tu Facción');
  });

  test('la escuadra que recibe el objeto, en chips con el nivel, en el input data-obj-escuadra', () => {
    const escuadras = [{ id: 'esc-1', nombre: 'Lanceros', nivel: 3 }, { id: 'esc-2', nombre: 'Arqueros', nivel: 7 }] as Escuadron[];
    const h = htmlAccion({ accion: 'usar', casilla: 0, escuadras }, fichaDeObjeto('medalla_tropa_pequena')!, e);
    expect(h).toContain('<input type="hidden" data-obj-escuadra value="esc-1" />');
    expect(valores(h)).toEqual(['esc-1', 'esc-2']);
    expect(h).toContain('<small>nivel 7</small>');
  });
});
