// Los recortes de los sigilos (`sigilo/sigilo.ts`): cada escudo recorta por el id de su forma, y ese id está en los que `main.ts` deja siempre pintados.
import { expect, test } from 'vitest';
import catalogo from '../src/sigilo/catalogoSigilos.json';
import { svgFormas, svgSigilo } from '../src/sigilo/sigilo';

test('el recorte de cada forma está entre los de la página, con el mismo trazo', () => {
  const pagina = svgFormas();
  expect(pagina).not.toContain('display');
  for (const formaId of catalogo.formas) {
    const svg = svgSigilo({ formaId } as Parameters<typeof svgSigilo>[0]), usa = /clip-path="url\(#([^)]+)\)"/.exec(svg)![1]!;
    expect(pagina).toContain(new RegExp(`<clipPath id="${usa}">.*?</clipPath>`).exec(svg)![0]);
  }
});
