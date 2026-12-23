// La carta de una caravana al tocarla en el mundo: la tuya, la ajena sin guerra, la enemiga y la aliada, cada una con lo que el motor deja hacer. De una ajena se ve qué lleva, nunca
// cuánto. Las acciones de la ajena son las de siempre (`interaccionAjena.ts`).
//   tuya              Seguir; la Caravana de Fundación que vuelve sola: Seguir y Reclamar (se engancha a tu columna).
//   ajena sin guerra  Inspeccionar, Seguir e Interceptar, que declara la guerra tras confirmarla.
//   enemiga           Inspeccionar, Perseguir (o Dejar de perseguir) e Interceptar. Sin Facción (su plaza ya no existe), igual: no hay guerra que declarar.
//   aliada            Inspeccionar y Seguir (tampoco la propia señora ni la vasalla se atacan).
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeEncuentro } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { caravanaEnElMapa } from '../mundo/caravanas';
import { relacionCon } from '../mundo/relacion';
import type { Caravana, CaravanaAvistada } from '../tiposDominio';
import type { AccionPuerta } from './accionesPuerta';
import { agarre } from './agarre';
import { miColumna } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { cablearOrden, escoltaDe, htmlFicha, lejania, rasgo, rasgos, selloDe } from './fichaMundo';
import type { ContextoFicha, FichaMapaExtra, ObjetoBajoElClic } from './ganchos';
import { cablear, deCaravana, estados, informeDe, nombreDeFaccion, type Estado, type Objetivo } from './interaccionAjena';
import { miles } from './juegoVisual';
import { nombreDeCaravana } from './panelMercado';
import { adobes, cuantos, escapar, recursos } from './piezas';

type Punto = { x: number; y: number };

const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);

const nombreDePlaza = (p: ProyeccionJugador, id: string): string =>
  p.asentamientos.find((a) => a.id === id)?.nombre ?? p.asentamientosAvistados.find((a) => a.id === id)?.nombre
    ?? p.asentamientosConocidos.find((a) => a.asentamientoId === id)?.nombre ?? id;

/** Tus caravanas sueltas en el mapa bajo el clic (las enganchadas van con su columna y se tocan en ella). */
export function caravanasPropiasBajoElClic(p: ProyeccionJugador, punto: Punto): ObjetoBajoElClic[] {
  return p.caravanas.filter(caravanaEnElMapa).map((c) => ({ id: c.id, d: distancia(c.posicionActual, punto) }))
    .filter((c) => c.d < agarre(15)).sort((a, b) => a.d - b.d).map((c) => ({ tipo: 'caravana', id: c.id }));
}

const DIBUJO: Record<Estado['accion'], string> = { inspeccionar: 'ojo', seguir: 'columna', perseguir: 'columna', soltar: 'columna', atacar: 'batalla' };

/** Las acciones `cuales` sobre algo ajeno que haya ahora, como botones de la carta (los cablea `interaccionAjena.ts`). */
export const accionesDe = (p: ProyeccionJugador, o: Objetivo, cuales: Estado['accion'][]): AccionPuerta[] =>
  estados(p, o).filter((a) => cuales.includes(a.accion)).sort((a, b) => cuales.indexOf(a.accion) - cuales.indexOf(b.accion)).map((a) => ({
    id: a.accion, etiqueta: a.etiqueta, icono: DIBUJO[a.accion], principal: a.accion === 'atacar', motivo: a.motivo || undefined,
    ...(a.peligro ? { titulo: `Declara la guerra a ${a.peligro}.` } : a.accion === 'inspeccionar' ? { titulo: 'El observado recibe un aviso.' } : {}),
    atributos: `data-ajeno="${a.accion}"${a.peligro ? ` data-peligro="${escapar(a.peligro)}"` : ''}`,
  }));

function htmlAjena(p: ProyeccionJugador, x: CaravanaAvistada): string {
  const o = deCaravana(p, x), rel = relacionCon(p, x.faccionId), noSeAtaca = rel === 'aliada' || rel === 'vasallaje', informe = informeDe(p, 'caravana', x.id);
  const guarda = o.adjunta ? 'Va con un ejército' : x.escoltada ? 'Con escolta' : 'Sin escolta';
  return htmlFicha(p, {
    titulo: x.faccionId ? `Caravana de ${nombreDeFaccion(p, x.faccionId)}` : 'Caravana sin Facción',
    escena: dibujo(x.escoltada ? 'caravanaEscolta' : 'caravana'), faccionId: x.faccionId, sello: selloDe(p, x.faccionId),
    dice: [
      `${x.enMarcha ? 'En marcha' : 'Parada'}. ${lejania(p, x.posicionActual, 'A tu lado')}`,
      x.recursos.length ? recursos(x.recursos.map((r) => [r, null])) : 'No se ve que lleve nada.',
      informe && `Mirada de cerca hace ${textoEnTiempoReal(p.instante - informe.vistoEn)}.`,
      rel === 'aliada' ? 'Es de un aliado: no se la ataca.' : rel === 'vasallaje' ? 'Es de tu señora o de tu vasalla: no se la ataca.' : rel === 'neutral' && 'Interceptarla es declararles la guerra.',
    ],
    cuerpo: rasgos(rasgo('defensa', guarda, [], x.escoltada || o.adjunta === true)),
    acciones: accionesDe(p, o, noSeAtaca ? ['seguir', 'inspeccionar'] : rel === 'neutral' ? ['inspeccionar', 'seguir', 'atacar'] : ['inspeccionar', 'perseguir', 'soltar', 'atacar']),
  });
}

/** La Caravana de Fundación que vuelve sola a su origen: la única que se reclama (motor `reclamar_fundacion`). */
const vuelveSola = (c: Caravana): boolean => c.tipo === 'construccion' && c.estado === 'retornando';

/** Por qué no se puede reclamar (vacío = se puede): tu columna fuera, en formación o lejos (`radioEncuentro`). */
export function motivoParaReclamar(p: ProyeccionJugador, c: Caravana): string {
  const mi = miColumna(p);
  if (!mi) return 'Sal al mundo con tu columna.';
  if (mi.formacion) return 'Una formación no lleva caravanas: espera a ser un ejército.';
  return distancia(mi.posicionActual, c.posicionActual) > radioDeEncuentro() ? 'Acércate más.' : '';
}

const objetivoPropio = (c: Caravana): Objetivo => ({ tipo: 'caravana', id: c.id, nombre: nombreDeCaravana(c), posicion: c.posicionActual, faccionId: c.faccionId });

function rumbo(p: ProyeccionJugador, c: Caravana): string {
  const origen = c.origenAsentamientoId ? nombreDePlaza(p, c.origenAsentamientoId) : 'su campamento';
  if (vuelveSola(c)) return `Vuelve sola a ${origen}`;
  if (c.estado === 'retornando') return `Vuelve a ${origen}`;
  if (c.estado === 'aparcada') return 'Aparcada en el campo';
  return c.destinoAsentamientoId ? `De ${origen} a ${nombreDePlaza(p, c.destinoAsentamientoId)}` : '';
}

const PLURAL: Record<string, string> = { buey: 'bueyes', caballo: 'caballos', burro: 'burros', mula: 'mulas', camello: 'camellos' };
function carros(lista: NonNullable<Caravana['carros']>): string {
  const reforzados = lista.filter((c) => c.tipoCarro === 'reforzado').length, animales = new Map<string, number>();
  for (const c of lista) if (c.animal) animales.set(c.animal, (animales.get(c.animal) ?? 0) + 1);
  const tiros = [...animales].map(([a, n]) => `${n} ${n === 1 ? a : PLURAL[a] ?? `${a}s`}`).join(' y ');
  return lista.length ? `${cuantos(lista.length, 'carro')}${reforzados ? `, ${reforzados === lista.length ? 'todos' : reforzados} ${reforzados === 1 && lista.length > 1 ? 'reforzado' : 'reforzados'}` : ''}${tiros ? `. Tiran ${tiros}` : ''}.` : '';
}

function htmlPropia(p: ProyeccionJugador, c: Caravana): string {
  const carga = Object.entries(c.contenido ?? {}).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]), lleva = carga.reduce((t, [, n]) => t + n, 0), cabe = c.capacidad ?? 0;
  const seguir = accionesDe(p, objetivoPropio(c), ['seguir']), escolta = escoltaDe(p, c), fundacion = c.tipo === 'construccion', van = rumbo(p, c);
  return htmlFicha(p, {
    titulo: fundacion && !c.nombre ? 'Caravana de Fundación' : nombreDeCaravana(c),
    escena: dibujo(escolta ? 'caravanaEscolta' : 'caravana'), faccionId: c.faccionId ?? p.faccionId, sello: selloDe(p, c.faccionId ?? p.faccionId),
    dice: [van && `${escapar(van)}.`, lejania(p, c.posicionActual, 'A tu lado'), escapar(carros(c.carros ?? []))],
    cuerpo: `${cabe ? `<div><b>${miles(lleva)} de ${miles(cabe)}</b>${adobes(lleva / cabe)}</div>` : ''}<p>${carga.length ? recursos(carga) : 'Va vacía.'}</p>
      ${escolta || rasgos(rasgo('defensa', 'Sin escolta', [], false))}
      ${vuelveSola(c) ? `<p>Si la reclamas, se engancha a tu columna y deja de volver${miColumna(p)?.tipo !== 'ejercito' ? '; tu columna personal pasa a ser un ejército' : ''}.</p>` : ''}`,
    acciones: vuelveSola(c) ? [...seguir, { id: 'reclamar', etiqueta: 'Reclamar', icono: 'caravana', principal: true, motivo: motivoParaReclamar(p, c) || undefined }] : seguir,
  });
}

function cablearPropia(cont: HTMLElement, p: ProyeccionJugador, c: Caravana, ctx: ContextoFicha): void {
  cablear(cont, objetivoPropio(c), p.heroeId, ctx);
  // sin `politicaDeUnion`: el motor pone la de siempre a la columna personal que pasa a ejército
  cablearOrden(cont, '[data-puerta="reclamar"]', ctx, 'reclamarCaravana', { heroeId: p.heroeId, caravanaId: c.id }, () => { ctx.aviso('La caravana se engancha a tu columna.'); ctx.cerrar(); });
}

export const FICHA_CARAVANA_AJENA: FichaMapaExtra = {
  tipo: 'caravanaAjena',
  buscar: (p, id) => (p.caravanasAvistadas ?? []).find((x) => x.id === id),
  html: (p, x: CaravanaAvistada) => htmlAjena(p, x),
  cablear: (cont, p, x: CaravanaAvistada, c) => cablear(cont, deCaravana(p, x), p.heroeId, c),
};

export const FICHA_CARAVANA_PROPIA: FichaMapaExtra = {
  tipo: 'caravana',
  buscar: (p, id) => p.caravanas.find((x) => x.id === id && caravanaEnElMapa(x)),
  html: (p, x: Caravana) => htmlPropia(p, x),
  cablear: (cont, p, x: Caravana, c) => cablearPropia(cont, p, x, c),
};
