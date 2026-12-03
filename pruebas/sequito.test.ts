// El Séquito en el cliente (entrada 82, 0.239.0): lo que el cliente adelanta para enseñar solo lo que se puede hacer (`src/ui/sequitoReglas.ts`).
import { describe, expect, test } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContratoMercenario, HeroeProyectado } from '../src/tiposDominio';
import { juntos, moverEnLista, nivelesDePlaza, plazasLibres, puedeJuramentar, sequitoDelEjercito, xpParaNivel } from '../src/ui/sequitoReglas';

const reglas = { plazas: [{ nivel: 50, plazas: 4 }, { nivel: 1, plazas: 1 }, { nivel: 25, plazas: 3 }, { nivel: 10, plazas: 2 }], costeBase: 100, costePorNivel: 20 };
const u = (x: object) => x as HeroeProyectado['ubicacion'];
const yo = (ubicacion: object) => ({ heroeId: 'h1', heroe: { ubicacion: u(ubicacion) } }) as unknown as ProyeccionJugador;
const merc = (ubicacion?: object) => ({ mercenarioId: 'h7', ubicacion: ubicacion && u(ubicacion) }) as ContratoMercenario;

describe('Mando', () => {
  test('la XP de cada nivel, como Mechanics §3.4 (el 10 → 1.620, el 25 → 7.920, el 50 → 28.420)', () => {
    expect([1, 10, 25, 50].map((n) => xpParaNivel(n, reglas))).toEqual([0, 1620, 7920, 28420]);
  });
  test('los niveles que abren cada plaza, de la primera a la última', () => expect(nivelesDePlaza(reglas)).toEqual([1, 10, 25, 50]));
});

describe('juntos', () => {
  test('dentro de la misma plaza, sí', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-1' }))).toBe(true);
  });
  test('en otra plaza, sin saber dónde está o en la misma columna, no', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-2' }))).toBe(false);
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc())).toBe(false);
    expect(juntos(yo({ tipo: 'columna', ejercitoId: 'ej-1' }), merc({ tipo: 'columna', ejercitoId: 'ej-1' }))).toBe(false);
  });
});

test('plazas libres: las del Mando menos el Séquito y las cesiones aceptadas', () => {
  const h = { mando: { xp: 0, nivel: 25, plazas: 3 }, sequito: [{}], cesiones: [{ aceptada: true }, { aceptada: false }] } as unknown as HeroeProyectado;
  expect(plazasLibres(h)).toBe(1);
  expect(plazasLibres({ ...h, sequito: [{}, {}, {}] } as unknown as HeroeProyectado)).toBe(0);
});

test('mover en la lista de prioridad', () => {
  expect(moverEnLista(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b']);
  expect(moverEnLista(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a']);
});

describe('jurarlo', () => {
  const p = (valor: number) => ({ heroe: { lealtades: [{ mercenarioId: 'h7', valor, descuentoPct: 0 }] } }) as unknown as ProyeccionJugador;
  const c = (x: object) => ({ mercenarioId: 'h7', trabajo: 'servicio_personal', ...x }) as ContratoMercenario;
  test('personal, con la lealtad al tope y sin juramentar: sí', () => expect(puedeJuramentar(p(100), c({}))).toBe(true));
  test('sin el tope, juramentado ya, cedido o acabando: no', () => {
    expect(puedeJuramentar(p(99), c({}))).toBe(false);
    expect(puedeJuramentar(p(100), c({ juramentado: true }))).toBe(false);
    expect(puedeJuramentar(p(100), c({ trabajo: 'permanente' }))).toBe(false);
    expect(puedeJuramentar(p(100), c({ finAplazado: 'plazo' }))).toBe(false);
  });
});

test('tu Séquito en el ejército: los que van en el tuyo y los que se pueden añadir', () => {
  const h = { sequito: [{ mercenarioId: 'a', convocatoriaId: 'c1' }, { mercenarioId: 'b', convocatoriaId: 'c2' }, { mercenarioId: 'c', disponibleParaEjercito: true }, { mercenarioId: 'd' }] } as unknown as HeroeProyectado;
  const r = sequitoDelEjercito(h, 'c1');
  expect(r.van.map((x) => x.mercenarioId)).toEqual(['a']);
  expect(r.disponibles.map((x) => x.mercenarioId)).toEqual(['c']);
});
