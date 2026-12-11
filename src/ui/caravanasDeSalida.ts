// CARAVANAS EN LA VENTANA «SALIR AL MUNDO» (0.237.0, motor 854a757e, contrato 0.35.0). Lo que solo el Líder de tu columna hace dentro de un sitio:
//   soltarCaravana     { ejercitoId, caravanaId, heroeId }   dejar aquí una enganchada (motor: solo dentro, `caravana.soltar_solo_dentro`). Una comercial,
//                      en una plaza de su Facción: en su origen vuelve a la flota y vuelca su carga al almacén; en otra plaza queda aparcada. La de
//                      Fundación, solo en su origen (plaza o campamento), donde vuelve a esperar.
//   adjuntarCaravana   { ejercitoId, caravanaId, heroeId }   de visita en una plaza de tu Facción, llevarte una aparcada, una disponible de su flota o la de Fundación que espera aquí: se engancha nada más salir,
//                      con la columna ya a la puerta (el motor no engancha desde dentro), como la convocatoria al partir.
// Al entrar en su origen una comercial ya vuelve sola a la flota (hecho `ejercito.caravana_en_casa`): aquí solo quedan las de otras plazas.
import type { ProyeccionJugador } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { Caravana } from '../tiposDominio';
import { ayuda } from './ayuda';
import { miColumna } from './ejercitos';
import { ICONO_CARRETA } from './juegoVisual';
import { mismoSitio, nombreDeCaravana } from './panelMercado';
import type { Ejecutar } from './panelCarro';
import type { LugarDeSalida } from './ventanaSalida';

type Escapar = (valor: string) => string;

/** Las aparcadas que el Líder marcó para llevarse, por sitio; vive entre repintados y se olvida al abrir la ventana. */
let marcadas: { clave: string; ids: Set<string> } | null = null;

export function reiniciarCaravanasDeSalida(): void {
  marcadas = null;
}

const plazaDe = (l: LugarDeSalida) => (l.tipo === 'residencia' || l.tipo === 'plazaAjena' ? l.asentamiento : undefined);

/** Tu columna, si eres su Líder: solo el Líder engancha y suelta (`columna.solo_el_lider`). */
function columnaQueMandas(p: ProyeccionJugador) {
  const col = miColumna(p);
  return col && col.liderId === p.heroeId ? col : undefined;
}

/** Las caravanas de tu columna que puedes dejar aquí, con lo que les pasa. */
export function soltables(p: ProyeccionJugador, l: LugarDeSalida): { caravana: Caravana; enCasa: boolean }[] {
  const col = columnaQueMandas(p);
  if (!col) return [];
  const plaza = plazaDe(l);
  const ids = new Set([...(col.caravanasAdjuntasIds ?? []), ...(col.caravanaFundacionId ? [col.caravanaFundacionId] : [])]);
  return p.caravanas.filter((c) => ids.has(c.id)).flatMap((c) => {
    if (c.tipo === 'construccion') {
      const suOrigen = plaza ? c.origenAsentamientoId === plaza.id : l.tipo === 'campamento' && c.origenCampamentoId === l.campamento.id;
      return suOrigen ? [{ caravana: c, enCasa: true }] : [];
    }
    return plaza && plaza.faccionId === p.faccionId ? [{ caravana: c, enCasa: c.origenAsentamientoId === plaza.id }] : [];
  });
}

/** Las que te puedes llevar de aquí: de visita en una plaza de tu Facción, con un ejército que mandas (una columna personal no lleva caravanas). Las aparcadas
 * aquí, las comerciales `Disponibles` de su flota (sin ruta ni envío: las `Esperando` no) y la de Fundación que espera en esta plaza (si tu columna no lleva ya una). */
export function enganchables(p: ProyeccionJugador, l: LugarDeSalida): Caravana[] {
  const col = columnaQueMandas(p);
  if (l.tipo !== 'plazaAjena' || l.asentamiento.faccionId !== p.faccionId || col?.tipo !== 'ejercito' || col.formacion) return [];
  const pos = l.asentamiento.posicion;
  return p.caravanas.filter((c) => c.tipo === 'comercial' ? (c.estado === 'aparcada' && mismoSitio(c.posicionActual, pos)) || (c.estado === 'disponible' && !c.encargo && c.origenAsentamientoId === l.asentamiento.id)
    : c.tipo === 'construccion' && c.estado === 'disponible' && !col.caravanaFundacionId && c.origenAsentamientoId === l.asentamiento.id);
}

/** Las marcadas en este sitio; la de Fundación que espera aquí sale marcada de entrada (decisión del autor), las demás no. */
function marcadasEn(p: ProyeccionJugador, l: LugarDeSalida): Set<string> {
  const clave = l.tipo === 'plazaAjena' ? l.asentamiento.id : '';
  if (marcadas?.clave !== clave) marcadas = { clave, ids: new Set(enganchables(p, l).filter((c) => c.tipo === 'construccion').map((c) => c.id)) };
  return marcadas.ids;
}

function fichas(c: Caravana, e: Escapar): string {
  const lista = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
  return lista.length
    ? `<span class="salida-caravana-carga">${lista.map(([r, n]) => `<span title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.floor(n)}</span>`).join('')}</span>`
    : '<small>Vacía</small>';
}

const nombre = (c: Caravana): string => (c.tipo === 'construccion' ? 'Caravana de Fundación' : nombreDeCaravana(c));

/** Las dos preguntas de caravanas de la ventana de salida; vacío si no hay nada que el Líder pueda hacer aquí. */
export function htmlCaravanasDeSalida(p: ProyeccionJugador, l: LugarDeSalida, e: Escapar): string {
  const dejar = soltables(p, l);
  const llevar = enganchables(p, l);
  const elegidas = marcadasEn(p, l);
  const cartaDejar = ({ caravana: c, enCasa }: { caravana: Caravana; enCasa: boolean }): string => {
    const [boton, nota] = c.tipo === 'construccion' ? ['Dejarla aquí', 'Vuelve a esperar aquí y a contar su caducidad.']
      : enCasa ? ['Devolver a la flota', 'Vuelve a la flota de esta plaza: su carga pasa al almacén y lo que no quepa se queda en ella.']
      : ['Dejarla aquí', 'Queda aparcada en esta plaza: la manejan los residentes de su origen. Lo que tu carro ya no pueda llevar sin ella se queda en ella.'];
    return `<div class="salida-caravana con-boton">
        <span class="salida-caravana-icono" aria-hidden="true">${ICONO_CARRETA}</span>
        <span class="salida-caravana-cuerpo"><strong>${e(nombre(c))}</strong><small>${nota}</small>${fichas(c, e)}</span>
        <button class="btn-secondary btn-chico" type="button" data-salida-soltar="${e(c.id)}">${boton}</button>
      </div>`;
  };
  const cartaLlevar = (c: Caravana): string => {
    const si = elegidas.has(c.id);
    return `<label class="salida-caravana${si ? ' elegida' : ''}">
        <input type="checkbox" data-salida-enganchar="${e(c.id)}"${si ? ' checked' : ''} />
        <span class="salida-caravana-icono" aria-hidden="true">${ICONO_CARRETA}</span>
        <span class="salida-caravana-cuerpo"><strong>Llevarme ${e(nombre(c))}</strong>
          <small>${si ? 'Se engancha a tu ejército en cuanto sale a la puerta. Marcháis a su paso.' : 'Se queda aquí si no la marcas.'}</small>${fichas(c, e)}</span>
      </label>`;
  };
  return `${dejar.length ? `<strong class="heroe-sub">Caravanas de tu columna${ayuda('salida:dejar-caravana', 'Van enganchadas a tu ejército. Como Líder puedes dejarlas aquí antes de salir. Al entrar en su plaza de origen vuelven solas a su flota.')}</strong>${dejar.map(cartaDejar).join('')}` : ''}
    ${llevar.length ? `<strong class="heroe-sub">Para llevarte de esta plaza${ayuda('salida:llevar-caravana', 'Caravanas de tu Facción que un ejército dejó aquí, las disponibles de su flota (sin ruta ni envío) y la de Fundación que espera aquí. Marca las que se lleva tu ejército: se enganchan a la puerta al salir.')}</strong>${llevar.map(cartaLlevar).join('')}` : ''}`;
}

/** «Dejarla aquí» y «Devolver a la flota» al momento; marcar una aparcada solo la apunta para cuando salgas. */
export function cablearCaravanasDeSalida(raiz: ParentNode, p: ProyeccionJugador, l: LugarDeSalida, ejecutar: Ejecutar, avisar: (m: string) => void, repintar: () => void): void {
  const col = columnaQueMandas(p);
  raiz.querySelectorAll<HTMLButtonElement>('[data-salida-soltar]').forEach((b) => b.addEventListener('click', async () => {
    if (!col) return;
    b.disabled = true;
    const mensaje = await ejecutar('soltarCaravana', { ejercitoId: col.id, caravanaId: b.dataset.salidaSoltar!, heroeId: p.heroeId });
    if (mensaje) { b.disabled = false; avisar(mensaje); } else repintar();
  }));
  raiz.querySelectorAll<HTMLInputElement>('[data-salida-enganchar]').forEach((i) => i.addEventListener('change', () => {
    const ids = marcadasEn(p, l);
    if (i.checked) ids.add(i.dataset.salidaEnganchar!); else ids.delete(i.dataset.salidaEnganchar!);
    repintar();
  }));
}

/** Tras salir de la plaza: engancha las aparcadas marcadas que sigan aquí. Devuelve los rechazos, para enseñarlos (la ventana ya está cerrada). */
export async function engancharAlSalir(p: ProyeccionJugador, l: LugarDeSalida, ejecutar: Ejecutar): Promise<string[]> {
  const col = columnaQueMandas(p);
  const ids = enganchables(p, l).map((c) => c.id).filter((id) => marcadasEn(p, l).has(id));
  marcadas = null;
  const rechazos: string[] = [];
  for (const caravanaId of col ? ids : []) {
    const mensaje = await ejecutar('adjuntarCaravana', { ejercitoId: col!.id, caravanaId, heroeId: p.heroeId });
    if (mensaje) rechazos.push(mensaje);
  }
  return rechazos;
}
