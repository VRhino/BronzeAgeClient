// La selección de escuadras en la batalla (`src/batalla/seleccion.ts`) y las pestañas del HUD.
import { expect, test, vi } from 'vitest';
import { delMismoTipo, destinosEnMarcha, enRecuadro, esDoble, ociosas, purgarGrupos, siguiente, teclaDeGrupo, todas, type Grupos } from '../src/batalla/seleccion';
import type { BloqueVisto } from '../servidor-batalla/protocolo';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlPestanas } = await import('../src/batalla/hud');

const b = (id: string, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado: 'atacante', nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados: 25, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales: 25, de: null, abatidos: 0, hace: 'quieto', blanco: null, tiros: null, ...extra,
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

test('grupos: Mayús+número guarda (por la tecla física, aunque dé «!»), el número elige, y con Ctrl o Alt no es de la batalla', () => {
  const t = (code: string, o: { shiftKey?: boolean; ctrlKey?: boolean; altKey?: boolean } = {}) => teclaDeGrupo({ code, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...o });
  expect(t('Digit1', { shiftKey: true })).toEqual({ n: 1, guardar: true });
  expect(t('Digit9')).toEqual({ n: 9, guardar: false });
  expect(t('Digit3', { ctrlKey: true })).toBeNull();
  expect(t('Digit3', { altKey: true })).toBeNull();
  expect(t('Digit0')).toBeNull();
  expect(t('Numpad1')).toBeNull();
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
});

test('Espacio: solo las que van en marcha dan línea; la quieta pierde el destino pasada la gracia', () => {
  const d = new Map([['a', { x: 5, y: 5, t: 0 }], ['b', { x: 9, y: 9, t: 0 }]]);
  expect(destinosEnMarcha(d, [b('a', { hace: 'marcha', x: 1, y: 2 }), b('b')], 500)).toEqual([{ desde: expect.objectContaining({ x: 1, y: 2 }), hasta: expect.objectContaining({ x: 5, y: 5 }) }]);
  expect(d.has('b')).toBe(true);
  destinosEnMarcha(d, [b('a', { hace: 'marcha' }), b('b')], 2000);
  expect(d.has('b')).toBe(false);
});

test('las pestañas: una por grupo con su número y cuántas, y el botón de ociosas solo si las hay', () => {
  const html = htmlPestanas([{ n: 2, cuantas: 3, elegido: true }], 0);
  expect(html).toContain('data-grupo="2"');
  expect(html).toContain('elegida');
  expect(html).not.toContain('bc-ociosas');
  expect(htmlPestanas([], 4)).toContain('bc-ociosas');
});
