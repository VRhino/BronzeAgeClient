// El terreno de alrededor de un asentamiento (`vista.ts`, `ponerTerreno`), en dos partes, las dos fuera del hilo principal (`aplanado.worker.ts`):
// el campo natural, caro (recorte y `generarCampo`, 1-2,5 s), una vez por sitio; y el aplanado de lo construido, que se rehace al construir.

import { aplanarHuellas, HOLGURA } from '../batalla/campo/aldea';
import { generarCampo, PARAMETROS, recortar, type Campo, type Mundo, type P } from '../batalla/campo/generador';
import type { FuenteDelMundo } from '../batalla/campo/mundo';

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
  inclinado?: number;
}

/** Lo que se pide al worker: el mundo (la primera vez y cuando cambia), dónde está el asentamiento y cuánto abarca lo construido, y sus grupos. */
export type PedidoDeCampo = Omit<Encargo, 'alturas' | 'lamina' | 'nAlturas' | 'pasoAlturas' | 'lado' | 'sitio'> & { mundo?: FuenteDelMundo; punto: P; radio: number };

/** Lo que contesta: el aplanado y el campo natural con su sitio; el campo, solo si es otro que el de la vez anterior. */
export type RespuestaDeCampo = ReturnType<typeof aplanarGrupos> & { campo: Campo | null; sitio: P };

/** Un rellano por cada grupo de huellas (`aplanarHuellas`, el núcleo el primero) sobre las alturas del encargo. Da las alturas, la cota del
 * núcleo y las de antes de aplanar los grupos sueltos (`natural`, con el núcleo ya aplanado: el color y la luz del talud de una granja con
 * `talud` B; null con un solo grupo, que son las mismas). */
export function aplanarGrupos(e: Encargo): { alturas: Float32Array; natural: Float32Array | null; cota: number } {
  const c = e as unknown as Campo, s = e.sitio, hechos = new Float32Array(e.nAlturas * e.nAlturas).fill(Infinity);
  let natural: Float32Array | null = null;
  const cotas = e.grupos.map((g, i) => {
    if (i === 1) natural = Float32Array.from(e.alturas);
    const cajas = g.map((q) => ({ x0: s.x + q.x0, y0: s.y + q.y0, x1: s.x + q.x1, y1: s.y + q.y1 }));
    return aplanarHuellas(c, cajas, e.margen, e.talud, e.relieve && i === 0 ? { centro: s, suave: SUAVE * e.margen, pendiente: PENDIENTE } : undefined, hechos, i > 0 ? e.inclinado : undefined);
  });
  return { alturas: e.alturas, natural, cota: cotas[0] ?? NaN };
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
