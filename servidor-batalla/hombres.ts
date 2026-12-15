// Los hombres de una escuadra en el servidor de batallas (docs/Batallas_Por_Individuos.md §5.1): cada uno persigue su sitio, esquiva los
// sólidos y a sus compañeros. Puro.
// shortcut: solo la firma de §5.3 (cada hombre salta a su destino); la de verdad, en la ola 1
import type { Solidos } from './solidos';

interface P {
  x: number;
  y: number;
}

export interface Hombre {
  x: number;
  y: number;
}

/** Mueve los hombres de una escuadra un paso hacia sus destinos (sitio i → destinos[i]); devuelve el rezago (m, percentil 80 de la distancia a su sitio). */
export function moverHombres(hombres: Hombre[], destinos: P[], _rastro: P[], _s: Solidos, _o: { velocidad: number; radio: number; dt: number }): number {
  hombres.forEach((h, i) => Object.assign(h, destinos[i] ?? h));
  return 0;
}
