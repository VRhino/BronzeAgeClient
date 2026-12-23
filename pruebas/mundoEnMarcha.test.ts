import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { caravanaEnElMapa } from '../src/mundo/caravanas';
import { algoSeMueve } from '../src/mundo3d/estado';
import { RutaEnSuelo } from '../src/mundo3d/lineas';
import { moverAlInstante, TIPO_CARAVANA } from '../src/motor/proyeccion';
import { TipoCaravana } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import type { Almacen } from '../src/contrato/almacen';
import type { ProyeccionJugador } from '../src/apiCliente';

// `apiCliente` lee `location` al cargar
vi.hoisted(() => { (globalThis as Record<string, unknown>).location = { protocol: 'http:', host: 'x' }; });

// Lo que se mueve en el mundo 3D (Víctor, 2026-11-03): que las columnas ajenas anden en cada fotograma, que las rutas no se vuelvan a muestrear
// cada vez que algo avanza y que el carro de acarreo no se vea mientras carga dentro de su pueblo.

const proyeccion = (p: Partial<ProyeccionJugador>): ProyeccionJugador => ({ ejercitos: [], caravanas: [], ejercitosAvistados: [], caravanasAvistadas: [], ...p }) as ProyeccionJugador;

describe('algoSeMueve', () => {
  it('nada quieto', () => {
    expect(algoSeMueve(proyeccion({ ejercitos: [{ estado: 'estacionado', ruta: [] }] as never }))).toBe(false);
  });
  it('tu columna o una caravana propia con ruta', () => {
    expect(algoSeMueve(proyeccion({ ejercitos: [{ estado: 'marchando', ruta: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }] as never }))).toBe(true);
    expect(algoSeMueve(proyeccion({ caravanas: [{ ruta: [{ x: 0, y: 0 }, { x: 1, y: 0 }] }] as never }))).toBe(true);
  });
  it('una columna o una caravana ajena que va por su plan, con la tuya parada', () => {
    expect(algoSeMueve(proyeccion({ ejercitosAvistados: [{ id: 'e', enMarcha: true }] as never }))).toBe(true);
    expect(algoSeMueve(proyeccion({ caravanasAvistadas: [{ id: 'c', enMarcha: true }] as never }))).toBe(true);
    expect(algoSeMueve(proyeccion({ ejercitosAvistados: [{ id: 'e' }], caravanasAvistadas: [{ id: 'c' }] } as never))).toBe(false);
  });
});

describe('moverAlInstante', () => {
  // un plan de (0,0) a (10,0) entre los instantes 0 y 10.000 (ms del contrato, milésimas de u)
  const plan = { vertices: [{ enMs: 0n, p: { x: 0n, y: 0n } }, { enMs: 10_000n, p: { x: 10_000n, y: 0n } }] };
  const almacen = (ids: string[]) => ({ ambitos: new Map([['VISTA:1', { entidades: new Map(ids.map((id) => [id, { case: 'ejercito', value: { id, plan } }])) }]]) }) as unknown as Almacen;
  it('recoloca lo que anda, propio y ajeno, y deja lo demás como estaba', () => {
    const quieta = { id: 'q', posicionActual: { x: 3, y: 3 } };
    const p = proyeccion({
      ejercitos: [{ id: 'mia', posicionActual: { x: 0, y: 0 }, ruta: [{ x: 0, y: 0 }, { x: 10, y: 0 }], estado: 'marchando' }] as never,
      ejercitosAvistados: [{ id: 'aj', posicionActual: { x: 0, y: 0 }, enMarcha: true }, quieta] as never,
    });
    const m = moverAlInstante(p, almacen(['mia', 'aj', 'q']), 5_000);
    expect(m.ejercitos[0]!.posicionActual).toEqual({ x: 5, y: 0 });
    expect(m.ejercitos[0]!.ruta).toEqual([{ x: 5, y: 0 }, { x: 10, y: 0 }]);
    expect(m.ejercitosAvistados[0]).toMatchObject({ posicionActual: { x: 5, y: 0 }, enMarcha: true });
    expect(m.ejercitosAvistados[1]).toBe(quieta);
    // al llegar se para
    const fin = moverAlInstante(p, almacen(['mia', 'aj']), 20_000);
    expect(fin.ejercitos[0]).toMatchObject({ posicionActual: { x: 10, y: 0 }, ruta: [], estado: 'estacionado' });
    expect(fin.ejercitosAvistados[0]!.enMarcha).toBeUndefined();
  });
});

describe('caravanaEnElMapa', () => {
  it('solo de camino o aparcada en el campo', () => {
    for (const estado of ['en_transito', 'retornando', 'aparcada'] as const) expect(caravanaEnElMapa({ estado, tipo: 'acarreo' }), estado).toBe(true);
    for (const estado of ['disponible', 'preparando', 'esperando', 'adjunta'] as const) expect(caravanaEnElMapa({ estado, tipo: 'acarreo' }), estado).toBe(false);
  });
  it('sin estado, sí, salvo la de fundación', () => {
    expect(caravanaEnElMapa({ tipo: 'comercial' })).toBe(true);
    expect(caravanaEnElMapa({ tipo: 'construccion' })).toBe(false);
  });
});

describe('RutaEnSuelo', () => {
  const suelo = (): number => 0;
  const muestras = (r: RutaEnSuelo) => {
    const [linea, cabeza] = r.grupo.children as THREE.Line[];
    const g = linea!.geometry, pos = g.getAttribute('position');
    return { linea: linea!, cabeza: cabeza!, total: pos?.count ?? 0, desde: g.drawRange.start, cuantos: g.drawRange.count, primera: pos ? { x: pos.getX(g.drawRange.start), y: pos.getZ(g.drawRange.start) } : null };
  };
  it('se muestrea una vez y se acorta por delante según anda la cabeza', () => {
    const r = new RutaEnSuelo(new THREE.LineBasicMaterial(), suelo);
    const vertices = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 4 }];
    r.fijar([{ x: 0, y: 0 }, ...vertices.slice(1)]);
    const a = muestras(r), geometria = a.linea.geometry;
    expect(a.total).toBe(1 + 8 + 8); // lo que queda (sin la cabeza), cada 0,5 u
    expect(a.primera).toEqual({ x: 4, y: 0 });
    // la cabeza avanza por el primer tramo: no se vuelve a muestrear
    r.fijar([{ x: 2.3, y: 0 }, ...vertices.slice(1)]);
    expect(muestras(r).linea.geometry).toBe(geometria);
    // pasa el segundo vértice: la misma geometría, dibujada desde el tercero
    r.fijar([{ x: 5, y: 0 }, ...vertices.slice(2)]);
    const b = muestras(r);
    expect(b.linea.geometry).toBe(geometria);
    expect(b.primera).toEqual({ x: 8, y: 0 });
    expect(b.desde + b.cuantos).toBe(b.total);
    // el tramo de la cabeza va de ella al siguiente vértice
    const c = b.cabeza.geometry.getAttribute('position');
    expect([c.getX(0), c.getX(c.count - 1)]).toEqual([5, 8]);
  });
  it('otra ruta se vuelve a muestrear', () => {
    const r = new RutaEnSuelo(new THREE.LineBasicMaterial(), suelo);
    r.fijar([{ x: 0, y: 0 }, { x: 4, y: 0 }]);
    const g = muestras(r).linea.geometry;
    r.fijar([{ x: 0, y: 0 }, { x: 0, y: 4 }]);
    expect(muestras(r).linea.geometry).not.toBe(g);
    expect(muestras(r).primera).toEqual({ x: 0, y: 4 });
  });
});

describe('TIPO_CARAVANA', () => {
  it('el carro de acarreo del contrato no es una caravana comercial (playtest del 2026-12-07)', () => {
    expect(TIPO_CARAVANA[TipoCaravana.CARAVANA_DE_ACARREO]).toBe('acarreo');
    expect(TIPO_CARAVANA[TipoCaravana.CARAVANA_COMERCIAL]).toBe('comercial');
    expect(TIPO_CARAVANA[TipoCaravana.CARAVANA_DE_FUNDACION]).toBe('construccion');
  });
});
