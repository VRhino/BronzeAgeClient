// Piezas comunes de la ventana de la plaza con «Subir de nivel», «Fundación» y «Población» (maquetas cerradas con Víctor el 2026-12-13, en estilo bronce y
// greca): la cabecera con el escudo de la Facción y el medallón del nivel, las barras de bronce con puntas y el sello de ✓ ✗ ?. Su CSS: `estilos/ventanaNivel.css`.
import { medallonNivel } from './juegoVisual';

type Escapar = (valor: string) => string;

/** Las pestañas de la ventana, en el orden en que salen (la de Fundación solo para quien reside en la plaza). */
export const PESTANAS_NIVEL = { subir: 'Subir de nivel', fundacion: 'Fundación', poblacion: 'Población' } as const;

/**
 * Una barra de bronce con puntas, como la de la nutrición de la barra de arriba: `fraccion` de 0 a 1, verde si `bien` y roja si no. Los ids del SVG salen de
 * sus propios datos (no de un contador) para que el HTML sea el mismo en cada repintado y el sondeo no lo rehaga.
 */
export function barraBronce(fraccion: number, bien: boolean): string {
  const f = Math.max(0, Math.min(1, Number.isFinite(fraccion) ? fraccion : 0));
  const id = `bb${Math.round(f * 1000)}${bien ? 'v' : 'r'}`;
  const W = 150, H = 12, T = H / 2, y0 = 2, y1 = y0 + H, G = 2.2;
  const forma = `M0 ${y0 + T} L${T} ${y0} H${W - T} L${W} ${y0 + T} L${W - T} ${y1} H${T} Z`;
  return `<svg class="vn-barra" viewBox="-2 0 ${W + 4} 16" width="${W + 4}" height="16" aria-hidden="true"><defs><clipPath id="${id}c"><path d="${forma}"/></clipPath><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1d49a"/><stop offset=".45" stop-color="#b98a48"/><stop offset="1" stop-color="#6b4a29"/></linearGradient></defs><path d="${forma}" fill="#140d07"/><g clip-path="url(#${id}c)"><rect x="0" y="${y0}" width="${(f * W).toFixed(1)}" height="${H}" fill="${bien ? '#5fae5a' : '#c8402f'}"/><rect x="0" y="${y0}" width="${W}" height="${H / 2}" fill="#fff" opacity=".18"/></g><path d="${forma}" fill="none" stroke="#2a1608" stroke-width="${G + 1}"/><path d="${forma}" fill="none" stroke="url(#${id}b)" stroke-width="${G}"/></svg>`;
}

/** El sello redondo de bronce de un requisito: ✓ cumplido, ✗ no cumplido, ? lo comprueba el servidor. */
export function htmlSello(ok: boolean | null): string {
  return `<span class="vn-sello ${ok === null ? 'serv' : ok ? 'ok' : 'falta'}" aria-hidden="true">${ok === null ? '?' : ok ? '✓' : '✗'}</span>`;
}

export interface CabeceraNivel { escudo: string; nombre: string; faccion: string; nivel: number }

/** La cabecera de la ventana: el escudo de la Facción, el nombre de la plaza con «Facción · plaza de nivel N» y el medallón del nivel. */
export function htmlCabeceraNivel(c: CabeceraNivel, esc: Escapar): string {
  return `<span class="vn-escudo">${c.escudo}</span><span class="vn-cab-texto"><h2>${esc(c.nombre)}</h2><small>${esc(c.faccion)} · plaza de nivel ${c.nivel}</small></span>${medallonNivel(c.nivel, '', `Plaza de nivel ${c.nivel}`)}`;
}

/** El pie de una placa que es el botón entero (carreta o icono entre dos filos de bronce). */
export function htmlPieDePlaca(atributos: string, icono: string, texto: string, apagado = false): string {
  return `<button class="vn-pie-placa" type="button" ${atributos}${apagado ? ' disabled' : ''}><i></i>${icono}<span>${texto}</span><i></i></button>`;
}
