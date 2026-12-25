// Los encargos en el mapa grande: sus papeles, en la carta de lo que piden, y pedir ayuda para lo que se toca.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoEn } from '../dibujos/dibujos';
import type { Seleccion } from '../mapa/cosas';
import type { TipoEncargo } from '../tiposDominio';
import type { Ejecutar } from './panelCarro';
import { cinta } from './piezas';
import { cablearPapeles, papel } from './tablon';
import { abiertos, blancoDelEncargo, blancosDe, encargosDelMapa, objetivoDe, pides, tablonDeFaccion, tablonDePlaza, type DuenoTablon } from './tablonLogica';
import { alTocar } from './ventanaPlaza';

export interface Ayuda { d: DuenoTablon; tipo: TipoEncargo; id: string }
/** Lo que pedirías para lo tocado y en qué tablón, si tu cargo lo pide: lo que le falta o, si no le falta nada, que lo guarden, lo escolten o lo ataquen. */
export function ayudaPara(p: ProyeccionJugador, sel: Seleccion): Ayuda | undefined {
  const id = objetivoDe(p, sel);
  for (const d of [tablonDePlaza(p), tablonDeFaccion(p)]) {
    if (!d || abiertos(d) >= d.tablon.abiertosMaximo) continue;
    const l = pides(p, d).flatMap((tipo) => { const b = blancosDe(p, d, tipo).find((x) => x.id === id); return b ? [{ tipo, falta: Object.keys(b.falta).length > 0 }] : []; });
    const mejor = l.find((x) => x.falta) ?? l.find((x) => x.tipo !== 'material' && x.tipo !== 'porte') ?? l[0];
    if (mejor) return { d, tipo: mejor.tipo, id };
  }
  return undefined;
}

export function htmlDeEncargos(p: ProyeccionJugador, sel: Seleccion): string {
  const id = objetivoDe(p, sel), l = encargosDelMapa(p).filter(({ d, e }) => blancoDelEncargo(p, d, e.objetivo).id === id);
  return `${l.length ? `<section class="mg-papeles vp">${cinta(l.length > 1 ? `${l.length} encargos` : 'Un encargo')}<div class="en-suelta">${l.map(({ d, e }) => papel(p, d, e, true)).join('')}</div></section>` : ''}${
    ayudaPara(p, sel) ? `<section class="mg-ayuda vp"><button type="button" class="vp-liso" data-mg-ayuda>${dibujoEn('encargo', 26)}Pedir ayuda en el tablón</button></section>` : ''}`;
}
/** Mete los papeles al principio de la carta y el botón al final, y los cablea. */
export function cablearEncargos(cont: HTMLElement, p: ProyeccionJugador, sel: Seleccion, ejecutar: Ejecutar, pedir: (a: Ayuda) => void): void {
  const cuerpo = cont.querySelector('.losa-cuerpo'), papeles = cont.querySelector('.mg-papeles'), boton = cont.querySelector('.mg-ayuda');
  if (papeles) cuerpo?.prepend(papeles);
  if (boton) cuerpo?.append(boton);
  cablearPapeles({ proyeccion: p, cuerpo: cont, ejecutar });
  alTocar(cont, 'data-mg-ayuda', () => { const a = ayudaPara(p, sel); if (a) pedir(a); });
}
