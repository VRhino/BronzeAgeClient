// Lo que rinde un pueblo por minuto y los materiales de una obra ya arrancada (cliente 0.238.0, motor 57940ef1, Víctor 2026-12-02).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { contextoDe, texto } from './plaza/contexto';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { ObraDeMapa, PuebloDeMapa } from '../src/tiposDominio';
import { PuebloSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { ExistenciaSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { puebloDeContrato } = await import('../src/motor/proyeccion');
const { htmlCuerpoPueblo } = await import('../src/ui/pueblos');
const { fichaDeObra, fichaDePueblo } = await import('../src/ui/fichaTerritorio');

beforeAll(async () => {
  await new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); });
});

const esc = (s: string): string => s;

describe('lo que rinde un pueblo por minuto', () => {
  test('llega de produccion_por_minuto: la aldea recurso a recurso y el extractor en su almacén local', () => {
    const ganadera = puebloDeContrato(create(PuebloSchema, {
      id: 'pueblo-1', tipoExtractor: 'aldeaAgricola', cultivo: 'ganado',
      almacenPorRecurso: { leche: create(ExistenciaSchema, { produccionPorMinuto: 4000n }), carne: create(ExistenciaSchema, { produccionPorMinuto: 12000n }), piel: create(ExistenciaSchema, {}) },
    }), true, 0);
    expect(ganadera.produccion).toEqual({ leche: 4, carne: 12 });
    const mina = puebloDeContrato(create(PuebloSchema, { id: 'pueblo-2', tipoExtractor: 'minaCobre', almacenLocal: create(ExistenciaSchema, { produccionPorMinuto: 10000n }) }), true, 0);
    expect(mina.produccion).toEqual({ cobre: 10 });
    expect(puebloDeContrato(create(PuebloSchema, { id: 'pueblo-3', tipoExtractor: 'cantera' }), true, 0).produccion).toBeUndefined();
  });

  const lleno: PuebloDeMapa = { id: 'pueblo-1', tipo: 'minaCobre', madreId: 'as-1', propio: true, posicion: { x: 55, y: 50 }, almacen: { cobre: 1000 }, capacidad: 1000, nivelAldea: 1, produccion: { cobre: 10 } } as PuebloDeMapa;

  test('en el resumen de dentro, con el aviso del almacén lleno', () => {
    const p = { heroeId: 'h', faccionId: 'f-1', facciones: [], asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], pueblos: [lleno], obrasDeMapa: [], caravanas: [], ejercitos: [] } as unknown as ProyeccionJugador;
    const html = htmlCuerpoPueblo(p, lleno, 'resumen', esc);
    expect(html).toContain('Produce');
    expect(html).toMatch(/Cobre 10\/min\. Con el almacén lleno no entra nada/);
  });

  test('en su ficha de Territorio, y la obra arrancada enseña sus materiales', () => {
    const obra = { id: 'obra-1', tipo: 'aldea', madreId: 'as-1', propia: true, posicion: { x: 45, y: 50 }, requerido: { madera: 100 }, entregado: { madera: 100 }, terminaEn: 60_000 } as unknown as ObraDeMapa;
    const c = contextoDe({ posicion: { x: 50, y: 50 } }, { pueblos: [lleno], obrasDeMapa: [obra] });
    expect(texto(fichaDePueblo(c, lleno))).toMatch(/10 por minuto 1\.?000 de 1\.?000 Lleno: no entra más/);
    expect(texto(fichaDeObra(c, obra))).toMatch(/100 de 100 Ya tiene todo: se está levantando\./);
  });
});
