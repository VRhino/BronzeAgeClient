// La plaza 3D sin pintar: lo que sale de la proyección (`ciudadEnVista`) y los modelos hechos en código, contra ciudades reales del motor (las
// de `pruebas/ciudad3d/ciudades/`). Lo primero que se comprueba es que se respeta el trazado: cada edificio en su huella, nada fuera de ella
// más que un alero, y las celdas libres sin pisar calles, huellas ni muralla.
import { readFileSync } from 'node:fs';
import { create, fromBinary } from '@bufbuild/protobuf';
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { anillosDe, campamentoEnVista } from '../src/ciudad3d/campamento';
import { FORMA_BASE, girarLados, LADO } from '../src/ciudad3d/calles';
import { montarGuardacantones, teselasDe } from '../src/ciudad3d/calzada';
import { ciudadEnVista, epocaDe, estiloDe, type CiudadEnVista } from '../src/ciudad3d/estado';
import { CIUDAD3D, COLOR } from '../src/ciudad3d/config';
import { montarEdificio } from '../src/ciudad3d/modelos';
import { colorDePanio, idDeCeldaDeMuro, montarMurallas } from '../src/ciudad3d/murallas';
import { puebloEnVista } from '../src/ciudad3d/pueblo';
import { Piezas, type Pieza } from '../src/ciudad3d/piezas';
import { sueloDeParcela, tierraDe } from '../src/ciudad3d/suelo';
import { AsentamientoSchema, CampamentoMercenariosSchema, EstiloEpocaSchema, PuebloSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { escenaCampamento, escenaPueblo, plazaDeContrato } from '../src/motor/proyeccion';
import type { Asentamiento, EscenaPueblo, TrazadoAsentamiento } from '../src/tiposDominio';
import { nombreDePiezaPueblo, svgPlanoPueblo } from '../src/ui/planoPueblo';

const DIA = 24 * 3_600_000;
const DIAS: Record<string, number> = { aldea: 3, pueblo: 8, ciudad: 16 };
function plaza(nombre: string): { a: Asentamiento; t: TrazadoAsentamiento; c: CiudadEnVista } {
  const pb = fromBinary(AsentamientoSchema, readFileSync(new URL(`./ciudad3d/ciudades/${nombre}.bin`, import.meta.url)));
  const { asentamiento: a, trazado: t } = plazaDeContrato(pb, DIAS[nombre]! * DIA);
  const c = ciudadEnVista(a, t, { instante: DIAS[nombre]! * DIA, minutosDeObra: () => 60 })!;
  return { a, t: t!, c };
}

describe('la plaza que se dibuja', () => {
  test('sin trazado no hay ciudad', () => {
    const { a } = plaza('aldea');
    expect(ciudadEnVista(a, undefined, { instante: 0 })).toBeNull();
  });

  for (const nombre of ['aldea', 'pueblo', 'ciudad']) {
    test(`${nombre}: cada edificio de la plaza, en su huella tal cual; los del mapa, fuera`, () => {
      const { a, t, c } = plaza(nombre);
      const internos = a.edificios.filter((e) => (e.ambito ?? 'asentamiento') !== 'mapa' && t.huellas[e.id]);
      expect(c.edificios.map((e) => e.id).sort()).toEqual(internos.map((e) => e.id).sort());
      for (const e of c.edificios) expect({ x: e.x, y: e.y, ancho: e.ancho, alto: e.alto }).toEqual(t.huellas[e.id]);
    });

    test(`${nombre}: las celdas libres no pisan calles, caminos, huellas ni muralla`, () => {
      const { c } = plaza(nombre);
      const T = c.celda;
      const pisa = (x: number, y: number, r: { x: number; y: number; ancho: number; alto: number }) => x < r.x + r.ancho - 1e-6 && x + T > r.x + 1e-6 && y < r.y + r.alto - 1e-6 && y + T > r.y + 1e-6;
      const rects = [...c.calles, ...c.caminos, ...c.edificios], muro = c.recintos.flatMap((r) => r.celdas);
      const malas = c.libres.filter((l) => rects.some((r) => pisa(l.x, l.y, r)) || muro.some((k) => Math.abs(l.x + T / 2 - k.x) < T / 2 && Math.abs(l.y + T / 2 - k.y) < T / 2));
      expect(malas.slice(0, 3)).toEqual([]);
    }, 30_000);

    test(`${nombre}: ninguna pieza de un edificio sale de su huella más que un alero, en ningún estilo ni estado`, () => {
      const { c } = plaza(nombre);
      let peor = { fuera: 0, que: '' };
      for (const estilo of [1, 2, 3, 4, 5]) for (const estado of ['activo', 'en_construccion', 'en_cola'] as const) for (const e of c.edificios) {
        const p = new Piezas();
        montarEdificio(p, { ...e, estilo, estado, avance: estado === 'en_construccion' ? 0.5 : null });
        for (const q of p.lista) {
          const fuera = salida(q, e);
          if (fuera > peor.fuera) peor = { fuera, que: `${e.tipo} estilo ${estilo} ${estado}: ${q.forma}` };
        }
      }
      expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
    }, 30_000);
  }

  test('la cámara de entrada encuadra lo construido, no el radio entero', () => {
    const { c } = plaza('ciudad');
    expect(c.nucleo).toBeLessThan(c.radio);
    expect(c.nucleo).toBeGreaterThan(20);
  });

  test('la muralla: en pie lo que lleva hecho, y su nivel', () => {
    const { a, c } = plaza('ciudad');
    for (const r of a.recintos ?? []) {
      const v = c.recintos.find((x) => x.id === r.id)!;
      expect(v.celdas.filter((k) => k.enPie).length).toBe(Math.min(r.avance, r.celdas.length));
    }
  });
});

describe('el campamento de mercenarios', () => {
  const campamento = (n: number) => escenaCampamento(fromBinary(CampamentoMercenariosSchema, readFileSync(new URL(`./ciudad3d/ciudades/campamento-${n}.bin`, import.meta.url))))!;

  for (const n of [0, 1, 2]) {
    test(`campamento ${n}: cada pieza en su huella exacta (centro y lados del motor), las viviendas como tiendas, de nivel 1`, () => {
      const e = campamento(n), c = campamentoEnVista(e, { instante: 0 })!, T = e.unidadesPorCelda;
      expect(c.nivel).toBe(1);
      expect(c.edificios.length).toBe(e.edificios.length);
      for (const p of e.edificios) {
        const v = c.edificios.find((x) => x.id === p.edificioId)!;
        expect({ x: v.x + v.ancho / 2, y: v.y + v.alto / 2, ancho: v.ancho, alto: v.alto }).toEqual({ x: p.posicion.x, y: p.posicion.y, ancho: p.ancho * T, alto: p.alto * T });
        expect(v.tipo).toBe(p.tipo === 'vivienda' ? 'tienda' : p.tipo);
        expect(v.estilo).toBe(1);
      }
    });

    test(`campamento ${n}: la empalizada es un anillo cerrado, celda a celda, con todas sus celdas y la puerta`, () => {
      const e = campamento(n), c = campamentoEnVista(e, { instante: 0 })!;
      expect(c.recintos.length).toBe(1);
      const r = c.recintos[0]!;
      expect(r.cerrado).toBe(true);
      expect(r.celdas.length).toBe(e.empalizada.length);
      expect(r.celdas.every((k) => k.enPie && k.nivel === 1)).toBe(true);
      expect(r.celdas.filter((k) => k.clase === 'puerta').length).toBe(e.empalizada.filter((k) => k.clase === 'puerta').length);
      // de vecina en vecina: cada celda toca a la siguiente
      for (let i = 0; i < r.celdas.length; i++) {
        const a = r.celdas[i]!, b = r.celdas[(i + 1) % r.celdas.length]!;
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeLessThanOrEqual(c.celda + 1e-6);
      }
    });

    test(`campamento ${n}: lo de dentro de la empalizada no pisa piezas, calles ni empalizada; ni huertos ni rediles dentro`, () => {
      const c = campamentoEnVista(campamento(n), { instante: 0 })!, T = c.celda;
      const pisa = (x: number, y: number, r: { x: number; y: number; ancho: number; alto: number }) => x < r.x + r.ancho - 1e-6 && x + T > r.x + 1e-6 && y < r.y + r.alto - 1e-6 && y + T > r.y + 1e-6;
      const rects = [...c.calles, ...c.caminos, ...c.edificios], muro = c.recintos.flatMap((r) => r.celdas);
      const malas = c.libres.filter((l) => rects.some((r) => pisa(l.x, l.y, r)) || muro.some((k) => Math.abs(l.x + T / 2 - k.x) < T / 2 && Math.abs(l.y + T / 2 - k.y) < T / 2));
      expect(malas.slice(0, 3)).toEqual([]);
      expect(c.libres.filter((l) => !l.campo && (l.tipo === 'huerto' || l.tipo === 'patio')).length).toBe(0);
    });
  }

  test('las tiendas, en cualquier variante, no salen de su celda más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (let k = 0; k < 300; k++) {
      const e = { id: `t-${k}`, tipo: 'tienda', x: 0, y: 0, ancho: 3, alto: 3, estado: 'activo' as const, avance: null, mejora: false, danado: false, nivel: 1, estilo: 1, semilla: k * 7919 };
      const p = new Piezas();
      montarEdificio(p, e);
      for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `semilla ${e.semilla}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('los anillos: de vecina en vecina, y otro anillo si no se tocan', () => {
    const cuadrado = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]].map(([col, row]) => ({ col: col!, row: row! }));
    const desordenado = [...cuadrado].reverse().sort((a, b) => a.col - b.col);
    const [uno, ...otros] = anillosDe(desordenado);
    expect(otros).toEqual([]);
    expect(uno!.map((k) => `${k.col},${k.row}`)).toEqual(['0,0', '1,0', '2,0', '2,1', '2,2', '1,2', '0,2', '0,1']);
    expect(anillosDe([...cuadrado, { col: 10, row: 10 }, { col: 11, row: 10 }]).length).toBe(2);
  });
});

describe('las calles', () => {
  for (const nombre of ['aldea', 'pueblo', 'ciudad']) {
    test(`${nombre}: la red son las celdas de calle y camino del trazado, y la forma de cada una casa con sus vecinas`, () => {
      const { c } = plaza(nombre);
      const T = c.celda, celdas = new Set<string>();
      for (const r of [...c.calles, ...c.caminos]) {
        for (let x = r.x; x < r.x + r.ancho - 1e-6; x += T) for (let y = r.y; y < r.y + r.alto - 1e-6; y += T) celdas.add(`${Math.round(x / T)},${Math.round(y / T)}`);
      }
      expect(new Set(c.red.map((x) => `${x.c},${x.f}`))).toEqual(celdas);
      const hay = (a: number, b: number) => celdas.has(`${a},${b}`);
      const malas = c.red.filter((x) => {
        const lados = (hay(x.c + 1, x.f) ? 1 : 0) | (hay(x.c, x.f + 1) ? 2 : 0) | (hay(x.c - 1, x.f) ? 4 : 0) | (hay(x.c, x.f - 1) ? 8 : 0);
        return x.lados !== lados || girarLados(FORMA_BASE[x.forma], x.giro) !== x.lados;
      });
      expect(malas.slice(0, 3)).toEqual([]);
      // hay calles principales y callejones, y las principales llevan a las salidas
      if (nombre !== 'aldea') expect(c.red.filter((x) => x.clase === 'callejon').length).toBeGreaterThan(0);
      expect(c.red.filter((x) => x.clase === 'principal').length).toBeGreaterThan(0);
    });

    test(`${nombre}: los guardacantones van en celdas de calle, y las teselas iguales se pintan una vez`, () => {
      const { c } = plaza(nombre);
      const T = c.celda, celdas = new Set(c.red.map((x) => `${x.c},${x.f}`)), p = new Piezas();
      montarGuardacantones(p, c);
      for (const q of p.lista) expect(celdas.has(`${Math.floor(q.x / T)},${Math.floor(q.z / T)}`)).toBe(true);
      for (const nivel of [1, 4, 5]) {
        const { deCelda, distintas } = teselasDe(c.red, nivel);
        expect(deCelda.length).toBe(c.red.length);
        expect(distintas.size).toBeLessThanOrEqual(420);
      }
    });
  }
});

describe('el estilo de cada casa', () => {
  test('va con el nivel de la plaza; algunas casas, un nivel atrás; los edificios de gobierno, nunca', () => {
    const ids = Array.from({ length: 400 }, (_, i) => `ed-${i}`);
    const estilos = ids.map((id) => estiloDe(id, 'vivienda', 4, undefined, 0));
    expect(new Set(estilos)).toEqual(new Set([3, 4]));
    expect(estilos.filter((x) => x === 3).length).toBeLessThan(ids.length * 0.3);
    expect(ids.every((id) => estiloDe(id, 'centroUrbano', 4, undefined, 0) === 4)).toBe(true);
    expect(estiloDe('ed-1', 'vivienda', 1, undefined, 0)).toBe(1);
  });

  test('un puesto de mercado de una plaza de nivel 2 o más nunca se queda en tenderete', () => {
    const ids = Array.from({ length: 400 }, (_, i) => `ed-${i}`);
    expect(ids.every((id) => estiloDe(id, 'puestoMercado', 2, undefined, 0) === 2)).toBe(true);
    expect(new Set(ids.map((id) => estiloDe(id, 'puestoMercado', 3, undefined, 0)))).toEqual(new Set([2, 3]));
    expect(estiloDe('ed-1', 'puestoMercado', 1, undefined, 0)).toBe(1);
  });

  test('al subir de nivel, la ciudad cambia por partes y el gobierno al final', () => {
    const ids = Array.from({ length: 400 }, (_, i) => `ed-${i}`);
    const ascenso = { nivelObjetivo: 4, iniciadoEn: 0, completaEn: 1000 };
    const nuevas = (t: number) => ids.filter((id) => estiloDe(id, 'vivienda', 3, ascenso, t) === 4).length;
    expect(nuevas(0)).toBe(0);
    expect(nuevas(500)).toBeGreaterThan(ids.length * 0.35);
    expect(nuevas(500)).toBeLessThan(ids.length * 0.65);
    expect(estiloDe('ed-1', 'palacio', 3, ascenso, 500)).toBe(3);
    expect(estiloDe('ed-1', 'palacio', 3, ascenso, 1000)).toBe(4);
  });
});

describe('la época de cada plaza (Víctor, 2026-11-16)', () => {
  const ids = Array.from({ length: 400 }, (_, i) => `ed-${i}`);
  const piezasDe = (tipo: string, estilo: number, epoca: number, id = 'x-1', ancho = 9, alto = 9): Pieza[] => {
    const p = new Piezas();
    montarEdificio(p, { id, tipo, x: 0, y: 0, ancho, alto, estado: 'activo', avance: null, mejora: false, danado: false, nivel: 1, estilo, epoca, semilla: 7 });
    return p.lista;
  };

  test('sin época, o en la Era I, todo se ve de la Era I', () => {
    expect(ids.every((id) => epocaDe(id, 'vivienda', undefined) === 1)).toBe(true);
    expect(ids.every((id) => epocaDe(id, 'vivienda', { era: 1, grado: 3 }) === 1)).toBe(true);
  });

  test('el punto dice cuántas casas ya cambiaron: 1 los primeros atisbos, 2 más, 3 todas; el gobierno y lo monumental, desde el primero', () => {
    const cuantas = (grado: number) => ids.filter((id) => epocaDe(id, 'vivienda', { era: 3, grado }) === 3).length;
    expect(cuantas(1)).toBeGreaterThan(ids.length * 0.1);
    expect(cuantas(1)).toBeLessThan(ids.length * 0.3);
    expect(cuantas(2)).toBeGreaterThan(ids.length * 0.5);
    expect(cuantas(2)).toBeLessThan(ids.length * 0.7);
    expect(cuantas(3)).toBe(ids.length);
    expect(new Set(ids.map((id) => epocaDe(id, 'vivienda', { era: 3, grado: 1 })))).toEqual(new Set([2, 3]));
    for (const tipo of ['centroUrbano', 'palacio', 'salaConsejo', 'maravilla', 'plaza']) expect(epocaDe('ed-1', tipo, { era: 4, grado: 1 })).toBe(4);
    // una casa que cambia con el punto 1 sigue cambiada con el 2 y el 3
    const conUno = ids.filter((id) => epocaDe(id, 'vivienda', { era: 2, grado: 1 }) === 2);
    expect(conUno.every((id) => epocaDe(id, 'vivienda', { era: 2, grado: 2 }) === 2)).toBe(true);
  });

  test('del motor (810cbf1): la de la plaza por dentro y la de la madre en el pueblo; sin ella, la Era I', () => {
    const pb = fromBinary(AsentamientoSchema, readFileSync(new URL('./ciudad3d/ciudades/aldea.bin', import.meta.url)));
    expect(plazaDeContrato(pb, 0).asentamiento.estiloEpoca).toBeUndefined();
    pb.estiloEpoca = create(EstiloEpocaSchema, { era: 3, grado: 2 });
    expect(plazaDeContrato(pb, 0).asentamiento.estiloEpoca).toEqual({ era: 3, grado: 2 });
    const pueblo = create(PuebloSchema, { id: 'p-1', tipoExtractor: 'cantera', planta: [{ id: 'e-1', tipo: 'cantera', ancho: 6, alto: 6 }], estiloEpocaMadre: { era: 2, grado: 1 } });
    expect(escenaPueblo(pueblo)?.estiloEpocaMadre).toEqual({ era: 2, grado: 1 });
  });

  test('la proyección le pone a cada edificio la suya', () => {
    const { a, t } = plaza('ciudad');
    const c = ciudadEnVista(a, t, { instante: DIAS.ciudad! * DIA, epoca: { era: 3, grado: 2 } })!;
    expect(new Set(c.edificios.map((e) => e.epoca))).toEqual(new Set([2, 3]));
    expect(c.edificios.filter((e) => e.tipo === 'centroUrbano').every((e) => e.epoca === 3)).toBe(true);
  });

  test('desde la Era II no quedan ni franjas rojas ni cuernos de Cnosos; desde la III, la teja', () => {
    const rojo = (l: Pieza[]) => l.filter((q) => q.color === COLOR.rojo).length, teja = (l: Pieza[]) => l.filter((q) => q.color === COLOR.teja || q.color === COLOR.tejaVieja).length;
    expect(rojo(piezasDe('centroUrbano', 5, 1, 'x-1', 12, 12))).toBeGreaterThan(0);
    for (const epoca of [2, 3, 4, 5]) expect(rojo(piezasDe('centroUrbano', 5, epoca, 'x-1', 12, 12)), `Era ${epoca}`).toBe(0);
    expect(teja(piezasDe('vivienda', 4, 2, 'ed-3', 6, 6))).toBe(0);
    expect(ids.slice(0, 40).filter((id) => teja(piezasDe('vivienda', 4, 3, id, 6, 6)) > 0).length).toBeGreaterThan(30);
    expect(teja(piezasDe('maravilla', 5, 3, 'x-1', 12, 12))).toBeGreaterThan(0);
  });

  // cada casa con su semilla (la de `piezasDe` es fija)
  const casa = (estilo: number, epoca: number, semilla: number): Pieza[] => {
    const p = new Piezas();
    montarEdificio(p, { id: `c-${semilla}`, tipo: 'vivienda', x: 0, y: 0, ancho: 6, alto: 6, estado: 'activo', avance: null, mejora: false, danado: false, nivel: 1, estilo, epoca, semilla: semilla * 7919 });
    return p.lista;
  };
  const semillas = Array.from({ length: 40 }, (_, i) => i + 1);

  test('la Era IV, clásica: teja a cuatro aguas en las casas ricas, lo público de sillería y la Sala del Consejo como bouleuterion', () => {
    const cuatro = (l: Pieza[]) => l.filter((q) => q.forma === 'cuatroAguas' && (q.color === COLOR.teja || q.color === COLOR.tejaVieja)).length;
    const sillar = (l: Pieza[]) => l.filter((q) => q.color === COLOR.sillar).length;
    expect(semillas.filter((k) => cuatro(casa(4, 4, k)) > 0).length).toBeGreaterThan(30);
    expect(semillas.filter((k) => cuatro(casa(4, 3, k)) > 0).length).toBe(0);
    expect(semillas.filter((k) => casa(4, 4, k).some((q) => q.color === COLOR.encalado)).length).toBeGreaterThan(25);
    expect(sillar(piezasDe('almacen', 4, 4, 'x-1', 6, 6))).toBeGreaterThan(0);
    expect(sillar(piezasDe('almacen', 4, 3, 'x-1', 6, 6))).toBe(0);
    expect(cuatro(piezasDe('salaConsejo', 4, 4, 'x-1', 9, 6))).toBeGreaterThan(0);
    expect(cuatro(piezasDe('salaConsejo', 4, 3, 'x-1', 9, 6))).toBe(0);
  });

  test('la Era V, helenística: franjas de rojo pompeyano u ocre, casas de peristilo, el palacio con su propileo y el gran templo', () => {
    const de = (l: Pieza[], color: number) => l.filter((q) => q.color === color).length;
    expect(semillas.filter((k) => de(casa(5, 5, k), COLOR.rojoPompeyano) > 0).length).toBeGreaterThan(5);
    expect(semillas.filter((k) => de(casa(5, 4, k), COLOR.rojoPompeyano) > 0).length).toBe(0);
    // el peristilo: el impluvio de su patio porticado
    expect(semillas.filter((k) => de(casa(5, 5, k), COLOR.agua) > 0).length).toBeGreaterThan(10);
    expect(semillas.filter((k) => de(casa(5, 4, k), COLOR.agua) > 0).length).toBe(0);
    const columnas = (l: Pieza[]) => l.filter((q) => q.forma === 'cilindro' && q.color === COLOR.marmol).length;
    // el palacio con su propileo y su patio porticado (con su impluvio), desde la IV (Víctor, 2026-11-16)
    for (const epoca of [4, 5]) {
      expect(columnas(piezasDe('centroUrbano', 5, epoca, 'x-1', 12, 12)), `Era ${epoca}`).toBeGreaterThan(columnas(piezasDe('centroUrbano', 5, 3, 'x-1', 12, 12)) + 10);
      expect(de(piezasDe('centroUrbano', 5, epoca, 'x-1', 12, 12), COLOR.agua), `Era ${epoca}`).toBeGreaterThan(0);
    }
    expect(de(piezasDe('centroUrbano', 5, 3, 'x-1', 12, 12), COLOR.agua)).toBe(0);
    expect(piezasDe('maravilla', 5, 5, 'x-1', 12, 12).length).toBeGreaterThan(piezasDe('maravilla', 5, 4, 'x-1', 12, 12).length);
  });

  test('en cada estilo, una Era nunca se ve más pobre que la anterior (la II frente a la I y de la III a la V, tipo a tipo en las tres plazas)', () => {
    const malos: string[] = [];
    for (const nombre of ['aldea', 'pueblo', 'ciudad']) {
      const { c } = plaza(nombre);
      for (const tipo of new Set(c.edificios.map((e) => e.tipo))) for (const estilo of [1, 2, 3, 4, 5]) {
        const n = [1, 2, 3, 4, 5].map((epoca) => c.edificios.filter((e) => e.tipo === tipo).reduce((s, e) => { const p = new Piezas(); montarEdificio(p, { ...e, estilo, epoca, estado: 'activo', avance: null }); return s + p.lista.length; }, 0));
        for (const [a, b] of [[0, 1], [2, 3], [3, 4]] as const) if (n[b]! < n[a]! * 0.97) malos.push(`${nombre} ${tipo} estilo ${estilo}: Era ${a + 1} ${n[a]}, Era ${b + 1} ${n[b]}`);
      }
    }
    expect(malos).toEqual([]);
  }, 60_000);

  test('el Centro Urbano por nivel: en el 1, el sitio de reunión con la casa pequeña; el edificio grande llega en el 4 y el palacio en el 5', () => {
    const alto = (l: Pieza[]) => Math.max(...l.map((q) => q.y + q.alto));
    for (const epoca of [1, 2, 3, 4, 5]) {
      const uno = piezasDe('centroUrbano', 1, epoca, 'x-1', 12, 12);
      // el hogar con su fuego, los bancos de piedra y el pozo (con su agua), y nada alto salvo el árbol
      expect(uno.some((q) => q.color === COLOR.fuego), `Era ${epoca}`).toBe(true);
      expect(uno.filter((q) => q.color === COLOR.piedra && q.forma === 'caja').length, `Era ${epoca}`).toBeGreaterThanOrEqual(5);
      expect(uno.some((q) => q.color === COLOR.agua), `Era ${epoca}`).toBe(true);
      expect(alto(uno.filter((q) => q.color !== COLOR.roble && q.color !== COLOR.tronco)), `Era ${epoca}`).toBeLessThan(2.6);
      expect(alto(piezasDe('centroUrbano', 4, epoca, 'x-1', 12, 12)), `Era ${epoca}`).toBeGreaterThan(alto(uno.filter((q) => q.color !== COLOR.roble && q.color !== COLOR.tronco)));
      // al borde, lo del clan: el corral con sus ovejas y el huerto (en una huella grande); en una pequeña, solo el sitio de reunión
      expect(uno.some((q) => q.color === COLOR.lana), `Era ${epoca}`).toBe(true);
      expect(uno.some((q) => q.color === COLOR.cultivo), `Era ${epoca}`).toBe(true);
      expect(piezasDe('centroUrbano', 1, epoca, 'x-1', 6, 6).some((q) => q.color === COLOR.lana), `Era ${epoca}`).toBe(false);
    }
  });

  test('la Era II sin bajón: el héroon solo en los niveles 2 y 3; en el 4 y el 5, la sala grande de piedra en su recinto, sin rojo ni cuernos', () => {
    const paja = (l: Pieza[]) => l.some((q) => q.forma === 'cono' && q.color === COLOR.paja);
    for (const estilo of [2, 3]) expect(paja(piezasDe('centroUrbano', estilo, 2, 'x-1', 12, 12)), `estilo ${estilo}`).toBe(true);
    for (const estilo of [4, 5]) {
      const l = piezasDe('centroUrbano', estilo, 2, 'x-1', 12, 12);
      expect(paja(l), `estilo ${estilo}`).toBe(false);
      expect(l.filter((q) => q.color === COLOR.piedra).length, `estilo ${estilo}`).toBeGreaterThan(10);
      expect(l.filter((q) => q.color === COLOR.rojo || q.color === COLOR.enlucido).length, `estilo ${estilo}`).toBe(0);
    }
  });

  test('el Centro Urbano de la Era II en el nivel 3 es el héroon: la casa larga absidal de paja con su galería de postes', () => {
    const l = piezasDe('centroUrbano', 3, 2, 'x-1', 12, 12);
    expect(l.some((q) => q.forma === 'cono' && q.color === COLOR.paja)).toBe(true);
    expect(l.filter((q) => q.forma === 'cilindro' && q.color === COLOR.madera).length).toBeGreaterThan(10);
  });

  test('los grandes (templo, héroon, estoa, sala con frontón) tampoco salen de su huella, sea del tamaño que sea', () => {
    let peor = { fuera: 0, que: '' };
    for (const tipo of ['maravilla', 'salaConsejo', 'mercado', 'centroUrbano', 'palacio', 'patioDeGremios', 'albergueCaravanas', 'granja', 'caballerizas', 'lenera'])
      for (const [ancho, alto] of [[6, 6], [9, 6], [6, 9], [12, 9], [12, 12], [15, 12]] as const) for (const epoca of [2, 3, 4, 5]) for (const estilo of [1, 2, 3, 4, 5]) {
        const e = { x: 0, y: 0, ancho, alto };
        for (const q of piezasDe(tipo, estilo, epoca, `${tipo}-${ancho}`, ancho, alto)) {
          const fuera = salida(q, e);
          if (fuera > peor.fuera) peor = { fuera, que: `${tipo} ${ancho}×${alto} estilo ${estilo} Era ${epoca}: ${q.forma}` };
        }
      }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  for (const nombre of ['aldea', 'pueblo', 'ciudad']) {
    test(`${nombre}: en ninguna Era sale una pieza de su huella más que un alero`, () => {
      const { c } = plaza(nombre);
      let peor = { fuera: 0, que: '' };
      for (const epoca of [2, 3, 4, 5]) for (const estilo of [1, 2, 3, 4, 5]) for (const e of c.edificios) {
        const p = new Piezas();
        montarEdificio(p, { ...e, estilo, epoca, estado: 'activo', avance: null });
        for (const q of p.lista) {
          const fuera = salida(q, e);
          if (fuera > peor.fuera) peor = { fuera, que: `${e.tipo} estilo ${estilo} Era ${epoca}: ${q.forma}` };
        }
      }
      expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
    }, 60_000);
  }
});

describe('el suelo de las ciudades altas (Víctor, 2026-11-16)', () => {
  test('hasta el nivel 2, la tierra parda de siempre; en el 3, más clara; en el 4 y el 5, cada parcela según lo que es', () => {
    for (const nivel of [1, 2]) for (const tipo of ['vivienda', 'centroUrbano', 'fundicion']) expect(sueloDeParcela(tipo, nivel)).toEqual({ clase: 'tierra', color: COLOR.tierra, alfa: 0.55 });
    const t3 = sueloDeParcela('vivienda', 3);
    expect(t3.clase).toBe('tierra');
    if (t3.clase === 'tierra') { expect(t3.color).not.toBe(COLOR.tierra); expect(t3.alfa).toBeLessThan(0.55); }
    for (const nivel of [4, 5]) {
      for (const tipo of ['centroUrbano', 'palacio', 'salaConsejo', 'maravilla', 'almacen', 'granero', 'barracon']) expect(sueloDeParcela(tipo, nivel).clase, tipo).toBe('losas');
      expect(sueloDeParcela('vivienda', nivel).clase).toBe('patio');
      expect(sueloDeParcela('fundicion', nivel).clase).toBe('tierra');
      // en obra, tierra; los de terreno propio, como están
      expect(sueloDeParcela('centroUrbano', nivel, false).clase).toBe('tierra');
      for (const tipo of ['granja', 'parque', 'plaza', 'patioDeGremios']) expect(sueloDeParcela(tipo, nivel).clase).toBe('propio');
    }
    expect(tierraDe(5).alfa).toBeLessThan(tierraDe(3).alfa);
  });
});

describe('los pueblos extractores y las aldeas', () => {
  // las plantas que saca `urbanismo::planta_de_pueblo` del motor (posición en milésimas de ul, lados en ul), como las mandará VISTA
  type Json = { id: string; tipoExtractor: string; planta: { id: string; tipo: string; posicion: { x: number; y: number }; ancho: number; alto: number }[]; trazado: { unidadesPorCelda: number; radioUl: number; calles: EscenaPueblo['calles']; caminos: EscenaPueblo['caminos'] } };
  const escena = (nombre: string, nivelMadre?: number): EscenaPueblo => {
    const j = JSON.parse(readFileSync(new URL(`../src/ciudad3d/plantasDePueblo/${nombre}.json`, import.meta.url), 'utf8')) as Json;
    return {
      puebloId: j.id, tipo: j.tipoExtractor, nivelMadre, unidadesPorCelda: j.trazado.unidadesPorCelda, radio: j.trazado.radioUl,
      edificios: j.planta.map((p) => ({ edificioId: p.id, tipo: p.tipo, posicion: { x: p.posicion.x / 1000, y: p.posicion.y / 1000 }, ancho: p.ancho, alto: p.alto })),
      calles: j.trazado.calles, caminos: j.trazado.caminos,
    };
  };
  const PUEBLOS = ['cantera', 'mina', 'mina-cobre', 'mina-estano', 'mina-hierro', 'aldea-1', 'aldea-2', 'aldea-3'];

  for (const nombre of PUEBLOS) {
    test(`${nombre}: cada pieza en su huella exacta, el estilo de la plaza madre hasta el 3`, () => {
      const e = escena(nombre, 5), c = puebloEnVista(e, { instante: 0 })!;
      expect(c.nivel).toBe(3);
      expect(puebloEnVista(escena(nombre), { instante: 0 })!.nivel).toBe(1);
      expect(c.edificios.length).toBe(e.edificios.length);
      for (const p of e.edificios) {
        const v = c.edificios.find((x) => x.id === p.edificioId)!;
        expect({ x: v.x + v.ancho / 2, y: v.y + v.alto / 2, ancho: v.ancho, alto: v.alto, tipo: v.tipo }).toEqual({ x: p.posicion.x, y: p.posicion.y, ancho: p.ancho, alto: p.alto, tipo: p.tipo });
      }
    });

    test(`${nombre}: delante del final de cada calle o camino, dos celdas sin relleno (ni cercas ni almiares cortándolo)`, () => {
      const c = puebloEnVista(escena(nombre, 2), { instante: 0 })!, T = c.celda;
      const finales = c.red.filter((k) => k.forma === 'final');
      expect(finales.length).toBeGreaterThan(0);
      for (const k of finales) {
        const dc = k.lados === LADO.E ? -1 : k.lados === LADO.O ? 1 : 0, df = k.lados === LADO.S ? -1 : k.lados === LADO.N ? 1 : 0;
        for (let n = 1; n <= 2; n++) expect(c.libres.find((r) => r.x === (k.c + dc * n) * T && r.y === (k.f + df * n) * T), `${k.c},${k.f} +${n}`).toBeUndefined();
      }
    });

    test(`${nombre}: lo que llena las celdas libres no pisa piezas ni calles`, () => {
      const c = puebloEnVista(escena(nombre, 2), { instante: 0 })!, T = c.celda;
      const pisa = (x: number, y: number, r: { x: number; y: number; ancho: number; alto: number }) => x < r.x + r.ancho - 1e-6 && x + T > r.x + 1e-6 && y < r.y + r.alto - 1e-6 && y + T > r.y + 1e-6;
      expect(c.libres.filter((l) => [...c.calles, ...c.caminos, ...c.edificios].some((r) => pisa(l.x, l.y, r))).slice(0, 3)).toEqual([]);
    });
  }

  test('las bocaminas de cada metal y la cantera, en cualquier estilo y variante, no salen de su parcela más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (const tipo of ['mina', 'minaCobre', 'minaEstano', 'minaHierro', 'cantera']) for (const estilo of [1, 2, 3]) for (let k = 0; k < 120; k++) {
      const e = { id: `p-${k}`, tipo, x: 0, y: 0, ancho: 3, alto: 3, estado: 'activo' as const, avance: null, mejora: false, danado: false, nivel: 1, estilo, semilla: k * 7919 + 13 };
      const p = new Piezas();
      montarEdificio(p, e);
      expect(p.lista.length).toBeGreaterThan(10);
      for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${tipo} estilo ${estilo} semilla ${e.semilla}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });
});

describe('las tiendas del mercado', () => {
  // los puestos de 1 × 1, 1 × 2 y 1 × 3 celdas, tumbados y de pie (`PUESTO_MERCADO_FORMA` del motor)
  const HUELLAS = [[1, 1], [2, 1], [1, 2], [3, 1], [1, 3]] as const;
  const puesto = (cw: number, ch: number, estilo: number, frente: 1 | -1 | undefined, semilla: number) =>
    ({ id: `pm-${semilla}`, tipo: 'puestoMercado', x: 0, y: 0, ancho: cw * 3, alto: ch * 3, estado: 'activo' as const, avance: null, mejora: false, danado: false, nivel: cw * ch === 2 ? 1 : cw * ch === 3 ? 2 : 3, estilo, semilla, frente });
  const toldos = (p: Piezas) => p.lista.filter((q) => q.forma === 'caja' && Math.abs(q.alto - 0.05) < 1e-9 && (COLOR.toldo as readonly number[]).includes(q.color));

  test('en cualquier forma, estilo y lado de la calle, no salen de su huella más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (const [cw, ch] of HUELLAS) for (const estilo of [1, 2, 3, 4, 5]) for (const frente of [1, -1, undefined] as const) for (let k = 0; k < 25; k++) {
      const e = puesto(cw, ch, estilo, frente, k * 7919 + 5);
      const p = new Piezas();
      montarEdificio(p, e);
      for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${cw}×${ch} estilo ${estilo} frente ${frente} semilla ${e.semilla}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('de estilo 2 en adelante abren a la calle: el toldo cae del lado del frente', () => {
    for (const [cw, ch] of HUELLAS) for (const estilo of [2, 3, 4, 5]) for (const frente of [1, -1] as const) for (let k = 0; k < 10; k++) {
      const e = puesto(cw, ch, estilo, frente, k * 104_729 + 3);
      const p = new Piezas();
      montarEdificio(p, e);
      const ts = toldos(p);
      expect(ts.length, `${cw}×${ch} estilo ${estilo}`).toBeGreaterThan(0);
      // tumbado, +v es hacia abajo (+y del plano); de pie, hacia la izquierda (−x)
      for (const q of ts) {
        if (e.ancho >= e.alto) expect(Math.sign(q.z - e.alto / 2)).toBe(frente);
        else expect(Math.sign(e.ancho / 2 - q.x)).toBe(frente);
      }
    }
  });

  test('en la ciudad, el frente de cada puesto da a una calle o un camino', () => {
    const { c } = plaza('ciudad'), T = c.celda;
    const puestos = c.edificios.filter((e) => e.tipo === 'puestoMercado');
    expect(puestos.some((e) => e.frente !== undefined)).toBe(true);
    const enVia = (x: number, y: number) => [...c.calles, ...c.caminos].some((r) => x > r.x && x < r.x + r.ancho && y > r.y && y < r.y + r.alto);
    for (const e of puestos.filter((x) => x.frente !== undefined)) {
      const delante = e.ancho >= e.alto
        ? Array.from({ length: Math.round(e.ancho / T) }, (_, i) => [e.x + T * (i + 0.5), e.frente === 1 ? e.y + e.alto + T / 2 : e.y - T / 2])
        : Array.from({ length: Math.round(e.alto / T) }, (_, i) => [e.frente === 1 ? e.x - T / 2 : e.x + e.ancho + T / 2, e.y + T * (i + 0.5)]);
      expect(delante.some(([x, y]) => enVia(x!, y!)), e.id).toBe(true);
    }
  });
});

describe('el Albergue de caravanas', () => {
  // su huella del motor: 2 × 3 celdas de 3 ul, tumbada (9 × 6) o de pie (6 × 9)
  const albergue = (ancho: number, alto: number, estilo: number, nivel: number, frente: 1 | -1 | undefined, semilla: number, estado: 'activo' | 'en_construccion' | 'en_cola' = 'activo') =>
    ({ id: `alb-${semilla}`, tipo: 'albergueCaravanas', x: 30, y: -12, ancho, alto, estado, avance: estado === 'en_construccion' ? 0.5 : null, mejora: false, danado: false, nivel, estilo, semilla, frente });
  const ruedas = (p: Piezas) => p.lista.filter((q) => q.forma === 'cilindro' && q.inclina !== undefined && Math.abs(q.ancho - 0.38) < 1e-9).length;
  const bestias = (p: Piezas) => p.lista.filter((q) => q.forma === 'caja' && (q.color === COLOR.buey || q.color === COLOR.asno) && q.alto > (0.16 * 3) / CIUDAD3D.metrosPorUl).length; // el cuerpo, no la cabeza; en metros (`A_SU_TAMANO`)

  test('en cualquier estilo, nivel, lado de la calle y estado, no sale de su huella más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (const [w, h] of [[9, 6], [6, 9]] as const) for (const estilo of [1, 2, 3, 4, 5]) for (const nivel of [1, 2, 3]) for (const frente of [1, -1, undefined] as const)
      for (const estado of ['activo', 'en_construccion', 'en_cola'] as const) for (let k = 0; k < 12; k++) {
        const e = albergue(w, h, estilo, nivel, frente, k * 7919 + 11, estado);
        const p = new Piezas();
        montarEdificio(p, { ...e, mejora: estado === 'activo' && k % 3 === 0 });
        for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${w}×${h} estilo ${estilo} nivel ${nivel} frente ${frente} ${estado} semilla ${e.semilla}: ${q.forma}` }; }
      }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('cuanto más nivel, más carros y más bestias', () => {
    for (const estilo of [1, 3, 5]) for (let k = 0; k < 6; k++) {
      const cuenta = [1, 2, 3].map((nivel) => { const p = new Piezas(); montarEdificio(p, albergue(9, 6, estilo, nivel, 1, k * 104_729 + 3)); return { ruedas: ruedas(p), bestias: bestias(p) }; });
      // nivel 1: tres carros en el cobertizo y uno en el patio; nivel 2: cuatro y uno; nivel 3: cinco, uno y el largo de cuatro ruedas
      expect(cuenta.map((c) => c.ruedas)).toEqual([8, 10, 16]);
      expect(cuenta.map((c) => c.bestias)).toEqual([2, 4, 6]);
    }
  });

  test('el portón da a la calle: hueco en la tapia del frente, tapia en la del fondo', () => {
    for (const [w, h] of [[9, 6], [6, 9]] as const) for (const estilo of [1, 2, 3, 4, 5]) for (const frente of [1, -1] as const) for (let k = 0; k < 4; k++) {
      const e = albergue(w, h, estilo, 1 + (k % 3), frente, k * 31 + 7), p = new Piezas();
      montarEdificio(p, e);
      // el punto medio del lado largo del frente (tumbado, +v es hacia abajo; de pie, hacia la izquierda) y el del fondo, a 0,3 ul del borde
      const cx = e.x + w / 2, cy = e.y + h / 2, d = Math.min(w, h) / 2 - 0.2;
      const delante = w >= h ? { x: cx, y: cy + frente * d } : { x: cx - frente * d, y: cy };
      const detras = w >= h ? { x: cx, y: cy - frente * d } : { x: cx + frente * d, y: cy };
      const tapan = (pt: { x: number; y: number }) => p.lista.filter((q) => q.forma !== 'losa' && contiene(q, pt.x, 0.25, pt.y)).length;
      expect(tapan(delante), `${w}×${h} estilo ${estilo} frente ${frente}`).toBe(0);
      expect(tapan(detras), `${w}×${h} estilo ${estilo} frente ${frente}`).toBeGreaterThan(0);
    }
  });
});

describe('las puertas de muralla', () => {
  // la muralla del pueblo y la de la ciudad (anillos cerrados con su puerta), levantadas enteras en cada nivel
  const recintos = (nombre: string, nivel: number, epoca?: number) => plaza(nombre).c.recintos.map((r) => ({ ...r, epoca, mejorandoA: undefined, celdas: r.celdas.map((k) => ({ ...k, enPie: true, nivel })) }));

  test('se dibujan de vecina en vecina aunque el motor mande las celdas en otro orden (la ciudad lleva una torre al final de la lista)', () => {
    const { a, c } = plaza('ciudad');
    const lista = a.recintos![0]!.celdas, salta = (p: { col: number; row: number }, q: { col: number; row: number }) => Math.max(Math.abs(p.col - q.col), Math.abs(p.row - q.row)) > 1;
    expect(lista.some((k, i) => salta(k, lista[(i + 1) % lista.length]!))).toBe(true);
    const r = c.recintos[0]!;
    expect(r.cerrado).toBe(true);
    expect(r.celdas.every((k, i) => { const s = r.celdas[(i + 1) % r.celdas.length]!; return Math.max(Math.abs(k.x - s.x), Math.abs(k.y - s.y)) <= c.celda + 1e-6; })).toBe(true);
    // lo levantado sigue el orden de las obras del motor
    expect(r.celdas.filter((k) => k.enPie).length).toBe(Math.min(a.recintos![0]!.avance, lista.length));
  });

  for (const [nombre, nivel] of [['pueblo', 1], ['pueblo', 2], ['pueblo', 3], ['ciudad', 1], ['ciudad', 2], ['ciudad', 3]] as const) for (const epoca of [1, 2, 3, 4, 5]) {
    test(`${nombre}, nivel ${nivel}, Era ${epoca}: una torre a cada lado del paso, más alta que el muro, sin salir de su celda más que un alero`, () => {
      const rs = recintos(nombre, nivel, epoca), p = new Piezas();
      montarMurallas(p, rs);
      for (const r of rs) {
        const N = r.celdas.length, T = 3;
        const arriba = (i: number) => Math.max(...p.lista.filter((q) => q.de === idDeCeldaDeMuro(r.id, i)).map((q) => q.y + q.alto));
        const muro = Math.max(...r.celdas.map((k, i) => (k.clase === 'muro' && r.celdas[(i + 1) % N]!.clase !== 'puerta' && r.celdas[(i - 1 + N) % N]!.clase !== 'puerta' ? arriba(i) : 0)));
        const puertas = r.celdas.flatMap((k, i) => (k.clase === 'puerta' ? [i] : []));
        expect(puertas.length).toBeGreaterThan(0);
        for (const i of puertas) for (const j of [(i - 1 + N) % N, (i + 1) % N]) {
          const k = r.celdas[j]!;
          if (k.clase === 'puerta') continue;
          // una torre de las otras (de vigía, el bastión) a un lado de la puerta también la flanquea; la de la puerta, más alta que el muro
          expect(arriba(j), `celda ${j}`).toBeGreaterThan(muro + 0.5);
          const celda = { x: k.x - T / 2, y: k.y - T / 2, ancho: T, alto: T };
          // las torres de la puerta: lo que pasa de la altura del muro, dentro de su celda
          for (const q of p.lista.filter((x) => x.de === idDeCeldaDeMuro(r.id, j) && x.y + x.alto > muro + 0.3)) expect(salida(q, celda), `${q.forma} en la celda ${j}`).toBeLessThanOrEqual(ALERO);
        }
      }
    });
  }
});

describe('las murallas por Era (Víctor, 2026-11-16)', () => {
  const muro = (nombre: string, nivel: number, epoca: number) => {
    const p = new Piezas();
    montarMurallas(p, plaza(nombre).c.recintos.map((r) => ({ ...r, epoca, mejorandoA: undefined, celdas: r.celdas.map((k) => ({ ...k, enPie: true, nivel })) })));
    return p.lista;
  };

  test('la Era de la plaza manda entera en la muralla (sin punto); sin ella, la I', () => {
    const { a, t } = plaza('ciudad');
    expect(ciudadEnVista(a, t, { instante: 0 })!.recintos.every((r) => r.epoca === undefined)).toBe(true);
    expect(ciudadEnVista(a, t, { instante: 0, epoca: { era: 4, grado: 1 } })!.recintos.every((r) => r.epoca === 4)).toBe(true);
    expect(ciudadEnVista(a, t, { instante: 0, epoca: { era: 1, grado: 3 } })!.recintos.every((r) => r.epoca === undefined)).toBe(true);
  });

  test('ninguna Era se ve más débil que la anterior: ni más baja ni con menos piezas, nivel a nivel', () => {
    const malos: string[] = [];
    for (const nombre of ['pueblo', 'ciudad']) for (const nivel of [1, 2, 3]) {
      const l = [1, 2, 3, 4, 5].map((epoca) => muro(nombre, nivel, epoca));
      for (let k = 1; k < 5; k++) {
        const alto = (x: Pieza[]) => Math.max(...x.map((q) => q.y + q.alto));
        if (l[k]!.length < l[k - 1]!.length * 0.97 || alto(l[k]!) < alto(l[k - 1]!) - 0.05) malos.push(`${nombre} nivel ${nivel}: Era ${k} ${l[k - 1]!.length} piezas, Era ${k + 1} ${l[k]!.length}`);
      }
    }
    expect(malos).toEqual([]);
  });

  test('cada Era con su fábrica: la II de piedra tosca sin almenas, la III de adobe con vigas de atado, la IV de sillería y la V con torres redondas', () => {
    const de = (l: Pieza[], color: number) => l.filter((q) => q.color === color).length;
    // la empalizada es de todas las Eras
    expect(muro('pueblo', 1, 4)).toEqual(muro('pueblo', 1, 1));
    const [ii, iii, iv, v] = [2, 3, 4, 5].map((e) => muro('pueblo', 2, e));
    expect(de(ii!, COLOR.sillar) + de(ii!, COLOR.enlucido)).toBe(0);
    expect(ii!.some((q) => q.color === COLOR.rojo && q.alto < 0.3)).toBe(false);
    expect(de(iii!, COLOR.maderaOscura)).toBeGreaterThan(de(ii!, COLOR.maderaOscura));
    expect(de(iv!, COLOR.sillar)).toBeGreaterThan(0);
    expect(de(iii!, COLOR.sillar)).toBe(0);
    const torresRedondas = (l: Pieza[]) => l.filter((q) => q.forma === 'cilindro' && q.color === COLOR.sillar && q.ancho > 2).length;
    expect(torresRedondas(v!)).toBeGreaterThan(0);
    expect(torresRedondas(iv!)).toBe(0);
  });
});

describe('el blasón de la Facción dueña en los pendones de las puertas (Víctor, 2026-11-16)', () => {
  const SIGILO = { formaId: 'aspis', campoId: 'partido', emblemaId: 'toro', colorPrimarioId: 'azul', colorSecundarioId: 'blanco', colorEmblemaId: 'ocre', orlaId: 'greca', colorOrlaId: 'ocre' };
  // la muralla de muestra: dos puertas (una de una celda al sur, una de dos al norte), cada una con su torre a cada lado
  const recinto = (nivel: number, epoca: number) => {
    const h = 5, celdas: { col: number; row: number; clase: 'muro' | 'puerta' | 'torre' }[] = [];
    const clase = (col: number, row: number): 'muro' | 'puerta' | 'torre' =>
      (row === h && col === 0) || (row === -h && (col === 0 || col === -1)) ? 'puerta' : Math.abs(col) === h && Math.abs(row) === h ? 'torre' : 'muro';
    for (let c = -h; c <= h; c++) celdas.push({ col: c, row: -h, clase: clase(c, -h) });
    for (let r = -h + 1; r <= h; r++) celdas.push({ col: h, row: r, clase: clase(h, r) });
    for (let c = h - 1; c >= -h; c--) celdas.push({ col: c, row: h, clase: clase(c, h) });
    for (let r = h - 1; r > -h; r--) celdas.push({ col: -h, row: r, clase: clase(-h, r) });
    const a = { id: 'm', nivel: 3, edificios: [], recintos: [{ id: 'r', nivel, celdas, avance: celdas.length }] };
    return ciudadEnVista(a, { calles: [], caminos: [], huellas: {}, murallas: [], radio: 21, celda: 3 }, { instante: 0, epoca: { era: epoca, grado: 3 }, sigilo: SIGILO })!;
  };

  test('el sigilo de la dueña llega a la plaza que se dibuja', () => {
    expect(recinto(2, 1).sigilo).toEqual(SIGILO);
    const { a, t } = plaza('ciudad');
    expect(ciudadEnVista(a, t, { instante: 0 })!.sigilo).toBeUndefined();
  });

  for (const epoca of [1, 2, 3, 4, 5]) test(`Era ${epoca}: cada puerta lleva sus dos escudos, en la cara de fuera de su pendón, y el paño del color de la Facción`, () => {
    for (const nivel of [1, 2, 3]) {
      const c = recinto(nivel, epoca), p = new Piezas();
      const blasones = montarMurallas(p, c.recintos, c.sigilo);
      // dos puertas, dos pendones cada una, un escudo por pendón
      expect(blasones.length, `nivel ${nivel}`).toBe(4);
      const panos = p.lista.filter((q) => q.color === colorDePanio(SIGILO));
      expect(panos.length, `nivel ${nivel}`).toBe(4);
      for (const b of blasones) {
        // sobre su paño (cerca de él y por fuera de la plaza), más alto que ancho, como el escudo
        const pano = panos.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(m.x - b.x, m.z - b.z) ? q : m));
        expect(Math.hypot(pano.x - b.x, pano.z - b.z), `nivel ${nivel}`).toBeLessThan(0.1);
        expect(b.nx * b.x + b.nz * b.z, `nivel ${nivel}`).toBeGreaterThan(0);
        expect(b.y - b.alto / 2).toBeGreaterThan(pano.y);
        expect(b.y + b.alto / 2).toBeLessThan(pano.y + pano.alto);
        expect(b.alto).toBeCloseTo(b.ancho * 1.2);
      }
    }
  });

  test('sin Facción, ningún escudo y los pendones rojos de siempre; con ella, solo cambian de color los cuatro paños', () => {
    for (const epoca of [1, 2, 3, 4, 5]) for (const nivel of [1, 2, 3]) {
      const c = recinto(nivel, epoca), sin = new Piezas(), con = new Piezas();
      expect(montarMurallas(sin, c.recintos)).toEqual([]);
      montarMurallas(con, c.recintos, c.sigilo);
      expect(con.lista.length).toBe(sin.lista.length);
      const distintas = sin.lista.flatMap((q, i) => (JSON.stringify(q) === JSON.stringify(con.lista[i]) ? [] : [i]));
      expect(distintas.length, `Era ${epoca}, nivel ${nivel}`).toBe(4);
      for (const i of distintas) {
        expect(sin.lista[i]!.color).toBe(COLOR.rojo);
        expect({ ...con.lista[i], color: COLOR.rojo }).toEqual(sin.lista[i]);
      }
    }
  });
});

/** Lo más que una pieza puede asomar fuera de su huella (un alero, un poste de la valla), en ul (0,2 ul = 60 cm). */
describe('los talleres de la comida, la estatua y las aldeas de viñas y olivos (tanda 69)', () => {
  // las huellas del motor (`EDIFICIO_TAMANO` de Trazado_Urbano.md, en celdas de 3 ul), tumbadas y de pie; la estatua, la de por defecto
  const HUELLAS: [string, number, number][] = [['molino', 6, 6], ['horno', 6, 3], ['horno', 3, 6], ['quesera', 6, 3], ['quesera', 3, 6], ['bodega', 6, 6], ['prensa', 6, 3], ['prensa', 3, 6], ['estatua', 3, 3]];
  const edificio = (tipo: string, ancho: number, alto: number, estilo: number, semilla: number, extra: Partial<{ buey: boolean; cultivo: string }> = {}) =>
    ({ id: `t-${semilla}`, tipo, x: 0, y: 0, ancho, alto, estado: 'activo' as const, avance: null, mejora: false, danado: false, nivel: 1, estilo, semilla, ...extra });
  const montar = (e: ReturnType<typeof edificio>): Piezas => { const p = new Piezas(); montarEdificio(p, e); return p; };

  test('cada uno, en cualquier estilo y semilla (el molino con buey y sin él), no sale de su huella más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (const [tipo, ancho, alto] of HUELLAS) for (const estilo of [1, 2, 3, 4, 5]) for (let k = 0; k < 30; k++) for (const buey of tipo === 'molino' ? [false, true] : [false]) {
      const e = edificio(tipo, ancho, alto, estilo, k * 7919 + 11, { buey });
      for (const q of montar(e).lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${tipo} ${ancho}×${alto} estilo ${estilo} semilla ${e.semilla}${buey ? ' con buey' : ''}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('cada uno tiene su maqueta, no el bloque de por defecto', () => {
    const colores = (tipo: string, ancho: number, alto: number) => new Set(montar(edificio(tipo, ancho, alto, 3, 101)).lista.map((q) => q.color));
    expect(colores('molino', 6, 6).has(COLOR.piedraOscura)).toBe(true);
    expect(colores('horno', 6, 3).has(COLOR.pan)).toBe(true);
    expect(colores('quesera', 6, 3).has(COLOR.queso)).toBe(true);
    expect(colores('bodega', 6, 6).has(COLOR.mosto)).toBe(true);
    expect(colores('prensa', 6, 3).has(COLOR.aceituna)).toBe(true);
    expect(colores('estatua', 3, 3).has(COLOR.fuego)).toBe(true);
    // la estatua, de piedra hasta el estilo 3 y de bronce desde el 4
    expect(montar(edificio('estatua', 3, 3, 4, 101)).lista.filter((q) => q.color === COLOR.bronce).length).toBeGreaterThan(8);
  });

  test('el molino con su buey lleva el buey uncido a la vara; sin él, no', () => {
    const bueyes = (buey: boolean) => montar(edificio('molino', 6, 6, 2, 55, { buey })).lista.filter((q) => q.color === COLOR.buey).length;
    expect(bueyes(true)).toBeGreaterThan(0);
    expect(bueyes(false)).toBe(0);
  });

  test('el buey del motor llega a la maqueta del molino', () => {
    const a = { id: 'as-1', nivel: 2, edificios: [{ id: 'm-1', tipo: 'molino', estado: 'activo' as const, posicion: { x: 3, y: 3 }, buey: true }, { id: 'm-2', tipo: 'molino', estado: 'activo' as const, posicion: { x: 12, y: 3 } }], recintos: [] };
    const c = ciudadEnVista(a, { calles: [], caminos: [], huellas: { 'm-1': { x: 0, y: 0, ancho: 6, alto: 6 }, 'm-2': { x: 9, y: 0, ancho: 6, alto: 6 } }, murallas: [], radio: 30, celda: 3 }, { instante: 0 })!;
    expect(c.edificios.find((e) => e.id === 'm-1')!.buey).toBe(true);
    expect(c.edificios.find((e) => e.id === 'm-2')!.buey).toBeUndefined();
  });

  test('viñas y olivares: la granja de la aldea según su cultivo, sin salir de su parcela', () => {
    let peor = { fuera: 0, que: '' };
    // las huellas de la granja por nivel (2 × 2, 2 × 3, 4 × 3 y 6 × 6 celdas)
    for (const [ancho, alto] of [[6, 6], [6, 9], [12, 9], [18, 18]] as const) for (const cultivo of ['vid', 'oliva']) for (const estilo of [1, 2, 3]) {
      const e = edificio('granja', ancho, alto, estilo, ancho * 31 + alto, { cultivo });
      const p = montar(e), colores = new Set(p.lista.map((q) => q.color));
      expect(colores.has(cultivo === 'vid' ? COLOR.vid : COLOR.olivo), `${cultivo} ${ancho}×${alto}`).toBe(true);
      expect(colores.has(COLOR.trigo) || colores.has(COLOR.cultivo)).toBe(false);
      for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${cultivo} ${ancho}×${alto} estilo ${estilo}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('en la aldea, el cultivo del motor hace sus granjas viñas u olivares; el corral sigue siendo corral', () => {
    const j = JSON.parse(readFileSync(new URL('../src/ciudad3d/plantasDePueblo/aldea-2.json', import.meta.url), 'utf8')) as { id: string; tipoExtractor: string; planta: { id: string; tipo: string; posicion: { x: number; y: number }; ancho: number; alto: number }[]; trazado: { unidadesPorCelda: number; radioUl: number; calles: EscenaPueblo['calles']; caminos: EscenaPueblo['caminos'] } };
    const escena = (cultivo?: string): EscenaPueblo => ({
      puebloId: j.id, tipo: j.tipoExtractor, nivelMadre: 3, unidadesPorCelda: j.trazado.unidadesPorCelda, radio: j.trazado.radioUl, cultivo,
      edificios: j.planta.map((p) => ({ edificioId: p.id, tipo: p.tipo, posicion: { x: p.posicion.x / 1000, y: p.posicion.y / 1000 }, ancho: p.ancho, alto: p.alto })),
      calles: j.trazado.calles, caminos: j.trazado.caminos,
    });
    for (const cultivo of ['vid', 'oliva']) {
      const c = puebloEnVista(escena(cultivo), { instante: 0 })!;
      expect(c.edificios.filter((e) => e.tipo === 'granja').every((e) => e.cultivo === cultivo)).toBe(true);
      expect(c.edificios.filter((e) => e.tipo !== 'granja').every((e) => e.cultivo === undefined)).toBe(true);
    }
    expect(puebloEnVista(escena('trigo'), { instante: 0 })!.edificios.every((e) => e.cultivo === undefined)).toBe(true);
    expect(puebloEnVista(escena(), { instante: 0 })!.edificios.every((e) => e.cultivo === undefined)).toBe(true);
  });
});

describe('cebadales, campos de sésamo, la bodega de la cerveza y la prensa del sésamo (motor b55e90f)', () => {
  const edificio = (tipo: string, ancho: number, alto: number, estilo: number, semilla: number, extra: Partial<{ cultivo: string; receta: string }> = {}) =>
    ({ id: `t-${semilla}`, tipo, x: 0, y: 0, ancho, alto, estado: 'activo' as const, avance: null, mejora: false, danado: false, nivel: 1, estilo, semilla, ...extra });
  const montar = (e: ReturnType<typeof edificio>): Piezas => { const p = new Piezas(); montarEdificio(p, e); return p; };
  const colores = (e: ReturnType<typeof edificio>) => new Set(montar(e).lista.map((q) => q.color));

  test('la granja de una aldea de cebada es un cebadal y la de sésamo un campo de sésamo, sin salir de su parcela', () => {
    let peor = { fuera: 0, que: '' };
    for (const [ancho, alto] of [[6, 6], [6, 9], [12, 9], [18, 18]] as const) for (const cultivo of ['cebada', 'sesamo']) for (const estilo of [1, 2, 3]) for (let k = 0; k < 5; k++) {
      const e = edificio('granja', ancho, alto, estilo, ancho * 31 + alto + k * 7919, { cultivo });
      const p = montar(e), c = new Set(p.lista.map((q) => q.color));
      expect(c.has(cultivo === 'cebada' ? COLOR.cebada : COLOR.florSesamo), `${cultivo} ${ancho}×${alto}`).toBe(true);
      expect(c.has(COLOR.trigo) || c.has(COLOR.cultivo) || c.has(COLOR.vid) || c.has(COLOR.olivo)).toBe(false);
      for (const q of p.lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${cultivo} ${ancho}×${alto} estilo ${estilo}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('la bodega pinta lo que hace: el lagar y el mosto con la uva; la era de la malta y la espuma con la cebada', () => {
    for (const receta of [undefined, 'uva']) {
      const c = colores(edificio('bodega', 6, 6, 3, 101, receta ? { receta } : {}));
      expect(c.has(COLOR.mosto) && c.has(COLOR.uva)).toBe(true);
      expect(c.has(COLOR.malta) || c.has(COLOR.espuma)).toBe(false);
    }
    const c = colores(edificio('bodega', 6, 6, 3, 101, { receta: 'cebada' }));
    expect(c.has(COLOR.malta) && c.has(COLOR.espuma) && c.has(COLOR.cerveza)).toBe(true);
    expect(c.has(COLOR.mosto) || c.has(COLOR.uva)).toBe(false);
  });

  test('la prensa pinta lo que prensa: la aceituna o el sésamo', () => {
    for (const receta of [undefined, 'aceituna']) {
      const c = colores(edificio('prensa', 6, 3, 4, 101, receta ? { receta } : {}));
      expect(c.has(COLOR.aceituna) && !c.has(COLOR.sesamo)).toBe(true);
    }
    const c = colores(edificio('prensa', 6, 3, 4, 101, { receta: 'sesamo' }));
    expect(c.has(COLOR.sesamo) && !c.has(COLOR.aceituna)).toBe(true);
  });

  test('la bodega de la cerveza y la prensa del sésamo, en cualquier estilo y semilla, no salen de su huella más que un alero', () => {
    let peor = { fuera: 0, que: '' };
    for (const [tipo, ancho, alto, receta] of [['bodega', 6, 6, 'cebada'], ['prensa', 6, 3, 'sesamo'], ['prensa', 3, 6, 'sesamo']] as const) for (const estilo of [1, 2, 3, 4, 5]) for (let k = 0; k < 30; k++) {
      const e = edificio(tipo, ancho, alto, estilo, k * 7919 + 11, { receta });
      for (const q of montar(e).lista) { const fuera = salida(q, e); if (fuera > peor.fuera) peor = { fuera, que: `${tipo} ${ancho}×${alto} estilo ${estilo} semilla ${e.semilla}: ${q.forma}` }; }
    }
    expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
  });

  test('la receta del motor llega a la maqueta; sin elegir, nada', () => {
    const a = { id: 'as-1', nivel: 3, edificios: [{ id: 'b-1', tipo: 'bodega', estado: 'activo' as const, posicion: { x: 9, y: 9 }, receta: 'cebada' }, { id: 'b-2', tipo: 'bodega', estado: 'activo' as const, posicion: { x: 27, y: 9 } }], recintos: [] };
    const c = ciudadEnVista(a, { calles: [], caminos: [], huellas: { 'b-1': { x: 0, y: 0, ancho: 6, alto: 6 }, 'b-2': { x: 18, y: 0, ancho: 6, alto: 6 } }, murallas: [], radio: 40, celda: 3 }, { instante: 0 })!;
    expect(c.edificios.find((e) => e.id === 'b-1')!.receta).toBe('cebada');
    expect(c.edificios.find((e) => e.id === 'b-2')!.receta).toBeUndefined();
  });

  test('en la aldea, la cebada y el sésamo del motor hacen sus granjas cebadales y campos de sésamo; en el plano, con su nombre', () => {
    const j = JSON.parse(readFileSync(new URL('../src/ciudad3d/plantasDePueblo/aldea-2.json', import.meta.url), 'utf8')) as { id: string; tipoExtractor: string; planta: { id: string; tipo: string; posicion: { x: number; y: number }; ancho: number; alto: number }[]; trazado: { unidadesPorCelda: number; radioUl: number; calles: EscenaPueblo['calles']; caminos: EscenaPueblo['caminos'] } };
    const escena = (cultivo?: string): EscenaPueblo => ({
      puebloId: j.id, tipo: j.tipoExtractor, nivelMadre: 3, unidadesPorCelda: j.trazado.unidadesPorCelda, radio: j.trazado.radioUl, cultivo,
      edificios: j.planta.map((p) => ({ edificioId: p.id, tipo: p.tipo, posicion: { x: p.posicion.x / 1000, y: p.posicion.y / 1000 }, ancho: p.ancho, alto: p.alto })),
      calles: j.trazado.calles, caminos: j.trazado.caminos,
    });
    for (const [cultivo, nombre] of [['cebada', 'Cebadal'], ['sesamo', 'Campo de sésamo']] as const) {
      const c = puebloEnVista(escena(cultivo), { instante: 0 })!;
      expect(c.edificios.filter((e) => e.tipo === 'granja').every((e) => e.cultivo === cultivo)).toBe(true);
      expect(c.edificios.filter((e) => e.tipo !== 'granja').every((e) => e.cultivo === undefined)).toBe(true);
      expect(nombreDePiezaPueblo('granja', cultivo)).toBe(nombre);
      expect(svgPlanoPueblo(escena(cultivo))).toContain(`<title>${nombre}</title>`);
    }
    expect(nombreDePiezaPueblo('corral', 'cebada')).toBe('Corral');
    expect(nombreDePiezaPueblo('granja', 'trigo')).toBe('Granja');
  });
});

describe('la puerta de la muralla resalta (Víctor, 2026-11-08)', () => {
  // un anillo cuadrado con las puertas de la LAYOUT_VERSION 7 del motor: dos celdas de muro recto a cada lado (una de una celda al sur, una de
  // dos al norte), como la muestra del banco
  const recinto = (nivel: number) => {
    const h = 5, celdas: { col: number; row: number; clase: 'muro' | 'puerta' | 'torre' }[] = [];
    const clase = (col: number, row: number): 'muro' | 'puerta' | 'torre' =>
      (row === h && col === 0) || (row === -h && (col === 0 || col === -1)) ? 'puerta' : Math.abs(col) === h && Math.abs(row) === h ? 'torre' : 'muro';
    for (let c = -h; c <= h; c++) celdas.push({ col: c, row: -h, clase: clase(c, -h) });
    for (let r = -h + 1; r <= h; r++) celdas.push({ col: h, row: r, clase: clase(h, r) });
    for (let c = h - 1; c >= -h; c--) celdas.push({ col: c, row: h, clase: clase(c, h) });
    for (let r = h - 1; r > -h; r--) celdas.push({ col: -h, row: r, clase: clase(-h, r) });
    const a = { id: 'm', nivel: 3, edificios: [], recintos: [{ id: 'r', nivel, celdas, avance: celdas.length }] };
    return ciudadEnVista(a, { calles: [], caminos: [], huellas: {}, murallas: [], radio: 21, celda: 3 }, { instante: 0 })!.recintos[0]!;
  };

  for (const nivel of [1, 2, 3]) {
    test(`nivel ${nivel}: pendones rojos en las torres de la puerta, fuego a los lados del paso y las hojas entreabiertas`, () => {
      const r = recinto(nivel), p = new Piezas();
      montarMurallas(p, [r]);
      const de = (color: number) => p.lista.filter((q) => q.color === color);
      // dos puertas, dos torres cada una, un pendón por torre
      expect(de(COLOR.rojo).length).toBeGreaterThanOrEqual(4);
      expect(de(COLOR.fuego).length).toBeGreaterThanOrEqual(4);
      if (nivel >= 2) expect(de(COLOR.bronce).length).toBeGreaterThan(0);
      if (nivel === 1) expect(de(COLOR.cuerno).length).toBeGreaterThan(0);
      if (nivel === 3) expect(de(COLOR.rocaClara).length).toBe(3);
      // nada de una puerta ni de sus torres sale de sus celdas (las del paso y las dos de los lados) más que un alero (el foso, que corre de
      // celda en celda, aparte)
      const N = r.celdas.length;
      let peor = { fuera: 0, que: '' };
      r.celdas.forEach((c, i) => {
        if (c.clase !== 'puerta' || r.celdas[(i - 1 + N) % N]!.clase === 'puerta') return;
        const grupo = [(i - 1 + N) % N];
        for (let j = i; r.celdas[j % N]!.clase === 'puerta'; j++) grupo.push(j % N);
        grupo.push((grupo[grupo.length - 1]! + 1) % N);
        const xs = grupo.map((k) => r.celdas[k]!.x), ys = grupo.map((k) => r.celdas[k]!.y);
        const caja = { x: Math.min(...xs) - 1.5, y: Math.min(...ys) - 1.5, ancho: Math.max(...xs) - Math.min(...xs) + 3, alto: Math.max(...ys) - Math.min(...ys) + 3 };
        const ids = new Set(grupo.map((k) => idDeCeldaDeMuro(r.id, k)));
        for (const q of p.lista) if (ids.has(q.de!) && q.color !== COLOR.foso) { const fuera = salida(q, caja); if (fuera > peor.fuera) peor = { fuera, que: `puerta de (${c.x}, ${c.y}): ${q.forma} ${q.color.toString(16)}` }; }
      });
      expect(peor.fuera, peor.que).toBeLessThanOrEqual(ALERO);
    });
  }
});

const ALERO = 0.2;

/** Cuánto asoma una pieza fuera del rectángulo `e` (negativo: dentro), con su forma de verdad (girada, inclinada y escalada como en la malla). */
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), S = new THREE.Vector3(), P = new THREE.Vector3();
function salida(q: Pieza, e: { x: number; y: number; ancho: number; alto: number }): number {
  // todas las formas caben en la caja de lado 1 con la base en y = 0 (`piezas.ts`)
  M.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.inclina ?? 0, -q.giro, 0)), S.set(q.ancho, q.alto, q.fondo));
  let peor = -Infinity;
  for (const cx of [-0.5, 0.5]) for (const cy of [0, 1]) for (const cz of [-0.5, 0.5]) {
    P.set(cx, cy, cz).applyMatrix4(M);
    peor = Math.max(peor, e.x - P.x, P.x - (e.x + e.ancho), e.y - P.z, P.z - (e.y + e.alto));
  }
  return peor;
}

/** Si el punto (x, y, z) de la escena cae dentro de la caja que envuelve la pieza (girada, inclinada y escalada como en la malla). */
function contiene(q: Pieza, x: number, y: number, z: number): boolean {
  M.compose(V.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.inclina ?? 0, -q.giro, 0)), S.set(q.ancho, q.alto, q.fondo)).invert();
  P.set(x, y, z).applyMatrix4(M);
  return Math.abs(P.x) <= 0.5 && P.y >= 0 && P.y <= 1 && Math.abs(P.z) <= 0.5;
}
