// Dos jugadores en la misma batalla, uno en cada bando, contra el servidor de batallas de verdad (docs/Analisis_Batallas_Bandidos.md, fase 2):
// la prueba hace de relé y abre la batalla; Ana (con un mercenario de su Séquito) y Bea entran cada una con su token, solo pueden mandar lo
// suyo, dicen «listo» y se lanzan la una contra la otra en el mismo instante. Mide lo que tarda una orden en verse aplicada en un paso.
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { afterAll, expect, test } from 'vitest';
import WebSocket from 'ws';
import { BattleServerAssignmentSchema, BattleTicketSchema, MotivoSalida, SalidaBatallaSchema } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { datosDe } from '../servidor-batalla/batalla';
import { EXPULSADO, PERDIDA, VERSION, type BloqueVisto, type CampoDeBatalla, type HeroeVisto } from '../servidor-batalla/protocolo';
import { arrancarServidor } from '../servidor-batalla/servidor';
import datosJson from './plaza/datos.json';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const escuadra = (heroeId: string, n: number) => ({ squadId: `e-${heroeId}`, heroeId, tropaId: 'milicia_lanceros', efectivosAutorizados: n, nivel: 1, moral: 100n });

const servidor = await arrancarServidor(0, 'secreto', () => {});
afterAll(() => servidor.cerrar());

/** Un jugador conectado: lo último que vio, las respuestas a sus órdenes y cuándo llegó cada paso. */
function jugador(token: string, batalla = 'dos') {
  const ws = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/batalla/${batalla}`);
  const yo = { ws, campo: null as CampoDeBatalla | null, bloques: [] as BloqueVisto[], heroes: [] as HeroeVisto[], fase: '', error: '', respuestas: new Map<number, string>(), pasos: [] as { t: number; bloques: BloqueVisto[] }[] };
  ws.on('open', () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } })));
  ws.on('message', (d, binario) => {
    const m = mensajeDeBatalla(d, binario);
    if ('campo' in m) [yo.campo, yo.bloques, yo.fase, yo.heroes] = [m.campo, m.campo.bloques, m.campo.fase, m.campo.heroes ?? []];
    if ('paso' in m) {
      [yo.bloques, yo.fase] = [m.paso.bloques, m.paso.fase];
      if (m.paso.heroes) yo.heroes = m.paso.heroes;
      yo.pasos.push({ t: Date.now(), bloques: m.paso.bloques });
    }
    if ('error' in m) yo.error = m.error;
    if ('respuesta' in m) yo.respuestas.set(m.respuesta.id, 'ok' in m.respuesta ? 'ok' : m.respuesta.rechazo);
  });
  const ordenar = (id: number, bloques: string[], accion: unknown) => ws.send(JSON.stringify({ v: VERSION, orden: { id, bloques, accion } }));
  return { yo, ordenar };
}

async function hasta<T>(f: () => T | undefined | null | false, que: string, ms = 10_000): Promise<T> {
  const fin = Date.now() + ms;
  for (;;) {
    const v = f();
    if (v) return v;
    if (Date.now() > fin) throw new Error(`no llegó a tiempo: ${que}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

test('dos jugadores, uno por bando, mandan cada uno lo suyo a la vez', async () => {
  const ticket = create(BattleTicketSchema, {
    battleId: 'dos',
    atacante: { participantes: [
      { heroeId: 'ana', esBot: false, escuadras: [escuadra('ana', 15)] },
      { heroeId: 'merc', esBot: true, comandanteId: 'ana', escuadras: [escuadra('merc', 10)] },
    ] },
    defensor: { participantes: [{ heroeId: 'bea', esBot: false, escuadras: [escuadra('bea', 20)] }] },
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
  const asignacion = create(BattleServerAssignmentSchema, { battleId: 'dos', tokensParticipante: [{ heroeId: 'ana', token: 't-ana' }, { heroeId: 'bea', token: 't-bea' }] });
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/dos`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, ticket)), asignacion: b64(toBinary(BattleServerAssignmentSchema, asignacion)), datos: datosDe(datosJson as never) }));

  // Ana, que atacó, entra primero y dice «listo»: no empieza sin Bea
  const ana = jugador('t-ana');
  await hasta(() => ana.yo.campo, 'el campo de Ana');
  ana.ordenar(2, [], { listo: true });
  await new Promise((r) => setTimeout(r, 1000));
  expect(ana.yo.fase).toBe('preparacion');
  const bea = jugador('t-bea');
  const [ca, cb] = await Promise.all([hasta(() => ana.yo.campo, 'el campo de Ana'), hasta(() => bea.yo.campo, 'el campo de Bea')]);
  // cada una ve su bando y manda lo suyo: Ana, también a su mercenario
  expect([ca.lado, [...ca.tuyos].sort(), cb.lado, cb.tuyos]).toEqual(['atacante', ['e-ana', 'e-merc'], 'defensor', ['e-bea']]);
  // antes de empezar, cada una solo ve lo suyo: ni los bloques ni los héroes del otro bando
  expect([new Set(ana.yo.bloques.map((b) => b.lado)), new Set(bea.yo.bloques.map((b) => b.lado))]).toEqual([new Set(['atacante']), new Set(['defensor'])]);
  expect(ana.yo.heroes.map((h) => [h.id, h.estado])).toEqual([['ana', 'conectado'], ['merc', 'bot']]);
  expect(ana.yo.bloques.find((b) => b.id === 'e-merc')).toMatchObject({ de: 'merc', tropaId: 'milicia_lanceros', iniciales: 10, abatidos: 0, hace: 'quieto' });
  ana.ordenar(1, ['e-bea'], { alto: true });
  await hasta(() => ana.yo.respuestas.get(1), 'el rechazo');
  expect(ana.yo.respuestas.get(1)).toBe('no_es_tuyo');

  // un modo de comportamiento: la guardia es de cualquiera; la escaramuza, solo de las de tiro; y lo que no es un modo, nada. Viaja en el paso solo si se enciende
  expect(ana.yo.bloques.find((b) => b.id === 'e-merc')).not.toHaveProperty('guardia');
  ana.ordenar(4, ['e-merc'], { modo: { cual: 'guardia', activo: true } });
  ana.ordenar(5, ['e-merc'], { modo: { cual: 'escaramuza', activo: true } });
  ana.ordenar(6, ['e-merc'], { modo: { cual: 'soldados', activo: true } });
  await hasta(() => ana.yo.respuestas.get(6), 'el rechazo del modo');
  expect([4, 5, 6].map((i) => ana.yo.respuestas.get(i))).toEqual(['ok', 'modo_no_permitido', 'modo_no_permitido']);
  await hasta(() => ana.yo.bloques.find((b) => b.id === 'e-merc')?.guardia, 'la guardia en el paso');
  expect(ana.yo.bloques.find((b) => b.id === 'e-merc')).not.toHaveProperty('escaramuza');

  // Bea dice «listo» también y la batalla empieza sin esperar al plazo
  expect(ana.yo.fase).toBe('preparacion');
  bea.ordenar(2, [], { listo: true });
  await hasta(() => ana.yo.fase === 'en_curso' && bea.yo.fase === 'en_curso', 'el comienzo');
  // al empezar, ya se ve todo: los héroes del otro bando llegan en cuanto cambian
  await hasta(() => ana.yo.heroes.some((h) => h.id === 'bea' && h.estado === 'conectado') && ana.yo.bloques.some((b) => b.lado === 'defensor'), 'el enemigo a la vista');

  // a la vez, cada una contra la otra; la orden se ve aplicada (el bloque ya se mueve) en el paso siguiente
  const enviada = Date.now(), pos = (bs: BloqueVisto[], id: string) => bs.find((b) => b.id === id)!;
  const antes = { a: pos(ana.yo.bloques, 'e-ana'), b: pos(bea.yo.bloques, 'e-bea') };
  // la orden a varios la cumplen los que pueden: el bloque de Bea entre los de Ana no para a los demás
  ana.ordenar(3, ['e-bea', 'e-ana', 'e-merc'], { atacar: { bloque: 'e-bea' }, correr: true });
  bea.ordenar(3, ['e-bea'], { atacar: { bloque: 'e-ana' } });
  const movido = (j: typeof ana, id: string, de: BloqueVisto) => j.yo.pasos.find((p) => p.t >= enviada && Math.hypot(pos(p.bloques, id).x - de.x, pos(p.bloques, id).y - de.y) > 0.01);
  const [pa, pb] = await Promise.all([hasta(() => movido(ana, 'e-ana', antes.a), 'Ana en marcha'), hasta(() => movido(bea, 'e-bea', antes.b), 'Bea en marcha')]);
  expect([ana.yo.respuestas.get(3), bea.yo.respuestas.get(3)]).toEqual(['ok', 'ok']);
  // la ruta (adónde va, aquí hasta el enemigo) la ve su bando: Bea ve la suya y no la de Ana
  expect([pos(pa.bloques, 'e-ana').ruta.length, pos(pb.bloques, 'e-ana').ruta.length, pos(pb.bloques, 'e-bea').ruta.length]).toEqual([1, 0, 1]);
  // acaba en un enemigo, no en un sitio: Espacio no pinta sus hombres allí
  expect(pos(pa.bloques, 'e-ana')).not.toHaveProperty('sitioFinal');
  // a 4 pasos por segundo, una orden se aplica en el paso siguiente: menos de 250 ms, con holgura para la máquina de pruebas
  expect(Math.max(pa.t, pb.t) - enviada).toBeLessThan(600);

  // y se acercan: en dos segundos, la distancia entre las dos baja
  const d = (bs: BloqueVisto[]) => Math.hypot(pos(bs, 'e-ana').x - pos(bs, 'e-bea').x, pos(bs, 'e-ana').y - pos(bs, 'e-bea').y);
  const al = d(ana.yo.bloques);
  await new Promise((r) => setTimeout(r, 2000));
  expect(d(bea.yo.bloques)).toBeLessThan(al - 5);
  for (const ws of [ana.yo.ws, bea.yo.ws, rele]) ws.close();
}, 30_000);

test('el relé que vuelve a por una batalla que el servidor ya no tiene (se reinició) la da por perdida', async () => {
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/olvidada`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  const cierre = new Promise<number>((r) => rele.on('close', r));
  const ticket = create(BattleTicketSchema, { battleId: 'olvidada', atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [escuadra('ana', 10)] }] }, defensor: {} });
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, ticket)), asignacion: b64(toBinary(BattleServerAssignmentSchema, create(BattleServerAssignmentSchema, {}))), datos: datosDe(datosJson as never), retomar: true }));
  expect(await cierre).toBe(PERDIDA);
});

test('quien se queda sin conexión 15 s sale derrotado con sus tropas: el relé recibe su salida y ya no puede volver', async () => {
  const ticket = create(BattleTicketSchema, {
    battleId: 'corte',
    atacante: { participantes: [{ heroeId: 'ana', esBot: false, escuadras: [escuadra('ana', 15)] }] },
    defensor: { participantes: [
      { heroeId: 'bea', esBot: false, escuadras: [escuadra('bea', 20)] },
      { heroeId: 'mb', esBot: true, comandanteId: 'bea', escuadras: [escuadra('mb', 6)] },
    ] },
    contextoEstrategico: { tipo: { case: 'campamentoBandidos', value: { nivel: 1 } } },
    reglas: { duracionMaximaSegundos: 900 },
  });
  const asignacion = create(BattleServerAssignmentSchema, { battleId: 'corte', intentoAsignacionId: 'i1', tokensParticipante: [{ heroeId: 'ana', token: 'c-ana' }, { heroeId: 'bea', token: 'c-bea' }] });
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/corte`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  const salidas: string[] = [];
  rele.on('message', (d) => { const m = JSON.parse(String(d)) as { salida?: string }; if (m.salida) salidas.push(m.salida); });
  rele.send(JSON.stringify({ ticket: b64(toBinary(BattleTicketSchema, ticket)), asignacion: b64(toBinary(BattleServerAssignmentSchema, asignacion)), datos: datosDe(datosJson as never) }));

  const ana = jugador('c-ana', 'corte'), bea = jugador('c-bea', 'corte');
  await Promise.all([hasta(() => ana.yo.campo, 'el campo de Ana'), hasta(() => bea.yo.campo, 'el campo de Bea')]);
  ana.ordenar(1, [], { listo: true });
  bea.ordenar(1, [], { listo: true });
  await hasta(() => ana.yo.fase === 'en_curso', 'el comienzo');
  bea.yo.ws.close();
  // sale ella y, con ella, su mercenario: si se quedara, el motor no soltaría su columna hasta el final
  await hasta(() => salidas.length === 2, 'las salidas de Bea y su mercenario', 20_000);
  const vistas = salidas.map((x) => fromBinary(SalidaBatallaSchema, Buffer.from(x, 'base64')));
  expect(vistas.map((x) => [x.heroeId, x.motivo, x.derrotado, x.intentoAsignacionId, x.escuadras.map((e) => [e.squadId, e.supervivientes + e.muertos])])).toEqual([
    ['bea', MotivoSalida.SALIDA_DESCONEXION, true, 'i1', [['e-bea', 20]]],
    ['mb', MotivoSalida.SALIDA_DESCONEXION, true, 'i1', [['e-mb', 6]]],
  ]);
  await hasta(() => ['e-bea', 'e-mb'].every((id) => ana.yo.bloques.find((b) => b.id === id)?.estado === 'fuera'), 'los bloques de Bea y su mercenario fuera del campo');
  const vuelve = jugador('c-bea', 'corte');
  await hasta(() => vuelve.yo.error, 'la respuesta a Bea');
  expect(vuelve.yo.error).toBe(EXPULSADO);
  for (const ws of [ana.yo.ws, vuelve.yo.ws, rele]) ws.close();
}, 40_000);

test('una batalla que no se puede abrir: el relé la da por perdida y al jugador se le dice en el acto', async () => {
  const rele = new WebSocket(`ws://127.0.0.1:${servidor.puerto}/rele/rota`, { headers: { 'x-secreto-rele': 'secreto' } });
  await new Promise((r) => rele.on('open', r));
  const cierre = new Promise<number>((r) => rele.on('close', r));
  rele.send(JSON.stringify({ ticket: b64(Uint8Array.of(0xff)), asignacion: '', datos: datosDe(datosJson as never) }));
  expect(await cierre).toBe(PERDIDA);
  const { yo } = jugador('t', 'rota');
  await hasta(() => yo.error, 'el error', 2000);
  expect(yo.error).toBe('no_existe');
});
