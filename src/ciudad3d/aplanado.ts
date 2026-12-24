// El terreno de alrededor de un asentamiento (`vista.ts`, `ponerTerreno`), en dos partes, las dos fuera del hilo principal (`aplanado.worker.ts`):
// el campo natural, caro (recorte y `generarCampo`, 1-2,5 s), una vez por sitio; y el aplanado de lo construido, que se rehace al construir.

import { aplanarHuellas, HOLGURA, type MuroParaAplanar } from '../batalla/campo/aldea';
import { generarCampo, PARAMETROS, recortar, type Campo, type Mundo, type P } from '../batalla/campo/generador';
import type { FuenteDelMundo } from '../batalla/campo/mundo';
import type { CiudadEnVista } from './estado';

/** Lo que se aplana bajo lo construido, en celdas: una de margen alrededor de cada huella y cuatro de talud de vuelta al relieve. */
export const MARGEN = 1, TALUD = 4;

type Caja = { x: number; y: number; ancho: number; alto: number };

/** Lo construido, en ul: edificios, calles y celdas de muralla, sin los caminos que salen al campo. */
export function huellasDe(c: CiudadEnVista): Caja[] {
  const T = c.celda;
  return [
    ...c.edificios, ...c.calles,
    ...c.recintos.flatMap((q) => q.celdas.map((e) => ({ x: e.x - T / 2, y: e.y - T / 2, ancho: T, alto: T }))),
  ];
}

/** Las huellas en grupos que comparten rellano: juntas si las separan menos de `junto` ul. El más grande (el núcleo), el primero. */
export function rellanos(cajas: readonly Caja[], junto: number): Caja[][] {
  const padre = cajas.map((_, i) => i), raiz = (i: number): number => (padre[i] === i ? i : (padre[i] = raiz(padre[i]!)));
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {
    const a = cajas[i]!, b = cajas[j]!;
    if (Math.max(a.x - b.x - b.ancho, b.x - a.x - a.ancho, a.y - b.y - b.alto, b.y - a.y - a.alto) < junto) padre[raiz(i)] = raiz(j);
  }
  const grupos = new Map<number, Caja[]>();
  cajas.forEach((q, i) => { const r = raiz(i); grupos.set(r, [...(grupos.get(r) ?? []), q]); });
  return [...grupos.values()].sort((a, b) => b.length - a.length);
}

/** Lo construido de `c` en los grupos que comparten rellano (`rellanos`), en ul; sobre el relieve (`relieve`), el núcleo sin sus calles, que
 * siguen el relieve suavizado. Lo que aplanan la vista (`vista.ts`, `ponerTerreno`) y la batalla de una plaza (`batalla/campo/ticket.ts`). */
export function gruposDeCiudad(c: CiudadEnVista, relieve: boolean): Caja[][] {
  const grupos = rellanos(huellasDe(c), 2 * (MARGEN + TALUD) * c.celda);
  if (relieve && grupos[0]) grupos[0] = grupos[0].filter((q) => !c.calles.includes(q as never));
  return grupos;
}

/** Los grupos (`gruposDeCiudad`) en m desde el centro de la ciudad, a `k` m por ul. */
export const enMetros = (grupos: readonly Caja[][], k: number): CajaEnM[][] => grupos.map((g) => g.map((q) => ({ x0: q.x * k, y0: q.y * k, x1: (q.x + q.ancho) * k, y1: (q.y + q.alto) * k })));

/** Una caja en m del campo, desde el asentamiento. */
export type CajaEnM = { x0: number; y0: number; x1: number; y1: number };

/** Sobre el relieve: el relieve bajo la ciudad se suaviza en SUAVE márgenes (celdas) y no sube ni baja más de PENDIENTE (m/m, unos 8,5°) desde
 * el centro. */
const SUAVE = 4, PENDIENTE = 0.15;

/** El campo crece a saltos de PASO m: lo construido tiene que salirse de él para que se rehaga. */
const PASO = 100;

let natural: { mundo: Mundo; punto: P; d: number; campo: Campo; sitio: P; alturas: Float32Array } | null = null;

/** El campo de una batalla en `punto` (u del mundo) que abarca `radio` m (y una holgura), sin aplanar: dónde cae el asentamiento en él (m del
 * campo; el recorte se aparta del agua) y sus alturas naturales. El de 600 o, si lo construido no cabe holgado en él, el de 1000. Se guarda
 * el último: construir no lo rehace mientras quepa en él, ni volver al mismo asentamiento. */
export function campoNatural(w: Mundo, punto: P, radio: number): { campo: Campo; sitio: P; alturas: Float32Array } {
  const d = Math.ceil((radio + HOLGURA) / PASO) * PASO;
  if (natural?.mundo === w && natural.punto.x === punto.x && natural.punto.y === punto.y && natural.d >= d) return natural;
  const r = recortar(w, punto, PARAMETROS, d > PARAMETROS.distancia_pequena ? 'grande' : 'pequena');
  const campo = generarCampo(r, { atacante: null, defensor: null }, { ...PARAMETROS, distancia_pequena: d, distancia_grande: d });
  natural = { mundo: w, punto, d, campo, sitio: { x: (punto.x - r.centro.x) * campo.escala, y: (punto.y - r.centro.y) * campo.escala }, alturas: Float32Array.from(campo.alturas) };
  return natural;
}

/** Lo que necesita el aplanado: las alturas naturales del campo (se aplanan en el sitio), su agua y su tamaño, y los grupos de lo construido. */
export interface Encargo {
  alturas: Float32Array;
  lamina: Float32Array;
  nAlturas: number;
  pasoAlturas: number;
  lado: number;
  sitio: P;
  grupos: CajaEnM[][];
  margen: number;
  talud: number;
  relieve: boolean;
  /** La muralla (`muroParaAplanar`), en m desde el asentamiento: sobre el relieve, sin saltos de más entre sus celdas. */
  muro?: MuroParaAplanar;
}

/** Lo que se pide al worker: el mundo (la primera vez y cuando cambia), dónde está el asentamiento y cuánto abarca lo construido, y sus grupos. */
export type PedidoDeCampo = Omit<Encargo, 'alturas' | 'lamina' | 'nAlturas' | 'pasoAlturas' | 'lado' | 'sitio'> & { mundo?: FuenteDelMundo; punto: P; radio: number };

/** Lo que contesta: el aplanado y el campo natural con su sitio; el campo, solo si es otro que el de la vez anterior. */
export type RespuestaDeCampo = ReturnType<typeof aplanarGrupos> & { campo: Campo | null; sitio: P };

/** Un rellano por cada grupo de huellas (`aplanarHuellas`, el núcleo el primero) sobre las alturas del encargo. Da las alturas y la cota
 * del núcleo. */
export function aplanarGrupos(e: Encargo): { alturas: Float32Array; cota: number } {
  const c = e as unknown as Campo, s = e.sitio, hechos = new Float32Array(e.nAlturas * e.nAlturas).fill(Infinity);
  const cotas = e.grupos.map((g, i) => {
    const cajas = g.map((q) => ({ x0: s.x + q.x0, y0: s.y + q.y0, x1: s.x + q.x1, y1: s.y + q.y1 }));
    const muro = i === 0 && e.muro ? { ...e.muro, cajas: e.muro.cajas.map((q) => ({ x0: s.x + q.x0, y0: s.y + q.y0, x1: s.x + q.x1, y1: s.y + q.y1 })) } : undefined;
    return aplanarHuellas(c, cajas, e.margen, e.talud, e.relieve && i === 0 ? { centro: s, suave: SUAVE * e.margen, pendiente: PENDIENTE } : undefined, hechos, muro);
  });
  return { alturas: e.alturas, cota: cotas[0] ?? NaN };
}

/** Una tarea a la vez: lo que llega mientras corre espera, y de eso solo lo último, que ya lo lleva todo (Víctor, 2026-12-20: «si recibo 6,
 * empiezo a pintar la 1 y para cuando termine ya tengo lo que repintar de las otras 5 de golpe»). */
export function enSerie<E>(hacer: (e: E) => Promise<void>): (e: E) => void {
  let corriendo = false, siguiente: { e: E } | null = null;
  const correr = (e: E): void => {
    corriendo = true;
    void hacer(e)
      .catch((error: unknown) => console.warn('El terreno de alrededor no se pudo rehacer.', error))
      .finally(() => {
        corriendo = false;
        const s = siguiente;
        siguiente = null;
        if (s) correr(s.e);
      });
  };
  return (e) => { if (corriendo) siguiente = { e }; else correr(e); };
}
