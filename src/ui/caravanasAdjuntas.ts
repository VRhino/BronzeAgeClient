// CARAVANAS ADJUNTAS a tu columna (backend Doc 5.13.2-5.13.3): en «Lo que llevas» del mundo y en la ventana Almacén de una plaza. Todo se hace a la puerta:
//   cargarCaravana / descargarCaravana  { ejercitoId, caravanaId, asentamientoId, recurso, cantidad }   del almacén de una plaza que abra su puerta, o a él
// Enganchar (al salir) y soltar (solo dentro) van en «Salir al mundo» (`salidaCarga.ts`), no aquí. Los manda cualquiera que vaya en la columna.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { Caravana } from '../tiposDominio';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { soyRecluta } from './faccionLogica';
import { escoltaDe } from './fichaMundo';
import { miles } from './juegoVisual';
import type { Ejecutar } from './panelCarro';
import { nombreDeCaravana } from './flotaLogica';
import { adobes, cinta, escapar, lacre, letrero, nota, recursos } from './piezas';

type Punto = { x: number; y: number };

const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const cargaTotal = (c: Caravana): number => Object.values(c.contenido ?? {}).reduce((a, b) => a + b, 0);

/** Todo asentamiento que conoces: el que pisas, los que ves y los recordados. En el mundo `asentamientos` va vacío: tus plazas llegan como avistadas o recordadas, sin almacén. */
function conocidos(p: ProyeccionJugador): { id: string; nombre?: string; faccionId?: string; posicion: Punto }[] {
  return [...p.asentamientos, ...p.asentamientosAvistados, ...p.asentamientosConocidos.map((a) => ({ ...a, id: a.asentamientoId }))];
}

/** ¿Hay algo que hacer a la puerta de la plaza `plazaId` con las caravanas de tu columna? Se carga y se descarga en las de tu Facción. */
export function caravanasALaPuerta(p: ProyeccionJugador, plazaId: string): boolean {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const plaza = conocidos(p).find((a) => a.id === plazaId);
  if (!col || !plaza || !columnaALaPuerta(p, plaza.posicion)) return false;
  if (!(col.caravanasAdjuntasIds ?? []).some((id) => p.caravanas.some((c) => c.id === id))) return false;
  return plaza.faccionId === p.faccionId;
}

/** Cuánto pasa cada toque de una ficha. */
const PUNADO = 50;

const fichas = (lista: [string, number][], atributos: (r: string, n: number) => string, detalle: string): string =>
  `<span class="fichas-carga">${lista.map(([r, n]) => `<button type="button" ${atributos(r, Math.min(PUNADO, Math.floor(n)))}${letrero(nombre(r), [detalle])}>${dibujo(`r-${r}`)}<b>${miles(n)}</b></button>`).join('')}</span>`;

const enOrden = (r: Record<string, number>): [string, number][] => Object.entries(r).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);

function htmlCaravanaContigo(p: ProyeccionJugador, c: Caravana): string {
  const conocidas = conocidos(p), lleva = cargaTotal(c), cabe = c.capacidad ?? 0, escolta = escoltaDe(p, c);
  const dentro = p.asentamientos.find((a) => a.id === miColumna(p)?.dentroDe), puerta = dentro ?? conocidas.find((a) => columnaALaPuerta(p, a.posicion));
  const fundacion = c.tipo === 'construccion', recluta = soyRecluta(p);
  const mia = puerta && puerta.faccionId === p.faccionId && !fundacion ? puerta : undefined;
  const almacen = mia && [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === mia.id)?.almacen;
  const orden = (tipo: string) => (r: string, n: number): string => `data-cc="${tipo}" data-caravana="${escapar(c.id)}" data-plaza="${escapar(mia!.id)}" data-recurso="${r}" data-cantidad="${n}"`;
  const carga = enOrden(c.contenido ?? {});
  const hay = enOrden(Object.fromEntries(Object.entries(almacen ?? {}).map(([r, v]) => [r, v.cantidad])));
  return `<section class="mu-caravana">
    ${nota(dibujo(c.escolta?.length || c.escoltaIds?.length ? 'caravanaEscolta' : 'caravana'), fundacion ? 'Caravana de Fundación' : nombreDeCaravana(c), puerta ? `${dentro ? 'Dentro de' : 'A la puerta de'} ${escapar(puerta.nombre ?? 'una plaza')}` : 'Va con tu columna, a su paso', lacre('Contigo', 'v'))}
    ${cabe ? `<div class="mu-carga"><b>${miles(lleva)} de ${miles(cabe)}</b>${adobes(lleva / cabe)}</div>` : ''}
    <div class="mu-carga">${!carga.length ? 'Va vacía.' : mia ? fichas(carga, orden('descargar'), `Toca para dejar ${PUNADO} en ${mia.nombre ?? 'la plaza'}.`) : recursos(carga)}</div>
    ${mia && almacen && !recluta ? `${cinta(`Cargar de ${mia.nombre ?? 'la plaza'}`)}<div class="mu-carga">${hay.length ? fichas(hay, orden('cargar'), `Toca para cargar ${PUNADO}.`) : 'Su almacén está vacío.'}</div>` : fundacion ? '' : `<p class="mu-pista">${recluta ? 'Eres Recluta: puedes dejar su carga en vuestras plazas, pero no cargarla.' : 'Se carga a la puerta de una plaza de tu Facción.'}</p>`}
    ${escolta ? `${cinta('Escolta')}${escolta}` : ''}</section>`;
}

/** Las caravanas que lleva tu columna, en «Lo que llevas» del mundo: su carga, lo que se puede cargar aquí y su escolta. */
export function htmlCaravanasAdjuntas(p: ProyeccionJugador): string {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  if (!col) return '';
  const ids = [...new Set([...(col.caravanasAdjuntasIds ?? []), ...(col.caravanaFundacionId ? [col.caravanaFundacionId] : [])])];
  const enganchadas = ids.flatMap((id) => p.caravanas.find((c) => c.id === id) ?? []);
  if (!ids.length) return nota(dibujo('caravana'), 'Ninguna caravana contigo', 'Se enganchan al salir de una plaza.', '', 'apagada');
  return `${enganchadas.map((c) => htmlCaravanaContigo(p, c)).join('')}
    ${ids.length > enganchadas.length ? '<p class="mu-pista">Llevas otra caravana que no se ve desde aquí.</p>' : ''}
    <p class="losa-fallo" data-campo="error-caravanas" role="alert"></p>`;
}

export function cablearCaravanasAdjuntas(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar): void {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const error = raiz.querySelector<HTMLElement>('[data-campo="error-caravanas"]');
  if (!col) return;
  raiz.querySelectorAll<HTMLButtonElement>('[data-cc]').forEach((boton) =>
    boton.addEventListener('click', async () => {
      const { cc, plaza, recurso, cantidad } = boton.dataset;
      boton.disabled = true;
      const mensaje = await ejecutar(cc === 'descargar' ? 'descargarCaravana' : 'cargarCaravana', { ejercitoId: col.id, caravanaId: boton.dataset.caravana, asentamientoId: plaza, recurso, cantidad: Number(cantidad) });
      boton.disabled = false;
      if (error) error.textContent = mensaje ?? '';
    })
  );
}
