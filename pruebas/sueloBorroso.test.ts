// El suelo pintado de una plaza (`Suelo` de src/ciudad3d/suelo.ts, el de la visita y el de la batalla): sus dibujos con `blur` no crecen con las
// calles. Con la tarjeta, cada relleno difuminado guarda una capa hasta acabar el lienzo, y uno por calle llenaba la tarjeta en una ciudad grande.
import { afterAll, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fromBinary } from '@bufbuild/protobuf';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { plazaDeContrato } from '../src/motor/proyeccion';
import { ciudadEnVista } from '../src/ciudad3d/estado';
import { Suelo } from '../src/ciudad3d/suelo';

/** Un lienzo de mentira: su contexto acepta todo y cuenta los dibujos hechos con un filtro `blur`. */
let conFiltro = 0;
const nada = (): unknown => new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada()), apply: () => nada() });
function lienzo(): object {
  const c: Record<string, unknown> = { width: 0, height: 0 };
  const g: Record<string | symbol, unknown> = { canvas: c, filter: 'none' }, pila: string[] = [];
  const ctx = new Proxy(g, {
    get(o, k) {
      if (k in o) return o[k];
      if (k === 'save') return () => pila.push(o.filter as string);
      if (k === 'restore') return () => { o.filter = pila.pop() ?? 'none'; };
      return (...a: unknown[]) => { if (/^(fill|stroke|draw)/.test(String(k)) && /blur/.test(String(o.filter))) conFiltro++; return nada(); };
    },
  });
  c.getContext = () => ctx;
  return c;
}
vi.stubGlobal('document', { createElement: () => lienzo() });
afterAll(() => vi.unstubAllGlobals());

const DIA = 24 * 3_600_000, DIAS: Record<string, number> = { aldea: 3, ciudad: 16 };
function filtradosDe(nombre: string): { calles: number; filtrados: number } {
  const pb = fromBinary(AsentamientoSchema, readFileSync(new URL(`./ciudad3d/ciudades/${nombre}.bin`, import.meta.url)));
  const { asentamiento: a, trazado: t } = plazaDeContrato(pb, DIAS[nombre]! * DIA);
  const ciudad = ciudadEnVista(a, t, { instante: DIAS[nombre]! * DIA, minutosDeObra: () => 60 })!;
  conFiltro = 0;
  new Suelo(1).actualizar(ciudad, 0x7a8a4a);
  return { calles: ciudad.calles.length, filtrados: conFiltro };
}

test('el suelo de la aldea y el de la ciudad se difuminan con los mismos dibujos, no uno por calle', () => {
  const a = filtradosDe('aldea'), b = filtradosDe('ciudad');
  expect(b.calles).toBeGreaterThan(3 * a.calles);
  expect(a.filtrados).toBe(2);
  expect(b.filtrados).toBe(2);
}, 60_000);
