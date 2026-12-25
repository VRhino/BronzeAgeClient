// El suelo pintado de una plaza (`Suelo` de src/ciudad3d/suelo.ts, el de la batalla y el de la visita): sus dibujos con `blur` no crecen con las
// calles. Con la tarjeta, cada relleno difuminado guarda una capa hasta acabar el lienzo, y uno por calle (390 en la plaza 5) llenaba la tarjeta.
import { afterAll, expect, test, vi } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { fotoDePlaza, heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { ciudadDePlaza, plazaEnCampo } from '../src/batalla/campo/plaza';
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

function filtradosDe(nivel: number): { calles: number; filtrados: number } {
  const tropas: [string, number][] = [['milicia_lanceros', 30]], ctx = MESAS.asedio!.contexto as never;
  const t = create(BattleTicketSchema, { battleId: `suelo-${nivel}`, ticketRevision: 1, atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', tropas)] },
    defensor: { participantes: [heroe('d1', 'D1', 'espada_escudo_mediano', tropas)] }, contextoEstrategico: { tipo: ctx }, mapa: { case: 'mapaAsentamiento', value: fotoDePlaza(nivel, 0) } });
  const ciudad = ciudadDePlaza(plazaEnCampo(t, campoDelTicket(t).spawns!)!);
  conFiltro = 0;
  new Suelo(1).actualizar(ciudad, 0x7a8a4a);
  return { calles: ciudad.calles.length, filtrados: conFiltro };
}

test('el suelo de la plaza 1 y el de la plaza 5 se difuminan con los mismos dibujos, no uno por calle', () => {
  const a = filtradosDe(1), b = filtradosDe(5);
  expect(b.calles).toBeGreaterThan(3 * a.calles);
  expect(a.filtrados).toBe(2);
  expect(b.filtrados).toBe(2);
}, 60_000);
