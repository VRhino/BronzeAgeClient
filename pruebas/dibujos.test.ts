// La hoja de dibujos (`src/dibujos/dibujos.svg`): un `<use>` a un id que no existe no falla, deja el hueco vacío. Sin DOM.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { EDIFICIO_NOMBRE, RECURSO_NOMBRE } from '../src/paletas';

const hoja = new Set([...readFileSync('src/dibujos/dibujos.svg', 'utf8').matchAll(/<symbol id="d-([^"]+)"/g)].map((m) => m[1]!));
const codigo = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/${f}`, 'utf8')).join('\n');

test('cada edificio, cada recurso y cada dibujo que nombra el código está en la hoja', () => {
  const pedidos = [
    ...Object.keys(EDIFICIO_NOMBRE).map((t) => `e-${t}`), ...Object.keys(RECURSO_NOMBRE).map((r) => `r-${r}`),
    ...[...codigo.matchAll(/dibujoA?(?:\(|: )'([^']+)'|'(o-[a-zA-Z]+)'/g)].map((m) => m[1] ?? m[2]!),
    'pilar', 'pilarRoto', 'hogar', 'corona', 'misiones', 'compania', 'avisos', 'mapa',
  ];
  expect(pedidos.filter((id) => !hoja.has(id))).toEqual([]);
});
