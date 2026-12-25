// Saca de `src/dibujos/dibujos.svg` a `public/wiki/d/` los dibujos que nombra la guía: `node scripts/dibujos-wiki.mjs`.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const wiki = new URL('../public/wiki/', import.meta.url), hoja = readFileSync(new URL('../src/dibujos/dibujos.svg', import.meta.url), 'utf8');
const COLORES = { faccion: '#4f8fe8', metal: '#d9a441', otra: '#d9493a' };
const paginas = readdirSync(wiki).filter((f) => f.endsWith('.html')).map((f) => readFileSync(new URL(f, wiki), 'utf8')).join('');
const usados = new Set([...paginas.matchAll(/\bd\/([\w-]+)\.svg/g), ...readFileSync(new URL('wiki.js', wiki), 'utf8').matchAll(/^ {4}\['[\w-]+', '([\w-]+)'/gm)].map((m) => m[1]));

rmSync(new URL('d/', wiki), { recursive: true, force: true });
mkdirSync(new URL('d/', wiki));
for (const id of usados) {
  const [, atributos, dentro] = hoja.match(new RegExp(`<symbol id="d-${id}"([^>]*)>(.*?)</symbol>`, 's')) ?? [];
  if (!dentro) throw new Error(`no hay ningún dibujo «${id}»`);
  writeFileSync(new URL(`d/${id}.svg`, wiki), `<svg xmlns="http://www.w3.org/2000/svg"${atributos}>${dentro}</svg>`.replace(/var\(--(\w+)\)/g, (_, c) => COLORES[c]));
}
console.log(`${usados.size} dibujos`);
