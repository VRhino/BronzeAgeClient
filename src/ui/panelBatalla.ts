// Las batallas y las formaciones de ejército a la vista: sus cartas en el mundo. Aquí no se decide ninguna regla: el motor valida quién puede unirse y a qué bando; la carta solo ofrece
// los botones que tienen sentido y enseña el rechazo.
import type { ProyeccionJugador } from '../apiCliente';
import { instanteDeMundo, radioDeEncuentro } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import type { BatallaVisible, EjercitoAvistado } from '../tiposDominio';
import type { AccionPuerta } from './accionesPuerta';
import { MINIMO_FORMACION, miColumna } from './ejercitos';
import { cablearOrden, dibujoDeBandidos, escoltaDe, escudoDe, filaDeHuecos, htmlFicha, lejania, nombreDeBandidos, selloDe } from './fichaMundo';
import type { FichaMapaExtra } from './ganchos';
import { nombreDeFaccion } from './interaccionAjena';
import { nombreDeHeroe } from './nombres';
import { cuantos, escapar, heroe, lacre } from './piezas';
import { esSaqueo, fraccionQueQueda, impideUnirseASaqueo, reloj, segundosParaEntrar } from './saqueo';

/** Qué clase de batalla es, con la palabra que usa el canon (Doc 5.15.1b). */
export function nombreDeBatalla(batalla: BatallaVisible): string {
  switch (batalla.contexto.tipo) {
    case 'asedio': return 'Asedio';
    case 'cerco': return 'Salida contra el cerco';
    case 'campo_abierto': return batalla.contexto['columnas'] === 'ejercitos' ? 'Batalla campal' : 'Persecución';
    case 'caravana': return 'Asalto a una caravana';
    case 'saqueo_caravana': return 'Saqueo de caravana';
    case 'campamento_bandidos': return 'Evento: campamento de bandidos';
    case 'levantamiento': return 'Levantamiento';
    case 'retoma': return 'Retoma de la plaza';
    default: return 'Batalla';
  }
}

const ESTADO: Record<BatallaVisible['estado'], string> = {
  convocando: 'Se reúnen los héroes.',
  asignada: 'Está a punto de empezar.',
  en_curso: 'Se está luchando.',
  aplicada: 'Ha terminado.',
  cancelada: 'Cancelada.',
  fallida: 'Fallida.',
};
const CONTRA_REBELDES = ['intento_ocupacion', 'contra_rebeldes', 'levantamiento', 'retoma'];

/** El reloj para entrar en un saqueo de caravana, con su barra, y la escolta de las asaltadas que se ven. */
function htmlSaqueo(p: ProyeccionJugador, b: BatallaVisible): string {
  const ahora = instanteDeMundo() ?? p.instante, hasta = b.estado === 'convocando' ? b.convocatoriaHasta : undefined, falta = hasta === undefined ? 0 : segundosParaEntrar(hasta, ahora);
  const escolta = p.caravanas.filter((c) => ((b.contexto['caravanaIds'] as string[] | undefined) ?? []).includes(c.id)).map((c) => escoltaDe(p, c)).join('');
  return `${falta > 0 ? `<div class="mu-cuenta"><b>${reloj(falta)}</b> para entrar<i style="--l:${(fraccionQueQueda(hasta!, ahora) * 100).toFixed(1)}%"></i></div>` : ''}${escolta && `<b>Escolta de la caravana</b>${escolta}`}`;
}

/** Al asalto de un cerco, y a defender su campamento de una salida, solo entra quien ya está dentro; el motor dice si te toca bando (`ladoParaUnirse`). Vacío: puedes; `null`: se mide desde fuera. */
const impideDesdeDentro = (b: BatallaVisible): string | null =>
  (b.contexto.tipo === 'asedio' ? (b.ladoParaUnirse ? '' : 'Solo entran los que están dentro del campamento o de la ciudad.') : b.contexto.tipo === 'cerco' && b.ladoParaUnirse === 'defensor' ? '' : null);

/** La carta de una batalla a la vista. `impideFuera`: por qué no llegas o estás herido (vacío = puedes unirte). */
export function htmlFichaBatalla(p: ProyeccionJugador, b: BatallaVisible, impideFuera: string): string {
  const { atacante, defensor } = b.bandos, nivel = Number(b.contexto['nivel'] ?? 0), bandidos = b.contexto.tipo === 'campamento_bandidos', solitarios = b.contexto['columnas'] === 'solitarios';
  const campal = b.contexto.tipo === 'campo_abierto' && !solitarios;
  // contra bandidos se entra siempre al ataque; si el bando que te toca ya está lleno, no hay hueco (el motor lo rechazaría)
  const tuyo = b.ladoParaUnirse ?? (bandidos ? 'atacante' : undefined), lleno = tuyo !== undefined && b.bandos[tuyo].capacidadMaxima > 0 && b.bandos[tuyo].heroes >= b.bandos[tuyo].capacidadMaxima;
  const motivo = impideFuera || (lleno ? 'No queda hueco: ese bando ya está lleno.' : '') || undefined;
  const quien = (id: string | null): string => (id === null ? (CONTRA_REBELDES.includes(b.contexto.tipo) ? 'los rebeldes' : 'los bandidos') : p.facciones.find((f) => f.id === id)?.nombre ?? p.directorioFacciones?.find((f) => f.id === id)?.nombre ?? id);
  const escudo = (id: string | null): string => (id === null ? dibujo(CONTRA_REBELDES.includes(b.contexto.tipo) ? 'levanta' : 'bandidos1') : escudoDe(p, id, 62));
  const bando = (lado: 'atacante' | 'defensor', verbo: string): string => {
    const x = b.bandos[lado];
    return `<div class="mu-bando"><span>${verbo}</span><b>${escapar(quien(x.faccionId))}</b><span>${x.capacidadMaxima > 0 ? `${x.heroes} de ${cuantos(x.capacidadMaxima, 'héroe')}` : ''}</span></div>`;
  };
  const unirse = (etiqueta: string, lado: string, principal = false): AccionPuerta => ({ id: 'unirse', etiqueta, icono: 'batalla', principal, motivo, atributos: `data-unirse-lado="${lado}"` });
  return htmlFicha(p, {
    titulo: bandidos ? `Contra ${nombreDeBandidos(nivel)}` : nombreDeBatalla(b),
    escena: bandidos ? `${dibujo(`guarida${dibujoDeBandidos(nivel)}`)}${filaDeHuecos(atacante.heroes, atacante.capacidadMaxima)}` : `<span class="mu-frente">${escudo(atacante.faccionId)}${dibujo('batalla')}${escudo(defensor.faccionId)}</span>`,
    sello: b.ladoPropio ? lacre('Luchas aquí', 'v') : '',
    dice: [ESTADO[b.estado], esSaqueo(b) && `Asaltan ${nombreDeBandidos(nivel)}.`, b.ladoPropio ? `Estás con los que ${b.ladoPropio === 'atacante' ? 'atacan' : 'defienden'}.` : campal && 'Una batalla campal no admite a nadie de fuera.'],
    cuerpo: `<div class="mu-bandos">${bando('atacante', 'Atacan')}${bandidos ? '' : bando('defensor', 'Defienden')}</div>${esSaqueo(b) ? htmlSaqueo(p, b) : ''}`,
    acciones: b.ladoPropio || campal ? [] : solitarios ? [unirse('Con quien persigue', 'atacante'), unirse('Con el perseguido', 'defensor')] : [unirse('Unirme', '', true)],
  });
}

export const FICHA_BATALLA: FichaMapaExtra = {
  tipo: 'batalla',
  buscar: (p, id) => p.batallas?.find((b) => b.battleId === id),
  html: (p, b: BatallaVisible, c) => htmlFichaBatalla(p, b, esSaqueo(b) ? impideUnirseASaqueo(b) : impideDesdeDentro(b) ?? c.alcance(b.punto).impide),
  cablear: (cont, p, b: BatallaVisible, c) => {
    for (const lado of ['', 'atacante', 'defensor']) cablearOrden(cont, `[data-unirse-lado="${lado}"]`, c, 'unirseABatalla', { heroeId: p.heroeId, battleId: b.battleId, ...(lado ? { lado } : {}) });
  },
};

/** Las formaciones a la vista que no son la tuya, con la forma de un ejército avistado. Las de tu Facción llegan completas en `ejercitos`
 * (son «propias»); las demás, redactadas, en `ejercitosAvistados`. */
export function formacionesVisibles(proyeccion: ProyeccionJugador): EjercitoAvistado[] {
  const delaFaccion = proyeccion.ejercitos
    .filter((e) => e.formacion && !e.participantes.some((p) => p.heroeId === proyeccion.heroeId))
    .map((e): EjercitoAvistado => ({ id: e.id, tipo: e.tipo, enFormacion: true, faccionId: e.faccionId, posicionActual: e.posicionActual, participantes: e.participantes.length, heroeIds: e.participantes.map((p) => p.heroeId), caravanasAdjuntasIds: e.caravanasAdjuntasIds ?? [] }));
  return [...delaFaccion, ...(proyeccion.ejercitosAvistados ?? []).filter((e) => e.enFormacion)];
}

/** Una formación a la vista (de otra Facción o de la tuya): se le une una columna personal de su Facción, junto a ella. */
export const FICHA_FORMACION: FichaMapaExtra = {
  tipo: 'formacion',
  buscar: (p, id) => formacionesVisibles(p).find((x) => x.id === id),
  html: (p, x: EjercitoAvistado) => {
    const mi = miColumna(p), mia = x.faccionId === p.faccionId, faltan = MINIMO_FORMACION - x.participantes;
    return htmlFicha(p, {
      titulo: `Formación de ${x.faccionId ? nombreDeFaccion(p, x.faccionId) : 'héroes sin Facción'}`,
      escena: x.heroeIds.map((id) => heroe(p.heroesVisibles.find((h) => h.heroeId === id)?.classDefinitionId ?? '', 80)).join(''), faccionId: x.faccionId, sello: selloDe(p, x.faccionId),
      dice: [`Un ejército que se forma: ${x.participantes} de ${MINIMO_FORMACION} héroes.`, lejania(p, x.posicionActual, 'A tu lado'), !mia && 'Solo se unen los de su Facción.'],
      cuerpo: `<p>${x.heroeIds.map((id) => escapar(nombreDeHeroe(p, id))).join(', ')}</p>`,
      acciones: !mia ? [] : [{ id: 'unirme', etiqueta: 'Unirme', icono: 'ejercito', principal: true, titulo: `Te unes con lo que llevas encima, tropa y carro.${faltan > 0 ? ` Faltan ${cuantos(faltan, 'héroe')}.` : ''}`,
        motivo: !mi ? 'Sal al mundo con tu columna.' : mi.participantes.length > 1 || mi.formacion !== undefined || mi.tipo === 'ejercito' ? 'Ya vas con otros: solo se une quien va por su cuenta.'
          : Math.hypot(mi.posicionActual.x - x.posicionActual.x, mi.posicionActual.y - x.posicionActual.y) > radioDeEncuentro() ? 'Acércate más.' : undefined }],
    });
  },
  cablear: (cont, p, x: EjercitoAvistado, c) => cablearOrden(cont, '[data-puerta="unirme"]', c, 'unirseEnCampo', { ejercitoId: x.id, heroeId: p.heroeId }),
};
