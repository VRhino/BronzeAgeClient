// Las reglas de las cercas de una ciudad (`src/ciudad3d/manzanas.ts`, docs/Cercas_De_Ciudad.md): qué se cierra, qué se abre y que nada de lo que
// se anda quede aislado.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { fromBinary } from '@bufbuild/protobuf';
import { MANZANAS, manzanasDe, plazaEnVista, SE_PISAN, type Celda, type Manzanas, type PlantaDeCiudad } from '../src/ciudad3d/manzanas';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { CIUDADES_NUEVAS } from './batalla/ciudadesNuevas';

/** Una planta dibujada: `#` muro, `P` puerta, `.` calle, `c` casa, `a` almacén, `~` agua y espacio, sin nada; una celda por letra. */
function planta(filas: string[]): PlantaDeCiudad {
  const en = (letra: string) => filas.flatMap((f, fila) => [...f].flatMap((x, col) => (x === letra ? [{ col, fila }] : [])));
  const rect = (q: Celda) => ({ x: q.col * 3, y: q.fila * 3, ancho: 3, alto: 3 });
  const agua = new Set(en('~').map((q) => `${q.col},${q.fila}`));
  return {
    celda: 3, vias: en('.').map(rect), edificios: [...en('c').map((q) => ({ ...rect(q), tipo: 'vivienda' })), ...en('a').map((q) => ({ ...rect(q), tipo: 'almacen' }))],
    muro: [...en('#').map((q) => ({ ...q, puerta: false })), ...en('P').map((q) => ({ ...q, puerta: true }))], agua: (col, fila) => agua.has(`${col},${fila}`),
  };
}
const huecos = (m: Manzanas) => m.huecos.map((h) => [h.x / 3, h.y / 3, h.ancho / 3, h.alto / 3]);

describe('qué se cierra', () => {
  test('el hueco entre casas se cierra con ellas; el que no toca ninguna y lo de junto al muro se anda', () => {
    const m = manzanasDe(planta([
      '##########',
      '#        #',
      '# ...... #',
      '# .c c.. #',
      '# ...... #',
      '# .. ... #',
      '# ...... #',
      '#        #',
      '####P#####',
    ]));
    expect(huecos(m)).toEqual([[4, 3, 1, 1]]);
    expect(m.cerradas).toHaveLength(3);
    expect(m.espacios).toEqual([]);
  });

  test('el hueco que es el único paso entre dos calles se queda abierto', () => {
    const filas = ['#########', '#       #', '# ..c.. #', '# .. .. #', '# ..c.. #', '#       #', '#########'];
    // la calle de ronda une las dos calles: el hueco sobra
    expect(huecos(manzanasDe(planta(filas)))).toEqual([[4, 3, 1, 1]]);
    // sin ella, no
    expect(huecos(manzanasDe(planta(filas.map((f, i) => (i === 1 || i === 5 ? '#ccccccc#' : f.replace(/^# /, '#c').replace(/ #$/, 'c#'))))))).toEqual([]);
  });

  test('sin muralla, el campo que rodean unas casas y unas calles no se cerca', () => {
    expect(huecos(manzanasDe(planta(['.......', '.c   c.', '.     .', '.     .', '.c   c.', '.......'])))).toEqual([]);
    expect(huecos(manzanasDe(planta(['.....', '.c c.', '.....'])))).toEqual([[2, 1, 1, 1]]);
  });

  test('las dos celdas de orilla que el trazado deja libres se andan; la tercera, entre casas, se cierra', () => {
    const m = manzanasDe(planta(['#######', '#~~~~~#', '#     #', '#     #', '#.c c.#', '#.....#', '#######']));
    expect(huecos(m)).toEqual([[3, 4, 1, 1]]);
    expect(m.espacios).toEqual([]);
  });

  test('el agua cierra la muralla aunque quede a una celda de su punta: la del recorte se aparta de la del motor', () => {
    expect(huecos(manzanasDe(planta(['~~~~~~~~~', '         ', '#       #', '# .c c. #', '# ..... #', '#########'])))).toEqual([[4, 3, 1, 1]]);
  });

  test('la cerca corta las esquinas de la calle y no separa dos casas pegadas', () => {
    const { lindes } = manzanasDe(planta(['....', '.cc.', '....']));
    // seis lados de casa a la calle y cuatro esquinas
    expect(lindes).toHaveLength(10);
    expect(lindes.every(({ linde: [u0, v0, u1, v1] }) => Math.hypot(u1 - u0, v1 - v0) <= 3)).toBe(true);
  });
});

describe('los espacios grandes', () => {
  const filas = [
    '################',
    '#              #',
    '# ............ #',
    '# .          . #',
    '# .          . #',
    '# .    aaaa  . #',
    '# ............ #',
    '#              #',
    '#######P########',
  ];
  const m = manzanasDe(planta(filas)), e = m.espacios[0]!;

  test('se cercan, con entradas separadas y un claro sin nada', () => {
    expect(m.espacios).toHaveLength(1);
    expect(e).toMatchObject({ tema: 'carga', entradas: 3 });
    expect(e.celdas).toHaveLength(26);
    // el hueco de cada entrada: la cerca pasa por todo el borde menos por ellas
    const borde = 2 * (10 + 3) - 4, largo = e.cercas.reduce((s, [u0, v0, u1, v1]) => s + Math.hypot(u1 - u0, v1 - v0), 0);
    expect(borde * 3 - 3 * MANZANAS.entradaUl - largo).toBeGreaterThan(0);
    expect(borde * 3 - 3 * MANZANAS.entradaUl - largo).toBeLessThan(3);
    for (const q of e.cobertura) expect(Math.max(Math.abs(q.u - e.claro.u), Math.abs(q.v - e.claro.v))).toBeGreaterThan(3);
  });

  test('lo que hay en cada celda no cambia al crecer la ciudad', () => {
    const casa = { x: 12, y: 9, ancho: 3, alto: 3, tipo: 'vivienda' }, p = planta(filas), luego = manzanasDe({ ...p, edificios: [...p.edificios, casa] }).espacios[0]!;
    const deAntes = new Set(e.cobertura.map((q) => JSON.stringify(q)));
    expect(luego.cobertura.filter((q) => !deAntes.has(JSON.stringify(q))).length).toBeLessThan(4);
  });
});

describe('en las ciudades de prueba', () => {
  test.each(Object.keys(CIUDADES_NUEVAS))('%s: de dos a cuatro entradas por espacio, y se llega a todo lo que se anda', (id) => {
    const { asentamiento, trazado } = plazaDeContrato(fromBinary(AsentamientoSchema, readFileSync(`pruebas/ciudad3d/ciudades/nueva-${id}.bin`)), 0);
    const c = plazaEnVista(asentamiento, trazado, { instante: 0 })!, m = c.manzanas!, clave = (col: number, fila: number) => `${col},${fila}`;
    for (const e of m.espacios) {
      expect(e.celdas.length).toBeGreaterThanOrEqual(MANZANAS.espacio);
      expect(e.entradas).toBeGreaterThanOrEqual(2);
      expect(e.entradas).toBeLessThanOrEqual(MANZANAS.entradas);
    }
    // de calle en calle, por lo que se anda y por los espacios, se llega a todas las calles, plazas y parques a los que se llegaba antes
    const cerradas = new Set(m.cerradas.map((q) => clave(q.col, q.fila))), solares = new Set<string>(), muro = new Set(c.recintos.flatMap((r) => r.celdas.filter((q) => q.clase !== 'puerta').map((q) => clave(Math.floor(q.x / 3), Math.floor(q.y / 3)))));
    for (const e of c.edificios) if (!SE_PISAN.has(e.tipo) && e.tipo !== 'plaza') for (let i = 0; i < e.ancho / 3; i++) for (let j = 0; j < e.alto / 3; j++) solares.add(clave(Math.round(e.x / 3) + i, Math.round(e.y / 3) + j));
    const calles = [...c.calles, ...c.caminos].flatMap((r) => Array.from({ length: (r.ancho / 3) * (r.alto / 3) }, (_, i) => [Math.round(r.x / 3) + (i % (r.ancho / 3)), Math.round(r.y / 3) + Math.floor(i / (r.ancho / 3))] as const));
    const llega = (no: Set<string>) => {
      const [c0, f0] = calles[0]!, visto = new Set([clave(c0, f0)]), cola = [[c0, f0] as readonly [number, number]];
      for (const [x, y] of cola) for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) if (Math.abs(a) < 100 && Math.abs(b) < 100 && !no.has(clave(a, b)) && !muro.has(clave(a, b)) && !visto.has(clave(a, b))) { visto.add(clave(a, b)); cola.push([a, b]); }
      return calles.filter(([a, b]) => visto.has(clave(a, b))).length;
    };
    expect(llega(cerradas)).toBe(llega(solares));
  });
});
