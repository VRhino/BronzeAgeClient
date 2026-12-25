// La ciudad › Fundar otra: lanzar la Caravana de Fundación (`lanzarCaravanaFundacion`), llevársela o desarmarla (`desarmarCaravanaFundacion`). La lanza un
// residente que esté dentro, y queda a su nombre; espera en la plaza hasta que alguien de la Facción sale con ella.
import { cooldownDeCaravanaMinutos, costoCompletoDeCaravanaDeFundacion } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { Asentamiento, Caravana } from '../tiposDominio';
import { confirmar } from './dialogo';
import type { ContextoPlaza } from './ganchos';
import { ahora, cuentaAtras } from './juegoVisual';
import { casillasDeCoste, pide } from './panelCentro';
import { acto, cinta } from './piezas';
import { aLaPuerta } from './puerta';
import { alTocar, candado, faltan, fila, FLECHA, mandar, nombre, persona, reloj } from './ventanaPlaza';
import { enumerar } from './informeCombate';

type Datos = Pick<ContextoPlaza, 'proyeccion' | 'asentamiento' | 'resideAqui' | 'refrescar'>;

/** Desde cuándo se puede lanzar otra caravana: el descanso lo comparten las de comercio. */
const descansaHasta = (a: Asentamiento, alCargar?: () => void): number => (a.ultimaCaravanaCreadaEn ?? 0) + cooldownDeCaravanaMinutos(alCargar) * 60_000;
const estaDentro = ({ proyeccion: p, asentamiento: a, resideAqui }: Datos): boolean => resideAqui && p.heroe.ubicacion.tipo === 'asentamiento' && p.heroe.ubicacion.asentamientoId === a.id;

/** Lo que falta para lanzarla, en palabras; vacío, se puede ya. `null`, aún no se conoce su coste. */
function loQueFalta(c: Datos): string[] | null {
  const { proyeccion: p, asentamiento: a } = c, coste = costoCompletoDeCaravanaDeFundacion(c.refrescar), sitio = p.facciones.find((f) => f.id === a.faccionId)?.capFundacion;
  return coste && [
    ...(estaDentro(c) ? [] : ['que estés dentro']), ...((a.nivelActual ?? a.nivel) >= 2 ? [] : ['nivel II']), ...(sitio && sitio.plazas + sitio.caravanas >= sitio.cap ? ['sitio en tu Facción'] : []),
    ...(a.ultimaCaravanaCreadaEn !== undefined && descansaHasta(a) > ahora() ? ['esperar un poco'] : []), ...faltan(a, coste),
  ];
}
/** Si se puede lanzar ya: enciende el «!» de su lengüeta. */
export const fundacionLista = (c: Datos): boolean => c.resideAqui && loQueFalta(c)?.length === 0;

const deFundar = ({ proyeccion: p, asentamiento: a }: Datos): Caravana[] => p.caravanas.filter((k) => k.tipo === 'construccion' && k.origenAsentamientoId === a.id && k.origenCampamentoId === undefined);
const laMia = (c: Datos): Caravana | undefined => deFundar(c).find((k) => k.titularId === c.proyeccion.heroeId);
const esperando = (k: Caravana): boolean => (k.estado ?? 'disponible') === 'disponible';
const DONDE: Record<string, string> = { disponible: 'Espera dentro de la plaza.', adjunta: 'Va enganchada a una columna.', aparcada: 'Está aparcada en otra plaza de tu Facción.', en_transito: 'Va de camino.', retornando: 'Vuelve a la plaza.' };

/** La fila de una caravana: de quién es, dónde está y lo que le queda antes de deshacerse. */
const htmlCaravana = (c: ContextoPlaza, k: Caravana): string => fila(k.titularId ? persona(c.proyeccion, k.titularId, 60) : dibujoA('caravana', 50), k.titularId === c.proyeccion.heroeId ? 'Tu caravana' : `La de ${k.titularId ? nombre(c.proyeccion, k.titularId) : 'tu Facción'}`, DONDE[k.estado ?? 'disponible'] ?? '', k.caducaEn !== undefined && (esperando(k) || k.estado === 'aparcada') ? reloj(cuentaAtras(k.caducaEn)) : '');

export function htmlFundar(c: ContextoPlaza): { html: string; pie?: string } {
  const { proyeccion: p, asentamiento: a } = c, mia = laMia(c), otras = deFundar(c).filter((k) => k !== mia), coste = costoCompletoDeCaravanaDeFundacion(c.refrescar), falta = loQueFalta(c), nivel = a.nivelActual ?? a.nivel, sitio = p.facciones.find((f) => f.id === a.faccionId)?.capFundacion;
  const viaje = `<div class="vp-viaje">${dibujoA(`ciudad${nivel}`, 92)}<span class="vp-ruta">${dibujoA('caravana', 58)}</span><span class="vp-solar2">${dibujoA('ciudad1', 60)}</span></div>`, demas = otras.length ? `${cinta('Las de otros')}${otras.map((k) => htmlCaravana(c, k)).join('')}` : '';
  if (mia) {
    const suelta = esperando(mia) && aLaPuerta(p, mia.posicionActual, a.posicion);
    return {
      html: `${viaje}${htmlCaravana(c, mia)}<div class="vp-camino">${[['puerta', 'Sal con ella'], ['ojo', 'Busca el sitio'], ['construir', 'Funda la plaza']].map(([id, t]) => `<span>${dibujoA(id!, 50)}<b>${t}</b></span>`).join(FLECHA)}</div>
        <div class="vp-avi">${dibujoA('hogar', 34)}<p>Si nadie se la lleva a tiempo, se deshace y lo pagado vuelve al almacén.</p></div>${demas}`,
      pie: suelta ? `<div class="losa-pie">${acto('Salir con ella', 'data-salir', { id: 'puerta', clase: 'fuerte' })}${acto('Desarmarla', `data-desarmar="${mia.id}"`, { clase: 'peligroso' })}</div>` : undefined,
    };
  }
  const libreEn = descansaHasta(a), descansa = a.ultimaCaravanaCreadaEn !== undefined && libreEn > ahora();
  return {
    html: `${viaje}<p class="vp-pista">Una caravana lleva todo lo que hace falta para levantar una plaza nueva. La puede lanzar cualquiera que viva aquí y no sea Recluta.</p>
      ${cinta('Qué pide')}<div class="vp-pides vp-cua">${pide(estaDentro(c), dibujoA('hogar', 48), 'Dentro', 'y vives aquí')}${pide(nivel >= 2, dibujoA('ciudad2', 52), 'Nivel II', 'o más')}${sitio ? pide(sitio.plazas + sitio.caravanas < sitio.cap, dibujoA('territorio', 48), `${sitio.plazas + sitio.caravanas} de ${sitio.cap}`, 'plazas de tu Facción', ['Cuentan también las caravanas que ya van de camino. Caben más al subir el nivel de la Facción.']) : ''}${pide(!descansa, `<span class="vp-reloj">${reloj('')}</span>`, descansa ? cuentaAtras(libreEn) : 'Listo', descansa ? 'para la siguiente' : 'nadie lanzó otra hace poco', ['Entre una caravana y otra hay que esperar un poco, también con las de comercio.'])}</div>
      ${coste ? `${cinta('Qué cuesta')}${casillasDeCoste(a, coste)}` : ''}${demas}`,
    pie: falta && `<div class="losa-pie">${falta.length ? `<p class="vp-mandan">${candado(26)}Falta ${enumerar(falta)}.</p>` : acto('Lanzar la caravana', 'data-lanzar-fundacion', { id: 'caravana', clase: 'fuerte' })}</div>` || undefined,
  };
}

export function cablearFundar(c: ContextoPlaza): void {
  alTocar(c.cuerpo, 'data-lanzar-fundacion', (_v, b) => void mandar(c, b, 'lanzarCaravanaFundacion', { origenAsentamientoId: c.asentamiento.id }));
  alTocar(c.cuerpo, 'data-salir', c.salir);
  alTocar(c.cuerpo, 'data-desarmar', async (caravanaId, b) => {
    if (await confirmar('Lo pagado vuelve al almacén de la plaza.', { titulo: '¿Desarmar la caravana?', aceptar: 'Desarmarla' })) await mandar(c, b, 'desarmarCaravanaFundacion', { caravanaId });
  });
}
