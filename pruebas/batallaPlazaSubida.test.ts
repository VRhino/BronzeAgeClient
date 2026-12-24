// El defensor sube a su muro y baja de él (docs/Batallas_Por_Individuos.md, «Las plazas»): en la plaza de `pruebas/ciudad3d/ciudades/ciudad.bin`,
// las casas de fuera cierran la franja de junto al muro y ninguna subida de rampa tiene a mano su pie; se sube por la escalera del torreón de la
// puerta (`Plaza.escaleras`), a la que la calle siempre llega.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { create, fromBinary } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { plazaEnCampo } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { ponerMuroDePlaza } from '../servidor-batalla/muro';
import { ordenar, paso, pisoDe, REGLAS, type Batalla } from '../servidor-batalla/reglas';
import { crearTicket, PARAMETROS, type Mundo } from '../src/batalla/campo/generador';
import { fotoDeAsentamiento, heroe, MESAS, recorteDelLugar, YO } from './batalla/tickets';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const a = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin')), datos = datosDe(datosJson as never);
const lejos = (p: P, q: P) => Math.hypot(p.x - q.x, p.y - q.y);
const correr = (b: Batalla, s: number, hasta: () => boolean) => { for (let i = 0; i < s / REGLAS.paso; i++) { paso(b, REGLAS.paso); if (hasta()) return i * REGLAS.paso; } return Infinity; };

/** Un mundo de lomas sin agua, con la plaza en (100, 100), en su sitio (como `batallaPlazaComoLaVisita.test.ts`). */
const LOMAS: Mundo = {
  ancho: 200, alto: 200, celda: 4, alturaEn: (x, y) => 490 + 25 * Math.sin(x / 2.5) + 15 * Math.cos(y / 3.5), aguaEn: () => false, marEn: () => false,
  terrenoCelda: () => 4, bosqueCelda: () => 0, fertilidadCelda: () => 128, rios: [],
};

test('en ciudad.bin, una escuadra del defensor va de su base a la puerta, sube al adarve y vuelve a bajar a la base', { timeout: 600_000 }, () => {
  const tropas: [string, number][] = [['milicia_lanceros', 20]];
  const lugar = crearTicket(LOMAS, { x: 100, y: 100 }, { atacante: null, defensor: null }, 'lomas', PARAMETROS, { tipo: 'campo_abierto', solitarios: false });
  const t = create(BattleTicketSchema, { battleId: 'subida', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 }, contextoEstrategico: { tipo: MESAS.asedio!.contexto as never },
    atacante: { participantes: [heroe('a1', 'A1', 'lanza_escudo_redondo', tropas)] }, defensor: { participantes: [heroe(YO, 'Yo', 'espada_escudo_mediano', tropas)] },
    mapa: { case: 'mapaAsentamiento', value: Object.assign(fotoDeAsentamiento(a), { centro: { x: 100_000n, y: 100_000n }, recorte: recorteDelLugar(lugar) }) } });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable), f = plazaEnCampo(t, c.spawns!)!;
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  ponerMuroDePlaza(b, f);
  const d = b.bloques.find((x) => x.lado === 'defensor')!, p = f.puertas[0]!, base = { x: d.x, y: d.y };
  const boca = { x: p.centro.x - p.n.x * 12, y: p.centro.y - p.n.y * 12 };
  // lo alto: el tramo de muro más cercano a la puerta, sin ser su torreón
  const adarve = f.lienzos.filter((m) => lejos(m, p.centro) > 15).sort((x, y) => lejos(x, p.centro) - lejos(y, p.centro))[0]!;
  // casi todos (lo alto de un tramo no da para toda la formación: alguno se queda al pie)
  const todos = (piso: number, q: P, r: number, parte = 1) => () => (d.hombres ?? []).filter((h) => pisoDe(h) === piso && lejos(h, q) < r).length >= parte * (d.hombres ?? [1]).length;
  expect(ordenar(b, YO, d.id, { mover: boca })).toBeNull();
  expect(correr(b, 300, () => lejos(d, boca) < 8)).toBeLessThan(300);
  expect(ordenar(b, YO, d.id, { mover: adarve, piso: 2 })).toBeNull();
  expect(correr(b, 300, todos(2, adarve, 25, 0.8))).toBeLessThan(300);
  expect(ordenar(b, YO, d.id, { mover: base })).toBeNull();
  expect(correr(b, 400, todos(1, base, 30))).toBeLessThan(400);
});
