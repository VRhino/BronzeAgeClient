// Salir al mundo › Tu tropa: tus grupos guardados y tus escuadras; se toca una para que venga o se quede.
import { dibujoA, figura } from '../dibujos/dibujos';
import type { Escuadron } from '../tiposDominio';
import { mostrar as mostrarAviso } from './avisos';
import { topeDe } from './baseTropas';
import { barra } from './casillaObjeto';
import { nombreDeTropa } from './ejercitos';
import { escapar, letrero } from './piezas';
import { delGrupo, elegidas, elegirTropa, fijas, grupoCambiado, grupoElegido, libres, liderazgoUsado, type Salida } from './salidaLogica';
import { alTocar, liderazgo, mandar } from './ventanaPlaza';
import type { ContextoSalida } from './ventanaSalida';

export function htmlSalidaTropa(s: Salida): string {
  const { p, c } = s, puestas = fijas(s), van = elegidas(s), quedan = libres(s).filter((x) => !van.includes(x)), hueco = p.heroe.liderazgoBase - liderazgoUsado(s);
  if (!puestas.length && !van.length && !quedan.length) return `<div class="st-calla">${dibujoA('columna', 70)}<p>No tienes tropa libre aquí. Puedes salir solo.</p></div>`;
  const cuerpo = (x: Escuadron): string => { const de = topeDe(x); return `${figura(`t-${x.tropaId}`, 78)}<b>${escapar(nombreDeTropa(x.tropaId))}</b>${barra(x.cantidad / de, x.cantidad < de / 2 ? 'r' : '')}<small>${x.cantidad} de ${de}</small>${liderazgo(x.costeLiderazgo)}`; };
  const carta = (x: Escuadron): string => {
    const i = van.indexOf(x), viene = i >= 0, cabe = viene || x.costeLiderazgo <= hueco;
    const orden = c && viene && van.length > 1 ? `<span class="st-mueve">${([[-1, '‹', 'Antes'], [1, '›', 'Después']] as const).map(([d, t, que]) => `<button type="button" data-mover="${i}:${d}" aria-label="${que}"${i + d < 0 || i + d >= van.length ? ' disabled' : ''}>${t}</button>`).join('')}</span>` : '';
    return `<div class="st-tarj${viene ? ' si' : ''}${cabe ? '' : ' st-nocabe'}"><button type="button" data-escuadra="${escapar(x.id)}" aria-pressed="${viene}"${cabe ? '' : ' disabled'}${letrero(nombreDeTropa(x.tropaId), [viene ? 'Viene contigo. Toca para dejarla.' : cabe ? 'Se queda. Toca para que venga.' : `No cabe: te quedan ${Math.max(0, hueco)} de Liderazgo.`])}>${viene ? `<u>${puestas.length + i + 1}</u>` : ''}${cuerpo(x)}</button>${orden}</div>`;
  };
  const elegido = grupoElegido(s), guardar = p.heroe.loadouts.find((x) => x.id === elegido);
  const grupos = libres(s).length && p.heroe.loadouts.length ? `<div class="st-gru" role="group" aria-label="Tus grupos">${p.heroe.loadouts.map((g) =>
    `<button type="button" data-grupo="${escapar(g.id)}" aria-pressed="${g.id === elegido}"><b>${escapar(g.displayName)}</b><span>${g.squadIds.flatMap((id) => p.heroe.escuadrones.find((x) => x.id === id) ?? []).map((x) => figura(`t-${x.tropaId}`, 30)).join('')}</span></button>`).join('')}${
    guardar && grupoCambiado(s) ? `<button type="button" class="vp-liso" data-guardar-grupo>Guardar en ${escapar(guardar.displayName)}</button>` : ''}</div>` : '';
  return `${grupos}<div class="st-llevo">${puestas.map((x) => `<div class="st-tarj si"><div${letrero(nombreDeTropa(x.tropaId), ['Ya va en tu columna.'])} tabindex="0">${cuerpo(x)}</div></div>`).join('')}${[...van, ...quedan].map(carta).join('')}</div>`;
}

export function cablearSalidaTropa(s: ContextoSalida): void {
  const { p, cuerpo, ejecutar, repintar } = s, ids = elegidas(s).map((x) => x.id);
  const poner = async (nuevas: string[], b: HTMLElement, grupo?: string): Promise<void> => {
    b.toggleAttribute('disabled', true);
    const no = await elegirTropa(s, nuevas, ejecutar, grupo);
    b.toggleAttribute('disabled', false);
    if (no) mostrarAviso(no, true);
    repintar();
  };
  alTocar(cuerpo, 'data-escuadra', (id, b) => void poner(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id], b));
  alTocar(cuerpo, 'data-mover', (x, b) => { const [i, d] = x.split(':').map(Number) as [number, number]; const l = [...ids]; [l[i], l[i + d]] = [l[i + d]!, l[i]!]; void poner(l, b); });
  alTocar(cuerpo, 'data-grupo', (id, b) => void poner(delGrupo(s, id), b, id));
  alTocar(cuerpo, 'data-guardar-grupo', async (_v, b) => {
    const g = p.heroe.loadouts.find((x) => x.id === grupoElegido(s))!;
    // solo las de aquí: las de fuera contarían para el Liderazgo del grupo y el motor lo rechazaría
    if (await mandar({ ejecutar }, b, 'guardarLoadout', { loadoutId: g.id, displayName: g.displayName, squadIds: ids })) mostrarAviso(`${g.displayName}: guardado con la tropa que llevas ahora.`);
  });
}
