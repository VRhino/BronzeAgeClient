// La sesión del contrato 05: un WebSocket con tramas binarias (una trama = un `MensajeDeServidor` / `MensajeDeCliente`), zstd negociado,
// secuencia sin huecos, órdenes con respuesta causal, reloj sincronizado y reanudación por versión con lo que guarda el `Almacen`.
// Es solo transporte: no sabe nada de la interfaz; quien la usa escucha `alCambiar` y lee el almacén.
import { create, fromBinary, toBinary, type MessageInitShape } from '@bufbuild/protobuf';
import { decompress } from 'fzstd';
import { RectanguloSchema, type Rectangulo } from './gen/bronzeage/v1/common_pb';
import type { EventoDominio } from './gen/bronzeage/v1/events_pb';
import { OrdenSchema } from './gen/bronzeage/v1/orders_pb';
import {
  MensajeDeClienteSchema,
  MensajeDeServidorSchema,
  TipoCliente,
  type Aviso,
  type Bienvenida,
  type CanalChat,
  type Cronica,
  type ErrorSesion,
  type FichaDeHeroe,
  type FronteraPrevista,
  type MensajeDeCliente,
  type Reloj,
  type ResultadoOrden,
} from './gen/bronzeage/v1/session_pb';
import { Almacen, Incoherencia, clavesSuscritas } from './almacen';

/** El cuerpo de una orden, sin `peticion_id` (lo pone la sesión): `{ case: 'crearHeroe', value: {...} }`. */
import { medidas } from './medidas';

/** Lo que la centralita del chat manda y no es estado: un mensaje, un rechazo, o qué amigos están conectados (al entrar la lista entera; luego los cambios). */
export type EventoChat =
  | { tipo: 'dicho'; canal: CanalChat; autorId: string; autorNombre: string; texto: string; horaMs: number; destinoId: string }
  | { tipo: 'rechazo'; codigo: string; mensaje: string }
  | { tipo: 'amigos'; conectados: string[]; desconectados: string[] };

export type CuerpoDeOrden = Exclude<MessageInitShape<typeof OrdenSchema>['cuerpo'], undefined>;

export type EstadoSesion = 'desconectada' | 'conectando' | 'abierta' | 'reconectando' | 'cerrada';

export interface OpcionesSesion {
  /** `ws://host:puerto/` del servidor. */
  url: string;
  token: string;
  /** Mientras el contrato no tenga uno para el cliente web de jugador, `CLIENTE_UNITY`. */
  cliente?: TipoCliente;
  versionCliente: string;
  almacen?: Almacen;
  /** El hash del artefacto de mundo que ya se tiene (no hace falta bajarlo otra vez). */
  mundoHash?: string;
  /** Reconectar solo al caerse la conexión (por defecto sí). */
  reconectar?: boolean;
  /** Para Node o pruebas: el constructor de WebSocket. */
  WebSocket?: typeof WebSocket;
}

const ZSTD = [0x28, 0xb5, 0x2f, 0xfd];
const PING_MS = 10_000;

interface Pendiente<T> {
  resolver: (r: T) => void;
  rechazar: (e: Error) => void;
}

/** Una sesión que acaba con un `ErrorSesion` fatal (token caducado, rol no permitido...). */
export class ErrorDeSesion extends Error {
  constructor(readonly codigo: string, mensaje: string, readonly fatal: boolean) {
    super(mensaje);
  }
}

export class Sesion {
  readonly almacen: Almacen;
  estado: EstadoSesion = 'desconectada';
  bienvenida?: Bienvenida;

  private ws?: WebSocket;
  private secuencia = 0n;
  private vista?: Rectangulo;
  /** El mapa del jugador está cerrado (`CambiarVista.pausa`, 2026-12-07): la VISTA solo sigue lo de donde está el héroe. */
  private vistaEnPausa = false;
  /** La última `CambiarVista.peticion` mandada, y quien espera la `Delta` (o la `Foto`) de VISTA que la contesta. */
  private peticionVista = 0;
  private esperasVista: { peticion: number; resolver: () => void }[] = [];
  private intentos = 0;
  private cerradaAPeticion = false;
  private temporizadorPing?: ReturnType<typeof setInterval>;
  private ordenes = new Map<string, Pendiente<ResultadoOrden>>();
  private cronicas = new Map<string, Pendiente<Cronica>>();
  private enEspera: { peticionId: string; mensaje: MensajeDeCliente }[] = [];
  private abriendo?: Pendiente<Bienvenida>;

  // El reloj de mundo: `mundoMs` en el instante local `localMs` (performance.now), con su factor; `rtt` de la mejor muestra.
  private reloj = { mundoMs: 0, localMs: 0, factor: 1, pausado: true, rtt: Number.POSITIVE_INFINITY };

  private oyentesCambio = new Set<(ambito: string) => void>();
  private oyentesEvento = new Set<(ambito: string, e: EventoDominio) => void>();
  private oyentesAusencia = new Set<(e: EventoDominio) => void>();
  private oyentesAviso = new Set<(a: Aviso) => void>();
  private oyentesEstado = new Set<(e: EstadoSesion, error?: ErrorSesion) => void>();
  private oyentesBienvenida = new Set<(b: Bienvenida) => void>();
  private oyentesChat = new Set<(e: EventoChat) => void>();
  private fichas = new Map<string, Pendiente<FichaDeHeroe>[]>();
  private frontera: { asentamientoId: string; x: bigint; y: bigint; etapa: number; resolver: (f: FronteraPrevista) => void } | null = null;

  constructor(private readonly op: OpcionesSesion) {
    this.almacen = op.almacen ?? new Almacen();
  }

  /** Abre la sesión y resuelve con la `Bienvenida` (las fotos de los ámbitos llegan justo después y avisan por `alCambiar`). */
  abrir(): Promise<Bienvenida> {
    this.cerradaAPeticion = false;
    return new Promise((resolver, rechazar) => {
      this.abriendo = { resolver, rechazar };
      this.conectar('conectando');
    });
  }

  cerrar(): void {
    this.cerradaAPeticion = true;
    this.pararPing();
    this.ws?.close();
    this.fijarEstado('cerrada');
    this.fallarPendientes(new Error('sesión cerrada'));
    this.soltarEsperasVista(Number.POSITIVE_INFINITY);
  }

  /** Da una orden. Resuelve con su `ResultadoOrden`: cuando llega, el almacén ya tiene lo que la orden cambió (respuesta causal). */
  ordenar(cuerpo: CuerpoDeOrden, versionEsperada?: bigint): Promise<ResultadoOrden> {
    const peticionId = idDePeticion();
    const orden = create(OrdenSchema, { peticionId, versionEsperada, cuerpo });
    const mensaje = create(MensajeDeClienteSchema, { cuerpo: { case: 'orden', value: orden } });
    medidas.ordenSale(peticionId, cuerpo.case ?? 'orden');
    return new Promise((resolver, rechazar) => {
      this.ordenes.set(peticionId, { resolver, rechazar });
      this.encolar(peticionId, mensaje);
    });
  }

  /** Habla en un canal del chat (no es una orden: no gasta el tope de órdenes ni espera respuesta; un rechazo llega por `alChat`). `false` si la sesión no está abierta. */
  hablar(canal: CanalChat, texto: string, destinoHeroeId = ''): boolean {
    if (this.estado !== 'abierta') return false;
    this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'hablar', value: { canal, destinoHeroeId, texto } } }));
    return true;
  }

  /** La tarjeta de un héroe conectado (Mayús+clic en su nombre). Si no está conectado el servidor contesta con `chat.no_conectado` (`alChat`) y esta promesa se rechaza a los 4 s. */
  pedirFicha(heroeId: string): Promise<FichaDeHeroe> {
    return new Promise((resolver, rechazar) => {
      if (this.estado !== 'abierta') { rechazar(new Error('sesión no abierta')); return; }
      const espera: Pendiente<FichaDeHeroe> = { resolver, rechazar };
      this.fichas.set(heroeId, [...(this.fichas.get(heroeId) ?? []), espera]);
      setTimeout(() => {
        const cola = this.fichas.get(heroeId)?.filter((x) => x !== espera);
        if (cola) this.fichas.set(heroeId, cola);
        rechazar(new Error('sin ficha'));
      }, 4000);
      this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'pedirFicha', value: { heroeId } } }));
    });
  }

  /** Cómo quedaría la tierra de `asentamientoId` (vacío: de una ciudad nueva) con lo que se levante en `punto` (milésimas). El servidor solo contesta a la última pregunta: la promesa de las anteriores no se resuelve. */
  pedirFrontera(asentamientoId: string, punto: { x: bigint; y: bigint }, etapa: number): Promise<FronteraPrevista> {
    return new Promise((resolver) => {
      this.frontera = { asentamientoId, ...punto, etapa, resolver };
      this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'pedirFrontera', value: { asentamientoId, punto, etapa } } }));
    });
  }

  /** Una página de la crónica pública (hacia atrás con `hastaVersion`, hacia delante con `desdeVersion`). */
  pedirCronica(p: { desdeVersion?: bigint; hastaVersion?: bigint; limite?: number } = {}): Promise<Cronica> {
    const peticionId = idDePeticion();
    const mensaje = create(MensajeDeClienteSchema, {
      cuerpo: { case: 'pedirCronica', value: { peticionId, desdeVersion: p.desdeVersion, hastaVersion: p.hastaVersion, limite: p.limite ?? 0 } },
    });
    return new Promise((resolver, rechazar) => {
      this.cronicas.set(peticionId, { resolver, rechazar });
      this.encolar(peticionId, mensaje);
    });
  }

  /** Fija el rectángulo de la `VISTA` (milésimas de unidad) y la saca de la pausa. Se vuelve a pedir solo al reconectar. Resuelve cuando llega
   * lo que la contesta: la `Delta` de VISTA con su petición o, si aún no estaba abierta, su `Foto`. */
  cambiarVista(r: MessageInitShape<typeof RectanguloSchema>): Promise<void> {
    this.vista = create(RectanguloSchema, r);
    this.vistaEnPausa = false;
    const peticion = ++this.peticionVista;
    if (this.estado === 'abierta') this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'vista', value: { rectangulo: this.vista, peticion } } }));
    return new Promise((resolver) => this.esperasVista.push({ peticion, resolver }));
  }

  /** El mapa se cierra: la VISTA sigue abierta, pero el servidor solo manda lo de donde está el héroe y lo que no tiene lugar; lo demás se
   * queda como estaba hasta el `cambiarVista` siguiente. Quien esperaba una respuesta deja de esperarla. */
  pausarVista(): void {
    if (!this.vista || this.vistaEnPausa) return;
    this.vistaEnPausa = true;
    this.soltarEsperasVista(Number.POSITIVE_INFINITY);
    if (this.estado === 'abierta') this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'vista', value: { pausa: true } } }));
  }

  /** El instante de mundo ahora, en ms de época, evaluado con el reloj sincronizado. */
  ahoraMundo(): number {
    const r = this.reloj;
    if (r.pausado) return r.mundoMs;
    return r.mundoMs + (ahoraLocal() - r.localMs) * r.factor;
  }

  get relojPausado(): boolean {
    return this.reloj.pausado;
  }

  alCambiar(f: (ambito: string) => void): () => void { return suscribir(this.oyentesCambio, f); }
  alEvento(f: (ambito: string, e: EventoDominio) => void): () => void { return suscribir(this.oyentesEvento, f); }
  /** Lo que pasó mientras el héroe estaba fuera: llega en la foto de su ámbito. */
  alEventoDeAusencia(f: (e: EventoDominio) => void): () => void { return suscribir(this.oyentesAusencia, f); }
  alAviso(f: (a: Aviso) => void): () => void { return suscribir(this.oyentesAviso, f); }
  alEstado(f: (e: EstadoSesion, error?: ErrorSesion) => void): () => void { return suscribir(this.oyentesEstado, f); }
  alBienvenida(f: (b: Bienvenida) => void): () => void { return suscribir(this.oyentesBienvenida, f); }
  alChat(f: (e: EventoChat) => void): () => void { return suscribir(this.oyentesChat, f); }

  // ─────────────────────────── por dentro ───────────────────────────

  /** Suelta a quien esperaba una respuesta de VISTA hasta la petición `hasta` (una `Foto` las contesta todas). */
  private soltarEsperasVista(hasta: number): void {
    const listas = this.esperasVista.filter((e) => e.peticion <= hasta);
    this.esperasVista = this.esperasVista.filter((e) => e.peticion > hasta);
    for (const e of listas) e.resolver();
  }

  private conectar(estado: EstadoSesion): void {
    this.fijarEstado(estado);
    const WS = this.op.WebSocket ?? WebSocket;
    const ws = new WS(this.op.url);
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    this.secuencia = 0n;
    ws.onopen = () => {
      const hola = this.almacen.hola({
        token: this.op.token,
        cliente: this.op.cliente ?? TipoCliente.CLIENTE_UNITY,
        versionCliente: this.op.versionCliente,
        mundoHash: this.op.mundoHash,
        relojClienteMs: BigInt(Math.round(ahoraLocal())),
      });
      this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'hola', value: hola } }));
    };
    // Solo cuenta lo que llega por la conexión vigente: tras `reiniciarConexion`, la vieja aún puede entregar lo que tenía en cola, y su secuencia
    // no es la de la nueva (se tomaba por un hueco y se reiniciaba otra vez, en bucle: los ámbitos se vaciaban y volvían a cada rato).
    ws.onmessage = (ev) => {
      if (ws !== this.ws) return;
      medidas.recibido((ev.data as ArrayBuffer).byteLength);
      this.recibir(new Uint8Array(ev.data as ArrayBuffer));
    };
    ws.onclose = () => this.alCerrarse(ws);
    ws.onerror = () => {};
  }

  private recibir(trama: Uint8Array): void {
    if (ZSTD.every((b, i) => trama[i] === b)) trama = decompress(trama);
    const m = fromBinary(MensajeDeServidorSchema, trama);
    if (m.secuencia !== this.secuencia + 1n) {
      // Un hueco es un error del servidor: se reanuda con lo que hay.
      this.reiniciarConexion();
      return;
    }
    this.secuencia = m.secuencia;
    for (const [id, nombre] of Object.entries(m.nombresHeroes)) this.almacen.nombresHeroes.set(id, nombre);
    const c = m.cuerpo;
    switch (c.case) {
      case 'bienvenida': {
        this.bienvenida = c.value;
        if (c.value.reloj) this.ajustarReloj(c.value.reloj, Number.POSITIVE_INFINITY);
        // Lo que reanuda con foto o es nuevo llega en su mensaje; lo que ya no está suscrito se descarta.
        const suscritos = clavesSuscritas(c.value.ambitos);
        // La VISTA no se reanuda: se vuelve a pedir abajo (`cambiarVista`) y llega como foto. Hasta entonces se queda la de antes, para que el
        // mapa no se vacíe un momento (los campamentos y las columnas a la vista parpadeaban en cada reconexión).
        for (const k of [...this.almacen.ambitos.keys()]) if (!suscritos.has(k) && !(k.startsWith('VISTA:') && this.vista)) this.almacen.ambitos.delete(k);
        this.intentos = 0;
        this.fijarEstado('abierta');
        this.iniciarPing();
        // Con el mapa cerrado, se reabre con el último rectángulo (llega su foto) y se vuelve a pausar.
        if (this.vista) {
          const enPausa = this.vistaEnPausa;
          void this.cambiarVista(this.vista as Rectangulo);
          if (enPausa) this.pausarVista();
        }
        for (const p of this.enEspera) this.enviar(p.mensaje);
        for (const f of this.oyentesBienvenida) f(c.value);
        this.abriendo?.resolver(c.value);
        this.abriendo = undefined;
        break;
      }
      case 'foto':
      case 'delta':
      case 'revocado': {
        let ambito: string | undefined;
        try {
          const desde = performance.now();
          ambito = this.almacen.aplicar(c);
          medidas.aplicado(performance.now() - desde);
        } catch (e) {
          if (e instanceof Incoherencia) {
            console.warn('[sesion] incoherencia, se reanuda:', e.message);
            // Lo que no encaja se tira y se pide de nuevo: el servidor lo manda como foto. Solo ese ámbito, si se sabe cuál: vaciarlo todo
            // dejaba la pantalla sin nada (sin planta, sin campamentos) hasta la reconexión.
            if (e.ambito) this.almacen.ambitos.delete(e.ambito);
            else this.almacen.vaciar();
            this.reiniciarConexion();
            return;
          }
          throw e;
        }
        if (ambito?.startsWith('VISTA:')) this.soltarEsperasVista(c.case === 'foto' ? Number.POSITIVE_INFINITY : c.case === 'delta' ? c.value.peticionVista : 0);
        if (c.case === 'foto') for (const ev of c.value.eventos) for (const f of this.oyentesAusencia) f(ev);
        if (c.case === 'delta') for (const ev of c.value.eventos) for (const f of this.oyentesEvento) f(ambito!, ev);
        if (ambito) for (const f of this.oyentesCambio) f(ambito);
        break;
      }
      case 'resultado': {
        medidas.ordenVuelve(c.value.peticionId);
        const p = this.ordenes.get(c.value.peticionId);
        this.ordenes.delete(c.value.peticionId);
        this.sacarDeEspera(c.value.peticionId);
        p?.resolver(c.value);
        break;
      }
      case 'cronica': {
        const p = this.cronicas.get(c.value.peticionId);
        this.cronicas.delete(c.value.peticionId);
        this.sacarDeEspera(c.value.peticionId);
        p?.resolver(c.value);
        break;
      }
      case 'dicho': {
        const d = c.value;
        for (const f of this.oyentesChat) f({ tipo: 'dicho', canal: d.canal, autorId: d.autorHeroeId, autorNombre: d.autorNombre, texto: d.texto, horaMs: Number(d.horaMs), destinoId: d.destinoHeroeId });
        break;
      }
      case 'chatRechazado':
        for (const f of this.oyentesChat) f({ tipo: 'rechazo', codigo: c.value.codigo, mensaje: c.value.mensaje });
        break;
      case 'ficha': {
        const cola = this.fichas.get(c.value.heroeId) ?? [];
        this.fichas.delete(c.value.heroeId);
        for (const p of cola) p.resolver(c.value);
        break;
      }
      case 'fronteraPrevista': {
        const { asentamientoId, punto, etapa } = c.value, f = this.frontera;
        if (f && f.asentamientoId === asentamientoId && f.etapa === etapa && f.x === punto?.x && f.y === punto.y) f.resolver(c.value);
        break;
      }
      case 'amigosConectados':
        for (const f of this.oyentesChat) f({ tipo: 'amigos', conectados: [...c.value.conectados], desconectados: [...c.value.desconectados] });
        break;
      case 'pong': {
        const envio = Number(c.value.clienteEnvioMs);
        const rtt = ahoraLocal() - envio;
        medidas.ping(rtt);
        if (c.value.reloj) this.ajustarReloj(c.value.reloj, rtt);
        break;
      }
      case 'aviso':
        if (c.value.reloj) this.ajustarReloj(c.value.reloj, Number.POSITIVE_INFINITY, true);
        for (const f of this.oyentesAviso) f(c.value);
        // Otra sesión de la misma cuenta (otra pestaña) la ha sustituido: el servidor cierra esta. Reconectar sola la echaría a su vez, y las dos
        // se echarían una a la otra sin parar (los ámbitos se vaciaban y volvían a cada rato). Se queda cerrada hasta que el jugador lo pida.
        // El servidor se para (un despliegue o un reinicio): tampoco se reconecta sola; la interfaz espera a que vuelva y recarga la página, así
        // no se acumulan órdenes ni vuelven todos a la vez, y quien vuelve lo hace con el cliente nuevo si lo hay.
        if (c.value.codigo === 'sesion.reemplazada' || c.value.codigo === 'servidor.reiniciando') {
          const codigo = c.value.codigo === 'sesion.reemplazada' ? 'sesion_reemplazada' : 'servidor_reiniciando';
          this.cerradaAPeticion = true;
          this.pararPing();
          const error = new ErrorDeSesion(codigo, c.value.mensaje || codigo, true);
          this.fallarPendientes(error);
          this.fijarEstado('cerrada', { codigo, mensaje: error.message, fatal: true } as unknown as ErrorSesion);
          this.ws?.close();
        }
        break;
      case 'error': {
        const e = c.value;
        if (e.fatal) {
          this.cerradaAPeticion = true;
          const error = new ErrorDeSesion(e.codigo, e.mensaje, true);
          this.abriendo?.rechazar(error);
          this.abriendo = undefined;
          this.fallarPendientes(error);
          this.fijarEstado('cerrada', e);
          this.ws?.close();
        } else {
          for (const f of this.oyentesAviso) f({ codigo: e.codigo, mensaje: e.mensaje } as Aviso);
        }
        break;
      }
      default:
        break;
    }
  }

  /** Con una muestra de reloj nueva: se queda con la de menor ida y vuelta (la más fiable), salvo que el reloj haya cambiado de ritmo. */
  private ajustarReloj(r: Reloj, rtt: number, forzar = false): void {
    const factor = r.factorMilesimas / 1000;
    const cambio = forzar || factor !== this.reloj.factor || r.pausado !== this.reloj.pausado;
    const ida = Number.isFinite(rtt) ? rtt / 2 : 0;
    if (!cambio && Number.isFinite(this.reloj.rtt) && rtt > this.reloj.rtt * 1.5) return;
    this.reloj = {
      mundoMs: Number(r.mundoMs) + (r.pausado ? 0 : ida * factor),
      localMs: ahoraLocal(),
      factor,
      pausado: r.pausado,
      rtt: Number.isFinite(rtt) ? Math.min(rtt, cambio ? rtt : this.reloj.rtt) : this.reloj.rtt,
    };
  }

  private encolar(peticionId: string, mensaje: MensajeDeCliente): void {
    this.enEspera.push({ peticionId, mensaje });
    if (this.estado === 'abierta') this.enviar(mensaje);
  }

  private sacarDeEspera(peticionId: string): void {
    this.enEspera = this.enEspera.filter((p) => p.peticionId !== peticionId);
  }

  private enviar(m: MensajeDeCliente): void {
    if (this.ws?.readyState === 1) this.ws.send(toBinary(MensajeDeClienteSchema, m));
  }

  private iniciarPing(): void {
    this.pararPing();
    const ping = () => this.enviar(create(MensajeDeClienteSchema, { cuerpo: { case: 'ping', value: { clienteEnvioMs: BigInt(Math.round(ahoraLocal())) } } }));
    ping();
    this.temporizadorPing = setInterval(ping, PING_MS);
  }

  private pararPing(): void {
    if (this.temporizadorPing) clearInterval(this.temporizadorPing);
    this.temporizadorPing = undefined;
  }

  private reiniciarConexion(): void {
    const ws = this.ws;
    this.ws = undefined;
    ws?.close();
    this.alCerrarse(ws);
  }

  private alCerrarse(ws: WebSocket | undefined): void {
    if (ws && this.ws && ws !== this.ws) return; // una conexión vieja que acaba de cerrarse
    this.pararPing();
    if (this.cerradaAPeticion || this.op.reconectar === false) {
      if (this.estado !== 'cerrada') this.fijarEstado('cerrada');
      const error = new Error('la conexión se cerró');
      this.abriendo?.rechazar(error);
      this.abriendo = undefined;
      this.fallarPendientes(error);
      return;
    }
    // Las órdenes en vuelo se vuelven a mandar con su mismo `peticion_id`: si ya se aplicaron, el servidor contesta `ORDEN_DUPLICADA`.
    const espera = Math.min(30_000, 500 * 2 ** this.intentos++);
    this.fijarEstado('reconectando');
    setTimeout(() => {
      if (!this.cerradaAPeticion) this.conectar('reconectando');
    }, espera);
  }

  private fallarPendientes(e: Error): void {
    for (const p of this.ordenes.values()) p.rechazar(e);
    for (const p of this.cronicas.values()) p.rechazar(e);
    this.ordenes.clear();
    this.cronicas.clear();
    this.enEspera = [];
    medidas.olvidarOrdenes();
  }

  private fijarEstado(e: EstadoSesion, error?: ErrorSesion): void {
    this.estado = e;
    for (const f of this.oyentesEstado) f(e, error);
  }
}

function suscribir<F>(s: Set<F>, f: F): () => void {
  s.add(f);
  return () => s.delete(f);
}

function ahoraLocal(): number {
  return globalThis.performance?.now() ?? Date.now();
}

function idDePeticion(): string {
  return globalThis.crypto?.randomUUID?.() ?? `p-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
