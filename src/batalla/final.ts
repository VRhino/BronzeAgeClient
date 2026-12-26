// El final de la batalla, en HTML puro: cómo acabó y los dos bandos, tropa por tropa. Su CSS, `estilos/batalla.css`.
import type { BloqueVisto, Fin, HeroeVisto, Lado } from '../../servidor-batalla/protocolo';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { escapar, letrero } from '../ui/piezas';
import { rarezaDeTropa } from '../ui/tropaConColor';
import { fuerzas, textoDelFin } from './estado';
import type { Relacion } from './estandarte';
import { escudos, htmlEstera, type Bandos } from './hud';

export interface DatosDelFinal {
  fin: Fin;
  lado: Lado;
  /** Los del último paso. */
  bloques: BloqueVisto[];
  bandos: Bandos;
  heroes: HeroeVisto[];
  relacionDe: (h: HeroeVisto) => Relacion;
  /** El nombre de las tropas sin héroe («Escolta de la caravana», «Bandidos»). */
  sinHeroe: (lado: Lado) => string;
  /** El rescate del carro robado de un campamento de bandidos. */
  rescate?: boolean;
}

const pagina = (tono: '' | 'v' | 'r', id: string, titulo: string, texto: string, cuerpo: string, boton: string): string => `<div class="bf losa ${tono}"><div class="bf-cuerpo">
  <h2>${dibujoA(id, 60)}<span>${escapar(titulo)}</span></h2><p class="bf-razon">${escapar(texto)}</p>${cuerpo}</div><button type="button" class="acto fuerte batalla-volver">Volver al mapa${boton}</button></div>`;

/** Una tropa: los que le quedan, los que ha perdido y los que ha abatido. */
function quedan(b: BloqueVisto, f: Fin): string {
  const e = f.escuadras.find((x) => x.squadId === b.id), n = e?.supervivientes ?? b.soldados, muertos = e?.muertos ?? b.iniciales - b.soldados, de = n + muertos;
  return `<span class="bf-tropa con-ti ${rarezaDeTropa(b.tropaId)}${n ? '' : ' caida'}" tabindex="0"${letrero(b.nombre, [`Quedan ${n} de ${de}.`, muertos ? `Perdió ${muertos}.` : 'No perdió a nadie.', `Abatió a ${b.abatidos}.`])}>${figura(`t-${b.tropaId}`, 52)}<u style="--v:${de ? Math.round((100 * n) / de) : 0}%"></u><b>${n}${muertos ? `<em>−${muertos}</em>` : ''}</b><small>${dibujo('calavera')}${b.abatidos}</small></span>`;
}

const ORDEN: Relacion[] = ['tuyo', 'mercenario', 'aliado', 'enemigo'];
/** Las tropas de un bando por dueño, tú el primero y al final las de nadie. */
function porDueno({ bloques, heroes, lado, relacionDe, sinHeroe }: DatosDelFinal, l: Lado): { nombre: string; relacion: Relacion; bloques: BloqueVisto[] }[] {
  const suyas = bloques.filter((b) => b.lado === l && !b.sinFuerza), conocidos = new Set(heroes.map((h) => h.id));
  return [
    ...heroes.filter((h) => h.lado === l).map((h) => ({ nombre: relacionDe(h) === 'tuyo' ? 'Tú' : h.nombre, relacion: relacionDe(h), bloques: suyas.filter((b) => b.de === h.id) })).sort((a, b) => ORDEN.indexOf(a.relacion) - ORDEN.indexOf(b.relacion)),
    { nombre: sinHeroe(l), relacion: l === lado ? 'aliado' as const : 'enemigo' as const, bloques: suyas.filter((b) => !b.de || !conocidos.has(b.de)) },
  ].filter((g) => g.bloques.length);
}

/** `segundos`: los que faltan para volver al mapa sola. */
export function htmlFinal(d: DatosDelFinal, segundos: number): string {
  const { fin, lado, bloques, bandos, rescate } = d, { titulo, detalle } = textoDelFin(fin, lado, rescate), gana = fin.ganador === lado, otro: Lado = lado === 'atacante' ? 'defensor' : 'atacante', { tuyos, suyos } = fuerzas(bloques, lado);
  const bando = (mio: boolean, l: Lado, nombre: string, f: { quedan: number; de: number }) => {
    const carros = fin.carros.filter((c) => c.lado === l).length;
    return `<section class="bn-lado ${mio ? 'mio' : 'suyo'}"><header>${mio ? bandos.mio : bandos.suyo}<b>${escapar(nombre)}</b></header><p><b>${f.quedan}</b> de ${f.de} en pie</p>${escudos(f.quedan, f.de)}
      <p>${dibujoA('calavera', 24)}Abatieron a <b>${bloques.filter((b) => b.lado === l).reduce((n, b) => n + b.abatidos, 0)}</b></p>${carros ? `<p class="bf-carros">${dibujoA('b-carro', 32, mio ? '#4f8fe8' : '#d9493a').repeat(carros)}</p>` : ''}
      <div class="bf-queda">${porDueno(d, l).map((g) => htmlEstera(g.relacion, g.nombre, g.bloques.map((b) => quedan(b, fin)), true)).join('')}</div></section>`;
  };
  const cuerpo = `<div class="bf-bandos">${bando(true, lado, 'Vosotros', tuyos)}<i>${dibujoA('batalla', 42)}</i>${bando(false, otro, bandos.enemigo, suyos)}</div>
    ${fin.ganador && !gana ? `<p class="bf-herido">${dibujoA('peligro', 30)}<span><b>Quedas herido.</b> No atacas ni persigues hasta que te cures.</span></p>` : ''}`;
  return pagina(!fin.ganador ? '' : gana ? 'v' : 'r', !fin.ganador ? 'batalla' : gana ? 'laurel' : 'b-lanzarota', titulo, detalle, cuerpo, `<i style="--v:100%"><b>${segundos}</b></i>`);
}

/** Se agotaron los reintentos de conexión. */
export const htmlFuera = (): string => pagina('r', 'b-lanzarota', 'Estás fuera de la batalla', 'La conexión no volvió. Si la batalla seguía, cuenta como derrota: vuelves al mapa herido y con tus tropas. Si se perdió para todos, queda anulada y nadie pierde nada.', '', '');
/** El servidor de batallas no la tiene: no pudo abrirla, o ya acabó. */
export const htmlSinBatalla = (): string => pagina('r', 'b-lanzarota', 'Esta batalla no está en marcha', 'No ha podido empezar o ya ha acabado. Vuelve al mapa: si no llegó a empezar, nadie pierde nada.', '', '');
