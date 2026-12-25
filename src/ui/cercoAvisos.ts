// Los hechos de un cerco (`cerco.*`), dichos para los avisos de las dos Facciones.
import type { ProyeccionJugador } from '../apiCliente';
import { EPOCA_CONTRATO } from '../motor/proyeccion';
import type { ArmaDeAsedio, EventoDominio } from '../tiposDominio';
import { ciudadDe, cuando, unArma } from './cercoReglas';
import { nombreDeFaccion } from './interaccionAjena';
import { miles } from './juegoVisual';
import { nombreDeHeroe } from './nombres';

/** Por qué se acaba un cerco (`motivo` de `cerco.acabado`). */
export const MOTIVO = { retirada: 0, sinCastigo: 1, hambre: 2, perdido: 3, noPresentado: 4, quedarsela: 5, vasalla: 7, arrasarla: 8 } as const;

/** Por qué has sumado (`tarea` de `cerco.ayuda`). */
const AYUDA: Record<string, (ciudad: string, atacas: boolean) => string> = {
  abastecer: (ciudad, atacas) => `Has dejado trigo en ${atacas ? 'el campamento' : ciudad}`, materiales: (ciudad, atacas) => `Has traído material para ${atacas ? `el cerco de ${ciudad}` : 'cerrar las brechas'}`,
  escolta: (ciudad) => `Has traído lo que hacía falta al cerco de ${ciudad}`, convoy: (ciudad) => `Has cortado un convoy de ${ciudad}`,
  salida: (ciudad, atacas) => (atacas ? 'Has rechazado una salida' : `Has ganado una salida contra el cerco de ${ciudad}`), asalto: (ciudad, atacas) => `Estás ${atacas ? 'en el asalto a' : 'en la defensa de'} ${ciudad}`,
};

export interface AvisoDeCerco { texto: string; titulo: string; urgente: boolean; peligro: boolean; clase: 'peligro' | 'combate' | 'mirada' }

function comoAcaba(motivo: number, atacas: boolean, ciudad: string, rival: string): string {
  switch (motivo) {
    case MOTIVO.hambre: return atacas ? `Vuestro cerco de ${ciudad} se levanta: un día entero sin comida.` : `${rival} levanta el cerco de ${ciudad}: se quedó sin comida.`;
    case MOTIVO.perdido: return atacas ? `${ciudad} resiste vuestro asalto: el cerco se levanta.` : `¡${ciudad} aguanta el asalto de ${rival}!`;
    case MOTIVO.noPresentado: return atacas ? `No fue nadie al asalto de ${ciudad}: el cerco se levanta y perdéis reputación.` : `${rival} no se presenta al asalto de ${ciudad} y se va.`;
    case MOTIVO.quedarsela: return atacas ? `${ciudad} es vuestra.` : `${rival} se queda con ${ciudad}.`;
    case MOTIVO.vasalla: return atacas ? `${rival} es ahora vuestra vasalla.` : `Sois vasallos de ${rival}.`;
    case MOTIVO.arrasarla: return atacas ? `Arrasáis ${ciudad} y levantáis el cerco.` : `${rival} arrasa ${ciudad} y se va.`;
    default: return atacas ? `Se levanta vuestro cerco de ${ciudad}.` : `${rival} levanta el cerco de ${ciudad}.`;
  }
}

/** Lo que dice el aviso; `null` si no es cosa tuya o ya lo cuenta otro. */
export function avisoDeCerco(e: EventoDominio, p: ProyeccionJugador): AvisoDeCerco | null {
  const q = (e.payload ?? {}) as Record<string, unknown>, yo = p.faccionId, instante = (k: string): string => cuando(Number(q[k]) + EPOCA_CONTRATO);
  if (e.codigo === 'cerco.hora_cambiada') return q['faccionId'] === yo ? { texto: `Vuestras ciudades se asaltarán a las ${String(q['hora'])}:00 desde ${instante('desde')}.`, titulo: 'Hora de asalto', urgente: false, peligro: false, clase: 'mirada' } : null;
  const plaza = ciudadDe(p, String(q['plazaId'] ?? '')), ciudad = plaza.nombre, tuya = [...p.asentamientos, ...(p.plazasPropias ?? []), ...p.asentamientosAvistados].some((a) => a.id === plaza.id && a.faccionId === yo);
  const atacas = q['faccionAtacanteId'] === yo || (q['faccionAtacanteId'] === undefined && !tuya), rival = nombreDeFaccion(p, String(q[atacas ? 'faccionDefensoraId' : 'faccionAtacanteId'] ?? ''));
  if (!yo || (!atacas && q['faccionDefensoraId'] !== yo && !tuya)) return null;
  const di = (texto: string, urgente = false, peligro = false): AvisoDeCerco => ({ texto, titulo: 'Cerco', urgente, peligro, clase: peligro ? 'peligro' : urgente ? 'combate' : 'mirada' });
  switch (e.codigo) {
    case 'cerco.plantado': return atacas ? di(`${nombreDeHeroe(p, String(q['liderId'] ?? ''))} planta un cerco en ${ciudad}, de ${rival}.`, true) : di(`${rival} cerca ${ciudad}.`, true, true);
    case 'cerco.turno_cerrado': return atacas ? di(`El turno es vuestro: asaltáis ${ciudad} ${instante('en')}.`, true) : di(`${rival} asaltará ${ciudad} ${instante('en')}.`, true, true);
    case 'cerco.asalto_convocado': return atacas ? di(`Empieza el asalto a ${ciudad}: únete desde el campamento.`, true) : di(`${rival} asalta ${ciudad}: únete desde dentro de la ciudad.`, true, true);
    case 'cerco.asalto_aplazado': return di(`El asalto a ${ciudad} pasa a ${instante('siguiente')}: la ciudad estaba ocupada.`, true);
    case 'cerco.fase_ganada': return atacas ? di(`Tomáis la muralla de ${ciudad}. El interior, ${instante('siguiente')}.`, true) : di(`Cae la muralla de ${ciudad}. ${rival} vuelve ${instante('siguiente')}.`, true, true);
    case 'cerco.eleccion': return atacas ? di(`Habéis tomado ${ciudad}: toca decidir qué hacer con ella.`, true) : di(`${ciudad} ha caído. ${rival} decide qué hacer con ella.`, true, true);
    case 'cerco.cambia_de_defensor': return di(atacas ? `${ciudad} cambia de dueño: vuestro cerco sigue, ahora contra ${rival}.` : `${ciudad} es vuestra, con el cerco de ${rival} a la puerta.`, true);
    case 'cerco.sin_viveres': return di(`Vuestro cerco de ${ciudad} no tiene qué comer: la tropa deserta.`, true, true);
    case 'cerco.brecha_abierta': return tuya ? di(`Se abre una brecha en la muralla de ${ciudad}.`, true, true) : di(`Se abre una brecha en la muralla de ${ciudad}.`);
    case 'cerco.brecha_en_obra': return di(`Se está cerrando una brecha en ${ciudad}: acaba ${instante('cierraEn')}.`);
    case 'cerco.brecha_cerrada': return di(`Se cierra una brecha en ${ciudad}.`);
    case 'cerco.arma_lista': return di(`Ya tenéis ${unArma(q['arma'] as ArmaDeAsedio)} para el asalto a ${ciudad}.`, true);
    case 'cerco.salida': {
      const rota = q['armaPerdida'] ? `, y destruye ${unArma(q['armaPerdida'] as ArmaDeAsedio)}` : '', quien = nombreDeFaccion(p, `f-${String(q['faccionSalida'])}`), trigo = Math.round(Number(q['viveres'] ?? 0) / 1000);
      if (Number(q['gana'])) return atacas ? di(`${quien} sale a por vuestro cerco de ${ciudad} y se lleva ${miles(trigo)} de trigo${rota}.`, true, true) : di(`${quien} gana la salida contra el cerco de ${ciudad}: un día sin brechas${rota}.`, true);
      return atacas ? di(`Rechazáis una salida de ${quien} contra vuestro cerco de ${ciudad}.`, true) : di(`${quien} sale a por el cerco de ${ciudad} y pierde.`, true);
    }
    case 'cerco.ayuda': return q['heroeId'] === p.heroeId ? { ...di(`${AYUDA[String(q['tarea'])]?.(ciudad, atacas) ?? 'Has ayudado'}: ${miles(Number(q['puntos']))} puntos en el tablón del cerco.`), titulo: 'Ayudas en el cerco' } : null;
    case 'cerco.acabado': return di(comoAcaba(Number(q['motivo'] ?? 0), atacas, ciudad, rival), true, !atacas && Number(q['motivo']) >= MOTIVO.quedarsela);
    default: return null;
  }
}
