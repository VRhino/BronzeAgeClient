// Las cifras y cuentas de la muralla que usa la subpestaña «Muralla» (`ui/panelMuralla.ts`) — Consideraciones/Murallas_Definicion.md, Paso 6.
//
// Este cliente no importa el motor (a diferencia de `cliente/`, la herramienta de admin/dev): las cifras que
// dependen de reglas de juego (gate de nivel para comprometer) están copiadas A MANO, con su propio
// comentario — mismo criterio T2a ya documentado en `src/terreno/README.md` para el resto del cliente. Si
// `MURALLA.nivelMinimoConstruccion`/`nivelMaximo` (constants.ts, backend) cambian, esto hay que actualizarlo
// aparte; el servidor sigue siendo la autoridad real (un intento con nivel insuficiente se rechaza igual,
// esto solo evita mostrar un botón que fallaría siempre).
import { bloqueDeDatos, catalogoDePoliticas } from '../apiCliente';
import type { Asentamiento, Recinto } from '../tiposDominio';

/** Nivel de plaza que pide cada anillo (motor: `MURALLA.nivelDePlaza`, Murallas.md): empalizada 2, muro de piedra 3, adarve 4. */
export const NIVEL_DE_PLAZA_POR_ANILLO = [2, 3, 4];
export const NIVEL_MINIMO_MURALLA = NIVEL_DE_PLAZA_POR_ANILLO[0]!;
export const NIVEL_MAXIMO_MURALLA = 3;

export function integridadDe(recinto: Recinto): number {
  return recinto.celdas.length === 0 ? 0 : (recinto.avance + 1) / recinto.celdas.length;
}

/** Lo que tarda cada celda en ms de mundo (`MURALLA.minutosPorCelda[nivel]` × `factorTiempoMuralla` de las políticas activas); `null` sin datos. */
export function msPorCelda(a: Asentamiento, nivel: number): number | null {
  const minutos = bloqueDeDatos<{ minutosPorCelda?: Record<string, number> }>('MURALLA')?.minutosPorCelda?.[String(nivel)];
  if (minutos === undefined) return null;
  const politicas = catalogoDePoliticas()?.catalogo ?? [];
  const factor = (a.politicasActivas ?? []).reduce((t, x) => { const v = politicas.find((q) => q.id === x.politicaId)?.factorTiempoMuralla; return typeof v === 'number' ? t * v : t; }, 1);
  return minutos * factor * 60_000;
}
