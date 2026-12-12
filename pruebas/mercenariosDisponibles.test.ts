// Mercenarios «disponibles» (diseño 2026-12-12): los del pool de la plaza o de tu Séquito, presentes y sin la orden «Contigo», se meten en escoltas y guarniciones;
// los «Contigo» no salen en ninguna otra lista. Para las guarniciones (plaza, pueblo, aldea, avanzada) solo cuenta el pool de la plaza madre, y a distancia.
import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, json: async () => ({}) })));
const { estaContigo } = await import('../src/ui/sequitoReglas');
const { mercenariosParaCaravana, mercenariosParaEjercito, mercenariosParaGuarnicion, htmlMercenariosPlaza, htmlMercenariosGuarnicion, esDisponible } = await import('../src/ui/mercenarios');
const { htmlPreparacion } = await import('../src/ui/convocatoria');
const { SUBPESTANA_GUARNICION } = await import('../src/ui/panelGuarnicion');
const { htmlCuerpoPueblo } = await import('../src/ui/pueblos');
const { htmlParteAvanzada } = await import('../src/ui/avanzadas');
const PLAZA = { campo: 'asentamientoId', id: 'as-1' } as const;
const htmlMercenariosGuarnicionDe = (pro: unknown, a: object): string => htmlMercenariosGuarnicion(pro as never, a as never, PLAZA, 'la plaza', (v: string) => v);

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
    const { guardando, libres } = mercenariosParaGuarnicion(p(a), a as never, PLAZA);
    expect(guardando.map((c) => c.mercenarioId)).toEqual(['heroe-7']);
    expect(libres.map((c) => c.mercenarioId)).toEqual(['heroe-6']);
  });
  it('solo es disponible el del pool sin orden, sin ser cedido y con el contrato sin acabar', () => {
    expect(esDisponible(contrato('x') as never)).toBe(true);
    expect(esDisponible(contrato('x', { orden: guarda }) as never)).toBe(false);
    expect(esDisponible(contrato('x', { comandanteId: 'otro' }) as never)).toBe(false);
    expect(esDisponible(contrato('x', { finAplazado: 'plazo' }) as never)).toBe(false);
  });
  it('a la guarnición solo se manda a los disponibles: el que guarda otra cosa no se ofrece', () => {
    const otra = orden('guardar', { campo: 'asentamientoId', id: 'as-9' });
    const a = plaza([contrato('heroe-6', { orden: otra }), contrato('heroe-7')]);
    expect(mercenariosParaGuarnicion(p(a), a as never, PLAZA).libres.map((c) => c.mercenarioId)).toEqual(['heroe-7']);
  });
  it('la escolta ofrece los disponibles presentes en la plaza (la ubicación llega en el pool), no los ausentes ni los que ya tienen orden', () => {
    const lejos = { tipo: 'asentamiento', asentamientoId: 'as-9' };
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { ubicacion: lejos }), contrato('heroe-8', { orden: guarda })]);
    expect(mercenariosParaCaravana(p(a), a as never).map((c) => c.mercenarioId)).toEqual(['heroe-6']);
  });
  it('el panel de guarnición los enseña: botón para los libres y carta de los que ya guardan', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: guarda })]);
    const html = SUBPESTANA_GUARNICION.html({ proyeccion: p(a), asentamiento: a, resideAqui: true, escapar: (v: string) => v } as never);
    expect(html).toContain('data-guarnicion-mercenario="heroe-6"');
    expect(html).not.toContain('data-guarnicion-mercenario="heroe-7"');
    expect(html).toContain('Patroclo');
    expect(html).toContain('data-guarnicion-quitar="heroe-7"');
  });
  it('«Quitar» solo a quien le alcanza la orden', () => {
    const a = plaza([contrato('heroe-7', { orden: guarda })]);
    const sinCargo = p(a) as unknown as { facciones: { reyId: string; miembros: { cargos: string[] }[] }[] };
    sinCargo.facciones[0]!.reyId = 'otro';
    sinCargo.facciones[0]!.miembros[0]!.cargos = [];
    expect(htmlMercenariosGuarnicionDe(sinCargo, a)).not.toContain('data-guarnicion-quitar');
    expect(htmlMercenariosGuarnicionDe(p(a), a)).toContain('data-guarnicion-quitar="heroe-7"');
  });

  it('para la guarnición solo vale el pool: ni el Séquito ni los cedidos, y no hace falta que estén presentes', () => {
    const lejos = { tipo: 'asentamiento', asentamientoId: 'as-9' };
    const a = plaza([contrato('heroe-6', { ubicacion: undefined }), contrato('heroe-7', { ubicacion: lejos }), contrato('heroe-8', { comandanteId: 'otro' }), contrato('heroe-9', { finAplazado: 'plazo' })]);
    const pro = p(a, [contrato('heroe-10', { comandanteId: 'h', trabajo: 'servicio_personal' })]);
    expect(mercenariosParaGuarnicion(pro, a as never, PLAZA).libres.map((c) => c.mercenarioId)).toEqual(['heroe-6', 'heroe-7']);
    const guardandoSequito = p(a, [contrato('heroe-10', { orden: guarda })]);
    expect(mercenariosParaGuarnicion(guardandoSequito, a as never, PLAZA).guardando).toEqual([]);
  });
  it('la guarnición de un pueblo y la de una avanzada ofrecen el pool de la madre con su objetivo', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: { tipo: 'guardar', objetivo: { campo: 'puebloId', id: 'pu-1' }, dadaPorId: 'h', unido: false } })]);
    const pro = p(a) as { heroesVisibles: object[] };
    pro.heroesVisibles = [{ heroeId: 'heroe-6', nivel: 12, fichaMercenario: { rango: 3 } }];
    const pueblo = { id: 'pu-1', madreId: 'as-1', propio: true, tipo: 'aldeaAgricola', almacen: {}, guarnicionJugadoresIds: [] };
    const hp = htmlCuerpoPueblo(pro as never, pueblo as never, 'guarnicion', (v) => v);
    expect(hp).toContain('data-guarnicion-mercenario="heroe-6"');
    expect(hp).toContain('Guarda la aldea');
    expect(hp).toContain('Nv 12');
    expect(hp).toContain('merc-insignia');
    const avanzada = { id: 'av-1', madreId: 'as-1', propia: true, etapa: 1, enRuinas: false, guarnicionJugadoresIds: [] };
    const ha = htmlParteAvanzada(pro as never, avanzada as never, 'guarnicion', (v) => v);
    expect(ha).toContain('data-guarnicion-mercenario="heroe-6"');
    expect(ha).not.toContain('Guarda la avanzada');
    const b = plaza([contrato('heroe-7', { orden: { tipo: 'guardar', objetivo: { campo: 'avanzadaId', id: 'av-1' }, dadaPorId: 'h', unido: false } })]);
    expect(htmlParteAvanzada(p(b), avanzada as never, 'guarnicion', (v) => v)).toContain('Guarda la avanzada');
  });
});

describe('Salir al mundo, Ejército: los mercenarios de la plaza', () => {
  const unida = orden('unirse', { campo: 'convocatoriaId', id: 'conv-1' });
  const convocatoria = { id: 'conv-1', lugar: { tipo: 'asentamiento', id: 'as-1' }, liderId: 'h', politicaDeUnion: 'aceptar', creadaEn: 0, integrantes: [], peticiones: [], soyLider: true, soyIntegrante: true };
  const pro = (a: object, conv: object = convocatoria) => Object.assign(p(a), { convocatorias: [conv], miConvocatoriaId: 'conv-1' }) as never;

  it('ofrece los disponibles presentes y deja quitar a los que ya van', () => {
    const lejos = { tipo: 'asentamiento', asentamientoId: 'as-9' };
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: unida }), contrato('heroe-8', { ubicacion: lejos }), contrato('heroe-9', { orden: guarda })]);
    const { van, libres } = mercenariosParaEjercito(pro(a), convocatoria as never);
    expect(van.map((c) => c.mercenarioId)).toEqual(['heroe-7']);
    expect(libres.map((c) => c.mercenarioId)).toEqual(['heroe-6']);
  });
  it('la preparación los enseña con «Añadir» y «Quitar»; sin ser el Líder, no', () => {
    const a = plaza([contrato('heroe-6'), contrato('heroe-7', { orden: unida })]);
    const h = htmlPreparacion(pro(a), (v) => v)!.izquierda;
    expect(h).toContain('data-conv-merc-anadir="heroe-6"');
    expect(h).toContain('data-conv-merc-quitar="heroe-7"');
    expect(mercenariosParaEjercito(pro(a, { ...convocatoria, soyLider: false }), { ...convocatoria, soyLider: false } as never)).toEqual({ van: [], libres: [] });
  });
});
