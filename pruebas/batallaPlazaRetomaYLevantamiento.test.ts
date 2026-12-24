// La retoma y el levantamiento de una plaza, en su ciudad (contrato 0.85.0: llegan con su foto, `mapaAsentamiento`): en la retoma los rebeldes
// la defienden con su muralla y la ciudad lleva el sigilo de su dueño, que ataca; en el levantamiento, los rebeldes atacan desde dentro, lejos
// de la base y sin escalas ni torres. Sin la foto (un motor de antes), como siempre: sin ciudad.
import { describe, expect, test } from 'vitest';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { SigiloSchema } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { readFileSync } from 'node:fs';
import { fromBinary } from '@bufbuild/protobuf';
import { AsentamientoSchema } from '../src/contrato/gen/bronzeage/v1/entities_pb';
import { fotoDeAsentamiento, heroe, MESAS } from './batalla/tickets';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { planoDePlaza, plazaEnCampo } from '../src/batalla/campo/plaza';
import { sueloDe } from '../servidor-batalla/solidos';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { ponerMuroDePlaza } from '../servidor-batalla/muro';
import { ESCALA } from '../servidor-batalla/escalas';
import datosJson from './plaza/datos.json';

type P = { x: number; y: number };
const datos = datosDe(datosJson as never);
const lejos = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
const tropas: [string, number][] = [['milicia_lanceros', 30], ['milicia_lanceros', 30]];
const a = fromBinary(AsentamientoSchema, readFileSync('pruebas/ciudad3d/ciudades/ciudad.bin'));
const sello = create(SigiloSchema, { formaId: 'escudo', campoId: 'liso', emblemaId: 'toro', colorPrimarioId: 'rojo', colorSecundarioId: 'oro', colorEmblemaId: 'negro' });

/** La batalla `tipo` en la plaza real de `ciudad.bin` (con adarve), con su foto o sin ella; los rebeldes, vacíos (los pone el servidor). */
function enLaPlaza(tipo: 'retoma' | 'levantamiento', conFoto = true) {
  const dueno = { participantes: [heroe('h1', 'H1', 'lanza_escudo_redondo', tropas)], sigilo: sello };
  const t = create(BattleTicketSchema, { battleId: `${tipo}-${conFoto}`, ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
    atacante: tipo === 'retoma' ? dueno : {}, defensor: tipo === 'retoma' ? {} : dueno,
    contextoEstrategico: { tipo: MESAS[tipo]!.contexto as never }, ...(conFoto && { mapa: { case: 'mapaAsentamiento', value: fotoDeAsentamiento(a) } }) });
  const c = campoDelTicket(t), s = sueloDe(t, c), b = crearBatalla(t, datos, c.spawns!, c.jugable), f = plazaEnCampo(t, c.spawns!);
  b.noSePisa = s.noSePisa;
  b.solidos = s.solidos;
  alSeco(b, c.spawns!);
  if (f?.nivel) ponerMuroDePlaza(b, f);
  return { t, b, f };
}

describe('la retoma y el levantamiento, en la ciudad', { timeout: 120_000 }, () => {
  test('retoma: los rebeldes defienden dentro de la muralla; el dueño ataca de fuera, con escalas; la ciudad, con su sigilo', () => {
    const { b, f } = enLaPlaza('retoma');
    expect(f?.nivel).toBe(3);
    expect(f!.fase).toBe('unica');
    expect(f!.visita?.sigilo).toEqual(sello);
    const rebeldes = b.bloques.filter((x) => x.lado === 'defensor'), suyos = b.bloques.filter((x) => x.lado === 'atacante');
    expect(rebeldes.length && suyos.length).toBeTruthy();
    for (const x of rebeldes) expect(f!.dentro(x), x.id).toBe(true);
    for (const x of suyos) expect(f!.dentro(x), x.id).toBe(false);
    expect(b.escalas!.length).toBe(ESCALA.juegos.adarve);
  });

  test('levantamiento: los rebeldes nacen dentro, lejos de la base, y sin escalas ni torres; el dueño defiende su base', () => {
    const { b, f } = enLaPlaza('levantamiento');
    expect(f!.fase).toBe('interior');
    expect(f!.visita?.sigilo).toEqual(sello);
    const rebeldes = b.bloques.filter((x) => x.lado === 'atacante'), base = f!.banderas.base;
    expect(rebeldes.length).toBeGreaterThan(0);
    // junto a su placa, lo más lejos de la base que hay dentro de la muralla; ninguno, a menos de la mitad
    const placa = lejos(f!.placas.atacante, base);
    expect(placa).toBeGreaterThan(0.7 * Math.max(...f!.celdas.map((q) => lejos(q, base))));
    for (const x of rebeldes) {
      expect(f!.dentro(x), x.id).toBe(true);
      expect(lejos(x, base), x.id).toBeGreaterThanOrEqual(placa / 2);
    }
    expect(b.escalas?.length ?? 0).toBe(0);
    expect(b.torres?.length ?? 0).toBe(0);
  });

  test('sin la foto (un motor de antes), sin ciudad, como siempre', () => {
    for (const tipo of ['retoma', 'levantamiento'] as const) {
      const { t, f } = enLaPlaza(tipo, false);
      expect(planoDePlaza(t)).toBeNull();
      expect(f).toBeNull();
    }
  });
});
