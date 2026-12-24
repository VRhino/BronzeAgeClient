import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const src = join(__dirname, '..', 'src');
const cursores = readFileSync(join(src, 'dibujos', 'cursores.css'), 'utf8');
const existen = new Set([...cursores.matchAll(/--cursor-([a-z]+):/g)].map((m) => m[1]!));
const ficheros = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.(css|ts)$/.test(f) && !f.endsWith('cursores.css'));

it('ningún sitio pide un cursor del sistema', () => {
  const suyos = ficheros.flatMap((f) => [...readFileSync(join(src, f), 'utf8').matchAll(/cursor(?:: ?|\s?= ?[^;\n]*')(pointer|default|grab|grabbing|crosshair|wait|progress|help|not-allowed|url)\b/g)].map((m) => `${f}: ${m[0]}`));
  expect(suyos).toEqual([]);
});

it('cada cursor que se pide tiene su dibujo', () => {
  const pedidos = new Set<string>();
  for (const f of ficheros) for (const m of readFileSync(join(src, f), 'utf8').matchAll(/--cursor-([a-z]+)/g)) pedidos.add(m[1]!);
  expect([...pedidos].filter((c) => !existen.has(c))).toEqual([]);
  expect(existen.size).toBe(9);
});
