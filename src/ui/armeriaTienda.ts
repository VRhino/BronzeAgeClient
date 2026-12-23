// La tienda de la Armería, en la plaza y en el campamento de mercenarios: el puesto con lo que vende y tu mochila para vender. Las reglas, en `armeria.ts`; su CSS, en `estilos/reclutar.css`.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA } from '../dibujos/dibujos';
import type { ItemInstancia, SlotEquipo } from '../tiposDominio';
import { aperturaPara, grupoEnPlaza, piezasDeTienda, precioDeVenta } from './armeria';
import { cablearPonerla, ponerla } from './baseEquipo';
import { cabezaDeCosa, cifrasDeCosa, cosa, cuantasDe, monedas } from './casillaObjeto';
import { catalogoDeObjetos, fichaDeObjeto, nombreDeClase, type FichaObjeto } from './clasesHeroe';
import type { ContextoPlaza } from './ganchos';
import { miles } from './juegoVisual';
import { casillasDe, cifrasDe, HUECOS, libresEn, nombreDeObjeto, noSePuedePoner } from './objetosHeroe';
import { acto, escapar, lacre } from './piezas';
import { alTocar, mandar, nada, palanca, type Pintado } from './ventanaPlaza';

/** Lo que necesita la Armería: vale igual la de una plaza y la de mentira del campamento. */
export type ContextoArmeria = Pick<ContextoPlaza, 'proyeccion' | 'asentamiento' | 'cuerpo' | 'ejecutar' | 'refrescar'>;

type Tipo = 'arma' | 'armadura' | 'montura';
const TIPOS: [Tipo, string, string][] = [['arma', 'Armas', 'ob-lanza_escudo_redondo'], ['armadura', 'Armaduras', 'ob-torso_media'], ['montura', 'Caballos', 'ob-montura_estepa']];
let lado: 'comprar' | 'vender' = 'comprar';
let tipo: Tipo = 'armadura';
let soloLoQueUso = true;
/** La pieza del puesto o la casilla de la mochila que se mira. */
let elegida: string | number | null = null;
/** Lo que se acaba de comprar y las casillas que ya estaban ocupadas: la nueva es la suya. */
let comprada: { objeto: string; antes: Set<number> } | null = null;
let cuantas = 1;
const soltar = (): void => { elegida = null; comprada = null; cuantas = 1; };

// ── Lo que comparte con la forja ──

const HUECO_ORDEN = HUECOS.map(([h]) => h), PESO_ORDEN = ['ligera', 'media', 'pesada'];
export const huecoDe = (f: FichaObjeto): SlotEquipo => (f.hueco ?? f.tipo) as SlotEquipo;
export const enOrden = (x: FichaObjeto, y: FichaObjeto): number =>
  HUECO_ORDEN.indexOf(huecoDe(x)) - HUECO_ORDEN.indexOf(huecoDe(y)) || PESO_ORDEN.indexOf(x.tipoArmadura ?? '') - PESO_ORDEN.indexOf(y.tipoArmadura ?? '') || (x.tier ?? 0) - (y.tier ?? 0) || x.nombre.localeCompare(y.nombre);
/** ¿La usa tu clase? El arma de la suya, la armadura de un peso que lleva y cualquier caballo. */
export const laUsas = (p: ProyeccionJugador, f: FichaObjeto): boolean => (f.tipo === 'arma' ? f.clase === p.heroe.classDefinitionId : !noSePuedePoner(p.heroe, f.id));
export const seFiltra = (p: ProyeccionJugador, f: FichaObjeto): boolean => soloLoQueUso && !laUsas(p, f);
export const palancaSolo = (): string => `<span class="ra-solo"><b>Solo lo que uso</b>${palanca(soloLoQueUso, 'Solo lo de mi clase', 'data-solo')}</span>`;
export const cablearSolo = (c: ContextoArmeria): void => alTocar(c.cuerpo, 'data-solo', () => { soloLoQueUso = !soloLoQueUso; soltar(); c.refrescar(); });
export const saldo = (p: ProyeccionJugador, fin: string): string => `<div class="ra-saldo">${monedas(p.heroe.monedas ?? 0)}<span class="ra-moch">${fin}</span></div>`;
export const mochila = (p: ProyeccionJugador): string => `${dibujo('misiones')}<b>${p.heroe.inventario.length} de ${casillasDe('mochila')}</b>en la mochila`;
export const cargando = (): string => nada('armeria', 'Un momento', 'Cargando los objetos.');

// ── La tienda ──

/** Todo lo que suma una pieza, para saber si mejora la que llevas. */
function fuerza(x: Pick<ItemInstancia, 'itemDefinitionId' | 'estadisticas'>): number {
  const c = cifrasDe(x), suma = (o: object | undefined): number => Object.values(o ?? {}).reduce((t: number, n) => t + Number(n ?? 0), 0);
  return suma(c.dano) + suma(c.defensa) + (c.salud ?? 0) + (c.vida ?? 0) + (c.galope ?? 0);
}

const BALDA: Record<string, string> = { inicio: 'De pacotilla', recluta: 'Cuero y lino' };
const metalDe = (f: FichaObjeto): string => BALDA[f.metal ?? ''] ?? (f.metal ?? '').replace(/_/g, ' ').replace(/^./, (l) => l.toUpperCase());
const baldaDe = (f: FichaObjeto): string => (f.tipo === 'montura' ? 'Atados en la puerta' : f.tipo === 'armadura' ? `${metalDe(f)}, ${f.tipoArmadura}` : metalDe(f));

function puesto(p: ProyeccionJugador, piezas: FichaObjeto[]): string {
  const baldas = new Map<string, FichaObjeto[]>();
  for (const f of piezas.filter((x) => x.tipo === tipo && !seFiltra(p, x)).sort((x, y) => (x.tier ?? 0) - (y.tier ?? 0) || enOrden(x, y))) baldas.set(baldaDe(f), [...(baldas.get(baldaDe(f)) ?? []), f]);
  if (!baldas.size) return nada('armeria', 'Aquí no hay nada de tu clase', 'Quita «Solo lo que uso» para ver lo demás.');
  return `<div class="ra-puesto"><div class="ra-toldo"></div>${[...baldas].map(([nombre, suyas]) => `<h4>${escapar(nombre)}</h4><div class="ra-balda">${suyas.map((f) => {
    const x = { itemDefinitionId: f.id }, lleva = p.heroe.equipamiento[huecoDe(f)], puesta = lleva?.itemDefinitionId === f.id, usa = laUsas(p, f), mejor = usa && !puesta && (!lleva || fuerza(x) > fuerza(lleva));
    return `<span class="ra-art">${cosa(x, { atributos: `data-mira="${escapar(f.id)}" aria-pressed="${elegida === f.id}"`, alto: 48, velo: !usa, detalle: puesta ? 'La llevas puesta.' : mejor ? 'Mejor que la tuya.' : '' })}${mejor ? '<u class="ra-mej"></u>' : ''}<span class="ra-eti${f.precio > (p.heroe.monedas ?? 0) ? ' ra-caro' : ''}">${puesta ? 'La llevas' : miles(f.precio)}</span></span>`;
  }).join('')}</div>`).join('')}</div>`;
}

function venta(p: ProyeccionJugador): string {
  const lista = [...p.heroe.inventario].sort((a, b) => a.casillaInventario - b.casillaInventario);
  return `<div class="bp-rej">${lista.map((x) => cosa(x, { atributos: `data-mira-mia="${x.casillaInventario}" aria-pressed="${elegida === x.casillaInventario}"`, velo: noSePuedePoner(p.heroe, x.itemDefinitionId) })).join('')}</div>
    <p class="vp-pista">${lista.length ? `Toca algo para venderlo: la tienda paga el ${catalogoDeObjetos()?.ventaPct ?? 50} % de lo que cuesta. Lo que llevas puesto no se vende.` : 'No llevas nada que vender.'}</p>`;
}

/** Frente a qué se compara, o por qué no la llevarías. */
function comparada(p: ProyeccionJugador, f: FichaObjeto): string {
  if (f.tipo !== 'arma' && f.tipo !== 'armadura' && f.tipo !== 'montura') return '';
  const lleva = p.heroe.equipamiento[huecoDe(f)];
  return laUsas(p, f) ? (lleva ? ` Frente a la que llevas: ${escapar(nombreDeObjeto(lleva.itemDefinitionId))}.` : ' Ahora no llevas nada ahí.')
    : f.tipo === 'arma' ? ` <strong>Es de otra clase: ${escapar(nombreDeClase(f.clase ?? '').toLowerCase())}.</strong>` : ` <strong>Tu clase no lleva armadura ${f.tipoArmadura}.</strong>`;
}

const compraHecha = (p: ProyeccionJugador): ItemInstancia | undefined => comprada ? p.heroe.inventario.find((x) => x.itemDefinitionId === comprada!.objeto && !comprada!.antes.has(x.casillaInventario)) : undefined;
/** La pieza de la mochila que se mira: la de la venta o la recién comprada. */
const mia = (p: ProyeccionJugador): ItemInstancia | undefined => (typeof elegida === 'number' ? p.heroe.inventario.find((x) => x.casillaInventario === elegida) : compraHecha(p));

function ficha(p: ProyeccionJugador, enVenta: FichaObjeto[]): string | undefined {
  const x = mia(p), f = x ? fichaDeObjeto(x.itemDefinitionId) : enVenta.find((o) => o.id === elegida);
  if (!f) { soltar(); return undefined; }
  const que = x ?? { itemDefinitionId: f.id }, pone = x && ponerla(p, x, f);
  const pinta = (actos: string): string => `${cabezaDeCosa(que, comparada(p, f))}${cifrasDeCosa(que, laUsas(p, f) ? p.heroe.equipamiento[huecoDe(f)] : null)}${pone?.tropas ?? ''}${pone?.motivo ? `<p class="vp-pista bp-rojo">${escapar(pone.motivo)}</p>` : ''}<div class="bp-act">${actos}</div>`;
  if (x && comprada) return pinta(`<span class="ra-tuya">${lacre('Tuya', 'v')}<span><b>Ya está en tu mochila</b>${pone!.boton ? 'Puedes ponértela ahora.' : ''}</span></span>${pone!.boton}`);
  if (x) {
    const paga = precioDeVenta(f);
    cuantas = Math.min(cuantas, x.cantidad);
    return pinta(`${paga ? cuantasDe(cuantas, x.cantidad) : ''}${paga ? acto(`Vender por ${miles(paga * cuantas)}`, 'data-vende', { id: 'moneda', clase: pone!.boton ? '' : 'fuerte' }) : '<span class="ra-mot">La tienda no lo quiere</span>'}${pone!.boton}`);
  }
  const falta = f.precio - (p.heroe.monedas ?? 0), motivo = libresEn(p.heroe, 'mochila') < 1 ? 'Tu mochila está llena: vende algo o guárdalo en tu almacén' : falta > 0 ? `Te faltan ${miles(falta)} monedas` : '';
  return pinta(`${motivo ? `<span class="ra-mot">${motivo}</span>` : ''}${acto(`Comprar por ${miles(f.precio)}`, 'data-compra', { id: 'moneda', clase: 'fuerte', apagado: Boolean(motivo) })}`);
}

export function htmlTienda({ proyeccion: p, asentamiento: a }: ContextoArmeria): Pintado {
  if (!catalogoDeObjetos()) return { html: cargando() };
  const enVenta = piezasDeTienda(a), tipos = TIPOS.filter(([t]) => enVenta.some((f) => f.tipo === t));
  if (tipos.length && !tipos.some(([t]) => t === tipo)) tipo = tipos[0]![0];
  const sinForja = a.nombre ? (aperturaPara(a, grupoEnPlaza(p, a)).abierta ? '' : `<b>${escapar(a.nombre)} no te deja forjar.</b> Aquí solo compras y vendes.`) : '<b>El campamento no tiene forja</b> y solo vende lo más sencillo. Lo mejor está en las plazas.';
  return {
    html: `${saldo(p, mochila(p))}${sinForja ? `<div class="bp-avi">${dibujoA('candado', 34)}<p>${sinForja}</p></div>` : ''}
      <div class="bp-bolsas ra-lados">${([['comprar', 'Comprar', 'armeria'], ['vender', 'Vender', 'moneda']] as const).map(([id, nombre, dib]) => `<button type="button" data-lado="${id}" aria-pressed="${lado === id}">${dibujoA(dib, 26)}<b>${nombre}</b></button>`).join('')}</div>
      ${lado === 'vender' ? venta(p) : `<div class="ra-filtro">${tipos.map(([t, nombre, dib]) => `<button type="button" data-tipo="${t}" aria-pressed="${tipo === t}"><span style="--metal:#dd7a40">${dibujoA(dib, 30)}</span><span>${nombre}</span></button>`).join('')}${tipo === 'montura' ? '' : palancaSolo()}</div>${puesto(p, enVenta)}`}`,
    ficha: elegida === null ? undefined : ficha(p, enVenta),
  };
}

export function cablearTienda(c: ContextoArmeria): void {
  const { cuerpo, proyeccion: p } = c, haz = (cambio: () => void): void => { cambio(); c.refrescar(); };
  const mirar = (x: string | number): void => haz(() => { const otra = elegida !== x; soltar(); if (otra) elegida = x; });
  alTocar(cuerpo, 'data-lado', (v) => haz(() => { lado = v as typeof lado; soltar(); }));
  alTocar(cuerpo, 'data-tipo', (v) => haz(() => { tipo = v as Tipo; soltar(); }));
  alTocar(cuerpo, 'data-mira', mirar);
  alTocar(cuerpo, 'data-mira-mia', (n) => mirar(Number(n)));
  alTocar(cuerpo, 'data-ficha-x', () => haz(soltar));
  alTocar(cuerpo, 'data-cuantas', (n) => haz(() => { cuantas = Number(n); }));
  alTocar(cuerpo, 'data-compra', async (_v, b) => {
    const compra = { objeto: String(elegida), antes: new Set(p.heroe.inventario.map((x) => x.casillaInventario)) };
    if (await mandar(c, b, 'comprarObjeto', { objeto: compra.objeto }) && elegida === compra.objeto) haz(() => { comprada = compra; });
  });
  alTocar(cuerpo, 'data-vende', async (_v, b) => { if (await mandar(c, b, 'venderObjeto', { casilla: elegida, cantidad: cuantas })) haz(() => { cuantas = 1; }); });
  cablearPonerla(c, () => mia(p)!, () => haz(soltar));
  cablearSolo(c);
}
