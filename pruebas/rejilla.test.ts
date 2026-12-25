// La rejilla del trazado (`src/ui/rejilla.ts`): cuántos edificios quedan fuera de la muralla y si la ciudad puede tener puente, como lo cuenta el motor.
import { readFileSync, readdirSync } from 'node:fs';
import { fromBinary } from '@bufbuild/protobuf';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import type { Asentamiento, RectanguloLocal, Recinto, TrazadoAsentamiento } from '../src/tiposDominio';
import { admitePuente, edificiosFuera } from '../src/ui/rejilla';

const CATALOGO = { puente: { costo: { madera: 1200, piedra: 800 }, tiempoConstruccionMinutos: 360, requisitoNivelAsentamientoConstruccion: 3 } };
vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ documentos: { Asentamientos: { EDIFICIO_CATALOGO: CATALOGO, EDIFICIOS_UNICOS: ['puente'], TRAZADO: { largoMaximoDePuente: 9 } } } }) })));
const { bloqueDeDatos } = await import('../src/apiCliente');
const { estadoCliente } = await import('../src/ui/estadoCliente');
const { construibles } = await import('../src/ui/panelObras');
beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('EDIFICIO_CATALOGO', listo)) listo(); });
});

const CIUDADES = new URL('./ciudad3d/ciudades/', import.meta.url);
/** Un rectángulo de celdas, en unidades del trazado. */
const celdas = (col: number, row: number, ancho: number, alto: number): RectanguloLocal => ({ x: col * 3, y: row * 3, ancho: ancho * 3, alto: alto * 3 });

describe('los edificios que quedan fuera de la muralla', () => {
  test('en las nueve ciudades del motor, con su río, su mar y su puente, ninguno', () => {
    const nuevas = readdirSync(CIUDADES).filter((f) => f.startsWith('nueva-'));
    expect(nuevas).toHaveLength(9);
    for (const f of nuevas) {
      const { asentamiento: a, trazado: t } = plazaDeContrato(fromBinary(AsentamientoSchema, readFileSync(new URL(f, CIUDADES))), 0);
      expect(edificiosFuera(a, t!, a.recintos![0]!), f).toBe(0);
    }
  });

  test('cuenta los que pisan fuera, y no la granja ni el corral', () => {
    const muro = Array.from({ length: 100 }, (_, i) => ({ col: (i % 10) - 5, row: Math.floor(i / 10) - 5 })).filter(({ col, row }) => [-5, 4].includes(col) || [-5, 4].includes(row));
    const huellas = { cu: celdas(-2, -2, 4, 4), dentro: celdas(3, 0, 1, 1), aMedias: celdas(4, 1, 2, 1), fuera: celdas(8, 0, 1, 1), granja: celdas(12, 0, 2, 2), corral: celdas(15, 0, 2, 2) };
    const tipos: Record<string, string> = { cu: 'centroUrbano', granja: 'granja', corral: 'corral' };
    const a = { edificios: Object.keys(huellas).map((id) => ({ id, tipo: tipos[id] ?? 'vivienda' })) } as unknown as Asentamiento;
    const t: TrazadoAsentamiento = { calles: [], caminos: [], huellas, murallas: [], celda: 3 };
    expect(edificiosFuera(a, t, { id: 'r', nivel: 1, celdas: muro.map((c) => ({ ...c, clase: 'muro' })), avance: muro.length } as Recinto)).toBe(2);
  });
});

describe('el puente', () => {
  /** Una ciudad de `radio` celdas con la calle mayor hacia el este y un río de norte a sur a 20 celdas, de `ancho`. */
  const junto = (ancho: number, x: Partial<TrazadoAsentamiento> = {}): TrazadoAsentamiento =>
    ({ calles: [], caminos: [celdas(-30, -4, 50, 2)], huellas: {}, agua: [celdas(20, -96, ancho, 192)], murallas: [], radio: 90, celda: 3, ...x });

  test('cabe si la calle mayor llega al río y la otra orilla queda a nueve celdas o menos', () => {
    expect(admitePuente(junto(9), 9)).toBe(true);
    expect(admitePuente(junto(10), 9)).toBe(false);
    expect(admitePuente(junto(9, { radio: 45 }), 9)).toBe(false);
    expect(admitePuente(junto(5, { caminos: [celdas(-30, -4, 45, 2)] }), 9)).toBe(false);
  });

  test('no cabe en seco, sobre el mar, en un entrante sin otra orilla ni desde una calle que solo va por la ribera', () => {
    expect(admitePuente(junto(5, { agua: [] }), 9)).toBe(false);
    expect(admitePuente(junto(76), 9)).toBe(false);
    expect(admitePuente(junto(5, { agua: [celdas(20, -96, 5, 120)] }), 9)).toBe(false);
    expect(admitePuente(junto(5, { caminos: [celdas(18, -40, 2, 80)] }), 9)).toBe(false);
  });

  test('«Construir» solo lo ofrece donde cabe, desde el nivel 3 y si no lo hay ya', () => {
    const ofrece = (t: TrazadoAsentamiento | undefined, x: Partial<Asentamiento> = {}): boolean => {
      const a = { id: 'as-1', nivel: 3, nivelActual: 3, almacen: {}, edificios: [], ...x } as unknown as Asentamiento;
      estadoCliente.proyeccionUltima = { faccionId: 'f', facciones: [], trazadoPorAsentamiento: t ? { 'as-1': t } : {} } as never;
      return construibles(a, 'gobernador').some((c) => c.tipo === 'puente');
    };
    expect(ofrece(junto(5))).toBe(true);
    expect(ofrece(junto(5), { nivel: 2, nivelActual: 2 })).toBe(false);
    expect(ofrece(junto(5), { edificios: [{ id: 'p', tipo: 'puente', estado: 'en_cola' }] as never })).toBe(false);
    expect(ofrece(junto(12))).toBe(false);
    expect(ofrece(undefined)).toBe(false);
  });
});
