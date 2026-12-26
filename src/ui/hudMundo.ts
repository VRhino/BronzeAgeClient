// El HUD del mundo (maqueta aprobada por Víctor; estilos en `estilos/mundo.css`): el blasón de tu columna, la barra (víveres, carro, paso y marcha forzada), la cinta
// de «sin víveres» y la repisa de abajo. Aquí, solo el HTML; las órdenes (`data-mundo="…"`, `data-panel="…"`) las manda `main.ts`.
import { capacidadDeCarga, unidadesDeTropa, type ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { svgSigilo } from '../sigilo/sigilo';
import type { Ejercito } from '../tiposDominio';
import { MINIMO_FORMACION, peticionesVivas, tropaDe } from './ejercitos';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { acto, escapar, heroe, hueco, letrero, tropa } from './piezas';
import { velocidadEstimadaDeColumna } from '../mundo/tiempoDeMarcha';
import { flechasEncendidas, type VelocidadEstimada } from './velocidadColumna';
import { textoDeEspera, vueltaABase } from './volverABase';

export type PanelMundo = 'columna' | 'ejercito' | 'fundar' | 'vista' | 'cercar' | PanelDeCerco;
/** Las ventanas de dentro de un campamento de cerco. */
export type PanelDeCerco = 'cerco' | 'asalto' | 'gente' | 'almacen' | 'armas' | 'tablon';

export const esLider = (p: ProyeccionJugador, c: Ejercito): boolean => !c.liderId || c.liderId === p.heroeId;

export interface Viveres { hay: number; caben: number; pasan: number; motivo: string }

/** Los víveres de la columna (caben `porHeroe` por cada héroe), cuánto trigo del carro pasaría a ellos y por qué no se puede, si no se puede. */
export function viveresDe(p: ProyeccionJugador, c: Ejercito, porHeroe: number): Viveres {
  const hay = Math.floor(p.heroe.viveres ?? 0), caben = porHeroe * Math.max(1, c.participantes.length), trigo = Math.floor(c.suministro?.['trigo'] ?? 0);
  const pasan = Math.max(0, Math.min(trigo, caben - hay));
  return { hay, caben, pasan, motivo: !esLider(p, c) ? 'Solo el Líder pasa trigo del carro a los víveres.' : trigo < 1 ? 'El carro no lleva trigo.' : hay >= caben ? 'Ya están llenos.' : '' };
}

const carga = (c: Ejercito): number => Math.floor(Object.values(c.suministro ?? {}).reduce((t, n) => t + n, 0));

/** Cuántos munecos caben en el blasón; los demás se cuentan. */
const EN_EL_BLASON = 5;

function munecos(p: ProyeccionJugador, c: Ejercito): string[] {
  if (c.participantes.length > 1) {
    return c.participantes.map((x) => {
      const yo = x.heroeId === p.heroeId, clase = yo ? p.heroe.classDefinitionId : p.heroesVisibles.find((h) => h.heroeId === x.heroeId)?.classDefinitionId;
      const hombres = tropaDe(p, c, x.heroeId)?.reduce((t, s) => t + s.cantidad, 0);
      return `<span class="mu-esq">${heroe(clase ?? '', 52, yo ? 'y' : '')}<b>${yo ? 'Tú' : escapar(nombreDeHeroe(p, x.heroeId))}</b>${hombres ?? '?'}</span>`;
    });
  }
  return (tropaDe(p, c, p.heroeId) ?? []).map((s) => {
    const parte = s.cantidad / Math.max(s.cantidad, unidadesDeTropa(s.tropaId) ?? s.cantidad, 1);
    return `<span class="mu-esq${parte < 0.34 ? ' pocos' : ''}">${tropa(s.tropaId, 46, [`${s.cantidad} hombres.`])}${s.cantidad}<i style="--v:${Math.round(parte * 100)}%"></i></span>`;
  });
}

/** `que`: qué hace tu columna ahora («En marcha», «A la puerta de Ugarit»). */
export function htmlBlasonMundo(p: ProyeccionJugador, c: Ejercito | undefined, que: string): string {
  const hombres = c ? c.participantes.reduce((t, x) => t + (tropaDe(p, c, x.heroeId) ?? []).reduce((u, s) => u + s.cantidad, 0), 0) : 0;
  const ejercito = c && c.participantes.length > 1;
  const van = !c ? '' : c.formacion ? `Formación, ${c.participantes.length} de ${MINIMO_FORMACION} héroes`
    : ejercito ? (esLider(p, c) ? `Líder de un ejército de ${c.participantes.length} héroes` : `En el ejército de ${nombreDeHeroe(p, c.liderId!)}, ${c.participantes.length} héroes`)
      : hombres ? `Con ${miles(hombres)} soldados` : 'Vas sin tropa';
  const fila = c ? munecos(p, c) : [], sobran = fila.length > EN_EL_BLASON ? fila.splice(EN_EL_BLASON - 1).length : 0;
  return `<span class="pz-escudo">${svgSigilo(p.facciones.find((f) => f.id === p.faccionId)?.sigilo, 76)}</span>
    <button type="button" class="pz-nivel" data-mundo="heroe"${letrero(`Nivel ${p.heroe.nivel}`, ['Toca para ver tu héroe.'])} aria-label="Nivel ${p.heroe.nivel}">${p.heroe.nivel}</button>
    <h1>${escapar(p.heroe.displayName)}</h1><small>${escapar(van)}<br><b>${escapar(que)}</b></small>
    ${fila.length ? `<button type="button" class="mu-tropa" data-panel="${ejercito ? 'ejercito' : 'columna'}" aria-label="${ejercito ? 'Ver el ejército' : 'Ver tu tropa'}">${fila.join('')}${sobran ? `<b class="mu-mas">+${sobran}</b>` : ''}</button>` : ''}`;
}

const RITMO = ['', 'Muy despacio', 'Paso medio', 'A buen paso', 'Muy deprisa'];

function htmlPaso(v: VelocidadEstimada): string {
  const n = flechasEncendidas(v);
  if (n === 0) return '';
  const quien = v.limita === 'el héroe solo' ? 'Vas solo.' : `Marca el paso ${v.limita}.`;
  const flechas = [0, 1, 2, 3].map((i) => `<path d="M${4 + i * 17} 3h8l8 10l-8 10h-8l8-10Z" fill="${i < n ? '#ffd23f' : '#0d0704'}" stroke="${i < n ? '#1a1008' : '#a9793f'}" stroke-width="1.6"/>`).join('');
  return `<div class="mu-paso" tabindex="0"${letrero('Paso', [quien, `${Math.round(v.valor)} por minuto${v.forzada ? ', con marcha forzada' : ''}.`])}><svg width="74" height="26" viewBox="0 0 74 26" aria-hidden="true">${flechas}</svg><span>${RITMO[n]}</span></div>`;
}

export function htmlBarraMundo(p: ProyeccionJugador, c: Ejercito, porHeroe: number): string {
  const v = viveresDe(p, c, porHeroe), lleva = carga(c), cabe = capacidadDeCarga(c, p.caravanas), forzada = c.marchaForzada === true, manda = esLider(p, c);
  return `<div class="mu-saco${v.hay < v.caben / 4 ? ' pocos' : ''}" tabindex="0"${letrero('Víveres', ['El trigo que come tu columna: poco si acampa, más en marcha.', 'Sin víveres baja la moral y la tropa deserta.'])}>${hueco('r-trigo', v.hay / v.caben)}<span><b>${v.hay} / ${v.caben}</b><small>Víveres</small></span></div>
    <span class="mu-llenar"${letrero('Llenar los víveres', [v.motivo || `Pasan ${v.pasan} de trigo del carro.`])}>${acto('Llenar', 'data-mundo="llenar"', { apagado: v.motivo !== '' })}</span>
    <button type="button" class="mu-saco" data-panel="columna" data-lengua="1"${letrero('El carro', [`Llevas ${miles(lleva)} de ${miles(cabe)}.`, 'Toca para ver la carga.'])}>${hueco('caravana', lleva / cabe)}<span><b>${miles(lleva)} / ${miles(cabe)}</b><small>Carro</small></span></button>
    ${htmlPaso(velocidadEstimadaDeColumna(p, c))}
    <div class="mu-forzada"${letrero('Marcha forzada', ['Vas vez y media más deprisa, pero en marcha gastas el doble de víveres.', ...(manda ? [] : ['Solo el Líder la cambia.'])])}><span>Marcha<br>forzada</span><button type="button" class="palanca" role="switch" aria-checked="${forzada}" aria-label="Marcha forzada" data-mundo="forzada"${manda ? '' : ' disabled'}></button></div>`;
}

/** La cinta roja: sin víveres. */
export function htmlSinViveres(p: ProyeccionJugador, c: Ejercito, porHeroe: number): string {
  const v = viveresDe(p, c, porHeroe);
  if (v.hay >= 1) return '';
  return `<span>${dibujo('hambre')}<span><strong>Sin víveres</strong>Tu tropa pierde el ánimo y acabará desertando.</span>${v.motivo ? '' : acto('Llenar del carro', 'data-mundo="llenar"', { id: 'r-trigo' })}</span>`;
}

const REPISA: [PanelMundo, string, string][] = [['columna', 'Lo que llevas', 'caravana'], ['ejercito', 'Ejército', 'ejercito'], ['cercar', 'Cercar', 'cerco'], ['fundar', 'Fundar', 'ciudad1'], ['vista', 'Vista', 'relieve']];

export function htmlRepisaMundo(p: ProyeccionJugador, c: Ejercito | undefined, abierto: PanelMundo | null, cercas = false): string {
  const peticiones = c && c.liderId === p.heroeId ? peticionesVivas(c, p.instante).length : 0;
  const botones = REPISA.filter(([id]) => c && (id !== 'cercar' || cercas) || id === 'vista').map(([id, nombre, dib]) =>
    `<button type="button" data-panel="${id}" aria-pressed="${abierto === id}"${id === 'vista' ? letrero('Vista', ['Hasta dónde se dibuja el mundo y qué se ve en el suelo.']) : ''}>${dibujo(dib)}<span>${nombre}</span>${id === 'ejercito' && peticiones ? `<i class="pz-cuenta">${peticiones}</i>` : ''}</button>`);
  const vuelta = c && vueltaABase(p, c);
  if (vuelta) {
    const detalle = vuelta.estado === 'lista' ? `Entras al instante en ${vuelta.destino}. Una vez al día.` : vuelta.estado === 'impedida' ? vuelta.motivo : `Podrás usarlo dentro de ${textoDeEspera(vuelta.faltaMs)}.`;
    botones.splice(-1, 0, `<button type="button" data-mundo="base"${vuelta.estado === 'lista' ? '' : ' aria-disabled="true"'}${letrero('Volver a la base', [detalle])}>${dibujo('hogar')}<span>${vuelta.estado === 'enfriamiento' ? textoDeEspera(vuelta.faltaMs) : 'A la base'}</span></button>`);
  }
  return botones.join('');
}
