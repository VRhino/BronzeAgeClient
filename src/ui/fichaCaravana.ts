// La carta de una caravana al tocarla en el mundo abierto (Víctor 2026-12-14, maqueta A «placa de bronce y greca»): la tuya, la ajena sin guerra,
// la enemiga y la aliada, cada una con lo que el motor deja hacer. Arriba el escudo de su Facción, el nombre y la relación; la greca; lo que lleva,
// sus carros (solo la tuya: de una ajena el motor no manda carros ni cantidades), la escolta y la distancia; abajo las acciones y la principal como
// pie de la placa. Las acciones de la ajena son las de siempre (`ui/interaccionAjena.ts`): aquí solo se reparten entre botón y pie.
//   tuya              Seguir; la Caravana de Fundación que vuelve sola: Seguir y Reclamar (se engancha a tu columna).
//   ajena sin guerra  Inspeccionar, Seguir e Interceptar, que declara la guerra tras confirmarla.
//   enemiga           Inspeccionar, Perseguir (o Dejar de perseguir) e Interceptar. Sin Facción (su plaza ya no existe), igual: no hay guerra que declarar.
//   aliada            Inspeccionar y Seguir (tampoco la propia señora ni la vasalla se atacan).
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeEncuentro } from '../apiCliente';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { svgSigilo } from '../sigilo/sigilo';
import type { Caravana, CaravanaAvistada } from '../tiposDominio';
import { caravanaEnElMapa } from '../mundo/caravanas';
import { textoTiempoHasta } from '../mundo/tiempoDeMarcha';
import { agarre } from './agarre';
import { miColumna, nombreDeTropa } from './ejercitos';
import type { ContextoFicha, FichaMapaExtra, ObjetoBajoElClic } from './ganchos';
import { iconoCarro } from './iconosEdificio';
import { cablear, deCaravana, estados, htmlInformeDeInspeccion, nombreDeFaccion, relacionCon, type Estado, type Objetivo, type Relacion } from './interaccionAjena';
import { nombreDeHeroe } from './nombres';
import { ANIMAL_ICONO, nombreDeCaravana } from './panelMercado';
import { tropaConColor } from './tropaConColor';
import { htmlPieDePlaca } from './ventanaNivel';

type Escapar = (valor: string) => string;
type Punto = { x: number; y: number };

const ICONO: Record<string, string> = { inspeccionar: '👁', seguir: '⤳', perseguir: '»', soltar: '»', atacar: '⚔', reclamar: '⚑' };
const PILDORA: Record<Relacion, [string, string]> = {
  tuya: ['tuya', 'Tuya'], aliada: ['aliada', 'Aliada'], vasallaje: ['aliada', 'Vasallaje'], guerra: ['guerra', 'En guerra'], neutral: ['neutral', 'Sin guerra'], sinFaccion: ['neutral', 'Sin Facción'],
};

/** Un botón de la carta: las acciones de la ajena (`data-ajeno`, las cablea `interaccionAjena.ts`) y Reclamar, que es solo de la tuya. */
export type Boton = Estado | { accion: 'reclamar'; etiqueta: string; motivo: string; peligro?: undefined };

const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y);

const nombreDePlaza = (p: ProyeccionJugador, id: string): string =>
  p.asentamientos.find((a) => a.id === id)?.nombre ?? p.asentamientosAvistados.find((a) => a.id === id)?.nombre
    ?? p.asentamientosConocidos.find((a) => a.asentamientoId === id)?.nombre ?? id;

const escudo = (p: ProyeccionJugador, faccionId?: string): string => {
  const f = faccionId ? p.facciones.find((x) => x.id === faccionId) ?? p.directorioFacciones?.find((x) => x.id === faccionId) : undefined;
  return `<span class="cv-escudo">${svgSigilo(f?.sigilo, 54)}</span>`;
};

/** Tus caravanas sueltas en el mapa bajo el clic (las enganchadas van con su columna y se tocan en ella). */
export function caravanasPropiasBajoElClic(p: ProyeccionJugador, punto: Punto): ObjetoBajoElClic[] {
  return p.caravanas.filter(caravanaEnElMapa).map((c) => ({ id: c.id, d: distancia(c.posicionActual, punto) }))
    .filter((c) => c.d < agarre(15)).sort((a, b) => a.d - b.d).map((c) => ({ tipo: 'caravana', id: c.id }));
}

// --- Piezas de la carta ----------------------------------------------------------------------------------------------------------------------

export const fila = (etiqueta: string, cuerpo: string): string => `<div class="cv-fila"><span class="cv-et">${etiqueta}</span>${cuerpo}</div>`;

export function htmlDistancia(p: ProyeccionJugador, punto: Punto): string {
  const mi = miColumna(p);
  if (!mi) return '';
  const t = textoTiempoHasta(p, punto);
  return fila('Distancia', `<span>a ${Math.round(distancia(mi.posicionActual, punto))} u${t ? ` · ${t}` : ''}</span>`);
}

function htmlCarros(carros: NonNullable<Caravana['carros']>): string {
  if (carros.length === 0) return '';
  const cuantos = (tipo: string): number => carros.filter((c) => c.tipoCarro === tipo).length;
  const partes = [[cuantos('reforzado'), 'reforzado', 'reforzados'], [cuantos('basico'), 'básico', 'básicos']] as const;
  const resumen = partes.filter(([n]) => n > 0).map(([n, uno, varios]) => `${n} ${n === 1 ? uno : varios}`).join(' y ');
  const iconos = carros.map((c) => `<span class="salida-hueco-icono carro-hueco-icono" title="${c.tipoCarro === 'reforzado' ? 'Reforzado' : 'Básico'}"><span aria-hidden="true">${c.animal ? ANIMAL_ICONO[c.animal] ?? '🐾' : '∅'}</span><i>${iconoCarro(c.tipoCarro, 14)}</i></span>`).join('');
  return fila('Carros', `<span class="cv-carros">${iconos}<small class="cv-gris">${resumen}</small></span>`);
}

function htmlEscolta(p: ProyeccionJugador, c: Caravana, e: Escapar): string {
  const tropas = (c.escolta ?? []).filter((x) => x.tropaId).map((x) => `<span class="cv-esc">${tropaConColor(x.tropaId, { nombre: nombreDeTropa(x.tropaId), lado: 22 })} ×${x.cantidad} <small>de ${e(nombreDeHeroe(p, x.heroeId))}</small></span>`);
  const mercenarios = (c.escoltaMercenarios ?? []).map((m) => `<span class="cv-esc">${e(nombreDeHeroe(p, m.heroeId))} <small>mercenario</small></span>`);
  const todas = [...tropas, ...mercenarios];
  return todas.length ? `<span class="cv-escolta">${todas.join('')}</span>` : '<span>Sin escolta</span>';
}

/** Cabecera, greca y el cuerpo de la carta; `acciones` = botones secundarios, motivos y el pie. */
export function htmlCarta(p: ProyeccionJugador, c: { faccionId?: string; kicker: string; titulo: string; sub: string; relacion: Relacion; filas: string; nota: string; acciones: string }, e: Escapar): string {
  const [clase, texto] = PILDORA[c.relacion];
  return `<div class="cv vn-placa"><button class="mapa-seleccion-cerrar" type="button" aria-label="Cerrar selección">×</button>
    <div class="cv-cab">${escudo(p, c.faccionId)}<span><span class="vn-kick">${c.kicker}</span><h3>${e(c.titulo)}</h3>${c.sub ? `<small>${e(c.sub)}</small>` : ''}<span class="cv-rel ${clase}">${texto}</span></span></div>
    <div class="cv-greca"></div>
    <div class="cv-cuerpo">${c.filas}${c.nota ? `<p class="cv-nota">${c.nota}</p>` : ''}${c.acciones}<p id="mapa-seleccion-error" class="cv-motivo" role="alert"></p></div></div>`;
}

/** Los botones de bronce de arriba, los motivos de los apagados y la acción principal como pie de la placa. */
export function htmlAcciones(secundarias: Boton[], principal: Boton, e: Escapar): string {
  const datos = (a: Boton): string => a.accion === 'reclamar' ? 'data-reclamar' : `data-ajeno="${a.accion}"${a.peligro ? ` data-peligro="${e(a.peligro)}"` : ''}`;
  const botones = secundarias.map((a) => `<button class="cv-sec" type="button" ${datos(a)}${a.motivo ? ` disabled title="${e(a.motivo)}"` : ''}><span aria-hidden="true">${ICONO[a.accion]}</span>${a.etiqueta}</button>`).join('');
  const apagadas = [...secundarias, principal].filter((a) => a.motivo);
  const motivos = [...new Set(apagadas.map((a) => a.motivo))].map((m) => `<p class="cv-motivo">${apagadas.filter((a) => a.motivo === m).map((a) => a.etiqueta).join(' y ')}: ${e(m)}</p>`).join('');
  const texto = principal.etiqueta + (principal.peligro && !principal.motivo ? `<small class="cv-peligro">Declara la guerra a ${e(principal.peligro)}</small>` : '');
  return `${botones ? `<div class="cv-secs">${botones}</div>` : ''}${motivos}${htmlPieDePlaca(datos(principal), `<span aria-hidden="true">${ICONO[principal.accion]}</span>`, texto, Boolean(principal.motivo))}`;
}

// --- La ajena ----------------------------------------------------------------------------------------------------------------------------------

function htmlAjena(p: ProyeccionJugador, x: CaravanaAvistada, e: Escapar): string {
  const o = deCaravana(p, x);
  const rel = relacionCon(p, x.faccionId);
  const de = (accion: string): Estado => estados(p, o).find((a) => a.accion === accion)!;
  const persigue = estados(p, o).find((a) => a.accion === 'perseguir' || a.accion === 'soltar')!;
  const noSeAtaca = rel === 'aliada' || rel === 'vasallaje';
  const [secundarias, principal] = noSeAtaca ? [[de('inspeccionar')], de('seguir')]
    : rel === 'neutral' ? [[de('inspeccionar'), de('seguir')], de('atacar')]
      : [[de('inspeccionar'), persigue], de('atacar')];
  const lleva = x.recursos.length
    ? `<span class="vn-fichas">${x.recursos.map((r) => `<span class="vn-ficha">${RECURSO_ICONO[r] ?? '📦'} ${e(RECURSO_NOMBRE[r] ?? r)}</span>`).join('')}</span>`
    : '<span>Nada a la vista</span>';
  const informe = htmlInformeDeInspeccion(p, 'caravana', x.id, e);
  return htmlCarta(p, {
    faccionId: x.faccionId,
    kicker: rel === 'guerra' ? 'Caravana enemiga' : noSeAtaca ? 'Caravana aliada' : 'Caravana ajena',
    titulo: x.faccionId ? nombreDeFaccion(p, x.faccionId) : 'Sin Facción',
    sub: x.enMarcha ? 'En marcha' : 'Parada',
    relacion: rel,
    filas: fila('Lleva', lleva) + (x.recursos.length ? fila('', '<small class="cv-gris">de una ajena se ve qué, nunca cuánto</small>') : '')
      + fila('Escolta', `<span>${o.adjunta ? 'Va con un ejército' : x.escoltada ? 'Con escolta' : 'Sin escolta'}</span>`)
      + htmlDistancia(p, x.posicionActual) + (informe ? `<div class="cv-informe">${informe}</div>` : ''),
    nota: rel === 'aliada' ? 'Es de un aliado: no se la ataca.' : rel === 'vasallaje' ? 'Es de tu señora o de tu vasalla: no se la ataca.' : '',
    acciones: htmlAcciones(secundarias, principal, e),
  }, e);
}

// --- La tuya -----------------------------------------------------------------------------------------------------------------------------------

/** La Caravana de Fundación que vuelve sola a su origen: la única que se reclama (motor `reclamar_fundacion`). */
const vuelveSola = (c: Caravana): boolean => c.tipo === 'construccion' && c.estado === 'retornando';

/** Por qué no se puede reclamar (vacío = se puede): tu columna fuera, en formación o lejos (`radioEncuentro`). */
export function motivoParaReclamar(p: ProyeccionJugador, c: Caravana): string {
  const mi = miColumna(p);
  if (!mi) return 'Sal al mundo con tu columna.';
  if (mi.formacion) return 'Una formación no lleva caravanas: espera a ser un ejército.';
  const d = distancia(mi.posicionActual, c.posicionActual);
  return d > radioDeEncuentro() ? `Acércate: estás a ${Math.round(d)} u y se reclama a ${radioDeEncuentro()} u.` : '';
}

const objetivoPropio = (c: Caravana): Objetivo => ({ tipo: 'caravana', id: c.id, nombre: nombreDeCaravana(c), posicion: c.posicionActual, faccionId: c.faccionId });

function rumbo(p: ProyeccionJugador, c: Caravana): string {
  const origen = c.origenAsentamientoId ? nombreDePlaza(p, c.origenAsentamientoId) : 'su campamento';
  if (vuelveSola(c)) return `Vuelve sola a ${origen}`;
  if (c.estado === 'retornando') return `Vuelve a ${origen}`;
  if (c.estado === 'aparcada') return 'Aparcada en el campo';
  return c.destinoAsentamientoId ? `De ${origen} a ${nombreDePlaza(p, c.destinoAsentamientoId)}` : '';
}

function htmlPropia(p: ProyeccionJugador, c: Caravana, e: Escapar): string {
  const seguir = estados(p, objetivoPropio(c)).find((a) => a.accion === 'seguir')!;
  const reclamar: Boton | null = vuelveSola(c) ? { accion: 'reclamar', etiqueta: 'Reclamar', motivo: motivoParaReclamar(p, c) } : null;
  const carga = Object.entries(c.contenido ?? {}).filter(([, n]) => n > 0);
  const faccion = c.faccionId ? nombreDeFaccion(p, c.faccionId) : '';
  const personal = miColumna(p)?.tipo !== 'ejercito';
  return htmlCarta(p, {
    faccionId: c.faccionId ?? p.faccionId ?? undefined,
    kicker: c.tipo === 'construccion' ? 'Tu Caravana de Fundación' : 'Tu caravana',
    titulo: c.tipo === 'construccion' && !c.nombre ? 'Caravana de Fundación' : nombreDeCaravana(c),
    sub: [faccion, rumbo(p, c)].filter(Boolean).join(' · '),
    relacion: 'tuya',
    filas: fila('Carga', carga.length
      ? `<span class="vn-fichas">${carga.map(([r, n]) => `<span class="vn-ficha" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.floor(n).toLocaleString('es-ES')}</span>`).join('')}</span>`
      : '<span>Vacía</span>')
      + htmlCarros(c.carros ?? []) + fila('Escolta', htmlEscolta(p, c, e)) + htmlDistancia(p, c.posicionActual),
    nota: reclamar ? `Si la reclamas, se engancha a tu columna y deja de volver${personal ? '; tu columna personal pasa a ser un ejército' : ''}.` : '',
    acciones: reclamar ? htmlAcciones([seguir], reclamar, e) : htmlAcciones([], seguir, e),
  }, e);
}

function cablearPropia(cont: HTMLElement, p: ProyeccionJugador, c: Caravana, ctx: ContextoFicha): void {
  cablear(cont, objetivoPropio(c), p.heroeId, ctx);
  const boton = cont.querySelector<HTMLButtonElement>('[data-reclamar]');
  boton?.addEventListener('click', async () => {
    boton.disabled = true;
    // sin `politicaDeUnion`: el motor pone la de siempre a la columna personal que pasa a ejército
    const { error } = await ctx.ejecutarConDatos('reclamarCaravana', { heroeId: p.heroeId, caravanaId: c.id });
    if (error) {
      boton.disabled = false;
      const el = cont.querySelector<HTMLElement>('#mapa-seleccion-error');
      if (el) el.textContent = error;
      ctx.aviso(error);
      return;
    }
    ctx.aviso('La caravana se engancha a tu columna.');
    ctx.cerrar();
  });
}

export const FICHA_CARAVANA_AJENA: FichaMapaExtra = {
  tipo: 'caravanaAjena',
  buscar: (p, id) => (p.caravanasAvistadas ?? []).find((x) => x.id === id),
  html: (p, x: CaravanaAvistada, c) => htmlAjena(p, x, c.escapar),
  cablear: (cont, p, x: CaravanaAvistada, c) => cablear(cont, deCaravana(p, x), p.heroeId, c),
};

export const FICHA_CARAVANA_PROPIA: FichaMapaExtra = {
  tipo: 'caravana',
  buscar: (p, id) => p.caravanas.find((x) => x.id === id && caravanaEnElMapa(x)),
  html: (p, x: Caravana, c) => htmlPropia(p, x, c.escapar),
  cablear: (cont, p, x: Caravana, c) => cablearPropia(cont, p, x, c),
};
