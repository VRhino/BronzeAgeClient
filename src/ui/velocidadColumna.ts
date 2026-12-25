// VELOCIDAD DE LA COLUMNA a la vista (petición de Víctor, 2026-11-02): en la ventana «Salir al mundo» (también con un ejército en preparación) y en
// la barra de víveres del mundo. Sale de las mismas reglas que usa el motor (`velocidad_de_columna`): el mínimo de la velocidad de cada escuadra con
// soldados (`TROPAS_RECLUTABLES.velocidad`) y de cada caravana enganchada (la del animal más lento, o la de su tipo en `CARAVANA_CATALOGO`; la de
// Fundación, `CARAVANA_CATALOGO.construccion`); sin ninguna, la del héroe solo (`MOVIMIENTO.velocidadJugador`); con marcha forzada,
// × `MOVIMIENTO.factorVelocidadMarchaForzada`. Nada de eso se copia aquí: llega en `GET /v1/datos`.
// Las flechas del mundo la comparan con la infantería ligera. La «ligera» es la velocidad más común del catálogo de
// tropas (hoy 30: milicia, leva, honderos, peltastas…), así que si el motor la cambia, cambia aquí sola.
import { bloqueDeDatos, tropasReclutables } from '../apiCliente';

/** Lo que va en la columna y puede frenarla: su nombre (para decir quién la frena) y su velocidad en u/min (`undefined` si aún no llegó el catálogo). */
export interface PiezaDeColumna { nombre: string; velocidad: number | undefined }

type Ritmo = 'lenta' | 'ligera' | 'rapida';

export interface VelocidadEstimada {
  /** u/min antes del terreno. */
  valor: number;
  /** Comparada con la infantería ligera; `null` si no llegó el catálogo. */
  ritmo: Ritmo | null;
  /** Quién marca el paso (la pieza más lenta), o «el héroe solo». */
  limita: string;
  /** La velocidad de la infantería ligera, o `null`. */
  ligera: number | null;
  forzada: boolean;
}

type Movimiento = { velocidadJugador?: number; factorVelocidadMarchaForzada?: number };
type CatalogoCaravanas = Record<string, { velocidad?: number }>;

/** La velocidad de la infantería ligera: la más repetida del catálogo de tropas (a igualdad, la más alta). `null` sin catálogo. */
export function velocidadLigera(): number | null {
  const cuenta = new Map<number, number>();
  for (const t of tropasReclutables() ?? []) if (typeof t.velocidad === 'number' && t.velocidad > 0) cuenta.set(t.velocidad, (cuenta.get(t.velocidad) ?? 0) + 1);
  let mejor: [number, number] | null = null;
  for (const [v, n] of cuenta) if (!mejor || n > mejor[1] || (n === mejor[1] && v > mejor[0])) mejor = [v, n];
  return mejor?.[0] ?? null;
}

/** La pieza de una escuadra de esa tropa. */
export function piezaDeTropa(tropaId: string): PiezaDeColumna {
  const t = (tropasReclutables() ?? []).find((x) => x.id === tropaId);
  return { nombre: t?.nombre ?? tropaId, velocidad: t?.velocidad };
}

/** La pieza de la Caravana de Fundación (`CARAVANA_CATALOGO.construccion.velocidad`). */
export function piezaDeFundacion(): PiezaDeColumna {
  return { nombre: 'la Caravana de Fundación', velocidad: bloqueDeDatos<CatalogoCaravanas>('CARAVANA_CATALOGO')?.['construccion']?.velocidad };
}

/** La pieza de una caravana enganchada: la del animal más lento de sus carros con animal o, sin ninguno, la de su tipo. */
export function piezaDeCaravana(c: { tipo?: string; carros?: { animal?: string | null }[] }): PiezaDeColumna {
  const animales = bloqueDeDatos<Record<string, { velocidad?: number }>>('ANIMAL_CATALOGO');
  const conAnimal = (c.carros ?? []).filter((x) => x.animal).map((x) => animales?.[x.animal!]?.velocidad ?? Infinity);
  const velocidad = conAnimal.length ? Math.min(...conAnimal) : bloqueDeDatos<CatalogoCaravanas>('CARAVANA_CATALOGO')?.[c.tipo ?? '']?.velocidad;
  return { nombre: c.tipo === 'construccion' ? 'la Caravana de Fundación' : 'una caravana enganchada', velocidad: Number.isFinite(velocidad) ? velocidad : undefined };
}

/** La velocidad de una columna con esas piezas, como `velocidad_de_columna` del motor. */
export function velocidadDePiezas(piezas: PiezaDeColumna[], forzada = false): VelocidadEstimada {
  const mov = bloqueDeDatos<Movimiento>('MOVIMIENTO');
  const conocidas = piezas.filter((x): x is { nombre: string; velocidad: number } => typeof x.velocidad === 'number' && x.velocidad > 0);
  const lenta = conocidas.reduce<{ nombre: string; velocidad: number } | null>((m, x) => (!m || x.velocidad < m.velocidad ? x : m), null);
  const base = lenta?.velocidad ?? mov?.velocidadJugador ?? 66;
  const valor = base * (forzada ? mov?.factorVelocidadMarchaForzada ?? 1.5 : 1);
  const ligera = velocidadLigera();
  const ritmo: Ritmo | null = ligera === null ? null : Math.abs(valor - ligera) < 1e-6 ? 'ligera' : valor < ligera ? 'lenta' : 'rapida';
  return { valor, ritmo, limita: lenta?.nombre ?? 'el héroe solo', ligera, forzada };
}

/** Cuántas de las 4 flechas se encienden: por debajo de la ligera 1 (lo más lento) o 2 (la tropa media), la ligera 3 y por encima 4. */
export function flechasEncendidas(v: VelocidadEstimada): number {
  if (v.ritmo === null || v.ligera === null) return 0;
  if (v.ritmo === 'ligera') return 3;
  if (v.ritmo === 'rapida') return 4;
  // Entre las velocidades del catálogo por debajo de la ligera, la más alta (la media) da 2; lo que vaya más lento que ella, 1.
  const debajo = [...new Set((tropasReclutables() ?? []).map((t) => t.velocidad ?? 0).filter((x) => x > 0 && x < v.ligera!))].sort((a, b) => b - a);
  return debajo.length > 0 && v.valor >= debajo[0]! ? 2 : 1;
}

export const cifraVelocidad = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('es-ES');
