// Un campamento de mercenarios en la vista 3D: su planta (la que manda el motor estando dentro, `EscenaCampamento`) dibujada como una plaza de
// nivel 1, con su empalizada de estacas; las viviendas son tiendas de campaña (`tienda` en `modelos.ts`). Las piezas van en sus huellas
// exactas: el trazado manda (Víctor, 2026-11-02).
import type { Edificio, EscenaCampamento, RectanguloLocal } from '../tiposDominio';
import { anillosDe, ciudadEnVista, type CiudadEnVista, type OpcionesCiudad } from './estado';

// el orden de las celdas de una empalizada vive en `estado.ts` (lo usa también la muralla de las plazas)
export { anillosDe } from './estado';

/** El campamento que se dibuja, o `null` sin planta. */
export function campamentoEnVista(e: EscenaCampamento, o: OpcionesCiudad): CiudadEnVista | null {
  if (e.edificios.length === 0) return null;
  const T = e.unidadesPorCelda || 3;
  const enUl = (r: { col: number; row: number; ancho: number; alto: number }): RectanguloLocal => ({ x: r.col * T, y: r.row * T, ancho: r.ancho * T, alto: r.alto * T });
  const huellas: Record<string, RectanguloLocal> = {};
  const edificios: Edificio[] = e.edificios.map((p) => {
    const ancho = p.ancho * T, alto = p.alto * T;
    huellas[p.edificioId] = { x: p.posicion.x - ancho / 2, y: p.posicion.y - alto / 2, ancho, alto };
    return { id: p.edificioId, tipo: p.tipo === 'vivienda' ? 'tienda' : p.tipo, estado: 'activo', posicion: p.posicion };
  });
  const recintos = anillosDe(e.empalizada).map((celdas, i) => ({ id: `${e.campamentoId}-empalizada-${i}`, nivel: 1, celdas, avance: celdas.length }));
  return ciudadEnVista(
    { id: e.campamentoId, nivel: 1, edificios, recintos },
    { calles: e.calles.map(enUl), caminos: e.caminos.map(enUl), huellas, murallas: [], radio: e.radio > 0 ? e.radio : undefined, celda: T },
    o,
  );
}
