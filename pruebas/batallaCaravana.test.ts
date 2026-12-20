// La batalla de carros de docs/Analisis_Batallas_Bandidos.md §3.10.1 en el servidor de batallas: dónde salen los carros y los círculos de
// llegada, la conquista como una bandera, el movimiento, asegurar, los finales (empate incluido) y el resultado con un objetivo por carro.
import { create, toBinary } from '@bufbuild/protobuf';
import WebSocket from 'ws';
import { expect, test } from 'vitest';
import { BattleServerAssignmentSchema, BattleTicketSchema, ClaseCaravana, IncorporacionBatallaSchema, LadoId, RazonVictoria } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { alSeco, carrosDelTicket, crearBatalla, datosDe, incorporar, resolverConNumeros, resultadoDe } from '../servidor-batalla/batalla';
import { dentroDe, elegirCarros, final, moverCarro, paso, repartoDeCarros, type Batalla, type Bloque } from '../servidor-batalla/reglas';
import { arrancarServidor } from '../servidor-batalla/servidor';
import datosJson from './plaza/datos.json';
import type { Spawns } from '../src/batalla/campo/generador';
import { avisosDeCarros, textoDelFin } from '../src/batalla/estado';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const datos = datosDe(datosJson as unknown as Parameters<typeof datosDe>[0]);
const SPAWNS: Spawns = { atacante: { x: 0, y: -100 }, defensor: { x: 0, y: 100 }, puntos: [], eje: { x: 0, y: -1 }, giro: 0, distancia: 100, radio: 25 };
const esc = (id: string, n: number) => ({ squadId: `e-${id}`, heroeId: id, tropaId: 'milicia_lanceros', efectivosAutorizados: n, nivel: 1, moral: 100n });
const carros = (k: number, n: number) => Array.from({ length: n }, (_, i) => ({ carroId: `car-${k}:${i}` }));

/** Ana (humana, atacante, con su caravana de fundación) contra un bot defensor con una comercial de 2 carros. */
function ticket() {
  return create(BattleTicketSchema, {
    battleId: 'caravana',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [esc('ana', 20)] }] },
    defensor: { participantes: [{ heroeId: 'bot', esBot: true, escuadras: [esc('bot', 20)] }] },
    contextoEstrategico: { tipo: { case: 'caravana', value: { caravanaId: 'car-7', carros: carros(7, 2), caravanas: [
      { caravanaId: 'car-9', carros: carros(9, 1), lado: LadoId.ATACANTE, clase: ClaseCaravana.FUNDACION },
      { caravanaId: 'car-7', carros: carros(7, 2), lado: LadoId.DEFENSOR, clase: ClaseCaravana.COMERCIAL },
    ] } } },
    reglas: { duracionMaximaSegundos: 1800 },
  });
}
const batalla = () => crearBatalla(ticket(), datos, SPAWNS, 600);
const carro = (b: Batalla, id: string) => b.carros!.find((c) => c.id === id)!;
const bloque = (b: Batalla, id: string) => b.bloques.find((x) => x.id === id)!;
/** Quita del campo a todos menos a `quedan`, para que no peleen. */
const soloQuedan = (b: Batalla, ...quedan: string[]) => b.bloques.forEach((x) => { if (!quedan.includes(x.id)) x.estado = 'fuera'; });
const pasos = (b: Batalla, s: number) => { for (let i = 0; i < s * 4; i++) paso(b); };
const poner = (x: Bloque, p: { x: number; y: number }) => { [x.x, x.y, x.orden] = [p.x, p.y, { quieto: true }]; };

test('cada bando tiene sus carros detrás de su placa y su círculo de llegada a 40 m de su borde', () => {
  const b = batalla();
  expect(carrosDelTicket(ticket())).toEqual([{ id: 'car-9:0', lado: 'atacante' }, { id: 'car-7:0', lado: 'defensor' }, { id: 'car-7:1', lado: 'defensor' }]);
  // el atacante huye hacia y = −1: su carro, 15 m detrás de su placa (y = −115); los del defensor, en fila a 5 m (x = ∓2,5)
  expect(b.carros!.map((c) => [c.id, c.dueno, Math.round(c.x * 10) / 10, Math.round(c.y)])).toEqual([['car-9:0', 'atacante', 0, -115], ['car-7:0', 'defensor', 2.5, 115], ['car-7:1', 'defensor', -2.5, 115]]);
  expect(b.llegadas).toEqual({ atacante: { x: 0, y: -260 }, defensor: { x: 0, y: 260 } });
  // el rectángulo en el que salen, con 5 m de margen: cada carro dentro del de su bando y fuera del otro
  expect(b.arranques!.defensor).toEqual({ x: 0, y: 115, eje: { x: 0, y: 1 }, ancho: 15, fondo: 10 });
  for (const c of b.carros!) expect([dentroDe(b.arranques![c.dueno]!, c), dentroDe(b.arranques![c.dueno === 'atacante' ? 'defensor' : 'atacante']!, c)]).toEqual([true, false]);
  // quien se une aparece en el círculo de llegada de su bando
  const una = create(IncorporacionBatallaSchema, { lado: LadoId.ATACANTE, participante: { heroeId: 'bea', esBot: false, escuadras: [esc('bea', 10)] } });
  expect(Math.round(incorporar(b, ticket(), [una], datos)[0]!.y)).toBe(-260);
});

test('el carro y el círculo de llegada que caen en agua honda se acercan a su placa hasta pisar tierra', () => {
  const b = batalla();
  // agua honda en la franja y > 110 (celdas de 10 m desde −300): los carros del defensor (y = 115) y su círculo (y = 260) caen en ella
  const n = 60, celdas = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) celdas[j * n + i] = -300 + j * 10 >= 110 ? 1 : 0;
  b.noSePisa = { lado: 600, celda: 10, n, celdas };
  alSeco(b, SPAWNS);
  expect(b.carros!.map((c) => [c.id, Math.round(c.y)])).toEqual([['car-9:0', -115], ['car-7:0', 109], ['car-7:1', 109]]);
  expect(Math.round(b.llegadas!.defensor.y)).toBe(108);
  expect(b.llegadas!.atacante).toEqual({ x: 0, y: -260 });
});

test('un carro se conquista como una bandera: más deprisa con más soldados, parado con los dos bandos y se vacía sin el que lo toma', () => {
  const b = batalla(), c = carro(b, 'car-7:0'), ana = bloque(b, 'e-ana'), bot = bloque(b, 'e-bot');
  soloQuedan(b, 'e-ana', 'e-bot');
  poner(bot, { x: 200, y: 200 });
  bot.mando = { humano: 'nadie' }; // que la IA no lo mueva
  poner(ana, c);
  pasos(b, 5);
  // 20 soldados: 3 veces más rápido, 100 % en 10 s
  expect([c.dueno, c.tomando, Math.round(c.progreso)]).toEqual(['defensor', 'atacante', 50]);
  poner(bot, c);
  pasos(b, 2);
  expect([c.disputado, Math.round(c.progreso)]).toEqual([true, 50]);
  poner(bot, { x: 200, y: 200 });
  poner(ana, { x: -200, y: 0 });
  pasos(b, 1);
  expect([c.disputado, Math.round(c.progreso)]).toEqual([false, 47]);
  poner(ana, c);
  pasos(b, 6);
  expect([c.dueno, c.tomando, c.progreso]).toEqual(['atacante', null, 0]);
});

test('el carro va adonde lo mandan a 1 m/s, se para con enemigos en su círculo y se asegura en 60 s en el círculo de su bando', () => {
  const b = batalla(), c = carro(b, 'car-9:0'), bot = bloque(b, 'e-bot');
  soloQuedan(b, 'e-ana', 'e-bot');
  bot.mando = { humano: 'nadie' };
  poner(bot, { x: 200, y: 200 });
  expect(moverCarro(b, 'ana', 'defensor', 'car-9:0', { x: 0, y: -125 })).toBe('carro_ajeno');
  expect(moverCarro(b, 'ana', 'atacante', 'car-9:0', { x: 0, y: -400 })).toBe('fuera_del_campo');
  expect(moverCarro(b, 'ana', 'atacante', 'car-9:0', { x: 0, y: -125 })).toBeNull();
  pasos(b, 5);
  expect(Math.round(c.y)).toBe(-120);
  poner(bot, c);
  pasos(b, 2);
  expect(Math.round(c.y)).toBe(-120);
  // en su círculo de llegada: 30 s, el enemigo entra y la cuenta se para, se va y sigue hasta 60
  poner(bot, { x: 200, y: 200 });
  [c.x, c.y, c.destino] = [0, -260, null];
  pasos(b, 30);
  poner(bot, { x: 20, y: -260 }); // en el círculo de llegada, fuera del círculo del carro
  pasos(b, 10);
  expect(Math.round(c.asegurando)).toBe(30);
  poner(bot, { x: 200, y: 200 });
  pasos(b, 30);
  expect(c.asegurado).toBe('atacante');
  expect(moverCarro(b, 'ana', 'atacante', 'car-9:0', { x: 0, y: 0 })).toBe('carro_asegurado');
});

test('un carro se manda por turnos: mientras uno del bando lo tiene elegido, los demás no lo cogen ni lo mueven', () => {
  const b = batalla(), c = carro(b, 'car-9:0'), p = { x: 0, y: -125 };
  elegirCarros(b, 'ana', 'atacante', ['car-9:0', 'car-7:0']);
  expect(c.tiene).toBe('ana');
  expect(carro(b, 'car-7:0').tiene).toBeUndefined(); // el del enemigo no se coge
  elegirCarros(b, 'eva', 'atacante', ['car-9:0']);
  expect(c.tiene).toBe('ana');
  expect(moverCarro(b, 'eva', 'atacante', 'car-9:0', p)).toBe('carro_ocupado');
  expect(moverCarro(b, 'ana', 'atacante', 'car-9:0', p)).toBeNull();
  // al soltarlo, lo coge otro
  elegirCarros(b, 'ana', 'atacante', []);
  expect(c.tiene).toBeUndefined();
  elegirCarros(b, 'eva', 'atacante', ['car-9:0']);
  expect(moverCarro(b, 'eva', 'atacante', 'car-9:0', p)).toBeNull();
});

test('los carros de un bando sin humanos los lleva la IA a su círculo de llegada', () => {
  const b = batalla(), c = carro(b, 'car-7:0');
  soloQuedan(b, 'e-bot');
  pasos(b, 10);
  expect(Math.round(c.y)).toBe(125);
  expect(c.destino).toEqual(b.llegadas!.defensor);
});

test('con todos los carros asegurados o con el tiempo, una caravana acaba en empate; fuera de una caravana el tiempo es del defensor', () => {
  const b = batalla();
  for (const c of b.carros!) c.asegurado = c.dueno;
  expect(final(b)).toEqual({ ganador: null, razon: 'todos_asegurados' });
  b.carros![0]!.asegurado = null;
  b.t = b.duracion;
  expect(final(b)).toEqual({ ganador: null, razon: 'tiempo_agotado' });
  // el asegurado no cambia de manos; el resto, para quien gana o, en empate, para el último que lo controló
  b.carros![1]!.dueno = 'atacante';
  b.carros![1]!.asegurado = null;
  expect(repartoDeCarros(b, null).map((c) => c.lado)).toEqual(['atacante', 'atacante', 'defensor']);
  expect(repartoDeCarros(b, 'defensor').map((c) => c.lado)).toEqual(['defensor', 'defensor', 'defensor']);
  const sinCarros = { ...b, carros: undefined, llegadas: undefined };
  expect(final(sinCarros)).toEqual({ ganador: 'defensor', razon: 'tiempo_agotado' });
});

test('el resultado lleva un objetivo por carro; el empate va sin ganador y sin derrotados, y la rendición con su razón', () => {
  const t = ticket(), a = create(BattleServerAssignmentSchema, { intentoAsignacionId: 'i' }), b = crearBatalla(t, datos, SPAWNS, 600);
  const reparto = repartoDeCarros(b, null);
  const empate = resultadoDe(t, a, [], null, 'tiempo_agotado', [], 0, 1, 'v', reparto);
  expect([empate.empate, empate.ganador, empate.razon, empate.carrosPerdidos]).toEqual([true, LadoId.LADO_NO_ESPECIFICADO, RazonVictoria.TIEMPO_AGOTADO, []]);
  expect(empate.objetivos.map((o) => [o.objetivoId, o.capturadoPor])).toEqual([['car-9:0', LadoId.ATACANTE], ['car-7:0', LadoId.DEFENSOR], ['car-7:1', LadoId.DEFENSOR]]);
  expect(empate.porHeroe.map((h) => h.derrotado)).toEqual([false, false]);
  const rinde = resultadoDe(t, a, [], 'defensor', 'rendicion', [], 0, 1, 'v', repartoDeCarros(b, 'defensor'));
  expect([rinde.empate, rinde.ganador, rinde.razon, rinde.porHeroe.map((h) => h.derrotado)]).toEqual([false, LadoId.DEFENSOR, RazonVictoria.RENDICION, [true, false]]);
  expect(resultadoDe(t, a, [], null, 'todos_asegurados', [], 0, 1, 'v', reparto).razon).toBe(RazonVictoria.TODOS_ASEGURADOS);
});

test('con números, una caravana cuenta como un exterminio: todos los carros para el que gana', () => {
  const r = resolverConNumeros(ticket(), create(BattleServerAssignmentSchema, {}), [], datos, 5000, 'v');
  const gana = r.ganador;
  expect([r.empate, r.razon]).toEqual([false, RazonVictoria.ANIQUILACION]);
  expect(r.objetivos.map((o) => o.capturadoPor)).toEqual([gana, gana, gana]);
});

/** El saqueo de una caravana (motor del 2026-12-13): los bandidos de nivel 2 atacan sin escuadras en el ticket y defiende Ana, con una comercial de 2 carros y la de fundación. */
function saqueo() {
  return create(BattleTicketSchema, {
    battleId: 'saqueo',
    atacante: {},
    defensor: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [esc('ana', 20)] }] },
    contextoEstrategico: { tipo: { case: 'saqueoCaravana', value: { campamentoId: 'ban-3', nivel: 2, caravanas: [
      { caravanaId: 'car-7', carros: carros(7, 2), lado: LadoId.DEFENSOR, clase: ClaseCaravana.COMERCIAL },
      { caravanaId: 'car-9', carros: carros(9, 1), lado: LadoId.DEFENSOR, clase: ClaseCaravana.FUNDACION },
    ] } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
}

test('el saqueo se juega con carros: los bandidos atacan, no hay empate y con el tiempo gana el defensor', () => {
  const b = crearBatalla(saqueo(), datos, SPAWNS, 600);
  // los dos bloques de bandidos del nivel 2, del lado atacante y de la IA; los tres carros, del defensor
  expect(b.bloques.filter((x) => x.nombre === 'Bandidos').map((x) => [x.lado, x.soldados, x.mando])).toEqual([['atacante', 15, { ia: 'atacante' }], ['atacante', 15, { ia: 'atacante' }]]);
  expect([b.saqueo, b.carros!.map((c) => [c.id, c.dueno])]).toEqual([true, [['car-7:0', 'defensor'], ['car-7:1', 'defensor'], ['car-9:0', 'defensor']]]);
  // todos asegurados no acaba la batalla; el tiempo, sí, y gana el defensor
  b.carros!.forEach((c) => (c.asegurado = 'defensor'));
  expect(final(b)).toBeNull();
  b.t = b.duracion;
  expect(final(b)).toEqual({ ganador: 'defensor', razon: 'tiempo_agotado' });
  // con números, el poder de los bandidos cuenta para el atacante y todos los carros son del que gana
  const r = resolverConNumeros(saqueo(), create(BattleServerAssignmentSchema, {}), [], datos, 5000, 'v');
  expect([r.empate, r.objetivos.map((o) => o.capturadoPor)]).toEqual([false, [r.ganador, r.ganador, r.ganador]]);
});

test('el cliente avisa de los carros que cambian de manos o se aseguran y dice en el fin cuántos se queda cada bando', () => {
  const c = { id: 'car-1:0', x: 0, y: 0, de: 'defensor' as const, dueno: 'defensor' as const, progreso: 0, tomando: null, disputado: false, asegurando: 0, asegurado: null };
  expect(avisosDeCarros([c], [{ ...c, dueno: 'atacante' }], 'atacante')).toEqual(['Has tomado un carro.']);
  expect(avisosDeCarros([c], [{ ...c, asegurado: 'defensor' }], 'atacante')).toEqual(['El enemigo ha asegurado un carro.']);
  expect(avisosDeCarros([c], [{ ...c, tomando: 'atacante', progreso: 10 }], 'defensor')).toEqual(['El enemigo está tomando uno de tus carros.']);
  const fin = { ganador: null, razon: 'tiempo_agotado' as const, escuadras: [], carros: [{ id: 'a', lado: 'atacante' as const }, { id: 'b', lado: 'defensor' as const }, { id: 'c', lado: 'defensor' as const }] };
  expect(textoDelFin(fin, 'atacante', 3)).toEqual({ titulo: 'Empate', detalle: 'Se acabó el tiempo: cada carro se queda con el último bando que lo controló. Te quedas con 1 carro; el enemigo, con 2. Caídos: 3.' });
  expect(textoDelFin({ ...fin, ganador: 'defensor', razon: 'rendicion' }, 'atacante', 0).titulo).toBe('Derrota');
});

test('en el servidor: cualquier jugador del bando mueve su carro y el bando se rinde con la mitad más uno de sus conectados', async () => {
  const servidor = await arrancarServidor(0, 'secreto', () => {});
  const t = create(BattleTicketSchema, {
    battleId: 'rinde',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [esc('ana', 10)] }, { heroeId: 'bea', esBot: false, escuadras: [esc('bea', 10)] }] },
    defensor: { participantes: [{ heroeId: 'bot', esBot: true, escuadras: [esc('bot', 10)] }] },
    contextoEstrategico: { tipo: { case: 'caravana', value: { caravanas: [{ caravanaId: 'car-9', carros: carros(9, 1), lado: LadoId.ATACANTE, clase: ClaseCaravana.FUNDACION }] } } },
    reglas: { duracionMaximaSegundos: 1800 },
  });
  const a = create(BattleServerAssignmentSchema, { battleId: 'rinde', tokensParticipante: [{ heroeId: 'ana', token: 't-ana' }, { heroeId: 'bea', token: 't-bea' }] });
  const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/rinde`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, t)), asignacion: b64(toBinary(BattleServerAssignmentSchema, a)), datos }));
  const jugador = (token: string) => {
    const ws = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/batalla/rinde`), yo = { ws, m: [] as Record<string, any>[], n: 0 };
    ws.on('open', () => ws.send(JSON.stringify({ v: 1, entrar: { token } })));
    ws.on('message', (d, binario) => yo.m.push(mensajeDeBatalla(d, binario)));
    return { yo, ordenar: (accion: unknown) => ws.send(JSON.stringify({ v: 1, orden: { id: ++yo.n, bloques: [], accion } })) };
  };
  const hasta = async <T>(f: () => T | undefined, ms = 10_000): Promise<T> => {
    for (const fin = Date.now() + ms; Date.now() < fin; await new Promise((r) => setTimeout(r, 20))) { const v = f(); if (v) return v; }
    throw new Error('no llegó');
  };
  const ana = jugador('t-ana'), bea = jugador('t-bea');
  const ultimo = (j: typeof ana) => [...j.yo.m].reverse().find((m) => m.paso || m.campo)?.paso ?? [...j.yo.m].reverse().find((m) => m.campo)?.campo;
  await hasta(() => ultimo(ana) && ultimo(bea));
  for (const j of [ana, bea]) j.ordenar({ listo: true });
  await hasta(() => ultimo(ana)?.fase === 'en_curso');
  // Bea mueve el carro de su bando aunque no sea de su caravana
  const antes = ultimo(bea).carros[0];
  bea.ordenar({ carro: { id: 'car-9:0', mover: { x: antes.x + 10, y: antes.y } } });
  await hasta(() => ultimo(ana).carros[0].x > antes.x + 1);
  expect(ultimo(ana).rendicion.atacante).toEqual({ votos: 0, conectados: 2 });
  // Ana sola (1 de 2) no basta; con Bea, sí
  ana.ordenar({ rendirse: true });
  await hasta(() => ultimo(ana).rendicion.atacante.votos === 1);
  await new Promise((r) => setTimeout(r, 600));
  expect(ana.yo.m.some((m) => m.fin)).toBe(false);
  // si Ana se va, su voto se va con ella: al volver entra sin votar
  ana.yo.ws.close();
  await hasta(() => ultimo(bea).rendicion.atacante.conectados === 1);
  const ana2 = jugador('t-ana');
  await hasta(() => ultimo(bea).rendicion.atacante.conectados === 2);
  expect(ultimo(bea).rendicion.atacante.votos).toBe(0);
  ana2.ordenar({ rendirse: true });
  await hasta(() => ultimo(bea).rendicion.atacante.votos === 1);
  bea.ordenar({ rendirse: true });
  const fin = await hasta(() => ana2.yo.m.find((m) => m.fin)?.fin);
  expect([fin.ganador, fin.razon, fin.carros]).toEqual(['defensor', 'rendicion', [{ id: 'car-9:0', lado: 'defensor' }]]);
  for (const ws of [ana2.yo.ws, bea.yo.ws, rele]) ws.close();
  await servidor.cerrar();
}, 30_000);
