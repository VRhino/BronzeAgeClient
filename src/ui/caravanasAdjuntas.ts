// CARAVANAS ADJUNTAS a tu columna (backend Doc 5.13.2-5.13.3): en «Lo que llevas» del mundo y en la ventana Almacén de una plaza. Todo se hace a la puerta:
//   cargarCaravana / descargarCaravana  { ejercitoId, caravanaId, asentamientoId, recurso, cantidad }   del almacén de una plaza que abra su puerta, o a él
//   entregarDeCaravana  { ejercitoId, caravanaId, acuerdoId }   cumple tu parte de un trueque activo con el que recibe
// Enganchar (al salir) y soltar (solo dentro) van en «Salir al mundo» (`salidaCarga.ts`), no aquí. Los manda cualquiera que vaya en la columna.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_NOMBRE } from '../paletas';
import type { AcuerdoTrueque, Caravana, LineaTrueque } from '../tiposDominio';
import { columnaALaPuerta, miColumna } from './ejercitos';
import { escoltaDe } from './fichaMundo';
import { miles } from './juegoVisual';
import type { Ejecutar } from './panelCarro';
import { nombreDeCaravana } from './flotaLogica';
import { acto, adobes, cinta, escapar, lacre, letrero, nota, recursos } from './piezas';

type Punto = { x: number; y: number };

const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const cargaTotal = (c: Caravana): number => Object.values(c.contenido ?? {}).reduce((a, b) => a + b, 0);

/** Todo asentamiento que conoces: el que pisas, los que ves y los recordados. En el mundo `asentamientos` va vacío: tus plazas llegan como avistadas o recordadas, sin almacén. */
function conocidos(p: ProyeccionJugador): { id: string; nombre?: string; faccionId?: string; posicion: Punto }[] {
  return [...p.asentamientos, ...p.asentamientosAvistados, ...p.asentamientosConocidos.map((a) => ({ ...a, id: a.asentamientoId }))];
}

function nombreDe(p: ProyeccionJugador, id: string): string {
  return conocidos(p).find((a) => a.id === id)?.nombre ?? id;
}

/** ¿Hay algo que hacer a la puerta de la plaza `plazaId` con las caravanas de tu columna? Cargar (de una plaza de tu Facción) o entregar un trueque (a la que recibe). */
export function caravanasALaPuerta(p: ProyeccionJugador, plazaId: string): boolean {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const plaza = conocidos(p).find((a) => a.id === plazaId);
  if (!col || !plaza || !columnaALaPuerta(p, plaza.posicion)) return false;
  if (!(col.caravanasAdjuntasIds ?? []).some((id) => p.caravanas.some((c) => c.id === id))) return false;
  return plaza.faccionId === p.faccionId || truequesPendientes(p).some((t) => t.destinoId === plazaId);
}

/** Los trueques activos en que tu Facción debe algo, con lo que falta y a quién se entrega (espeja `ladoPendienteParaEjercito`). */
function truequesPendientes(p: ProyeccionJugador): { acuerdo: AcuerdoTrueque; faltan: { recurso: string; faltante: number }[]; destinoId: string }[] {
  const todos = conocidos(p);
  const faccionDe = (id: string) => todos.find((a) => a.id === id)?.faccionId;
  // El servidor solo manda trueques que tocan una plaza tuya: si una de las dos no la conoces, es la tuya cuando la otra es ajena.
  const esMia = (id: string, otra: string) => faccionDe(id) === p.faccionId || (faccionDe(id) === undefined && faccionDe(otra) !== undefined && faccionDe(otra) !== p.faccionId);
  const faltan = (ls: LineaTrueque[]) => ls.map((l) => ({ recurso: l.recurso, faltante: l.cantidadTotal - l.cantidadEntregada })).filter((l) => l.faltante > 0);
  return p.acuerdos.filter((a) => a.estado === 'activo').flatMap((a) => {
    const lado = [
      { deudor: a.asentamientoAId, destinoId: a.asentamientoBId, faltan: faltan(a.lineasA) },
      { deudor: a.asentamientoBId, destinoId: a.asentamientoAId, faltan: faltan(a.lineasB) },
    ].find((x) => esMia(x.deudor, x.destinoId) && x.faltan.length > 0);
    return lado ? [{ acuerdo: a, faltan: lado.faltan, destinoId: lado.destinoId }] : [];
  });
}

/** Cuánto pasa cada toque de una ficha. */
const PUNADO = 50;

const fichas = (lista: [string, number][], atributos: (r: string, n: number) => string, detalle: string): string =>
  `<span class="fichas-carga">${lista.map(([r, n]) => `<button type="button" ${atributos(r, Math.min(PUNADO, Math.floor(n)))}${letrero(nombre(r), [detalle])}>${dibujo(`r-${r}`)}<b>${miles(n)}</b></button>`).join('')}</span>`;

const enOrden = (r: Record<string, number>): [string, number][] => Object.entries(r).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);

function htmlCaravanaContigo(p: ProyeccionJugador, c: Caravana): string {
  const conocidas = conocidos(p), lleva = cargaTotal(c), cabe = c.capacidad ?? 0, escolta = escoltaDe(p, c);
  const dentro = p.asentamientos.find((a) => a.id === miColumna(p)?.dentroDe), puerta = dentro ?? conocidas.find((a) => columnaALaPuerta(p, a.posicion));
  const fundacion = c.tipo === 'construccion';
  const mia = puerta && puerta.faccionId === p.faccionId && !fundacion ? puerta : undefined;
  const almacen = mia && [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === mia.id)?.almacen;
  const orden = (tipo: string) => (r: string, n: number): string => `data-cc="${tipo}" data-caravana="${escapar(c.id)}" data-plaza="${escapar(mia!.id)}" data-recurso="${r}" data-cantidad="${n}"`;
  const carga = enOrden(c.contenido ?? {});
  const trueques = (fundacion ? [] : truequesPendientes(p)).map(({ acuerdo, faltan, destinoId }) => {
    const alli = puerta?.id === destinoId, quien = nombreDe(p, destinoId);
    return `${cinta(`Trueque con ${quien}`)}${nota(dibujo('ciudad3'), quien, `Espera ${recursos(faltan.map((f) => [f.recurso, Math.ceil(f.faltante)]))}`,
      alli ? acto('Entregar', `data-cc="entregar" data-caravana="${escapar(c.id)}" data-acuerdo="${escapar(acuerdo.id)}"`, { clase: 'fuerte', apagado: lleva < 1 }) : '')}
      ${alli ? '' : `<p class="mu-pista">Se entrega a la puerta de ${escapar(quien)}.</p>`}`;
  }).join('');
  const hay = enOrden(Object.fromEntries(Object.entries(almacen ?? {}).map(([r, v]) => [r, v.cantidad])));
  return `<section class="mu-caravana">
    ${nota(dibujo(c.escolta?.length || c.escoltaIds?.length ? 'caravanaEscolta' : 'caravana'), fundacion ? 'Caravana de Fundación' : nombreDeCaravana(c), puerta ? `${dentro ? 'Dentro de' : 'A la puerta de'} ${escapar(puerta.nombre ?? 'una plaza')}` : 'Va con tu columna, a su paso', lacre('Contigo', 'v'))}
    ${cabe ? `<div class="mu-carga"><b>${miles(lleva)} de ${miles(cabe)}</b>${adobes(lleva / cabe)}</div>` : ''}
    <div class="mu-carga">${!carga.length ? 'Va vacía.' : mia ? fichas(carga, orden('descargar'), `Toca para dejar ${PUNADO} en ${mia.nombre ?? 'la plaza'}.`) : recursos(carga)}</div>
    ${trueques}
    ${mia && almacen ? `${cinta(`Cargar de ${mia.nombre ?? 'la plaza'}`)}<div class="mu-carga">${hay.length ? fichas(hay, orden('cargar'), `Toca para cargar ${PUNADO}.`) : 'Su almacén está vacío.'}</div>` : fundacion ? '' : '<p class="mu-pista">Se carga a la puerta de una plaza de tu Facción.</p>'}
    ${escolta ? `${cinta('Escolta')}${escolta}` : ''}</section>`;
}

/** Las caravanas que lleva tu columna, en «Lo que llevas» del mundo: su carga, los trueques por entregar, lo que se puede cargar aquí y su escolta. */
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
      const caravanaId = boton.dataset.caravana!;
      const base = { ejercitoId: col.id, caravanaId };
      let tipo: string;
      let params: object;
      switch (boton.dataset.cc) {
        case 'entregar': tipo = 'entregarDeCaravana'; params = { ...base, acuerdoId: boton.dataset.acuerdo }; break;
        case 'descargar':
          tipo = 'descargarCaravana'; params = { ...base, asentamientoId: boton.dataset.plaza, recurso: boton.dataset.recurso, cantidad: Number(boton.dataset.cantidad) }; break;
        default: tipo = 'cargarCaravana'; params = { ...base, asentamientoId: boton.dataset.plaza, recurso: boton.dataset.recurso, cantidad: Number(boton.dataset.cantidad) };
      }
      boton.disabled = true;
      const mensaje = await ejecutar(tipo, params);
      boton.disabled = false;
      if (error) error.textContent = mensaje ?? '';
    })
  );
}
