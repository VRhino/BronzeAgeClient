import { afterEach, describe, expect, it, vi } from 'vitest';
import { CanalChat } from '../src/contrato/gen/bronzeage/v1/session_pb';
import type { EventoChat } from '../src/contrato/sesion';
import { CuboDeRitmo, HistorialChat, borrarHistorialDeChat, canalesDisponibles, cargarHistorial, guardarHistorial } from '../src/ui/chatLogica';

const nombres = (c: Parameters<typeof canalesDisponibles>[0], priv: { id: string; nombre: string }[] = []) => canalesDisponibles(c, priv).map((p) => p.clave);
const dicho = (canal: CanalChat, autorId: string, texto = 'hola', destinoId = ''): Extract<EventoChat, { tipo: 'dicho' }> =>
  ({ tipo: 'dicho', canal, autorId, autorNombre: `N${autorId}`, texto, horaMs: 1, destinoId });

describe('Chat: qué canales hay', () => {
  it('en el mapa región; en la plaza, plaza y no región; en batalla, batalla y bando y ni región ni plaza', () => {
    expect(nombres({ lugar: 'mapa', tieneFaccion: false, enGrupo: false })).toEqual(['region']);
    expect(nombres({ lugar: 'plaza', tieneFaccion: false, enGrupo: false })).toEqual(['plaza']);
    expect(nombres({ lugar: 'batalla', tieneFaccion: false, enGrupo: false })).toEqual(['batalla', 'bando']);
  });
  it('el canal de dentro lleva el nombre del sitio fuera de una plaza (campamento, pueblo, avanzada: Víctor 16-12), y sigue siendo el canal de plaza', () => {
    const [p] = canalesDisponibles({ lugar: 'plaza', tieneFaccion: false, enGrupo: false, dentro: 'Campamento' });
    expect(p).toMatchObject({ clave: 'plaza', canal: CanalChat.CANAL_PLAZA, nombre: 'Campamento' });
    expect(canalesDisponibles({ lugar: 'plaza', tieneFaccion: false, enGrupo: false })[0]!.nombre).toBe('Plaza');
  });
  it('facción y grupo solo si se tienen; un privado por conversación', () => {
    expect(nombres({ lugar: 'mapa', tieneFaccion: true, enGrupo: true }, [{ id: 'a', nombre: 'Aristeo' }, { id: 'b', nombre: 'Doro' }])).toEqual(['region', 'faccion', 'grupo', 'privado:a', 'privado:b']);
    const p = canalesDisponibles({ lugar: 'mapa', tieneFaccion: false, enGrupo: false }, [{ id: 'a', nombre: 'Aristeo' }]).at(-1)!;
    expect(p).toMatchObject({ canal: CanalChat.CANAL_PRIVADO, nombre: 'Aristeo', interlocutorId: 'a', color: '#b07ac0' });
  });
});

describe('Chat: historial', () => {
  it('guarda los últimos 100 por canal y cuenta los no leídos', () => {
    const h = new HistorialChat();
    for (let i = 0; i < 130; i++) h.recibir(dicho(CanalChat.CANAL_REGION, 'x', `m${i}`), 'yo', new Set());
    expect(h.mensajes('region')).toHaveLength(100);
    expect(h.mensajes('region')[0]!.texto).toBe('m30');
    expect(h.noLeidos('region')).toBe(130);
    h.marcarLeido('region');
    expect(h.totalNoLeidos(['region', 'grupo'])).toBe(0);
  });
  it('lo leído al llegar no cuenta, ni las líneas de sistema', () => {
    const h = new HistorialChat();
    h.recibir(dicho(CanalChat.CANAL_GRUPO, 'x'), 'yo', new Set(), true);
    h.agregar('grupo', { horaMs: 1, autorId: '', autorNombre: '', texto: 'Entras en X', sistema: true });
    expect(h.noLeidos('grupo')).toBe(0);
  });
  it('descarta lo de un bloqueado en cualquier canal', () => {
    const h = new HistorialChat();
    expect(h.recibir(dicho(CanalChat.CANAL_REGION, 'malo'), 'yo', new Set(['malo']))).toBeNull();
    expect(h.recibir(dicho(CanalChat.CANAL_PRIVADO, 'malo', 'hola', 'yo'), 'yo', new Set(['malo']))).toBeNull();
    expect(h.mensajes('region')).toHaveLength(0);
    expect(h.privados()).toEqual([]);
  });
  it('el privado va por interlocutor: lo que dice el otro y mi propio eco caen en la misma conversación, y la abre', () => {
    const h = new HistorialChat();
    expect(h.recibir(dicho(CanalChat.CANAL_PRIVADO, 'a', 'te susurro', 'yo'), 'yo', new Set())).toBe('privado:a');
    expect(h.recibir(dicho(CanalChat.CANAL_PRIVADO, 'yo', 'respondo', 'a'), 'yo', new Set())).toBe('privado:a');
    expect(h.mensajes('privado:a').map((m) => m.texto)).toEqual(['te susurro', 'respondo']);
    expect(h.privados()).toEqual([{ id: 'a', nombre: 'Na' }]);
  });
  it('se exporta e importa; un guardado roto da un historial vacío', () => {
    const h = new HistorialChat();
    h.recibir(dicho(CanalChat.CANAL_PRIVADO, 'a'), 'yo', new Set());
    const otro = HistorialChat.importar(h.exportar());
    expect(otro.mensajes('privado:a')).toHaveLength(1);
    expect(otro.privados()).toHaveLength(1);
    expect(otro.noLeidos('privado:a')).toBe(0);
    expect(HistorialChat.importar('{no es json').privados()).toEqual([]);
  });
});

describe('Chat: el cubo de la ráfaga', () => {
  it('cinco lentejas, una menos por mensaje y una nueva cada 2 s', () => {
    let t = 0;
    const c = new CuboDeRitmo(() => t);
    expect(c.estado(CanalChat.CANAL_GRUPO)).toMatchObject({ lentejas: 5, tope: 5, faltaMs: 0 });
    for (let i = 0; i < 5; i++) c.gastar(CanalChat.CANAL_GRUPO);
    expect(c.estado(CanalChat.CANAL_GRUPO).lentejas).toBe(0);
    t = 1000;
    expect(c.estado(CanalChat.CANAL_GRUPO)).toMatchObject({ lentejas: 0, faltaMs: 1000 });
    t = 2000;
    expect(c.estado(CanalChat.CANAL_GRUPO).lentejas).toBe(1);
    t = 7000;
    expect(c.estado(CanalChat.CANAL_GRUPO).lentejas).toBe(3);
    t = 60000;
    expect(c.estado(CanalChat.CANAL_GRUPO)).toMatchObject({ lentejas: 5, faltaMs: 0 });
  });
  it('la región es aparte: una lenteja, una nueva cada 5 s, y no gasta las del resto', () => {
    let t = 0;
    const c = new CuboDeRitmo(() => t);
    c.gastar(CanalChat.CANAL_REGION);
    expect(c.estado(CanalChat.CANAL_REGION)).toMatchObject({ lentejas: 0, tope: 1, faltaMs: 5000 });
    expect(c.estado(CanalChat.CANAL_FACCION).lentejas).toBe(5);
    t = 5000;
    expect(c.estado(CanalChat.CANAL_REGION).lentejas).toBe(1);
  });
  it('devolver y vaciar siguen al servidor: un rechazo por texto no gasta ficha; «demasiado rápido» lo deja en cero', () => {
    const c = new CuboDeRitmo(() => 0);
    c.gastar(CanalChat.CANAL_PLAZA);
    c.devolver(CanalChat.CANAL_PLAZA);
    expect(c.estado(CanalChat.CANAL_PLAZA).lentejas).toBe(5);
    c.devolver(CanalChat.CANAL_PLAZA);
    expect(c.estado(CanalChat.CANAL_PLAZA).lentejas).toBe(5);
    c.vaciar(CanalChat.CANAL_PLAZA);
    expect(c.estado(CanalChat.CANAL_PLAZA).lentejas).toBe(0);
  });
});

describe('Chat: lo guardado en el navegador', () => {
  const almacen = new Map<string, string>();
  const falso = { getItem: (k: string) => almacen.get(k) ?? null, setItem: (k: string, v: string) => void almacen.set(k, v), removeItem: (k: string) => void almacen.delete(k) };
  afterEach(() => { vi.unstubAllGlobals(); almacen.clear(); });

  it('va por héroe: otra cuenta no ve el historial de la anterior, y al cerrar sesión se borra todo', () => {
    vi.stubGlobal('localStorage', falso);
    const h = new HistorialChat();
    h.recibir(dicho(CanalChat.CANAL_REGION, 'x', 'secreto'), 'h1', new Set());
    guardarHistorial('h1', h);
    expect(cargarHistorial('h1').mensajes('region')).toHaveLength(1);
    expect(cargarHistorial('h2').mensajes('region')).toHaveLength(0);
  });
  it('sin almacenamiento (o lleno) no se rompe', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('lleno'); } });
    expect(() => guardarHistorial('h1', new HistorialChat())).not.toThrow();
    expect(cargarHistorial('h1').privados()).toEqual([]);
    expect(() => borrarHistorialDeChat()).not.toThrow();
  });
  it('borrarHistorialDeChat quita las claves del chat y deja las demás', () => {
    const datos: Record<string, string> = { 'bronzeage.chat.h1': '{}', 'bronzeage.chat.h2': '{}', 'bronzeage.rejilla': '1' };
    vi.stubGlobal('localStorage', Object.assign(datos, { removeItem: (k: string) => { delete datos[k]; } }));
    borrarHistorialDeChat();
    expect(Object.keys(datos).filter((k) => k !== 'removeItem')).toEqual(['bronzeage.rejilla']);
  });
});
