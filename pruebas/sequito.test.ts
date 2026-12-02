// El Séquito en el cliente (entrada 82, 0.239.0): lo que el cliente adelanta para enseñar solo lo que se puede hacer (`src/ui/sequitoReglas.ts`).
import { describe, expect, test } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ContratoMercenario, HeroeProyectado } from '../src/tiposDominio';
import { carroParaEntregar, juntos, moverEnLista, nivelesDePlaza, plazasLibres, xpParaNivel } from '../src/ui/sequitoReglas';

const reglas = { plazas: [{ nivel: 50, plazas: 4 }, { nivel: 1, plazas: 1 }, { nivel: 25, plazas: 3 }, { nivel: 10, plazas: 2 }], costeBase: 100, costePorNivel: 20 };
const u = (x: object) => x as HeroeProyectado['ubicacion'];
const yo = (ubicacion: object, extra: object = {}) => ({
  heroeId: 'h1', heroe: { ubicacion: u(ubicacion), carro: {} }, asentamientos: [], campamentosMercenarios: [],
  ejercitos: [{ id: 'ej-1', liderId: 'h1', participantes: [{ heroeId: 'h1' }], posicionActual: { x: 0, y: 0 }, suministro: { trigo: 50 } }, { id: 'ej-2', participantes: [], posicionActual: { x: 1.5, y: 0 } }, { id: 'ej-3', participantes: [], posicionActual: { x: 9, y: 0 } }],
  ...extra,
}) as unknown as ProyeccionJugador;
const merc = (ubicacion?: object) => ({ mercenarioId: 'h7', ubicacion: ubicacion && u(ubicacion) }) as ContratoMercenario;

describe('Mando', () => {
  test('la XP de cada nivel, como Mechanics §3.4 (el 10 → 1.620, el 25 → 7.920, el 50 → 28.420)', () => {
    expect([1, 10, 25, 50].map((n) => xpParaNivel(n, reglas))).toEqual([0, 1620, 7920, 28420]);
  });
  test('los niveles que abren cada plaza, de la primera a la última', () => expect(nivelesDePlaza(reglas)).toEqual([1, 10, 25, 50]));
});

describe('juntos', () => {
  test('en la misma plaza: entregar y equipar', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-1' }), 2)).toEqual({ entregar: true, equipar: true });
  });
  test('en otra plaza, o sin saber dónde está: nada', () => {
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc({ tipo: 'asentamiento', asentamientoId: 'as-2' }), 2)).toEqual({ entregar: false, equipar: false });
    expect(juntos(yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }), merc(), 2)).toEqual({ entregar: false, equipar: false });
  });
  test('en columnas: la misma o a la puerta, solo entregar; equipar no', () => {
    const p = yo({ tipo: 'columna', ejercitoId: 'ej-1' });
    expect(juntos(p, merc({ tipo: 'columna', ejercitoId: 'ej-1' }), 2)).toEqual({ entregar: true, equipar: false });
    expect(juntos(p, merc({ tipo: 'columna', ejercitoId: 'ej-2' }), 2)).toEqual({ entregar: true, equipar: false });
    expect(juntos(p, merc({ tipo: 'columna', ejercitoId: 'ej-3' }), 2)).toEqual({ entregar: false, equipar: false });
  });
});

describe('carro para entregar', () => {
  test('en tu columna, el suyo si eres su Líder; si no, el motivo', () => {
    expect(carroParaEntregar(yo({ tipo: 'columna', ejercitoId: 'ej-1' }))).toEqual({ carga: { trigo: 50 } });
    const otro = yo({ tipo: 'columna', ejercitoId: 'ej-1' });
    otro.ejercitos[0]!.liderId = 'h2';
    expect(carroParaEntregar(otro)).toHaveProperty('motivo');
  });
  test('dentro de tu residencia, tu carro; vacío, el motivo', () => {
    const casa = (carro: object) => yo({ tipo: 'asentamiento', asentamientoId: 'as-1' }, { ejercitos: [], asentamientos: [{ id: 'as-1', heroesFundadoresIds: ['h1'] }], heroe: { ubicacion: { tipo: 'asentamiento', asentamientoId: 'as-1' }, carro } });
    expect(carroParaEntregar(casa({ madera: 40 }))).toEqual({ carga: { madera: 40 } });
    expect(carroParaEntregar(casa({}))).toHaveProperty('motivo');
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
