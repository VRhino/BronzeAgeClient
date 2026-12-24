import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

const wiki = new URL('../public/wiki/', import.meta.url);
const lista = (carpeta: string): string[] => readdirSync(new URL(carpeta, wiki));
const lee = (fichero: string): string => readFileSync(new URL(fichero, wiki), 'utf8');
const casos = (texto: string, busca: RegExp): string[] => [...texto.matchAll(busca)].map((m) => m[1]!);

const paginas = new Map(lista('.').filter((f) => f.endsWith('.html')).map((f) => [f, lee(f)]));
const todo = [...paginas.values(), lee('wiki.css'), lee('wiki.js')].join('\n');
const temas = [...lee('wiki.js').matchAll(/^ {4}\['([\w-]+)', '([\w-]+)'/gm)];

it('la lista de la guía y sus páginas son las mismas', () => {
  expect(temas.map(([, id]) => `${id}.html`).sort()).toEqual([...paginas.keys()].filter((f) => f !== 'index.html').sort());
});

it('cada enlace de la guía lleva a una página y a un apartado que existen', () => {
  const rotos = [...paginas].flatMap(([fichero, html]) => casos(html, /href="([^":]*)"/g).filter((href) => {
    if (href === '../' || href === 'wiki.css') return false;
    const [pagina = '', apartado] = href.split('#');
    const destino = paginas.get(pagina || fichero);
    return !destino || (apartado && !destino.includes(`id="${apartado}"`));
  }).map((href) => `${fichero}: ${href}`));
  expect(rotos).toEqual([]);
});

it('la guía tiene todas sus imágenes, y ninguna de más', () => {
  const capturas = new Set(casos(todo, /(?<!carga\/)img\/([\w-]+\.webp)/g));
  const dibujos = new Set([...casos(todo, /\bd\/([\w-]+\.svg)/g), ...temas.map(([, , dibujo]) => `${dibujo}.svg`)]);
  expect(lista('img').sort()).toEqual([...capturas].sort());
  expect(lista('d').sort()).toEqual([...dibujos].sort());
  const escenas = readdirSync(new URL('../carga/img/', wiki));
  expect(casos(todo, /carga\/img\/([\w-]+\.webp)/g).filter((f) => !escenas.includes(f))).toEqual([]);
});
