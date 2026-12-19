// «Qué cargas en el carro al salir»: de tu almacén personal al salir de un campamento, del almacén de la plaza al salir de tu residencia
// (`salirDelCampamento.carga` / `salirAlMundo.carga`, mapa recurso → cantidad). El carro de una columna nueva admite `LOGISTICA.capacidadCarroPorJugador`
// del backend (copiado: el backend no lo publica antes de que exista la columna; si cambiara, el rechazo del backend lo dice).
import { RECURSO_COLOR, RECURSO_ICONO, RECURSO_NOMBRE } from '../paletas';
import { ayuda } from './ayuda';

export const CAPACIDAD_CARRO_SALIDA = 500;

type Escapar = (valor: string) => string;

/** Modo «al momento» (la ventana Almacén): cada flecha manda su orden al motor en vez de quedar pendiente hasta salir. Lo que limita al almacén de ese sitio:
 * `hueco` lo que aún cabe de `r` en él, `motivoSacar` por qué no se saca nada (cerrado) y `motivoDejar` por qué no se deja `r`; los tres se leen de `SitioAlmacen`. */
export interface AlMomento { hueco: (r: string) => number; motivoSacar: string | null; motivoDejar: (r: string) => string | null }

/** `disponible`: recurso → lo que puedes sacar (la reserva de trigo de la plaza la comprueba el backend). `de`: de dónde sale, para la explicación.
 * `yaEnCarro`: lo que el héroe ya trae en el carro (`heroe.carro`), que sale con él y ocupa sitio. `dejable`: lo que ya lleva puede bajar a la plaza (`dejarEnPlaza`). `vaciable`: en el campamento solo se puede vaciar el carro entero (`vaciarCarro`).
 * Dos lados (almacén | carro), una fila por recurso con flechas; lo que se sube queda pendiente en un `input[data-carga]` oculto hasta salir, o con `alMomento` se manda al momento. */
export function htmlCargaDeSalida(disponible: Record<string, number>, de: string, e: Escapar, yaEnCarro: Record<string, number> = {}, valores: Record<string, number> = {}, capacidad = CAPACIDAD_CARRO_SALIDA, titulo = 'Carga del carro', dejable = false, vaciable = false, alMomento?: AlMomento): string {
  // Lo ya elegido (`valores`) se enseña aunque el almacén se haya quedado sin ello: el motor lo comprueba al salir. Y lo que ya lleva, para poder devolverlo.
  const ya = Object.fromEntries(Object.entries(yaEnCarro).filter(([, n]) => n >= 1).map(([r, n]) => [r, Math.floor(n)]));
  const hay = (r: string): number => Math.floor(disponible[r] ?? 0);
  const filas = [...new Set([...Object.keys(disponible), ...Object.keys(valores), ...Object.keys(ya)])].filter((r) => hay(r) >= 1 || (valores[r] ?? 0) > 0 || ya[r]);
  const ocupado = Object.values(ya).reduce((a, n) => a + n, 0);
  const pendiente = (r: string): number => Math.floor(valores[r] ?? 0);
  const libre = Math.max(0, Math.floor(capacidad) - ocupado - filas.reduce((a, r) => a + pendiente(r), 0));
  const nombre = (r: string): string => e(RECURSO_NOMBRE[r] ?? r);
  const motivoBaja = (r: string): string | null => (vaciable ? 'En el campamento solo se vacía el carro entero' : alMomento?.motivoDejar(r) ?? null);
  const huecoDe = (r: string): number => Math.max(0, Math.floor(alMomento?.hueco(r) ?? Infinity));
  const flecha = (paso: string, txt: string, tit: string): string => {
    // shortcut: devolver por recurso en el campamento necesita una orden nueva del motor (solo existe `vaciarCarro`, que vacía todo), cuando exista se quita `vaciable`.
    return `<button class="carga-todo" type="button" data-carga-paso="${paso}" title="${tit}" aria-label="${tit}">${txt}</button>`;
  };
  const lado = (lado: string, r: string, cuerpo: string): string => `<div class="reserva-ficha carga-lado" draggable="true" data-carga-lado="${lado}" data-carga-recurso="${e(r)}"><span class="reserva-icono" aria-hidden="true">${RECURSO_ICONO[r] ?? '📦'}</span><span class="reserva-cuerpo">${cuerpo}</span></div>`;
  return `<div class="carga-carro" data-carga-ocupado="${ocupado}" data-carga-capacidad="${Math.floor(capacidad)}" data-carga-dejable="${dejable ? 1 : 0}" data-carga-vaciable="${vaciable ? 1 : 0}">
    <div class="obra-titulo"><span class="faction-kicker">${e(titulo)}</span><span class="obra-chip" data-carga-total>${ocupado + filas.reduce((a, r) => a + pendiente(r), 0)} / ${Math.floor(capacidad)}</span>${alMomento
      ? ayuda('puerta:almacen', 'Cada flecha pasa bienes al momento entre el almacén y el carro (‹ › de 10 en 10, « » todo lo que se pueda).')
      : ayuda('salida:carga', `Lo que metas en el carro sale contigo, de ${e(de)}. Es lo que llevas para comer o gastar fuera, y lo que se arriesga si pierdes un combate (se pierde la mitad).`)}</div>
    <div class="carga-tira" data-carga-tira>${filas.map((r) => `<span data-carga-seg="${e(r)}" style="--c:${RECURSO_COLOR[r] ?? '#a9793f'}" title="${nombre(r)}"></span>`).join('')}<span class="libre" data-carga-libre>${libre}</span></div>
    ${filas.length === 0
      ? `<p class="asent-lado-nota">No hay nada que cargar en ${e(de)}.</p>`
      : `<div class="carga-doble"><span class="carga-colcab">${e(de.replace(/^el /, '').replace(/^./, (c) => c.toUpperCase()))}</span><span></span><span class="carga-colcab">${titulo === 'Carga del carro' || alMomento ? 'Tu carro' : 'Lo que lleva'}</span>
        ${filas.map((r) => `<div class="carga-fila" data-carga-fila="${e(r)}" data-hay="${hay(r)}" data-ya="${ya[r] ?? 0}"${alMomento && Number.isFinite(alMomento.hueco(r)) ? ` data-hueco="${huecoDe(r)}"` : ''}${alMomento?.motivoSacar ? ` data-motivo-sube="${e(alMomento.motivoSacar)}"` : ''}${motivoBaja(r) ? ` data-motivo-baja="${e(motivoBaja(r)!)}"` : ''}>
          ${lado('almacen', r, `<b>${nombre(r)}</b><small data-carga-hay>hay ${Math.max(0, hay(r) - pendiente(r))}</small>`)}
          <span class="carga-flechas">${flecha('nada', '«', 'Devolver todo')}${flecha('-10', '‹', 'Devolver 10')}${flecha('10', '›', 'Cargar 10')}${flecha('todo', '»', 'Cargar todo lo que quepa')}</span>
          ${lado('carro', r, `<b data-carga-cant>${(ya[r] ?? 0) + pendiente(r)}</b><small>${nombre(r)}</small>`)}
          <input type="hidden" min="0" max="${Math.max(hay(r), pendiente(r))}" value="${pendiente(r)}" data-carga="${e(r)}" />
        </div>`).join('')}</div>
      ${vaciable && Object.keys(ya).length > 0 ? '<button class="btn-secondary carga-vaciar" type="button" data-carga-vaciar title="En el campamento solo se vacía el carro entero">↩ Vaciar el carro en tu almacén</button>' : ''}
      <p class="asent-lado-nota">Arrastra una ficha al otro lado o usa las flechas (‹ › de 10 en 10, « » todo lo que se pueda).</p>`}
  </div>`;
}

/** Lo que lleva un carro, solo para verlo: el título con «lleva / cabe» y la tira de colores de la pieza de arriba (sin flechas ni filas). */
export function htmlTiraDeCarga(lleva: Record<string, number>, capacidad: number, titulo: string, e: Escapar): string {
  const filas = Object.entries(lleva).filter(([, n]) => n >= 1).map(([r, n]) => [r, Math.floor(n)] as const);
  const total = filas.reduce((a, [, n]) => a + n, 0), libre = Math.max(0, Math.floor(capacidad) - total);
  return `<div class="carga-carro"><div class="obra-titulo"><span class="faction-kicker">${e(titulo)}</span><span class="obra-chip">${total} / ${Math.floor(capacidad)}</span></div>
    <div class="carga-tira">${filas.map(([r, n]) => `<span style="--c:${RECURSO_COLOR[r] ?? '#a9793f'};flex:${n}" title="${e(RECURSO_NOMBRE[r] ?? r)}: ${n}">${n >= 40 ? RECURSO_ICONO[r] ?? '' : ''}</span>`).join('')}<span class="libre" style="flex:${libre}"${libre < 1 ? ' hidden' : ''}>${libre > 60 ? `Caben ${libre}` : ''}</span></div></div>`;
}

/** Paso de una flecha: «todo» y «nada» son infinitos. */
const paso = (v: string): number => (v === 'todo' ? Infinity : v === 'nada' ? -Infinity : Number(v));

/** Lo que queda en una ficha al sumarle `suma` (`Infinity` es «Todo»): topado a lo que hay (`max`) y a lo que cabe en el carro con lo demás (`otros`). */
export const topeDeCarga = (actual: number, suma: number, max: number, capacidad: number, otros: number): number =>
  Math.max(0, Math.min(actual + suma, max, capacidad - otros));

/** Cablea las flechas y el arrastre (limitados a lo que hay y a lo que cabe en el carro) y mantiene al día los dos lados, el total y la tira; `leerCarga` devuelve el mapa a enviar.
 * `vaciar`: el botón del campamento, que manda el carro entero al almacén personal al momento. `dejar`: lo que hace bajar a la plaza lo que el carro ya lleva (se manda al momento, no al salir); lo pendiente de subir se quita sin más.
 * `cargar`: el modo «al momento» de la ventana Almacén, donde subir también se manda al momento en vez de quedar pendiente. */
export function cablearCargaDeSalida(raiz: HTMLElement, dejar?: (recurso: string, cantidad: number) => void | Promise<void>, vaciar?: () => void | Promise<void>, cargar?: (recurso: string, cantidad: number) => void | Promise<void>): void {
  const filas = Array.from(raiz.querySelectorAll<HTMLElement>('[data-carga-fila]'));
  const total = raiz.querySelector<HTMLElement>('[data-carga-total]');
  const ocupado = Number(raiz.querySelector<HTMLElement>('[data-carga-ocupado]')?.dataset.cargaOcupado ?? 0);
  const capacidad = Number(raiz.querySelector<HTMLElement>('[data-carga-capacidad]')?.dataset.cargaCapacidad ?? CAPACIDAD_CARRO_SALIDA);
  const dejable = !!dejar && raiz.querySelector<HTMLElement>('[data-carga-dejable]')?.dataset.cargaDejable === '1';
  const entrada = (f: HTMLElement): HTMLInputElement => f.querySelector<HTMLInputElement>('input[data-carga]')!;
  const pendiente = (f: HTMLElement): number => Number(entrada(f).value) || 0;
  const actualizar = (): void => {
    const suma = ocupado + filas.reduce((a, f) => a + pendiente(f), 0);
    const libre = Math.max(0, capacidad - suma);
    if (total) { total.textContent = `${suma} / ${capacidad}`; total.classList.toggle('excedido', suma > capacidad); }
    filas.forEach((f) => {
      const pend = pendiente(f), ya = Number(f.dataset.ya), enAlmacen = Number(f.dataset.hay) - pend;
      f.querySelector('[data-carga-hay]')!.textContent = `hay ${Math.max(0, enAlmacen)}`;
      f.querySelector('[data-carga-cant]')!.textContent = String(ya + pend);
      f.querySelector('[data-carga-lado="carro"]')?.classList.toggle('con', ya + pend > 0);
      const sube = enAlmacen < 1 || libre < 1 || !!f.dataset.motivoSube, baja = !!f.dataset.motivoBaja || (pend < 1 && !(dejable && ya >= 1 && huecoDe(f) >= 1));
      f.querySelectorAll<HTMLButtonElement>('[data-carga-paso]').forEach((b) => {
        const sentido = paso(b.dataset.cargaPaso!) > 0;
        b.disabled = sentido ? sube : baja;
        const motivo = sentido ? f.dataset.motivoSube : f.dataset.motivoBaja;
        b.title = b.disabled && motivo ? motivo : b.getAttribute('aria-label')!;
      });
      const seg = raiz.querySelector<HTMLElement>(`[data-carga-seg="${CSS.escape(f.dataset.cargaFila!)}"]`);
      if (seg) { seg.hidden = ya + pend < 1; seg.style.flex = String(ya + pend); seg.textContent = ya + pend >= 40 ? (f.querySelector('.reserva-icono')?.textContent ?? '') : ''; }
    });
    const hueco = raiz.querySelector<HTMLElement>('[data-carga-libre]');
    if (hueco) { hueco.style.flex = String(libre); hueco.textContent = libre > 60 ? `Caben ${libre}` : ''; hueco.hidden = libre < 1; }
  };
  const huecoDe = (f: HTMLElement): number => Number(f.dataset.hueco ?? Infinity);
  /** Manda una orden al momento: los botones se apagan mientras tanto y `actualizar` los pone como toque (si el servidor la rechaza, el que llama enseña el error). */
  let enVuelo = false; // el arrastre no pasa por los botones apagados: una orden cada vez
  const mandar = (f: HTMLElement, orden: (recurso: string, cantidad: number) => void | Promise<void>, n: number): void => {
    if (n < 1 || enVuelo) return;
    enVuelo = true;
    raiz.querySelectorAll<HTMLButtonElement>('[data-carga-paso]').forEach((b) => { b.disabled = true; });
    // si al volver la orden ya se repintó la ventana (filas nuevas con lo de ahora), estos datos son viejos: no se toca la tira nueva
    void Promise.resolve(orden(f.dataset.cargaFila!, n)).finally(() => { enVuelo = false; if (f.isConnected) actualizar(); });
  };
  const subir = (f: HTMLElement, k: number): void => {
    if (cargar) { mandar(f, cargar, Math.min(k, Number(f.dataset.hay), Math.max(0, capacidad - ocupado))); return; }
    const otros = ocupado + filas.reduce((a, x) => a + (x === f ? 0 : pendiente(x)), 0);
    fijar(f, topeDeCarga(pendiente(f), k, Number(entrada(f).max), capacidad, otros));
  };
  const bajar = (f: HTMLElement, k: number): void => {
    const quita = Math.min(k, pendiente(f));
    fijar(f, pendiente(f) - quita);
    if (dejable) mandar(f, dejar!, Math.min(k - quita, Number(f.dataset.ya), huecoDe(f)));
  };
  const fijar = (f: HTMLElement, n: number): void => {
    if (n === pendiente(f)) return;
    entrada(f).value = String(n);
    entrada(f).dispatchEvent(new Event('change'));
    actualizar();
  };
  const mover = (f: HTMLElement, k: number): void => (k > 0 ? subir(f, k) : bajar(f, -k));
  filas.forEach((f) => {
    f.querySelectorAll<HTMLButtonElement>('[data-carga-paso]').forEach((b) => b.addEventListener('click', () => mover(f, paso(b.dataset.cargaPaso!))));
    f.querySelectorAll<HTMLElement>('[data-carga-lado]').forEach((l) => l.addEventListener('dragstart', (ev) => ev.dataTransfer?.setData('text/plain', `${f.dataset.cargaFila}|${l.dataset.cargaLado}`)));
  });
  raiz.querySelector<HTMLElement>('.carga-doble')?.addEventListener('dragover', (ev) => ev.preventDefault());
  raiz.querySelector<HTMLElement>('.carga-doble')?.addEventListener('drop', (ev) => {
    const [r, desde] = (ev.dataTransfer?.getData('text/plain') ?? '').split('|');
    const hacia = (ev.target as HTMLElement).closest<HTMLElement>('[data-carga-lado]')?.dataset.cargaLado;
    const f = filas.find((x) => x.dataset.cargaFila === r);
    if (f && hacia && hacia !== desde) { ev.preventDefault(); mover(f, hacia === 'carro' ? Infinity : -Infinity); }
  });
  raiz.querySelector<HTMLButtonElement>('[data-carga-vaciar]')?.addEventListener('click', (ev) => {
    const b = ev.currentTarget as HTMLButtonElement;
    b.disabled = true;
    void Promise.resolve(vaciar?.()).finally(() => { b.disabled = false; if (b.isConnected) actualizar(); });
  });
  actualizar();
}

export function leerCarga(raiz: HTMLElement): Record<string, number> {
  return Object.fromEntries(
    Array.from(raiz.querySelectorAll<HTMLInputElement>('input[data-carga]')).map((i) => [i.dataset.carga!, Number(i.value)] as const).filter(([, n]) => n > 0)
  );
}
