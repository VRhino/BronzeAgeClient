// Lo común de las ventanas del comercio: los precios, las comisiones, las ciudades y los trozos que se repiten. Su CSS, en `estilos/comercio.css`.
import { bloqueDeDatos, nivelesDeEdificio, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import { APAGADO, EDIFICIO_NOMBRE, faccionColor, RECURSO_NOMBRE } from '../paletas';
import { tieneAcuerdoComercial } from './comercioEntreFacciones';
import { datosCiudad } from './etiquetaCiudad';
import { ritmoDelMundo } from './estadoCliente';
import { duracion, miles } from './juegoVisual';
import { escapar, letrero } from './piezas';

export const BIENES = Object.keys(RECURSO_NOMBRE);
export const nombreDeBien = (r: string): string => RECURSO_NOMBRE[r] ?? r;
/** Con decimales solo si hacen falta: dos, o tres por debajo de 1. */
export const decimal = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: n < 1 ? 3 : 2 });
export const enOro = (n: number | string, alto = 19): string => `<span class="me-oro">${typeof n === 'number' ? miles(Math.round(n)) : n}${dibujoA('r-oro', alto)}</span>`;
/** Un plazo de mundo (ms), en tiempo real: «3 h 4 min». */
export const plazo = (ms: number): string => { const real = ms / ritmoDelMundo(); return real >= 60_000 ? duracion(real / 60_000) : real > 0 ? `${Math.ceil(real / 1000)} s` : 'ya'; };
export const barra = (parte: number, clase = ''): string => `<span class="me-bar ${clase}" style="--l:${Math.round(Math.max(0, Math.min(1, parte)) * 100)}%"></span>`;
export const volver = (texto: string, atributos: string): string => `<button type="button" class="me-vuelve" ${atributos}><i></i>${escapar(texto)}</button>`;
/** Un bien con su cantidad; sin ella (`null`), solo cuál. */
export const ficha = (r: string, n: number | null, detalle: string[] = [], clase = ''): string => `<span class="me-chip ${clase}"${letrero(nombreDeBien(r), detalle)} tabindex="0">${dibujoA(`r-${r}`, 24)}${n === null ? '' : `<b>${miles(n)}</b>`}</span>`;
export const fichas = (carga: Record<string, number>): string => Object.entries(carga).filter(([, n]) => n >= 1).map(([r, n]) => ficha(r, n)).join('');
/** Una vasija del estante, para elegirla: lo que hay, y lo llena que está (`parte`, de 0 a 1). */
export const vasija = (r: string, atributos: string, cuanto: string, parte: number, detalle: string[], { elegida, apagada = false }: { elegida: boolean; apagada?: boolean }): string =>
  `<button type="button" class="vp-bien" ${atributos} aria-pressed="${elegida}"${apagada ? ' disabled' : ''}${letrero(nombreDeBien(r), detalle)}><span class="vp-vasija" style="--l:${Math.round(Math.min(1, parte) * 100)}%">${dibujoA(`r-${r}`, 32)}</span><b>${cuanto}</b></button>`;

let precios: { materias: object; tabla: Record<string, number> } | null = null;
/** El precio base de un bien (`PRECIO_BASE`); lo que se fabrica, lo que cuesta su receta más barata, como en el motor. El de hoy, que depende de lo que haya en el mundo, solo lo sabe el servidor. */
export function precioBase(recurso: string): number | null {
  const materias = bloqueDeDatos<Record<string, number>>('PRECIO_BASE');
  if (!materias) return null;
  if (precios?.materias !== materias) {
    const tabla: Record<string, number> = { ...materias }, recetas = Object.keys(EDIFICIO_NOMBRE).flatMap((t) => Object.values(nivelesDeEdificio(t) ?? {})).flatMap((n) => n.recetas ?? []).filter((x) => !(x.produce in materias));
    for (let cambia = true; cambia;) {
      cambia = false;
      for (const x of recetas) {
        const n = Object.entries(x.consumePorUnidad).reduce((t, [r, q]) => t + q * (tabla[r] ?? NaN), 0);
        if (n > 0 && !(tabla[x.produce]! <= n)) { tabla[x.produce] = n; cambia = true; }
      }
    }
    precios = { materias, tabla };
  }
  return precios.tabla[recurso] ?? null;
}

/** La comisión del mostrador (Comercio_Caravanas §8.3), que paga quien toma la orden: la de la propia Facción o la de fuera por las políticas de la plaza (`factor`). */
export function tasaDelMostrador(mismaFaccion: boolean, factor = 1): number {
  const c = bloqueDeDatos<{ tasaMismaFaccion?: number; tasaExterna?: number }>('COMISION');
  return mismaFaccion ? c?.tasaMismaFaccion ?? 0 : (c?.tasaExterna ?? 0) * factor;
}
export const porciento = (tasa: number): string => `${Math.round(tasa * 1000) / 10} %`.replace('.', ',');

export const colorDePlaza = (p: ProyeccionJugador, id: string): string => { const f = datosCiudad(p, id).faccionId; return f ? faccionColor(f, p.facciones) : APAGADO; };
export const nombreDePlaza = (p: ProyeccionJugador, id: string): string => escapar(datosCiudad(p, id).nombre);
export const ciudad = (p: ProyeccionJugador, id: string, alto: number): string => dibujoA(`ciudad${Math.min(5, Math.max(1, datosCiudad(p, id).nivel ?? 1))}`, alto, colorDePlaza(p, id));

/** Qué es esa plaza para la tuya, en dos palabras. */
export function tratoCon(p: ProyeccionJugador, plazaId: string): string {
  const { faccionId } = datosCiudad(p, plazaId), trato = relacionCon(p, faccionId);
  if (trato === 'neutral') return faccionId && tieneAcuerdoComercial(p, faccionId) ? 'Con acuerdo' : 'Sin trato';
  return { tuya: 'De tu Facción', aliada: 'Aliada', guerra: 'En guerra', vasallaje: 'Vasallaje', sinFaccion: 'Sin Facción' }[trato];
}

/** Dónde está una plaza que conoces. */
export const lugarDe = (p: ProyeccionJugador, id: string): { x: number; y: number } | undefined => [...p.asentamientos, ...p.asentamientosAvistados].find((x) => x.id === id)?.posicion ?? p.asentamientosConocidos.find((x) => x.asentamientoId === id)?.posicion;

/** Las demás plazas que conoces, de la más cercana a la más lejana. */
export function plazasPorCercania(p: ProyeccionJugador, desde: { id: string; posicion: { x: number; y: number } }): { id: string; posicion: { x: number; y: number }; lejos: number }[] {
  const lugar = new Map<string, { x: number; y: number }>();
  for (const x of p.asentamientosConocidos) lugar.set(x.asentamientoId, x.posicion);
  for (const x of [...p.asentamientosAvistados, ...p.asentamientos]) lugar.set(x.id, x.posicion);
  lugar.delete(desde.id);
  return [...lugar].map(([id, posicion]) => ({ id, posicion, lejos: Math.hypot(posicion.x - desde.posicion.x, posicion.y - desde.posicion.y) })).sort((x, y) => x.lejos - y.lejos);
}

/** Una cosa por otra, sin oro. */
export const CRUCE = '<svg class="me-cruce" viewBox="0 0 44 40" aria-hidden="true"><path d="M2 9H28V2L42 13L28 24V17H2Z" fill="#a8602c" stroke="#3d1a0c" stroke-width="2"/><path d="M42 27H16V20L2 31L16 39V35H42Z" fill="#5d8a35" stroke="#3d1a0c" stroke-width="2"/></svg>';
/** Lo que piden y lo que dan: «120 de vino → 420 de oro», con sus dibujos. */
export const trato = (da: [string, string, string], recibe: [string, string, string], flecha: string): string => {
  const lado = ([r, n, texto]: [string, string, string]): string => `<span>${dibujoA(`r-${r}`, 54)}<b>${n}</b><small>${texto}</small></span>`;
  return `<div class="me-trato">${lado(da)}${flecha}${lado(recibe)}</div>`;
};

/** Lo que se mira en el Mercado y se abre desde otra de sus partes: una caravana y una ruta (por la caravana que la hace). */
export const mirando: { caravana: string | null; ruta: string | null } = { caravana: null, ruta: null };
