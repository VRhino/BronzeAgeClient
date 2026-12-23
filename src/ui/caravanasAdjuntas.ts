// CARAVANAS ADJUNTAS a tu columna (backend Doc 5.13.2-5.13.3): en «Lo que llevas» del mundo y en la ventana Almacén de una plaza. Todo se hace a la puerta:
//   cargarCaravana / descargarCaravana  { ejercitoId, caravanaId, asentamientoId, recurso, cantidad }   del almacén de una plaza que abra su puerta, o a él
//   entregarDeCaravana  { ejercitoId, caravanaId, acuerdoId }   cumple tu parte de un trueque activo con el que recibe
// Enganchar (al salir) y soltar (solo dentro) van en la convocatoria y en la ventana de salida (caravanasDeSalida.ts), no aquí. Los manda cualquiera que vaya en la columna.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import type { AcuerdoTrueque, Caravana, LineaTrueque } from '../tiposDominio';
import { columnaALaPuerta, miColumna, nombreDeTropa } from './ejercitos';
import { htmlEleccion } from './eleccion';
import { escoltaDe } from './fichaMundo';
import { miles } from './juegoVisual';
import { insigniaConNivel } from './mercenarios';
import type { Ejecutar } from './panelCarro';
import { nombreDeCaravana } from './flotaLogica';
import { nombreDeHeroe } from './nombres';
import { acto, adobes, cinta, escapar, lacre, letrero, nota, recursos } from './piezas';
import { tropaConColor } from './tropaConColor';

type Escapar = (valor: string) => string;
type Punto = { x: number; y: number };

const ESTADO: Record<NonNullable<Caravana['estado']>, string> = {
  disponible: 'suelta', preparando: 'preparándose', adjunta: 'enganchada', aparcada: 'aparcada', en_transito: 'en camino', retornando: 'de vuelta', esperando: 'esperando en una parada', en_taller: 'en el taller',
};
const nombre = (r: string): string => RECURSO_NOMBRE[r] ?? r;
const icono = (r: string): string => RECURSO_ICONO[r] ?? '📦';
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

function contenido(c: Caravana, e: Escapar): string {
  const lista = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1);
  return lista.length === 0 ? 'vacía' : lista.map(([r, n]) => `${icono(r)} ${e(nombre(r))} ${Math.floor(n)}`).join(' · ');
}

/** Una escuadra de la escolta en hueco: su tropa, sus hombres y de quién es. */
function huecoDeTropa(p: ProyeccionJugador, info: { tropaId: string; cantidad: number; heroeId: string }, e: Escapar): string {
  const tropa = nombreDeTropa(info.tropaId), heroe = nombreDeHeroe(p, info.heroeId);
  return `<div class="salida-hueco lleno ajena" title="${e(`${tropa} · ${info.cantidad} hombres · de ${heroe}`)}">
    <span class="salida-hueco-icono">${tropaConColor(info.tropaId, { lado: 34 })}</span><span class="salida-hueco-nombre">${tropaConColor(info.tropaId, { nombre: tropa })}</span>
    <small>${info.cantidad} hombres · de <strong class="guarnicion-dueno">${e(heroe)}</strong></small></div>`;
}

/** Un mercenario que va dentro de la caravana: su nombre y sus escuadras. */
function huecoDeMercenario(p: ProyeccionJugador, m: NonNullable<Caravana['escoltaMercenarios']>[number], e: Escapar): string {
  const quien = nombreDeHeroe(p, m.heroeId), tropas = m.escuadras.filter((x) => x.tropaId).map((x) => `${nombreDeTropa(x.tropaId)} ${x.cantidad}`).join(', ');
  return `<div class="salida-hueco lleno ajena" title="${e(`${quien}${tropas ? ` · ${tropas}` : ''}`)}">
    ${insigniaConNivel(p, m.heroeId)}<span class="salida-hueco-nombre">${e(quien)}</span>
    <small>${e(tropas || 'Sin tropa')}</small></div>`;
}

/** La escolta de una caravana, solo para mirar: sus escuadras y sus mercenarios. Vacío sin escolta. */
function htmlEscoltaPuesta(c: Caravana, p: ProyeccionJugador, e: Escapar): string {
  const huecos = (c.escolta ?? []).filter((x) => x.tropaId).map((x) => huecoDeTropa(p, x, e)), mercenarios = (c.escoltaMercenarios ?? []).map((m) => huecoDeMercenario(p, m, e));
  return (huecos.length ? `<strong class="heroe-sub">Escolta</strong><div class="salida-huecos">${huecos.join('')}</div>` : '')
    + (mercenarios.length ? `<strong class="heroe-sub">Mercenarios</strong><div class="salida-huecos">${mercenarios.join('')}</div>` : '');
}

/** Una caravana enganchada en la ventana Almacén: se carga de esa plaza (a su puerta o dentro), solo de lo que tiene. */
function htmlEnganchada(p: ProyeccionJugador, c: Caravana, e: Escapar, plazaId: string): string {
  const almacen = [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === plazaId)?.almacen;
  const elegibles = Object.keys(RECURSO_NOMBRE).filter((r) => !almacen || (almacen[r]?.cantidad ?? 0) >= 1).map((r) => ({ valor: r, etiqueta: nombre(r), icono: icono(r), detalle: almacen ? `hay ${Math.floor(almacen[r]?.cantidad ?? 0)}` : undefined }));
  return `<div class="ejercito-fila">
    <div><strong>${c.titularId !== undefined ? `Caravana de Fundación ${e(c.id)}` : e(nombreDeCaravana(c))}</strong><span>${ESTADO[c.estado ?? 'adjunta']} · lleva ${Math.floor(cargaTotal(c))}${c.capacidad !== undefined ? ` / ${Math.floor(c.capacidad)}` : ''}: ${contenido(c, e)}</span></div>
    ${htmlEscoltaPuesta(c, p, e)}
    <div class="cc-cargar"><input type="hidden" data-cc-plaza="${e(c.id)}" value="${e(plazaId)}" />
       ${htmlEleccion(`data-cc-recurso="${e(c.id)}"`, elegibles, undefined, e, 'fichas', 'Recurso')}
       <input class="form-input" type="number" min="1" value="100" data-cc-cantidad="${e(c.id)}" /><button class="btn-secondary" type="button" data-cc="cargar" data-caravana="${e(c.id)}">Cargar</button></div></div>`;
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

/** Las caravanas de tu columna con su carga y «Cargar» contra el almacén de la plaza `plazaId` (la ventana Almacén, a la puerta o dentro): sin distancia que mirar. Vacío si no hay
 * ninguna enganchada o la plaza no es de tu Facción. Se cablea con `cablearCaravanasAdjuntas`. */
export function htmlCaravanasEnPlaza(p: ProyeccionJugador, plazaId: string, e: Escapar): string {
  const col = p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
  const enganchadas = (col?.caravanasAdjuntasIds ?? []).flatMap((id) => p.caravanas.find((c) => c.id === id) ?? []);
  if (!col || enganchadas.length === 0 || conocidos(p).find((a) => a.id === plazaId)?.faccionId !== p.faccionId) return '';
  return `<div class="alm-caravanas"><strong class="heroe-sub">Caravanas de tu columna</strong>
    ${enganchadas.map((c) => htmlEnganchada(p, c, e, plazaId)).join('')}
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
        case 'descargar':
          tipo = 'descargarCaravana'; params = { ...base, asentamientoId: boton.dataset.plaza, recurso: boton.dataset.recurso, cantidad: Number(boton.dataset.cantidad) }; break;
        default: {
          if (boton.dataset.recurso) { tipo = 'cargarCaravana'; params = { ...base, asentamientoId: boton.dataset.plaza, recurso: boton.dataset.recurso, cantidad: Number(boton.dataset.cantidad) }; break; }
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
