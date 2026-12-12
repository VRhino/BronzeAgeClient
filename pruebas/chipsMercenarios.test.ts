// Desplegables → chips en mercenarios, Séquito, decisiones y campamento (lista 5.5, 5.6, 5.9, 5.13 y 5.14) y la ficha «Permanente» solo a quien la firma (D).
import { describe, expect, test, vi } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, CampamentoMercenarios, ContratoMercenario } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
const { htmlMercenariosPlaza, htmlSelect, htmlTablonMercenarios, objetivosPropios, porCercania } = await import('../src/ui/mercenarios');
const { pintarLoQueDecides } = await import('../src/ui/mercenarioDecide');
const { htmlSeccionCampamento } = await import('../src/ui/pantallaCampamento');

const e = (t: string): string => t;
const contrato = (id: string, extra: Partial<ContratoMercenario> = {}): ContratoMercenario =>
  ({ mercenarioId: id, faccionId: 'f-1', asentamientoId: 'as-1', trabajo: 'defender', firmadoPorId: 'heroe-9', puestoFirma: 'rey', campamentoBaseId: 'camp-1', renombre: 0, unido: false, ...extra }) as ContratoMercenario;
const plaza = (id: string, x: number, contratos?: ContratoMercenario[]): Asentamiento => ({ id, nombre: id, faccionId: 'f-1', posicion: { x, y: 0 }, contratos }) as unknown as Asentamiento;
const proy = (cargos: string[] = [], reyId = 'heroe-9', reside = 'as-1'): ProyeccionJugador =>
  ({
    heroeId: 'heroe-1', faccionId: 'f-1', instante: 0,
    heroe: { id: 'heroe-1', displayName: 'Yo', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, monedas: 0, escuadrones: [], inventario: [] },
    ejercitos: [], asentamientos: [plaza('as-1', 0)], asentamientosConocidos: [], asentamientosAvistados: [], caravanasAvistadas: [], pueblos: [], avanzadas: [], caravanas: [],
    convocatorias: [], campamentosBandidos: [], campamentosMercenarios: [{ id: 'camp-1', residentesIds: [] }], heroesVisibles: [], ejercitosAvistados: [], relaciones: [], nombresDeCompaneros: {},
    facciones: [{ id: 'f-1', nombre: 'Uno', nivel: 1, reyId, miembros: [{ heroeId: 'heroe-1', residenciaId: reside, cargos, participacion: 0 }] }],
  }) as unknown as ProyeccionJugador;
/** Los valores de los chips del grupo cuyo input oculto lleva `atributo`, en orden. */
const chips = (h: string, atributo: string): string[] => {
  const i = h.indexOf(atributo);
  expect(i, `falta ${atributo}`).toBeGreaterThan(-1);
  const grupo = h.slice(h.lastIndexOf('<div class="eleccion', i), h.indexOf('</div>', i));
  expect(grupo).toMatch(new RegExp(`<input type="hidden" ${atributo}`));
  return [...grupo.matchAll(/data-eleccion-valor="([^"]*)"/g)].map((m) => m[1]!);
};

const tablon = [{ heroeId: 'heroe-30', tropa: [], tarifas: [{ plazoDias: 3, oro: 112, monedas: 11200 }, { oro: 900, monedas: 90000 }] }];

describe('D: la ficha «Permanente» del plazo', () => {
  test('sin cargo no sale', () => {
    const h = htmlTablonMercenarios(proy(), tablon as never, e, { id: 'camp-1', residentesIds: [] });
    expect(h).not.toContain('<span>Permanente</span>');
    expect(h).toContain('<span>3 días</span>');
  });
  test('con el Rey que reside en una plaza, sí', () => {
    const p = proy([], 'heroe-1');
    p.heroe.sequito = [contrato('heroe-6')];
    expect(htmlTablonMercenarios(p, tablon as never, e, { id: 'camp-1', residentesIds: [] })).toContain('data-merc-tarifa="perm"');
  });
});

describe('5.5: pagar con', () => {
  test('el tablón: chips con el saldo', () => {
    const fuentes = [{ pagarCon: 'almacen', nombre: 'el almacén de la plaza', saldo: 300, enMonedas: false }, { pagarCon: 'monedas', nombre: 'tus monedas', saldo: 5000, enMonedas: true }];
    const h = htmlTablonMercenarios(proy(), tablon as never, e, undefined, { plaza: { posicion: { x: 0, y: 0 } }, fuentes: fuentes as never });
    expect(chips(h, 'data-merc-pagar')).toEqual(['almacen', 'monedas']);
    expect(h).toContain('<small>🪙 300</small>');
    expect(h).not.toContain('<select');
  });
  test('para ti desde la taberna: el vale paga la firma; pagando con el almacén de la plaza «Para mí» no se ofrece (fallo de Víctor, 2026-12-11)', () => {
    const region = (pagarCon: string) => ({ plaza: { posicion: { x: 0, y: 0 } }, fuentes: [
      ...(pagarCon === 'vale' ? [{ pagarCon: 'vale', nombre: 'tu vale de 3 días', saldo: 1, enMonedas: false, vale: 3 }] : []),
      { pagarCon: 'almacenPlaza', nombre: 'el almacén de la plaza', saldo: 3000, enMonedas: false }, { pagarCon: 'monedas', nombre: 'tus monedas', saldo: 5000, enMonedas: true }] });
    const conVale = htmlTablonMercenarios(proy(), tablon as never, e, undefined, region('vale') as never);
    expect(conVale).toContain('data-merc-trabajo="servicio_personal"');
    expect(conVale).toContain('gratis con tu vale');
    const conAlmacen = htmlTablonMercenarios(proy(), tablon as never, e, undefined, region('almacenPlaza') as never);
    expect(conAlmacen).not.toContain('data-merc-trabajo="servicio_personal"');
    const tarifas = conAlmacen.slice(conAlmacen.indexOf('merc-tarifas'), conAlmacen.indexOf('merc-tarifas') + 600);
    expect(tarifas).toContain('🪙');
    expect(tarifas).not.toContain('💰');
  });
  test('el mercado del campamento: almacén o carro, con su oro', () => {
    const p = proy();
    p.heroe.ubicacion = { tipo: 'mercenarios', campamentoId: 'camp-1' } as never;
    p.heroe.carro = { oro: 40 };
    p.heroe.almacenPersonal = { oro: 500 };
    const c = { id: 'camp-1', residentesIds: ['heroe-1'], mercado: { trigo: 10 } } as unknown as CampamentoMercenarios;
    const h = htmlSeccionCampamento('mercado', p, c, e);
    expect(chips(h, 'data-mercado-pagar')).toEqual(['almacenPersonal', 'carro']);
    expect(h).toContain('<small>🪙 40</small>');
  });
});

describe('la ventana de la plaza', () => {
  test('5.6: la prórroga, días y pago en chips (se abren con el botón «Prorrogar»)', async () => {
    const p = proy(['gobernador@as-1']);
    p.heroe.monedas = 700;
    const a = plaza('as-1', 0, [contrato('heroe-5', { venceEn: 86_400_000, plazoDias: 3 })]);
    const oyentes: (() => void)[] = [];
    const boton = { dataset: { mercProrrogarAbrir: 'heroe-5' }, addEventListener: (_: string, f: () => void) => oyentes.push(f) };
    (await import('../src/ui/mercenarios')).cablearMercenariosPlaza({ querySelector: () => null, querySelectorAll: (s: string) => (s === '[data-merc-prorrogar-abrir]' ? [boton] : []) } as never, p, a, async () => null, () => undefined);
    oyentes[0]!();
    const h = htmlMercenariosPlaza(p, a, e);
    oyentes[0]!();
    expect(chips(h, 'data-merc-prorroga="heroe-5"')).toEqual(['1', '3', '7']);
    expect(chips(h, 'data-merc-prorroga-pago="heroe-5"')).toEqual(['', 'monedas']);
    expect(h).not.toContain('<select');
  });
  test('sin poder prorrogar, no hay chips de días', () => {
    expect(htmlMercenariosPlaza(proy(), plaza('as-1', 0, [contrato('heroe-5', { venceEn: 86_400_000, plazoDias: 3 })]), e)).not.toContain('data-merc-prorroga=');
  });
  test('5.13 y 5.14: ceder a un héroe y mudar a otra plaza, en fila', () => {
    const p = proy([], 'heroe-1');
    const perm = plaza('as-1', 0, [contrato('heroe-5', { trabajo: 'permanente' })]);
    p.asentamientos = [perm, plaza('as-2', 9)];
    const h = htmlMercenariosPlaza(p, perm, e);
    expect(chips(h, 'data-merc-ceder-a="heroe-5"')).toEqual(['heroe-1']);
    expect(chips(h, 'data-merc-mudar-a="heroe-5"')).toEqual(['asentamientoId:as-2']);
    expect(h).toContain('eleccion eleccion-fila');
  });
});

describe('5.14: objetivos y lugares por cercanía', () => {
  const p = proy();
  p.asentamientos = [plaza('as-1', 0), plaza('as-lejos', 50), plaza('as-cerca', 10)];
  test('objetivos: del más cercano al más lejano, con la distancia como detalle', () => {
    const h = htmlSelect('data-merc-objetivo="defender"', porCercania(p, objetivosPropios(p).plazas), e);
    expect(chips(h, 'data-merc-objetivo="defender"')).toEqual(['asentamientoId:as-1', 'asentamientoId:as-cerca', 'asentamientoId:as-lejos']);
    expect(h).toContain('<small>a 10 u</small>');
  });
  test('sin opciones, el input vacío y la nota', () => {
    expect(htmlSelect('data-merc-ceder-a="x"', [], e, 'Nadie')).toBe('<input type="hidden" data-merc-ceder-a="x" value="" /><small class="asent-lado-nota">Nadie</small>');
  });
});

test('5.9: la tropa del premio, en cartas con su icono', () => {
  const caja = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const p = { heroeId: 'h1', instante: 0, heroe: { eleccionesPieza: [] } } as unknown as ProyeccionJugador;
  const c = { mercenarioId: 'm1', comandanteId: 'h1', firmadoPorId: 'h1', premios: 1, tropasDePremio: ['lancero', 'arquero'] } as unknown as ContratoMercenario;
  pintarLoQueDecides(caja as never, p, 'm1', c, async () => null, () => {});
  expect(chips(caja.innerHTML, 'data-dec-tropa')).toEqual(['lancero', 'arquero']);
  expect(caja.innerHTML).toContain('eleccion eleccion-cartas');
  expect(caja.innerHTML).toContain('<svg');
});
