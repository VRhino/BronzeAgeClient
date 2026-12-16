// El orden público de la plaza en el cliente (fase 1: el medidor y sus efectos; Orden_Publico.md, decidido por Víctor el 2026-12-12/13). Tres sitios lo pintan:
//  - la PLACA de la barra de arriba de la plaza (`htmlPlacaOrden`): placas de bronce con greca, esmalte del color del tramo, fuego a la izquierda,
//    disco solar en el 0 y corona de olivo a la derecha; una etiqueta de cinta con solo la cifra; un clic abre la pestaña «Orden» del Estado;
//  - la PESTAÑA «Orden» de la ventana Estado (`htmlPestanaOrden`): la tira grande, el tramo y su efecto, y «Por qué» con cada factor;
//  - los CHIPS de Políticas (`chipOrdenDePolitica`) y de Guarnición (`chipAutoridad`), y los AVISOS de cambio de tramo (`avisoDeTramo`).
// Todo lo que cuenta lo manda el motor (`Asentamiento.ordenPublico`); aquí solo se dice. Las cifras de las reglas (umbrales, ritmo, lo que da cada política)
// salen del bloque `ORDEN_PUBLICO` de `/v1/datos`: sin él no se pinta nada del orden.
import { bloqueDeDatos, catalogoDePoliticas } from '../apiCliente';
import type { Asentamiento, CampamentoBandido, OrdenPublico } from '../tiposDominio';
import { ritmoDelMundo, textoEnTiempoReal } from './estadoCliente';
import { htmlGravedad, svgRebeldes } from './incidentes';
import { ahora, cuentaAtras } from './juegoVisual';
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { NOMBRE_ESTADO } from './raciones';

type Escapar = (valor: string) => string;

interface ReglasOrden {
  deterioroPorMinuto: number;
  recuperacionPorMinuto: number;
  /** De mejor a peor; cada uno empieza en su `desde`. */
  estados: { id: string; desde: number }[];
  politicas: Record<string, number>;
  /** Los campamentos de descontento: `tramos` de mejor a peor, cada uno desde su `desde` con su `tope` de vivos; y lo que pesa cada uno en el medidor (puntos, con signo). */
  descontento: { tramos: { desde: number; tope: number }[]; puntosPorCampamento: number; puntosMaximo: number };
  /** Resistencia y ocupación (fase 3): lo que restan al orden, el poder fijo de los rebeldes por gravedad (1 a 4) y las cadencias (cuántas admite el orden y cada cuánto se liberan). */
  incidentes?: { resistenciaFactorExtractor: number; resistenciaPuntos: number; ocupacionPuntos: number };
  rebeldes?: { poder: { puebloOAldea: number[]; atalaya: number[] }; poderDePlazaPorNivel: number };
  /** El levantamiento (fase 4): con qué orden se para (`cancelaDesde`) y con cuántos campamentos de descontento o menos (`cancelaConMenosDe`). */
  levantamiento?: { cancelaDesde: number; cancelaConMenosDe: number; avisoMinutos: number; calmaMinutos: number };
  /** Las fiestas (motor 435909fc, Orden_Publico §11). */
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

/** El disco solar suelto (24 × 24), el emblema del orden en los chips y en el tramo. */
export const svgSol = (px: number, clase = 'sol'): string => `<svg class="${clase}" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${DEFS}${SOL}</svg>`;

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
// la pequeña mide la mitad de largo que antes (340 → 170, Víctor 2026-12-16) con el mismo alto: las mismas placas, emblemas y raya, más apretados
const PEQUENA: Tira = {
  prefijo: 'p', ancho: 170, alto: 28, k: 0.48, ceroIzq: 71, ceroDer: 99, puntos: 20, paso: 9.6, w: 8.6, y: 7, h: 14, rx: 1, remache: 1.9, radio: 0.9,
  grecaPaso: 5.5, grecaN: 9, grecaIzq: 23, grecaDer: 99, largo: 4, caida: 2.6, yArriba: 2.5, yAbajo: 25.5, grosor: 0.8,
  fuego: [0, 3, 22 / 24], sol: [73, 2, 1], olivo: [148, 3, 22 / 24], raya: { y1: 1, y2: 27, grosor: 1.6, trazo: '3 2' }, umbrales: false,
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

// ---------------------------------------------------------------- la placa de la barra de arriba

/** La placa «Orden» de la barra de arriba de la plaza; vacía si no llega el orden o aún no están las reglas. El letrero va al lado contrario de la etiqueta: a la
 * derecha si el orden es negativo y a la izquierda si no. Un clic abre la pestaña Orden del Estado (`data-abrir-orden`). */
export function htmlPlacaOrden(a: Asentamiento): string {
  const o = a.ordenPublico, r = reglas();
  if (!o || !r) return '';
  const nombre = TRAMOS[o.estado]?.nombre ?? o.estado;
  const tomada = a.tomada !== undefined;
  return `<section class="asent-pie-grupo asent-pie-orden${o.efectivo < 0 ? ' tit-der' : ''}${tomada ? ' tomada' : ''}" style="--acento:${colorDe(o.estado)}" aria-label="Orden: ${tomada ? 'plaza tomada por los rebeldes' : `${textoDeOrden(o.efectivo)}, ${nombre}`}" `
    + 'data-abrir-orden role="button" tabindex="0" title="Abrir el Orden"><span class="asent-pie-titulo">Orden</span>'
    + `<div class="ord-pista">${svgTira(PEQUENA, o, r)}${tomada ? '' : etiqueta(o, PEQUENA, 50, 11, 'chica')}</div>`
    + `${tomada ? `<span class="ord-sello"><i>${svgRebeldes}</i>TOMADA</span>` : a.levantamiento ? htmlEstandarte(a, o, r) : ''}</section>`;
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

/** El estandarte del levantamiento, colgado a la derecha de la placa: el puño con lanza, lo que falta para la batalla (solo con la hora, que ve la Facción dueña) y las llamas de la gravedad de ahora. */
function htmlEstandarte(a: Asentamiento, o: OrdenPublico, r: ReglasOrden): string {
  const hora = a.levantamiento?.batallaEn;
  return `<span class="ord-estandarte" title="Levantamiento convocado: los rebeldes asaltarán la plaza"><i></i><span class="ord-est-tela"><span class="ord-est-ico">${svgRebeldes}</span>`
    + `${hora !== undefined ? `<b>${cuentaAtras(hora)}</b>` : ''}${htmlGravedad(gravedadDeOrden(o.efectivo, r))}</span></span>`;
}

// ---------------------------------------------------------------- la pestaña «Orden» del Estado

/** Cuánto sube o baja por hora (de tiempo real) y cuánto falta para llegar a `hacia`. */
function ritmoDeOrden(o: OrdenPublico, r: ReglasOrden): { dir: 'baja' | 'sube' | 'igual'; porHora: number; falta?: string } {
  const diff = o.hacia - o.efectivo;
  if (Math.abs(diff) < 0.5) return { dir: 'igual', porHora: 0 };
  const porMinuto = diff < 0 ? r.deterioroPorMinuto : r.recuperacionPorMinuto;
  return { dir: diff < 0 ? 'baja' : 'sube', porHora: Math.round(porMinuto * 60 * ritmoDelMundo()), falta: textoEnTiempoReal((Math.abs(diff) / porMinuto) * 60_000) };
}

/** El efecto del tramo en la plaza, dicho con lo que manda el motor (`factorProduccion` y `factorDemografico`, la comida no se toca). */
export function textoDeEfectoDelTramo(o: OrdenPublico): string {
  const pct = (x: number): string => { const v = Math.round((x - 1) * 100); return `${v < 0 ? '−' : '+'}${Math.abs(v)} %`; };
  const partes = [
    ...(o.factorProduccion !== 1 ? [`Talleres y extractores ${pct(o.factorProduccion)}`] : []),
    ...(o.factorDemografico !== 1 ? [`crecimiento ${pct(o.factorDemografico)}`] : []),
  ];
  return `${partes.length ? partes.join(' · ') : 'Sin efecto en la producción ni en el crecimiento'} · la comida no se toca`;
}

/** Cuando el estado alimentario frena el orden (`hacia` por debajo de lo que sumaría sin el tope): lo de arriba y el máximo que deja el hambre; si no, `null`. */
export function topeDeComida(a: Asentamiento): { suma: number; maximo: number; estado: string } | null {
  const o = a.ordenPublico;
  if (!o || !(o.hacia < o.sinTopeDeComida)) return null;
  const nombre = NOMBRE_ESTADO[a.comida?.estado ?? ''];
  return { suma: o.sinTopeDeComida, maximo: o.hacia, estado: nombre ? nombre.toLowerCase() : 'hambre' };
}

const GLIFO: Record<string, string> = {
  // Una crátera de banquete (la fiesta) y una cesta de mimbre (los bienes que come la gente)
  fiesta: '<path d="M5 6h14l-1.5 5c-.8 2.8-3 4.5-5.5 4.5S7.3 13.8 6.5 11Z" fill="url(#ord-oro)" stroke="#3a2614"/><path d="M12 15.5V19M8 20.5h8" stroke="#3a2614" stroke-width="1.6" stroke-linecap="round"/><path d="M5 7.5c-2 0-2.5 3 0 3.5M19 7.5c2 0 2.5 3 0 3.5" fill="none" stroke="#3a2614" stroke-width="1.2"/>',
  cesta: '<path d="M4 10h16l-2 10H6Z" fill="#b8893f" stroke="#3a2010"/><path d="M5 13.5h14M5.6 17h12.8M9 10l1 10M15 10l-1 10" stroke="#6b4a24" stroke-width=".9"/><path d="M8 10c0-4 8-4 8 0" fill="none" stroke="#6b4a24" stroke-width="1.4"/>',
  base: '<path d="M3 20h18M5 20V11l7-6 7 6v9" fill="url(#ord-bronce)" stroke="#2a1a0c"/><path d="M10 20v-5h4v5" fill="#2a1a0c"/>',
  hambre: '<path d="M3 14c0-5 4-8 9-8s9 3 9 8v3H3Z" fill="#c98a3a" stroke="#3a2010"/><path d="M8 9l1.5 3M12 8v4M16 9l-1.5 3" stroke="#3a2010" stroke-width="1.2"/>',
  politica: '<ellipse cx="12" cy="17" rx="7" ry="2.6" fill="url(#ord-oro)" stroke="#3a2614"/><ellipse cx="12" cy="13.5" rx="7" ry="2.6" fill="url(#ord-oro)" stroke="#3a2614"/><ellipse cx="12" cy="10" rx="7" ry="2.6" fill="url(#ord-oro)" stroke="#3a2614"/>',
  mantenimiento: '<path d="M5 19 15 9" stroke="#8a6440" stroke-width="2.4" stroke-linecap="round"/><path d="M12 4l7 7-3 3-7-7Z" fill="url(#ord-bronce)" stroke="#2a1a0c"/>',
  guarnicion: '<path d="M12 2l9 3.6v6.6c0 5.9-4.2 9.3-9 11-4.8-1.7-9-5.1-9-11V5.6Z" fill="url(#ord-bronce)" stroke="#2a1a0c"/><path d="M12 6v13M7 11h10" stroke="#2a1a0c" stroke-width="1.4"/>',
  aedas: '<path d="M7 20c0 2 10 2 10 0v-2H7Z" fill="url(#ord-bronce)" stroke="#2a1a0c"/><path d="M8 18C5 14 5 8 7.5 4M16 18c3-4 3-10 .5-14M6 6h12M10 6v12M12 6v12M14 6v12" fill="none" stroke="#c4955a" stroke-width="1.2"/>',
  conquista: '<path d="M5 22V3" stroke="#8a6440" stroke-width="1.8"/><path d="M5 4h13l-3 4 3 4H5Z" fill="#b8352a" stroke="#2a1a0c"/>',
  campamento: '<path d="M2 20 12 5l10 15Z" fill="#4a3a2c" stroke="#1a120a"/><path d="M12 5v15M8 20l4-7 4 7" stroke="#1a120a" stroke-width="1" fill="none"/><path d="M12 5V1.5l4 1.3-4 1.3" fill="#15110e" stroke="#6b4a29" stroke-width=".6"/>',
  resistencia: '<path fill="#f0a040" transform="translate(4.5 6) scale(.62)" d="M12 2.5C15.5 6.5 17.5 9 17.5 13a5.5 5.5 0 0 1-11 0c0-2.2 1-3.8 2.3-5.2.2 1.8 1 2.8 2.2 3.2C11 8 11 5.5 12 2.5Z"/><path d="M5 20.5h14M7.5 18l9 3M16.5 18l-9 3" fill="none" stroke="#c4955a" stroke-width="2" stroke-linecap="round"/>',
  ocupacion: '<path d="M12 22V5M8 10.5h8v4.2c0 2.3-1.7 3.8-4 3.8s-4-1.5-4-3.8Z" fill="none" stroke="#e8be64" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path fill="#e8be64" d="M12 1.2l2.4 4.4h-4.8Z"/>',
  trigo: '<path d="M12 21V6" stroke="#8a6440" stroke-width="1.6"/><path d="M12 9c-2-.5-3.5-2-3.5-4 2 0 3.5 1.5 3.5 4zm0 5c-2-.5-3.5-2-3.5-4 2 0 3.5 1.5 3.5 4zm0 5c-2-.5-3.5-2-3.5-4 2 0 3.5 1.5 3.5 4zM12 9c2-.5 3.5-2 3.5-4-2 0-3.5 1.5-3.5 4zm0 5c2-.5 3.5-2 3.5-4-2 0-3.5 1.5-3.5 4zm0 5c2-.5 3.5-2 3.5-4-2 0-3.5 1.5-3.5 4z" fill="#d9b44a" stroke="#6b4a12" stroke-width=".6"/>',
};
const svgGlifo = (glifo: string, px = 22): string => `<svg viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${DEFS}${GLIFO[glifo] ?? GLIFO.base}</svg>`;
const medallon = (glifo: string): string => `<span class="ord-med">${svgGlifo(glifo)}</span>`;

/** Una fila de «Por qué»: lo que mueve el orden, con su nombre para el jugador, y adónde ir a cambiarlo (`ir`: `ventana:subpestaña` y su rótulo). */
export interface FilaDeOrden { id: string; glifo: string; nombre: string; detalle: string; puntos: number; ir?: [string, string] }

const CARGO_DE_POLITICA: Record<string, string> = { gobernador: 'del Gobernador', tesorero: 'del Tesorero', maestroObras: 'del Maestro de Obras', general: 'del General' };

/** Cada factor que mueve el orden como se lo cuenta la plaza al jugador; la base es lo que queda al quitar los factores del objetivo sin tope de comida. */
export function filasDeOrden(a: Asentamiento, campamentos: CampamentoBandido[] = [], incidentes: FichaDeIncidente[] = []): FilaDeOrden[] {
  const o = a.ordenPublico;
  if (!o) return [];
  const base = o.sinTopeDeComida - o.factores.reduce((t, f) => t + f.puntos, 0);
  const filas: FilaDeOrden[] = o.factores.map((f): FilaDeOrden => {
    const puntos = f.puntos;
    if (f.id === 'hambre') return { id: f.id, glifo: 'hambre', nombre: NOMBRE_ESTADO[a.comida?.estado ?? ''] ?? 'Hambre', detalle: 'la gente no come lo que necesita', puntos, ir: ['estado:consumo', 'Consumo'] };
    if (f.id.startsWith('politica:')) {
      const id = f.id.slice('politica:'.length);
      const cargo = a.politicasActivas?.find((x) => x.politicaId === id)?.cargo ?? '';
      return { id: f.id, glifo: 'politica', nombre: catalogoDePoliticas()?.catalogo.find((d) => d.id === id)?.nombre ?? id, detalle: `política ${CARGO_DE_POLITICA[cargo] ?? 'de un cargo'}`, puntos, ir: ['gobierno:tesoreria', 'Políticas'] };
    }
    if (f.id === 'mantenimiento') return { id: f.id, glifo: 'mantenimiento', nombre: 'Mantenimiento', detalle: a.nivelActual !== undefined && a.nivelActual !== a.nivel ? `rinde como nivel ${a.nivelActual}` : 'no se cubre del todo', puntos, ...(a.mantenimiento ? { ir: ['estado:mantenimiento', 'Mantenimiento'] as [string, string] } : {}) };
    if (f.id === 'guarnicion') return { id: f.id, glifo: 'guarnicion', nombre: 'Guarnición', detalle: `autoridad ${Math.round(o.guarnicion)} de ${Math.round(o.guarnicionRequerida)}`, puntos, ir: ['defensa:guarnicion', 'Guarnición'] };
    if (f.id === 'campamentos') {
      const d = reglas()?.descontento;
      return { id: f.id, glifo: 'campamento', nombre: 'Campamentos de descontento', detalle: d ? `${textoDeOrden(d.puntosPorCampamento)} cada uno, hasta ${textoDeOrden(d.puntosMaximo)}` : '', puntos, ...(campamentos[0] ? { ir: [`mapa:${campamentos[0].id}`, 'Ver en el mapa'] as [string, string] } : {}) };
    }
    if (f.id === 'resistencias' || f.id === 'ocupaciones') {
      const ocup = f.id === 'ocupaciones', cada = reglas()?.incidentes?.[ocup ? 'ocupacionPuntos' : 'resistenciaPuntos'];
      const primera = incidentes.find((x) => (x.tipo === 'ocupacion') === ocup);
      return { id: f.id, glifo: ocup ? 'ocupacion' : 'resistencia', nombre: ocup ? 'Estructuras ocupadas' : 'Pueblos en resistencia', detalle: cada !== undefined ? `${textoDeOrden(cada)} cada ${ocup ? 'una' : 'uno'}` : '', puntos, ...(primera ? { ir: [`mapa:${primera.id}`, 'Ver en el mapa'] as [string, string] } : {}) };
    }
    // La fiesta en curso y la cesta que no se come entera
    if (f.id === 'fiesta') return { id: f.id, glifo: 'fiesta', nombre: NOMBRE_FIESTA[a.fiesta?.id ?? ''] ?? 'Fiesta', detalle: a.fiesta ? `la gente celebra: aún ${cuentaAtras(a.fiesta.hastaMs)}` : 'la gente celebra', puntos, ir: ['estado:fiestas', 'Fiestas'] };
    if (f.id === 'cesta') return { id: f.id, glifo: 'cesta', nombre: 'Falta la cesta', detalle: 'la gente no come entero lo que pide su nivel', puntos, ir: ['estado:consumo', 'Consumo'] };
    if (f.id === 'aedas') return { id: f.id, glifo: 'aedas', nombre: 'Aedas residentes', detalle: 'los Aedas que viven aquí animan a la gente', puntos };
    if (f.id === 'retoma') return { id: f.id, glifo: 'conquista', nombre: 'Plaza retomada', detalle: a.retomadaHasta !== undefined ? `la gente celebra haberla recuperado: aún ${cuentaAtras(a.retomadaHasta)}` : 'la gente celebra haberla recuperado', puntos };
    if (f.id === 'conquista') return { id: f.id, glifo: 'conquista', nombre: 'Plaza conquistada', detalle: 'la ocupación pesa mientras dura la protección', puntos };
    if (f.id === 'bonanza') return { id: f.id, glifo: 'trigo', nombre: 'Bonanza', detalle: 'la plaza come mejor de lo que necesita', puntos };
    if (f.id === 'abundancia') return { id: f.id, glifo: 'trigo', nombre: 'Abundancia', detalle: 'lleva un día bien alimentada', puntos };
    return { id: f.id, glifo: 'base', nombre: f.id, detalle: '', puntos };
  });
  return base !== 0 ? [{ id: 'base', glifo: 'base', nombre: 'Base de la plaza', detalle: '', puntos: base }, ...filas] : filas;
}

/** Una estructura de la plaza con incidente (resistencia u ocupación) para «Qué está pasando»; `recuperar` es el motivo por el que no se puede lanzar «Recuperar» (vacío = se puede). */
export interface FichaDeIncidente { id: string; nombre: string; clase: 'extractor' | 'aldea' | 'atalaya'; tipo: 'resistencia' | 'ocupacion'; gravedad: number; recuperar: string; propia: boolean }

/** Los campamentos de descontento vivos de la plaza `a` que se ven ahora (los fundacionales y los exteriores no son suyos). */
export const campamentosDeDescontento = (campamentos: CampamentoBandido[], a: Asentamiento): CampamentoBandido[] => campamentos.filter((c) => c.origen === 'descontento' && c.asentamientoId === a.id);

/** Cuántos campamentos de descontento deja el orden de ahora y, si lo hay, por debajo de qué orden se admiten más y cuántos. */
export function topeDeDescontento(o: OrdenPublico, r: ReglasOrden): { tope: number; siguiente?: { debajoDe: number; tope: number } } {
  const t = r.descontento.tramos, hallado = t.findIndex((x) => o.efectivo >= x.desde), i = hallado < 0 ? t.length - 1 : hallado;
  return { tope: t[i]!.tope, ...(t[i + 1] ? { siguiente: { debajoDe: t[i]!.desde, tope: t[i + 1]!.tope } } : {}) };
}

/** La ficha del levantamiento convocado, arriba de «Qué está pasando»: cuándo es (si se sabe) y las dos formas de pararlo con lo que hay ahora; vacía sin levantamiento. */
function htmlFichaDeLevantamiento(a: Asentamiento, o: OrdenPublico, r: ReglasOrden, descontento: number, e: Escapar): string {
  const l = r.levantamiento;
  if (!a.levantamiento || !l) return '';
  const hora = a.levantamiento.batallaEn;
  return `<div class="ord-carta ord-levantamiento"><div class="ord-cab-fila"><span class="ord-greca-tit">Levantamiento convocado</span></div>`
    + `<div class="ord-cuenta"><span class="ord-med grande">${svgRebeldes}</span><span><b>${hora !== undefined ? `Dentro de ${e(cuentaAtras(hora))}` : 'Los rebeldes se levantarán'}</b>`
    + `<small>Los rebeldes asaltarán ${e(a.nombre ?? 'la plaza')}: defienden la guarnición y los héroes que estén dentro. Si los vencen, la plaza queda tomada.</small></span></div>`
    + `<p class="ord-nota">Se para si el orden sube a <b>${textoDeOrden(l.cancelaDesde)}</b> (ahora ${textoDeOrden(o.efectivo)}) o si quedan menos de <b>${l.cancelaConMenosDe}</b> campamentos de descontento (ahora ${descontento}).</p></div>`;
}

/** La carta «Qué está pasando»: lo que hay ahora en la plaza por el orden bajo (fase 2: los campamentos de descontento) y cuántos admite el orden de ahora. */
function htmlQuePasa(o: OrdenPublico, r: ReglasOrden, campamentos: CampamentoBandido[], incidentes: FichaDeIncidente[], e: Escapar): string {
  const cab = '<div class="ord-carta"><div class="ord-cab-fila"><span class="ord-greca-tit">Qué está pasando</span><small>lo que trae el tramo de ahora</small></div>';
  const { tope, siguiente } = topeDeDescontento(o, r);
  const admite = admitidosDeIncidentes(o, r);
  // sin nada que contar, «Todo en orden» (Víctor 2026-12-14); si el tramo de ahora ya admite algo, se avisa debajo
  if (!campamentos.length && !incidentes.length) {
    const puede = [tope ? `${tope} ${tope === 1 ? 'campamento' : 'campamentos'} de descontento` : '', admite.resistencias ? `${admite.resistencias} ${admite.resistencias === 1 ? 'pueblo' : 'pueblos'} en resistencia` : '', admite.ocupaciones ? `${admite.ocupaciones} ocupados por los rebeldes` : ''].filter(Boolean);
    return `${cab}<div class="ord-cuenta"><span class="ord-med grande">${svgGlifo('base', 34)}</span><span><b>Todo en orden</b><small>Ni campamentos de descontento ni pueblos en resistencia u ocupados.</small></span></div>`
      + `${puede.length ? `<p class="ord-nota">Con este orden puede haber hasta ${puede.length > 1 ? `${puede.slice(0, -1).join(', ')} y ${puede.at(-1)}` : puede[0]}.</p>` : ''}</div>`;
  }
  const fichas = campamentos.map((c) => `<div class="ord-camp"><span class="ord-med">${svgGlifo('campamento')}</span><span class="ord-f-txt"><b>Campamento de descontento</b><small>nivel ${c.nivel}</small></span>`
    + `<button type="button" class="ord-ir" data-orden-ir="mapa:${e(c.id)}">Ver en el mapa ›</button></div>`).join('');
  const nota = tope === 0 ? 'Con este orden no aparecen campamentos de descontento.'
    : siguiente ? `Con el orden por debajo de ${textoDeOrden(siguiente.debajoDe)} se admiten hasta ${siguiente.tope}.` : 'Es lo más que admite el orden: no caben más.';
  const cuenta = (glifo: string, n: number, tope: number, texto: string): string => `<div class="ord-cuenta"><span class="ord-med grande">${svgGlifo(glifo, 34)}</span><span><b>${n} de ${tope}</b><small>${texto}</small></span></div>`;
  const deIncidentes = (tipo: FichaDeIncidente['tipo']): string => incidentes.filter((x) => x.tipo === tipo).map((x) => htmlFichaDeIncidente(x, e)).join('');
  const nResistencias = incidentes.filter((x) => x.tipo === 'resistencia').length, nOcupaciones = incidentes.length - nResistencias;
  const notaIncidentes = admite.resistencias === 0 && admite.ocupaciones === 0 ? 'Con este orden ningún pueblo ni atalaya se pone en resistencia ni lo ocupan los rebeldes.'
    : `Con este orden caben hasta ${admite.resistencias} en resistencia${admite.ocupaciones ? ` y ${admite.ocupaciones} ocupadas` : ''}. Se van solas al mejorar el orden.`;
  return cab
    + `<div class="ord-cuenta"><span class="ord-med grande">${svgGlifo('campamento', 34)}</span><span><b>${campamentos.length} de ${tope}</b><small>campamentos de descontento dentro de la zona</small></span></div>${fichas}<p class="ord-nota">${nota}</p>`
    + `${cuenta('resistencia', nResistencias, admite.resistencias, 'pueblos en resistencia')}${deIncidentes('resistencia')}`
    + `${cuenta('ocupacion', nOcupaciones, admite.ocupaciones, 'pueblos y atalayas ocupados por los rebeldes')}${deIncidentes('ocupacion')}<p class="ord-nota">${notaIncidentes}</p></div>`;
}

/** Cuántas resistencias y ocupaciones admite el orden de ahora (de las cadencias de las reglas; 0 si aún no llegan). */
function admitidosDeIncidentes(o: OrdenPublico, r: ReglasOrden): { resistencias: number; ocupaciones: number } {
  const t = r.cadencias?.resistencias.tramos ?? [];
  const hallado = t.findIndex((x) => o.efectivo >= x.desde);
  const oc = r.cadencias?.ocupaciones;
  return { resistencias: t[hallado < 0 ? t.length - 1 : hallado]?.tope ?? 0, ocupaciones: oc && o.efectivo < oc.bajoDe ? oc.tope : 0 };
}

/** La ficha de un pueblo o una atalaya con incidente: su medallón, qué le pasa, «Ver en el mapa» y, si está ocupada y es tuya, «Recuperar» (apagado con el motivo). */
function htmlFichaDeIncidente(f: FichaDeIncidente, e: Escapar): string {
  const ocup = f.tipo === 'ocupacion';
  const que = ocup ? `ocupad${f.clase === 'extractor' ? 'o' : 'a'} · gravedad ${f.gravedad} de 4` : f.clase === 'aldea' ? 'resta orden, produce igual' : 'produce la mitad';
  const recuperar = ocup && f.propia ? `<button type="button" class="pueblo-boton principal" data-orden-recuperar="${e(f.id)}"${f.recuperar ? ` disabled title="${e(f.recuperar)}"` : ''}>⚔ Recuperar</button>` : '';
  return `<div class="ord-camp${recuperar ? ' rec' : ''}"><span class="ord-med">${svgGlifo(ocup ? 'ocupacion' : 'resistencia')}</span><span class="ord-f-txt"><b>${e(f.nombre)}</b><small>${que}</small></span>${recuperar}`
    + `<button type="button" class="ord-ir" data-orden-ir="mapa:${e(f.id)}">Ver en el mapa ›</button></div>`;
}

const htmlFila = (f: FilaDeOrden, e: Escapar): string => `<div class="ord-factor ${f.puntos < 0 ? 'resta' : 'suma'}">${medallon(f.glifo)}<span class="ord-f-txt"><b>${e(f.nombre)}</b>${f.detalle ? `<small>${e(f.detalle)}</small>` : ''}</span>`
  + `<span class="ord-f-cifra">${textoDeOrden(f.puntos)}</span>${f.ir ? `<button type="button" class="ord-ir" data-orden-ir="${e(f.ir[0])}">${e(f.ir[1])} ›</button>` : '<span></span>'}</div>`;

const NOMBRE_FIESTA: Record<string, string> = { banquete: 'Banquete', festival: 'Festival', juegos: 'Juegos' };
const TEXTO_FIESTA: Record<string, string> = { banquete: 'Carne y pan para todos en la plaza.', festival: 'Procesión, música y vino para toda la plaza.', juegos: 'Carreras de carros, lucha y ofrendas con aceite.' };

/** Las fiestas de la plaza (Orden_Publico §11): una carta por fiesta de su nivel, con lo que suma, lo que cuesta con la gente de hoy y,
 * con cargo (Gobernador o Tesorero), el botón; la que está en curso y el descanso, con su cuenta atrás. */
function htmlFiestas(a: Asentamiento, puede: boolean, e: Escapar): string {
  const f = reglas()?.fiestas;
  if (!f) return '';
  const nivel = a.nivelActual ?? a.nivel;
  // el motor cuenta habitantes enteros por clase y cobra el coste por habitante exacto (sin redondear)
  const gente = Math.floor(a.poblacion?.pesants ?? 0) + Math.floor(a.poblacion?.artesanos ?? 0) + Math.floor(a.poblacion?.nobleza ?? 0);
  const tipos = f.tipos.filter((t) => t.plaza <= nivel);
  const ocultas = f.tipos.filter((t) => t.plaza > nivel);
  const enCurso = a.fiesta && a.fiesta.hastaMs > ahora() ? a.fiesta : undefined;
  const descanso = !enCurso && (a.fiestaDescansoHastaMs ?? 0) > ahora() ? a.fiestaDescansoHastaMs : undefined;
  const cartas = tipos.map((t) => {
    const coste = Object.entries(t.costePorHabitante).map(([r, n]) => [r, n * gente] as const);
    const falta = coste.filter(([r, n]) => (a.almacen?.[r]?.cantidad ?? 0) < n);
    const encurso = enCurso?.id === t.id;
    const estado = encurso ? `<span class="ord-fi-pie curso">♫ En curso · acaba en ${cuentaAtras(enCurso.hastaMs)}</span>`
      : enCurso || descanso ? '<span class="ord-fi-pie">Una a la vez</span>'
      : !puede ? '<span class="ord-fi-pie">La celebran el Gobernador o el Tesorero</span>'
      : `<button class="btn-primary" type="button" data-celebrar-fiesta="${e(t.id)}"${falta.length ? ' disabled' : ''}>Celebrar</button>${falta.length ? `<span class="ord-fi-pie falta">Falta ${e(falta.map(([r]) => (RECURSO_NOMBRE[r] ?? r).toLowerCase()).join(', '))}</span>` : ''}`;
    return `<div class="ord-fiesta${encurso ? ' curso' : ''}"><div class="ord-fi-cab">${medallon('fiesta')}<b>${e(NOMBRE_FIESTA[t.id] ?? t.id)}</b><span class="ord-fi-pts">${textoDeOrden(t.puntos)}</span></div>
      <small>${TEXTO_FIESTA[t.id] ?? ''}</small>
      <div class="ord-fi-coste">${coste.map(([r, n]) => `<span class="vn-ficha${(a.almacen?.[r]?.cantidad ?? 0) < n ? ' falta' : ''}">${RECURSO_ICONO[r] ?? '📦'} ${Math.ceil(n)}</span>`).join('')}</div>${estado}</div>`;
  }).join('');
  return `<div class="ord-carta"><div class="ord-cab-fila"><span class="ord-greca-tit">Fiestas</span><small>${gente} habitantes · dura ${Math.round(f.duracionMinutos / 60)} h, luego ${Math.round(f.descansoMinutos / 60)} h de descanso</small></div>
    ${descanso ? `<div class="ord-fi-descanso">☾ La gente descansa de la última fiesta: se podrá celebrar otra en ${cuentaAtras(descanso)}.</div>` : ''}
    <div class="ord-fiestas">${cartas}</div>
    ${ocultas.length ? `<p class="asent-lado-nota">${e(ocultas.map((t) => `${NOMBRE_FIESTA[t.id] ?? t.id} desde la plaza ${t.plaza}`).join(' · '))}.</p>` : ''}</div>`;
}

/** La pestaña de abajo de la ventana Orden (Víctor, 2026-12-16): Resumen (por defecto), Fiestas y Qué está pasando; la tira de arriba siempre. */
export let pestanaOrden: 'resumen' | 'fiestas' | 'pasa' = 'resumen';
export const elegirPestanaOrden = (p: typeof pestanaOrden): void => { pestanaOrden = p; };
const htmlPestanasOrden = (l: [typeof pestanaOrden, string][]): string =>
  `<div class="asent-tabs ord-pestanas">${l.map(([id, n]) => `<button type="button" class="asent-tab${id === pestanaOrden ? ' activo' : ''}" data-ord-pestana="${id}" aria-pressed="${id === pestanaOrden}">${n}</button>`).join('')}</div>`;

/** La pestaña «Orden» de la ventana Estado: la tira grande, el tramo con su efecto y su ritmo y, debajo, las pestañas Resumen («Por qué», con cada factor
 * y adónde va el orden), Fiestas y Qué está pasando. `puedeCelebrar`: es el Gobernador o el Tesorero de la plaza. */
export function htmlPestanaOrden(a: Asentamiento, e: Escapar, campamentos: CampamentoBandido[] = [], incidentes: FichaDeIncidente[] = [], puedeCelebrar = false): string {
  const o = a.ordenPublico, r = reglas();
  if (!o || !r) return '<p class="asent-lado-nota">El orden de la plaza no llega todavía.</p>';
  const color = colorDe(o.estado);
  const x = (v: number): number => (xDe(GRANDE, v) / GRANDE.ancho) * 100;
  // el nombre de cada tramo, en medio de lo que ocupa; el Colapso (un solo punto) no lleva
  const nombres = r.estados.slice(0, -1).map((s, i) => {
    const arriba = i === 0 ? 100 : r.estados[i - 1]!.desde;
    return `<span class="ord-tramo-nom${s.id === o.estado ? ' este' : ''}" style="left:${((x(Math.max(s.desde, -100)) + x(arriba)) / 2).toFixed(2)}%;--c:${colorDe(s.id)}">${TRAMOS[s.id]?.nombre ?? s.id}</span>`;
  }).join('');
  const cotas = r.estados.slice(0, -2).map((s) => `<span class="ord-cota" style="left:${x(s.desde).toFixed(2)}%">${textoDeOrden(s.desde)}</span>`).join('');
  const ritmo = ritmoDeOrden(o, r);
  const lineasRitmo = ritmo.dir === 'igual'
    ? `<span>se queda en <b>${textoDeOrden(o.hacia)}</b></span>`
    : `<span><em>${ritmo.dir === 'baja' ? '▼' : '▲'}</em> ${ritmo.dir} <b>${ritmo.porHora}</b> por hora</span><span>llega a <b>${textoDeOrden(o.hacia)}</b> en <b>~${ritmo.falta}</b></span>`;
  const sinIncidentes = Math.round(o.sinIncidentes) !== Math.round(o.hacia) ? `<span>sin incidentes sería <b>${textoDeOrden(o.sinIncidentes)}</b></span>` : '';
  const filas = filasDeOrden(a, campamentos, incidentes);
  const tope = topeDeComida(a);
  const destino = tope
    ? `<small>Lo de arriba suma <s>${textoDeOrden(tope.suma)}</s>, pero <b class="ord-pan">con ${e(tope.estado)} el orden no pasa de ${textoDeOrden(tope.maximo)}</b>: con hambre, ni la guarnición ni las fiestas calman a la gente.</small>`
    : `<small>Lo que suma menos lo que resta. ${ritmo.dir === 'igual' ? `Ahora está en ${textoDeOrden(o.efectivo)} y ahí se queda.` : `Ahora está en ${textoDeOrden(o.efectivo)} y ${ritmo.dir === 'baja' ? 'baja' : 'sube'} ${ritmo.porHora} por hora hasta llegar.`}</small>`;
  return `<div class="ord-carta ord-cab" style="--c:${color}"><div class="ord-cab-fila"><span class="ord-greca-tit">El orden de la plaza</span></div>
    <div class="ord-tira"><div class="ord-nombres">${nombres}</div><div class="ord-pista-grande">${svgTira(GRANDE, o, r)}${etiqueta(o, GRANDE, 80, 12, 'grande')}<div class="ord-cotas">${cotas}</div></div></div>
    <div class="ord-tramo"><span class="ord-tramo-ico">${svgSol(34, 'ord-sol')}</span><span class="ord-tramo-txt"><b>${TRAMOS[o.estado]?.nombre ?? e(o.estado)}</b><small>${e(textoDeEfectoDelTramo(o))}</small></span>
      <span class="ord-ritmo">${lineasRitmo}${sinIncidentes}<span class="ord-ley"><i></i> hacia dónde va</span></span></div></div>
  ${htmlPestanasOrden([['resumen', 'Resumen'], ['fiestas', a.fiesta && a.fiesta.hastaMs > ahora() ? '♫ Fiestas' : 'Fiestas'], ['pasa', 'Qué está pasando']])}
  ${pestanaOrden === 'fiestas' ? htmlFiestas(a, puedeCelebrar, e)
    : pestanaOrden === 'pasa' ? `${htmlFichaDeLevantamiento(a, o, r, campamentos.length, e)}${htmlQuePasa(o, r, campamentos, incidentes, e)}`
    : `<div class="ord-carta"><div class="ord-cab-fila"><span class="ord-greca-tit">Por qué</span><small>lo que sube y baja el orden</small></div>
    <div class="ord-cols"><div><h4 class="resta">Lo que resta</h4>${filas.filter((f) => f.puntos < 0).map((f) => htmlFila(f, e)).join('') || '<p class="asent-lado-nota">Nada resta ahora.</p>'}</div>
      <div><h4 class="suma">Lo que suma</h4>${filas.filter((f) => f.puntos > 0).map((f) => htmlFila(f, e)).join('') || '<p class="asent-lado-nota">Nada suma ahora.</p>'}</div></div>
    <div class="ord-destino${tope ? ' tope' : ''}" style="--c:${colorDe(tramoDe(o.hacia, r))}"><span class="ord-igual">=</span><span class="ord-destino-txt"><b>Hacia aquí va el orden</b>${destino}</span><span class="ord-cifra">${textoDeOrden(o.hacia)}</span></div></div>`}`;
}

// ---------------------------------------------------------------- chips de Políticas y de Guarnición

/** El chip de orden de una política («−20», «+10»), junto a sus otros efectos; vacío si no toca el orden. */
export function chipOrdenDePolitica(politicaId: string, e: Escapar): string {
  const v = reglas()?.politicas?.[politicaId];
  if (!v) return '';
  return `<span class="efecto ${v < 0 ? 'malo' : 'bueno'}" title="${e(`Orden ${textoDeOrden(v)}`)}">${svgSol(13)} ${textoDeOrden(v)}</span>`;
}

/** El chip de autoridad de la cabecera de Guarnición, con lo que la guarnición da al orden (el factor `guarnicion`). En una plaza de nivel 1 (requerida 0) va apagado, con un
 * candado y el motivo; sin orden, vacío. */
export function chipAutoridad(a: Asentamiento, e: Escapar): string {
  const o = a.ordenPublico;
  if (!o) return '';
  if (o.guarnicionRequerida <= 0) return `<span class="chip-orden apag" title="${e('En nivel 1 la guarnición no da orden')}">${svgSol(14)}🔒</span>`;
  const puntos = o.factores.find((f) => f.id === 'guarnicion')?.puntos ?? 0;
  return `<span class="chip-orden" title="${e(`La guarnición da ${textoDeOrden(puntos)} de orden: autoridad ${Math.round(o.guarnicion)} de ${Math.round(o.guarnicionRequerida)}`)}">${svgSol(14)}${textoDeOrden(puntos)}</span>`;
}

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
