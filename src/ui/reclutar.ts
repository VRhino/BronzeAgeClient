// Reclutar: un patio por edificio con su tropa de pie y, al tocar una, su ficha con lo que cuesta. En la plaza y en tu campamento de mercenarios. Su CSS, en `estilos/reclutar.css`.
// En la plaza recluta quien vive en ella y, mientras no lo cierren el Gobernador o el General, el ciudadano que entra con su columna: su tropa nueva va a esa columna y ha de caber en
// su Liderazgo. En el campamento, quien vive en él, pagando solo con oro. Un héroe tiene una escuadra por tropa. Solo sale lo que se puede reclutar y lo que ya se tiene.
import { costeDeLiderazgo, origenDeTropa, tropasReclutables, type ProyeccionJugador, type TropaReclutable } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, CampamentoMercenarios, Escuadron } from '../tiposDominio';
import { adoptadasEn, cupoEra, datosDelArbol, eraOrd, erasOrdenadas, ultimaEraVisible } from './arbolTecnologias';
import { cobroDelCampamento, comoReponer, costeEnPlaza, elegirPago, fuenteDePago } from './baseTropas';
import { barra } from './casillaObjeto';
import { fuentesDePago } from './columnaQuePaga';
import { resideEnPlaza, tieneCargoEnPlaza } from './cargosPlaza';
import { miColumna } from './ejercitos';
import { ROMANO } from './fichaCombate';
import { cabezaDeTropa, detalleDeTropa, enSuPatio, patio, ranura, ranuraDeRecurso, recordarPlegables } from './fichaTropa';
import type { ContextoPlaza } from './ganchos';
import { DONDE_SE_RECLUTA, estadoPlazaDe, grafoDe, nombreEdificio, seRecluta, type EstadoPlaza } from './grafoTropas';
import { miles } from './juegoVisual';
import { acto, cuantos, escapar, letrero } from './piezas';
import { alTocar, cifra, cuantoHay, faltan, fila, liderazgo, mandar, motivoDePago, nada, palanca, type Pintado } from './ventanaPlaza';

let elegida: string | null = null;

const escuadraDe = (p: ProyeccionJugador, tropaId: string): Escuadron | undefined => p.heroe.escuadrones.find((s) => s.tropaId === tropaId);
const porTier = (a: TropaReclutable, b: TropaReclutable): number => (a.tier ?? 0) - (b.tier ?? 0) || a.nivelRequerido - b.nivelRequerido;
const yaEsTuya = (s: Escuadron, t: TropaReclutable, boton: string): string =>
  `<div class="bp-act"><span class="ra-tuya">${dibujoA('ejercito', 34)}<span><b>Ya es tuya</b>${s.cantidad < t.unidadesPorDefecto ? `Tiene ${s.cantidad} de ${t.unidadesPorDefecto} hombres.` : 'Está completa.'}</span></span>${boton}</div>`;
const motivoRojo = (texto: string): string => `<span class="ra-mot">${escapar(texto)}</span>`;

// ── En la plaza ──

/** Cómo recluta el jugador en `a` (`reclutamiento::permiso` del motor): `todo` si reside; `ciudadano` si es de su Facción, no reside y no está vetado (escuadras nuevas a su columna);
 * `soloReponer` si además la plaza lo cerró; `no` en otro caso. */
type PermisoDeReclutar = 'todo' | 'ciudadano' | 'soloReponer' | 'no';
export function permisoDeReclutar(p: ProyeccionJugador, a: Asentamiento): PermisoDeReclutar {
  if (resideEnPlaza(p, a)) return 'todo';
  if (!p.faccionId || a.faccionId !== p.faccionId || (a.vetadosIds ?? []).includes(p.heroeId)) return 'no';
  return a.reclutamientoCerradoACiudadanos ? 'soloReponer' : 'ciudadano';
}

/** El Liderazgo que ya lleva fuera del campamento y de la guarnición de visita de `a` (lo que cuenta el motor para la escuadra nueva de un ciudadano, que va a su columna). */
export function liderazgoFuera(p: ProyeccionJugador, a: Asentamiento): number {
  return p.heroe.escuadrones
    .filter((s) => s.contenedor.tipo !== 'campamento' && !(s.contenedor.tipo === 'plaza' && s.contenedor.asentamientoId === a.id))
    .reduce((t, s) => t + s.costeLiderazgo, 0);
}

/** ¿Abre y cierra el reclutamiento a los ciudadanos? El Gobernador o el General de la plaza, que residen en ella (y están dentro: es su ventana). */
export const mandaReclutamiento = (p: ProyeccionJugador, a: Asentamiento): boolean =>
  resideEnPlaza(p, a) && (tieneCargoEnPlaza(p, a, 'gobernador') || tieneCargoEnPlaza(p, a, 'general'));

const GENTE = { pesants: ['Campesinos', 'g-pesants'], artesanos: ['Artesanos', 'g-artesanos'], nobleza: ['Nobles', 'g-nobleza'] } as const;
const libres = (a: Asentamiento, t: TropaReclutable): number => Math.floor(a.poblacion?.[origenDeTropa(t)] ?? 0);

/** Lo que gasta el almacén de la plaza en reclutar la tropa entera. */
const costeDe = (t: TropaReclutable): Record<string, number> => costeEnPlaza(t, t.unidadesPorDefecto);

/** Por qué no recluta aquí nada nuevo, o vacío si puede. */
function veda(p: ProyeccionJugador, a: Asentamiento): string {
  const permiso = permisoDeReclutar(p, a);
  return permiso === 'no' ? 'Aquí no puedes reclutar' : permiso === 'soloReponer' ? 'Aquí solo repones las que ya tienes' : permiso === 'ciudadano' && !miColumna(p) ? 'Entra con tu columna para reclutarla' : '';
}

/** Por qué no se puede reclutar esa tropa: en pocas palabras, para su patio, y entero, para su ficha. */
function pega(p: ProyeccionJugador, a: Asentamiento, t: TropaReclutable): [string, string] | null {
  const lleva = liderazgoFuera(p, a) + costeDeLiderazgo(t.id), coste = costeDe(t), sin = faltan(a, coste);
  if (permisoDeReclutar(p, a) === 'ciudadano' && lleva > p.heroe.liderazgoBase) return ['No te cabe', `Con ella llevarías ${lleva} de ${p.heroe.liderazgoBase} de Liderazgo`];
  if (sin.length) return [sin.length > 1 ? `Faltan ${sin.length} cosas` : motivoDePago(a, coste), motivoDePago(a, coste)];
  const gente = GENTE[origenDeTropa(t)][0].toLowerCase();
  return libres(a, t) < t.unidadesPorDefecto ? [`Faltan ${gente}`, `Faltan ${gente}`] : null;
}

/** Lo que manda arriba: el interruptor de quien puede, o cómo recluta quien no vive aquí. */
function quienRecluta(p: ProyeccionJugador, a: Asentamiento): string {
  if (mandaReclutamiento(p, a)) {
    const abierto = !a.reclutamientoCerradoACiudadanos;
    return fila(dibujoA('puerta', 44), abierto ? 'Abierto a los de otras plazas' : 'Cerrado a los de otras plazas', abierto ? 'Se llevan la tropa en su columna y la paga esta plaza.' : 'Solo reponen la tropa que ya tienen.', palanca(abierto, 'Los de otras plazas reclutan aquí', 'data-abre'));
  }
  const aviso = (dib: string, titulo: string, texto: string): string => `<div class="bp-avi">${dibujoA(dib, 40)}<p><b>${titulo}</b> ${texto}</p></div>`;
  switch (permisoDeReclutar(p, a)) {
    case 'todo': return '';
    case 'no': return (a.vetadosIds ?? []).includes(p.heroeId) ? aviso('candado', 'Estás vetado en esta plaza.', 'Aquí no reclutas.') : '';
    case 'soloReponer': return aviso('candado', 'La plaza ha cerrado el reclutamiento a los de fuera.', 'Aquí solo repones las tropas que ya tienes.');
    case 'ciudadano': {
      if (!miColumna(p)) return aviso('columna', 'Has entrado sin tu columna.', 'La tropa nueva iría en ella: entra con tu columna para reclutar.');
      const lleva = liderazgoFuera(p, a), cabe = p.heroe.liderazgoBase;
      return `<div class="ra-col">${dibujoA('columna', 58)}<span><b>No vives aquí: la tropa nueva va a tu columna</b><span class="bp-cupo">${liderazgo(`${lleva} de ${cabe}`)}${barra(lleva / cabe, lleva > cabe ? 'r' : '')}</span>Come de tus víveres y la paga la plaza.</span></div>`;
    }
  }
}

/** Cuánto falta para la Era siguiente, que trae tropas nuevas. */
function eraQueViene(E: EstadoPlaza): string {
  const D = datosDelArbol()!, orden = ultimaEraVisible(D, E.adoptadas), era = erasOrdenadas(D).find((x) => x.orden === orden), mundo = eraOrd(D, E.eraMundo);
  if (!era || orden >= (erasOrdenadas(D).at(-1)?.orden ?? 1)) return '';
  if (orden > mundo) return `<div class="ra-era">${dibujoA('aedas', 50)}<span><b>Era ${ROMANO[orden]}: ${escapar(era.nombre)}</b>Aún no ha empezado en el mundo. Traerá tropas nuevas.</span></div>`;
  const pide = cupoEra(D, orden), tiene = adoptadasEn(D, E.adoptadas, orden);
  return `<div class="ra-era">${dibujoA('aedas', 50)}<span><b>Era ${ROMANO[orden]}: ${escapar(era.nombre)}</b><span class="ra-cta" role="img" aria-label="${tiene} de ${pide}">${Array.from({ length: pide }, (_, i) => `<i${i < tiene ? ' class="ll"' : ''}></i>`).join('')}</span>Con ${cuantos(pide - tiene, 'tecnología')} más se abre la Era ${ROMANO[orden + 1]} y llegan tropas nuevas.</span></div>`;
}

export function htmlReclutar({ proyeccion: p, asentamiento: a, refrescar }: ContextoPlaza): Pintado {
  const D = datosDelArbol(refrescar), E = estadoPlazaDe(p, a);
  if (!D) return { html: nada('reclutar', 'Un momento', 'Cargando las tropas.') };
  if (!E) return { html: nada('reclutar', 'Sin Facción no se recluta', 'Las tropas llegan con las tecnologías de tu Facción.') };
  const G = grafoDe(D), salen = D.tropas.filter((t) => seRecluta(G, E, t.id) || escuadraDe(p, t.id)).sort(porTier), prohibido = veda(p, a);
  const patios = DONDE_SE_RECLUTA.map((edificio) => {
    const suyas = salen.filter((t) => t.edificio === edificio), nivel = E.niveles[edificio] ?? 0, centro = edificio === 'centroUrbano';
    return suyas.length ? patio(`e-${edificio}`, nombreEdificio(edificio), centro ? 'Gente de leva' : nivel ? `Nivel ${ROMANO[nivel] ?? nivel}` : 'La plaza no tiene', suyas.map((t) => {
      const mia = escuadraDe(p, t.id), q = mia || prohibido ? null : pega(p, a, t);
      return enSuPatio(t, mia?.cantidad, elegida === t.id, Boolean(q), mia ? 'Es tuya' : prohibido ? '' : q ? `<em>${escapar(q[0])}</em>` : '<strong>Puedes</strong>');
    }).join(''), !centro && !nivel) : '';
  }).join('');
  const t = salen.find((x) => x.id === elegida);
  return {
    html: `<div class="ra-gente">${(['pesants', 'artesanos', 'nobleza'] as const).map((k) => `<span tabindex="0"${letrero(`${GENTE[k][0]} libres`, ['De aquí salen los soldados', 'No se recluta si los talleres y los campos se quedan sin brazos'])}>${dibujoA(GENTE[k][1], 62)}<span><b>${miles(Math.floor(a.poblacion?.[k] ?? 0))}</b>${GENTE[k][0].toLowerCase()} libres</span></span>`).join('')}</div>
      ${quienRecluta(p, a)}${patios || nada('reclutar', 'Aún no puedes reclutar ninguna tropa aquí', 'Llegan con las tecnologías de tu Facción y con su edificio.')}${eraQueViene(E)}`,
    ficha: t && `${cabezaDeTropa(t, `${nombreEdificio(t.edificio)}${t.edificio === 'centroUrbano' ? '' : ` de nivel ${ROMANO[t.nivelRequerido] ?? t.nivelRequerido}`}. ${D.tec[t.tecnologia]?.nombre ?? ''}.`)}${pagaLaPlaza(p, a, t, seRecluta(G, E, t.id))}${detalleDeTropa(p, t, true)}`,
  };
}

function pagaLaPlaza(p: ProyeccionJugador, a: Asentamiento, t: TropaReclutable, seRecluta: boolean): string {
  const mia = escuadraDe(p, t.id), prohibido = veda(p, a), coste = costeDe(t), [nombre, dib] = GENTE[origenDeTropa(t)];
  if (mia) return yaEsTuya(mia, t, acto(mia.cantidad < t.unidadesPorDefecto ? 'Reponerla en tu base' : 'Verla en tu base', `data-en-base="${escapar(mia.id)}"`, { clase: 'fuerte' }));
  if (!seRecluta) return '';
  const q = prohibido ? null : pega(p, a, t), sinMaterial = faltan(a, coste).some((r) => r !== 'oro');
  return `<div class="ra-rans">${ranura(dibujoA(dib, 42), t.unidadesPorDefecto, libres(a, t), nombre)}${Object.entries(coste).map(([r, n]) => ranuraDeRecurso(r, n, cuantoHay(a, r))).join('')}</div>
    <div class="bp-act">${prohibido ? motivoRojo(prohibido) : `${q ? motivoRojo(q[1]) : ''}${q && sinMaterial && resideEnPlaza(p, a) ? acto('Ir al Mercado', 'data-ir="mercado"') : ''}${acto(`Reclutar ${t.unidadesPorDefecto}`, 'data-recluta', { clase: 'fuerte', apagado: Boolean(q) })}`}</div>`;
}

export function cablearReclutar(c: ContextoPlaza): void {
  const { cuerpo, asentamiento: a, proyeccion: p } = c;
  alTocar(cuerpo, 'data-abre', (_v, b) => void mandar(c, b, 'cerrarReclutamientoACiudadanos', { asentamientoId: a.id, cerrado: !a.reclutamientoCerradoACiudadanos }));
  alTocar(cuerpo, 'data-en-base', (id) => c.verTropa(id));
  alTocar(cuerpo, 'data-recluta', (_v, b) => void mandar(c, b, 'reclutarTropa', { asentamientoId: a.id, heroeId: p.heroeId, tropaId: elegida }));
  cablearEleccion(cuerpo, c.refrescar);
}
function cablearEleccion(cuerpo: HTMLElement, repintar: () => void): void {
  alTocar(cuerpo, 'data-tropa', (id) => { elegida = elegida === id ? null : id; repintar(); });
  alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; repintar(); });
  recordarPlegables(cuerpo);
}

// ── En tu campamento de mercenarios ──

/** Lo que recibe una ventana del campamento. */
export type ContextoCampamento = Pick<ContextoPlaza, 'proyeccion' | 'cuerpo' | 'ejecutar' | 'refrescar'> & { campamento: CampamentoMercenarios };

/** Las que recluta cualquiera que viva en él, a precio fijo: el héroe nace con ellas. */
const LEVAS = new Set(['lenadores', 'granjeros', 'mineros']);
/** Lo que falta para tener entera esa tropa y lo que cuesta; `fuera`: es tuya y no está aquí. */
function enCampamento(p: ProyeccionJugador, t: TropaReclutable): { mia?: Escuadron; faltan: number; fuera: boolean; cobro: ReturnType<typeof cobroDelCampamento> } {
  const mia = escuadraDe(p, t.id), quedan = t.unidadesPorDefecto - (mia?.cantidad ?? 0);
  return { mia, faltan: quedan, fuera: Boolean(mia && quedan > 0 && comoReponer(p, mia, [t])?.tipo !== 'campamento'), cobro: cobroDelCampamento(p, t.id, quedan) };
}

export function htmlTropaDeCampamento({ proyeccion: p, campamento: c, refrescar }: ContextoCampamento): Pintado {
  if (!c.residentesIds.includes(p.heroeId)) return { html: nada('hogar', 'No vives aquí', 'Solo se recluta donde vives. En Resumen puedes mudarte a este campamento.') };
  const tropas = tropasReclutables(refrescar), oferta = p.mercadoCampamento?.reclutamiento;
  if (!tropas || !oferta) return { html: nada('reclutar', 'Un momento', 'Cargando las tropas.') };
  const casaDe = (t: TropaReclutable): string => (LEVAS.has(t.id) ? 'centroUrbano' : t.edificio), vende = (t: TropaReclutable): boolean => oferta.tropas.some((o) => o.tropaId === t.id && o.desbloqueada);
  const salen = tropas.filter((t) => (casaDe(t) === 'centroUrbano' ? LEVAS.has(t.id) : c.edificios.includes(t.edificio)) && (vende(t) || escuadraDe(p, t.id))).sort(porTier);
  const patios = DONDE_SE_RECLUTA.map((casa) => {
    const suyas = salen.filter((t) => casaDe(t) === casa), leva = casa === 'centroUrbano';
    return suyas.length ? patio(leva ? 'carpa' : `e-${casa}`, leva ? 'Campamento' : nombreEdificio(casa), leva ? 'Gente de leva' : 'Ya con su equipo', suyas.map((t) => {
      const { mia, faltan: quedan, fuera, cobro } = enCampamento(p, t);
      return enSuPatio(t, mia?.cantidad, elegida === t.id, Boolean(cobro?.motivo && quedan > 0 && !fuera), quedan <= 0 || !cobro ? 'Es tuya' : fuera ? 'Está fuera' : `<span class="vp-precio"><span${cobro.oro > (cobro.fuente?.oro ?? 0) ? ' class="no"' : ''}>${miles(cobro.oro)}${dibujoA('r-oro', 18)}</span></span>`);
    }).join('')) : '';
  }).join('');
  const fuentes = fuentesDePago(p, c), fuente = fuenteDePago(p, c), t = salen.find((x) => x.id === elegida);
  return {
    html: `<div class="ra-col">${dibujoA('g-pesants', 62)}<span><b>${cuantos(Math.floor(oferta.poblacion), 'recluta')}</b><span class="bp-cupo">${barra(oferta.poblacion / Math.max(1, oferta.topePoblacion), 'o')}</span>Caben ${miles(Math.floor(oferta.topePoblacion))}. De aquí salen los soldados.</span></div>
      <div class="bp-lin">Pagar con${fuentes.map((f) => `<button type="button" class="vp-liso" data-pagar="${f.pagarCon}" aria-pressed="${f.pagarCon === fuente?.pagarCon}">${escapar(f.nombre)}, ${miles(Math.floor(f.oro))}${dibujoA('r-oro', 20)}</button>`).join('')}</div>${patios}`,
    ficha: t && `${cabezaDeTropa(t, LEVAS.has(t.id) ? 'Leva del campamento: tu héroe nace con ella.' : `${nombreEdificio(t.edificio)} del campamento.`)}${pagasTu(p, t)}${detalleDeTropa(p, t, false)}`,
  };
}

function pagasTu(p: ProyeccionJugador, t: TropaReclutable): string {
  const { mia, faltan: quedan, fuera, cobro } = enCampamento(p, t), reclutas = Math.floor(p.mercadoCampamento?.reclutamiento?.poblacion ?? 0);
  if (mia && (quedan <= 0 || !cobro)) return yaEsTuya(mia, t, '');
  if (!cobro) return '';
  return `<div class="ra-rans">${ranura(dibujoA('g-pesants', 42), quedan, reclutas, 'Reclutas')}${ranuraDeRecurso('oro', cobro.oro, Math.floor(cobro.fuente?.oro ?? 0))}</div>
    <div class="bp-act">${fuera ? motivoRojo('Se repone cuando esté aquí o en tu columna, a la puerta') : cobro.motivo ? motivoRojo(cobro.motivo) : `<span class="ra-tuya">${dibujoA('r-oro', 30)}<span><b>A ${cifra(cobro.porSoldado)} cada soldado</b>${LEVAS.has(t.id) ? 'Precio fijo.' : 'Con su equipo.'}</span></span>`}${
      acto(`${mia ? 'Reponer' : 'Reclutar'} ${quedan}`, 'data-recluta', { clase: 'fuerte', apagado: fuera || Boolean(cobro.motivo) })}</div>`;
}

export function cablearTropaDeCampamento(c: ContextoCampamento): void {
  alTocar(c.cuerpo, 'data-pagar', (con) => { elegirPago(con); c.refrescar(); });
  alTocar(c.cuerpo, 'data-recluta', (_v, b) => void mandar(c, b, 'reclutarEnCampamento', { tropaId: elegida, pagarCon: fuenteDePago(c.proyeccion, c.campamento)?.pagarCon ?? 'almacenPersonal' }));
  cablearEleccion(c.cuerpo, c.refrescar);
}
