// Las ventanas de barro de la plaza: su cabecera, sus lengüetas y lo que pinta cada parte. Su CSS, en `estilos/ventanas.css`.
import { arrasados } from './arrasada';
import { aperturaPara, grupoEnPlaza, puedeAbrirLaForja } from './armeria';
import { cablearAbrirForja, cablearForja, htmlAbrirForja, htmlForja } from './armeriaForja';
import { cablearTienda, htmlTienda } from './armeriaTienda';
import { cablearCampamento, htmlCampamento } from './campamento';
import { cablearFondo, htmlFondo } from './campamentoFondo';
import { cablearMercadoDeCampamento, htmlMercadoDeCampamento } from './campamentoMercado';
import { soyRecluta } from './faccionLogica';
import { estaDentro, mandaLaFlota } from './flotaLogica';
import type { ContextoCampamento, ContextoFuera, ContextoPlaza, VentanaPlaza } from './ganchos';
import { cablearGuardia, cablearLugar, cablearSuAlmacen, htmlGuardia, htmlLugar, htmlSuAlmacen, htmlSuCarro, tituloDeLugar, ventanasDeFuera } from './lugarDeFuera';
import { ponerMapa, quitarMapa } from './mapaDeRutas';
import { cablearCaravanas, htmlCaravanas } from './mercadoFlota';
import { cablearMostrador, htmlMostrador } from './mercadoMostrador';
import { cablearPuestos, htmlPuestos } from './mercadoPuestos';
import { cablearRegion, hayRegion, htmlRegion } from './mercadoRegion';
import { cablearRutas, htmlRutas } from './mercadoRutas';
import { cablearCarro, cablearGuardado, cablearReserva, cablearTalleres, htmlCarro, htmlGuardado, htmlReserva, htmlTalleres } from './panelAlmacen';
import { mercenariosQuePidenAtencion } from './mercenarios';
import { cablearHoguera, htmlHoguera } from './mercenariosHoguera';
import { cablearSueldo, htmlSueldo } from './mercenariosSueldo';
import { cablearSubir, htmlSubir } from './panelCentro';
import { dibujoA } from '../dibujos/dibujos';
import { cablearMesa, cablearRaciones, htmlMesa, htmlRaciones } from './panelComida';
import { cablearFundar, fundacionLista, htmlFundar } from './panelFundacionDePlaza';
import { cablearGente, htmlGente } from './panelGente';
import { cablearDecisiones, decisionPorTomar, htmlDecisiones } from './panelDecisiones';
import { cablearCargos, htmlCargos, htmlVecinos } from './panelGobierno';
import { cablearGuarnicion, hayGuarnicion, htmlGuarnicion } from './panelGuarnicion';
import { htmlMantenimiento } from './panelMantenimiento';
import { cablearMuralla, hayMuralla, htmlMuralla } from './panelMuralla';
import { cablearConstruir, htmlConstruir } from './panelObras';
import { cablearFiestas, cablearPasando, htmlFiestas, htmlPasando, htmlPorque } from './panelOrden';
import { cablearTerritorio, htmlTerritorio } from './panelTerritorio';
import { cablearPuerta, htmlPuerta } from './panelPuerta';
import { cablearRehacer, htmlRehacer } from './panelRehacer';
import { banda, cabecera, lenguetas } from './piezas';
import { cablearReclutar, cablearTropaDeCampamento, htmlReclutar, htmlTropaDeCampamento } from './reclutar';
import { pintar } from './repintado';
import { cablearTabernaLocal, htmlTabernaLocal } from './tabernaLocal';
import { informesDeRegion, tabernaActiva, tabernaDe } from './tabernaLogica';
import { cablearTabernaMapa, htmlTabernaMapa } from './tabernaMapa';
import { cablearTabernaSabeis, htmlTabernaSabeis } from './tabernaSabeis';
import { cablearTablonDeCampamento, htmlTablonDeCampamento } from './tablonCampamento';
import { cablearAedas, htmlAedas } from './ventanaAedas';
import { alTocar, cuerpoConFicha, fila, type Pintado } from './ventanaPlaza';

export type VentanaDeBarro = 'construccion' | 'gobierno' | 'defensa' | 'territorio' | 'ciudad' | 'almacen' | 'comida' | 'mantenimiento' | 'orden' | 'reclutamiento' | 'mercado' | 'armeria' | 'aedas' | 'taberna' | 'mercenarios';

interface Parte<C = ContextoPlaza> { id: string; nombre: string; pintar: (c: C) => Pintado; cablear?: (c: C) => void; visible?: (c: C) => boolean; avisa?: (c: C) => boolean }
interface Losa<C = ContextoPlaza> { titulo: string; dibujo: string; partes: Parte<C>[] }

const sigueNuestra = (c: ContextoPlaza): boolean => !c.asentamiento.tomada;
const esAjena = ({ proyeccion: p, asentamiento: a }: ContextoPlaza): boolean => a.faccionId !== p.faccionId;
const dentro = (c: ContextoPlaza): boolean => estaDentro(c.proyeccion, c.asentamiento);
/** Lo que del Mercado se maneja estando dentro o, desde la puerta, con un cargo sobre sus rutas (motor 906fb24). */
const dentroOManda = (c: ContextoPlaza): boolean => !esAjena(c) && (dentro(c) || (c.resideAqui && mandaLaFlota(c.proyeccion, c.asentamiento)));

const PARTES_DE_TABERNA: Parte[] = [
  { id: 'local', nombre: 'El local', pintar: htmlTabernaLocal, cablear: cablearTabernaLocal },
  { id: 'mapa', nombre: 'El mapa', pintar: htmlTabernaMapa, cablear: cablearTabernaMapa, visible: ({ proyeccion: p, asentamiento: a }) => tabernaDe(p, a).compra || p.miradasIntel.length > 0 },
  { id: 'sabeis', nombre: 'Lo que sabéis', pintar: htmlTabernaSabeis, cablear: cablearTabernaSabeis, visible: ({ proyeccion: p, asentamiento: a }) => tabernaDe(p, a).compra || p.informesPlaza.length + informesDeRegion(p).length > 0 },
];

const LOSAS: Record<VentanaDeBarro, Losa> = {
  construccion: { titulo: 'Construir', dibujo: 'construir', partes: [
    { id: 'rehacer', nombre: 'Rehacer', pintar: htmlRehacer, cablear: cablearRehacer, visible: (c) => arrasados(c.asentamiento).length > 0 }, { id: 'construir', nombre: 'Construir', pintar: htmlConstruir, cablear: cablearConstruir },
  ] },
  gobierno: { titulo: 'Gobierno', dibujo: 'gobierno', partes: [
    { id: 'cargos', nombre: 'Cargos', pintar: htmlCargos, cablear: cablearCargos }, { id: 'decisiones', nombre: 'Decisiones', pintar: htmlDecisiones, cablear: cablearDecisiones, avisa: (c) => decisionPorTomar(c) > 0 }, { id: 'vecinos', nombre: 'Vecinos', pintar: htmlVecinos },
  ] },
  defensa: { titulo: 'Defensa', dibujo: 'defensa', partes: [
    { id: 'muralla', nombre: 'Muralla', pintar: htmlMuralla, cablear: cablearMuralla, visible: hayMuralla }, { id: 'guarnicion', nombre: 'Guarnición', pintar: htmlGuarnicion, cablear: cablearGuarnicion, visible: hayGuarnicion }, { id: 'puerta', nombre: 'Puerta', pintar: htmlPuerta, cablear: cablearPuerta },
  ] },
  territorio: { titulo: 'Territorio', dibujo: 'territorio', partes: [{ id: 'territorio', nombre: 'Territorio', pintar: htmlTerritorio, cablear: cablearTerritorio }] },
  ciudad: { titulo: 'La ciudad', dibujo: 'e-centroUrbano', partes: [
    { id: 'subir', nombre: 'Subir de nivel', pintar: htmlSubir, cablear: cablearSubir, visible: sigueNuestra }, { id: 'gente', nombre: 'Gente', pintar: htmlGente, cablear: cablearGente },
    { id: 'fundar', nombre: 'Fundar otra', pintar: htmlFundar, cablear: cablearFundar, visible: (c) => c.resideAqui && sigueNuestra(c) && !soyRecluta(c.proyeccion), avisa: fundacionLista },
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
    { id: 'caravanas', nombre: 'Caravanas', pintar: htmlCaravanas, cablear: cablearCaravanas, visible: (c) => !esAjena(c) && (dentro(c) || c.resideAqui) },
    { id: 'rutas', nombre: 'Rutas', pintar: htmlRutas, cablear: cablearRutas, visible: (c) => c.resideAqui },
    { id: 'region', nombre: 'Región', pintar: htmlRegion, cablear: cablearRegion, visible: (c) => dentroOManda(c) && hayRegion(c) },
  ] },
  armeria: { titulo: 'Armería', dibujo: 'armeria', partes: [
    { id: 'tienda', nombre: 'Tienda', pintar: htmlTienda, cablear: cablearTienda }, { id: 'forja', nombre: 'Forja', pintar: htmlForja, cablear: cablearForja, visible: ({ proyeccion: p, asentamiento: a }) => aperturaPara(a, grupoEnPlaza(p, a)).abierta },
    { id: 'abrir', nombre: 'Abrir a otros', pintar: htmlAbrirForja, cablear: cablearAbrirForja, visible: (c) => puedeAbrirLaForja(c.proyeccion, c.asentamiento, c.resideAqui) },
  ] },
  aedas: { titulo: 'Aedas', dibujo: 'aedas', partes: [{ id: 'aedas', nombre: 'Aedas', pintar: htmlAedas, cablear: cablearAedas }] },
  taberna: { titulo: 'Taberna', dibujo: 'taberna', partes: PARTES_DE_TABERNA },
  mercenarios: { titulo: 'Mercenarios', dibujo: 'mercenarios', partes: [
    { id: 'contratar', nombre: 'Contratar', pintar: htmlHoguera, cablear: cablearHoguera, visible: (c) => tabernaActiva(c.asentamiento) },
    { id: 'sueldo', nombre: 'A sueldo', pintar: htmlSueldo, cablear: cablearSueldo, avisa: (c) => mercenariosQuePidenAtencion(c.proyeccion, c.asentamiento) > 0 },
  ] },
};

/** Las del campamento de mercenarios; `ventanasDeCampamento` dice cuáles hay. */
const LOSAS_DE_CAMPAMENTO: Partial<Record<VentanaPlaza, Losa<ContextoCampamento>>> = {
  base: { titulo: 'El campamento', dibujo: 'mercenarios', partes: [{ id: 'campamento', nombre: 'El campamento', pintar: htmlCampamento, cablear: cablearCampamento }] },
  reclutamiento: { titulo: 'Tropa', dibujo: 'reclutar', partes: [{ id: 'tropa', nombre: 'Tropa', pintar: htmlTropaDeCampamento, cablear: cablearTropaDeCampamento }] },
  mercado: { titulo: 'Mercado', dibujo: 'mercado', partes: [{ id: 'mercado', nombre: 'Mercado', pintar: htmlMercadoDeCampamento, cablear: cablearMercadoDeCampamento }] },
  armeria: { titulo: 'Armería', dibujo: 'armeria', partes: [{ id: 'tienda', nombre: 'Tienda', pintar: htmlTienda, cablear: cablearTienda }] },
  taberna: { titulo: 'Taberna', dibujo: 'taberna', partes: PARTES_DE_TABERNA },
  mercenarios: { titulo: 'Mercenarios', dibujo: 'mercenarios', partes: [{ id: 'contratar', nombre: 'Contratar', pintar: htmlHoguera, cablear: cablearHoguera }] },
  tablon: { titulo: 'Tablón', dibujo: 'tribuna', partes: [{ id: 'tablon', nombre: 'Tablón', pintar: htmlTablonDeCampamento, cablear: cablearTablonDeCampamento }] },
  fondo: { titulo: 'Para fundar', dibujo: 'caravana', partes: [{ id: 'fondo', nombre: 'Para fundar', pintar: htmlFondo, cablear: cablearFondo }] },
};

/** Las de un pueblo o una avanzada; `ventanasDeFuera` dice cuáles hay. */
const PARTE_DE_FUERA: Partial<Record<VentanaPlaza, Parte<ContextoFuera>>> = {
  base: { id: 'lugar', nombre: '', pintar: htmlLugar, cablear: cablearLugar }, defensa: { id: 'guarnicion', nombre: 'Guarnición', pintar: htmlGuardia, cablear: cablearGuardia },
  carro: { id: 'carro', nombre: 'El carro', pintar: htmlSuCarro, cablear: cablearLugar }, almacen: { id: 'almacen', nombre: 'Almacén', pintar: htmlSuAlmacen, cablear: cablearSuAlmacen },
};

export const esDeBarro = (v: VentanaPlaza | null): v is VentanaDeBarro => v !== null && v in LOSAS;

/** Pinta en `c.cuerpo` la ventana `v` de la plaza, por la parte `sub` (o la primera que se pueda ver). */
export function pintarLosa(c: ContextoPlaza, v: VentanaDeBarro, sub: string | undefined): void {
  const losa = LOSAS[v], ajena = v === 'mercado' && esAjena(c);
  pintarPartes(c, v, v === 'ciudad' || ajena ? { ...losa, titulo: c.asentamiento.nombre ?? losa.titulo } : losa, sub, sigueNuestra(c) ? '' : fila(dibujoA('levanta', 38), 'Tomada por los rebeldes', 'Aquí no se manda nada hasta recuperarla.', '', 'vp-aviso'));
}
/** Pinta en `c.cuerpo` la ventana `v` del campamento de mercenarios. */
export const pintarLosaDeCampamento = (c: ContextoCampamento, v: VentanaPlaza, sub: string | undefined): void => pintarPartes(c, v, LOSAS_DE_CAMPAMENTO[v]!, sub);

/** Pinta en `c.cuerpo` la ventana `v` del pueblo o la avanzada donde estás. */
export function pintarLosaDeFuera(c: ContextoFuera, v: VentanaPlaza): void {
  const parte = PARTE_DE_FUERA[v]!;
  pintarPartes(c, v, { titulo: parte.nombre || tituloDeLugar(c.lugar), dibujo: ventanasDeFuera(c.proyeccion, c.lugar).find(([id]) => id === v)![2], partes: [parte] }, undefined);
}

/** Una ventana entera: su cabecera, sus lengüetas, lo que va fijo encima (`aviso` y lo de su parte), el cuerpo con su ficha y el pie. */
function pintarPartes<C extends ContextoPlaza>(c: C, v: VentanaPlaza, { titulo, dibujo, partes }: Losa<C>, sub: string | undefined, aviso = ''): void {
  const visibles = partes.filter((x) => x.visible?.(c) ?? true), parte = visibles.find((x) => x.id === sub) ?? visibles[0]!, x = parte.pintar(c);
  const lengua = x.lengua ?? (visibles.length > 1 ? lenguetas(visibles.map((y) => y.nombre), visibles.indexOf(parte), 'data-parte', visibles.map((y) => y.avisa?.(c) ?? false)) : '');
  pintar(c.cuerpo, `${cabecera(titulo, 'data-losa-cerrar', dibujo)}${banda}${lengua}${aviso}${x.encima ?? ''}${cuerpoConFicha(x)}${x.pie ?? ''}${banda}`, () => {
    alTocar(c.cuerpo, 'data-losa-cerrar', () => c.ir(null));
    alTocar(c.cuerpo, 'data-parte', (i) => c.ir(v, visibles[Number(i)]!.id));
    alTocar(c.cuerpo, 'data-ir', (donde) => { const [ventana, sub] = donde.split(':'); c.ir(ventana as VentanaPlaza, sub); });
    parte.cablear?.(c);
  }, `${v}:${parte.id}`);
  if (x.mapa) ponerMapa(c.cuerpo, c.proyeccion, x.mapa); else quitarMapa();
}
