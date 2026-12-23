// El muro del fuerte (docs/Batallas_Por_Individuos.md, «El muro»): los dos pisos de la batalla, el suelo y lo de arriba del muro, que se
// juntan en las subidas; y sus puertas, que empiezan cerradas, se abren y se cierran, se toman con su torreón y se rompen.
import { obraDeFuerte } from '../src/batalla/campo/fuerte';
import type { Spawns } from '../src/batalla/campo/generador';
import { estampar, SUELO, type Caja, type Rejilla, type Trazado } from '../src/batalla/campo/pueblo';
import type { Lado } from './protocolo';
import { activo, esDeTiro, VELOCIDAD_CABALLERIA, type Batalla, type RechazoDeOrden } from './reglas';
import { aCaja, conCajas, solidosDe, type Solidos } from './solidos';
import { prepararZonas } from './camino';

interface P {
  x: number;
  y: number;
}

/** Lo que hay en cada celda de la rejilla del suelo: nada que se pise, solo suelo, solo muro, una subida (los dos pisos, y se pasa de uno
 * a otro) o los dos sin subida (bajo un torreón, la boca de su puerta). */
export const CLASE = { nada: 0, suelo: 1, muro: 2, subida: 3, bajoTorreon: 4 } as const;

/** Los dos pisos: el del muro, con su rejilla y sus sólidos (lo que no es muro), la `clase` de cada celda, lo de arriba del muro (`muros`, con
 * `fuera` si da al campo) y el suelo sin puertas (las cerradas se le añaden, `rehacer`). */
export interface Pisos {
  muro: Rejilla;
  solidosMuro: Solidos;
  clase: Uint8Array;
  enlace: Uint8Array;
  muros: (Caja & { fuera: boolean })[];
  subidas: Caja[];
  suelo: { noSePisa: Rejilla; solidos: Solidos };
}

/** Una puerta: su hoja (cerrada, una caja en la cara de fuera del muro), su torreón, si da al campo (`fuera`), su `vida` (lo que le queda de
 * golpes, en hombres × s), quién la manda (`dueno`) y quién le está tomando el torreón y desde cuándo; `cerrar`, que se cerrará en cuanto
 * su boca quede libre. */
export interface Puerta {
  id: string;
  nombre: string;
  fuera: boolean;
  hoja: Caja;
  torreon: Caja;
  abierta: boolean;
  rota: boolean;
  vida: number;
  dueno: Lado;
  cerrar?: boolean;
  toma?: { lado: Lado; t: number };
}

/** Las cifras de las puertas (Víctor, 2026-12-23): 20 hombres la rompen en unos 3 min; su torreón se toma en 20 s sin enemigos encima; la
 * golpea quien está a `alcance` m de la hoja y está en su boca quien está a `boca` m. */
export const PUERTA = { vida: 20 * 180, toma: 20, alcance: 1.2, boca: 2 };

/** Llama a `f(k, u)` con cada celda `k` de `r` cuyo centro cae en la caja `c` (con `mas` m de más a lo ancho y a lo hondo); `u`, dónde a lo
 * largo de su `giro`. */
function enCaja(r: Rejilla, c: Caja, f: (k: number, u: number) => void, mas = 0): void {
  const cg = Math.cos(c.giro), sg = Math.sin(c.giro), R = Math.hypot(c.ancho, c.fondo) / 2 + mas + r.celda, o = r.lado / 2;
  const i0 = Math.max(0, Math.floor((c.x - R + o) / r.celda)), i1 = Math.min(r.n - 1, Math.floor((c.x + R + o) / r.celda));
  const j0 = Math.max(0, Math.floor((c.y - R + o) / r.celda)), j1 = Math.min(r.n - 1, Math.floor((c.y + R + o) / r.celda));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const dx = (i + 0.5) * r.celda - o - c.x, dy = (j + 0.5) * r.celda - o - c.y, u = dx * cg + dy * sg;
    if (Math.abs(u) <= c.ancho / 2 + mas && Math.abs(-dx * sg + dy * cg) <= c.fondo / 2 + mas) f(j * r.n + i, u);
  }
}

/** Pone en la batalla del fuerte (con su suelo ya puesto) el piso del muro y las puertas, cerradas y del defensor. */
export function ponerMuro(batalla: Batalla, spawns: Spawns): void {
  const r = batalla.noSePisa, s = batalla.solidos;
  if (!r || !s) return;
  const o = obraDeFuerte(spawns), celdas = new Uint8Array(r.n * r.n).fill(SUELO.noSePisa), subida = new Uint8Array(r.n * r.n);
  const muro: Rejilla = { lado: r.lado, celda: r.celda, n: r.n, celdas }, libre = (k: number) => void (celdas[k] = SUELO.libre);
  for (const m of [...o.muros, ...o.torreones]) enCaja(muro, m, libre);
  for (const c of o.subidas) {
    // desde el muro se pisa la subida menos lo de abajo; arriba, su rellano, hasta el muro de al lado
    enCaja(muro, c, (k, u) => ((subida[k] = 1), u >= o.tope - c.ancho / 2 && libre(k)));
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), lado = [1, -1].find((l) => o.muros.some((m) => aCaja(m, { x: c.x - uy * l * (c.fondo / 2 + 1.5), y: c.y + ux * l * (c.fondo / 2 + 1.5) }) === 0)) ?? 0;
    enCaja(muro, { x: c.x + ux * (c.ancho / 2 - o.tope / 2) - uy * lado * 0.75, y: c.y + uy * (c.ancho / 2 - o.tope / 2) + ux * lado * 0.75, ancho: o.tope, fondo: c.fondo + 1.5, giro: c.giro }, (k) => ((subida[k] = 1), libre(k)));
  }
  for (const t of o.torres) enCaja(muro, t, (k) => void (celdas[k] = SUELO.noSePisa), 0.5);
  const clase = new Uint8Array(celdas.length), enlace = new Uint8Array(celdas.length);
  for (let k = 0; k < celdas.length; k++) {
    const g0 = r.celdas[k] !== SUELO.noSePisa, g1 = celdas[k] !== SUELO.noSePisa;
    clase[k] = g0 && g1 ? (subida[k] ? CLASE.subida : CLASE.bajoTorreon) : g0 ? CLASE.suelo : g1 ? CLASE.muro : CLASE.nada;
    enlace[k] = clase[k] === CLASE.subida ? 1 : 0;
  }
  batalla.pisos = { muro, solidosMuro: solidosDe(null, muro), clase, enlace, muros: o.muros, subidas: o.subidas, suelo: { noSePisa: r, solidos: s } };
  batalla.puertas = o.puertas.map((p, i) => {
    const m = { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2 }, w = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
    const t = o.torreones.reduce((a, b) => (Math.hypot(b.x - m.x, b.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? b : a));
    // la hoja, cerrada: en la cara de fuera del muro (+v del torreón), de pilar a pilar
    const nx = -Math.sin(t.giro), ny = Math.cos(t.giro), d = t.fondo / 2 - 2;
    const hoja = { x: m.x + nx * d, y: m.y + ny * d, ancho: w + 0.6, fondo: 1, giro: Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x) };
    return { id: `puerta-${i}`, nombre: p.nombre, fuera: p.fuera, hoja, torreon: t, abierta: false, rota: false, vida: PUERTA.vida, dueno: 'defensor' as Lado };
  });
  rehacer(batalla);
}

/** El suelo con las puertas cerradas: lo que no se pisa y los sólidos; los caminos de antes ya no valen (`Batalla.obras`). */
function rehacer(batalla: Batalla): void {
  const p = batalla.pisos!, cerradas = batalla.puertas!.filter((x) => !x.abierta).map((x) => x.hoja);
  const r = { ...p.suelo.noSePisa, celdas: p.suelo.noSePisa.celdas.slice() };
  estampar({ casas: cerradas, extraccion: null, cerca: [], campamentos: { atacante: { tramos: [] }, defensor: { tramos: [] } } } as unknown as Trazado, r);
  batalla.noSePisa = r;
  batalla.solidos = conCajas(p.suelo.solidos, cerradas);
  batalla.obras = (batalla.obras ?? 0) + 1;
  batalla.pelea = undefined;
  prepararZonas([r, p.muro], p.enlace, batalla.jugable / 2 + 2 * r.celda);
}

/** ¿Hay alguien de pie en la boca de `p`? */
const enBoca = (batalla: Batalla, p: Puerta) => batalla.bloques.some((b) => b.hombres?.some((h) => (h.piso ?? 1) & 1 && cerca(p.hoja, h, PUERTA.boca)));
/** ¿Está `h` a `d` m o menos de la caja `c`? Sin la trigonometría de `aCaja` para los que están lejos. */
const cerca = (c: Caja, h: P, d: number) => Math.abs(h.x - c.x) + Math.abs(h.y - c.y) <= c.ancho + c.fondo + d && aCaja(c, h) <= d;

/** Abrir o cerrar la puerta `id`: solo su dueño (`lado`), y una rota no se cierra. Cerrarla espera a que su boca quede libre. */
export function mandarPuerta(batalla: Batalla, lado: Lado, id: string, abrir: boolean): RechazoDeOrden | null {
  const p = batalla.puertas?.find((x) => x.id === id);
  if (!p) return 'no_existe';
  if (p.dueno !== lado) return 'no_es_tuyo';
  if (p.rota) return 'puerta_rota';
  p.cerrar = !abrir && p.abierta;
  if (abrir && !p.abierta) {
    p.abierta = true;
    rehacer(batalla);
  }
  return null;
}

/** Un paso de las puertas: la que espera a cerrarse se cierra con su boca libre; quien tiene solo él hombres sobre su torreón `PUERTA.toma`
 * s pasa a mandarla; y la cerrada pierde vida por cada hombre de a pie del otro bando (ni de tiro ni montado) de una escuadra que la tiene al
 * alcance, hasta romperse. */
export function puertear(batalla: Batalla, dt: number): void {
  let cambio = false;
  for (const p of batalla.puertas ?? []) {
    const arriba = new Set<Lado>();
    let golpes = 0;
    for (const b of batalla.bloques) {
      if (!activo(b) || !b.hombres) continue;
      const golpea = !p.abierta && b.lado !== p.dueno && !esDeTiro(b.tropa) && b.tropa.velocidad < VELOCIDAD_CABALLERIA && !b.sinFuerza;
      let pegada = false;
      for (const h of b.hombres) {
        if (h.piso === 2 && cerca(p.torreon, h, 0)) arriba.add(b.lado);
        else if (golpea && !pegada && (h.piso ?? 1) & 1 && cerca(p.hoja, h, PUERTA.alcance + 0.3)) pegada = true;
      }
      // la escuadra pegada a la hoja la rompe entera: los de delante golpean y los de detrás empujan y relevan
      if (pegada) golpes += b.hombres.filter((h) => (h.piso ?? 1) & 1).length;
    }
    const solo = arriba.size === 1 ? [...arriba][0]! : null;
    p.toma = solo && solo !== p.dueno ? { lado: solo, t: (p.toma?.lado === solo ? p.toma.t : 0) + dt } : undefined;
    if (p.toma && p.toma.t >= PUERTA.toma) [p.dueno, p.toma, p.cerrar] = [p.toma.lado, undefined, false];
    if (p.abierta && p.cerrar && !enBoca(batalla, p)) [p.abierta, p.cerrar, cambio] = [false, false, true];
    if (!p.abierta && golpes) {
      p.vida = Math.max(0, p.vida - golpes * dt);
      if (!p.vida) [p.rota, p.abierta, cambio] = [true, true, true];
    }
  }
  if (cambio) rehacer(batalla);
}
