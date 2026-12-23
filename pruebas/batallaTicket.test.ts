// El lector del ticket real (`src/batalla/campo/ticket.ts`): el recorte del `BattleTicket` del motor, en protobuf y en milésimas, da el
// mismo recorte que el JSON de la mesa; sin recorte, el campo llano. Y los spawns del servidor, a 100 m del centro.
import { create } from '@bufbuild/protobuf';
import { describe, expect, test } from 'vitest';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { crearTicket, leerTicket, ZONA, zonaDelCampo, type Mundo, type P, type TicketDelLugar } from '../src/batalla/campo/generador';
import { campoDelTicket, recorteDelTicket } from '../src/batalla/campo/ticket';
import { colocarBandidos, enPoligono, ESCENA_BANDIDOS_1, escenaDeBandidos } from '../src/batalla/campo/bandidos';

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
  const r = t.recorte, a = r.alturas;
  const alturas = new Uint8Array(a.valores.length * 2);
  a.valores.forEach((v, k) => alturas.set([v & 0xff, v >> 8], 2 * k));
  const agua = new Uint8Array(Math.ceil(r.agua.length / 4));
  [...r.agua].forEach((c, k) => (agua[k >> 2]! |= Number(c) << (2 * (k & 3))));
  const rejilla = (g: TicketDelLugar['recorte']['bosque']) => ({ origen: punto(g.origen), paso: Math.round(g.paso * 1000), columnas: g.columnas, filas: g.filas, valores: Uint8Array.from(g.valores) });
  return create(BattleTicketSchema, {
    battleId: 'b-1',
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { campamentoId: 'c-1', punto: punto(t.punto), nivel: 5 } } },
    mapa: {
      case: 'mapaReferencia',
      value: {
        mapaId: t.mapa_id,
        centro: punto(t.centro),
        recorte: {
          lado: Math.round(r.lado_recorte * 1000),
          relieve: { origen: punto(a.origen), paso: Math.round(a.paso * 1000), columnas: a.columnas, filas: a.filas, alturas, agua },
          bosque: rejilla(r.bosque),
          fertilidad: rejilla(r.fertilidad),
          rios: r.rios.map((rio) => ({ puntos: rio.puntos.map(punto), vados: rio.vados.map(punto), navegable: rio.navegable, anchos: [] })),
          procedenciaAtacante: { punto: punto(r.procedencia_atacante.punto), quieto: r.procedencia_atacante.quieto },
          procedenciaDefensor: { punto: punto(r.procedencia_defensor.punto), quieto: r.procedencia_defensor.quieto },
        },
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
    const json = crearTicket(MUNDO, { x: 60, y: 60 }, { atacante: { x: 50, y: 60 }, defensor: null }, 'hash'), t = aProtobuf(json);
    // del 1 al 5, los campamentos tienen escena, con sus placas: uno sin nivel, sin ella
    (t.contextoEstrategico!.tipo.value as { nivel: number }).nivel = 0;
    const campo = campoDelTicket(t);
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

  test('el campamento de bandidos de nivel 1 sigue en su sitio aunque le cruce un río o un acantilado', () => {
    const conCampamento = (m: Mundo, punto: P) => {
      const t = aProtobuf(crearTicket(m, punto, { atacante: { x: punto.x - 10, y: punto.y }, defensor: null }, 'hash')), c = t.contextoEstrategico!.tipo;
      if (c.case === 'campamentoBandidos') c.value.nivel = 1;
      return campoDelTicket(t);
    };
    // en cuesta: 4 m por u del mundo
    const conRio: Mundo = { ...MUNDO, alturaEn: (x, y) => MUNDO.alturaEn(x, y) + 4 * x }, cortado: Mundo = { ...MUNDO, rios: [], alturaEn: (x, y) => MUNDO.alturaEn(x, y) + (x > 60 ? 60 : 0) };
    for (const c of [conCampamento(conRio, { x: 98.5, y: 60 }), conCampamento(cortado, { x: 60, y: 60 })]) {
      // bajo el plano, ni agua ni más acantilado que sus rocas
      const { rocas } = colocarBandidos(c.spawns!, ESCENA_BANDIDOS_1), malas = [...c.zonas].filter((z, k) => {
        const q = { x: ((k % c.nZonas) + 0.5) * c.celdaZonas - c.lado / 2, y: (Math.floor(k / c.nZonas) + 0.5) * c.celdaZonas - c.lado / 2 };
        return Math.hypot(q.x, q.y) < 165 && (z === ZONA.somero || z === ZONA.honda || (z === ZONA.acantilado && !rocas.some((r) => enPoligono(r, q))));
      });
      expect(malas).toEqual([]);
      // el relieve del mundo, no el campo llano
      expect(Math.max(...c.alturas.subarray(0, c.nAlturas)) - Math.min(...c.alturas.subarray(0, c.nAlturas))).toBeGreaterThan(40);
    }
  });

  test('los refuerzos de las hogueras no nacen al otro lado de un río', () => {
    // el río pasa fuera del plano, por donde sale el refuerzo de la hoguera del fondo
    const t = aProtobuf(crearTicket(MUNDO, { x: 96, y: 60 }, { atacante: { x: 86, y: 60 }, defensor: null }, 'hash')), tipo = t.contextoEstrategico!.tipo;
    if (tipo.case === 'campamentoBandidos') Object.assign(tipo.value, { nivel: 5, campamentoId: 'c-0' });
    const E = escenaDeBandidos(t)!, c = campoDelTicket(t), b = colocarBandidos(c.spawns!, E);
    const zonas = E.hogueras!.flatMap((h) => Array.from({ length: 101 }, (_, k) => { const [d, a] = [b.en(h.en), b.en(h.sale)]; return zonaDelCampo(c, d.x + ((a.x - d.x) * k) / 100, d.y + ((a.y - d.y) * k) / 100); }));
    expect(zonas).not.toContain(ZONA.honda);
  });
});
