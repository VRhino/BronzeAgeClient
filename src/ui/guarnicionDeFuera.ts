// Quién guarda un pueblo, una aldea o una avanzada: los suyos, los que dejan los héroes y los mercenarios a sueldo de su plaza. Vale por dentro y, con tu columna, a su puerta.
import type { ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import type { AvanzadaDeMapa, PuebloDeMapa } from '../tiposDominio';
import type { VentanaPuerta } from './accionesPuerta';
import { claveDeEtapa, madreDe, nombreConArticulo, operativa, reglasDeCombate, serie } from './avanzadas';
import { deLaColumna, miColumna } from './ejercitos';
import { deGuardia, deOtros, deSerie, vuelven } from './fichaTerritorio';
import type { ContextoPlaza } from './ganchos';
import { esPueblo, ocupada, type Estructura } from './incidentes';
import { mercenariosParaGuarnicion } from './mercenarios';
import type { Ejecutar } from './panelCarro';
import { cablearPuesto, htmlPuesto, type Puesto } from './panelGuarnicion';
import { tropitas } from './piezas';
import { esAldea } from './pueblos';
import { fila } from './ventanaPlaza';

/** «el pueblo», «la aldea», «la atalaya», «el fuerte». */
export const elLugar = (x: Estructura): string => (!esPueblo(x) ? nombreConArticulo(x.etapa) : esAldea(x) ? 'la aldea' : 'el pueblo');

type Contexto = Pick<ContextoPlaza, 'proyeccion' | 'cargo' | 'resideAqui'>;
type LoSuyo = Pick<Puesto, 'objetivo' | 'cupo' | 'otras' | 'suyo' | 'orden'>;

function deUnPueblo(p: ProyeccionJugador, x: PuebloDeMapa): LoSuyo {
  const suya = esAldea(x) ? 'granjeros' : 'mineros';
  return {
    objetivo: { campo: 'puebloId', id: x.id }, cupo: x.cupoGuarnicionPorHeroe, otras: [[suya]], suyo: fila(dibujoA('defensa', 34), `Sus ${suya}`, vuelven(p, x) || 'Siempre están.', tropitas([suya], 48), 'vp-aj2'),
    orden: (que, id) => [que === 'dejar' ? 'guarnecerPueblo' : 'retirarDePueblo', { puebloId: x.id, escuadronIds: [id] }],
  };
}
function deUnaAvanzada(c: Contexto, x: AvanzadaDeMapa): LoSuyo {
  return {
    objetivo: { campo: 'avanzadaId', id: x.id }, cupo: reglasDeCombate()?.cupoGuarnicion?.[claveDeEtapa(x.etapa)], suyo: deSerie(c, x), otras: [serie(x).flatMap((s) => Array<string>(s.escuadras).fill(s.tropaId)).slice(0, x.guarnicionSerieIds?.length)],
    orden: (que, id) => [que === 'dejar' ? 'guarnecerAvanzada' : 'retirarDeAvanzada', { heroeId: c.proyeccion.heroeId, avanzadaId: x.id, escuadronIds: [id] }],
  };
}

export function puestoDeFuera(c: Contexto, x: Estructura): Puesto {
  const p = c.proyeccion, { mias, otras } = deGuardia(p, x), puede = esPueblo(x) ? !ocupada(x) : operativa(x);
  // en una avanzada solo dejan tropa los que viven en su plaza; recogerla, cualquiera que la tenga allí
  const deja = puede && (esPueblo(x) || p.heroe.residenciaId === x.madreId);
  return {
    ...(esPueblo(x) ? deUnPueblo(p, x) : deUnaAvanzada(c, x)), madre: puede ? madreDe(p, x).a : undefined, sitio: elLugar(x), estacas: esPueblo(x), demas: deOtros(otras), mias, dejar: deja ? deLaColumna(p) : [],
    lado: puede && miColumna(p) && (deja || mias.length) ? 'columna' : null, pista: 'Pelean aunque no estés. Se quedan cuando te vas: las recoges desde dentro o a la puerta.',
  };
}

const aLaPuerta = (p: ProyeccionJugador, x: Estructura): Puesto => puestoDeFuera({ proyeccion: p, cargo: null, resideAqui: false }, x);
/** ¿Hay tropa que dejar, que sacar o a la que mandar? */
export function hayQueGuardar(p: ProyeccionJugador, x: Estructura): boolean {
  const s = aLaPuerta(p, x), { guardando, libres } = mercenariosParaGuarnicion(p, s.madre, s.objetivo);
  return (s.lado !== null && s.mias.length + s.dejar.length > 0) || guardando.length + libres.length > 0;
}
/** La ventana «Guarnición» a la puerta, sin entrar. */
export function ventanaDeGuarnicion(p: ProyeccionJugador, x: Estructura, ejecutar: Ejecutar): VentanaPuerta {
  const s = aLaPuerta(p, x);
  return { titulo: 'Guarnición', icono: 'defensa', html: htmlPuesto(p, s), cablear: (cuerpo) => cablearPuesto({ cuerpo, ejecutar }, s) };
}
