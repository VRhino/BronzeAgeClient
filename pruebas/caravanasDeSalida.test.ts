// La 0.237.0 (motor 854a757e, contrato 0.35.0): en «Salir al mundo» el Líder deja aquí las caravanas de su columna (`soltarCaravana`, solo dentro) y,
// de visita, se lleva las aparcadas que marque (`adjuntarCaravana` nada más salir). Y el aviso de la caravana que vuelve a su flota.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { LugarDeSalida } from '../src/ui/ventanaSalida';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));

const { cablearCaravanasDeSalida, engancharAlSalir, htmlCaravanasDeSalida, reiniciarCaravanasDeSalida } = await import('../src/ui/caravanasDeSalida');
const { textoDeCaravanaDejada } = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');

const e = (s: string): string => s;
const AQUI = { x: 50, y: 50 };
const plaza = (faccionId = 'f-1') => ({ id: 'as-3', nombre: 'Tirinto', faccionId, posicion: AQUI });
const visita = (faccionId = 'f-1'): LugarDeSalida => ({ tipo: 'plazaAjena', asentamiento: plaza(faccionId) } as unknown as LugarDeSalida);
const caravana = (id: string, extra: object = {}) => ({ id, tipo: 'comercial', estado: 'adjunta', origenAsentamientoId: 'as-9', posicionActual: AQUI, contenido: { piedra: 30 }, ...extra });
const proy = (caravanas: object[], columna: object = {}): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { id: 'h', escuadrones: [] },
  asentamientos: [plaza()], asentamientosAvistados: [], asentamientosConocidos: [], caravanas,
  ejercitos: [{ id: 'ej-4', tipo: 'ejercito', liderId: 'h', participantes: [{ heroeId: 'h' }], caravanasAdjuntasIds: ['car-2'], posicionActual: AQUI, ...columna }],
}) as unknown as ProyeccionJugador;

/** Un `raiz` de mentira: los botones y casillas que se piden, con sus oyentes guardados. */
function raizCon(elementos: Record<string, object[]>) {
  const oyentes = new Map<object, () => unknown>();
  const raiz = { querySelectorAll: (sel: string) => (elementos[sel] ?? []).map((x) => Object.assign(x, { addEventListener: (_: string, f: () => unknown) => oyentes.set(x, f) })) } as unknown as ParentNode;
  return { raiz, disparar: (x: object) => oyentes.get(x)!() };
}

describe('caravanas en «Salir al mundo»', () => {
  it('de visita en una plaza de tu Facción, el Líder puede dejar la de su columna y llevarse las aparcadas aquí', () => {
    const p = proy([caravana('car-2'), caravana('car-5', { estado: 'aparcada', origenAsentamientoId: 'as-7' }), caravana('car-6', { estado: 'aparcada', posicionActual: { x: 90, y: 9 } })]);
    const html = htmlCaravanasDeSalida(p, visita(), e);
    expect(html).toContain('data-salida-soltar="car-2">Dejarla aquí');
    expect(html).toContain('Queda aparcada en esta plaza');
    expect(html).toContain('data-salida-enganchar="car-5"');
    expect(html).not.toContain('car-6');
  });

  it('también se lleva las disponibles de la flota de la plaza (sin encargo) y la de Fundación que espera allí', () => {
    const suya = (id: string, extra: object = {}) => caravana(id, { estado: 'disponible', origenAsentamientoId: 'as-3', ...extra });
    const cs = [suya('car-10'), suya('car-11', { estado: 'esperando', encargo: { modo: 'ruta' } }), suya('car-12', { encargo: { modo: 'envio' } }), suya('car-13', { origenAsentamientoId: 'as-7' }),
      suya('car-14', { tipo: 'construccion' }), suya('car-15', { tipo: 'construccion', origenAsentamientoId: 'as-7' })];
    const p = proy(cs, { caravanasAdjuntasIds: [] });
    const html = htmlCaravanasDeSalida(p, visita(), e);
    expect(html).toContain('data-salida-enganchar="car-10"');
    expect(html).toContain('data-salida-enganchar="car-14"');
    for (const no of ['car-11', 'car-12', 'car-13', 'car-15']) expect(html).not.toContain(no);
    expect(htmlCaravanasDeSalida(proy(cs, { caravanasAdjuntasIds: [], caravanaFundacionId: 'car-9' }), visita(), e)).not.toContain('car-14');
  });

  it('en su origen la comercial vuelve a la flota', () => {
    const html = htmlCaravanasDeSalida(proy([caravana('car-2', { origenAsentamientoId: 'as-3' })]), visita(), e);
    expect(html).toContain('Devolver a la flota');
    expect(html).toContain('su carga pasa al almacén');
  });

  it('solo lo que se puede hacer: nada sin ser el Líder, en una plaza de otra Facción no se suelta, y una columna personal no engancha', () => {
    const cs = [caravana('car-2'), caravana('car-5', { estado: 'aparcada' })];
    expect(htmlCaravanasDeSalida(proy(cs, { liderId: 'otro' }), visita(), e).trim()).toBe('');
    expect(htmlCaravanasDeSalida(proy(cs), visita('f-2'), e).trim()).toBe('');
    const personal = htmlCaravanasDeSalida(proy(cs, { tipo: 'personal', caravanasAdjuntasIds: [] }), visita(), e);
    expect(personal).not.toContain('data-salida-enganchar');
  });

  it('la de Fundación solo se deja en su origen', () => {
    const fundacion = caravana('car-8', { tipo: 'construccion', origenAsentamientoId: '', origenCampamentoId: 'camp-1' });
    const p = proy([fundacion], { caravanasAdjuntasIds: [], caravanaFundacionId: 'car-8' });
    const campamento = (id: string) => ({ tipo: 'campamento', campamento: { id, residentesIds: [] } } as unknown as LugarDeSalida);
    expect(htmlCaravanasDeSalida(p, campamento('camp-1'), e)).toContain('data-salida-soltar="car-8">Dejarla aquí');
    expect(htmlCaravanasDeSalida(p, campamento('camp-2'), e).trim()).toBe('');
  });

  it('«Dejarla aquí» manda soltarCaravana al momento', async () => {
    const boton = { dataset: { salidaSoltar: 'car-2' }, disabled: false };
    const { raiz, disparar } = raizCon({ '[data-salida-soltar]': [boton] });
    const ordenes: [string, object][] = [];
    const repintar = vi.fn();
    cablearCaravanasDeSalida(raiz, proy([caravana('car-2')]), visita(), async (t, x) => { ordenes.push([t, x]); return null; }, () => {}, repintar);
    await disparar(boton);
    expect(ordenes).toEqual([['soltarCaravana', { ejercitoId: 'ej-4', caravanaId: 'car-2', heroeId: 'h' }]]);
    expect(repintar).toHaveBeenCalled();
  });

  it('al salir engancha solo las aparcadas marcadas', async () => {
    reiniciarCaravanasDeSalida();
    const p = proy([caravana('car-5', { estado: 'aparcada' }), caravana('car-6', { estado: 'aparcada' })], { caravanasAdjuntasIds: [] });
    const marca = { dataset: { salidaEnganchar: 'car-6' }, checked: true };
    const { raiz, disparar } = raizCon({ '[data-salida-enganchar]': [marca] });
    cablearCaravanasDeSalida(raiz, p, visita(), async () => null, () => {}, () => {});
    disparar(marca);
    expect(htmlCaravanasDeSalida(p, visita(), e)).toContain('Se engancha a tu ejército');
    const ordenes: [string, object][] = [];
    const rechazos = await engancharAlSalir(p, visita(), async (t, x) => { ordenes.push([t, x]); return null; });
    expect(ordenes).toEqual([['adjuntarCaravana', { ejercitoId: 'ej-4', caravanaId: 'car-6', heroeId: 'h' }]]);
    expect(rechazos).toEqual([]);
    expect(await engancharAlSalir(p, visita(), async () => 'no')).toEqual([]);
  });
});

describe('el aviso de la caravana que deja tu columna', () => {
  it('vuelve a su flota con lo volcado, queda aparcada o, la de Fundación, espera', () => {
    estadoCliente.proyeccionUltima = proy([caravana('car-2', { nombre: 'La Veloz' }), caravana('car-8', { tipo: 'construccion' })]);
    expect(textoDeCaravanaDejada('ejercito.caravana_en_casa', { caravana: 2, plaza: 3, volcado: 7000, dejado: 0, enCasa: 1 })).toBe('La Veloz vuelve a la flota de Tirinto y vuelca 7 en su almacén.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 2, plaza: 3, volcado: 0, dejado: 0, enCasa: 1 })).toBe('La Veloz vuelve a la flota de Tirinto.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 2, plaza: 3, dejado: 2500 })).toBe('La Veloz queda aparcada en Tirinto. 2.5 que tu columna ya no puede llevar se quedan en ella.');
    expect(textoDeCaravanaDejada('ejercito.caravana_soltada', { caravana: 8 })).toBe('La Caravana de Fundación se queda esperando y vuelve a contar su caducidad.');
    estadoCliente.proyeccionUltima = null;
  });
});
