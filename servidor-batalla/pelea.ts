// Los hombres de todas las escuadras en cubos de 2 m (docs/Batallas_Por_Individuos.md §6): para buscar los enemigos al alcance de cada uno y
// apartar a los enemigos que se pisan. Puro: no sabe de reglas ni de bloques, solo de grupos de hombres con un bando y un radio. Dos hombres
// solo se tocan si comparten piso (`piso`, bits: 1 el suelo, 2 el muro; sin él, el suelo).

export interface P { x: number; y: number; piso?: number }

/** ¿Están `a` y `b` en el mismo piso? (En una subida se está en los dos.) */
export const mismoPiso = (a: P, b: P) => ((a.piso ?? 1) & (b.piso ?? 1)) !== 0;

/** Un grupo de hombres (los de una escuadra): sus posiciones, su bando y su radio; lo que empuja al apartarse (`taponar`; 1 si no) a los enemigos
 * (`peso`) y a los aliados (`paso`), y el radio que ocupa para los enemigos (`hombro`; el suyo si no). */
export interface Grupo { hombres: P[]; lado: number; radio: number; hombro?: number; peso?: number; paso?: number }

const CUBO = 2;
const clave = (cx: number, cy: number) => cx * 65536 + cy;

/** Los hombres de unos grupos, por cubos. */
export interface Vecinos { grupos: Grupo[]; cubos: Map<number, number[]> }

/** Los vecinos de `grupos`: cada hombre se guarda como `g * 4096 + i` (el grupo y su índice). */
export function vecinosDe(grupos: Grupo[]): Vecinos {
  const cubos = new Map<number, number[]>();
  grupos.forEach((g, k) => g.hombres.forEach((h, i) => {
    const c = clave(Math.floor(h.x / CUBO), Math.floor(h.y / CUBO));
    const l = cubos.get(c);
    if (l) l.push(k * 4096 + i);
    else cubos.set(c, [k * 4096 + i]);
  }));
  return { grupos, cubos };
}

/** Llama a `f(g, i)` con cada hombre que puede estar a `r` m o menos de `p` (los de los cubos que toca ese cuadrado). */
export function cerca(v: Vecinos, p: P, r: number, f: (g: number, i: number) => void): void {
  const x0 = Math.floor((p.x - r) / CUBO), x1 = Math.floor((p.x + r) / CUBO), y0 = Math.floor((p.y - r) / CUBO), y1 = Math.floor((p.y + r) / CUBO);
  for (let cx = x0; cx <= x1; cx++)
    for (let cy = y0; cy <= y1; cy++) {
      const l = v.cubos.get(clave(cx, cy));
      if (l) for (const k of l) f(k >> 12, k & 4095);
    }
}

/** El enemigo al que pega el hombre `i` del grupo `g`: el más cercano a `alcance` m de borde a borde (centros menos los dos radios),
 * prefiriendo el que tiene delante (`rumbo`); `ve(a, b)`, si se pueden pegar (nada sólido entre los dos). Null si no hay. */
export function blancoDe(v: Vecinos, g: number, i: number, alcance: number, rumbo: number, ve: (a: P, b: P) => boolean): { g: number; i: number } | null {
  const yo = v.grupos[g]!, h = yo.hombres[i]!, fx = Math.cos(rumbo), fy = Math.sin(rumbo);
  let mejor: { g: number; i: number } | null = null, dm = Infinity;
  cerca(v, h, alcance + yo.radio + RADIO_MAX, (k, j) => {
    const o = v.grupos[k]!;
    if (o.lado === yo.lado) return;
    const e = o.hombres[j]!, dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy);
    if (d - yo.radio - o.radio > alcance || !mismoPiso(h, e)) return;
    // el de detrás cuenta como si estuviera a la mitad más de lejos
    const nota = dx * fx + dy * fy >= 0 ? d : d * 1.5;
    if (nota < dm && ve(h, e)) [mejor, dm] = [{ g: k, i: j }, nota];
  });
  return mejor;
}

/** Como `blancoDe`, pero hasta `max` enemigos distintos (los de mejor nota primero) y solo los que están a `arco` rad o menos de `rumbo` a cada lado. */
export function blancosDe(v: Vecinos, g: number, i: number, alcance: number, rumbo: number, ve: (a: P, b: P) => boolean, max: number, arco: number): { g: number; i: number }[] {
  const yo = v.grupos[g]!, h = yo.hombres[i]!, fx = Math.cos(rumbo), fy = Math.sin(rumbo), cosArco = Math.cos(arco);
  const hallados: { g: number; i: number; nota: number }[] = [];
  cerca(v, h, alcance + yo.radio + RADIO_MAX, (k, j) => {
    const o = v.grupos[k]!;
    if (o.lado === yo.lado) return;
    const e = o.hombres[j]!, dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy);
    if (d - yo.radio - o.radio > alcance || dx * fx + dy * fy < d * cosArco || !mismoPiso(h, e) || !ve(h, e)) return;
    hallados.push({ g: k, i: j, nota: d });
  });
  return hallados.sort((p, q) => p.nota - q.nota).slice(0, max);
}

/** El radio más grande de un hombre (un carro, `RADIO_CARRO`). */
const RADIO_MAX = 1.2;

/** Aparta a los de escuadras distintas que se pisan, enemigos o aliados (a menos de sus dos radios): cada uno la mitad de lo que se pisan (o según su `peso`), `vueltas` veces. Devuelve los hombres
 * que movió (grupo, índice), para sacarlos de los sólidos. */
export function taponar(v: Vecinos, vueltas = 2): Set<number> {
  const movidos = new Set<number>();
  for (let n = 0; n < vueltas; n++) {
    let alguno = false;
    v.grupos.forEach((yo, g) => yo.hombres.forEach((h, i) => {
      cerca(v, h, yo.radio + RADIO_MAX, (k, j) => {
        const o = v.grupos[k]!;
        if (k <= g) return; // cada par una vez; los de su escuadra ya se apartan en `moverHombres`
        const e = o.hombres[j]!, dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy), min = o.lado === yo.lado ? yo.radio + o.radio : (yo.hombro ?? yo.radio) + (o.hombro ?? o.radio);
        if (d >= min || !mismoPiso(h, e)) return;
        // encima del todo: se apartan de lado; el de más peso (la caballería que carga) aparta al otro más de lo que se aparta él
        const [ux, uy] = d > 1e-6 ? [dx / d, dy / d] : [Math.cos(g + i), Math.sin(g + i)], [py, po] = o.lado === yo.lado ? [yo.paso ?? 1, o.paso ?? 1] : [yo.peso ?? 1, o.peso ?? 1];
        const my = ((min - d) * po) / (py + po), mo = ((min - d) * py) / (py + po);
        [h.x, h.y, e.x, e.y] = [h.x - ux * my, h.y - uy * my, e.x + ux * mo, e.y + uy * mo];
        movidos.add(g * 4096 + i).add(k * 4096 + j);
        alguno = true;
      });
    }));
    if (!alguno) break;
  }
  return movidos;
}
