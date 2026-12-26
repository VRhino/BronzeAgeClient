// La pantalla del final de una batalla (`src/batalla/final.ts`): los dos bandos, tropa por tropa.
import { expect, test, vi } from 'vitest';
import type { BloqueVisto, Fin, HeroeVisto, Lado } from '../servidor-batalla/protocolo';
import { texto } from './plaza/contexto';

vi.stubGlobal('location', { protocol: 'http:', hostname: 'localhost' });
const { htmlFinal } = await import('../src/batalla/final');

const heroe = (id: string, lado: Lado): HeroeVisto => ({ id, lado, nombre: `Heroe ${id}`, clase: 'hacha', nivel: 5, faccionId: 'tirinto', estado: 'conectado', unido: false });
const bloque = (id: string, lado: Lado, de: string | null, soldados: number, iniciales: number, abatidos: number, extra: Partial<BloqueVisto> = {}): BloqueVisto => ({
  id, lado, nombre: 'Milicia', x: 0, y: 0, rumbo: 0, frente: 9, fondo: 3.6, columnas: 9, formacion: 'linea', heroe: false, sinFuerza: false,
  soldados, moral: 100, estado: 'firme', tropaId: 'milicia_lanceros', iniciales, de, abatidos, hace: 'quieto' as BloqueVisto['hace'], ruta: [], blanco: null, tiros: null, ...extra,
});

test('salen todas las tropas, las tuyas, las aliadas y las enemigas, con lo que perdió y lo que abatió cada una', () => {
  const bloques = [
    bloque('mia', 'atacante', 'yo', 18, 25, 9), bloque('suya', 'atacante', 'socio', 30, 30, 4),
    bloque('c1', 'defensor', 'rival', 0, 25, 5), bloque('c2', 'defensor', null, 12, 20, 2), bloque('s', 'defensor', null, 0, 0, 0, { sinFuerza: true }),
  ];
  const fin: Fin = { ganador: 'atacante', razon: 'eliminacion' as Fin['razon'], carros: [], escuadras: [{ squadId: 'mia', desplegados: 25, supervivientes: 17, muertos: 8 }] };
  const html = htmlFinal({
    fin, lado: 'atacante', bloques, heroes: [heroe('socio', 'atacante'), heroe('yo', 'atacante'), heroe('rival', 'defensor')], bandos: { mio: '', suyo: '', enemigo: 'Los hititas' },
    relacionDe: (h) => (h.lado === 'defensor' ? 'enemigo' : h.id === 'yo' ? 'tuyo' : 'aliado'), sinHeroe: () => 'Escolta de la caravana',
  }, 30);
  const grupos = html.split('bc-estera bt-').slice(1).map((g) => [g.match(/^\w+/)![0], g.match(/bc-dueno">([^<]*)/)![1], ...[...g.matchAll(/data-detalle="([^"]*)"/g)].map((m) => m[1])]);
  expect(grupos.map((g) => g.slice(0, 2))).toEqual([['tuyo', 'Tú'], ['aliado', 'Heroe socio'], ['enemigo', 'Heroe rival'], ['enemigo', 'Escolta de la caravana']]);
  expect(grupos.map((g) => g[2])).toEqual([
    expect.stringMatching(/Quedan 17 de 25.*Perdió 8.*Abatió a 9/s), expect.stringMatching(/Quedan 30 de 30.*No perdió a nadie.*Abatió a 4/s),
    expect.stringMatching(/Quedan 0 de 25.*Perdió 25.*Abatió a 5/s), expect.stringMatching(/Quedan 12 de 20.*Perdió 8.*Abatió a 2/s),
  ]);
  expect(texto(html)).toContain('Tú 17 −8 9 Heroe socio 30 4');
});
