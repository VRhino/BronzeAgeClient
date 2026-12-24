// El campamento de mercenarios por dentro: su blasón, su barra, sus estandartes y la ventana «Campamento». Es la misma pantalla que la plaza; su CSS, en `estilos/sitios.css`.
import { bloqueDeDatos, capacidadDeViveres, type ProyeccionJugador } from '../apiCliente';
import { dibujo, dibujoA, figura } from '../dibujos/dibujos';
import { nombreDeCampamento } from '../mundo/analisisCampamento';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../paletas';
import type { Asentamiento, CampamentoMercenarios } from '../tiposDominio';
import { carroDe } from './almacenPuerta';
import { balda } from './baseBienes';
import { elegirPago, fuenteDePago, sitioDe, topeDe } from './baseTropas';
import { dondeVives, esperaParaMudarse } from './cartaBase';
import { barra } from './casillaObjeto';
import { fuentesDePago } from './columnaQuePaga';
import { confirmar } from './dialogo';
import { miColumna, nombreDeTropa } from './ejercitos';
import { estadoCliente } from './estadoCliente';
import type { ContextoCampamento, VentanaPlaza } from './ganchos';
import { DONDE_SE_RECLUTA } from './grafoTropas';
import { miles } from './juegoVisual';
import { acto, cinta, dato, datos, escapar, heroe, hueco, letrero } from './piezas';
import { alTocar, liderazgo, mandar, type Pintado } from './ventanaPlaza';

export function campamentoActual(p: ProyeccionJugador): CampamentoMercenarios | undefined {
  const u = p.heroe.ubicacion;
  return u.tipo === 'mercenarios' ? p.campamentosMercenarios.find((c) => c.id === u.campamentoId) : undefined;
}
export const vivesEn = (p: ProyeccionJugador, c: CampamentoMercenarios): boolean => c.residentesIds.includes(p.heroeId);

/** El campamento como plaza de mentira, para la Taberna y la Armería (que allí solo es tienda: no abre ningún metal). */
export const plazaDeCampamento = (c: Pick<CampamentoMercenarios, 'id' | 'posicion'>): Asentamiento => ({ id: c.id, posicion: c.posicion, edificios: [], cargos: {}, metalesArmeria: [] } as unknown as Asentamiento);

/** ¿Tiene tu Facción alguna plaza a la vista o en memoria? Sin ninguna, el campamento le vende la Caravana de Fundación. */
const faccionConPlaza = (p: ProyeccionJugador): boolean =>
  p.asentamientos.length > 0 || [...p.asentamientosAvistados, ...p.asentamientosConocidos].some((a) => a.faccionId === p.faccionId);

/** Las ventanas que hay ahora, solo las que se pueden usar: su id, su nombre y su dibujo. */
export function ventanasDeCampamento(p: ProyeccionJugador, c: CampamentoMercenarios): [VentanaPlaza, string, string][] {
  const lista: [VentanaPlaza, string, string, boolean?][] = [
    ['base', 'Campamento', 'mercenarios'], ['reclutamiento', 'Tropa', 'reclutar', vivesEn(p, c)], ['mercado', 'Mercado', 'mercado'], ['armeria', 'Armería', 'armeria'],
    ['mercenarios', 'Mercenarios', 'carpa', (c.tablon?.length ?? 0) > 0], ['taberna', 'Taberna', 'taberna', Boolean(p.faccionId)], ['fondo', 'Para fundar', 'caravana', Boolean(p.faccionId) && !faccionConPlaza(p)],
  ];
  return lista.filter(([, , , hay]) => hay ?? true).map(([id, nombre, dib]) => [id, nombre, dib]);
}

// ── Con qué pagas ──

/** Con lo que pagas aquí y adonde va lo que compras: tu almacén, si vives en él, o el carro que llevas; `null` si no llevas nada. */
interface Bolsa { con: 'almacenPersonal' | 'carro'; bienes: Record<string, number>; cabe: number; donde: string }
export function bolsaDe(p: ProyeccionJugador, c: CampamentoMercenarios): Bolsa | null {
  const f = fuenteDePago(p, c);
  if (!f) return null;
  const { bienes, capacidad } = f.pagarCon === 'carro' ? carroDe(p) : { bienes: p.heroe.almacenPersonal ?? {}, capacidad: p.heroe.capacidadAlmacenPersonal ?? 0 };
  return { con: f.pagarCon, bienes, cabe: capacidad, donde: f.nombre };
}

/** El almacén y el carro, para elegir con cuál pagas; con uno solo, lo que hay en él. */
export function htmlPagarCon(p: ProyeccionJugador, c: CampamentoMercenarios): string {
  const fuentes = fuentesDePago(p, c), elegida = fuenteDePago(p, c);
  if (fuentes.length < 2) return `<div class="st-viv st-recl">${dibujoA('caravana', 60)}<span>${elegida ? `<b>${miles(Math.floor(elegida.oro))} de oro en tu carro</b><small>Pagas con él, y lo que compres se carga en él.</small>` : '<b>No llevas con qué pagar</b><small>Entra con tu columna: su carro paga y carga lo que compres.</small>'}</span></div>`;
  return `<div class="st-paga" role="group" aria-label="Pagar con">${fuentes.map((f) => `<button type="button" data-pagar="${f.pagarCon}" aria-pressed="${f.pagarCon === elegida?.pagarCon}">${dibujoA(f.pagarCon === 'carro' ? 'caravana' : 'alijo', 34)}<span><b>${f.pagarCon === 'carro' ? 'Tu carro' : 'Tu almacén'}</b><small>${miles(Math.floor(f.oro))} de oro</small></span></button>`).join('')}</div>`;
}
export const cablearPagarCon = (c: ContextoCampamento): void => alTocar(c.cuerpo, 'data-pagar', (con) => { elegirPago(con); c.refrescar(); });

// ── Arriba: el blasón y la barra ──

const sitio = (c: CampamentoMercenarios, p: ProyeccionJugador): string => nombreDeCampamento(estadoCliente.mapaCache?.mapa, p.campamentosMercenarios, c.id);
const viven = (n: number): string => (n === 1 ? 'héroe vive aquí' : 'héroes viven aquí');

export function htmlBlasonCampamento(p: ProyeccionJugador, c: CampamentoMercenarios): string {
  const n = c.residentesIds.length, vives = vivesEn(p, c);
  return `<span class="pz-escudo">${dibujo('mercenarios')}</span><h1>Campamento</h1><small>De mercenarios, ${escapar(sitio(c, p))}</small><b class="st-estas${vives ? ' si' : ''}">${vives ? 'Vives aquí' : 'Estás de paso'}</b>
    <button type="button" class="pz-gente" data-abrir="base"${letrero('El campamento', ['Quién vive aquí, qué hay y dónde está tu tropa.'])}><b>${n}</b> ${viven(n)}</button>`;
}

/** Un medidor de la barra con una sola cosa: se llena hasta su tope y, al tocarlo, hace algo. */
export const medidor = (atributos: string, id: string, n: number, tope: number, nombre: string, detalle: string): string =>
  `<button type="button" class="pz-estado st-solo2" ${atributos}${letrero(nombre, [detalle])} aria-label="${nombre}: ${n}. ${detalle}"><span class="pz-bien">${hueco(id, n / (tope || 1))}${miles(n)} / ${miles(tope)}</span></button>`;

/** Tu oro y lo que más tienes en lo que paga, los víveres (un toque los llena) y, si vives aquí, los reclutas. */
export function htmlBarraCampamento(p: ProyeccionJugador, c: CampamentoMercenarios): string {
  const b = bolsaDe(p, c), bien = (r: string, n: number): string =>
    `<span class="pz-bien"${letrero(RECURSO_NOMBRE[r] ?? r, [`Tienes ${miles(n)} en ${b!.donde}.`])}>${hueco(`r-${r}`, n / (b!.cabe || 1))}${miles(n)}</span>`;
  const mas = Object.entries(b?.bienes ?? {}).filter(([r, n]) => n >= 1 && r !== 'oro').sort((x, y) => y[1] - x[1]).slice(0, 4);
  const come = Math.floor(p.heroe.viveres ?? 0), caben = capacidadDeViveres() * Math.max(1, miColumna(p)?.participantes.length ?? 1), llenos = come >= caben, gente = p.mercadoCampamento?.reclutamiento;
  return `${b ? `<button type="button" class="pz-almacen" data-bolsa aria-label="Abrir tus bienes">${[['oro', b.bienes.oro ?? 0] as [string, number], ...mas].map(([r, n]) => bien(r, Math.floor(n))).join('')}</button>` : ''}
    <div class="pz-medidores">${medidor('data-llenar', 'r-trigo', come, caben, 'Tus víveres', llenos ? 'Llenos.' : 'Aquí te los llenan gratis: toca.')}${
      vivesEn(p, c) && gente ? medidor('data-abrir="reclutamiento"', 'g-pesants', Math.floor(gente.poblacion), Math.floor(gente.topePoblacion), 'Reclutas', 'De aquí salen los soldados.') : ''}</div>`;
}

// ── La ventana «Campamento» ──

export function htmlCampamento(x: ContextoCampamento): Pintado {
  const { proyeccion: p, campamento: c } = x, vives = vivesEn(p, c), n = c.residentesIds.length, gente = p.mercadoCampamento?.reclutamiento, puede = new Set(ventanasDeCampamento(p, c).map(([id]) => id)), columna = miColumna(p);
  const cadaHoras = bloqueDeDatos<{ mercado?: { cadaHoras?: number } }>('MERCENARIOS', x.refrescar)?.mercado?.cadaHoras;
  const militares = DONDE_SE_RECLUTA.filter((e) => e !== 'centroUrbano' && c.edificios.includes(e));
  const edificios: [string, string, VentanaPlaza, string, string][] = [
    ['e-taberna', 'Taberna', 'taberna', 'Noticias del mundo', 'Solo con Facción'], ['e-mercado', 'Mercado', 'mercado', cadaHoras ? `Repone cada ${cadaHoras} h` : 'Compra bienes', ''],
    ...militares.map((e): [string, string, VentanaPlaza, string, string] => [`e-${e}`, EDIFICIO_NOMBRE[e] ?? e, 'reclutamiento', 'Recluta tropa', 'Solo si vives aquí']), ['e-armeria', 'Armería', 'armeria', 'Armas y caballos', ''],
  ];
  const tropa = p.heroe.escuadrones.filter((s) => vives || (s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === columna?.id));
  return {
    html: `<div class="st-acampa">${dibujo('sala-noche')}<div>${dibujoA('carpa', 112)}${vives ? heroe(p.heroe.classDefinitionId, 96, 'y') : dibujoA('columna', 78)}<span class="st-fuego">${dibujoA('hoguera', 66)}</span>${dibujoA('carpa', 88, '#a8321d')}${dibujoA('carpa', 74, '#6fae45')}</div></div>
      <div class="st-enc">${dibujoA('hogar', 44)}${vives ? '<span><b>Vives aquí</b>Tu almacén y tu tropa están en este campamento.</span>'
        : `<span><b>Vives en ${escapar(dondeVives(p))}</b>Si te mudas aquí podrás reclutar, comprar trigo y usar tu almacén.</span>${acto('Vivir aquí', 'data-vivir', { clase: 'fuerte' })}`}</div>
      <div class="st-tres">${datos(dato(n, viven(n)), vives && gente ? dato(Math.floor(gente.poblacion), 'reclutas') : '', dato(c.edificios.filter((e) => e === 'vivienda').length, 'casas'))}</div>
      <p class="st-nota">${dibujoA('defensa', 32)}Es de todos: nadie puede pelear junto a su empalizada.</p>
      ${cinta('Qué hay')}<div class="st-edis">${edificios.map(([id, nombre, v, que, sin]) => `<button type="button" data-ir="${v}"${puede.has(v) ? '' : ' disabled'}>${dibujoA(id, 70)}<b>${escapar(nombre)}</b><small>${puede.has(v) ? que : sin}</small></button>`).join('')}</div>
      ${cinta(vives ? 'Tu tropa' : 'Tu tropa contigo')}${tropa.length ? `<div class="st-llevo">${tropa.map((s) => {
        const de = topeDe(s), [id, donde] = s.contenedor.tipo === 'campamento' && !s.enGuarnicion ? ['carpa', 'Aquí, en tu tienda'] : sitioDe(p, s);
        return `<div class="st-tarj si"><div>${figura(`t-${s.tropaId}`, 74)}<b>${escapar(nombreDeTropa(s.tropaId))}</b>${barra(s.cantidad / de, s.cantidad < de / 2 ? 'r' : '')}<small>${s.cantidad} de ${de}</small><small class="st-don">${dibujoA(id!, 22)}${escapar(donde!)}</small>${liderazgo(s.costeLiderazgo)}</div></div>`;
      }).join('')}</div>` : `<p class="vp-pista">${vives ? 'Aún no tienes tropa: se recluta aquí mismo.' : 'Vienes sin tropa.'}</p>`}
      ${vives ? `${cinta('Tu almacén')}${balda(p.heroe.almacenPersonal ?? {})}` : ''}`,
  };
}

export function cablearCampamento(c: ContextoCampamento): void {
  alTocar(c.cuerpo, 'data-vivir', async (_v, b) => {
    const { proyeccion: p, campamento } = c, enPlaza = !!p.heroe.residenciaId && !p.heroe.residenciaId.startsWith('camp-');
    if (await confirmar(`Dejas ${dondeVives(p)}${enPlaza ? ', con tus cargos y tu guarnición' : ''}. Tu almacén y tu tropa se vienen contigo.${esperaParaMudarse()}`, { titulo: '¿Vivir en el campamento?', aceptar: 'Vivir aquí' })) await mandar(c, b, 'residirEnCampamento', { heroeId: p.heroeId, campamentoId: campamento.id });
  });
}
