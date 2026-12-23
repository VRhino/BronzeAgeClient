// La carta de una columna ajena y la ventana de cada héroe (Víctor 2026-12-14): de lejos, lo que pinta el mapa (clase, equipo, qué tropa); nivel,
// heridas, ficha de mercenario y cuántos hombres y de qué nivel, solo con un informe tuyo vigente de esa columna (los trae `heroes`, contrato 0.70.0).
import { describe, expect, test, vi } from 'vitest';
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
const ventana = (p: ProyeccionJugador): string => ventanaDeHeroeAjeno(p, columna, 'h-2', ctx).html;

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
  test('el ojo abre la ventana de ese héroe', () => {
    const v = FICHA_COLUMNA_AJENA.ventanas!(proy({ x: 1, y: 0 }, false), columna as never, ctx);
    expect(Object.keys(v)).toEqual(['heroe:h-2']);
  });
});

describe('la ventana de un héroe ajeno', () => {
  test('sin informe: equipo y qué tropa, pero no cuántos, ni su nivel, ni su ficha de mercenario', () => {
    const h = ventana(proy({ x: 1, y: 0 }, false));
    expect(h).toContain('Espada');
    expect(h).toContain('Cuántos y de qué nivel: mirando de cerca');
    expect(h).not.toContain('ha-hombres');
    expect(h).not.toContain('merc-publico');
    expect(h).toMatch(/medallon-nivel apagado/);
    expect(h).toMatch(/data-ha-mirar>/);
  });
  test('lejos, «Mirar de cerca» sale apagado con su motivo', () => {
    const h = ventana(proy({ x: 30, y: 0 }, false));
    expect(h).toMatch(/data-ha-mirar disabled/);
    expect(h).toContain('Mirar de cerca: Acércate más.');
  });
  test('con informe: un rombo lleno por hombre, el nivel de la tropa en romanos y la ficha de mercenario', () => {
    const h = ventana(proy({ x: 1, y: 0 }, true));
    expect(h.match(/<i class="llena"><\/i>/g)).toHaveLength(20);
    expect(h).toContain('<small>Nivel</small>II');
    expect(h).toContain('merc-publico');
    expect(h).toContain('Volver a mirar');
  });
  test('romanos', () => {
    expect([1, 4, 7, 9, 14, 40].map(romano)).toEqual(['I', 'IV', 'VII', 'IX', 'XIV', 'XL']);
  });
});
