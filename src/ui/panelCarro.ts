// Lo que queda del antiguo panel del CARRO (la lista con «Al carro», «A la plaza», «Al almacén personal», que se borró al unificar todo en la ventana
// «Almacén», Víctor 2026-12-19): la barra de ocupación y si el almacén personal está a mano, como el motor (`a_mano.rs`): dentro de tu residencia,
// o con tu columna a su puerta (`radioPuerta`).
import type { ProyeccionJugador } from '../apiCliente';
import { aLaPuerta } from './puerta';
import type { Point } from '../terreno';

export type Ejecutar = (tipo: string, params: object) => Promise<string | null>;


/** Cuánto lleva y cuánto cabe, con una barra: verde, ámbar desde el 80 % y roja llena. Sin capacidad (un backend anterior), solo el título. */
export function ocupacion(titulo: string, recursos: Record<string, number>, capacidad: number | undefined): string {
  if (capacidad === undefined || capacidad <= 0) return `<strong class="heroe-sub">${titulo}</strong>`;
  const total = Math.floor(Object.values(recursos).reduce((a, b) => a + b, 0));
  const pct = Math.min(100, Math.round((total / capacidad) * 100));
  const tono = pct >= 100 ? 'llena' : pct >= 80 ? 'casi' : 'ok';
  return `<div class="carro-ocupacion"><strong class="heroe-sub">${titulo}</strong><span>${total} / ${Math.floor(capacidad)} · ${pct} %</span></div>
    <div class="carro-barra carro-barra-${tono}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>`;
}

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
