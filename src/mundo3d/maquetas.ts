// Las maquetas de plazas, pueblos, avanzadas, obras y campamentos (de mercenarios y de bandidos), alijos y batallas, a la escala del juego
// (`MUNDO3D.maqueta`, ×0,8): las piezas de la mesa de escalas 3D (muralla, casas, empalizada, torre, tiendas) y una bandera del color de su
// Facción. Todas las de un material van en una sola malla instanciada. Las plazas que solo se recuerdan van bajo la niebla (oscurecidas, como
// en `render.ts`); lo demás, encima: lo propio y lo que se ve ahora.
import * as THREE from 'three';
import type { Claro } from './arboles';
import { MUNDO3D } from './config';
import type { MundoEnVista } from './estado';
import type { NieblaDeGuerra } from './niebla';
import type { SueloPintado } from './terreno';
import { svgEmblema } from '../sigilo/emblemas';
import { haloPara } from '../sigilo/sigilo';
import { dibujadoDeAldea, dibujadoDeAlijo, dibujadoDeAvanzada, dibujadoDeBandidos, dibujadoDeCampamento, dibujadoDePlaza, dibujadoDePueblo, radioDeAlijo, radioDeAvanzada, radioDeBandidos, radioDeCampamento, radioDeCerco, radioDeObra, radioDePlaza, radioDePueblo } from './huellas';

export const COLORES = {
  muro: 0xc9b48f, adobe: 0xd2bf9a, techo: 0xa8714a, madera: 0x8a6440, lona: 0xd8cfbd, ruina: 0x7d7466, campo: 0xb59a3a, mina: 0x4a4038,
  lonaOscura: 0x4a3f36, fuego: 0xd35400, oro: 0xe0b422, filo: 0xf4ead2, batallaPropia: 0x2f6b3a, batallaAjena: 0x8a3b12,
  // las aldeas de viñas y de olivos (tanda 69): la tierra labrada, las hileras de cepas y los olivos
  tierra: 0x8b6e4e, rastrojo: 0xa89064, ascuas: 0xffb347, vid: 0x4f7a2e, olivo: 0x7d8a58,
  // las de cebada y de sésamo (motor b55e90f): la cebada pálida en surcos verdes, las matas de sésamo y su flor
  cebada: 0xcdbb74, cebadaVerde: 0x95a256, sesamo: 0x5a8a40, florSesamo: 0xeed6dc,
  // la ganadera (motor 3d05872): el suelo pisado de los corrales y su rebaño, reses pardas y ovejas
  pasto: 0x9c8656, res: 0x7a5a3e, oveja: 0xe6dfcc,
};
type Material = keyof typeof COLORES;
/** Color de la bandera de los campamentos de mercenarios y de los de bandidos (los del 2D). */
const COLOR_MERCENARIOS = '#6fa3d6', COLOR_BANDIDOS = '#c0392b', COLOR_REBELDES = '#15110e';
/** Lo que se pinta de un incidente de orden público (maqueta 14): en resistencia, su bandera a media asta, una hoguera y los campos en rastrojo; ocupado, la bandera rebelde, la entrada cortada con carros volcados, hogueras y tiendas oscuras. */
type Incidente = 'resistencia' | 'ocupacion' | undefined;
/** Lo que se pinta de una plaza con orden público roto (fase 4): con un levantamiento convocado, el corro de estandartes negros con hogueras y tiendas fuera de la muralla; tomada, banderas rebeldes,
 * carros volcados en la puerta, hogueras y casas ardiendo. */
export type EstadoPlaza = 'tomada' | 'levantamiento' | undefined;
/** A qué distancia del borde de la ciudad va el corro de estandartes del levantamiento, en unidades del adorno. */
const CORRO = 0.12;
/** Una hoguera: leña y fuego (el humo sale aparte, con el del mundo: `chimeneas` de vida.ts). */
function hoguera(p: Piezas, x: number, y: number, s: number): void {
  for (let k = 0; k < 4; k++) p.caja('madera', x, y, 0.09 * s, 0.018 * s, 0.018 * s, k * 0.8, 0.005 * s);
  p.caja('fuego', x, y, 0.05 * s, 0.05 * s, 0.05 * s, 0.4, 0.01 * s);
  p.caja('ascuas', x, y, 0.025 * s, 0.025 * s, 0.035 * s, 0.9, 0.05 * s);
}

/** El emblema de una Facción y su color. */
export interface Emblema { id: string; color: string }
/** El alto de la tela de la enseña de una plaza, en unidades de su maqueta. */
const TELA = 0.48;

/** El paño de la enseña de una Facción: su color, dos franjas y su emblema, que se pinta al cargar. */
function panoDe(color: string, emblema: Emblema): THREE.CanvasTexture {
  const lienzo = Object.assign(document.createElement('canvas'), { width: 256, height: 160 }), g = lienzo.getContext('2d')!;
  const textura = Object.assign(new THREE.CanvasTexture(lienzo), { colorSpace: THREE.SRGBColorSpace });
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = '#efe0b8';
  for (const y of [6, 146]) g.fillRect(0, y, 256, 8);
  const img = new Image();
  img.onload = () => { g.drawImage(img, 68, 20, 120, 120); textura.needsUpdate = true; };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100">${svgEmblema(emblema.id, emblema.color, haloPara(emblema.color))}</svg>`)}`;
  return textura;
}

/** Una pieza: caja (o tienda) en (x, y) de `ancho` × `fondo` × `alto` u, girada `giro` rad, inclinada `inclina` rad de lado y subida `base` u
 * sobre el suelo. */
interface Pieza { x: number; y: number; ancho: number; fondo: number; alto: number; giro: number; base: number; inclina?: number }

/** Un número fijo entre 0 y 1 por (a, b, c). */
function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const GEO = (() => {
  const caja = new THREE.BoxGeometry(1, 1, 1);
  caja.translate(0, 0.5, 0);
  const tienda = new THREE.ConeGeometry(0.5, 1, 4);
  tienda.translate(0, 0.5, 0);
  // la bandera, con el asta en x = 0: ondea hacia +x
  const bandera = new THREE.BoxGeometry(1, 1, 1);
  bandera.translate(0.5, -0.5, 0);
  // la tela de una enseña: cuatro pliegues, con el asta en x = 0
  const ensena = new THREE.PlaneGeometry(1, 1, 4, 1), v = ensena.attributes.position!;
  for (let k = 0; k < v.count; k++) v.setZ(k, [0, 1, 0.1, 1.1, 0.4][k % 5]!);
  ensena.translate(0.5, -0.5, 0);
  return { caja, tienda, bandera, ensena };
})();

/** Las piezas de una escena de maquetas, por material, y las banderas por color (con el emblema de su Facción, por `color|emblema|color del emblema`). */
class Piezas {
  readonly por = new Map<string, Pieza[]>();
  readonly banderas = new Map<string, Pieza[]>();
  add(mat: Material, p: Pieza): void {
    let l = this.por.get(mat);
    if (!l) this.por.set(mat, (l = []));
    l.push(p);
  }
  /** Lo que dibuje `dibujar`, agrandado `k` veces desde (x, y), en las tres medidas: así cada maqueta llega al borde real de lo que es (Víctor, 2026-12-07). */
  aEscala(x: number, y: number, k: number, dibujar: () => void): void {
    const antes = new Map([...this.por].map(([m, l]) => [m, l.length])), banderas = new Map([...this.banderas].map(([c, l]) => [c, l.length]));
    dibujar();
    if (k === 1) return;
    const agrandar = (l: Pieza[], desde: number): void => {
      for (let i = desde; i < l.length; i++) {
        const q = l[i]!;
        Object.assign(q, { x: x + (q.x - x) * k, y: y + (q.y - y) * k, ancho: q.ancho * k, fondo: q.fondo * k, alto: q.alto * k, base: q.base * k });
      }
    };
    for (const [m, l] of this.por) agrandar(l, antes.get(m) ?? 0);
    for (const [c, l] of this.banderas) agrandar(l, banderas.get(c) ?? 0);
  }
  caja(mat: Material, x: number, y: number, ancho: number, fondo: number, alto: number, giro = 0, base = 0): void {
    this.add(mat, { x, y, ancho, fondo, alto, giro, base });
  }
  /** Un anillo de tramos rectos (muralla o empalizada) de radio `r`, con un hueco (la puerta) en el tramo `hueco`. */
  anillo(cx: number, cy: number, r: number, alto: number, grueso: number, mat: Material, hueco = 7): void {
    const seg = Math.max(14, Math.round((2 * Math.PI * r) / 0.25));
    for (let k = 0; k < seg; k++) {
      if (k === hueco) continue;
      const a0 = (k / seg) * 2 * Math.PI, a1 = ((k + 1) / seg) * 2 * Math.PI;
      const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
      this.caja(mat, (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) + 0.02, grueso, alto, Math.atan2(y1 - y0, x1 - x0));
    }
  }
  /** Un asta de `alto` u con su bandera de `color` arriba, de `tela` u de alto; con `emblema`, la enseña de una Facción. */
  bandera(x: number, y: number, alto: number, color: string, base = 0, tela = 0.1 * MUNDO3D.maqueta, emblema?: Emblema): Pieza {
    const M = MUNDO3D.maqueta;
    this.caja('madera', x, y, 0.02 * M, 0.02 * M, alto, 0, base);
    const clave = emblema ? `${color}|${emblema.id}|${emblema.color}` : color;
    let l = this.banderas.get(clave);
    if (!l) this.banderas.set(clave, (l = []));
    const pieza: Pieza = { x, y, ancho: 1.6 * tela, fondo: emblema ? 0.2 * tela : 0.012 * M, alto: tela, giro: 0, base: base + alto };
    l.push(pieza);
    return pieza;
  }
}

/** Una torre cuadrada de `lado` y `alto` u con su almena (un remate algo más ancho arriba). */
function torre(p: Piezas, mat: Material, x: number, y: number, lado: number, alto: number, giro = 0): void {
  p.caja(mat, x, y, lado, lado, alto, giro);
  p.caja(mat, x, y, lado * 1.25, lado * 1.25, lado * 0.3, giro, alto);
}

/** Torres repartidas por un anillo de radio `r` (sin la de la puerta, en el tramo 7 de `anillo`). */
function torresEnAnillo(p: Piezas, mat: Material, x: number, y: number, r: number, n: number, lado: number, alto: number): void {
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * 2 * Math.PI;
    torre(p, mat, x + r * Math.cos(a), y + r * Math.sin(a), lado, alto, a);
  }
}

/** Un número fijo entre 0 y 1 por (a, b, c), mejor mezclado que `hash` (con índices seguidos, `hash` daba espirales: Víctor, 2026-11-07). */
function azar(a: number, b: number, c: number): number {
  let h = (a | 0) ^ Math.imul(b | 0, 0x9e3779b1) ^ Math.imul(c | 0, 0x85ebca77);
  for (let k = 0; k < 2; k++) {
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  }
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Un círculo que las casas dejan libre (un granero, un corral, el templo). */
interface Hueco { x: number; y: number; r: number }

/**
 * Las casas de una plaza (0.173.0, Víctor 2026-11-07: «es un espiral sin sentido, dale más forma de plaza y que no se monten»): en manzanas de
 * una cuadrícula girada `giro`, cada casa en su solar (así nunca se montan), con dos calles que se cruzan en el centro y la plaza libre en medio
 * (el cuadrado de medio lado `desde`). Se llenan antes los solares cerca de la plaza, con algo de azar, hasta `n` o hasta el borde `hasta`.
 */
function casas(p: Piezas, x: number, y: number, n: number, desde: number, hasta: number, tam: number, sem: number, techo: number, giro = 0, huecos: Hueco[] = []): void {
  // compactas (0.175.0, Víctor 2026-11-07: «más compactas y más grandes»): solares justos, casas que casi los llenan y calles estrechas; el
  // solar solo crece un poco si hay pocas casas para tanto sitio
  const area = Math.PI * hasta * hasta - 4 * desde * desde;
  const L = Math.max(0.25 * tam, Math.min(0.29 * tam, Math.sqrt(Math.max(0, area) * 0.8 / Math.max(1, n)))), calle = 0.06 * tam, cg = Math.cos(giro), sg = Math.sin(giro);
  const solares: { u: number; v: number; orden: number; i: number; j: number }[] = [];
  const max = Math.ceil(hasta / L) + 1;
  for (let i = -max; i < max; i++) for (let j = -max; j < max; j++) {
    // los solares a los lados de las dos calles del centro
    const u = Math.sign(i + 0.5) * (calle + (Math.abs(i + 0.5) - 0.5) * L + L / 2), v = Math.sign(j + 0.5) * (calle + (Math.abs(j + 0.5) - 0.5) * L + L / 2);
    const d = Math.hypot(u, v);
    if (d + L * 0.45 > hasta) continue;
    if (Math.abs(u) - L / 2 < desde && Math.abs(v) - L / 2 < desde) continue;
    const wx = x + u * cg - v * sg, wy = y + u * sg + v * cg;
    if (huecos.some((h) => Math.hypot(wx - h.x, wy - h.y) < h.r + L * 0.5)) continue;
    solares.push({ u, v, i, j, orden: d / L + 1.6 * azar(sem, i * 131 + j, 7) });
  }
  solares.sort((a, b) => a.orden - b.orden);
  for (const s of solares.slice(0, n)) {
    const k = s.i * 131 + s.j;
    const ancho = (0.16 + 0.06 * azar(sem, k, 3)) * tam, fondo = (0.15 + 0.05 * azar(sem, k, 4)) * tam;
    const holgura = Math.max(0, L - Math.max(ancho, fondo)) * 0.6;
    const u = s.u + (azar(sem, k, 8) - 0.5) * holgura, v = s.v + (azar(sem, k, 9) - 0.5) * holgura;
    p.caja(azar(sem, k, 6) < techo ? 'techo' : 'adobe', x + u * cg - v * sg, y + u * sg + v * cg, ancho, fondo, (0.07 + 0.06 * azar(sem, k, 5)) * tam, giro + (azar(sem, k, 10) - 0.5) * 0.12);
  }
}

/**
 * La ciudad del juego, distinta en cada nivel y más elaborada cuanto más alto (Víctor, 2026-11-01). Los niveles 1 y 2 no tienen muralla:
 *  1. un caserío: la casa del jefe y un puñado de chozas;
 *  2. un poblado: casa grande con su patio, granero y más casas;
 *  3. ciudad amurallada: muralla de piedra con puerta, palacio y templo;
 *  4. muralla con torres, palacio de dos plantas y templo con columnas;
 *  5. doble muralla con torres, ciudadela interior y zigurat escalonado.
 * `muralla` (lo que la VISTA dice de fuera, `tiene_muralla`; 0.179.0): sin ella, la de piedra no se dibuja aunque el nivel la tuviera; con ella
 * en el nivel 1 o 2, una empalizada al borde. Sin saberlo (la plaza recordada), lo del nivel. Devuelve su bandera.
 */
function ciudad(p: Piezas, x: number, y: number, rc: number, nivel: number, color: string, sem: number, muralla?: boolean, estado?: EstadoPlaza, emblema?: Emblema): Pieza {
  // más altas sin ocupar más suelo (0.175.0, Víctor 2026-11-07): todo sube `MUNDO3D.altoPlaza` (la tela de la bandera, no)
  const antes = new Map([...p.por].map(([mat, l]) => [mat, l.length])), banderas = new Map([...p.banderas].map(([c, l]) => [c, l.length]));
  const tomada = estado === 'tomada';
  const bandera = ciudadPlana(p, x, y, rc, nivel, tomada ? COLOR_REBELDES : color, sem, muralla, tomada ? undefined : emblema);
  const H = MUNDO3D.altoPlaza;
  for (const [mat, l] of p.por) for (let k = antes.get(mat) ?? 0; k < l.length; k++) { l[k]!.alto *= H; l[k]!.base *= H; }
  for (const [c, l] of p.banderas) for (let k = banderas.get(c) ?? 0; k < l.length; k++) l[k]!.base *= H;
  // el adorno va después de subir la ciudad, para que no se estire con ella
  if (estado) adornoDePlaza(p, x, y, rc, nivel, sem, muralla, estado);
  return bandera;
}

/** Dónde arde algo en el adorno de una plaza con estado, como desplazamientos desde su centro y antes de agrandarla hasta su borde real: las hogueras y las casas ardiendo; `C` es la unidad de la
 * ciudad (la de sus casas), `M` la del adorno (algo mayor, para que se lea de lejos) y `borde` lo que mide la ciudad dibujada. */
function fuegosDelAdorno(rc: number, nivel: number, sem: number, muralla: boolean | undefined, estado: NonNullable<EstadoPlaza>) {
  const n = Math.max(1, Math.min(5, Math.round(nivel))), C = MUNDO3D.maqueta * Math.max(1, rc / 2), M = C * 1.5;
  const borde = n >= 3 && muralla !== false ? rc * MUNDO3D.maqueta : dibujadoDePlaza(rc, n);
  const hogueras: [number, number][] = [], casas: [number, number][] = [];
  // la puerta (tramo 7½ del anillo) o, sin muralla, el mismo sitio del borde
  const seg = Math.max(14, Math.round((2 * Math.PI * borde) / 0.25)), puerta = (7.5 / seg) * 2 * Math.PI;
  if (estado === 'levantamiento') {
    const R = borde + CORRO * M;
    for (let k = 0; k < 8; k += 2) { const a = (k / 8) * 2 * Math.PI + 0.2 + 0.12; hogueras.push([(R + 0.03 * M) * Math.cos(a), (R + 0.03 * M) * Math.sin(a)]); }
  } else {
    hogueras.push([(borde - 0.15 * M) * Math.cos(puerta), (borde - 0.15 * M) * Math.sin(puerta)], [-0.12 * M, 0.14 * M], [0.14 * M, 0.13 * M]);
    for (let k = 0; k < 3; k++) {
      const ang = azar(sem, k, 31) * 2 * Math.PI, rr = (0.35 + 0.55 * azar(sem, k, 37)) * Math.max(0.15 * M, borde - 0.05 * M);
      casas.push([rr * Math.cos(ang), rr * Math.sin(ang)]);
    }
  }
  return { n, C, M, borde, puerta, hogueras, casas };
}

/** El adorno de una plaza con levantamiento convocado o tomada (maqueta 37 y 38; el humo sale aparte, de `fuegosDePlaza`). */
function adornoDePlaza(p: Piezas, x: number, y: number, rc: number, nivel: number, sem: number, muralla: boolean | undefined, estado: NonNullable<EstadoPlaza>): void {
  const { C, M, borde, puerta, hogueras, casas } = fuegosDelAdorno(rc, nivel, sem, muralla, estado);
  for (const [dx, dy] of hogueras) hoguera(p, x + dx, y + dy, M);
  if (estado === 'levantamiento') {
    // estandartes negros en corro pegado a la ciudad, por fuera, y junto a cada hoguera dos tiendas oscuras
    const R = borde + CORRO * M;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + 0.2;
      p.bandera(x + R * Math.cos(a), y + R * Math.sin(a), 0.4 * M, COLOR_REBELDES);
      if (k % 2 === 0) for (let j = 0; j < 2; j++) p.add('lonaOscura', { x: x + (R + 0.17 * M) * Math.cos(a - 0.1 + j * 0.22), y: y + (R + 0.17 * M) * Math.sin(a - 0.1 + j * 0.22), ancho: 0.2 * M, fondo: 0.2 * M, alto: 0.16 * M, giro: a + j, base: 0 });
    }
    return;
  }
  // la entrada cortada con carros volcados, un poco por fuera: a escala de carro (menores que una casa), no del adorno
  const bx = x + (borde + 0.1 * C) * Math.cos(puerta), by = y + (borde + 0.1 * C) * Math.sin(puerta);
  for (let k = -2; k <= 2; k++) p.add('madera', { x: bx + k * 0.12 * C * -Math.sin(puerta), y: by + k * 0.12 * C * Math.cos(puerta), ancho: 0.15 * C, fondo: 0.08 * C, alto: 0.08 * C, giro: puerta + k * 0.45, base: 0.01 * C, inclina: 0.45 * k || 0.35 });
  // casas ardiendo: la casa quemada, del tamaño de una casa, con una llama alta y estrecha (no un dado) y sus ascuas
  for (const [dx, dy] of casas) {
    p.caja('ruina', x + dx, y + dy, 0.24 * C, 0.22 * C, 0.1 * C, dx);
    p.caja('fuego', x + dx, y + dy, 0.06 * C, 0.06 * C, 0.13 * C, 0.4 + dx, 0.1 * C);
    p.caja('ascuas', x + dx, y + dy, 0.03 * C, 0.03 * C, 0.07 * C, 0.9 + dx, 0.2 * C);
  }
}

/** Los sitios del mundo de donde sale humo en una plaza con estado: sus hogueras y sus casas ardiendo, ya agrandados hasta su borde real (`chimeneas`, vida.ts). */
export function fuegosDePlaza(pos: { x: number; y: number }, rc: number, nivel: number, muralla: boolean | undefined, estado: NonNullable<EstadoPlaza>): { x: number; y: number }[] {
  const { n, hogueras, casas } = fuegosDelAdorno(rc, nivel, semilla(pos.x, pos.y), muralla, estado), k = radioDePlaza(n, muralla) / dibujadoDePlaza(rc, n);
  return [...hogueras, ...casas].map(([dx, dy]) => ({ x: pos.x + dx * k, y: pos.y + dy * k }));
}

function ciudadPlana(p: Piezas, x: number, y: number, rc: number, nivel: number, color: string, sem: number, muralla?: boolean, emblema?: Emblema): Pieza {
  // en una plaza grande todo lo de dentro (casas, palacio, templos, muralla) crece con ella: más grande, no más casas sin fin
  const r = rc * MUNDO3D.maqueta, M = MUNDO3D.maqueta * Math.max(1, rc / 2), n = Math.max(1, Math.min(5, Math.round(nivel)));
  // compacta: las casas llenan, de la plaza hacia fuera, hasta lo que ocupa la ciudad (`radioDePlaza`: el caserío y el poblado, menos que la
  // muralla de las amuralladas)
  const cuantas = 400;
  const tela = emblema && TELA * M;
  const borde = Math.max(0.3 * M, dibujadoDePlaza(rc, n) - 0.05 * M);
  // la cuadrícula de la plaza, girada por plaza; lo del centro, girado con ella
  const giro = azar(sem, 0, 11) * Math.PI / 2, cg = Math.cos(giro), sg = Math.sin(giro);
  const en = (u: number, v: number): [number, number] => [x + u * M * cg - v * M * sg, y + u * M * sg + v * M * cg];
  // caserío o poblado con muralla: una empalizada al borde de lo que ocupa
  if (n <= 2 && muralla) p.anillo(x, y, dibujadoDePlaza(rc, n), 0.07 * M, 0.025 * M, 'madera');
  if (n === 1) {
    // la plaza con la casa del jefe a un lado, el pozo en medio y el corral fuera de las calles; chozas alrededor
    const [jx, jy] = en(0, -0.2), [px, py] = en(0.05, 0.05), [cx, cy] = en(-0.55, -0.55);
    p.caja('techo', jx, jy, 0.2 * M, 0.14 * M, 0.11 * M, giro);
    p.caja('muro', px, py, 0.05 * M, 0.05 * M, 0.035 * M, giro);
    p.anillo(cx, cy, 0.12 * M, 0.04 * M, 0.015 * M, 'madera', -1);
    casas(p, x, y, cuantas, 0.3 * M, borde, M * 0.85, sem, 0.15, giro, [{ x: cx, y: cy, r: 0.13 * M }]);
    const [bx, by] = en(0.1, -0.14);
    return p.bandera(bx, by, 0.4 * M, color, 0, tela, emblema);
  }
  if (n === 2) {
    // la plaza: la casa grande con su patio (cuatro alas bajas) a un lado, el granero y el pozo enfrente, y las casas en manzanas alrededor
    const [hx, hy] = en(0, -0.32), [gx, gy] = en(-0.3, 0.3), [px, py] = en(0.08, 0.08);
    p.caja('adobe', hx, hy, 0.3 * M, 0.2 * M, 0.16 * M, giro);
    p.caja('techo', hx, hy, 0.32 * M, 0.22 * M, 0.03 * M, giro, 0.16 * M);
    for (const dv of [-0.13, 0.13]) { const [ax, ay] = en(dv * 1.6, -0.32); p.caja('adobe', ax, ay, 0.06 * M, 0.22 * M, 0.07 * M, giro); }
    p.caja('madera', gx, gy, 0.12 * M, 0.12 * M, 0.14 * M, giro);
    p.caja('techo', gx, gy, 0.14 * M, 0.14 * M, 0.025 * M, giro, 0.14 * M);
    p.caja('muro', px, py, 0.05 * M, 0.05 * M, 0.035 * M, giro);
    casas(p, x, y, cuantas, 0.48 * M, borde, M, sem, 0.3, giro);
    const [bx, by] = en(0.14, -0.2);
    return p.bandera(bx, by, 0.5 * M, color, 0, tela, emblema);
  }
  // desde el 3, amurallada: cuanto más nivel, muralla más alta y gruesa
  // (sin muralla de verdad, `muralla === false`, no se dibuja y las casas llegan hasta el borde)
  const alto = [0.14, 0.18, 0.22][n - 3]! * M, grueso = [0.05, 0.065, 0.08][n - 3]! * M, amurallada = muralla !== false;
  if (amurallada) {
    p.anillo(x, y, r, alto, grueso, 'muro');
    // la puerta: dos torres a los lados del hueco (tramo 7), el dintel de madera de una a otra y, para que se distinga del muro (Víctor,
    // 2026-11-08), una bandera de la Facción en cada torre
    const seg = Math.max(14, Math.round((2 * Math.PI * r) / 0.25));
    const lados = [7, 8].map((k) => { const a = (k / seg) * 2 * Math.PI; return { a, x: x + r * Math.cos(a), y: y + r * Math.sin(a) }; });
    for (const t of lados) {
      torre(p, 'muro', t.x, t.y, grueso * 2, alto * 1.35, t.a);
      p.bandera(t.x, t.y, 0.2 * M, color, alto * 1.35 + grueso * 0.6);
    }
    const [t0, t1] = lados as [typeof lados[0], typeof lados[0]];
    p.caja('madera', (t0.x + t1.x) / 2, (t0.y + t1.y) / 2, Math.hypot(t1.x - t0.x, t1.y - t0.y), grueso * 1.1, alto * 0.22, Math.atan2(t1.y - t0.y, t1.x - t0.x), alto * 0.78);
    if (n >= 4) torresEnAnillo(p, 'muro', x, y, r, Math.max(6, Math.round(r / (0.45 * M))), grueso * 1.9, alto * 1.3);
  }
  if (n === 3) {
    // palacio y templo
    p.caja('muro', x, y, 0.34 * M, 0.26 * M, 0.22 * M);
    p.caja('techo', x + 0.32 * M, y - 0.12 * M, 0.16 * M, 0.24 * M, 0.16 * M);
  } else if (n === 4) {
    // palacio de dos plantas y templo con columnas sobre su basa
    p.caja('muro', x, y, 0.4 * M, 0.3 * M, 0.18 * M);
    p.caja('muro', x, y, 0.26 * M, 0.2 * M, 0.14 * M, 0, 0.18 * M);
    p.caja('muro', x + 0.38 * M, y - 0.12 * M, 0.24 * M, 0.32 * M, 0.03 * M);
    for (const dx of [-0.08, 0.08]) for (const dy of [-0.12, -0.04, 0.04, 0.12]) p.caja('filo', x + 0.38 * M + dx * M, y - 0.12 * M + dy * M, 0.025 * M, 0.025 * M, 0.14 * M, 0, 0.03 * M);
    p.caja('techo', x + 0.38 * M, y - 0.12 * M, 0.24 * M, 0.32 * M, 0.04 * M, 0, 0.17 * M);
  } else {
    // ciudadela interior con su muro y torres, zigurat escalonado y templo
    const ri = Math.min(0.75 * M, r * 0.45);
    p.anillo(x, y, ri, alto * 0.85, grueso * 0.8, 'muro', 3);
    torresEnAnillo(p, 'muro', x, y, ri, 4, grueso * 1.7, alto * 1.15);
    for (let k = 0; k < 4; k++) p.caja('muro', x, y, (0.42 - 0.09 * k) * M, (0.42 - 0.09 * k) * M, 0.09 * M, 0, k * 0.09 * M);
    p.caja('techo', x, y, 0.1 * M, 0.1 * M, 0.08 * M, 0, 0.36 * M);
    const tx = x + (ri + 0.35 * M), ty = y + 0.2 * M;
    p.caja('muro', tx, ty, 0.26 * M, 0.34 * M, 0.03 * M);
    for (const dx of [-0.09, 0.09]) for (const dy of [-0.13, -0.045, 0.045, 0.13]) p.caja('filo', tx + dx * M, ty + dy * M, 0.025 * M, 0.025 * M, 0.15 * M, 0, 0.03 * M);
    p.caja('techo', tx, ty, 0.26 * M, 0.34 * M, 0.045 * M, 0, 0.18 * M);
  }
  // lo grande del centro (palacio y templo, o la ciudadela, redonda) queda libre; las casas, hasta el pie de la muralla
  const ri = Math.min(0.75 * M, r * 0.45);
  const huecos: Hueco[] = n === 3 ? [{ x: x + 0.32 * M, y: y - 0.12 * M, r: 0.16 * M }] : n === 4 ? [{ x: x + 0.38 * M, y: y - 0.12 * M, r: 0.22 * M }]
    : [{ x, y, r: ri + 0.04 * M }, { x: x + ri + 0.35 * M, y: y + 0.2 * M, r: 0.24 * M }];
  casas(p, x, y, cuantas, n === 5 ? 0 : 0.3 * M, r - (amurallada ? grueso : 0) - 0.05 * M, M, sem, 0.25 + 0.1 * (n - 3), 0, huecos);
  return p.bandera(x + 0.12 * M, y + 0.1 * M, (n === 5 ? 0.7 : 0.55) * M, color, n === 5 ? 0.36 * M : n === 4 ? 0.32 * M : 0.22 * M, tela, emblema);
}

/**
 * Un pueblo: empalizada y casas; la aldea agrícola con sus campos alrededor, el extractor con su bocamina. Los campos, según el cultivo
 * (tanda 69): de trigo, dorados; de vid, tierra con sus hileras de cepas; de olivo, tierra clara con olivos en tresbolillo. Y desde el motor
 * b55e90f: de cebada, pálidos con surcos verdes y una hacina; de sésamo, tierra con hileras de matas altas salpicadas de flor. La ganadera (motor
 * 3d05872), sin campos: en su lugar, corrales redondos de estacas sobre la tierra pisada, con reses y ovejas dentro.
 */
function pueblo(p: Piezas, x: number, y: number, aldea: boolean, color: string, sem: number, cultivo?: string, incidente?: Incidente): void {
  if (incidente) cultivo = 'parado';
  // más grande que la maqueta (`MUNDO3D.pueblo`, Víctor 2026-11-07)
  const M = MUNDO3D.maqueta * MUNDO3D.pueblo;
  p.anillo(x, y, 0.55 * M, 0.06 * M, 0.03 * M, 'madera');
  for (let k = 0; k < (aldea ? 8 : 5); k++) {
    const a = hash(sem, k, 1) * 2 * Math.PI, d = (0.12 + 0.33 * Math.sqrt(hash(sem, k, 2))) * M;
    p.caja(hash(sem, k, 6) < 0.5 ? 'techo' : 'adobe', x + d * Math.cos(a), y + d * Math.sin(a), (0.09 + 0.05 * hash(sem, k, 3)) * M, (0.09 + 0.05 * hash(sem, k, 4)) * M, (0.06 + 0.04 * hash(sem, k, 5)) * M, a);
  }
  if (aldea) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 2 * Math.PI + hash(sem, k, 7), d = (0.85 + 0.3 * hash(sem, k, 8)) * M;
      const cx = x + d * Math.cos(a), cy = y + d * Math.sin(a), ca = Math.cos(a), sa = Math.sin(a);
      // del marco del campo (u a lo largo, v a lo ancho) al mundo
      const en = (u: number, v: number): [number, number] => [cx + u * ca - v * sa, cy + u * sa + v * ca];
      if (cultivo === 'vid') {
        p.caja('tierra', cx, cy, 0.42 * M, 0.3 * M, 0.012 * M, a);
        for (let i = 0; i < 5; i++) { const [rx, ry] = en(0, (-0.12 + i * 0.06) * M); p.caja('vid', rx, ry, 0.38 * M, 0.022 * M, 0.035 * M, a); }
      } else if (cultivo === 'oliva') {
        p.caja('rastrojo', cx, cy, 0.42 * M, 0.3 * M, 0.012 * M, a);
        for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
          if (j === 1 && i === 3) continue;
          const [ox, oy] = en((-0.15 + i * 0.1 + (j === 1 ? 0.05 : 0)) * M, (-0.09 + j * 0.09) * M);
          p.caja('olivo', ox, oy, 0.06 * M, 0.06 * M, 0.05 * M, a + i, 0.012 * M);
        }
      } else if (cultivo === 'cebada') {
        p.caja('cebada', cx, cy, 0.42 * M, 0.3 * M, 0.018 * M, a);
        for (let i = 0; i < 4; i++) { const [rx, ry] = en(0, (-0.105 + i * 0.07) * M); p.caja('cebadaVerde', rx, ry, 0.38 * M, 0.02 * M, 0.024 * M, a); }
        const [hx, hy] = en(0.15 * M, 0.1 * M);
        p.caja('cebada', hx, hy, 0.05 * M, 0.05 * M, 0.05 * M, a + 0.7, 0.018 * M);
      } else if (cultivo === 'sesamo') {
        p.caja('tierra', cx, cy, 0.42 * M, 0.3 * M, 0.012 * M, a);
        for (let i = 0; i < 4; i++) {
          const [rx, ry] = en(0, (-0.105 + i * 0.07) * M);
          p.caja('sesamo', rx, ry, 0.38 * M, 0.026 * M, 0.05 * M, a);
          for (let k = 0; k < 3; k++) { const [fx, fy] = en((-0.12 + k * 0.12 + (i % 2) * 0.05) * M, (-0.105 + i * 0.07) * M); p.caja('florSesamo', fx, fy, 0.03 * M, 0.03 * M, 0.012 * M, a, 0.05 * M); }
        }
      } else if (cultivo === 'ganado') {
        p.caja('pasto', cx, cy, 0.38 * M, 0.38 * M, 0.01 * M, a);
        p.anillo(cx, cy, 0.2 * M, 0.04 * M, 0.012 * M, 'madera', 3);
        for (let i = 0; i < 4; i++) {
          const [rx, ry] = en((-0.1 + (i % 2) * 0.13 + 0.03 * hash(sem, k, 11 + i)) * M, (-0.06 + Math.floor(i / 2) * 0.11) * M);
          p.caja(i === 3 ? 'oveja' : 'res', rx, ry, 0.075 * M, 0.035 * M, 0.035 * M, a + 2 * hash(sem, k, 15 + i), 0.02 * M);
        }
      } else if (cultivo === 'parado') {
        // sin trabajar: rastrojo y tierra suelta
        p.caja('rastrojo', cx, cy, 0.42 * M, 0.3 * M, 0.012 * M, a);
        for (let i = 0; i < 3; i++) { const [rx, ry] = en((-0.1 + i * 0.1) * M, (0.06 * (i - 1)) * M); p.caja('tierra', rx, ry, 0.07 * M, 0.05 * M, 0.015 * M, a + i); }
      } else {
        p.caja('campo', cx, cy, 0.42 * M, 0.3 * M, 0.015 * M, a);
      }
    }
  } else {
    p.caja('mina', x + 0.2 * M, y - 0.15 * M, 0.2 * M, 0.16 * M, 0.08 * M, hash(sem, 0, 9));
    if (incidente) p.caja('ruina', x + 0.2 * M, y - 0.15 * M, 0.12 * M, 0.1 * M, 0.04 * M, 0.7, 0.08 * M);
  }
  if (incidente === 'resistencia') {
    // la bandera de su Facción, a media asta, y una hoguera en medio
    p.bandera(x - 0.1 * M, y + 0.05 * M, 0.22 * M, color);
    p.caja('madera', x - 0.1 * M, y + 0.05 * M, 0.02 * M, 0.02 * M, 0.18 * M, 0, 0.22 * M);
    hoguera(p, x + 0.05 * M, y - 0.02 * M, M);
  } else if (incidente === 'ocupacion') {
    // la bandera rebelde en lugar de la suya, la entrada cortada con carros volcados, hogueras y tiendas oscuras dentro
    p.bandera(x - 0.1 * M, y + 0.05 * M, 0.46 * M, COLOR_REBELDES);
    const a = (7.5 / Math.max(14, Math.round((2 * Math.PI * 0.55 * M) / 0.25))) * 2 * Math.PI, bx = x + 0.6 * M * Math.cos(a), by = y + 0.6 * M * Math.sin(a);
    for (let k = -1; k <= 1; k++) p.add('madera', { x: bx + k * 0.11 * M * -Math.sin(a), y: by + k * 0.11 * M * Math.cos(a), ancho: 0.16 * M, fondo: 0.09 * M, alto: 0.09 * M, giro: a + k * 0.5, base: 0.01 * M, inclina: 0.5 * k || 0.35 });
    hoguera(p, x + 0.08 * M, y - 0.05 * M, M);
    hoguera(p, bx - 0.14 * M * Math.cos(a), by - 0.14 * M * Math.sin(a), M);
    for (let k = 0; k < 2; k++) p.add('lonaOscura', { x: x + (0.25 - 0.45 * k) * M, y: y + (0.2 - 0.05 * k) * M, ancho: 0.18 * M, fondo: 0.18 * M, alto: 0.15 * M, giro: k, base: 0 });
  } else p.bandera(x - 0.1 * M, y + 0.05 * M, 0.4 * M, color);
}

/**
 * Una avanzada, distinta en cada etapa (Doc 5.17): la ATALAYA es una torre de vigía de madera con su plataforma y una cerca; el FUERTE,
 * un recinto cuadrado de piedra con torres en las esquinas y la torre del homenaje; la CIUDADELA, un recinto redondo y alto con torres,
 * su torre mayor, cuartel y almacén. En ruinas, baja y gris, sin bandera.
 */
function avanzada(p: Piezas, x: number, y: number, etapa: number, ruinas: boolean, color: string, incidente?: Incidente): void {
  // más grande que la maqueta (`MUNDO3D.avanzada`, Víctor 2026-11-07)
  const M = MUNDO3D.maqueta * MUNDO3D.avanzada, e = Math.max(1, Math.min(3, etapa)), b = ruinas ? 0.4 : 1;
  const mat = (m: Material): Material => (ruinas ? 'ruina' : m);
  let cima: number;
  if (e === 1) {
    // cuatro postes, la plataforma, su tejadillo y una cerca baja
    const alto = 0.5 * M * b;
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) p.caja(mat('madera'), x + dx * 0.06 * M, y + dy * 0.06 * M, 0.025 * M, 0.025 * M, alto);
    p.caja(mat('madera'), x, y, 0.18 * M, 0.18 * M, 0.025 * M, 0, alto);
    if (!ruinas) p.caja('techo', x, y, 0.2 * M, 0.2 * M, 0.035 * M, 0, alto + 0.12 * M);
    p.anillo(x, y, 0.26 * M, 0.05 * M * b, 0.02 * M, mat('madera'), 3);
    p.caja(mat('adobe'), x + 0.15 * M, y + 0.1 * M, 0.08 * M, 0.07 * M, 0.06 * M);
    cima = alto + 0.15 * M;
  } else if (e === 2) {
    // recinto cuadrado de piedra, torres en las esquinas y la torre del homenaje
    const l = 0.32 * M, alto = 0.12 * M * b, g = 0.035 * M;
    for (const [dx, dy, gi] of [[0, -1, 0], [0, 1, 0], [-1, 0, Math.PI / 2], [1, 0, Math.PI / 2]] as const) {
      if (dy === 1) {
        // la puerta, en el lado norte
        p.caja(mat('muro'), x - l * 0.6, y + l, l * 0.8, g, alto, gi);
        p.caja(mat('muro'), x + l * 0.6, y + l, l * 0.8, g, alto, gi);
      } else p.caja(mat('muro'), x + dx * l, y + dy * l, 2 * l, g, alto, gi);
    }
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) torre(p, mat('muro'), x + dx * l, y + dy * l, 0.08 * M, alto * 1.5);
    const homenaje = 0.45 * M * b;
    torre(p, mat('muro'), x, y - 0.06 * M, 0.15 * M, homenaje);
    p.caja(mat('techo'), x + 0.14 * M, y + 0.12 * M, 0.12 * M, 0.08 * M, 0.06 * M);
    cima = homenaje + 0.05 * M;
  } else {
    // recinto redondo y alto con torres, torre mayor, cuartel y almacén
    const r = 0.45 * M, alto = 0.16 * M * b, g = 0.045 * M;
    p.anillo(x, y, r, alto, g, mat('muro'), 3);
    torresEnAnillo(p, mat('muro'), x, y, r, 6, 0.09 * M, alto * 1.4);
    const mayor = 0.62 * M * b;
    torre(p, mat('muro'), x, y, 0.18 * M, mayor);
    p.caja(mat('muro'), x, y, 0.28 * M, 0.28 * M, 0.1 * M * b);
    p.caja(mat('techo'), x - 0.24 * M, y + 0.06 * M, 0.1 * M, 0.22 * M, 0.07 * M, 0.3);
    p.caja(mat('madera'), x + 0.22 * M, y - 0.12 * M, 0.12 * M, 0.12 * M, 0.08 * M, -0.4);
    cima = mayor + 0.055 * M;
  }
  if (incidente === 'ocupacion') {
    p.bandera(x, y, 0.14 * M, COLOR_REBELDES, cima);
    hoguera(p, x + 0.12 * M, y - 0.1 * M, M);
    p.add('lonaOscura', { x: x - 0.16 * M, y: y - 0.14 * M, ancho: 0.15 * M, fondo: 0.15 * M, alto: 0.13 * M, giro: 0.3, base: 0 });
  } else if (!ruinas) p.bandera(x, y, 0.14 * M, color, cima);
}

/** Una obra: andamio de cuatro postes y el montón de material; ya arrancada, con los muros a media altura. */
function obra(p: Piezas, x: number, y: number, arrancada: boolean, color: string): void {
  const M = MUNDO3D.maqueta;
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) p.caja('madera', x + dx * 0.15 * M, y + dy * 0.15 * M, 0.02 * M, 0.02 * M, 0.35 * M);
  p.caja('adobe', x + 0.05 * M, y + 0.28 * M, 0.22 * M, 0.18 * M, 0.06 * M);
  if (arrancada) p.caja('adobe', x, y, 0.26 * M, 0.26 * M, 0.12 * M);
  p.bandera(x - 0.15 * M, y - 0.15 * M, 0.15 * M, color, 0.35 * M - 0.15 * M);
}

/**
 * La obra de un pueblo o de una aldea (0.251.1, Víctor: «crearía una maqueta nueva para ellas»): ocupa ya el borde de lo que será, `r`. El
 * replanteo con estacas y cordel donde irá la empalizada, los cimientos de las casas marcados en tierra, el andamio y el material en medio; la
 * aldea, además, sus campos con las cuatro estacas de cada linde. Ya arrancada: media empalizada levantada, las casas a media altura y los
 * campos arados. Las medidas, las de `pueblo()` llevadas a `r` (la empalizada del pueblo a 0,55 de 0,58; el campo de la aldea hasta 1,4).
 */
function obraDePueblo(p: Piezas, x: number, y: number, r: number, aldea: boolean, arrancada: boolean, color: string, sem: number): void {
  const s = r / (aldea ? dibujadoDeAldea() : dibujadoDePueblo()) * MUNDO3D.maqueta * MUNDO3D.pueblo;
  const re = 0.55 * s;
  // el cordel del replanteo y sus estacas
  p.anillo(x, y, re, 0.008 * s, 0.01 * s, 'lona');
  const n = Math.round((2 * Math.PI * re) / (0.12 * s));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI;
    p.caja('madera', x + re * Math.cos(a), y + re * Math.sin(a), 0.022 * s, 0.022 * s, 0.1 * s, a);
  }
  // arrancada: la empalizada, levantada en algo más de la mitad
  if (arrancada) {
    const tramos = Math.round(n * 0.6), a0 = hash(sem, 0, 9) * 2 * Math.PI;
    for (let k = 0; k < tramos; k++) {
      const a = a0 + (k / n) * 2 * Math.PI, b = a0 + ((k + 1) / n) * 2 * Math.PI;
      const x0 = x + re * Math.cos(a), y0 = y + re * Math.sin(a), x1 = x + re * Math.cos(b), y1 = y + re * Math.sin(b);
      p.caja('madera', (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) + 0.01 * s, 0.03 * s, 0.06 * s, Math.atan2(y1 - y0, x1 - x0));
    }
  }
  // las casas: los cimientos en tierra; arrancada, los muros a media altura
  for (let k = 0; k < (aldea ? 6 : 5); k++) {
    const a = hash(sem, k, 1) * 2 * Math.PI, d = (0.22 + 0.24 * Math.sqrt(hash(sem, k, 2))) * s;
    const ancho = (0.09 + 0.05 * hash(sem, k, 3)) * s, fondo = (0.09 + 0.05 * hash(sem, k, 4)) * s;
    p.caja(arrancada ? 'adobe' : 'tierra', x + d * Math.cos(a), y + d * Math.sin(a), ancho, fondo, (arrancada ? 0.035 : 0.01) * s, a);
  }
  // en medio, el andamio, la madera apilada, el adobe y la bandera de la madre
  for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) p.caja('madera', x + dx * 0.07 * s, y + dy * 0.07 * s, 0.02 * s, 0.02 * s, 0.24 * s);
  p.caja('madera', x + 0.05 * s, y + 0.17 * s, 0.16 * s, 0.07 * s, 0.05 * s, 0.3);
  p.caja('adobe', x - 0.15 * s, y + 0.06 * s, 0.1 * s, 0.1 * s, 0.05 * s, -0.4);
  if (arrancada) p.caja('adobe', x, y, 0.12 * s, 0.12 * s, 0.08 * s);
  p.bandera(x - 0.07 * s, y - 0.07 * s, 0.16 * s, color, 0.24 * s - 0.16 * s);
  if (!aldea) return;
  // los campos de la aldea: cuatro estacas en las esquinas; arrancada, la tierra ya arada
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 2 * Math.PI + hash(sem, k, 7), d = (0.85 + 0.3 * hash(sem, k, 8)) * s;
    const cx = x + d * Math.cos(a), cy = y + d * Math.sin(a), ca = Math.cos(a), sa = Math.sin(a);
    if (arrancada) p.caja('tierra', cx, cy, 0.42 * s, 0.3 * s, 0.012 * s, a);
    for (const [u, v] of [[-0.21, -0.15], [0.21, -0.15], [0.21, 0.15], [-0.21, 0.15]] as const) p.caja('madera', cx + u * s * ca - v * s * sa, cy + u * s * sa + v * s * ca, 0.02 * s, 0.02 * s, 0.08 * s, a);
  }
}

/** Un campamento de mercenarios, o el de un cerco (`color` y `emblema` de su Facción): empalizada, tiendas en corro y el asta en medio, que devuelve. */
function campamento(p: Piezas, x: number, y: number, sem: number, color = COLOR_MERCENARIOS, emblema?: Emblema): Pieza {
  const M = MUNDO3D.maqueta * MUNDO3D.campamento;
  p.anillo(x, y, 0.6 * M, 0.07 * M, 0.03 * M, 'madera');
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * 2 * Math.PI + hash(sem, k, 1) * 0.4, d = (0.25 + 0.2 * hash(sem, k, 2)) * M;
    p.add('lona', { x: x + d * Math.cos(a), y: y + d * Math.sin(a), ancho: 0.18 * M, fondo: 0.18 * M, alto: 0.14 * M, giro: a, base: 0 });
  }
  return p.bandera(x, y, 0.5 * M, color, 0, emblema && 0.7 * TELA * MUNDO3D.maqueta, emblema);
}

/** Un campamento de bandidos: tiendas oscuras en corro (más cuanto más nivel), la hoguera y su bandera roja (negra si es de descontento). */
function bandidos(p: Piezas, x: number, y: number, nivel: number, sem: number, rebelde = false): void {
  const M = MUNDO3D.maqueta * MUNDO3D.campamento, n = 2 + 2 * Math.max(1, Math.min(3, nivel));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI + hash(sem, k, 1) * 0.5, d = (0.3 + 0.12 * hash(sem, k, 2)) * M;
    p.add('lonaOscura', { x: x + d * Math.cos(a), y: y + d * Math.sin(a), ancho: 0.16 * M, fondo: 0.16 * M, alto: 0.12 * M, giro: a, base: 0 });
  }
  p.caja('fuego', x, y, 0.07 * M, 0.07 * M, 0.04 * M, 0.4);
  p.bandera(x + 0.1 * M, y - 0.12 * M, 0.42 * M, rebelde ? COLOR_REBELDES : COLOR_BANDIDOS);
}

/** Un alijo: fardos y un cofre con el oro encima. */
function alijo(p: Piezas, x: number, y: number): void {
  const M = MUNDO3D.maqueta * MUNDO3D.alijo;
  p.caja('adobe', x - 0.06 * M, y, 0.1 * M, 0.08 * M, 0.06 * M, 0.3);
  p.caja('madera', x + 0.05 * M, y + 0.03 * M, 0.09 * M, 0.07 * M, 0.07 * M, -0.2);
  p.caja('oro', x + 0.05 * M, y + 0.03 * M, 0.06 * M, 0.05 * M, 0.025 * M, -0.2, 0.07 * M);
}

/** Una batalla de Unity: dos espadas cruzadas sobre un aro, verde si combates en ella. */
function batalla(p: Piezas, x: number, y: number, propia: boolean): void {
  p.anillo(x, y, 0.6, 0.03, 0.06, propia ? 'batallaPropia' : 'batallaAjena', -1);
  for (const lado of [-1, 1]) p.add('filo', { x: x + lado * 0.17, y, ancho: 0.035, fondo: 0.012, alto: 0.55, giro: 0, base: 0.15, inclina: lado * 0.6 });
}

const semilla = (x: number, y: number): number => Math.round(x * 7 + y * 13);

export class Maquetas {
  readonly grupo = new THREE.Group();
  /** Donde no crecen árboles: cada maqueta con su holgura. */
  claros: Claro[] = [];
  claveClaros = '';
  private clave = '';
  private readonly materiales = new Map<string, THREE.MeshLambertMaterial>();

  /** Lo puesto, para volver a asentarlo cuando cambia el suelo pintado de debajo (`SueloPintado.version`). */
  private puestas: (() => void)[] = [];
  private version = -1;
  /** Las enseñas puestas, que miran siempre a la cámara. */
  private ensenas: (() => void)[] = [];
  /** La punta del asta de cada plaza, por el id de su marca: `base` u sobre el suelo de (x, y). */
  readonly astas = new Map<string, Readonly<Pieza>>();
  private giro = 0;

  constructor(private readonly niebla: NieblaDeGuerra, private readonly suelo: SueloPintado) {}

  /** El material de un color, encima o bajo la niebla (se crean una vez). */
  private material(color: number | string, bajoNiebla: boolean, emblema?: Emblema): THREE.MeshLambertMaterial {
    const clave = `${color}|${bajoNiebla}|${emblema?.id}|${emblema?.color}`;
    let m = this.materiales.get(clave);
    if (!m) {
      m = new THREE.MeshLambertMaterial(emblema ? { map: panoDe(String(color), emblema), flatShading: true } : { color });
      if (bajoNiebla) this.niebla.aplicar(m);
      this.materiales.set(clave, m);
    }
    return m;
  }

  /** Rehace las maquetas si cambió lo que hay. Devuelve si cambiaron (y con ellas los claros). */
  actualizar(m: MundoEnVista): boolean {
    const f = (v: number) => v.toFixed(2);
    const clave = [
      ...m.plazas.map((x) => `P${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${f(x.radioCiudad)}:${x.nivel}:${x.color}:${x.recordada}:${x.muralla}:${x.estado ?? ''}:${x.emblema?.id}:${x.emblema?.color}`),
      ...m.pueblos.map((x) => `U${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.aldea}:${x.nivel ?? 1}:${x.color}:${x.cultivo ?? ''}:${x.incidente ?? ''}`),
      ...m.avanzadas.map((x) => `A${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.etapa}:${x.ruinas}:${x.color}:${x.incidente ?? ''}`),
      ...m.obras.map((x) => `O${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.arrancada}:${x.color}:${x.tipo}`),
      ...m.campamentos.map((x) => `C${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}`),
      ...m.cercos.map((x) => `K${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.color}:${x.emblema?.id}:${x.emblema?.color}`),
      ...m.bandidos.map((x) => `B${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.nivel}:${x.rebelde ?? ''}`),
      ...m.alijos.map((x) => `J${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}`),
      ...m.batallas.map((x) => `T${x.id}:${f(x.posicion.x)},${f(x.posicion.y)}:${x.propia}`),
    ].join('|');
    if (clave === this.clave) {
      if (this.suelo.version !== this.version) { this.version = this.suelo.version; for (const asentar of this.puestas) asentar(); }
      return false;
    }
    this.clave = clave;
    this.version = this.suelo.version;
    this.vaciar();
    const encima = new Piezas(), bajo = new Piezas(), claros: Claro[] = [];
    // cada maqueta, agrandada desde lo que mide dibujada hasta su borde real (`huellas.ts`)
    for (const x of m.plazas) {
      const n = Math.max(1, Math.min(5, Math.round(x.nivel))), r = radioDePlaza(n, x.muralla), p = x.recordada ? bajo : encima;
      p.aEscala(x.posicion.x, x.posicion.y, r / dibujadoDePlaza(x.radioCiudad, n), () => { this.astas.set(`plaza:${x.id}`, ciudad(p, x.posicion.x, x.posicion.y, x.radioCiudad, x.nivel, x.color, semilla(x.posicion.x, x.posicion.y), x.muralla, x.estado, x.emblema)); });
      // con el corro de estandartes fuera de la muralla, el claro del bosque es mayor
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: r + (x.estado === 'levantamiento' ? 1 : 0.3) });
    }
    for (const x of m.pueblos) {
      const r = radioDePueblo(x.aldea, x.nivel);
      encima.aEscala(x.posicion.x, x.posicion.y, r / (x.aldea ? dibujadoDeAldea() : dibujadoDePueblo()), () => pueblo(encima, x.posicion.x, x.posicion.y, x.aldea, x.color, semilla(x.posicion.x, x.posicion.y), x.cultivo, x.incidente));
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: r + 0.3 });
    }
    for (const x of m.avanzadas) {
      const r = radioDeAvanzada(x.etapa);
      encima.aEscala(x.posicion.x, x.posicion.y, r / dibujadoDeAvanzada(x.etapa), () => avanzada(encima, x.posicion.x, x.posicion.y, x.etapa, x.ruinas, x.color, x.incidente));
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: r + 0.3 });
    }
    for (const x of m.obras) {
      // la de un pueblo o una aldea, a su borde; las de avanzada, el andamio
      if (x.tipo === 'pueblo' || x.tipo === 'aldea') obraDePueblo(encima, x.posicion.x, x.posicion.y, radioDeObra(x.tipo), x.tipo === 'aldea', x.arrancada, x.color, semilla(x.posicion.x, x.posicion.y));
      else obra(encima, x.posicion.x, x.posicion.y, x.arrancada, x.color);
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: radioDeObra(x.tipo) + 0.25 });
    }
    for (const x of m.campamentos) {
      encima.aEscala(x.posicion.x, x.posicion.y, radioDeCampamento() / dibujadoDeCampamento(), () => campamento(encima, x.posicion.x, x.posicion.y, semilla(x.posicion.x, x.posicion.y)));
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: radioDeCampamento() + 0.3 });
    }
    for (const x of m.cercos) {
      encima.aEscala(x.posicion.x, x.posicion.y, radioDeCerco() / dibujadoDeCampamento(), () => { this.astas.set(`cerco:${x.id}`, campamento(encima, x.posicion.x, x.posicion.y, semilla(x.posicion.x, x.posicion.y), x.color, x.emblema)); });
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: radioDeCerco() + 0.3 });
    }
    for (const x of m.bandidos) {
      encima.aEscala(x.posicion.x, x.posicion.y, radioDeBandidos() / dibujadoDeBandidos(), () => bandidos(encima, x.posicion.x, x.posicion.y, x.nivel, semilla(x.posicion.x, x.posicion.y), x.rebelde));
      claros.push({ x: x.posicion.x, y: x.posicion.y, r: radioDeBandidos() + 0.25 });
    }
    for (const x of m.alijos) encima.aEscala(x.posicion.x, x.posicion.y, radioDeAlijo() / dibujadoDeAlijo(), () => alijo(encima, x.posicion.x, x.posicion.y));
    for (const x of m.batallas) batalla(encima, x.posicion.x, x.posicion.y, x.propia);
    this.poner(encima, false);
    this.poner(bajo, true);
    this.claros = claros;
    this.claveClaros = claros.map((c) => `${f(c.x)},${f(c.y)},${f(c.r)}`).join(';');
    return true;
  }

  /** Vuelve las enseñas de las plazas hacia la cámara, girada `giro` rad. */
  orientar(giro: number): void {
    if (giro === this.giro) return;
    this.giro = giro;
    for (const asentar of this.ensenas) asentar();
  }

  private poner(p: Piezas, bajoNiebla: boolean): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), v = new THREE.Vector3();
    const malla = (geo: THREE.BufferGeometry, mat: THREE.Material, lista: Pieza[], escala: (x: Pieza) => [number, number, number]) => {
      const im = new THREE.InstancedMesh(geo, mat, lista.length);
      const asentar = () => {
        lista.forEach((x, k) => {
          e.set(0, geo === GEO.ensena ? this.giro : -x.giro, x.inclina ?? 0);
          q.setFromEuler(e);
          s.set(...escala(x));
          v.set(x.x, this.suelo.alturaU(x.x, x.y) - 0.02 + x.base, x.y);
          im.setMatrixAt(k, m.compose(v, q, s));
        });
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
      };
      asentar();
      this.puestas.push(asentar);
      if (geo === GEO.ensena) this.ensenas.push(asentar);
      im.castShadow = im.receiveShadow = true;
      this.grupo.add(im);
    };
    for (const [mat, lista] of p.por) {
      const tienda = mat === 'lona' || mat === 'lonaOscura';
      malla(tienda ? GEO.tienda : GEO.caja, this.material(COLORES[mat as Material], bajoNiebla), lista, (x) => [x.ancho, x.alto, x.fondo]);
    }
    for (const [clave, lista] of p.banderas) {
      const [color, id, tinta] = clave.split('|') as [string, string?, string?];
      malla(id ? GEO.ensena : GEO.bandera, this.material(color, bajoNiebla, id && tinta ? { id, color: tinta } : undefined), lista, (x) => [x.ancho, x.alto, x.fondo]);
    }
  }

  private vaciar(): void {
    this.puestas = [];
    this.ensenas = [];
    this.astas.clear();
    for (const im of [...this.grupo.children]) {
      this.grupo.remove(im);
      (im as THREE.InstancedMesh).dispose();
    }
  }

  destruir(): void {
    this.vaciar();
    for (const m of this.materiales.values()) { m.map?.dispose(); m.dispose(); }
  }
}

/** Las cajas de la obra de un pueblo o una aldea de borde `r` (para las pruebas). */
export function piezasDeObraDePueblo(r: number, aldea: boolean, arrancada: boolean): { mat: string; x: number; y: number; ancho: number; fondo: number; alto: number; giro: number }[] {
  const p = new Piezas();
  obraDePueblo(p, 0, 0, r, aldea, arrancada, '#000000', 4242);
  return [...p.por].flatMap(([mat, l]) => l.map((q) => ({ mat, ...q })));
}

/** Las cajas de la maqueta de un pueblo, por material (para las pruebas): la aldea, con los campos de su cultivo. */
export function piezasDePueblo(x: number, y: number, aldea: boolean, sem: number, cultivo?: string): { mat: string; x: number; y: number; ancho: number; fondo: number; alto: number; giro: number; base: number }[] {
  const p = new Piezas();
  pueblo(p, x, y, aldea, '#000000', sem, cultivo);
  return [...p.por].flatMap(([mat, l]) => l.map((q) => ({ mat, ...q })));
}

/** Las banderas de la maqueta de una plaza (para las pruebas: las de la puerta de la muralla). */
export function banderasDeCiudad(x: number, y: number, rc: number, nivel: number, sem: number, muralla?: boolean): number {
  const p = new Piezas();
  ciudad(p, x, y, rc, nivel, '#000000', sem, muralla);
  return [...p.banderas.values()].reduce((n, l) => n + l.length, 0);
}

/** Las cajas de la maqueta de una plaza, por material (para las pruebas y los bancos: se ve desde arriba sin WebGL). */
export function piezasDeCiudad(x: number, y: number, rc: number, nivel: number, sem: number, muralla?: boolean): { mat: string; x: number; y: number; ancho: number; fondo: number; alto: number; giro: number; base: number }[] {
  const p = new Piezas();
  ciudad(p, x, y, rc, nivel, '#000000', sem, muralla);
  return [...p.por].flatMap(([mat, l]) => l.map((q) => ({ mat, ...q })));
}
