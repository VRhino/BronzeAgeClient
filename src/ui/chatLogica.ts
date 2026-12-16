// La lógica del chat por canales sin DOM ni red: qué canales hay según el sitio, el historial por canal con sus no leídos, el cubo de la ráfaga
// (lo que el servidor deja hablar) y lo que se guarda en el navegador. Diseño: Docs/Mechanics/Grupos_Y_Chat.md §6 del motor.
import { CanalChat } from '../contrato/gen/bronzeage/v1/session_pb';
import type { EventoChat } from '../contrato/sesion';

export type Lugar = 'mapa' | 'plaza' | 'batalla';
/** `dentro`: cómo se llama la pestaña del canal de dentro donde no es una plaza (el campamento, el pueblo o la avanzada tienen el suyo, como en el motor). */
export interface ContextoChat { lugar: Lugar; tieneFaccion: boolean; enGrupo: boolean; dentro?: string }

/** Una pestaña: `clave` es el canal, o `privado:<id>` para cada conversación. */
export interface PestanaChat { clave: string; canal: CanalChat; nombre: string; color: string; interlocutorId?: string }
export interface MensajeChat { horaMs: number; autorId: string; autorNombre: string; texto: string; sistema?: boolean }

export const MAX_LETRAS = 200;
const MAX_HISTORIAL = 100;

const CANALES: Record<number, { nombre: string; color: string; clave: string }> = {
  [CanalChat.CANAL_REGION]: { nombre: 'Región', color: '#c9b27a', clave: 'region' },
  [CanalChat.CANAL_PLAZA]: { nombre: 'Plaza', color: '#d9895a', clave: 'plaza' },
  [CanalChat.CANAL_FACCION]: { nombre: 'Facción', color: '#d8b878', clave: 'faccion' },
  [CanalChat.CANAL_GRUPO]: { nombre: 'Grupo', color: '#7fc25a', clave: 'grupo' },
  [CanalChat.CANAL_PRIVADO]: { nombre: 'Privado', color: '#b07ac0', clave: 'privado' },
  [CanalChat.CANAL_BATALLA]: { nombre: 'Batalla', color: '#cf5330', clave: 'batalla' },
  [CanalChat.CANAL_BANDO]: { nombre: 'Bando', color: '#5a9bc2', clave: 'bando' },
};

export const claveDeCanal = (canal: CanalChat, interlocutorId = ''): string =>
  canal === CanalChat.CANAL_PRIVADO ? `privado:${interlocutorId}` : (CANALES[canal]?.clave ?? String(canal));

/** Las pestañas que se pueden usar ahora: región en el mapa, la de dentro en una plaza, un campamento, un pueblo o una avanzada, batalla y bando combatiendo; facción y grupo si los hay; un privado por conversación. */
export function canalesDisponibles(ctx: ContextoChat, privados: { id: string; nombre: string }[] = []): PestanaChat[] {
  const lista: CanalChat[] = [
    ...(ctx.lugar === 'mapa' ? [CanalChat.CANAL_REGION] : ctx.lugar === 'plaza' ? [CanalChat.CANAL_PLAZA] : [CanalChat.CANAL_BATALLA, CanalChat.CANAL_BANDO]),
    ...(ctx.tieneFaccion ? [CanalChat.CANAL_FACCION] : []),
    ...(ctx.enGrupo ? [CanalChat.CANAL_GRUPO] : []),
  ];
  const pestana = (canal: CanalChat): PestanaChat => ({ clave: claveDeCanal(canal), canal, nombre: (canal === CanalChat.CANAL_PLAZA && ctx.dentro) || CANALES[canal]!.nombre, color: CANALES[canal]!.color });
  return [
    ...lista.map(pestana),
    ...privados.map((p) => ({ ...pestana(CanalChat.CANAL_PRIVADO), clave: claveDeCanal(CanalChat.CANAL_PRIVADO, p.id), nombre: p.nombre, interlocutorId: p.id })),
  ];
}

/** El historial: los últimos 100 mensajes de cada canal (cada privado por interlocutor), los no leídos y los nombres de las conversaciones abiertas. */
export class HistorialChat {
  private canales = new Map<string, MensajeChat[]>();
  private sinLeer = new Map<string, number>();
  private nombres = new Map<string, string>();

  mensajes(clave: string): readonly MensajeChat[] { return this.canales.get(clave) ?? []; }
  noLeidos(clave: string): number { return this.sinLeer.get(clave) ?? 0; }
  /** Los no leídos de las pestañas dadas (las que se pueden ver ahora). */
  totalNoLeidos(claves: string[]): number { return claves.reduce((n, c) => n + this.noLeidos(c), 0); }
  marcarLeido(clave: string): void { this.sinLeer.delete(clave); }
  /** Las conversaciones privadas abiertas, por orden de apertura. */
  privados(): { id: string; nombre: string }[] { return [...this.nombres].map(([id, nombre]) => ({ id, nombre })); }
  abrirPrivado(id: string, nombre: string): void { this.nombres.set(id, nombre); }

  agregar(clave: string, m: MensajeChat, leido = false): void {
    const l = this.canales.get(clave) ?? [];
    l.push(m);
    if (l.length > MAX_HISTORIAL) l.splice(0, l.length - MAX_HISTORIAL);
    this.canales.set(clave, l);
    if (!leido && !m.sistema) this.sinLeer.set(clave, this.noLeidos(clave) + 1);
  }

  /** Mete un `dicho` en su canal. Devuelve la clave, o `null` si lo manda un bloqueado (no se ve en ningún canal) o no es un canal que se sepa. */
  recibir(e: Extract<EventoChat, { tipo: 'dicho' }>, yoId: string, bloqueados: ReadonlySet<string>, leido = false): string | null {
    if (bloqueados.has(e.autorId) || !CANALES[e.canal]) return null;
    let clave = claveDeCanal(e.canal);
    if (e.canal === CanalChat.CANAL_PRIVADO) {
      const yo = e.autorId === yoId;
      const otro = yo ? e.destinoId : e.autorId;
      clave = claveDeCanal(e.canal, otro);
      // si hablo yo, el nombre del otro ya está (lo abrí al susurrar); si habla él, lo trae el mensaje
      if (!yo || !this.nombres.has(otro)) this.nombres.set(otro, yo ? otro : e.autorNombre);
    }
    this.agregar(clave, { horaMs: e.horaMs, autorId: e.autorId, autorNombre: e.autorNombre, texto: e.texto }, leido);
    return clave;
  }

  exportar(): string { return JSON.stringify({ canales: [...this.canales], nombres: [...this.nombres] }); }
  /** Lo guardado; lo ilegible se ignora. Lo cargado cuenta como leído. */
  static importar(texto: string | null): HistorialChat {
    const h = new HistorialChat();
    try {
      const d = JSON.parse(texto ?? '{}') as { canales?: [string, MensajeChat[]][]; nombres?: [string, string][] };
      for (const [c, l] of d.canales ?? []) h.canales.set(c, l.slice(-MAX_HISTORIAL));
      for (const [i, n] of d.nombres ?? []) h.nombres.set(i, n);
    } catch { /* guardado roto: se empieza de cero */ }
    return h;
  }
}

/** El cubo de lentejas del servidor: ráfaga de 5 con una nueva cada 2 s; la región, aparte, de 1 con una cada 5 s. Solo es lo que se dibuja: manda el servidor. */
export class CuboDeRitmo {
  private niveles = new Map<'general' | 'region', { n: number; desde: number }>();
  constructor(private reloj: () => number = Date.now) {}

  private static datos = (canal: CanalChat) => (canal === CanalChat.CANAL_REGION ? { tipo: 'region' as const, tope: 1, cadaMs: 5000 } : { tipo: 'general' as const, tope: 5, cadaMs: 2000 });

  /** Lentejas disponibles (enteras) y las que caben en el cubo del canal. */
  estado(canal: CanalChat): { lentejas: number; tope: number; faltaMs: number } {
    const { tipo, tope, cadaMs } = CuboDeRitmo.datos(canal);
    const ahora = this.reloj();
    const c = this.niveles.get(tipo) ?? { n: tope, desde: ahora };
    const n = Math.min(tope, c.n + Math.floor((ahora - c.desde) / cadaMs));
    const desde = n >= tope ? ahora : c.desde + (n - c.n) * cadaMs;
    this.niveles.set(tipo, { n, desde });
    return { lentejas: n, tope, faltaMs: n >= tope ? 0 : cadaMs - (ahora - desde) };
  }
  gastar(canal: CanalChat): void { this.poner(canal, (n) => Math.max(0, n - 1)); }
  /** Un rechazo por canal, texto o destino no gasta ficha. */
  devolver(canal: CanalChat): void { this.poner(canal, (n, tope) => Math.min(tope, n + 1)); }
  /** El servidor dijo «demasiado rápido»: el cubo está vacío aunque la cuenta de aquí diga otra cosa. */
  vaciar(canal: CanalChat): void { this.poner(canal, () => 0); }

  private poner(canal: CanalChat, f: (n: number, tope: number) => number): void {
    const { tipo, tope } = CuboDeRitmo.datos(canal);
    const { lentejas } = this.estado(canal);
    // con el cubo lleno la cuenta de la recarga arranca ahora; si no, sigue la que llevaba
    this.niveles.set(tipo, { n: f(lentejas, tope), desde: lentejas >= tope ? this.reloj() : this.niveles.get(tipo)!.desde });
  }
}

const PREFIJO = 'bronzeage.chat.';
export const guardarHistorial = (heroeId: string, h: HistorialChat): void => { try { localStorage.setItem(PREFIJO + heroeId, h.exportar()); } catch { /* sin almacenamiento: el chat vale para esta sesión */ } };
export const cargarHistorial = (heroeId: string): HistorialChat => {
  try { return HistorialChat.importar(localStorage.getItem(PREFIJO + heroeId)); } catch { return new HistorialChat(); }
};
/** Al cerrar sesión: el historial de ningún héroe queda en el navegador. */
export function borrarHistorialDeChat(): void {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).forEach((k) => localStorage.removeItem(k)); } catch { /* sin almacenamiento: nada que borrar */ }
}
