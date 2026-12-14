// La pantalla del Tab de la batalla: una fila por héroe de cada bando, con sus escuadras y sus cifras, y en el centro el sitio del minimapa grande y los datos del campo.
// Función pura: recibe los datos ya a mano y devuelve el HTML; quien la monta (vista.ts) pone el minimapa en `.batalla-tab-minimapa`.
import type { BloqueVisto, CarroVisto, Fase, HeroeVisto, Lado, Paso, SuministroVisto } from '../../servidor-batalla/protocolo';
import { tropaConColor } from '../ui/tropaConColor';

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
  /** El nombre de la fila de los bloques sin héroe de cada bando («Escolta de la caravana», «Bandidos · nivel 2»). */
  sinHeroe: Record<Lado, string>;
  nombreFaccion: (id: string | null) => string;
  nombreClase: (id: string) => string;
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const suma = (bs: BloqueVisto[], f: (b: BloqueVisto) => number): number => bs.reduce((a, b) => a + f(b), 0);
const ESTADO: Record<HeroeVisto['estado'], [string, string]> = {
  conectado: ['●', 'Conectado'],
  sin_conexion: ['◌', 'Sin conexión: vuelve en unos segundos o sale'],
  salio: ['⎋', 'Salió de la batalla'],
  bot: ['⚙', 'Lo lleva un bot'],
};

function fila(clase: string, medallon: string, nombre: string, sub: string, bs: BloqueVisto[], estado: string, bajas: boolean, title = ''): string {
  const escuadras = bs.map((b) => `<span class="tf-e${b.soldados === 0 ? ' caida' : ''}">${tropaConColor(b.tropaId, { lado: 24 })}<small>${b.soldados}</small></span>`).join('');
  const iniciales = suma(bs, (b) => b.iniciales), enPie = suma(bs, (b) => b.soldados);
  return `<div class="tf${clase}"><span class="tf-med"${title}>${medallon}</span><span class="tf-nom"><b>${nombre}</b><small>${sub}</small></span><span class="tf-esc">${escuadras}</span>`
    + `<span class="tf-n">${enPie}<small>/${iniciales}</small></span>${bajas ? `<span class="tf-n">${iniciales - enPie}</span><span class="tf-n abat">${suma(bs, (b) => b.abatidos)}</span>` : ''}${estado}</div>`;
}

function columna(d: DatosDelTab, lado: Lado, bajas: boolean): string {
  const bs = d.bloques.filter((b) => b.lado === lado && !b.sinFuerza);
  const filaDe = (h: HeroeVisto): string => {
    const tu = h.id === d.yo, [icono, texto] = ESTADO[h.estado];
    const sub = `${[d.nombreClase(h.clase), d.nombreFaccion(h.faccionId)].filter(Boolean).map(esc).join(' · ')}${h.unido ? ' · <i class="tf-unido">se unió</i>' : ''}`;
    return fila(`${tu ? ' tu' : ''}${h.estado === 'salio' ? ' fuera' : ''}`, String(h.nivel), `${esc(h.nombre)}${tu ? ' <em>(tú)</em>' : ''}`, sub,
      bs.filter((b) => b.de === h.id), `<span class="tf-est ${h.estado}" title="${texto}">${icono}</span>`, bajas, ` title="${esc(d.nombreClase(h.clase))}, nivel ${h.nivel}"`);
  };
  const sin = bs.filter((b) => b.de === null);
  const grupo = sin.length ? fila(' grupo', '⚑', esc(d.sinHeroe[lado]), 'Sin héroe', sin, '<span class="tf-est"></span>', bajas) : '';
  const cab = `<div class="tf cab"><span></span><span>Héroe</span><span>Escuadras</span><span title="Soldados en pie de los que entraron">En pie</span>${bajas ? '<span title="Soldados caídos de los que entraron">Caídos</span><span title="Enemigos que han abatido sus escuadras">Abatidos</span>' : ''}<span></span></div>`;
  return `<div class="tl ${lado === d.lado ? 'mio' : 'suyo'}${bajas ? '' : ' sin-bajas'}">${cab}${d.heroes.filter((h) => h.lado === lado).map(filaDe).join('')}${grupo}</div>`;
}

function placa(d: DatosDelTab, lado: Lado, combate: boolean): string {
  const mio = lado === d.lado, bs = d.bloques.filter((b) => b.lado === lado && !b.sinFuerza), hs = d.heroes.filter((h) => h.lado === lado);
  const enPie = suma(bs, (b) => b.soldados), iniciales = suma(bs, (b) => b.iniciales);
  const verbo = (lado === 'atacante') === mio ? 'Atacáis' : 'Defendéis';
  const verboLado = lado === 'atacante' ? 'Atacan' : 'Defienden';
  return `<div class="tc-bando ${mio ? 'mio' : 'suyo'}"><span class="tc-lado">${mio ? verbo : verboLado}</span><b>${mio ? 'Tu bando' : 'El enemigo'}</b>`
    + `<span class="tc-cifras"><span title="Héroes en la batalla">⚔ ${hs.filter((h) => h.estado !== 'salio').length}/${hs.length}</span><span title="Soldados en pie">🛡 ${enPie}<small>/${iniciales}</small></span>${combate ? `<span title="Enemigos abatidos">✕ ${suma(bs, (b) => b.abatidos)}</span>` : ''}</span>`
    + `<span class="tc-barra"><i style="width:${iniciales ? (100 * enPie) / iniciales : 0}%"></i></span></div>`;
}

function datos(d: DatosDelTab, combate: boolean): string {
  const otro: Lado = d.lado === 'atacante' ? 'defensor' : 'atacante';
  const fila = (k: string, v: string): string => `<div><span>${k}</span><b>${v}</b></div>`;
  const n = d.suministros.length;
  if (!combate) return `<div class="tm-datos">${fila('Suministros', `${n} en el campo`)}</div>`;
  const mios = d.suministros.filter((s) => s.dueno === d.lado).length, suyos = d.suministros.filter((s) => s.dueno === otro).length;
  const toma = (l: Lado): number | undefined => d.suministros.find((s) => s.tomando === l)?.progreso;
  const yoTomo = toma(d.lado), meToman = toma(otro);
  const tomando = `${yoTomo === undefined ? '' : ` <small>(lo estás tomando: ${Math.round(yoTomo)} %)</small>`}${meToman === undefined ? '' : ` <small>(te lo están tomando: ${Math.round(meToman)} %)</small>`}`;
  const sum = fila('Suministros', `<i class="pt a"></i> ${mios} tuyo${mios === 1 ? '' : 's'} · <i class="pt"></i> ${n - mios - suyos} de nadie · <i class="pt d"></i> ${suyos} suyo${suyos === 1 ? '' : 's'}${tomando}`);
  const tienes = d.carros.filter((c) => c.dueno === d.lado).length, tienen = d.carros.filter((c) => c.dueno === otro).length;
  const robados = d.carros.filter((c) => c.de === otro && c.dueno === d.lado).length, perdidos = d.carros.filter((c) => c.de === d.lado && c.dueno === otro).length;
  const extra = `${robados ? ` <small>(has robado ${robados})</small>` : ''}${perdidos ? ` <small>(te han robado ${perdidos})</small>` : ''}`;
  const carros = d.carros.length ? fila('Carros', `tuyos ${tienes} · suyos ${tienen}${extra}`) : '';
  const r = d.rendicion;
  const rendicion = r ? fila('Rendición', `tu bando ${r[d.lado].votos} de ${r[d.lado].conectados} · el suyo ${r[otro].votos} de ${r[otro].conectados}`) : '';
  return `<div class="tm-datos">${sum}${carros}${rendicion}</div>`;
}

/** El HTML de toda la capa del Tab. Antes de empezar solo hay tu bando: el servidor no manda nada del enemigo. */
export function htmlTab(d: DatosDelTab): string {
  const combate = d.fase !== 'esperando' && d.fase !== 'preparacion';
  const otro: Lado = d.lado === 'atacante' ? 'defensor' : 'atacante';
  return `<div class="batalla-tab"><header class="tc">${placa(d, d.lado, combate)}`
    + `<div class="tc-centro"><b>${esc(d.titulo)}</b><span class="tc-reloj">⏳ ${esc(d.reloj)} <small>${combate ? 'para el final' : 'para empezar'}</small></span></div>`
    + `${combate ? placa(d, otro, true) : '<div></div>'}</header>`
    + `<div class="tab-cuerpo">${columna(d, d.lado, combate)}<div class="tm"><div class="tm-marco"><div class="tm-greca"></div><div class="batalla-tab-minimapa"></div><div class="tm-greca"></div></div>${datos(d, combate)}<p class="tm-pie">Tab para cerrar</p></div>`
    + `${combate ? columna(d, otro, true) : ''}</div></div>`;
}
