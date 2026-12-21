// La IA sale del reposo (0.271.75): en reposo no hay brace ni habilidades, así que con un enemigo cerca forma en línea (o dispersa) y ya puede
// lanzar jabalinas y afianzarse. Las levas, que solo tienen reposo, se quedan en él.
import { expect, test } from 'vitest';
import { pensarIa } from '../servidor-batalla/ia';
import { paso, type Batalla, type Bloque, type Tropa } from '../servidor-batalla/reglas';

const cero = { perforante: 0, cortante: 0, contundente: 0 };
const MILICIA: Tropa = { id: 'milicia_lanceros', nombre: 'Milicia', velocidad: 30, tier: 2, poderBase: 2, combate: { vida: 1e9, dano: { ...cero, perforante: 64 }, penetracion: cero, defensa: cero, alivio: cero, bloqueo: 20, cadencia: 1.5, alcance: 2 } };
const JABALINAS: Tropa = { ...MILICIA, id: 'escaramuzadores_jabalina', tier: 3, combate: { ...MILICIA.combate, dano: { ...cero, perforante: 150 }, alcance: 30, precision: 100, municion: 3 } };
const bloque = (id: string, lado: Bloque['lado'], tropa: Tropa, x: number, rumbo: number, mando: Bloque['mando'], permitidas = ['reposo', 'linea']): Bloque => ({
  id, squadId: id, lado, nombre: id, mando, tropa, nivel: 0, x, y: 0, rumbo, columnas: 10, formacion: 'reposo', permitidas,
  soldados: 20, iniciales: 20, herida: 0, moral: 1e9, moralInicial: 1e9, estado: 'firme', rehecho: false, orden: { quieto: true }, ignorar: [], dia: 1, vistos: [],
});
const campo = (...bloques: Bloque[]): Batalla => ({ bloques, t: 0, jugable: 400, duracion: 9999, huida: { atacante: { x: -1, y: 0 }, defensor: { x: 1, y: 0 } } });
const jugar = (b: Batalla, segundos: number, si: () => boolean) => {
  for (let k = 0; k < segundos * 4 && !si(); k++) {
    pensarIa(b, 0.25);
    paso(b);
  }
};

test('la de jabalinas de la IA que empieza en reposo forma y lanza', () => {
  const a = bloque('a', 'atacante', JABALINAS, -12, 0, { ia: 'atacante' }), d = bloque('d', 'defensor', MILICIA, 12, Math.PI, { humano: 'defensor' }), b = campo(a, d);
  jugar(b, 30, () => a.tiros !== undefined);
  expect(a.formacion).toBe('linea');
  expect(a.tiros).toBe(2);
});

test('la de lanza de la IA, de guardia en su bandera, forma y se afianza', () => {
  const a = bloque('a', 'defensor', MILICIA, 50, Math.PI, { ia: 'defensor' }), d = bloque('d', 'atacante', MILICIA, 0, 0, { humano: 'atacante' }), b = campo(a, d);
  b.banderas = [{ id: 'f', x: 50, y: 0, de: 'defensor', dueno: 'defensor', progreso: 0, tomando: null, disputado: false, base: true, bloqueada: false }];
  jugar(b, 60, () => !!a.afianzada);
  expect(a.formacion).toBe('linea');
  expect(a.afianzada).toBe(true);
});

test('lejos de todo enemigo sigue en reposo, y las levas no salen de él', () => {
  const a = bloque('a', 'atacante', MILICIA, -200, 0, { ia: 'atacante' }), l = bloque('l', 'atacante', { ...MILICIA, id: 'granjeros', tier: 1 }, -5, 0, { ia: 'atacante' }, ['reposo']);
  const d = bloque('d', 'defensor', MILICIA, 20, Math.PI, { humano: 'defensor' }), b = campo(a, l, d);
  pensarIa(b, 1);
  expect([a.formacion, l.formacion]).toEqual(['reposo', 'reposo']);
});
