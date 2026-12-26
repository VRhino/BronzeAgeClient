// El final de la batalla, en HTML puro: cómo acabó, los dos bandos y lo que le queda a cada tropa tuya. Su CSS, `estilos/batalla.css`.
import type { BloqueVisto, Fin, Lado } from '../../servidor-batalla/protocolo';
import { dibujoA, figura } from '../dibujos/dibujos';
import { cinta, escapar, letrero } from '../ui/piezas';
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
  /** Las tuyas y las de tus mercenarios, por dueño. */
  tuyas: { nombre: string; relacion: Relacion; bloques: BloqueVisto[] }[];
  /** El rescate del carro robado de un campamento de bandidos. */
  rescate?: boolean;
}

const pagina = (tono: '' | 'v' | 'r', id: string, titulo: string, texto: string, cuerpo: string, boton: string): string => `<div class="bf losa ${tono}"><div class="bf-cuerpo">
  <h2>${dibujoA(id, 60)}<span>${escapar(titulo)}</span></h2><p class="bf-razon">${escapar(texto)}</p>${cuerpo}</div><button type="button" class="acto fuerte batalla-volver">Volver al mapa${boton}</button></div>`;

/** Una tropa tuya: los que le quedan y los que ha perdido. */
function quedan(b: BloqueVisto, f: Fin): string {
  const e = f.escuadras.find((x) => x.squadId === b.id), n = e?.supervivientes ?? b.soldados, muertos = e?.muertos ?? b.iniciales - b.soldados, de = n + muertos;
  return `<span class="bf-tropa con-ti ${rarezaDeTropa(b.tropaId)}${n ? '' : ' caida'}" tabindex="0"${letrero(b.nombre, [`Quedan ${n} de ${de}. Abatieron a ${b.abatidos}.`])}>${figura(`t-${b.tropaId}`, 52)}<u style="--v:${de ? Math.round((100 * n) / de) : 0}%"></u><b>${n}${muertos ? `<em>−${muertos}</em>` : ''}</b></span>`;
}

/** `segundos`: los que faltan para volver al mapa sola. */
export function htmlFinal({ fin, lado, bloques, bandos, tuyas, rescate }: DatosDelFinal, segundos: number): string {
  const { titulo, detalle } = textoDelFin(fin, lado, rescate), gana = fin.ganador === lado, otro: Lado = lado === 'atacante' ? 'defensor' : 'atacante', { tuyos, suyos } = fuerzas(bloques, lado);
  const bando = (mio: boolean, l: Lado, nombre: string, f: { quedan: number; de: number }) => {
    const carros = fin.carros.filter((c) => c.lado === l).length;
    return `<section class="bn-lado ${mio ? 'mio' : 'suyo'}"><header>${mio ? bandos.mio : bandos.suyo}<b>${escapar(nombre)}</b></header><p><b>${f.quedan}</b> de ${f.de} en pie</p>${escudos(f.quedan, f.de)}
      <p>${dibujoA('calavera', 24)}Abatieron a <b>${bloques.filter((b) => b.lado === l).reduce((n, b) => n + b.abatidos, 0)}</b></p>${carros ? `<p class="bf-carros">${dibujoA('b-carro', 32, mio ? '#4f8fe8' : '#d9493a').repeat(carros)}</p>` : ''}</section>`;
  };
  const cuerpo = `<div class="bf-bandos">${bando(true, lado, 'Vosotros', tuyos)}<i>${dibujoA('batalla', 42)}</i>${bando(false, otro, bandos.enemigo, suyos)}</div>
    ${tuyas.length ? `${cinta('Lo que te queda')}<div class="bf-queda">${tuyas.map((t) => htmlEstera(t.relacion, t.nombre, t.bloques.map((b) => quedan(b, fin)), false)).join('')}</div>` : ''}
    ${fin.ganador && !gana ? `<p class="bf-herido">${dibujoA('peligro', 30)}<span><b>Quedas herido.</b> No atacas ni persigues hasta que te cures.</span></p>` : ''}`;
  return pagina(!fin.ganador ? '' : gana ? 'v' : 'r', !fin.ganador ? 'batalla' : gana ? 'laurel' : 'b-lanzarota', titulo, detalle, cuerpo, `<i style="--v:100%"><b>${segundos}</b></i>`);
}

/** Se agotaron los reintentos de conexión. */
export const htmlFuera = (): string => pagina('r', 'b-lanzarota', 'Estás fuera de la batalla', 'La conexión no volvió. Si la batalla seguía, cuenta como derrota: vuelves al mapa herido y con tus tropas. Si se perdió para todos, queda anulada y nadie pierde nada.', '', '');
/** El servidor de batallas no la tiene: no pudo abrirla, o ya acabó. */
export const htmlSinBatalla = (): string => pagina('r', 'b-lanzarota', 'Esta batalla no está en marcha', 'No ha podido empezar o ya ha acabado. Vuelve al mapa: si no llegó a empezar, nadie pierde nada.', '', '');
