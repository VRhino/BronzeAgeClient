// La selección de escuadras en la batalla, pura: el recuadro, el ejército entero, el mismo tipo, los grupos 1-9, las ociosas y los destinos.
import type { BloqueVisto } from '../../servidor-batalla/protocolo';

type Punto = { x: number; y: number };

/** En pie: ni muerta ni fuera del campo. */
export const viva = (b: BloqueVisto) => b.estado !== 'muerto' && b.estado !== 'fuera';

/** Las escuadras cuya huella en pantalla (`x0..x1`, `y0..y1`) toca el recuadro de esquinas `a` y `b`, en cualquier orden: basta con
 * tocarlo (Víctor, 2026-12-14). */
export function enRecuadro(huellas: { id: string; x0: number; y0: number; x1: number; y1: number }[], a: Punto, b: Punto): string[] {
  const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)], [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
  return huellas.filter((h) => h.x1 >= x0 && h.x0 <= x1 && h.y1 >= y0 && h.y0 <= y1).map((h) => h.id);
}

/** Todo el ejército propio en pie (Ctrl+A). */
export const todas = (bloques: BloqueVisto[], tuyos: string[]): string[] => bloques.filter((b) => tuyos.includes(b.id) && viva(b)).map((b) => b.id);

/** Las propias en pie de la misma tropa que la escuadra `id` (Ctrl+doble clic). */
export function delMismoTipo(bloques: BloqueVisto[], tuyos: string[], id: string): string[] {
  const tropa = bloques.find((b) => b.id === id)?.tropaId;
  return todas(bloques, tuyos).filter((x) => bloques.find((b) => b.id === x)!.tropaId === tropa);
}

/** Ociosa: tuya, en pie, quieta (`hace` ya cuenta como combate trabarse y disparar) y sin haber huido (la que huye también sale «quieta»). */
export const ociosas = (bloques: BloqueVisto[], tuyos: string[]): string[] => bloques.filter((b) => tuyos.includes(b.id) && viva(b) && b.hace === 'quieto' && b.estado !== 'desbandada').map((b) => b.id);

/** La que sigue a `actual` entre las `ids` (da la vuelta); la primera si `actual` no está; null si no hay ninguna. */
export const siguiente = (ids: string[], actual: string | undefined): string | null => ids.length ? ids[(ids.indexOf(actual ?? '') + 1) % ids.length]! : null;

/** Los grupos 1-9: cada uno, las escuadras que guardó. */
export type Grupos = Map<number, Set<string>>;

/** Quita de los grupos las escuadras que ya no están en pie (y los grupos que quedan vacíos). */
export function purgarGrupos(grupos: Grupos, bloques: BloqueVisto[]): void {
  const vivas = new Set(bloques.filter(viva).map((b) => b.id));
  for (const [n, g] of grupos) {
    for (const id of g) if (!vivas.has(id)) g.delete(id);
    if (!g.size) grupos.delete(n);
  }
}

/** Pulsar `n` otra vez en menos de 400 ms (`ultima`: la pulsación de antes) es centrar la cámara; vale para un número de grupo o el id de una carta. */
export const esDoble = (ultima: { n: number | string; t: number }, n: number | string, t: number) => ultima.n === n && t - ultima.t < 400;

/** El centro de las escuadras `ids` en pie (la cámara las sigue o las centra); null si no queda ninguna. */
export function centroDe(bloques: BloqueVisto[], ids: Iterable<string>): Punto | null {
  const quiero = new Set(ids), bs = bloques.filter((b) => viva(b) && quiero.has(b.id));
  return bs.length ? { x: bs.reduce((s, b) => s + b.x, 0) / bs.length, y: bs.reduce((s, b) => s + b.y, 0) / bs.length } : null;
}

/** Las líneas de «Espacio»: por cada escuadra con ruta (la manda el servidor, solo de las de tu bando), los tramos de donde está a su primer punto y
 * de cada punto al siguiente; `fin`, el último, que acaba en flecha; `id`, de qué escuadra es. */
export function tramosDeRuta(bloques: BloqueVisto[]): { id: string; desde: Punto; hasta: Punto; fin: boolean }[] {
  return bloques.filter(viva).flatMap((b) => b.ruta.map((hasta, i) => ({ id: b.id, desde: i ? b.ruta[i - 1]! : b, hasta, fin: i === b.ruta.length - 1 })));
}

/** Dónde acaba un tramo que llega a una huella (la formación en su destino, o el enemigo al que va), `hueco` metros antes de su borde, para
 * que la flecha no pise a sus hombres: la huella, un rectángulo de `frente` × `fondo` mirando a `rumbo` con centro en `hasta`. Null si no queda
 * tramo (ya está al borde). */
export function antesDeLaHuella(desde: Punto, hasta: Punto, huella: { rumbo: number; frente: number; fondo: number }, hueco = 1): Punto | null {
  const dx = hasta.x - desde.x, dy = hasta.y - desde.y, l = Math.hypot(dx, dy);
  if (l < 0.01) return null;
  const ux = dx / l, uy = dy / l, c = Math.cos(huella.rumbo), s = Math.sin(huella.rumbo);
  // de su centro al borde, por donde llega el tramo
  const borde = Math.min(Math.abs(ux * c + uy * s) > 1e-9 ? huella.fondo / 2 / Math.abs(ux * c + uy * s) : Infinity, Math.abs(-ux * s + uy * c) > 1e-9 ? huella.frente / 2 / Math.abs(-ux * s + uy * c) : Infinity);
  const queda = l - borde - hueco;
  return queda < 0.5 ? null : { x: desde.x + ux * queda, y: desde.y + uy * queda };
}

/** Un tramo como banda en el suelo de `ancho` metros, en triángulos (x, y de cada vértice, seguidos); con `punta`, la banda se corta antes de
 * `hasta` y acaba en una flecha que toca `hasta`; sin ella, acaba en un disco que redondea el codo con el tramo siguiente. Sin largo, nada. */
export function bandaConFlecha(desde: Punto, hasta: Punto, punta: boolean, ancho = 1.28): number[] {
  const dx = hasta.x - desde.x, dy = hasta.y - desde.y, l = Math.hypot(dx, dy);
  if (l < 0.01) return [];
  const ux = dx / l, uy = dy / l, px = -uy, py = ux; // a lo largo y de lado
  const largo = punta ? Math.min(2.5 * ancho, l * 0.6) : 0, a = ancho / 2, b = ancho * 1.4; // la punta: más ancha que la banda
  const cx = hasta.x - ux * largo, cy = hasta.y - uy * largo; // donde acaba la banda
  const banda = [desde.x + px * a, desde.y + py * a, desde.x - px * a, desde.y - py * a, cx - px * a, cy - py * a,
    desde.x + px * a, desde.y + py * a, cx - px * a, cy - py * a, cx + px * a, cy + py * a];
  if (punta) return [...banda, cx + px * b, cy + py * b, cx - px * b, cy - py * b, hasta.x, hasta.y];
  const disco: number[] = [];
  for (let k = 0; k < LADOS_DEL_CODO; k++) {
    const a0 = (k / LADOS_DEL_CODO) * 2 * Math.PI, a1 = ((k + 1) / LADOS_DEL_CODO) * 2 * Math.PI;
    disco.push(hasta.x, hasta.y, hasta.x + Math.cos(a0) * a, hasta.y + Math.sin(a0) * a, hasta.x + Math.cos(a1) * a, hasta.y + Math.sin(a1) * a);
  }
  return [...banda, ...disco];
}
/** Los lados del disco del codo: con 12, a la distancia de la cámara no se le ven las esquinas. */
export const LADOS_DEL_CODO = 12;

/** El orden de las cartas del jugador: lo que dejó, sin lo que ya no está en `ids` y con lo nuevo de `ids` al final. */
export const ordenDeCartas = (orden: string[], ids: string[]): string[] => [...orden.filter((x) => ids.includes(x)), ...ids.filter((x) => !orden.includes(x))];

/** Guardar un grupo junta sus cartas seguidas, donde está la primera de ellas, en el orden que tenían. */
export function juntarGrupo(orden: string[], grupo: Iterable<string>): string[] {
  const g = new Set(grupo), primero = orden.findIndex((x) => g.has(x));
  return primero < 0 ? orden : [...orden.slice(0, primero), ...orden.filter((x) => g.has(x)), ...orden.slice(primero).filter((x) => !g.has(x))];
}

/** Pasar la carta `id` a justo antes de `antesDe` (al final si es null). */
export function moverCarta(orden: string[], id: string, antesDe: string | null): string[] {
  if (antesDe === id) return orden;
  const resto = orden.filter((x) => x !== id), i = antesDe === null ? -1 : resto.indexOf(antesDe);
  return i < 0 ? [...resto, id] : [...resto.slice(0, i), id, ...resto.slice(i)];
}

/** Ante qué carta cae una suelta con el ratón en `x`: la primera cuyo centro queda a la derecha; null, al final. */
export const antesDeX = (cartas: { id: string; centro: number }[], x: number): string | null => cartas.find((c) => c.centro > x)?.id ?? null;

/** De cada carta del `orden`, los números de los grupos que la tienen y si empieza un tramo nuevo (otros grupos que la anterior): ahí va el corte. */
export function marcasDeGrupos(orden: string[], grupos: Grupos): Map<string, { grupos: number[]; corte: boolean }> {
  const marcas = new Map<string, { grupos: number[]; corte: boolean }>();
  let antes = '';
  orden.forEach((id, i) => {
    const ns = [...grupos].filter(([, g]) => g.has(id)).map(([n]) => n).sort((a, b) => a - b), clave = ns.join();
    marcas.set(id, { grupos: ns, corte: i > 0 && clave !== antes });
    antes = clave;
  });
  return marcas;
}

/** Si `a` y `b` son las mismas escuadras. */
export const mismaSeleccion = (a: Iterable<string>, b: Set<string>): boolean => { const xs = new Set(a); return xs.size === b.size && [...xs].every((x) => b.has(x)); };

/** Las elegidas que van de camino: en marcha o a la carrera, o con una orden de mover o atacar recién dada (`recien`) aunque aún no hayan arrancado. */
export const enMarchaDe = (bloques: BloqueVisto[], elegidos: Set<string>, recien: Set<string>): BloqueVisto[] =>
  bloques.filter((b) => elegidos.has(b.id) && (b.hace === 'marcha' || b.hace === 'carrera' || recien.has(b.id)));

/** Los grupos tras soltar la carta `id` donde está ahora en `orden`: entra en los grupos cuyo tramo queda a los dos lados (la soltaste dentro), sigue
 * en los suyos si queda junto a otra del grupo (o si es la única) y sale de los que deja atrás. */
export function gruposAlSoltar(orden: string[], grupos: Grupos, id: string): Grupos {
  const i = orden.indexOf(id), antes = orden[i - 1], despues = orden[i + 1], r: Grupos = new Map();
  for (const [n, g] of grupos) {
    const a = antes !== undefined && g.has(antes), d = despues !== undefined && g.has(despues), s = new Set(g);
    if (a && d) s.add(id);
    else if (!a && !d && g.size > 1) s.delete(id);
    if (s.size) r.set(n, s);
  }
  return r;
}
