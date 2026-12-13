// CARAVANAS ADJUNTAS a tu columna (backend Doc 5.13.2-5.13.3), dentro del panel «Lo que llevas»:
//   cargarCaravana      { ejercitoId, caravanaId, asentamientoId, recurso, cantidad }   del almacén de una plaza que abra su puerta
//   entregarDeCaravana  { ejercitoId, caravanaId, acuerdoId }   cumple tu parte de un trueque activo, estando junto al que recibe
// Enganchar (al salir) y soltar (solo dentro, motor `caravana.soltar_solo_dentro`) van en la convocatoria y en la ventana de salida (caravanasDeSalida.ts), no aquí.
// Los manda cualquiera que vaya en la columna (no solo el Líder). Aquí no se decide ninguna regla: el backend valida y el rechazo se enseña con su motivo;
// los avisos (por qué no se puede) son orientativos y salen de los mismos datos que el motor mira (Facción, estado, distancia, lado pendiente del trueque).
// La capacidad de la caravana propia viaja desde el contrato 0.57 (`Caravana.capacidad`): se enseña «lleva X / Y» y el servidor topa al cargar.
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeReabastecimiento } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { AcuerdoTrueque, Caravana, Ejercito, LineaTrueque } from '../tiposDominio';
import { ayuda } from './ayuda';
import { htmlEleccion } from './eleccion';
import type { Ejecutar } from './panelCarro';
import { htmlEscoltaPuesta, nombreDeCaravana } from './panelMercado';

type Escapar = (valor: string) => string;
type Punto = { x: number; y: number };

const ESTADO: Record<NonNullable<Caravana['estado']>, string> = {
  disponible: 'suelta', preparando: 'preparándose', adjunta: 'enganchada', aparcada: 'aparcada', en_transito: 'en camino', retornando: 'de vuelta', esperando: 'esperando en una parada', en_taller: 'en el taller',
};
const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const icono = (r: string): string => RECURSO_ICONO[r] ?? '📦';
const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);
const cargaTotal = (c: Caravana): number => Object.values(c.contenido ?? {}).reduce((a, b) => a + b, 0);
/** El motivo de un botón apagado a la vista solo si cabe en una línea; si no, queda en el `title` del botón y en la ayuda. */
const corto = (motivo: string, e: Escapar): string => (motivo.length <= 70 ? `<small>${e(motivo)}</small>` : '');

/** Todo asentamiento que conoces: el que pisas, los que ves y los recordados. En el mundo `asentamientos` va vacío: tus plazas llegan como avistadas o recordadas, sin almacén. */
function conocidos(p: ProyeccionJugador): { id: string; nombre?: string; faccionId?: string; posicion: Punto }[] {
  return [...p.asentamientos, ...p.asentamientosAvistados, ...p.asentamientosConocidos.map((a) => ({ ...a, id: a.asentamientoId }))];
}

/** Lo que hay en el almacén de una plaza tuya a cuya puerta está tu columna (el servidor solo lo manda entonces): es el máximo cargable por recurso. */
function htmlStock(p: ProyeccionJugador, plazas: { id: string; nombre?: string }[], e: Escapar): string {
  return plazas.map((a) => {
    const almacen = [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === a.id)?.almacen;
    const stock = Object.entries(almacen ?? {}).filter(([, v]) => v.cantidad >= 1);
    return almacen ? `<small>En ${e(a.nombre ?? a.id)} hay: ${stock.map(([r, v]) => `${icono(r)} ${e(nombre(r))} ${Math.floor(v.cantidad)}`).join(' · ') || 'nada'}.</small>` : '';
  }).join('');
}

function nombreDe(p: ProyeccionJugador, id: string): string {
  return conocidos(p).find((a) => a.id === id)?.nombre ?? id;
}

/** ¿Hay algo que hacer a la puerta de la plaza `plazaId` con las caravanas de tu columna? Cargar (de una plaza de tu Facción) o entregar un trueque (a la que recibe). */
export function caravanasALaPuerta(p: ProyeccionJugador, plazaId: string): boolean {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const plaza = conocidos(p).find((a) => a.id === plazaId);
  if (!col || !plaza || distancia(plaza.posicion, col.posicionActual) > radioDeReabastecimiento()) return false;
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

function contenido(c: Caravana, e: Escapar): string {
  const lista = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
  return lista.length === 0 ? 'vacía' : lista.map(([r, n]) => `${icono(r)} ${e(nombre(r))} ${Math.floor(n)}`).join(' · ');
}

/** `soloPlaza`: desde el almacén de esa plaza (a la puerta o dentro) se carga de ella y de ninguna otra, sin mirar la distancia ni elegir plaza, solo de lo que tiene, y no se ofrecen entregas. */
function htmlEnganchada(p: ProyeccionJugador, col: Ejercito, c: Caravana, e: Escapar, soloPlaza?: string): string {
  const radio = radioDeReabastecimiento();
  // Se carga de una plaza de tu Facción a tu alcance (la propia siempre abre su puerta). Su almacén solo llega con la columna a su puerta; si no, el servidor topa.
  const plazas = conocidos(p).filter((a) => a.faccionId === p.faccionId && (soloPlaza ? a.id === soloPlaza : distancia(a.posicion, col.posicionActual) <= radio))
    .sort((x, y) => distancia(x.posicion, col.posicionActual) - distancia(y.posicion, col.posicionActual));
  // Lo que hay de cada recurso en la más cercana (la elegida de entrada), si su almacén llega.
  const almacen = [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === plazas[0]?.id)?.almacen;
  const cargar = plazas.length === 0
    ? `<small>Para cargar tienes que estar a ${radio} o menos de una plaza de tu Facción.</small>`
    : `${soloPlaza ? `<input type="hidden" data-cc-plaza="${e(c.id)}" value="${e(soloPlaza)}" />` : htmlEleccion(`data-cc-plaza="${e(c.id)}"`, plazas.map((a) => ({ valor: a.id, etiqueta: a.nombre ?? a.id, icono: '🏛', detalle: `a ${Math.ceil(distancia(a.posicion, col.posicionActual))}` })), undefined, e, 'fila', 'De qué plaza')}
       ${htmlEleccion(`data-cc-recurso="${e(c.id)}"`, Object.keys(RECURSO_NOMBRE).filter((r) => !soloPlaza || !almacen || (almacen[r]?.cantidad ?? 0) >= 1).map((r) => ({ valor: r, etiqueta: nombre(r), icono: icono(r), detalle: almacen ? `hay ${Math.floor(almacen[r]?.cantidad ?? 0)}` : undefined })), undefined, e, 'fichas', 'Recurso')}
       <input class="form-input" type="number" min="1" value="100" data-cc-cantidad="${e(c.id)}" /><button class="btn-secondary" type="button" data-cc="cargar" data-caravana="${e(c.id)}">Cargar</button>${htmlStock(p, plazas, e)}`;
  const entregas = soloPlaza ? '' : truequesPendientes(p).map(({ acuerdo, faltan, destinoId }) => {
    const pos = conocidos(p).find((x) => x.id === destinoId)?.posicion;
    const motivo = cargaTotal(c) < 1 ? 'La caravana va vacía.'
      : !pos ? 'No ves dónde está el que recibe.'
      : distancia(pos, col.posicionActual) > radio ? `Estás a ${Math.ceil(distancia(pos, col.posicionActual))} de ${nombreDe(p, destinoId)}: hay que estar a ${radio} o menos.` : '';
    return `<div class="carro-fila"><span>Trueque con ${e(nombreDe(p, destinoId))}: faltan ${faltan.map((f) => `${icono(f.recurso)} ${Math.ceil(f.faltante)}`).join(' · ')}</span>
      <button class="btn-secondary" type="button" data-cc="entregar" data-caravana="${e(c.id)}" data-acuerdo="${e(acuerdo.id)}"${motivo ? ` disabled title="${e(motivo)}"` : ''}>Entregar</button>${motivo ? corto(motivo, e) : ''}</div>`;
  }).join('');
  const fundacion = c.titularId !== undefined;
  return `<div class="ejercito-fila">
    <div><strong>${fundacion ? `Caravana de Fundación ${e(c.id)}` : e(nombreDeCaravana(c))}</strong><span>${ESTADO[c.estado ?? 'adjunta']} · lleva ${Math.floor(cargaTotal(c))}${c.capacidad !== undefined ? ` / ${Math.floor(c.capacidad)}` : ''}: ${contenido(c, e)}</span></div>
    ${htmlEscoltaPuesta(c, p, e)}
    <div class="cc-cargar">${cargar}</div>
    ${entregas ? `<div class="cc-entregas">${entregas}</div>` : ''}</div>`;
}

/** El bloque «Caravanas» del panel «Lo que llevas» y de la ventana de la puerta de una plaza; vacío si no estás en una columna. */
export function htmlCaravanasAdjuntas(p: ProyeccionJugador, e: Escapar): string {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  if (!col) return '';
  const idsEnganchadas = col.caravanasAdjuntasIds ?? [];
  const enganchadas = idsEnganchadas.flatMap((id) => p.caravanas.find((c) => c.id === id) ?? []);
  return `
    <strong class="heroe-sub">Caravanas de tu columna${ayuda('caravanas:columna', `Una caravana enganchada viaja con la columna (a su velocidad y a su suerte: si el ejército cae, se pierde) y ya no la reparte el comercio automático: tú eliges qué carga y a quién entregas. Sale de tu flota de comercio mientras dure. Cualquiera que vaya en la columna puede gestionarlas. Solo se engancha una caravana suelta o aparcada, no una ya despachada.${enganchadas.length > 0 ? ` <br>Cargar: de una plaza de tu Facción a ${radioDeReabastecimiento()} o menos (su almacén solo se ve a su puerta; si no hay de eso, el servidor lo dice). Entregar: junto a la plaza que recibe, de lo que lleve la caravana (el menor entre lo cargado y lo que falta; el destino cobra su comisión). Cuánto cabe lo dice el servidor al cargar.` : ''}`)}</strong>
    ${enganchadas.length > 0 ? enganchadas.map((c) => htmlEnganchada(p, col, c, e)).join('') : '<p class="mapa-lista-vacia">Ninguna enganchada.</p>'}
    ${idsEnganchadas.length > enganchadas.length ? '<p class="asent-lado-nota">Alguna caravana enganchada no llega en tu proyección.</p>' : ''}
    <p class="faction-error" data-campo="error-caravanas" role="alert"></p>`;
}

/** Las caravanas de tu columna con su carga y «Cargar» contra el almacén de la plaza `plazaId` (la ventana Almacén, a la puerta o dentro): sin distancia que mirar. Vacío si no hay
 * ninguna enganchada o la plaza no es de tu Facción. Se cablea con `cablearCaravanasAdjuntas`. */
export function htmlCaravanasEnPlaza(p: ProyeccionJugador, plazaId: string, e: Escapar): string {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const enganchadas = (col?.caravanasAdjuntasIds ?? []).flatMap((id) => p.caravanas.find((c) => c.id === id) ?? []);
  if (!col || enganchadas.length === 0 || conocidos(p).find((a) => a.id === plazaId)?.faccionId !== p.faccionId) return '';
  return `<div class="alm-caravanas"><strong class="heroe-sub">Caravanas de tu columna</strong>
    ${enganchadas.map((c) => htmlEnganchada(p, col, c, e, plazaId)).join('')}
    <p class="faction-error" data-campo="error-caravanas" role="alert"></p></div>`;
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
        default: {
          const asentamientoId = raiz.querySelector<HTMLInputElement>(`[data-cc-plaza="${caravanaId}"]`)?.value;
          const recurso = raiz.querySelector<HTMLInputElement>(`[data-cc-recurso="${caravanaId}"]`)?.value;
          const cantidad = Math.floor(Number(raiz.querySelector<HTMLInputElement>(`input[data-cc-cantidad="${caravanaId}"]`)?.value ?? 0));
          if (!asentamientoId || !recurso || !(cantidad >= 1)) { if (error) error.textContent = 'Elige de dónde cargar y una cantidad de 1 o más.'; return; }
          tipo = 'cargarCaravana'; params = { ...base, asentamientoId, recurso, cantidad };
        }
      }
      boton.disabled = true;
      const mensaje = await ejecutar(tipo, params);
      boton.disabled = false;
      if (error) error.textContent = mensaje ?? '';
    })
  );
}
