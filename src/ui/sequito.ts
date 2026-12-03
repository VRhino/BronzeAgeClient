// EL SÉQUITO (entrada 82, motor 10edb1a y 6dcb484; Mercenarios_Por_Contrato §3.4-§3.7, §6.7, §8.4 y §8.5): la pestaña «Séquito» de la Base personal.
// Hasta cuatro mercenarios bot a tus órdenes, contratados para ti («Para mí» en el tablón) o cedidos por tu Facción; el Mando abre las plazas.
// Diseño cerrado con Víctor el 2026-12-02 sobre su maqueta: arriba el Mando con sus cuatro plazas, las cesiones que te proponen, y una carta de bronce
// por mercenario en su orden de entrada en batalla (flechas ▲▼ y arrastrar). Cada carta: lealtad y su descuento, el plazo, la orden (Contigo, Guardar,
// Ir a), renovar a distancia con monedas y la renovación automática, Despedir o Devolver; y, solo estando juntos, Equipo y Loadout.
// Lo del mercenario (escuadras, Liderazgo y dónde está) llega solo al comandante (`Heroe.sequito`). Quien decide es el motor.
import { bloqueDeDatos, tropasReclutables, type ProyeccionJugador } from '../apiCliente';
import type { ContratoMercenario, EscuadraDelSequito, ItemInstancia, SlotEquipo } from '../tiposDominio';
import { ayuda } from './ayuda';
import { clasesDeHeroe, fichaDeObjeto, nombreDeClase } from './clasesHeroe';
import { confirmar } from './dialogo';
import { textoEnTiempoReal } from './estadoCliente';
import { nombreDeTropa } from './ejercitos';
import { claveDeRareza } from './fichaCombate';
import { iconoTropa } from './iconosTropa';
import { cablearValorar, htmlValorar, insigniaDeRango, miPosicion, objetivoDe, objetivosPropios, ORDEN, pendientesDeValorar, porCercania, RANGO_MERCENARIO, htmlSelect, textoDeObjetivo } from './mercenarios';
import { pintarLoQueDecides } from './mercenarioDecide';
import { tieneQueDecidir } from './mercenarioDecideReglas';
import { nombreDeHeroe } from './nombres';
import { HUECOS, htmlFichaDePieza, iconoDeObjeto, nombreDeObjeto, rarezaDeObjeto } from './objetosHeroe';
import type { Ejecutar } from './panelCarro';
import { juntos, moverEnLista, nivelesDePlaza, plazasLibres, puedeJuramentar, xpParaNivel, type ReglasMando } from './sequitoReglas';

type Escapar = (s: string) => string;
type Panel = 'equipo' | 'loadout';

const PLAZOS = [1, 3, 7];
const dias = (d: number): string => `${d} día${d === 1 ? '' : 's'}`;

// Lo elegido vive entre repintados.
let abierto: { id: string; que: Panel } | null = null;
let ordenAbierta: { id: string; tipo: 'guardar' | 'ir_a' } | null = null;
let pieza: { de: 'mia' | 'puesta'; clave: number | SlotEquipo } | null = null;
const borradorLoadout = new Map<string, Set<string>>();

const reglasMando = (): ReglasMando | null => bloqueDeDatos<ReglasMando>('MANDO_SEQUITO');
const lealtadDe = (p: ProyeccionJugador, id: string) => p.heroe.lealtades?.find((l) => l.mercenarioId === id);
const cedido = (c: ContratoMercenario): boolean => c.trabajo !== 'servicio_personal';

/** Las elecciones de pieza de mercenarios que ya no están en tu Séquito: sobreviven al contrato. */
const piezasDeOtros = (p: ProyeccionJugador) => (p.heroe.eleccionesPieza ?? []).filter((x) => x.venceEn > p.instante && !(p.heroe.sequito ?? []).some((c) => c.mercenarioId === x.mercenarioId));

/** Lo que pide atención en la pestaña: cesiones por contestar, contratos que vencen en menos de un día y los acabados por valorar. */
export function sequitoPideAtencion(p: ProyeccionJugador): number {
  const vence = (p.heroe.sequito ?? []).filter((c) => c.venceEn !== undefined && c.venceEn - p.instante < 86_400_000).length;
  const aDecidir = (p.heroe.sequito ?? []).filter((c) => tieneQueDecidir(p, c.mercenarioId, c)).length + piezasDeOtros(p).length;
  return vence + aDecidir + (p.heroe.cesiones ?? []).filter((x) => !x.aceptada).length + pendientesDeValorar(p, true);
}

// ── el Mando ──

/** Un escudo de plaza: ocupada, libre o cerrada (con el nivel de Mando que la abre). */
function escudoDePlaza(estado: 'llena' | 'libre' | 'cerrada', nivel: number): string {
  const titulo = estado === 'llena' ? 'Plaza ocupada' : estado === 'libre' ? 'Plaza libre' : `Se abre con Mando ${nivel}`;
  const candado = estado === 'cerrada' ? '<path d="M10 12v-1.5a2 2 0 0 1 4 0V12M9.5 12h5v4h-5z" fill="none" stroke="currentColor" stroke-width="1.1"/>' : '';
  return `<span class="seq-plaza seq-plaza-${estado}" title="${titulo}"><svg viewBox="0 0 24 26" aria-hidden="true"><path d="M12 2 L21 5 V12 C21 17 17 21 12 23 C7 21 3 17 3 12 V5 Z"/>${candado}</svg>${estado === 'cerrada' ? `<small>${nivel}</small>` : ''}</span>`;
}

function htmlMando(p: ProyeccionJugador): string {
  const m = p.heroe.mando ?? { xp: 0, nivel: 1, plazas: 1 };
  const r = reglasMando();
  const ocupadas = (p.heroe.sequito?.length ?? 0) + (p.heroe.cesiones ?? []).filter((x) => x.aceptada).length;
  const niveles = r ? nivelesDePlaza(r) : [1];
  const escudos = niveles.map((nivel, i) => escudoDePlaza(i < ocupadas && i < m.plazas ? 'llena' : i < m.plazas ? 'libre' : 'cerrada', nivel)).join('');
  const desde = r ? xpParaNivel(m.nivel, r) : 0, hasta = r ? xpParaNivel(m.nivel + 1, r) : 0;
  const pct = hasta > desde ? Math.min(100, ((m.xp - desde) / (hasta - desde)) * 100) : 100;
  const siguiente = niveles.find((n) => n > m.nivel);
  const n = (x: number) => x.toLocaleString('es-ES');
  return `<div class="seq-mando">
    <span class="seq-mando-nivel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 L21 5 V12 C21 17 17 20.5 12 22 C7 20.5 3 17 3 12 V5 Z"/></svg><b>${m.nivel}</b></span>
    <div class="seq-mando-xp"><strong>Mando ${m.nivel}${ayuda('base:mando', 'El Mando sube combatiendo junto a tu Séquito: batallas contra otras Facciones, asedios, bandidos, defensas y escoltas. Solo abre plazas del Séquito y nunca baja.')}</strong>
      <div class="seq-barra"><i style="width:${pct.toFixed(1)}%"></i></div>
      <small>${m.nivel >= 50 ? `${n(m.xp)} XP · Mando máximo` : `${n(m.xp)} / ${n(hasta)} XP al nivel ${m.nivel + 1}${siguiente ? ` · la plaza siguiente, en el nivel ${siguiente}` : ''}`}</small></div>
    <div class="seq-plazas">${escudos}</div>
  </div>`;
}

// ── las cesiones que te proponen ──

function htmlCesiones(p: ProyeccionJugador, e: Escapar): string {
  const libres = plazasLibres(p.heroe);
  return (p.heroe.cesiones ?? []).map((x) => {
    const quien = nombreDeHeroe(p, x.propuestaPorId);
    const vence = x.venceEn !== undefined ? ` · caduca en ${textoEnTiempoReal(Math.max(0, x.venceEn - p.instante))}` : '';
    const botones = x.aceptada
      ? '<small class="seq-nota">Aceptada: llega al acabar su batalla.</small>'
      : `${libres > 0 ? `<button class="btn-primary" type="button" data-seq-cesion="${e(x.mercenarioId)}" data-acepta="si">Aceptar</button>` : '<small class="seq-nota">Sin plaza libre en tu Séquito.</small>'}<button class="btn-secondary" type="button" data-seq-cesion="${e(x.mercenarioId)}" data-acepta="no">Rechazar</button>`;
    return `<div class="seq-cesion"><span class="seq-cesion-icono" aria-hidden="true">⚑</span><span><strong>${e(nombreDeHeroe(p, x.mercenarioId))}</strong><small>${e(quien)} te cede este permanente de tu Facción${vence}</small></span><span class="seq-botones">${botones}</span></div>`;
  }).join('');
}

// ── la consigna ──

/** Las piezas prestadas que no cupieron en tu mochila al volver (la casilla es el índice). */
function htmlConsigna(p: ProyeccionJugador, e: Escapar): string {
  const piezas = p.heroe.consigna ?? [];
  if (!piezas.length) return '';
  return `<div class="seq-consigna"><strong>Tu consigna${ayuda('base:consigna', 'Las piezas que prestaste y no cupieron en tu mochila al volver esperan aquí. Haz hueco y recógelas: nunca se pierden.')}</strong>${piezas.map((x, i) => `<div class="seq-cesion"><span class="seq-cesion-icono" aria-hidden="true">${iconoDeObjeto(x.itemDefinitionId)}</span><span><strong>${e(nombreDeObjeto(x.itemDefinitionId))}</strong></span><span class="seq-botones"><button class="btn-primary" type="button" data-seq-recoger="${i}">Recoger</button></span></div>`).join('')}</div>`;
}

// ── la carta de cada mercenario ──

function htmlOrden(p: ProyeccionJugador, c: ContratoMercenario, e: Escapar): string {
  const o = c.orden;
  if (!o) return '<span class="merc-orden-icono">…</span><span class="merc-sin-orden">Sin orden: solo se defiende</span>';
  if (o.tipo === 'unirse' && o.objetivo?.campo === 'heroeId' && o.objetivo.id === p.heroeId) return `<span class="merc-orden-icono">⚑</span><span><strong>Va contigo</strong>${o.unido ? '<small>ya en tu columna</small>' : ''}</span>`;
  return `<span class="merc-orden-icono">${ORDEN[o.tipo]?.icono ?? '•'}</span><span><strong>${e(ORDEN[o.tipo]?.nombre ?? o.tipo)}</strong> ${e(textoDeObjetivo(p, o.objetivo))}${o.venceEn !== undefined ? `<small>caduca en ${textoEnTiempoReal(Math.max(0, o.venceEn - p.instante))}</small>` : ''}</span>`;
}

/** La fila para elegir el objetivo de Guardar o Ir a, abierta bajo los botones de órdenes. */
function htmlFilaDeOrden(p: ProyeccionJugador, c: ContratoMercenario, tipo: 'guardar' | 'ir_a', e: Escapar): string {
  const propios = objetivosPropios(p);
  if (tipo === 'guardar') {
    return `<div class="merc-ordenar-fila">${htmlSelect('data-seq-objetivo', porCercania(p, [...propios.plazas, ...propios.pueblos, ...propios.avanzadas, ...propios.caravanas]), e)}<button class="btn-primary" type="button" data-seq-ordenar="${e(c.mercenarioId)}" data-tipo="guardar">Dar la orden</button></div>`;
  }
  const yo = miPosicion(p);
  const lugares = porCercania(p, [...propios.plazas, ...propios.pueblos, ...propios.avanzadas]).filter((x) => x.posicion);
  return `<div class="merc-ordenar-fila"><span class="merc-punto">${lugares.length ? `<select class="form-input" data-seq-lugar><option value="">Un lugar tuyo…</option>${lugares.map((x) => `<option data-x="${Math.round(x.posicion!.x)}" data-y="${Math.round(x.posicion!.y)}">${e(x.etiqueta)}</option>`).join('')}</select>` : ''}x <input class="form-input merc-num" type="number" data-seq-x value="${Math.round(yo?.x ?? 0)}"> y <input class="form-input merc-num" type="number" data-seq-y value="${Math.round(yo?.y ?? 0)}"></span><button class="btn-primary" type="button" data-seq-ordenar="${e(c.mercenarioId)}" data-tipo="ir_a">Dar la orden</button></div>`;
}

function htmlCarta(p: ProyeccionJugador, c: ContratoMercenario, i: number, total: number, e: Escapar): string {
  const id = e(c.mercenarioId);
  const publico = p.heroesVisibles.find((h) => h.heroeId === c.mercenarioId);
  const ficha = publico?.fichaMercenario;
  const clase = fichaDeObjeto(c.equipamiento?.arma?.itemDefinitionId ?? '')?.clase ?? publico?.classDefinitionId;
  const sub = [ficha ? RANGO_MERCENARIO[ficha.rangoId] ?? ficha.rangoId : '', clase ? nombreDeClase(clase) : '', publico ? `nivel ${publico.nivel}` : ''].filter(Boolean).join(' · ');
  const l = lealtadDe(p, c.mercenarioId);
  const acabando = !!c.finAplazado || !!c.devolucionAplazada;
  const total_ = (c.plazoDias ?? 0) * 86_400_000;
  const queda = c.venceEn !== undefined ? Math.max(0, c.venceEn - p.instante) : undefined;
  const retenido = c.retenidoHasta !== undefined;
  const tiempo = cedido(c)
    ? '<span>Permanente cedido por tu Facción</span>'
    : c.juramentado ? '<span>⚔ Juramentado: su contrato no vence nunca</span>'
    : retenido ? `<span class="seq-retenido">Su contrato venció: se queda ${textoEnTiempoReal(Math.max(0, c.retenidoHasta! - p.instante))}. Renuévalo para que siga.</span>`
    : `<span>${queda !== undefined ? `Quedan ${textoEnTiempoReal(queda)}` : ''}</span>${queda !== undefined && total_ > 0 ? `<div class="merc-plazo${queda < 86_400_000 ? ' pronto' : ''}"><span style="width:${Math.min(100, (queda / total_) * 100).toFixed(1)}%"></span></div>` : ''}`;
  const o = c.orden;
  const conmigo = o?.tipo === 'unirse' && o.objetivo?.campo === 'heroeId' && o.objetivo.id === p.heroeId;
  const boton = (k: string, icono: string, nombre: string, activo: boolean) => `<button type="button" class="merc-orden${activo ? ' activo' : ''}" data-seq-orden="${k}" data-merc="${id}"><span>${icono}</span>${nombre}</button>`;
  const ordenes = acabando ? '' : `<div class="merc-ordenes">${boton('conmigo', '⚑', 'Contigo', conmigo)}${p.faccionId ? boton('guardar', '🛡', 'Guardar', o?.tipo === 'guardar' || ordenAbierta?.id === c.mercenarioId && ordenAbierta.tipo === 'guardar') : ''}${boton('ir_a', '➜', 'Ir a', o?.tipo === 'ir_a' || ordenAbierta?.id === c.mercenarioId && ordenAbierta.tipo === 'ir_a')}</div>
    ${ordenAbierta?.id === c.mercenarioId ? htmlFilaDeOrden(p, c, ordenAbierta.tipo, e) : ''}`;
  const descuento = l?.descuentoPct ? ` con tu −${l.descuentoPct} %` : '';
  // El precio de hoy, que manda el motor; el que cobra lo calcula él al renovar.
  const cuesta = (d: number) => c.tarifas?.find((t) => t.plazoDias === d)?.monedas;
  const conPrecio = (m?: number) => (m === undefined ? '' : ` · 💰 ${m.toLocaleString('es-ES')}`);
  const sinMonedas = (m?: number) => (p.heroe.monedas <= 0 ? ' disabled title="No tienes monedas"' : m !== undefined && m > p.heroe.monedas ? ` disabled title="Te faltan ${(m - p.heroe.monedas).toLocaleString('es-ES')} monedas"` : '');
  const renovar = cedido(c) || acabando || c.juramentado ? '' : `<div class="seq-seccion">Renovar a distancia, con tus monedas${descuento}${ayuda('base:renovar', 'Añade el plazo al vencimiento que ya tiene y pagas la tarifa de hoy en monedas. Renovar suma lealtad, una vez al día. La automática lo renueva sola al vencer si te llegan las monedas.')}</div>
    <div class="seq-renovar">${PLAZOS.map((d) => `<button type="button" class="seq-ficha" data-seq-renovar="${id}" data-plazo="${d}"${sinMonedas(cuesta(d))}>+${dias(d)}${conPrecio(cuesta(d))}</button>`).join('')}
      <span class="seq-auto">Automática ${[0, ...PLAZOS].map((d) => `<button type="button" class="merc-chip${(c.renovacionAutomaticaDias ?? 0) === d ? ' activo' : ''}" data-seq-auto="${id}" data-plazo="${d}">${d ? `${d} d` : 'No'}</button>`).join('')}</span></div>${puedeJuramentar(p, c) ? `<div class="seq-renovar"><button type="button" class="seq-ficha" data-seq-juramentar="${id}" title="Con su lealtad al tope: pagas una vez la tarifa del juramento y su contrato no vence nunca">⚔ Juramentar</button></div>` : ''}`;
  // Solo si llega el precio (juntos en tu residencia y con escuadras mermadas): lo que cobra lo calcula el motor, todo o nada.
  const mermadas = (c.escuadras ?? []).filter((x) => x.precioReponer !== undefined);
  const tropa = c.precioReponerTodo === undefined ? '' : `<div class="seq-seccion">Tropa${ayuda('base:reponer', 'Completas con tus monedas las escuadras de tu mercenario. Pagas todo o no se repone nada.')}</div>
    ${mermadas.length > 1 ? `<div class="seq-renovar"><button type="button" class="seq-ficha" data-seq-reponer="${id}"${sinMonedas(c.precioReponerTodo)}>Reponer todo${conPrecio(c.precioReponerTodo)}</button></div>` : ''}
    ${mermadas.map((x) => `<div class="seq-fila"><span>${iconoTropa(x.tropaId, 24)}</span><span>${e(nombreDeTropa(x.tropaId))}</span><div class="seq-barra"><i style="width:${x.unidades ? Math.min(100, (x.cantidad / x.unidades) * 100).toFixed(1) : 0}%"></i></div><span>${x.cantidad}/${x.unidades}</span><button type="button" class="seq-ficha" data-seq-reponer="${id}" data-escuadra="${e(x.id)}"${sinMonedas(x.precioReponer)}>Reponer${conPrecio(x.precioReponer)}</button></div>`).join('')}`;
  const j = juntos(p, c);
  const panelBtn = (que: Panel, nombre: string) => (`<button class="btn-secondary${abierto?.id === c.mercenarioId && abierto.que === que ? ' activo' : ''}" type="button" data-seq-panel="${que}" data-merc="${id}">${nombre}</button>`);
  const juntosHtml = acabando ? '' : j
    ? `${panelBtn('equipo', 'Equipo')}${panelBtn('loadout', 'Loadout')}`
    : '<small class="seq-nota">Para equiparle, entrad en el mismo lugar.</small>';
  const final = acabando
    ? `<small class="merc-motivo">${c.devolucionAplazada ? 'Vuelve a tu Facción al acabar su batalla.' : 'Su contrato ya acabó: sale al terminar su batalla.'}</small>`
    : `<button class="btn-secondary merc-peligro" type="button" data-seq-${cedido(c) ? 'devolver' : 'despedir'}="${id}">${cedido(c) ? 'Devolver' : 'Despedir'}</button>`;
  return `<article class="merc-contrato seq-carta${cedido(c) ? ' seq-cedido' : ''}" draggable="true" data-seq-carta="${id}">
    <div class="merc-contrato-cab"><span class="seq-prio"><button type="button" data-seq-mover="${id}" data-a="${i - 1}"${i === 0 ? ' disabled' : ''} aria-label="Subir">▲</button><b title="Entra en batalla en este orden">${i + 1}</b><button type="button" data-seq-mover="${id}" data-a="${i + 1}"${i === total - 1 ? ' disabled' : ''} aria-label="Bajar">▼</button></span>
      ${insigniaDeRango(ficha?.rango ?? 1, 32)}<span class="merc-nombre"><strong>${e(nombreDeHeroe(p, c.mercenarioId))}</strong><small>${e(sub)}</small></span><span class="seq-chapa">${cedido(c) ? 'Cedido' : 'Personal'}</span></div>
    <div class="seq-fila"><span class="seq-ico">♥</span><span>Lealtad ${l?.valor ?? 0}</span><div class="seq-barra seq-leal"><i style="width:${l?.valor ?? 0}%"></i></div><span class="seq-desc">${l?.descuentoPct ? `−${l.descuentoPct} %` : 'sin descuento'}</span></div>
    <div class="seq-fila"><span class="seq-ico">⏳</span>${tiempo}</div>
    <div class="merc-linea merc-orden-actual">${htmlOrden(p, c, e)}</div>
    ${tieneQueDecidir(p, c.mercenarioId, c) ? `<div class="dec-contenedor" data-seq-decide="${id}"></div>` : ''}
    ${ordenes}${renovar}${tropa}
    <footer class="seq-pie">${juntosHtml}<span class="seq-pie-fin">${final}</span></footer>
  </article>`;
}

// ── los paneles de estar juntos ──

/** Los pesos de armadura que admite la clase de un arma (la del mercenario). */
const pesosDe = (clase: string | undefined): string[] => clasesDeHeroe()?.find((x) => x.id === clase)?.armaduras ?? [];

/** ¿Le cabe la pieza a ese mercenario? Arma y montura siempre; armadura, del peso de su clase. */
function lePuedePoner(c: ContratoMercenario, it: ItemInstancia): boolean {
  const f = fichaDeObjeto(it.itemDefinitionId);
  if (!f) return false;
  if (f.tipo === 'arma' || f.tipo === 'montura') return true;
  return f.tipo === 'armadura' && pesosDe(fichaDeObjeto(c.equipamiento?.arma?.itemDefinitionId ?? '')?.clase).includes(f.tipoArmadura ?? '');
}

function htmlEquipo(p: ProyeccionJugador, c: ContratoMercenario, e: Escapar): string {
  const fijado = new Set((c.equipoFijado ?? []).map((x) => x.hueco));
  const eq = c.equipamiento;
  const huecos = HUECOS.map(([hueco, nombre]) => {
    const x = eq?.[hueco];
    const marca = fijado.has(hueco) ? '<em class="seq-candado" title="Prestada por ti">🔒</em>' : '';
    if (!x) return `<div class="obj-hueco vacio seq-hueco">${marca}<i aria-hidden="true">·</i><span>${nombre}</span><strong>Vacío</strong></div>`;
    const sel = pieza?.de === 'puesta' && pieza.clave === hueco ? ' elegida' : '';
    return `<button type="button" class="obj-hueco seq-hueco ${rarezaDeObjeto(x.itemDefinitionId)}${sel}" data-seq-pieza="puesta:${hueco}">${marca}<i aria-hidden="true">${iconoDeObjeto(x.itemDefinitionId)}</i><span>${nombre}</span><strong>${e(nombreDeObjeto(x.itemDefinitionId))}</strong></button>`;
  }).join('');
  const rejilla = (piezas: ItemInstancia[]) => piezas.length
    ? `<div class="obj-rejilla seq-rejilla">${piezas.map((x) => `<button type="button" class="obj-casilla ${rarezaDeObjeto(x.itemDefinitionId)}${pieza?.de === 'mia' && pieza.clave === x.casillaInventario ? ' elegida' : ''}" data-seq-pieza="mia:${x.casillaInventario}" title="${e(nombreDeObjeto(x.itemDefinitionId))}"><i aria-hidden="true">${iconoDeObjeto(x.itemDefinitionId)}</i></button>`).join('')}</div>`
    : '<p class="seq-nota">Nada que le sirva.</p>';
  const mias = p.heroe.inventario.filter((x) => lePuedePoner(c, x));
  // La ficha de lo elegido, con lo que se puede hacer: ponerle lo suyo, prestarle lo tuyo o soltar lo fijado.
  let ficha = '<p class="mapa-lista-vacia">Elige una pieza.</p>';
  if (pieza) {
    const it = pieza.de === 'puesta' ? eq?.[pieza.clave as SlotEquipo] ?? undefined : mias.find((x) => x.casillaInventario === pieza!.clave);
    const id = e(c.mercenarioId);
    const pie = !it ? '' : pieza.de === 'mia' ? `<button class="btn-primary" type="button" data-seq-equipar="${id}" data-casilla="${it.casillaInventario}" title="Vuelve a tu mochila (o a tu consigna) cuando la sueltes o acabe el contrato">Prestársela</button>`
        : fijado.has(pieza.clave as SlotEquipo) ? `<button class="btn-secondary" type="button" data-seq-soltar="${id}" data-hueco="${pieza.clave}">Soltar: vuelve a ti</button>` : '<small class="seq-nota">La eligió él: ponle otra para fijarla.</small>';
    if (it) ficha = htmlFichaDePieza(it, e, '', `<div class="obj-acciones">${pie}</div>`); else pieza = null;
  }
  return `<section class="seq-panel"><h4>Equipo de ${e(nombreDeHeroe(p, c.mercenarioId))}<small>🔒 prestado por ti; vuelve a tu mochila al soltarlo o al acabar</small></h4>
    <div class="obj-pantalla seq-equipo">
      <section class="obj-col obj-col-equipo"><div class="obj-huecos">${huecos}</div></section>
      <section class="obj-col"><div class="obra-titulo"><span class="faction-kicker">Tu mochila: prestar</span></div>${rejilla(mias)}</section>
      ${ficha.startsWith('<section') ? ficha : `<section class="obj-col obj-ficha">${ficha}</section>`}
    </div></section>`;
}

/** Una escuadra del mercenario como carta: borde de su rareza, icono, nombre, nivel, hombres, lo que ocupa de Liderazgo y su vida, poder y
 * velocidad del catálogo. Fuera del loadout y sin Liderazgo libre para ella, no se puede elegir. */
function htmlCartaEscuadra(x: EscuadraDelSequito, elegida: boolean, libre: number, e: Escapar): string {
  const t = tropasReclutables()?.find((r) => r.id === x.tropaId);
  const cabe = elegida || x.liderazgo <= libre;
  const dato = (icono: string, valor: number | undefined, titulo: string): string => (valor === undefined ? '' : `<span class="seq-esc-dato" title="${titulo}"><i aria-hidden="true">${icono}</i>${valor}</span>`);
  return `<button type="button" class="seq-esc${t?.tier ? ` r-${claveDeRareza(t.tier)}` : ''}${elegida ? ' activo' : ''}" data-seq-escuadra="${e(x.id)}"${cabe ? '' : ' disabled title="No le queda Liderazgo para ella"'}>
    <span class="seq-esc-cab"><span class="seq-esc-ico">${iconoTropa(x.tropaId, 34)}</span><span class="seq-esc-marca" aria-hidden="true">${elegida ? '✓' : ''}</span></span>
    <strong class="seq-esc-nombre">${e(nombreDeTropa(x.tropaId))}</strong>
    <span class="seq-esc-sub">Nivel ${x.nivel}${x.prestada ? ' · prestada' : ''}</span>
    <span class="seq-esc-cifras"><span title="Hombres"><b>${x.cantidad}/${x.unidades}</b> hombres</span><span title="Liderazgo que ocupa"><b>${x.liderazgo}</b> ♛</span></span>
    <span class="seq-esc-datos">${dato('❤', t?.combate?.vida, 'Vida por soldado')}${dato('⚔️', t?.poderBase, 'Poder')}${dato('➹', t?.velocidad, 'Velocidad (u/min)')}</span>
    ${cabe ? '' : '<span class="seq-esc-nota">No cabe</span>'}</button>`;
}

function htmlLoadout(p: ProyeccionJugador, c: ContratoMercenario, e: Escapar): string {
  const escuadras = c.escuadras ?? [];
  const elegidas = borradorLoadout.get(c.mercenarioId) ?? new Set(escuadras.filter((x) => x.enLoadoutActivo).map((x) => x.id));
  borradorLoadout.set(c.mercenarioId, elegidas);
  const suma = escuadras.filter((x) => elegidas.has(x.id)).reduce((s, x) => s + x.liderazgo, 0);
  const tope = c.liderazgo ?? 0;
  const vale = elegidas.size > 0 && suma <= tope;
  return `<section class="seq-panel"><h4>Loadout de ${e(nombreDeHeroe(p, c.mercenarioId))}<small>entre sus escuadras; queda fijado como su loadout «Séquito»</small></h4>
    ${escuadras.length ? `<div class="seq-escuadras">${escuadras.map((x) => htmlCartaEscuadra(x, elegidas.has(x.id), tope - suma, e)).join('')}</div>` : '<p class="seq-nota">No tiene escuadras.</p>'}
    <div class="seq-fila"><span>Su Liderazgo</span><div class="seq-barra${suma > tope ? ' pasado' : ''}"><i style="width:${tope ? Math.min(100, (suma / tope) * 100).toFixed(1) : 0}%"></i></div><span>${suma} / ${tope}</span></div>
    <div class="merc-ordenar-fila"><button class="btn-primary" type="button" data-seq-loadout="${e(c.mercenarioId)}"${vale ? '' : ' disabled'}>Fijar loadout</button>${c.loadoutFijadoId ? `<button class="btn-secondary" type="button" data-seq-soltar-loadout="${e(c.mercenarioId)}">Soltar: que elija él</button>` : ''}</div></section>`;
}

// ── la pestaña ──

export function htmlSequito(p: ProyeccionJugador, e: Escapar): string {
  const h = p.heroe;
  const sequito = h.sequito ?? [];
  const r = reglasMando();
  const plazas = h.mando?.plazas ?? 1;
  const libres = plazasLibres(h);
  const cerradas = (r ? nivelesDePlaza(r) : []).slice(plazas);
  const huecos = [
    ...Array.from({ length: libres }, () => `<div class="seq-libre"><strong>Plaza libre</strong><span>Contrata «Para mí» en el tablón de un campamento o en una taberna${(h.cesiones ?? []).some((x) => !x.aceptada) ? ', o acepta la cesión de arriba' : ''}.</span></div>`),
    ...cerradas.map((n) => `<div class="seq-libre seq-cerrada"><strong>🔒 Mando ${n}</strong><span>Esta plaza se abre en el nivel ${n} de Mando.</span></div>`),
  ].join('');
  const c = abierto ? sequito.find((x) => x.mercenarioId === abierto!.id) : undefined;
  const j = !!c && juntos(p, c);
  const panel = !c || !j ? '' : abierto!.que === 'equipo' ? htmlEquipo(p, c, e) : htmlLoadout(p, c, e);
  if (!panel) abierto = null;
  return `${htmlMando(p)}${htmlCesiones(p, e)}${htmlConsigna(p, e)}${piezasDeOtros(p).map((x) => `<div class="dec-contenedor" data-seq-decide="${e(x.mercenarioId)}"></div>`).join('')}${htmlValorar(p, e, true)}
    <div class="seq-cartas">${sequito.map((x, i) => htmlCarta(p, x, i, sequito.length, e)).join('')}${huecos}</div>
    ${panel}
    <p class="faction-error" role="alert" data-seq-error></p>`;
}

export function cablearSequito(raiz: HTMLElement, p: ProyeccionJugador, ejecutar: Ejecutar, repintar: () => void): void {
  const error = (m: string | null): void => { const x = raiz.querySelector<HTMLElement>('[data-seq-error]'); if (x) x.textContent = m ?? ''; };
  const con = (selector: string, tipo: string, params: (b: HTMLButtonElement) => Record<string, unknown> | null | Promise<Record<string, unknown> | null>, despues?: () => void): void =>
    raiz.querySelectorAll<HTMLButtonElement>(selector).forEach((b) => b.addEventListener('click', async () => {
      const x = await params(b);
      if (!x) return;
      b.disabled = true;
      const m = await ejecutar(tipo, x);
      b.disabled = false;
      error(m);
      if (!m) despues?.();
    }));
  const ids = (p.heroe.sequito ?? []).map((c) => c.mercenarioId);
  const priorizar = async (id: string, a: number): Promise<void> => { error(await ejecutar('priorizarSequito', { mercenarioIds: moverEnLista(ids, id, a) })); };

  // Lo que decides de cada mercenario (también las piezas de quien ya no está en el Séquito).
  raiz.querySelectorAll<HTMLElement>('[data-seq-decide]').forEach((cont) => {
    const id = cont.dataset.seqDecide!;
    pintarLoQueDecides(cont, p, id, (p.heroe.sequito ?? []).find((c) => c.mercenarioId === id), ejecutar, repintar);
  });

  // Prioridad: flechas y arrastrar (en el móvil, las flechas).
  raiz.querySelectorAll<HTMLButtonElement>('[data-seq-mover]').forEach((b) => b.addEventListener('click', () => void priorizar(b.dataset.seqMover!, Number(b.dataset.a))));
  let arrastrado: string | null = null;
  raiz.querySelectorAll<HTMLElement>('[data-seq-carta]').forEach((carta) => {
    carta.addEventListener('dragstart', (ev) => { arrastrado = carta.dataset.seqCarta!; carta.classList.add('arrastrando'); ev.dataTransfer?.setData('text/plain', arrastrado); });
    carta.addEventListener('dragend', () => { carta.classList.remove('arrastrando'); arrastrado = null; });
    carta.addEventListener('dragover', (ev) => { if (arrastrado && arrastrado !== carta.dataset.seqCarta) { ev.preventDefault(); carta.classList.add('destino'); } });
    carta.addEventListener('dragleave', () => carta.classList.remove('destino'));
    carta.addEventListener('drop', (ev) => {
      ev.preventDefault();
      carta.classList.remove('destino');
      if (arrastrado && arrastrado !== carta.dataset.seqCarta) void priorizar(arrastrado, ids.indexOf(carta.dataset.seqCarta!));
    });
  });

  // Órdenes: Contigo va directa; Guardar e Ir a abren su fila.
  raiz.querySelectorAll<HTMLButtonElement>('[data-seq-orden]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.merc!, k = b.dataset.seqOrden!;
    if (k === 'conmigo') { error(await ejecutar('ordenarMercenario', { mercenarioIds: [id], tipo: 'unirse', objetivo: { heroeId: p.heroeId } })); ordenAbierta = null; repintar(); return; }
    ordenAbierta = ordenAbierta?.id === id && ordenAbierta.tipo === k ? null : { id, tipo: k as 'guardar' | 'ir_a' };
    repintar();
  }));
  raiz.querySelector<HTMLSelectElement>('[data-seq-lugar]')?.addEventListener('change', (ev) => {
    const o = (ev.target as HTMLSelectElement).selectedOptions[0];
    if (!o?.dataset.x) return;
    raiz.querySelector<HTMLInputElement>('[data-seq-x]')!.value = o.dataset.x;
    raiz.querySelector<HTMLInputElement>('[data-seq-y]')!.value = o.dataset.y!;
  });
  con('[data-seq-ordenar]', 'ordenarMercenario', (b) => {
    const objetivo = b.dataset.tipo === 'ir_a'
      ? { punto: { x: Number(raiz.querySelector<HTMLInputElement>('[data-seq-x]')?.value ?? 0), y: Number(raiz.querySelector<HTMLInputElement>('[data-seq-y]')?.value ?? 0) } }
      : objetivoDe(raiz.querySelector<HTMLSelectElement>('[data-seq-objetivo]')?.value);
    if (!objetivo) { error('Elige lo que guarda.'); return null; }
    return { mercenarioIds: [b.dataset.seqOrdenar], tipo: b.dataset.tipo, objetivo };
  }, () => { ordenAbierta = null; repintar(); });

  con('[data-seq-renovar]', 'prorrogarContrato', (b) => ({ mercenarioId: b.dataset.seqRenovar, plazoDias: Number(b.dataset.plazo), pagarCon: 'monedas' }));
  con('[data-seq-auto]', 'configurarRenovacion', (b) => ({ mercenarioId: b.dataset.seqAuto, plazoDias: Number(b.dataset.plazo) || undefined }));
  con('[data-seq-juramentar]', 'juramentarMercenario', async (b) => (await confirmar('Pagas una vez la tarifa del juramento y su contrato no vence nunca: solo acaba si lo despides.', { titulo: '¿Juramentarlo?', aceptar: 'Juramentar' }) ? { mercenarioId: b.dataset.seqJuramentar } : null));
  con('[data-seq-reponer]', 'reponerMercenario', (b) => ({ mercenarioId: b.dataset.seqReponer, escuadraId: b.dataset.escuadra }));
  con('[data-seq-recoger]', 'recogerDeLaConsigna', (b) => ({ casilla: Number(b.dataset.seqRecoger) }));
  con('[data-seq-despedir]', 'despedirMercenario', async (b) => (await confirmar('Lo pagado no se devuelve, pierde lealtad contigo y tardarás en poder recontratarlo.', { titulo: '¿Despedirlo?', aceptar: 'Despedir', peligro: true }) ? { mercenarioId: b.dataset.seqDespedir } : null));
  con('[data-seq-devolver]', 'acabarCesion', async (b) => (await confirmar('Vuelve a tu Facción y deja libre su plaza en tu Séquito. Lo que le prestaste vuelve a ti.', { titulo: '¿Devolverlo?', aceptar: 'Devolver' }) ? { mercenarioId: b.dataset.seqDevolver } : null));
  cablearValorar(raiz, ejecutar, (m) => error(m), repintar);
  con('[data-seq-cesion]', 'responderCesion', (b) => ({ mercenarioId: b.dataset.seqCesion, acepta: b.dataset.acepta === 'si' }));

  // Paneles de estar juntos.
  raiz.querySelectorAll<HTMLButtonElement>('[data-seq-panel]').forEach((b) => b.addEventListener('click', () => {
    const que = b.dataset.seqPanel as Panel, id = b.dataset.merc!;
    abierto = abierto?.id === id && abierto.que === que ? null : { id, que };
    pieza = null;
    borradorLoadout.delete(id);
    repintar();
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-seq-pieza]').forEach((b) => b.addEventListener('click', () => {
    const [de, clave] = b.dataset.seqPieza!.split(':') as ['mia' | 'puesta', string];
    pieza = { de, clave: de === 'puesta' ? (clave as SlotEquipo) : Number(clave) };
    repintar();
  }));
  con('[data-seq-equipar]', 'equiparAMercenario', (b) => ({ mercenarioId: b.dataset.seqEquipar, casilla: Number(b.dataset.casilla), }), () => { pieza = null; repintar(); });
  con('[data-seq-soltar]', 'soltarEquipoDeMercenario', (b) => ({ mercenarioId: b.dataset.seqSoltar, hueco: b.dataset.hueco }), () => { pieza = null; repintar(); });
  raiz.querySelectorAll<HTMLButtonElement>('[data-seq-escuadra]').forEach((b) => b.addEventListener('click', () => {
    const s = abierto ? borradorLoadout.get(abierto.id) : undefined;
    if (!s) return;
    if (!s.delete(b.dataset.seqEscuadra!)) s.add(b.dataset.seqEscuadra!);
    repintar();
  }));
  con('[data-seq-loadout]', 'fijarLoadoutDeMercenario', (b) => ({ mercenarioId: b.dataset.seqLoadout, squadIds: [...(borradorLoadout.get(b.dataset.seqLoadout!) ?? [])] }), () => { borradorLoadout.clear(); repintar(); });
  con('[data-seq-soltar-loadout]', 'soltarLoadoutDeMercenario', (b) => ({ mercenarioId: b.dataset.seqSoltarLoadout }), () => { borradorLoadout.clear(); repintar(); });
}
