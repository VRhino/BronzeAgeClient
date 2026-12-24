// El lector del ticket real (`src/batalla/campo/ticket.ts`): el recorte del `BattleTicket` del motor, en protobuf y en milésimas, da el
// mismo recorte que el JSON de la mesa; sin recorte, el campo llano. Y los spawns del servidor, a 100 m del centro.
import { create } from '@bufbuild/protobuf';
import { describe, expect, test } from 'vitest';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { crearTicket, leerTicket, type Mundo, type P, type TicketDelLugar } from '../src/batalla/campo/generador';
import { campoDelTicket, recorteDelTicket } from '../src/batalla/campo/ticket';
import { recorteDelLugar } from './batalla/tickets';

/** Un mundo llano a 480 m (clase llano por la altura) con un río norte-sur en x = 100, con un vado. */
const MUNDO: Mundo = {
  ancho: 200, alto: 200, celda: 4,
  alturaEn: (x, y) => 480 + 3 * Math.sin(x / 3) + 2 * Math.cos(y / 4),
  aguaEn: () => false, marEn: () => false,
  terrenoCelda: () => 3, bosqueCelda: (i, j) => (i * 7 + j * 3) % 256, fertilidadCelda: () => 128,
  rios: [{ puntos: [{ x: 100, y: 0 }, { x: 100, y: 100 }, { x: 100, y: 200 }], vados: [{ x: 100, y: 100 }] }],
};

const mil = (v: number) => BigInt(Math.round(v * 1000));
const punto = (q: P) => ({ x: mil(q.x), y: mil(q.y) });

/** Lo que mandaría el motor: el JSON de la mesa empaquetado en el protobuf del ticket. */
function aProtobuf(t: TicketDelLugar) {
  return create(BattleTicketSchema, {
    battleId: 'b-1',
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { campamentoId: 'c-1', punto: punto(t.punto), nivel: 2 } } },
    mapa: {
      case: 'mapaReferencia',
      value: {
        mapaId: t.mapa_id,
        centro: punto(t.centro),
        recorte: recorteDelLugar(t),
      },
    },
  });
}

describe('el campo de una batalla de verdad', { timeout: 30_000 }, () => {
  test('el recorte del protobuf es el del JSON de la mesa, con la clase de terreno sacada de la altura', () => {
    const json = crearTicket(MUNDO, { x: 90, y: 100 }, { atacante: { x: 80, y: 100 }, defensor: null }, 'hash');
    const mesa = leerTicket(json).recorte, real = recorteDelTicket(aProtobuf(json))!;
    expect(real).not.toBeNull();
    expect(real.recorte.tamano).toBe('pequena');
    expect(real.recorte.centro).toEqual(mesa.centro);
    expect(real.recorte.punto).toEqual(mesa.punto);
    expect(Array.from(real.recorte.alturas.datos)).toEqual(Array.from(mesa.alturas.datos));
    expect(Array.from(real.recorte.bosque.datos)).toEqual(Array.from(mesa.bosque.datos));
    expect(real.recorte.rios).toEqual(mesa.rios.map(({ anchos: _, ...r }) => r));
    expect(new Set(real.recorte.terreno.datos)).toEqual(new Set([3]));
    expect(real.procedencias).toEqual({ atacante: { x: 80, y: 100 }, defensor: null });
  });

  test('los spawns del servidor, a 100 m del centro; y sin recorte, el campo llano (el grande en un pueblo, a 150 m)', () => {
    const json = crearTicket(MUNDO, { x: 60, y: 60 }, { atacante: { x: 50, y: 60 }, defensor: null }, 'hash');
    const campo = campoDelTicket(aProtobuf(json));
    expect(campo.jugable).toBe(600);
    expect(campo.spawns?.distancia).toBe(100);
    const llano = campoDelTicket(create(BattleTicketSchema, { battleId: 'b-2', contextoEstrategico: { tipo: { case: 'saqueoPueblo', value: { puebloId: 'p', punto: { x: 5000n, y: 7000n } } } } }));
    expect(llano.recorte.centro).toEqual({ x: 5, y: 7 });
    expect(llano.informe.tipo).toBe('llano');
    expect(llano.jugable).toBe(1000);
    expect(llano.spawns?.distancia).toBe(150);
    // en una caravana, los ejércitos a 120 m uno del otro
    const caravana = campoDelTicket(create(BattleTicketSchema, { battleId: 'b-3', contextoEstrategico: { tipo: { case: 'caravana', value: { caravanaId: 'car-1', punto: { x: 5000n, y: 7000n } } } } }));
    expect(caravana.spawns?.distancia).toBe(60);
  }, 30_000);
});
