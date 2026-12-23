// Los objetos del héroe dibujados: la casilla del color de su tier, su cabecera y sus cifras, que son las mismas en Tu base, la Armería y el Séquito. Su CSS, en `estilos/base.css`.
import { dibujo, dibujoA, medidaDe } from '../dibujos/dibujos';
import type { ItemInstancia } from '../tiposDominio';
import { fichaDeObjeto, nombreDeClase, NOMBRE_DE_ATRIBUTO, type AtributoDeClase, type FichaObjeto, type PorTipoDeGolpe } from './clasesHeroe';
import { textoDeTier } from './fichaCombate';
import { miles } from './juegoVisual';
import { cifrasDe, HUECOS, nombreDeObjeto, rarezaDeObjeto, textoDeEfecto } from './objetosHeroe';
import { escapar, letrero } from './piezas';
import { cifra } from './ventanaPlaza';

type Cosa = Pick<ItemInstancia, 'itemDefinitionId' | 'estadisticas'> & { cantidad?: number; itemInstanceId?: string };

const COLOR_DE_METAL: Record<string, string> = { cobre: '#dd7a40', hierro_temprano: '#8f939c', bronce: '#e6b04e', hierro: '#b9c3cd', bronce_laminado: '#f3cd6a', acero: '#e3ecf2' };

/** El dibujo de un objeto para un hueco de `alto`: el mismo para todos sus metales, con el color del suyo. */
export function dibujoDeObjeto(id: string, alto: number): string {
  const metal = fichaDeObjeto(id)?.metal ?? '', color = COLOR_DE_METAL[metal], d = `ob-${color ? id.replace(`_${metal}`, '') : id}`, [ancho, suAlto] = medidaDe(d);
  return `<span class="bp-ob"${color ? ` style="--metal:${color}"` : ''}>${dibujoA(d, alto * Math.min(1, (1.12 * suAlto) / ancho))}</span>`;
}

const tierDe = (id: string): number => fichaDeObjeto(id)?.tier ?? 0;
const interior = (x: Cosa, alto: number, velo = false): string =>
  `${dibujoDeObjeto(x.itemDefinitionId, alto)}${(x.cantidad ?? 1) > 1 ? `<b>${miles(x.cantidad!)}</b>` : ''}${x.itemInstanceId ? '<u></u>' : ''}${velo ? '<s></s>' : ''}<span class="bp-re">${'<i></i>'.repeat(tierDe(x.itemDefinitionId))}</span>`;

/** Un objeto en su casilla, con su letrero. Con `atributos` se puede tocar; `velo`: la clase del héroe no lo lleva. */
export function cosa(x: Cosa, { atributos = '', alto = 44, clase = '', detalle = '', velo = false }: { atributos?: string; alto?: number; clase?: string; detalle?: string; velo?: boolean } = {}): string {
  const id = x.itemDefinitionId, tier = tierDe(id), clases = `class="bp-cosa con-ti ${rarezaDeObjeto(id)} ${clase}"${letrero(nombreDeObjeto(id), [tier ? textoDeTier(tier) : '', velo ? 'Tu clase no la lleva.' : '', detalle].filter(Boolean))}`;
  return atributos ? `<button type="button" ${clases} ${atributos}>${interior(x, alto, velo)}</button>` : `<span ${clases} tabindex="0">${interior(x, alto, velo)}</span>`;
}

const METAL: Record<string, string> = { inicio: 'de pacotilla', recluta: 'de recluta' };
/** Qué es: «Torso, armadura pesada de bronce.», «Lanza y escudo redondo de cobre.», «Montura.» o lo que hace. */
function queEs(f: FichaObjeto): string {
  const metal = f.metal ? ` ${METAL[f.metal] ?? `de ${f.metal.replace(/_/g, ' ')}`}` : '';
  switch (f.tipo) {
    case 'arma': return `${nombreDeClase(f.clase ?? '')}${metal}.`;
    case 'armadura': return `${HUECOS.find(([h]) => h === f.hueco)?.[1] ?? ''}, armadura ${f.tipoArmadura}${metal}.`;
    case 'montura': return 'Montura.';
    case 'material': return f.id === 'crisol' ? 'Se gasta al forjar.' : `Sirve para forjar una pieza de tier ${f.tier}.`;
    case 'vale': return 'Paga entera la firma de un contrato de mercenario de los días de su nombre.';
    default: return textoDeEfecto(f);
  }
}

/** La cabecera de la ficha de un objeto: en grande, su nombre, su tier y qué es; `mas`, lo que haya que añadir (HTML). */
export function cabezaDeCosa(x: Cosa, mas = ''): string {
  const id = x.itemDefinitionId, f = fichaDeObjeto(id), tier = tierDe(id);
  return `<div class="bp-fc"><span class="bp-cosa bp-gra con-ti ${rarezaDeObjeto(id)}">${interior({ ...x, cantidad: 1 }, 62)}</span><span><b>${escapar(nombreDeObjeto(id))}</b>${tier ? `<em class="bp-ti con-ti ${rarezaDeObjeto(id)}">${escapar(textoDeTier(tier))}</em>` : ''}${x.itemInstanceId ? '<em class="bp-ti bp-fo">Forjada</em>' : ''}<small>${f ? escapar(queEs(f)) : ''}${mas}</small></span></div>`;
}

export const ATRIBUTOS: readonly AtributoDeClase[] = ['fuerza', 'destreza', 'armadura', 'vitalidad'];
export const GOLPES: readonly [keyof PorTipoDeGolpe, string, string][] = [['perforante', 'punta', 'Punta'], ['cortante', 'filo', 'Filo'], ['contundente', 'golpe', 'Golpe']];

/** Las cifras de una pieza, cada una con su dibujo; `frente`, la que llevas puesta: dice cuánto gana o pierde. */
export function cifrasDeCosa(x: Cosa, frente?: Cosa | null): string {
  const c = cifrasDe(x), d = frente ? cifrasDe(frente) : null;
  const una = (id: string, nombre: string, valor = 0, otro = 0): string => {
    if (!valor && !otro) return '';
    const va = Math.round((valor - otro) * 10) / 10;
    return `<span>${dibujoA(id, 24)}<b>${cifra(valor)}</b>${nombre}${d && va ? `<em class="${va > 0 ? 'si' : 'no'}">${va > 0 ? '▲' : '▼'}${cifra(Math.abs(va))}</em>` : ''}</span>`;
  };
  return `<div class="bp-cif">${[
    ...GOLPES.map(([g, id, n]) => una(id, n, c.dano?.[g], d?.dano?.[g])), ...GOLPES.map(([g, , n]) => una('objetivo', `Atraviesa, ${n.toLowerCase()}`, c.penetracion?.[g], d?.penetracion?.[g])),
    ...GOLPES.map(([g, id, n]) => una(id, `Contra ${n.toLowerCase()}`, c.defensa?.[g], d?.defensa?.[g])), una('vitalidad', 'Salud', c.salud, d?.salud),
    ...ATRIBUTOS.map((a) => una(a, NOMBRE_DE_ATRIBUTO[a], c.atributos?.[a], d?.atributos?.[a])),
    una('vitalidad', 'Vida', c.vida, d?.vida), una('ob-montura_tiro', 'Al trote', c.trote, d?.trote), una('ob-montura_tiro', 'Al galope', c.galope, d?.galope), una('fuerza', 'Aguante', c.aguante, d?.aguante),
  ].join('')}</div>`;
}

/** Monedas del héroe; `falta`, en rojo. */
export const monedas = (n: number, falta = false): string => `<span class="bp-mon${falta ? ' no' : ''}"${letrero('Monedas')}>${dibujo('moneda')}${miles(n)}</span>`;
/** Una barra llena hasta `parte` (de 0 a 1). `tono`: `r` roja, `o` de oro. */
export const barra = (parte: number, tono: '' | 'r' | 'o' = ''): string => `<span class="bp-bar ${tono}" style="--l:${Math.round(Math.max(0, Math.min(1, parte)) * 100)}%"></span>`;

/** Cuántas de una pila: − n + y «Todas»; `data-cuantas` lleva el número nuevo. */
export const cuantasDe = (n: number, tope: number): string => (tope <= 1 ? '' : `<span class="vp-cantidad"><button type="button" data-cuantas="${n - 1}" aria-label="Una menos"${n > 1 ? '' : ' disabled'}>−</button><output>${miles(n)}</output><button type="button" data-cuantas="${n + 1}" aria-label="Una más"${n < tope ? '' : ' disabled'}>+</button><button type="button" class="bp-todas" data-cuantas="${tope}"${n < tope ? '' : ' disabled'}>Todas</button></span>`);
