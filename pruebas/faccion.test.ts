// La ventana de Facción: con quién hay trato, qué se puede proponer, firmar y romper, quién puede hacer cada cosa y qué órdenes salen de cada botón.
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { botones, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const confirmar = vi.hoisted(() => vi.fn(async (_texto: string, _o: object) => true));
vi.mock('../src/ui/dialogo', async (original) => ({ ...(await original<object>()), confirmar }));
vi.mock('../src/ui/avisos', async (original) => ({ ...(await original<object>()), mostrar: () => {} }));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { traducirOrden } = await import('../src/motor/ordenes');
const { ligaDe } = await import('../src/sigilo/imperio');
const { cablearFaccion, elegirEnFaccion, htmlFaccion } = await import('../src/ui/faccion');
const { vista } = await import('../src/ui/faccionComun');
const { bandoDe, contactos, deClase, frentes, proponibles, propuestas, tratoCon, tratos } = await import('../src/ui/faccionLogica');
const { loDelNivel } = await import('../src/ui/faccionReino');
const { cumpleHito } = await import('../src/ui/faccionSaber');

beforeAll(async () => { await new Promise<void>((listo) => { if (bloqueDeDatos('NIVEL_FACCION', listo)) listo(); }); });
beforeEach(() => { confirmar.mockClear(); elegirEnFaccion('reino'); });

const rel = (tipo: string, a: string, b: string, extra: object = {}) => ({ id: `r-${tipo}-${a}-${b}`, tipo, faccionAId: a, faccionBId: b, estado: 'activa', ...extra });
const miembro = (heroeId: string, extra: object = {}) => ({ heroeId, participacion: 0, cargos: [], residenciaId: 'as-1', ...extra });
const ciudad = (id: string, nombre: string, extra: object = {}) => ({ id, nombre, faccionId: 'f-1', nivel: 2, posicion: { x: 3, y: 4 }, edificios: [], almacen: {}, casasCompradas: [], ...extra });
/** Tu Facción es Micenas (f-1) y tú, h-1, su Rey salvo que se diga otra cosa. */
const proy = (x: { mia?: object } & Record<string, unknown> = {}): ProyeccionJugador => {
  const { mia, ...resto } = x;
  return {
    heroeId: 'h-1', faccionId: 'f-1', instante: 0, heroe: { displayName: 'Rhino', ubicacion: { tipo: 'mapa' }, escuadrones: [] }, nombresDeCompaneros: { 'h-2': 'Aquiles', 'h-3': 'Briseida', 'h-4': 'Calcante', 'h-9': 'Dolón' }, heroesVisibles: [],
    titulos: [], relaciones: [], propuestasRelacion: [], propuestasAnexion: [], propuestasFusion: [], ejercitos: [], caravanas: [], cercos: [], misiones: { faccion: [], plazas: {}, heroe: [] },
    asentamientos: [], asentamientosAvistados: [{ id: 'as-9', nombre: 'Argos', faccionId: 'f-2', posicion: { x: 0, y: 8 }, nivel: 2 }], asentamientosConocidos: [], plazasPropias: [ciudad('as-1', 'Tirinto'), ciudad('as-2', 'Pilos', { nivel: 3 })],
    facciones: [
      { id: 'f-1', nombre: 'Micenas', nivel: 3, reyId: 'h-1', capitalId: 'as-1', prestigio: 62, topeAlianzas: 2, ciudadanosIds: ['h-1', 'h-2', 'h-3', 'h-4'], miembros: [miembro('h-1'), miembro('h-2', { participacion: 5 }), miembro('h-3', { participacion: 9 }), miembro('h-4', { participacion: 20, marca: 'mercenario' })], ...mia },
      { id: 'f-2', nombre: 'Hatti', nivel: 2, reyId: 'h-20', ciudadanosIds: ['h-20'] }, { id: 'f-3', nombre: 'Troya', nivel: 1, reyId: 'h-30', ciudadanosIds: ['h-30'] }, { id: 'f-4', nombre: 'Ugarit', nivel: 1, reyId: 'h-40', ciudadanosIds: ['h-40'] },
    ], ...resto,
  } as unknown as ProyeccionJugador;
};
const comoOtro = { reyId: 'h-2' };

/** La ventana en uso: lo que enseña y un clic en uno de sus botones. Cada orden se traduce de verdad, así que una mal escrita falla. */
function ventana(p: ProyeccionJugador) {
  const ejecutar = vi.fn(async (orden: string, d: Record<string, unknown>) => { traducirOrden(orden, d); return null; }), ve = (): string => htmlFaccion(p, () => {});
  return { ejecutar, ve, lee: () => texto(ve()), toca: async (atributo: string, valor = ''): Promise<void> => {
    expect(ve()).toContain(valor ? `${atributo}="${valor}"` : atributo);
    const b = botones();
    cablearFaccion({ proyeccion: p, cuerpo: b.cuerpo, ejecutar, repintar: () => {}, cerrar: () => {}, verEnMapa: () => {} });
    await b.tocar(atributo, valor);
  } };
}

describe('los tratos', () => {
  test('uno por Facción: el lazo va por delante del acuerdo comercial, y en el vasallaje cuenta quién es la señora', () => {
    const p = proy({ relaciones: [rel('alianza', 'f-1', 'f-2'), rel('vasallaje', 'f-3', 'f-1'), rel('guerra', 'f-2', 'f-4'), rel('guerra', 'f-1', 'f-4', { estado: 'rota' })], mia: { acuerdosComerciales: [{ faccionId: 'f-2' }, { faccionId: 'f-4' }] } });
    expect(tratos(p).map((t) => [t.otraId, t.lazo])).toEqual([['f-2', 'alianza'], ['f-3', 'senora'], ['f-4', 'comercio']]);
    expect(deClase(p, 'comercio').map((t) => t.otraId)).toEqual(['f-4']);
    expect(tratoCon(proy({ relaciones: [rel('vasallaje', 'f-1', 'f-3')] }), 'f-3')?.lazo).toBe('vasalla');
  });

  test('las guerras van por frentes, cada señora con sus vasallas, y una guerra arrastra a la casa entera', () => {
    const casa = [rel('vasallaje', 'f-2', 'f-3')], enGuerra = proy({ relaciones: [...casa, rel('guerra', 'f-1', 'f-3'), rel('guerra', 'f-1', 'f-4'), rel('guerra', 'f-1', 'f-2')] });
    expect(frentes(enGuerra, tratos(enGuerra)).map((g) => g.map((t) => t.otraId))).toEqual([['f-4'], ['f-2', 'f-3']]);
    expect(bandoDe(proy({ relaciones: casa }), 'f-3')).toEqual(['f-3', 'f-2']);
    expect(bandoDe(proy({ relaciones: [...casa, rel('alianza', 'f-1', 'f-2')] }), 'f-3')).toEqual(['f-3']);
  });

  test('la Liga son solo los aliados: la guerra no une', () => {
    const l = [rel('guerra', 'f-1', 'f-2'), rel('guerra', 'f-4', 'f-1'), rel('alianza', 'f-1', 'f-3')];
    expect(ligaDe('f-1', l as never)?.miembrosIds.sort()).toEqual(['f-1', 'f-3']);
    expect(ligaDe('f-1', l.slice(0, 2) as never)).toBeUndefined();
  });

  test('hay contacto con quien tenéis trato o conocéis una plaza', () => {
    expect([...contactos(proy({ relaciones: [rel('guerra', 'f-1', 'f-4')] }))].sort()).toEqual(['f-2', 'f-4']);
  });
});

describe('lo que se puede proponer', () => {
  const tipos = (p: ProyeccionJugador): string[] => proponibles(p, 'f-2').filter(([, impide]) => !impide).map(([t]) => t);
  test('el Rey, todo; el Embajador, todo menos la fusión; los demás, nada', () => {
    expect(tipos(proy())).toEqual(['comercio', 'alianza', 'vasallaje', 'anexion', 'fusion', 'guerra']);
    expect(tipos(proy({ mia: { ...comoOtro, embajadorId: 'h-1' } }))).toEqual(['comercio', 'alianza', 'vasallaje', 'anexion', 'guerra']);
    expect(tipos(proy({ mia: comoOtro }))).toEqual([]);
  });
  test('en guerra no se comercia ni se firma alianza; a una derrotada no se le propone nada', () => {
    expect(tipos(proy({ relaciones: [rel('guerra', 'f-1', 'f-2')] }))).toEqual(['anexion', 'fusion']);
    const p = proy();
    p.facciones[1]!.derrotadaPor = 'f-3';
    expect(tipos(p)).toEqual([]);
  });
  test('una vasalla de otra casa no se absorbe ni se funde', () => {
    expect(tipos(proy({ relaciones: [rel('vasallaje', 'f-3', 'f-2')] }))).toEqual(['comercio', 'alianza', 'vasallaje', 'guerra']);
  });
  test('con una propuesta en curso no cabe otra igual, y con mala reputación no se propone alianza', () => {
    const p = proy({ propuestasRelacion: [{ id: 'q', tipo: 'vasallaje', faccionAId: 'f-1', faccionBId: 'f-2', expiraEn: 5 }], propuestasAnexion: [{ id: 'a', absorbenteId: 'f-2', absorbidaId: 'f-1', expiraEn: 3 }] });
    expect(tipos(p)).toEqual(['comercio', 'fusion', 'guerra']);
    expect(propuestas(p).map((x) => [x.id, x.tipo, x.recibida])).toEqual([['a', 'anexion', true], ['q', 'vasallaje', false]]);
    expect(proponibles(proy({ mia: { reputacion: -100 } }), 'f-2').find(([t]) => t === 'alianza')?.[1]).toBe('Vuestra reputación es muy baja');
  });
});

describe('Diplomacia', () => {
  test('el Rey firma o rechaza lo que os proponen; lo que no tiene vuelta atrás pregunta antes', async () => {
    const propuestasDe = { propuestasRelacion: [{ id: 'q', tipo: 'comercio', faccionAId: 'f-2', faccionBId: 'f-1', expiraEn: 1e9 }], propuestasAnexion: [{ id: 'a', absorbenteId: 'f-3', absorbidaId: 'f-1', expiraEn: 1e9 }] };
    elegirEnFaccion('diplomacia');
    const v = ventana(proy(propuestasDe));
    expect(v.lee()).toContain('Hatti propone comerciar');
    await v.toca('data-fa-firma', 'q');
    expect(confirmar).not.toHaveBeenCalled();
    confirmar.mockResolvedValueOnce(false);
    await v.toca('data-fa-firma', 'a');
    await v.toca('data-fa-rechaza', 'a');
    expect(confirmar).toHaveBeenCalledTimes(1);
    expect(v.ejecutar.mock.calls).toEqual([['responderRelacion', { propuestaId: 'q', aceptar: true }], ['responderAnexion', { propuestaId: 'a', aceptar: false }]]);
    const otro = ventana(proy({ ...propuestasDe, mia: comoOtro }));
    expect(otro.ve()).not.toContain('data-fa-firma');
    expect(otro.lee()).toContain('Solo el Rey puede firmarla.');
  });

  test('la paz se firma con cada uno, y mientras falta la suya se dice', async () => {
    const guerra = (pazPropuestaPor?: string) => proy({ relaciones: [rel('guerra', 'f-1', 'f-2', { pazPropuestaPor })] });
    elegirEnFaccion('diplomacia', 'f/f-2');
    const v = ventana(guerra('f-2'));
    expect(v.lee()).toContain('Hatti ofrece la paz');
    await v.toca('data-fa-paz', 'f-2');
    expect(v.ejecutar.mock.calls).toEqual([['proponerPaz', { relacionId: 'r-guerra-f-1-f-2', faccionId: 'f-1' }]]);
    expect(ventana(guerra('f-1')).lee()).toContain('Has ofrecido la paz. Falta su firma.');
  });

  test('declarar la guerra dice a quién arrastra antes de mandarla', async () => {
    elegirEnFaccion('diplomacia', 'f/f-3');
    const v = ventana(proy({ relaciones: [rel('vasallaje', 'f-2', 'f-3')], mia: { acuerdosComerciales: [{ faccionId: 'f-2' }] } }));
    await v.toca('data-fa-guerra', 'f-3');
    expect(confirmar.mock.calls[0]![0]).toBe('Entráis en guerra con Troya y Hatti, porque el vasallaje los arrastra a todos, y se rompe vuestro acuerdo. Con cada uno acaba solo si los dos firmáis la paz.');
    expect(v.ejecutar.mock.calls).toEqual([['declararGuerra', { faccionAId: 'f-1', faccionBId: 'f-3' }]]);
  });

  test('un tratado se redacta con su tributo y se envía; la fusión no sale sin nombre', async () => {
    elegirEnFaccion('diplomacia', 'n/vasallaje/f-2');
    const v = ventana(proy());
    await v.toca('data-fa-tributo', 'cobre');
    await v.toca('data-mas');
    await v.toca('data-fa-sella', 'vasallaje/f-2');
    expect(v.ejecutar.mock.calls).toEqual([['proponerRelacion', { tipo: 'vasallaje', faccionAId: 'f-1', faccionBId: 'f-2', tributoRecurso: 'cobre', tributoCantidad: 11 }]]);
    elegirEnFaccion('diplomacia', 'n/fusion/f-2');
    expect(v.ve()).toMatch(/data-fa-sella="fusion\/f-2" disabled/);
  });

  test('con más de cuatro reinos el Reino los cuenta por clases, y cada clase abre su lista', () => {
    const otras = Array.from({ length: 6 }, (_, i) => ({ id: `g-${i}`, nombre: `Reino ${i}`, nivel: 1 })), p = proy({ relaciones: otras.map((f) => rel('guerra', 'f-1', f.id)) });
    p.facciones.push(...(otras as never[]));
    expect(ventana(p).ve()).toContain('data-fa-ir="diplomacia:k/guerra"');
    elegirEnFaccion('diplomacia', 'k/guerra');
    expect(ventana(p).lee()).toContain('En guerra con 6 reinos');
  });
});

describe('Gente', () => {
  const PIDE = { solicitudes: [{ heroeId: 'h-9', nivel: 7, clase: 'dagas' }] }, RECLUTA = miembro('h-5', { rango: 'recluta', participacion: 30, residenciaId: 'as-2' });

  test('el Rey deja pasar a quien pide entrar, y nombra a quien no sea mercenario ni Recluta, los que más han hecho delante', async () => {
    elegirEnFaccion('gente', 'n/embajador');
    const p = proy({ mia: PIDE }), v = ventana(p);
    p.facciones[0]!.miembros!.push(RECLUTA as never);
    expect(v.lee()).toContain('Dolón Nivel 7');
    await v.toca('data-fa-entra', 'h-9');
    expect(v.ejecutar.mock.calls[0]).toEqual(['responderSolicitud', { faccionId: 'f-1', heroeId: 'h-9', aceptar: true }]);
    expect([...v.ve().matchAll(/data-fa-pon="embajador\/([^"]+)"/g)].map((m) => m[1])).toEqual(['h-3', 'h-2', 'h-1']);
    await v.toca('data-fa-pon', 'embajador/h-3');
    expect(v.ejecutar.mock.calls[1]).toEqual(['asignarEmbajador', { faccionId: 'f-1', heroeId: 'h-3' }]);
  });

  test('contestan también el Embajador y los Gobernadores; los demás ni ven quién pide entrar ni nombran', () => {
    elegirEnFaccion('gente');
    const con = (extra: object): string => ventana(proy({ mia: { ...comoOtro, ...PIDE, ...extra } })).ve();
    expect(con({})).not.toMatch(/data-fa-entra|data-fa-pon|data-fa-puerta|gente:n\//);
    expect(con({ embajadorId: 'h-1' })).toContain('data-fa-entra="h-9"');
    expect(con({ miembros: [miembro('h-1', { cargos: ['gobernador@as-1'] })] })).toContain('data-fa-entra="h-9"');
  });

  test('el Rey fija la puerta y escribe a quién buscáis', async () => {
    elegirEnFaccion('gente');
    const p = proy({ mia: { puerta: 'con_permiso', busca: 'Lanceros' } }), v = ventana(p);
    await v.toca('data-fa-puerta', 'con_permiso');
    await v.toca('data-fa-puerta', 'abierta');
    await v.toca('data-fa-frase');
    await v.toca('data-fa-dice');
    expect(v.ejecutar.mock.calls).toEqual([['fijarPuertaDeFaccion', { faccionId: 'f-1', puerta: 'abierta' }]]);
    expect(v.ve()).toContain('data-fa-frase');
  });

  test('a un Recluta lo ascienden y lo echan el Rey, el Embajador y el Gobernador de la ciudad donde vive', async () => {
    elegirEnFaccion('gente', 'p/h-5');
    const con = (extra: object, yo: object = {}) => ventana(proy({ mia: { miembros: [miembro('h-1', yo), RECLUTA], ...extra } }));
    expect(con(comoOtro).ve()).not.toMatch(/data-fa-asciende|gente:p\/h-5/);
    expect(con(comoOtro, { cargos: ['gobernador@as-1'] }).ve()).not.toContain('data-fa-asciende');
    expect(con(comoOtro, { cargos: ['gobernador@as-2'] }).ve()).toContain('data-fa-asciende="h-5"');
    expect(con({ ...comoOtro, embajadorId: 'h-1' }).ve()).toContain('data-fa-echa="h-5"');
    const rey = con({});
    await rey.toca('data-fa-echa', 'h-5');
    expect(confirmar).toHaveBeenCalledTimes(1);
    elegirEnFaccion('gente', 'p/h-5');
    await rey.toca('data-fa-asciende', 'h-5');
    expect(rey.ejecutar.mock.calls).toEqual([['expulsarDeFaccion', { faccionId: 'f-1', heroeId: 'h-5' }], ['ascenderRecluta', { faccionId: 'f-1', heroeId: 'h-5' }]]);
  });

  test('a un ciudadano solo lo echa el Rey', () => {
    elegirEnFaccion('gente', 'p/h-3');
    expect(ventana(proy()).ve()).toContain('data-fa-echa="h-3"');
    expect(ventana(proy({ mia: { ...comoOtro, embajadorId: 'h-1' } })).ve()).not.toContain('data-fa-echa');
  });

  test('un Recluta lee en el Reino quién puede ascenderlo; los demás, no', () => {
    const con = (rango: string) => ventana(proy({ mia: { ...comoOtro, embajadorId: 'h-3', miembros: [miembro('h-1', { rango }), miembro('h-2'), miembro('h-3')] } })).lee();
    expect(con('recluta')).toContain('Eres Recluta');
    expect(con('miembro')).not.toContain('Eres Recluta');
  });
});

describe('Ciudades', () => {
  test('la capital va delante, y lo que urge se ve en su carta y cuenta en la pestaña', () => {
    elegirEnFaccion('ciudades');
    const v = ventana(proy({ plazasPropias: [ciudad('as-1', 'Tirinto'), ciudad('as-2', 'Pilos', { nivel: 3, tomada: true })] }));
    expect(v.ve().indexOf('ciudades:v/as-1')).toBeLessThan(v.ve().indexOf('ciudades:v/as-2'));
    expect(v.lee()).toContain('La tienen los rebeldes');
    expect(v.lee()).toContain('Ciudades 1');
  });

  test('el Rey nombra Gobernador de cualquiera entre los que viven en ella; si ya había otro, pregunta', async () => {
    elegirEnFaccion('ciudades', 'g/as-1');
    const v = ventana(proy({ plazasPropias: [ciudad('as-1', 'Tirinto', { cargos: { gobernadorId: 'h-2' } })] }));
    expect([...v.ve().matchAll(/data-fa-gob="([^"]+)"/g)].map((m) => m[1])).toEqual(['as-1/h-3', 'as-1/h-1']);
    await v.toca('data-fa-gob', 'as-1/h-3');
    expect(confirmar.mock.calls[0]![0]).toBe('Aquiles deja de gobernarla y la gobierna Briseida.');
    expect(v.ejecutar.mock.calls).toEqual([['asignarCargoLocal', { asentamientoId: 'as-1', cargo: 'gobernador', heroeId: 'h-3' }]]);
    expect(vista.sel).toBe('v/as-1');
    elegirEnFaccion('ciudades', 'g/as-1');
    expect(ventana(proy({ mia: comoOtro })).ve()).not.toContain('data-fa-gob');
  });
});

describe('el Reino', () => {
  test('lo que trae el nivel siguiente, con las reglas del juego', () => {
    expect(loDelNivel(2).length).toBeGreaterThan(0);
    expect(loDelNivel(99)).toEqual([]);
  });
  test('dejar la Facción dice qué pierdes, y al Rey, quién hereda', async () => {
    const v = ventana(proy());
    await v.toca('data-fa-dejar');
    expect(confirmar.mock.calls[0]![0]).toContain('el trono pasa al siguiente ciudadano');
    expect(v.ejecutar.mock.calls).toEqual([['dejarFaccion', {}]]);
  });
});

describe('Tablón', () => {
  const m = (id: string, tipo: string, estado: string, extra: object = {}) => ({ definicion: { id, tipo, duracion: 'diaria', titulo: id, texto: 'Hazlo', explicacion: '', limiteSemanal: 0, recompensas: [] }, estado, hasta: 1e9, aceptadasSemana: 0, aceptaciones: [], aportes: {}, condiciones: [], ...extra });
  const tablon = { misiones: [m('Sola', 'individual', 'activa'), m('Juntos', 'grupal', 'cumplida')], renovacionDiaria: 1e6, renovacionSemanal: 1e7, catalogo: [m('Sola', 'individual', '').definicion, m('Juntos', 'grupal', '').definicion], conEleccion: false, diariasIds: ['Sola'], semanalesIds: [], elegidasDiariasIds: [], elegidasSemanalesIds: [] };

  test('cada uno acepta las suyas; lo de todos lo cobra el Rey', async () => {
    elegirEnFaccion('tablon');
    const v = ventana(proy({ mia: { tablon } }));
    await v.toca('data-tablon-acepta', 'Sola');
    await v.toca('data-tablon-cobra', 'Juntos');
    expect(v.ejecutar.mock.calls).toEqual([['aceptarMision', { duenoId: 'f-1', misionId: 'Sola' }], ['reclamarRecompensa', { duenoId: 'f-1', misionId: 'Juntos' }]]);
    const otro = ventana(proy({ mia: { ...comoOtro, tablon } }));
    expect(otro.ve()).not.toContain('data-tablon-cobra');
    expect(otro.lee()).toContain('La cobra el Rey');
    expect(otro.ve()).not.toContain('data-tablon-elige');
  });

  test('el Rey elige las de la semana que viene a partir de las que iban a salir', async () => {
    elegirEnFaccion('tablon');
    const v = ventana(proy({ mia: { tablon } }));
    await v.toca('data-tablon-elige', 'si');
    await v.toca('data-tablon-marca', 'diaria:Juntos');
    await v.toca('data-tablon-marca', 'diaria:Sola');
    await v.toca('data-tablon-elige', 'guarda');
    expect(v.ejecutar.mock.calls).toEqual([['elegirTablon', { duenoId: 'f-1', diariasIds: ['Juntos'], semanalesIds: [] }]]);
    expect(v.ve()).toContain('data-tablon-elige="si"');
  });
});

describe('Saber: si cumplís lo que os toca', () => {
  const edificio = (tipo: string, nivelInterno = 1, estado = 'activo') => ({ id: tipo, tipo, nivelInterno, estado, posicion: { x: 0, y: 0 } });
  const p = proy({ tecnologia: { capitalId: 'as-1' }, plazasPropias: [ciudad('as-1', 'Tirinto', { edificios: [edificio('mercado', 2), edificio('fundicion', 1, 'en_construccion')], almacen: { cobre: { cantidad: 3, capacidad: 9 } } }), ciudad('as-2', 'Pilos', { nivel: 3 })] });
  test('con lo que se ve de vuestras ciudades', () => {
    expect(cumpleHito(p, [], { tipo: 'edificio', edificio: 'mercado', nivelInterno: 2 } as never)).toBe(true);
    expect(cumpleHito(p, [], { tipo: 'edificio', edificio: 'mercado', nivelInterno: 3 } as never)).toBe(false);
    expect(cumpleHito(p, [], { tipo: 'edificio', edificio: 'fundicion' } as never)).toBe(false); // aún en obra
    expect(cumpleHito(p, ['alfareria'], { tipo: 'tecnologia', id: 'alfareria' })).toBe(true);
    expect(cumpleHito(p, [], { tipo: 'recursoEnCapital', recurso: 'cobre' } as never)).toBe(true);
    expect(cumpleHito(p, [], { tipo: 'recursoEnCapital', recurso: 'oro' } as never)).toBe(false);
    expect(cumpleHito(p, [], { tipo: 'plazaEnNivel', nivel: 3 })).toBe(true);
    expect(cumpleHito(p, [], { tipo: 'capitalEnNivel', nivel: 3, conEdificio: 'mercado' } as never)).toBe(false); // la de nivel 3 no es la capital
    expect(cumpleHito(p, [], { tipo: 'heroesEnFaccion', cantidad: 4 })).toBe(true);
  });
  test('lo que el cliente no puede contar se queda sin decir', () => {
    expect(cumpleHito(p, [], { tipo: 'columnasEnMarcha', cantidad: 2 })).toBeUndefined();
  });
});
