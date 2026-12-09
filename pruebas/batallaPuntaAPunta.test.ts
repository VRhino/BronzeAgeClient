// La prueba de punta a punta de las batallas (docs/Analisis_Batallas_Bandidos.md §4.2), contra todo levantado en local: un motor con
// «batallas en Unity», su lanzador arrancando el relé (`servidor-batalla/rele.ts`) y el servidor de batallas. Solo corre con
// `BATALLAS_E2E=1`, `BRONZEAGE_URL` (el motor) y una cuenta de administración (`ADMIN_NICK` y `ADMIN_CLAVE`; con `CODIGO_ADMIN`, la da de alta).
// `BATALLAS` es el servidor de batallas (ws://127.0.0.1:8790 por defecto). Cómo levantarlo todo: README.md, «Batallas en local».
//
// 1. Un héroe humano con una escuadra ataca un campamento de bandidos que pone la administración a su lado: la batalla se abre, el
//    lanzador la asigna, el héroe entra en el servidor de batallas con su token, manda sus bloques contra los bandidos y el motor aplica
//    el resultado: el campamento cae o aguanta, y la columna queda libre.
// 2. Un héroe bot hace lo mismo: el relé la resuelve con números sin pasar por el servidor de batallas.
import { describe, expect, test } from 'vitest';
import { entrar, ErrorDeAcceso, registrar } from '../src/contrato/acceso';
import { Sesion } from '../src/contrato/sesion';
import { EstadoBatalla, LadoId, type Batalla } from '../src/contrato/gen/bronzeage/v1/battle_pb';
import { TipoEntidad } from '../src/contrato/gen/bronzeage/v1/common_pb';
import { Resultado, TipoCliente } from '../src/contrato/gen/bronzeage/v1/session_pb';
import { VERSION, type BloqueVisto, type DelServidor, type Fin } from '../servidor-batalla/protocolo';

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

const batallaDe = (s: Sesion): Batalla | undefined => s.almacen.todas('batalla')[0];

describe.skipIf(!activa)('batallas de punta a punta', () => {
  test('un humano manda sus bloques contra un campamento de bandidos y el motor aplica el resultado', async () => {
    const admin = await administracion();
    const { s, heroe, bandidos } = await preparar(admin, false);
    const r = await s.ordenar({ case: 'atacar', value: { heroeId: heroe, objetivo: { tipo: { case: 'campamentoId', value: bandidos } } } });
    expect(r.resultado, r.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    const asignada = await hasta(() => batallaDe(s)?.asignacionPropia && batallaDe(s), 30_000, 'la asignación del lanzador');
    const token = asignada.asignacionPropia!.token;

    // el servidor de batallas: entra con su token, dice «listo» (sin desplegar a mano), ataca con todos sus bloques al bandido más cercano y
    // espera el final
    const ws = new WebSocket(`${BATALLAS}/batalla/${asignada.id}`);
    let tuyos: string[] = [], bloques: BloqueVisto[] = [], fin: Fin | null = null, orden = 0;
    ws.onopen = () => ws.send(JSON.stringify({ v: VERSION, entrar: { token } }));
    ws.onmessage = (e) => {
      const m = JSON.parse(String(e.data)) as DelServidor;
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
    const aplicada = await hasta(() => batallaDe(s)?.estado === EstadoBatalla.BATALLA_APLICADA && batallaDe(s), 60_000, 'el resultado aplicado');
    expect(aplicada.resultado?.ganador).toBe(acabada.ganador === 'atacante' ? LadoId.ATACANTE : LadoId.DEFENSOR);
    const libre = await s.ordenar({ case: 'marcharA', value: { heroeId: heroe, objetivo: { tipo: { case: 'punto', value: { x: 0n, y: 0n } } } } });
    expect(libre.resultado, libre.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    s.cerrar();
  }, 15 * 60_000);

  test('una batalla sin humanos la resuelve el relé con números, sin el servidor de batallas', async () => {
    const admin = await administracion();
    const { s, heroe, bandidos } = await preparar(admin, true);
    // el héroe ya es bot: ataca la administración en su nombre no se puede; ataca él (la orden sigue siendo suya)
    const r = await s.ordenar({ case: 'atacar', value: { heroeId: heroe, objetivo: { tipo: { case: 'campamentoId', value: bandidos } } } });
    expect(r.resultado, r.rechazo?.mensaje).toBe(Resultado.ORDEN_ACEPTADA);
    const aplicada = await hasta(() => batallaDe(s)?.estado === EstadoBatalla.BATALLA_APLICADA && batallaDe(s), 60_000, 'el resultado aplicado');
    expect(aplicada.resultado?.versionServidor).toMatch(/^bronzeage-client-batallas/);
    expect(Number(aplicada.resultado!.finMs - aplicada.resultado!.inicioMs)).toBe(1000);
    s.cerrar();
  }, 8 * 60_000);
});
