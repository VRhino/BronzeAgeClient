// Las ventanas de barro de la plaza: su cabecera, sus lengüetas y lo que pinta cada parte. Su CSS, en `estilos/ventanas.css`.
import { aperturaPara, armeriaDeCampamento, grupoEnPlaza, puedeAbrirLaForja } from './armeria';
import { cablearAbrirForja, cablearForja, htmlAbrirForja, htmlForja } from './armeriaForja';
import { cablearTienda, htmlTienda } from './armeriaTienda';
import { estaDentro, mandaLaFlota } from './flotaLogica';
import type { ContextoPlaza, VentanaPlaza } from './ganchos';
import { ponerMapa, quitarMapa } from './mapaDeRutas';
import { cablearCaravanas, htmlCaravanas } from './mercadoFlota';
import { cablearMostrador, htmlMostrador } from './mercadoMostrador';
import { cablearPuestos, htmlPuestos } from './mercadoPuestos';
import { cablearRegion, hayRegion, htmlRegion } from './mercadoRegion';
import { cablearRutas, htmlRutas } from './mercadoRutas';
import { cablearTrueques, htmlTrueques, truequePorContestar } from './mercadoTrueques';
import { cablearCarro, cablearGuardado, cablearReserva, cablearTalleres, htmlCarro, htmlGuardado, htmlReserva, htmlTalleres } from './panelAlmacen';
import { cablearSubir, htmlSubir } from './panelCentro';
import { dibujoA } from '../dibujos/dibujos';
import { cablearMesa, cablearRaciones, htmlMesa, htmlRaciones } from './panelComida';
import { cablearFundar, fundacionLista, htmlFundar } from './panelFundacionDePlaza';
import { cablearGente, htmlGente } from './panelGente';
import { cablearCargos, cablearPoliticas, htmlCargos, htmlPoliticas, htmlVecinos } from './panelGobierno';
import { cablearGuarnicion, hayGuarnicion, htmlGuarnicion } from './panelGuarnicion';
import { htmlMantenimiento } from './panelMantenimiento';
import { cablearMuralla, hayMuralla, htmlMuralla } from './panelMuralla';
import { cablearConstruir, htmlConstruir } from './panelObras';
import { cablearFiestas, cablearPasando, htmlFiestas, htmlPasando, htmlPorque } from './panelOrden';
import { cablearTerritorio, htmlTerritorio } from './panelTerritorio';
import { cablearPuerta, htmlPuerta } from './panelPuerta';
import { banda, cabecera, lenguetas } from './piezas';
import { cablearReclutar, cablearTropaDeCampamento, htmlReclutar, htmlTropaDeCampamento, type ContextoCampamento } from './reclutar';
import { pintar } from './repintado';
import { alTocar, cuerpoConFicha, fila, type Pintado } from './ventanaPlaza';

export type VentanaDeBarro = 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'ciudad' | 'almacen' | 'comida' | 'mantenimiento' | 'orden' | 'reclutamiento' | 'mercado' | 'armeria';

interface Parte { id: string; nombre: string; pintar: (c: ContextoPlaza) => Pintado; cablear?: (c: ContextoPlaza) => void; visible?: (c: ContextoPlaza) => boolean; avisa?: (c: ContextoPlaza) => boolean }
interface Losa { titulo: string; dibujo: string; partes: Parte[] }

const sigueNuestra = (c: ContextoPlaza): boolean => !c.asentamiento.tomada;
const esAjena = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): boolean => a.faccionId !== p.faccionId;
const dentro = (c: ContextoPlaza): boolean => estaDentro(c.proyeccion, c.asentamiento);
/** Lo que del Mercado se maneja estando dentro o, desde la puerta, con un cargo sobre sus rutas (motor 906fb24). */
const dentroOManda = (c: ContextoPlaza): boolean => !esAjena(c) && (dentro(c) || (c.resideAqui && mandaLaFlota(c.proyeccion, c.asentamiento)));

const LOSAS: Record<VentanaDeBarro, Losa> = {
  construccion: { titulo: 'Construir', dibujo: 'construir', partes: [{ id: 'construir', nombre: 'Construir', pintar: htmlConstruir, cablear: cablearConstruir }] },
  gobierno: { titulo: 'Gobierno', dibujo: 'gobierno', partes: [
    { id: 'cargos', nombre: 'Cargos', pintar: htmlCargos, cablear: cablearCargos }, { id: 'politicas', nombre: 'Políticas', pintar: htmlPoliticas, cablear: cablearPoliticas }, { id: 'vecinos', nombre: 'Vecinos', pintar: htmlVecinos },
  ] },
  defensa: { titulo: 'Defensa', dibujo: 'defensa', partes: [
    { id: 'muralla', nombre: 'Muralla', pintar: htmlMuralla, cablear: cablearMuralla, visible: hayMuralla }, { id: 'guarnicion', nombre: 'Guarnición', pintar: htmlGuarnicion, cablear: cablearGuarnicion, visible: hayGuarnicion }, { id: 'puerta', nombre: 'Puerta', pintar: htmlPuerta, cablear: cablearPuerta },
  ] },
  territorio: { titulo: 'Territorio', dibujo: 'territorio', partes: [{ id: 'territorio', nombre: 'Territorio', pintar: htmlTerritorio, cablear: cablearTerritorio }] },
  ciudad: { titulo: 'La ciudad', dibujo: 'e-centroUrbano', partes: [
    { id: 'subir', nombre: 'Subir de nivel', pintar: htmlSubir, cablear: cablearSubir, visible: sigueNuestra }, { id: 'gente', nombre: 'Gente', pintar: htmlGente, cablear: cablearGente },
    { id: 'fundar', nombre: 'Fundar otra', pintar: htmlFundar, cablear: cablearFundar, visible: (c) => c.resideAqui && sigueNuestra(c), avisa: fundacionLista },
  ] },
  almacen: { titulo: 'Almacén', dibujo: 'e-almacen', partes: [
    { id: 'guardado', nombre: 'Lo guardado', pintar: htmlGuardado, cablear: cablearGuardado }, { id: 'talleres', nombre: 'Talleres', pintar: htmlTalleres, cablear: cablearTalleres },
    { id: 'reserva', nombre: 'Reserva', pintar: htmlReserva, cablear: cablearReserva }, { id: 'carro', nombre: 'Tu carro', pintar: htmlCarro, cablear: cablearCarro },
  ] },
  comida: { titulo: 'La comida', dibujo: 'r-pan', partes: [{ id: 'mesa', nombre: 'La mesa', pintar: htmlMesa, cablear: cablearMesa }, { id: 'raciones', nombre: 'Raciones', pintar: htmlRaciones, cablear: cablearRaciones }] },
  mantenimiento: { titulo: 'Mantenimiento', dibujo: 'pilar', partes: [{ id: 'mantenimiento', nombre: 'Mantenimiento', pintar: htmlMantenimiento }] },
  orden: { titulo: 'El Orden', dibujo: 'orden', partes: [
    { id: 'porque', nombre: 'Por qué', pintar: htmlPorque }, { id: 'fiestas', nombre: 'Fiestas', pintar: htmlFiestas, cablear: cablearFiestas }, { id: 'pasando', nombre: 'Qué está pasando', pintar: htmlPasando, cablear: cablearPasando },
  ] },
  reclutamiento: { titulo: 'Reclutar', dibujo: 'reclutar', partes: [{ id: 'reclutar', nombre: 'Reclutar', pintar: htmlReclutar, cablear: cablearReclutar }] },
  mercado: { titulo: 'Mercado', dibujo: 'mercado', partes: [
    { id: 'ordenes', nombre: 'Órdenes', pintar: htmlPuestos, cablear: cablearPuestos, visible: (c) => c.resideAqui && (dentro(c) || [c.asentamiento.cargos?.gobernadorId, c.asentamiento.cargos?.tesoreroId].includes(c.proyeccion.heroeId)) },
    { id: 'mostrador', nombre: 'Órdenes', pintar: htmlMostrador, cablear: cablearMostrador, visible: (c) => !c.resideAqui },
    { id: 'trueques', nombre: 'Trueques', pintar: htmlTrueques, cablear: cablearTrueques, visible: dentroOManda, avisa: truequePorContestar },
    { id: 'caravanas', nombre: 'Caravanas', pintar: htmlCaravanas, cablear: cablearCaravanas, visible: (c) => !esAjena(c) && (dentro(c) || c.resideAqui) },
    { id: 'rutas', nombre: 'Rutas', pintar: htmlRutas, cablear: cablearRutas, visible: (c) => c.resideAqui },
    { id: 'region', nombre: 'Región', pintar: htmlRegion, cablear: cablearRegion, visible: (c) => dentroOManda(c) && hayRegion(c) },
  ] },
  armeria: { titulo: 'Armería', dibujo: 'armeria', partes: [
    { id: 'tienda', nombre: 'Tienda', pintar: htmlTienda, cablear: cablearTienda }, { id: 'forja', nombre: 'Forja', pintar: htmlForja, cablear: cablearForja, visible: ({ proyeccion: p, asentamiento: a }) => aperturaPara(a, grupoEnPlaza(p, a)).abierta },
    { id: 'abrir', nombre: 'Abrir a otros', pintar: htmlAbrirForja, cablear: cablearAbrirForja, visible: (c) => puedeAbrirLaForja(c.proyeccion, c.asentamiento, c.resideAqui) },
  ] },
};

export const esDeBarro = (v: VentanaPlaza | null): v is VentanaDeBarro => v !== null && v in LOSAS;

/** Una ventana entera: su cabecera, lo que va fijo encima, el cuerpo con su ficha y el pie. */
const enLosa = (titulo: string, dibujo: string, x: Pintado): string => `${cabecera(titulo, 'data-losa-cerrar', dibujo)}${banda}${x.encima ?? ''}${cuerpoConFicha(x)}${x.pie ?? ''}${banda}`;

/** Pinta en `c.cuerpo` la ventana `v`, por la parte `sub` (o la primera que se pueda ver). */
export function pintarLosa(c: ContextoPlaza, v: VentanaDeBarro, sub: string | undefined): void {
  const { titulo, dibujo, partes } = LOSAS[v], visibles = partes.filter((x) => x.visible?.(c) ?? true);
  const parte = visibles.find((x) => x.id === sub) ?? visibles[0]!, x = parte.pintar(c);
  const lengua = x.lengua ?? (visibles.length > 1 ? lenguetas(visibles.map((y) => y.nombre), visibles.indexOf(parte), 'data-parte', visibles.map((y) => y.avisa?.(c) ?? false)) : '');
  pintar(c.cuerpo, enLosa(v === 'ciudad' || (v === 'mercado' && esAjena(c)) ? c.asentamiento.nombre ?? titulo : titulo, dibujo, { ...x, encima: `${lengua}${sigueNuestra(c) ? '' : fila(dibujoA('levanta', 38), 'Tomada por los rebeldes', 'Aquí no se manda nada hasta recuperarla.', '', 'vp-aviso')}${x.encima ?? ''}` }), () => {
    alTocar(c.cuerpo, 'data-losa-cerrar', () => c.ir(null));
    alTocar(c.cuerpo, 'data-parte', (i) => c.ir(v, visibles[Number(i)]!.id));
    alTocar(c.cuerpo, 'data-ir', (donde) => { const [ventana, sub] = donde.split(':'); c.ir(ventana as VentanaPlaza, sub); });
    parte.cablear?.(c);
  }, `${v}:${parte.id}`);
  if (x.mapa) ponerMapa(c.cuerpo, c.proyeccion, x.mapa); else quitarMapa();
}

/** Las ventanas de barro del campamento de mercenarios: su tropa y su Armería, que solo es tienda. */
export function pintarLosaDeCampamento(c: ContextoCampamento, parte: 'tropa' | 'armeria', cerrar: () => void): void {
  const tienda = { ...c, asentamiento: armeriaDeCampamento(c.campamento.id) };
  pintar(c.cuerpo, parte === 'tropa' ? enLosa('Tropa', 'reclutar', htmlTropaDeCampamento(c)) : enLosa('Armería', 'armeria', htmlTienda(tienda)), () => {
    alTocar(c.cuerpo, 'data-losa-cerrar', cerrar);
    if (parte === 'tropa') cablearTropaDeCampamento(c); else cablearTienda(tienda);
  }, parte);
}
