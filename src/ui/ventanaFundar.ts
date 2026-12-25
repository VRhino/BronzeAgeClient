// «FUNDAR» en el mundo: qué pide el suelo que pisa tu columna, qué tendría la plaza y cómo nace. Lo que se enseña u oculta sobre el terreno son las cuatro capas de aquí;
// lo pintan `mundo3d/marcas.ts` y las etiquetas. Quien decide si se funda es el motor.
import { bloqueDeDatos, costoCompletoDeCaravanaDeFundacion, costoDeRefundacion, techosDeZona, type ProyeccionJugador } from '../apiCliente';
import { calleMayor } from '../dibujos/calleMayor';
import { dibujo, dibujoDeNodo } from '../dibujos/dibujos';
import type { SitiosDeAldea } from '../mundo/fertilidad';
import { areaDe, dentroDe, zonasConocidas, type Contornos } from '../mundo/fronteras';
import { RECURSO_NOMBRE } from '../paletas';
import type { Caravana, Ejercito } from '../tiposDominio';
import type { MapaGenerado } from '../terreno';
import { columnaALaPuerta } from './ejercitos';
import { nombreDeFaccion } from './faccionLogica';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import type { ParcelaAlFundar } from './pestanaAsentamientos';
import { acto, banda, cabecera, cinta, cuantos, escapar, heroe, lacre, lenguetas, letrero, nota, recursos } from './piezas';
import { minutosDeProteccion } from './proteccionPlaza';
import type { EjeDeCalle, SitioDeFundacion } from './sitioDeFundacion';

type Punto = { x: number; y: number };
export type CapaDeFundar = 'trigo' | 'bosque' | 'nodos' | 'vale';
export const capasDeFundar: Record<CapaDeFundar, boolean> = { trigo: true, bosque: true, nodos: true, vale: true };
/** Por dónde irá la calle mayor de la plaza nueva. */
export const calleElegida: { eje: EjeDeCalle } = { eje: 'norte_sur' };

/** `tierra`: la que tendría la ciudad; `calle`, las puntas de su calle mayor, o `null` si no la eliges tú (la fija el agua o funda otro). */
export interface SueloDeFundar { centro: { x: number; y: number }; tierra: Contornos; calle: [Punto, Punto] | null; sitio: SitioDeFundacion; sitios: SitiosDeAldea | null; parcelas: ParcelaAlFundar[] }

/** Quién lleva la Caravana de Fundación: tú (`lleva`), el ejército de otro (`manda`), nadie aún (`espera`) o no hay (`sin`). */
type Caso = 'lleva' | 'manda' | 'espera' | 'sin';

const caravanaMia = (p: ProyeccionJugador): Caravana | undefined => p.caravanas.find((c) => c.titularId === p.heroeId && c.tipo === 'construccion');

function casoDe(p: ProyeccionJugador, col: Ejercito): Caso {
  const mia = caravanaMia(p);
  if (col.caravanaFundacionId || (mia && col.caravanasAdjuntasIds?.includes(mia.id))) return !col.liderId || col.liderId === p.heroeId ? 'lleva' : 'manda';
  return mia ? 'espera' : 'sin';
}

/** ¿Fundas tú con tu columna? Entonces eliges la calle mayor. */
export const fundasTu = (p: ProyeccionJugador, col: Ejercito): boolean => casoDe(p, col) === 'lleva';

function htmlCalle(calle: SueloDeFundar['calle']): string {
  const opcion = (eje: EjeDeCalle, nombre: string): string => `<button type="button" role="radio" data-calle="${eje}" aria-checked="${calleElegida.eje === eje}">${calleMayor(eje)}<b>${nombre}</b></button>`;
  return `${cinta('La calle mayor')}${calle ? `<p class="mu-pista">Por sus dos puntas se entra en la ciudad: ahí irán las puertas de la muralla, y por ahí la atacarán. Luego no se cambia.</p>
    <div class="mu-elige" role="radiogroup" aria-label="La calle mayor">${opcion('norte_sur', 'De norte a sur')}${opcion('este_oeste', 'De este a oeste')}</div>`
    : nota(dibujo('rio'), 'La decide el agua', 'Con el agua tan cerca, irá hacia ella por un lado y tierra adentro por el otro.')}`;
}

const capa = (id: CapaDeFundar, imagen: string, titulo: string, texto: string, grave = false): string =>
  `<button type="button" class="nota mu-capa${grave ? ' grave' : ''}" data-capa-fundar="${id}" aria-pressed="${capasDeFundar[id]}"><span class="nota-dib">${imagen}</span><span class="nota-tx"><b>${titulo}</b><span>${texto}</span></span><span class="mu-ver" aria-hidden="true"></span></button>`;

/** La tierra, por su fertilidad (0 a 1). */
const tierra = (f: number): string => (f >= 0.8 ? 'Tierra muy buena' : f >= 0.6 ? 'Tierra buena' : f >= 0.4 ? 'Tierra regular' : 'Tierra pobre');

/** La tierra que tendría y quién se queda con la que falta hasta la que toca a una ciudad nueva. */
function notaDeTierra(p: ProyeccionJugador, { centro, tierra: suya }: SueloDeFundar): string {
  const area = Math.round(areaDe(suya)), falta = Math.round(Math.PI * techosDeZona()[0]! ** 2) - area, lejos = (z: Contornos): number => Math.min(...z.flat().map((q) => Math.hypot(q.x - centro.x, q.y - centro.y)));
  const vecina = falta > 50 ? zonasConocidas(p).map((z) => ({ f: z.faccionId, d: lejos(z.contornos) })).sort((a, b) => a.d - b.d)[0] : undefined;
  return nota(dibujo('territorio'), `${miles(area)} u de tierra`, !vecina ? 'Montes, bosques y ríos frenan su frontera.' : `${vecina.f === p.faccionId ? 'Vuestra ciudad vecina' : escapar(nombreDeFaccion(p, vecina.f))} se queda con ${miles(falta)} u que tiene más a mano.`);
}

function htmlSitio(p: ProyeccionJugador, col: Ejercito, caso: Caso, suelo: SueloDeFundar, mapa: MapaGenerado): string {
  const { sitio, sitios, parcelas, centro, tierra: suya } = suelo, enTierra = dentroDe(suya), faltan = sitio.requisitos.filter((r) => r.falta), libres = parcelas.filter((x) => x.estado === 'libre').length, otras = parcelas.length - libres;
  const nodos = mapa.nodos.map((n) => ({ ...n, d: Math.hypot(n.posicion.x - centro.x, n.posicion.y - centro.y) })).filter((n) => enTierra(n.posicion)).sort((a, b) => a.d - b.d);
  const quien = caso === 'espera' ? nota(dibujo('caravana'), 'Tu caravana espera fuera', `Está parada en ${caravanaMia(p)?.origenCampamentoId ? 'su campamento de mercenarios' : 'su plaza'}. Llévala al salir de allí, o acerca tu ejército a la puerta y engánchala.`, '', 'grave')
    : caso === 'manda' ? nota(dibujo('columna'), `Funda ${nombreDeHeroe(p, col.liderId!)}, el Líder`, 'Tu ejército lleva la Caravana de Fundación. Si fundáis, serás fundador.', dibujo('corona'))
      : caso === 'sin' ? nota(dibujo('caravana'), 'No llevas la caravana', 'Sin una Caravana de Fundación no se funda. Mientras, puedes ir buscando sitio.', '', 'grave') : '';
  const espigas = Math.round((sitios?.mejor ?? 0) * 5 + 0.3);
  return `${quien}<div class="mu-fallo${sitio.motivo ? ' no' : ''}">${lacre(sitio.motivo ? 'Aquí no' : 'Aquí sí', sitio.motivo ? 'r' : 'v')}<div>${sitio.motivo ? `<b>${escapar(sitio.motivo)}</b>${faltan.filter((r) => r.falta !== sitio.motivo).map((r) => `<p>${escapar(r.falta!)}</p>`).join('')}` : '<b>Buen suelo para fundar</b><p>El sitio cumple todo lo que se pide.</p>'}</div></div>
    ${caso === 'lleva' ? htmlCalle(suelo.calle) : ''}
    ${cinta('Qué pide el suelo')}<div class="mu-pide">${sitio.requisitos.map((r) => `<div${r.falta ? ' class="mal"' : ''} tabindex="0"${letrero(r.nombre, [r.detalle])}>${dibujo(`suelo-${r.id}`)}<i>${r.falta ? '✕' : '✓'}</i><span>${r.nombre}</span></div>`).join('')}</div>
    ${cinta('Qué tendría la plaza')}
    ${notaDeTierra(p, suelo)}
    ${sitios?.validos.length ? capa('trigo', dibujo('r-trigo'), tierra(sitios.mejor), `<span class="mu-espigas" role="img" aria-label="Fertilidad ${Math.round(sitios.mejor * 10)} de 10">${[1, 2, 3, 4, 5].map((i) => `<i${i <= espigas ? ' class="ll"' : ''}>${dibujo('espiga')}</i>`).join('')}</span>Cabe la aldea agrícola, que pide el nivel 2.`)
    : capa('trigo', dibujo('r-trigo'), 'Sin tierra de trigo', 'No cabrá la aldea agrícola, que pide el nivel 2, hasta que la zona crezca.', true)}
    ${libres ? capa('bosque', dibujo('arbol'), libres === 1 ? 'Cabe 1 leñera' : `Caben ${libres} leñeras`, `<span class="mu-arboles">${dibujo('arbol').repeat(Math.min(libres, 14))}${otras ? `<span class="no">${dibujo('arbol').repeat(Math.min(otras, 7))}</span>` : ''}</span>${otras ? `${otras === 1 ? 'La parcela roja ya es' : `Las ${otras} rojas ya son`} de otros.` : 'Hay madera para construir.'}`)
    : capa('bosque', dibujo('arbol'), 'Sin leñeras', `${otras ? 'El bosque cercano ya es de otros. ' : ''}Sin madera no se pueden construir edificios nuevos.`, true)}
    ${nodos.length ? capa('nodos', dibujo('n-cobre'), cuantos(nodos.length, 'yacimiento'), `<span class="mu-vetas">${nodos.map((n) => `<span${letrero(RECURSO_NOMBRE[n.tipo] ?? n.tipo, [`Yacimiento ${n.rareza}, a ${Math.round(n.d)} de la plaza.`])}>${dibujo(dibujoDeNodo(n.tipo))}<b>${n.cantidadInicial}</b>${escapar(RECURSO_NOMBRE[n.tipo] ?? n.tipo)}</span>`).join('')}</span>`)
    : capa('nodos', dibujo('n-cobre'), 'Ningún yacimiento', 'Ni piedra ni metal hasta que la zona crezca.', true)}
    ${capa('vale', '<span class="mu-mancha"></span>', 'Dónde se puede fundar', 'Las manchas doradas del suelo.')}`;
}

function htmlNace(): string {
  const f = bloqueDeDatos<{ materialesIniciales?: Record<string, number>; viviendasIniciales?: number; maxJugadoresFundacionGrupal?: number }>('FUNDACION');
  const gente = bloqueDeDatos<{ pesants?: { inicial?: number } }>('POBLACION')?.pesants?.inicial ?? 60, horas = Math.round(minutosDeProteccion() / 60);
  const bandidos = bloqueDeDatos<{ fundacionales?: { cantidad?: number } }>('ORDEN_PUBLICO')?.fundacionales?.cantidad ?? 3;
  return `<div class="escena">${dibujo('ciudad1')}</div>
    ${nota(dibujo('e-vivienda'), `${gente} campesinos`, `Con ${f?.viviendasIniciales ?? 6} viviendas, una granja y el Centro Urbano.`)}
    ${nota(dibujo('e-almacen'), 'El almacén', recursos(Object.entries(f?.materialesIniciales ?? {})))}
    ${nota(dibujo('defensa'), 'Un día de paz', `Nadie puede asediarla en ${horas} horas, y la gente llega más deprisa.`)}
    ${nota(dibujo('bandidos1'), `${bandidos} campamentos de bandidos`, 'Salen dentro de su zona. No saquean el primer día.')}
    ${nota(dibujo('columna'), 'Los fundadores', `Todos los de tu Facción que van en el ejército, hasta ${f?.maxJugadoresFundacionGrupal ?? 5}. Cada uno elige si se muda.`)}
    ${nota(dibujo('corona'), 'Sin Gobernador', 'Lo nombra el Rey.')}`;
}

const htmlCaravana = (): string => `${cinta('Cómo conseguirla')}
  ${nota(dibujo('ciudad2'), 'Desde una plaza tuya', `De nivel 2 o más, en su Centro Urbano.<br>${recursos(Object.entries(costoCompletoDeCaravanaDeFundacion() ?? {}))}`)}
  ${nota(dibujo('mercenarios'), 'Si tu Facción no tiene plaza', `En un campamento de mercenarios, con lo que pongáis entre todos.<br>${recursos(Object.entries(costoDeRefundacion() ?? {}))}`)}`;

function htmlEspera(p: ProyeccionJugador, col: Ejercito): string {
  const s = Math.max(0, Math.ceil((col.fundacionPendienteHasta! - p.instante) / 1000)), fundadores = col.participantes.filter((x) => x.heroeId === p.heroeId || p.heroesVisibles.some((h) => h.heroeId === x.heroeId && !h.contratado));
  return `${cabecera('Fundando', 'data-panel-cerrar', 'ciudad1')}${banda}<div class="losa-cuerpo"><div class="escena mu-reloj">${dibujo('ciudad1')}<b>${s} s</b></div>
    ${cinta('Cada fundador elige casa')}<p class="mu-pista">La columna espera parada. Quien no conteste a tiempo se queda donde vive.</p>
    <div class="mu-escolta">${fundadores.map((x) => `<span class="mu-esq">${heroe(x.heroeId === p.heroeId ? p.heroe.classDefinitionId : p.heroesVisibles.find((h) => h.heroeId === x.heroeId)!.classDefinitionId, 66, x.heroeId === p.heroeId ? 'y' : '')}${x.heroeId === p.heroeId ? 'Tú' : escapar(nombreDeHeroe(p, x.heroeId))}</span>`).join('')}</div></div>
    ${!col.liderId || col.liderId === p.heroeId ? `<div class="losa-pie">${acto('Cancelar la fundación', 'data-fundar="cancelar"', { clase: 'peligroso' })}</div>` : ''}<p class="losa-fallo" data-campo="error-fundar" role="alert"></p>${banda}`;
}

export const esperandoAFundar = (p: ProyeccionJugador, col: Ejercito): boolean => (col.fundacionPendienteHasta ?? 0) > p.instante;

export function htmlFundar(p: ProyeccionJugador, col: Ejercito, lengua: number, suelo: SueloDeFundar | null, mapa: MapaGenerado | undefined): string {
  if (esperandoAFundar(p, col)) return htmlEspera(p, col);
  const caso = casoDe(p, col), van = caso === 'sin' ? ['El sitio', 'Cómo nace', 'La caravana'] : ['El sitio', 'Cómo nace'], cual = Math.min(lengua, van.length - 1);
  const aqui = caso === 'espera' && columnaALaPuerta(p, caravanaMia(p)!.posicionActual);
  const motivo = caso === 'espera' ? (aqui ? '' : 'Tu columna no está a su puerta.') : caso === 'manda' ? `Solo funda ${nombreDeHeroe(p, col.liderId!)}, el Líder.` : caso === 'sin' ? 'Te falta la Caravana de Fundación.' : !suelo || suelo.sitio.motivo ? 'Busca una mancha dorada en el suelo: allí sí se puede.' : '';
  const boton = caso === 'espera' ? acto('Enganchar la caravana', 'data-fundar="enganchar"', { id: 'caravana', clase: 'fuerte', apagado: motivo !== '' }) : acto('Fundar aquí', 'data-fundar="aqui"', { id: 'ciudad1', clase: 'fuerte', apagado: motivo !== '' });
  return `${cabecera('Fundar una plaza', 'data-panel-cerrar', 'ciudad1')}${banda}${lenguetas(van, cual, 'data-lengua')}
    <div class="losa-cuerpo">${cual === 1 ? htmlNace() : cual === 2 ? htmlCaravana() : suelo && mapa ? htmlSitio(p, col, caso, suelo, mapa) : '<p class="mu-pista">Mirando el suelo…</p>'}</div>
    <p class="losa-fallo" data-campo="error-fundar" role="alert"></p><div class="losa-pie">${boton}</div><p class="losa-motivo">${escapar(motivo)}</p>${banda}`;
}

/** Las órdenes de la ventana. `fundar` y `repintar` (al poner o quitar una capa, o elegir la calle) son cosa de quien la monta. */
export function cablearFundar(raiz: HTMLElement, p: ProyeccionJugador, col: Ejercito, ejecutar: (tipo: string, params: object) => Promise<string | null>, fundar: () => Promise<string | null>, repintar: () => void): void {
  raiz.querySelectorAll<HTMLButtonElement>('[data-capa-fundar]').forEach((b) => b.addEventListener('click', () => { const c = b.dataset.capaFundar as CapaDeFundar; capasDeFundar[c] = !capasDeFundar[c]; repintar(); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-calle]').forEach((b) => b.addEventListener('click', () => { calleElegida.eje = b.dataset.calle as EjeDeCalle; repintar(); }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-fundar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const mensaje = await (b.dataset.fundar === 'aqui' ? fundar() : b.dataset.fundar === 'cancelar' ? ejecutar('cancelarFundacionPendiente', { heroeId: p.heroeId })
      : ejecutar('adjuntarCaravana', { ejercitoId: col.id, caravanaId: caravanaMia(p)?.id, heroeId: p.heroeId }));
    b.disabled = false;
    const error = raiz.querySelector<HTMLElement>('[data-campo="error-fundar"]');
    if (error) error.textContent = mensaje ?? '';
  }));
}
