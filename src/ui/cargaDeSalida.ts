// «Qué cargas en el carro al salir»: de tu almacén personal al salir de un campamento, del almacén de la plaza al salir de tu residencia
// (`salirDelCampamento.carga` / `salirAlMundo.carga`, mapa recurso → cantidad). El carro de una columna nueva admite `LOGISTICA.capacidadCarroPorJugador`
// del backend (copiado: el backend no lo publica antes de que exista la columna; si cambiara, el rechazo del backend lo dice).
import { RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { ayuda } from './ayuda';

export const CAPACIDAD_CARRO_SALIDA = 500;

type Escapar = (valor: string) => string;

/** `disponible`: recurso → lo que puedes sacar (la reserva de trigo de la plaza la comprueba el backend). `de`: de dónde sale, para la explicación.
 * `yaEnCarro`: lo que el héroe ya trae en el carro (`heroe.carro`), que sale con él y ocupa sitio. */
export function htmlCargaDeSalida(disponible: Record<string, number>, de: string, e: Escapar, yaEnCarro: Record<string, number> = {}, valores: Record<string, number> = {}, capacidad = CAPACIDAD_CARRO_SALIDA, titulo = 'Carga del carro'): string {
  // Lo ya elegido (`valores`) se enseña aunque el almacén se haya quedado sin ello: el motor lo comprueba al salir.
  const filas = Object.entries({ ...Object.fromEntries(Object.keys(valores).map((r) => [r, 0])), ...disponible }).filter(([r, n]) => n >= 1 || (valores[r] ?? 0) > 0);
  const ya = Object.entries(yaEnCarro).filter(([, n]) => n >= 1);
  const ocupado = Math.floor(ya.reduce((a, [, n]) => a + n, 0));
  const lleno = (n: number): string => `${Math.min(100, (n / Math.max(1, capacidad)) * 100).toFixed(1)}%`;
  // Fichas como las de la reserva de la Tesorería, con una barra de lo que ocupa el carro (Víctor 2026-12-02: «que parezca la interfaz del juego»).
  return `<div class="carga-carro" data-carga-ocupado="${ocupado}" data-carga-capacidad="${Math.floor(capacidad)}">
    <div class="obra-titulo"><span class="faction-kicker">${e(titulo)}</span><span class="obra-chip" data-carga-total>${ocupado} / ${Math.floor(capacidad)}</span>${ayuda('salida:carga', `Lo que metas en el carro sale contigo, de ${e(de)}. Es lo que llevas para comer o gastar fuera, y lo que se arriesga si pierdes un combate (se pierde la mitad).`)}</div>
    <span class="reserva-barra carga-barra"><i data-carga-barra style="width:${lleno(ocupado)}"></i></span>
    ${ya.length > 0 ? `<div class="carga-ya"><small>Ya lleva</small>${ya.map(([r, n]) => `<span class="conv-caravana-recurso" title="${e(RECURSO_NOMBRE[r] ?? r)}">${RECURSO_ICONO[r] ?? '📦'} ${Math.floor(n)}</span>`).join('')}</div>` : ''}
    ${filas.length === 0
      ? `<p class="asent-lado-nota">No hay nada que cargar en ${e(de)}.</p>`
      : `<div class="carga-rejilla">${filas.map(([r, n]) => `<div class="reserva-ficha carga-ficha${(valores[r] ?? 0) > 0 ? ' con' : ''}">
        <span class="reserva-icono" aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span>
        <span class="reserva-cuerpo"><b>${e(RECURSO_NOMBRE[r] ?? r)}</b><small>hay ${Math.floor(n)}</small></span>
        <input class="form-input" type="number" min="0" max="${Math.max(Math.floor(n), Math.floor(valores[r] ?? 0))}" value="${Math.floor(valores[r] ?? 0)}" data-carga="${e(r)}" aria-label="${e(RECURSO_NOMBRE[r] ?? r)} al carro" />
        ${[10, 50, 100].map((k) => `<button class="carga-todo" type="button" data-carga-mas="${k}" data-carga-de="${e(r)}">+${k}</button>`).join('')}
        <button class="carga-todo" type="button" data-carga-todo="${e(r)}">Todo</button>
      </div>`).join('')}</div>`}
  </div>`;
}

/** Lo que queda en una ficha al sumarle `suma` (`Infinity` es «Todo»): topado a lo que hay (`max`) y a lo que cabe en el carro con lo demás (`otros`). */
export const topeDeCarga = (actual: number, suma: number, max: number, capacidad: number, otros: number): number =>
  Math.max(0, Math.min(actual + suma, max, capacidad - otros));

/** Cablea el total en vivo y los botones +10/+50/+100 y «Todo» (limitados a lo que cabe en el carro); `leerCarga` devuelve el mapa a enviar. */
export function cablearCargaDeSalida(raiz: HTMLElement): void {
  const entradas = Array.from(raiz.querySelectorAll<HTMLInputElement>('input[data-carga]'));
  const total = raiz.querySelector<HTMLElement>('[data-carga-total]');
  const ocupado = Number(raiz.querySelector<HTMLElement>('[data-carga-ocupado]')?.dataset.cargaOcupado ?? 0);
  const capacidad = Number(raiz.querySelector<HTMLElement>('[data-carga-capacidad]')?.dataset.cargaCapacidad ?? CAPACIDAD_CARRO_SALIDA);
  const barra = raiz.querySelector<HTMLElement>('[data-carga-barra]');
  const actualizar = (): void => {
    const suma = ocupado + entradas.reduce((a, i) => a + (Number(i.value) || 0), 0);
    if (total) { total.textContent = `${suma} / ${capacidad}`; total.classList.toggle('excedido', suma > capacidad); }
    if (barra) { barra.style.width = `${Math.min(100, (suma / Math.max(1, capacidad)) * 100).toFixed(1)}%`; barra.classList.toggle('excedido', suma > capacidad); }
    entradas.forEach((i) => i.closest('.carga-ficha')?.classList.toggle('con', (Number(i.value) || 0) > 0));
  };
  entradas.forEach((i) => i.addEventListener('input', actualizar));
  raiz.querySelectorAll<HTMLButtonElement>('[data-carga-todo], [data-carga-mas]').forEach((b) =>
    b.addEventListener('click', () => {
      const entrada = entradas.find((i) => i.dataset.carga === (b.dataset.cargaTodo ?? b.dataset.cargaDe))!;
      const otros = ocupado + entradas.reduce((a, i) => a + (i === entrada ? 0 : Number(i.value) || 0), 0);
      entrada.value = String(topeDeCarga(Number(entrada.value) || 0, b.dataset.cargaMas ? Number(b.dataset.cargaMas) : Infinity, Number(entrada.max), capacidad, otros));
      actualizar();
    })
  );
  actualizar();
}

export function leerCarga(raiz: HTMLElement): Record<string, number> {
  return Object.fromEntries(
    Array.from(raiz.querySelectorAll<HTMLInputElement>('input[data-carga]')).map((i) => [i.dataset.carga!, Number(i.value)] as const).filter(([, n]) => n > 0)
  );
}
