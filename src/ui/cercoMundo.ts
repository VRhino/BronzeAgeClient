// Los cercos en el mundo (maqueta aprobada por Víctor): el HUD de quien está dentro de un campamento, y su carta y su clic en el mapa. Las ventanas están en `cerco.ts`.
import { bloqueDeDatos, radioDeEncuentro, type ProyeccionJugador } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { sitioDeCerco } from '../mundo/cercos';
import { relacionCon } from '../mundo/relacion';
import { faccionColor } from '../paletas';
import type { CercoDeMapa, PlazaAbandonada, Reconquista } from '../tiposDominio';
import type { AccionPuerta } from './accionesPuerta';
import { agarre } from './agarre';
import { faccionAmiga } from './avanzadas';
import { partesDelCampamento } from './cerco';
import { arrasadaAun, cabenEnElAsalto, cercable, cercosDe, ciudadDe, columnasDentro, cuando, cuandoToca, diaDe, esNuestro, mandaEn, minutosDeComida, reconquistaHasta, reglasCerco, textoDeComida, topeDelAlmacen, type ReglasCerco } from './cercoReglas';
import { confirmar } from './dialogo';
import { miColumna } from './ejercitos';
import { soyRecluta } from './faccionLogica';
import { escudoDe, htmlFicha, lejania, linea, rasgo, rasgos, selloDe } from './fichaMundo';
import type { ContextoFicha, FichaMapaExtra, ObjetoBajoElClic } from './ganchos';
import type { PanelMundo } from './hudMundo';
import { nombreDeFaccion } from './interaccionAjena';
import { cuentaAtras, miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';
import { acto, escapar, heroe, hueco, letrero } from './piezas';
import { aLaPuerta, distanciaAlBorde } from './puerta';

export const laCercais = (p: ProyeccionJugador, plazaId: string): boolean => cercosDe(p, plazaId).some((c) => c.atacanteId === p.faccionId);

/** Una ciudad al pie de la que estás y que podrías cercar: la que abre «Cercar» en la repisa. */
export const alPieDe = (p: ProyeccionJugador): string | undefined => {
  const col = miColumna(p);
  return col && !col.dentroDe ? p.asentamientosAvistados.find((a) => cercable(p, a.faccionId) && !laCercais(p, a.id) && distanciaAlBorde(p, col.posicionActual, a.posicion) <= radioDeEncuentro() + 1e-9)?.id : undefined;
};

/** Lo que dice la carta de una ciudad a la que no vuelve nadie de su Facción. */
export function htmlAbandono(p: ProyeccionJugador, a: { nivel: number; abandonada?: PlazaAbandonada }): string {
  if (!a.abandonada) return '';
  const dias = ((bloqueDeDatos<{ abandonoHoras?: number }>('CIUDADANIA')?.abandonoHoras ?? 240) * 3_600_000 + p.instante - a.abandonada.desde) / 86_400_000, falta = cuentaAtras(a.abandonada.pierdeNivelEn);
  return linea('ruinas', `<b>Abandonada: ${a.nivel > 1 ? 'pierde un nivel' : 'cae en ruinas'}${falta ? ` en ${falta}` : ''}</b><br>Nadie de su Facción vuelve desde hace ${Math.floor(dias)} días. Solo conserva la tierra pegada a sus muros.`);
}

/** Lo que dice la carta de una ciudad arrasada, o de una que su dueño de antes puede reconquistar. */
function htmlTrasElCerco(p: ProyeccionJugador, a: { faccionId: string; arrasadaHasta?: number; reconquista?: Reconquista }): string {
  const arrasada = arrasadaAun(p, a), re = reconquistaHasta(p, a), quien = a.reconquista?.faccionId;
  return `${arrasada === undefined ? '' : linea('ruinas', `<b>Nadie puede asaltarla hasta ${diaDe(arrasada)}</b><br>La arrasaron y se está rehaciendo.`)}${re !== undefined ? linea('territorio', `<b>Podéis reconquistarla</b><br>Hasta ${diaDe(re)}, cercarla cuesta la mitad y vais primeros en el turno.`, faccionColor(p.faccionId!, p.facciones))
    : quien && a.faccionId === p.faccionId && a.reconquista!.hasta > p.instante ? linea('territorio', `<b>${escapar(nombreDeFaccion(p, quien))} puede reconquistarla</b><br>Con ventaja, hasta ${diaDe(a.reconquista!.hasta)}.`, faccionColor(quien, p.facciones)) : ''}`;
}

/** Lo que dice de los cercos la carta de una ciudad: quién la cerca y a qué hora se la asalta. */
export function htmlCercosDeCiudad(p: ProyeccionJugador, a: { id: string; faccionId: string; arrasadaHasta?: number; reconquista?: Reconquista }): string {
  const cercos = cercosDe(p, a.id), hora = [...p.facciones, ...(p.directorioFacciones ?? [])].find((f) => f.id === a.faccionId && f.horaDeAsalto)?.horaDeAsalto?.hora;
  return `${htmlTrasElCerco(p, a)}${cercos.map((c) => linea('cerco', `La cerca <b>${c.atacanteId === p.faccionId ? 'tu Facción' : escapar(nombreDeFaccion(p, c.atacanteId))}</b>${c.cita ? `: asalta ${cuando(c.cita.en)}` : ''}`)).join('')}${hora !== undefined && (cercos.length || cercable(p, a.faccionId)) ? linea('avisos', `Se la asalta a las <b>${hora}:00</b>`) : ''}`;
}

/** La cinta roja de tu ciudad cercada. */
export function htmlCintaDeCerco(p: ProyeccionJugador, plazaId: string): string {
  const cercos = cercosDe(p, plazaId), [c] = cercos;
  if (!c || c.defensoraId !== p.faccionId) return '';
  const quien = escapar(nombreDeFaccion(p, c.atacanteId)), dice = c.eleccionHasta ? `${quien} ha tomado la ciudad` : c.cita ? `Os asaltan ${cuando(c.cita.en)}` : cercos.length > 1 ? `Os cercan ${cercos.length} Facciones` : `${quien} os ha cercado`;
  return `<span>${dibujo('cerco', faccionColor(c.atacanteId, p.facciones))}<span><strong>${dice}</strong>${c.eleccionHasta ? 'Está decidiendo qué hacer con ella.' : c.cita ? 'Para defenderla hay que estar dentro.' : 'Prepara la defensa.'}</span>${acto('Ver el cerco', 'data-ver-cerco', { id: 'defensa' })}</span>`;
}

// ---------------------------------------------------------------- dentro del campamento

export function htmlBlasonCerco(p: ProyeccionJugador, c: CercoDeMapa): string {
  const quien = c.liderId === p.heroeId ? 'Lo plantaste tú' : `Lo plantó ${escapar(nombreDeHeroe(p, c.liderId))}`;
  return `<span class="pz-escudo">${escudoDe(p, c.atacanteId, 76)}</span><h1>El cerco</h1><small>De ${escapar(nombreDeFaccion(p, c.atacanteId))}, sobre <b>${escapar(ciudadDe(p, c.asentamientoId).nombre)}</b><br>${quien}</small>`;
}

export function htmlBarraCerco(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco): string {
  const x = c.campamento, tope = x ? topeDelAlmacen(r, x.ampliaciones) : 1, trigo = x?.almacen['trigo'] ?? 0, madera = x?.almacen['madera'] ?? 0;
  const heroes = columnasDentro(p, c).reduce((t, e) => t + e.participantes.length, 0), caben = cabenEnElAsalto(), ciudad = ciudadDe(p, c.asentamientoId), brechas = ciudad.brechas.length;
  const saco = (panel: PanelMundo, d: string, parte: number, cuenta: string, nombre: string, lineas: string[], pocos = false): string =>
    `<button type="button" class="mu-saco${pocos ? ' pocos' : ''}" data-panel="${panel}"${letrero(nombre, lineas)}>${hueco(d, parte)}<span><b>${cuenta}</b><small>${nombre}</small></span></button>`;
  return `${x ? saco('almacen', 'r-trigo', trigo / tope, textoDeComida(minutosDeComida(x)), 'de comida', ['Cuando se acaba, la tropa deserta.'], x.sinViveresDesde !== undefined || trigo < 1) + saco('almacen', 'r-madera', madera / tope, miles(Math.floor(madera)), 'Madera', [`Cada brecha gasta ${r.brechaMadera}.`]) : ''}
    ${saco('gente', 'casco', heroes / caben, `${heroes} / ${caben}`, 'Héroes', ['Solo los de dentro entran en el asalto.'])}
    ${ciudad.muralla === false ? '' : saco('cerco', 'brecha', brechas / r.brechasAbiertas, `${brechas} / ${r.brechasAbiertas}`, 'Brechas', ['Las abiertas en su muralla.'])}`;
}

/** La cinta roja: la tropa del campamento no tiene qué comer. */
export function htmlHambreEnElCerco(p: ProyeccionJugador, c: CercoDeMapa): string {
  if (c.campamento?.sinViveresDesde === undefined) return '';
  return `<span>${dibujo('hambre')}<span><strong>Sin comida</strong>La tropa del campamento deserta.</span>${(miColumna(p)?.suministro?.['trigo'] ?? 0) >= 1 ? acto('Dejar la del carro', 'data-panel="almacen"', { id: 'r-trigo' }) : ''}</span>`;
}

export function htmlRepisaCerco(p: ProyeccionJugador, c: CercoDeMapa, abierto: PanelMundo | null): string {
  return `${partesDelCampamento(p, c).map(([id, nombre, d]) => `<button type="button" data-panel="${id}" aria-pressed="${abierto === id}">${dibujo(d)}<span>${nombre}</span>${id === 'asalto' ? '<i class="pz-cuenta">!</i>' : ''}</button>`).join('')}${mandaEn(p, c) ? `<button type="button" data-mundo="levantar">${dibujo('carpa')}<span>Levantarlo</span></button>` : ''}`;
}

// ---------------------------------------------------------------- en el mapa

export const cercosBajoElClic = (p: ProyeccionJugador, punto: { x: number; y: number }): ObjetoBajoElClic[] =>
  (p.cercos ?? []).map((c) => ({ c, d: Math.hypot(sitioDeCerco(p, c).x - punto.x, sitioDeCerco(p, c).y - punto.y) })).filter((x) => x.d < agarre(20)).sort((a, b) => a.d - b.d)
    .map(({ c }) => ({ tipo: 'cerco', id: c.id, ...(miColumna(p) ? { ir: { tipo: 'punto' as const, punto: c.posicion } } : {}) }));

/** ¿Te abre su puerta? Los suyos y quien pueda ayudarles; si su Rey no quiere a otros, lo dice el motor. */
const teAdmite = (p: ProyeccionJugador, c: CercoDeMapa): boolean => c.atacanteId === p.faccionId || (faccionAmiga(p, c.atacanteId) && !faccionAmiga(p, c.defensoraId) && c.defensoraId !== p.faccionId);

function impideAtacarlo(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, impide: string): string {
  if (miColumna(p)?.tipo !== 'ejercito') return 'Solo un ejército ataca un campamento.';
  if (c.eleccionHasta || c.batallaId) return 'Ahora no: hay una batalla o están decidiendo su suerte.';
  if (c.cita && c.cita.en - r.bloqueoMinutos * 60_000 <= p.instante) return 'El asalto está a punto de empezar: ya no se le puede atacar.';
  if (soyRecluta(p) && relacionCon(p, c.atacanteId) !== 'guerra') return 'Sería empezar una guerra, y un Recluta no puede.';
  if (c.sinSalidasHasta && c.sinSalidasHasta > p.instante) return `Ya se le ganó una salida. Se le puede volver a atacar ${cuando(c.sinSalidasHasta)}.`;
  return impide;
}

function puertaDe(p: ProyeccionJugador, c: CercoDeMapa, r: ReglasCerco, x: ContextoFicha): AccionPuerta[] {
  const mi = miColumna(p), batalla = (p.batallas ?? []).find((b) => b.battleId === c.batallaId), junto = mi !== undefined && !mi.dentroDe && aLaPuerta(p, mi.posicionActual, c.posicion), abre = teAdmite(p, c);
  return [
    ...(abre && junto ? [{ id: 'entrar', etiqueta: mi!.participantes.length > 1 ? 'Entrar con el ejército' : 'Entrar', icono: 'puerta', principal: true, motivo: mi!.liderId && mi!.liderId !== p.heroeId ? 'Solo el Líder hace entrar al ejército.' : undefined }] : []),
    ...(batalla ? [{ id: 'batalla', etiqueta: 'La batalla', icono: 'batalla' }] : []),
    ...(!esNuestro(p, c) && !faccionAmiga(p, c.atacanteId) && mi && !mi.dentroDe ? [{ id: 'atacar', etiqueta: 'Atacarlo', icono: 'general', principal: relacionCon(p, c.atacanteId) === 'guerra', motivo: impideAtacarlo(p, c, r, x.alcance(c.posicion, true).impide) || undefined }] : []),
  ];
}

export const FICHA_CERCO: FichaMapaExtra = {
  tipo: 'cerco',
  buscar: (p, id) => (p.cercos ?? []).find((c) => c.id === id),
  html: (p, c: CercoDeMapa, x) => {
    const r = reglasCerco(x.repintar), nuestro = c.atacanteId === p.faccionId, defiendes = c.defensoraId === p.faccionId, ciudad = escapar(ciudadDe(p, c.asentamientoId).nombre), enGuerra = relacionCon(p, c.atacanteId) === 'guerra';
    const dentro = nuestro ? columnasDentro(p, c).flatMap((e) => e.participantes) : [], comida = c.campamento && textoDeComida(minutosDeComida(c.campamento));
    const asalta = nuestro ? 'Asaltáis' : defiendes ? 'Os asalta' : 'La asalta', acciones = r ? puertaDe(p, c, r, x) : [];
    return htmlFicha(p, {
      titulo: nuestro ? 'Vuestro cerco' : `Cerco de ${nombreDeFaccion(p, c.atacanteId)}`, escena: dibujo('cerco'), faccionId: c.atacanteId, sello: selloDe(p, c.atacanteId, 'Vuestro'),
      dice: [`Sobre <b>${ciudad}</b>${defiendes ? '' : `, de ${escapar(nombreDeFaccion(p, c.defensoraId))}`}.`, lejania(p, c.posicion)],
      cuerpo: `${c.cita ? linea('ariete', `${asalta} <b>${cuando(c.cita.en)}</b>`) : r ? linea('avisos', `Espera turno. El primer asalto puede ser <b>${cuando(cuandoToca(p, c, r))}</b>`) : ''}
        ${comida ? linea('r-trigo', c.campamento!.sinViveresDesde !== undefined ? '<b>No queda comida</b>' : `Comida para <b>${comida}</b>`) : ''}
        ${dentro.length ? `<div class="cerco-dentro">${dentro.slice(0, 5).map((q) => heroe(p.heroesVisibles.find((h) => h.heroeId === q.heroeId)?.classDefinitionId ?? '', 50)).join('')}${dentro.length > 5 ? `<b>+${dentro.length - 5}</b>` : ''}</div>` : ''}
        ${r && enGuerra ? `<div class="mu-botin"><b>Si ganáis la salida</b>${rasgos(rasgo('r-trigo', `${Math.round(r.fraccionSalidaViveres * 100)} % de su trigo`), rasgo('brecha', 'Un día sin brechas'))}</div>` : ''}`,
      lugar: c.posicion, acciones, motivo: acciones.some((a) => a.id === 'atacar') && !enGuerra ? `Sería declarar la guerra a ${nombreDeFaccion(p, c.atacanteId)}.` : '',
    });
  },
  cablear: (cont, p, c: CercoDeMapa, x) => {
    const orden = (id: string, manda: () => Promise<string | null>, alAcabar?: () => void): void => cont.querySelector<HTMLButtonElement>(`[data-puerta="${id}"]`)?.addEventListener('click', async () => {
      const mensaje = await manda();
      x.fallo(mensaje);
      if (!mensaje) alAcabar?.();
    });
    cont.querySelector('[data-puerta="batalla"]')?.addEventListener('click', () => { if (c.batallaId) x.verBatalla(c.batallaId); });
    orden('entrar', () => x.ejecutar('entrarEnCerco', { cercoId: c.id, heroeId: p.heroeId }), x.cerrar);
    orden('atacar', async () => {
      const declaraGuerra = relacionCon(p, c.atacanteId) !== 'guerra', rival = nombreDeFaccion(p, c.atacanteId);
      const texto = `Va tu ejército contra quien esté dentro. Si perdéis, vuestra chatarra se queda allí.${declaraGuerra ? ' Y es la guerra: con ellos entran su señor y sus vasallos.' : ''}`;
      if (!await confirmar(texto, { titulo: declaraGuerra ? `¿Declarar la guerra a ${rival}?` : `¿Atacar el cerco de ${rival}?`, aceptar: 'Atacar', peligro: declaraGuerra })) return null;
      return x.ejecutar('atacar', { heroeId: p.heroeId, objetivo: { tipo: 'cerco', id: c.id }, ...(declaraGuerra ? { declaraGuerra } : {}) });
    });
  },
};
