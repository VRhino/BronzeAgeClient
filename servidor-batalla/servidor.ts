// El servidor de batallas (docs/Analisis_Batallas_Bandidos.md §4.2): un solo proceso Node, con todas las batallas a la vez y un solo
// puerto, que enruta por `battleId`. El relé entra por `/rele/<battleId>` (con el secreto `SECRETO_RELE` en la cabecera
// `x-secreto-rele`) y le pasa el ticket, la asignación y los datos de juego; los jugadores entran por `/batalla/<battleId>` con el token
// de su héroe (protocolo.ts). Las reglas (reglas.ts) corren a 4 Hz; al acabar, el resultado vuelve al relé, que se lo da al lanzador. En una
// caravana (§3.10.1) cualquier jugador mueve los carros de su bando, y el bando se rinde si lo vota la mitad más uno de sus conectados.
//
//   SECRETO_RELE=… PUERTO_BATALLAS=8790 npx tsx servidor-batalla/servidor.ts
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { create, fromBinary, toBinary } from '@bufbuild/protobuf';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  BattleResultSchema, BattleServerAssignmentSchema, BattleTicketSchema, IncorporacionBatallaSchema, MotivoSalida, SalidaBatallaSchema, TokensBatallaSchema,
  type BattleResult, type BattleServerAssignment, type BattleTicket, type IncorporacionBatalla,
} from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { hiloDeCampos } from './campoAparte';
import { etapaDePlano } from '../src/batalla/campo/fuerte';
import { arrimarTorre, cogerEscala, embestir, empujarTorre, escalarMuro, mandarPuerta, ponerMuro, ponerMuroDePlaza, PUERTA } from './muro';
import { plazaEnCampo, plazaSobreRelieve } from '../src/batalla/campo/plaza';
import { alturaDelCampo, type Campo } from '../src/batalla/campo/generador';
import { ARIETE, TORRE } from './torres';
import { ESCALA } from './escalas';
import { alSeco, bajasPorEscuadra, crearBatalla, objetivosDe, escuadrasDeLaSalida, incorporar, participantesDe, type DatosDeBatalla, PREPARACION_S, resultadoDe, VERSION_SERVIDOR } from './batalla';
import { EXPULSADO, PERDIDA, VERSION, type BloqueVisto, type CampoDeBatalla, type DelCliente, type DelServidor, type Fase, type Fin, type HeroeVisto, type Lado, type Paso, type Razon } from './protocolo';
import { empacarDesvios } from '../src/batalla/soldados';
import { sitiosDeMover } from '../src/batalla/trazo';
import { escondido, empujar, empujeDe, lanzarJabalinas, recargar, aCorrer, elegirCarros, alcanceDe, ceder, desplegar, devolverCedidos, recuperar, esDeTiro, meterEnZona, pieza, trazoValido, zonaDeDespliegue, final, fondo, formar, frente, moverCarro, ordenar, paso, freno, ponerModo, queHace, REGLAS, rutaDe, repartoDeCarros, type Batalla, type OrdenDeBloque, type RechazoDeOrden } from './reglas';
import type { AlRele, DelRele } from './rele';

/** Si no entra ningún humano del ticket, se espera esto y se juega con la IA (§3.8, decisión 2). */
const ESPERA_HUMANOS_MS = 60_000;
/** Lo que espera a un jugador desconectado antes de sacarlo derrotado con sus tropas: lo que duran los reintentos del cliente (5 cada 3 s). */
const SIN_CONEXION_MS = 15_000;
/** Un jugador que llega antes que el relé (el motor le da el token al asignar) espera su sala hasta esto. */
const ESPERA_SALA_MS = 30_000;
/** Lo que se guarda una batalla acabada, por si el relé vuelve a por su resultado. */
const CONSERVAR_MS = 60_000;

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const deB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

interface Sala {
  ticket: BattleTicket;
  asignacion: BattleServerAssignment;
  incorporaciones: IncorporacionBatalla[];
  batalla: Batalla;
  /** Los datos de juego del relé, para desplegar a los que se unen. */
  datos: DatosDeBatalla;
  spawns: { atacante: { x: number; y: number }; defensor: { x: number; y: number }; eje: { x: number; y: number }; radio: number };
  fase: Fase;
  plazo: number | null;
  inicioMs: number;
  rele: WebSocket | null;
  /** token → héroe, y la conexión de cada héroe (la última se queda el mando). */
  tokens: Map<string, string>;
  jugadores: Map<string, WebSocket>;
  /** Los que ya dijeron «listo»: cuando lo dicen todos los que están, empieza sin esperar al plazo. */
  listos: Set<string>;
  /** Los que se desconectaron, con desde cuándo: pasados `SIN_CONEXION_MS` sin volver, salen de la batalla (`expulsar`). */
  fuera: Map<string, number>;
  /** Los que salieron así: ya no entran ni cuentan en el resultado. */
  salidos: Set<string>;
  /** En una caravana, los que votan rendirse. */
  votos: Set<string>;
  fin: Fin | null;
  resultado: BattleResult | null;
  /** Los últimos héroes mandados a cada bando, para mandarlos solo cuando cambian. */
  heroesEnviados: Record<Lado, string>;
  /** Las conexiones que pidieron los gizmos (F11): solo ellas los reciben, y con alguna la batalla los anota (`Batalla.gizmos`). */
  gizmos: Set<WebSocket>;
}

/** Al centímetro: los gizmos van en cada paso, y con todos los decimales pesan el triple. */
const cm = (p: { x: number; y: number }) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });

function visto(batalla: Batalla, b: Batalla['bloques'][number], lado: Lado, gizmos = false): BloqueVisto {
  const ultima = [b.orden, ...(b.cola ?? [])].at(-1)!;
  const v: BloqueVisto = {
    id: b.id, lado: b.lado, nombre: b.nombre, x: b.x, y: b.y, rumbo: b.rumbo, frente: frente(b), fondo: fondo(b), columnas: b.columnas, formacion: b.formacion, heroe: !!b.heroe, sinFuerza: !!b.sinFuerza, ...(b.afianzada && { afianzada: true }),
    soldados: b.soldados, tier: b.tropa.tier, moral: Math.round(b.moral), estado: b.estado, tropaId: b.tropa.id, iniciales: b.iniciales, de: b.de ?? null, abatidos: Math.floor(b.abatidos ?? 0), hace: queHace(batalla, b),
    ruta: b.lado === lado ? rutaDe(batalla, b) : [], blanco: b.blanco ?? null, tiros: esDeTiro(b.tropa) ? Math.max(0, Math.ceil((b.tiros ?? b.tropa.combate.municion!) - 1e-9)) : null,
    ...(b.lado === lado && 'mover' in ultima && { sitioFinal: ultima.rumbo === undefined ? {} : { rumbo: ultima.rumbo } }),
    ...(b.guardia && { guardia: true }), ...(b.escaramuza && { escaramuza: true }), ...(b.sinVoluntad && { sinVoluntad: true }), ...(b.alChoque && { alChoque: true }), ...(b.cargaYVuelta && { cargaYVuelta: true }),
    ...(b.lado === lado && b.cedidaPor && 'humano' in b.mando && { cedida: { de: b.cedidaPor, a: b.mando.humano } }),
  };
  // los hombres que no están en su sitio (docs/Batallas_Por_Individuos.md §5.2)
  const d = b.hombres?.length === b.soldados ? empacarDesvios(v, b.hombres) : [];
  if (d.length) v.desvios = d;
  if (b.golpean?.length) v.golpean = b.golpean;
  const derribados = (b.hombres ?? []).flatMap((h, i) => ((h.aturdido ?? 0) > batalla.t ? [i] : []));
  if (derribados.length) v.derribados = derribados;
  const reasigna = (b.reasignas ?? []).filter((r) => batalla.t - r.t < 2).map(({ n, de }) => ({ n, de }));
  if (reasigna.length) v.reasigna = reasigna;
  if (b.escudoRoto) v.escudoRoto = b.escudoRoto;
  const arriba = batalla.pisos ? (b.hombres ?? []).flatMap((h, i) => ((h.piso ?? 1) & 2 ? [i] : [])) : [];
  if (arriba.length) v.arriba = arriba;
  if (b.empujeEspera) [v.empujeEspera, v.empujeTotal] = [Math.round(b.empujeEspera * 10) / 10, empujeDe(b.tropa).espera];
  if (b.empujon !== undefined && b.empujon < empujeDe(b.tropa).aturde) v.empujon = Math.round(b.empujon * 100) / 100;
  if (b.disparos?.length) v.disparos = b.disparos.map((d) => ({ ...d, ...cm(d), vuela: Math.round(d.vuela * 1000) / 1000 }));
  if (gizmos) v.gizmos = { ruta: rutaDe(batalla, b).map(cm), rastro: (b.rastro ?? []).map(cm), metas: (b.metas ?? []).map((m) => ({ ...cm(m), rastro: m.rastro })), rezago: Math.round((b.rezago ?? 0) * 100) / 100, freno: Math.round(freno(b) * 100) / 100,
    golpes: (b.golpes ?? []).map((g) => ({ i: g.i, ...cm(g) })), alcance: alcanceDe(b),
    vuelos: (batalla.vuelos ?? []).filter((q) => q.de === b).map((q) => { const o = cm(q.desde); return { x0: o.x, y0: o.y, ...cm(q.hasta), alto: q.alto, acierta: !!q.hombre }; }) };
  return v;
}

const enviar = (ws: WebSocket | null | undefined, m: DelServidor | AlRele | string | Buffer) => {
  if (ws && ws.readyState === ws.OPEN) ws.send(typeof m === 'string' || Buffer.isBuffer(m) ? m : JSON.stringify(m));
};

/** Un mensaje al jugador, ya en JSON: si pasa de 1 KB va comprimido (deflate-raw, nivel 1) y en binario; los cortos, tal cual. Se comprime una vez y se
 * manda el mismo a todos: un paso de 15 contra 15 pasa de ~19 KB a ~1,7 KB (prueba de carga, 2026-12-14). Al relé no: lee texto. */
const empaquetar = (m: DelServidor): string | Buffer => {
  const texto = JSON.stringify(m);
  return texto.length > 1024 ? deflateRawSync(texto, { level: 1 }) : texto;
};

/** Arranca el servidor en `puerto` (0: uno libre). Devuelve el puerto y cómo pararlo. `conGizmos`: atiende a quien pide los gizmos (F11); solo la
 * mesa de pruebas, porque enseñan el camino y las metas de las escuadras enemigas (Víctor, 2026-12-16). */
export async function arrancarServidor(puerto: number, secreto: string, registro: (s: string) => void = console.log, conGizmos = false): Promise<{ puerto: number; cerrar: () => Promise<void> }> {
  const salas = new Map<string, Sala>();
  /** Las que no se pudieron abrir: a sus jugadores se les dice en el acto, sin esperar a que lleguen. */
  const fallidas = new Set<string>();
  const campos = hiloDeCampos();
  /** Lo del relé de cada batalla, en orden: abrir una sala espera a su campo y lo que llega mientras va detrás. */
  const colas = new Map<string, Promise<void>>();

  const ladoDe = (sala: Sala, heroe: string): Lado => participantesDe(sala.ticket, sala.incorporaciones).find((x) => x.p.heroeId === heroe)?.lado ?? 'atacante';

  /** Lo que ve `heroe` al entrar: el campo, su bando, sus bloques y sus formaciones; en una caravana, los círculos de llegada. */
  function campoPara(sala: Sala, heroe: string): CampoDeBatalla {
    const lado = ladoDe(sala, heroe), l = sala.batalla.llegadas, radio = REGLAS.carro.llegada;
    const suyos = sala.batalla.bloques.filter((b) => 'humano' in b.mando && b.mando.humano === heroe);
    return {
      ...pasoDe(sala, lado), heroes: heroesDe(sala, lado), tipo: sala.ticket.contextoEstrategico?.tipo.case ?? '', spawns: sala.spawns, jugable: sala.batalla.jugable, heroe, lado,
      tuyos: suyos.map((b) => b.id), formaciones: Object.fromEntries(suyos.map((b) => [b.id, b.permitidas])), despliegue: zonaDeDespliegue(sala.batalla, lado, sala.spawns[lado]), arranques: sala.batalla.arranques ?? null,
      // en el rescate de un campamento de bandidos, el círculo de casa del carro robado
      llegadas: l ? { atacante: { ...l.atacante, radio }, defensor: { ...l.defensor, radio } } : sala.batalla.casa ? { atacante: { ...sala.batalla.casa, radio: REGLAS.carro.casa } } : null, radioCarro: REGLAS.carro.radio,
    };
  }

  /** El paso que ve el bando `lado`: antes de empezar, sin nada del enemigo (ni sus bloques, ni sus carros, ni sus héroes), y nunca sus escondidos; con `gizmos`, los de cada bloque. */
  const pasoDe = (s: Sala, lado: Lado, gizmos = false): Paso => ({
    fase: s.fase, plazo: s.plazo, bloques: s.batalla.bloques.filter((b) => b.lado === lado || ((s.fase === 'en_curso' || s.fase === 'acabada') && !escondido(b))).map((b) => visto(s.batalla, b, lado, gizmos)),
    suministros: (s.batalla.suministros ?? []).map((x) => ({ ...x, progreso: Math.round(x.progreso), radio: REGLAS.suministro.radio })),
    banderas: (s.batalla.banderas ?? []).map((x) => ({ ...x, progreso: Math.round(x.progreso), radio: REGLAS.bandera.radio })),
    carros: (s.batalla.carros ?? []).filter((c) => s.fase === 'en_curso' || s.fase === 'acabada' || c.de === lado).map((c) => ({ id: c.id, x: c.x, y: c.y, de: c.de, dueno: c.dueno, progreso: Math.round(c.progreso), tomando: c.tomando, disputado: c.disputado, asegurando: Math.floor(c.asegurando), asegurado: c.asegurado, ...(c.tiene && { tiene: c.tiene }), ...(c.huye && c.asegurado && c.de === 'defensor' && { escapado: true as const }) })),
    rendicion: s.batalla.llegadas && !s.batalla.saqueo ? { atacante: rendicion(s, 'atacante'), defensor: rendicion(s, 'defensor') } : null,
    ...(s.batalla.escalas && { escalas: s.batalla.escalas.map((e) => ({ id: e.id, x: e.x, y: e.y, rumbo: e.rumbo, estado: e.estado, caidas: e.caidas, ...(e.lleva && { lleva: e.lleva }), ...(e.sitio && { sitio: e.sitio }),
      ...(e.estado === 'apoyando' && { apoyo: Math.round((e.t / ESCALA.apoyar) * 100) / 100 }), ...(e.estado === 'puesta' && e.t > 0 && { empuje: Math.round((e.t / ESCALA.tirar) * 100) / 100 }) })) }),
    ...(s.batalla.torres?.length && { torres: s.batalla.torres.map((t) => ({ id: t.id, x: t.x, y: t.y, rumbo: t.rumbo, estado: t.estado, vida: Math.round((t.vida / (t.ariete ? ARIETE.vida : TORRE.vida)) * 100) / 100, ...(t.lleva && { lleva: t.lleva }), ...(t.sitio !== undefined && { sitio: t.sitio }), ...(t.ariete && { ariete: true as const }), ...(t.golpea && { golpea: true as const }) })) }),
    ...(s.batalla.estacas?.length && { estacas: s.batalla.estacas.filter((e) => e.vida <= 0).map((e) => e.celda) }),
    ...(s.batalla.puertas && { puertas: s.batalla.puertas.map((p) => ({ id: p.id, nombre: p.nombre, x: p.hoja.x, y: p.hoja.y, abierta: p.abierta, rota: p.rota, dueno: p.dueno, ...(p.toma && { toma: { lado: p.toma.lado, progreso: Math.round((p.toma.t / PUERTA.toma) * 100) / 100 } }) })) }),
  });

  /** Los héroes de la batalla, con su estado (las filas del Tab); antes de empezar, solo los del bando `lado`. */
  function heroesDe(s: Sala, lado: Lado): HeroeVisto[] {
    const unidos = new Set(s.incorporaciones.flatMap((i) => (i.participante ? [i.participante.heroeId] : [])));
    return participantesDe(s.ticket, s.incorporaciones)
      .filter((x) => s.fase === 'en_curso' || s.fase === 'acabada' || x.lado === lado)
      .map(({ lado: l, p }) => ({
        id: p.heroeId, lado: l, nombre: p.heroe?.displayName || 'Héroe', clase: p.heroe?.classDefinitionId ?? '', nivel: p.heroe?.nivel ?? 0, faccionId: p.faccionId ?? null,
        estado: s.salidos.has(p.heroeId) ? 'salio' : p.esBot ? 'bot' : s.jugadores.has(p.heroeId) ? 'conectado' : 'sin_conexion', unido: unidos.has(p.heroeId),
      }));
  }

  /** Los votos de rendición de un bando y sus jugadores conectados. */
  function rendicion(s: Sala, lado: Lado): { votos: number; conectados: number } {
    const conectados = [...s.jugadores.keys()].filter((h) => !s.salidos.has(h) && ladoDe(s, h) === lado);
    return { votos: conectados.filter((h) => s.votos.has(h)).length, conectados: conectados.length };
  }

  async function abrir(id: string, m: Extract<DelRele, { ticket: string }>, rele: WebSocket): Promise<Sala> {
    const ticket = fromBinary(BattleTicketSchema, deB64(m.ticket)), asignacion = fromBinary(BattleServerAssignmentSchema, deB64(m.asignacion));
    const campo = await campos.campo(deB64(m.ticket));
    if (!campo.spawns) throw new Error('el campo no tiene sitio para los spawns');
    const sala: Sala = {
      ticket, asignacion, incorporaciones: [], batalla: crearBatalla(ticket, m.datos, campo.spawns, campo.jugable), datos: m.datos, spawns: campo.spawns,
      fase: 'esperando', plazo: Date.now() + ESPERA_HUMANOS_MS, inicioMs: Date.now(), rele,
      tokens: new Map(asignacion.tokensParticipante.map((t) => [t.token, t.heroeId])), jugadores: new Map(), listos: new Set(), fuera: new Map(), salidos: new Set(), votos: new Set(), fin: null, resultado: null, heroesEnviados: { atacante: '', defensor: '' }, gizmos: new Set(),
    };
    salas.set(id, sala);
    // el mismo campo que pinta el cliente: lo que se ve como agua honda o acantilado no se pisa (§3.1)
    sala.batalla.noSePisa = campo.noSePisa;
    sala.batalla.solidos = campo.solidos;
    alSeco(sala.batalla, campo.spawns);
    // el muro de piedra, en el fuerte y la ciudadela; la atalaya tiene empalizada
    const etapa = etapaDePlano(ticket);
    // y el de la plaza de un asedio, con su empalizada o su muro (`campo/plaza.ts`)
    const plaza = plazaEnCampo(ticket, campo.spawns);
    if (etapa === 2 || etapa === 3) ponerMuro(sala.batalla, campo.spawns, etapa);
    else if (plaza?.nivel) ponerMuroDePlaza(sala.batalla, campo.relieve ? plazaSobreRelieve(plaza, (x, y) => alturaDelCampo(campo.relieve as Campo, x, y)) : plaza);
    registro(`${id}: abierta (${campo.tipo}, ${sala.batalla.bloques.length} bloques, ${sala.tokens.size} humanos)`);
    return sala;
  }

  async function delRele(id: string, ws: WebSocket, texto: string): Promise<void> {
    const m = JSON.parse(texto) as DelRele;
    let sala = salas.get(id);
    if ('ticket' in m) {
      // el relé que vuelve a por una batalla que este servidor no tiene (se reinició): perdida, y el relé sale sin resultado
      if (!sala && m.retomar) return ws.close(PERDIDA, 'perdida');
      if (!sala) {
        try {
          sala = await abrir(id, m, ws);
        } catch (e) {
          // el relé saca a los héroes sin castigo
          salas.delete(id);
          fallidas.add(id);
          ws.close(PERDIDA, 'perdida');
          throw e;
        }
      }
      sala.rele = ws;
      // un relé que vuelve a entrar con la batalla ya acabada: su resultado otra vez
      if (sala.resultado) enviar(ws, { resultado: b64(toBinary(BattleResultSchema, sala.resultado)) });
    } else if (!sala) return;
    else if ('incorporacion' in m) {
      sala.incorporaciones.push(fromBinary(IncorporacionBatallaSchema, deB64(m.incorporacion)));
      if (sala.fin) return;
      // los que se unen entran por el borde de su bando, o junto a los suyos si aún no ha empezado; a quien ya está y recibe bloques (un
      // comandante y su mercenario), su campo otra vez
      const nuevos = incorporar(sala.batalla, sala.ticket, sala.incorporaciones, sala.datos, sala.fase === 'en_curso' ? undefined : sala.spawns, sala.spawns);
      registro(`${id}: se unen ${nuevos.length} bloques`);
      for (const h of new Set(nuevos.flatMap((b) => ('humano' in b.mando ? [b.mando.humano] : [])))) enviar(sala.jugadores.get(h), empaquetar({ v: VERSION, campo: campoPara(sala, h) }));
    }
    else for (const t of fromBinary(TokensBatallaSchema, deB64(m.tokens)).tokensParticipante) sala.tokens.set(t.token, t.heroeId);
  }

  function delJugador(id: string, ws: WebSocket, texto: string, quien: { heroe: string | null }, espera = 0): void {
    const sala = salas.get(id);
    let m: DelCliente;
    try {
      m = JSON.parse(texto) as DelCliente;
    } catch {
      return;
    }
    if (!sala) {
      if (!fallidas.has(id) && espera < ESPERA_SALA_MS) setTimeout(() => delJugador(id, ws, texto, quien, espera + 250), 250);
      else enviar(ws, { v: VERSION, error: 'no_existe' });
      return;
    }
    if ('entrar' in m) {
      const heroe = sala.tokens.get(m.entrar.token);
      if (!heroe) return enviar(ws, { v: VERSION, error: 'token_invalido' });
      if (sala.salidos.has(heroe)) return enviar(ws, { v: VERSION, error: EXPULSADO });
      quien.heroe = heroe;
      const antes = sala.jugadores.get(heroe);
      if (antes && antes !== ws) antes.close(4000, 'otra conexión');
      sala.jugadores.set(heroe, ws);
      sala.fuera.delete(heroe);
      if (sala.fase === 'esperando') [sala.fase, sala.plazo] = ['preparacion', Date.now() + PREPARACION_S * 1000];
      const campo = campoPara(sala, heroe);
      registro(`${id}: entra ${heroe} (${campo.tuyos.length} bloques)`);
      enviar(ws, empaquetar({ v: VERSION, campo }));
      if (sala.fin) enviar(ws, { v: VERSION, fin: sala.fin });
      return;
    }
    if (!quien.heroe) return enviar(ws, { v: VERSION, error: 'sin_entrar' });
    if ('gizmos' in m) {
      if (!conGizmos) return;
      if (m.gizmos === true) sala.gizmos.add(ws);
      else sala.gizmos.delete(ws);
      sala.batalla.gizmos = sala.gizmos.size > 0;
      return;
    }
    const o = m.orden;
    if (sala.fin) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo: 'acabada' } });
    const a = o.accion;
    if ('carro' in a) {
      const rechazo = sala.fase === 'en_curso' ? moverCarro(sala.batalla, quien.heroe, ladoDe(sala, quien.heroe), a.carro.id, a.carro.mover) : 'no_existe';
      return enviar(ws, { v: VERSION, respuesta: rechazo ? { id: o.id, rechazo } : { id: o.id, ok: true } });
    }
    // los carros que tiene elegidos el jugador: los coge si están libres y suelta los que deja
    if ('carros' in a) {
      if (!Array.isArray(a.carros) || a.carros.some((x) => typeof x !== 'string')) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo: 'orden_invalida' } });
      elegirCarros(sala.batalla, quien.heroe, ladoDe(sala, quien.heroe), a.carros);
      return enviar(ws, { v: VERSION, respuesta: { id: o.id, ok: true } });
    }
    if ('puerta' in a) {
      const rechazo = sala.fase === 'en_curso' && typeof a.puerta?.id === 'string' ? mandarPuerta(sala.batalla, ladoDe(sala, quien.heroe), a.puerta.id, a.puerta.abrir === true) : 'no_existe';
      return enviar(ws, { v: VERSION, respuesta: rechazo ? { id: o.id, rechazo } : { id: o.id, ok: true } });
    }
    if ('rendirse' in a) {
      if (!sala.batalla.llegadas || sala.batalla.saqueo) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo: 'sin_carros' } });
      if (a.rendirse) sala.votos.add(quien.heroe);
      else sala.votos.delete(quien.heroe);
      return enviar(ws, { v: VERSION, respuesta: { id: o.id, ok: true } });
    }
    if ('listo' in a) {
      sala.listos.add(quien.heroe);
      if (sala.fase === 'preparacion' && todosListos(sala)) empezar(sala);
      return enviar(ws, { v: VERSION, respuesta: { id: o.id, ok: true } });
    }
    // ceder el mando a un aliado (un humano de tu bando que está en la batalla), recuperarlo o devolverlo: a los dos, su campo otra vez (sus `tuyos` cambian)
    if ('ceder' in a || 'recuperar' in a) {
      const h = quien.heroe, aliado = 'ceder' in a ? String(a.ceder?.a) : null;
      const vale = !aliado || (aliado !== h && sala.jugadores.has(aliado) && !sala.salidos.has(aliado) && participantesDe(sala.ticket, sala.incorporaciones).some((x) => x.p.heroeId === aliado && !x.p.esBot && x.lado === ladoDe(sala, h)));
      if (!vale) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo: 'no_es_aliado' } });
      let rechazo: RechazoDeOrden | null = null;
      const tocados = new Set<string>();
      for (const id of o.bloques) {
        const b = sala.batalla.bloques.find((x) => x.id === id), antes = b && 'humano' in b.mando ? b.mando.humano : null;
        const r = aliado ? ceder(sala.batalla, h, id, aliado) : recuperar(sala.batalla, h, id);
        if (r) rechazo ??= r;
        else if (b && antes && 'humano' in b.mando) tocados.add(antes).add(b.mando.humano);
      }
      for (const x of tocados) enviar(sala.jugadores.get(x), empaquetar({ v: VERSION, campo: campoPara(sala, x) }));
      return enviar(ws, { v: VERSION, respuesta: tocados.size || !rechazo ? { id: o.id, ok: true } : { id: o.id, rechazo } });
    }
    if ('formacion' in a) {
      for (const b of o.bloques) {
        const rechazo = formar(sala.batalla, quien.heroe, b, String(a.formacion));
        if (rechazo) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo } });
      }
      return enviar(ws, { v: VERSION, respuesta: { id: o.id, ok: true } });
    }
    // a varios elegidos: la cumplen los que pueden (uno que huye no para a los demás); se rechaza solo si no la cumple ninguno
    const aTodos = (cada: (bloque: string) => RechazoDeOrden | null) => {
      let rechazo: RechazoDeOrden | null = null, cumplen = 0;
      for (const b of o.bloques) {
        const r = cada(b);
        if (r) rechazo ??= r;
        else cumplen++;
      }
      enviar(ws, { v: VERSION, respuesta: cumplen || !rechazo ? { id: o.id, ok: true } : { id: o.id, rechazo } });
    };
    if ('aLaCarrera' in a) return aTodos((b) => aCorrer(sala.batalla, quien.heroe!, b, a.aLaCarrera));
    if ('jabalinas' in a) return aTodos((b) => lanzarJabalinas(sala.batalla, quien.heroe!, b));
    if ('recargar' in a) return aTodos((b) => recargar(sala.batalla, quien.heroe!, b));
    if ('empujar' in a) return aTodos((b) => empujar(sala.batalla, quien.heroe!, b));
    if ('modo' in a) return aTodos((b) => ponerModo(sala.batalla, quien.heroe!, b, a.modo?.cual, a.modo?.activo));
    if ('coger' in a) return aTodos((b) => (sala.fase !== 'en_curso' ? 'orden_invalida' : a.coger?.torre !== undefined ? empujarTorre(sala.batalla, quien.heroe!, b, String(a.coger.torre), a.correr === true) : cogerEscala(sala.batalla, quien.heroe!, b, String(a.coger?.escala), a.correr === true)));
    if ('arrimar' in a) return aTodos((b) => (sala.fase !== 'en_curso' ? 'orden_invalida' : typeof a.arrimar?.puerta === 'string' ? embestir(sala.batalla, quien.heroe!, b, a.arrimar.puerta) : Number.isInteger(a.arrimar?.sitio) ? arrimarTorre(sala.batalla, quien.heroe!, b, a.arrimar.sitio!) : 'orden_invalida'));
    if ('escalar' in a) {
      const p = { x: Number(a.escalar?.x), y: Number(a.escalar?.y) };
      return aTodos((b) => (sala.fase === 'en_curso' && Number.isFinite(p.x) && Number.isFinite(p.y) ? escalarMuro(sala.batalla, quien.heroe!, b, p) : 'orden_invalida'));
    }
    const correr = 'alto' in a || 'retirada' in a ? false : a.correr === true, encadenar = ('mover' in a || 'atacar' in a) && a.encadenar === true;
    // el trazo (rumbo y frente) se valida entero antes de repartir nada: con un NaN las cuentas salen mal
    if ('mover' in a && !trazoValido(a)) return enviar(ws, { v: VERSION, respuesta: { id: o.id, rechazo: 'orden_invalida' } });
    const orden: OrdenDeBloque = 'mover' in a ? { mover: a.mover, correr, rumbo: a.rumbo, ...(a.piso === 2 && { piso: 2 }) } : 'atacar' in a ? { atacar: a.atacar.bloque, correr, ...(a.cuerpo && { cuerpo: true }) } : 'retirada' in a ? { retirada: true } : { quieto: true };
    // varios bloques a un punto, o un trazo: cada uno a su sitio, guardando la forma o a lo largo de la línea (fuera del campo, la orden tal cual, que se rechaza)
    // shortcut: con Mayús y varios bloques, los sitios se calculan desde donde están ahora y no desde el final de su ruta; con el último punto de cada uno si hace falta
    const j = sala.batalla.jugable / 2, juntos = o.bloques.flatMap((id) => sala.batalla.bloques.filter((b) => b.id === id));
    const fila = 'mover' in a && Number.isFinite(a.mover.x) && Number.isFinite(a.mover.y) && Math.abs(a.mover.x) <= j && Math.abs(a.mover.y) <= j ? sitiosDeMover(juntos.map(pieza), a, j - 1) : null;
    const suLado = ladoDe(sala, quien.heroe);
    const zona = zonaDeDespliegue(sala.batalla, suLado, sala.spawns[suLado]);
    if (fila && sala.fase !== 'en_curso') meterEnZona(fila, zona);
    aTodos((b) => {
      const sitio = fila?.get(b);
      // antes de empezar, mover despliega
      const forma = { rumbo: 'mover' in a ? a.rumbo : undefined, columnas: sitio?.columnas };
      return sala.fase !== 'en_curso' && 'mover' in a ? desplegar(sala.batalla, quien.heroe!, b, sitio ?? a.mover, zona, forma) : ordenar(sala.batalla, quien.heroe!, b, sitio && 'mover' in orden ? { ...orden, mover: { x: sitio.x, y: sitio.y }, columnas: sitio.columnas } : orden, encadenar);
    });
  }

  /** ¿Puede empezar antes del plazo? Solo si han entrado todos los humanos con token y todos dicen «listo»: nunca sin el atacado. */
  function todosListos(s: Sala): boolean {
    return [...new Set(s.tokens.values())].every((h) => s.salidos.has(h) || (s.jugadores.has(h) && s.listos.has(h)));
  }

  /** `h` agotó sus reintentos: sale derrotado, herido y con todas sus tropas, con las bajas de hasta ahora (`SALIDA_DESCONEXION`, §8.4); con
   * él, los mercenarios de su Séquito que manda: si se quedaran, el motor no soltaría la columna, que es la de todos, hasta el final. Todos
   * sus bloques dejan el campo. */
  // shortcut: sin relé conectado en ese instante, la salida no llega al motor y el héroe cuenta como derrotado en el resultado; con una cola de salidas en la sala, reenviarla al volver el relé
  function expulsar(s: Sala, id: string, h: string): void {
    s.fuera.delete(h);
    const quienes = [h, ...participantesDe(s.ticket, s.incorporaciones).filter(({ p }) => p.comandanteId === h && !s.salidos.has(p.heroeId)).map(({ p }) => p.heroeId)];
    for (const q of quienes) {
      s.salidos.add(q);
      const escuadras = escuadrasDeLaSalida(s.ticket, s.incorporaciones, s.batalla, q), suyas = new Set(escuadras.map((e) => e.squadId));
      for (const b of s.batalla.bloques) if (b.squadId ? suyas.has(b.squadId) : b.id === `heroe-${q}`) b.estado = 'fuera';
      const salida = create(SalidaBatallaSchema, {
        schemaVersion: 1, battleId: s.ticket.battleId, ticketRevision: s.ticket.ticketRevision, intentoAsignacionId: s.asignacion.intentoAsignacionId,
        heroeId: q, motivo: MotivoSalida.SALIDA_DESCONEXION, derrotado: true, escuadras,
      });
      enviar(s.rele, { salida: b64(toBinary(SalidaBatallaSchema, salida)) });
    }
    registro(`${id}: ${h} sin conexión: sale derrotado con ${quienes.length - 1} mercenarios`);
  }

  function empezar(s: Sala): void {
    [s.fase, s.plazo] = ['en_curso', Date.now() + s.batalla.duracion * 1000];
  }

  function acabar(id: string, sala: Sala, ganador: Lado | null, razon: Razon): void {
    const escuadras = bajasPorEscuadra(sala.ticket, sala.incorporaciones, sala.batalla, sala.salidos), carros = repartoDeCarros(sala.batalla, ganador);
    sala.fin = { ganador, razon, escuadras, carros };
    [sala.fase, sala.plazo] = ['acabada', null];
    sala.resultado = resultadoDe(sala.ticket, sala.asignacion, sala.incorporaciones, ganador, razon, escuadras, sala.inicioMs, Date.now(), VERSION_SERVIDOR, objetivosDe(sala.batalla, carros), sala.salidos);
    registro(`${id}: acabada, ${ganador ? `gana el ${ganador}` : 'empate'} (${razon}, ${Math.round(sala.batalla.t)} s)`);
    for (const ws of sala.jugadores.values()) enviar(ws, { v: VERSION, fin: sala.fin });
    enviar(sala.rele, { resultado: b64(toBinary(BattleResultSchema, sala.resultado)) });
    setTimeout(() => {
      salas.delete(id);
      colas.delete(id);
    }, CONSERVAR_MS).unref();
  }

  const reloj = setInterval(() => {
    const ahora = Date.now();
    for (const [id, s] of salas) {
      if (s.fin) continue;
      let f: ReturnType<typeof final> = null;
      for (const [h, desde] of s.fuera) if (ahora - desde >= SIN_CONEXION_MS) expulsar(s, id, h);
      if (s.fase === 'esperando' && ahora >= s.plazo!) [s.fase, s.plazo] = ['preparacion', ahora + PREPARACION_S * 1000];
      else if (s.fase === 'preparacion' && (ahora >= s.plazo! || todosListos(s))) empezar(s);
      else if (s.fase === 'en_curso') {
        paso(s.batalla, REGLAS.paso);
        // se rinde el bando que lo vota la mitad más uno de sus conectados (la IA no vota: un bando sin nadie conectado no se rinde)
        const rinde = s.batalla.llegadas && !s.batalla.saqueo && (['atacante', 'defensor'] as const).find((l) => { const r = rendicion(s, l); return r.conectados > 0 && r.votos > r.conectados / 2; });
        f = rinde ? { ganador: rinde === 'atacante' ? 'defensor' : 'atacante', razon: 'rendicion' } : final(s.batalla);
      }
      // también el último paso, antes del final: así se ve cómo acaba (la huida del último bloque)
      // un paso por bando: antes de empezar, sin el enemigo; en combate, con la ruta (la cola de órdenes) solo de los tuyos. Los héroes, solo cuando cambian.
      // Se pasa a JSON y se comprime una vez por bando, no una por jugador.
      const lados = new Map(participantesDe(s.ticket, s.incorporaciones).map((x) => [x.p.heroeId, x.lado]));
      for (const lado of ['atacante', 'defensor'] as const) {
        const heroes = heroesDe(s, lado), texto = JSON.stringify(heroes), cambian = texto !== s.heroesEnviados[lado];
        s.heroesEnviados[lado] = texto;
        const m = empaquetar({ v: VERSION, paso: { ...pasoDe(s, lado), ...(cambian ? { heroes } : {}) } });
        // con los gizmos, otro paso: solo si alguien de este bando los pidió
        let conGizmos: string | Buffer | null = null;
        for (const [h, ws] of s.jugadores) if ((lados.get(h) ?? 'atacante') === lado) enviar(ws, s.gizmos.has(ws) ? (conGizmos ??= empaquetar({ v: VERSION, paso: { ...pasoDe(s, lado, true), ...(cambian ? { heroes } : {}) } })) : m);
      }
      if (f) acabar(id, s, f.ganador, f.razon);
    }
  }, REGLAS.paso * 1000);

  const http = createServer((_, res) => res.writeHead(404).end());
  const wss = new WebSocketServer({ noServer: true });
  http.on('upgrade', (req, socket, cabeza) => {
    const [, ruta, id] = (req.url ?? '').split('?')[0]!.split('/');
    const rele = ruta === 'rele' && req.headers['x-secreto-rele'] === secreto;
    if (!id || (!rele && ruta !== 'batalla')) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, cabeza, (ws) => {
      const quien = { heroe: null as string | null };
      ws.on('message', (d) => {
        try {
          if (rele) colas.set(id, (colas.get(id) ?? Promise.resolve()).then(() => delRele(id, ws, String(d))).catch((e) => registro(`${id}: ${e instanceof Error ? e.message : String(e)}`)));
          else delJugador(id, ws, String(d), quien);
        } catch (e) {
          registro(`${id}: ${e instanceof Error ? e.message : String(e)}`);
        }
      });
      ws.on('close', () => {
        const s = salas.get(id);
        if (s?.gizmos.delete(ws)) s.batalla.gizmos = s.gizmos.size > 0;
        if (s && quien.heroe && s.jugadores.get(quien.heroe) === ws) {
          s.jugadores.delete(quien.heroe);
          s.fuera.set(quien.heroe, Date.now());
          // los carros que movía se quedan quietos, de su bando, hasta que otro los mueva
          for (const c of s.batalla.carros ?? []) if (c.movidoPor === quien.heroe) [c.destino, c.movidoPor] = [null, null];
          // y los que tenía elegidos quedan libres para otro
          elegirCarros(s.batalla, quien.heroe, ladoDe(s, quien.heroe), []);
          // y su voto de rendición se va con él: al volver, su botón empieza sin votar
          s.votos.delete(quien.heroe);
          // y lo que le habían cedido vuelve al momento a sus dueños (Víctor, 2026-12-16)
          for (const d of devolverCedidos(s.batalla, quien.heroe)) enviar(s.jugadores.get(d), empaquetar({ v: VERSION, campo: campoPara(s, d) }));
        }
      });
    });
  });
  await new Promise<void>((ok) => http.listen(puerto, ok));
  const real = (http.address() as { port: number }).port;
  return {
    puerto: real,
    cerrar: async () => {
      clearInterval(reloj);
      await campos.cerrar();
      for (const c of wss.clients) c.terminate();
      await new Promise((ok) => http.close(ok));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const secreto = process.env.SECRETO_RELE;
  if (!secreto) {
    console.error('falta SECRETO_RELE');
    process.exit(2);
  }
  const { puerto } = await arrancarServidor(Number(process.env.PUERTO_BATALLAS ?? 8790), secreto);
  console.log(`servidor de batallas en ws://localhost:${puerto} (/rele/<battleId> y /batalla/<battleId>)`);
}
