// Si el almacén personal está a mano, como el motor (`a_mano.rs`): dentro de tu residencia, o con tu columna a su puerta (`radioPuerta`).
import type { ProyeccionJugador } from '../apiCliente';
import { aLaPuerta } from './puerta';
import type { Point } from '../terreno';

export type Ejecutar = (tipo: string, params: object) => Promise<string | null>;

/** La puerta de tu residencia: tu plaza (fundador o con casa) o el campamento de mercenarios donde resides. */
function puertaDeResidencia(p: ProyeccionJugador): Point | undefined {
  const plaza = p.asentamientos.find((a) => (a.casasCompradas ?? []).includes(p.heroeId));
  if (plaza) return plaza.posicion;
  return p.campamentosMercenarios.find((c) => c.residentesIds.includes(p.heroeId))?.posicion;
}

/** ¿Se puede tocar el almacén personal? Como el motor (`a_mano.rs`): dentro de tu residencia, o con tu columna a su puerta (`radioPuerta`). */
function almacenAMano(p: ProyeccionJugador, columna: ReturnType<typeof miColumna>): boolean {
  if (!columna) return p.heroe.ubicacion.tipo === 'asentamiento' || p.heroe.ubicacion.tipo === 'mercenarios';
  const puerta = puertaDeResidencia(p);
  return Boolean(puerta && aLaPuerta(p, columna.posicionActual, puerta));
}

function miColumna(p: ProyeccionJugador) {
  return p.ejercitos.find((c) => c.participantes.some((x) => x.heroeId === p.heroeId));
}

/** ¿Tu almacén personal está a mano? Dentro de tu residencia o con tu columna a su puerta (para la ventana «Almacén», 0.223.0). */
export function almacenPersonalAMano(p: ProyeccionJugador): boolean {
  return almacenAMano(p, miColumna(p));
}
