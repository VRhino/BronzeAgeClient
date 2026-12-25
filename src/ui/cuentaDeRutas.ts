// Las cuentas de los últimos siete días de cada ruta: lo entregado cada día, el oro y lo robado.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, dibujoEn } from '../dibujos/dibujos';
import { faccionColor } from '../paletas';
import type { Caravana, RoboEnRuta } from '../tiposDominio';
import { miles } from './juegoVisual';
import { cinta, cuantos } from './piezas';
import { nombreDeRecurso } from './ventanaPlaza';

type Carga = Record<string, number>;
export interface Cuenta {
  /** Lo entregado cada día, del más viejo a hoy. */
  dias: Carga[];
  entregado: Carga;
  vueltas: number;
  cobrado: number;
  pagado: number;
  robos: RoboEnRuta[];
  robado: Carga;
}

const DIA_MS = 86_400_000, DIAS = 7;
export const suma = (c: Carga): number => Object.values(c).reduce((t, n) => t + n, 0);
const junta = (l: Carga[]): Carga => l.reduce<Carga>((t, c) => { for (const [r, n] of Object.entries(c)) t[r] = (t[r] ?? 0) + n; return t; }, {});
const deMas = (c: Carga): [string, number][] => Object.entries(c).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]);

export function cuentaDe(c: Caravana, ahora: number): Cuenta {
  const hoy = Math.floor(ahora / DIA_MS), primero = hoy - DIAS + 1;
  const dias = (c.encargo?.dias ?? []).filter((d) => d.dia >= primero), robos = (c.encargo?.robos ?? []).filter((r) => Math.floor(r.en / DIA_MS) >= primero);
  const de = (que: 'vueltas' | 'cobrado' | 'pagado'): number => dias.reduce((t, d) => t + d[que], 0);
  return {
    dias: Array.from({ length: DIAS }, (_, i) => dias.find((d) => d.dia === primero + i)?.entregado ?? {}), entregado: junta(dias.map((d) => d.entregado)),
    vueltas: de('vueltas'), cobrado: de('cobrado'), pagado: de('pagado'), robos, robado: junta(robos.map((r) => r.carga)),
  };
}

/** Lo robado en cada sitio: a una caravana la asaltan una y otra vez en el mismo. */
export function robadoPorSitio(robos: readonly RoboEnRuta[]): { punto: RoboEnRuta['punto']; n: number }[] {
  const sitios = new Map<string, { punto: RoboEnRuta['punto']; n: number }>();
  for (const r of robos) { const k = `${r.punto.x},${r.punto.y}`, s = sitios.get(k) ?? { punto: r.punto, n: 0 }; s.n += suma(r.carga); sitios.set(k, s); }
  return [...sitios.values()];
}

const formatoSemana = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long' });
/** El día del que hace `atras` días: su letra y cómo se dice. */
function diaDeHace(atras: number, ahora: number): [string, string] {
  if (atras === 0) return ['Hoy', 'hoy'];
  const nombre = formatoSemana.format(ahora - atras * DIA_MS);
  return [nombre.startsWith('mi') ? 'X' : nombre[0]!.toUpperCase(), atras === 1 ? 'ayer' : `el ${nombre}`];
}
const haceDias = (t: number, ahora: number): number => Math.floor(ahora / DIA_MS) - Math.floor(t / DIA_MS);

const cosas = (c: Carga): string => deMas(c).map(([r, n]) => `${miles(n)} de ${nombreDeRecurso(r)}`).join(', ');
const gana = (c: Cuenta): number => c.cobrado - c.pagado;
const conSigno = (n: number): string => `${n < 0 ? '−' : n ? '+' : ''}${miles(Math.abs(n))}`;

function semana(c: Cuenta, ahora: number): string {
  const tope = Math.max(...c.dias.map(suma), 1);
  return `<div class="cr-semana">${c.dias.map((d, i) => {
    const atras = DIAS - 1 - i, [letra, dicho] = diaDeHace(atras, ahora), n = suma(d), que = deMas(d), monton = que.length ? Math.max(1, Math.round((n / tope) * 5)) : 0, robado = suma(junta(c.robos.filter((r) => haceDias(r.en, ahora) === atras).map((r) => r.carga)));
    return `<span class="${atras ? '' : 'hoy'}" title="${dicho[0]!.toUpperCase()}${dicho.slice(1)}: ${miles(n)} entregadas${robado ? ` y ${miles(robado)} robadas` : ''}"><i>${robado ? dibujoEn('calavera', 24) : ''}${Array.from({ length: monton }, (_, k) => dibujoEn(`r-${que[(monton - 1 - k) % que.length]![0]}`, 21)).join('')}</i><b>${que.length ? miles(n) : '–'}</b><small>${letra}</small></span>`;
  }).join('')}</div>`;
}

const linea = (d: string, titulo: string, texto: string, tono = '', final = ''): string => `<div class="cr-linea ${tono}">${dibujoEn(d, 36)}<span><b>${titulo}</b>${texto}</span>${final}</div>`;

export function htmlCuenta(c: Cuenta, ahora: number): string {
  const que = deMas(c.entregado), ultimo = c.robos.at(-1), cuando = ultimo ? diaDeHace(haceDias(ultimo.en, ahora), ahora)[1] : '';
  if (!que.length && !ultimo) return `${cinta('Los últimos siete días')}<p>Aún no ha entregado nada.</p>`;
  return `${cinta('Los últimos siete días')}${semana(c, ahora)}
    ${que.length ? linea(`r-${que[0]![0]}`, cosas(c.entregado), c.vueltas ? `Entregado en ${cuantos(c.vueltas, 'vuelta')}.` : 'Entregado, y aún no ha acabado la vuelta.') : ''}
    ${c.cobrado || c.pagado ? linea('moneda', `${conSigno(gana(c))} de oro`, !c.pagado ? 'Todo de lo que vende.' : !c.cobrado ? 'Todo en lo que compra.' : `Vende por ${miles(c.cobrado)} y compra por ${miles(c.pagado)}.`, gana(c) < 0 ? 'mal' : 'bien') : ''}
    ${ultimo ? linea('calavera', `${cosas(c.robado)}, robado`, c.robos.length > 1 ? `${c.robos.length} robos, el último ${cuando}.` : `Un robo, ${cuando}.`, 'mal', `<button type="button" class="vp-liso" data-mg-ver="${ultimo.punto.x},${ultimo.punto.y}">Ver dónde</button>`) : ''}`;
}

/** Lo mismo en una línea, para la lista. */
export function htmlCifras(c: Cuenta): string {
  const que = deMas(c.entregado);
  return `<span class="cr-cifras"><span>${dibujoEn(que.length ? `r-${que[0]![0]}` : 'caravana', 19)}${miles(suma(c.entregado))}</span>${c.cobrado || c.pagado ? `<span class="${gana(c) < 0 ? 'mal' : 'bien'}">${dibujoEn('moneda', 18)}${conSigno(gana(c))}</span>` : ''}${c.robos.length ? `<span class="mal">${dibujoEn('calavera', 19)}−${miles(suma(c.robado))}</span>` : ''}</span>`;
}

export type OrdenDeRutas = 'entregado' | 'oro' | 'robado';
export const MIDE: Record<OrdenDeRutas, (c: Cuenta) => number> = { entregado: (c) => suma(c.entregado), oro: gana, robado: (c) => suma(c.robado) };

/** Las sumas de todas las rutas; cada una es el botón que ordena la lista por ella. */
export function htmlSumas(p: ProyeccionJugador, cuentas: readonly Cuenta[], orden: OrdenDeRutas): string {
  const total = (o: OrdenDeRutas): number => cuentas.reduce((t, c) => t + MIDE[o](c), 0);
  const uno = (o: OrdenDeRutas, d: string, n: string, nombre: string): string => `<button type="button" data-mg-orden="${o}" aria-pressed="${orden === o}">${d}<b>${n}</b><small>${nombre}</small></button>`;
  return `<div class="cr-sumas" role="group" aria-label="Los últimos siete días. Toca una cifra para ordenar por ella">${uno('entregado', dibujoA('caravana', 30, faccionColor(p.faccionId ?? '', p.facciones)), miles(total('entregado')), 'entregado')}${uno('oro', dibujoA('moneda', 30), conSigno(total('oro')), 'de oro')}${uno('robado', dibujoA('calavera', 30), total('robado') ? `−${miles(total('robado'))}` : '0', 'robado')}</div>`;
}
