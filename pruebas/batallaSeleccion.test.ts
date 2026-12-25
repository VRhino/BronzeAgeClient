// La selección de escuadras en la batalla (`src/batalla/seleccion.ts`) y las pestañas del HUD.
import { expect, test, vi } from 'vitest';
import { centroDe, delMismoTipo, enRecuadro, esDoble, ociosas, purgarGrupos, siguiente, todas, tramosDeRuta, bandaConFlecha, antesDeLaHuella, LADOS_DEL_CODO, antesDeX, juntarGrupo, marcasDeGrupos, mismaSeleccion, enMarchaDe, gruposAlSoltar, moverCarta, ordenDeCartas, type Grupos } from '../src/batalla/seleccion';
import type { BloqueVisto } from '../servidor-batalla/protocolo';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlPestanas } = await import('../src/batalla/hud');

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', ruta: [], blanco: null, tiros: null, ...extra,
});
const tuyos = ['a', 'b', 'c', 'd'];
const bloques = [b('a'), b('b', { tropaId: 'arqueros', hace: 'marcha' }), b('c', { estado: 'muerto' }), b('d', { hace: 'combate' }), b('e')];

test('el recuadro elige las escuadras que toca, aunque su centro quede fuera, con las esquinas en cualquier orden', () => {
  const huellas = [{ id: 'a', x0: 5, y0: 5, x1: 15, y1: 15 }, { id: 'b', x0: 55, y0: 40, x1: 90, y1: 50 }, { id: 'c', x0: 200, y0: 0, x1: 220, y1: 10 }];
  // b tiene el centro (72, 45) fuera del recuadro, pero lo toca
  expect(enRecuadro(huellas, { x: 60, y: 60 }, { x: 0, y: 0 })).toEqual(['a', 'b']);
  expect(enRecuadro(huellas, { x: 100, y: 100 }, { x: 150, y: 150 })).toEqual([]);
});

test('Ctrl+A: todo el ejército propio en pie; Ctrl+doble clic: el de su mismo tipo', () => {
  expect(todas(bloques, tuyos)).toEqual(['a', 'b', 'd']);
  expect(delMismoTipo(bloques, tuyos, 'a')).toEqual(['a', 'd']);
});

test('ociosas: quietas, propias, en pie y sin huir; `siguiente` da la vuelta', () => {
  const con = [...bloques, b('f', { estado: 'desbandada' })];
  expect(ociosas(con, [...tuyos, 'f'])).toEqual(['a']);
  expect(siguiente(['a', 'b', 'c'], 'b')).toBe('c');
  expect(siguiente(['a', 'b', 'c'], 'c')).toBe('a');
  expect(siguiente(['a', 'b'], undefined)).toBe('a');
  expect(siguiente([], 'a')).toBeNull();
});

test('los grupos pierden las escuadras muertas, y desaparecen si quedan vacíos', () => {
  const g: Grupos = new Map([[1, new Set(['a', 'c'])], [2, new Set(['c'])]]);
  purgarGrupos(g, bloques);
  expect([...g.keys()]).toEqual([1]);
  expect([...g.get(1)!]).toEqual(['a']);
});

test('la cámara con teclado: E gira la vista a la derecha y Q a la izquierda sobre el punto al que mira; Z sube y X baja', async () => {
  const { girarYSubir } = await import('../src/batalla/vistaCampo');
  const { Vector3 } = await import('three');
  const t = new Vector3(0, 0, 0), mira = (c: InstanceType<typeof Vector3>) => ({ x: +(t.x - c.x).toFixed(3) + 0, z: +(t.z - c.z).toFixed(3) + 0 }); // + 0: sin −0
  // mirando al norte (−z): un segundo de E es un cuarto de vuelta, y mira al este (+x) a la misma distancia
  const c = new Vector3(0, 100, 100);
  girarYSubir(c, t, 1, 0, 1);
  expect([mira(c), c.y]).toEqual([{ x: 100, z: 0 }, 100]);
  girarYSubir(c, t, -1, 0, 1);
  expect(mira(c)).toEqual({ x: 0, z: -100 });
  const y = c.y;
  girarYSubir(c, t, 0, 1, 0.1);
  expect(c.y).toBeGreaterThan(y);
  girarYSubir(c, t, 0, -1, 0.2);
  expect(c.y).toBeLessThan(y);
});

test('dos pulsaciones del mismo número en menos de 400 ms centran la cámara', () => {
  expect(esDoble({ n: 3, t: 1000 }, 3, 1300)).toBe(true);
  expect(esDoble({ n: 3, t: 1000 }, 3, 1400)).toBe(false);
  expect(esDoble({ n: 3, t: 1000 }, 4, 1100)).toBe(false);
  // también vale para el id de una carta (doble clic en ella)
  expect(esDoble({ n: 'a', t: 1000 }, 'a', 1200)).toBe(true);
  expect(esDoble({ n: 'a', t: 1000 }, 'b', 1200)).toBe(false);
});

test('la cámara sigue el centro de las escuadras que quedan en pie; sin ninguna, no hay centro', () => {
  const cs = [b('a', { x: 0, y: 0 }), b('b', { x: 10, y: 20 }), b('c', { x: 500, y: 500, estado: 'muerto' })];
  expect(centroDe(cs, ['a', 'b', 'c'])).toEqual({ x: 5, y: 10 });
  expect(centroDe(cs, ['c'])).toBeNull();
  expect(centroDe(cs, [])).toBeNull();
});

test('Espacio: la ruta entera de cada escuadra en pie con ruta, tramo a tramo; la que no tiene ruta o ha muerto no da línea', () => {
  const ruta = [{ x: 5, y: 5 }, { x: 9, y: 1 }];
  expect(tramosDeRuta([b('a', { x: 1, y: 2, ruta }), b('b'), b('c', { estado: 'muerto', ruta })])).toEqual([
    { id: 'a', desde: expect.objectContaining({ x: 1, y: 2 }), hasta: { x: 5, y: 5 }, fin: false },
    { id: 'a', desde: { x: 5, y: 5 }, hasta: { x: 9, y: 1 }, fin: true },
  ]);
});

test('la ruta de Espacio, una banda que acaba en flecha: la punta toca el destino y la banda no pasa de su base', () => {
  const v = bandaConFlecha({ x: 0, y: 0 }, { x: 20, y: 0 }, true, 2);
  expect(v).toHaveLength(9 * 2); // dos triángulos de banda y uno de punta
  expect(v.slice(-2)).toEqual([20, 0]);
  const xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2 === 1);
  expect(Math.max(...xs.slice(0, 6))).toBe(15); // la banda acaba en la base de la punta (2,5 × ancho)
  expect(Math.max(...ys.slice(0, 6))).toBe(1); // media banda a cada lado
  expect(Math.max(...ys)).toBeCloseTo(2.8); // la punta, más ancha
  expect(bandaConFlecha({ x: 0, y: 0 }, { x: 20, y: 0 }, false)).toHaveLength((6 + 3 * LADOS_DEL_CODO) * 2); // y el disco del codo
  expect(bandaConFlecha({ x: 0, y: 0 }, { x: 4, y: 0 }, true, 2).slice(-6, -5)[0]).toBeCloseTo(1.6); // corto: la punta, el 60 %
  expect(bandaConFlecha({ x: 3, y: 3 }, { x: 3, y: 3 }, true)).toEqual([]);
});

test('las pestañas: todo el ejército, una por grupo con su número y cuántas, hacer un grupo con las elegidas y las ociosas, solo si las hay', () => {
  const html = htmlPestanas([{ n: 2, cuantas: 3, elegido: true }], 0);
  expect(html).toContain('data-ejercito');
  expect(html).toMatch(/data-grupo="2" class="elegida"/);
  expect(html).not.toMatch(/data-ociosas|data-agrupar/);
  expect(htmlPestanas([], 4)).toContain('data-ociosas');
  expect(htmlPestanas([], 0, undefined, 3)).toContain('data-agrupar="3"');
});

test('la flecha acaba antes de la huella de destino, sin pisar a sus hombres, y nada si ya está al borde', () => {
  // la formación (20 de frente, 6 de fondo) mira a +x; llegando por detrás (de -x), acaba 3 + 1 m antes del centro
  const h = { rumbo: 0, frente: 20, fondo: 6 };
  expect(antesDeLaHuella({ x: -50, y: 0 }, { x: 0, y: 0 }, h)).toEqual({ x: -4, y: 0 });
  // llegando de lado (de -y), por su frente: 10 + 1 m
  expect(antesDeLaHuella({ x: 0, y: -50 }, { x: 0, y: 0 }, h)!.y).toBeCloseTo(-11);
  // en diagonal, la punta (y toda la banda) queda fuera del rectángulo
  const p = antesDeLaHuella({ x: -30, y: -30 }, { x: 0, y: 0 }, h)!, dentro = (q: { x: number; y: number }) => Math.abs(q.x) <= 3 && Math.abs(q.y) <= 10;
  expect(dentro(p)).toBe(false);
  for (let k = 0; k < bandaConFlecha({ x: -30, y: -30 }, p, true).length; k += 2) {
    const v = bandaConFlecha({ x: -30, y: -30 }, p, true);
    expect(dentro({ x: v[k]!, y: v[k + 1]! })).toBe(false);
  }
  // ya junto a la huella: sin tramo, ni al revés
  expect(antesDeLaHuella({ x: -4.2, y: 0 }, { x: 0, y: 0 }, h)).toBeNull();
  expect(antesDeLaHuella({ x: 1, y: 0 }, { x: 0, y: 0 }, h)).toBeNull();
});

test('los codos de la ruta, redondeados: girando 30°, 90° o 150°, el borde de fuera no deja hueco entre los dos tramos', () => {
  const ancho = 1.28, r = ancho / 2;
  /** Si (x, y) cae en algún triángulo de `v`. */
  const cubre = (v: number[], x: number, y: number) => {
    for (let k = 0; k < v.length; k += 6) {
      const [ax, ay, bx, by, cx, cy] = v.slice(k, k + 6) as [number, number, number, number, number, number];
      const d1 = (x - bx) * (ay - by) - (ax - bx) * (y - by), d2 = (x - cx) * (by - cy) - (bx - cx) * (y - cy), d3 = (x - ax) * (cy - ay) - (cx - ax) * (y - ay);
      if (!((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9))) return true;
    }
    return false;
  };
  for (const grados of [30, 90, 150]) {
    const g = (grados * Math.PI) / 180, codo = { x: 20, y: 0 }, sigue = { x: 20 + 20 * Math.cos(g), y: 20 * Math.sin(g) };
    const v = [...bandaConFlecha({ x: 0, y: 0 }, codo, false, ancho), ...bandaConFlecha(codo, sigue, true, ancho)];
    // por fuera del giro (el lado contrario al que gira), de un tramo al otro: todo cubierto a 0,9 del medio ancho
    for (let t = 0; t <= 1; t += 0.05) {
      const a = -Math.PI / 2 + t * g; // de la normal del primer tramo a la del segundo, por fuera
      expect(cubre(v, codo.x + Math.cos(a) * r * 0.9, codo.y + Math.sin(a) * r * 0.9)).toBe(true);
    }
  }
});

test('el orden de las cartas: lo nuevo al final y lo que ya no está, fuera', () => {
  expect(ordenDeCartas(['b', 'a', 'x'], ['a', 'b', 'c'])).toEqual(['b', 'a', 'c']);
  expect(ordenDeCartas([], ['a', 'b'])).toEqual(['a', 'b']);
});

test('guardar un grupo junta sus cartas donde está la primera, y no toca si no hay ninguna', () => {
  expect(juntarGrupo(['a', 'b', 'c', 'd', 'e'], ['e', 'b', 'd'])).toEqual(['a', 'b', 'd', 'e', 'c']);
  expect(juntarGrupo(['a', 'b'], ['z'])).toEqual(['a', 'b']);
  expect(juntarGrupo(['a', 'b', 'c'], ['a', 'b'])).toEqual(['a', 'b', 'c']);
});

test('mover una carta: antes de otra o al final; sobre sí misma, nada', () => {
  expect(moverCarta(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b']);
  expect(moverCarta(['a', 'b', 'c'], 'a', null)).toEqual(['b', 'c', 'a']);
  expect(moverCarta(['a', 'b', 'c'], 'b', 'b')).toEqual(['a', 'b', 'c']);
});

test('la suelta cae antes de la primera carta cuyo centro queda a la derecha del ratón', () => {
  const cartas = [{ id: 'a', centro: 40 }, { id: 'b', centro: 120 }];
  expect(antesDeX(cartas, 30)).toBe('a');
  expect(antesDeX(cartas, 100)).toBe('b');
  expect(antesDeX(cartas, 200)).toBeNull();
});

test('las marcas de grupo: sus números en cada carta y un corte donde cambia el tramo', () => {
  const grupos: Grupos = new Map([[1, new Set(['a', 'b'])], [2, new Set(['c'])], [3, new Set(['b'])]]);
  const m = marcasDeGrupos(['a', 'b', 'c', 'd', 'e'], grupos);
  expect([...m].map(([id, x]) => `${id}:${x.grupos.join('+')}:${x.corte}`)).toEqual(['a:1:false', 'b:1+3:true', 'c:2:true', 'd::true', 'e::false']);
});

test('«a la carrera» vale solo para la selección en que se pulsó', () => {
  expect(mismaSeleccion(['a', 'b'], new Set(['b', 'a']))).toBe(true);
  expect(mismaSeleccion(['a', 'b'], new Set(['a']))).toBe(false);
  expect(mismaSeleccion(['a'], new Set(['a', 'c']))).toBe(false);
});

test('van de camino las elegidas en marcha y las que acaban de recibir orden aunque sigan quietas: la C les cambia el paso ya', () => {
  const bs = [b('a', { hace: 'marcha' }), b('q'), b('r'), b('x', { hace: 'carrera' })];
  expect(enMarchaDe(bs, new Set(['a', 'q', 'r']), new Set()).map((x) => x.id)).toEqual(['a']);
  expect(enMarchaDe(bs, new Set(['a', 'q', 'r']), new Set(['q', 'x'])).map((x) => x.id)).toEqual(['a', 'q']);
});

test('soltar una carta dentro del tramo de un grupo la une; sacarla de su tramo la saca; moverla dentro del tramo o junto a él la deja', () => {
  const grupos: Grupos = new Map([[1, new Set(['a', 'b', 'c'])], [2, new Set(['z'])]]);
  const ids = (g: Grupos, n: number) => [...(g.get(n) ?? [])].sort();
  // x, fuera, soltada entre a y b: entra en el 1
  expect(ids(gruposAlSoltar(['a', 'x', 'b', 'c', 'y', 'z'], grupos, 'x'), 1)).toEqual(['a', 'b', 'c', 'x']);
  // x junto al tramo, pero solo a un lado: no entra
  expect(ids(gruposAlSoltar(['a', 'b', 'c', 'x', 'y', 'z'], grupos, 'x'), 1)).toEqual(['a', 'b', 'c']);
  // a, del 1, llevada al final del tramo: sigue
  expect(ids(gruposAlSoltar(['b', 'c', 'a', 'x', 'y', 'z'], grupos, 'a'), 1)).toEqual(['a', 'b', 'c']);
  // a, sacada lejos de su tramo: sale
  expect(ids(gruposAlSoltar(['b', 'c', 'x', 'y', 'a', 'z'], grupos, 'a'), 1)).toEqual(['b', 'c']);
  // z, sola en su grupo: el grupo sigue aunque la muevas
  expect(ids(gruposAlSoltar(['z', 'a', 'b', 'c', 'x', 'y'], grupos, 'z'), 2)).toEqual(['z']);
});
