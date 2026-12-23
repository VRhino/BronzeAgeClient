// Tu base › Hazañas: lo que has hecho, tus combates desde que entraste y las plazas que conoces por dentro.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import { EDIFICIO_NOMBRE, faccionColor } from '../paletas';
import type { InformePlaza } from '../tiposDominio';
import { historialDeAvisos } from './avisos';
import { nombrePlaza, plaza, type ContextoBase, type PestanaDeBase } from './baseComun';
import { barra, monedas } from './casillaObjeto';
import { cupoDeBandidos } from './cupoBandidos';
import { nombreDeTropa } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import type { InformeDeCombate } from './informeCombate';
import { miles } from './juegoVisual';
import { hace, planoDeInforme } from './panelIntel';
import { acto, cinta, cuantos, dato, datos, escapar, lacre, letrero } from './piezas';
import { alTocar, enPuntos, precio } from './ventanaPlaza';

/** Lo que se mira: un combate (`c:` y su versión), el recuerdo de una plaza (`r:` y su id) o un informe comprado (`i:` y su id). */
let mirado: string | null = null;
/** Cuántos combates salen sin pedir más. */
const COMBATES = 6;
let todos = false;

const combates = (): InformeDeCombate[] => historialDeAvisos().flatMap((x) => x.informe ?? []);
const bajasDe = (x: InformeDeCombate['propio']): number => x.bajasTotales ?? x.bajas.reduce((t, b) => t + b.antes - b.despues, 0);
const dibujoDeCombate = (x: InformeDeCombate, alto: number): string => dibujoA(x.tipo === 'bandidos' ? 'bandidos1' : 'columna', alto);
const cuando = (p: ProyeccionJugador, ms: number): string => `Hace ${hace(p.instante - ms)}`;

function trofeos(p: ProyeccionJugador): string {
  const destruidos = p.heroe.bandidosDestruidos ?? [], c = cupoDeBandidos(destruidos, p.instante), n = combates().length;
  const uno = (id: string, cuenta: number, texto: string, detalle: string[] = []): string => `<div${detalle.length ? `${letrero(texto, detalle)} tabindex="0"` : ''}>${dibujoA(id, 62)}<b>${miles(cuenta)}</b><span>${texto}</span></div>`;
  return `<div class="bp-tros2">${uno('bandidos3', destruidos.length, 'campamentos de bandidos', destruidos.length ? [`El último, hace ${hace(p.instante - Math.max(...destruidos))}`] : [])}${uno('alijo', p.heroe.alijosAbiertos?.length ?? 0, 'alijos abiertos')}${uno('batalla', n, 'batallas desde que entraste')}</div>
    ${cinta('Botín entero de hoy')}<div class="bp-hoy"><span role="img" aria-label="${c.usadas} de ${c.completas}">${Array.from({ length: c.completas }, (_, i) => `<i${i < c.usadas ? ' class="si"' : ''}>${dibujoA('calavera', 26)}</i>`).join('')}</span><small>Llevas ${c.usadas} de ${c.completas}. ${c.usadas < c.completas ? 'Después, solo monedas.' : 'Hoy ya solo monedas.'}${c.usadas >= c.completas && c.liberaEnMin !== null ? ` Vuelve en ${textoEnTiempoReal(c.liberaEnMin * 60_000)}.` : ''}</small></div>`;
}

function tusCombates(): string {
  const lista = combates();
  if (!lista.length) return '';
  return `${cinta('Tus combates')}${lista.slice(0, todos ? undefined : COMBATES).map((x) => {
    const bajas = bajasDe(x.propio);
    return `<button type="button" class="vp-fila bp-comb" data-hazana="c:${x.version}" aria-pressed="${mirado === `c:${x.version}`}">${dibujoDeCombate(x, 44)}<span><b>${escapar(x.titulo)}</b>${escapar(x.rivalNombre)}${bajas ? `. Perdiste ${cuantos(bajas, 'hombre')}` : ''}</span>${lacre(x.resultado === 'victoria' ? 'Ganada' : 'Perdida', x.resultado === 'victoria' ? 'v' : 'r')}</button>`;
  }).join('')}${lista.length > COMBATES && !todos ? `<div class="bp-lin"><button type="button" class="vp-liso" data-todos-combates>Ver los ${lista.length}</button></div>` : ''}`;
}

const VIEJA_MS = 2 * 86_400_000;
function plazas(p: ProyeccionJugador): string {
  const recuerdos = p.heroe.plazasRecordadas ?? [];
  const carta = (clave: string, nivel: number, faccionId: string | undefined, nombre: string, desde: number, comprada: boolean): string =>
    `<button type="button" data-hazana="${escapar(clave)}" aria-pressed="${mirado === clave}"${p.instante - desde > VIEJA_MS ? ' class="bp-vieja"' : ''}>${dibujoA(`ciudad${Math.max(1, Math.min(5, nivel))}`, 70, faccionId ? faccionColor(faccionId, p.facciones) : '')}<b>${escapar(nombre)}</b><small>${comprada ? 'Informe de hace' : 'La viste hace'} ${hace(p.instante - desde)}</small></button>`;
  if (!recuerdos.length && !p.informesPlaza.length) return '';
  return `${cinta('Plazas que conoces')}<div class="bp-plas">${recuerdos.map((r) => { const a = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].find((x) => x.id === r.asentamientoId); return carta(`r:${r.asentamientoId}`, a?.nivel ?? 1, a?.faccionId, nombrePlaza(p, r.asentamientoId), r.vistoEn, false); }).join('')}${
    p.informesPlaza.map((i) => carta(`i:${i.asentamientoId}`, i.nivel, i.faccionId, i.nombre ?? i.asentamientoId, i.conocidoEn, true)).join('')}</div>`;
}

// ── la ficha de lo que se mira ──

const tropa = (id: string, n: number, bajas = false): string => `<span${letrero(nombreDeTropa(id), [bajas ? `Perdió ${n}` : `${n} hombres`])} tabindex="0">${figura(`t-${id}`, 52)}<small${bajas ? ' class="bp-rojo"' : ''}>${bajas ? '−' : ''}${n}</small></span>`;

function fichaDeCombate(x: InformeDeCombate): string {
  const bando = (nombre: string, l: InformeDeCombate['propio']): string => {
    const antes = l.bajas.reduce((t, b) => t + b.antes, 0), quedan = antes - bajasDe(l), malos = nombre === 'Ellos';
    return antes ? `<div class="bp-ban"><b>${nombre}</b>${barra(quedan / antes, malos ? 'r' : '')}<small>${quedan > 0 ? `Quedan ${quedan} de ${antes}` : `Cayeron los ${antes}`}</small></div>` : '';
  };
  const caidas = x.propio.bajas.filter((b) => b.antes > b.despues), botin = x.botin, gana = x.resultado === 'victoria';
  return `<div class="bp-fc">${dibujoDeCombate(x, 62)}<span><b>${escapar(x.titulo)}</b><em class="bp-ti ${gana ? 'bp-gana' : 'bp-pierde'}">${gana ? 'Victoria' : 'Derrota'}</em><small>${escapar(x.resumen)}</small></span></div>
    <div class="bp-bans">${bando('Los tuyos', x.propio)}${x.rival ? bando('Ellos', x.rival) : ''}</div>
    ${caidas.length ? `<h4 class="bp-h4">Tus bajas</h4><div class="bp-aq">${caidas.map((b) => tropa(b.tropaId, b.antes - b.despues, true)).join('')}</div>` : ''}
    ${botin && (botin.monedas || Object.keys(botin.recursos).length) ? `<h4 class="bp-h4">Botín</h4><div class="bp-lin">${botin.monedas ? monedas(botin.monedas) : ''}${precio(null, botin.recursos)}</div>` : ''}
    <div class="bp-act">${acto('Todo el informe', 'data-informe')}</div>`;
}

const irAlMapa = (p: ProyeccionJugador, id: string): string => (plaza(p, id)?.posicion ? `<div class="bp-act">${acto('En el mapa', `data-en-mapa="${escapar(id)}"`, { id: 'mapa' })}</div>` : '');

function fichaDeRecuerdo(p: ProyeccionJugador, id: string): string {
  const r = p.heroe.plazasRecordadas?.find((x) => x.asentamientoId === id);
  if (!r) return '';
  const guardaba = Object.fromEntries(Object.entries(r.almacen).filter(([, n]) => n >= 1).sort(([, a], [, b]) => b - a).map(([k, n]) => [k, Math.floor(n)]));
  return `<div class="bp-fc">${dibujoA('ciudad2', 70)}<span><b>${escapar(nombrePlaza(p, id))}</b><small>Lo que viste al salir. ${cuando(p, r.vistoEn)}: puede haber cambiado.</small></span></div>
    ${datos(dato(String(r.obras), r.obras === 1 ? 'obra' : 'obras'), dato(String(r.guarnicion), r.guarnicion === 1 ? 'tropa de guarnición' : 'tropas de guarnición'))}
    ${Object.keys(guardaba).length ? `<h4 class="bp-h4">En su almacén había</h4><div class="bp-lin">${precio(null, guardaba)}</div>` : '<p class="vp-pista">Su almacén estaba vacío.</p>'}${irAlMapa(p, id)}`;
}

function fichaDeInforme(p: ProyeccionJugador, i: InformePlaza): string {
  const sumar = <T>(xs: T[], clave: (x: T) => string, n: (x: T) => number): [string, number][] => [...xs.reduce((m, x) => m.set(clave(x), (m.get(clave(x)) ?? 0) + n(x)), new Map<string, number>())];
  const tropas = sumar(i.guarnicion, (g) => g.tropaId, (g) => g.cantidad), edificios = sumar(i.edificios, (x) => x.tipo, () => 1), faccion = p.facciones.find((f) => f.id === i.faccionId) ?? p.directorioFacciones?.find((f) => f.id === i.faccionId);
  return `<div class="bp-fc">${dibujoA(`ciudad${Math.max(1, Math.min(5, i.nivel))}`, 70, faccionColor(i.faccionId, p.facciones))}<span><b>${escapar(i.nombre ?? i.asentamientoId)}</b>${faccion ? `<em>${escapar(faccion.nombre)}</em>` : ''}<small>Lo compraste en una taberna. ${cuando(p, i.conocidoEn)}: puede haber cambiado.</small></span></div>
    ${datos(dato(String(i.nivel), 'nivel'), dato(String(i.heroesIds.length), i.heroesIds.length === 1 ? 'héroe dentro' : 'héroes dentro'), dato(miles(tropas.reduce((t, [, n]) => t + n, 0)), 'de guarnición'))}
    ${tropas.length ? `<h4 class="bp-h4">Su guarnición</h4><div class="bp-aq">${tropas.map(([t, n]) => tropa(t, n)).join('')}</div>` : '<p class="vp-pista">No tenía guarnición.</p>'}
    <h4 class="bp-h4">Sus murallas</h4>${i.recintos.length ? i.recintos.map((r) => { const hechas = Math.max(0, Math.min(r.celdas.length, r.avance + 1)), puertas = r.celdas.filter((c) => c.clase === 'puerta').length; return `<div class="bp-recinto">${dibujoA('defensa', 34)}${enPuntos(r.nivel, 5)}${barra(hechas / Math.max(1, r.celdas.length))}<small>${hechas < r.celdas.length ? `Levantada al ${Math.round((hechas / r.celdas.length) * 100)} %` : 'Entera'}, ${cuantos(puertas, 'puerta')}</small></div>`; }).join('') : '<p class="vp-pista">No tenía muralla.</p>'}
    <h4 class="bp-h4">Sus edificios</h4><div class="bp-aq">${edificios.map(([t, n]) => `<span${letrero(EDIFICIO_NOMBRE[t] ?? t)} tabindex="0">${dibujoA(`e-${t}`, 40)}<small>${n}</small></span>`).join('')}</div>${planoDeInforme(i)}${irAlMapa(p, i.asentamientoId)}`;
}

function ficha(p: ProyeccionJugador): string | undefined {
  const [que, id] = [mirado?.[0], mirado?.slice(2) ?? ''];
  const combate = que === 'c' ? combates().find((x) => String(x.version) === id) : undefined, informe = que === 'i' ? p.informesPlaza.find((x) => x.asentamientoId === id) : undefined;
  return (combate ? fichaDeCombate(combate) : informe ? fichaDeInforme(p, informe) : que === 'r' ? fichaDeRecuerdo(p, id) : '') || undefined;
}

export const PESTANA_HAZANAS: PestanaDeBase = {
  pintar: ({ proyeccion: p }) => ({ html: `${trofeos(p)}${tusCombates()}${plazas(p)}`, ficha: ficha(p) }),
  cablear: ({ cuerpo, repintar, abrirInforme, verEnMapa, proyeccion: p }: ContextoBase) => {
    alTocar(cuerpo, 'data-hazana', (x) => { mirado = mirado === x ? null : x; repintar(); });
    alTocar(cuerpo, 'data-ficha-x', () => { mirado = null; repintar(); });
    alTocar(cuerpo, 'data-todos-combates', () => { todos = true; repintar(); });
    alTocar(cuerpo, 'data-informe', () => abrirInforme(combates().find((x) => `c:${x.version}` === mirado)!));
    alTocar(cuerpo, 'data-en-mapa', (id) => verEnMapa(plaza(p, id)!.posicion!));
  },
  soltar: () => { mirado = null; todos = false; },
};
