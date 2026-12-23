// LO QUE DECIDES de un mercenario (Mercenarios_Por_Contrato §3.7, §8.3 y §8.6): quien lo manda elige la pieza de 1 entre 3 al completar un contrato,
// reparte los puntos de atributo que gana a su servicio y gasta sus premios de tropa. Lo pintan el Séquito y la ventana de mercenarios de la plaza,
// en barro (`.vp`). Se enseña SOLO lo que puedes hacer; quien valida es el motor.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import type { ContratoMercenario, EleccionPieza } from '../tiposDominio';
import { ATRIBUTOS, cifrasDeCosa, cosa } from './casillaObjeto';
import { NOMBRE_DE_ATRIBUTO } from './clasesHeroe';
import { nombreDeTropa } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { loQueDecides } from './mercenarioDecideReglas';
import { nombreDeHeroe } from './nombres';
import type { Ejecutar } from './panelCarro';
import { acto, cuantos, escapar } from './piezas';
import { rarezaDeTropa } from './tropaConColor';
import { alTocar, mandar } from './ventanaPlaza';

type Decision = 'pieza' | 'puntos' | 'premio';

/** Los puntos que se van poniendo (nada se manda hasta «Repartir»); viven entre repintados. */
const reparto = new Map<string, Record<string, number>>();

const htmlPieza = (p: ProyeccionJugador, x: EleccionPieza): string => `<b>Elige una pieza para ${escapar(nombreDeHeroe(p, x.mercenarioId))}</b><p>Las otras se pierden. Si no eliges, se la pone solo en ${escapar(textoEnTiempoReal(Math.max(0, x.venceEn - p.instante)))}.</p>
  <span class="bp-tres">${x.candidatas.map((k) => `<span class="bp-candidata">${cosa(k.pieza, { alto: 50 })}${cifrasDeCosa(k.pieza)}${acto('Elegir', `data-dec-pieza="${escapar(k.hueco)}"`, { clase: 'fuerte' })}</span>`).join('')}</span>`;

function htmlPuntos(mercenarioId: string, puntos: number): string {
  const puesto = reparto.get(mercenarioId) ?? {}, quedan = puntos - Object.values(puesto).reduce((s, n) => s + n, 0);
  return `<b>${quedan ? `Le quedan ${cuantos(quedan, 'punto')} por repartir` : 'Todos puestos'}</b><div class="bp-atrs">${ATRIBUTOS.map((a) => `<div class="bp-atr${puesto[a] ? ' bp-va' : ''}">${dibujoA(a, 34)}<span>${NOMBRE_DE_ATRIBUTO[a]}</span><span class="bp-mm"><button type="button" data-dec-menos="${a}" aria-label="Quitar un punto de ${NOMBRE_DE_ATRIBUTO[a]}"${puesto[a] ? '' : ' disabled'}>−</button><em>${puesto[a] || ''}</em><button type="button" data-dec-mas="${a}" aria-label="Poner un punto en ${NOMBRE_DE_ATRIBUTO[a]}"${quedan ? '' : ' disabled'}>+</button></span></div>`).join('')}</div>
    ${quedan < puntos ? acto('Repartir', 'data-dec-repartir', { clase: 'fuerte' }) : ''}`;
}

const htmlPremios = (premios: number, tropas: string[]): string => `<b>Ha ganado ${premios === 1 ? 'una tropa: elige cuál' : `${premios} tropas: elige una`}</b><span class="bp-aq">${tropas.map((t) => `<button type="button" class="bp-pre con-ti ${rarezaDeTropa(t)}" data-dec-premio="${escapar(t)}">${figura(`t-${t}`, 58)}<small>${escapar(nombreDeTropa(t))}</small></button>`).join('')}</span>`;

/** Lo que decides ahora de `mercenarioId` (de lo que se pide en `que`), o nada. Con `c`, su contrato, también los puntos y los premios. */
export function htmlLoQueDecides(p: ProyeccionJugador, mercenarioId: string, c: ContratoMercenario | undefined, que: Decision[] = ['pieza', 'puntos', 'premio']): string {
  const d = loQueDecides(p, mercenarioId, c);
  const bloques = [d.pieza && que.includes('pieza') ? htmlPieza(p, d.pieza) : '', d.puntos > 0 && que.includes('puntos') ? htmlPuntos(mercenarioId, d.puntos) : '', d.premios > 0 && que.includes('premio') ? htmlPremios(d.premios, d.tropas) : ''].filter(Boolean);
  return bloques.map((b) => `<div class="bp-eli" data-decide="${escapar(mercenarioId)}">${b}</div>`).join('');
}

/** Los botones de `htmlLoQueDecides`; `repintar` se llama tras cada cambio. */
export function cablearLoQueDecides(raiz: HTMLElement, ejecutar: Ejecutar, repintar: () => void): void {
  raiz.querySelectorAll<HTMLElement>('[data-decide]').forEach((caja) => {
    const mercenarioId = caja.dataset.decide!;
    const manda = async (b: HTMLElement, tipo: string, params: object): Promise<void> => { if (await mandar({ ejecutar }, b, tipo, { mercenarioId, ...params })) { reparto.delete(mercenarioId); repintar(); } };
    const poner = (a: string, n: number): void => { const r = reparto.get(mercenarioId) ?? {}; reparto.set(mercenarioId, { ...r, [a]: (r[a] ?? 0) + n }); repintar(); };
    alTocar(caja, 'data-dec-pieza', (hueco, b) => void manda(b, 'elegirPiezaDeMercenario', { hueco }));
    alTocar(caja, 'data-dec-mas', (a) => poner(a, 1));
    alTocar(caja, 'data-dec-menos', (a) => poner(a, -1));
    alTocar(caja, 'data-dec-repartir', (_v, b) => void manda(b, 'repartirPuntosDeMercenario', { atributos: Object.fromEntries(Object.entries(reparto.get(mercenarioId) ?? {}).filter(([, n]) => n > 0)) }));
    alTocar(caja, 'data-dec-premio', (tropaId, b) => void manda(b, 'elegirPremioDeTropa', { tropaId }));
  });
}
