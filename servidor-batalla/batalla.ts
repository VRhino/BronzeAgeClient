// Del ticket a la batalla y de la batalla al resultado (docs/Analisis_Batallas_Bandidos.md §3.1, §3.8 y §3.9): quién manda cada bloque,
// el despliegue automático de la fase 0 y el `BattleResult` que pasa el checklist del motor (Batalla_Unity_Ciclo §8.5).
import { create } from '@bufbuild/protobuf';
import {
  BattleResultSchema, LadoId, MotivoSalida, RazonVictoria, SalidaBatallaSchema,
  type BattleParticipantSnapshot, type BattleResult, type SalidaBatalla, type BattleServerAssignment, type BattleTicket, type IncorporacionBatalla, type SquadSnapshot,
} from '../src/contrato/gen/bronzeage/v1/battle_pb';
import type { Spawns } from '../src/batalla/campo/generador';
import type { Lado } from './protocolo';
import { azarDe, columnasPara, frente, SIN_TECNOLOGIA, type Batalla, type Bloque, type Mando, type Tropa } from './reglas';

/** Quién resolvió la batalla, en `BattleResult.version_servidor`. */
export const VERSION_SERVIDOR = 'bronzeage-client-batallas 0';

/** Lo que el servidor de batallas necesita de los datos de juego del motor (`GET /v1/datos`). */
export interface DatosDeBatalla {
  tropas: Tropa[];
  varianza: number;
  poderPorHeroe: number;
  porNivel: number;
  /** Los campamentos de bandidos por nivel: su poder y sus hombres. */
  bandidos: Record<string, { poder: number; unidades: number }>;
  /** La parte de los carros de una caravana que pierde su dueño si gana el atacante (la mitad, hacia arriba). */
  fraccionCarrosPerdidos: number;
}

/** El subconjunto de `/v1/datos` que usan las batallas. */
export function datosDe(json: { documentos: Record<string, Record<string, unknown>> }): DatosDeBatalla {
  const d = json.documentos, militar = d.Combate!.MILITAR as { varianzaCombate: number; poderPorHeroe: number; bonusPoderPorNivelEscuadra: number };
  return {
    tropas: d.Heroe_Y_Tropa!.TROPAS_RECLUTABLES as Tropa[],
    varianza: militar.varianzaCombate,
    poderPorHeroe: militar.poderPorHeroe,
    porNivel: militar.bonusPoderPorNivelEscuadra,
    bandidos: (d.Generacion_Del_Mundo!.CAMPAMENTOS_BANDIDOS as { niveles: DatosDeBatalla['bandidos'] }).niveles,
    fraccionCarrosPerdidos: (d.Combate!.COMBATE_NUMERICO as { fraccionCarrosPerdidos: number }).fraccionCarrosPerdidos,
  };
}

/** Los bandos del ticket por su nombre. */
export const bandoDe = (t: BattleTicket, l: Lado) => (l === 'atacante' ? t.atacante : t.defensor);

/** Los participantes de la batalla: los del ticket y los que se unieron, con su lado. */
export function participantesDe(t: BattleTicket, incorporaciones: IncorporacionBatalla[]): { lado: Lado; p: BattleParticipantSnapshot }[] {
  const del = (l: Lado) => (bandoDe(t, l)?.participantes ?? []).map((p) => ({ lado: l, p }));
  const unidos = incorporaciones.filter((i) => i.participante).map((i) => ({ lado: (i.lado === LadoId.ATACANTE ? 'atacante' : 'defensor') as Lado, p: i.participante! }));
  return [...del('atacante'), ...del('defensor'), ...unidos];
}

/** Todas las escuadras de la batalla, sin repetir y con su lado: las de los participantes, las sin héroe y las incorporadas. */
export function escuadrasDe(t: BattleTicket, incorporaciones: IncorporacionBatalla[]): { lado: Lado; e: SquadSnapshot }[] {
  const vistas = new Set<string>(), v: { lado: Lado; e: SquadSnapshot }[] = [];
  const poner = (lado: Lado, e: SquadSnapshot) => {
    if (vistas.has(e.squadId)) return;
    vistas.add(e.squadId);
    v.push({ lado, e });
  };
  for (const l of ['atacante', 'defensor'] as const) {
    for (const p of bandoDe(t, l)?.participantes ?? []) for (const e of p.escuadras) poner(l, e);
    for (const e of bandoDe(t, l)?.escuadrasSinHeroe ?? []) poner(l, e);
  }
  for (const i of incorporaciones) for (const e of i.participante?.escuadras ?? []) poner(i.lado === LadoId.ATACANTE ? 'atacante' : 'defensor', e);
  return v;
}

/** ¿Es una batalla contra un campamento cuyo defensor viene vacío? Lo de dentro lo pone el servidor con la plantilla del nivel (§2.1). */
export function bandidosDelCampamento(t: BattleTicket): number {
  const c = t.contextoEstrategico?.tipo;
  const vacio = !t.defensor?.participantes.length && !t.defensor?.escuadrasSinHeroe.length;
  return c?.case === 'campamentoBandidos' && vacio ? c.value.nivel : 0;
}

/** 1, 2 o 3 bloques de milicia de 10, 15 y 20 hombres según el nivel (§3.8, decisión 11). */
const PLANTILLA_BANDIDOS: Record<number, number[]> = { 1: [10], 2: [15, 15], 3: [20, 20, 20] };
const TROPA_BANDIDOS = 'milicia_lanceros';
/** 60 s para desplegar a mano (o hasta que todos digan «listo»), empezando en línea delante de la placa, y la duración del ticket menos 5
 * min de margen (§3.1). */
export const PREPARACION_S = 60;
const MARGEN_S = 300;
const HUECO = 4;
const DELANTE = 10;
/** Quien se une en los últimos 30 s no se despliega (§3.8); el que sí, a 15 m del borde de su bando. */
const UNIRSE_HASTA_S = 30;
const DEL_BORDE = 15;

/** Los bloques de las escuadras y los héroes del ticket y de `incorporaciones` que aún no están en `ya`, por lado y sin desplegar: quién
 * los manda, con el héroe en su primera escuadra o, si no tiene soldados, en un bloque mínimo. */
function bloquesNuevos(t: BattleTicket, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla, azar: () => number, ya: Bloque[]): Record<Lado, Bloque[]> {
  const tropa = (id: string) => {
    const x = datos.tropas.find((q) => q.id === id);
    if (!x) throw new Error(`la tropa «${id}» no está en los datos de juego`);
    return x;
  };
  const participantes = participantesDe(t, incorporaciones), heroes = new Map(participantes.map(({ p }) => [p.heroeId, p]));
  const porLado: Record<Lado, Bloque[]> = { atacante: [], defensor: [] };
  const bloque = (lado: Lado, id: string, squadId: string | null, tropaId: string, n: number, nivel: number, moral: number, mando: Mando, formacion: string, permitidas: string[]): void => {
    if (n <= 0) return;
    const tr = tropa(tropaId);
    porLado[lado].push({
      id, squadId, lado, nombre: tr.nombre, mando, tropa: tr, nivel, x: 0, y: 0, rumbo: 0, columnas: columnasPara(formacion, n), formacion, permitidas, soldados: n, iniciales: n, herida: 0,
      moral, moralInicial: moral, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
    });
  };
  const conHeroe = new Set(ya.flatMap((b) => (b.heroe ? [b.heroe] : []))), desplegadas = new Set(ya.map((b) => b.squadId));
  for (const { lado, e } of escuadrasDe(t, incorporaciones)) {
    if (desplegadas.has(e.squadId)) continue;
    const p = e.heroeId ? heroes.get(e.heroeId) : undefined;
    // un mercenario de Séquito lo manda su comandante si es un humano de su bando en la batalla; si no, la IA (§3.8)
    const comandante = p?.comandanteId ? heroes.get(p.comandanteId) : undefined;
    const delComandante = comandante && !comandante.esBot && participantes.some((x) => x.p === comandante && x.lado === lado);
    const mando: Mando = p && !p.esBot ? { humano: p.heroeId } : delComandante ? { humano: comandante.heroeId } : { ia: lado };
    const moral = Number(e.moral) > 0 ? Math.min(100, Number(e.moral)) : 100;
    const permitidas = e.formacionesPermitidas.length ? e.formacionesPermitidas : SIN_TECNOLOGIA;
    bloque(lado, e.squadId, e.squadId, e.tropaId, e.efectivosAutorizados, e.nivel, moral, mando, permitidas.includes(e.formacion) ? e.formacion : permitidas[0]!, permitidas);
    // el héroe va con su primera escuadra (§3.7)
    const b = porLado[lado].at(-1);
    if (p && b?.squadId === e.squadId && !conHeroe.has(p.heroeId)) {
      b.heroe = p.heroeId;
      conHeroe.add(p.heroeId);
    }
  }
  // el héroe humano sin soldados vivos en su columna entra como un bloque mínimo, sin fuerza, que solo puede retirarse (§3.7): él solo
  for (const { lado, p } of participantes) {
    if (p.esBot || conHeroe.has(p.heroeId)) continue;
    bloque(lado, `heroe-${p.heroeId}`, null, p.escuadras[0]?.tropaId ?? TROPA_BANDIDOS, 1, 0, 100, { humano: p.heroeId }, 'linea', SIN_TECNOLOGIA);
    const b = porLado[lado].at(-1)!;
    [b.heroe, b.sinFuerza, b.nombre] = [p.heroeId, true, p.heroe?.displayName || 'Héroe'];
    conHeroe.add(p.heroeId);
  }
  return porLado;
}

/** La batalla del ticket, con cada bloque desplegado en línea delante de la placa de su bando, en el orden del ticket. */
export function crearBatalla(t: BattleTicket, datos: DatosDeBatalla, spawns: Spawns, jugable: number): Batalla {
  const azar = azarDe(t.battleId), porLado = bloquesNuevos(t, [], datos, azar, []);
  const tropa = datos.tropas.find((q) => q.id === TROPA_BANDIDOS)!;
  (PLANTILLA_BANDIDOS[bandidosDelCampamento(t)] ?? []).forEach((n, i) => {
    porLado.defensor.push({
      id: `bandidos-${i + 1}`, squadId: null, lado: 'defensor', nombre: 'Bandidos', mando: { ia: 'defensor' }, tropa, nivel: 1, x: 0, y: 0, rumbo: 0,
      columnas: columnasPara('linea', n), formacion: 'linea', permitidas: SIN_TECNOLOGIA, soldados: n, iniciales: n, herida: 0, moral: 100, moralInicial: 100,
      estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1 + (azar() * 2 - 1) * datos.varianza, vistos: [],
    });
  });

  // en línea, delante de la placa, mirando al otro bando (el eje va del defensor al atacante)
  for (const lado of ['atacante', 'defensor'] as const) {
    const placa = spawns[lado], f = lado === 'atacante' ? { x: -spawns.eje.x, y: -spawns.eje.y } : spawns.eje, l = { x: -f.y, y: f.x };
    const bs = porLado[lado], ancho = bs.reduce((s, b) => s + frente(b), 0) + HUECO * Math.max(0, bs.length - 1);
    let x = -ancho / 2;
    for (const b of bs) {
      const c = x + frente(b) / 2;
      b.x = placa.x + f.x * DELANTE + l.x * c;
      b.y = placa.y + f.y * DELANTE + l.y * c;
      b.rumbo = Math.atan2(f.y, f.x);
      x += frente(b) + HUECO;
    }
  }
  const norma = (q: { x: number; y: number }) => Math.hypot(q.x, q.y) || 1;
  const suministro = (id: string, p: { x: number; y: number }, dueno: Lado | null) => ({ id, x: p.x, y: p.y, dueno, progreso: 0, tomando: null, disputado: false });
  return {
    bloques: [...porLado.atacante, ...porLado.defensor],
    // uno en cada placa y otro de nadie en medio
    suministros: [
      suministro('atacante', spawns.atacante, 'atacante'),
      suministro('centro', { x: (spawns.atacante.x + spawns.defensor.x) / 2, y: (spawns.atacante.y + spawns.defensor.y) / 2 }, null),
      suministro('defensor', spawns.defensor, 'defensor'),
    ],
    t: 0,
    jugable,
    duracion: Math.max(60, (t.reglas?.duracionMaximaSegundos ?? 900) - MARGEN_S),
    huida: {
      atacante: { x: spawns.atacante.x / norma(spawns.atacante), y: spawns.atacante.y / norma(spawns.atacante) },
      defensor: { x: spawns.defensor.x / norma(spawns.defensor), y: spawns.defensor.y / norma(spawns.defensor) },
    },
  };
}

/** Despliega lo que trae la última incorporación (§3.8): sus bloques entran en línea a 15 m del borde de su bando, mirando al centro. En los
 * últimos 30 s no se despliega: sus escuadras salen enteras y sin desplegar. Devuelve los bloques nuevos. */
export function incorporar(batalla: Batalla, t: BattleTicket, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla): Bloque[] {
  if (batalla.duracion - batalla.t < UNIRSE_HASTA_S) return [];
  const porLado = bloquesNuevos(t, incorporaciones, datos, azarDe(`${t.battleId}-${incorporaciones.length}`), batalla.bloques);
  for (const lado of ['atacante', 'defensor'] as const) {
    const h = batalla.huida[lado], d = batalla.jugable / 2 - DEL_BORDE, l = { x: -h.y, y: h.x }, bs = porLado[lado];
    let x = -(bs.reduce((s, b) => s + frente(b), 0) + HUECO * Math.max(0, bs.length - 1)) / 2;
    for (const b of bs) {
      const c = x + frente(b) / 2;
      [b.x, b.y, b.rumbo] = [h.x * d + l.x * c, h.y * d + l.y * c, Math.atan2(-h.y, -h.x)];
      x += frente(b) + HUECO;
    }
  }
  const nuevos = [...porLado.atacante, ...porLado.defensor];
  batalla.bloques.push(...nuevos);
  return nuevos;
}

/** Las bajas de cada escuadra: el bloque si se desplegó; si no (sin hombres o llegó en los últimos 30 s), entera y sin desplegar. */
export function bajasPorEscuadra(
  t: BattleTicket, incorporaciones: IncorporacionBatalla[], batalla: Batalla, salidos: ReadonlySet<string> = new Set(),
): { squadId: string; desplegados: number; supervivientes: number; muertos: number }[] {
  // las de quien ya salió se cerraron con su salida: el motor no las quiere en el resultado
  const cerradas = new Set(participantesDe(t, incorporaciones).filter(({ p }) => salidos.has(p.heroeId)).flatMap(({ p }) => p.escuadras.map((e) => e.squadId)));
  return escuadrasDe(t, incorporaciones).filter(({ e }) => !cerradas.has(e.squadId)).map(({ e }) => {
    const b = batalla.bloques.find((x) => x.squadId === e.squadId);
    if (!b) return { squadId: e.squadId, desplegados: 0, supervivientes: e.efectivosAutorizados, muertos: 0 };
    const muertos = b.iniciales - b.soldados;
    return { squadId: e.squadId, desplegados: b.iniciales, supervivientes: e.efectivosAutorizados - muertos, muertos };
  });
}

/** Las escuadras de `heroe` (las suyas, no las de sus mercenarios) con sus bajas hasta ahora: lo que lleva su salida (§8.4). */
export function escuadrasDeLaSalida(t: BattleTicket, incorporaciones: IncorporacionBatalla[], batalla: Batalla, heroe: string): { squadId: string; supervivientes: number; muertos: number }[] {
  const suyas = new Set(participantesDe(t, incorporaciones).find(({ p }) => p.heroeId === heroe)?.p.escuadras.map((e) => e.squadId));
  return bajasPorEscuadra(t, incorporaciones, batalla).filter((e) => suyas.has(e.squadId)).map(({ squadId, supervivientes, muertos }) => ({ squadId, supervivientes, muertos }));
}

/** Una batalla que se perdió (el servidor de batallas cayó): cada héroe sale como desconectado, sin derrota y con sus escuadras enteras. El
 * motor los suelta en el acto, sin bajas ni heridas, y la batalla se queda en «fallida» al vencer su plazo. */
export function salidasSinCastigo(t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[]): SalidaBatalla[] {
  return participantesDe(t, incorporaciones).map(({ p }) => create(SalidaBatallaSchema, {
    schemaVersion: 1, battleId: t.battleId, ticketRevision: t.ticketRevision, intentoAsignacionId: a.intentoAsignacionId,
    heroeId: p.heroeId, motivo: MotivoSalida.SALIDA_DESCONEXION, derrotado: false,
    escuadras: p.escuadras.map((e) => ({ squadId: e.squadId, supervivientes: e.efectivosAutorizados, muertos: 0 })),
  }));
}

/** Los carros que pierde el dueño de cada caravana en juego si gana el atacante (§3.10): los últimos ⌈n × fracción⌉ de cada una, los añadidos
 * más tarde, como `número de la caravana:posición` (`"7:0"` para `car-7`); la misma regla que con números (`carros_a_perder` del motor). Sin
 * caravana o si gana el defensor, ninguno. */
// shortcut: el contrato dice `"car-7:0"` (el `carro_id` del ticket), pero el validador del motor (combate/src/resultado.rs) solo lee `"7:0"` y rechaza lo otro; cuando el motor lea el formato del contrato, volver al `carro_id`
export function carrosPerdidos(t: BattleTicket, ganador: Lado, fraccion: number): string[] {
  const c = t.contextoEstrategico?.tipo;
  if (c?.case !== 'caravana' || ganador !== 'atacante') return [];
  const caravanas = c.value.caravanas.length ? c.value.caravanas : [{ caravanaId: c.value.caravanaId, carros: c.value.carros }];
  return caravanas.flatMap(({ caravanaId, carros }) => {
    const n = carros.length, perdidos = Math.min(n, Math.ceil(n * fraccion));
    return Array.from({ length: perdidos }, (_, i) => `${caravanaId.replace(/^car-/, '')}:${n - perdidos + i}`);
  });
}

/** El `BattleResult` que entiende el motor: todas las escuadras, todos los héroes que siguen dentro, los carros perdidos y, con `tiempo_agotado`,
 * gana el defensor. */
export function resultadoDe(
  t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[],
  ganador: Lado, razon: 'aniquilacion' | 'tiempo_agotado', escuadras: { squadId: string; desplegados: number; supervivientes: number; muertos: number }[],
  inicioMs: number, finMs: number, version: string, fraccionCarros: number, salidos: ReadonlySet<string> = new Set(),
): BattleResult {
  return create(BattleResultSchema, {
    schemaVersion: 1,
    battleId: t.battleId,
    resultId: `res-${t.battleId}-${a.intentoAsignacionId}`,
    ticketRevision: t.ticketRevision,
    intentoAsignacionId: a.intentoAsignacionId,
    inicioMs: BigInt(inicioMs),
    finMs: BigInt(finMs),
    ganador: ganador === 'atacante' ? LadoId.ATACANTE : LadoId.DEFENSOR,
    razon: razon === 'aniquilacion' ? RazonVictoria.ANIQUILACION : RazonVictoria.TIEMPO_AGOTADO,
    porEscuadra: escuadras.map((e) => ({ squadId: e.squadId, desplegados: e.desplegados, supervivientesAlCierre: e.supervivientes, muertos: e.muertos })),
    porHeroe: participantesDe(t, incorporaciones).filter(({ p }) => !salidos.has(p.heroeId)).map(({ lado, p }) => ({ heroeId: p.heroeId, participo: true, sobrevivioAlCierre: true, derrotado: lado !== ganador })),
    versionServidor: version,
    carrosPerdidos: carrosPerdidos(t, ganador, fraccionCarros),
  });
}

/** Las batallas sin ningún humano, con números (§3.11): el poder de cada bando, una tirada `poder × (1 ± varianza)` cada uno (el empate, para
 * el defensor) y un 5 % de bajas al ganador y un 25 % al perdedor, por escuadra. Dura 1 s. */
export function resolverConNumeros(t: BattleTicket, a: BattleServerAssignment, incorporaciones: IncorporacionBatalla[], datos: DatosDeBatalla, ahoraMs: number, version: string): BattleResult {
  const azar = azarDe(t.battleId), escuadras = escuadrasDe(t, incorporaciones);
  const poder = (l: Lado) => {
    let p = 0;
    for (const { lado, e } of escuadras) if (lado === l) p += (datos.tropas.find((q) => q.id === e.tropaId)?.poderBase ?? 0) * e.efectivosAutorizados * (1 + datos.porNivel * e.nivel);
    p += datos.poderPorHeroe * participantesDe(t, incorporaciones).filter((x) => x.lado === l).length;
    const nivel = l === 'defensor' ? bandidosDelCampamento(t) : 0;
    return p + (nivel ? (datos.bandidos[String(nivel)]?.poder ?? 0) : 0);
  };
  const tirada = (l: Lado) => poder(l) * (1 + (azar() * 2 - 1) * datos.varianza);
  const pa = tirada('atacante'), pd = tirada('defensor'), ganador: Lado = pa > pd ? 'atacante' : 'defensor';
  const bajas = escuadras.map(({ lado, e }) => {
    const muertos = Math.round(e.efectivosAutorizados * (lado === ganador ? 0.05 : 0.25));
    return { squadId: e.squadId, desplegados: e.efectivosAutorizados, supervivientes: e.efectivosAutorizados - muertos, muertos };
  });
  return resultadoDe(t, a, incorporaciones, ganador, ganador === 'atacante' ? 'aniquilacion' : 'tiempo_agotado', bajas, ahoraMs - 1000, ahoraMs, version, datos.fraccionCarrosPerdidos);
}
