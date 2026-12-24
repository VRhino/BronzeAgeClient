// La capa social (Grupos_Y_Chat): lo que vive encima de cualquier pantalla del juego, el chat y la tira del grupo, y se pone al día con cada refresco de la proyección.
// Une `chat.ts` y `compania.ts` con el estado. El chat es uno solo para todas las pantallas: se monta la primera vez y se quita al cerrar sesión.
import { datosSociales, type ProyeccionJugador } from '../apiCliente';
import { estadoCliente } from './estadoCliente';
import { regionEn } from '../mundo/region';
import { montarChat } from './chat';
import { borrarHistorialDeChat, type Lugar } from './chatLogica';
import { HECHO, pintarTira } from './compania';
import { avanzadaActual, nombreDeEtapa } from './avanzadas';
import { nombreSinNivel } from './pueblos';
import { mostrar } from './avisos';

export interface OpcionesCapaSocial {
  ejecutar: (tipo: string, params: object) => Promise<string | null>;
  verCompanero: (heroeId: string) => void;
}

let chat: ReturnType<typeof montarChat> | null = null;
let heroeDelChat = '';

/** Dónde está el héroe, para saber qué canales tiene: en una batalla, dentro de un sitio (plaza, campamento, pueblo, avanzada: cada uno con su canal de dentro, como el motor) o en el mapa. */
function lugarDe(p: ProyeccionJugador): Lugar {
  if (document.querySelector('#batalla')) return 'batalla';
  const t = p.heroe.ubicacion.tipo;
  return t === 'columna' || t === 'caravana' || t === 'desconectado' ? 'mapa' : 'plaza';
}

/** Cómo se llama el sitio donde está el héroe, para su canal de dentro. */
function dentroDe(p: ProyeccionJugador): string | undefined {
  const u = p.heroe.ubicacion;
  if (u.tipo === 'asentamiento') return p.asentamientos[0]?.nombre;
  if (u.tipo === 'avanzada') { const x = avanzadaActual(p); return x ? nombreDeEtapa(x.etapa) : 'Avanzada'; }
  if (u.tipo !== 'pueblo') return u.tipo === 'mercenarios' || u.tipo === 'cerco' ? 'Campamento' : undefined;
  const pueblo = (p.pueblos ?? []).find((x) => x.id === u.puebloId);
  return pueblo ? nombreSinNivel(pueblo) : 'Pueblo';
}

/** Recoge el chat en su botón. */
export const cerrarChat = (): void => chat?.cerrar();
/** Abre el chat en un privado con alguien. */
export const susurrarA = (id: string, nombre: string): void => chat?.susurrarA(id, nombre);

/** Al entrar en una batalla o salir de ella: el mundo está desmontado y nadie repinta, así que el chat cambia aquí de canales (batalla y bando). */
export function cambiarLugarDelChat(): void {
  chat?.actualizar();
}

/** Quita lo social de la pantalla y olvida el historial del chat (al cerrar sesión o si cambia el héroe). */
export function quitarCapaSocial(): void {
  chat?.destruir();
  chat = null;
  heroeDelChat = '';
  document.querySelectorAll('.chat-raiz, .cp-tira').forEach((el) => el.remove());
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
    const raiz = document.createElement('div');
    document.body.append(raiz);
    chat = montarChat(raiz, {
      contexto: () => {
        const ahora = estadoCliente.proyeccionUltima ?? p, u = ahora.heroe.ubicacion;
        const columna = u.tipo === 'columna' ? ahora.ejercitos.find((e) => e.id === u.ejercitoId) : undefined;
        return {
          lugar: lugarDe(ahora), tieneFaccion: !!ahora.faccionId, enGrupo: !!datosSociales()?.grupo, yoId: ahora.heroeId, dentro: dentroDe(ahora),
          regionNombre: columna ? regionEn(estadoCliente.mapaCache?.mapa, columna.posicionActual)?.nombre : undefined,
        };
      },
      ordenar: (tipo, params) => void op.ejecutar(tipo, params).then((m) => { const hecho = m ?? HECHO[tipo]?.(params.nombre ?? ''); if (hecho) mostrar(hecho, m !== null); }),
    });
  }
  chat.actualizar();
  pintarTira(p, social, op.verCompanero);
}
