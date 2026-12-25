// La carta de una columna o un ejército al tocarlo en el mundo. El de tu Facción (`FICHA_EJERCITO`), con todo; el ajeno, con lo que se ve: cada héroe con su muñeco, su clase y los de su tropa, y el ojo que abre su ventana (`ventanaHeroeAjeno.ts`); lo que
// llevan sus caravanas, lo lejos que está y si lo has visto de cerca. El nivel y si está herido, solo con informe. Las acciones son las de siempre (`interaccionAjena.ts`) sin
// «Inspeccionar»: se mira de cerca desde la ventana de cada héroe.
import type { ProyeccionJugador } from '../apiCliente';
import { radioDeEncuentro } from '../apiCliente';
import { dibujo } from '../dibujos/dibujos';
import { relacionCon } from '../mundo/relacion';
import type { Ejercito, EjercitoAvistado } from '../tiposDominio';
import { nombreDeClase } from './clasesHeroe';
import { ENTRA, filaHeroe, motivoParaUnirse } from './ejercitos';
import { textoEnTiempoReal } from './estadoCliente';
import { accionesDe } from './fichaCaravana';
import { cablearOrden, htmlFicha, lejania, selloDe } from './fichaMundo';
import type { FichaMapaExtra } from './ganchos';
import { cablear, deCerca, deColumna, estados, nombreDeFaccion, type Objetivo } from './interaccionAjena';
import { nombreDeHeroe } from './nombres';
import { escapar, heroe, letrero, nota, recursos, tropitas } from './piezas';
import { minutosHerido, ventanaDeHeroeAjeno, vistoDeCerca } from './ventanaHeroeAjeno';

/** Cuántos héroes caben en el dibujo de arriba. */
const EN_LA_ESCENA = 4;
function escenaDe(p: ProyeccionJugador, ids: string[]): string {
  const clases = ids.flatMap((id) => p.heroesVisibles.find((h) => h.heroeId === id)?.classDefinitionId ?? []).slice(0, EN_LA_ESCENA);
  return clases.length ? clases.map((c) => heroe(c, 80)).join('') : dibujo('ejercito');
}

function htmlHeroe(p: ProyeccionJugador, columnaId: string, id: string): string {
  const h = p.heroesVisibles.find((x) => x.heroeId === id), nombre = h?.displayName ?? nombreDeHeroe(p, id);
  if (!h) return nota(dibujo('columna'), nombre, 'No se le ve bien desde aquí.', '', 'mu-uno');
  const visto = deCerca(p, columnaId, id), herido = minutosHerido(p, visto);
  const clase = `${escapar(nombreDeClase(h.classDefinitionId))}${visto ? `, nivel ${visto.nivel}` : ''}${herido ? `. <strong>Herido, ${herido} min</strong>` : ''}`;
  return nota(heroe(h.classDefinitionId, 60), nombre, `${clase}${h.escuadrasQueLleva.length ? tropitas(h.escuadrasQueLleva.map((s) => s.tropaId), 42) : '<br>Sin tropa'}`,
    `<button class="mu-ojo" type="button" data-puerta-ventana="heroe:${escapar(id)}" aria-label="Mirar a ${escapar(nombre)}">${dibujo('ojo')}</button>`, 'mu-uno');
}

function htmlColumna(p: ProyeccionJugador, x: EjercitoAvistado): string {
  const o = deColumna(p, x), rel = relacionCon(p, x.faccionId), noSeAtaca = rel === 'aliada' || rel === 'vasallaje', cuesta = estados(p, o).find((e) => e.accion === 'atacar')?.coste;
  const informe = vistoDeCerca(p, x.id), llevan = [...new Set((o.caravanas ?? []).flat())], faccion = x.faccionId ? nombreDeFaccion(p, x.faccionId) : '';
  const uno = x.heroeIds.length === 1 ? p.heroesVisibles.find((h) => h.heroeId === x.heroeIds[0]) : undefined;
  return htmlFicha(p, {
    titulo: uno?.displayName ?? (faccion ? `${x.tipo === 'ejercito' ? 'Ejército' : 'Columna'} de ${faccion}` : 'Sin Facción'),
    escena: escenaDe(p, x.heroeIds),
    faccionId: x.faccionId, sello: selloDe(p, x.faccionId),
    dice: [
      uno && faccion && `De ${escapar(faccion)}`,
      `${x.enMarcha ? 'En marcha' : 'Parada'}. ${lejania(p, x.posicionActual, 'A tu lado')}`,
      x.teSigue && `<strong>Va tras tu columna: huye o plántale cara cuando esté a ${radioDeEncuentro()} o menos.</strong>`,
      informe ? `Mirada de cerca hace ${textoEnTiempoReal(p.instante - informe.vistoEn)}.` : 'Toca un ojo para mirar de cerca.',
      rel === 'aliada' ? 'Es de un aliado: no se la ataca.' : rel === 'vasallaje' && 'Es de tu señora o de tu vasalla: no se la ataca.',
    ],
    cuerpo: `${(o.caravanas ?? []).length ? `<p>Con una caravana${llevan.length ? `: ${recursos(llevan.map((r) => [r, null]))}` : ''}</p>` : ''}${x.heroeIds.map((id) => htmlHeroe(p, x.id, id)).join('')}${cuesta ? nota(dibujo('laurel'), `Atacarle cuesta ${cuesta} de reputación`, 'No empieza una guerra: va sin caravanas.') : ''}`,
    // sin Seguir (solo lo da quien decide a dónde va su columna), la aliada se queda sin acciones
    acciones: accionesDe(p, o, noSeAtaca ? ['seguir'] : ['perseguir', 'soltar', 'seguir', 'atacar']),
  });
}

export const FICHA_COLUMNA_AJENA: FichaMapaExtra = {
  tipo: 'ejercitoAjeno',
  buscar: (p, id) => (p.ejercitosAvistados ?? []).find((x) => x.id === id),
  html: (p, x: EjercitoAvistado) => htmlColumna(p, x),
  cablear: (cont, p, x: EjercitoAvistado, c) => cablear(cont, deColumna(p, x), p.heroeId, c),
  // el ojo de cada héroe que se ve abre su ventana
  ventanas: (p, x: EjercitoAvistado, c) => Object.fromEntries(x.heroeIds.filter((id) => p.heroesVisibles.some((h) => h.heroeId === id))
    .map((id) => [`heroe:${id}`, () => ventanaDeHeroeAjeno(p, x, id, c)])),
};

const objetivoDe = (p: ProyeccionJugador, x: Ejercito): Objetivo =>
  ({ tipo: 'ejercito', id: x.id, nombre: x.liderId ? nombreDeHeroe(p, x.liderId) : 'el ejército', posicion: x.posicionActual, faccionId: x.faccionId });
const ESTADO: Record<Ejercito['estado'], string> = { marchando: 'En marcha', estacionado: 'Acampado', regresando: 'De vuelta' };

/** Un ejército o una columna de tu Facción: quién va, con qué tropa, y cómo se entra. */
export const FICHA_EJERCITO: FichaMapaExtra = {
  tipo: 'ejercito',
  buscar: (p, id) => p.ejercitos.find((x) => x.id === id),
  html: (p, x: Ejercito) => {
    const ids = x.participantes.map((h) => h.heroeId), lider = x.liderId ?? ids[0], motivo = motivoParaUnirse(p, x);
    return htmlFicha(p, {
      titulo: `${x.tipo === 'ejercito' ? 'Ejército' : 'Columna'} de ${lider ? nombreDeHeroe(p, lider) : 'tu Facción'}`,
      escena: escenaDe(p, ids), faccionId: x.faccionId, sello: selloDe(p, x.faccionId, 'De los tuyos'),
      dice: [`${ESTADO[x.estado]}. ${lejania(p, x.posicionActual, 'A tu lado')}`, ENTRA[x.politicaDeUnion ?? 'rechazar']],
      cuerpo: `<div class="mu-hueste">${ids.map((id) => filaHeroe(p, x, id, id === x.liderId ? `<span class="mu-fin" tabindex="0"${letrero('Líder', ['Lleva la columna.'])}>${dibujo('corona')}</span>` : '')).join('')}</div>`,
      acciones: [
        { id: 'unirme', etiqueta: x.politicaDeUnion === 'preguntar' ? 'Pedir unirme' : 'Unirme', icono: 'ejercito', principal: true, motivo: motivo || undefined, titulo: 'Te unes con lo que llevas encima, tropa y carro, y vas donde lo lleve su Líder.' },
        ...accionesDe(p, objetivoDe(p, x), ['seguir']),
      ],
    });
  },
  cablear: (cont, p, x: Ejercito, c) => {
    cablearOrden(cont, '[data-puerta="unirme"]', c, 'unirseEnCampo', { ejercitoId: x.id, heroeId: p.heroeId }, () => { if (x.politicaDeUnion === 'preguntar') c.aviso('Petición enviada: el Líder tiene 10 segundos para contestar.'); });
    cablear(cont, objetivoDe(p, x), p.heroeId, c);
  },
};
