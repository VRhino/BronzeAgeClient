// El equilibrio del arranque en el cliente (0.269.10, motor cae7afa): lo que llega de la plaza (fiesta, empuje, Tesoro, cesta, ritmo del mantenimiento) en
// sus unidades, las fiestas de «El Orden», los efectos y el mantenimiento de la barra, y la población del nivel 2 contada como el motor.
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { Asentamiento, OrdenPublico } from '../src/tiposDominio';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { EPOCA_CONTRATO, plazaDeContrato } = await import('../src/motor/proyeccion');
const { htmlFiestas } = await import('../src/ui/panelOrden');
const { efectosDePlaza, htmlEfectosIconos, htmlBarraPlaza } = await import('../src/ui/hudPlaza');
const { recetaActiva } = await import('../src/ui/recetasUnicas');

beforeAll(async () => { await new Promise<void>((listo) => { if (bloqueDeDatos('ORDEN_PUBLICO', listo)) listo(); }); });

const e = (s: string): string => s;
const HORA = 3_600_000;
const orden: OrdenPublico = { efectivo: 10, hacia: 10, sinTopeDeComida: 10, sinIncidentes: 10, estado: 'normalidad', factores: [], guarnicion: 0, guarnicionRequerida: 0, factorProduccion: 1, factorDemografico: 1 };
const plaza = (x: Partial<Asentamiento> = {}): Asentamiento => ({
  id: 'as-1', nombre: 'Micenas', faccionId: 'f-1', nivel: 1, nivelActual: 1, edificios: [], posicion: { x: 0, y: 0 }, ordenPublico: orden,
  poblacion: { pesants: 100.9, artesanos: 0, nobleza: 0 }, almacen: { oro: { cantidad: 25 }, carne: { cantidad: 5 }, pan: { cantidad: 5 } }, ...x,
}) as unknown as Asentamiento;

describe('lo que llega de la plaza', () => {
  test('la fiesta acaba en un instante del contrato (desde 2026-01-01), como el empuje; el ritmo del mantenimiento, en unidades', () => {
    const { asentamiento: a } = plazaDeContrato(create(AsentamientoSchema, {
      id: 'as-1', fiesta: { id: 'banquete', hastaMs: BigInt(2 * HORA) }, empujeHastaMs: BigInt(3 * HORA), oroProtegido: 20_000_000n,
      medidorMantenimiento: { valorEnT0: 64_000n, porMinuto: -400n, t0Ms: 0n, minimo: 0n, maximo: 100_000n },
    }), 0);
    expect(a.fiesta).toEqual({ id: 'banquete', hastaMs: EPOCA_CONTRATO + 2 * HORA });
    expect(a.empujeHastaMs).toBe(EPOCA_CONTRATO + 3 * HORA);
    expect(a.oroProtegido).toBe(20_000);
    expect(a.mantenimientoPorMinuto).toBe(-0.4);
  });
});

describe('las fiestas', () => {
  const fiestas = (x: Partial<Asentamiento> = {}): string => htmlFiestas(contextoDe({ cargos: { gobernadorId: 'h' }, ...plaza(x) })).html;

  test('el coste va por habitantes enteros y sin redondear: 100 habitantes, 25 de oro, y con 25 se puede', () => {
    expect(fiestas()).toMatch(/data-celebrar="banquete">Celebrar/);
    expect(fiestas()).not.toContain('Falta');
    expect(fiestas({ almacen: { oro: { cantidad: 24 }, carne: { cantidad: 5 }, pan: { cantidad: 5 } } } as Partial<Asentamiento>)).toMatch(/Falta oro.*data-celebrar="banquete" disabled/s);
  });

  test('sin cargo no sale el botón; en curso dice cuánto le queda, y acabada ya no', () => {
    const otro = htmlFiestas(contextoDe({ ...plaza(), cargos: { gobernadorId: 'otro' } })).html;
    expect(otro).not.toContain('data-celebrar');
    expect(otro).toContain('Las celebran el Gobernador y el Tesorero.');
    const curso = fiestas({ fiesta: { id: 'banquete', hastaMs: Date.now() + 2 * HORA } });
    expect(texto(curso)).toMatch(/Banquete en la plaza .*2 h/);
    expect(curso).not.toContain('data-celebrar');
    expect(fiestas({ fiesta: { id: 'banquete', hastaMs: Date.now() - HORA } })).toContain('data-celebrar="banquete"');
  });
});

describe('la barra de la plaza', () => {
  test('los efectos: el empuje con su tasa del motor, la fiesta mientras dura', () => {
    const ef = efectosDePlaza(plaza({ empujeHastaMs: Date.now() + HORA, fiesta: { id: 'festival', hastaMs: Date.now() + HORA } }));
    expect(ef.map((x) => x.nombre)).toEqual(['Empuje de la fundación', 'Festival']);
    expect(ef[0]!.detalle[0]).toBe('Los campesinos crecen ×2,5.');
    expect(efectosDePlaza(plaza({ fiesta: { id: 'festival', hastaMs: Date.now() - 1 } }))).toEqual([]);
  });

  test('el mantenimiento: bien, perdiendo si baja y mal en ruina', () => {
    const pieza = (x: Partial<Asentamiento>): string => htmlBarraPlaza(plaza(x), e).match(/data-nombre="Mantenimiento" data-detalle="([^:]+):/)?.[1] ?? '';
    expect(pieza({ medidorMantenimiento: 96, mantenimientoPorMinuto: 0.2 })).toBe('Al día');
    expect(pieza({ medidorMantenimiento: 64, mantenimientoPorMinuto: -0.4 })).toBe('Perdiendo');
    expect(pieza({ medidorMantenimiento: 20, mantenimientoPorMinuto: -0.4 })).toBe('En ruina');
  });

  test('los efectos no van en la barra (van en el blasón)', () => {
    const a = plaza({ empujeHastaMs: Date.now() + HORA, medidorMantenimiento: 96 });
    expect(htmlBarraPlaza(a, e)).not.toContain('pz-efecto');
    expect(htmlEfectosIconos(a, e)).toContain('Empuje de la fundación');
  });
});

describe('los talleres de una receta', () => {
  test('sin elegir, trabaja la primera receta del nivel 1 aunque el taller sea de nivel 2 (como el motor)', () => {
    const armeria = (nivelInterno: number, receta?: string) => ({ id: 'a', tipo: 'armeria', estado: 'activo', nivelInterno, receta }) as unknown as Asentamiento['edificios'][number];
    expect(recetaActiva(armeria(2))).toBe('armaMadera');
    expect(recetaActiva(armeria(2, 'armaCobre'))).toBe('armaCobre');
  });
});
