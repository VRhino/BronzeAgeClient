// La prueba de punta a punta de las batallas (docs/Analisis_Batallas_Bandidos.md §4.2), contra todo levantado en local: un motor con
// «batallas en Unity», su lanzador arrancando el relé (`servidor-batalla/rele.ts`) y el servidor de batallas. Solo corre con
// `BATALLAS_E2E=1`, `BRONZEAGE_URL` (el motor) y una cuenta de administración (`ADMIN_NICK` y `ADMIN_CLAVE`; con `CODIGO_ADMIN`, la da de alta).
// `BATALLAS` es el servidor de batallas (ws://127.0.0.1:8790 por defecto). Cómo levantarlo todo: README.md, «Batallas en local».
//
// 1. Un héroe humano con una escuadra ataca un campamento de bandidos que pone la administración a su lado: la batalla se abre, el
//    lanzador la asigna, el héroe entra en el servidor de batallas con su token, manda sus bloques contra los bandidos y el motor aplica
//    el resultado: el campamento cae o aguanta, y la columna queda libre.
// 2. Un héroe bot hace lo mismo: el relé la resuelve con números sin pasar por el servidor de batallas.
// 3. Batallas de caravana (§3.10.1), con ejércitos de la administración en Facciones sin plaza: los bandidos saquean a un ejército humano con
//    su caravana de fundación (desde el motor del 2026-12-13 es el saqueo de una caravana: el humano lleva el carro a su círculo y pelea), el
//    mismo saqueo en el que el humano intenta rendirse (en un saqueo no hay rendición: se rechaza y la batalla sigue), y un ejército humano
//    ataca a uno bot que lleva la de fundación. En las tres, el motor acepta el resultado con un objetivo por carro.
import { describe, expect, test } from 'vitest';
import { entrar, ErrorDeAcceso, registrar } from '../src/contrato/acceso';
import { Sesion } from '../src/contrato/sesion';
import { EstadoBatalla, LadoId, RazonVictoria, type Batalla } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { TipoEntidad } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { Resultado, TipoCliente } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { VERSION, type BloqueVisto, type CampoDeBatalla, type CarroVisto, type Fin } from '../servidor-batalla/protocolo';
import { mensajeDeBatalla } from './mensajeDeBatalla';

const BASE = process.env.BRONZEAGE_URL ?? '';
const WS = BASE.replace(/^http/, 'ws') + '/';
const BATALLAS = process.env.BATALLAS ?? 'ws://127.0.0.1:8790';
const activa = process.env.BATALLAS_E2E === '1' && !!BASE && !!process.env.ADMIN_NICK && !!process.env.ADMIN_CLAVE;

async function hasta<T>(f: () => T | undefined | null | false, ms: number, que: string): Promise<T> {
  const fin = Date.now() + ms;
  for (;;) {
    const v = f();
    if (v) return v;
    if (Date.now() > fin) throw new Error(`no llegó a tiempo: ${que}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

async function sesion(nick: string, clave: string, cliente: TipoCliente): Promise<Sesion> {
  const s = new Sesion({ url: WS, token: (await entrar(BASE, nick, clave)).token, versionCliente: 'batallas-e2e', cliente, reconectar: false });
  await s.abrir();
  return s;
}

type Admin = (codigo: string, parametros: Record<string, unknown>, puedeFallar?: boolean) => Promise<string[] | null>;

/** La administración: da la escuadra, pone a los bandidos y, para la de bots, hace bot al héroe. Cada orden devuelve los ids que crea. */
async function administracion(): Promise<Admin> {
  const nick = process.env.ADMIN_NICK!, clave = process.env.ADMIN_CLAVE!;
  if (process.env.CODIGO_ADMIN) await registrar(BASE, nick, clave, process.env.CODIGO_ADMIN).catch((e: unknown) => { if (!(e instanceof ErrorDeAcceso)) throw e; });
  const adm = await sesion(nick, clave, TipoCliente.CLIENTE_ADMIN_WEB);
  return async (codigo, parametros, puedeFallar = false) => {
    const r = await adm.ordenar({ case: 'administracion', value: { codigo, parametros: parametros as never } });
    if (puedeFallar && r.resultado === Resultado.ORDEN_RECHAZADA) return null;
    expect(r.resultado, `${codigo}: ${r.rechazo?.codigo} ${r.rechazo?.mensaje}`).toBe(Resultado.ORDEN_ACEPTADA);
    return r.creadas.map((c) => c.id);
  };
}

/** Un héroe nuevo fuera de su campamento, con 25 lanceros y un campamento de bandidos de nivel 1 al lado; devuelve la sesión, el héroe y el campamento. */
async function preparar(admin: Admin, bot: boolean) {
  const nick = `e2e${Date.now() % 1_000_000}`;
  await registrar(BASE, nick, 'clave-larga', process.env.CODIGO_REGISTRO ?? '');
  const s = await sesion(nick, 'clave-larga', TipoCliente.CLIENTE_UNITY);
  const camp = s.bienvenida!.campamentosParaElegir[0]!;
  const b = await s.ordenar({ case: 'crearHeroe', value: { displayName: nick, campamentoId: camp.campamentoId, classDefinitionId: 'lanza_escudo_redondo', genero: 'masculino' } });
  expect(b.resultado, b.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
  const heroe = b.creadas.find((c) => c.entidad === TipoEntidad.HEROE)!.id;
  const salir = await s.ordenar({ case: 'salirDelCampamento', value: { campamentoId: camp.campamentoId, heroeId: heroe } });
  expect(salir.resultado, salir.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
  await admin('dar_escuadra', { heroe_id: heroe, tropa_id: 'milicia_lanceros', cantidad: 25 });
  if (bot) await admin('fijar_controlador', { heroe_id: heroe, controlador: 'bot' });
  const p = camp.posicion!;
  // los bandidos no se ponen dentro de una zona de influencia ni junto a un campamento: a 3, 6, 10... unidades, hasta que quepan
  for (const d of [3, 6, 10, 15, 20, 30]) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const x = p.x + BigInt(dx! * d * 1000), y = p.y + BigInt(dy! * d * 1000);
    const ids = await admin('colocar_bandidos', { posicion: { x: Number(x), y: Number(y) }, nivel: 1 }, true);
    if (!ids) continue;
    // a 1,5 unidades de los bandidos, del lado del campamento, y hasta que la columna llegue (para atacar hay que estar a 2 o menos)
    const destino = { x: x - BigInt(dx! * 1500), y: y - BigInt(dy! * 1500) };
    const m = await s.ordenar({ case: 'marcharA', value: { heroeId: heroe, objetivo: { tipo: { case: 'punto', value: destino } } } });
    expect(m.resultado, m.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    await hasta(() => s.almacen.todas('ejercito').some((e) => e.liderId === heroe && e.posicion && Math.hypot(Number(e.posicion.x - x), Number(e.posicion.y - y)) <= 1900), 5 * 60_000, 'la columna junto a los bandidos');
    return { s, heroe, bandidos: ids[0]! };
  }
  throw new Error('no hay sitio para los bandidos cerca del campamento');
}

/** La batalla `id` que ve `s`; y la primera que no estaba en `antes` (las ids de las que ya veía): con varias a la vista, la de esta prueba. */
const laBatalla = (s: Sesion, id: string): Batalla | undefined => s.almacen.todas('batalla').find((b) => b.id === id);
const nuevaDe = (s: Sesion, antes: Set<string>): Batalla | undefined => s.almacen.todas('batalla').find((b) => !antes.has(b.id));
/** La batalla a la que entra el héroe de `s`: con varias a la vista (las de pruebas anteriores junto al mismo campamento), la que trae su token. */
const asignadaDe = (s: Sesion): Batalla | undefined => s.almacen.todas('batalla').find((b) => b.asignacionPropia);

/** Un jugador nuevo con un ejército de la administración de la Facción `faccion` (sin plaza: el motor no la pide), con escuadras de lanceros de `lanceros` hombres y su héroe
 * humano (o bot), a 1 u de `junto` o a 20 u del primer campamento (a menos de 10 nadie inicia un combate). */
async function ejercitoDe(admin: Admin, faccion: string, lanceros: number[], junto?: { x: bigint; y: bigint }, bot = false) {
  const nick = `car${Date.now() % 1_000_000}`;
  await registrar(BASE, nick, 'clave-larga', process.env.CODIGO_REGISTRO ?? '');
  const acceso = await entrar(BASE, nick, 'clave-larga');
  const s = new Sesion({ url: WS, token: acceso.token, versionCliente: 'batallas-e2e', cliente: TipoCliente.CLIENTE_UNITY, reconectar: false });
  await s.abrir();
  const c = junto ?? s.bienvenida!.campamentosParaElegir[0]!.posicion!, p = { x: c.x + (junto ? 1000n : 20_000n), y: c.y };
  const [ejercito] = (await admin('crear_ejercito', { cuenta: acceso.cuentaId, faccion_id: faccion, posicion: { x: Number(p.x), y: Number(p.y) }, velocidad: 500, viveres: 350_000 }))!;
  const heroe = await hasta(() => s.almacen.todas('ejercito').find((e) => e.id === ejercito)?.liderId, 30_000, 'el héroe del ejército');
  for (const cantidad of lanceros) await admin('dar_escuadra', { heroe_id: heroe, tropa_id: 'milicia_lanceros', cantidad });
  if (!bot) await admin('fijar_controlador', { heroe_id: heroe, controlador: 'humano' });
  return { s, ejercito: ejercito!, heroe, p };
}

/** Pone un campamento de bandidos en el camino del ejército y lo hace marchar a través de él: la emboscada abre el saqueo de su caravana. */
async function emboscar(admin: Admin, s: Sesion, ejercito: string, p: { x: bigint; y: bigint }): Promise<void> {
  // lejos del campamento: nunca hacia él
  for (const d of [10, 15, 20, 30]) for (const [dx, dy] of [[1, 0], [0, 1], [0, -1]]) {
    const b = { x: p.x + BigInt(dx! * d * 1000), y: p.y + BigInt(dy! * d * 1000) };
    if (!(await admin('colocar_bandidos', { posicion: { x: Number(b.x), y: Number(b.y) }, nivel: 1 }, true))) continue;
    const destino = { x: b.x + BigInt(dx! * 10_000), y: b.y + BigInt(dy! * 10_000) };
    const m = await s.ordenar({ case: 'marcharA', value: { heroeId: s.almacen.todas('ejercito').find((e) => e.id === ejercito)!.liderId, objetivo: { tipo: { case: 'punto', value: destino } } } });
    expect(m.resultado, m.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    return;
  }
  throw new Error('no hay sitio para los bandidos');
}

/** Juega la batalla de caravana con el token del héroe: dice «listo» y, cada 2 s, lleva sus carros a su círculo de llegada y ataca con todos
 * sus bloques al enemigo más cercano; con `rendirse`, en cuanto empieza vota la rendición. Devuelve el fin, lo que vio y los rechazos de sus órdenes. */
async function jugarCaravana(battleId: string, token: string, rendirse = false) {
  const ws = new WebSocket(`${BATALLAS}/batalla/${battleId}`);
  ws.binaryType = 'arraybuffer';
  let campo: CampoDeBatalla | null = null, bloques: BloqueVisto[] = [], carros: CarroVisto[] = [], fin: Fin | null = null, n = 0, pasos = 0, enCurso = false;
  // los carros al empezar: en la preparación solo se ven los de tu bando
  let alEmpezar: CarroVisto[] | null = null;
  const rechazos: string[] = [];
  const ordenar = (bloques: string[], accion: unknown) => ws.send(JSON.stringify({ v: VERSION, orden: { id: ++n, bloques, accion } }));
  ws.onopen = () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } }));
  ws.onmessage = (e) => {
    const m = mensajeDeBatalla(e.data);
    if ('error' in m) throw new Error(m.error);
    if ('campo' in m) [campo, bloques, carros] = [m.campo, m.campo.bloques, m.campo.carros];
    if ('campo' in m) ordenar([], { listo: true });
    if ('paso' in m) [bloques, carros, enCurso] = [m.paso.bloques, m.paso.carros, m.paso.fase === 'en_curso'];
    if (enCurso && !alEmpezar) alEmpezar = carros;
    if ('fin' in m) fin = m.fin;
    if ('respuesta' in m && 'rechazo' in m.respuesta) rechazos.push(m.respuesta.rechazo);
    if (!campo || fin || !enCurso || pasos++ % 8) return;
    if (rendirse) return ordenar([], { rendirse: true });
    const yo = campo.lado, l = campo.llegadas![yo]!;
    for (const c of carros) if (c.dueno === yo && !c.asegurado) ordenar([], { carro: { id: c.id, mover: { x: l.x, y: l.y } } });
    const vivos = bloques.filter((b) => b.estado === 'firme' || b.estado === 'vacilante');
    const mios = vivos.filter((b) => campo!.tuyos.includes(b.id) && !b.sinFuerza), enemigos = vivos.filter((b) => b.lado !== yo);
    const centro = mios[0];
    const enemigo = centro && enemigos.sort((a, b) => Math.hypot(a.x - centro.x, a.y - centro.y) - Math.hypot(b.x - centro.x, b.y - centro.y))[0];
    if (enemigo) ordenar(mios.map((b) => b.id), { atacar: { bloque: enemigo.id } });
  };
  await hasta(() => campo, 30_000, 'el campo');
  const acabada = await hasta(() => fin, 25 * 60_000, 'el final de la batalla');
  ws.close();
  return { campo: campo!, fin: acabada, rechazos, alEmpezar: alEmpezar ?? [] };
}

/** El motor aplicó el resultado de la batalla de caravana: el mismo final y un objetivo por carro, con el bando que dijo el servidor. */
async function aplicadaCon(s: Sesion, id: string, fin: Fin): Promise<Batalla> {
  const aplicada = await hasta(() => laBatalla(s, id)?.estado === EstadoBatalla.BATALLA_APLICADA && laBatalla(s, id), 60_000, 'el resultado aplicado');
  const r = aplicada.resultado!;
  expect(r.empate).toBe(fin.ganador === null);
  if (fin.ganador) expect(r.ganador).toBe(fin.ganador === 'atacante' ? LadoId.ATACANTE : LadoId.DEFENSOR);
  expect(r.objetivos.map((o) => [o.objetivoId, o.capturadoPor])).toEqual(fin.carros.map((c) => [c.id, c.lado === 'atacante' ? LadoId.ATACANTE : LadoId.DEFENSOR]));
  return aplicada;
}

describe.skipIf(!activa)('batallas de punta a punta', () => {
  test('un humano manda sus bloques contra un campamento de bandidos y el motor aplica el resultado', async () => {
    const admin = await administracion();
    const { s, heroe, bandidos } = await preparar(admin, false);
    const r = await s.ordenar({ case: 'atacar', value: { heroeId: heroe, objetivo: { tipo: { case: 'campamentoId', value: bandidos } } } });
    expect(r.resultado, r.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    const asignada = await hasta(() => asignadaDe(s), 30_000, 'la asignación del lanzador');
    const token = asignada.asignacionPropia!.token;

    // el servidor de batallas: entra con su token, dice «listo» (sin desplegar a mano), ataca con todos sus bloques al bandido más cercano y
    // espera el final
    const ws = new WebSocket(`${BATALLAS}/batalla/${asignada.id}`);
    ws.binaryType = 'arraybuffer';
    let tuyos: string[] = [], bloques: BloqueVisto[] = [], fin: Fin | null = null, orden = 0;
    ws.onopen = () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } }));
    ws.onmessage = (e) => {
      const m = mensajeDeBatalla(e.data);
      if ('error' in m) throw new Error(m.error);
      if ('campo' in m) {
        [tuyos, bloques] = [m.campo.tuyos, m.campo.bloques];
        ws.send(JSON.stringify({ v: VERSION, orden: { id: 1e6, bloques: [], accion: { listo: true } } }));
      }
      if ('paso' in m) bloques = m.paso.bloques;
      if ('fin' in m) fin = m.fin;
      if (('campo' in m || 'paso' in m) && !fin && orden++ % 8 === 0) {
        const vivos = (l: string) => bloques.filter((b) => b.lado === l && (b.estado === 'firme' || b.estado === 'vacilante'));
        const mios = vivos('atacante').filter((b) => tuyos.includes(b.id)), enemigo = vivos('defensor')[0];
        if (mios.length && enemigo) ws.send(JSON.stringify({ v: VERSION, orden: { id: orden, bloques: mios.map((b) => b.id), accion: { atacar: { bloque: enemigo.id } } } }));
      }
    };
    await hasta(() => tuyos.length > 0, 30_000, 'el campo, con sus bloques');
    const acabada = await hasta(() => fin, 12 * 60_000, 'el final de la batalla');
    ws.close();
    expect(acabada.escuadras.length).toBeGreaterThan(0);

    // el motor aplica el resultado: el campamento cae si ganó el héroe; la columna queda libre
    const aplicada = await hasta(() => laBatalla(s, asignada.id)?.estado === EstadoBatalla.BATALLA_APLICADA && laBatalla(s, asignada.id), 60_000, 'el resultado aplicado');
    expect(aplicada.resultado?.ganador).toBe(acabada.ganador === 'atacante' ? LadoId.ATACANTE : LadoId.DEFENSOR);
    const libre = await s.ordenar({ case: 'marcharA', value: { heroeId: heroe, objetivo: { tipo: { case: 'punto', value: { x: 0n, y: 0n } } } } });
    expect(libre.resultado, libre.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    s.cerrar();
  }, 15 * 60_000);

  test('una batalla sin humanos la resuelve el relé con números, sin el servidor de batallas', async () => {
    const admin = await administracion();
    const { s, heroe, bandidos } = await preparar(admin, true);
    // el héroe ya es bot: ataca la administración en su nombre no se puede; ataca él (la orden sigue siendo suya)
    const antes = new Set(s.almacen.todas('batalla').map((b) => b.id));
    const r = await s.ordenar({ case: 'atacar', value: { heroeId: heroe, objetivo: { tipo: { case: 'campamentoId', value: bandidos } } } });
    expect(r.resultado, r.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    const aplicada = await hasta(() => nuevaDe(s, antes)?.estado === EstadoBatalla.BATALLA_APLICADA && nuevaDe(s, antes), 60_000, 'el resultado aplicado');
    expect(aplicada.resultado?.versionServidor).toMatch(/^bronzeage-client-batallas/);
    expect(Number(aplicada.resultado!.finMs - aplicada.resultado!.inicioMs)).toBe(1000);
    s.cerrar();
  }, 8 * 60_000);

  test('los bandidos saquean a un ejército con su caravana de fundación: el humano la defiende y el motor acepta el resultado', async () => {
    const admin = await administracion();
    const { s, ejercito, p } = await ejercitoDe(admin, 'f-1', [25, 25]);
    await admin('dar_caravana_fundacion', { ejercito_id: ejercito });
    await emboscar(admin, s, ejercito, p);
    const asignada = await hasta(() => asignadaDe(s), 5 * 60_000, 'el saqueo asignado');
    const { campo, fin } = await jugarCaravana(asignada.id, asignada.asignacionPropia!.token);
    expect([campo.tipo, campo.lado, campo.carros.length, campo.carros[0]!.dueno]).toEqual(['saqueoCaravana', 'defensor', 1, 'defensor']);
    expect(fin.carros).toHaveLength(1);
    await aplicadaCon(s, asignada.id, fin);
    s.cerrar();
  }, 30 * 60_000);

  test('el mismo saqueo con el humano intentando rendirse: no hay rendición, la batalla sigue hasta su final y el motor la acepta', async () => {
    const admin = await administracion();
    const { s, ejercito, p } = await ejercitoDe(admin, 'f-1', [25, 25]);
    await admin('dar_caravana_fundacion', { ejercito_id: ejercito });
    await emboscar(admin, s, ejercito, p);
    const asignada = await hasta(() => asignadaDe(s), 5 * 60_000, 'el saqueo asignado');
    const { fin, rechazos } = await jugarCaravana(asignada.id, asignada.asignacionPropia!.token, true);
    expect(rechazos).toContain('sin_carros');
    expect(fin.razon).not.toBe('rendicion');
    expect(fin.carros).toHaveLength(1);
    expect((await aplicadaCon(s, asignada.id, fin)).resultado!.razon).not.toBe(RazonVictoria.RENDICION);
    s.cerrar();
  }, 15 * 60_000);

  test('un ejército humano ataca a uno bot que lleva la caravana de fundación: batalla de caravana y el motor acepta el resultado', async () => {
    const admin = await administracion();
    const a = await ejercitoDe(admin, 'f-1', [25, 25]);
    const b = await ejercitoDe(admin, 'f-2', [10], a.p, true);
    await admin('dar_caravana_fundacion', { ejercito_id: b.ejercito });
    const r = await a.s.ordenar({ case: 'atacar', value: { heroeId: a.heroe, objetivo: { tipo: { case: 'ejercitoId', value: b.ejercito } }, declaraGuerra: true } });
    expect(r.resultado, r.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    const asignada = await hasta(() => asignadaDe(a.s), 60_000, 'la batalla asignada');
    const { campo, fin, alEmpezar } = await jugarCaravana(asignada.id, asignada.asignacionPropia!.token);
    // en la preparación el atacante no ve el carro del defensor (solo los de su bando); al empezar, sí
    expect([campo.tipo, campo.lado, campo.carros.map((c) => c.dueno)]).toEqual(['caravana', 'atacante', []]);
    expect(alEmpezar.map((c) => c.dueno)).toEqual(['defensor']);
    await aplicadaCon(a.s, asignada.id, fin);
    a.s.cerrar();
    b.s.cerrar();
  }, 30 * 60_000);
});
