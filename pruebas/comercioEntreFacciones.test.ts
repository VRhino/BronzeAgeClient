// Acuerdo comercial, rutas a otras Facciones y caravana simple (diseño de comercio y caravanas §4, §5 y §6): con quién se comercia, qué se compra y se vende
// en una parada ajena y a qué precio, el acuerdo en la diplomacia, el «Tomar» a distancia y los avisos. Sin DOM: sobre el HTML.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { traducirOrden } from '../src/motor/ordenes';
import { contextoDe, enUso, texto } from './plaza/contexto';
import datos from './plaza/datos.json';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { comerciaCon, destinosDeCaravanaSimple, oroDelCircuito, recursosDeParadaAjena, tieneAcuerdoComercial } = await import('../src/ui/comercioEntreFacciones');
const { proponibles } = await import('../src/ui/faccionLogica');
const { cablearRegion, hayRegion, htmlRegion } = await import('../src/ui/mercadoRegion');
const avisos = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { explicarError } = await import('../src/ui/erroresServidor');

const { catalogoDeCaravanas } = await import('../src/apiCliente');

beforeAll(async () => { await new Promise<void>((listo) => { if (catalogoDeCaravanas(listo)) listo(); }); });

const orden = (id: string, asentamientoId: string, tipo: 'compra' | 'venta', recurso: string, precioUnitario: number, extra: object = {}) =>
  ({ id, asentamientoId, tipo, recurso, cantidad: 100, cantidadCumplida: 0, precioUnitario, creadoEn: 0, expiraEn: 1e9, estado: 'activa', ...extra });
const rel = (tipo: string, a = 'f-1', b = 'f-2', estado = 'activa') => ({ id: `r-${tipo}`, tipo, faccionAId: a, faccionBId: b, estado });
const yo = (extra: object = {}) => ({ id: 'f-1', nombre: 'Micenas', reyId: 'h-1', ciudadanosIds: ['h-1'], ...extra });
const proy = (o: { acuerdos?: string[]; relaciones?: object[]; ordenes?: object[]; propuestas?: object[]; faccion?: object } = {}): ProyeccionJugador => ({
  heroeId: 'h-1', faccionId: 'f-1', instante: 0, heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, escuadrones: [] },
  facciones: [yo({ acuerdosComerciales: (o.acuerdos ?? []).map((faccionId) => ({ faccionId, desde: 0 })), ...o.faccion }), { id: 'f-2', nombre: 'Hattusa', reyId: 'h-2' }, { id: 'f-3', nombre: 'Troya', reyId: 'h-3' }],
  relaciones: o.relaciones ?? [], ordenes: o.ordenes ?? [], propuestasRelacion: o.propuestas ?? [], propuestasAnexion: [], propuestasFusion: [],
  asentamientos: [{ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 0, y: 0 }, nivel: 3, almacen: { trigo: { cantidad: 500, capacidad: 1000 } }, cargos: { gobernadorId: 'h-1' } }, { id: 'as-2', nombre: 'Pilos', faccionId: 'f-1', posicion: { x: 50, y: 0 }, nivel: 2 }],
  asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', posicion: { x: 0, y: 80 }, nivel: 2 }, { id: 'as-8', nombre: 'Ilion', faccionId: 'f-3', posicion: { x: 0, y: 90 }, nivel: 2 }],
  asentamientosConocidos: [], ejercitos: [], caravanas: [], plazasPropias: [],
}) as unknown as ProyeccionJugador;
const ordenesArgos = [orden('o-1', 'as-9', 'compra', 'trigo', 2), orden('o-2', 'as-9', 'venta', 'vino', 5), orden('o-3', 'as-9', 'venta', 'cobre', 4, { estado: 'cancelada' })];

describe('con quién se comercia', () => {
  it('con la propia Facción, con un acuerdo firmado, con aliadas y con vasallaje; nunca en guerra ni sin nada', () => {
    expect(comerciaCon(proy(), 'f-1')).toBe(true);
    expect(comerciaCon(proy(), 'f-2')).toBe(false);
    expect(comerciaCon(proy({ acuerdos: ['f-2'] }), 'f-2')).toBe(true);
    expect(comerciaCon(proy({ acuerdos: ['f-2'] }), 'f-3')).toBe(false);
    expect(comerciaCon(proy({ relaciones: [rel('alianza')] }), 'f-2')).toBe(true);
    expect(comerciaCon(proy({ relaciones: [rel('vasallaje', 'f-2', 'f-1')] }), 'f-2')).toBe(true);
    expect(comerciaCon(proy({ relaciones: [rel('alianza', 'f-2', 'f-3')] }), 'f-2')).toBe(false); // la alianza de otras no cuenta
    expect(comerciaCon(proy({ relaciones: [rel('alianza', 'f-1', 'f-2', 'rota')] }), 'f-2')).toBe(false);
    expect(comerciaCon(proy({ acuerdos: ['f-2'], relaciones: [rel('guerra')] }), 'f-2')).toBe(false);
    expect(comerciaCon(proy(), undefined)).toBe(false);
  });
  it('el acuerdo que se puede romper es solo el firmado aparte', () => {
    expect(tieneAcuerdoComercial(proy({ acuerdos: ['f-2'] }), 'f-2')).toBe(true);
    expect(tieneAcuerdoComercial(proy({ relaciones: [rel('alianza')] }), 'f-2')).toBe(false);
  });
});

describe('las paradas de otra Facción', () => {
  it('vender: los recursos con orden de compra; comprar: los de venta; cada uno con el precio de su orden', () => {
    const p = proy({ acuerdos: ['f-2'], ordenes: [...ordenesArgos, orden('o-4', 'as-9', 'compra', 'madera', 1.5, { cantidad: 10, cantidadCumplida: 4 }), orden('o-5', 'as-9', 'compra', 'piedra', 1, { cantidadCumplida: 100 })] });
    expect(recursosDeParadaAjena(p, 'as-9', 'dejar')).toEqual([{ recurso: 'trigo', precio: 2, pendiente: 100 }, { recurso: 'madera', precio: 1.5, pendiente: 6 }]);
    expect(recursosDeParadaAjena(p, 'as-9', 'recoger')).toEqual([{ recurso: 'vino', precio: 5, pendiente: 100 }]);
  });
});

describe('la caravana simple', () => {
  it('solo ofrece plazas de tu Facción', () => {
    const lista = [{ id: 'as-2', faccionId: 'f-1' }, { id: 'as-9', faccionId: 'f-2' }];
    expect(destinosDeCaravanaSimple(proy({ acuerdos: ['f-2'] }), lista)).toEqual([{ id: 'as-2', faccionId: 'f-1' }]);
  });
});

describe('el acuerdo comercial en la diplomacia', () => {
  const ofrece = (p: ProyeccionJugador): string | undefined => proponibles(p, 'f-2').find(([t]) => t === 'comercio')?.[1];
  it('se ofrece a quien no lo tiene ni está en guerra, y a Rey o Embajador', () => {
    expect(ofrece(proy())).toBe('');
    expect(ofrece(proy({ acuerdos: ['f-2'] }))).toBeUndefined();
    expect(ofrece(proy({ relaciones: [rel('guerra')] }))).toBeUndefined();
    expect(ofrece(proy({ propuestas: [{ id: 'prop-1', tipo: 'comercio', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1 }] }))).toBe('Ya está propuesto');
    expect(ofrece(proy({ faccion: { reyId: 'h-9', embajadorId: 'h-1' } }))).toBe('');
    expect(proponibles(proy({ faccion: { reyId: 'h-9' } }), 'f-2')).toEqual([]);
  });
  it('la alianza no impide firmarlo aparte, y una propuesta de alianza pendiente tampoco', () => {
    expect(ofrece(proy({ relaciones: [rel('alianza')] }))).toBe('');
    expect(ofrece(proy({ propuestas: [{ id: 'prop-2', tipo: 'alianza', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1 }] }))).toBe('');
  });
  it('las órdenes del contrato existen y los rechazos nuevos tienen su texto; el que ya no existe, no', () => {
    expect(traducirOrden('proponerAcuerdoComercial', { faccionAId: 'f-1', faccionBId: 'f-2' })).toMatchObject({ case: 'proponerAcuerdoComercial', value: { faccionAId: 'f-1', faccionBId: 'f-2' } });
    expect(traducirOrden('romperAcuerdoComercial', { faccionAId: 'f-1', faccionBId: 'f-2' })).toMatchObject({ case: 'romperAcuerdoComercial' });
    for (const c of ['diplomacia.en_guerra', 'diplomacia.ya_hay_acuerdo', 'diplomacia.sin_acuerdo', 'caravana.destino_de_otra_faccion', 'encargo.sin_acuerdo', 'encargo.sin_orden']) expect(explicarError(c)).not.toBe(c);
    expect(explicarError('intel.sin_informe_de_ordenes')).toBe('intel.sin_informe_de_ordenes');
  });
});

describe('el oro de una parada ajena', () => {
  const parada = (recoger: object[] = [], dejar: object[] = []) => ({ recoger, dejar, esperarExistencias: false, desecharSobrante: false }) as never;
  const p = proy({ acuerdos: ['f-2'], ordenes: ordenesArgos });
  it('paga lo que compra con lo que vende, y lo que sobra lo cobra en oro con la tasa y redondeando hacia arriba', () => {
    // origen recoge 100 de trigo; en Argos 55 de trigo a 2 (× 0,92) pagan 20 de vino a 5, y los otros 45 se cobran: 45 × 2 × 0,92 = 82,8
    const r = oroDelCircuito(p, ['as-1', 'as-9'], [parada([{ recurso: 'trigo', cantidad: 100 }]), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], [{ recurso: 'trigo', precioMin: 2 }])], [false, true], 0.08, 50);
    expect(r).toEqual([undefined, { paga: 0, cobra: 83, saldo: 133 }]);
  });
  it('si lo que vende no llega, lo que falta se paga en oro; y una orden a cambio, sin recoger nada, no da oro', () => {
    const lleva = (n: number) => parada([{ recurso: 'trigo', cantidad: n }]), trigo = [{ recurso: 'trigo', precioMin: 2 }];
    // 10 de trigo pagan 3 de vino (3,68); los otros 17 en oro: 17 × 5 × 1,08 = 91,8; y el de trigo que sobra se cobra
    expect(oroDelCircuito(p, ['as-1', 'as-9'], [lleva(10), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], trigo)], [false, true], 0.08, 200)[1]).toEqual({ paga: 92, cobra: 2, saldo: 110 });
    // 10 de trigo y 20 de aceite, este solo a cambio, pagan 3 y 14 de vino antes de tocar el oro; los otros 3: 3 × 5 × 1,08 = 16,2
    const dosCosas = proy({ acuerdos: ['f-2'], ordenes: [...ordenesArgos, { ...orden('o-8', 'as-9', 'compra', 'aceite', 4), aCambio: true }] });
    expect(oroDelCircuito(dosCosas, ['as-1', 'as-9'], [parada([{ recurso: 'trigo', cantidad: 10 }, { recurso: 'aceite', cantidad: 20 }]), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], [...trigo, { recurso: 'aceite', precioMin: 4 }])], [false, true], 0.08, 200)[1]).toEqual({ paga: 17, cobra: 2, saldo: 185 });
    const aCambio = proy({ acuerdos: ['f-2'], ordenes: ordenesArgos.map((o) => ({ ...o, aCambio: o.tipo === 'compra' })) });
    expect(oroDelCircuito(aCambio, ['as-1', 'as-9'], [lleva(100), parada([], trigo)], [false, true], 0.08, 50)[1]).toEqual({ paga: 0, cobra: 0, saldo: 50 });
  });
  it('sin bastante oro en la capital el saldo queda en negativo; un precio que la orden no cumple no mueve nada', () => {
    const r = oroDelCircuito(p, ['as-1', 'as-9'], [parada(), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }])], [false, true], 0.08, 100);
    expect(r[1]).toEqual({ paga: 108, cobra: 0, saldo: -8 });
    const barato = oroDelCircuito(p, ['as-1', 'as-9'], [parada([{ recurso: 'trigo', cantidad: 10 }]), parada([{ recurso: 'vino', cantidad: 20, precioMax: 4 }], [{ recurso: 'trigo', precioMin: 3 }])], [false, true], 0.08, 0);
    expect(barato[1]).toEqual({ paga: 0, cobra: 0, saldo: 0 });
  });
});

describe('tomar a distancia', () => {
  const contexto = (p: ProyeccionJugador) => ({ ...contextoDe({}), proyeccion: p, asentamiento: p.asentamientos[0]! });
  const ordenes = [orden('o-1', 'as-9', 'venta', 'vino', 5), orden('o-2', 'as-8', 'venta', 'cobre', 4)];
  const flota = [{ id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', carros: [{ tipoCarro: 'basico', animal: 'buey' }] }];
  it('solo se manda una caravana a las plazas con las que se comercia; las demás, solo para ver', async () => {
    const p = { ...proy({ acuerdos: ['f-2'], ordenes }), caravanas: flota } as unknown as ProyeccionJugador, f = enUso(htmlRegion, cablearRegion, contexto(p));
    await f.toca('data-orden', 'o-2');
    expect(texto(f.ve())).toContain('Solo para ver: no tenéis acuerdo comercial.');
    expect(f.ve()).not.toContain('data-tomar');
    await f.toca('data-orden', 'o-1');
    expect(f.ve()).toContain('data-tomar');
  });
  it('sin informe, la pestaña sale si ves órdenes de una Facción con la que comercias', () => {
    expect(hayRegion(contexto(proy({ acuerdos: ['f-2'], ordenes })))).toBe(true);
    expect(hayRegion(contexto(proy({ ordenes })))).toBe(false);
    expect(hayRegion(contexto(proy({ acuerdos: ['f-2'], ordenes, relaciones: [rel('guerra')] })))).toBe(false);
  });
});

describe('los avisos', () => {
  const evento = (codigo: string, payload: object) => ({ codigo, mensaje: codigo, version: 1, heroesIds: [], momento: 'T', payload }) as never;
  const ultimo = () => avisos.historialDeAvisos()[0]?.texto;
  it('el acuerdo roto dice quién lo rompió, o que se acabó solo', () => {
    estadoCliente.proyeccionUltima = proy();
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-1', faccionBId: 'f-2', faccionId: 'f-2' }), 'h-1', 'recuperado');
    expect(ultimo()).toBe('Hattusa rompe el acuerdo comercial contigo.');
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-2', faccionBId: 'f-1' }), 'h-1', 'recuperado');
    expect(ultimo()).toBe('Se acaba el acuerdo comercial con Hattusa.');
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-2', faccionBId: 'f-3' }), 'h-1', 'recuperado');
    expect(ultimo()).toBe('Se acaba el acuerdo comercial con Hattusa.'); // ajeno: no sale
  });
  it('la propuesta de acuerdo (tipo 2) y su aceptación se leen como acuerdo comercial, y la de alianza (tipo 0) como alianza', () => {
    estadoCliente.proyeccionUltima = proy();
    avisos.procesar(evento('diplomacia.relacion_propuesta', { propuestaId: 'prop-1', faccionAId: 'f-2', faccionBId: 'f-1', tipo: 2 }), 'h-1', 'recuperado');
    expect(ultimo()).toContain('Hattusa te propone un acuerdo comercial');
    avisos.procesar(evento('diplomacia.relacion_aceptada', { propuestaId: 'prop-1', faccionAId: 'f-1', faccionBId: 'f-2', tipo: 2 }), 'h-1', 'recuperado');
    expect(ultimo()).toBe('Hattusa acepta el acuerdo comercial de Micenas.');
    avisos.procesar(evento('diplomacia.relacion_propuesta', { propuestaId: 'prop-2', faccionAId: 'f-2', faccionBId: 'f-1', tipo: 0 }), 'h-1', 'recuperado');
    expect(ultimo()).toContain('te propone una alianza');
  });
  it('la guerra y la paz se avisan a quien toca, y no las de otros', () => {
    estadoCliente.proyeccionUltima = proy();
    const dice = (codigo: string, payload: object): string | undefined => { avisos.reiniciarAvisos(); avisos.procesar(evento(codigo, payload), 'h-1', 'recuperado'); return ultimo(); };
    expect(dice('diplomacia.guerra_declarada', { atacanteId: 'f-2', contraId: 'f-1', arrastradas: [] })).toBe('Hattusa os declara la guerra.');
    expect(dice('diplomacia.guerra_declarada', { atacanteId: 'f-1', contraId: 'f-2', arrastradas: [] })).toBe('Declaráis la guerra a Hattusa.');
    expect(dice('diplomacia.guerra_declarada', { atacanteId: 'f-2', contraId: 'f-3', arrastradas: ['f-1'] })).toMatch(/^Hattusa declara la guerra a .* y vuestros tratos os meten en ella\.$/);
    expect(dice('diplomacia.guerra_declarada', { atacanteId: 'f-2', contraId: 'f-3', arrastradas: [] })).toBeUndefined();
    expect(dice('diplomacia.paz_propuesta', { faccionAId: 'f-1', faccionBId: 'f-2', faccionId: 'f-2' })).toBe('Hattusa os ofrece la paz.');
    expect(dice('diplomacia.paz_propuesta', { faccionAId: 'f-1', faccionBId: 'f-2', faccionId: 'f-1' })).toBeUndefined();
    expect(dice('diplomacia.paz_firmada', { faccionAId: 'f-2', faccionBId: 'f-1', faccionId: 'f-1' })).toBe('Paz con Hattusa: se acabó la guerra.');
    expect(dice('diplomacia.paz_firmada', { faccionAId: 'f-2', faccionBId: 'f-3', faccionId: 'f-3' })).toBeUndefined();
  });
  it('la ruta cancelada dice qué plaza ya no compra, vende, tiene Mercado o comercia', () => {
    const p = proy();
    const k = { modo: 'ruta', destinoAsentamientoId: 'as-9', paradaOrigen: {}, paradaDestino: { dejar: [{ recurso: 'trigo' }], recoger: [{ recurso: 'vino' }] }, vueltas: 0, paradaActual: 'destino' };
    estadoCliente.proyeccionUltima = { ...p, caravanas: [{ id: 'car-7', nombre: 'La Veloz', encargo: k }] } as unknown as ProyeccionJugador;
    const d = { caravanaId: 'car-7', plazaId: 'as-9' };
    expect(avisos.textoDeEncargo('comercio.encargo_cancelado', { ...d, motivo: 'sin_orden', recurso: 'trigo' })).toBe('La ruta de La Veloz se canceló: Argos ya no compra trigo; la caravana vuelve a casa.');
    expect(avisos.textoDeEncargo('comercio.encargo_cancelado', { ...d, motivo: 'sin_orden', recurso: 'vino' })).toBe('La ruta de La Veloz se canceló: Argos ya no vende vino; la caravana vuelve a casa.');
    expect(avisos.textoDeEncargo('comercio.encargo_cancelado', { ...d, motivo: 'sin_mercado' })).toBe('La ruta de La Veloz se canceló: Argos ya no tiene Mercado; la caravana vuelve a casa.');
    expect(avisos.textoDeEncargo('comercio.encargo_cancelado', { ...d, motivo: 'sin_acuerdo' })).toBe('La ruta de La Veloz se canceló: Argos ya no comercia contigo; la caravana vuelve a casa.');
  });
});

describe('el precio de las órdenes va en millonésimas de oro (fallo de Víctor, 2026-12-11: 200 de queso a 1 costaban 1 oro)', () => {
  it('al colocar una orden y en los topes de un encargo, 1 oro por unidad es 1.000.000', () => {
    const orden = traducirOrden('colocarOrdenMercado', { asentamientoId: 'as-1', tipo: 'venta', recurso: 'queso', cantidad: 200, precio: 1.5 }) as { value: { precio: bigint; cantidad: bigint } };
    expect([orden.value.precio, orden.value.cantidad]).toEqual([1_500_000n, 200_000n]);
    const k = traducirOrden('encargarCaravana', { caravanaId: 'car-1', destinoAsentamientoId: 'as-9', modo: 'envio', paradaOrigen: { recoger: [], dejar: [] }, paradaDestino: { recoger: [{ recurso: 'queso', cantidad: 200, precioMax: 1 }], dejar: [{ recurso: 'trigo', precioMin: 2 }] } }) as { value: { paradaDestino: { recoger: { precioMax: bigint }[]; dejar: { precioMin: bigint }[] } } };
    expect([k.value.paradaDestino.recoger[0]!.precioMax, k.value.paradaDestino.dejar[0]!.precioMin]).toEqual([1_000_000n, 2_000_000n]);
  });
});
