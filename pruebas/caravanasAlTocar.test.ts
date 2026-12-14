// Tocar una caravana en el mundo (Víctor, 2026-12-14: «no puedo interactuar con las caravanas haciendo click sobre ellas»): el clic la busca donde
// está ahora, como se pinta, y una ajena que vuelve vacía no pasa por tuya.
import { describe, expect, test } from 'vitest';
import type { ProyeccionJugador } from '../src/apiCliente';
import type { Almacen } from '../src/contrato/almacen';

(globalThis as Record<string, unknown>).location = { protocol: 'http:', host: 'x', hostname: 'x', search: '' };
const { moverAlInstante, esCaravanaPropia } = await import('../src/motor/proyeccion');
const { ajenosBajoElClic } = await import('../src/ui/interaccionAjena');
const { fijarEscalaDeAgarre } = await import('../src/ui/agarre');

describe('¿es tuya la caravana?', () => {
  test('la avistada nunca trae su plaza de origen: ajena aunque vaya vacía', () => {
    expect(esCaravanaPropia({ faccionId: 'f-2', titularId: undefined, origenAsentamientoId: '' }, 'f-1', 'h-1')).toBe(false);
  });
  test('la propia: la de tu Facción, la tuya sin Facción (con su origen) y la de Fundación de la que eres titular', () => {
    expect(esCaravanaPropia({ faccionId: 'f-1', titularId: undefined, origenAsentamientoId: 'as-1' }, 'f-1', 'h-1')).toBe(true);
    expect(esCaravanaPropia({ faccionId: undefined, titularId: undefined, origenAsentamientoId: 'as-1' }, null, 'h-1')).toBe(true);
    expect(esCaravanaPropia({ faccionId: undefined, titularId: 'h-1', origenAsentamientoId: '' }, null, 'h-1')).toBe(true);
  });
});

describe('el clic sobre una caravana ajena que anda', () => {
  // un plan de (0,0) a (10,0) entre los instantes 0 y 10.000 (ms del contrato, milésimas de u)
  const plan = { vertices: [{ enMs: 0n, p: { x: 0n, y: 0n } }, { enMs: 10_000n, p: { x: 10_000n, y: 0n } }] };
  const almacen = { ambitos: new Map([['VISTA:1', { entidades: new Map([['car-9', { case: 'caravana', value: { id: 'car-9', plan } }]]) }]]) } as unknown as Almacen;
  const ultima = { ejercitos: [], caravanas: [], ejercitosAvistados: [], caravanasAvistadas: [{ id: 'car-9', posicionActual: { x: 0, y: 0 }, enMarcha: true, recursos: [] }] } as unknown as ProyeccionJugador;
  test('la última proyección la tiene donde salió; la del instante, donde se ve, y ahí la encuentra', () => {
    fijarEscalaDeAgarre(30); // la cámara del modo mundo, de cerca: el agarre de una caravana queda en 0,3 u
    const ahora = moverAlInstante(ultima, almacen, 5_000);
    expect(ajenosBajoElClic(ultima, { x: 5, y: 0 })).toEqual([]);
    expect(ajenosBajoElClic(ahora, { x: 5, y: 0 })).toEqual([{ tipo: 'caravanaAjena', id: 'car-9' }]);
  });
});
