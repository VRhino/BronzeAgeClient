// Las ventanas de barro de la plaza: su cabecera, sus lengüetas y lo que pinta cada parte. Su CSS, en `estilos/ventanas.css`.
import type { ContextoPlaza, VentanaPlaza } from './ganchos';
import { cablearCarro, cablearGuardado, cablearReserva, cablearTalleres, htmlCarro, htmlGuardado, htmlReserva, htmlTalleres } from './panelAlmacen';
import { cablearSubir, htmlSubir } from './panelCentro';
import { dibujoA } from '../dibujos/dibujos';
import { cablearMesa, cablearRaciones, htmlMesa, htmlRaciones } from './panelComida';
import { cablearFundar, fundacionLista, htmlFundar } from './panelFundacionDePlaza';
import { cablearGente, htmlGente } from './panelGente';
import { cablearCargos, cablearPoliticas, htmlCargos, htmlPoliticas, htmlVecinos } from './panelGobierno';
import { cablearGuarnicion, hayGuarnicion, htmlGuarnicion } from './panelGuarnicion';
import { htmlMantenimiento } from './panelMantenimiento';
import { cablearMuralla, hayMuralla, htmlMuralla } from './panelMuralla';
import { cablearConstruir, htmlConstruir } from './panelObras';
import { cablearFiestas, cablearPasando, htmlFiestas, htmlPasando, htmlPorque } from './panelOrden';
import { cablearTerritorio, htmlTerritorio } from './panelTerritorio';
import { cablearPuerta, htmlPuerta } from './panelPuerta';
import { banda, cabecera, lenguetas } from './piezas';
import { pintar } from './repintado';
import { alTocar, fila } from './ventanaPlaza';

export type VentanaDeBarro = 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'ciudad' | 'almacen' | 'comida' | 'mantenimiento' | 'orden';

/** Lo que pinta una parte: el cuerpo y, si los lleva, sus lengüetas propias, lo que va fijo encima y el pie. */
interface Pintado { html: string; lengua?: string; encima?: string; pie?: string }
interface Parte { id: string; nombre: string; pintar: (c: ContextoPlaza) => Pintado; cablear?: (c: ContextoPlaza) => void; visible?: (c: ContextoPlaza) => boolean; avisa?: (c: ContextoPlaza) => boolean }
interface Losa { titulo: string; dibujo: string; partes: Parte[] }

const sigueNuestra = (c: ContextoPlaza): boolean => !c.asentamiento.tomada;

const LOSAS: Record<VentanaDeBarro, Losa> = {
  construccion: { titulo: 'Construir', dibujo: 'construir', partes: [{ id: 'construir', nombre: 'Construir', pintar: htmlConstruir, cablear: cablearConstruir }] },
  gobierno: { titulo: 'Gobierno', dibujo: 'gobierno', partes: [
    { id: 'cargos', nombre: 'Cargos', pintar: htmlCargos, cablear: cablearCargos }, { id: 'politicas', nombre: 'Políticas', pintar: htmlPoliticas, cablear: cablearPoliticas }, { id: 'vecinos', nombre: 'Vecinos', pintar: htmlVecinos },
  ] },
  defensa: { titulo: 'Defensa', dibujo: 'defensa', partes: [
    { id: 'muralla', nombre: 'Muralla', pintar: htmlMuralla, cablear: cablearMuralla, visible: hayMuralla }, { id: 'guarnicion', nombre: 'Guarnición', pintar: htmlGuarnicion, cablear: cablearGuarnicion, visible: hayGuarnicion }, { id: 'puerta', nombre: 'Puerta', pintar: htmlPuerta, cablear: cablearPuerta },
  ] },
  territorio: { titulo: 'Territorio', dibujo: 'territorio', partes: [{ id: 'territorio', nombre: 'Territorio', pintar: htmlTerritorio, cablear: cablearTerritorio }] },
  ciudad: { titulo: 'La ciudad', dibujo: 'e-centroUrbano', partes: [
    { id: 'subir', nombre: 'Subir de nivel', pintar: htmlSubir, cablear: cablearSubir, visible: sigueNuestra }, { id: 'gente', nombre: 'Gente', pintar: htmlGente, cablear: cablearGente },
    { id: 'fundar', nombre: 'Fundar otra', pintar: htmlFundar, cablear: cablearFundar, visible: (c) => c.resideAqui && sigueNuestra(c), avisa: fundacionLista },
  ] },
  almacen: { titulo: 'Almacén', dibujo: 'e-almacen', partes: [
    { id: 'guardado', nombre: 'Lo guardado', pintar: htmlGuardado, cablear: cablearGuardado }, { id: 'talleres', nombre: 'Talleres', pintar: htmlTalleres, cablear: cablearTalleres },
    { id: 'reserva', nombre: 'Reserva', pintar: htmlReserva, cablear: cablearReserva }, { id: 'carro', nombre: 'Tu carro', pintar: htmlCarro, cablear: cablearCarro },
  ] },
  comida: { titulo: 'La comida', dibujo: 'r-pan', partes: [{ id: 'mesa', nombre: 'La mesa', pintar: htmlMesa, cablear: cablearMesa }, { id: 'raciones', nombre: 'Raciones', pintar: htmlRaciones, cablear: cablearRaciones }] },
  mantenimiento: { titulo: 'Mantenimiento', dibujo: 'pilar', partes: [{ id: 'mantenimiento', nombre: 'Mantenimiento', pintar: htmlMantenimiento }] },
  orden: { titulo: 'El Orden', dibujo: 'orden', partes: [
    { id: 'porque', nombre: 'Por qué', pintar: htmlPorque }, { id: 'fiestas', nombre: 'Fiestas', pintar: htmlFiestas, cablear: cablearFiestas }, { id: 'pasando', nombre: 'Qué está pasando', pintar: htmlPasando, cablear: cablearPasando },
  ] },
};

export const esDeBarro = (v: VentanaPlaza | null): v is VentanaDeBarro => v !== null && v in LOSAS;

/** Pinta en `c.cuerpo` la ventana `v`, por la parte `sub` (o la primera que se pueda ver). */
export function pintarLosa(c: ContextoPlaza, v: VentanaDeBarro, sub: string | undefined): void {
  const { titulo, dibujo, partes } = LOSAS[v], visibles = partes.filter((x) => x.visible?.(c) ?? true);
  const parte = visibles.find((x) => x.id === sub) ?? visibles[0]!, x = parte.pintar(c);
  const lengua = x.lengua ?? (visibles.length > 1 ? lenguetas(visibles.map((y) => y.nombre), visibles.indexOf(parte), 'data-parte', visibles.map((y) => y.avisa?.(c) ?? false)) : '');
  pintar(c.cuerpo, `${cabecera(v === 'ciudad' ? c.asentamiento.nombre ?? titulo : titulo, 'data-losa-cerrar', dibujo)}${banda}${lengua}${sigueNuestra(c) ? '' : fila(dibujoA('levanta', 38), 'Tomada por los rebeldes', 'Aquí no se manda nada hasta recuperarla.', '', 'vp-aviso')}${x.encima ?? ''}<div class="losa-cuerpo">${x.html}</div>${x.pie ?? ''}${banda}`, () => {
    alTocar(c.cuerpo, 'data-losa-cerrar', () => c.ir(null));
    alTocar(c.cuerpo, 'data-parte', (i) => c.ir(v, visibles[Number(i)]!.id));
    alTocar(c.cuerpo, 'data-ir', (donde) => { const [ventana, sub] = donde.split(':'); c.ir(ventana as VentanaPlaza, sub); });
    parte.cablear?.(c);
  }, `${v}:${parte.id}`);
}
