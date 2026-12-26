// Tu base › Tropas: tus huestes (los loadouts), todas tus escuadras en su orden de combate y, al tocar una, cómo forma, cómo se repone y su sitio en la guarnición.
import { oroPorSoldado, origenDeTropa, tropasReclutables, type ProyeccionJugador, type TropaReclutable } from '../apiCliente';
import { dibujoA, figura } from '../dibujos/dibujos';
import type { Asentamiento, CampamentoMercenarios, Escuadron, Loadout } from '../tiposDominio';
import { nombreDeEtapa } from './avanzadas';
import { nombrePlaza, residencia, type ContextoBase, type PestanaDeBase } from './baseComun';
import { barra } from './casillaObjeto';
import { fuentesDePago, type FuenteDePago, type PagarCon } from './columnaQuePaga';
import { factorDeDecisiones } from './decisiones';
import { confirmar } from './dialogo';
import { miColumna, nombreDeTropa } from './ejercitos';
import { minutosHerido } from './panelHeroe';
import { nombreDeCaravana } from './flotaLogica';
import { acto, cinta, cuantos, escapar, letrero, tier } from './piezas';
import { dibujoDeFormacion, formacionesDeTropa, nombreDeFormacion, progresoDeEscuadra, siguienteHabilidad } from './progresionEscuadra';
import { nombreDePueblo } from './pueblos';
import { aLaPuerta as aLaPuertaDe } from './puerta';
import { rarezaDeTropa } from './tropaConColor';
import { adoptadasDe, alTocar, liderazgo, mandar, nada, nombreDeRecurso, precio } from './ventanaPlaza';

let hueste: string | null = null;
let elegida: string | null = null;
export const elegirEscuadra = (id: string): void => { elegida = id; };
/** La hueste que se está haciendo (`loadoutId` ausente) o cambiando. */
let borrador: { loadoutId?: string; displayName: string; squadIds: string[]; activo: boolean } | null = null;
/** De dónde sale el oro al reponer en el campamento. */
let pagarCon: PagarCon | null = null;

// ── Reponer ──

/** Cómo se repone una escuadra desde donde está el héroe ahora, o `null` si aquí no se puede. */
type Reponer =
  | { tipo: 'plaza'; asentamientoId: string; faltan: number; coste: Record<string, number>; a: Asentamiento; motivo: string }
  | { tipo: 'campamento'; faltan: number; oro: number; motivo: string };

/** ¿Está esta columna a la puerta del lugar de ese punto (a `radioPuerta` de su borde)? */
function aLaPuerta(p: ProyeccionJugador, ejercitoId: string, puerta: { x: number; y: number }): boolean {
  const col = p.ejercitos.find((x) => x.id === ejercitoId);
  return Boolean(col && aLaPuertaDe(p, col.posicionActual, puerta));
}

/** El campamento de mercenarios donde resides si estás en él (dentro o con tu columna a su puerta), como `esta_en_el_campamento` del motor. */
function campamentoAMano(p: ProyeccionJugador): CampamentoMercenarios | undefined {
  const c = p.campamentosMercenarios.find((x) => x.residentesIds.includes(p.heroeId)), u = p.heroe.ubicacion;
  return c && (u.tipo === 'mercenarios' ? u.campamentoId === c.id : u.tipo === 'columna' && aLaPuerta(p, u.ejercitoId, c.posicion)) ? c : undefined;
}

export function fuenteDePago(p: ProyeccionJugador, c: CampamentoMercenarios): FuenteDePago | null {
  const fuentes = fuentesDePago(p, c);
  return fuentes.find((f) => f.pagarCon === pagarCon) ?? fuentes[0] ?? null;
}
export const elegirPago = (con: string): void => { pagarCon = con as PagarCon; };

/** El oro que cuesta reclutar `faltan` hombres de una tropa en tu campamento y por qué no se puede; `null` si no estás en él o no la ofrece. */
export function cobroDelCampamento(p: ProyeccionJugador, tropaId: string, faltan: number): { oro: number; porSoldado: number; motivo: string; fuente: FuenteDePago | null } | null {
  const c = campamentoAMano(p), oferta = p.mercadoCampamento?.reclutamiento, o = oferta?.tropas.find((x) => x.tropaId === tropaId && x.desbloqueada);
  if (!c || !oferta || !o) return null;
  const oro = Math.ceil(o.precioPorSoldado * faltan), fuente = fuenteDePago(p, c);
  const motivo = oro && !fuente ? 'No tienes con qué pagar aquí.' : oferta.poblacion < faltan ? `Faltan reclutas: hay ${Math.floor(oferta.poblacion)} y hacen falta ${faltan}.` : fuente && oro > fuente.oro ? `No te llega el oro: ${oro} y tienes ${Math.floor(fuente.oro)} en ${fuente.nombre}.` : '';
  return { oro, porSoldado: o.precioPorSoldado, motivo, fuente };
}

/** Peticiones_Playtest §4: reponer a distancia una escuadra cedida (guarnición de plaza, pueblo o avanzada, o escolta): el precio que da el motor y si el almacén personal llega. */
export function reposicionCedida(p: ProyeccionJugador, s: Escuadron): { coste: Record<string, number>; llega: boolean } | null {
  if (!s.precioReponer || s.enBatalla || !['plaza', 'pueblo', 'avanzada', 'escolta'].includes(s.contenedor.tipo)) return null;
  const almacen = p.heroe.almacenPersonal ?? {};
  return { coste: s.precioReponer, llega: Object.entries(s.precioReponer).every(([r, n]) => (almacen[r] ?? 0) >= n) };
}

/** Lo que gasta el almacén de una plaza en esos hombres: su equipo y su oro. */
export function costeEnPlaza(a: Asentamiento, t: TropaReclutable, hombres: number): Record<string, number> {
  const f = factorDeDecisiones(a, 'factorCostoReclutamiento'), oro = (oroPorSoldado(t) ?? 0) * hombres;
  const coste = Object.fromEntries(Object.entries(t.costoEquipo as Record<string, number>).map(([r, n]) => [r, Math.ceil(+(n * hombres * f).toFixed(3))]));
  if (oro > 0) coste.oro = (coste.oro ?? 0) + oro;
  return Object.fromEntries(Object.entries(coste).filter(([, n]) => n > 0));
}

export function comoReponer(p: ProyeccionJugador, s: Escuadron, tropas: TropaReclutable[]): Reponer | null {
  const t = tropas.find((x) => x.id === s.tropaId);
  if (!t) return null;
  const faltan = t.unidadesPorDefecto - s.cantidad;
  if (faltan <= 0) return null;
  const u = p.heroe.ubicacion;
  // Dentro de una plaza de tu Facción: residiendo, las del campamento; ciudadano o residente, las de una columna a su puerta.
  if (u.tipo === 'asentamiento') {
    const a = p.asentamientos.find((x) => x.id === u.asentamientoId);
    if (!a || !a.almacen) return null;
    const reside = (a.casasCompradas ?? []).includes(p.heroeId);
    const ciudadano = Boolean(p.faccionId) && a.faccionId === p.faccionId && !(a.vetadosIds ?? []).includes(p.heroeId);
    if (!reside && !ciudadano) return null;
    const aqui = s.contenedor.tipo === 'campamento' ? reside : s.contenedor.tipo === 'ejercito' && aLaPuerta(p, s.contenedor.ejercitoId, a.posicion);
    if (!aqui) return null;
    const nivel = Math.max(0, ...(a.edificios ?? []).filter((x) => x.tipo === t.edificio && x.estado === 'activo').map((x) => x.nivelInterno ?? 1));
    if (t.edificio !== 'centroUrbano' && nivel < t.nivelRequerido) return null;
    const coste = costeEnPlaza(a, t, faltan);
    const origen = origenDeTropa(t);
    const falta = Object.entries(coste).some(([r, n]) => (a.almacen?.[r]?.cantidad ?? 0) < n);
    const motivo = falta ? 'El almacén de la plaza no tiene bastante.' : Math.floor(a.poblacion?.[origen] ?? 0) < faltan ? `No hay ${faltan} ${origen} libres en la plaza.` : '';
    return { tipo: 'plaza', asentamientoId: a.id, faltan, coste, a, motivo };
  }
  // En tu campamento de mercenarios: la que recluta el campamento, pagando en oro.
  const c = campamentoAMano(p), cobro = cobroDelCampamento(p, s.tropaId, faltan);
  if (!c || !cobro) return null;
  if (s.contenedor.tipo !== 'campamento' && !(s.contenedor.tipo === 'ejercito' && aLaPuerta(p, s.contenedor.ejercitoId, c.posicion))) return null;
  return { tipo: 'campamento', faltan, oro: cobro.oro, motivo: cobro.motivo };
}

// ── Pantalla ──

export const topeDe = (s: Escuadron): number => tropasReclutables()?.find((t) => t.id === s.tropaId)?.unidadesPorDefecto ?? s.cantidad;
export const mermadas = (p: ProyeccionJugador): number => p.heroe.escuadrones.filter((s) => topeDe(s) > s.cantidad).length;

/** Dónde está una escuadra: su dibujo y cómo se dice. */
export function sitioDe(p: ProyeccionJugador, s: Escuadron): [string, string] {
  const c = s.contenedor;
  switch (c.tipo) {
    case 'campamento': return s.enGuarnicion ? ['defensa', `Guarda ${residencia(p)?.nombre ?? 'tu base'}`] : ['hogar', 'En tu base'];
    case 'ejercito': return ['columna', miColumna(p)?.id === c.ejercitoId ? 'En tu columna' : 'En otra columna'];
    case 'escolta': { const x = p.caravanas.find((q) => q.id === c.caravanaId); return ['caravanaEscolta', `Escolta ${x ? nombreDeCaravana(x) : 'una caravana'}`]; }
    case 'pueblo': { const x = p.pueblos?.find((q) => q.id === c.puebloId); return ['o-pueblo', `Guarda ${x ? nombreDePueblo(x) : 'un pueblo'}`]; }
    case 'plaza': return ['defensa', `Guarda ${nombrePlaza(p, c.asentamientoId)}`];
    case 'avanzada': { const x = p.avanzadas?.find((q) => q.id === c.avanzadaId); return ['o-avanzada', `Guarda ${x ? `la ${nombreDeEtapa(x.etapa).toLowerCase()} de ${nombrePlaza(p, x.madreId)}` : 'una avanzada'}`]; }
    case 'cerco': return ['cerco', 'Guarda el campamento de un cerco'];
    default: return ['mapa', 'Fuera del mundo'];
  }
}

/** La moral, en cuatro caras: rota, baja, buena y alta. */
function moral(valor: number): string {
  const i = valor < 1 ? 0 : valor < 40 ? 1 : valor < 75 ? 2 : 3;
  return `<span${letrero(`Moral ${['rota', 'baja', 'buena', 'alta'][i]}`, [i ? `${Math.round(valor)} de 100` : 'Los hombres desertan'])}>${dibujoA(`moral${i}`, 24)}</span>`;
}

const suma = (p: ProyeccionJugador, ids: readonly string[]): number => p.heroe.escuadrones.filter((s) => ids.includes(s.id)).reduce((t, s) => t + s.costeLiderazgo, 0);
const huesteElegida = (p: ProyeccionJugador): Loadout | undefined => p.heroe.loadouts.find((l) => l.id === hueste);
const defiende = (p: ProyeccionJugador, s: Escuadron): boolean => s.enGuarnicion || (s.contenedor.tipo === 'campamento' && p.heroe.residenciaId !== undefined && p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === p.heroe.residenciaId && minutosHerido(p) === null && Boolean(p.heroe.loadouts.find((l) => l.activo)?.squadIds.includes(s.id)));

function huestes(p: ProyeccionJugador): string {
  const h = p.heroe, elegidaAhora = huesteElegida(p);
  return `<div class="bp-ests">${h.loadouts.map((l) => {
    const tropas = h.escuadrones.filter((s) => l.squadIds.includes(s.id));
    return `<button type="button" class="bp-est${l.activo ? ' on' : ''}" data-hueste="${escapar(l.id)}" aria-pressed="${!borrador && l.id === hueste}"><span class="bp-pal"></span><b>${escapar(l.displayName)}</b>${liderazgo(`${l.liderazgoTotal}/${h.liderazgoBase}`)}<span class="bp-min">${tropas.slice(0, 4).map((s) => figura(`t-${s.tropaId}`, 30)).join('')}</span>${l.activo ? `<i${letrero('Hueste activa', ['Sale elegida cuando sales al mundo', 'Pelea si atacan tu plaza contigo dentro'])}>Activa</i>` : ''}</button>`;
  }).join('')}<button type="button" class="bp-est bp-otra" data-hueste-nueva aria-pressed="${Boolean(borrador && !borrador.loadoutId)}"><span class="bp-pal"></span><b>+</b>${h.loadouts.length ? 'Otra' : 'Nueva hueste'}</button></div>
    ${borrador ? `<div class="bp-edi"><label for="bp-nombre">Nombre</label><input id="bp-nombre" maxlength="32" autocomplete="off" value="${escapar(borrador.displayName)}" data-hueste-nombre><p>Toca las tropas que quieres en ella.</p></div>`
      : elegidaAhora ? `<div class="bp-lin">${elegidaAhora.activo ? '<span class="bp-si">Activa</span>' : '<button type="button" class="vp-liso" data-hueste-activa>Activar</button>'}<button type="button" class="vp-liso" data-hueste-cambia>Cambiar</button><button type="button" class="vp-liso mal" data-hueste-borra>Borrar</button></div>` : ''}`;
}

function filaDeTropa(p: ProyeccionJugador, s: Escuadron, i: number, dentro: readonly string[] | null, libre: number): string {
  const tope = topeDe(s), faltan = Math.max(0, tope - s.cantidad), va = dentro?.includes(s.id) ?? false, cabe = !borrador || va || s.costeLiderazgo <= libre, [dib, sitio] = sitioDe(p, s), id = escapar(s.id), forma = s.formacion;
  return `<button type="button" class="bp-tro con-ti ${rarezaDeTropa(s.tropaId)}${dentro && !va ? ' bp-apa' : ''}" ${borrador ? `data-mete="${id}" aria-pressed="${va}"` : `data-tropa="${id}" aria-pressed="${elegida === s.id}"`}${cabe ? '' : ' disabled'}>
    <span class="bp-fig${s.cantidad ? '' : ' bp-nadie'}">${figura(`t-${s.tropaId}`, 66)}<i>${i + 1}</i></span>
    <span class="bp-dt"><b>${escapar(s.nombre)}</b><span class="bp-hom">${barra(s.cantidad / tope, s.cantidad < tope / 2 ? 'r' : '')}<em>${s.cantidad}<small>/${tope}</small></em></span>
      <span class="bp-dat"><u class="bp-n"${letrero(`Nivel ${s.nivel}`)}>${s.nivel}</u>${moral(s.moral)}<span${letrero(nombreDeFormacion(forma), ['Así forman en batalla'])}>${dibujoDeFormacion(forma, 18)}</span>${liderazgo(s.costeLiderazgo)}</span>
      <span class="bp-lug">${borrador ? (va ? '<strong class="bp-verde">Dentro</strong>' : cabe ? 'Fuera' : '<strong class="bp-rojo">No cabe</strong>') : `${dibujoA(dib, 18)}${escapar(sitio)}${s.enBatalla ? '<strong class="bp-rojo">En batalla</strong>' : faltan ? `<strong class="bp-rojo">${s.cantidad ? `Faltan ${faltan}` : 'Aniquilada'}</strong>` : defiende(p, s) && !s.enGuarnicion ? '<strong class="bp-verde">Defiende</strong>' : ''}`}</span></span></button>`;
}

/** Las tres maneras de reponer una escuadra: la plaza, tu campamento de mercenarios o, a la que está lejos, tu almacén personal. */
function reponer(p: ProyeccionJugador, s: Escuadron): string {
  const faltan = topeDe(s) - s.cantidad;
  if (faltan <= 0) return '';
  const r = comoReponer(p, s, tropasReclutables() ?? []), cedida = reposicionCedida(p, s), c = r?.tipo === 'campamento' ? campamentoAMano(p) : undefined, fuentes = c && r?.tipo === 'campamento' && r.oro ? fuentesDePago(p, c) : [], fuente = c && fuenteDePago(p, c);
  const gratis = r?.tipo === 'campamento' ? !r.oro : !Object.keys(r?.coste ?? cedida?.coste ?? { oro: 0 }).length;
  const [quien, cuesta, motivo] = gratis ? ['Solo gastan gente: ni oro ni materiales.', '', r?.motivo ?? '']
    : r?.tipo === 'plaza' ? [`Los paga el almacén de ${nombrePlaza(p, r.asentamientoId)}.`, precio(r.a, r.coste), r.motivo]
    : r ? [`Los pagas con ${fuente?.nombre ?? 'oro'}.`, `<span class="vp-precio"><span${r.motivo ? ' class="no"' : ''}>${dibujoA('r-oro', 22)}${r.oro}</span></span>`, r.motivo]
    : cedida ? ['Los paga tu almacén personal.', precio(null, cedida.coste), cedida.llega ? '' : `Tu almacén personal no llega: falta ${Object.entries(cedida.coste).filter(([x, n]) => (p.heroe.almacenPersonal?.[x] ?? 0) < n).map(([x]) => nombreDeRecurso(x)).join(' y ')}.`]
    : [s.enBatalla ? 'Está en batalla.' : 'Se reponen donde se reclutan: dentro de una plaza de tu Facción o de tu campamento.', '', ''];
  return `<div class="bp-rep"><span><b>Faltan ${cuantos(faltan, 'hombre')}</b>${escapar(motivo || quien!)}</span>${cuesta}${r || cedida ? acto('Reponer', 'data-reponer', { clase: 'fuerte', apagado: Boolean(motivo) }) : ''}${
    fuentes.length > 1 ? `<span class="bp-lin">Pagar con${fuentes.map((f) => `<button type="button" class="vp-liso" data-pagar="${f.pagarCon}" aria-pressed="${f === fuente}">${escapar(f.nombre)}, ${Math.floor(f.oro)}</button>`).join('')}</span>` : ''}</div>`;
}

function ficha(p: ProyeccionJugador): string | undefined {
  const h = p.heroe, i = h.escuadrones.findIndex((x) => x.id === elegida), s = h.escuadrones[i];
  if (!s || borrador) { elegida = null; return undefined; }
  const x = progresoDeEscuadra(s), habilidad = siguienteHabilidad(s.nivel), formas = formacionesDeTropa(s.tropaId, p.faccionId ? adoptadasDe(p) ?? [] : null), cabe = s.costeLiderazgo <= h.cupoGuarnicion - h.guarnicionOcupada;
  return `<div class="bp-fc"><span class="bp-fig">${figura(`t-${s.tropaId}`, 78)}</span><span><b>${escapar(s.nombre)}</b>${tier(s.tropaId)}<small>${escapar(sitioDe(p, s)[1])}. ${s.nombre === nombreDeTropa(s.tropaId) ? '' : `${escapar(nombreDeTropa(s.tropaId))}. `}Moral ${Math.round(s.moral)}.</small>
      <span class="bp-xp">${x ? barra(x.pct / 100, 'o') : ''}<small>Nivel ${s.nivel}${x ? `, ${x.lleva} de ${x.pide}` : ', el más alto'}${habilidad ? `. Al ${habilidad}, una habilidad.` : ''}</small></span></span></div>
    <h4 class="bp-h4">Cómo forma</h4>${s.enBatalla ? `<p class="vp-pista">En batalla no se cambia: forma en ${escapar(nombreDeFormacion(s.formacion).toLowerCase())}.</p>` : `<div class="bp-fors">${formas.map(({ id, puede }) => `<button type="button" data-forma="${escapar(id)}" aria-pressed="${s.formacion === id}"${puede ? '' : ' disabled'}${letrero(nombreDeFormacion(id), puede ? [] : ['Tu Facción no conoce la tecnología que la enseña'])}>${dibujoDeFormacion(id, 26)}<small>${escapar(nombreDeFormacion(id))}</small>${puede ? '' : dibujoA('candado', 15)}</button>`).join('')}</div>`}
    ${reponer(p, s)}
    <div class="bp-act">${acto('Pelea antes', 'data-mover="-1"', { apagado: i === 0 })}${acto('Pelea después', 'data-mover="1"', { apagado: i === h.escuadrones.length - 1 })}${
      s.contenedor.tipo !== 'campamento' ? '' : s.enGuarnicion ? acto('Sacar de la guarnición', 'data-guarnicion="retirarGuarnicion"') : h.cupoGuarnicion ? acto(cabe ? 'A la guarnición' : 'No cabe en la guarnición', 'data-guarnicion="asignarGuarnicion"', { apagado: !cabe }) : ''}</div>`;
}

export const PESTANA_TROPAS: PestanaDeBase = {
  pintar: ({ proyeccion: p, repintar, irA }) => {
    tropasReclutables(repintar);
    const h = p.heroe, l = huesteElegida(p), dentro = borrador?.squadIds ?? l?.squadIds ?? null, lleva = dentro ? suma(p, dentro) : 0, faltan = mermadas(p);
    if (!h.escuadrones.length) return { html: `${nada('ejercito', 'No tienes tropas', 'Se reclutan en la plaza o en el campamento donde vives.')}${irA('reclutamiento') ? `<div class="bp-act">${acto('Reclutar', 'data-ir="reclutamiento"', { clase: 'fuerte' })}</div>` : ''}` };
    return {
      html: `${huestes(p)}${dentro ? `<div class="bp-cupo">${liderazgo(`${lleva} de ${h.liderazgoBase}`)}${barra(lleva / h.liderazgoBase, lleva > h.liderazgoBase ? 'r' : '')}</div>` : ''}
        ${cinta(borrador ? borrador.displayName || 'Nueva hueste' : l?.displayName ?? 'En orden de combate')}
        ${dentro ? '' : `<div class="bp-res"><span><b>${h.escuadrones.length}</b> ${h.escuadrones.length === 1 ? 'tropa' : 'tropas'}</span><span><b>${h.escuadrones.reduce((t, s) => t + s.cantidad, 0)}</b> hombres</span><span${faltan ? ' class="bp-rojo"' : ''}><b>${faltan}</b> con bajas</span>${h.cupoGuarnicion ? `<span><b>${h.guarnicionOcupada} de ${h.cupoGuarnicion}</b> en guarnición</span>` : ''}</div>`}
        <div class="bp-tros">${h.escuadrones.map((s, i) => filaDeTropa(p, s, i, dentro, h.liderazgoBase - lleva)).join('')}</div>
        ${!borrador && irA('reclutamiento') ? `<div class="bp-lin"><button type="button" class="vp-liso" data-ir="reclutamiento">${dibujoA('reclutar', 26)}Reclutar más</button></div>` : ''}`,
      ficha: ficha(p),
      pie: borrador ? `<div class="losa-pie">${acto('Cancelar', 'data-hueste-deja')}${acto('Guardar', 'data-hueste-guarda', { clase: 'fuerte', apagado: !borrador.displayName.trim() || lleva > h.liderazgoBase })}</div>` : undefined,
    };
  },
  cablear: (c) => {
    const { cuerpo, proyeccion: p, repintar } = c, s = p.heroe.escuadrones.find((x) => x.id === elegida), l = huesteElegida(p);
    alTocar(cuerpo, 'data-hueste', (id) => { hueste = hueste === id && !borrador ? null : id; borrador = null; elegida = null; repintar(); });
    alTocar(cuerpo, 'data-hueste-nueva', () => { borrador = { displayName: '', squadIds: [], activo: !p.heroe.loadouts.some((x) => x.activo) }; hueste = null; repintar(); });
    alTocar(cuerpo, 'data-hueste-cambia', () => { borrador = { loadoutId: l!.id, displayName: l!.displayName, squadIds: [...l!.squadIds], activo: l!.activo }; repintar(); });
    alTocar(cuerpo, 'data-hueste-activa', (_v, b) => void mandar(c, b, 'guardarLoadout', { loadoutId: l!.id, displayName: l!.displayName, squadIds: l!.squadIds, activo: true }));
    alTocar(cuerpo, 'data-hueste-borra', async (_v, b) => {
      if (await confirmar(`Tus tropas no se pierden, solo la lista.${l!.activo ? ' Te quedas sin hueste activa hasta que elijas otra.' : ''}`, { titulo: `¿Borrar «${l!.displayName}»?`, aceptar: 'Borrar', peligro: true }) && await mandar(c, b, 'borrarLoadout', { loadoutId: l!.id })) { hueste = null; repintar(); }
    });
    alTocar(cuerpo, 'data-hueste-deja', () => { borrador = null; repintar(); });
    alTocar(cuerpo, 'data-hueste-guarda', async (_v, b) => {
      const { loadoutId, displayName, ...resto } = borrador!;
      if (await mandar(c, b, 'guardarLoadout', { ...(loadoutId ? { loadoutId } : {}), displayName: displayName.trim(), ...resto })) { borrador = null; repintar(); }
    });
    cuerpo.querySelector<HTMLInputElement>('[data-hueste-nombre]')?.addEventListener('input', (ev) => { borrador!.displayName = (ev.target as HTMLInputElement).value; repintar(); });
    alTocar(cuerpo, 'data-mete', (id) => { borrador!.squadIds = borrador!.squadIds.includes(id) ? borrador!.squadIds.filter((x) => x !== id) : [...borrador!.squadIds, id]; repintar(); });
    alTocar(cuerpo, 'data-tropa', (id) => { elegida = elegida === id ? null : id; repintar(); });
    alTocar(cuerpo, 'data-ficha-x', () => { elegida = null; repintar(); });
    alTocar(cuerpo, 'data-forma', (formacion, b) => void mandar(c, b, 'elegirFormacion', { escuadronId: s!.id, formacion }));
    alTocar(cuerpo, 'data-pagar', (con) => { elegirPago(con); repintar(); });
    alTocar(cuerpo, 'data-reponer', (_v, b) => void reponerla(c, b, s!));
    alTocar(cuerpo, 'data-guarnicion', (orden, b) => void mandar(c, b, orden, { squadId: s!.id }));
    alTocar(cuerpo, 'data-mover', (paso, b) => {
      const ids = p.heroe.escuadrones.map((x) => x.id), i = ids.indexOf(s!.id), j = i + Number(paso);
      [ids[i], ids[j]] = [ids[j]!, ids[i]!];
      void mandar(c, b, 'ordenarEscuadras', { escuadronIds: ids });
    });
  },
  soltar: () => { borrador = null; elegida = null; hueste = null; },
};

function reponerla(c: ContextoBase, b: HTMLElement, s: Escuadron): Promise<boolean> {
  const p = c.proyeccion, r = comoReponer(p, s, tropasReclutables() ?? []);
  if (r?.tipo === 'plaza') return mandar(c, b, 'reclutarTropa', { asentamientoId: r.asentamientoId, heroeId: p.heroeId, tropaId: s.tropaId });
  if (r) return mandar(c, b, 'reclutarEnCampamento', { tropaId: s.tropaId, pagarCon: fuenteDePago(p, campamentoAMano(p)!)?.pagarCon ?? 'almacenPersonal' });
  return mandar(c, b, 'reponerCedida', { heroeId: p.heroeId, escuadraId: s.id });
}
