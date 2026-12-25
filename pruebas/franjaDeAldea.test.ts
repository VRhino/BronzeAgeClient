// La siguiente aldea va en la tierra que la ciudad ganó con el nivel cuyo cupo de pueblos llega a ella: las dos primeras en la del nivel 1, la tercera en la que añadió el nivel 2…
import { beforeAll, describe, expect, it, vi } from 'vitest';
import datos from './plaza/datos.json';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { MapaGenerado } from '../src/terreno';
import type { Asentamiento } from '../src/tiposDominio';

vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' });
vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => datos })));

const { bloqueDeDatos } = await import('../src/apiCliente');
const { siguienteAldea, zonaDeAldeaNueva, ocupadosParaAldea } = await import('../src/ui/pueblos');
const { sitioDeAldea } = await import('../src/mundo/fertilidad');

beforeAll(() => new Promise<void>((listo) => { if (bloqueDeDatos('PUEBLOS_EXTRACTORES', listo)) listo(); }));

const cuadro = (r: number) => [[{ x: 100 - r, y: 100 - r }, { x: 100 + r, y: 100 - r }, { x: 100 + r, y: 100 + r }, { x: 100 - r, y: 100 + r }]];
const plaza = { id: 'as-1', faccionId: 'f-1', nivel: 3, posicion: { x: 100, y: 100 }, zonaReal: cuadro(80), basePorNivel: [cuadro(30), cuadro(50), cuadro(70)] } as unknown as Asentamiento;
const con = (aldeas: number, obras: { tipo: string; propia: boolean }[] = []) => ({
  faccionId: 'f-1', asentamientos: [plaza], asentamientosAvistados: [], asentamientosConocidos: [], avanzadas: [],
  pueblos: Array.from({ length: aldeas }, (_, i) => ({ id: `pueblo-${i}`, propio: true, madreId: 'as-1', tipo: 'aldeaAgricola', posicion: { x: 0, y: 0 } })),
  obrasDeMapa: obras.map((o, i) => ({ id: `obra-${i}`, madreId: 'as-1', posicion: { x: 0, y: 0 }, ...o })),
}) as unknown as ProyeccionJugador;

describe('la franja de la siguiente aldea', () => {
  it('las dos primeras, en la del nivel 1; la tercera, en la del 2, contando las que se están levantando', () => {
    expect(siguienteAldea(con(1), plaza)).toEqual({ numero: 2, nivel: 1 });
    expect(siguienteAldea(con(1, [{ tipo: 'aldea', propia: true }]), plaza)).toEqual({ numero: 3, nivel: 2 });
    expect(siguienteAldea(con(3, [{ tipo: 'pueblo', propia: true }, { tipo: 'avanzada', propia: true }]), plaza)).toEqual({ numero: 4, nivel: 3 });
  });

  it('dentro de la zona, dice de qué nivel es la tierra que no le toca (0: la que no dio ningún nivel)', () => {
    const lleno = (v: number) => ({ columnas: 200, filas: 200, celda: 1, datos: new Uint8Array(40000).fill(v) }), mapa = { rasters: { terreno: lleno(3), fertilidad: lleno(200) } } as unknown as MapaGenerado, p = con(2);
    const en = (x: number) => sitioDeAldea(mapa, zonaDeAldeaNueva(p, plaza), ocupadosParaAldea(p), 0.3, 'trigo', { x, y: 100 })!.motivo;
    expect(en(140)).toBeNull();
    expect([en(125), en(160), en(175), en(190)]).toEqual([{ tipo: 'franja', nivel: 1 }, { tipo: 'franja', nivel: 3 }, { tipo: 'franja', nivel: 0 }, { tipo: 'fuera' }]);
  });

  it('las obras de avanzada no estorban a una aldea; unas ruinas sin ciudad, a 4', () => {
    const p = { ...con(0, [{ tipo: 'avanzada', propia: true }, { tipo: 'aldea', propia: false }]), avanzadas: [{ id: 'av', madreId: 'as-7', etapa: 1, posicion: { x: 9, y: 9 }, enRuinas: true, propia: false }] } as unknown as ProyeccionJugador;
    expect(ocupadosParaAldea(p).map((o) => [o.tipo, o.radio])).toEqual([['plaza', 15], ['pueblo', 7.5], ['ruinas', 4]]);
  });
});
