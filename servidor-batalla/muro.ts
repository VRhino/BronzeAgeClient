// El muro del fuerte (docs/Batallas_Por_Individuos.md, «El muro»): los dos pisos de la batalla, el suelo y lo de arriba del muro, que se
// juntan en las subidas; sus puertas, que empiezan cerradas, se abren y se cierran, se toman con su torreón y se rompen; y las escalas y las
// torres de asedio del atacante, que apoyadas o arrimadas son una subida más.
import { obraDeFuerte, trazadoDeFuerte, type Etapa } from '../src/batalla/campo/fuerte';
import { PLAZA, type Plaza } from '../src/batalla/campo/plaza';
import type { Spawns } from '../src/batalla/campo/generador';
import { estampar, SUELO, type Caja, type Rejilla, type Trazado } from '../src/batalla/campo/pueblo';
import type { Lado } from './protocolo';
import { activo, alPisable, esDeTiro, fondo, ordenar, pisable, quitarHombres, REGLAS, VELOCIDAD_CABALLERIA, type Batalla, type Bloque, type OrdenDeBloque, type RechazoDeOrden } from './reglas';
import { aCaja, conCajas, solidosDe, type Solidos } from './solidos';
import { prepararZonas, retocarZonas } from './camino';
import { cabezaDe, ESCALA, pieDe, pisaEn, sitioDeEscala, subidoEn, type Escala, type ObraDeEscalas } from './escalas';
import { ARIETE, arrimoDe, fueraDe, medidasDe, pieDeCarril, reservados, subidaDeTorre, TORRE, type SitioDeTorre, type Torre } from './torres';

interface P {
  x: number;
  y: number;
}

/** Lo que hay en cada celda de la rejilla del suelo: nada que se pise, solo suelo, solo muro, una subida (los dos pisos, y se pasa de uno
 * a otro), los dos sin subida (bajo un torreón, la boca de su puerta), una escala apoyada (una subida por la que se trepa) o una torre de
 * asedio arrimada y su puente (una subida que, como la escala, pasa sobre la cara del muro). */
export const CLASE = { nada: 0, suelo: 1, muro: 2, subida: 3, bajoTorreon: 4, escala: 5, puente: 6 } as const;

/** Los dos pisos: el del muro, con su rejilla y sus sólidos (lo que no es muro), la `clase` de cada celda, lo de arriba del muro (`muros`, con
 * `fuera` si da al campo) y el suelo sin puertas (las cerradas se le añaden, `rehacer`); lo que mira una escala (`obra`) y la base del defensor
 * (`dentro`). Las escalas apoyadas están en el muro, sus clases y sus enlaces (`apoyar`). */
export interface Pisos {
  muro: Rejilla;
  solidosMuro: Solidos;
  clase: Uint8Array;
  enlace: Uint8Array;
  muros: (Caja & { fuera: boolean })[];
  subidas: Caja[];
  suelo: { noSePisa: Rejilla; solidos: Solidos };
  obra: ObraDeEscalas & { asedio: SitioDeTorre[] };
  dentro: P;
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

/** Las cifras de las puertas (Víctor, 2026-12-25): sin ariete, `hombres` o más la rompen en `rompe` s, con menos más despacio; su torreón se toma en 20 s sin enemigos encima; la
 * golpea quien está a `alcance` m de la hoja y está en su boca quien está a `boca` m. */
export const PUERTA = { vida: 20 * 180, hombres: 20, rompe: 420, toma: 20, alcance: 1.2, boca: 2 };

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

/** Lo de arriba de un muro: el del fuerte (`obraDeFuerte`) o el de una plaza (`plaza.ts`). */
type Obra = ReturnType<typeof obraDeFuerte>;

/** Pone en la batalla del fuerte (con su suelo ya puesto) el piso del muro y las puertas, cerradas y del defensor. */
export function ponerMuro(batalla: Batalla, spawns: Spawns, etapa: Etapa = 2): void {
  const t = trazadoDeFuerte(spawns, etapa), clave = etapa === 3 ? 'ciudadela' : 'fuerte';
  alzarMuro(batalla, obraDeFuerte(spawns, etapa), t.banderas.defensor, t.banderas.atacante, ESCALA.juegos[clave], TORRE.torres[clave], 1);
}

/** Pone en la batalla de la plaza `f` (con su suelo ya puesto) su muro, sus puertas y su empalizada en pie; las escalas, las torres y los
 * arietes, los que armó el atacante en su cerco (`Plaza.armas`) o, en una retoma, los de su nivel. Con la puerta abierta (`puertaAbierta`), la
 * principal, abierta; en el interior (la segunda fase del nivel 5), el muro es del atacante, con sus puertas abiertas y sin escalas ni torres. */
export function ponerMuroDePlaza(batalla: Batalla, f: Plaza): void {
  const interior = f.fase === 'interior', clave = f.nivel >= 3 ? 'adarve' : 'piedra', sin = interior || f.nivel < 2;
  batalla.estacas = f.estacas.map((e) => ({ ...e, vida: PLAZA.estacas }));
  batalla.dentroDePlaza = f.dentro;
  batalla.sinPuerta = !f.porPuerta;
  // cada brecha, sus celdas seguidas en el anillo: su centro y su normal media
  const grupos: (typeof f.celdas)[] = [];
  f.celdas.forEach((q, i) => void (q.brecha && (f.celdas[i - 1]?.brecha ? grupos.at(-1)! : grupos[grupos.push([]) - 1]!).push(q)));
  // la que pasa del final del anillo al principio, una sola
  if (grupos.length > 1 && f.celdas[0]!.brecha && f.celdas.at(-1)!.brecha) grupos[0]!.unshift(...grupos.pop()!);
  batalla.brechas = grupos.map((g) => {
    const media = (v: (q: (typeof g)[number]) => number) => g.reduce((s, q) => s + v(q), 0) / g.length, nx = media((q) => q.n.x), ny = media((q) => q.n.y), l = Math.hypot(nx, ny) || 1;
    return { x: media((q) => q.x), y: media((q) => q.y), nx: nx / l, ny: ny / l };
  });
  const armas = f.armas ?? { escalas: ESCALA.juegos[clave], torres: TORRE.torres[clave], arietes: 1 };
  // la torre sin sitio (sobre el relieve, `plazaSobreRelieve`) y el ariete sin puerta de fuera a la que se llegue a pie (`Plaza.porPuerta`) van
  // como un juego de escalas más: no se pierde material
  const torres = Math.min(armas.torres, f.asedio.length), arietes = f.porPuerta ? armas.arietes : 0;
  alzarMuro(batalla, f, f.banderas.base, f.banderas.atacante, sin ? 0 : armas.escalas + armas.torres - torres + armas.arietes - arietes, sin ? 0 : torres, interior ? 0 : arietes);
  batalla.puertas!.forEach((p, i) => {
    if (interior) [p.abierta, p.dueno] = [true, 'atacante'];
    else if (i === 0 && f.puertaAbierta) p.abierta = true;
  });
  if (interior || f.puertaAbierta) rehacer(batalla);
}

/** El piso del muro de la obra `o`, sus puertas (cerradas y del defensor, con su base en `dentro`) y, delante de la bandera del atacante
 * (`base`), sus `juegos` de escalas y sus `torres` torres de asedio (no más que sitios), y sus `arietes`, frente a la puerta principal. */
function alzarMuro(batalla: Batalla, o: Obra & { escaleras?: Caja[] }, dentro: P, base: P, juegos: number, cuantas: number, arietes: number): void {
  const r = batalla.noSePisa, s = batalla.solidos;
  if (!r || !s) return;
  const celdas = new Uint8Array(r.n * r.n).fill(SUELO.noSePisa), subida = new Uint8Array(r.n * r.n);
  const muro: Rejilla = { lado: r.lado, celda: r.celda, n: r.n, celdas }, libre = (k: number) => void (celdas[k] = SUELO.libre);
  for (const m of [...o.muros, ...o.torreones]) enCaja(muro, m, libre);
  for (const c of o.subidas) {
    // desde el muro se pisa la subida menos lo de abajo; arriba, su rellano, hasta el muro de al lado
    enCaja(muro, c, (k, u) => ((subida[k] = 1), u >= o.tope - c.ancho / 2 && libre(k)));
    const ux = Math.cos(c.giro), uy = Math.sin(c.giro), arriba = (c.ancho - o.tope) / 2, b = c.fondo / 2 + 1.5;
    // el muro, a un lado del rellano o, en la que sube de frente, a su final
    const lado = [1, -1].find((l) => o.muros.some((m) => aCaja(m, { x: c.x + ux * arriba - uy * l * b, y: c.y + uy * arriba + ux * l * b }) === 0)) ?? 0, u = arriba + (lado ? 0 : 0.75);
    enCaja(muro, { x: c.x + ux * u - uy * lado * 0.75, y: c.y + uy * u + ux * lado * 0.75, ancho: o.tope + (lado ? 0 : 1.5), fondo: c.fondo + (lado ? 1.5 : 0), giro: c.giro }, (k) => ((subida[k] = 1), libre(k)));
  }
  // la subida al torreón de cada puerta (la plaza), sin rampa: la boca de dentro de su paso
  for (const c of o.escaleras ?? []) enCaja(muro, c, (k) => ((subida[k] = 1), libre(k)));
  for (const t of o.torres) enCaja(muro, t, (k) => void (celdas[k] = SUELO.noSePisa), 0.5);
  const clase = new Uint8Array(celdas.length), enlace = new Uint8Array(celdas.length);
  for (let k = 0; k < celdas.length; k++) {
    const g0 = r.celdas[k] !== SUELO.noSePisa, g1 = celdas[k] !== SUELO.noSePisa;
    clase[k] = g0 && g1 ? (subida[k] ? CLASE.subida : CLASE.bajoTorreon) : g0 ? CLASE.suelo : g1 ? CLASE.muro : CLASE.nada;
    enlace[k] = clase[k] === CLASE.subida ? 1 : 0;
  }
  batalla.pisos = { muro, solidosMuro: solidosDe(null, muro), clase, enlace, muros: o.muros, subidas: o.subidas, suelo: { noSePisa: r, solidos: s }, obra: o, dentro };
  // los juegos de escalas, en fila delante de la bandera del atacante, de cara al fuerte
  const d = Math.hypot(dentro.x - base.x, dentro.y - base.y), hx = (dentro.x - base.x) / d, hy = (dentro.y - base.y) / d;
  batalla.escalas = Array.from({ length: juegos }, (_, i) => {
    // en filas de seis: los que se armaron en el cerco no tienen tope
    const fila = Math.floor(i / 6), k = ((i % 6) - (Math.min(6, juegos - fila * 6) - 1) / 2) * 9, d = 14 + fila * 9;
    return { id: `escala-${i}`, x: base.x + hx * d - hy * k, y: base.y + hy * d + hx * k, rumbo: Math.atan2(hy, hx), estado: 'suelo' as const, caidas: 0, t: 0 };
  });
  // en la ciudadela, delante de la bandera hay agua: los que caen donde no se pisa, hacia ella
  for (const e of batalla.escalas) alPisable(batalla, e, base);
  // y las torres de asedio, si el plano tiene dónde arrimarlas: cada una frente a su sitio (repartidas), a `TORRE.salida` m de él por su carril
  // o lo más lejos que quepa en el campo y se pise, sin bajar de `TORRE.fueraDeTiro`
  const torres = o.asedio.length ? cuantas : 0, borde = batalla.jugable / 2 - 10;
  batalla.torres = Array.from({ length: torres }, (_, i) => {
    const s = o.asedio[i % o.asedio.length]!;
    let p = fueraDe(s, s.cara + TORRE.fueraDeTiro);
    for (let d = s.cara + TORRE.salida; d >= s.cara + TORRE.fueraDeTiro; d -= 5) {
      const q = fueraDe(s, d);
      if (Math.abs(q.x) < borde && Math.abs(q.y) < borde && pisable(batalla, q)) [p, d] = [q, -Infinity];
    }
    alPisable(batalla, p, base);
    return { id: `torre-${i}`, ...p, rumbo: Math.atan2(-s.ny, -s.nx), estado: 'parada' as const, vida: TORRE.vida };
  });
  batalla.puertas = o.puertas.map((p, i) => {
    const m = { x: (p.a.x + p.b.x) / 2, y: (p.a.y + p.b.y) / 2 }, w = Math.hypot(p.b.x - p.a.x, p.b.y - p.a.y);
    const t = o.torreones.reduce((a, b) => (Math.hypot(b.x - m.x, b.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? b : a));
    // la hoja, cerrada: en la cara de fuera del muro (+v del torreón), de pilar a pilar
    const nx = -Math.sin(t.giro), ny = Math.cos(t.giro), d = t.fondo / 2 - 2;
    const hoja = { x: m.x + nx * d, y: m.y + ny * d, ancho: w + 0.6, fondo: 1, giro: Math.atan2(p.b.y - p.a.y, p.b.x - p.a.x) };
    return { id: `puerta-${i}`, nombre: p.nombre, fuera: p.fuera, hoja, torreon: t, abierta: false, rota: false, vida: PUERTA.vida, dueno: 'defensor' as Lado };
  });
  // los arietes, uno al lado de otro, de cara a la puerta principal (la de fuera más cercana a la base del atacante), a `ARIETE.salida` m de ella
  // o lo más lejos que quepa en el campo y se pise
  const principal = arietes ? batalla.puertas.filter((p) => p.fuera).sort((a, b) => Math.hypot(a.hoja.x - base.x, a.hoja.y - base.y) - Math.hypot(b.hoja.x - base.x, b.hoja.y - base.y))[0] : undefined;
  if (principal) for (let i = 0; i < arietes; i++) {
    const lado = (i - (arietes - 1) / 2) * 10;
    let p = dePuerta(principal, TORRE.fueraDeTiro / 2, lado);
    for (let d = ARIETE.salida; d >= TORRE.fueraDeTiro / 2; d -= 5) {
      const q = dePuerta(principal, d, lado);
      if (Math.abs(q.x) < borde && Math.abs(q.y) < borde && pisable(batalla, q)) [p, d] = [q, -Infinity];
    }
    alPisable(batalla, p, base);
    batalla.torres.push({ id: `ariete-${i}`, ...p, rumbo: Math.atan2(principal.hoja.y - p.y, principal.hoja.x - p.x), estado: 'parada', vida: ARIETE.vida, ariete: true });
  }
  rehacer(batalla);
}

/** El punto a `d` m de la hoja de `p`, hacia fuera del fuerte (hacia dentro, si `d` < 0), y a `lado` m a un lado de su medio. */
export function dePuerta(p: Puerta, d: number, lado = 0): P {
  const dx = p.hoja.x - p.torreon.x, dy = p.hoja.y - p.torreon.y, n = Math.hypot(dx, dy) || 1;
  return { x: p.hoja.x + (dx * d - dy * lado) / n, y: p.hoja.y + (dy * d + dx * lado) / n };
}

/** El suelo con las puertas cerradas y las escalas apoyadas (en él, lo de la cara del muro se pisa): lo que no se pisa y los sólidos; los caminos
 * de antes ya no valen (`Batalla.obras`). */
function rehacer(batalla: Batalla): void {
  const p = batalla.pisos!, cerradas = [...batalla.puertas!.filter((x) => !x.abierta).map((x) => x.hoja), ...(batalla.estacas ?? []).filter((e) => e.vida > 0).flatMap((e) => e.cajas)];
  const r = { ...p.suelo.noSePisa, celdas: p.suelo.noSePisa.celdas.slice() };
  estampar({ casas: cerradas, extraccion: null, cerca: [], campamentos: { atacante: { tramos: [] }, defensor: { tramos: [] } } } as unknown as Trazado, r);
  for (const e of batalla.escalas ?? []) if (e.estado === 'puesta') enCaja(r, e.sitio!, (k) => void (r.celdas[k] = SUELO.libre));
  for (const t of batalla.torres ?? []) if (t.estado === 'arrimada') enCaja(r, subidaDeTorre(p.obra.asedio[t.sitio!]!), (k) => void (r.celdas[k] = SUELO.libre));
  batalla.noSePisa = r;
  batalla.solidos = conCajas(p.suelo.solidos, cerradas);
  batalla.obras = (batalla.obras ?? 0) + 1;
  batalla.pelea = undefined;
  prepararZonas([r, p.muro], p.enlace, batalla.jugable / 2 + 2 * r.celda);
}

/** Una orden de las escalas y las torres: la de un humano (`heroe`), como las demás (`ordenar`); con `heroe` null, la de la IA, que no se
 * valida (la da ella con lo que ya sabe que vale). */
function mandarA(batalla: Batalla, heroe: string | null, id: string, o: OrdenDeBloque): RechazoDeOrden | null {
  if (heroe !== null) return ordenar(batalla, heroe, id, o);
  Object.assign(bloque(batalla, id)!, { orden: o, cola: [], ruta: undefined });
  return null;
}

/** La orden `o` sin carrera: con la escala a cuestas o empujando la torre no se corre. */
const sinCorrer = (o: OrdenDeBloque): OrdenDeBloque => ('correr' in o ? { ...o, correr: false } : o);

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
      p.vida = Math.max(0, p.vida - (PUERTA.vida / PUERTA.rompe) * Math.min(1, golpes / PUERTA.hombres) * dt);
      if (!p.vida) [p.rota, p.abierta, cambio] = [true, true, true];
    }
  }
  if (estaquear(batalla, dt) || cambio) rehacer(batalla);
}

/** Un paso de la empalizada de una plaza: cada celda en pie pierde vida por cada hombre de a pie del atacante (ni de tiro ni montado) de una
 * escuadra que la tiene al alcance (la escuadra entera, como en una puerta), hasta caer. Devuelve si cayó alguna. */
function estaquear(batalla: Batalla, dt: number): boolean {
  let cayo = false;
  const golpean = batalla.estacas?.length ? batalla.bloques.filter((b) => b.lado === 'atacante' && activo(b) && b.hombres && !esDeTiro(b.tropa) && b.tropa.velocidad < VELOCIDAD_CABALLERIA && !b.sinFuerza) : [];
  for (const e of golpean.length ? batalla.estacas! : []) {
    if (e.vida <= 0) continue;
    let golpes = 0;
    for (const b of golpean) {
      if (!e.cajas.some((c) => Math.abs(c.x - b.x) + Math.abs(c.y - b.y) < 60)) continue;
      if (b.hombres!.some((h) => (h.piso ?? 1) & 1 && e.cajas.some((c) => cerca(c, h, PUERTA.alcance + 0.3)))) golpes += b.hombres!.length;
    }
    if (golpes) e.golpe = batalla.t;
    if (golpes && (e.vida = Math.max(0, e.vida - golpes * dt)) === 0) cayo = true;
  }
  return cayo;
}

// ─────────────────────────── las escalas ───────────────────────────

/** El juego que lleva a cuestas (o está apoyando) la escuadra `id`. */
export const escalaDe = (batalla: Batalla, id: string): Escala | undefined => batalla.escalas?.find((e) => e.lleva === id && (e.estado === 'llevada' || e.estado === 'apoyando'));
const bloque = (batalla: Batalla, id: string) => batalla.bloques.find((b) => b.id === id);
/** ¿Trepa `h` (está en una escala, aún sin pisar el muro)? */
export const trepa = (batalla: Batalla, h: P & { piso?: number }): boolean => h.piso === 3 && !!batalla.escalas?.some((e) => e.estado === 'puesta' && aCaja(e.sitio!, h) === 0 && subidoEn(e.sitio!, h) < 1);

/** Ir a por el juego `escala` (a la carrera, con `correr`) y cogerlo al llegar: solo el atacante, a pie, sin otro a cuestas. */
export function cogerEscala(batalla: Batalla, heroe: string | null, id: string, escala: string, correr = false): RechazoDeOrden | null {
  const b = bloque(batalla, id), e = batalla.escalas?.find((x) => x.id === escala);
  if (!b || !e) return 'no_existe';
  if (b.lado !== 'atacante' || e.estado === 'rota') return 'sin_escala';
  if (b.tropa.velocidad >= VELOCIDAD_CABALLERIA) return 'no_a_pie';
  if (e.estado !== 'suelo' || escalaDe(batalla, id)) return 'escala_ocupada';
  const r = mandarA(batalla, heroe, id, { mover: { x: e.x, y: e.y }, ...(correr && { correr }) });
  if (!r) e.cogiendo = id;
  return r;
}

/** Llevar el juego que tiene a cuestas al muro, donde se pincha `p` (`sitioDeEscala`), y apoyarlo al llegar a su pie. */
export function escalarMuro(batalla: Batalla, heroe: string | null, id: string, p: P): RechazoDeOrden | null {
  const e = escalaDe(batalla, id), q = batalla.pisos;
  if (!bloque(batalla, id)) return 'no_existe';
  if (!e || !q) return 'sin_escala';
  const sitio = sitioDeEscala(q.obra, q.dentro, pisaEn(q.suelo.noSePisa), p, [...batalla.escalas!.flatMap((x) => (x !== e && x.sitio ? [x.sitio] : [])), ...reservados(batalla.torres, q.obra.asedio)]);
  if (!sitio?.vale) return 'no_se_escala';
  const c = sitio.c;
  const r = mandarA(batalla, heroe, id, { mover: pieDe(c), rumbo: c.giro });
  if (!r) [e.sitio, e.estado, e.t] = [c, 'llevada', 0];
  return r;
}

/** La escuadra `id` recibe otra orden: deja de ir a por su juego y de apoyar el suyo (lo sigue llevando). */
export function olvidarEscalas(batalla: Batalla, id: string): void {
  for (const e of batalla.escalas ?? []) {
    if (e.cogiendo === id) e.cogiendo = undefined;
    if (e.lleva === id) [e.estado, e.sitio, e.t] = ['llevada', undefined, 0];
  }
}

/** Lo que había en el muro, sus clases y sus enlaces bajo cada escala apoyada (o torre arrimada), para dejarlo como estaba al quitarla. */
const bajoLaEscala = new WeakMap<object, [number, number, number, number][]>();
/** Apoya la escala (o arrima la torre) `e` en el muro, sus clases y sus enlaces: en `caja`, una subida de `clase` (se pisa en los dos pisos y
 * se pasa de uno a otro); sin `caja`, la quita. Se cambian en su sitio, y las zonas del muro solo en sus celdas (`retocarZonas`): copiar y
 * recalcular el muro entero daba un tirón mayor que el de abrir una puerta. */
function apoyar(batalla: Batalla, e: object, caja?: Caja, clase: number = CLASE.escala): void {
  const p = batalla.pisos!, m = p.muro.celdas;
  if (!caja) for (const [k, a, b, c] of bajoLaEscala.get(e) ?? []) [m[k], p.clase[k], p.enlace[k]] = [a, b, c];
  else {
    const antes: [number, number, number, number][] = [];
    enCaja(p.muro, caja, (k) => void (antes.push([k, m[k]!, p.clase[k]!, p.enlace[k]!]), (m[k] = SUELO.libre), (p.clase[k] = clase), (p.enlace[k] = 1)));
    bajoLaEscala.set(e, antes);
  }
  retocarZonas(p.muro, (bajoLaEscala.get(e) ?? []).map(([k]) => k));
}

/** Un paso de las escalas: se coge la de quien llega a ella; la llevada va con su escuadra (y se queda en el suelo si huye o cae) y, a su
 * pie, se apoya en `ESCALA.apoyar` s; la apoyada la tira el defensor con hombres en su cabeza `ESCALA.tirar` s mientras ningún atacante
 * esté arriba junto a ella. */
export function escalear(batalla: Batalla, dt: number): void {
  let cambio = false;
  for (const e of batalla.escalas ?? []) {
    const c = e.cogiendo && bloque(batalla, e.cogiendo);
    if (e.cogiendo && (!c || !activo(c) || e.estado !== 'suelo')) e.cogiendo = undefined;
    else if (c && Math.hypot(c.x - e.x, c.y - e.y) <= 4) [e.estado, e.lleva, e.cogiendo, c.orden] = ['llevada', c.id, undefined, sinCorrer(c.orden)];
    const b = e.lleva ? bloque(batalla, e.lleva) : undefined;
    if (e.estado === 'llevada' || e.estado === 'apoyando') {
      if (!b || !activo(b)) {
        [e.estado, e.lleva, e.sitio, e.t] = ['suelo', undefined, undefined, 0];
        continue;
      }
      if (e.estado === 'llevada') {
        [e.x, e.y, e.rumbo] = [b.x, b.y, b.rumbo];
        if (e.sitio && Math.hypot(b.x - pieDe(e.sitio).x, b.y - pieDe(e.sitio).y) <= 3) [e.estado, e.t, e.x, e.y, e.rumbo] = ['apoyando', 0, pieDe(e.sitio).x, pieDe(e.sitio).y, e.sitio.giro];
      } else if ((e.t += dt) >= ESCALA.apoyar) {
        [e.estado, e.lleva, e.lado, e.t] = ['puesta', undefined, b.lado, 0];
        apoyar(batalla, e, e.sitio);
        cambio = true;
      }
    } else if (e.estado === 'puesta') {
      const zona = { ...cabezaDe(e.sitio!), ancho: 4, fondo: ESCALA.ancho + 2, giro: e.sitio!.giro }, hay = { suyo: false, otro: false };
      for (const o of batalla.bloques) if (activo(o)) for (const h of o.hombres ?? []) if (h.piso === 2 && aCaja(zona, h) === 0) hay[o.lado === e.lado ? 'suyo' : 'otro'] = true;
      e.t = hay.otro && !hay.suyo ? e.t + dt : 0;
      if (e.t >= ESCALA.tirar) cambio = !!caer(batalla, e);
    }
  }
  if (cambio) rehacer(batalla);
}

/** Cae la escala `e`: quien va por encima de la mitad muere, los de debajo caen a su pie y quien ya pisa el muro se queda arriba. La escuadra
 * sigue donde quedan más de sus hombres. A la segunda caída, se rompe; si no, queda en el suelo, a su pie, para volver a cogerla. */
// shortcut: los de la escuadra que quedan del otro lado (arriba o al pie) se quedan allí sin poder seguirla; que busquen su camino si se ve en partida
function caer(batalla: Batalla, e: Escala): true {
  const c = e.sitio!, pie = pieDe(c), cabeza = cabezaDe(c), suelo = pisaEn(batalla.pisos!.suelo.noSePisa), ux = -Math.sin(c.giro), uy = Math.cos(c.giro);
  apoyar(batalla, e);
  for (const b of batalla.bloques) {
    if (!b.hombres) continue;
    const muertos: number[] = [];
    b.hombres.forEach((h, i) => {
      if (h.piso !== 3 || aCaja(c, h) > 0) return;
      const s = subidoEn(c, h);
      if (s >= 1) h.piso = 2;
      else if (s > 0.5) muertos.push(i);
      else Object.assign(h, suelo(h) ? {} : { x: pie.x + ux * ((i % 6) - 2.5), y: pie.y + uy * ((i % 6) - 2.5) }, { piso: 1, aturdido: batalla.t + 2 });
    });
    if (muertos.length) {
      quitarHombres(b, muertos);
      b.soldados -= muertos.length;
    }
    if (b.piso === 3 && aCaja(c, b) === 0) mudar(b, b.hombres.filter((h) => h.piso === 2).length * 2 > b.hombres.length ? { ...cabeza, piso: 2 } : { ...pie, piso: 1 });
  }
  e.caidas++;
  Object.assign(e, { estado: e.caidas >= ESCALA.caidas ? 'rota' : 'suelo', x: pie.x, y: pie.y, sitio: undefined, lado: undefined, t: 0 });
  return true;
}
const mudar = (b: Bloque, a: P & { piso: number }) => void ([b.x, b.y, b.piso, b.ruta] = [a.x, a.y, a.piso, undefined]);

// ─────────────────────────── las torres de asedio ───────────────────────────

/** La torre que empuja la escuadra `id`. */
export const torreDe = (batalla: Batalla, id: string): Torre | undefined => batalla.torres?.find((t) => t.lleva === id && t.estado === 'empujada');
/** Lo deprisa que empuja `b` la torre o el ariete `t`: su `velocidad` con `REGLAS.carro.conTodos` hombres y, con menos, como la toma de un carro. */
export function velocidadDeTorre(b: Bloque, t: Torre): number {
  const r = REGLAS.carro, n = b.hombres?.length ?? b.soldados;
  return ((t.ariete ? ARIETE : TORRE).velocidad * Math.min(r.rapidez, 1 + ((Math.max(1, n) - 1) * (r.rapidez - 1)) / (r.conTodos - 1))) / r.rapidez;
}
/** A cuántos m del centro de su escuadra va la torre (o el ariete) `t`, delante. */
const delante = (b: Bloque, t: Torre) => fondo(b) / 2 + medidasDe(t).largo / 2 + 1;

/** Ir a por la torre `torre` (a la carrera, con `correr`) y empujarla al llegar: solo el atacante, a pie, la que no empuja otra ni está
 * arrimada o rota. */
export function empujarTorre(batalla: Batalla, heroe: string | null, id: string, torre: string, correr = false): RechazoDeOrden | null {
  const b = bloque(batalla, id), t = batalla.torres?.find((x) => x.id === torre);
  if (!b || !t) return 'no_existe';
  if (b.lado !== 'atacante' || t.estado === 'rota' || t.estado === 'arrimada') return 'sin_torre';
  if (b.tropa.velocidad >= VELOCIDAD_CABALLERIA) return 'no_a_pie';
  if (t.estado === 'empujada' || torreDe(batalla, id) || escalaDe(batalla, id)) return 'torre_ocupada';
  const r = mandarA(batalla, heroe, id, { mover: { x: t.x, y: t.y }, ...(correr && { correr }) });
  if (!r) t.cogiendo = id;
  return r;
}

/** Llevar la torre que empuja al sitio marcado `sitio`: por su camino hasta el pie del carril y, por él, hasta arrimarla al muro. */
export function arrimarTorre(batalla: Batalla, heroe: string | null, id: string, sitio: number): RechazoDeOrden | null {
  const t = torreDe(batalla, id), s = batalla.pisos?.obra.asedio[sitio];
  if (!bloque(batalla, id)) return 'no_existe';
  if (!t || t.ariete) return 'sin_torre';
  if (!s || batalla.torres!.some((x) => x !== t && x.sitio === sitio && x.estado !== 'rota')) return 'no_se_arrima';
  const pie = pieDeCarril(s), r = mandarA(batalla, heroe, id, { mover: pie, rumbo: Math.atan2(-s.ny, -s.nx) });
  if (!r) [t.sitio, t.carril] = [sitio, false];
  return r;
}

/** Llevar el ariete que empuja a la puerta `puerta`, cerrada (de fuera o, en la ciudadela, de dentro), hasta tocar su hoja: allí la golpea (`torrear`). */
export function embestir(batalla: Batalla, heroe: string | null, id: string, puerta: string): RechazoDeOrden | null {
  const b = bloque(batalla, id), t = torreDe(batalla, id), p = batalla.puertas?.find((x) => x.id === puerta);
  if (!b) return 'no_existe';
  if (!t?.ariete) return 'sin_torre';
  if (!p || p.abierta) return 'no_se_arrima';
  // con otro ariete entero, cada uno por su mitad de la hoja
  const otro = batalla.torres!.find((x) => x.ariete && x !== t && x.estado !== 'rota'), lado = otro ? (t.id < otro.id ? -2.5 : 2.5) : 0;
  const a = dePuerta(p, 0.5 + ARIETE.largo / 2 + delante(b, t), lado), enfrente = dePuerta(p, 0, lado);
  return mandarA(batalla, heroe, id, { mover: a, rumbo: Math.atan2(enfrente.y - a.y, enfrente.x - a.x) });
}

/** La escuadra `id` recibe otra orden: deja de ir a por su torre y de llevar la suya a su sitio (la sigue empujando). */
export function olvidarTorres(batalla: Batalla, id: string): void {
  for (const t of batalla.torres ?? []) {
    if (t.cogiendo === id) t.cogiendo = undefined;
    if (t.lleva === id && t.estado === 'empujada') [t.sitio, t.carril] = [undefined, false];
  }
}

/** La torre `t` pierde `d` de vida (un tiro o los golpes de un paso); a 0, cae: si está arrimada, mueren `TORRE.muere` de los que hay en su
 * subida y los demás se quedan en su piso. Devuelve si cayó. */
export function danarTorre(batalla: Batalla, t: Torre, d: number): boolean {
  if (t.estado === 'rota' || (t.vida -= d) > 0) return false;
  if (t.estado === 'arrimada') {
    const c = subidaDeTorre(batalla.pisos!.obra.asedio[t.sitio!]!), suelo = pisaEn(batalla.pisos!.suelo.noSePisa);
    apoyar(batalla, t);
    let n = 0;
    for (const b of batalla.bloques) {
      if (!b.hombres) continue;
      const muertos: number[] = [];
      // los de su subida (y los de su borde, que pisaban en ella), cada `1 / muere`, muertos; los demás, al piso que pisan
      b.hombres.forEach((h, i) => {
        if (h.piso !== 3 || aCaja(c, h) > 1) return;
        if (aCaja(c, h) <= 0 && n++ % Math.round(1 / TORRE.muere) === 0) muertos.push(i);
        else h.piso = suelo(h) ? 1 : 2;
      });
      if (muertos.length) {
        quitarHombres(b, muertos);
        b.soldados -= muertos.length;
      }
      if (b.piso === 3 && aCaja(c, b) <= 1) [b.piso, b.ruta] = [suelo(b) ? 1 : 2, undefined];
    }
  }
  Object.assign(t, { estado: 'rota', lleva: undefined, cogiendo: undefined, golpea: undefined, vida: 0 });
  rehacer(batalla);
  return true;
}

/** Un paso de las torres: se coge la de quien llega a ella; la empujada va delante de su escuadra (y se queda parada si huye o cae), por el
 * carril de su sitio hasta arrimarse (el ariete, que no se arrima, golpea la puerta cerrada del otro bando que toca); y los de a pie del otro
 * bando pegados a ella le pegan. */
export function torrear(batalla: Batalla, dt: number): void {
  let cambio = false;
  for (const t of batalla.torres ?? []) {
    if (t.estado === 'rota') continue;
    const c = t.cogiendo ? bloque(batalla, t.cogiendo) : undefined;
    if (t.cogiendo && (!c || !activo(c) || t.estado !== 'parada')) t.cogiendo = undefined;
    else if (c && Math.hypot(c.x - t.x, c.y - t.y) <= delante(c, t) + 3) [t.estado, t.lleva, t.cogiendo, c.orden] = ['empujada', c.id, undefined, sinCorrer(c.orden)];
    const b = t.estado === 'empujada' && t.lleva ? bloque(batalla, t.lleva) : undefined;
    if (t.estado === 'empujada' && (!b || !activo(b))) Object.assign(t, { estado: 'parada', lleva: undefined, sitio: undefined, carril: false });
    else if (b) {
      // shortcut: la torre no es un sólido y va donde va su escuadra (no choca ni la paran casas o muros); hacerla sólido si se ve atravesar
      [t.x, t.y, t.rumbo] = [b.x + Math.cos(b.rumbo) * delante(b, t), b.y + Math.sin(b.rumbo) * delante(b, t), b.rumbo];
      const s = t.sitio === undefined ? undefined : batalla.pisos!.obra.asedio[t.sitio];
      // al pie del carril, recta por él hasta que la torre toque el muro
      if (s && !t.carril && Math.hypot(b.x - pieDeCarril(s).x, b.y - pieDeCarril(s).y) <= 4) {
        const a = arrimoDe(s), g = Math.atan2(-s.ny, -s.nx);
        Object.assign(b, { orden: { mover: { x: a.x - Math.cos(g) * delante(b, t), y: a.y - Math.sin(g) * delante(b, t) }, rumbo: g }, ruta: undefined });
        t.carril = true;
      } else if (s && t.carril && Math.hypot(t.x - arrimoDe(s).x, t.y - arrimoDe(s).y) <= 1.5) {
        Object.assign(t, { ...arrimoDe(s), rumbo: Math.atan2(-s.ny, -s.nx), estado: 'arrimada', lleva: undefined, carril: false });
        apoyar(batalla, t, subidaDeTorre(s), CLASE.puente);
        cambio = true;
      }
    }
    // el ariete: con la punta contra la hoja de una puerta cerrada del otro bando, la golpea; `ARIETE.hombres` empujando la rompen en `ARIETE.rompe` s
    if (t.ariete) {
      const punta = { x: t.x + (Math.cos(t.rumbo) * ARIETE.largo) / 2, y: t.y + (Math.sin(t.rumbo) * ARIETE.largo) / 2 };
      const p = b ? batalla.puertas?.find((x) => !x.abierta && x.dueno !== b.lado && aCaja(x.hoja, punta) <= 2) : undefined;
      t.golpea = p?.id;
      if (p && (p.vida = Math.max(0, p.vida - (PUERTA.vida / ARIETE.rompe) * Math.min(1, (b!.hombres?.length ?? b!.soldados) / ARIETE.hombres) * dt)) === 0) [p.rota, p.abierta, t.golpea, cambio] = [true, true, undefined, true];
    }
    // los golpes: cada hombre de a pie del defensor (ni de tiro ni montado) a 1 m de ella
    let golpes = 0;
    const caja = { x: t.x, y: t.y, ancho: medidasDe(t).largo, fondo: medidasDe(t).ancho, giro: t.rumbo };
    for (const o of batalla.bloques) {
      if (o.lado === 'atacante' || !activo(o) || !o.hombres || esDeTiro(o.tropa) || o.tropa.velocidad >= VELOCIDAD_CABALLERIA || o.sinFuerza) continue;
      if (Math.hypot(o.x - t.x, o.y - t.y) > TORRE.lado + 40) continue;
      for (const h of o.hombres) if ((h.piso ?? 1) & 1 && cerca(caja, h, 1)) golpes++;
    }
    if (golpes) danarTorre(batalla, t, golpes * TORRE.golpe * dt);
  }
  if (cambio) rehacer(batalla);
}
