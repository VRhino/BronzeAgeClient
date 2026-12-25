// El tablón del campamento de mercenarios, para quien no tiene Facción o la tiene sin ciudad: quién busca gente y los tres encargos del campamento, una vez cada uno. Su CSS, en `estilos/guia.css`.
import { costoDeRefundacion, type ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, dibujoEn } from '../dibujos/dibujos';
import type { CampamentoMercenarios, Mision, RamaDeLaGuia } from '../tiposDominio';
import { vivesEn } from './campamento';
import { aMano, pedidos, type Precio } from './capitulos';
import { elegirCarta, htmlCartas, quienBusca } from './eligeCasa';
import { ciudadanosDe, colorDeFaccion, nombreDeFaccion } from './faccionLogica';
import { cablearPedir, filaDeFaccion } from './faccionNueva';
import type { ContextoCampamento } from './ganchos';
import { htmlBienes } from './guia';
import { textoDeMision } from './misiones';
import { botonCobrar, cablearMisiones, htmlPremios } from './misionesPiezas';
import { acto, cinta, escapar, lacre } from './piezas';
import { premiosDeMision } from './recompensasMision';
import { alTocar, type Pintado } from './ventanaPlaza';

const DE_ENTRADA = 4;
let todas = false;

/** Tuvo ciudad y la perdió: ya cumplió la hazaña de fundar la primera. */
const perdioSuCiudad = (p: ProyeccionJugador): boolean => p.misiones?.faccion.some((m) => m.id === 'F1' && m.estado !== 'activa') ?? false;

/** Lo que tienes para la caravana. El Fondo llega sumado por Facción: solo se sabe que es tuyo si estás tú solo. */
function reunido(p: ProyeccionJugador, c: CampamentoMercenarios): Record<string, number> {
  const llevas = aMano(p, vivesEn(p, c)), fondo = (p.faccionId && ciudadanosDe(p, p.faccionId) === 1 && c.fondos[p.faccionId]) || {};
  return Object.fromEntries(Object.keys({ ...llevas, ...fondo }).map((r) => [r, (llevas[r] ?? 0) + (fondo[r] ?? 0)]));
}

const ENCARGO: Record<string, { clase: string; de: string; a: string; texto: string; boton: string }> = {
  T1: { clase: 'limpieza', de: 'carpa', a: 'bandidos2', texto: 'Gana a unos bandidos con un mercenario.', boton: 'Ver quién se ofrece' },
  T2: { clase: 'porte', de: 'casco', a: 'ciudad4', texto: 'Visita una que tenga la puerta abierta.', boton: 'Ver en el mapa' },
  T3: { clase: 'material', de: 'bandidos1', a: 'caravana', texto: 'Reúne lo que pide la caravana de Fundación.', boton: 'Salir a por ello' },
};
/** Una ciudad que visitar: la de la primera Facción con la puerta abierta. */
const queVisitar = (c: CampamentoMercenarios) => c.faccionesQueBuscan.find((f) => f.puerta === 'abierta' && f.ciudad)?.ciudad;
function papel(p: ProyeccionJugador, c: CampamentoMercenarios, m: Mision, precio: Precio): string {
  const e = ENCARGO[m.id]!, hecho = m.estado === 'cumplida', puede = m.id !== 'T2' || queVisitar(c);
  return `<div class="en-papel${hecho ? ' hecho' : ''}"><i class="en-clavo"></i><div class="en-escena en-${e.clase}">${dibujoEn(e.de, 42)}<i></i>${dibujoEn(e.a, 54)}</div><h4>${escapar(textoDeMision(m.id).titulo)}</h4><p>${e.texto}</p>${
    m.id === 'T3' && !hecho ? htmlBienes(pedidos(precio, reunido(p, c))) : ''}${htmlPremios(p, premiosDeMision({}, m.recompensas, 'personal'))}<div class="en-pie"><span>${
    hecho ? botonCobrar(`heroe:${m.id}`) : puede ? `<button type="button" class="vp-liso" data-ec-encargo="${m.id}">${e.boton}</button>` : ''}</span></div>${hecho ? lacre('Cumplido', 'v') : ''}</div>`;
}

export function htmlTablonDeCampamento({ proyeccion: p, campamento: c, refrescar }: ContextoCampamento): Pintado {
  const precio = costoDeRefundacion(refrescar), casa = p.faccionId && escapar(nombreDeFaccion(p, p.faccionId)), perdio = Boolean(casa) && perdioSuCiudad(p), buscan = casa && !perdio ? [] : quienBusca(p), encargos = c.encargos.filter((m) => m.id in ENCARGO);
  const cabeza = perdio ? `<div class="st-enc">${dibujo('ruinas')}<span><b>${casa} se ha quedado sin ciudad</b>Tenéis dos salidas.</span></div>`
    : casa ? `<div class="st-enc">${dibujoA('caravana', 52, colorDeFaccion(p, p.faccionId!))}<span><b>Vuestra Facción aún no tiene ciudad</b>Llenad entre todos la caravana y fundad la primera.</span>${acto('Llenarla', 'data-ir="fondo"', { clase: 'fuerte' })}</div>`
    : buscan.length ? '' : `<div class="st-enc">${dibujoA('puerta', 52)}<span><b>Nadie busca gente ahora</b>Es buen momento para fundar la tuya.</span></div>`;
  return {
    html: `${cabeza}${perdio || (!casa && !(buscan.length && encargos.length)) ? htmlCartas(p, precio, 'data-ec-carta', perdio) : ''}${
      buscan.length ? `${cinta('Buscan gente')}<div class="fa-facs">${(todas ? buscan : buscan.slice(0, DE_ENTRADA)).map((f) => filaDeFaccion(p, f, c.posicion)).join('')}</div>${buscan.length > DE_ENTRADA ? `<div class="bp-lin"><button type="button" class="vp-liso" data-ec-todas>${todas ? 'Ver menos' : `Ver ${buscan.length - DE_ENTRADA} más`}</button></div>` : ''}` : ''}${
      encargos.length ? `${cinta('Encargos del campamento')}<div class="en-corcho ec-cor"><div class="en-papeles">${encargos.map((m) => papel(p, c, m, precio)).join('')}</div></div>` : ''}`,
  };
}

export function cablearTablonDeCampamento(c: ContextoCampamento): void {
  const { proyeccion: p, cuerpo } = c;
  cablearPedir(c);
  cablearMisiones(cuerpo, p, c.ejecutar, c.refrescar);
  alTocar(cuerpo, 'data-ec-todas', () => { todas = !todas; c.refrescar(); });
  alTocar(cuerpo, 'data-ec-carta', (rama, b) => void (perdioSuCiudad(p) && p.faccionId
    ? c.hacer(rama === 'fundar' ? { tipo: 'ventana', ventana: 'fondo' } : { tipo: 'faccion', lado: 'entrar' }) : elegirCarta(c, b, rama as RamaDeLaGuia, true)));
  alTocar(cuerpo, 'data-ec-encargo', (id) => { const ciudad = queVisitar(c.campamento); if (id === 'T1') c.ir('mercenarios'); else if (id === 'T3') c.salir(); else if (ciudad) c.verEnMapa(ciudad); });
}
