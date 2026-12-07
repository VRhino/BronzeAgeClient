// Lo que rinde un pueblo por minuto y los materiales de una obra ya arrancada (cliente 0.238.0, motor 57940ef1, Víctor 2026-12-02).
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Asentamiento, ObraDeMapa, PuebloDeMapa } from '../src/tiposDominio';
import type { ContextoPlaza } from '../src/ui/ganchos';
import { PuebloSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { ExistenciaSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { puebloDeContrato } = await import('../src/motor/proyeccion');
const { SUBPESTANA_PUEBLOS, htmlCuerpoPueblo } = await import('../src/ui/pueblos');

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

  test('en su tarjeta de Territorio, y la obra arrancada enseña sus materiales', () => {
    const a = { id: 'as-1', faccionId: 'f-1', nivel: 3, nivelActual: 3, posicion: { x: 50, y: 50 }, cargos: { gobernadorId: 'h' }, almacen: {}, edificios: [] } as unknown as Asentamiento;
    const obra = { id: 'obra-1', tipo: 'aldea', madreId: 'as-1', propia: true, posicion: { x: 45, y: 50 }, requerido: { madera: 100 }, entregado: { madera: 100 }, terminaEn: 60_000 } as unknown as ObraDeMapa;
    const proyeccion = { heroeId: 'h', faccionId: 'f-1', instante: 0, facciones: [], asentamientos: [a], asentamientosAvistados: [], asentamientosConocidos: [], pueblos: [lleno], obrasDeMapa: [obra], avanzadas: [], caravanas: [] } as unknown as ProyeccionJugador;
    const c = { proyeccion, asentamiento: a, cargo: 'gobernador', resideAqui: true, escapar: esc, refrescar: () => {} } as unknown as ContextoPlaza;
    const abrir = (id: string): string => {
      SUBPESTANA_PUEBLOS.html(c);
      let clic: (() => void) | undefined;
      const boton = { dataset: { puebloAbrir: id }, getAttribute: () => 'false', addEventListener: (_: string, f: () => void) => { clic = f; } };
      SUBPESTANA_PUEBLOS.cablear!({ ...c, cuerpo: { querySelectorAll: (s: string) => (s === '[data-pueblo-abrir]' ? [boton] : []), querySelector: () => null } } as unknown as ContextoPlaza);
      clic!();
      return SUBPESTANA_PUEBLOS.html(c);
    };
    expect(abrir('pueblo-1')).toMatch(/pueblo-produce[^>]*><strong>⚒ Produce<\/strong>.*Cobre.*<b>10<\/b> de 10\/min/);
    const deObra = abrir('obra-1');
    expect(deObra).toContain('Levantándose');
    expect(deObra).toMatch(/pacto-linea entregada[^>]*title="Madera: entregado 100 de 100"/);
  });
});
