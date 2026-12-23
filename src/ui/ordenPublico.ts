// El orden público de la plaza: sus reglas, la tira (la placa de la barra de arriba y la grande de su ventana) y los avisos de cambio de tramo.
// Todo lo que cuenta lo manda el motor (`Asentamiento.ordenPublico`); las cifras de las reglas salen del bloque `ORDEN_PUBLICO` de `/v1/datos`: sin él no se pinta nada del orden.
import { bloqueDeDatos } from '../apiCliente';
import type { Asentamiento, OrdenPublico } from '../tiposDominio';
import { ritmoDelMundo, textoEnTiempoReal } from './estadoCliente';
import { svgRebeldes } from './incidentes';

export interface ReglasOrden {
  base: number;
  deterioroPorMinuto: number;
  recuperacionPorMinuto: number;
  /** De mejor a peor; cada uno empieza en su `desde`. */
  estados: { id: string; desde: number }[];
  politicas: Record<string, number>;
  guarnicionMaximo?: number;
  /** Los campamentos de descontento: `tramos` de mejor a peor, cada uno desde su `desde` con su `tope` de vivos; y lo que pesa cada uno en el medidor (puntos, con signo). */
  descontento: { tramos: { desde: number; tope: number }[]; puntosPorCampamento: number; puntosMaximo: number };
  /** Resistencia y ocupación (fase 3): lo que restan al orden, el poder fijo de los rebeldes por gravedad (1 a 4) y las cadencias (cuántas admite el orden y cada cuánto se liberan). */
  incidentes?: { resistenciaFactorExtractor: number; resistenciaPuntos: number; ocupacionPuntos: number };
  rebeldes?: { poder: { puebloOAldea: number[]; atalaya: number[] }; poderDePlazaPorNivel: number };
  levantamiento?: { avisoMinutos: number; calmaMinutos: number };
  /** Las fiestas (motor 435909fc, Orden_Publico §11). */
  /** El Orden máximo con cada estado alimentario. */
  maximoAlimentario?: Record<string, number>;
  fiestas?: { duracionMinutos: number; descansoMinutos: number; tipos: { id: string; plaza: number; puntos: number; costePorHabitante: Record<string, number> }[] };
  /** La cesta por nivel de plaza (Orden_Publico §2.1): los bienes que cuenta ese nivel (se suman los de los de abajo) y su castigo. */
  cesta?: { nivel: number; bienes: string[]; puntos: number }[];
  cadencias?: { resistencias: { tramos: { desde: number; tope: number }[] }; ocupaciones: { bajoDe: number; tope: number; liberacionMinutos: number; gravedad: number[] } };
}
export const reglas = (): ReglasOrden | null => bloqueDeDatos<ReglasOrden>('ORDEN_PUBLICO');

/** Cómo se llama y de qué color es cada tramo; el orden es el del índice de `orden.tramo_cambio` (0 prosperidad … 7 colapso). */
const TRAMOS: Record<string, { nombre: string; color: string }> = {
  prosperidad: { nombre: 'Prosperidad', color: '#4fae5a' },
  estabilidad: { nombre: 'Estabilidad', color: '#93b64a' },
  normalidad: { nombre: 'Normalidad', color: '#c9b27a' },
  tension: { nombre: 'Tensión', color: '#dcae3c' },
  descontento: { nombre: 'Descontento', color: '#df8530' },
  insurgencia: { nombre: 'Insurgencia', color: '#cf5330' },
  rebelion: { nombre: 'Rebelión', color: '#b8352a' },
  colapso: { nombre: 'Colapso', color: '#e2675a' },
};
const ID_DE_TRAMO = Object.keys(TRAMOS);
export const nombreDeTramo = (id: string): string => TRAMOS[id]?.nombre ?? id;
export const colorDe = (id: string): string => TRAMOS[id]?.color ?? '#c9b27a';

/** El tramo de un valor de orden. */
export const tramoDe = (valor: number, r: ReglasOrden): string => r.estados.find((e) => valor >= e.desde)?.id ?? 'colapso';

/** Un valor de orden como se lee: con signo y el menos de verdad («−28», «+30», «0»). */
export function textoDeOrden(n: number): string {
  const v = Math.round(n);
  return v < 0 ? `−${-v}` : v > 0 ? `+${v}` : '0';
}

// ---------------------------------------------------------------- las piezas de bronce

const DEFS = '<defs><radialGradient id="ord-bronce" cx="40%" cy="35%"><stop offset="0" stop-color="#f1dcae"/><stop offset=".55" stop-color="#a9793f"/><stop offset="1" stop-color="#5a3c1c"/></radialGradient>'
  + '<radialGradient id="ord-oro" cx="40%" cy="35%"><stop offset="0" stop-color="#fff2c0"/><stop offset=".5" stop-color="#d9b44a"/><stop offset="1" stop-color="#6b4a12"/></radialGradient>'
  + '<linearGradient id="ord-esmalte" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient>'
  + '<linearGradient id="ord-canto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dcae"/><stop offset=".35" stop-color="#c4955a"/><stop offset=".7" stop-color="#8a6234"/><stop offset="1" stop-color="#4a3018"/></linearGradient></defs>';
const usa = (s: string): string => s.replace(/url\(#(bronce|oro)\)/g, 'url(#ord-$1)');
const SOL = usa('<circle cx="12" cy="12" r="11" fill="url(#bronce)" stroke="#2a1a0c" stroke-width=".8"/><path d="M17.20 12.00 L21.52 13.24 L21.52 10.76Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M16.80 13.99 L20.32 16.79 L21.27 14.49Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M15.68 15.68 L17.85 19.61 L19.61 17.85Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M13.99 16.80 L14.49 21.27 L16.79 20.32Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M12.00 17.20 L10.76 21.52 L13.24 21.52Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M10.01 16.80 L7.21 20.32 L9.51 21.27Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M8.32 15.68 L4.39 17.85 L6.15 19.61Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M7.20 13.99 L2.73 14.49 L3.68 16.79Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M6.80 12.00 L2.48 10.76 L2.48 13.24Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M7.20 10.01 L3.68 7.21 L2.73 9.51Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M8.32 8.32 L6.15 4.39 L4.39 6.15Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M10.01 7.20 L9.51 2.73 L7.21 3.68Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M12.00 6.80 L13.24 2.48 L10.76 2.48Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M13.99 7.20 L16.79 3.68 L14.49 2.73Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M15.68 8.32 L19.61 6.15 L17.85 4.39Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><path d="M16.80 10.01 L21.27 9.51 L20.32 7.21Z" fill="#e0b422" stroke="#6b4a12" stroke-width=".3"/><circle cx="12" cy="12" r="4.8" fill="url(#oro)" stroke="#3a2614" stroke-width=".7"/><circle cx="12" cy="12" r="2" fill="none" stroke="#6b4a12" stroke-width=".6"/><circle cx="12" cy="12" r="10.4" fill="none" stroke="#f1dcae" stroke-width=".5" stroke-dasharray="1 1.2" opacity=".7"/>');
const FUEGO = '<path d="M12 2c1 4 5 5.5 5 10.5A5 5 0 0 1 7 12.5c0-2.4 1.3-3.6 2.4-5 .3 2 1.2 3 2.3 3.4C11 8 11 5 12 2Z" fill="#e07a2e" stroke="#3a1408" stroke-width="1"/><path d="M12 11c.8 1.6 2.4 2.3 2.4 4.2a2.4 2.4 0 0 1-4.8 0c0-1.2.9-2 2.4-4.2Z" fill="#ffd36a"/><path d="M8 20h8M9.5 22h5" stroke="#a9793f" stroke-width="1.6" stroke-linecap="round"/>';
const OLIVO = usa('<path d="M7 20 A9 9 0 0 1 10 4.5" fill="none" stroke="#c9b27a" stroke-width="1.1"/><path d="M17 20 A9 9 0 0 0 14 4.5" fill="none" stroke="#c9b27a" stroke-width="1.1"/><ellipse cx="11.25" cy="21.07" rx="2.6" ry="1.1" transform="rotate(150 11.25 21.07)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="7.59" cy="19.88" rx="2.6" ry="1.1" transform="rotate(176 7.59 19.88)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="4.81" cy="17.23" rx="2.6" ry="1.1" transform="rotate(202 4.81 17.23)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="3.47" cy="13.62" rx="2.6" ry="1.1" transform="rotate(228 3.47 13.62)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="3.84" cy="9.79" rx="2.6" ry="1.1" transform="rotate(253 3.84 9.79)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="5.83" cy="6.51" rx="2.6" ry="1.1" transform="rotate(279 5.83 6.51)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="9.06" cy="4.42" rx="2.6" ry="1.1" transform="rotate(305 9.06 4.42)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="12.75" cy="21.07" rx="2.6" ry="1.1" transform="rotate(210 12.75 21.07)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="16.41" cy="19.88" rx="2.6" ry="1.1" transform="rotate(184 16.41 19.88)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="19.19" cy="17.23" rx="2.6" ry="1.1" transform="rotate(158 19.19 17.23)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="20.53" cy="13.62" rx="2.6" ry="1.1" transform="rotate(132 20.53 13.62)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="20.16" cy="9.79" rx="2.6" ry="1.1" transform="rotate(107 20.16 9.79)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="18.17" cy="6.51" rx="2.6" ry="1.1" transform="rotate(81 18.17 6.51)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><ellipse cx="14.94" cy="4.42" rx="2.6" ry="1.1" transform="rotate(55 14.94 4.42)" fill="#8fae5a" stroke="#2a3a14" stroke-width=".4"/><circle cx="12" cy="21" r="1.6" fill="url(#oro)" stroke="#3a2614" stroke-width=".5"/><path d="M11 21.5l-2 2.3M13 21.5l2 2.3" stroke="#b33a2a" stroke-width="1.2" stroke-linecap="round"/>');

/** Cómo se dibuja una tira: la grande de la pestaña y la pequeña de la barra de arriba son la misma, a otra escala. */
interface Tira {
  prefijo: string;
  ancho: number; alto: number;
  /** Px por punto de orden; `ceroIzq` y `ceroDer`: dónde acaban los negativos y empiezan los positivos. */
  k: number; ceroIzq: number; ceroDer: number;
  /** Puntos de orden por placa, su paso, su ancho, su y, su alto, su esquina y el borde hasta el remache. */
  puntos: number; paso: number; w: number; y: number; h: number; rx: number; remache: number; radio: number;
  /** Greca: paso, piezas por lado, dónde empieza cada lado, y de cada pieza el largo, la caída, y las y de arriba y abajo. */
  grecaPaso: number; grecaN: number; grecaIzq: number; grecaDer: number; largo: number; caida: number; yArriba: number; yAbajo: number; grosor: number;
  fuego: [number, number, number]; sol: [number, number, number]; olivo: [number, number, number];
  raya: { y1: number; y2: number; grosor: number; trazo: string };
  /** La grande lleva rayitas en los umbrales de los tramos y tinta cada placa vacía con el color de su tramo. */
  umbrales: boolean;
}
// la pequeña mide 0,8 del largo de antes (340 → 272, Víctor 2026-12-16) con el mismo alto: las mismas placas, emblemas y raya, más apretados
const PEQUENA: Tira = {
  prefijo: 'p', ancho: 272, alto: 28, k: 0.94, ceroIzq: 121, ceroDer: 151, puntos: 20, paso: 18.8, w: 17.2, y: 7, h: 14, rx: 1, remache: 2.3, radio: 1.2,
  grecaPaso: 6.3, grecaN: 15, grecaIzq: 27, grecaDer: 151, largo: 5, caida: 3, yArriba: 2, yAbajo: 26, grosor: 0.9,
  fuego: [1, 2, 1], sol: [123, 1, 26 / 24], olivo: [246, 1, 26 / 24], raya: { y1: 1, y2: 27, grosor: 2, trazo: '3 2' }, umbrales: false,
};
const GRANDE: Tira = {
  prefijo: 'g', ancho: 1040, alto: 64, k: 4.32, ceroIzq: 490, ceroDer: 550, puntos: 10, paso: 43.2, w: 40.2, y: 14, h: 26, rx: 1.5, remache: 3.5, radio: 1.9,
  grecaPaso: 9, grecaN: 48, grecaIzq: 58, grecaDer: 550, largo: 8, caida: 4, yArriba: 6, yAbajo: 46, grosor: 1.1,
  fuego: [4, 6, 1.9166666666666667], sol: [496, 4, 2], olivo: [988, 4, 2.0833333333333335], raya: { y1: 8, y2: 46, grosor: 2.4, trazo: '4 3' }, umbrales: true,
};

/** Dónde cae un valor de orden en la tira: los negativos a la izquierda del disco, desde el 0 hacia atrás, y los positivos a la derecha. */
const xDe = (t: Tira, v: number): number => (v < 0 ? t.ceroIzq + v * t.k : t.ceroDer + v * t.k);
const f1 = (n: number): string => n.toFixed(1);

/** La tira: placas de bronce con el orden en esmalte desde el 0 hasta `efectivo` (cada placa del color de su tramo), la raya de `hacia` y el emblema. */
function svgTira(t: Tira, o: OrdenPublico, r: ReglasOrden): string {
  const n = Math.round(100 / t.puntos);
  const clips: string[] = [];
  const placas: string[] = [];
  const grecas = (inicio: number): string => Array.from({ length: t.grecaN }, (_, i) => {
    const x = inicio + i * t.grecaPaso;
    return `M${x} ${t.yArriba} h${t.largo} v${t.caida} h${-t.largo / 2} v${-t.caida / 2}M${x} ${t.yAbajo} h${t.largo} v${-t.caida} h${-t.largo / 2} v${t.caida / 2}`;
  }).join('');
  for (const lado of [-1, 1] as const) {
    const cero = lado < 0 ? t.ceroIzq : t.ceroDer;
    const ini = lado < 0 ? t.ceroIzq - n * t.paso : t.ceroDer;
    const xv = xDe(t, o.efectivo);
    for (let i = 0; i < n; i++) {
      const sitio = ini + i * t.paso;
      const x = sitio + (t.paso - t.w) / 2;
      // de la placa, el valor del medio: da el color de su tramo
      const medio = lado < 0 ? -100 + (i + 0.5) * t.puntos : (i + 0.5) * t.puntos;
      const color = colorDe(tramoDe(medio, r));
      const desde = lado < 0 ? Math.max(xv, sitio) : Math.max(cero, sitio);
      const hasta = lado < 0 ? Math.min(cero, sitio + t.paso) : Math.min(xv, sitio + t.paso);
      const lleno = hasta > desde;
      const rect = (relleno: string, extra = ''): string => `<rect x="${f1(x)}" y="${t.y}" width="${t.w}" height="${t.h}" rx="${t.rx}" fill="${relleno}"${extra}/>`;
      const id = `ord-${t.prefijo}${clips.length}`;
      if (lleno) clips.push(`<clipPath id="${id}"><rect x="${f1(desde)}" y="-5" width="${f1(hasta - desde)}" height="${t.alto + 10}"/></clipPath>`);
      placas.push(`<rect x="${f1(x)}" y="${t.y}" width="${t.w}" height="${t.h}" rx="${t.rx}" fill="#2a1d12" stroke="#0e0806"/>`
        + (lleno ? `<g clip-path="url(#${id})">${rect(color)}${rect('url(#ord-esmalte)')}</g>` : t.umbrales ? rect(color, ' opacity=".13"') : '')
        + `<circle cx="${f1(x + t.remache)}" cy="${t.y + t.h / 2}" r="${t.radio}" fill="url(#ord-oro)" stroke="#2a1a0c" stroke-width=".5"/>`
        + `<circle cx="${f1(x + t.w - t.remache)}" cy="${t.y + t.h / 2}" r="${t.radio}" fill="url(#ord-oro)" stroke="#2a1a0c" stroke-width=".5"/>`);
    }
  }
  const umbrales = t.umbrales ? r.estados.slice(0, -2).map((e) => `<line x1="${f1(xDe(t, e.desde))}" y1="10" x2="${f1(xDe(t, e.desde))}" y2="44" stroke="#f1dcae" stroke-width="1.2" opacity=".55"/>`).join('') : '';
  const g = (c: [number, number, number], dentro: string): string => `<g transform="translate(${c[0]} ${c[1]}) scale(${c[2]})">${dentro}</g>`;
  const xh = f1(xDe(t, o.hacia));
  return `<svg class="ord-tira-svg" viewBox="0 0 ${t.ancho} ${t.alto}" width="${t.ancho}" height="${t.alto}" aria-hidden="true">${DEFS}<defs>${clips.join('')}</defs>`
    + `<path d="${grecas(t.grecaIzq)}${grecas(t.grecaDer)}" fill="none" stroke="#a9793f" stroke-width="${t.grosor}"/>${placas.join('')}${umbrales}`
    + `${g(t.fuego, FUEGO)}${g(t.sol, SOL)}${g(t.olivo, OLIVO)}`
    + `<line x1="${xh}" y1="${t.raya.y1}" x2="${xh}" y2="${t.raya.y2}" stroke="#f1dcae" stroke-width="${t.raya.grosor}" stroke-dasharray="${t.raya.trazo}"/></svg>`;
}

/** La etiqueta de cinta con cola de golondrina que cuelga de la tira, con solo la cifra; `px`: lo que mide de ancho. */
function etiqueta(o: OrdenPublico, t: Tira, px: number, tam: number, clase: string): string {
  return `<span class="ord-eti ${clase}" style="left:${((xDe(t, o.efectivo) / t.ancho) * 100).toFixed(2)}%"><i></i>`
    + `<svg viewBox="0 0 50 37" width="${px}" height="${Math.round(px * 37 / 50)}">${DEFS}<rect x="2" y="3.5" width="46" height="3.5" rx="1.7" fill="url(#ord-canto)" stroke="#2a1a0c"/>`
    + '<path d="M5 6 H45 V33 L35 28 L25 34 L15 28 L5 33 Z" fill="url(#ord-canto)" stroke="#2a1a0c"/><path d="M8 8 H42 V28.5 L35 25 L25 30.5 L15 25 L8 28.5 Z" fill="#191410" stroke="#0b0805"/>'
    + '<circle cx="2.5" cy="5.2" r="1.5" fill="url(#ord-oro)" stroke="#2a1a0c" stroke-width=".5"/><circle cx="47.5" cy="5.2" r="1.5" fill="url(#ord-oro)" stroke="#2a1a0c" stroke-width=".5"/>'
    + `<text x="25" y="20" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="${tam}" fill="${colorDe(o.estado)}" stroke="#0b0805" stroke-width=".5" paint-order="stroke">${textoDeOrden(o.efectivo)}</text></svg></span>`;
}

/** La tira grande de la ventana del Orden, con el nombre de cada tramo en medio de lo que ocupa (el Colapso es un solo punto y no lleva). */
export function htmlTiraGrande(o: OrdenPublico, r: ReglasOrden): string {
  const x = (v: number): number => (xDe(GRANDE, v) / GRANDE.ancho) * 100;
  const nombres = r.estados.slice(0, -1).map((s, i) => `<span${s.id === o.estado ? ' class="este"' : ''} style="left:${((x(Math.max(s.desde, -100)) + x(i ? r.estados[i - 1]!.desde : 100)) / 2).toFixed(2)}%;--c:${colorDe(s.id)}">${nombreDeTramo(s.id)}</span>`).join('');
  return `<div class="vp-ord-gran"><div class="vp-ord-nombres">${nombres}</div><div class="vp-ord-pista-g">${svgTira(GRANDE, o, r)}${etiqueta(o, GRANDE, 46, 12, 'grande')}</div></div>`;
}

// ---------------------------------------------------------------- la placa de la barra de arriba

/** La placa «Orden» de la barra de arriba de la plaza; vacía si no llega el orden o aún no están las reglas. El letrero va al lado contrario de la etiqueta: a la
 * derecha si el orden es negativo y a la izquierda si no. Un clic abre la ventana del Orden. */
export function htmlPlacaOrden(a: Asentamiento): string {
  const o = a.ordenPublico, r = reglas();
  if (!o || !r) return '';
  const nombre = TRAMOS[o.estado]?.nombre ?? o.estado;
  const tomada = a.tomada !== undefined;
  return `<section class="asent-pie-grupo asent-pie-orden${o.efectivo < 0 ? ' tit-der' : ''}${tomada ? ' tomada' : ''}" style="--acento:${colorDe(o.estado)}" aria-label="Orden: ${tomada ? 'plaza tomada por los rebeldes' : `${textoDeOrden(o.efectivo)}, ${nombre}`}" `
    + 'data-abrir="orden" role="button" tabindex="0" title="Abrir el Orden"><span class="asent-pie-titulo">Orden</span>'
    + `<div class="ord-pista">${svgTira(PEQUENA, o, r)}${tomada ? '' : etiqueta(o, PEQUENA, 50, 11, 'chica')}</div>`
    + `${tomada ? `<span class="ord-sello"><i>${svgRebeldes}</i>TOMADA</span>` : ''}</section>`;
}

/** El Orden en pequeño para Facción › Plazas (Víctor, 2026-12-16): el símbolo de la tira según el tramo (fuego en los rojos, disco solar en los del
 * centro, olivo en los verdes), la cifra en el color del tramo y hacia dónde va; el nombre del tramo y lo demás, en el letrero. */
export function htmlOrdenMini(a: Asentamiento): string {
  const o = a.ordenPublico;
  if (!o) return '';
  const tomada = a.tomada !== undefined;
  const nombre = tomada ? 'Tomada' : TRAMOS[o.estado]?.nombre ?? 'Orden';
  const va = Math.round(o.hacia) > Math.round(o.efectivo) ? '▲' : Math.round(o.hacia) < Math.round(o.efectivo) ? '▼' : '';
  const detalle = tomada ? ['Plaza tomada por los rebeldes'] : [`${nombre}: ${textoDeOrden(o.efectivo)}`, `Va hacia ${textoDeOrden(o.hacia)}`, ...(a.levantamiento ? ['Hay un levantamiento convocado'] : [])];
  const color = tomada ? '#b8352a' : colorDe(o.estado);
  // el símbolo de la tira por tramos: el fuego en los rojos, el disco solar en los del centro y el olivo en los verdes
  const simbolo = tomada || ['insurgencia', 'rebelion', 'colapso'].includes(o.estado) ? FUEGO : ['prosperidad', 'estabilidad'].includes(o.estado) ? OLIVO : SOL;
  return `<section class="asent-pie-grupo" aria-label="Orden: ${nombre}"><div class="asent-pie-piezas"><span class="asent-recurso ord-mini${tomada ? ' tomada' : ''}" style="--acento:${color}" data-nombre="Orden" data-detalle="${detalle.join('&#10;')}">`
    + `<svg class="ord-mini-simbolo" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${DEFS}${simbolo}</svg><b class="ord-mini-cifra">${tomada ? '✕' : textoDeOrden(o.efectivo)}</b>${va ? `<i class="ord-mini-va">${va}</i>` : ''}${a.levantamiento && !tomada ? '<i class="ord-mini-fuego" aria-hidden="true">🔥</i>' : ''}</span></div></section>`;
}

/** La gravedad de los rebeldes con ese orden (1 a 4), con la misma tabla que usa el motor al abrir la batalla (`cadencias.ocupaciones.gravedad`: baja, media, alta y colapso). */
export const gravedadDeOrden = (efectivo: number, r: ReglasOrden): number => 1 + (r.cadencias?.ocupaciones.gravedad.slice(1).filter((limite) => efectivo <= limite).length ?? 0);

// ---------------------------------------------------------------- la pestaña «Orden» del Estado

/** Cuánto sube o baja por hora (de tiempo real) y cuánto falta para llegar a `hacia`. */
export function ritmoDeOrden(o: OrdenPublico, r: ReglasOrden): { dir: 'baja' | 'sube' | 'igual'; porHora: number; falta?: string } {
  const diff = o.hacia - o.efectivo;
  if (Math.abs(diff) < 0.5) return { dir: 'igual', porHora: 0 };
  const porMinuto = diff < 0 ? r.deterioroPorMinuto : r.recuperacionPorMinuto;
  return { dir: diff < 0 ? 'baja' : 'sube', porHora: Math.round(porMinuto * 60 * ritmoDelMundo()), falta: textoEnTiempoReal((Math.abs(diff) / porMinuto) * 60_000) };
}

// ---------------------------------------------------------------- chips de Políticas y de Guarnición

// ---------------------------------------------------------------- los avisos

/** Por qué se libera una estructura ocupada (`causa` de `orden.liberada`), en palabras. */
export const TEXTO_DE_LIBERACION = ['el orden de la plaza mejoró', 'la plaza cambió de dueño', 'la plaza cayó en ruina', 'la reconquistaron en batalla'];

const TEXTO_AL_EMPEORAR: Record<string, string> = {
  descontento: '{plaza} cae en Descontento: produce y crece menos.',
  insurgencia: '{plaza} pasa a Insurgencia: produce bastante menos y crece mucho menos.',
  rebelion: '{plaza} está en Rebelión: produce mucho menos y casi no crece.',
  colapso: '{plaza} se hunde en el Colapso: el orden está en lo más bajo.',
};

/** Lo que dice un aviso de cambio de tramo (`orden.tramo_cambio`: índices de `antes` y `ahora`, 0 prosperidad … 7 colapso), o `null` si ese cambio no avisa: avisa al EMPEORAR y
 * entrar en Descontento, Insurgencia, Rebelión o Colapso, y al MEJORAR y volver a Tensión o mejor desde Descontento o peor. */
export function avisoDeTramo(antes: number, ahora: number, plaza: string): string | null {
  const [descontento, tension] = [ID_DE_TRAMO.indexOf('descontento'), ID_DE_TRAMO.indexOf('tension')];
  const tramo = ID_DE_TRAMO[ahora];
  if (!tramo || !ID_DE_TRAMO[antes]) return null;
  if (ahora > antes && ahora >= descontento) return (TEXTO_AL_EMPEORAR[tramo] ?? '').replace('{plaza}', plaza) || null;
  if (ahora < antes && antes >= descontento && ahora <= tension) return `${plaza} se recupera: vuelve a ${TRAMOS[tramo]!.nombre}.`;
  return null;
}
