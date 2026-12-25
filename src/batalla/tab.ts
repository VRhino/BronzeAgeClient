// Los dos bandos (la tecla Tab), en HTML puro: una fila por héroe con sus tropas, lo que le queda y lo que ha abatido, y en medio el reloj, el mapa y
// lo que se disputa. Quien la monta (`vista.ts`) pone el mapa en `.bn-mapa`. Su CSS, `estilos/batallaTab.css`.
import type { BloqueVisto, CarroVisto, Fase, HeroeVisto, Lado, Paso, SuministroVisto } from '../../servidor-batalla/protocolo';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { cabecera, cuantos, escapar, heroe, letrero } from '../ui/piezas';
import type { Relacion } from './estandarte';
import { sinEmpezar, type Bandos } from './hud';

export interface DatosDelTab {
  fase: Fase;
  /** Tu bando y tu héroe. */
  lado: Lado;
  yo: string;
  titulo: string;
  /** El reloj ya hecho («8:42»). */
  reloj: string;
  heroes: HeroeVisto[];
  bloques: BloqueVisto[];
  carros: CarroVisto[];
  suministros: SuministroVisto[];
  rendicion: Paso['rendicion'];
  /** El nombre de la fila de las tropas sin héroe («Escolta de la caravana», «Bandidos»). */
  sinHeroe: (lado: Lado) => string;
  bandos: Bandos;
  nombreFaccion: (id: string | null) => string;
  nombreClase: (id: string) => string;
  /** Tú, un mercenario tuyo, un aliado o el enemigo. */
  relacionDe: (h: HeroeVisto) => Relacion;
}

const suma = (bs: BloqueVisto[], f: (b: BloqueVisto) => number): number => bs.reduce((a, b) => a + f(b), 0);
const ESTADO: Record<HeroeVisto['estado'], string> = { conectado: '', sin_conexion: 'Sin conexión', salio: 'Se fue', bot: 'Lo lleva un bot' };
const ORDEN: Relacion[] = ['tuyo', 'mercenario', 'aliado', 'enemigo'];
const abatidos = (n: number): string => `<span class="bn-abat" tabindex="0"${letrero('Enemigos abatidos')}>${dibujo('calavera')}${n}</span>`;

/** Una fila: quién es, sus tropas, los que le quedan y los que ha abatido. */
function fila(clase: string, imagen: string, nombre: string, sub: string, bs: BloqueVisto[], pre: boolean): string {
  const de = suma(bs, (b) => b.iniciales), n = suma(bs, (b) => b.soldados);
  const tropas = bs.map((b) => `<span class="${b.soldados ? '' : 'caida'}" tabindex="0"${letrero(b.nombre, [`${b.soldados} de ${b.iniciales}`])}>${figura(`t-${b.tropaId}`, 32)}<small>${b.soldados}</small></span>`).join('');
  return `<div class="bn-fila ${clase}"><span class="bn-cara">${imagen}</span><span class="bn-nombre"><b>${escapar(nombre)}</b>${sub}</span><span class="bn-tropas">${tropas}</span>
    <span class="bn-queda" tabindex="0"${letrero('En pie', [`${n} de ${de}`])}><b>${n}</b><u style="--v:${de ? Math.round((100 * n) / de) : 0}%"></u></span>${pre ? '' : abatidos(suma(bs, (b) => b.abatidos))}</div>`;
}

function columna(d: DatosDelTab, lado: Lado, nombre: string): string {
  const pre = sinEmpezar(d.fase), mio = lado === d.lado, bs = d.bloques.filter((b) => b.lado === lado && !b.sinFuerza), hs = d.heroes.filter((h) => h.lado === lado), sin = bs.filter((b) => b.de === null);
  const filas = hs.map((h) => [h, d.relacionDe(h)] as const).sort((a, b) => ORDEN.indexOf(a[1]) - ORDEN.indexOf(b[1])).map(([h, r]) => {
    const faccion = d.nombreFaccion(h.faccionId), sub = ESTADO[h.estado] ? `<small class="bn-${h.estado}">${ESTADO[h.estado]}</small>` : `<small>${r === 'mercenario' ? 'Tu mercenario' : escapar(faccion || d.nombreClase(h.clase))}</small>`;
    return fila(`bt-${r}${h.estado === 'salio' ? ' ido' : ''}`, `<span tabindex="0"${letrero(h.nombre, [`${d.nombreClase(h.clase)}, nivel ${h.nivel}`, ...(faccion ? [faccion] : [])])}>${heroe(h.clase, 44, r === 'tuyo' ? 'y' : r === 'mercenario' ? 'm' : '')}<i>${h.nivel}</i></span>`,
      r === 'tuyo' ? 'Tú' : h.nombre, `${sub}${h.unido && !pre ? '<small>Se unió después</small>' : ''}`, bs.filter((b) => b.de === h.id), pre);
  }).join('');
  const grupo = sin.length ? fila(`bt-${mio ? 'aliado' : 'enemigo'}`, dibujoA('general', 34), d.sinHeroe(lado), '', sin, pre) : '';
  const enPie = hs.filter((h) => h.estado !== 'salio').length, n = suma(bs, (b) => b.soldados), de = suma(bs, (b) => b.iniciales);
  return `<section class="bn-lado ${mio ? 'mio' : 'suyo'}"><header>${mio ? d.bandos.mio : d.bandos.suyo}<span><b>${escapar(nombre)}</b>${hs.length ? `<small>${pre || enPie === hs.length ? cuantos(hs.length, 'héroe') : `${enPie} de ${hs.length} héroes`}</small>` : ''}</span>
    <span class="bn-pie" tabindex="0"${letrero('En pie')}>${n}<small>/${de}</small></span>${pre ? '' : abatidos(suma(bs, (b) => b.abatidos))}</header><div class="bn-lista" data-rueda>${filas}${grupo}</div></section>`;
}

/** Una cuenta de lo que se disputa: lo vuestro, lo de nadie (si puede haberlo) y lo suyo. */
const cuenta = (id: string, nombre: string, detalle: string[], mio: string | number, suyo: string | number, nadie?: number): string =>
  `<div class="bn-cuenta" tabindex="0"${letrero(nombre, detalle)}>${dibujoA(id, 26, '#efe6d0')}<b class="mio">${mio}</b>${nadie === undefined ? '' : `<b>${nadie}</b>`}<b class="suyo">${suyo}</b></div>`;

function enMedio(d: DatosDelTab): string {
  const pre = sinEmpezar(d.fase), otro: Lado = d.lado === 'atacante' ? 'defensor' : 'atacante', de = (xs: { dueno: Lado | null }[], l: Lado | null) => xs.filter((x) => x.dueno === l).length;
  const robados = d.carros.filter((c) => c.de === otro && c.dueno === d.lado).length, perdidos = d.carros.filter((c) => c.de === d.lado && c.dueno === otro).length, r = d.rendicion;
  return `<div class="bn-medio"><b class="bn-hora">${escapar(d.reloj)}</b><small>${pre ? 'para empezar' : 'para el final'}</small><div class="bn-mapa"></div>
    ${d.suministros.length ? cuenta('b-suministro', 'Suministros', ['Donde tus tropas se rehacen y recargan: vuestros, de nadie y suyos.'], de(d.suministros, d.lado), de(d.suministros, otro), de(d.suministros, null)) : ''}
    ${d.carros.length ? cuenta('b-carro', 'Carros', [robados ? `Habéis robado ${robados}.` : '', perdidos ? `Os han robado ${perdidos}.` : ''].filter(Boolean), de(d.carros, d.lado), de(d.carros, otro)) : ''}
    ${r ? cuenta('b-rendir', 'Votos para rendirse', ['Hace falta más de la mitad del bando.'], `${r[d.lado].votos}/${r[d.lado].conectados}`, `${r[otro].votos}/${r[otro].conectados}`) : ''}</div>`;
}

/** Antes de empezar, el otro bando sale tapado: el servidor no manda nada suyo. */
export function htmlTab(d: DatosDelTab): string {
  const pre = sinEmpezar(d.fase), otro: Lado = d.lado === 'atacante' ? 'defensor' : 'atacante';
  return `<div class="bn losa${d.heroes.length > 12 ? ' muchos' : ''}">${cabecera(d.titulo, 'data-cerrar', 'b-ejercitos')}<div class="bn-cols">${columna(d, d.lado, pre ? (d.lado === 'atacante' ? 'Atacáis' : 'Defendéis') : 'Vosotros')}${enMedio(d)}
    ${pre ? `<section class="bn-lado suyo tapado"><header>${d.bandos.suyo}<span><b>${escapar(d.bandos.enemigo)}</b><small>No se ve hasta empezar</small></span></header></section>` : columna(d, otro, d.bandos.enemigo)}</div></div>`;
}
