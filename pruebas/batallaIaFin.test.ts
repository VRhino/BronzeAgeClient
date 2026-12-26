// Todos los bloques en manos de la IA (ningún humano), en cada tipo de batalla que juega el servidor: la batalla tiene que terminar sola.
// Campo llano de 600 m con las placas a 150 m del centro (sin el generador de campos: el relieve no cambia lo que se prueba aquí).
// Termina = `final()` da ganador antes del plazo. Las caravanas (no saqueo) pueden acabar en empate, y con el plazo gana el defensor: «terminar»
// es que `final()` responda antes de `duracion`; si llega al plazo, la prueba falla (dos ejércitos quietos).
import { describe, expect, test } from 'vitest';
import datos from './plaza/datos.json';
import { create } from '@bufbuild/protobuf';
import { BattleTicketSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { heroe, MESAS, ticketDe } from './batalla/tickets';
import { alSeco, crearBatalla, datosDe } from '../servidor-batalla/batalla';
import { final, paso, REGLAS } from '../servidor-batalla/reglas';
import { campoDelTicket } from '../src/batalla/campo/ticket';
import { sueloDe } from '../servidor-batalla/solidos';

const spawns = { atacante: { x: -150, y: 0 }, defensor: { x: 150, y: 0 }, eje: { x: -1, y: 0 }, radio: 30 };
/** Campo abierto con 15 escuadras por lado (3 héroes de 5), placas a 250 m en un campo de 800 m. Sin tropas de tiro (Víctor, 2026-12-20): las
 * que se quedan sin munición se persiguen sin llegar al cuerpo a cuerpo y la batalla acaba por tiempo, y eso es lo que tienen que hacer. */
const TROPAS: [string, number][] = [['hoplitas_ciudadanos', 30], ['lanceros_pesados', 20], ['exploradores_caballo', 10], ['espadachines_bronce', 30], ['hacheros_armados', 20]];
const ticketGrande = () => create(BattleTicketSchema, {
  battleId: 'grande', ticketRevision: 1, reglas: { duracionMaximaSegundos: 1800 },
  atacante: { participantes: [1, 2, 3].map((i) => heroe(`a${i}`, `A${i}`, 'lanza_escudo_redondo', TROPAS)) },
  defensor: { participantes: [1, 2, 3].map((i) => heroe(`d${i}`, `D${i}`, 'espada_escudo_mediano', TROPAS)) },
  contextoEstrategico: { tipo: { case: 'campoAbierto', value: { punto: { x: 50_000n, y: 50_000n }, solitarios: false } } },
});
const jugables = Object.keys(MESAS);
/** Las mesas en las que se quitan las tropas de tiro (Víctor, 2026-12-20: la de tiro sin munición va a por más y vuelve, y eso está bien): el
 * asedio, que desde 0.271.51 (arco cada 6 s) acababa con unos arqueros y unos honderos tirándose sin llegar al plazo; y `modelos-tanda2`, casi toda de tiro, que acaba en dos o tres arqueros tirándose de lejos; y
 * desde 0.271.184 (vida doble) el levantamiento y la retoma, desde 0.271.185 (el flanco, al entrar) el fuerte, desde 0.271.189 (el muro no se
 * atraviesa) la ciudadela y desde 0.271.192 (el miedo, según cuántos pegan) la atalaya, que acaban igual. */
const SIN_TIRO = new Set(['asedio', 'modelos-tanda2', 'levantamiento', 'retoma', 'fuerte', 'ciudadela', 'atalaya']);

describe('la IA sola acaba la batalla', () => {
  test.each([...jugables, 'grande-15x15'])('%s', { timeout: 120_000 }, (tipo) => {
    const grande = tipo === 'grande-15x15', sp = grande ? { ...spawns, atacante: { x: -250, y: 0 }, defensor: { x: 250, y: 0 } } : spawns;
    // la ciudadela no cabe en el llano de 600 m: en su campo, con sus muros, y con una hora (a los 1500 s aún se pelea y la gana la defensa)
    const t = grande ? ticketGrande() : ticketDe(tipo), campo = tipo === 'ciudadela' ? campoDelTicket(t) : undefined;
    const b = crearBatalla(t, datosDe(datos as never), campo?.spawns ?? (sp as never), campo?.jugable ?? (grande ? 800 : 600));
    if (campo) Object.assign(b, sueloDe(t, campo), { duracion: 3600 });
    alSeco(b, campo?.spawns ?? (sp as never));
    if (SIN_TIRO.has(tipo)) b.bloques = b.bloques.filter((x) => !x.tropa.combate.municion);
    for (const x of b.bloques) x.mando = { ia: x.lado };
    const inicio = performance.now();
    let f = final(b), pasos = 0;
    while (!f && b.t < b.duracion + 1) {
      paso(b, REGLAS.paso);
      pasos++;
      f = final(b);
    }
    const bajas = b.bloques.reduce((s, x) => s + x.iniciales - x.soldados, 0);
    console.log(`${tipo}: ${f ? `${f.ganador ?? 'empate'} (${f.razon})` : 'SIN FINAL'} a los ${Math.round(b.t)} s de ${Math.round(b.duracion)}, ${pasos} pasos, ${bajas} bajas, ${Math.round(performance.now() - inicio)} ms`);
    expect(f?.razon, `${tipo} no acabó antes del plazo`).not.toBe('tiempo_agotado');
    expect(f).not.toBeNull();
  });
});
