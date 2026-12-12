// Mercenarios «disponibles» (diseño 2026-12-12): los del pool de la plaza o de tu Séquito, presentes y sin la orden «Contigo», se meten en escoltas y guarniciones;
// los «Contigo» no salen en ninguna otra lista.
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const { estaContigo } = await import('../src/ui/sequitoReglas');
const { mercenariosParaCaravana, mercenariosParaGuarnicion, htmlMercenariosPlaza } = await import('../src/ui/mercenarios');
const { SUBPESTANA_GUARNICION } = await import('../src/ui/panelGuarnicion');

const EN_PLAZA = { tipo: 'asentamiento', asentamientoId: 'as-1' };
const orden = (tipo: string, objetivo: object) => ({ tipo, objetivo, dadaPorId: 'h', unido: false });
const contrato = (id: string, extra: object = {}) => ({ mercenarioId: id, trabajo: 'permanente', ubicacion: EN_PLAZA, ...extra });
const contigo = orden('unirse', { campo: 'heroeId', id: 'h' });
const guarda = orden('guardar', { campo: 'asentamientoId', id: 'as-1' });
const plaza = (contratos: object[]) => ({ id: 'as-1', nombre: 'Tirinto', faccionId: 'f-1', posicion: { x: 0, y: 0 }, nivel: 3, edificios: [], contratos, cupoGuarnicion: 10 });
const p = (a: object, sequito: object[] = []) => ({
  heroeId: 'h', faccionId: 'f-1', instante: 0, heroe: { ubicacion: EN_PLAZA, escuadrones: [], sequito },
  facciones: [{ id: 'f-1', reyId: 'h', miembros: [{ heroeId: 'h', residenciaId: 'as-1', cargos: ['rey'] }] }],
  asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], ejercitos: [], caravanas: [], heroesVisibles: [],
  nombresDeCompaneros: { 'heroe-6': 'Aquiles', 'heroe-7': 'Patroclo', 'heroe-8': 'Héctor' },
}) as never;

describe('estaContigo', () => {
  it('solo la orden unirse a un héroe, de cualquiera', () => {
    expect(estaContigo(contrato('x', { orden: contigo }) as never)).toBe(true);
    expect(estaContigo(contrato('x', { orden: orden('unirse', { campo: 'heroeId', id: 'otro' }) }) as never)).toBe(true);
    expect(estaContigo(contrato('x', { orden: orden('unirse', { campo: 'ejercitoId', id: 'ej-1' }) }) as never)).toBe(false);
    expect(estaContigo(contrato('x', { orden: guarda }) as never)).toBe(false);
    expect(estaContigo(contrato('x') as never)).toBe(false);
  });
});

describe('mercenarios disponibles', () => {
  it('los «Contigo» no se ofrecen para la caravana ni salen en la ventana de la plaza', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: contigo })]);
    const pro = p(a, [contrato('heroe-8', { comandanteId: 'h', trabajo: 'servicio_personal', orden: contigo })]);
    expect(mercenariosParaCaravana(pro, a as never).map((c) => c.mercenarioId)).toEqual(['heroe-6']);
    const html = htmlMercenariosPlaza(pro, a as never, (v) => v);
    expect(html).toContain('Aquiles');
    expect(html).not.toContain('Patroclo');
  });
  it('la guarnición separa los que ya guardan la plaza de los que se pueden mandar, sin los «Contigo»', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: guarda }), contrato('heroe-8', { orden: contigo })]);
    const { guardando, libres } = mercenariosParaGuarnicion(p(a), a as never);
    expect(guardando.map((c) => c.mercenarioId)).toEqual(['heroe-7']);
    expect(libres.map((c) => c.mercenarioId)).toEqual(['heroe-6']);
  });
  it('un defensor de otra plaza no se ofrece a esta', () => {
    const a = plaza([contrato('heroe-6', { trabajo: 'defender', objetivo: { campo: 'asentamientoId', id: 'as-9' } }), contrato('heroe-7', { trabajo: 'defender', objetivo: { campo: 'asentamientoId', id: 'as-1' } })]);
    expect(mercenariosParaGuarnicion(p(a), a as never).libres.map((c) => c.mercenarioId)).toEqual(['heroe-7']);
  });
  it('el panel de guarnición los enseña: botón para los libres y carta de los que ya guardan', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: guarda })]);
    const html = SUBPESTANA_GUARNICION.html({ proyeccion: p(a), asentamiento: a, resideAqui: true, escapar: (v: string) => v } as never);
    expect(html).toContain('data-guarnicion-mercenario="heroe-6"');
    expect(html).not.toContain('data-guarnicion-mercenario="heroe-7"');
    expect(html).toContain('Patroclo');
  });
});
