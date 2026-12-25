// Bajo el tablón de tu ciudad: los tres que más ayudaron la semana pasada y de dónde sale tu Participación de esta (maqueta aprobada por Víctor). Su CSS, en `estilos/tablon.css`.
import { bloqueDeDatos, type ProyeccionJugador } from '../apiCliente';
import { dibujoA } from '../dibujos/dibujos';
import { cinta, letrero } from './piezas';
import { esTuyo, type DuenoTablon } from './tablonLogica';
import { podio } from './ventanaPlaza';

/** Cinco puntos, encendidos los que tocan. */
const cinco = (parte: number): string => `<span class="en-cinco">${Array.from({ length: 5 }, (_, i) => `<i${i < Math.round(parte * 5) ? ' class="si"' : ''}></i>`).join('')}</span>`;
export function laSemana(p: ProyeccionJugador, d: DuenoTablon): string {
  const { guarnicionAlDia = 5, sinHeroeAlDia = 10, batallaGanada = 5, batallaSinHeroe = 5 } = bloqueDeDatos<Record<string, number>>('PARTICIPACION') ?? {}, porEncargo = bloqueDeDatos<{ participacion: number }>('ENCARGOS')?.participacion ?? 10;
  const ayudaron = p.asentamientos.find((a) => a.id === d.id)?.destacadosDeLaSemana, x = esTuyo(p, d) ? p.heroe.semana : undefined, cifra = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  const casilla = (dibujo: string, titulo: string, puntos: number, detalle: string[], deHoy = ''): string => `<div${letrero(titulo, detalle)} tabindex="0">${dibujoA(dibujo, 36)}<b>+${cifra(puntos)}</b><small>${titulo}</small>${deHoy}</div>`;
  return `${ayudaron ? `${cinta('Los que más ayudaron la semana pasada')}${podio(p, ayudaron)}` : ''}${x ? `${cinta(`Tu semana: ${cifra(x.encargos + x.batallas + x.guarnicion + x.sinHeroe)}`)}<div class="en-suma cuatro">
    ${casilla('encargo', 'Encargos', x.encargos, [`Cada uno son ${porEncargo}.`])}${casilla('batalla', 'Batallas', x.batallas, [`Cada victoria son ${batallaGanada}.`])}${
    casilla('defensa', 'Tu guarnición', x.guarnicion, [`Hoy ${cifra(x.guarnicionAlDia)} de ${guarnicionAlDia}.`, 'Cuenta la media del día, también en aldeas, pueblos y avanzadas.'], cinco(x.guarnicionAlDia / guarnicionAlDia))}${
    casilla('columna', 'Pelean sin ti', x.sinHeroe, [`Hoy ${x.sinHeroeHoy} de ${sinHeroeAlDia}.`, `Tu tropa de guardia o de escolta, ${batallaSinHeroe} por batalla.`], cinco(x.sinHeroeHoy / sinHeroeAlDia))}</div>` : ''}`;
}
