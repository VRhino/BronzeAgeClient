// Acuerdo comercial, rutas a otras Facciones y caravana simple (diseño de comercio y caravanas §4, §5 y §6): con quién se comercia, qué parada ajena
// se ofrece y con qué recursos y precios, el acuerdo en la diplomacia, el «Tomar» a distancia y los avisos. Sin DOM: sobre el HTML.
import { describe, expect, it, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import { traducirOrden } from '../src/motor/ordenes';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
const { comerciaCon, destinosDeCaravanaSimple, oroDelCircuito, recursosDeParadaAjena, seOfreceComoParada, tieneAcuerdoComercial } = await import('../src/ui/comercioEntreFacciones');
const { htmlDiplomacia, htmlPropuesta } = await import('../src/ui/panelDiplomacia');
const { htmlFormulario } = await import('../src/ui/encargoCaravana');
const { SUBPESTANA_REGION } = await import('../src/ui/tabernaRegion');
const avisos = await import('../src/ui/avisos');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { explicarError } = await import('../src/ui/erroresServidor');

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
  it('solo ofrece una plaza ajena si se comercia con ella y tiene órdenes activas', () => {
    const argos = { id: 'as-9', faccionId: 'f-2' };
    expect(seOfreceComoParada(proy({ acuerdos: ['f-2'], ordenes: ordenesArgos }), argos)).toBe(true);
    expect(seOfreceComoParada(proy({ ordenes: ordenesArgos }), argos)).toBe(false); // sin acuerdo
    expect(seOfreceComoParada(proy({ acuerdos: ['f-2'] }), argos)).toBe(false); // sin órdenes
    expect(seOfreceComoParada(proy({ acuerdos: ['f-2'], ordenes: [ordenesArgos[2]!] }), argos)).toBe(false); // la cancelada no cuenta
    expect(seOfreceComoParada(proy(), { id: 'as-2', faccionId: 'f-1' })).toBe(true);
  });
  it('vender: los recursos con orden de compra; comprar: los de venta; cada uno con el precio de su orden', () => {
    const p = proy({ acuerdos: ['f-2'], ordenes: [...ordenesArgos, orden('o-4', 'as-9', 'compra', 'madera', 1.5, { cantidad: 10, cantidadCumplida: 4 }), orden('o-5', 'as-9', 'compra', 'piedra', 1, { cantidadCumplida: 100 })] });
    expect(recursosDeParadaAjena(p, 'as-9', 'dejar')).toEqual([{ recurso: 'trigo', precio: 2, pendiente: 100 }, { recurso: 'madera', precio: 1.5, pendiente: 6 }]);
    expect(recursosDeParadaAjena(p, 'as-9', 'recoger')).toEqual([{ recurso: 'vino', precio: 5, pendiente: 100 }]);
  });
  it('el formulario de la parada ajena enseña solo esos recursos y esconde las plazas sin acuerdo', () => {
    const caravana = { id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: { x: 0, y: 0 } } as never;
    const p = proy({ acuerdos: ['f-2'], ordenes: ordenesArgos });
    const html = htmlFormulario(caravana, p, p.asentamientos[0]!, 100, (t) => t);
    expect(html).toContain('Argos');
    expect(html).not.toContain('Ilion'); // Troya: sin acuerdo
    // la parada 1 es la propia (Pilos): cambiar a Argos pinta la ajena con sus órdenes
    const k = { modo: 'ruta', destinoAsentamientoId: 'as-9', paradaOrigen: { recoger: [{ recurso: 'trigo', cantidad: 10 }], esperarExistencias: false, dejar: [], desecharSobrante: false }, paradaDestino: { recoger: [], esperarExistencias: false, dejar: [], desecharSobrante: false }, vueltas: 0, paradaActual: 'origen', fase: '', cancelado: false };
    const ajena = htmlFormulario({ ...(caravana as object), id: 'car-2', encargo: k } as never, p, p.asentamientos[0]!, 100, (t) => t);
    const parada = ajena.slice(ajena.indexOf('Parada 1'));
    expect(parada).toContain('data-enc-dej-poner="1:trigo"'); // vender: trigo (orden de compra) y que alguna parada recoge
    expect(parada).toContain('data-enc-rec-poner="1:vino"'); // comprar: vino (orden de venta)
    expect(parada).not.toContain('data-enc-rec-poner="1:cobre"'); // la orden cancelada no sirve
    expect(parada).not.toContain('data-enc-rec-poner="1:trigo"'); // nadie le vende trigo
  });
  it('si el borrador se abrió sin plazas que ofrecer y luego llegan las órdenes, la parada es la que marcan los chips (fallo de Víctor, 2026-12-11)', () => {
    const caravana = { id: 'car-3', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', posicionActual: { x: 0, y: 0 } } as never;
    const sola = (ordenes: object[]) => { const p = proy({ acuerdos: ['f-2'], ordenes }); (p as { asentamientos: unknown[] }).asentamientos = [p.asentamientos[0]]; return p; };
    htmlFormulario(caravana, sola([]), sola([]).asentamientos[0]!, 100, (t) => t); // sin órdenes: el borrador nace sin plaza
    const p = sola(ordenesArgos);
    const html = htmlFormulario(caravana, p, p.asentamientos[0]!, 100, (t) => t);
    const parada = html.slice(html.indexOf('Parada 1'));
    expect(parada).toContain('plaza ajena: vende y compra a sus órdenes');
    expect(parada).toContain('data-enc-rec-poner="1:vino"');
    expect(parada).not.toContain('data-enc-rec-poner="1:madera"');
  });
});

describe('la caravana simple', () => {
  it('solo ofrece plazas de tu Facción', () => {
    const lista = [{ id: 'as-2', faccionId: 'f-1' }, { id: 'as-9', faccionId: 'f-2' }];
    expect(destinosDeCaravanaSimple(proy({ acuerdos: ['f-2'] }), lista)).toEqual([{ id: 'as-2', faccionId: 'f-1' }]);
  });
});

describe('el acuerdo comercial en la diplomacia', () => {
  const e = (t: string): string => t;
  it('se ofrece a quien no lo tiene ni está en guerra, y a Rey o Embajador', () => {
    const p = proy();
    expect(htmlPropuesta(p, p.facciones[0]!, 'f-2', e)).toContain('data-propuesta-poner="comercio"');
    expect(htmlPropuesta(proy({ acuerdos: ['f-2'] }), p.facciones[0]!, 'f-2', e)).not.toContain('data-propuesta-poner="comercio"');
    expect(htmlPropuesta(proy({ relaciones: [rel('guerra')] }), p.facciones[0]!, 'f-2', e)).not.toContain('data-propuesta-poner="comercio"');
    expect(htmlPropuesta(proy({ propuestas: [{ id: 'prop-1', tipo: 'comercio', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1 }] }), p.facciones[0]!, 'f-2', e)).not.toContain('data-propuesta-poner="comercio"');
    const sinCargo = proy({ faccion: { reyId: 'h-9' } });
    expect(htmlPropuesta(sinCargo, sinCargo.facciones[0]!, 'f-2', e)).toBe('');
  });
  it('la alianza no impide firmarlo aparte, y una propuesta de alianza pendiente tampoco', () => {
    const p = proy({ relaciones: [rel('alianza')] });
    expect(htmlPropuesta(p, p.facciones[0]!, 'f-2', e)).toContain('data-propuesta-poner="comercio"');
    const q = proy({ propuestas: [{ id: 'prop-2', tipo: 'alianza', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1 }] });
    expect(htmlPropuesta(q, q.facciones[0]!, 'f-2', e)).toContain('data-propuesta-poner="comercio"');
  });
  it('el acuerdo firmado se ve con «Romper acuerdo»; la alianza dice que ya comercia', () => {
    const p = proy({ acuerdos: ['f-2'], relaciones: [rel('alianza', 'f-1', 'f-3')] });
    const html = htmlDiplomacia(p, p.facciones[0]!, e);
    expect(html).toContain('Acuerdo comercial con Hattusa');
    expect(html).toContain('data-dipl-romper-acuerdo="f-2"');
    expect(html).toContain('Ya comerciáis');
    const ficha = htmlDiplomacia(p, p.facciones[0]!, e, { id: 'f-3', nombre: 'Troya' });
    expect(ficha).not.toContain('Acuerdo comercial con Hattusa');
  });
  it('la propuesta pendiente se lee como acuerdo comercial y se contesta con las órdenes de siempre', () => {
    const recibida = proy({ propuestas: [{ id: 'prop-3', tipo: 'comercio', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1e9 }] });
    const html = htmlDiplomacia(recibida, recibida.facciones[0]!, e);
    expect(html).toContain('Hattusa te propone un acuerdo comercial');
    expect(html).toContain('data-dipl-responder="prop-3" data-tipo="comercio" data-aceptar="si"');
    expect(htmlDiplomacia(proy({ propuestas: [{ id: 'prop-4', tipo: 'comercio', faccionAId: 'f-1', faccionBId: 'f-2', expiraEn: 1e9 }] }), recibida.facciones[0]!, e)).toContain('Propones un acuerdo comercial a Hattusa');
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
  it('cobra lo que vende a sus órdenes de compra y paga lo que compra a las de venta, con la tasa y redondeando hacia arriba; primero vende', () => {
    // origen recoge 100 de trigo; en Argos vende todo a 2 (100 × 2 × 0,92 = 184) y compra 20 de vino a 5 (20 × 5 × 1,08 = 108)
    const r = oroDelCircuito(p, ['as-1', 'as-9'], [parada([{ recurso: 'trigo', cantidad: 100 }]), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }], [{ recurso: 'trigo', precioMin: 2 }])], [false, true], 0.08, 50);
    expect(r).toEqual([undefined, { paga: 108, cobra: 184, saldo: 126 }]);
  });
  it('sin bastante oro en la capital el saldo queda en negativo; un precio que la orden no cumple no mueve nada', () => {
    const r = oroDelCircuito(p, ['as-1', 'as-9'], [parada(), parada([{ recurso: 'vino', cantidad: 20, precioMax: 5 }])], [false, true], 0.08, 100);
    expect(r[1]).toEqual({ paga: 108, cobra: 0, saldo: -8 });
    const barato = oroDelCircuito(p, ['as-1', 'as-9'], [parada([{ recurso: 'trigo', cantidad: 10 }]), parada([{ recurso: 'vino', cantidad: 20, precioMax: 4 }], [{ recurso: 'trigo', precioMin: 3 }])], [false, true], 0.08, 0);
    expect(barato[1]).toEqual({ paga: 0, cobra: 0, saldo: 0 });
  });
});

describe('tomar a distancia', () => {
  const contexto = (p: ProyeccionJugador) => ({ proyeccion: p, asentamiento: p.asentamientos[0], escapar: (t: string) => t, resideAqui: true, refrescar: () => {}, ejecutar: async () => null }) as never;
  const ordenes = [orden('o-1', 'as-9', 'venta', 'vino', 5), orden('o-2', 'as-8', 'venta', 'cobre', 4)];
  const flota = [{ id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'disponible', capacidad: 50 }];
  it('solo se ofrece «Tomar» en las plazas con las que se comercia; las demás, solo para ver', () => {
    const p = { ...proy({ acuerdos: ['f-2'], ordenes }), caravanas: flota, informesRegion: [] } as unknown as ProyeccionJugador;
    p.facciones[0]!.informesRegion = [{ region: 3, tipo: 'ordenes', compradoEn: 0, caducaEn: 1e9, libreEn: 1e9 }];
    const html = SUBPESTANA_REGION.html(contexto(p));
    expect(html).toContain('data-region-tomar="o-1"');
    expect(html).not.toContain('data-region-tomar="o-2"');
    expect(html).toContain('solo para ver');
  });
  it('sin informe, la pestaña sale si ves órdenes de una Facción con la que comercias', () => {
    expect(SUBPESTANA_REGION.visible!(contexto(proy({ acuerdos: ['f-2'], ordenes })))).toBe(true);
    expect(SUBPESTANA_REGION.visible!(contexto(proy({ ordenes })))).toBe(false);
    expect(SUBPESTANA_REGION.visible!(contexto(proy({ acuerdos: ['f-2'], ordenes, relaciones: [rel('guerra')] })))).toBe(false);
  });
});

describe('los avisos', () => {
  const evento = (codigo: string, payload: object) => ({ codigo, mensaje: codigo, version: 1, heroesIds: [], momento: 'T', payload }) as never;
  const ultimo = () => avisos.historialDeAvisos()[0]?.texto;
  it('el acuerdo roto dice quién lo rompió, o que se acabó solo', () => {
    estadoCliente.proyeccionUltima = proy();
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-1', faccionBId: 'f-2', faccionId: 'f-2' }), 'h-1', 'historico');
    expect(ultimo()).toBe('Hattusa rompe el acuerdo comercial contigo.');
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-2', faccionBId: 'f-1' }), 'h-1', 'historico');
    expect(ultimo()).toBe('Se acaba el acuerdo comercial con Hattusa.');
    avisos.procesar(evento('diplomacia.acuerdo_roto', { faccionAId: 'f-2', faccionBId: 'f-3' }), 'h-1', 'historico');
    expect(ultimo()).toBe('Se acaba el acuerdo comercial con Hattusa.'); // ajeno: no sale
  });
  it('la propuesta de acuerdo (tipo 2) y su aceptación se leen como acuerdo comercial, y la de alianza (tipo 0) como alianza', () => {
    estadoCliente.proyeccionUltima = proy();
    avisos.procesar(evento('diplomacia.relacion_propuesta', { propuestaId: 'prop-1', faccionAId: 'f-2', faccionBId: 'f-1', tipo: 2 }), 'h-1', 'historico');
    expect(ultimo()).toContain('Hattusa te propone un acuerdo comercial');
    avisos.procesar(evento('diplomacia.relacion_aceptada', { propuestaId: 'prop-1', faccionAId: 'f-1', faccionBId: 'f-2', tipo: 2 }), 'h-1', 'historico');
    expect(ultimo()).toBe('Hattusa acepta el acuerdo comercial de Micenas.');
    avisos.procesar(evento('diplomacia.relacion_propuesta', { propuestaId: 'prop-2', faccionAId: 'f-2', faccionBId: 'f-1', tipo: 0 }), 'h-1', 'historico');
    expect(ultimo()).toContain('te propone una alianza');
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
