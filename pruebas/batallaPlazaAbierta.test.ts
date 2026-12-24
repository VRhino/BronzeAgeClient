// La plaza de armas de la ciudad (`pruebas/ciudad3d/ciudades/ciudad.bin`) se pisa en la batalla como en la visita (losa y cuatro postes): una
// escuadra del defensor la cruza andando por en medio, no la rodea como si fuera una casa.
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
import { CIUDAD3D } from '../src/ciudad3d/config';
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

test('en ciudad.bin, una escuadra cruza andando la plaza de armas, por en medio', { timeout: 600_000 }, () => {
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
  const d = b.bloques.find((x) => x.lado === 'defensor')!, k = CIUDAD3D.metrosPorUl, e = f.edificios.find((x) => x.tipo === 'plazaDeArmas')!;
  const cg = Math.cos(f.giro), sg = Math.sin(f.giro), en = (u: number, v: number) => ({ x: f.centro.x + u * k * cg - v * k * sg, y: f.centro.y + u * k * sg + v * k * cg });
  // de un lado al otro de la plaza, a 2 m de sus bordes
  const m = (e.ancho * 3) / 2, de = en(e.u - m - 2 / k, e.v), hasta = en(e.u + m + 2 / k, e.v), medio = en(e.u, e.v);
  expect(ordenar(b, YO, d.id, { mover: de })).toBeNull();
  expect(correr(b, 400, () => lejos(d, de) < 4)).toBeLessThan(400);
  let cerca = Infinity;
  expect(ordenar(b, YO, d.id, { mover: hasta })).toBeNull();
  expect(correr(b, 300, () => ((cerca = Math.min(cerca, lejos(d, medio))), lejos(d, hasta) < 4))).toBeLessThan(300);
  expect(cerca).toBeLessThan(5);
});
