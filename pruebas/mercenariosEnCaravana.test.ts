// Mercenarios en la escolta de la caravana (peticiones del playtest 2026-12-07, §7): la fila «Mercenarios» ofrece los presentes en la plaza que puedes mandar,
// enseña los que van dentro (también en ruta) y los hechos y rechazos nuevos tienen su texto.
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const { htmlRutas, htmlEscoltaPuesta } = await import('../src/ui/panelMercado');
const { textoDeHechoMercenario } = await import('../src/ui/mercenarios');
const { explicarError: textoDeRechazo } = await import('../src/ui/erroresServidor');

const e = (v: string): string => v;
const AQUI = { x: 0, y: 0 };
const EN_PLAZA = { tipo: 'asentamiento', asentamientoId: 'as-1' };
const contrato = (id: string, extra: object = {}) => ({ mercenarioId: id, trabajo: 'permanente', ubicacion: EN_PLAZA, ...extra });
const origen = (contratos: object[]) => ({ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: AQUI, nivel: 3, edificios: [], heroesFundadoresIds: ['h'], cargos: { gobernadorId: 'otro' }, contratos });
const parada = { recoger: [], esperarExistencias: false, dejar: [], desecharSobrante: false };
const encargo = { modo: 'ruta', destinoAsentamientoId: 'as-2', paradaOrigen: parada, paradaDestino: parada, vueltas: 0, paradaActual: 'origen', fase: '', cancelado: false };
const caravana = (extra: object = {}) => ({ id: 'car-1', tipo: 'comercial', origenAsentamientoId: 'as-1', estado: 'esperando', posicionActual: AQUI, encargo, contenido: {}, escoltaIds: [], escoltaLiderazgo: { usado: 0, cupo: 100 }, ...extra });
const p = (a: object, caravanas: object[], miembro: object = {}, sequito: object[] = []) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { ubicacion: EN_PLAZA, escuadrones: [], sequito },
  facciones: [{ id: 'f-1', miembros: [{ heroeId: 'h', residenciaId: 'as-1', cargos: [], ...miembro }] }],
  asentamientos: [a, { id: 'as-2', nombre: 'Micenas', faccionId: 'f-1', posicion: { x: 50, y: 0 } }], asentamientosAvistados: [], asentamientosConocidos: [], ejercitos: [], caravanas,
  nombresDeCompaneros: { 'heroe-6': 'Aquiles', 'heroe-7': 'Patroclo' }, heroesVisibles: [],
}) as never;

describe('añadir un mercenario a la caravana', () => {
  it('ofrece los de tu Séquito presentes en la plaza y no los que están en otra', () => {
    const a = origen([]);
    const html = htmlRutas(p(a, [caravana()], {}, [contrato('heroe-6', { comandanteId: 'h', trabajo: 'servicio_personal' }), contrato('heroe-7', { comandanteId: 'h', ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-9' } })]), a as never, e);
    expect(html).toContain('data-anadir-mercenario="heroe-6"');
    expect(html).not.toContain('data-anadir-mercenario="heroe-7"');
  });
  it('ofrece los del pool solo a quien puede mandarlos (el Rey sí, un residente sin cargo no)', () => {
    const a = origen([contrato('heroe-6')]);
    expect(htmlRutas(p(a, [caravana()], { cargos: ['rey'] }), a as never, e)).toContain('data-anadir-mercenario="heroe-6"');
    expect(htmlRutas(p(a, [caravana()]), a as never, e)).not.toContain('data-anadir-mercenario');
  });
  it('en ruta enseña los que van dentro pero no ofrece añadir ni sacar', () => {
    const a = origen([contrato('heroe-7')]);
    const dentro = { escoltaMercenarios: [{ heroeId: 'heroe-6', escuadras: [{ tropaId: 'lancero', cantidad: 12, heroeId: 'heroe-6' }] }] };
    const html = htmlRutas(p(a, [caravana({ ...dentro, estado: 'en_transito' })], { cargos: ['rey'] }), a as never, e);
    expect(html).toContain('Aquiles');
    expect(html).not.toContain('data-anadir-mercenario');
    expect(html).not.toContain('data-quitar-mercenario');
  });
  it('parada en su origen, el que lo puso lo saca y el que va dentro no se ofrece otra vez', () => {
    const a = origen([contrato('heroe-6')]);
    const dentro = { escoltaMercenarios: [{ heroeId: 'heroe-6', escuadras: [] }] };
    const html = htmlRutas(p(a, [caravana(dentro)], { cargos: ['rey'] }), a as never, e);
    expect(html).toContain('data-quitar-mercenario="heroe-6"');
    expect(html).not.toContain('data-anadir-mercenario');
  });
});

describe('la ficha de la caravana', () => {
  it('enseña los mercenarios con su nombre y sus escuadras', () => {
    const c = caravana({ escoltaMercenarios: [{ heroeId: 'heroe-6', escuadras: [{ tropaId: 'lancero', cantidad: 12, heroeId: 'heroe-6' }] }] });
    const html = htmlEscoltaPuesta(c as never, p(origen([]), [c]), e);
    expect(html).toContain('Mercenarios');
    expect(html).toContain('Aquiles');
    expect(html).toContain('12');
  });
});

describe('hechos y rechazos', () => {
  it('los hechos de entrar y salir de la caravana tienen texto', () => {
    expect(textoDeHechoMercenario('mercenarios.entra_en_caravana', { mercenario: 6, caravana: 1 }, null)).toContain('entra en una caravana');
    expect(textoDeHechoMercenario('mercenarios.sale_de_caravana', { mercenario: 6, caravana: 1, enLaPlaza: 1 }, null)).toContain('en la plaza');
    expect(textoDeHechoMercenario('mercenarios.sale_de_caravana', { mercenario: 6, caravana: 1, enLaPlaza: 0 }, null)).toContain('en el mapa');
  });
  it('los rechazos nuevos tienen texto', () => {
    for (const c of ['mercenario.no_esta_presente', 'mercenario.ya_va_en_caravana', 'mercenario.no_va_en_la_caravana']) expect(textoDeRechazo(c)).not.toBe(c);
  });
});
