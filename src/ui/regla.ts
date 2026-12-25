// Una cantidad que se elige arrastrando, con su − y su + y su casilla para escribirla. Mientras se arrastra solo cambian las partes `vivo` de la ventana; al soltarla se repinta entera.
import { escapar } from './piezas';

/** Lo que vale, entre qué se arrastra (`hasta`: lo más que se puede escribir, si es más) y dónde se apunta. */
export interface Regla { vale: number; min: number; max: number; hasta?: number; poner: (n: number) => void }

const llena = ({ vale, min, max }: Regla): number => (max > min ? Math.min(100, ((vale - min) / (max - min)) * 100) : 100);

export const htmlRegla = (id: string, imagen: string, nombre: string, r: Regla, paso = 10): string =>
  `<div class="me-regla">${imagen}<button type="button" data-regla-mas="${id}:-${paso}" aria-label="Quitar ${paso}">−</button><input type="range" data-regla="${id}" min="${r.min}" max="${r.max}" value="${r.vale}" style="--l:${llena(r)}%" aria-label="${escapar(nombre)}"><button type="button" data-regla-mas="${id}:${paso}" aria-label="Poner ${paso}">+</button><input type="text" inputmode="numeric" data-regla="${id}" data-escrita value="${r.vale}" aria-label="${escapar(nombre)}, escrito"></div>`;

/** Lo que cambia al arrastrar una regla; `id`, distinto para cada parte. */
export const vivo = (id: string, html: string): string => `<div data-vivo="${id}">${html}</div>`;

/** `reglas`: las que hay, con lo que valen ahora; `html`: la ventana con lo que valen ahora. */
export function cablearReglas(cuerpo: HTMLElement, reglas: () => Record<string, Regla | undefined>, html: () => string, refrescar: () => void): void {
  const poner = (id: string, n: number): void => {
    const r = reglas()[id];
    if (r) r.poner(Math.max(r.min, Math.min(Math.max(r.max, r.hasta ?? 0), Math.round(n) || 0)));
  };
  cuerpo.querySelectorAll<HTMLInputElement>('[data-regla]').forEach((campo) => {
    campo.addEventListener('input', () => {
      poner(campo.dataset.regla!, Number(campo.value.replace(/\D/g, '')));
      const nueva = document.createElement('template'), ahora = reglas();
      nueva.innerHTML = html();
      cuerpo.querySelectorAll<HTMLElement>('[data-vivo]').forEach((x) => { const y = nueva.content.querySelector(`[data-vivo="${x.dataset.vivo}"]`); if (y) x.innerHTML = y.innerHTML; });
      cuerpo.querySelectorAll<HTMLInputElement>('[data-regla]').forEach((x) => {
        const r = ahora[x.dataset.regla!];
        if (!r) return;
        x.max = String(r.max);
        if (x !== campo) x.value = String(r.vale);
        x.style.setProperty('--l', `${llena(r)}%`);
      });
    });
    campo.addEventListener('change', refrescar);
  });
  cuerpo.querySelectorAll<HTMLElement>('[data-regla-mas]').forEach((b) => b.addEventListener('click', () => {
    const [id, mas] = b.dataset.reglaMas!.split(':') as [string, string], r = reglas()[id];
    if (!r) return;
    poner(id, (r.vale === 1 && Number(mas) > 1 ? 0 : r.vale) + Number(mas));
    refrescar();
  }));
}
