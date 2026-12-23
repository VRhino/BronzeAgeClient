// EJÉRCITOS de tu Facción (backend Doc 5.12 y 5.14): la ventana «Ejército» del mundo (quiénes van con su tropa y lo que toca hacer), la pestaña «Ejércitos» de la Facción (los demás ejércitos y formaciones, para verlos y
// unirse) y la ficha de un ejército en el panel de Selección.
// Aquí no se decide ninguna regla: el backend valida quién puede unirse, la distancia y el Liderazgo, y el rechazo se enseña con su motivo. Este módulo
// ofrece lo que tiene sentido en cada estado de TU columna:
//   sin columna         estás dentro: se sale como ejército desde «Salir» (campamento) o «Salir al mundo» (plaza)
//   columna personal    `organizarEjercito` (formar con otros dos) o `unirseEnCampo` a un ejército/formación de tu Facción que tengas al lado
//   formación           `cancelarFormacion` (Líder) / `separarseDelEjercito`
//   ejército            Líder: `responderPeticionDeUnion`, `cederLiderazgo`, `estacionarEjercito`; el resto: `separarseDelEjercito`
// La política de unión («abierto» = aceptar, «decide el Líder» = preguntar, «cerrado» = rechazar) la fija el Líder al formar y no cambia.
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeEncuentro, tropasReclutables } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { aLaPuerta } from './puerta';
import type { Ejercito } from '../tiposDominio';
import { ayuda } from './ayuda';
import { nombreDeClase } from './clasesHeroe';
import { confirmar } from './dialogo';
import { nombreDeHeroe } from './nombres';
import { textoEnTiempoReal } from './estadoCliente';
import type { Ejecutar } from './panelCarro';
import { acto, banda, cabecera, cinta, cuantos, escapar, heroe, letrero, tropa } from './piezas';

type Escapar = (valor: string) => string;

/** Héroes que hacen falta para que una formación sea un ejército (`FORMACION_EJERCITO.minimo` del backend). */
export const MINIMO_FORMACION = 3;

export const POLITICA: Record<'aceptar' | 'preguntar' | 'rechazar', string> = {
  aceptar: 'abierto: se une quien llegue',
  preguntar: 'decide el Líder (10 s)',
  rechazar: 'cerrado',
};

const ESTADO: Record<Ejercito['estado'], string> = { marchando: 'en marcha', estacionado: 'acampado', regresando: 'de vuelta' };

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** ¿Va el héroe a bordo de su columna a la puerta del lugar de `punto` (a `radioDePuerta` o menos de su borde), sin entrar? Lo que el motor 906fb24 acepta además de dentro. */
export function columnaALaPuerta(p: ProyeccionJugador, punto: { x: number; y: number }): boolean {
  const c = miColumna(p);
  return c !== undefined && !c.dentroDe && aLaPuerta(p, c.posicionActual, punto);
}

export function miColumna(p: ProyeccionJugador): Ejercito | undefined {
  return p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
}

/** Los ejércitos y formaciones de tu Facción que no son tu columna (llegan completos en `ejercitos`, estén donde estén). */
export function ejercitosDeLaFaccion(p: ProyeccionJugador): Ejercito[] {
  const mi = miColumna(p);
  return p.ejercitos.filter((c) => c.id !== mi?.id && (c.tipo === 'ejercito' || c.formacion !== undefined));
}

/** Las peticiones de unión que siguen vivas (`peticionesDeUnion`; el backend no las caduca: se miran contra el instante de mundo). */
export function peticionesVivas(c: Ejercito, ahora: number): { heroeId: string; pedidoEn: number; expiraEn: number }[] {
  return (c.peticionesDeUnion ?? []).filter((x) => x.expiraEn > ahora);
}

/** Qué impide unirse en campo a ese ejército ahora mismo, o `''` si nada. Es solo un aviso: el backend decide (`unirseEnCampo`). */
export function motivoParaUnirse(p: ProyeccionJugador, c: Ejercito): string {
  const mi = miColumna(p);
  if (!p.faccionId) return 'Un ejército lo componen ciudadanos de una Facción: tú no tienes.';
  if (c.faccionId !== p.faccionId) return 'Solo se unen ciudadanos de su Facción.';
  if (!mi) return 'Para unirte en campo tienes que estar fuera, con tu columna personal.';
  if (mi.id === c.id) return 'Ya vas en esa columna.';
  if (mi.tipo !== 'personal' || mi.formacion || mi.participantes.length > 1) return 'Solo se une una columna personal: sepárate de la tuya antes.';
  const mia = peticionesVivas(c, p.instante).find((x) => x.heroeId === p.heroeId);
  if (mia) return `Petición enviada: el Líder tiene ${textoEnTiempoReal(mia.expiraEn - p.instante)} para contestar.`;
  if ((c.politicaDeUnion ?? 'rechazar') === 'rechazar') return 'Esa columna no admite a nadie más.';
  const lejos = distancia(mi.posicionActual, c.posicionActual);
  if (lejos > radioDeEncuentro()) return `Estás a ${Math.round(lejos)}: hay que estar a ${radioDeEncuentro()} o menos, uno junto al otro.`;
  return '';
}

function filaEjercito(p: ProyeccionJugador, c: Ejercito, e: Escapar): string {
  const mi = miColumna(p);
  const motivo = motivoParaUnirse(p, c);
  const politica = c.politicaDeUnion ?? 'rechazar';
  const lider = c.liderId ? nombreDeHeroe(p, c.liderId) : '—';
  const plazo = c.formacion ? textoEnTiempoReal(c.formacion.expiraEn - p.instante) : '';
  const lejos = mi ? ` · a ${Math.round(distancia(mi.posicionActual, c.posicionActual))} de ti` : '';
  return `<div class="ejercito-fila">
    <div><strong>${c.formacion ? 'Formación' : 'Ejército'} de ${e(lider)}</strong>
      <span>${c.participantes.length} héroe(s)${c.formacion ? ` (hacen falta ${MINIMO_FORMACION}; se deshace en ${plazo})` : ` · ${ESTADO[c.estado]}`} · ${POLITICA[politica]}${lejos}</span></div>
    ${c.dentroDe ? '' : `<button class="btn-secondary" type="button" data-centrar-x="${c.posicionActual.x}" data-centrar-y="${c.posicionActual.y}">Ver en el mapa</button>`}
    <button class="btn-primary" type="button" data-unirse-ejercito="${e(c.id)}"${motivo ? ` disabled title="${e(motivo)}"` : ''}>${politica === 'preguntar' ? 'Pedir unirme' : 'Unirme'}</button>
    ${motivo && mi ? `<small>${e(motivo)}</small>` : ''}</div>`;
}

export const nombreDeTropa = (id: string): string => tropasReclutables()?.find((t) => t.id === id)?.nombre ?? (id.charAt(0).toUpperCase() + id.slice(1)).replace(/_/g, ' ');

/** Lo que lleva cada uno: lo tuyo, con el nombre de cada escuadra; lo de los demás, lo que el servidor deja ver (`heroesVisibles[].escuadrasQueLleva`). */
export function tropaDe(p: ProyeccionJugador, c: Ejercito, heroeId: string): { tropaId: string; nombre: string; cantidad: number; nivel: number }[] | null {
  if (heroeId === p.heroeId) {
    return p.heroe.escuadrones.filter((s) => c.escuadronIds.includes(s.id) || (s.contenedor.tipo === 'ejercito' && s.contenedor.ejercitoId === c.id))
      .map((s) => ({ tropaId: s.tropaId, nombre: s.nombre, cantidad: s.cantidad, nivel: s.nivel }));
  }
  const visto = p.heroesVisibles.find((h) => h.heroeId === heroeId);
  return visto ? visto.escuadrasQueLleva.map((t) => ({ ...t, nombre: nombreDeTropa(t.tropaId) })) : null;
}

export const ENTRA: Record<'aceptar' | 'preguntar' | 'rechazar', string> = { aceptar: 'Entra quien llegue a vuestro lado.', preguntar: 'El Líder acepta a cada uno.', rechazar: 'No entra nadie más.' };

/** La fila de un héroe con su tropa en muñecos; `fin`, lo que va al final (la corona del Líder, darle el mando). */
export function filaHeroe(p: ProyeccionJugador, c: Ejercito, heroeId: string, fin = '', suyo = false): string {
  const yo = heroeId === p.heroeId, h = p.heroesVisibles.find((x) => x.heroeId === heroeId), nivel = yo ? p.heroe.nivel : h?.nivel, van = tropaDe(p, c, heroeId);
  const mercenario = suyo || h?.fichaMercenario !== undefined || h?.contratado !== undefined, clase = yo ? p.heroe.classDefinitionId : h?.classDefinitionId ?? '';
  const quien = [mercenario ? 'Mercenario' : yo ? 'Tú' : '', nivel ? `${mercenario || yo ? 'nivel' : 'Nivel'} ${nivel}` : ''].filter(Boolean).join(', ');
  return `<div class="mu-heroe${suyo ? ' suyo' : ''}"><span class="mu-quien">${heroe(clase, suyo ? 62 : 76, yo ? 'y' : mercenario ? 'm' : '')}</span>
    <span class="nota-tx"><b>${escapar(nombreDeHeroe(p, heroeId))}</b>${clase ? `<span>${escapar(nombreDeClase(clase))}</span>` : ''}<span>${quien}</span></span>
    ${van === null ? '<small>Su tropa no se ve desde aquí.</small>' : van.length ? `<span class="tropitas">${van.map((s) => tropa(s.tropaId, suyo ? 52 : 60, [`${s.cantidad} hombres, nivel ${s.nivel}.`])).join('')}</span>` : '<small>Sin tropa</small>'}${fin}</div>`;
}

/** Tus mercenarios del Séquito que van contigo en la columna. */
const mercenariosMios = (p: ProyeccionJugador, c: Ejercito): string[] =>
  (p.heroe.sequito ?? []).map((m) => m.mercenarioId).filter((id) => c.participantes.some((x) => x.heroeId === id));

function htmlHeroes(p: ProyeccionJugador, c: Ejercito): string {
  const mios = mercenariosMios(p, c), mando = c.liderId === p.heroeId && !c.formacion && c.tipo === 'ejercito';
  const fin = (id: string): string => (c.participantes.length < 2 ? '' : id === c.liderId ? `<span class="mu-fin" tabindex="0"${letrero('Líder', ['Lleva la columna.'])}>${dibujo('corona')}</span>`
    : mando && !mios.includes(id) ? `<button type="button" class="mu-ojo" data-ej="ceder" data-sucesor="${escapar(id)}" aria-label="Dar el mando a ${escapar(nombreDeHeroe(p, id))}"${letrero('Dar el mando', [`${nombreDeHeroe(p, id)} pasaría a ser el Líder.`])}>${dibujo('corona')}</button>` : '');
  const orden = c.participantes.filter((x) => !mios.includes(x.heroeId)).sort((a, b) => Number(b.heroeId === c.liderId) - Number(a.heroeId === c.liderId) || a.unidoEn - b.unidoEn);
  return orden.map(({ heroeId }) => `<section class="mu-hueste">${filaHeroe(p, c, heroeId, fin(heroeId))}${heroeId === p.heroeId ? mios.map((id) => filaHeroe(p, c, id, '', true)).join('') : ''}</section>`).join('');
}

const organizar = (politica: 'aceptar' | 'preguntar', titulo: string, detalle: string, id: string): string =>
  `<button type="button" data-ej="organizar" data-politica="${politica}">${dibujo(id)}<b>${titulo}</b><span>${detalle}</span></button>`;

/** Lo que toca según el estado de tu columna. */
function htmlMiSituacion(p: ProyeccionJugador, mi: Ejercito): string {
  const lider = mi.liderId === p.heroeId;
  if (mi.formacion) {
    return `<p class="mu-pista">Faltan ${cuantos(Math.max(0, MINIMO_FORMACION - mi.participantes.length), 'héroe')} para ser un ejército. Se deshace en ${textoEnTiempoReal(mi.formacion.expiraEn - p.instante)}. ${ENTRA[mi.politicaDeUnion ?? 'aceptar']}</p>
      <div class="mu-actos">${lider ? acto('Cancelar la formación', 'data-ej="cancelar-formacion"') : acto('Separarme', 'data-ej="separarme"', { clase: 'peligroso' })}</div>`;
  }
  if (mi.tipo === 'ejercito') {
    const peticiones = lider ? peticionesVivas(mi, p.instante) : [];
    return `<p class="mu-pista">${ENTRA[mi.politicaDeUnion ?? 'rechazar']}</p>
      ${peticiones.length ? `${cinta(peticiones.length > 1 ? 'Piden entrar' : 'Pide entrar')}${peticiones.map((x) => `<section class="mu-hueste">${filaHeroe(p, mi, x.heroeId)}</section>
        <div class="mu-actos">${acto('Aceptar', `data-peticion="${escapar(x.heroeId)}" data-aceptar="si"`, { clase: 'fuerte' })}${acto('Rechazar', `data-peticion="${escapar(x.heroeId)}" data-aceptar="no"`)}</div><p class="mu-pista">Quedan ${textoEnTiempoReal(x.expiraEn - p.instante)} para contestar.</p>`).join('')}` : ''}
      ${lider ? (mi.estado === 'marchando' ? `<div class="mu-actos">${acto('Acampar aquí', 'data-ej="estacionar"')}</div>` : '') : `<div class="mu-actos">${acto('Separarme del ejército', 'data-ej="separarme"', { clase: 'peligroso' })}</div>`}`;
  }
  return `${cinta('Vas por tu cuenta')}<p class="mu-pista">${p.faccionId ? 'Organiza un ejército para que otros dos héroes de tu Facción marchen contigo. Esperas quieto hasta que lleguen.' : 'Sin Facción nadie puede unirse a ti: un ejército lo forman ciudadanos de una sola Facción.'}</p>
    ${p.faccionId ? `<div class="mu-elige">${organizar('aceptar', 'Abierto', 'Entra quien quiera', 'ejercito')}${organizar('preguntar', 'Con permiso', 'Tú aceptas a cada uno', 'columna')}</div>` : ''}`;
}

/** La ventana «Ejército» del mundo: quiénes van con su tropa (tus mercenarios, debajo de ti) y lo que toca hacer. */
export function htmlPanelEjercito(p: ProyeccionJugador): string {
  const mi = miColumna(p);
  if (!mi) return '';
  const titulo = mi.formacion ? 'Formación' : mi.tipo !== 'ejercito' ? 'Ejército' : mi.liderId === p.heroeId || !mi.liderId ? 'Tu ejército' : `Ejército de ${nombreDeHeroe(p, mi.liderId)}`;
  return `${cabecera(titulo, 'data-panel-cerrar', 'ejercito')}${banda}
    <div class="losa-cuerpo">${mi.participantes.length > 1 ? cinta('Van contigo') : ''}${htmlHeroes(p, mi)}${htmlMiSituacion(p, mi)}
      <p class="losa-fallo" data-campo="error-ejercito" role="alert"></p></div>${banda}`;
}

/** La pestaña «Ejércitos» de la Facción (antes, al pie del panel del mapa): los ejércitos y formaciones de tu Facción que no son tu columna. */
export function htmlEjercitosFaccion(p: ProyeccionJugador, e: Escapar): string {
  const otros = ejercitosDeLaFaccion(p);
  return `<section class="faccion-ejercitos">
    <strong class="heroe-sub">Ejércitos y formaciones de tu Facción${ayuda('ejercito:otros', 'Se forman con «Organizar ejército» en la ventana Ejército del mapa (⚑), o convocándolos dentro de un campamento o de tu plaza. Para unirte en campo, ve con tu columna personal junto a él.')}</strong>
    ${otros.length > 0 ? otros.map((c) => filaEjercito(p, c, e)).join('') : '<p class="mapa-lista-vacia">No hay ninguno ahora.</p>'}
    <p class="faction-error" data-campo="error-ejercito" role="alert"></p></section>`;
}

/** Cablea los botones de la ventana, de la pestaña de la Facción y de la ficha («Ver en el mapa» lo cablea quien la monta); `avisar` es el aviso global si no hay dónde escribir el error. */
export function cablearPanelEjercito(raiz: ParentNode, p: ProyeccionJugador, ejecutar: Ejecutar, avisar: (mensaje: string) => void): void {
  const error = raiz.querySelector<HTMLElement>('[data-campo="error-ejercito"]');
  const mi = miColumna(p);
  const enviar = async (boton: HTMLButtonElement, tipo: string, params: object, nota?: string): Promise<void> => {
    boton.disabled = true;
    const mensaje = await ejecutar(tipo, params);
    if (mensaje) {
      boton.disabled = false;
      if (error) error.textContent = mensaje; else avisar(mensaje);
    } else if (nota) avisar(nota);
  };
  raiz.querySelectorAll<HTMLButtonElement>('[data-unirse-ejercito]').forEach((b) => b.addEventListener('click', () => {
    const c = p.ejercitos.find((x) => x.id === b.dataset.unirseEjercito);
    void enviar(b, 'unirseEnCampo', { ejercitoId: b.dataset.unirseEjercito, heroeId: p.heroeId }, c?.politicaDeUnion === 'preguntar' ? 'Petición enviada: el Líder tiene 10 segundos para contestar.' : undefined);
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-ej]').forEach((b) => b.addEventListener('click', () => {
    switch (b.dataset.ej) {
      case 'organizar': return void enviar(b, 'organizarEjercito', { heroeId: p.heroeId, politicaDeUnion: b.dataset.politica });
      case 'cancelar-formacion': return void enviar(b, 'cancelarFormacion', { heroeId: p.heroeId });
      case 'separarme': return void enviar(b, 'separarseDelEjercito', { heroeId: p.heroeId });
      case 'estacionar': return void (mi && enviar(b, 'estacionarEjercito', { ejercitoId: mi.id }));
      case 'ceder': {
        const sucesorId = b.dataset.sucesor!;
        return void (mi && confirmar(`¿Dar el mando a ${nombreDeHeroe(p, sucesorId)}? El ejército irá a donde diga.`, { aceptar: 'Dar el mando' }).then((si) => { if (si) void enviar(b, 'cederLiderazgo', { ejercitoId: mi.id, heroeId: p.heroeId, sucesorId }); }));
      }
    }
  }));
  raiz.querySelectorAll<HTMLButtonElement>('[data-peticion]').forEach((b) => b.addEventListener('click', () => {
    if (mi) void enviar(b, 'responderPeticionDeUnion', { ejercitoId: mi.id, heroeId: p.heroeId, solicitanteId: b.dataset.peticion, aceptar: b.dataset.aceptar === 'si' });
  }));
}

/** Peticiones de unión a tu ejército ya avisadas (`heroeId@expiraEn`, el mismo `expiraEn` en la petición y en el evento `columna.union_pedida`): el aviso por
 * evento y el de sondeo no se duplican. */
const peticionesAvisadas = new Set<string>();

/** `true` la primera vez que se ve esa petición. */
export function esPeticionNueva(heroeId: string, expiraEn: number): boolean {
  const clave = `${heroeId}@${expiraEn}`;
  if (peticionesAvisadas.has(clave)) return false;
  peticionesAvisadas.add(clave);
  return true;
}

/** Las peticiones vivas a tu ejército que aún no avisaste, por sondeo (por si el evento `columna.union_pedida` no llega a tiempo). */
export function peticionesNuevas(p: ProyeccionJugador): { heroeId: string; expiraEn: number }[] {
  const mi = miColumna(p);
  if (!mi || mi.liderId !== p.heroeId) return [];
  return peticionesVivas(mi, p.instante).filter((x) => esPeticionNueva(x.heroeId, x.expiraEn));
}
