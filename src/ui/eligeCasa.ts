// «Elige casa»: las dos cartas de quien llega, unirse a una Facción o fundar la suya, en su cuadro y en el tablón del campamento. Su CSS, en `estilos/guia.css`.
import { costoDeRefundacion, horasDeEnfriamientoDeIngresoEnFaccion, type ProyeccionJugador } from '../apiCliente';
import { carreta, dibujoA } from '../dibujos/dibujos';
import type { FaccionDelDirectorio, RamaDeLaGuia } from '../tiposDominio';
import { campamentoActual } from './campamento';
import type { Precio } from './capitulos';
import { escudo } from './faccionComun';
import { colorDeFaccion, llena, nombreDeFaccion } from './faccionLogica';
import { PAISAJE, type ContextoGuia } from './guia';
import { acto, banda, escapar, heroe } from './piezas';
import { alTocar, mandar } from './ventanaPlaza';

/** Las otras Facciones de jugadores donde cabe gente y que no cierran la puerta: las que dice el campamento o, fuera de él, las del directorio. */
export const quienBusca = (p: ProyeccionJugador): FaccionDelDirectorio[] =>
  (campamentoActual(p)?.faccionesQueBuscan ?? (p.directorioFacciones ?? []).filter((f) => !f.esBot && !f.derrotada && f.puerta !== 'cerrada' && f.ciudadanos > 0 && !llena(p, f.id))).filter((f) => f.id !== p.faccionId);

const DE_OTRA = '#e0b23f';
/** Las dos cartas. Cada botón lleva `atributo` con `unirse` o `fundar`; `sinCiudad`, las de quien tenía ciudad y la perdió. */
export function htmlCartas(p: ProyeccionJugador, precio: Precio, atributo: string, sinCiudad = false): string {
  const buscan = quienBusca(p), va: RamaDeLaGuia = buscan.length && !sinCiudad ? 'unirse' : 'fundar', mio = colorDeFaccion(p, p.faccionId ?? ''), suyo = buscan[0] ? colorDeFaccion(p, buscan[0].id) : DE_OTRA, casa = p.faccionId ? escapar(nombreDeFaccion(p, p.faccionId)) : '', pide = Object.entries(precio ?? {});
  const li = (imagen: string, titulo: string, texto: string): string => `<li>${imagen}<span><b>${titulo}</b>${texto}</span></li>`;
  const carta = (rama: RamaDeLaGuia, titulo: string, escena: string, lista: string, pie: string, boton: string): string =>
    `<section class="ec-carta${va === rama ? ' ec-va' : ''}"><div class="ec-esc">${PAISAJE}<div>${escena}</div></div><h3>${titulo}</h3><ul>${lista}</ul><div class="ec-pie">${pie}</div>${acto(boton, `${atributo}="${rama}"`, { clase: va === rama ? 'fuerte' : '' })}</section>`;
  return `<div class="ec-dos" style="--faccion:${mio}">${carta('unirse', sinCiudad ? 'Únete a otra Facción' : 'Únete a una Facción', `${dibujoA('ciudad4', 118, suyo)}${heroe('espada_escudo_mediano', 84, '', suyo)}${heroe(p.heroe.classDefinitionId, 84, 'y')}`,
    li(dibujoA('ciudad2', 34, suyo), 'Vives en una ciudad hecha', 'Con almacén, murallas y talleres.') + li(dibujoA('ejercito', 34, suyo), 'Peleas acompañado', 'Os defendéis unos a otros.') + li(dibujoA('encargo', 34), 'Cobras desde hoy', 'Su tablón paga por ayudar.'),
    sinCiudad ? `${dibujoA('arena', 26)}<span>Dejas ${casa} y esperas <b>${horasDeEnfriamientoDeIngresoEnFaccion()} h</b></span>` : buscan.length ? `<span class="ec-escs">${buscan.slice(0, 4).map((f) => escudo(p, f.id, 30)).join('')}</span><span>${buscan.length === 1 ? `${escapar(buscan[0]!.nombre)} busca` : 'Buscan'} gente</span>` : `${dibujoA('puerta', 28)}<span>Nadie busca gente ahora</span>`,
    sinCiudad ? 'Ver quién busca gente' : 'Unirme')}
    ${carta('fundar', sinCiudad ? 'Funda otra ciudad' : 'Funda la tuya', `${carreta('basico', 'buey', pide.map(([r]) => r), 0.62)}${heroe(p.heroe.classDefinitionId, 92, 'y')}${dibujoA('ciudad1', 66)}`,
      sinCiudad ? li(dibujoA('territorio', 34), `Seguís siendo ${casa}`, 'Con vuestra gente y vuestro escudo.') + li(dibujoA('ciudad1', 34), 'Elegís otro sitio', 'Donde haya trigo y piedra.')
        : li(dibujoA('territorio', 34), 'Tu nombre y tu escudo', 'Los eliges tú.') + li(dibujoA('corona', 34), 'Mandas tú', 'Eres el Rey y repartes los cargos.') + li(dibujoA('ciudad1', 34), 'Eliges el sitio', 'Donde haya trigo y piedra.'),
      `${pide.map(([r, n]) => `<span class="ec-bien">${dibujoA(`r-${r}`, 26)}<b>${n}</b></span>`).join('')}<span>para la caravana</span>`, sinCiudad ? 'Llenar la caravana' : 'Fundar la mía')}</div>`;
}

/** Elige carta y lleva a lo primero de ese camino. */
export async function elegirCarta(c: ContextoGuia, b: HTMLElement, rama: RamaDeLaGuia, desdeElTablon = false): Promise<boolean> {
  const p = c.proyeccion, h = p.heroe;
  if (!h.ramaFija && h.rama !== rama && !await mandar(c, b, 'elegirRama', { rama })) return false;
  c.hacer(rama === 'unirse' && !desdeElTablon && campamentoActual(p) && quienBusca(p).length ? { tipo: 'ventana', ventana: 'tablon' } : { tipo: 'faccion', lado: rama === 'fundar' ? 'crear' : 'entrar' });
  return true;
}

/** Las cartas en su cuadro, encima de todo. Se cierran con la ✕, con Escape o tocando fuera. */
export function abrirCartas(c: ContextoGuia): void {
  const velo = document.createElement('div');
  velo.className = 'dialogo-velo';
  velo.innerHTML = `<div class="losa vp ec-casa" role="dialog" aria-modal="true" aria-labelledby="ec-casa">${banda}<div class="ec-in"><header><h2 id="ec-casa">Elige casa</h2><button type="button" data-ec-cierra aria-label="Decidirlo luego">✕</button></header>${
    htmlCartas(c.proyeccion, costoDeRefundacion(), 'data-ec-carta')}<p>Puedes cambiar de carta hasta que entres en una Facción o fundes la tuya.</p></div>${banda}</div>`;
  const tecla = (ev: KeyboardEvent): void => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cerrar(); } };
  const cerrar = (): void => { document.removeEventListener('keydown', tecla, true); velo.remove(); };
  velo.addEventListener('click', (ev) => { if (ev.target === velo) cerrar(); });
  document.addEventListener('keydown', tecla, true);
  alTocar(velo, 'data-ec-cierra', cerrar);
  alTocar(velo, 'data-ec-carta', async (rama, b) => { if (await elegirCarta(c, b, rama as RamaDeLaGuia)) cerrar(); });
  document.body.append(velo);
  velo.querySelector<HTMLElement>('.fuerte')?.focus();
}
