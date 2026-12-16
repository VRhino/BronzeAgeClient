// PIEZAS VISUALES de los paneles de la plaza con aire de juego de estrategia (petición de Víctor, 2026-11-02): tiempos, barras de avance, marcas de
// nivel, chips de coste, medallones de nivel y medidores con color. Las usan el panel de obras (`panelObras.ts`) y Centro urbano (`panelCentro.ts`);
// los estilos van en `style.css` (bloques «Panel de obras» y «Centro urbano»).
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { estadoCliente } from './estadoCliente';

type Escapar = (valor: string) => string;

/** El instante de mundo de la última proyección (o el del reloj, sin ella). */
export const ahora = (): number => estadoCliente.proyeccionUltima?.instante ?? Date.now();

/** "3 d 4 h" / "2 h 15 min" / "40 min". Desde un día, en días y horas (las subidas de nivel duran días). */
export function duracion(minutos: number): string {
  if (minutos >= 1440) {
    const d = Math.floor(minutos / 1440);
    const h = Math.round((minutos % 1440) / 60);
    return h === 0 ? `${d} d` : h === 24 ? `${d + 1} d` : `${d} d ${h} h`;
  }
  const h = Math.floor(minutos / 60);
  const min = Math.round(minutos % 60);
  return h === 0 ? `${min} min` : min === 0 ? `${h} h` : `${h} h ${min} min`;
}

/** Lo que falta para un instante de mundo: "3 min", "45 s", "listo". */
export function cuentaAtras(instanteFin: number | undefined): string {
  if (typeof instanteFin !== 'number') return '';
  const ms = instanteFin - ahora();
  if (ms <= 0) return 'listo';
  return ms >= 60_000 ? duracion(Math.round(ms / 60_000)) : `${Math.round(ms / 1000)} s`;
}

/** Barra de avance (0 a 1); `null` = sin saber cuánto (rayas que corren). */
export const barraAvance = (x: number | null): string => `<span class="obra-barra${x === null ? ' indefinida' : ''}"><i style="width:${x === null ? 100 : (x * 100).toFixed(1)}%"></i></span>`;

/** Las marcas de nivel: llenas hasta `nivel`, vacías hasta el máximo. */
export const marcasNivel = (nivel: number, maximo: number): string =>
  `<span class="obra-marcas" aria-label="Nivel ${nivel} de ${maximo}">${Array.from({ length: Math.max(nivel, maximo) }, (_, i) => `<i${i < nivel ? ' class="llena"' : ''}></i>`).join('')}</span>`;

/** Un coste en chips con icono; en rojo lo que el almacén no cubre. Con más recursos que `maximo`, los primeros y «+N» (el coste entero, en el título). */
export function chipsDeCoste(a: { almacen?: Record<string, { cantidad: number }> }, coste: Record<string, number>, esc: Escapar, maximo = Infinity): string {
  const lista = Object.entries(coste);
  const resto = lista.length > maximo ? lista.length - maximo + 1 : 0;
  const hay = (r: string): number => a.almacen?.[r]?.cantidad ?? 0;
  const faltaEnResto = resto > 0 && lista.slice(maximo - 1).some(([r, n]) => hay(r) < n);
  return (resto ? lista.slice(0, maximo - 1) : lista).map(([r, n]) => {
    const falta = hay(r) < n;
    return `<span class="obra-coste${falta ? ' falta' : ''}" title="${esc(`${n} ${RECURSO_NOMBRE[r] ?? r}${falta ? ` (hay ${Math.floor(hay(r))})` : ''}`)}">${RECURSO_ICONO[r] ?? '📦'}${n}</span>`;
  }).join('') + (resto ? `<span class="obra-coste${faltaEnResto ? ' falta' : ''}">+${resto}</span>` : '');
}

/** Un medallón de nivel (escudo con la cifra). `clase`: 'apagado' (aún no), 'listo' (se puede subir) o '' (el de ahora). `'?'`: un nivel que no se sabe. */
export function medallonNivel(nivel: number | '?', clase = '', titulo = `Nivel ${nivel}`): string {
  return `<span class="medallon-nivel${clase ? ` ${clase}` : ''}" title="${titulo}" aria-label="${titulo}">
    <svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 37 10v14c0 10-7.4 17.4-17 20C10.4 41.4 3 34 3 24V10Z"/></svg><b>${nivel}</b></span>`;
}

export type Tono = 'bien' | 'medio' | 'mal';

/** El tono de un valor de 0 a 100 en el que más es mejor: verde desde 66, ámbar desde 33, rojo por debajo. */
export const tonoDe = (valor: number): Tono => (valor >= 66 ? 'bien' : valor >= 33 ? 'medio' : 'mal');

/** Un medidor de 0 a 100 con icono, cifra grande y una palabra de estado; el color va con el tono. */
export function medidor(icono: string, etiqueta: string, valor: number, estados: Record<Tono, string>, titulo: string, esc: Escapar): string {
  const tono = tonoDe(valor);
  const v = Math.max(0, Math.min(100, valor));
  return `<div class="medidor ${tono}" title="${esc(titulo)}">
    <span class="medidor-icono" aria-hidden="true">${icono}</span>
    <span class="medidor-cab"><span>${esc(etiqueta)}</span><strong>${Math.round(valor)}</strong></span>
    <span class="medidor-pista"><i style="width:${v.toFixed(1)}%"></i></span>
    <small class="medidor-estado">${esc(estados[tono])}</small>
  </div>`;
}

/** Lo que rinde un edificio por los trabajadores que tiene (`manoDeObra`, tanto por uno): un chip «rinde al N %» solo si no llega al 100 %. */
export const chipRinde = (ratio: number | undefined, quienes: string): string =>
  ratio !== undefined && ratio < 1 ? `<span class="obra-chip baja" title="Faltan ${quienes}: rinde al ${Math.floor(ratio * 100)} % de lo que daría con todos">rinde al ${Math.floor(ratio * 100)} %</span>` : '';

/** El ritmo de un extractor o de un pueblo en una barra: llena, lo que da con todos los pesants (`lleno`); en oro, lo que da con los que hay
 * (`ratio`, el `ratioPesants` de la plaza); el resto, en rojo, lo que se pierde por falta de brazos. */
export function barraDeRitmo(lleno: number, ratio: number | undefined): string {
  const r = Math.min(1, Math.max(0, ratio ?? 1));
  const cifra = (n: number): string => String(Number.isInteger(n) || Math.abs(n) >= 10 ? Math.round(n) : Number(n.toFixed(1)));
  return `<span class="prod-ritmo${r < 1 ? ' baja' : ''}"><span class="prod-ritmo-barra" aria-hidden="true"><i style="width:${(r * 100).toFixed(1)}%"></i></span><small><b>${cifra(lleno * r)}</b> de ${cifra(lleno)}/min${r < 1 ? ` · ${Math.floor(r * 100)} %` : ''}</small></span>`;
}

/** Números con separador de miles. */
export const miles = (n: number): string => Math.floor(n).toLocaleString('es-ES');

/** Una carreta de bueyes (la Caravana de Fundación al convocar, las caravanas del Mercado). */
export const ICONO_CARRETA = `<svg viewBox="0 0 40 28" width="40" height="28" aria-hidden="true"><path d="M6 6h22l2 10H4Z" fill="var(--relleno, rgba(205,160,90,0.3))" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 6c1-3 4-4 7-4s5 2 6 4M30 13h8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="11" cy="20" r="5" fill="rgba(20,16,11,0.9)" stroke="currentColor" stroke-width="1.6"/><circle cx="24" cy="20" r="5" fill="rgba(20,16,11,0.9)" stroke="currentColor" stroke-width="1.6"/><path d="M11 15v10M6 20h10M24 15v10M19 20h10" stroke="currentColor" stroke-width="1"/></svg>`;

/** La insignia del rango: un escudo con tantos galones como su rango (1 a 5), del bronce al oro. */
export function insigniaDeRango(rango: number, lado = 26): string {
  const color = rango >= 5 ? '#f1dcae' : rango >= 4 ? '#d8b878' : rango >= 3 ? '#c9a15e' : rango >= 2 ? '#a9793f' : '#8a6a45';
  const galones = Array.from({ length: Math.max(1, Math.min(5, rango)) }, (_, i) => `<path d="M7 ${18.5 - i * 2.8} l5 -2.4 l5 2.4" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round"/>`).join('');
  return `<svg class="merc-insignia" width="${lado}" height="${lado}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L21 5 V12 C21 17 17 20.5 12 22 C7 20.5 3 17 3 12 V5 Z" fill="#14100c" stroke="${color}" stroke-width="1.4"/>${galones}</svg>`;
}
