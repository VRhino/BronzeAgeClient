// La carta de una columna ajena y la ventana de cada héroe (Víctor 2026-12-14): de lejos, lo que pinta el mapa (clase, equipo, qué tropa); nivel,
// heridas, ficha de mercenario y cuántos hombres y de qué nivel, solo con un informe tuyo vigente de esa columna (los trae `heroes`, contrato 0.70.0).
import { describe, expect, test, vi } from 'vitest';
import { texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { EjercitoAvistado } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));
const { bloqueDeDatos } = await import('../src/apiCliente');
await new Promise<void>((listo) => { if (bloqueDeDatos('LOGISTICA', listo)) listo(); });
const { FICHA_COLUMNA_AJENA } = await import('../src/ui/fichaColumna');
const { romano, ventanaDeHeroeAjeno } = await import('../src/ui/ventanaHeroeAjeno');

const e = (s: string): string => s;
const ctx = { escapar: e } as never;
const columna: EjercitoAvistado = { id: 'ej-9', tipo: 'personal', faccionId: 'f-3', posicionActual: { x: 0, y: 0 }, enMarcha: true, participantes: 1, heroeIds: ['h-2'], caravanasAdjuntasIds: [] };
// el héroe público de otra Facción, como lo manda el motor desde el contrato 0.70.0: sin nivel, herida, ficha ni cantidades
const agamenon = {
  heroeId: 'h-2', displayName: 'Agamenón', classDefinitionId: 'espada_escudo_mediano', nivel: 0,
  escuadrasQueLleva: [{ tropaId: 'milicia_lanceros', cantidad: 0, nivel: 0 }],
  equipamiento: { arma: 'espada_escudo_mediano_bronce', casco: null, torso: null, guantes: null, pantalones: null, botas: null, montura: null },
};
// y lo que trae de él el informe de su columna
const deCerca = {
  heroeId: 'h-2', nivel: 7, heridoHasta: 600_000, contratado: 'permanente', fichaMercenario: { rango: 2, rangoId: 'capitan', renombre: 340, medallas: [], premios: 0 },
  escuadras: [{ tropaId: 'milicia_lanceros', cantidad: 20, nivel: 2 }],
};
const informe = { heroeId: 'h', objetivo: { tipo: 'ejercito', id: 'ej-9' }, vistoEn: 0, expiraEn: 600_000, donde: { x: 0, y: 0 }, contenido: { ejercitoId: 'ej-9', faccionId: 'f-3', heroesIds: ['h-2'], escuadrones: [], heroes: [deCerca] } };
const proy = (mi: { x: number; y: number }, visto: boolean): ProyeccionJugador => ({
  heroeId: 'h', faccionId: 'f-1', instante: 60_000, heroe: { escuadrones: [] }, heroesVisibles: [agamenon],
  facciones: [{ id: 'f-1', nombre: 'Casa de Príamo' }], directorioFacciones: [{ id: 'f-3', nombre: 'Hatti' }],
  relaciones: [{ tipo: 'guerra', estado: 'activa', faccionAId: 'f-1', faccionBId: 'f-3' }],
  ejercitos: [{ id: 'e-1', tipo: 'personal', estado: 'estacionado', participantes: [{ heroeId: 'h' }], escuadronIds: [], posicionActual: mi }],
  ejercitosAvistados: [columna], caravanasAvistadas: [], caravanas: [], campamentosMercenarios: [],
  informesDeInspeccion: visto ? [informe] : [],
}) as never;
const carta = (p: ProyeccionJugador): string => FICHA_COLUMNA_AJENA.html(p, columna as never, ctx);
const ventana = (p: ProyeccionJugador): string => { const v = ventanaDeHeroeAjeno(p, columna, 'h-2', ctx); return texto(v.html + v.pie); };

describe('la carta de una columna ajena', () => {
  test('de lejos: nombre, de quién es, la tropa y el ojo; ni nivel, ni herida, ni «Inspeccionar»', () => {
    const h = carta(proy({ x: 1, y: 0 }, false));
    expect(h).toContain('En guerra');
    expect(h).toContain('De Hatti');
    expect(h).toContain('Agamenón');
    expect(h).toContain('data-puerta-ventana="heroe:h-2"');
    expect(h).toContain('Toca un ojo para mirar de cerca.');
    expect(h).not.toContain('nivel 7');
    expect(h).not.toContain('Herido');
    expect(h).not.toContain('data-ajeno="inspeccionar"');
  });
  test('vista de cerca: su nivel, la herida y cuándo se miró', () => {
    const h = carta(proy({ x: 1, y: 0 }, true));
    expect(h).toContain('nivel 7');
    expect(h).toContain('Herido, 9 min');
    expect(h).toMatch(/Mirada de cerca hace /);
  });
  test('que solo lleva heridos lo dice el informe, nunca el héroe público', () => {
    expect(carta(proy({ x: 0.5, y: 0 }, true))).toContain('Solo lleva héroes heridos');
    expect(carta(proy({ x: 0.5, y: 0 }, false))).not.toContain('heridos');
  });
  test('sin guerra: atacarle cuesta reputación; si lleva caravanas, la declara, y un Recluta no puede', () => {
    const p = { ...proy({ x: 1, y: 0 }, false), relaciones: [] }, con = (x: object, q = p): string => FICHA_COLUMNA_AJENA.html(q, { ...columna, ...x } as never, ctx);
    expect(con({})).toContain('Atacarle cuesta 2 de reputación');
    expect(con({})).not.toContain('data-peligro');
    for (const x of [{ caravanasAdjuntasIds: ['cv-1'] }, { caravanaFundacionId: 'cv-2' }]) {
      expect(con(x)).toContain('data-peligro="Hatti"');
      expect(con(x)).not.toContain('de reputación');
    }
    const recluta = { ...p, facciones: [{ id: 'f-1', nombre: 'Casa de Príamo', miembros: [{ heroeId: 'h', rango: 'recluta', cargos: [] }] }] } as never;
    expect(con({ caravanaFundacionId: 'cv-2' }, recluta)).toContain('un Recluta no puede');
    expect(con({}, recluta)).not.toContain('un Recluta no puede');
    expect(carta(proy({ x: 1, y: 0 }, false))).not.toContain('de reputación');
    expect(con({ tipo: 'ejercito' })).not.toContain('de reputación');
  });
  test('el ojo abre la ventana de ese héroe', () => {
    const v = FICHA_COLUMNA_AJENA.ventanas!(proy({ x: 1, y: 0 }, false), columna as never, ctx);
    expect(Object.keys(v)).toEqual(['heroe:h-2']);
  });
});

describe('la ventana de un héroe ajeno', () => {
  test('sin informe: equipo y qué tropa, pero no cuántos, ni su nivel, ni su ficha de mercenario', () => {
    const h = ventana(proy({ x: 1, y: 0 }, false));
    expect(h).toContain('Espada');
    expect(h).toContain('Mirando de cerca sabrás su nivel');
    expect(h).not.toMatch(/nivel \d|hombres,|Mercenario/);
  });
  test('lejos, «Mirar de cerca» sale apagado con su motivo', () => {
    const lejos = proy({ x: 30, y: 0 }, false), cerca = proy({ x: 1, y: 0 }, false), boton = (p: ProyeccionJugador) => /<button[^>]*data-ha-mirar[^>]*>/.exec(ventanaDeHeroeAjeno(p, columna, 'h-2', ctx).pie!)![0];
    expect(ventana(lejos)).toContain('Acércate más.');
    expect(boton(lejos)).toContain('disabled');
    expect(boton(cerca)).not.toContain('disabled');
  });
  test('con informe: su nivel, la herida, cuántos hombres lleva y de qué nivel, y la ficha de mercenario', () => {
    const h = ventana(proy({ x: 1, y: 0 }, true));
    expect(h).toContain('nivel 7. Herido, 9 min');
    expect(h).toMatch(/20 de \d+ hombres, nivel 2/);
    expect(h).toContain('Mercenario permanente Capitán, 340 de renombre');
    expect(h).toContain('Volver a mirar');
  });
  test('romanos', () => {
    expect([1, 4, 7, 9, 14, 40].map(romano)).toEqual(['I', 'IV', 'VII', 'IX', 'XIV', 'XL']);
  });
});
