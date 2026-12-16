// La capa social (Grupos_Y_Chat): lo que vive encima de cualquier pantalla del juego —el chat abajo a la izquierda, la tira del grupo a la
// izquierda y los avisos de invitación arriba al centro— y se pone al día con cada refresco de la proyección. Une `chat.ts` y `compania.ts` con
// el estado; no pinta nada propio. El chat es uno solo para todas las pantallas: se monta la primera vez y se quita al cerrar sesión.
import { datosSociales, type ProyeccionJugador } from '../apiCliente';
import { estadoCliente } from './estadoCliente';
import { regionEn } from '../mundo/region';
import { montarChat } from './chat';
import { borrarHistorialDeChat, type Lugar } from './chatLogica';
import { cablearAvisosSociales, htmlAvisosSociales, htmlTiraDelGrupo } from './compania';
import { nombreDePueblo } from './pueblos';
import { mostrar } from './avisos';
import { pintar } from './repintado';

export interface OpcionesCapaSocial {
  ejecutar: (tipo: string, params: object) => Promise<string | null>;
  escapar: (s: string) => string;
}

/** Una orden lanzada desde el menú de un nombre: si el servidor la rechaza, el motivo sale flotando arriba. */
const ordenar = (op: OpcionesCapaSocial, tipo: string, params: object): void => { void op.ejecutar(tipo, params).then((m) => { if (m) mostrar(m, true); }); };

let chat: ReturnType<typeof montarChat> | null = null;
let heroeDelChat = '';

/** Dónde está el héroe, para saber qué canales tiene: en una batalla, dentro de un sitio (plaza, campamento, pueblo, avanzada: cada uno con su canal de dentro, como el motor) o en el mapa. */
function lugarDe(p: ProyeccionJugador): Lugar {
  if (document.querySelector('#batalla')) return 'batalla';
  const t = p.heroe.ubicacion.tipo;
  return t === 'columna' || t === 'caravana' || t === 'desconectado' ? 'mapa' : 'plaza';
}

function contenedor(clase: string): HTMLElement {
  let el = document.querySelector<HTMLElement>(`.${clase}`);
  if (!el) {
    el = document.createElement('div');
    el.className = clase;
    document.body.appendChild(el);
  }
  return el;
}

/** Abre el chat en un privado con ese amigo (desde la pestaña Amigos de Compañía). */
export function susurrarAAmigo(nombre: string): void {
  const amigo = datosSociales()?.amigos.find((a) => a.nombre === nombre);
  if (amigo) chat?.susurrarA(amigo.id, amigo.nombre);
}

/** Quita lo social de la pantalla y olvida el historial del chat (al cerrar sesión o si cambia el héroe). */
/** Al entrar en una batalla o salir de ella: el mundo está desmontado y nadie repinta, así que el chat cambia aquí de canales (batalla y bando). */
export function cambiarLugarDelChat(): void {
  chat?.actualizar();
}

export function quitarCapaSocial(): void {
  chat?.destruir();
  chat = null;
  heroeDelChat = '';
  document.querySelectorAll('.chat-raiz, .tira-grupo-capa, .compania-avisos').forEach((el) => el.remove());
  borrarHistorialDeChat();
}

/** Pone al día la capa con la proyección de ahora (`null`: no hace nada). Barato: lo que no cambió no toca el DOM. */
export function actualizarCapaSocial(p: ProyeccionJugador | null, op: OpcionesCapaSocial): void {
  // Sin proyección o sin el `HEROE` aún (una reconexión): se deja como está; quitarla borraría el historial del chat. Solo se quita al cerrar sesión o cambiar de héroe.
  const social = p ? datosSociales() : null;
  if (!p || !social) return;
  if (chat && heroeDelChat !== p.heroeId) quitarCapaSocial();
  if (!chat) {
    heroeDelChat = p.heroeId;
    const raiz = contenedor('chat-raiz');
    chat = montarChat(raiz, {
      escapar: op.escapar,
      contexto: () => {
        const ahora = estadoCliente.proyeccionUltima ?? p;
        const lugar = lugarDe(ahora);
        const u = ahora.heroe.ubicacion;
        const columna = u.tipo === 'columna' ? ahora.ejercitos.find((e) => e.id === u.ejercitoId) : undefined;
        return {
          lugar, tieneFaccion: !!ahora.faccionId, enGrupo: !!datosSociales()?.grupo, yoId: ahora.heroeId, yoNombre: ahora.heroe.displayName,
          regionNombre: columna ? regionEn(estadoCliente.mapaCache?.mapa, columna.posicionActual)?.nombre : undefined,
          dentro: u.tipo === 'mercenarios' ? 'Campamento' : u.tipo === 'pueblo' ? 'Pueblo' : u.tipo === 'avanzada' ? 'Avanzada' : undefined,
          lugarNombre: u.tipo === 'mercenarios' ? 'el campamento de mercenarios' : u.tipo === 'avanzada' ? 'la avanzada' : u.tipo === 'asentamiento' ? ahora.asentamientos[0]?.nombre : u.tipo === 'pueblo' ? (() => { const x = (ahora.pueblos ?? []).find((q) => q.id === u.puebloId); return x ? nombreDePueblo(x) : undefined; })() : undefined,
        };
      },
      acciones: {
        invitarAGrupo: (nombre) => ordenar(op, 'invitarAGrupo', { nombre }),
        pedirEntrarEnGrupo: (nombre) => ordenar(op, 'pedirEntrarEnGrupo', { nombre }),
        pedirAmistad: (nombre) => ordenar(op, 'pedirAmistad', { nombre }),
        quitarAmistad: (heroeId) => ordenar(op, 'quitarAmistad', { heroeId }),
        bloquear: (nombre) => ordenar(op, 'bloquear', { nombre }),
        esAmigo: (id) => !!datosSociales()?.amigos.some((a) => a.id === id),
        soyLider: () => datosSociales()?.grupo?.liderId === estadoCliente.proyeccionUltima?.heroeId,
        enGrupo: () => !!datosSociales()?.grupo,
      },
    });
  }
  chat.actualizar();

  const e = op.escapar;
  const tira = contenedor('tira-grupo-capa');
  const html = htmlTiraDelGrupo(social, e);
  tira.hidden = html === '';
  pintar(tira, html, undefined, 'tira-grupo');

  const avisos = contenedor('compania-avisos');
  const htmlAvisos = htmlAvisosSociales(social, e);
  // Con el ratón encima no se repinta mientras haya los mismos avisos: el anillo de 60 s cambia el HTML en cada sondeo y se llevaría el clic.
  if (!avisos.matches(':hover') || htmlAvisos === '') pintar(avisos, htmlAvisos, () => cablearAvisosSociales(avisos, op.ejecutar), 'avisos-sociales');
  avisos.hidden = htmlAvisos === '';
}
