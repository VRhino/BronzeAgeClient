import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/apiCliente', () => ({ bloqueDeDatos: () => null, distanciasDeFundar: () => ({ plazas: 20, campamentos: 20 }) }));
import type { ProyeccionJugador } from '../src/apiCliente';
import type { MapaGenerado } from '../src/terreno';
import { calleAlFundar, dondeSeFunda, sitioDeFundacion } from '../src/ui/sitioDeFundacion';

// un mapa de 200×200 sin rasters (sin agua, llano, sin bosque), con un campamento en (100, 100) y un río por y = 40
const mapa = { config: { ancho: 200, alto: 200 }, campamentos: [{ id: 'camp-0', posicion: { x: 100, y: 100 }, origen: 0 }], rios: [{ id: 'r', puntos: [{ x: 0, y: 40 }, { x: 200, y: 40 }], navegable: false, terminaEnLago: false }], nodos: [], bosques: [] } as unknown as MapaGenerado;
const proy = (extra: object = {}) => ({ asentamientos: [], asentamientosAvistados: [], asentamientosConocidos: [], campamentosMercenarios: [], zonasFusionadas: [], ...extra }) as unknown as ProyeccionJugador;

describe('Fundar sin adivinar', () => {
  it('a menos de 20 del campamento no; a 20 justos, sí (como el motor)', () => {
    expect(sitioDeFundacion(proy(), mapa, { x: 115, y: 100 }).motivo).toContain('aléjate 5 más');
    expect(sitioDeFundacion(proy(), mapa, { x: 120, y: 100 }).motivo).toBeNull();
  });

  it('el círculo del campamento cercano sale para pintarlo; uno lejano, no', () => {
    expect(sitioDeFundacion(proy(), mapa, { x: 130, y: 100 }).prohibidos).toEqual([{ centro: { x: 100, y: 100 }, radio: 20, de: 'campamento' }]);
    expect(sitioDeFundacion(proy(), { ...mapa, config: { ancho: 1000, alto: 1000 } } as MapaGenerado, { x: 600, y: 600 }).prohibidos).toEqual([]);
  });

  it('pegado al río (medio cauce y 1,35) no, y a 2,1 ya sí; fuera del mapa tampoco', () => {
    expect(sitioDeFundacion(proy(), mapa, { x: 150, y: 42 }).motivo).toContain('río');
    expect(sitioDeFundacion(proy(), mapa, { x: 150, y: 42.1 }).motivo).toBeNull();
    expect(sitioDeFundacion(proy(), mapa, { x: -1, y: 150 }).motivo).toBe('Fuera del mapa.');
  });

  it('cerca de una plaza conocida o dentro del territorio de otra, no', () => {
    const conPlaza = proy({ asentamientosConocidos: [{ nombre: 'Hattusa', posicion: { x: 160, y: 160 } }] });
    expect(sitioDeFundacion(conPlaza, mapa, { x: 150, y: 160 }).motivo).toContain('Muy cerca de Hattusa');
    const conZona = proy({ zonasFusionadas: [{ faccionId: 'f-2', contornos: [[{ x: 140, y: 140 }, { x: 190, y: 140 }, { x: 190, y: 190 }, { x: 140, y: 190 }]] }] });
    expect(sitioDeFundacion(conZona, mapa, { x: 170, y: 170 }).motivo).toContain('territorio');
    const recordada = proy({ asentamientosConocidos: [{ asentamientoId: 'as-2', faccionId: 'f-2', posicion: { x: 400, y: 400 }, zona: [[{ x: 140, y: 140 }, { x: 190, y: 140 }, { x: 190, y: 190 }, { x: 140, y: 190 }]] }] });
    expect(sitioDeFundacion(recordada, mapa, { x: 170, y: 170 }).motivo).toContain('territorio');
  });

  it('a menos de 19 de lo que construye otra Facción no, y a menos de 4 de unas ruinas sin dueño tampoco; lo nuestro no estorba', () => {
    const av = (cambios: object) => proy({ avanzadas: [{ id: 'av-1', madreId: 'as-9', etapa: 1, posicion: { x: 170, y: 170 }, enRuinas: false, propia: false, ...cambios }], asentamientosConocidos: [{ asentamientoId: 'as-9', faccionId: 'f-2', nombre: 'Hattusa', posicion: { x: 400, y: 400 } }] });
    const motivo = (p: ReturnType<typeof proy>, x: number) => sitioDeFundacion(p, mapa, { x, y: 170 }).motivo;
    expect(motivo(av({}), 152)).toContain('de lo que construye otra Facción');
    expect(motivo(av({}), 151)).toBeNull();
    expect(motivo(av({ propia: true }), 152)).toBeNull();
    expect(motivo(av({ madreId: 'as-0', enRuinas: true }), 167)).toContain('de unas ruinas');
    expect(motivo(av({ madreId: 'as-0', enRuinas: true }), 166)).toBeNull();
  });

  it('a menos de 10 de un nodo de recurso no; a 10 justos, sí (fundacion.cerca_de_nodo, 23-11)', () => {
    const conNodo = { ...mapa, nodos: [{ id: 'n-1', tipo: 'piedra', rareza: 'comun', posicion: { x: 150, y: 150 }, cantidadInicial: 100 }] } as unknown as MapaGenerado;
    expect(sitioDeFundacion(proy(), conNodo, { x: 150, y: 158 }).motivo).toContain('yacimiento');
    expect(sitioDeFundacion(proy(), conNodo, { x: 150, y: 160 }).motivo).toBeNull();
  });

  it('dice cada requisito por separado', () => {
    const faltan = (x: number, y: number) => sitioDeFundacion(proy(), mapa, { x, y }).requisitos.filter((r) => r.falta).map((r) => r.id);
    expect(faltan(150, 150)).toEqual([]);
    expect(faltan(100, 85)).toEqual(['merc']);
    expect(faltan(150, 42)).toEqual(['rio']);
  });

  it('la calle mayor va de punta a punta por el eje elegido, con el norte arriba', () => {
    expect(calleAlFundar(mapa, { x: 150, y: 100 }, 'norte_sur')).toEqual([{ x: 150, y: 89.08 }, { x: 150, y: 110.92 }]);
    expect(calleAlFundar(mapa, { x: 150, y: 100 }, 'este_oeste')).toEqual([{ x: 139.08, y: 100 }, { x: 160.92, y: 100 }]);
  });

  it('con agua a menos de 956 m no se elige: ni junto a un río ni junto al mar', () => {
    expect(calleAlFundar(mapa, { x: 150, y: 53.4 }, 'norte_sur')).toBeNull();
    expect(calleAlFundar(mapa, { x: 150, y: 53.6 }, 'norte_sur')).not.toBeNull();
    const mar = (x: number) => x > 170;
    expect(calleAlFundar(mapa, { x: 158, y: 100 }, 'norte_sur', mar)).toBeNull();
    expect(calleAlFundar(mapa, { x: 157, y: 100 }, 'norte_sur', mar)).not.toBeNull();
  });

  it('las manchas donde sí se funda dicen lo mismo que mirar cada punto', () => {
    const manchas = dondeSeFunda(proy(), mapa, { x: 110, y: 70 }, 30);
    const vale = (q: { x: number; y: number }) => sitioDeFundacion(proy(), mapa, q).motivo === null;
    expect(manchas.length).toBeGreaterThan(0);
    expect(manchas.every(vale)).toBe(true);
    expect(manchas.some((q) => q.x === 100 && q.y === 60)).toBe(vale({ x: 100, y: 60 }));
    expect(manchas.some((q) => q.x === 110 && q.y === 85)).toBe(false);
  });
});
